import type { PreviewKind, ProductType } from "@prisma/client";
import type { CategoryProductType, PreviewMediaKind } from "./types";

/**
 * Seller-wizard copy resolved from the selected category product type.
 * Pure functions so the wording stays in one testable place.
 */

export interface WizardContext {
  productType: ProductType | string;
  mediaKind?: string | null;
  previewKind?: PreviewKind | string | null;
  /** Accepted private product-file extensions (lowercase, with dot). */
  fileAccept?: readonly string[];
}

/** What buyers would call this product, e.g. "music pack", "web application". */
export function wizardNoun(ctx: WizardContext): string {
  switch (ctx.productType) {
    case "AUDIO":
      if (ctx.mediaKind === "music") return "music pack";
      if (ctx.mediaKind === "voiceover") return "voice-over pack";
      return "audio & sound effects pack";
    case "VIDEO":
      if (ctx.mediaKind === "footage") return "stock footage collection";
      if (ctx.mediaKind === "editing-template") return "video editing template pack";
      return "video pack";
    case "ANIMATION":
      if (ctx.mediaKind === "lottie") return "Lottie animation pack";
      if (ctx.mediaKind === "motion-graphics") return "motion graphics pack";
      if (ctx.mediaKind === "logo-animation") return "logo animation pack";
      if (ctx.mediaKind === "three-d") return "3D animation asset pack";
      return "animation pack";
    case "DESIGN_ASSET":
      if (ctx.mediaKind === "ui-kit") return "UI kit";
      return "design template";
    case "TEMPLATE": return "template";
    case "UI_COMPONENT": return "UI component / kit";
    case "STARTER_PROJECT": return "starter project";
    case "API": return "API";
    case "PLUGIN": return "plugin / extension";
    case "COMPLETE_APPLICATION": return "web application";
    case "BUSINESS_SYSTEM": return "business system";
    case "SAAS": return "SaaS product";
    default: return "digital product";
  }
}

function isMediaType(ctx: WizardContext) {
  return ctx.productType === "AUDIO" || ctx.productType === "VIDEO" || ctx.productType === "ANIMATION" || ctx.productType === "DESIGN_ASSET";
}

function isDevType(ctx: WizardContext) {
  return ctx.productType === "API" || ctx.productType === "PLUGIN" || ctx.productType === "STARTER_PROJECT";
}

export interface WizardStepCopy {
  eyebrow: string;
  title: string;
  description: string;
}

/** Heading/description for each of the seven wizard steps, adapted to the product type. */
export function wizardStepCopy(stepIndex: number, ctx: WizardContext): WizardStepCopy {
  const noun = wizardNoun(ctx);
  const media = isMediaType(ctx);
  const dev = isDevType(ctx);
  switch (stepIndex) {
    case 0:
      return {
        eyebrow: "Product foundation",
        title: media ? `Tell buyers about your ${noun}` : "Introduce your product",
        description: media
          ? "Name it clearly and pick the product type that matches what buyers will receive."
          : "Start with the details buyers need to understand what you’re offering.",
      };
    case 1:
      return {
        eyebrow: media ? "Asset details" : dev ? "Technical details" : "Product information",
        title: media ? "Describe what’s inside" : "Show what it can do",
        description: media
          ? "Add formats, duration, resolution and licensing details buyers check before purchasing."
          : dev
            ? "List platforms, dependencies, installation and usage details developers need."
            : "Describe the technology, features, and requirements clearly.",
      };
    case 2:
      return media
        ? {
            eyebrow: "Preview media",
            title: "Let buyers preview your work",
            description: "Upload a short sample — buyers can play or view it before purchasing. Add a cover image so your listing looks great.",
          }
        : {
            eyebrow: "Product visuals",
            title: "Give buyers a preview",
            description: "Add a cover image, up to five screenshots, or a live website preview.",
          };
    case 3:
      return {
        eyebrow: "Your offer",
        title: "Set your price and license",
        description: "Choose a price and explain how buyers may use your product.",
      };
    case 4: {
      const fileHint = media
        ? "full-length masters or highest-quality exports"
        : dev
          ? "source code, configs and docs"
          : "source code and setup files";
      const formats = ctx.fileAccept?.length ? ` Accepted formats: ${fileAcceptHint(ctx.fileAccept)}.` : "";
      return {
        eyebrow: "Secure delivery",
        title: "Add your product files",
        description: media && ctx.fileAccept?.some((ext) => ext !== ".zip")
          ? `Upload the files buyers receive after purchase — individual media files or a ZIP package. Include ${fileHint}.${formats}`
          : `Upload the ZIP buyers receive after purchase — include ${fileHint}.${formats}`,
      };
    }
    case 5:
      return {
        eyebrow: media ? "Licensing & support" : "Buyer support",
        title: media ? "Licensing and support details" : "Add version and support details",
        description: media
          ? "Clarify usage rights, versioning and how buyers reach you."
          : "Help buyers understand what’s included and where to get help.",
      };
    case 6:
      return {
        eyebrow: "Final check",
        title: "Review your listing",
        description: "See how buyers will discover your product, then send it to our review team.",
      };
    default:
      return { eyebrow: "", title: "", description: "" };
  }
}

