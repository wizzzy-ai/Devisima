"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Product, ProductAsset } from "@prisma/client";
import { ArrowRight, Check, CheckCircle2, Circle, Clock3, LoaderCircle, PackageCheck, Play } from "lucide-react";
import { WebsitePreview } from "@/components/marketplace/website-preview";
import { formatProductListItems, parseProductListText } from "@/lib/products/list-format";
import { productZipMaxBytes } from "@/lib/products/zip-upload";

type Category = { id: string; name: string };
type EditableProduct = Product & { assets: Pick<ProductAsset, "id" | "kind" | "fileName" | "sizeBytes" | "isCover">[] };
type AssetItem = Pick<ProductAsset, "id" | "kind" | "fileName" | "sizeBytes" | "isCover">;
type ZipUploadProgress = { fileName: string; percentage: number; phase: "uploading" | "finalizing" | "complete" };
type Values = {
  title: string; shortDescription: string; description: string; categoryId: string; productType: Product["productType"];
  price: number; compareAtPrice: string | number; licenseType: Product["licenseType"]; framework: string;
  technologies: string; features: string; tags: string; requirements: string; demoUrl: string; githubUrl: string;
  videoUrl: string; documentationUrl: string; version: string; changelog: string; supportPeriod: string; supportInformation: string;
};

function isPreviewableUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function ProductEditor({ categories, product }: { categories: Category[]; product?: EditableProduct }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [zipUploadProgress, setZipUploadProgress] = useState<ZipUploadProgress | null>(null);
  const [pendingReview, setPendingReview] = useState(product?.status === "PENDING_REVIEW");
  const [id, setId] = useState(product?.id || "");
  const [assets, setAssets] = useState<AssetItem[]>(product?.assets || []);
  const [previewDemoUrl, setPreviewDemoUrl] = useState(product?.demoUrl || "");
  const previewUpdateTimeout = useRef<number | null>(null);
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<Values>({
    title: product?.title || "", shortDescription: product?.shortDescription || "", description: product?.description || "",
    categoryId: product?.categoryId || categories[0]?.id || "", productType: product?.productType || "TEMPLATE", price: product?.price || 0,
    compareAtPrice: product?.compareAtPrice ?? "", licenseType: product?.licenseType || "PERSONAL", framework: product?.framework || "",
    technologies: (product?.technologies || []).join(", "), features: formatProductListItems(product?.features || []).join("\n"), tags: (product?.tags || []).join(", "),
    requirements: formatProductListItems(product?.requirements || []).join("\n"), demoUrl: product?.demoUrl || "", githubUrl: product?.githubUrl || "",
    videoUrl: product?.videoUrl || "", documentationUrl: product?.documentationUrl || "", version: product?.version || "1.0.0",
    changelog: product?.changelog || "", supportPeriod: product?.supportPeriod || "", supportInformation: product?.supportInformation || "",
  });
  useEffect(() => () => {
    if (previewUpdateTimeout.current !== null) window.clearTimeout(previewUpdateTimeout.current);
  }, []);
  const set = (key: keyof Values, value: string) => setValues((old) => ({ ...old, [key]: key === "price" ? Number(value) || 0 : value }));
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
  const steps = ["Basics", "Details", "Media", "Pricing", "Files", "Version & support", "Review"];
  const stepDetails = [
    { eyebrow: "Product foundation", title: "Introduce your product", description: "Start with the details buyers need to understand what you’re offering." },
    { eyebrow: "Product information", title: "Show what it can do", description: "Describe the technology, features, and requirements clearly." },
    { eyebrow: "Product visuals", title: "Give buyers a preview", description: "Add a cover image or a live website preview so buyers know what to expect." },
    { eyebrow: "Your offer", title: "Set your price and license", description: "Choose a price and explain how buyers may use your product." },
    { eyebrow: "Secure delivery", title: "Add your product files", description: "Upload the ZIP buyers will receive after a valid purchase." },
    { eyebrow: "Buyer support", title: "Add version and support details", description: "Help buyers understand what’s included and where to get help." },
    { eyebrow: "Final check", title: "Review your listing", description: "Make sure everything looks right before sending it to our review team." },
  ];

  async function save() {
    setBusy(true); setMessage("");
    try {
      const payload = { ...values, compareAtPrice: values.compareAtPrice === "" ? null : Number(values.compareAtPrice), technologies: values.technologies.split(",").map((x) => x.trim()).filter(Boolean), features: parseProductListText(values.features), tags: values.tags.split(",").map((x) => x.trim()).filter(Boolean), requirements: parseProductListText(values.requirements) };
      const response = await fetch(id ? `/api/seller/products/${id}` : "/api/seller/products", { method: id ? "PATCH" : "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Product could not be saved.");
      const savedId = id || data.product.id;
      setPendingReview(false);
      setId(savedId); setMessage(data.message || "Draft saved.");
      if (!id) router.replace(`/seller/products/${savedId}/edit`);
      return savedId;
    } catch (error) { setMessage(error instanceof Error ? error.message : "Product could not be saved."); return null; }
    finally { setBusy(false); }
  }
  async function upload(kind: "IMAGE" | "FILE", file?: File) {
    if (!file) return;
    if (kind === "FILE" && file.size > productZipMaxBytes) {
      setMessage("Product ZIP files must be 200 MB or smaller.");
      return;
    }
    const productId = id || (await save()) || "";
    if (!productId) return;
    setBusy(true); setMessage("");
    if (kind === "FILE") {
      setZipUploadProgress({ fileName: file.name, percentage: 0, phase: "uploading" });
    }
    let uploadId: string | null = null;
    try {
      if (kind === "FILE") {
        const basePath = `/api/seller/products/${productId}/assets/uploads`;
        const sessionResponse = await fetch(basePath, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ fileName: file.name, sizeBytes: file.size }),
        });
        const session = await sessionResponse.json() as {
          uploadId?: unknown;
          chunkSize?: unknown;
          chunkCount?: unknown;
          message?: string;
        };
        if (!sessionResponse.ok) throw new Error(session.message || "ZIP upload could not be started.");
        if (
          typeof session.uploadId !== "string" ||
          typeof session.chunkSize !== "number" ||
          !Number.isSafeInteger(session.chunkSize) ||
          typeof session.chunkCount !== "number" ||
          !Number.isSafeInteger(session.chunkCount)
        ) {
          throw new Error("The server returned an invalid ZIP upload session.");
        }
        uploadId = session.uploadId;
        const chunkSize = session.chunkSize;
        const chunkCount = session.chunkCount;

        for (let chunkIndex = 0; chunkIndex < chunkCount; chunkIndex += 1) {
          const start = chunkIndex * chunkSize;
          const chunk = file.slice(start, Math.min(start + chunkSize, file.size));
          const chunkResponse = await fetch(`${basePath}/${uploadId}/chunks/${chunkIndex}`, {
            method: "PUT",
            headers: { "content-type": "application/octet-stream" },
            body: chunk,
          });
          const chunkResult = await chunkResponse.json() as { message?: string };
          if (!chunkResponse.ok) throw new Error(chunkResult.message || "A ZIP upload chunk failed.");
          const bytesSent = Math.min(file.size, start + chunk.size);
          setZipUploadProgress({
            fileName: file.name,
            percentage: Math.round((bytesSent / file.size) * 100),
            phase: "uploading",
          });
        }

        setZipUploadProgress({ fileName: file.name, percentage: 100, phase: "finalizing" });
        const completeResponse = await fetch(`${basePath}/${uploadId}/complete`, { method: "POST" });
        const completeResult = await completeResponse.json() as { asset?: AssetItem; message?: string };
        const uploadedAsset = completeResult.asset;
        if (!completeResponse.ok || !uploadedAsset) {
          throw new Error(completeResult.message || "ZIP upload could not be completed.");
        }
        uploadId = null;
        setAssets((old) => [...old, uploadedAsset]);
        setZipUploadProgress({ fileName: file.name, percentage: 100, phase: "complete" });
        setMessage("");
        router.refresh();
        return;
      }

      const planResponse = await fetch(`/api/seller/products/${productId}/assets/upload-url`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, fileName: file.name, mimeType: file.type, sizeBytes: file.size }),
      });
      const plan = await planResponse.json();
      if (!planResponse.ok) throw new Error(plan.message || "Upload could not be authorized.");
      let response: Response;
      if (plan.mode === "direct") {
        const uploadResponse = await fetch(plan.uploadUrl, { method: "PUT", headers: plan.headers, body: file });
        if (!uploadResponse.ok) throw new Error("The file could not be uploaded to private storage.");
        response = await fetch(`/api/seller/products/${productId}/assets`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ uploadToken: plan.uploadToken, kind }),
        });
      } else {
        const form = new FormData(); form.set("kind", kind); form.set("file", file);
        response = await fetch(`/api/seller/products/${productId}/assets`, { method: "POST", body: form });
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Upload failed.");
      setAssets((old) => [...old.map((asset) => kind === "IMAGE" && data.asset.isCover ? { ...asset, isCover: false } : asset), data.asset]);
      setMessage(`${data.asset.fileName} uploaded.`); router.refresh();
    } catch (error) {
      if (kind === "FILE") setZipUploadProgress(null);
      if (uploadId) {
        try {
          await fetch(`/api/seller/products/${productId}/assets/uploads/${uploadId}`, { method: "DELETE" });
        } catch (cleanupError) {
          console.error("Failed to clean up an incomplete ZIP upload", cleanupError);
        }
      }
      setMessage(error instanceof Error ? error.message : "Upload failed.");
    }
    finally { setBusy(false); }
  }
  async function removeAsset(asset: AssetItem) {
    if (!id || !window.confirm(`Remove ${asset.fileName}?`)) return;
    setBusy(true); setMessage("");
    try {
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
    const productId = await save(); if (!productId) return;
    setBusy(true); setMessage("");
    try { const response = await fetch(`/api/seller/products/${productId}/submit`, { method: "POST" }); const data = await response.json(); if (!response.ok) throw new Error(data.message || "Submission failed."); setPendingReview(true); setMessage(data.message); router.refresh(); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Submission failed."); }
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
                    {privateFiles.length} private ZIP{privateFiles.length === 1 ? "" : "s"}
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
                  <p className="mt-2 text-sm text-muted-foreground">No private ZIP files are attached.</p>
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
            <Link
              href="/seller/products"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20"
            >
              Go to My Products
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    );
  }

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

        {step === 0 && (
          <div className="grid gap-x-6 gap-y-5 md:grid-cols-2">
            {label("Product name", "title", "text", "A clear name for your product")}
            {label("Short description", "shortDescription", "text", "Shown on marketplace cards")}
            <label className="block text-sm font-semibold text-foreground md:col-span-2">
              Full description
              <textarea
                className={`${inputClass} min-h-40 resize-y`}
                value={values.description}
                placeholder="Explain what your product does and who it helps."
                onChange={(event) => set("description", event.target.value)}
              />
              <span className="mt-2 block text-xs font-normal leading-5 text-muted-foreground">Give buyers a useful overview of what they’ll receive.</span>
            </label>
            <label className="block text-sm font-semibold text-foreground">
              Category
              <select className={inputClass} value={values.categoryId} onChange={(event) => set("categoryId", event.target.value)}>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </label>
            <label className="block text-sm font-semibold text-foreground">
              Product type
              <select className={inputClass} value={values.productType} onChange={(event) => set("productType", event.target.value as Values["productType"])}>
                {["STARTER_PROJECT", "UI_COMPONENT", "TEMPLATE", "COMPLETE_APPLICATION", "BUSINESS_SYSTEM", "SAAS", "API", "PLUGIN"].map((type) => (
                  <option key={type} value={type}>{type.replaceAll("_", " ")}</option>
                ))}
              </select>
            </label>
          </div>
        )}

        {step === 1 && (
          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-5 rounded-2xl border border-border bg-muted/20 p-4 sm:p-5">
              {label("Framework", "framework", "text", "e.g. Next.js")}
              {label("Technologies", "technologies", "text", "React, TypeScript, PostgreSQL", "Separate each technology with a comma.")}
              {label("Tags", "tags", "text", "fintech, dashboard, starter kit", "Add a few words buyers might search for.")}
            </div>
            <div className="space-y-5 rounded-2xl border border-border bg-muted/20 p-4 sm:p-5">
              <label className="block text-sm font-semibold text-foreground">
                Key features
                <textarea
                  className={`${inputClass} min-h-36 resize-y`}
                  value={values.features}
                  placeholder="Add one feature per line"
                  onChange={(event) => set("features", event.target.value)}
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
                />
                <span className="mt-2 block text-xs font-normal leading-5 text-muted-foreground">Mention tools, accounts, or setup buyers need before using the product.</span>
              </label>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div className="rounded-2xl border border-dashed border-primary/30 bg-primary/[0.03] p-4 sm:p-5">
              <label className="block text-sm font-semibold text-foreground">
                Cover image and screenshots
                <span className="mt-1 block text-xs font-normal leading-5 text-muted-foreground">PNG, JPEG, WebP, or GIF · Up to 10 MB each. Upload a cover image so buyers can recognize your website if its live preview does not load.</span>
                <input
                  className={`${inputClass} file:mr-3 file:rounded-lg file:border-0 file:bg-primary file:px-3 file:py-2 file:text-xs file:font-semibold file:text-primary-foreground`}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  disabled={busy}
                  onChange={(event) => void upload("IMAGE", event.target.files?.[0])}
                />
              </label>
            </div>
            <div className="grid gap-5 md:grid-cols-2">
              <label className="block text-sm font-semibold text-foreground">
                Demo or live website URL
                <input
                  className={inputClass}
                  type="url"
                  value={values.demoUrl}
                  placeholder="https://your-product.com"
                  onChange={(event) => {
                    set("demoUrl", event.target.value);
                    updatePreviewUrl(event.target.value);
                  }}
                  onBlur={(event) => updatePreviewUrl(event.currentTarget.value, true)}
                />
                <span className="mt-2 block text-xs font-normal leading-5 text-muted-foreground">Preview updates when you finish entering the URL. If it is blank or blocked, upload a cover image above so buyers can still identify your website.</span>
              </label>
              {label("Optional video URL", "videoUrl", "url", "https://")}
            </div>
            {isPreviewableUrl(previewDemoUrl) && (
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
                  preferLive
                />
              </div>
            )}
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
              <p className="text-sm font-semibold text-foreground">Private product ZIP</p>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">Upload the files buyers receive after a valid purchase. ZIPs are stored privately in Neon and are never exposed as public file links.</p>
              <label className="mt-4 block rounded-xl border border-dashed border-border bg-card p-4 text-sm font-semibold text-foreground">
                Choose a ZIP file <span className="font-normal text-muted-foreground">(up to 200 MB)</span>
                <input
                  className={`${inputClass} file:mr-3 file:rounded-lg file:border-0 file:bg-primary file:px-3 file:py-2 file:text-xs file:font-semibold file:text-primary-foreground`}
                  type="file"
                  accept=".zip,application/zip"
                  disabled={busy}
                  onChange={(event) => void upload("FILE", event.target.files?.[0])}
                />
              </label>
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
                          ? "Saving your ZIP"
                          : "Uploading your ZIP"}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{zipUploadProgress.fileName}</p>
                  </div>
                  <span className="text-sm font-bold tabular-nums text-primary">{zipUploadProgress.percentage}%</span>
                </div>
                <div
                  className="mt-4 h-2 overflow-hidden rounded-full bg-muted"
                  role="progressbar"
                  aria-label={`ZIP upload progress for ${zipUploadProgress.fileName}`}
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
                    ? "Your ZIP is saved and attached to this product."
                    : zipUploadProgress.phase === "finalizing"
                      ? "All parts are uploaded. We’re checking and saving your ZIP in Neon."
                      : "Your ZIP is being sent securely. You can stay on this page while it uploads."}
                </p>
              </div>
            )}
            <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Uploaded files</h3>
                  <p className="mt-1 text-xs text-muted-foreground">Up to five private ZIP files can be attached to a product.</p>
                </div>
                <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-foreground">{assets.filter((asset) => asset.kind === "FILE").length} / 5</span>
              </div>
              {assets.some((asset) => asset.kind === "FILE") ? (
                <ul className="mt-4 space-y-2">
                  {assets.filter((asset) => asset.kind === "FILE").map((asset) => (
                    <li key={asset.id} className="flex min-w-0 items-center gap-3 rounded-xl bg-muted/60 p-3">
                      <PackageCheck className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{asset.fileName}</span>
                      <button type="button" disabled={busy} onClick={() => void removeAsset(asset)} className="shrink-0 rounded-lg px-3 py-2 text-xs font-semibold text-destructive transition hover:bg-destructive/10 disabled:opacity-50">Remove</button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="mt-4 rounded-xl border border-dashed border-border px-4 py-6 text-center">
                  <p className="text-sm font-medium text-foreground">No ZIP uploaded yet</p>
                  <p className="mt-1 text-xs text-muted-foreground">Your uploaded file will appear here when the upload finishes.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-5 rounded-2xl border border-border bg-muted/20 p-4 sm:p-5">
              {label("Version", "version", "text", "1.0.0", "Use a version such as 1.0.0.")}
              {label("Documentation URL", "documentationUrl", "url", "https://")}
              {label("GitHub URL", "githubUrl", "url", "https://")}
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
            <p className="text-sm leading-6 text-muted-foreground">Your product and private files will be sent to our team for review. The listing stays private until it’s approved.</p>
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
                <dt className="text-xs font-medium text-muted-foreground">Private ZIP</dt>
                <dd className="mt-1 font-semibold text-foreground">{assets.filter((asset) => asset.kind === "FILE").length || "Required"}</dd>
              </div>
            </dl>
            <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
              <h3 className="text-sm font-semibold text-foreground">Description preview</h3>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{values.description || "Add a description to preview it here."}</p>
            </div>
          </div>
        )}

        {assets.filter((asset) => asset.kind === "IMAGE").length > 0 && (step === 2 || step === 6) && (
          <div className="flex flex-wrap gap-3" aria-label="Uploaded product images">
            {assets.filter((asset) => asset.kind === "IMAGE").map((asset) => (
              <div key={asset.id} className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs">
                <span className="font-medium text-foreground">{asset.isCover ? "Cover · " : ""}{asset.fileName}</span>
                {!asset.isCover && <button type="button" disabled={busy} onClick={() => void setCover(asset)} className="font-semibold text-primary underline disabled:opacity-50">Set as cover</button>}
                <button type="button" disabled={busy} onClick={() => void removeAsset(asset)} className="font-semibold text-destructive underline disabled:opacity-50">Remove</button>
              </div>
            ))}
          </div>
        )}
        {message && <p role="status" className="rounded-xl border border-border bg-muted/60 p-4 text-sm leading-6 text-foreground">{message}</p>}
      <div className="flex flex-wrap justify-between gap-3 border-t border-border pt-5">
        <button
          type="button"
          disabled={busy}
          onClick={() => void save()}
          className="rounded-xl border border-border bg-card px-4 py-3 text-sm font-semibold text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "Saving / uploading…" : "Save draft"}
        </button>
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
              disabled={busy}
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
