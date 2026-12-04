"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Action = "submit" | "archive" | "delete";

type ProductActionsProps = {
  id: string;
  slug: string;
  title: string;
  status: string;
  canDelete: boolean;
};

export function ProductActions({ id, slug, title, status, canDelete }: ProductActionsProps) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busyAction, setBusyAction] = useState<Action | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const busy = busyAction !== null;

  async function run(action: Action) {
    if (action === "archive" && !window.confirm("Archive this product? It will no longer be available in the marketplace.")) return;

    setBusyAction(action);
    setMessage("");
    try {
      const endpoint = action === "submit"
        ? `/api/seller/products/${id}/submit`
        : action === "archive"
          ? `/api/seller/products/${id}/archive`
          : `/api/seller/products/${id}`;
      const response = await fetch(endpoint, { method: action === "submit" || action === "archive" ? "POST" : "DELETE" });
      const data: { message?: string; deleted?: boolean } = await response.json().catch(() => ({}));
      if (!response.ok && action === "delete" && data.deleted) {
        window.alert(data.message || "The product was deleted, but some stored files could not be removed. Please contact support.");
        setConfirmDelete(false);
        router.refresh();
        return;
      }
      if (!response.ok) throw new Error(data.message || "Action failed.");

      setMessage(data.message || "Action completed.");
      setConfirmDelete(false);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Action failed.");
    } finally {
      setBusyAction(null);
    }
  }

  const actionClass = "rounded-lg border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground transition hover:border-primary/30 hover:bg-muted disabled:cursor-wait disabled:opacity-50";

  return (
    <div className="flex flex-wrap items-center gap-2">
      {["DRAFT", "REJECTED", "CHANGES_REQUESTED", "PUBLISHED"].includes(status) && (
        <a className={actionClass} href={`/seller/products/${id}/edit`}>Edit</a>
      )}
      {status !== "ARCHIVED" && (
        <a className={actionClass} href={`/seller/products/${id}/preview`}>Preview</a>
      )}
      {status === "PUBLISHED" && (
        <a className={`${actionClass} border-transparent bg-muted`} href={`/products/${slug}`}>Marketplace listing</a>
      )}
      {["DRAFT", "REJECTED", "CHANGES_REQUESTED"].includes(status) && (
        <button
          type="button"
          disabled={busy || confirmDelete}
          onClick={() => void run("submit")}
          className={`${actionClass} border-transparent bg-accent text-accent-foreground transition hover:bg-accent/90`}
        >
          {busyAction === "submit" ? "Submitting..." : "Submit for review"}
        </button>
      )}
      {status !== "ARCHIVED" && (
        <button
          type="button"
          disabled={busy || confirmDelete}
          onClick={() => void run("archive")}
          className="rounded-lg px-3 py-2 text-xs font-semibold text-destructive transition hover:bg-destructive/10 disabled:cursor-wait disabled:opacity-50"
        >
          {busyAction === "archive" ? "Archiving..." : "Archive"}
        </button>
      )}
      {canDelete && !confirmDelete && (
        <button
          type="button"
          disabled={busy}
          onClick={() => setConfirmDelete(true)}
          className="rounded-lg border border-destructive/30 px-3 py-2 text-xs font-semibold text-destructive transition hover:bg-destructive/10 disabled:cursor-wait disabled:opacity-50"
        >
          Delete
        </button>
      )}
      {!canDelete && (
        <p className="w-full text-xs leading-5 text-muted-foreground">
          {status === "ARCHIVED"
            ? "This product has sales or buyer history and is kept for records."
            : "Products with sales or buyer history can’t be deleted. Archive the listing instead."}
        </p>
      )}
      {confirmDelete && (
        <div className="w-full rounded-xl border border-destructive/30 bg-destructive/5 p-3">
          <p className="text-sm font-semibold text-foreground">Delete “{title}” permanently?</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            This removes the product and its files. This action can’t be undone.
          </p>
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmDelete(false)}
              className={actionClass}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void run("delete")}
              className="rounded-lg bg-destructive px-3 py-2 text-xs font-semibold text-destructive-foreground transition hover:bg-destructive/90 disabled:cursor-wait disabled:opacity-50"
            >
              {busyAction === "delete" ? "Deleting..." : "Delete permanently"}
            </button>
          </div>
        </div>
      )}
      {message && <span role="status" className="w-full text-xs text-foreground">{message}</span>}
    </div>
  );
}
