import type { CategoryConfig } from "./types";

const SOFTWARE_FIELDS = [
  "database",
  "systemRequirements",
  "installInstructions",
  "compatibleSoftware",
  "platforms",
  "osVersions",
  "dependencies",
] as const;

const DEV_FIELDS = [
  "platforms",
  "osVersions",
  "dependencies",
  "installInstructions",
  "exampleUsage",
  "systemRequirements",
] as const;

const DESIGN_FIELDS = [
  "compatibleSoftware",
  "fileFormats",
  "screensOrComponents",
  "editableSource",
  "fontRequirements",
] as const;

const MEDIA_AUDIO_FIELDS = [
  "fileFormats",
  "sampleRateBitDepth",
  "duration",
  "assetCount",
  "licenseTerms",
  "compatibleSoftware",
] as const;

const MEDIA_VIDEO_FIELDS = [
  "fileFormats",
  "resolution",
  "frameRate",
  "duration",
  "licenseTerms",
  "compatibleSoftware",
] as const;

const GENERIC_TYPES: CategoryConfig["productTypes"] = [
  { productType: "COMPLETE_APPLICATION", label: "Complete application", fields: SOFTWARE_FIELDS, previewKind: "WEBSITE" },
  { productType: "BUSINESS_SYSTEM", label: "Business system", fields: SOFTWARE_FIELDS, previewKind: "WEBSITE" },
  { productType: "SAAS", label: "SaaS product", fields: SOFTWARE_FIELDS, previewKind: "WEBSITE" },
  { productType: "TEMPLATE", label: "Template", fields: ["compatibleSoftware", "fileFormats", "screensOrComponents", "editableSource", "fontRequirements", "prototypeUrl"], previewKind: "IMAGE_GALLERY" },
  { productType: "UI_COMPONENT", label: "UI component / kit", fields: DESIGN_FIELDS, previewKind: "IMAGE_GALLERY" },
  { productType: "STARTER_PROJECT", label: "Starter project", fields: SOFTWARE_FIELDS, previewKind: "CODE_DOCS" },
  { productType: "API", label: "API", fields: DEV_FIELDS, previewKind: "CODE_DOCS" },
  { productType: "PLUGIN", label: "Plugin / extension", fields: DEV_FIELDS, previewKind: "CODE_DOCS" },
];

const SOFTWARE_CATEGORY_TYPES: CategoryConfig["productTypes"] = [
  { productType: "COMPLETE_APPLICATION", label: "Web application", fields: SOFTWARE_FIELDS, previewKind: "WEBSITE", acceptsPreviewMedia: ["image"] },
  { productType: "SAAS", label: "SaaS platform", fields: SOFTWARE_FIELDS, previewKind: "WEBSITE", acceptsPreviewMedia: ["image"] },
  { productType: "BUSINESS_SYSTEM", label: "Business system", fields: SOFTWARE_FIELDS, previewKind: "WEBSITE", acceptsPreviewMedia: ["image"] },
  { productType: "TEMPLATE", label: "Template", fields: ["compatibleSoftware", "fileFormats", "screensOrComponents", "editableSource", "fontRequirements", "prototypeUrl"], previewKind: "IMAGE_GALLERY", acceptsPreviewMedia: ["image"] },
  { productType: "UI_COMPONENT", label: "UI component / kit", fields: DESIGN_FIELDS, previewKind: "IMAGE_GALLERY", acceptsPreviewMedia: ["image"] },
  { productType: "STARTER_PROJECT", label: "Starter project", fields: SOFTWARE_FIELDS, previewKind: "CODE_DOCS" },
  { productType: "API", label: "API", fields: DEV_FIELDS, previewKind: "CODE_DOCS" },
  { productType: "PLUGIN", label: "Plugin / extension", fields: DEV_FIELDS, previewKind: "CODE_DOCS" },
];

const MOBILE_TYPES: CategoryConfig["productTypes"] = [
  {
    productType: "COMPLETE_APPLICATION",
    label: "Mobile application",
    fields: ["osVersions", "systemRequirements", "compatibleSoftware", "installInstructions", "dependencies"],
    previewKind: "MOBILE_APP",
    acceptsPreviewMedia: ["video", "image"],
  },
  {
    productType: "STARTER_PROJECT",
    label: "App starter / boilerplate",
    fields: SOFTWARE_FIELDS,
    previewKind: "CODE_DOCS",
  },
  {
    productType: "UI_COMPONENT",
    label: "UI kit / screen pack",
    fields: DESIGN_FIELDS,
    previewKind: "IMAGE_GALLERY",
    acceptsPreviewMedia: ["image"],
  },
  {
    productType: "PLUGIN",
    label: "SDK / plugin",
    fields: DEV_FIELDS,
    previewKind: "CODE_DOCS",
  },
];

