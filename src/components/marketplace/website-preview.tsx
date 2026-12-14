"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ExternalLink, Monitor, Smartphone, X } from "lucide-react";

function getPreviewUrls(siteUrl: string) {
  try {
    const url = new URL(siteUrl);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    const isRender = url.hostname.endsWith(".onrender.com");
    const targetUrl = url.toString();
    const homePage = new URL(url);
    homePage.pathname = "/";
    homePage.search = "";
    homePage.hash = "";
    const homePageUrl = homePage.toString();
    const screenshotUrl = `https://api.microlink.io/?url=${encodeURIComponent(homePageUrl)}&screenshot=true&meta=false&embed=screenshot.url&waitUntil=load&waitForTimeout=8000`;
    return { targetUrl, homePageUrl, screenshotUrl, isRender };
  } catch {
    return null;
  }
}

function LiveWebsitePreview({ src, title, className }: { src: string; title: string; className: string }) {
  const [loaded, setLoaded] = useState(false);

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {!loaded && (
        <div role="status" className="absolute inset-0 z-10 flex items-center justify-center bg-muted px-4 text-center text-sm text-muted-foreground">
          Loading live preview...
        </div>
      )}
      <iframe
        src={src}
        title={`${title} live website preview`}
        className="absolute inset-0 h-full w-full border-0"
        loading="lazy"
        referrerPolicy="no-referrer"
        sandbox="allow-forms allow-scripts allow-same-origin"
        tabIndex={-1}
        aria-hidden="true"
        style={{ pointerEvents: "none" }}
        onLoad={() => setLoaded(true)}
      />
    </div>
  );
}

function InteractiveWebsitePreview({
  src,
  title,
  screenshotUrl,
  fallbackSrc,
  fallbackSrcs,
  className,
}: {
  src: string;
  title: string;
  screenshotUrl: string;
  fallbackSrc?: string;
  fallbackSrcs?: string[];
  className: string;
}) {
  const [viewport, setViewport] = useState<"closed" | "desktop" | "mobile">("closed");
  const [failedScreenshots, setFailedScreenshots] = useState(0);
  const sellerScreenshots = [...new Set([...(fallbackSrcs ?? []), ...(fallbackSrc ? [fallbackSrc] : [])])];
  const screenshots = [...new Set([screenshotUrl, ...sellerScreenshots])];

  useEffect(() => {
    if (viewport === "closed") return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setViewport("closed");
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [viewport]);

  return (
    <div className={`relative overflow-hidden ${className}`}>
      <>
        <div role="region" aria-label={`${title} screenshots`} tabIndex={0} className="absolute inset-0 flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain">
          {screenshots.map((image, index) => <div key={image} className="relative h-full min-w-full snap-center bg-muted">
            {failedScreenshots >= screenshots.length ? <LiveWebsitePreview src={src} title={title} className="absolute inset-0" /> : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={image} alt={`${title} screenshot ${index + 1}`} className="absolute inset-0 h-full w-full object-cover object-top" loading="lazy" referrerPolicy="no-referrer" onError={(event) => {
                if (index === 0 && sellerScreenshots.length > 0 && event.currentTarget.dataset.fallbackTried !== "true") {
                  event.currentTarget.dataset.fallbackTried = "true";
                  event.currentTarget.src = sellerScreenshots[0];
                  event.currentTarget.alt = `${title} seller screenshot`;
                  return;
                }
                event.currentTarget.style.display = "none";
                setFailedScreenshots((count) => count + 1);
              }} />
            )}
          </div>)}
        </div>
        {screenshots.length > 1 && <span className="pointer-events-none absolute right-14 top-2 max-w-[calc(100%-4rem)] truncate rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-[#173d36] shadow">Scroll to browse screenshots</span>}
        <button type="button" onClick={() => setViewport("desktop")} className="absolute bottom-2 left-2 rounded-full bg-[#0F4C5C] px-3 py-2 text-xs font-semibold text-white shadow transition hover:bg-[#0b3d4a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">Open preview</button>
        {viewport !== "closed" && typeof document !== "undefined" && createPortal(<div role="dialog" aria-modal="true" aria-label={`${title} website preview`} className="fixed inset-0 z-[100] flex items-center justify-center bg-[#101817]/80 p-2 backdrop-blur-sm sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) setViewport("closed"); }}>
          <div className="flex h-[96dvh] w-full max-w-[1600px] flex-col overflow-hidden rounded-2xl border border-white/20 bg-[#f6f7f5] shadow-2xl sm:h-[92dvh]">
            <div className="flex min-h-14 flex-wrap items-center justify-between gap-2 border-b border-[#e4e8e5] bg-white px-3 py-2 sm:px-4">
              <div className="flex min-w-0 items-center gap-2">
                <span className="hidden shrink-0 items-center gap-1.5 sm:flex" aria-hidden="true"><i className="size-2.5 rounded-full bg-[#f18c83]" /><i className="size-2.5 rounded-full bg-[#edc66c]" /><i className="size-2.5 rounded-full bg-[#80c994]" /></span>
                <span className="max-w-[40vw] truncate rounded-md bg-[#f1f3f2] px-2.5 py-1 text-xs text-[#65716b]">{new URL(src).host}</span>
              </div>
              <div className="flex items-center gap-1 rounded-lg bg-[#f1f3f2] p-1" aria-label="Preview size">
                <button type="button" onClick={() => setViewport("desktop")} aria-pressed={viewport === "desktop"} className={`inline-flex min-h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold ${viewport === "desktop" ? "bg-white text-[#0F4C5C] shadow-sm" : "text-[#65716b] hover:text-[#173d36]"}`}><Monitor className="size-3.5" /> Desktop</button>
                <button type="button" onClick={() => setViewport("mobile")} aria-pressed={viewport === "mobile"} className={`inline-flex min-h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold ${viewport === "mobile" ? "bg-white text-[#0F4C5C] shadow-sm" : "text-[#65716b] hover:text-[#173d36]"}`}><Smartphone className="size-3.5" /> Mobile</button>
              </div>
              <div className="flex items-center gap-1">
                <a href={src} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#0F4C5C] px-3 text-xs font-semibold text-white hover:bg-[#0b3d4a]"><ExternalLink className="size-3.5" /> <span className="hidden sm:inline">Open in new tab</span><span className="sm:hidden">Open</span></a>
                <button type="button" onClick={() => setViewport("closed")} aria-label="Close website preview" className="grid size-9 place-items-center rounded-lg text-[#53615a] hover:bg-[#f1f3f2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4C5C]"><X className="size-4" /></button>
              </div>
            </div>
            <div className="flex min-h-0 flex-1 items-start justify-center overflow-auto bg-[#e7ebe8] p-2 sm:p-4">
              <iframe src={src} title={`${title} ${viewport} website preview`} className={`h-full shrink-0 border-0 bg-white shadow-xl transition-[width,border-radius] duration-200 ${viewport === "mobile" ? "w-[390px] max-w-full rounded-[1.75rem] border-[5px] border-[#202a27]" : "w-full rounded-lg"}`} loading="lazy" referrerPolicy="no-referrer" sandbox="allow-forms allow-scripts allow-same-origin" />
            </div>
          </div>
        </div>, document.body)}
      </>
    </div>
  );
}

