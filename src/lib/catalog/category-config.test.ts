import { test } from "node:test";
import assert from "node:assert/strict";
import {
  allowedPreviewKinds,
  fileAcceptHint,
  findProductTypeConfig,
  mediaKindOf,
  resolveCategoryConfig,
  resolvePreviewKind,
  sanitizeAttributes,
} from "./index";
import { getPreviewUploadPolicy, getProductFilePolicy, resolveProductCategoryFields } from "./resolve-product";

const ava = { slug: "audio-video-animation", config: null };
const web = { slug: "web-applications", config: null };
const unknown = { slug: "not-a-real-category", config: null };

test("resolveCategoryConfig falls back to slug defaults", () => {
  const config = resolveCategoryConfig(ava);
  assert.ok(config.productTypes.length >= 9);
  assert.equal(config.previewAccept?.maxCount, 8);
});

test("resolveCategoryConfig falls back to generic for unknown slugs", () => {
  const config = resolveCategoryConfig(unknown);
  assert.ok(config.productTypes.length > 0);
});

test("stored category config overrides product types", () => {
  const config = resolveCategoryConfig({
    slug: "web-applications",
    config: {
      productTypes: [
        { productType: "API", label: "Custom API", fields: ["platforms"], previewKind: "CODE_DOCS" },
        { productType: "BAD", label: "ignored" },
      ],
      previewAccept: { extensions: [".mp3"], maxBytes: 1024, maxCount: 2 },
    },
  });
  assert.equal(config.productTypes.length, 1);
  assert.equal(config.productTypes[0].label, "Custom API");
  assert.deepEqual(config.previewAccept?.extensions, [".mp3"]);
});

test("findProductTypeConfig matches mediaKind subtypes", () => {
  const config = resolveCategoryConfig(ava);
  const music = findProductTypeConfig(config, "AUDIO", "music");
  assert.equal(music?.label, "Music & instrumentals");
  const sfx = findProductTypeConfig(config, "AUDIO", "sound-effects");
  assert.equal(sfx?.label, "Sound effects");
});

test("sanitizeAttributes strips undeclared keys and coerces values", () => {
  const config = resolveCategoryConfig(ava);
  const typeConfig = findProductTypeConfig(config, "AUDIO", "music")!;
  const { attributes } = sanitizeAttributes(typeConfig, {
    fileFormats: "MP3, WAV",
    duration: "3 min",
    hackerField: "drop me",
    mediaKind: "music",
  });
  assert.equal(attributes.fileFormats, "MP3, WAV");
  assert.equal(attributes.hackerField, undefined);
  assert.equal(attributes.mediaKind, "music");
});

test("sanitizeAttributes drops invalid URLs", () => {
  const config = resolveCategoryConfig({ slug: "ui-kits", config: null });
  const typeConfig = findProductTypeConfig(config, "TEMPLATE", null)!;
  const { attributes } = sanitizeAttributes(typeConfig, { prototypeUrl: "javascript:alert(1)", compatibleSoftware: "Figma" });
  assert.equal(attributes.prototypeUrl, undefined);
  assert.equal(attributes.compatibleSoftware, "Figma");
});

test("resolveProductCategoryFields rejects types not in category", () => {
  const result = resolveProductCategoryFields(web, "AUDIO", { mediaKind: "music" });
  assert.equal(result.ok, false);
});

test("resolveProductCategoryFields resolves media subtype and preview kind", () => {
  const result = resolveProductCategoryFields(ava, "AUDIO", { mediaKind: "music", fileFormats: "MP3" });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.attributes.mediaKind, "music");
    assert.equal(result.previewKind, "AUDIO");
  }
});

test("resolvePreviewKind prefers uploaded media mime", () => {
  const config = resolveCategoryConfig(ava);
  const typeConfig = findProductTypeConfig(config, "AUDIO", "music")!;
  assert.equal(resolvePreviewKind(typeConfig, { previewAssetMime: "video/mp4" }), "VIDEO");
  assert.equal(resolvePreviewKind(typeConfig, { previewAssetMime: "audio/mpeg" }), "AUDIO");
});

test("resolvePreviewKind falls back to NONE for website type without demoUrl", () => {
  const config = resolveCategoryConfig(web);
  const typeConfig = findProductTypeConfig(config, "COMPLETE_APPLICATION", null)!;
  assert.equal(resolvePreviewKind(typeConfig, { demoUrl: null }), "NONE");
  assert.equal(resolvePreviewKind(typeConfig, { demoUrl: "https://demo.com" }), "WEBSITE");
});

test("allowedPreviewKinds includes media kinds for media types", () => {
  const config = resolveCategoryConfig(ava);
  const kinds = allowedPreviewKinds(config, "VIDEO", "footage");
  assert.ok(kinds.has("VIDEO"));
  assert.ok(kinds.has("IMAGE_GALLERY"));
});