const MEDIA_TYPES: CategoryConfig["productTypes"] = [
  { productType: "AUDIO", mediaKind: "music", label: "Music & instrumentals", fields: MEDIA_AUDIO_FIELDS, previewKind: "AUDIO", acceptsPreviewMedia: ["audio"] },
  { productType: "AUDIO", mediaKind: "sound-effects", label: "Sound effects", fields: MEDIA_AUDIO_FIELDS, previewKind: "AUDIO", acceptsPreviewMedia: ["audio"] },
  { productType: "AUDIO", mediaKind: "voiceover", label: "Voice-over packs", fields: MEDIA_AUDIO_FIELDS, previewKind: "AUDIO", acceptsPreviewMedia: ["audio"] },
  { productType: "VIDEO", mediaKind: "footage", label: "Stock footage", fields: MEDIA_VIDEO_FIELDS, previewKind: "VIDEO", acceptsPreviewMedia: ["video"] },
  { productType: "VIDEO", mediaKind: "editing-template", label: "Video templates", fields: ["compatibleSoftware", "fileFormats", "resolution", "licenseTerms"], previewKind: "VIDEO", acceptsPreviewMedia: ["video", "image"] },
  { productType: "ANIMATION", mediaKind: "motion-graphics", label: "Motion graphics", fields: MEDIA_VIDEO_FIELDS, previewKind: "ANIMATION", acceptsPreviewMedia: ["video", "image", "lottie"] },
  { productType: "ANIMATION", mediaKind: "logo-animation", label: "Logo animations", fields: MEDIA_VIDEO_FIELDS, previewKind: "ANIMATION", acceptsPreviewMedia: ["video", "image", "lottie"] },
  { productType: "ANIMATION", mediaKind: "lottie", label: "Lottie animations", fields: ["compatibleSoftware", "fileFormats", "duration", "assetCount", "licenseTerms"], previewKind: "ANIMATION", acceptsPreviewMedia: ["lottie", "image", "video"] },
  { productType: "ANIMATION", mediaKind: "three-d", label: "3D animation assets", fields: ["compatibleSoftware", "fileFormats", "resolution", "licenseTerms"], previewKind: "ANIMATION", acceptsPreviewMedia: ["video", "image"] },
];

const DESIGN_TYPES: CategoryConfig["productTypes"] = [
  { productType: "DESIGN_ASSET", mediaKind: "ui-kit", label: "UI kit", fields: DESIGN_FIELDS, previewKind: "IMAGE_GALLERY", acceptsPreviewMedia: ["image", "lottie"] },
  { productType: "DESIGN_ASSET", mediaKind: "design-template", label: "Design template", fields: [...DESIGN_FIELDS, "prototypeUrl"], previewKind: "IMAGE_GALLERY", acceptsPreviewMedia: ["image", "lottie"] },
  { productType: "TEMPLATE", label: "Website / page template", fields: [...DESIGN_FIELDS, "prototypeUrl"], previewKind: "WEBSITE", acceptsPreviewMedia: ["image"] },
  { productType: "STARTER_PROJECT", label: "Design source files", fields: ["compatibleSoftware", "fileFormats", "editableSource", "fontRequirements", "licenseTerms"], previewKind: "IMAGE_GALLERY", acceptsPreviewMedia: ["image"] },
];

const API_TYPES: CategoryConfig["productTypes"] = [
  { productType: "API", label: "API / web service", fields: DEV_FIELDS, previewKind: "CODE_DOCS" },
  { productType: "PLUGIN", label: "Plugin / extension", fields: DEV_FIELDS, previewKind: "CODE_DOCS" },
  { productType: "COMPLETE_APPLICATION", label: "Developer tool", fields: [...DEV_FIELDS, "installInstructions"], previewKind: "WEBSITE", acceptsPreviewMedia: ["image"] },
  { productType: "STARTER_PROJECT", label: "Starter kit / boilerplate", fields: SOFTWARE_FIELDS, previewKind: "CODE_DOCS" },
];

