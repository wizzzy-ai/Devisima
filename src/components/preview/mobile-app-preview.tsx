"use client";

import { useState } from "react";
import { RefreshCw, Smartphone } from "lucide-react";

type Props = {
  demoUrl: string;
  title: string;
};

/** Smartphone-framed interactive preview for hosted mobile web demos. */
export function MobileAppPreview({ demoUrl, title }: Props) {
  const [reloadKey, setReloadKey] = useState(0);

  return (
    <div className="mx-auto w-full max-w-[380px]">
      <div className="rounded-[2.5rem] border-[10px] border-[#1c2420] bg-[#1c2420] shadow-[0_30px_80px_-30px_rgba(15,76,92,0.55)]">
        <div className="relative overflow-hidden rounded-[1.9rem] bg-white">
          <div className="flex items-center justify-between bg-[#0F4C5C] px-5 pb-1 pt-2.5">
            <span className="text-[10px] font-semibold text-white/80">{new URL(demoUrl).hostname}</span>
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className="h-1.5 w-1.5 rounded-full bg-white/50" />
              <span className="mx-1 h-3.5 w-16 rounded-full bg-black/70" />
              <span className="h-1.5 w-1.5 rounded-full bg-white/50" />
            </div>
          </div>
          <iframe
            key={reloadKey}
            src={demoUrl}
            title={`${title} mobile preview`}
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
            className="h-[560px] w-full bg-white sm:h-[600px]"
          />
        </div>
      </div>
      <div className="mt-4 flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => setReloadKey((key) => key + 1)}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#dce3dd] bg-white px-4 py-2 text-xs font-semibold text-[#31564b] shadow-sm transition hover:border-[#9bbbae] hover:bg-[#f0f8f3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4C5C]/40"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh preview
        </button>
        <a
          href={demoUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full bg-[#0F4C5C] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#145a6c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4C5C]/40"
        >
          <Smartphone className="h-3.5 w-3.5" /> Open demo
        </a>
      </div>
    </div>
  );
}
