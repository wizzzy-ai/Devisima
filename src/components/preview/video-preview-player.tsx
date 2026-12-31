"use client";

import { useEffect, useRef, useState } from "react";
import { Gauge, Maximize2, Minimize2, Pause, Play } from "lucide-react";

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

type Props = {
  src: string;
  title: string;
  poster?: string | null;
};

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function VideoPreviewPlayer({ src, title, poster }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggle = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play();
    else video.pause();
  };

  const changeSpeed = (value: number) => {
    setSpeed(value);
    if (videoRef.current) videoRef.current.playbackRate = value;
  };

  const toggleFullscreen = async () => {
    const container = containerRef.current;
    if (!container) return;
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
    } else {
      await container.requestFullscreen?.().catch(() => {});
    }
  };

  return (
    <div ref={containerRef} className="overflow-hidden rounded-2xl border border-[#dce3dd] bg-black shadow-sm">
      <div className="relative aspect-video bg-black">
        <video
          ref={videoRef}
          src={src}
          poster={poster ?? undefined}
          playsInline
          preload="metadata"
          className="h-full w-full object-contain"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
          onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
          onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)}
          onClick={toggle}
        />
        {!playing && (
          <button
            type="button"
            onClick={toggle}
            aria-label={`Play ${title}`}
            className="absolute inset-0 grid place-items-center bg-black/20 transition hover:bg-black/30 focus-visible:outline-none"
          >
            <span className="grid h-16 w-16 place-items-center rounded-full bg-white/95 text-[#0F4C5C] shadow-lg transition hover:scale-105">
              <Play className="ml-1 h-7 w-7 fill-current" />
            </span>
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 bg-[#142b28] px-4 py-3 text-white">
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? `Pause ${title}` : `Play ${title}`}
          className="grid h-9 w-9 place-items-center rounded-full bg-[#35D0BA] text-[#0F4C5C] transition hover:bg-[#4fe0cb] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        >
          {playing ? <Pause className="h-4 w-4 fill-current" /> : <Play className="ml-0.5 h-4 w-4 fill-current" />}
        </button>
        <div className="min-w-0 flex-1">
          <div className="h-1.5 overflow-hidden rounded-full bg-white/15">
            <div className="h-full rounded-full bg-[#35D0BA] transition-[width]" style={{ width: `${duration ? (current / duration) * 100 : 0}%` }} />
          </div>
          <p className="mt-1.5 text-[11px] tabular-nums text-white/70">{formatTime(current)} / {formatTime(duration)}</p>
        </div>
        <label className="flex items-center gap-1.5 text-[11px] font-medium text-white/70">
          <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
          <select
            value={speed}
            onChange={(event) => changeSpeed(Number(event.target.value))}
            aria-label={`Playback speed for ${title}`}
            className="rounded-md border border-white/15 bg-white/10 px-1.5 py-1 text-[11px] font-semibold text-white outline-none focus-visible:ring-2 focus-visible:ring-white/50"
          >
            {SPEEDS.map((value) => <option key={value} value={value} className="text-[#142b28]">{value}×</option>)}
          </select>
        </label>
        <button
          type="button"
          onClick={() => void toggleFullscreen()}
          onKeyDown={(event) => { if (event.key === "f" || event.key === "F") void toggleFullscreen(); }}
          aria-label={fullscreen ? `Exit fullscreen for ${title}` : `Fullscreen for ${title}`}
          className="grid h-9 w-9 place-items-center rounded-lg text-white/80 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
        >
          {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}
