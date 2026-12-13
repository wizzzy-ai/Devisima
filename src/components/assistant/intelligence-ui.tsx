"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { LoaderCircle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

export const intelligenceInput = "w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary";

export function useIntelligenceRequest<T>() {
  const [data, setData] = useState<T>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);

  async function run(input: object) {
    if (controller.current) return;
    const current = new AbortController();
    controller.current = current;
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/ai/intelligence", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input), signal: current.signal,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "The assistant could not complete this request.");
      setData(result as T);
      return result as T;
    } catch (cause) {
      if (!current.signal.aborted) setError(cause instanceof Error ? cause.message : "The assistant could not complete this request.");
    } finally {
      controller.current = null;
      if (!current.signal.aborted) setPending(false);
    }
  }
  return { data, pending, error, run, clear: () => { setData(undefined); setError(""); } };
}

export function IntelligencePanel({ title, children, id }: { title: string; children: ReactNode; id?: string }) {
  return <section id={id} className="scroll-mt-28 space-y-4 rounded-2xl border border-primary/20 bg-card p-4 text-card-foreground sm:p-6">
    <h2 className="flex items-center gap-2 text-lg font-semibold"><Sparkles className="size-5 shrink-0 text-primary" aria-hidden="true" />{title}</h2>
    {children}
  </section>;
}

export function IntelligenceButton({ pending, children, onClick, disabled, type = "button" }: {
  pending: boolean; children: ReactNode; onClick?: () => void; disabled?: boolean; type?: "button" | "submit";
}) {
  return <Button type={type} onClick={onClick} disabled={disabled || pending}>
    {pending && <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />}
    {children}
  </Button>;
}

export function IntelligenceStatus({ pending, error }: { pending: boolean; error: string }) {
  return <>
    <p className={pending ? "text-sm text-muted-foreground" : "sr-only"} role="status">{pending ? "Devisima AI is working…" : ""}</p>
    {error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">{error}</p>}
  </>;
}
