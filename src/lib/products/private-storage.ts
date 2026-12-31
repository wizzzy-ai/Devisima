import "server-only";
import { CopyObjectCommand, DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { hasZipSignature, productZipMaxBytes } from "@/lib/products/zip-upload";
import { verifyMediaUpload, verifyProductFileUpload } from "@/lib/products/file-signatures";

const maxImageBytes = 10 * 1024 * 1024;
const maxZipBytes = productZipMaxBytes;
const assetResponseChunkBytes = 1024 * 1024;
const uploadExpirySeconds = 5 * 60;
const imageExtensions: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" };
/** MIME types allowed for public PREVIEW sample assets, mapped to stored extensions. */
const previewMimeExtensions: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/svg+xml": "svg",
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/wave": "wav",
  "audio/flac": "flac",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
  "application/json": "json",
  "application/zip": "zip",
};
const validStoredKey = /^(?:[0-9a-f-]{36}|pending\/[0-9a-f-]{36})\.[a-z0-9]{1,12}$/i;
const storageRoot = path.resolve(/* turbopackIgnore: true */ process.env.PRIVATE_PRODUCT_STORAGE_DIR || path.join(process.cwd(), ".private-product-storage"));

type AssetKind = "IMAGE" | "FILE" | "PREVIEW";
export class PrivateAssetInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PrivateAssetInputError";
  }
}

type UploadClaims = {
  key: string;
  userId: string;
  resourceId: string | null;
  kind: AssetKind;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  expiresAt: number;
  /** Detected signature families allowed for PREVIEW uploads (signed claim). */
  families?: string[];
  /** Per-upload size cap override for PREVIEW/FILE assets. */
  maxBytes?: number;
  /** Allowed extensions (with dot) for FILE product downloads (signed claim). */
  fileExts?: string[];
};

let s3Client: S3Client | undefined;

function getS3Store() {
  const legacy = {
    bucket: process.env.S3_BUCKET,
    region: process.env.S3_REGION,
    accessKeyId: process.env.S3_ACCESS_KEY_ID,
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
    endpoint: process.env.S3_ENDPOINT,
  };
  const neon = {
    region: process.env.AWS_REGION,
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    endpoint: process.env.AWS_ENDPOINT_URL_S3,
  };
  const hasLegacyStorage = Boolean(legacy.bucket && legacy.region && legacy.accessKeyId && legacy.secretAccessKey);
  const hasNeonStorage = Boolean(neon.region && neon.accessKeyId && neon.secretAccessKey && neon.endpoint);
  const anyStorageConfigured = Object.values(legacy).some(Boolean) || Object.values(neon).some(Boolean);

  if (!hasLegacyStorage && !hasNeonStorage) {
    if (!anyStorageConfigured && process.env.NODE_ENV !== "production") return null;
    throw new Error("S3-compatible private storage is not fully configured.");
  }

  const usingNeonStorage = !hasLegacyStorage;
  const bucket = usingNeonStorage ? "product-assets" : legacy.bucket!;
  const region = usingNeonStorage ? neon.region! : legacy.region!;
  const accessKeyId = usingNeonStorage ? neon.accessKeyId! : legacy.accessKeyId!;
  const secretAccessKey = usingNeonStorage ? neon.secretAccessKey! : legacy.secretAccessKey!;
  const endpoint = usingNeonStorage ? neon.endpoint : legacy.endpoint;

  s3Client ??= new S3Client({
    region,
    endpoint,
    forcePathStyle: usingNeonStorage || process.env.S3_FORCE_PATH_STYLE === "true",
    requestChecksumCalculation: "WHEN_REQUIRED",
    credentials: { accessKeyId, secretAccessKey },
  });
  return { client: s3Client, bucket };
}

export function isDirectPrivateUploadEnabled() {
  return getS3Store() !== null;
}

function safeStoredPath(key: string) {
  if (!validStoredKey.test(key)) throw new Error("Invalid private storage key.");
  const fullPath = path.resolve(/* turbopackIgnore: true */ storageRoot, ...key.split("/"));
  if (!fullPath.startsWith(`${storageRoot}${path.sep}`)) throw new Error("Invalid private storage path.");
  return fullPath;
}