export function WebsitePreview({
  siteUrl,
  title,
  fallbackSrc,
  className,
  preferLive = false,
  allowInteraction = false,
  fallbackSrcs,
}: {
  siteUrl: string;
  title: string;
  fallbackSrc?: string;
  className: string;
  preferLive?: boolean;
  allowInteraction?: boolean;
  fallbackSrcs?: string[];
}) {
  const isSompay = title.toLowerCase().includes("sompay") || siteUrl.toLowerCase().includes("sompay");
  const effectiveFallback = fallbackSrc || (isSompay ? "/sompay-preview.svg" : undefined);
  const preview = getPreviewUrls(siteUrl);
  const [failed, setFailed] = useState(!preview);

  if (preview && allowInteraction && !preferLive) {
    return <InteractiveWebsitePreview src={preview.targetUrl} title={title} screenshotUrl={preview.screenshotUrl} fallbackSrc={fallbackSrc} fallbackSrcs={fallbackSrcs} className={className} />;
  }

  if (preview && (preferLive || preview.isRender)) {
    return <LiveWebsitePreview src={preview.targetUrl} title={title} className={className} />;
  }

  if (failed) {
    if (fallbackSrc) {
      // eslint-disable-next-line @next/next/no-img-element
      return <img src={fallbackSrc} alt={title} className={className} />;
    }
    if (effectiveFallback) {
      // eslint-disable-next-line @next/next/no-img-element
      return <img src={effectiveFallback} alt={`${title} preview`} className={className} />;
    }
    if (preview) {
      return <LiveWebsitePreview src={preview.targetUrl} title={title} className={className} />;
    }
    return <div className={`${className} flex items-center justify-center bg-muted p-4 text-center text-sm text-muted-foreground`}>Website preview unavailable</div>;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={preview!.screenshotUrl}
      alt={`${title} website preview`}
      className={className}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
}
