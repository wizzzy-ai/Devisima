"use client";

import { useCallback, useEffect, useState } from "react";
import { ProductType, PreviewKind } from "@prisma/client";
import { AlertCircle, Check, Eye, EyeOff, LoaderCircle, Pencil, Plus, Tags, Trash2, X } from "lucide-react";
import { ATTRIBUTE_FIELDS } from "@/lib/catalog";

const MEDIA_KINDS = ["audio", "video", "image", "lottie", "document"] as const;
type MediaKind = (typeof MEDIA_KINDS)[number];

type Subtype = {
  id: string;
  key: string;
  label: string;
  productType: ProductType;
  fields: string[];
  previewKind: PreviewKind | null;
  acceptsPreviewMedia: string[] | null;
  enabled: boolean;
  order: number;
  _count: { products: number };
};

type FormState = {
  label: string;
  productType: ProductType;
  previewKind: PreviewKind;
  fields: string[];
  acceptsPreviewMedia: MediaKind[];
  enabled: boolean;
  order: number;
};

const EMPTY_FORM: FormState = {
  label: "",
  productType: "AUDIO",
  previewKind: "NONE",
  fields: [],
  acceptsPreviewMedia: [],
  enabled: true,
  order: 0,
};

const inputClass = "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all";
const labelClass = "block text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1.5";

function formatEnum(value: string) {
  return value.toLowerCase().replaceAll("_", " ");
}

