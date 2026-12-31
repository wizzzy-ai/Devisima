import { test } from "node:test";
import assert from "node:assert/strict";
import { categoryConfigWithSubtypes, subtypeToProductType, type ProductSubtypeRow } from "./subtypes";
import { resolveCategoryConfig } from "./defaults";
import { findProductTypeConfig } from "./index";
import { resolveProductCategoryFields } from "./resolve-product";

const ava = { slug: "audio-video-animation", config: null };

function row(overrides: Partial<ProductSubtypeRow> = {}): ProductSubtypeRow {
  return {
    id: "sub_1",
    categoryId: "cat_1",
    key: "lottie",
    label: "Lottie animations",
    productType: "ANIMATION",
    fields: ["compatibleSoftware", "fileFormats", "duration"],
    previewKind: "ANIMATION",
    acceptsPreviewMedia: ["lottie", "image"],
    enabled: true,
    order: 8,
    ...overrides,
  };
}

test("subtypeToProductType maps a DB row to a category product type", () => {
  const type = subtypeToProductType(row());
  assert.equal(type.mediaKind, "lottie");
  assert.equal(type.label, "Lottie animations");
  assert.equal(type.productType, "ANIMATION");
  assert.equal(type.previewKind, "ANIMATION");
  assert.deepEqual(type.fields, ["compatibleSoftware", "fileFormats", "duration"]);
  assert.deepEqual(type.acceptsPreviewMedia, ["lottie", "image"]);
});

test("categoryConfigWithSubtypes replaces mediaKind entries with DB rows", () => {
  const rows = [row(), row({ id: "sub_2", key: "music", label: "Music", productType: "AUDIO", previewKind: "AUDIO", acceptsPreviewMedia: ["audio"] })];
  const config = categoryConfigWithSubtypes(ava, rows);
  const resolved = resolveCategoryConfig({ slug: ava.slug, config });
  assert.equal(resolved.productTypes.length, 2);
  assert.deepEqual(resolved.productTypes.map((t) => t.mediaKind), ["lottie", "music"]);
  // Non-subtype config (previewAccept/fileAccept) is preserved from defaults.
  assert.ok(resolved.previewAccept?.extensions.includes(".mp3"));
  assert.ok(resolved.fileAccept?.extensions.includes(".zip"));
});

test("hydrated config drives field validation and preview kind for a subtype", () => {
  const rows = [row()];
  const config = categoryConfigWithSubtypes(ava, rows);
  const resolved = resolveCategoryConfig({ slug: ava.slug, config });
  const typeConfig = findProductTypeConfig(resolved, "ANIMATION", "lottie");
  assert.equal(typeConfig?.label, "Lottie animations");

  const result = resolveProductCategoryFields({ slug: ava.slug, config }, "ANIMATION", {
    mediaKind: "lottie",
    compatibleSoftware: "After Effects",
    fileFormats: "JSON",
    duration: "0:30",
  });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.attributes.mediaKind, "lottie");
    assert.equal(result.previewKind, "ANIMATION");
  }
});

test("unknown mediaKind falls back gracefully in hydrated config", () => {
  const config = categoryConfigWithSubtypes(ava, [row()]);
  const resolved = resolveCategoryConfig({ slug: ava.slug, config });
  const typeConfig = findProductTypeConfig(resolved, "ANIMATION", "does-not-exist");
  assert.equal(typeConfig?.mediaKind, "lottie");
});
