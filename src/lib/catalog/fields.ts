import type { AttributeFieldDef } from "./types";

/**
 * Central registry of category-aware attribute fields.
 * Only fields that do not already exist as Product columns live here;
 * existing columns (technologies, framework, requirements, demoUrl,
 * videoUrl, documentationUrl) are reused by the form directly.
 */
export const ATTRIBUTE_FIELDS: Record<string, AttributeFieldDef> = {
  database: {
    key: "database",
    label: "Database",
    type: "text",
    placeholder: "e.g. PostgreSQL, MySQL, SQLite, MongoDB",
    maxLength: 300,
  },
  systemRequirements: {
    key: "systemRequirements",
    label: "System requirements",
    type: "textarea",
    placeholder: "Operating systems, runtimes, hardware or browser requirements",
    maxLength: 2000,
  },
  installInstructions: {
    key: "installInstructions",
    type: "textarea",
    label: "Installation instructions",
    placeholder: "How buyers install or deploy the product",
    maxLength: 4000,
    help: "Shown on the product page. Keep secrets and private keys out of these instructions.",
  },
  compatibleSoftware: {
    key: "compatibleSoftware",
    label: "Compatible software",
    type: "text",
    placeholder: "e.g. Photoshop 2024+, Figma, VS Code, Unity 2022+",
    maxLength: 500,
  },
  fileFormats: {
    key: "fileFormats",
    label: "File formats included",
    type: "tags",
    placeholder: "e.g. MP3, WAV, PNG, JSON, FIG",
    help: "Comma or line separated list of delivered formats.",
    maxLength: 600,
  },
  duration: {
    key: "duration",
    label: "Duration / length",
    type: "text",
    placeholder: "e.g. 12 tracks, 45 min total, 30s per clip",
    maxLength: 200,
  },
  resolution: {
    key: "resolution",
    label: "Resolution / quality",
    type: "text",
    placeholder: "e.g. 4K, 1080p, 24-bit/48kHz",
    maxLength: 200,
  },
  frameRate: {
    key: "frameRate",
    label: "Frame rate",
    type: "text",
    placeholder: "e.g. 24 fps, 30 fps, 60 fps",
    maxLength: 100,
  },
  sampleRateBitDepth: {
    key: "sampleRateBitDepth",
    label: "Sample rate & bit depth",
    type: "text",
    placeholder: "e.g. 44.1kHz / 16-bit, 48kHz / 24-bit",
    maxLength: 150,
  },
  assetCount: {
    key: "assetCount",
    label: "Number of included assets",
    type: "number",
    placeholder: "e.g. 120",
    maxLength: 20,
  },
  licenseTerms: {
    key: "licenseTerms",
    label: "Commercial usage & licensing terms",
    type: "textarea",
    placeholder: "What buyers may do with the assets (commercial use, redistribution limits, attribution)",
    maxLength: 3000,
  },
  platforms: {
    key: "platforms",
    label: "Supported platforms",
    type: "tags",
    placeholder: "e.g. Windows, macOS, Web, Shopify, WordPress",
    maxLength: 500,
  },
  osVersions: {
    key: "osVersions",
    label: "Supported OS / app versions",
    type: "text",
    placeholder: "e.g. Android 10+, iOS 15+, Windows 10/11",
    maxLength: 300,
  },
  dependencies: {
    key: "dependencies",
    label: "Dependencies",
    type: "tags",
    placeholder: "e.g. Node.js 18+, PHP 8.1, FFmpeg",
    maxLength: 600,
  },
  exampleUsage: {
    key: "exampleUsage",
    label: "Example usage",
    type: "textarea",
    placeholder: "A short code snippet or usage example buyers can follow",
    maxLength: 4000,
  },
  prototypeUrl: {
    key: "prototypeUrl",
    label: "Interactive prototype URL",
    type: "url",
    placeholder: "https://… (optional)",
    maxLength: 2048,
  },
  screensOrComponents: {
    key: "screensOrComponents",
    label: "Screens / components included",
    type: "number",
    placeholder: "e.g. 40",
    maxLength: 20,
  },
  editableSource: {
    key: "editableSource",
    label: "Editable source files",
    type: "select",
    options: ["Yes — fully editable source included", "Partially editable", "No — exported files only"],
    maxLength: 120,
  },
  fontRequirements: {
    key: "fontRequirements",
    label: "Font requirements",
    type: "text",
    placeholder: "e.g. Inter (included), requires Google Fonts",
    maxLength: 300,
  },
};

export function getAttributeField(key: string): AttributeFieldDef | undefined {
  return ATTRIBUTE_FIELDS[key];
}