export function AdminCategorySubtypes({ category, onClose }: { category: { id: string; name: string }; onClose: () => void }) {
  const [subtypes, setSubtypes] = useState<Subtype[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Subtype | "new" | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const fetchSubtypes = useCallback(async () => {
    const response = await fetch(`/api/admin/categories/${category.id}/subtypes`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || "Failed to load subtypes.");
    return (data.subtypes ?? []) as Subtype[];
  }, [category.id]);

  const load = useCallback(async () => {
    try {
      setSubtypes(await fetchSubtypes());
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "Failed to load subtypes." });
    } finally {
      setLoading(false);
    }
  }, [fetchSubtypes]);

  useEffect(() => {
    let cancelled = false;
    fetchSubtypes()
      .then((rows) => { if (!cancelled) setSubtypes(rows); })
      .catch((error) => { if (!cancelled) setMessage({ type: "error", text: error instanceof Error ? error.message : "Failed to load subtypes." }); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [fetchSubtypes]);

  const startCreate = () => {
    setEditing("new");
    setForm(EMPTY_FORM);
    setMessage(null);
  };

  const startEdit = (subtype: Subtype) => {
    setEditing(subtype);
    setForm({
      label: subtype.label,
      productType: subtype.productType,
      previewKind: subtype.previewKind ?? "NONE",
      fields: subtype.fields ?? [],
      acceptsPreviewMedia: (subtype.acceptsPreviewMedia ?? []).filter((m): m is MediaKind => (MEDIA_KINDS as readonly string[]).includes(m)),
      enabled: subtype.enabled,
      order: subtype.order,
    });
    setMessage(null);
  };

  const toggleInList = (list: string[], value: string) =>
    list.includes(value) ? list.filter((item) => item !== value) : [...list, value];

  const handleSave = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const isNew = editing === "new";
      const response = await fetch(
        isNew ? `/api/admin/categories/${category.id}/subtypes` : `/api/admin/categories/${category.id}/subtypes/${(editing as Subtype).id}`,
        {
          method: isNew ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            label: form.label,
            productType: form.productType,
            previewKind: form.previewKind === "NONE" ? null : form.previewKind,
            fields: form.fields,
            acceptsPreviewMedia: form.acceptsPreviewMedia,
            enabled: form.enabled,
            order: form.order,
          }),
        },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Failed to save subtype.");
      setEditing(null);
      setMessage({ type: "success", text: isNew ? "Subtype created." : "Subtype updated." });
      await load();
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "Failed to save subtype." });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleEnabled = async (subtype: Subtype) => {
    try {
      const response = await fetch(`/api/admin/categories/${category.id}/subtypes/${subtype.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: !subtype.enabled }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Failed to update subtype.");
      await load();
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "Failed to update subtype." });
    }
  };

  const handleDelete = async (subtype: Subtype) => {
    if (!window.confirm(`Delete subtype "${subtype.label}"?`)) return;
    try {
      const response = await fetch(`/api/admin/categories/${category.id}/subtypes/${subtype.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Failed to delete subtype.");
      setMessage({ type: "success", text: "Subtype deleted." });
      await load();
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "Failed to delete subtype." });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div>
            <h3 className="flex items-center gap-2 text-lg font-semibold text-foreground"><Tags className="h-5 w-5 text-primary" /> Product subtypes</h3>
            <p className="mt-0.5 text-sm text-muted-foreground">{category.name} — subtypes populate the seller Product Type dropdown and drive metadata fields, file formats and previews.</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 hover:bg-muted transition-colors" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {message && (
            <div className={`mb-4 flex items-start gap-3 rounded-xl border p-3 text-sm ${message.type === "success" ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-700" : "border-destructive/20 bg-destructive/10 text-destructive"}`}>
              {message.type === "success" ? <Check className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />}
              <span className="flex-1">{message.text}</span>
              <button onClick={() => setMessage(null)}><X className="h-4 w-4" /></button>
            </div>
          )}

          {editing ? (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>Label *</label>
                  <input className={inputClass} value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="e.g. Lottie animations" />
                </div>
                <div>
                  <label className={labelClass}>Product type *</label>
                  <select className={inputClass} value={form.productType} onChange={(e) => setForm({ ...form, productType: e.target.value as ProductType })}>
                    {Object.values(ProductType).map((type) => <option key={type} value={type}>{formatEnum(type)}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Default preview</label>
                  <select className={inputClass} value={form.previewKind} onChange={(e) => setForm({ ...form, previewKind: e.target.value as PreviewKind })}>
                    {Object.values(PreviewKind).map((kind) => <option key={kind} value={kind}>{formatEnum(kind)}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Display order</label>
                  <input type="number" min={0} className={inputClass} value={form.order} onChange={(e) => setForm({ ...form, order: parseInt(e.target.value) || 0 })} />
                </div>
              </div>

              <div>
                <label className={labelClass}>Metadata fields</label>
                <div className="grid max-h-44 gap-1.5 overflow-y-auto rounded-xl border border-border bg-muted/20 p-3 sm:grid-cols-2">
                  {Object.values(ATTRIBUTE_FIELDS).map((field) => (
                    <label key={field.key} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-muted/60">
                      <input
                        type="checkbox"
                        checked={form.fields.includes(field.key)}
                        onChange={() => setForm({ ...form, fields: toggleInList(form.fields, field.key) })}
                        className="rounded border-border"
                      />
                      <span className="text-foreground">{field.label}</span>
                      {field.required && <span className="text-xs text-muted-foreground">(req.)</span>}
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className={labelClass}>Accepted preview media</label>
                <div className="flex flex-wrap gap-2">
                  {MEDIA_KINDS.map((kind) => (
                    <label key={kind} className={`flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm capitalize transition-colors ${form.acceptsPreviewMedia.includes(kind) ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted/50"}`}>
                      <input
                        type="checkbox"
                        checked={form.acceptsPreviewMedia.includes(kind)}
                        onChange={() => setForm({ ...form, acceptsPreviewMedia: toggleInList(form.acceptsPreviewMedia, kind) as MediaKind[] })}
                        className="sr-only"
                      />
                      {kind}
                    </label>
                  ))}
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
                <input type="checkbox" checked={form.enabled} onChange={(e) => setForm({ ...form, enabled: e.target.checked })} className="rounded border-border" />
                Enabled — visible to sellers in the Product Type dropdown
              </label>

              <div className="flex justify-end gap-3 border-t border-border pt-4">
                <button onClick={() => setEditing(null)} className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted/50 transition-colors">Cancel</button>
                <button onClick={handleSave} disabled={busy || form.label.trim().length < 2} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors">
                  {busy && <LoaderCircle className="h-4 w-4 animate-spin" />}
                  {editing === "new" ? "Create subtype" : "Save changes"}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <button onClick={startCreate} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-colors">
                <Plus className="h-4 w-4" /> Add subtype
              </button>

              {loading ? (
                <div className="flex items-center justify-center py-10 text-muted-foreground"><LoaderCircle className="h-5 w-5 animate-spin" /></div>
              ) : subtypes.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border py-8 text-center text-sm text-muted-foreground">No subtypes yet. Sellers see the generic product types for this category.</p>
              ) : (
                <ul className="divide-y divide-border rounded-xl border border-border">
                  {subtypes.map((subtype) => (
                    <li key={subtype.id} className={`flex flex-wrap items-center gap-3 px-4 py-3 ${!subtype.enabled ? "opacity-60" : ""}`}>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-foreground">{subtype.label}</span>
                          <code className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">{subtype.key}</code>
                          <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">{formatEnum(subtype.productType)}</span>
                          {subtype.previewKind && subtype.previewKind !== "NONE" && (
                            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">{formatEnum(subtype.previewKind)}</span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {subtype.fields?.length ?? 0} metadata fields{subtype.acceptsPreviewMedia?.length ? ` · accepts ${subtype.acceptsPreviewMedia.join(", ")}` : ""} · {subtype._count.products} product{subtype._count.products === 1 ? "" : "s"}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button onClick={() => handleToggleEnabled(subtype)} className="rounded-lg p-2 hover:bg-muted transition-colors" title={subtype.enabled ? "Disable" : "Enable"}>
                          {subtype.enabled ? <Eye className="h-4 w-4 text-emerald-600" /> : <EyeOff className="h-4 w-4 text-muted-foreground" />}
                        </button>
                        <button onClick={() => startEdit(subtype)} className="rounded-lg p-2 hover:bg-muted transition-colors" title="Edit">
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(subtype)}
                          disabled={subtype._count.products > 0}
                          className="rounded-lg p-2 hover:bg-destructive/10 hover:text-destructive disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-foreground transition-colors"
                          title={subtype._count.products > 0 ? "Referenced by products — disable instead" : "Delete"}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
