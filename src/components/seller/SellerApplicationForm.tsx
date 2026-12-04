"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { sellerApplicationSchema } from "@/lib/validation/auth";
import { LoaderCircle, Save, Trash2 } from "lucide-react";

const fieldClass = "mt-2 w-full rounded-xl border border-border bg-card px-4 py-3 text-sm text-foreground outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/10";

const productTypeOptions = [
  "Flutter apps",
  "React/Next.js projects",
  "Websites",
  "SaaS applications",
  "APIs",
  "UI kits",
  "Templates",
  "Business systems",
  "Other",
];

const technologyOptions = [
  "Flutter",
  "React",
  "Next.js",
  "Node.js",
  "Laravel",
  "Django",
  "PHP",
  "Java",
  "C#",
  "Other",
];

type SellerApplicationValues = {
  id: string;
  storeName: string;
  description: string;
  productTypes: string[];
  technologies: string[];
  portfolioUrl: string | null;
  githubUrl: string | null;
  whyJoin: string | null;
};

export function SellerApplicationForm({ initialApplication, resubmission = false, onCancel }: {
  initialApplication?: SellerApplicationValues;
  resubmission?: boolean;
  onCancel?: () => void;
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [pendingAction, setPendingAction] = useState<"submit" | "save" | "delete" | null>(null);
  const [error, setError] = useState("");
  const [selectedProductTypes, setSelectedProductTypes] = useState<string[]>(initialApplication?.productTypes ?? []);
  const [selectedTechnologies, setSelectedTechnologies] = useState<string[]>(initialApplication?.technologies ?? []);
  const [confirmedResubmission, setConfirmedResubmission] = useState(false);
  const [draftId, setDraftId] = useState(!resubmission ? initialApplication?.id ?? null : null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const pending = pendingAction !== null;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    const productTypes = form.getAll("productTypes") as string[];
    const technologies = form.getAll("technologies") as string[];
    const values = {
      storeName: form.get("storeName"),
      description: form.get("description"),
      productTypes,
      technologies,
      portfolioUrl: form.get("portfolioUrl") || "",
      githubUrl: form.get("githubUrl") || "",
      whyJoin: form.get("whyJoin") || "",
      ...(resubmission && initialApplication ? {
        applicationId: initialApplication.id,
        confirmResubmission: confirmedResubmission,
      } : {}),
    };
    const parsed = sellerApplicationSchema.safeParse(values);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your application details.");
      return;
    }
    setPendingAction("submit");
    try {
      const response = await fetch("/api/seller/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const result = await response.json().catch(() => null) as { message?: string } | null;
      if (!response.ok) throw new Error(result?.message ?? "We could not submit your application.");
      router.replace("/seller/apply?submitted=1");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "A network error occurred. Please try again.");
    } finally {
      setPendingAction(null);
    }
  }

  async function saveDraft() {
    setError("");
    const formElement = formRef.current;
    if (!formElement) {
      setError("We could not read your application. Refresh the page and try again.");
      return;
    }

    const form = new FormData(formElement);
    const values = {
      storeName: String(form.get("storeName") ?? ""),
      description: String(form.get("description") ?? ""),
      productTypes: form.getAll("productTypes").map(String),
      technologies: form.getAll("technologies").map(String),
      portfolioUrl: String(form.get("portfolioUrl") ?? ""),
      githubUrl: String(form.get("githubUrl") ?? ""),
      whyJoin: String(form.get("whyJoin") ?? ""),
    };

    setPendingAction("save");
    try {
      const response = await fetch("/api/seller/applications", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const result = await response.json().catch(() => null) as {
        message?: string;
        application?: { id?: string };
      } | null;
      if (!response.ok) throw new Error(result?.message ?? "We could not save your draft.");
      if (!result?.application?.id) throw new Error("We could not confirm that your draft was saved. Refresh to check.");
      setDraftId(result.application.id);
      setConfirmDelete(false);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "A network error occurred. Please try again.");
    } finally {
      setPendingAction(null);
    }
  }

  async function deleteDraft() {
    if (!draftId) {
      setError("This draft could not be found. Refresh the page and try again.");
      return;
    }

    setError("");
    setPendingAction("delete");
    try {
      const response = await fetch("/api/seller/applications", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ applicationId: draftId }),
      });
      const result = await response.json().catch(() => null) as { message?: string } | null;
      if (!response.ok) throw new Error(result?.message ?? "We could not delete your draft.");
      router.replace("/seller/apply?draftDeleted=1");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "A network error occurred. Please try again.");
    } finally {
      setPendingAction(null);
    }
  }

  return (
    <form ref={formRef} onSubmit={submit} className="space-y-6">
      <div>
        <label className="block text-sm font-semibold text-foreground">Store name</label>
        <input name="storeName" required minLength={2} maxLength={80} defaultValue={initialApplication?.storeName} className={fieldClass} placeholder="What should buyers see as your seller/store name?" />
      </div>

      <div>
        <label className="block text-sm font-semibold text-foreground">About you</label>
        <textarea name="description" required minLength={40} maxLength={2000} rows={4} defaultValue={initialApplication?.description} className={fieldClass} placeholder="Tell us briefly about yourself and what you build." />
      </div>

      <fieldset className="space-y-3 rounded-2xl border border-border bg-muted/20 p-4 sm:p-5">
        <legend className="flex w-full flex-wrap items-baseline justify-between gap-2 text-sm font-semibold text-foreground">
          <span>What do you plan to sell? <span className="font-normal text-muted-foreground">(Select all that apply)</span></span>
          <span className="text-xs font-normal text-muted-foreground">{selectedProductTypes.length} selected</span>
        </legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {productTypeOptions.map((option) => (
            <label
              key={option}
              className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition-colors focus-within:ring-2 focus-within:ring-primary/30 ${
                selectedProductTypes.includes(option)
                  ? "border-primary bg-primary/5 text-foreground"
                  : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:bg-muted/60"
              }`}
            >
              <input
                type="checkbox"
                name="productTypes"
                value={option}
                checked={selectedProductTypes.includes(option)}
                onChange={(event) => setSelectedProductTypes((current) => event.target.checked ? [...current, option] : current.filter((value) => value !== option))}
                className="h-4 w-4 shrink-0 cursor-pointer accent-primary"
              />
              <span className="font-semibold">{option}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-3 rounded-2xl border border-border bg-muted/20 p-4 sm:p-5">
        <legend className="flex w-full flex-wrap items-baseline justify-between gap-2 text-sm font-semibold text-foreground">
          <span>Technologies <span className="font-normal text-muted-foreground">(Select all that apply)</span></span>
          <span className="text-xs font-normal text-muted-foreground">{selectedTechnologies.length} selected</span>
        </legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {technologyOptions.map((option) => (
            <label
              key={option}
              className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition-colors focus-within:ring-2 focus-within:ring-primary/30 ${
                selectedTechnologies.includes(option)
                  ? "border-primary bg-primary/5 text-foreground"
                  : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:bg-muted/60"
              }`}
            >
              <input
                type="checkbox"
                name="technologies"
                value={option}
                checked={selectedTechnologies.includes(option)}
                onChange={(event) => setSelectedTechnologies((current) => event.target.checked ? [...current, option] : current.filter((value) => value !== option))}
                className="h-4 w-4 shrink-0 cursor-pointer accent-primary"
              />
              <span className="font-semibold">{option}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label className="block text-sm font-semibold text-foreground">Portfolio URL <span className="font-normal text-muted-foreground">(optional)</span></label>
        <input name="portfolioUrl" type="url" maxLength={2048} defaultValue={initialApplication?.portfolioUrl ?? ""} className={fieldClass} placeholder="https://yourportfolio.com" />
      </div>

      <div>
        <label className="block text-sm font-semibold text-foreground">GitHub URL <span className="font-normal text-muted-foreground">(optional)</span></label>
        <input name="githubUrl" type="url" maxLength={2048} defaultValue={initialApplication?.githubUrl ?? ""} className={fieldClass} placeholder="https://github.com/yourusername" />
      </div>

      <div>
        <label className="block text-sm font-semibold text-foreground">Why do you want to sell on Devisima? <span className="font-normal text-muted-foreground">(optional)</span></label>
        <textarea name="whyJoin" maxLength={1500} rows={3} defaultValue={initialApplication?.whyJoin ?? ""} className={fieldClass} placeholder="Tell us what motivates you to join our marketplace." />
      </div>

      {resubmission && (
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-muted/40 p-4 text-sm leading-6 text-foreground">
          <input
            type="checkbox"
            checked={confirmedResubmission}
            onChange={(event) => setConfirmedResubmission(event.target.checked)}
            className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-primary"
          />
          <span>I confirm that these details are accurate and I want to resubmit this application for review.</span>
        </label>
      )}

      {error && (
        <div className="rounded-lg bg-destructive/10 border border-destructive/20 px-4 py-3">
          <p role="alert" className="text-sm text-destructive">{error}</p>
        </div>
      )}

      {!resubmission && draftId && (
        <div role="status" className="rounded-xl border border-primary/15 bg-primary/5 px-4 py-3">
          <p className="text-sm font-semibold text-foreground">Saved draft</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">Only you can see this application. It has not been sent for review.</p>
        </div>
      )}

      {!resubmission && confirmDelete && draftId && (
        <div className="flex flex-col gap-3 rounded-xl border border-destructive/20 bg-destructive/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-medium text-foreground">Delete this saved draft? This cannot be undone.</p>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => setConfirmDelete(false)}
              className="inline-flex min-h-10 items-center justify-center rounded-lg border border-border bg-background px-4 text-sm font-semibold text-foreground transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
            >
              Keep draft
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => void deleteDraft()}
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-destructive px-4 text-sm font-semibold text-destructive-foreground transition hover:bg-destructive/90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pendingAction === "delete" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              {pendingAction === "delete" ? "Deleting draft..." : "Delete permanently"}
            </button>
          </div>
        </div>
      )}

      <div className={resubmission ? "flex flex-col gap-3 sm:flex-row sm:justify-end" : "flex flex-col gap-3 sm:flex-row sm:items-center"}>
        {!resubmission && (
          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              disabled={pending}
              onClick={() => void saveDraft()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-5 py-3 text-sm font-semibold text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {pendingAction === "save" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {pendingAction === "save" ? "Saving draft..." : "Save draft"}
            </button>
            {draftId && !confirmDelete && (
              <button
                type="button"
                disabled={pending}
                onClick={() => setConfirmDelete(true)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-destructive/25 bg-background px-5 py-3 text-sm font-semibold text-destructive transition hover:bg-destructive/5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-destructive/15 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                <Trash2 className="h-4 w-4" />
                Delete draft
              </button>
            )}
          </div>
        )}
        {resubmission && onCancel && (
          <button
            type="button"
            disabled={pending}
            onClick={onCancel}
            className="inline-flex w-full items-center justify-center rounded-xl border border-border bg-background px-5 py-3 text-sm font-semibold text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            Cancel
          </button>
        )}
        <button
          disabled={pending}
          className={`${resubmission ? "w-full sm:w-auto" : "w-full sm:ml-auto sm:w-auto"} flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60`}
        >
          {pendingAction === "submit" ? (
            <>
              <LoaderCircle className="h-4 w-4 animate-spin" />
              Submitting application
            </>
          ) : (
            resubmission ? "Resubmit application" : "Submit application"
          )}
        </button>
      </div>
    </form>
  );
}

