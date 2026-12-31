import { test } from "node:test";
import assert from "node:assert/strict";
import { detectMediaSignature, extensionAllowed, verifyMediaUpload, verifyProductFileUpload } from "./file-signatures";

const enc = new TextEncoder();
const bytes = (...nums: number[]) => new Uint8Array(nums);
const ascii = (s: string) => enc.encode(s);

test("detects PNG signature", () => {
  const detected = detectMediaSignature(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a));
  assert.equal(detected?.mimeType, "image/png");
  assert.equal(detected?.family, "image");
});

test("detects JPEG signature", () => {
  const detected = detectMediaSignature(bytes(0xff, 0xd8, 0xff, 0xe0));
  assert.equal(detected?.mimeType, "image/jpeg");
});

test("detects MP3 (ID3 and frame sync)", () => {
  assert.equal(detectMediaSignature(ascii("ID3\x04\x00"))?.family, "audio");
  assert.equal(detectMediaSignature(bytes(0xff, 0xfb, 0x90, 0x00))?.mimeType, "audio/mpeg");
});

test("detects WAV via RIFF/WAVE", () => {
  const buf = new Uint8Array(16);
  buf.set(ascii("RIFF"), 0);
  buf.set(ascii("WAVE"), 8);
  assert.equal(detectMediaSignature(buf)?.mimeType, "audio/wav");
});

test("detects FLAC and OGG", () => {
  assert.equal(detectMediaSignature(ascii("fLaC\x00\x00"))?.mimeType, "audio/flac");
  assert.equal(detectMediaSignature(ascii("OggS\x00\x02"))?.family, "audio");
});

test("detects MP4 via ftyp box", () => {
  const buf = new Uint8Array(16);
  buf.set([0, 0, 0, 0x18], 0);
  buf.set(ascii("ftyp"), 4);
  buf.set(ascii("isom"), 8);
  assert.equal(detectMediaSignature(buf)?.mimeType, "video/mp4");
});

test("detects WebM via EBML header", () => {
  assert.equal(detectMediaSignature(bytes(0x1a, 0x45, 0xdf, 0xa3, 0x9f))?.mimeType, "video/webm");
});

test("detects SVG and JSON text formats", () => {
  assert.equal(detectMediaSignature(ascii('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"></svg>'))?.family, "image");
  assert.equal(detectMediaSignature(ascii('{"v":"5.7.4","ip":0,"op":60,"layers":[]}'))?.family, "lottie");
});

test("rejects unrecognized content", () => {
  assert.equal(detectMediaSignature(ascii("MZ\x90\x00 this is not media")), null);
  assert.equal(detectMediaSignature(new Uint8Array(2)), null);
});

test("verifyMediaUpload enforces allowed families", () => {
  const mp3 = bytes(0xff, 0xfb, 0x90, 0x00, 1, 2, 3);
  assert.equal(verifyMediaUpload(mp3, "audio/mpeg", ["audio"]).ok, true);
  const denied = verifyMediaUpload(mp3, "audio/mpeg", ["video"]);
  assert.equal(denied.ok, false);
});

test("verifyMediaUpload rejects mime/content mismatch", () => {
  const png = bytes(0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4);
  const result = verifyMediaUpload(png, "audio/mpeg", ["image", "audio"]);
  assert.equal(result.ok, false);
});

test("extensionAllowed matches case-insensitively", () => {
  assert.equal(extensionAllowed("Song.MP3", [".mp3"]), true);
  assert.equal(extensionAllowed("song.wav", [".mp3"]), false);
});

test("verifyProductFileUpload accepts a real ZIP signature", () => {
  const zip = bytes(0x50, 0x4b, 0x03, 0x04, 0x14, 0x00);
  const result = verifyProductFileUpload(zip, "pack.zip");
  assert.equal(result.ok, true);
  assert.equal(result.mimeType, "application/zip");
});

test("verifyProductFileUpload accepts WAV/MP3/MP4 media matching their extension", () => {
  const wav = new Uint8Array(16);
  wav.set(ascii("RIFF"), 0);
  wav.set(ascii("WAVE"), 8);
  assert.equal(verifyProductFileUpload(wav, "track.wav")?.mimeType, "audio/wav");

  const mp3 = bytes(0xff, 0xfb, 0x90, 0x00, 1, 2, 3);
  assert.equal(verifyProductFileUpload(mp3, "song.mp3")?.mimeType, "audio/mpeg");

  const mp4 = new Uint8Array(16);
  mp4.set([0, 0, 0, 0x18], 0);
  mp4.set(ascii("ftyp"), 4);
  mp4.set(ascii("isom"), 8);
  assert.equal(verifyProductFileUpload(mp4, "clip.mp4")?.mimeType, "video/mp4");
});

test("verifyProductFileUpload rejects mismatched content and unknown files", () => {
  const wav = new Uint8Array(16);
  wav.set(ascii("RIFF"), 0);
  wav.set(ascii("WAVE"), 8);
  assert.equal(verifyProductFileUpload(wav, "clip.mp4").ok, false);
  assert.equal(verifyProductFileUpload(ascii("plain text"), "notes.txt").ok, false);
  assert.equal(verifyProductFileUpload(bytes(0x50, 0x4b, 0x03, 0x04), "fake.mp3").ok, false);
});
