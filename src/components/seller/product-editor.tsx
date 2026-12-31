"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Product, ProductAsset } from "@prisma/client";
import { ArrowRight, Check, CheckCircle2, Circle, Clock3, LoaderCircle, PackageCheck, Play } from "lucide-react";
import { WebsitePreview } from "@/components/marketplace/website-preview";
import { formatProductListItems, parseProductListText } from "@/lib/products/list-format";
import { productDraftRetentionDays } from "@/lib/products/draft-retention";
import {
  ATTRIBUTE_FIELDS,
  fileAcceptHint,
  filesStepCopy,
  findProductTypeConfig,
  mediaStepCopy,
  previewAcceptHint,
  previewSummary,
  productTypeHint,
  resolveCategoryConfig,
  supportStepCopy,
  wizardNoun,
  wizardStepCopy,
} from "@/lib/catalog";
import type { CategoryProductType, PreviewMediaKind } from "@/lib/catalog";
import { getProductFilePolicy } from "@/lib/catalog/resolve-product";
import { PricingAssistant } from "@/components/assistant/seller-intelligence";
import { TagInput } from "@/components/seller/tag-input";
import { buildTagSuggestions, normalizeProductTags, type MarketplaceTagRecord, type TagSuggestionContext } from "@/lib/catalog/tag-suggestions";
import FuseButton from "./FuseButton";

type Category = { id: string; name: string; slug: string; config?: unknown };
type EditableProduct = Product & { assets: Pick<ProductAsset, "id" | "kind" | "fileName" | "sizeBytes" | "isCover" | "mimeType">[] };
type AssetItem = Pick<ProductAsset, "id" | "kind" | "fileName" | "sizeBytes" | "isCover" | "mimeType">;
type ZipUploadProgress = { fileName: string; percentage: number; phase: "uploading" | "finalizing" | "complete" };
type PendingImage = { key: string; file: File; previewUrl: string; status: "uploading" | "error" };
type Values = {
  title: string; shortDescription: string; description: string; categoryId: string; productType: Product["productType"];
  price: number; compareAtPrice: string | number; licenseType: Product["licenseType"]; framework: string;
  technologies: string; features: string; tags: string[]; requirements: string; demoUrl: string;
  videoUrl: string; documentationUrl: string; version: string; changelog: string; supportPeriod: string; supportInformation: string;
  documentationSummary: string;
};
const productEditorSteps = ["Basics", "Details", "Media", "Pricing", "Files", "Version & support", "Review"];

function isPreviewableUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function uploadWithProgress(
  url: string,
  method: "POST" | "PUT",
  body: File | FormData,
  headers: Record<string, string>,
  onProgress: (percentage: number) => void,
) {
  return new Promise<XMLHttpRequest>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open(method, url);
    for (const [name, value] of Object.entries(headers)) request.setRequestHeader(name, value);
    request.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    });
    request.addEventListener("load", () => resolve(request));
    request.addEventListener("error", () => reject(new Error("The file upload connection failed.")));
    request.addEventListener("abort", () => reject(new Error("The file upload was cancelled.")));
    request.send(body);
  });
}