test("getPreviewUploadPolicy derives families from product type", () => {
  const policy = getPreviewUploadPolicy({ productType: "AUDIO", attributes: { mediaKind: "music" }, category: ava });
  assert.deepEqual(policy.families, ["audio"]);
  assert.equal(policy.maxCount, 8);
  const videoPolicy = getPreviewUploadPolicy({ productType: "VIDEO", attributes: { mediaKind: "footage" }, category: ava });
  assert.deepEqual(videoPolicy.families, ["video"]);
});

test("mediaKindOf reads attributes safely", () => {
  assert.equal(mediaKindOf({ mediaKind: "lottie" }), "lottie");
  assert.equal(mediaKindOf(null), null);
  assert.equal(mediaKindOf(["x"]), null);
  assert.equal(mediaKindOf({ mediaKind: 5 }), null);
});

test("wizard copy adapts to media product types", async () => {
  const { mediaStepCopy, filesStepCopy, wizardNoun, previewSummary, productTypeHint } = await import("./wizard-copy");
  const audio = { productType: "AUDIO" as const, mediaKind: "music", previewKind: "AUDIO" as const };
  assert.equal(wizardNoun(audio), "music pack");
  const media = mediaStepCopy(audio);
  assert.equal(media.showDemoUrl, false);
  assert.equal(media.showVideoUrl, false);
  assert.match(filesStepCopy(audio).includeHint, /master files/);
  assert.equal(previewSummary(audio).label, "Audio player");
  assert.match(productTypeHint(audio), /audio player/);
});

test("wizard copy keeps demo URL for website-driven types", async () => {
  const { mediaStepCopy, wizardNoun } = await import("./wizard-copy");
  const web = { productType: "COMPLETE_APPLICATION" as const, mediaKind: null, previewKind: "WEBSITE" as const };
  assert.equal(wizardNoun(web), "web application");
  const media = mediaStepCopy(web);
  assert.equal(media.showDemoUrl, true);
  assert.equal(media.demoUrlLabel, "Demo or live website URL");
});

test("wizard copy treats image-gallery design templates as media", async () => {
  const { mediaStepCopy, filesStepCopy } = await import("./wizard-copy");
  const tpl = { productType: "TEMPLATE" as const, mediaKind: null, previewKind: "IMAGE_GALLERY" as const };
  assert.equal(mediaStepCopy(tpl).showDemoUrl, false);
  assert.match(filesStepCopy(tpl).zipDescription, /editable files/);
});

test("previewAcceptHint groups extensions readably", async () => {
  const { previewAcceptHint } = await import("./wizard-copy");
  assert.equal(previewAcceptHint([".mp3", ".wav", ".mp4", ".png"]), "audio, video or images");
  assert.equal(previewAcceptHint([".json"]), "Lottie JSON");
});

test("getProductFilePolicy narrows fileAccept per product type", () => {
  const audio = getProductFilePolicy({ productType: "AUDIO", attributes: { mediaKind: "music" }, category: ava });
  assert.ok(audio.extensions.includes(".zip"));
  assert.ok(audio.extensions.includes(".mp3"));
  assert.ok(audio.extensions.includes(".wav"));
  assert.ok(!audio.extensions.includes(".mp4"));
  assert.ok(!audio.extensions.includes(".json"));
  assert.equal(audio.maxBytes, 1024 * 1024 * 1024);

  const video = getProductFilePolicy({ productType: "VIDEO", attributes: { mediaKind: "footage" }, category: ava });
  assert.ok(video.extensions.includes(".mp4"));
  assert.ok(video.extensions.includes(".webm"));
  assert.ok(video.extensions.includes(".mov"));
  assert.ok(!video.extensions.includes(".mp3"));

  const animation = getProductFilePolicy({ productType: "ANIMATION", attributes: { mediaKind: "lottie" }, category: ava });
  assert.ok(animation.extensions.includes(".json"));
  assert.ok(animation.extensions.includes(".svg"));

  // Categories without fileAccept keep ZIP-only downloads.
  const webPolicy = getProductFilePolicy({ productType: "COMPLETE_APPLICATION", attributes: {}, category: web });
  assert.deepEqual(webPolicy.extensions, [".zip"]);
  assert.equal(webPolicy.maxBytes, 200 * 1024 * 1024);
});

test("fileAcceptHint summarizes accepted formats", () => {
  assert.equal(fileAcceptHint([".zip"]), "ZIP");
  assert.equal(fileAcceptHint([".zip", ".mp3", ".wav", ".flac", ".ogg"]), "ZIP or audio");
  assert.equal(fileAcceptHint([".zip", ".mp4", ".webm", ".mov"]), "ZIP or video");
});
