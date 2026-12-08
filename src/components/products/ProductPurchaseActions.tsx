"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { SignInPromptDialog } from "@/components/auth/SignInPromptDialog";
import Link from "next/link";
import { ArrowRight, BadgeCheck, Download, ShoppingCart } from "lucide-react";

export function ProductPurchaseActions({ productId, ownedPurchaseId, isSellerOwner = false }: { productId: string; ownedPurchaseId?: string; isSellerOwner?: boolean }) {
  const { status } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [prompt, setPrompt] = useState("");
  const [notice, setNotice] = useState("");
  const [adding, setAdding] = useState(false);

  if (ownedPurchaseId) return <div className="grid gap-3"><p className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#cfe8d9] bg-[#eff9f2] px-4 py-3 text-sm font-semibold text-[#17664f]"><BadgeCheck className="h-4 w-4" />Purchased</p><Link href={`/purchases/${ownedPurchaseId}`} className="group inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#0F4C5C] px-5 text-sm font-semibold text-white shadow-[0_8px_20px_-10px_rgba(15,76,92,.8)] transition hover:-translate-y-0.5 hover:bg-[#0b5c5b]"><Download className="h-4 w-4" />View purchase &amp; download<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></Link></div>;
  if (isSellerOwner) return <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-center text-sm font-semibold text-amber-900">You cannot buy your own product.</p>;

  async function addToCart(goToCheckout = false) {
    setNotice("");
    if (status !== "authenticated") {
      setPrompt("add this product to your cart");
      return;
    }
    if (adding) return;
    setAdding(true);
    try {
      const response = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });
      const result = await response.json().catch(() => null);
      if (response.status === 401) {
        setPrompt("add this product to your cart");
        return;
      }
      if (!response.ok) throw new Error(result?.message || "Could not add this product to your cart.");
      setNotice(result?.message || "Added to your cart.");
      window.dispatchEvent(new Event("devisima:cart-updated"));
      if (goToCheckout) router.push("/checkout");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not update your cart.");
    } finally {
      setAdding(false);
    }
  }

  function handleBuyNow() {
    setNotice("");
    if (status !== "authenticated") {
      setPrompt("buy this product");
      return;
    }
    void addToCart(true);
  }

  return (
    <>
      <div className="grid gap-3">
        <Button type="button" variant="default" size="lg" disabled={adding} onClick={() => { void addToCart(); }} className="h-12 w-full rounded-xl bg-gradient-to-r from-[#0F4C5C] to-[#087568] text-sm font-semibold text-white shadow-[0_10px_24px_-12px_rgba(15,76,92,.85)] transition hover:-translate-y-0.5 hover:from-[#0c5961] hover:to-[#09836e] hover:shadow-[0_14px_28px_-12px_rgba(15,76,92,.75)]"><ShoppingCart className="mr-2 h-4 w-4" />{adding ? "Adding…" : "Add to cart"}</Button>
        <Button type="button" variant="outline" size="lg" disabled={adding} onClick={handleBuyNow} className="group h-12 w-full rounded-xl border-[#d7e3dc] bg-white text-sm font-semibold text-[#29443a] hover:border-[#9ebdae] hover:bg-[#f3faf5]">{adding ? "Preparing checkout…" : <>Buy now<ArrowRight className="ml-1.5 h-4 w-4 transition-transform group-hover:translate-x-0.5" /></>}</Button>
      </div>
      {notice && <p className="mt-3 rounded-xl border border-[#e1ebe5] bg-[#f6faf7] px-3 py-2 text-center text-xs leading-5 text-[#48635a]" role="status">{notice}</p>}
      <SignInPromptDialog open={Boolean(prompt)} onClose={() => setPrompt("")} action={prompt} callbackUrl={pathname} />
    </>
  );
}
