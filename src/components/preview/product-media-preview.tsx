import { FileJson } from "lucide-react";
import { AudioPreviewPlayer } from "./audio-preview-player";
import { VideoPreviewPlayer } from "./video-preview-player";
import { MobileAppPreview } from "./mobile-app-preview";
import type { PreviewKind } from "@prisma/client";

export type PreviewAssetItem = {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
};

type Props = {
  previewKind: PreviewKind | string;
  previewAssets: PreviewAssetItem[];
  demoUrl: string | null;
  title: string;
  coverImage?: string | null;
};

function assetUrl(id: string) {
  return `/api/products/assets/${id}`;
}

function isAudio(asset: PreviewAssetItem) {
  return asset.mimeType.startsWith("audio/");
}

function isVideo(asset: PreviewAssetItem) {
  return asset.mimeType.startsWith("video/");
}

function isLottie(asset: PreviewAssetItem) {
  return asset.mimeType === "application/json" || /\.json$/i.test(asset.fileName);
}

/**
 * Renders the interactive preview appropriate for the product's preview kind.
 * Returns null for kinds already covered by the gallery/docs sections.
 */
export function ProductMediaPreview({ previewKind, previewAssets, demoUrl, title, coverImage }: Props) {
  if (previewKind === "MOBILE_APP" && demoUrl) {
    return (
      <section aria-label="App preview" className="rounded-2xl border border-[#dce3dd] bg-gradient-to-b from-[#f4faf6] to-white p-5 sm:p-8">
        <div className="mb-5 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0F4C5C]">Try the app</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-[#142b28]">Interactive mobile preview</h2>
          <p className="mt-1 text-sm text-[#687a73]">This hosted demo runs the seller’s web build of the app.</p>
        </div>
        <MobileAppPreview demoUrl={demoUrl} title={title} />
      </section>
    );
  }

  if (previewKind === "AUDIO") {
    const tracks = previewAssets.filter(isAudio);
    if (!tracks.length) return null;
    return (
      <section aria-label="Audio preview" className="space-y-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0F4C5C]">Listen before you buy</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-[#142b28]">Audio preview</h2>
        </div>
        {tracks.map((asset) => (
          <AudioPreviewPlayer key={asset.id} src={assetUrl(asset.id)} title={asset.fileName} />
        ))}
      </section>
    );
  }

  if (previewKind === "VIDEO") {
    const videos = previewAssets.filter(isVideo);
    if (!videos.length) return null;
    return (
      <section aria-label="Video preview" className="space-y-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0F4C5C]">Watch before you buy</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-[#142b28]">Video preview</h2>
        </div>
        {videos.map((asset) => (
          <VideoPreviewPlayer key={asset.id} src={assetUrl(asset.id)} title={asset.fileName} poster={coverImage ?? undefined} />
        ))}
      </section>
    );
  }

  if (previewKind === "ANIMATION") {
    const videos = previewAssets.filter(isVideo);
    const lotties = previewAssets.filter(isLottie);
    if (!videos.length && !lotties.length) return null;
    return (
      <section aria-label="Animation preview" className="space-y-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0F4C5C]">Preview the animation</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-[#142b28]">Animation preview</h2>
        </div>
        {videos.map((asset) => (
          <VideoPreviewPlayer key={asset.id} src={assetUrl(asset.id)} title={asset.fileName} poster={coverImage ?? undefined} />
        ))}
        {lotties.map((asset) => (
          <a
            key={asset.id}
            href={assetUrl(asset.id)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 rounded-2xl border border-[#dce3dd] bg-white p-4 shadow-sm transition hover:border-[#9bbbae]"
          >
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#e8f4ee] text-[#0F4C5C]"><FileJson className="h-5 w-5" /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-[#142b28]">{asset.fileName}</span>
              <span className="block text-xs text-[#687a73]">Lottie animation file — open to inspect the JSON</span>
            </span>
          </a>
        ))}
      </section>
    );
  }

  return null;
}
