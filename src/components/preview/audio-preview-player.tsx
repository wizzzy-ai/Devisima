"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";

type Props = {
  src: string;
  title: string;
};

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

const BAR_COUNT = 56;

/** Compute peak amplitudes for a waveform from decoded audio. */
async function computePeaks(audioUrl: string): Promise<number[] | null> {
  try {
    const response = await fetch(audioUrl);
    if (!response.ok) return null;
    const buffer = await response.arrayBuffer();
    const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    const context = new AudioCtx();
    try {
      const decoded = await context.decodeAudioData(buffer.slice(0));
      const channel = decoded.getChannelData(0);
      const block = Math.max(1, Math.floor(channel.length / BAR_COUNT));
      const peaks: number[] = [];
      for (let i = 0; i < BAR_COUNT; i++) {
        let peak = 0;
        const start = i * block;
        const end = Math.min(start + block, channel.length);
        for (let j = start; j < end; j += 16) {
          const v = Math.abs(channel[j]);
          if (v > peak) peak = v;
        }
        peaks.push(Math.min(1, peak * 1.6));
      }
      return peaks;
    } finally {
      void context.close();
    }
  } catch {
    return null;
  }
}

export function AudioPreviewPlayer({ src, title }: Props) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [peaks, setPeaks] = useState<number[] | null>(null);
  const progressRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    void computePeaks(src).then((result) => {
      if (!cancelled && result) setPeaks(result);
    });
    return () => { cancelled = true; };
  }, [src]);

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) void audio.play();
    else audio.pause();
  }, []);

  const seek = useCallback((clientX: number) => {
    const bar = progressRef.current;
    const audio = audioRef.current;
    if (!bar || !audio || !duration) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    audio.currentTime = ratio * duration;
    setCurrent(audio.currentTime);
  }, [duration]);

  const bars = peaks ?? Array.from({ length: BAR_COUNT }, (_, i) => 0.25 + 0.55 * Math.abs(Math.sin(i * 1.7)));

  return (
    <div className="rounded-2xl border border-[#dce3dd] bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? `Pause ${title}` : `Play ${title}`}
          className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#0F4C5C] text-white shadow transition hover:bg-[#145a6c] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#0F4C5C]/25"
        >
          {playing ? <Pause className="h-5 w-5 fill-current" /> : <Play className="ml-0.5 h-5 w-5 fill-current" />}
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-[#142b28]">{title}</p>
          <p className="text-xs text-[#687a73]">Audio preview</p>
        </div>
        <div className="flex items-center gap-2 text-xs tabular-nums text-[#687a73]">
          <span>{formatTime(current)}</span>
          <span aria-hidden="true">/</span>
          <span>{formatTime(duration)}</span>
        </div>
      </div>

      <div
        ref={progressRef}
        role="slider"
        aria-label={`Seek ${title}`}
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(current)}
        tabIndex={0}
        onClick={(event) => seek(event.clientX)}
        onKeyDown={(event) => {
          const audio = audioRef.current;
          if (!audio) return;
          if (event.key === "ArrowRight") audio.currentTime = Math.min(duration, audio.currentTime + 5);
          if (event.key === "ArrowLeft") audio.currentTime = Math.max(0, audio.currentTime - 5);
        }}
        className="group relative mt-4 flex h-12 cursor-pointer items-center gap-[2px] rounded-lg bg-[#eef2ec] px-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4C5C]/40"
      >
        {bars.map((peak, index) => {
          const played = duration ? (index / BAR_COUNT) * duration <= current : false;
          return (
            <span
              key={index}
              className={`flex-1 rounded-full transition-colors ${played ? "bg-[#0F4C5C]" : "bg-[#35D0BA]/50 group-hover:bg-[#35D0BA]"}`}
              style={{ height: `${Math.max(12, peak * 100)}%` }}
            />
          );
        })}
        <span
          className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#0F4C5C] shadow"
          style={{ left: `${duration ? (current / duration) * 100 : 0}%` }}
        />
      </div>

      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          onClick={() => { const audio = audioRef.current; if (audio) { audio.muted = !audio.muted; setMuted(audio.muted); } }}
          aria-label={muted ? "Unmute" : "Mute"}
          className="grid h-8 w-8 place-items-center rounded-lg text-[#536159] transition hover:bg-[#eef4ee] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4C5C]/40"
        >
          {muted || volume === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={muted ? 0 : volume}
          aria-label={`Volume for ${title}`}
          onChange={(event) => {
            const next = Number(event.target.value);
            setVolume(next);
            setMuted(next === 0);
            if (audioRef.current) { audioRef.current.volume = next; audioRef.current.muted = next === 0; }
          }}
          className="h-1.5 w-32 cursor-pointer accent-[#0F4C5C]"
        />
        <span className="ml-auto text-[11px] font-medium uppercase tracking-wide text-[#8a9a92]">Preview sample</span>
      </div>

      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
        onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)}
      />
    </div>
  );
}