export function detectImageMime(bytes: Uint8Array) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "image/webp";
  const signature = String.fromCharCode(...bytes.slice(0, 6));
  if (signature === "GIF87a" || signature === "GIF89a") return "image/gif";
  return null;
}

export function sanitizePrivateAssetFileName(name: string, extension: string) {
  return path.basename(name).replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || `product.${extension}`;
}

function fileExtension(name: string) {
  const match = name.toLowerCase().match(/\.([a-z0-9]{1,8})$/);
  return match?.[1] ?? "bin";
}

const extensionMime: Record<string, string> = Object.fromEntries(
  Object.entries(previewMimeExtensions).map(([mime, ext]) => [ext, mime]),
);

export function previewMimeTypeForFileName(name: string) {
  return extensionMime[fileExtension(name)] ?? "";
}

function tokenSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is required to sign private uploads.");
  return secret;
}

function signClaims(claims: UploadClaims) {
  const encoded = Buffer.from(JSON.stringify(claims)).toString("base64url");
  const signature = createHmac("sha256", tokenSecret()).update(encoded).digest("base64url");
  return `${encoded}.${signature}`;
}

function verifyClaims(token: string): UploadClaims {
  if (token.length > 4096) throw new PrivateAssetInputError("The upload authorization is invalid.");
  const [encoded, signature, extra] = token.split(".");
  if (!encoded || !signature || extra) throw new PrivateAssetInputError("The upload authorization is invalid.");
  const expected = createHmac("sha256", tokenSecret()).update(encoded).digest();
  let received: Buffer;
  try {
    received = Buffer.from(signature, "base64url");
  } catch {
    throw new PrivateAssetInputError("The upload authorization is invalid.");
  }
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
    throw new PrivateAssetInputError("The upload authorization is invalid.");
  }
  let claims: UploadClaims;
  try {
    claims = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as UploadClaims;
  } catch {
    throw new PrivateAssetInputError("The upload authorization is invalid.");
  }
  if (
    !claims || typeof claims.userId !== "string" ||
    !(claims.resourceId === null || typeof claims.resourceId === "string") ||
    (claims.kind !== "IMAGE" && claims.kind !== "FILE" && claims.kind !== "PREVIEW") ||
    typeof claims.fileName !== "string" || typeof claims.mimeType !== "string" ||
    !Number.isSafeInteger(claims.sizeBytes) || !Number.isSafeInteger(claims.expiresAt) ||
    !validStoredKey.test(claims.key) || !claims.key.startsWith("pending/") ||
    claims.expiresAt <= Date.now()
  ) {
    throw new PrivateAssetInputError("The upload authorization is invalid or expired.");
  }
  if (claims.families !== undefined && (!Array.isArray(claims.families) || claims.families.some((f) => typeof f !== "string"))) {
    throw new PrivateAssetInputError("The upload authorization is invalid or expired.");
  }
  if (claims.fileExts !== undefined && (!Array.isArray(claims.fileExts) || claims.fileExts.some((e) => typeof e !== "string" || !/^\.[a-z0-9]{1,10}$/i.test(e)))) {
    throw new PrivateAssetInputError("The upload authorization is invalid or expired.");
  }
  if (claims.maxBytes !== undefined && (typeof claims.maxBytes !== "number" || !Number.isSafeInteger(claims.maxBytes) || claims.maxBytes <= 0)) {
    throw new PrivateAssetInputError("The upload authorization is invalid or expired.");
  }
  return claims;
}

