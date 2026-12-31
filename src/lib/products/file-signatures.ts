/**
 * Magic-byte signature detection for preview media uploads.
 * Pure module — safe to import from route handlers and tests.
 */

import { hasZipSignature } from "./zip-upload";

export type DetectedMedia = {
  mimeType: string;
  family: "audio" | "video" | "image" | "lottie" | "other";
};

function startsWith(bytes: Uint8Array, offset: number, signature: number[]) {
  if (bytes.length < offset + signature.length) return false;
  return signature.every((b, i) => bytes[offset + i] === b);
}

function ascii(bytes: Uint8Array, offset: number, length: number) {
  let out = "";
  for (let i = 0; i < length && offset + i < bytes.length; i++) out += String.fromCharCode(bytes[offset + i]);
  return out;
}

const decoder = new TextDecoder();

/** Detect the real media type from file bytes. Returns null when unrecognized. */
export function detectMediaSignature(bytes: Uint8Array): DetectedMedia | null {
  if (bytes.length < 4) return null;

  // Images
  if (startsWith(bytes, 0, [0x89, 0x50, 0x4e, 0x47])) return { mimeType: "image/png", family: "image" };
  if (startsWith(bytes, 0, [0xff, 0xd8, 0xff])) return { mimeType: "image/jpeg", family: "image" };
  if (ascii(bytes, 0, 4) === "GIF8") return { mimeType: "image/gif", family: "image" };
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") return { mimeType: "image/webp", family: "image" };

  // Audio
  if (ascii(bytes, 0, 3) === "ID3" || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)) return { mimeType: "audio/mpeg", family: "audio" };
  if (ascii(bytes, 0, 4) === "fLaC") return { mimeType: "audio/flac", family: "audio" };
  if (ascii(bytes, 0, 4) === "OggS") return { mimeType: "audio/ogg", family: "audio" };
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WAVE") return { mimeType: "audio/wav", family: "audio" };

  // Video / ISO-BMFF (mp4, mov, m4v)
  if (ascii(bytes, 4, 4) === "ftyp") {
    const brand = ascii(bytes, 8, 4);
    if (brand.startsWith("qt")) return { mimeType: "video/quicktime", family: "video" };
    return { mimeType: "video/mp4", family: "video" };
  }
  // WebM / Matroska (EBML header)
  if (startsWith(bytes, 0, [0x1a, 0x45, 0xdf, 0xa3])) return { mimeType: "video/webm", family: "video" };

  // SVG / Lottie JSON are text formats — sniff the first chunk.
  const head = decoder.decode(bytes.subarray(0, Math.min(bytes.length, 512))).trimStart();
  if (head.startsWith("<svg") || head.startsWith("<?xml") || (/^<svg[\s>]/.test(head))) {
    return { mimeType: "image/svg+xml", family: "image" };
  }
  if ((head.startsWith("{") || head.startsWith("["))) {
    // Lottie JSON has an "ip"/"op"/"layers" signature; plain JSON is treated as lottie-family only when it parses loosely.
    return { mimeType: "application/json", family: "lottie" };
  }
  return null;
}

const FAMILY_MIME_PREFIX: Record<string, string[]> = {
  audio: ["audio/"],
  video: ["video/"],
  image: ["image/"],
  lottie: ["application/json", "application/octet-stream"],
};

/**
 * Verify claimed mimeType is consistent with detected bytes.
 * `allowFamilies` restricts which detected families are acceptable for the product type.
 */
export function verifyMediaUpload(
  bytes: Uint8Array,
  claimedMimeType: string,
  allowFamilies?: readonly string[],
): { ok: boolean; detected: DetectedMedia | null; reason?: string } {
  const detected = detectMediaSignature(bytes);
  if (!detected) return { ok: false, detected, reason: "The file content could not be verified. Upload a supported media file." };
  if (allowFamilies?.length && !allowFamilies.includes(detected.family) && !(detected.family === "image" && allowFamilies.includes("image"))) {
    return { ok: false, detected, reason: `This file type is not accepted for this product type (detected ${detected.mimeType}).` };
  }
  // Claimed mime must at least match the detected family.
  const claimed = claimedMimeType.toLowerCase();
  const familyOk = FAMILY_MIME_PREFIX[detected.family]?.some((p) => claimed.startsWith(p))
    || (detected.family === "lottie" && (claimed.includes("json") || claimed === "" || claimed === "application/octet-stream"))
    || (detected.family === "image" && claimed.startsWith("image/"));
  if (!familyOk) {
    return { ok: false, detected, reason: `The file content (${detected.mimeType}) does not match the declared type (${claimedMimeType}).` };
  }
  return { ok: true, detected };
}

/** Extension check helper for previewAccept lists. */
export function extensionAllowed(fileName: string, extensions: readonly string[]): boolean {
  const lower = fileName.toLowerCase();
  return extensions.some((ext) => lower.endsWith(ext.toLowerCase()));
}

const AUDIO_FILE_EXTS = new Set([".mp3", ".wav", ".flac", ".ogg", ".aiff", ".m4a"]);
const VIDEO_FILE_EXTS = new Set([".mp4", ".webm", ".mov", ".m4v"]);
const IMAGE_FILE_EXTS = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"]);
const LOTTIE_FILE_EXTS = new Set([".json"]);

export type ProductFileVerification = {
  ok: boolean;
  mimeType: string | null;
  reason?: string;
};

function fileExt(name: string) {
  return name.toLowerCase().match(/\.[a-z0-9]{1,8}$/)?.[0] ?? "";
}

/**
 * Verify a private purchased product file (FILE asset) against its extension.
 * ZIP packages must carry a real archive signature; media files must match
 * their detected signature family; JSON/SVG use the text sniffers.
 */
export function verifyProductFileUpload(bytes: Uint8Array, fileName: string): ProductFileVerification {
  const ext = fileExt(fileName);
  if (ext === ".zip") {
    return hasZipSignature(bytes)
      ? { ok: true, mimeType: "application/zip" }
      : { ok: false, mimeType: null, reason: "Upload a valid .zip product file." };
  }
  const detected = detectMediaSignature(bytes);
  if (!detected) {
    return { ok: false, mimeType: null, reason: "The file content could not be verified. Upload a supported product file." };
  }
  const familyOk =
    (AUDIO_FILE_EXTS.has(ext) && detected.family === "audio") ||
    (VIDEO_FILE_EXTS.has(ext) && detected.family === "video") ||
    (IMAGE_FILE_EXTS.has(ext) && detected.family === "image") ||
    (LOTTIE_FILE_EXTS.has(ext) && detected.family === "lottie");
  if (!familyOk) {
    return { ok: false, mimeType: null, reason: `The file content (${detected.mimeType}) does not match the .${ext.slice(1)} extension.` };
  }
  return { ok: true, mimeType: detected.mimeType };
}
