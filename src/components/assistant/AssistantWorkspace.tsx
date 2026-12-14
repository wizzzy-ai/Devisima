"use client";

import Link from "next/link";
import Image from "next/image";
import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { ArrowLeft, ArrowUpRight, BrainCircuit, ChartNoAxesCombined, History, MessageSquare, Plus, Search, Sparkles, WandSparkles, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Ferrofluid from "@/components/home/Ferrofluid";
import styles from "./assistant-workspace.module.css";

export type WorkspaceMode = "chat" | "discover";
export type WorkspaceFeature = "find" | "recommendations" | "market" | "create" | "ask" | "pricing";
export type WorkspaceFeaturePanel = "pricing" | "insights" | null;
export type AssistantRole = "USER" | "SELLER" | "ADMIN" | null;

const fluidColors = ["#0F4C5C", "#35D0BA", "#B9E84A"];

const modes = [
  { id: "chat", label: "Ask Devi AI", icon: MessageSquare },
  { id: "discover", label: "Find products", icon: Search },
] as const;

const features = [
  { id: "find", title: "Find a Product", description: "Discover digital products that match your project requirements.", icon: Search },
  { id: "recommendations", title: "Smart Recommendations", description: "Get personalized product recommendations for your next idea.", icon: BrainCircuit },
  { id: "market", title: "Market Intelligence", description: "Explore marketplace trends, customer demand and potential opportunities.", icon: ChartNoAxesCombined },
  { id: "create", title: "Create with AI", description: "Generate professional product descriptions, titles, features and tags.", icon: WandSparkles },
  { id: "ask", title: "Ask Devi", description: "Get intelligent assistance with Devisima, digital products and technical requirements.", icon: MessageSquare },
  { id: "pricing", title: "AI Pricing Assistant", description: "Discover competitive pricing suggestions for your digital products.", icon: Sparkles },
] as const;

function SpotlightFeatureCard({
  id, title, description, icon: Icon, locked, disabled, onSelect,
}: {
  id: WorkspaceFeature;
  title: string;
  description: string;
  icon: typeof Search;
  locked: boolean;
  disabled: boolean;
  onSelect: (feature: WorkspaceFeature) => void;
}) {
  function updateSpotlight(event: ReactPointerEvent<HTMLButtonElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--spotlight-x", `${event.clientX - bounds.left}px`);
    event.currentTarget.style.setProperty("--spotlight-y", `${event.clientY - bounds.top}px`);
  }

  return (
    <button
      type="button"
      onClick={() => onSelect(id)}
      onPointerMove={updateSpotlight}
      disabled={disabled}
      aria-describedby={locked ? `ai-feature-${id}-access` : undefined}
      className={`${styles.featureCard} group flex min-h-[7.5rem] w-full flex-col items-start rounded-2xl border border-border bg-card p-3 text-left text-card-foreground shadow-sm transition hover:-translate-y-0.5 hover:border-[#0D9488]/45 hover:shadow-md focus-visible:ring-2 focus-visible:ring-[#0D9488] focus-visible:outline-none motion-reduce:transform-none disabled:cursor-not-allowed disabled:opacity-55 sm:min-h-32 sm:p-5`}
    >
      <span className="flex w-full items-start justify-between gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-xl border border-border bg-background text-[#0D9488] sm:size-10">
          <Icon className="size-[1.15rem]" aria-hidden="true" />
        </span>
        {locked && <span id={`ai-feature-${id}-access`} className="rounded-full border border-border bg-background px-1.5 py-1 text-[9px] font-semibold text-muted-foreground sm:px-2 sm:text-[10px]">Seller access</span>}
      </span>
      <span className="mt-3 text-xs font-semibold tracking-tight sm:mt-4 sm:text-sm">{title}</span>
      <span className="mt-1 text-[11px] leading-4 text-muted-foreground sm:mt-1.5 sm:text-xs sm:leading-5">{description}</span>
    </button>
  );
}

export function AssistantWorkspace({
  mode, setMode, onNew, openHistory, toggleHistory, signedIn, disabled,
  empty, history, messages, composer, role, onSelectFeature, activeFeaturePanel, featurePanel, onCloseFeaturePanel, temporaryChat,
}: {
  mode: WorkspaceMode;
  setMode: (mode: WorkspaceMode) => void;
  onNew: () => void;
  openHistory: boolean;
  toggleHistory: () => void;
  signedIn: boolean;
  disabled: boolean;
  empty: boolean;
  history: ReactNode;
  messages: ReactNode;
  composer: ReactNode;
  role: AssistantRole;
  onSelectFeature: (feature: WorkspaceFeature) => void;
  activeFeaturePanel: WorkspaceFeaturePanel;
  featurePanel: ReactNode;
  onCloseFeaturePanel: () => void;
  temporaryChat: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const canViewInsights = role === "SELLER" || role === "ADMIN";

  return (
    <div className={`${styles.workspace} relative isolate grid min-w-0 gap-3 lg:grid-cols-[235px_minmax(0,1fr)] xl:grid-cols-[252px_minmax(0,1fr)] xl:gap-4`}>
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="absolute inset-0 opacity-80">
          <Ferrofluid
            className="h-full w-full"
            dpr={1}
            colors={fluidColors}
            speed={0.3}
            scale={1.2}
            turbulence={0.8}
            fluidity={0.15}
            rimWidth={0.25}
            sharpness={3}
            shimmer={1.2}
            glow={2.5}
            flowDirection="down"
            opacity={0.92}
            mouseInteraction={false}
            paused={reduceMotion ?? false}
          />
        </div>
        <div className="absolute inset-0 bg-[#f7f8ee]/55" />
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-[#f7f8ee]" />
      </div>
      <aside className={`${styles.sidebar} relative z-10 hidden min-h-0 flex-col overflow-hidden rounded-[1.6rem] p-4 text-white lg:flex`} aria-label="AI workspace">
        <div className="relative mb-6 h-14 shrink-0 overflow-hidden rounded-xl bg-[#f1f8f3]">
          <Image
            src="/devi-ai-logo.png"
            alt="Devi AI, powered by Devisima"
            width={252}
            height={84}
            loading="eager"
            className="absolute top-1/2 left-1/2 h-auto w-[15.75rem] max-w-none -translate-x-1/2 -translate-y-1/2"
          />
        </div>
        <button type="button" onClick={onNew} disabled={disabled} className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl bg-[#c6f3df] px-3.5 text-left text-sm font-semibold text-[#153e36] transition hover:bg-[#e0f9ea] focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none disabled:opacity-55">
          New conversation <Plus className="size-4 shrink-0" aria-hidden="true" />
        </button>
        <div className="mt-5 space-y-1" role="group" aria-label="Assistant mode">
          {modes.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" onClick={() => setMode(id)} aria-pressed={mode === id} disabled={disabled} className={`flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm font-medium transition focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none disabled:opacity-55 ${mode === id ? "bg-white/13 text-white" : "text-[#d1e3de] hover:bg-white/8"}`}>
              <Icon className="size-4 shrink-0" aria-hidden="true" />{label}
            </button>
          ))}
        </div>
        {signedIn && !temporaryChat && <div className="mt-6 min-h-0 flex-1 overflow-y-auto border-t border-white/15 pt-4">{history}</div>}
        {signedIn && temporaryChat && <p className="mt-6 border-t border-white/15 pt-4 text-xs leading-5 text-[#d2e5df]" role="status">Temporary chat is not added to your saved history.</p>}
        {!signedIn && (
          <Link href="/login?callbackUrl=%2Fai" className="mt-auto flex min-h-11 items-center justify-between gap-2 rounded-xl border border-white/20 px-3 text-sm text-white transition hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none">
            Sign in to save chats <ArrowUpRight className="size-3.5 shrink-0" aria-hidden="true" />
          </Link>
        )}
      </aside>

      <section className="relative z-10 flex min-h-0 min-w-0 flex-col" aria-label="Devi AI conversation">
        <header className="relative z-10 flex min-h-14 flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b border-[#1d5d4315] px-3 py-2.5 sm:px-6">
          <div className="hidden items-center gap-2 text-sm font-semibold text-[#29574b] lg:flex">
            {mode === "discover" ? <Search className="size-4" aria-hidden="true" /> : <MessageSquare className="size-4" aria-hidden="true" />}
            {mode === "discover" ? "Product finder" : "Ask Devi AI"}
          </div>
          <div className="flex rounded-xl border border-[#d9e8e0] bg-white/70 p-0.5 lg:hidden" role="group" aria-label="Assistant mode">
            {modes.map(({ id, icon: Icon }) => <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)} disabled={disabled} className={`inline-flex min-h-9 items-center gap-1.5 rounded-[.6rem] px-2.5 text-xs font-semibold focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none disabled:opacity-55 sm:px-3 ${mode === id ? "bg-[#174a40] text-white" : "text-[#43625a] hover:bg-[#e1eee7]"}`}>
              <Icon className="size-3.5" aria-hidden="true" />{id === "chat" ? "Chat" : "Find products"}
            </button>)}
          </div>
          <div className="flex items-center gap-0.5 lg:hidden">
            {signedIn && !temporaryChat && <button type="button" aria-expanded={openHistory} aria-controls="devisima-ai-mobile-history" onClick={toggleHistory} disabled={disabled} aria-label={openHistory ? "Close chat history" : "Chat history"} className="grid size-9 place-items-center rounded-lg text-primary hover:bg-white focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none disabled:opacity-55">
              {openHistory ? <X className="size-4" /> : <History className="size-4" />}
            </button>}
            <button type="button" aria-label="New conversation" title="New conversation" onClick={onNew} disabled={disabled} className="grid size-9 place-items-center rounded-lg text-primary hover:bg-white focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none disabled:opacity-55"><Plus className="size-[1.15rem]" /></button>
          </div>
          <Link href="/marketplace" className="hidden items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold text-[#29574b] hover:bg-white/80 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none lg:inline-flex">
            Marketplace <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </Link>
        </header>

        <div id="devisima-ai-mobile-history" className={`${openHistory && signedIn && !temporaryChat ? "block" : "hidden"} ${styles.sidebar} relative z-10 m-3 overflow-y-auto rounded-2xl p-4 text-white lg:hidden`}>{history}</div>
        <div className={`relative z-10 flex min-h-0 flex-1 flex-col ${openHistory && signedIn && !temporaryChat ? "hidden lg:flex" : "flex"} ${empty ? "overflow-y-auto" : ""}`}>
          <AnimatePresence mode="wait" initial={false}>
            {empty ? (
              <motion.div
                key="welcome"
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={{ duration: reduceMotion ? 0 : 0.18 }}
                className="mx-auto w-full max-w-[54rem] px-3 pt-7 pb-5 sm:px-6 sm:pt-9"
              >
                <div className="text-center">
                  <Image src="/devi-ai-logo.png" alt="Devi AI, powered by Devisima" width={2172} height={724} sizes="(max-width: 639px) 90vw, 400px" loading="eager" className="mx-auto h-auto w-full max-w-[25rem]" />
                  <h1 className="mt-2 text-balance text-[clamp(2.15rem,5vw,4.15rem)] leading-[1.04] font-semibold tracking-[-0.065em] text-[#123b34]">
                    {mode === "discover" ? <>Find your <span className="text-[#237660]">next build.</span></> : <>What are we <span className="text-[#237660]">building?</span></>}
                  </h1>
                  <p className="mx-auto mt-3 max-w-md text-pretty text-sm leading-relaxed text-[#42635a] sm:mt-4 sm:text-base">
                    {mode === "discover" ? "Describe your project, tech stack, or budget to find what fits." : "Find software for your next project or get help buying and selling on Devisima."}
                  </p>
                </div>

                {activeFeaturePanel ? (
                  <div className="mt-6 rounded-2xl border border-border bg-card/95 p-4 text-left text-card-foreground shadow-sm sm:p-6">
                    <button type="button" onClick={onCloseFeaturePanel} className="mb-4 inline-flex min-h-9 items-center gap-2 rounded-lg px-2 text-xs font-semibold text-muted-foreground transition hover:bg-muted/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-[#0D9488] focus-visible:outline-none">
                      <ArrowLeft className="size-3.5" aria-hidden="true" /> Back to AI features
                    </button>
                    {featurePanel}
                  </div>
                ) : (
                  <div className="mt-7 grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-3">
                    {features.map(({ id, title, description, icon }) => {
                      const locked = id === "market"
                        ? !canViewInsights
                        : (id === "create" || id === "pricing") && role !== "SELLER";
                      return <SpotlightFeatureCard
                        key={id}
                        id={id}
                        title={title}
                        description={description}
                        icon={icon}
                        locked={locked}
                        disabled={disabled}
                        onSelect={onSelectFeature}
                      />;
                    })}
                  </div>
                )}
              </motion.div>
            ) : (
              <motion.div
                key="conversation"
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={{ duration: reduceMotion ? 0 : 0.18 }}
                className="min-h-0 flex-1"
              >
                <h1 className="sr-only">Devi AI</h1>
                {messages}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <div className={`relative z-10 mx-auto w-full max-w-[50rem] shrink-0 px-3 ${empty ? "py-3 sm:px-7 sm:pb-5" : "pt-2 pb-3 sm:px-7 sm:pb-5"}`}>{composer}</div>
      </section>
    </div>
  );
}