export async function createPrivateAssetUpload(input: {
  userId: string;
  resourceId: string | null;
  kind: AssetKind;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  preview?: { families: string[]; maxBytes: number };
  file?: { extensions: string[]; maxBytes: number };
}) {
  const store = getS3Store();
  if (!store) return null;

  const fileExt = `.${fileExtension(input.fileName)}`;
  const extension = input.kind === "IMAGE"
    ? imageExtensions[input.mimeType]
    : input.kind === "PREVIEW"
      ? previewMimeExtensions[input.mimeType.toLowerCase()]
      : input.kind === "FILE"
        ? (input.file?.extensions.includes(fileExt) ? fileExtension(input.fileName) : undefined)
        : input.mimeType === "application/zip" ? "zip" : undefined;
  const maximum = input.kind === "IMAGE" ? maxImageBytes : input.kind === "PREVIEW" ? (input.preview?.maxBytes ?? maxZipBytes) : (input.file?.maxBytes ?? maxZipBytes);
  if (!extension) {
    throw new PrivateAssetInputError(
      input.kind === "IMAGE"
        ? "Upload a PNG, JPEG, WebP, or GIF image."
        : input.kind === "PREVIEW"
          ? "Upload a supported preview media file (audio, video, image, or Lottie JSON)."
          : input.file?.extensions.length
            ? `Upload a supported product file (${input.file.extensions.join(", ")}).`
            : "Upload a valid .zip product file.",
    );
  }
  if (input.kind === "FILE" && !input.file?.extensions.includes(fileExt)) {
    throw new PrivateAssetInputError(
      input.file?.extensions.length
        ? `This file format is not accepted for this product. Use: ${input.file.extensions.join(", ")}.`
        : "Upload a valid .zip product file.",
    );
  }
  if (input.kind === "PREVIEW" && input.preview?.families?.length === 0) {
    throw new PrivateAssetInputError("This product type does not accept preview media uploads.");
  }
  if (!Number.isSafeInteger(input.sizeBytes) || input.sizeBytes <= 0 || input.sizeBytes > maximum) {
    throw new PrivateAssetInputError(
      input.kind === "IMAGE"
        ? "Images must be 10 MB or smaller."
        : input.kind === "PREVIEW"
          ? `Preview files must be ${Math.floor(maximum / (1024 * 1024))} MB or smaller.`
          : `Product files must be ${Math.floor(maximum / (1024 * 1024))} MB or smaller.`,
    );
  }
  const key = `pending/${randomUUID()}.${extension}`;
  const claims: UploadClaims = {
    key,
    userId: input.userId,
    resourceId: input.resourceId,
    kind: input.kind,
    fileName: sanitizePrivateAssetFileName(input.fileName, extension),
    mimeType: input.mimeType || "application/octet-stream",
    sizeBytes: input.sizeBytes,
    expiresAt: Date.now() + uploadExpirySeconds * 1000,
    ...(input.kind === "PREVIEW" && input.preview ? { families: input.preview.families, maxBytes: input.preview.maxBytes } : {}),
    ...(input.kind === "FILE" && input.file ? { fileExts: input.file.extensions, maxBytes: input.file.maxBytes } : {}),
  };
  const uploadUrl = await getSignedUrl(
    store.client,
    new PutObjectCommand({ Bucket: store.bucket, Key: key, ContentType: input.mimeType, ContentLength: input.sizeBytes }),
    { expiresIn: uploadExpirySeconds, signableHeaders: new Set(["content-type", "content-length"]) },
  );
  return {
    uploadUrl,
    uploadToken: signClaims(claims),
    headers: { "Content-Type": input.mimeType },
    expiresIn: uploadExpirySeconds,
  };
}

