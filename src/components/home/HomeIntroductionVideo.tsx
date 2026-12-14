"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { Play, X } from "lucide-react";

const dismissalKey = "devisima-intro-video-dismissed-v1";
const openEventName = "devisima:open-intro-video";

function subscribeToDismissal(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("devisima:intro-video-dismissed", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("devisima:intro-video-dismissed", callback);
  };
}

function hasDismissedIntroduction() {
  try {
    return window.localStorage.getItem(dismissalKey) === "true";
  } catch {
    return false;
  }
}

export function HomeIntroductionVideoPopup() {
  const pathname = usePathname();
  const dismissed = useSyncExternalStore(subscribeToDismissal, hasDismissedIntroduction, () => true);
  const [manuallyDismissed, setManuallyDismissed] = useState(false);
  const [manuallyOpened, setManuallyOpened] = useState(false);
  const isOpen = pathname !== "/ai" && (manuallyOpened || (!dismissed && !manuallyDismissed));
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const open = () => {
      setManuallyDismissed(false);
      setManuallyOpened(true);
    };
    window.addEventListener(openEventName, open);
    return () => window.removeEventListener(openEventName, open);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
      closeButtonRef.current?.focus();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  function dismiss() {
    setManuallyOpened(false);
    setManuallyDismissed(true);
    try {
      window.localStorage.setItem(dismissalKey, "true");
      window.dispatchEvent(new Event("devisima:intro-video-dismissed"));
    } catch (error) {
      console.warn("Could not save the Devisima introduction preference.", error);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="devisima-intro-title"
      aria-describedby="devisima-intro-description"
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
      className={`fixed inset-0 m-0 h-dvh w-screen max-h-none max-w-none place-items-center overflow-y-auto border-0 bg-transparent p-4 text-foreground backdrop:bg-transparent ${isOpen ? "grid" : "hidden"}`}
    >
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-foreground/65 backdrop-blur-md"
        onClick={dismiss}
      />
      <section className="relative z-10 my-auto w-full max-w-5xl overflow-y-auto rounded-[1.75rem] border border-border bg-card text-card-foreground shadow-2xl shadow-black/30">
        <header className="relative isolate flex items-start justify-between gap-5 overflow-hidden px-5 py-5 sm:px-8 sm:py-7">
          <div className="pointer-events-none absolute -right-12 -top-24 -z-10 h-64 w-64 rounded-full bg-primary/10 blur-3xl" />
          <div className="flex min-w-0 items-start gap-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
              <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Welcome to Devisima</p>
              <h2 id="devisima-intro-title" className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                See what Devisima is all about
              </h2>
              <p id="devisima-intro-description" className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                Discover a marketplace for ready-made software, useful digital products, and independent creators.
              </p>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={dismiss}
            aria-label="Close Devisima introduction"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-border bg-muted/40 text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        <div className="relative aspect-video bg-black">
          {isOpen && (
            <iframe
              src="https://www.youtube-nocookie.com/embed/uLgI21Pzm98?rel=0"
              title="Introduction to Devisima"
              className="absolute inset-0 h-full w-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          )}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/30 px-5 py-4 sm:px-8">
          <p className="text-xs leading-5 text-muted-foreground">Close this anytime. You can reopen it from the homepage.</p>
          <button
            type="button"
            onClick={dismiss}
            className="inline-flex min-h-10 items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Explore Devisima
          </button>
        </footer>
      </section>
    </dialog>
  );
}

export function HomeIntroductionVideoTrigger() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(openEventName))}
      className="mt-6 inline-flex min-h-12 items-center gap-3 rounded-2xl border border-border bg-card/80 px-4 py-2.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
        <Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true" />
      </span>
      <span>
        <span className="block text-sm font-bold text-foreground">Watch the Devisima introduction</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">See what you can discover here</span>
      </span>
    </button>
  );
}
