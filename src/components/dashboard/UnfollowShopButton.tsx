"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Trash2 } from "lucide-react";

export function UnfollowShopButton({ sellerId }: { sellerId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function unfollow() {
    setBusy(true);
    try {
      const response = await fetch(`/api/sellers/${sellerId}/follow`, { method: "DELETE" });
      if (!response.ok) throw new Error("Could not unfollow this store.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <button type="button" onClick={() => void unfollow()} disabled={busy} aria-label="Unfollow store" className="shrink-0 text-xs font-medium text-muted-foreground transition-colors hover:text-destructive disabled:opacity-50">
      {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
    </button>
  );
}