export async function finalizePrivateAssetUpload(
  token: string,
  expected: { userId: string; resourceId: string | null; kind: AssetKind },
) {
  const claims = verifyClaims(token);
  if (claims.userId !== expected.userId || claims.resourceId !== expected.resourceId || claims.kind !== expected.kind) {
    throw new PrivateAssetInputError("The upload authorization does not match this request.");
  }
  const store = getS3Store();
  if (!store) throw new PrivateAssetInputError("Direct uploads are not enabled.");

  const head = await store.client.send(new HeadObjectCommand({ Bucket: store.bucket, Key: claims.key }));
  const maximum = claims.kind === "IMAGE" ? maxImageBytes : (claims.maxBytes ?? maxZipBytes);
  if (!Number.isSafeInteger(head.ContentLength) || head.ContentLength !== claims.sizeBytes || head.ContentLength > maximum) {
    await removePrivateAsset(claims.key);
    throw new PrivateAssetInputError(
      claims.kind === "IMAGE"
        ? "The uploaded image size did not match the authorized size."
        : claims.kind === "PREVIEW" || claims.kind === "FILE"
          ? "The uploaded file size did not match the authorized size."
          : "The uploaded file size did not match the authorized size.",
    );
  }

  const isPreview = claims.kind === "PREVIEW";
  const isFile = claims.kind === "FILE";
  const rangeBytes = isPreview || isFile ? "bytes=0-4095" : "bytes=0-15";
  const range = await store.client.send(new GetObjectCommand({ Bucket: store.bucket, Key: claims.key, Range: rangeBytes }));
  const signatureBytes = range.Body ? await range.Body.transformToByteArray() : new Uint8Array();
  let detectedMime: string | null = null;
  if (claims.kind === "IMAGE") {
    detectedMime = detectImageMime(signatureBytes);
    if (detectedMime !== claims.mimeType) detectedMime = null;
  } else if (isPreview) {
    const verification = verifyMediaUpload(signatureBytes, claims.mimeType, claims.families ?? []);
    if (verification.ok && verification.detected) detectedMime = verification.detected.mimeType;
  } else if (isFile) {
    const fileExt = `.${fileExtension(claims.fileName)}`;
    if (claims.fileExts?.length && !claims.fileExts.includes(fileExt)) {
      await removePrivateAsset(claims.key);
      throw new PrivateAssetInputError(`This file format is not accepted for this product. Use: ${claims.fileExts.join(", ")}.`);
    }
    const verification = verifyProductFileUpload(signatureBytes, claims.fileName);
    if (verification.ok) detectedMime = verification.mimeType;
  } else {
    detectedMime = hasZipSignature(signatureBytes) ? "application/zip" : null;
  }
  if (!detectedMime || (claims.kind !== "PREVIEW" && claims.kind !== "FILE" && detectedMime !== claims.mimeType)) {
    await removePrivateAsset(claims.key);
    throw new PrivateAssetInputError(
      claims.kind === "IMAGE"
        ? "Upload a valid image that matches its declared format."
        : isPreview
          ? "Upload a valid preview media file that matches its declared format."
          : isFile
            ? "Upload a valid product file that matches its declared format."
            : "Upload a valid .zip product file.",
    );
  }
  const imageData = claims.kind === "IMAGE"
    ? await store.client.send(new GetObjectCommand({ Bucket: store.bucket, Key: claims.key })).then((response) => response.Body ? response.Body.transformToByteArray() : null)
    : null;
  if (claims.kind === "IMAGE" && !imageData) throw new PrivateAssetInputError("The uploaded image could not be read. Please try again.");

  const extension = claims.key.slice(claims.key.lastIndexOf(".") + 1);
  const storageKey = claims.key.slice("pending/".length);
  const copySource = `${store.bucket}/${claims.key.split("/").map(encodeURIComponent).join("/")}`;
  await store.client.send(new CopyObjectCommand({
    Bucket: store.bucket,
    Key: storageKey,
    CopySource: copySource,
    ContentType: detectedMime,
    MetadataDirective: "REPLACE",
    CacheControl: claims.kind === "FILE" ? "private, no-store" : "public, max-age=300",
  }));
  await store.client.send(new DeleteObjectCommand({ Bucket: store.bucket, Key: claims.key }))
    .catch((error) => console.error("Failed to remove finalized upload staging object", error));
  return {
    storageKey,
    mimeType: detectedMime,
    sizeBytes: head.ContentLength,
    fileName: sanitizePrivateAssetFileName(claims.fileName, extension),
    fileData: imageData as Uint8Array<ArrayBuffer> | null,
  };
}

