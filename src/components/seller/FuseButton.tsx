"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import SaveIcon from "@hugeicons/core-free-icons/SaveIcon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import Undo02Icon from "@hugeicons/core-free-icons/Undo02Icon";
import styles from "./product-editor.module.css";

type Phase = "idle" | "armed" | "saving" | "saved";

type FuseButtonProps = {
  label: string;
  doneLabel: string;
  undoLabel: string;
  undoWindow: number;
  fuseThickness: number;
  crossfadeMs: number;
  pauseOnHover: boolean;
  disabled: boolean;
  onCommit: () => Promise<boolean>;
  onUndo: () => void;
  onPendingChange: (pending: boolean) => void;
};

export default function FuseButton({
  label,
  doneLabel,
  undoLabel,
  undoWindow,
  fuseThickness,
  crossfadeMs,
  pauseOnHover,
  disabled,
  onCommit,
  onUndo,
  onPendingChange,
}: FuseButtonProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [instant, setInstant] = useState(false);
  const rim = useRef<SVGRectElement>(null);
  const animation = useRef<Animation | null>(null);
  const hover = useRef({ canPause: false, paused: false });
  const commit = useRef(onCommit);

  useEffect(() => {
    commit.current = onCommit;
  }, [onCommit]);

  useEffect(() => {
    const syncVisibility = () => {
      const current = animation.current;
      if (!current || current.playState === "finished") return;
      if (document.hidden || hover.current.paused) current.pause();
      else current.play();
    };

    document.addEventListener("visibilitychange", syncVisibility);
    return () => {
      document.removeEventListener("visibilitychange", syncVisibility);
      animation.current?.cancel();
      animation.current = null;
    };
  }, []);

  useEffect(() => {
    if (phase !== "saved") return;
    const reset = window.setTimeout(() => setPhase("idle"), 1800);
    return () => window.clearTimeout(reset);
  }, [phase]);

  function arm() {
    if (disabled || phase === "saving" || animation.current || !rim.current) return;
    hover.current = { canPause: false, paused: false };
    const fuse = rim.current.animate(
      [{ strokeDashoffset: 0 }, { strokeDashoffset: -1 }],
      { duration: undoWindow, easing: "linear", fill: "both" },
    );
    animation.current = fuse;
    setPhase("armed");
    onPendingChange(true);
    if (document.hidden) fuse.pause();

    fuse.onfinish = async () => {
      if (animation.current !== fuse) return;
      animation.current = null;
      fuse.cancel();
      setPhase("saving");
      let saved = false;
      try {
        saved = await commit.current();
      } catch (error) {
        console.error("Could not complete the draft save.", error);
      } finally {
        setPhase(saved ? "saved" : "idle");
        onPendingChange(false);
      }
    };
  }

  function undo() {
    const fuse = animation.current;
    if (!fuse || fuse.playState === "finished") return;
    animation.current = null;
    fuse.cancel();
    setPhase("idle");
    onPendingChange(false);
    onUndo();
  }

  return (
    <>
      <button
        type="button"
        disabled={phase === "saving" || (disabled && phase !== "armed")}
        aria-label={phase === "armed" ? "Undo draft save" : phase === "saving" ? "Saving draft" : label}
        aria-keyshortcuts={phase === "armed" ? "Escape" : undefined}
        aria-busy={phase === "saving"}
        data-save-state={phase}
        data-instant={instant ? "" : undefined}
        style={{ "--fuse-stroke": `${fuseThickness}px`, "--fuse-crossfade": `${crossfadeMs}ms` } as CSSProperties}
        onClick={(event) => {
          setInstant(event.detail === 0);
          if (phase === "armed") undo();
          else arm();
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && phase === "armed") {
            event.preventDefault();
            setInstant(true);
            undo();
          }
        }}
        onPointerEnter={(event) => {
          if (!pauseOnHover || event.pointerType !== "mouse" || !hover.current.canPause || !animation.current) return;
          if (animation.current.playState === "finished") return;
          hover.current.paused = true;
          animation.current.pause();
        }}
        onPointerLeave={(event) => {
          if (event.pointerType !== "mouse" || !animation.current) return;
          hover.current.canPause = true;
          hover.current.paused = false;
          if (!document.hidden && animation.current.playState !== "finished") animation.current.play();
        }}
        className={`${styles.saveDraft} rounded-xl border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-60`}
      >
        <span className={styles.saveFace} data-face="idle" aria-hidden="true">
          <HugeiconsIcon icon={SaveIcon} size={14} strokeWidth={1.8} className="text-primary" /> {label}
        </span>
        <span className={styles.saveFace} data-face="armed" aria-hidden="true">
          <HugeiconsIcon icon={Undo02Icon} size={14} strokeWidth={1.8} className={styles.undoIcon} /> {undoLabel}
        </span>
        <span className={styles.saveFace} data-face="saving" aria-hidden="true">Saving…</span>
        <span className={styles.saveFace} data-face="saved" aria-hidden="true">
          <HugeiconsIcon icon={Tick02Icon} size={14} strokeWidth={2} /> {doneLabel}
        </span>
        <svg className={styles.saveRim} aria-hidden="true">
          <rect ref={rim} pathLength="1" />
        </svg>
      </button>
      <span className="sr-only" role="status">
        {phase === "armed" ? "Draft save scheduled. Choose Undo to cancel." : phase === "saving" ? "Saving draft." : phase === "saved" ? "Draft saved." : ""}
      </span>
    </>
  );
}
