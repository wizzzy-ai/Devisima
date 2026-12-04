"use client";

import { useState } from "react";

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

export function WebsitePreview({
  siteUrl,
  title,
  fallbackSrc,
  className,
  preferLive = false,
}: {
  siteUrl: string;
  title: string;
  fallbackSrc?: string;
  className: string;
  preferLive?: boolean;
}) {
  const isSompay = title.toLowerCase().includes("sompay") || siteUrl.toLowerCase().includes("sompay");
  const effectiveFallback = fallbackSrc || (isSompay ? "/products/sompay-preview.svg" : undefined);
  const preview = getPreviewUrls(siteUrl);
  const [failed, setFailed] = useState(!preview);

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