export async function savePrivateAsset(file: File, kind: AssetKind, options?: { maxBytes?: number; families?: string[]; file?: { extensions: string[]; maxBytes: number } }) {
  if (!file.size) throw new PrivateAssetInputError("The selected file is empty.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  let mimeType: string;
  let extension: string;

  if (kind === "IMAGE") {
    if (file.size > maxImageBytes) throw new PrivateAssetInputError("Images must be 10 MB or smaller.");
    const detected = detectImageMime(bytes);
    if (!detected) throw new PrivateAssetInputError("Upload a valid PNG, JPEG, WebP, or GIF image.");
    extension = imageExtensions[detected];
    mimeType = detected;
  } else if (kind === "PREVIEW") {
    const maximum = options?.maxBytes ?? maxZipBytes;
    if (file.size > maximum) throw new PrivateAssetInputError(`Preview files must be ${Math.floor(maximum / (1024 * 1024))} MB or smaller.`);
    const claimed = file.type || previewMimeTypeForFileName(file.name) || "";
    const verification = verifyMediaUpload(bytes, claimed, options?.families ?? []);
    if (!verification.ok || !verification.detected) {
      throw new PrivateAssetInputError(verification.reason ?? "Upload a valid preview media file.");
    }
    extension = previewMimeExtensions[verification.detected.mimeType] ?? previewMimeExtensions[claimed] ?? fileExtension(file.name);
    mimeType = verification.detected.mimeType;
  } else {
    const filePolicy = options?.file;
    const maximum = filePolicy?.maxBytes ?? maxZipBytes;
    if (file.size > maximum) throw new PrivateAssetInputError(`Product files must be ${Math.floor(maximum / (1024 * 1024))} MB or smaller.`);
    const ext = `.${fileExtension(file.name)}`;
    if (filePolicy?.extensions.length && !filePolicy.extensions.includes(ext)) {
      throw new PrivateAssetInputError(`This file format is not accepted for this product. Use: ${filePolicy.extensions.join(", ")}.`);
    }
    const verification = verifyProductFileUpload(bytes, file.name);
    if (!verification.ok || !verification.mimeType) {
      throw new PrivateAssetInputError(verification.reason ?? "Upload a valid product file.");
    }
    extension = fileExtension(file.name);
    mimeType = verification.mimeType;
  }

  const storageKey = `${randomUUID()}.${extension}`;
  const store = getS3Store();
  if (store) {
    await store.client.send(new PutObjectCommand({
      Bucket: store.bucket,
      Key: storageKey,
      Body: bytes,
      ContentType: mimeType,
      CacheControl: kind === "FILE" ? "private, no-store" : "public, max-age=300",
    }));
  } else {
    await mkdir(storageRoot, { recursive: true });
    await writeFile(safeStoredPath(storageKey), bytes, { flag: "wx", mode: 0o600 });
  }
  return { storageKey, mimeType, sizeBytes: file.size, fileName: sanitizePrivateAssetFileName(file.name, extension), fileData: kind === "IMAGE" ? bytes as unknown as Uint8Array<ArrayBuffer> : null };
}

export async function readPrivateAsset(storageKey: string) {
  if (!validStoredKey.test(storageKey) || storageKey.startsWith("pending/")) {
    throw new Error("Invalid private storage key.");
  }
  const store = getS3Store();
  if (store) {
    const response = await store.client.send(new GetObjectCommand({ Bucket: store.bucket, Key: storageKey }));
    if (!response.Body) throw new Error("The private asset is unavailable.");
    return Buffer.from(await response.Body.transformToByteArray());
  }
  return readFile(/* turbopackIgnore: true */ safeStoredPath(storageKey));
}

export async function readProductAsset(asset: { storageKey: string | null; fileData: Uint8Array | null }) {
  if (asset.fileData !== null) return Buffer.isBuffer(asset.fileData) ? asset.fileData : Buffer.from(asset.fileData);
  if (!asset.storageKey) throw new Error("The product asset has no storage location.");
  return readPrivateAsset(asset.storageKey);
}

export async function hashPrivateAsset(storageKey: string) {
  if (!validStoredKey.test(storageKey) || storageKey.startsWith("pending/")) {
    throw new Error("Invalid private storage key.");
  }
  const hash = createHash("sha256");
  const store = getS3Store();
  if (store) {
    const response = await store.client.send(new GetObjectCommand({ Bucket: store.bucket, Key: storageKey }));
    if (!response.Body) throw new Error("The private asset is unavailable.");
    const reader = response.Body.transformToWebStream().getReader();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        hash.update(value);
      }
    } finally {
      reader.releaseLock();
    }
  } else {
    for await (const chunk of createReadStream(safeStoredPath(storageKey))) {
      hash.update(chunk);
    }
  }
  return hash.digest("hex");
}

export function streamProductAsset(bytes: Uint8Array) {
  let offset = 0;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (offset >= bytes.byteLength) {
        controller.close();
        return;
      }
      const end = Math.min(offset + assetResponseChunkBytes, bytes.byteLength);
      controller.enqueue(bytes.subarray(offset, end));
      offset = end;
    },
  });
}

export async function removePrivateAsset(storageKey: string) {
  if (!validStoredKey.test(storageKey)) throw new Error("Invalid private storage key.");
  const store = getS3Store();
  if (store) {
    await store.client.send(new DeleteObjectCommand({ Bucket: store.bucket, Key: storageKey }));
    return;
  }
  await rm(safeStoredPath(storageKey), { force: true });
}
