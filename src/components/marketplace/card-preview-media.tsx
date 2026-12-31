"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

const STOP_EVENT = "devisima:card-audio-stop";

/** Mini play/pause control for audio product cards. Only one card plays at a time. */
export function CardAudioPlay({ assetId, title }: { assetId: string; title: string }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const src = `/api/products/assets/${assetId}`;

  useEffect(() => {
    const stop = () => {
      audioRef.current?.pause();
      setPlaying(false);
    };
    window.addEventListener(STOP_EVENT, stop);
    return () => window.removeEventListener(STOP_EVENT, stop);
  }, []);

  const toggle = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      window.dispatchEvent(new Event(STOP_EVENT));
      void audio.play();
    } else {
      audio.pause();
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? `Pause ${title} preview` : `Play ${title} preview`}
        className="absolute bottom-3 left-3 z-10 inline-flex items-center gap-2 rounded-full bg-[#0F4C5C] py-1.5 pl-1.5 pr-3 text-white shadow-md transition hover:bg-[#145a6c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
      >
        <span className="grid h-7 w-7 place-items-center rounded-full bg-white/20">
          {playing ? <Pause className="h-3.5 w-3.5 fill-current" /> : <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />}
        </span>
        <span className="flex h-4 items-center gap-[2px]" aria-hidden="true">
          {[0.5, 0.9, 0.7, 1, 0.6, 0.85, 0.45].map((h, i) => (
            <span key={i} className={`w-[2px] rounded-full ${playing ? "animate-pulse bg-[#35D0BA]" : "bg-white/70"}`} style={{ height: `${h * 100}%`, animationDelay: `${i * 120}ms` }} />
          ))}
        </span>
      </button>
      <audio
        ref={audioRef}
        src={src}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
    </>
  );
}

/** Centered play badge linking through to the product page for video/animation previews. */
export function CardPlayBadge({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} aria-label={label} className="absolute inset-0 z-[2] grid place-items-center bg-black/10 transition hover:bg-black/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-white/95 text-[#0F4C5C] shadow-lg transition group-hover:scale-110">
        <Play className="ml-0.5 h-5 w-5 fill-current" />
      </span>
    </Link>
  );
}