export function ProductEditor({ categories, product, initialStep = 0, marketplaceTags = [] }: { categories: Category[]; product?: EditableProduct; initialStep?: number; marketplaceTags?: MarketplaceTagRecord[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [imageUploadsPending, setImageUploadsPending] = useState(false);
  const [draftSavePending, setDraftSavePending] = useState(false);
  const productActionsDisabled = busy || draftSavePending || imageUploadsPending;
  const [message, setMessage] = useState("");
  const [zipUploadProgress, setZipUploadProgress] = useState<ZipUploadProgress | null>(null);
  const [pendingReview, setPendingReview] = useState(product?.status === "PENDING_REVIEW");
  const [productStatus, setProductStatus] = useState<Product["status"]>(product?.status || "DRAFT");
  const productStatusRef = useRef<Product["status"]>(product?.status || "DRAFT");
  const [id, setId] = useState(product?.id || "");
  const [duplicateProductId, setDuplicateProductId] = useState<string | null>(null);
  const [assets, setAssets] = useState<AssetItem[]>(product?.assets || []);
  const [pendingImages, setPendingImages] = useState<PendingImage[]>([]);
  const pendingImagesRef = useRef<PendingImage[]>([]);
  const [pendingProductFiles, setPendingProductFiles] = useState<File[]>([]);
  const [previewDemoUrl, setPreviewDemoUrl] = useState(product?.demoUrl || "");
  const previewUpdateTimeout = useRef<number | null>(null);
  const saveInFlight = useRef<Promise<string | null> | null>(null);
  const [step, setStep] = useState(Math.min(Math.max(initialStep, 0), productEditorSteps.length - 1));
  const [values, setValues] = useState<Values>({
    title: product?.title || "", shortDescription: product?.shortDescription || "", description: product?.description || "",
    categoryId: product?.categoryId || categories[0]?.id || "", productType: product?.productType || "TEMPLATE", price: product?.price || 0,
    compareAtPrice: product?.compareAtPrice ?? "", licenseType: product?.licenseType || "PERSONAL", framework: product?.framework || "",
    technologies: (product?.technologies || []).join(", "), features: formatProductListItems(product?.features || []).join("\n"), tags: normalizeProductTags(product?.tags ?? []),
    requirements: formatProductListItems(product?.requirements || []).join("\n"), demoUrl: product?.demoUrl || "",
    videoUrl: product?.videoUrl || "", documentationUrl: product?.documentationUrl || "", version: product?.version || "1.0.0",
    changelog: product?.changelog || "", supportPeriod: product?.supportPeriod || "", supportInformation: product?.supportInformation || "",
    documentationSummary: product?.documentationSummary || "",
  });
  const [attributes, setAttributes] = useState<Record<string, string>>(() => {
    const stored = product?.attributes;
    if (typeof stored !== "object" || stored === null || Array.isArray(stored)) return {};
    return Object.fromEntries(
      Object.entries(stored as Record<string, unknown>)
        .filter((entry): entry is [string, string] => typeof entry[1] === "string"),
    );
  });
  const selectedCategory = categories.find((category) => category.id === values.categoryId);
  const categoryConfig = resolveCategoryConfig({ slug: selectedCategory?.slug ?? "", config: selectedCategory?.config });
  const productTypeOptions = categoryConfig.productTypes;
  const activeTypeConfig: CategoryProductType | undefined = findProductTypeConfig(categoryConfig, values.productType, attributes.mediaKind) ?? productTypeOptions[0];
  // The resolved type config is the source of truth — values.productType can be
  // stale when a category has several entries sharing one ProductType enum.
  const effectiveProductType = activeTypeConfig?.productType ?? values.productType;
  const activeSubtypeKey = attributes.mediaKind ?? activeTypeConfig?.mediaKind ?? null;
  const activeSubtypeLabel = activeSubtypeKey ? activeTypeConfig?.label ?? null : null;
  const isSoftwareListing = !["AUDIO", "VIDEO", "ANIMATION", "DESIGN_ASSET"].includes(effectiveProductType);
  const previewAssets = assets.filter((asset) => asset.kind === "PREVIEW");
  const previewAccept = categoryConfig.previewAccept;
  const filePolicy = getProductFilePolicy({
    productType: effectiveProductType,
    attributes,
    category: { slug: selectedCategory?.slug ?? "", config: selectedCategory?.config },
  });
  const fileAccept = filePolicy.extensions;
  const fileAcceptLabel = fileAcceptHint(fileAccept);
  const wizardCtx = {
    productType: effectiveProductType,
    mediaKind: attributes.mediaKind ?? activeTypeConfig?.mediaKind ?? null,
    previewKind: activeTypeConfig?.previewKind ?? null,
    fileAccept,
  };
  const productNoun = wizardNoun(wizardCtx);
  const mediaCopy = mediaStepCopy(wizardCtx);
  const filesCopy = filesStepCopy(wizardCtx);
  const supportCopy = supportStepCopy(wizardCtx);
  const previewSummaryCopy = previewSummary(wizardCtx);
  useEffect(() => {
    pendingImagesRef.current = pendingImages;
  }, [pendingImages]);
  useEffect(() => () => {
    if (previewUpdateTimeout.current !== null) window.clearTimeout(previewUpdateTimeout.current);
    pendingImagesRef.current.forEach((image) => URL.revokeObjectURL(image.previewUrl));
  }, []);
  const set = (key: keyof Values, value: string) => setValues((old) => ({ ...old, [key]: key === "price" ? Number(value) || 0 : value }));
  const setTags = (tags: string[]) => setValues((old) => ({ ...old, tags }));
  const setAttribute = (key: string, value: string) => setAttributes((old) => ({ ...old, [key]: value }));
  const tagContext = useMemo<TagSuggestionContext>(() => ({
    category: selectedCategory ? { id: selectedCategory.id, slug: selectedCategory.slug, name: selectedCategory.name } : null,
    productType: effectiveProductType,
    subtypeKey: activeSubtypeKey,
    subtypeLabel: activeSubtypeLabel,
    selectedTags: values.tags,
    title: values.title,
    shortDescription: values.shortDescription,
    description: values.description,
    framework: values.framework,
    technologies: values.technologies,
    features: values.features,
    requirements: values.requirements,
    attributes,
    licenseType: values.licenseType,
    demoUrl: values.demoUrl,
    videoUrl: values.videoUrl,
    documentationUrl: values.documentationUrl,
    documentationSummary: values.documentationSummary,
    marketplaceTags,
  }), [
    selectedCategory,
    effectiveProductType,
    attributes,
    activeSubtypeKey,
    activeSubtypeLabel,
    values,
    marketplaceTags,
  ]);
  const tagSuggestions = useMemo(() => buildTagSuggestions(tagContext), [tagContext]);
  async function suggestTagsWithAi() {
    const response = await fetch("/api/ai/intelligence", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        feature: "tags",
        draft: {
          categoryId: selectedCategory?.id ?? null,
          categorySlug: selectedCategory?.slug ?? null,
          categoryName: selectedCategory?.name ?? null,
          productType: effectiveProductType,
          subtypeKey: activeSubtypeKey,
          subtypeLabel: activeSubtypeLabel,
          selectedTags: values.tags,
          title: values.title,
          shortDescription: values.shortDescription,
          description: values.description,
          framework: values.framework,
          technologies: values.technologies,
          features: values.features,
          requirements: values.requirements,
          attributes,
          licenseType: values.licenseType,
          demoUrl: values.demoUrl,
          videoUrl: values.videoUrl,
          documentationUrl: values.documentationUrl,
          documentationSummary: values.documentationSummary,
        },
      }),
    });
    const data = await response.json().catch(() => null) as { tags?: unknown; message?: string } | null;
    if (!response.ok) throw new Error(data?.message || "Devi AI could not suggest tags.");
    return Array.isArray(data?.tags) ? data.tags.filter((tag): tag is string => typeof tag === "string") : [];
  }
  const MEDIA_EXTENSIONS: Record<PreviewMediaKind, string[]> = {
    audio: [".mp3", ".wav", ".flac", ".ogg", ".aiff"],
    video: [".mp4", ".webm", ".mov", ".m4v"],
    image: [".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"],
    lottie: [".json"],
    document: [],
  };
  const acceptedPreviewExtensions = (() => {
    const accepted = activeTypeConfig?.acceptsPreviewMedia;
    if (!accepted?.length || !previewAccept?.extensions.length) return previewAccept?.extensions ?? [];
    const allowed = new Set(accepted.flatMap((kind) => MEDIA_EXTENSIONS[kind] ?? []));
    const narrowed = previewAccept.extensions.filter((ext) => allowed.has(ext.toLowerCase()));
    return narrowed.length ? narrowed : previewAccept.extensions;
  })();
  const selectCategory = (categoryId: string) => {
    const category = categories.find((item) => item.id === categoryId);
    const config = resolveCategoryConfig({ slug: category?.slug ?? "", config: category?.config });
    const fallback = config.productTypes[0];
    const stillValid = findProductTypeConfig(config, values.productType, attributes.mediaKind) ?? findProductTypeConfig(config, values.productType, null);
    set("categoryId", categoryId);
    // If the current product type does not exist in the new category, fall back
    // to its first type. Other attribute values are preserved for reuse.
    if (!stillValid && fallback) {
      setValues((old) => ({ ...old, productType: fallback.productType }));
      setAttributes((old) => {
        const next = { ...old };
        if (fallback.mediaKind) next.mediaKind = fallback.mediaKind;
        else delete next.mediaKind;
        return next;
      });
    }
  };
  const selectProductType = (index: number) => {
    const option = productTypeOptions[index];
    if (!option) return;
    setValues((old) => ({ ...old, productType: option.productType }));
    setAttributes((old) => {
      const next = { ...old };
      if (option.mediaKind) next.mediaKind = option.mediaKind;
      else delete next.mediaKind;
      return next;
    });
  };
  const normalizeListField = (key: "features" | "requirements", value: string) => {
    setValues((old) => ({ ...old, [key]: formatProductListItems([value]).join("\n") }));
  };
  const updatePreviewUrl = (value: string, immediate = false) => {
    const nextUrl = value.trim();
    if (previewUpdateTimeout.current !== null) {
      window.clearTimeout(previewUpdateTimeout.current);
      previewUpdateTimeout.current = null;
    }
    if (!isPreviewableUrl(nextUrl)) {
      setPreviewDemoUrl("");
      return;
    }
    if (immediate) {
      setPreviewDemoUrl(nextUrl);
      return;
    }
    previewUpdateTimeout.current = window.setTimeout(() => {
      setPreviewDemoUrl(nextUrl);
      previewUpdateTimeout.current = null;
    }, 700);
  };
  const inputClass = "mt-2 w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/10";
  const label = (title: string, key: keyof Values, type = "text", placeholder = "", hint?: string) => (
    <label className="block text-sm font-semibold text-foreground">
      {title}
      <input className={inputClass} type={type} value={values[key] as string | number} placeholder={placeholder} onChange={(e) => set(key, e.target.value)} />
      {hint && <span className="mt-2 block text-xs font-normal leading-5 text-muted-foreground">{hint}</span>}
    </label>
  );
  const steps = productEditorSteps;
  const stepDetails = steps.map((_, index) => wizardStepCopy(index, wizardCtx));

  async function save(navigateAfterCreate = true) {
    if (saveInFlight.current) return saveInFlight.current;
    const saveTask = (async () => {
      setBusy(true); setMessage(""); setDuplicateProductId(null);
      try {
        const payload = { ...values, attributes, compareAtPrice: values.compareAtPrice === "" ? null : Number(values.compareAtPrice), technologies: values.technologies.split(",").map((x) => x.trim()).filter(Boolean), features: parseProductListText(values.features), tags: normalizeProductTags(values.tags), requirements: parseProductListText(values.requirements) };
        const response = await fetch(id ? `/api/seller/products/${id}` : "/api/seller/products", { method: id ? "PATCH" : "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
        const data = await response.json() as { message?: string; status?: Product["status"]; product?: { id?: string; status?: Product["status"] }; existingProductId?: string };
        if (!response.ok) {
          setDuplicateProductId(typeof data.existingProductId === "string" ? data.existingProductId : null);
          throw new Error(data.message || "Product could not be saved.");
        }
        const savedId = id || data.product?.id;
        if (!savedId) throw new Error("The product was saved, but its listing ID was missing. Refresh to check your products.");
        setPendingReview(false);
        const savedStatus = data.status || data.product?.status || (!id ? "DRAFT" : productStatusRef.current);
        productStatusRef.current = savedStatus;
        setProductStatus(savedStatus);
        setId(savedId); setMessage(data.message || "Draft saved.");
        if (!id && navigateAfterCreate) router.replace(`/seller/products/${savedId}/edit?step=${step}`, { scroll: false });
        return savedId;
      } catch (error) { setMessage(error instanceof Error ? error.message : "Product could not be saved."); return null; }
      finally { setBusy(false); }
    })();
    saveInFlight.current = saveTask;
    try {
      return await saveTask;
    } finally {
      if (saveInFlight.current === saveTask) saveInFlight.current = null;
    }
  }
  async function removeDraftFiles(productId: string) {
    const response = await fetch(`/api/seller/products/${productId}/assets/draft-files`, { method: "DELETE" });
    const data = await response.json() as { message?: string; deletedCount?: number };
    if (!response.ok) throw new Error(data.message || "Could not remove product files from this draft.");
    setAssets((old) => old.filter((asset) => asset.kind !== "FILE"));
    setZipUploadProgress(null);
    return data.deletedCount || 0;
  }
  async function saveDraft() {
    if (busy) return false;
    const isNewProduct = !id;
    const productId = await save(false);
    if (!productId) return false;
    setBusy(true);
    try {
      if (productStatusRef.current === "DRAFT") await removeDraftFiles(productId);
      setPendingProductFiles([]);
      setZipUploadProgress(null);
      setMessage(`Draft saved. It will be deleted if it is not submitted within ${productDraftRetentionDays} days. Your product files were not saved; choose them again when you submit.`);
      if (isNewProduct) router.replace(`/seller/products/${productId}/edit?step=${step}`, { scroll: false });
      return true;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The draft was saved, but its product files could not be removed.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function upload(kind: "IMAGE" | "FILE" | "PREVIEW", file?: File, existingProductId?: string): Promise<boolean> {
    if (!file) return false;
    if (kind === "PREVIEW") {
      if (acceptedPreviewExtensions.length) {
        const allowed = acceptedPreviewExtensions.some((ext) => file.name.toLowerCase().endsWith(ext.toLowerCase()));
        if (!allowed) {
          setMessage(`This file format is not accepted for previews. Use: ${previewAcceptHint(acceptedPreviewExtensions)}.`);
          return false;
        }
      }
      if (previewAccept && file.size > previewAccept.maxBytes) {
        setMessage(`Preview files must be ${Math.floor(previewAccept.maxBytes / (1024 * 1024))} MB or smaller.`);
        return false;
      }
      if (previewAssets.length >= (previewAccept?.maxCount ?? 0)) {
        setMessage(`A product can have up to ${previewAccept?.maxCount ?? 0} preview files.`);
        return false;
      }
    }
    if (kind === "FILE") {
      if (!file.size) {
        setMessage("The selected file is empty.");
        return false;
      }
      if (file.size > filePolicy.maxBytes) {
        setMessage(`Product files must be ${Math.floor(filePolicy.maxBytes / (1024 * 1024))} MB or smaller.`);
        return false;
      }
      const allowedExt = fileAccept.some((ext) => file.name.toLowerCase().endsWith(ext.toLowerCase()));
      if (!allowedExt) {
        setMessage(`This file format is not accepted for this product. Use: ${fileAcceptLabel}.`);
        return false;
      }
      const currentFileCount = (productStatusRef.current === "DRAFT" ? 0 : assets.filter((asset) => asset.kind === "FILE").length) + pendingProductFiles.length;
      if (currentFileCount >= filePolicy.maxCount) {
        setMessage(`A product can have up to ${filePolicy.maxCount} private product files.`);
        return false;
      }
      if (pendingProductFiles.some((pendingFile) => pendingFile.name === file.name && pendingFile.size === file.size)) {
        setMessage("This file is already selected. Choose a different file or remove the selected copy first.");
        return false;
      }
      setPendingProductFiles((old) => [...old, file]);
      setZipUploadProgress(null);
      setMessage(`${file.name} is ready. It will only be uploaded when you submit for review.`);
      return true;
    }
    const isNewProduct = !id;
    const productId = existingProductId || id || (await save(false)) || "";
    if (!productId) return false;
    setBusy(true); setMessage("");
    let uploadSucceeded = false;
    try {
      if (productStatusRef.current === "DRAFT") await removeDraftFiles(productId);
      const planResponse = await fetch(`/api/seller/products/${productId}/assets/upload-url`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, fileName: file.name, mimeType: file.type, sizeBytes: file.size }),
      });
      const plan = await planResponse.json() as {
        mode?: "direct" | "local";
        uploadUrl?: string;
        uploadToken?: string;
        headers?: Record<string, string>;
        message?: string;
      };
      if (!planResponse.ok) throw new Error(plan.message || "Upload could not be authorized.");
      let uploadedAsset: AssetItem | undefined;
      if (plan.mode === "direct") {
        if (!plan.uploadUrl || !plan.uploadToken) throw new Error("The server returned an invalid private upload plan.");
        const uploadResponse = await uploadWithProgress(plan.uploadUrl, "PUT", file, plan.headers || {}, () => {});
        if (uploadResponse.status < 200 || uploadResponse.status >= 300) throw new Error("The file could not be uploaded to private storage.");
        const response = await fetch(`/api/seller/products/${productId}/assets`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ uploadToken: plan.uploadToken, kind }),
        });
        const result = await response.json() as { asset?: AssetItem; message?: string };
        if (!response.ok || !result.asset) throw new Error(result.message || "Upload could not be finalized.");
        uploadedAsset = result.asset;
      } else {
        if (plan.mode !== "local") throw new Error("The server returned an invalid upload plan.");
        const form = new FormData();
        form.set("kind", kind);
        form.set("file", file);
        const response = await uploadWithProgress(
          `/api/seller/products/${productId}/assets`,
          "POST",
          form,
          {},
          () => {},
        );
        const result = JSON.parse(response.responseText) as { asset?: AssetItem; message?: string };
        if (response.status < 200 || response.status >= 300 || !result.asset) {
          throw new Error(result.message || "Upload failed.");
        }
        uploadedAsset = result.asset;
      }
      if (!uploadedAsset) throw new Error("The uploaded file could not be verified.");
      setAssets((old) => [...old.map((asset) => kind === "IMAGE" && uploadedAsset.isCover ? { ...asset, isCover: false } : asset), uploadedAsset]);
      setMessage(`${uploadedAsset.fileName} uploaded.`);
      uploadSucceeded = true;
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Upload failed.");
    }
    finally {
      setBusy(false);
      if (isNewProduct && uploadSucceeded) {
        router.replace(`/seller/products/${productId}/edit?step=${step}`, { scroll: false });
      }
    }
    return uploadSucceeded;
  }
  async function uploadScreenshots(files: File[]) {
    if (!files.length) return;
    const currentImageCount = assets.filter((asset) => asset.kind === "IMAGE").length;
    const remainingCount = 6 - currentImageCount;
    if (files.length > remainingCount) {
      setMessage(`You can add ${remainingCount} more screenshot${remainingCount === 1 ? "" : "s"}. A listing can have one cover and up to 5 additional screenshots.`);
      return;
    }
    const duplicate = files.find((file) => assets.some((asset) => asset.kind === "IMAGE" && asset.fileName === file.name && asset.sizeBytes === file.size));
    if (duplicate) {
      setMessage(`${duplicate.name} is already uploaded. Choose a different screenshot.`);
      return;
    }
    const selectedSignatures = files.map((file) => `${file.name}:${file.size}`);
    if (new Set(selectedSignatures).size !== selectedSignatures.length) {
      setMessage("The same screenshot was selected more than once. Remove duplicates and try again.");
      return;
    }
    const previews = files.map((file) => ({
      key: `${file.name}:${file.size}:${file.lastModified}`,
      file,
      previewUrl: URL.createObjectURL(file),
      status: "uploading" as const,
    }));
    setPendingImages((old) => [...old, ...previews]);
    setImageUploadsPending(true);
    const productId = id || (await save(false)) || "";
    if (!productId) {
      setPendingImages((old) => old.map((item) => previews.some((preview) => preview.key === item.key) ? { ...item, status: "error" } : item));
      setImageUploadsPending(false);
      return;
    }
    try {
      await Promise.all(previews.map(async (preview) => {
        const uploaded = await upload("IMAGE", preview.file, productId);
        if (uploaded) {
          URL.revokeObjectURL(preview.previewUrl);
          setPendingImages((old) => old.filter((item) => item.key !== preview.key));
        } else {
          setPendingImages((old) => old.map((item) => item.key === preview.key ? { ...item, status: "error" } : item));
        }
      }));
    } finally {
      setImageUploadsPending(false);
    }
  }
  async function removeAsset(asset: AssetItem) {
    if (!id || !window.confirm(`Remove ${asset.fileName}?`)) return;
    setBusy(true); setMessage("");
    try {
      if (asset.kind === "FILE" && productStatusRef.current === "DRAFT") {
        await removeDraftFiles(id);
        setMessage("The saved file was removed from your draft. Select it again when you submit.");
        router.refresh();
        return;
      }
      const response = await fetch(`/api/seller/products/${id}/assets/${asset.id}`, { method: "DELETE" }); const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not remove file.");
      setAssets((old) => old.filter((item) => item.id !== asset.id));
      if (asset.kind === "FILE") setZipUploadProgress(null);
      setMessage(data.message); router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not remove file."); }
    finally { setBusy(false); }
  }
  async function setCover(asset: AssetItem) {
    if (!id || asset.kind !== "IMAGE") return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch(`/api/seller/products/${id}/assets/${asset.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ isCover: true }) }); const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not update cover image.");
      setAssets((old) => old.map((item) => item.kind === "IMAGE" ? { ...item, isCover: item.id === asset.id } : item)); setMessage(data.message); router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not update cover image."); }
    finally { setBusy(false); }
  }
  async function submit() {
    const isNewProduct = !id;
    const filesToSubmit = [...pendingProductFiles];
    const productId = await save(false); if (!productId) return;
    setBusy(true); setMessage("");
    try {
      if (productStatusRef.current === "DRAFT") {
        await removeDraftFiles(productId);
        if (!filesToSubmit.length) {
          setMessage("Draft product files are not stored. Choose your files again before submitting for review.");
          return;
        }
      }

      let response: Response;
      if (filesToSubmit.length) {
        async function createUploadPlan(file: File) {
          const planResponse = await fetch(`/api/seller/products/${productId}/assets/upload-url`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ kind: "FILE", fileName: file.name, mimeType: file.type, sizeBytes: file.size }),
          });
          const plan = await planResponse.json() as {
            mode?: "direct" | "local";
            uploadUrl?: string;
            uploadToken?: string;
            headers?: Record<string, string>;
            message?: string;
          };
          if (!planResponse.ok) throw new Error(plan.message || "File upload could not be authorized.");
          return plan;
        }

        const firstPlan = await createUploadPlan(filesToSubmit[0]);
        if (firstPlan.mode === "direct") {
          const uploadTokens: string[] = [];
          for (const [index, file] of filesToSubmit.entries()) {
            const plan = index === 0 ? firstPlan : await createUploadPlan(file);
            if (plan.mode !== "direct" || !plan.uploadUrl || !plan.uploadToken) {
              throw new Error("The server returned an invalid private upload plan.");
            }
            setZipUploadProgress({ fileName: file.name, percentage: 0, phase: "uploading" });
            const uploadResponse = await uploadWithProgress(
              plan.uploadUrl,
              "PUT",
              file,
              plan.headers || {},
              (percentage) => setZipUploadProgress({ fileName: file.name, percentage, phase: "uploading" }),
            );
            if (uploadResponse.status < 200 || uploadResponse.status >= 300) throw new Error(`The file "${file.name}" could not be uploaded to private storage.`);
            uploadTokens.push(plan.uploadToken);
          }
          const lastFile = filesToSubmit[filesToSubmit.length - 1];
          setZipUploadProgress({ fileName: lastFile.name, percentage: 100, phase: "finalizing" });
          response = await fetch(`/api/seller/products/${productId}/submit`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ uploadTokens }),
          });
        } else if (firstPlan.mode === "local") {
          const form = new FormData();
          for (const file of filesToSubmit) form.append("files", file);
          response = await fetch(`/api/seller/products/${productId}/submit`, { method: "POST", body: form });
        } else {
          throw new Error("The server returned an invalid upload plan.");
        }
      } else {
        response = await fetch(`/api/seller/products/${productId}/submit`, { method: "POST" });
      }

      const data = await response.json() as { message?: string; assets?: AssetItem[] };
      if (!response.ok) throw new Error(data.message || "Submission failed.");
      const submittedAssets = data.assets || [];
      if (submittedAssets.length) setAssets((old) => [...old, ...submittedAssets]);
      setPendingProductFiles([]);
      setPendingReview(true);
      productStatusRef.current = "PENDING_REVIEW";
      setProductStatus("PENDING_REVIEW");
      setZipUploadProgress(filesToSubmit.length ? { fileName: filesToSubmit[filesToSubmit.length - 1].name, percentage: 100, phase: "complete" } : null);
      setMessage(data.message || "Your product has been submitted for review.");
      router.refresh();
      if (isNewProduct) router.replace(`/seller/products/${productId}/edit?step=${step}`, { scroll: false });
    }
    catch (error) {
      setZipUploadProgress(null);
      setMessage(error instanceof Error ? error.message : "Submission failed.");
    }
    finally { setBusy(false); }
  }

  if (pendingReview) {
    const privateFiles = assets.filter((asset) => asset.kind === "FILE");

    return (
      <section className="mx-auto max-w-6xl px-4 py-8 pb-16 sm:px-8 sm:py-12">
        <div className="overflow-hidden rounded-[2rem] border border-border bg-card shadow-lg">
          <div className="relative isolate overflow-hidden bg-primary px-6 py-9 text-primary-foreground sm:px-10 sm:py-12">
            <div className="pointer-events-none absolute -right-16 -top-32 -z-10 h-72 w-72 rounded-full border-[36px] border-border/20" />
            <div className="flex flex-wrap items-start justify-between gap-5">
              <div className="flex items-start gap-4">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-foreground shadow-sm">
                  <Check className="h-7 w-7" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">Submission complete</p>
                  <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Your product is in review</h1>
                  <p className="mt-3 max-w-2xl text-sm leading-6 text-primary-foreground/75 sm:text-base">
                    We’ve received {values.title || "your product"}. It will stay private while our team reviews it.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-2 rounded-full border border-primary-foreground/20 bg-card/10 px-3 py-2 text-xs font-semibold text-primary-foreground">
                <Clock3 className="h-4 w-4 text-accent" aria-hidden="true" />
                Review in progress
              </span>
            </div>
          </div>

          <div className="grid gap-5 p-5 sm:p-8 lg:grid-cols-[1.15fr_0.85fr]">
            <section className="rounded-2xl border border-border bg-card p-5 sm:p-6" aria-labelledby="submitted-product-title">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Submission summary</p>
              <h2 id="submitted-product-title" className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
                {values.title || "Your product"}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {categories.find((category) => category.id === values.categoryId)?.name || "Product"} · Version {values.version}
              </p>

              <dl className="mt-5 grid grid-cols-2 gap-3 border-y border-border py-4 sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-muted-foreground">Price</dt>
                  <dd className="mt-1 font-semibold text-foreground">₦{Number(values.price).toLocaleString()}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Product files</dt>
                  <dd className="mt-1 font-semibold text-foreground">
                    {privateFiles.length} private file{privateFiles.length === 1 ? "" : "s"}
                  </dd>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <dt className="text-xs text-muted-foreground">Listing visibility</dt>
                  <dd className="mt-1 font-semibold text-foreground">Private until approved</dd>
                </div>
              </dl>

              <div className="mt-5">
                <h3 className="text-sm font-semibold text-foreground">Private product files</h3>
                {privateFiles.length > 0 ? (
                  <ul className="mt-3 space-y-2">
                    {privateFiles.map((file) => (
                      <li key={file.id} className="flex min-w-0 items-center gap-3 rounded-xl bg-muted/60 px-3 py-3">
                        <PackageCheck className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                        <span className="truncate text-sm font-medium text-foreground">{file.fileName}</span>
                        <span className="ml-auto shrink-0 text-xs text-muted-foreground">Uploaded</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-muted-foreground">No private product files are attached.</p>
                )}
              </div>
            </section>

            <aside className="rounded-2xl border border-border bg-muted/30 p-5 sm:p-6" aria-labelledby="review-steps-title">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">What happens next</p>
              <h2 id="review-steps-title" className="mt-2 text-xl font-semibold tracking-tight text-foreground">Review process</h2>
              <ol className="mt-5 space-y-5">
                <li className="flex gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
                    <Check className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-foreground">Submitted</p>
                    <p className="mt-1 text-sm leading-5 text-muted-foreground">Your product details and files have been received.</p>
                  </div>
                </li>
                <li className="flex gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <Clock3 className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-foreground">Team review</p>
                    <p className="mt-1 text-sm leading-5 text-muted-foreground">Our team is checking your listing before it goes live.</p>
                  </div>
                </li>
                <li className="flex gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-card text-muted-foreground">
                    <Circle className="h-3 w-3" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-foreground">Decision</p>
                    <p className="mt-1 text-sm leading-5 text-muted-foreground">You can check the result under My Products.</p>
                  </div>
                </li>
              </ol>
            </aside>
          </div>

          <div className="flex flex-col gap-3 border-t border-border bg-muted/20 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <p className="text-sm text-muted-foreground">Your listing won’t be visible to buyers until it’s approved.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setPendingReview(false)} className="inline-flex items-center justify-center rounded-xl border border-primary px-5 py-3 text-sm font-semibold text-primary transition hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20">
                Edit product
              </button>
              <Link
                href="/seller/products"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20"
              >
                Go to My Products
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const previewFirst = ["AUDIO", "VIDEO", "ANIMATION", "IMAGE_GALLERY"].includes(String(wizardCtx.previewKind ?? ""));
  const previewUploader = activeTypeConfig?.acceptsPreviewMedia?.length ? (
    <div className="rounded-2xl border border-dashed border-primary/30 bg-primary/[0.03] p-4 sm:p-5">
      <p className="text-sm font-semibold text-foreground">
        Preview media <span className="font-normal text-muted-foreground">({previewAssets.length}/{previewAccept?.maxCount ?? 0})</span>
      </p>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">
        {previewFirst
          ? `Upload a short ${productNoun} sample buyers can preview before purchasing. Preview files are public once the listing is approved — never upload your full paid product or anything with private credentials.`
          : "Upload a short sample buyers can preview before purchasing. Preview files are public once the listing is approved; never upload your full paid product or anything with private credentials."}
        {acceptedPreviewExtensions.length ? ` Accepted: ${previewAcceptHint(acceptedPreviewExtensions)}.` : ""}
      </p>
      <label className="mt-3 block">
        <span className="sr-only">Choose preview media</span>
        <input
          className={`${inputClass} file:mr-3 file:rounded-lg file:border-0 file:bg-primary file:px-3 file:py-2 file:text-xs file:font-semibold file:text-primary-foreground`}
          type="file"
          accept={acceptedPreviewExtensions.join(",")}
          disabled={productActionsDisabled || previewAssets.length >= (previewAccept?.maxCount ?? 0)}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            void upload("PREVIEW", file);
          }}
        />
      </label>
      {previewAssets.length > 0 && (
        <ul className="mt-3 space-y-2">
          {previewAssets.map((asset) => (
            <li key={asset.id} className="flex min-w-0 items-center gap-3 rounded-xl bg-card px-3 py-2.5">
              <Play className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-foreground">{asset.fileName}</span>
                <span className="block text-xs text-muted-foreground">{asset.mimeType} · {(asset.sizeBytes / (1024 * 1024)).toFixed(1)} MB</span>
              </span>
              <button type="button" disabled={productActionsDisabled} onClick={() => void removeAsset(asset)} className="shrink-0 rounded-lg px-3 py-2 text-xs font-semibold text-destructive transition hover:bg-destructive/10 disabled:opacity-50">Remove</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  ) : null;

  return <section className="mx-auto max-w-6xl px-4 py-8 pb-16 sm:px-8 sm:py-12">
    <div className="relative isolate overflow-hidden rounded-[2rem] bg-primary px-6 py-8 text-primary-foreground sm:px-10 sm:py-10">
      <div className="pointer-events-none absolute -right-16 -top-32 -z-10 h-72 w-72 rounded-full border-[36px] border-border/20" />
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">Seller studio <span className="mx-2 text-primary-foreground/30">/</span> {product ? "Edit listing" : "New listing"}</p>
      <h1 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">{product ? "Make your product shine." : "Let’s get your product out there."}</h1>
      <p className="mt-3 max-w-xl text-sm leading-6 text-primary-foreground/70 sm:text-base">Tell the story, add the details, and set your price. You can save a draft whenever you like.</p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-primary-foreground/15 bg-card/5 px-3 py-2 text-xs font-medium text-primary-foreground/75">
          <span className="h-2 w-2 rounded-full bg-accent" /> Your listing stays private until it’s approved
        </div>
        <Link
          href="/seller-guide"
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-10 items-center gap-2 rounded-full border border-primary-foreground/20 px-4 py-2 text-xs font-semibold text-primary-foreground transition hover:bg-primary-foreground/10 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary-foreground/20"
        >
          <Play className="h-3.5 w-3.5 fill-current" /> Review seller tutorial
        </Link>
      </div>
    </div>
    {productStatus === "DRAFT" && (
      <div role="note" className="my-5 flex items-start gap-3 rounded-2xl border border-accent/40 bg-accent/10 p-4 text-foreground sm:p-5">
        <Clock3 className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        <div>
          <p className="text-sm font-bold">Drafts expire after {productDraftRetentionDays} days</p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            If you don’t submit for review, your saved product details will be deleted {productDraftRetentionDays} days after your last save. Product files are never kept with drafts; select your files again when you’re ready to submit.
          </p>
        </div>
      </div>
    )}
    <div className="my-7 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Step {step + 1} of {steps.length}</p>
          <p className="mt-1 text-sm font-semibold text-foreground">{steps[step]}</p>
        </div>
        <p className="text-xs font-medium text-muted-foreground">{Math.round(((step + 1) / steps.length) * 100)}% complete</p>
      </div>
      <div
        className="mb-5 h-1.5 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-label="Product setup progress"
        aria-valuemin={0}
        aria-valuemax={steps.length}
        aria-valuenow={step + 1}
      >
        <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
      </div>
      <nav aria-label="Product setup steps" className="flex gap-2 overflow-x-auto pb-1">
        {steps.map((name, i) => (
          <button
            type="button"
            key={name}
            onClick={() => setStep(i)}
            aria-current={step === i ? "step" : undefined}
            className={`min-h-10 shrink-0 rounded-full px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 sm:px-4 ${
              step === i ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/70"
            }`}
          >
            <span className="mr-1.5 opacity-65">{String(i + 1).padStart(2, "0")}</span>
            {name}
          </button>
        ))}
      </nav>
    </div>
    <div className="overflow-hidden rounded-[1.75rem] border border-border bg-card shadow-lg">
      <div className="space-y-7 p-5 sm:p-8">
        <div className="flex items-start gap-4 border-b border-border pb-5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-sm font-bold text-primary">
            {String(step + 1).padStart(2, "0")}
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">{stepDetails[step].eyebrow}</p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">{stepDetails[step].title}</h2>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">{stepDetails[step].description}</p>
          </div>
        </div>

        {step === 3 && <PricingAssistant draft={{ ...values, tags: values.tags.join(", ") }} disabled={productActionsDisabled} apply={(price) => set("price", String(price))} />}
        {step === 0 && (
          <div className="grid gap-x-6 gap-y-5 md:grid-cols-2">
            {label("Product name", "title", "text", `A clear name for your ${productNoun}`)}
            {label("Short description", "shortDescription", "text", "Shown on marketplace cards")}
            <label className="block text-sm font-semibold text-foreground md:col-span-2">
              Full description
              <textarea
                className={`${inputClass} min-h-40 resize-y`}
                value={values.description}
                placeholder={`Explain what your ${productNoun} includes and who it helps.`}
                onChange={(event) => set("description", event.target.value)}
              />
              <span className="mt-2 block text-xs font-normal leading-5 text-muted-foreground">Give buyers a useful overview of what they’ll receive.</span>
            </label>
            <label className="block text-sm font-semibold text-foreground">
              Category
              <select className={inputClass} value={values.categoryId} onChange={(event) => selectCategory(event.target.value)}>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </label>
            <label className="block text-sm font-semibold text-foreground">
              Product type
              <select className={inputClass} value={productTypeOptions.indexOf(activeTypeConfig as CategoryProductType)} onChange={(event) => selectProductType(Number(event.target.value))}>
                {productTypeOptions.map((option, index) => (
                  <option key={`${option.productType}-${option.mediaKind ?? ""}`} value={index}>{option.label}</option>
                ))}
              </select>
              <span className="mt-2 block text-xs font-normal leading-5 text-muted-foreground">{productTypeHint(wizardCtx)}</span>
            </label>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-5 rounded-2xl border border-border bg-muted/20 p-4 sm:p-5">
              {isSoftwareListing && label("Framework", "framework", "text", "e.g. Next.js")}
              {isSoftwareListing && label("Technologies", "technologies", "text", "React, TypeScript, PostgreSQL", "Separate each technology with a comma.")}
              <div className="block text-sm font-semibold text-foreground">
                Tags
                <span className="mt-2 block text-xs font-normal leading-5 text-muted-foreground">Add a few words buyers might search for. Suggestions stay optional until you select them.</span>
                <span className="mt-2 block">
                  <TagInput
                    id="product-tags"
                    value={values.tags}
                    onChange={setTags}
                    suggestions={tagSuggestions}
                    maxTags={20}
                    maxLength={80}
                    placeholder="fintech, dashboard, starter kit"
                    onSuggestWithAi={suggestTagsWithAi}
                  />
                </span>
              </div>
            </div>
            <div className="space-y-5 rounded-2xl border border-border bg-muted/20 p-4 sm:p-5">
              <label className="block text-sm font-semibold text-foreground">
                Key features
                <textarea
                  className={`${inputClass} min-h-36 resize-y`}
                  value={values.features}
                  placeholder="Add one feature per line"
                  onChange={(event) => set("features", event.target.value)}
                  onBlur={(event) => normalizeListField("features", event.currentTarget.value)}
                />
                <span className="mt-2 block text-xs font-normal leading-5 text-muted-foreground">Each line becomes a separate feature on your product page.</span>
              </label>
              <label className="block text-sm font-semibold text-foreground">
                Requirements
                <textarea
                  className={`${inputClass} min-h-32 resize-y`}
                  value={values.requirements}
                  placeholder="Add one requirement per line"
                  onChange={(event) => set("requirements", event.target.value)}
                  onBlur={(event) => normalizeListField("requirements", event.currentTarget.value)}
                />
                <span className="mt-2 block text-xs font-normal leading-5 text-muted-foreground">Mention tools, accounts, or setup buyers need before using the product.</span>
              </label>
            </div>
          </div>
          {activeTypeConfig && activeTypeConfig.fields.length > 0 && (
            <div className="rounded-2xl border border-primary/20 bg-primary/[0.03] p-4 sm:p-5">
              <h3 className="text-sm font-semibold text-foreground">{activeTypeConfig.label} details</h3>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">These fields match the product type you selected. Only fill in what applies.</p>
              <div className="mt-4 grid gap-5 md:grid-cols-2">
                {activeTypeConfig.fields.map((fieldKey) => {
                  const def = ATTRIBUTE_FIELDS[fieldKey];
                  if (!def) return null;
                  const value = attributes[fieldKey] ?? "";
                  const fieldLabel = (
                    <span className="text-sm font-semibold text-foreground">
                      {def.label}
                      {def.required && <span className="ml-1 text-destructive" aria-hidden="true">*</span>}
                    </span>
                  );
                  const hint = def.help ? <span className="mt-2 block text-xs font-normal leading-5 text-muted-foreground">{def.help}</span> : null;
                  if (def.type === "textarea") {
                    return (
                      <label key={fieldKey} className="block md:col-span-2">
                        {fieldLabel}
                        <textarea className={`${inputClass} min-h-28 resize-y`} value={value} placeholder={def.placeholder} maxLength={def.maxLength} onChange={(event) => setAttribute(fieldKey, event.target.value)} />
                        {hint}
                      </label>
                    );
                  }
                  if (def.type === "select") {
                    return (
                      <label key={fieldKey} className="block">
                        {fieldLabel}
                        <select className={inputClass} value={value} onChange={(event) => setAttribute(fieldKey, event.target.value)}>
                          <option value="">Select…</option>
                          {(def.options ?? []).map((option) => <option key={option} value={option}>{option}</option>)}
                        </select>
                        {hint}
                      </label>
                    );
                  }
                  return (
                    <label key={fieldKey} className="block">
                      {fieldLabel}
                      <input
                        className={inputClass}
                        type={def.type === "number" ? "number" : def.type === "url" ? "url" : "text"}
                        value={value}
                        placeholder={def.placeholder}
                        maxLength={def.maxLength}
                        onChange={(event) => setAttribute(fieldKey, event.target.value)}
                      />
                      {hint}
                    </label>
                  );
                })}
              </div>
            </div>
          )}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            {previewFirst && previewUploader}
            <div className="rounded-2xl border border-dashed border-primary/30 bg-primary/[0.03] p-4 sm:p-5">
              <label className="block text-sm font-semibold text-foreground">
                {mediaCopy.screenshotsTitle} <span className="font-normal text-muted-foreground">({assets.filter((asset) => asset.kind === "IMAGE").length + pendingImages.length}/6)</span>
                <span className="mt-1 block text-xs font-normal leading-5 text-muted-foreground">{mediaCopy.screenshotsHint}</span>
                <input
                  className={`${inputClass} file:mr-3 file:rounded-lg file:border-0 file:bg-primary file:px-3 file:py-2 file:text-xs file:font-semibold file:text-primary-foreground`}
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  disabled={productActionsDisabled || assets.filter((asset) => asset.kind === "IMAGE").length + pendingImages.length >= 6}
                  onChange={(event) => {
                    const files = Array.from(event.currentTarget.files ?? []);
                    event.currentTarget.value = "";
                    void uploadScreenshots(files);
                  }}
                />
              </label>
            </div>
            {(mediaCopy.showDemoUrl || mediaCopy.showVideoUrl) && (
              <div className="grid gap-5 md:grid-cols-2">
                {mediaCopy.showDemoUrl && (
                  <label className="block text-sm font-semibold text-foreground">
                    {mediaCopy.demoUrlLabel}
                    <input
                      className={inputClass}
                      type="url"
                      value={values.demoUrl}
                      placeholder={wizardCtx.previewKind === "MOBILE_APP" ? "https://your-app-demo.com" : "https://your-product.com"}
                      onChange={(event) => {
                        set("demoUrl", event.target.value);
                        updatePreviewUrl(event.target.value);
                      }}
                      onBlur={(event) => updatePreviewUrl(event.currentTarget.value, true)}
                    />
                    <span className="mt-2 block text-xs font-normal leading-5 text-muted-foreground">{mediaCopy.demoUrlHint}</span>
                  </label>
                )}
                {mediaCopy.showVideoUrl && label("Optional video URL", "videoUrl", "url", "https://")}
              </div>
            )}
            {mediaCopy.showDemoUrl && isPreviewableUrl(previewDemoUrl) && (
              <div className="overflow-hidden rounded-2xl border border-border bg-muted">
                <div className="flex items-center justify-between gap-3 border-b border-border bg-card px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">Live website preview</p>
                    <p className="max-w-[16rem] truncate text-xs text-muted-foreground">{previewDemoUrl}</p>
                  </div>
                  <a href={previewDemoUrl} target="_blank" rel="noreferrer" className="shrink-0 text-xs font-semibold text-primary underline">Open website</a>
                </div>
                <WebsitePreview
                  key={previewDemoUrl}
                  siteUrl={previewDemoUrl}
                  title={values.title || "Product"}
                  fallbackSrc={assets.find((asset) => asset.kind === "IMAGE" && asset.isCover) ? `/api/products/assets/${assets.find((asset) => asset.kind === "IMAGE" && asset.isCover)!.id}` : undefined}
                  className="h-72 w-full bg-card object-cover sm:h-96"
                />
              </div>
            )}
            {!previewFirst && previewUploader}
          </div>
        )}

        {step === 3 && (
          <div className="grid gap-5 md:grid-cols-2">
            <div className="rounded-2xl border border-primary/20 bg-primary/[0.03] p-4 sm:p-5">
              <label className="block text-sm font-semibold text-foreground">
                Product price (NGN)
                <input className={inputClass} type="number" min="0" value={values.price} onChange={(event) => set("price", event.target.value)} />
                <span className="mt-2 block text-xs font-normal leading-5 text-muted-foreground">This is the amount buyers will pay for your product.</span>
              </label>
              <label className="mt-5 block text-sm font-semibold text-foreground">
                Compare-at price <span className="font-normal text-muted-foreground">(optional)</span>
                <input className={inputClass} type="number" min="0" value={values.compareAtPrice} onChange={(event) => set("compareAtPrice", event.target.value)} />
                <span className="mt-2 block text-xs font-normal leading-5 text-muted-foreground">Use a higher original price if you want to show a discount.</span>
              </label>
            </div>
            <div className="space-y-5 rounded-2xl border border-border bg-muted/20 p-4 sm:p-5">
              <label className="block text-sm font-semibold text-foreground">
                License
                <select className={inputClass} value={values.licenseType} onChange={(event) => set("licenseType", event.target.value as Values["licenseType"])}>
                  {["PERSONAL", "COMMERCIAL", "EXTENDED"].map((license) => <option key={license} value={license}>{license[0] + license.slice(1).toLowerCase()}</option>)}
                </select>
                <span className="mt-2 block text-xs font-normal leading-5 text-muted-foreground">Choose the usage rights included with a purchase.</span>
              </label>
              {label("Support period", "supportPeriod", "text", "e.g. 6 months", "Let buyers know how long you plan to provide support.")}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <div className="rounded-2xl border border-primary/20 bg-primary/[0.03] p-4 sm:p-5">
              <p className="text-sm font-semibold text-foreground">Private product files</p>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                {filesCopy.zipDescription} Files are uploaded to private storage only when you submit for review. Saving a draft keeps product details only, so you’ll need to select your files again when you’re ready to submit.
              </p>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Accepted formats: {filesCopy.acceptHint}. Include {filesCopy.includeHint}.
              </p>
              <label className="mt-4 block rounded-xl border border-dashed border-border bg-card p-4 text-sm font-semibold text-foreground">
                {filesCopy.zipOnly ? "Choose a ZIP file" : "Choose product files"} <span className="font-normal text-muted-foreground">({filesCopy.acceptHint}, up to {Math.floor(filePolicy.maxBytes / (1024 * 1024))} MB each)</span>
                <input
                  className={`${inputClass} file:mr-3 file:rounded-lg file:border-0 file:bg-primary file:px-3 file:py-2 file:text-xs file:font-semibold file:text-primary-foreground`}
                  type="file"
                  accept={fileAccept.join(",")}
                  disabled={productActionsDisabled}
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    event.currentTarget.value = "";
                    void upload("FILE", file);
                  }}
                />
              </label>
              {!filesCopy.zipOnly && (
                <p className="mt-2 text-xs leading-5 text-muted-foreground">Add files one at a time — you can attach up to {filePolicy.maxCount}. Each file is checked against its real content before it is stored.</p>
              )}
            </div>
            {zipUploadProgress && (
              <div className="rounded-2xl border border-primary/20 bg-primary/[0.03] p-4 sm:p-5">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    {zipUploadProgress.phase === "complete" ? (
                      <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-foreground">
                      {zipUploadProgress.phase === "complete"
                        ? "Upload complete"
                        : zipUploadProgress.phase === "finalizing"
                          ? "Verifying your file"
                          : "Uploading your file"}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{zipUploadProgress.fileName}</p>
                  </div>
                  <span className="text-sm font-bold tabular-nums text-primary">{zipUploadProgress.percentage}%</span>
                </div>
                <div
                  className="mt-4 h-2 overflow-hidden rounded-full bg-muted"
                  role="progressbar"
                  aria-label={`File upload progress for ${zipUploadProgress.fileName}`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={zipUploadProgress.percentage}
                  aria-valuetext={`${zipUploadProgress.percentage}%${zipUploadProgress.phase === "finalizing" ? ", saving to Neon" : ""}`}
                >
                  <div
                    className={`h-full rounded-full transition-[width] duration-300 ${zipUploadProgress.phase === "complete" ? "bg-accent" : "bg-primary"}`}
                    style={{ width: `${zipUploadProgress.percentage}%` }}
                  />
                </div>
                <p role="status" aria-live="polite" className="mt-2 text-xs leading-5 text-muted-foreground">
                  {zipUploadProgress.phase === "complete"
                    ? "Your file is privately stored and attached to this product."
                    : zipUploadProgress.phase === "finalizing"
                      ? "The upload is complete. We’re verifying your file before attaching it to the submission."
                      : "Your file is being sent securely. You can stay on this page while it uploads."}
                </p>
              </div>
            )}
            <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                <h3 className="text-sm font-semibold text-foreground">{filesCopy.zipOnly ? "ZIPs" : "Files"} for this product</h3>
                <p className="mt-1 text-xs text-muted-foreground">Up to {filePolicy.maxCount} private {filesCopy.zipOnly ? "ZIP" : "product"} file{filePolicy.maxCount === 1 ? "" : "s"} can be submitted with a product.</p>
                </div>
              <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-foreground">
              {(productStatus === "DRAFT" ? 0 : assets.filter((asset) => asset.kind === "FILE").length) + pendingProductFiles.length} / {filePolicy.maxCount}
                </span>
              </div>
                {pendingProductFiles.length > 0 || assets.some((asset) => asset.kind === "FILE") ? (
                <ul className="mt-4 space-y-2">
                {pendingProductFiles.map((file) => (
                  <li key={`${file.name}-${file.size}-${file.lastModified}`} className="flex min-w-0 items-center gap-3 rounded-xl border border-primary/20 bg-primary/[0.03] p-3">
                    <PackageCheck className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-foreground">{file.name}</span>
                      <span className="block text-xs text-muted-foreground">Selected in this browser · uploads only when submitted</span>
                    </span>
                  <button type="button" disabled={productActionsDisabled} onClick={() => setPendingProductFiles((old) => old.filter((item) => item !== file))} className="shrink-0 rounded-lg px-3 py-2 text-xs font-semibold text-destructive transition hover:bg-destructive/10 disabled:opacity-50">Remove</button>
                  </li>
                ))}
                  {assets.filter((asset) => asset.kind === "FILE").map((asset) => (
                    <li key={asset.id} className="flex min-w-0 items-center gap-3 rounded-xl bg-muted/60 p-3">
                      <PackageCheck className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-foreground">{asset.fileName}</span>
                      {productStatus === "DRAFT" && <span className="block text-xs text-muted-foreground">Older draft upload · will be removed before submission</span>}
                    </span>
                      <button type="button" disabled={productActionsDisabled} onClick={() => void removeAsset(asset)} className="shrink-0 rounded-lg px-3 py-2 text-xs font-semibold text-destructive transition hover:bg-destructive/10 disabled:opacity-50">Remove</button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="mt-4 rounded-xl border border-dashed border-border px-4 py-6 text-center">
                <p className="text-sm font-medium text-foreground">{filesCopy.zipOnly ? "No ZIP selected" : "No files selected"}</p>
                <p className="mt-1 text-xs text-muted-foreground">{filesCopy.zipOnly ? "Choose the ZIP you’ll submit for review." : "Choose the files you’ll submit for review — you can add several."} It won’t upload while it’s a draft.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-5 rounded-2xl border border-border bg-muted/20 p-4 sm:p-5">
              {label("Version", "version", "text", "1.0.0", "Use a version such as 1.0.0.")}
              {label(supportCopy.documentationLabel, "documentationUrl", "url", "https://")}
              <label className="block text-sm font-semibold text-foreground">
                Public documentation summary
                <textarea className={inputClass} rows={4} maxLength={4000} value={values.documentationSummary} onChange={(event) => set("documentationSummary", event.target.value)} />
                <span className="mt-2 block text-xs font-normal text-muted-foreground">Summarize setup, deployment or technical constraints buyers can verify before purchasing.</span>
              </label>
            </div>
            <div className="space-y-5 rounded-2xl border border-border bg-muted/20 p-4 sm:p-5">
              <label className="block text-sm font-semibold text-foreground">
                Changelog
                <textarea className={`${inputClass} min-h-32 resize-y`} value={values.changelog} placeholder="What changed in this version?" onChange={(event) => set("changelog", event.target.value)} />
              </label>
              <label className="block text-sm font-semibold text-foreground">
                Support information
                <textarea className={`${inputClass} min-h-32 resize-y`} value={values.supportInformation} placeholder="Tell buyers how to contact you for help." onChange={(event) => set("supportInformation", event.target.value)} />
              </label>
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-5">
            <p className="text-sm leading-6 text-muted-foreground">Your product details and selected files will be sent to our team together when you submit. The listing stays private until it’s approved.</p>
            <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-2xl border border-border bg-muted/20 p-4">
                <dt className="text-xs font-medium text-muted-foreground">Product</dt>
                <dd className="mt-1 font-semibold text-foreground">{values.title || "Untitled"}</dd>
              </div>
              <div className="rounded-2xl border border-border bg-muted/20 p-4">
                <dt className="text-xs font-medium text-muted-foreground">Category</dt>
                <dd className="mt-1 font-semibold text-foreground">{categories.find((category) => category.id === values.categoryId)?.name || "Not selected"}</dd>
              </div>
              <div className="rounded-2xl border border-border bg-muted/20 p-4">
                <dt className="text-xs font-medium text-muted-foreground">Price</dt>
                <dd className="mt-1 font-semibold text-foreground">₦{Number(values.price).toLocaleString()}</dd>
              </div>
              <div className="rounded-2xl border border-border bg-muted/20 p-4">
                <dt className="text-xs font-medium text-muted-foreground">Version</dt>
                <dd className="mt-1 font-semibold text-foreground">{values.version}</dd>
              </div>
              <div className="rounded-2xl border border-border bg-muted/20 p-4">
                <dt className="text-xs font-medium text-muted-foreground">Cover</dt>
                <dd className="mt-1 font-semibold text-foreground">{assets.some((asset) => asset.kind === "IMAGE" && asset.isCover) ? "Uploaded" : values.demoUrl ? "Live website preview" : "Required"}</dd>
              </div>
              <div className="rounded-2xl border border-border bg-muted/20 p-4">
                <dt className="text-xs font-medium text-muted-foreground">{filesCopy.zipOnly ? "Private ZIP" : "Product files"}</dt>
                <dd className="mt-1 font-semibold text-foreground">
                  {pendingProductFiles.length
                    ? `${productStatus === "DRAFT" ? pendingProductFiles.length : assets.filter((asset) => asset.kind === "FILE").length + pendingProductFiles.length} ready to submit`
                    : productStatus === "DRAFT" || !assets.some((asset) => asset.kind === "FILE")
                      ? "Required — select before submitting"
                      : `${assets.filter((asset) => asset.kind === "FILE").length} attached`}
                </dd>
              </div>
            </dl>
            <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
              <h3 className="text-sm font-semibold text-foreground">How buyers will see it</h3>
              <div className="mt-3 flex items-start gap-4 rounded-xl border border-border bg-muted/30 p-4">
                <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-muted">
                  {(pendingImages[0]?.previewUrl || assets.find((asset) => asset.kind === "IMAGE" && asset.isCover) || assets.find((asset) => asset.kind === "IMAGE")) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={pendingImages[0]?.previewUrl ?? `/api/products/assets/${(assets.find((asset) => asset.kind === "IMAGE" && asset.isCover) ?? assets.find((asset) => asset.kind === "IMAGE"))!.id}`}
                      alt="Listing cover"
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  ) : (
                    <span className="grid h-full w-full place-items-center text-[10px] font-semibold text-muted-foreground">No cover</span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">{values.title || "Untitled product"}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {categories.find((category) => category.id === values.categoryId)?.name || "Category"} · {activeTypeConfig?.label || values.productType.toLowerCase().replaceAll("_", " ")}
                  </p>
                  <p className="mt-1 text-sm font-bold text-foreground">₦{Number(values.price).toLocaleString()}</p>
                </div>
              </div>
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex items-start justify-between gap-4">
                  <dt className="shrink-0 font-medium text-muted-foreground">Buyer preview</dt>
                  <dd className="text-right">
                    <span className="font-semibold text-foreground">{previewSummaryCopy.label}</span>
                    <span className="block text-xs text-muted-foreground">{previewSummaryCopy.detail}</span>
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <dt className="shrink-0 font-medium text-muted-foreground">Type details shown</dt>
                  <dd className="text-right text-foreground">{Object.values(attributes).filter((value) => value.trim()).length} field{Object.values(attributes).filter((value) => value.trim()).length === 1 ? "" : "s"}</dd>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <dt className="shrink-0 font-medium text-muted-foreground">Preview samples</dt>
                  <dd className="text-right text-foreground">{previewAssets.length} file{previewAssets.length === 1 ? "" : "s"}</dd>
                </div>
              </dl>
            </div>
            <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
              <h3 className="text-sm font-semibold text-foreground">Description preview</h3>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{values.description || "Add a description to preview it here."}</p>
            </div>
          </div>
        )}

        {(pendingImages.length > 0 || assets.filter((asset) => asset.kind === "IMAGE").length > 0) && (step === 2 || step === 6) && (
          <div className="flex flex-wrap gap-3" aria-label="Product image previews">
            {pendingImages.map((image) => (
              <div key={image.key} className="w-40 overflow-hidden rounded-xl border border-primary/30 bg-card shadow-sm">
                <div className="relative aspect-[16/10] bg-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image.previewUrl} alt={`${image.file.name} preview`} className={`absolute inset-0 h-full w-full object-cover transition ${image.status === "uploading" ? "scale-105 opacity-60" : "opacity-75"}`} />
                  <div className="absolute inset-0 flex items-center justify-center bg-[#0F4C5C]/20">
                    {image.status === "uploading" ? <LoaderCircle className="size-7 animate-spin text-white" aria-label="Uploading" /> : <span className="rounded-full bg-destructive px-2 py-1 text-[10px] font-semibold text-white">Upload failed</span>}
                  </div>
                </div>
                <div className="p-2.5">
                  <span className="block truncate text-xs font-medium text-foreground" title={image.file.name}>{image.file.name}</span>
                  <span className="mt-1 block text-[11px] text-muted-foreground">{image.status === "uploading" ? "Uploading preview…" : "Try selecting this image again."}</span>
                </div>
              </div>
            ))}
            {assets.filter((asset) => asset.kind === "IMAGE").map((asset) => (
              <div key={asset.id} className="w-40 overflow-hidden rounded-xl border border-border bg-card">
                <div className="relative aspect-[16/10] bg-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/products/assets/${asset.id}`} alt={`${asset.fileName} screenshot`} className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
                  {asset.isCover && <span className="absolute left-2 top-2 rounded-full bg-[#0F4C5C] px-2 py-1 text-[10px] font-semibold text-white">Cover</span>}
                </div>
                <div className="space-y-2 p-2.5">
                  <span className="block truncate text-xs font-medium text-foreground" title={asset.fileName}>{asset.fileName}</span>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    {!asset.isCover ? <button type="button" disabled={productActionsDisabled} onClick={() => void setCover(asset)} className="font-semibold text-primary underline disabled:opacity-50">Set as cover</button> : <span className="text-muted-foreground">Cover image</span>}
                    <button type="button" disabled={productActionsDisabled} onClick={() => void removeAsset(asset)} className="font-semibold text-destructive underline disabled:opacity-50">Remove</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
        {message && (
          <div role="status" className="rounded-xl border border-border bg-muted/60 p-4 text-sm leading-6 text-foreground">
            <p>{message}</p>
            {duplicateProductId && (
              <Link
                href={`/seller/products/${duplicateProductId}/edit`}
                className="mt-2 inline-flex items-center gap-1 font-semibold text-primary underline-offset-4 hover:underline"
              >
                Continue editing the existing listing <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        )}
      <div className="flex flex-wrap justify-between gap-3 border-t border-border pt-5">
        <FuseButton
          label="Save draft"
          doneLabel="Saved"
          undoLabel="Undo"
          undoWindow={4000}
          fuseThickness={1.5}
          crossfadeMs={200}
          pauseOnHover
          disabled={busy}
          onCommit={saveDraft}
          onUndo={() => setMessage("Draft save canceled. Your changes are still in the editor.")}
          onPendingChange={(pending) => {
            setDraftSavePending(pending);
            if (pending) {
              setMessage("");
              setDuplicateProductId(null);
            }
          }}
        />
        <div className="flex gap-2">
          {step > 0 && (
            <button
              type="button"
              onClick={() => setStep(step - 1)}
              className="rounded-xl border border-border bg-card px-4 py-3 text-sm font-semibold text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
            >
              Back
            </button>
          )}
          {step < steps.length - 1 ? (
            <button
              type="button"
              onClick={() => setStep(step + 1)}
              className="rounded-xl bg-accent px-5 py-3 text-sm font-bold text-accent-foreground transition hover:bg-accent/90 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/30"
            >
              Continue
            </button>
          ) : (
            <button
              type="button"
              disabled={productActionsDisabled}
              onClick={() => void submit()}
              className="rounded-xl bg-accent px-5 py-3 text-sm font-bold text-accent-foreground transition hover:bg-accent/90 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/30 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Submit for review
            </button>
          )}
        </div>
      </div>
      </div>
    </div></section>;
}