/** Short line under the Product type dropdown explaining the buyer experience. */
export function productTypeHint(ctx: WizardContext): string {
  const noun = wizardNoun(ctx);
  switch (ctx.previewKind) {
    case "AUDIO": return `Buyers get an audio player to preview your ${noun} before buying.`;
    case "VIDEO": return `Buyers get a video player to preview your ${noun} before buying.`;
    case "ANIMATION": return `Buyers get an animation preview for your ${noun}.`;
    case "IMAGE_GALLERY": return `Buyers browse an image gallery of your ${noun}.`;
    case "MOBILE_APP": return `Buyers can try your ${noun} in a phone-frame demo.`;
    case "CODE_DOCS": return `Buyers see documentation and code details for your ${noun}.`;
    case "WEBSITE": return `Buyers can open an interactive preview of your ${noun}.`;
    default: return `Buyers will see your ${noun} in the marketplace.`;
  }
}

const EXT_GROUPS: [RegExp, string][] = [
  [/\.(mp3|wav|flac|ogg|aiff)$/i, "audio"],
  [/\.(mp4|webm|mov|m4v)$/i, "video"],
  [/\.(png|jpe?g|webp|gif|svg)$/i, "images"],
  [/\.json$/i, "Lottie JSON"],
];

/** Human-friendly list of accepted preview formats, e.g. "MP3, WAV audio or MP4 video". */
export function previewAcceptHint(extensions: readonly string[]): string {
  const labels = extensions.map((ext) => {
    const group = EXT_GROUPS.find(([pattern]) => pattern.test(ext));
    return group ? group[1] : ext.replace(/^\./, "").toUpperCase();
  });
  const unique = [...new Set(labels)];
  if (unique.length <= 1) return unique[0] ?? "";
  return `${unique.slice(0, -1).join(", ")} or ${unique[unique.length - 1]}`;
}

export interface MediaStepCopy {
  /** Show the live website demo field (only for website/mobile/docs-driven types). */
  showDemoUrl: boolean;
  demoUrlLabel: string;
  demoUrlHint: string;
  /** Show the optional video walkthrough URL. */
  showVideoUrl: boolean;
  screenshotsTitle: string;
  screenshotsHint: string;
}

function isMediaPreview(ctx: WizardContext) {
  return ctx.previewKind === "AUDIO" || ctx.previewKind === "VIDEO" || ctx.previewKind === "ANIMATION" || ctx.previewKind === "IMAGE_GALLERY";
}

/** Media-step visibility and labels for the selected type. */
export function mediaStepCopy(ctx: WizardContext): MediaStepCopy {
  const media = isMediaType(ctx) || isMediaPreview(ctx);
  const preview = ctx.previewKind;
  const showDemoUrl = preview === "WEBSITE" || preview === "MOBILE_APP" || preview === "CODE_DOCS";
  return {
    showDemoUrl,
    demoUrlLabel: preview === "MOBILE_APP" ? "Hosted web demo URL" : preview === "CODE_DOCS" ? "Live demo URL (optional)" : "Demo or live website URL",
    demoUrlHint: preview === "MOBILE_APP"
      ? "A hosted web build of your app — buyers preview it in a phone frame. Required for an interactive app preview."
      : preview === "CODE_DOCS"
        ? "Optional hosted demo buyers can open alongside your documentation."
        : "Preview updates when you finish entering the URL. If it is blank or blocked, upload a cover image above so buyers can still identify your website.",
    showVideoUrl: !media || ctx.productType === "ANIMATION" || ctx.productType === "VIDEO",
    screenshotsTitle: media ? "Cover image & thumbnails" : "Cover image and screenshots",
    screenshotsHint: media
      ? "Choose up to 6 images: one cover plus 5 extra thumbnails. PNG, JPEG, WebP, or GIF · Up to 10 MB each."
      : "Choose up to 6 images: one cover plus 5 extra screenshots. PNG, JPEG, WebP, or GIF · Up to 10 MB each. If you add only one image, only that image will appear.",
  };
}