const SOFTWARE_SLUGS = new Set([
  "web-applications",
  "saas",
  "ecommerce",
  "business-systems",
  "admin-dashboards",
  "ai-tools",
  "marketing-seo",
  "finance-accounting",
  "education-elearning",
  "productivity-automation",
  "security-privacy",
  "data-analytics",
  "games-entertainment",
  "wordpress-cms",
  "cloud-devops",
  "no-code-low-code",
  "blockchain-web3",
  "customer-support-helpdesk",
  "human-resources-recruiting",
  "health-wellness",
  "real-estate-property",
]);

/** Default configuration per category slug. Category.config JSON can override this. */
export const CATEGORY_DEFAULTS: Record<string, CategoryConfig> = {
  "web-applications": { productTypes: SOFTWARE_CATEGORY_TYPES, previewAccept: { extensions: [".mp3", ".wav", ".ogg", ".mp4", ".webm", ".png", ".jpg", ".jpeg", ".webp", ".gif"], maxBytes: 100 * 1024 * 1024, maxCount: 6 } },
  "mobile-applications": { productTypes: MOBILE_TYPES, previewAccept: { extensions: [".mp4", ".webm", ".mov", ".png", ".jpg", ".jpeg", ".webp", ".gif"], maxBytes: 200 * 1024 * 1024, maxCount: 4 } },
  "saas": { productTypes: SOFTWARE_CATEGORY_TYPES, previewAccept: { extensions: [".mp4", ".webm", ".png", ".jpg", ".jpeg", ".webp", ".gif"], maxBytes: 100 * 1024 * 1024, maxCount: 4 } },
  "ecommerce": { productTypes: SOFTWARE_CATEGORY_TYPES, previewAccept: { extensions: [".png", ".jpg", ".jpeg", ".webp", ".gif", ".mp4", ".webm"], maxBytes: 100 * 1024 * 1024, maxCount: 6 } },
  "business-systems": { productTypes: SOFTWARE_CATEGORY_TYPES, previewAccept: { extensions: [".png", ".jpg", ".jpeg", ".webp", ".gif", ".mp4", ".webm"], maxBytes: 100 * 1024 * 1024, maxCount: 6 } },
  "admin-dashboards": { productTypes: SOFTWARE_CATEGORY_TYPES, previewAccept: { extensions: [".png", ".jpg", ".jpeg", ".webp", ".gif", ".mp4", ".webm"], maxBytes: 100 * 1024 * 1024, maxCount: 6 } },
  "ai-tools": { productTypes: SOFTWARE_CATEGORY_TYPES, previewAccept: { extensions: [".png", ".jpg", ".jpeg", ".webp", ".gif", ".mp4", ".webm"], maxBytes: 100 * 1024 * 1024, maxCount: 4 } },
  "marketing-seo": { productTypes: SOFTWARE_CATEGORY_TYPES, previewAccept: { extensions: [".png", ".jpg", ".jpeg", ".webp", ".gif", ".mp4", ".webm"], maxBytes: 100 * 1024 * 1024, maxCount: 6 } },
  "finance-accounting": { productTypes: SOFTWARE_CATEGORY_TYPES, previewAccept: { extensions: [".png", ".jpg", ".jpeg", ".webp", ".gif"], maxBytes: 50 * 1024 * 1024, maxCount: 6 } },
  "education-elearning": { productTypes: SOFTWARE_CATEGORY_TYPES, previewAccept: { extensions: [".mp4", ".webm", ".png", ".jpg", ".jpeg", ".webp", ".gif"], maxBytes: 150 * 1024 * 1024, maxCount: 4 } },
  "productivity-automation": { productTypes: SOFTWARE_CATEGORY_TYPES, previewAccept: { extensions: [".png", ".jpg", ".jpeg", ".webp", ".gif", ".mp4", ".webm"], maxBytes: 100 * 1024 * 1024, maxCount: 4 } },
  "security-privacy": { productTypes: SOFTWARE_CATEGORY_TYPES, previewAccept: { extensions: [".png", ".jpg", ".jpeg", ".webp", ".gif"], maxBytes: 50 * 1024 * 1024, maxCount: 4 } },
  "data-analytics": { productTypes: SOFTWARE_CATEGORY_TYPES, previewAccept: { extensions: [".png", ".jpg", ".jpeg", ".webp", ".gif", ".mp4", ".webm"], maxBytes: 100 * 1024 * 1024, maxCount: 6 } },
  "games-entertainment": { productTypes: SOFTWARE_CATEGORY_TYPES, previewAccept: { extensions: [".mp4", ".webm", ".png", ".jpg", ".jpeg", ".webp", ".gif"], maxBytes: 150 * 1024 * 1024, maxCount: 4 } },
  "wordpress-cms": { productTypes: SOFTWARE_CATEGORY_TYPES, previewAccept: { extensions: [".png", ".jpg", ".jpeg", ".webp", ".gif", ".mp4", ".webm"], maxBytes: 100 * 1024 * 1024, maxCount: 6 } },
  "cloud-devops": { productTypes: API_TYPES, previewAccept: { extensions: [".png", ".jpg", ".jpeg", ".webp", ".gif"], maxBytes: 50 * 1024 * 1024, maxCount: 4 } },
  "no-code-low-code": { productTypes: SOFTWARE_CATEGORY_TYPES, previewAccept: { extensions: [".png", ".jpg", ".jpeg", ".webp", ".gif", ".mp4", ".webm"], maxBytes: 100 * 1024 * 1024, maxCount: 4 } },
  "blockchain-web3": { productTypes: SOFTWARE_CATEGORY_TYPES, previewAccept: { extensions: [".png", ".jpg", ".jpeg", ".webp", ".gif"], maxBytes: 50 * 1024 * 1024, maxCount: 4 } },
  "social-media-community": { productTypes: SOFTWARE_CATEGORY_TYPES, previewAccept: { extensions: [".png", ".jpg", ".jpeg", ".webp", ".gif", ".mp4", ".webm"], maxBytes: 100 * 1024 * 1024, maxCount: 6 } },
  "customer-support-helpdesk": { productTypes: SOFTWARE_CATEGORY_TYPES, previewAccept: { extensions: [".png", ".jpg", ".jpeg", ".webp", ".gif"], maxBytes: 50 * 1024 * 1024, maxCount: 4 } },
  "human-resources-recruiting": { productTypes: SOFTWARE_CATEGORY_TYPES, previewAccept: { extensions: [".png", ".jpg", ".jpeg", ".webp", ".gif"], maxBytes: 50 * 1024 * 1024, maxCount: 4 } },
  "health-wellness": { productTypes: SOFTWARE_CATEGORY_TYPES, previewAccept: { extensions: [".png", ".jpg", ".jpeg", ".webp", ".gif"], maxBytes: 50 * 1024 * 1024, maxCount: 4 } },
  "real-estate-property": { productTypes: SOFTWARE_CATEGORY_TYPES, previewAccept: { extensions: [".png", ".jpg", ".jpeg", ".webp", ".gif"], maxBytes: 50 * 1024 * 1024, maxCount: 6 } },
  "apis": { productTypes: API_TYPES, previewAccept: { extensions: [".png", ".jpg", ".jpeg", ".webp", ".gif", ".mp4", ".webm"], maxBytes: 100 * 1024 * 1024, maxCount: 4 } },
  "developer-tools": { productTypes: API_TYPES, previewAccept: { extensions: [".png", ".jpg", ".jpeg", ".webp", ".gif", ".mp4", ".webm"], maxBytes: 100 * 1024 * 1024, maxCount: 4 } },
  "plugins-extensions": { productTypes: API_TYPES, previewAccept: { extensions: [".png", ".jpg", ".jpeg", ".webp", ".gif"], maxBytes: 50 * 1024 * 1024, maxCount: 4 } },
  "ui-kits": { productTypes: DESIGN_TYPES, previewAccept: { extensions: [".png", ".jpg", ".jpeg", ".webp", ".gif", ".json", ".svg"], maxBytes: 50 * 1024 * 1024, maxCount: 8 } },
  "templates": { productTypes: DESIGN_TYPES, previewAccept: { extensions: [".png", ".jpg", ".jpeg", ".webp", ".gif", ".mp4", ".webm", ".json", ".svg"], maxBytes: 100 * 1024 * 1024, maxCount: 8 } },
  "design-resources": { productTypes: DESIGN_TYPES, previewAccept: { extensions: [".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".json", ".mp4", ".webm"], maxBytes: 100 * 1024 * 1024, maxCount: 8 } },
  "audio-video-animation": {
    productTypes: MEDIA_TYPES,
    previewAccept: { extensions: [".mp3", ".wav", ".flac", ".ogg", ".mp4", ".webm", ".mov", ".png", ".jpg", ".jpeg", ".webp", ".gif", ".json", ".svg"], maxBytes: 150 * 1024 * 1024, maxCount: 8 },
    fileAccept: { extensions: [".zip", ".mp3", ".wav", ".flac", ".ogg", ".mp4", ".webm", ".mov", ".json", ".svg"], maxBytes: 1024 * 1024 * 1024 },
  },
};

for (const slug of SOFTWARE_SLUGS) {
  if (!CATEGORY_DEFAULTS[slug]) CATEGORY_DEFAULTS[slug] = { productTypes: SOFTWARE_CATEGORY_TYPES };
}

const GENERIC_CONFIG: CategoryConfig = { productTypes: GENERIC_TYPES };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const PRODUCT_TYPES = new Set(["STARTER_PROJECT", "UI_COMPONENT", "TEMPLATE", "COMPLETE_APPLICATION", "BUSINESS_SYSTEM", "SAAS", "API", "PLUGIN", "AUDIO", "VIDEO", "ANIMATION", "DESIGN_ASSET"]);
const PREVIEW_KINDS = new Set(["NONE", "WEBSITE", "MOBILE_APP", "AUDIO", "VIDEO", "ANIMATION", "IMAGE_GALLERY", "CODE_DOCS"]);
const MEDIA_KINDS = new Set(["audio", "video", "image", "lottie", "document"]);

function sanitizeProductTypeEntry(value: unknown): CategoryConfig["productTypes"][number] | null {
  if (!isRecord(value)) return null;
  const productType = typeof value.productType === "string" && PRODUCT_TYPES.has(value.productType) ? value.productType as CategoryConfig["productTypes"][number]["productType"] : null;
  if (!productType) return null;
  const fields = Array.isArray(value.fields) ? value.fields.filter((f): f is string => typeof f === "string") : [];
  const previewKind = typeof value.previewKind === "string" && PREVIEW_KINDS.has(value.previewKind) ? value.previewKind as CategoryConfig["productTypes"][number]["previewKind"] : "NONE";
  const acceptsPreviewMedia = Array.isArray(value.acceptsPreviewMedia) ? value.acceptsPreviewMedia.filter((m): m is NonNullable<CategoryConfig["productTypes"][number]["acceptsPreviewMedia"]>[number] => typeof m === "string" && MEDIA_KINDS.has(m)) : undefined;
  return {
    productType,
    mediaKind: typeof value.mediaKind === "string" ? value.mediaKind.slice(0, 60) : undefined,
    label: typeof value.label === "string" && value.label.trim() ? value.label.trim().slice(0, 80) : productType,
    fields,
    previewKind,
    acceptsPreviewMedia: acceptsPreviewMedia?.length ? acceptsPreviewMedia : undefined,
  };
}

/** Stored Category.config JSON overrides the slug default when it defines product types. */
export function resolveCategoryConfig(category: { slug: string; config?: unknown }): CategoryConfig {
  const base = CATEGORY_DEFAULTS[category.slug] ?? GENERIC_CONFIG;
  if (!isRecord(category.config) || !Array.isArray(category.config.productTypes)) return base;
  const productTypes = category.config.productTypes.map(sanitizeProductTypeEntry).filter((t): t is NonNullable<typeof t> => t !== null);
  if (!productTypes.length) return base;
  const previewAccept = isRecord(category.config.previewAccept) && Array.isArray(category.config.previewAccept.extensions)
    ? {
        extensions: category.config.previewAccept.extensions.filter((e): e is string => typeof e === "string" && /^\.[a-z0-9]{1,10}$/i.test(e)).slice(0, 40),
        maxBytes: typeof category.config.previewAccept.maxBytes === "number" && category.config.previewAccept.maxBytes > 0 ? Math.min(category.config.previewAccept.maxBytes, 500 * 1024 * 1024) : 100 * 1024 * 1024,
        maxCount: typeof category.config.previewAccept.maxCount === "number" ? Math.min(Math.max(Math.floor(category.config.previewAccept.maxCount), 1), 12) : 6,
      }
    : base.previewAccept;
  const fileAccept = isRecord(category.config.fileAccept) && Array.isArray(category.config.fileAccept.extensions) && category.config.fileAccept.extensions.length
    ? {
        extensions: category.config.fileAccept.extensions.filter((e): e is string => typeof e === "string" && /^\.[a-z0-9]{1,10}$/i.test(e)).slice(0, 40),
        maxBytes: typeof category.config.fileAccept.maxBytes === "number" && category.config.fileAccept.maxBytes > 0 ? Math.min(category.config.fileAccept.maxBytes, 2 * 1024 * 1024 * 1024) : undefined,
      }
    : base.fileAccept;
  return { ...base, productTypes, previewAccept, fileAccept };
}

export function getCategoryProductTypes(config: CategoryConfig) {
  return config.productTypes;
}