/** Friendly list of accepted downloadable-file formats, e.g. "ZIP, audio (MP3, WAV…) or video". */
export function fileAcceptHint(extensions: readonly string[]): string {
  const hasZip = extensions.includes(".zip");
  const media = extensions.filter((ext) => ext !== ".zip");
  const groups = media.map((ext) => {
    const group = EXT_GROUPS.find(([pattern]) => pattern.test(ext));
    return group ? group[1] : ext.replace(/^\./, "").toUpperCase();
  });
  const unique = [...new Set(groups)];
  const parts = [...(hasZip ? ["ZIP"] : []), ...unique];
  if (parts.length <= 1) return parts[0] ?? "";
  return `${parts.slice(0, -1).join(", ")} or ${parts[parts.length - 1]}`;
}

/** Files-step copy describing what the private files should contain. */
export function filesStepCopy(ctx: WizardContext): { includeHint: string; zipDescription: string; acceptHint: string; zipOnly: boolean } {
  const noun = wizardNoun(ctx);
  const acceptHint = ctx.fileAccept?.length ? fileAcceptHint(ctx.fileAccept) : "ZIP";
  const zipOnly = !ctx.fileAccept?.some((ext) => ext !== ".zip");
  if (ctx.productType === "AUDIO") {
    return {
      includeHint: "full-length master files in the formats listed above",
      zipDescription: zipOnly
        ? `The ZIP buyers download should contain the complete ${noun} — not just the preview sample.`
        : `Buyers download these files after purchase — upload the complete ${noun} at full quality, not just the preview sample.`,
      acceptHint,
      zipOnly,
    };
  }
  if (ctx.productType === "VIDEO" || ctx.productType === "ANIMATION") {
    return {
      includeHint: "original project files or highest-quality exports",
      zipDescription: zipOnly
        ? `Include every file buyers paid for — the preview media above is only a sample.`
        : `Buyers download these files after purchase — include every file they paid for. The preview media above is only a sample.`,
      acceptHint,
      zipOnly,
    };
  }
  if (ctx.productType === "DESIGN_ASSET" || ctx.previewKind === "IMAGE_GALLERY") {
    return {
      includeHint: "editable source files plus any required fonts or license notes",
      zipDescription: zipOnly
        ? "Package the editable files buyers need to use the product, as described in your details above."
        : "Upload the editable files buyers need to use the product, as described in your details above.",
      acceptHint,
      zipOnly,
    };
  }
  if (isDevType(ctx)) {
    return {
      includeHint: "source code, configuration and documentation",
      zipDescription: `Include everything needed to install and use the ${noun}.`,
      acceptHint,
      zipOnly,
    };
  }
  return {
    includeHint: "source code and setup files",
    zipDescription: `Include everything buyers need to run or use the ${noun}.`,
    acceptHint,
    zipOnly,
  };
}

/** Support-step heading context. */
export function supportStepCopy(ctx: WizardContext): { title: string; description: string; documentationLabel: string } {
  if (ctx.productType === "AUDIO" || ctx.productType === "VIDEO" || ctx.productType === "ANIMATION" || ctx.productType === "DESIGN_ASSET") {
    return {
      title: "Licensing and support details",
      description: "Clarify usage rights, versioning and how buyers reach you.",
      documentationLabel: "Documentation / license file URL",
    };
  }
  if (isDevType(ctx)) {
    return {
      title: "Documentation and support",
      description: "Point buyers to docs, changelogs and a way to reach you.",
      documentationLabel: "Documentation URL",
    };
  }
  return {
    title: "Add version and support details",
    description: "Help buyers understand what’s included and where to get help.",
    documentationLabel: "Documentation URL",
  };
}

/** What buyers will see for the preview — used by the review-step summary. */
export function previewSummary(ctx: WizardContext): { label: string; detail: string } {
  switch (ctx.previewKind) {
    case "AUDIO": return { label: "Audio player", detail: "Buyers can play and seek your uploaded audio samples." };
    case "VIDEO": return { label: "Video player", detail: "Buyers can watch your uploaded video previews." };
    case "ANIMATION": return { label: "Animation preview", detail: "Buyers can watch video demos or inspect Lottie files." };
    case "IMAGE_GALLERY": return { label: "Image gallery", detail: "Buyers browse your screenshots and design previews." };
    case "MOBILE_APP": return { label: "Phone-frame demo", detail: "Buyers try the hosted web build inside a smartphone frame." };
    case "CODE_DOCS": return { label: "Docs & code", detail: "Buyers see your documentation, requirements and usage details." };
    case "WEBSITE": return { label: "Interactive website", detail: "Buyers can open your live demo in an interactive preview." };
    default: return { label: "Standard listing", detail: "Buyers see your images, description and product details." };
  }
}

export type { CategoryProductType, PreviewMediaKind };
