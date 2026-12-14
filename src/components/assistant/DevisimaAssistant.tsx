"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { ArrowRight, Bot, Brain, ChartNoAxesCombined, Check, Copy, History, LoaderCircle, Maximize2, MessageCircle, RotateCcw, Search, Send, Sparkles, Square, ThumbsDown, ThumbsUp, WandSparkles, X } from "lucide-react";
import { AssistantMarkdown } from "@/components/assistant/AssistantMarkdown";
import IOSMessageList from "@/components/originkit/live-chat";
import { AssistantProductCards } from "./buyer-intelligence";
import { AssistantFeaturePanel } from "./AssistantFeaturePanels";
import { AssistantWorkspace, type AssistantRole, type WorkspaceFeature, type WorkspaceFeaturePanel, type WorkspaceMode } from "./AssistantWorkspace";
import { hasAnalyticsConsent } from "@/components/cookies/cookie-consent";
import { useCurrency } from "@/components/currency/CurrencyProvider";
import { SignInPromptDialog } from "@/components/auth/SignInPromptDialog";
import type { AssistantProductCard } from "@/lib/assistant/public-catalog";

type Message = { role: "user" | "assistant"; content: string; products?: AssistantProductCard[]; image?: string; discovery?: DiscoveryOptions };
type MessageFeedback = "up" | "down";
type VisualAction = "brainstorm" | "plan" | "find" | "trends" | "chat" | "improve";
type DiscoveryOptions = { personalize: boolean; trackSearch: boolean };
type ReplaceLastTurn = { operation: "regenerate" | "edit"; previousUserContent: string };
type PricingCategory = { id: string; name: string };
type RetryRequest = {
  conversation: Message[];
  conversationId: string | null;
  discovery?: DiscoveryOptions;
  replaceLast?: ReplaceLastTurn;
  temporary: boolean;
  preserveOnError: boolean;
};
type ConversationSummary = { id: string; title: string; updatedAt: string };
type ConversationHistory = {
  conversations?: ConversationSummary[];
  activeConversation?: { id: string; title: string; updatedAt: string; messages: Message[] } | null;
  hasMore?: boolean;
  nextCursor?: string | null;
};

const welcome: Message = {
  role: "assistant",
  content: "Hi! I'm Devi AI. I can help you find products, shop, or sell on Devisima.",
};
const guestTurnCountKey = "devisima-ai-guest-turns";
const guestChatSnapshotKey = "devisima-ai-guest-chat";
const guestTurnLimit = 2;

const visualActions = [
  { id: "brainstorm", label: "Brainstorm", icon: Sparkles },
  { id: "plan", label: "Plan", icon: Brain },
  { id: "find", label: "Find products", icon: Search },
  { id: "trends", label: "Market trends", icon: ChartNoAxesCombined },
  { id: "chat", label: "Ask Devi", icon: MessageCircle },
  { id: "improve", label: "Improve draft", icon: WandSparkles },
] as const;

function VisualElementsToolbar({ disabled, onSelect }: {
  disabled: boolean;
  onSelect: (action: VisualAction) => void;
}) {
  return (
    <div className="flex min-w-0 items-center gap-1 overflow-x-auto" role="group" aria-label="Assistant quick actions">
      {visualActions.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          onClick={() => onSelect(id)}
          disabled={disabled}
          aria-label={label}
          title={label}
          className="grid size-8 shrink-0 place-items-center rounded-lg border border-[#d9e8e0] bg-white/80 text-[#0F4C5C] transition hover:border-[#74a997] hover:bg-[#f4fbf8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Icon className="size-4" aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}

class AssistantRequestError extends Error {}

async function fetchConversationHistory(url: string, signal: AbortSignal): Promise<ConversationHistory> {
  const response = await fetch(url, { cache: "no-store", signal });
  if (!response.ok) {
    const result = await response.json().catch(() => null) as { message?: unknown } | null;
    throw new AssistantRequestError(typeof result?.message === "string"
      ? result.message
      : "I couldn't load your saved conversations.");
  }
  return await response.json() as ConversationHistory;
}

function messagesForRequest(messages: Message[]) {
  const recent = messages.slice(-12).map(({ role, content }) => ({ role, content }));
  while (recent.length > 1 && recent.reduce((total, message) => total + message.content.length, 0) > 8000) {
    recent.shift();
  }
  return recent;
}

function suggestionsFor(pathname: string) {
  if (/^\/products\/[^/]+\/?$/.test(pathname)) {
    return [
      "What does this product include?",
      "What are its requirements?",
      "How much does it cost?",
      "What do buyers say about it?",
      "What technology does it use?",
      "How do I buy this?",
      "How do I save it for later?",
      "How do I leave a review?",
    ];
  }
  if (pathname === "/seller/earnings" || pathname === "/seller/payouts") {
    return [
      "How much can I withdraw?",
      "Why can't I withdraw my balance?",
      "What is my latest payout status?",
      "How do I request a payout?",
      "When will pending earnings be available?",
      "How do I add a payout account?",
      "How do I list a product for sale?",
    ];
  }
  if (pathname.startsWith("/purchases")) {
    return [
      "Where do I find my downloads?",
      "How do I download a purchased product?",
      "What if my purchase isn't showing?",
      "How do I leave a review?",
      "How do I get help with a purchase?",
      "How do I buy another product?",
    ];
  }
  return [
    "How do I find a product?",
    "How do I buy something?",
    "How do coupons work?",
    "Where do I find my downloads?",
    "How do I save a product for later?",
    "How do I become a seller?",
    "How do I list a product for sale?",
    "How do I leave a review?",
    "Where can I get help with an order?",
    "How do I update my account?",
  ];
}

export function DevisimaAssistant({
  workspace = false,
  initialMode = "chat",
  featureRole = null,
  pricingCategories = [],
  insightStart = "",
  insightEnd = "",
}: {
  workspace?: boolean;
  initialMode?: WorkspaceMode;
  featureRole?: AssistantRole;
  pricingCategories?: PricingCategory[];
  insightStart?: string;
  insightEnd?: string;
}) {
  const pathname = usePathname();
  const { data: session, status: sessionStatus } = useSession();
  const sessionUserId = sessionStatus === "authenticated" ? session?.user?.id ?? null : null;
  const sessionKey = sessionStatus === "loading"
    ? "loading"
    : sessionUserId
      ? `account:${sessionUserId}`
      : sessionStatus === "authenticated" ? "invalid-account" : "guest";

  if (!workspace && pathname === "/ai") return null;
  return <DevisimaAssistantPanel
    key={`${sessionKey}:${initialMode}`}
    sessionStatus={sessionStatus}
    sessionUserId={sessionUserId}
    workspace={workspace}
    initialMode={initialMode}
    featureRole={featureRole}
    pricingCategories={pricingCategories}
    insightStart={insightStart}
    insightEnd={insightEnd}
    canPersonalize={session?.user?.status === "ACTIVE"}
  />;
}

function DevisimaAssistantPanel({
  sessionStatus,
  sessionUserId,
  workspace,
  initialMode,
  featureRole,
  pricingCategories,
  insightStart,
  insightEnd,
  canPersonalize,
}: {
  sessionStatus: "loading" | "authenticated" | "unauthenticated";
  sessionUserId: string | null;
  workspace: boolean;
  initialMode: WorkspaceMode;
  featureRole: AssistantRole;
  pricingCategories: PricingCategory[];
  insightStart: string;
  insightEnd: string;
  canPersonalize: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const inputId = useId();
  const { country } = useCurrency();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState(initialMode);
  const [activeFeaturePanel, setActiveFeaturePanel] = useState<WorkspaceFeaturePanel>(null);
  const [personalize, setPersonalize] = useState(false);
  const [temporaryChat, setTemporaryChat] = useState(false);
  const [showSignupPrompt, setShowSignupPrompt] = useState(false);
  const [messages, setMessages] = useState<Message[]>([welcome]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [hasMoreConversations, setHasMoreConversations] = useState(false);
  const [conversationCursor, setConversationCursor] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [memoryLoading, setMemoryLoading] = useState(Boolean(sessionUserId));
  const [historyError, setHistoryError] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  const [error, setError] = useState("");
  const [copiedMessageIndex, setCopiedMessageIndex] = useState<number | null>(null);
  const [copyErrorIndex, setCopyErrorIndex] = useState<number | null>(null);
  const [feedbackByMessage, setFeedbackByMessage] = useState<Record<number, MessageFeedback>>({});
  const [editingMessageIndex, setEditingMessageIndex] = useState<number | null>(null);
  const [editingMessageValue, setEditingMessageValue] = useState("");
  const [generationNotice, setGenerationNotice] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const shouldAutoScrollRef = useRef(true);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const requestInFlightRef = useRef(false);
  const retryRequestRef = useRef<RetryRequest | null>(null);
  const activeConversationIdRef = useRef<string | null>(null);
  const requestGenerationRef = useRef(0);
  const guestTurnCountRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const historyAbortControllerRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);
  const suggestions = suggestionsFor(pathname);
  const active = open || workspace;
  const discovering = workspace && mode === "discover";
  const minLength = discovering ? 2 : 1;
  const maxLength = discovering ? 1200 : 2000;
  const historyUrl = workspace ? "/api/ai/chat?listOnly=1" : "/api/ai/chat";

  function updateConversationId(value: string | null) {
    activeConversationIdRef.current = value;
    setConversationId(value);
  }

  async function loadAccountHistory() {
    const controller = new AbortController();
    historyAbortControllerRef.current?.abort();
    historyAbortControllerRef.current = controller;
    setMemoryLoading(true);
    setHistoryError("");
    try {
      const result = await fetchConversationHistory(historyUrl, controller.signal);
      if (!mountedRef.current || historyAbortControllerRef.current !== controller) return;
      const active = result.activeConversation ?? null;
      setConversations(Array.isArray(result.conversations) ? result.conversations : []);
      setHasMoreConversations(Boolean(result.hasMore));
      setConversationCursor(result.nextCursor ?? null);
      setHistoryError("");
      updateConversationId(active?.id ?? null);
      setMessages(active?.messages?.length ? active.messages : [welcome]);
    } catch (cause) {
      if (!mountedRef.current || historyAbortControllerRef.current !== controller) return;
      setHistoryError(cause instanceof Error
        ? cause.message
        : "I couldn't load your saved conversations. Please try again.");
      setConversations([]);
      updateConversationId(null);
      setMessages([welcome]);
    } finally {
      if (mountedRef.current && historyAbortControllerRef.current === controller) setMemoryLoading(false);
    }
  }

  async function openConversation(id: string) {
    setMemoryLoading(true);
    setHistoryError("");
    const controller = new AbortController();
    historyAbortControllerRef.current?.abort();
    historyAbortControllerRef.current = controller;
    try {
      const result = await fetchConversationHistory(`/api/ai/chat?conversationId=${encodeURIComponent(id)}`, controller.signal);
      if (!mountedRef.current || historyAbortControllerRef.current !== controller) return;
      const active = result.activeConversation ?? null;
      if (!active) throw new AssistantRequestError("That conversation could not be found.");
      setConversations((current) => {
        const summaries = new Map(current.map((item) => [item.id, item]));
        for (const item of result.conversations ?? []) summaries.set(item.id, item);
        summaries.set(active.id, { id: active.id, title: active.title, updatedAt: active.updatedAt });
        return [...summaries.values()].sort((first, second) => second.updatedAt.localeCompare(first.updatedAt));
      });
      setHasMoreConversations(Boolean(result.hasMore));
      setConversationCursor(result.nextCursor ?? null);
      updateConversationId(active.id);
      setMessages(active.messages);
      setEditingMessageIndex(null);
      setEditingMessageValue("");
      shouldAutoScrollRef.current = true;
      setShowHistory(false);
      setError("");
      setGenerationNotice("");
      retryRequestRef.current = null;
      setCopiedMessageIndex(null);
      setCopyErrorIndex(null);
      setFeedbackByMessage({});
    } catch (cause) {
      if (mountedRef.current && historyAbortControllerRef.current === controller) {
        setHistoryError(cause instanceof Error ? cause.message : "I couldn't open that conversation.");
      }
    } finally {
      if (mountedRef.current && historyAbortControllerRef.current === controller) setMemoryLoading(false);
    }
  }

  async function loadMoreConversations() {
    if (!conversationCursor || memoryLoading) return;
    setMemoryLoading(true);
    setHistoryError("");
    const controller = new AbortController();
    historyAbortControllerRef.current?.abort();
    historyAbortControllerRef.current = controller;
    try {
      const result = await fetchConversationHistory(`/api/ai/chat?cursor=${encodeURIComponent(conversationCursor)}`, controller.signal);
      if (!mountedRef.current || historyAbortControllerRef.current !== controller) return;
      setConversations((current) => {
        const summaries = new Map(current.map((item) => [item.id, item]));
        for (const item of result.conversations ?? []) summaries.set(item.id, item);
        return [...summaries.values()].sort((first, second) => second.updatedAt.localeCompare(first.updatedAt));
      });
      setHasMoreConversations(Boolean(result.hasMore));
      setConversationCursor(result.nextCursor ?? null);
    } catch (cause) {
      if (mountedRef.current && historyAbortControllerRef.current === controller) {
        setHistoryError(cause instanceof Error ? cause.message : "I couldn't load more conversations.");
      }
    } finally {
      if (mountedRef.current && historyAbortControllerRef.current === controller) setMemoryLoading(false);
    }
  }

  async function refreshConversationList() {
    const controller = new AbortController();
    historyAbortControllerRef.current?.abort();
    historyAbortControllerRef.current = controller;
    try {
      const result = await fetchConversationHistory("/api/ai/chat?listOnly=1", controller.signal);
      if (!mountedRef.current || historyAbortControllerRef.current !== controller) return;
      setConversations(Array.isArray(result.conversations) ? result.conversations : []);
      setHasMoreConversations(Boolean(result.hasMore));
      setConversationCursor(result.nextCursor ?? null);
      setHistoryError("");
    } catch (cause) {
      if (mountedRef.current && historyAbortControllerRef.current === controller) {
        setHistoryError(cause instanceof Error ? cause.message : "I couldn't refresh your conversations.");
      }
    }
  }

  useEffect(() => {
    mountedRef.current = true;
    if (!sessionUserId) {
      let turns = 0;
      try {
        const savedTurns = Number(window.sessionStorage.getItem(guestTurnCountKey) ?? 0);
        turns = Number.isFinite(savedTurns) ? Math.max(0, Math.floor(savedTurns)) : 0;
      } catch { /* Keep the in-memory guest limit when session storage is unavailable. */ }
      guestTurnCountRef.current = turns;
    } else {
      guestTurnCountRef.current = 0;
      try { window.sessionStorage.removeItem(guestTurnCountKey); } catch { /* Ignore unavailable session storage. */ }
    }
    if (sessionUserId) {
      const controller = new AbortController();
      historyAbortControllerRef.current = controller;
      const restoreHistory = async () => {
        try {
          const result = await fetchConversationHistory(historyUrl, controller.signal);
          if (!mountedRef.current || historyAbortControllerRef.current !== controller) return;
          const active = result.activeConversation ?? null;
          setConversations(Array.isArray(result.conversations) ? result.conversations : []);
          setHasMoreConversations(Boolean(result.hasMore));
          setConversationCursor(result.nextCursor ?? null);
          updateConversationId(active?.id ?? null);
          let guestSnapshot: { messages?: Message[]; draft?: string } | null = null;
          try {
            const rawSnapshot = window.sessionStorage.getItem(guestChatSnapshotKey);
            if (rawSnapshot) guestSnapshot = JSON.parse(rawSnapshot) as { messages?: Message[]; draft?: string };
          } catch { /* Ignore invalid or unavailable session storage. */ }
          const restoredGuestMessages = guestSnapshot?.messages?.filter((message) =>
            message && (message.role === "user" || message.role === "assistant") && typeof message.content === "string",
          ).slice(0, 12);
          if (restoredGuestMessages?.some((message) => message.role === "user")) {
            setMessages(restoredGuestMessages);
            setDraft(typeof guestSnapshot?.draft === "string" ? guestSnapshot.draft.slice(0, 2000) : "");
            updateConversationId(null);
            try { window.sessionStorage.removeItem(guestChatSnapshotKey); } catch { /* Ignore unavailable session storage. */ }
          } else {
            updateConversationId(active?.id ?? null);
            setMessages(active?.messages?.length ? active.messages : [welcome]);
          }
        } catch (cause) {
          if (!mountedRef.current || historyAbortControllerRef.current !== controller) return;
          setHistoryError(cause instanceof Error
            ? cause.message
            : "I couldn't load your saved conversations. Please try again.");
          setConversations([]);
          updateConversationId(null);
          setMessages([welcome]);
        } finally {
          if (mountedRef.current && historyAbortControllerRef.current === controller) setMemoryLoading(false);
        }
      };
      void restoreHistory();
    }
    return () => {
      mountedRef.current = false;
      requestGenerationRef.current += 1;
      abortControllerRef.current?.abort();
      historyAbortControllerRef.current?.abort();
    };
  }, [sessionUserId, historyUrl]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.style.height = "auto";
    input.style.height = `${Math.min(input.scrollHeight, 112)}px`;
  }, [draft, active]);

  useEffect(() => {
    if (!active) return;
    if (!shouldAutoScrollRef.current) return;
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: pending ? "auto" : "smooth" });
  }, [active, messages, pending, error]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  function resetConversation() {
    if (requestInFlightRef.current) return;
    shouldAutoScrollRef.current = true;
    setMessages([welcome]);
    setDraft("");
    setEditingMessageIndex(null);
    setEditingMessageValue("");
    setActiveFeaturePanel(null);
    setError("");
    setGenerationNotice("");
    setHistoryError("");
    setShowHistory(false);
    updateConversationId(null);
    retryRequestRef.current = null;
    setCopiedMessageIndex(null);
    setCopyErrorIndex(null);
    setFeedbackByMessage({});
  }

  function toggleTemporaryChat() {
    if (requestInFlightRef.current) return;
    const currentDraft = draft;
    resetConversation();
    setDraft(currentDraft);
    setTemporaryChat((current) => !current);
  }

  async function copyResponse(content: string, index: number) {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMessageIndex(index);
      setCopyErrorIndex(null);
    } catch {
      setCopiedMessageIndex(null);
      setCopyErrorIndex(index);
    }
  }

  function updateFeedback(index: number, feedback: MessageFeedback) {
    setFeedbackByMessage((current) => {
      const next = { ...current };
      if (next[index] === feedback) delete next[index];
      else next[index] = feedback;
      return next;
    });
  }

  function stopGenerating() {
    const controller = abortControllerRef.current;
    if (!controller || !requestInFlightRef.current) return;
    setGenerationNotice("Response stopped. The unfinished turn was discarded.");
    controller.abort();
  }

  async function requestAnswer(
    conversation: Message[],
    requestConversationId = activeConversationIdRef.current,
    discovery?: DiscoveryOptions,
    replaceLast?: ReplaceLastTurn,
    isTemporary = temporaryChat,
    preserveOnError = Boolean(replaceLast),
  ) {
    if (requestInFlightRef.current) return;
    requestInFlightRef.current = true;
    retryRequestRef.current = { conversation, conversationId: requestConversationId, discovery, replaceLast, temporary: isTemporary, preserveOnError };
    const requestGeneration = requestGenerationRef.current;
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setError("");
    setGenerationNotice("");
    setPending(true);
    setMessages([...conversation, { role: "assistant", content: "" }]);
    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pagePath: pathname,
          ...(requestConversationId && !isTemporary ? { conversationId: requestConversationId } : {}),
          temporary: isTemporary,
          ...(replaceLast ? { replaceLast } : {}),
          ...(discovery ? { discovery } : {}),
          messages: messagesForRequest(conversation),
        }),
        signal: controller.signal,
      });
      if (requestGeneration !== requestGenerationRef.current) return;
      if (!response.ok) {
        const result = await response.json().catch(() => null) as { message?: unknown } | null;
        throw new AssistantRequestError(typeof result?.message === "string"
          ? result.message
          : "The assistant couldn't answer just now.");
      }
      if (!response.body) throw new AssistantRequestError("The assistant returned an empty response. Please try again.");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let answer = "";
      let completed = false;
      const processLine = (line: string) => {
        if (!line.trim()) return;
        if (requestGeneration !== requestGenerationRef.current) return;
        let payload: { delta?: unknown; done?: unknown; error?: unknown; conversationId?: unknown; products?: AssistantProductCard[]; image?: unknown };
        try {
          payload = JSON.parse(line) as typeof payload;
        } catch {
          throw new AssistantRequestError("The assistant returned an invalid response. Please try again.");
        }
        if (typeof payload.error === "string") throw new AssistantRequestError(payload.error);
        if (typeof payload.delta === "string") {
          answer += payload.delta;
          setMessages([...conversation, { role: "assistant", content: answer }]);
        }
        if (payload.done === true) {
          completed = true;
          if (!sessionUserId) {
            const nextGuestTurns = guestTurnCountRef.current + 1;
            guestTurnCountRef.current = nextGuestTurns;
            try { window.sessionStorage.setItem(guestTurnCountKey, String(nextGuestTurns)); } catch { /* The in-memory limit still applies for this page session. */ }
          }
          if (payload.products?.length || (typeof payload.image === "string" && payload.image.startsWith("data:image/jpeg;base64,"))) {
            setMessages([...conversation, {
              role: "assistant",
              content: answer,
              ...(payload.products?.length ? { products: payload.products } : {}),
              ...(typeof payload.image === "string" && payload.image.startsWith("data:image/jpeg;base64,") ? { image: payload.image } : {}),
            }]);
          }
          if (typeof payload.conversationId === "string") {
            updateConversationId(payload.conversationId);
            if (sessionUserId) void refreshConversationList();
          }
        }
      };

      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() ?? "";
          lines.forEach(processLine);
        }
        buffer += decoder.decode();
        if (buffer.trim()) processLine(buffer);
      } finally {
        reader.releaseLock();
      }
      if (!completed || !answer.trim()) {
        throw new AssistantRequestError("The assistant couldn't finish that response. Please try again.");
      }
    } catch (cause) {
      if (requestGeneration === requestGenerationRef.current) {
        setMessages(preserveOnError ? messages : conversation);
        if (controller.signal.aborted) {
          setError("");
        } else {
          setGenerationNotice("");
          setError(cause instanceof AssistantRequestError
            ? cause.message
            : "I couldn't connect to the assistant. Please try again shortly.");
        }
      }
    } finally {
      if (requestGeneration === requestGenerationRef.current) {
        requestInFlightRef.current = false;
        abortControllerRef.current = null;
        setPending(false);
      }
    }
  }

  async function sendMessage(value = draft) {
    const content = value.trim();
    const sessionReady = sessionStatus !== "loading"
      && (sessionStatus !== "authenticated" || Boolean(sessionUserId));
    if (content.length < minLength || content.length > maxLength || requestInFlightRef.current || memoryLoading || !sessionReady) return;
    if (!sessionUserId && guestTurnCountRef.current >= guestTurnLimit) {
      setShowSignupPrompt(true);
      return;
    }
    const discovery = discovering ? {
      personalize: canPersonalize && personalize,
      trackSearch: !temporaryChat && hasAnalyticsConsent(),
    } : undefined;
    const userMessage: Message = { role: "user", content, ...(discovery ? { discovery } : {}) };
    const nextMessages = [...messages, userMessage];
    shouldAutoScrollRef.current = true;
    setActiveFeaturePanel(null);
    setMessages(nextMessages);
    setDraft("");
    setGenerationNotice("");
    await requestAnswer(nextMessages, temporaryChat ? null : activeConversationIdRef.current, discovery, undefined, temporaryChat);
  }

  function preserveGuestChat() {
    try {
      const restorableMessages = messages.slice(-12).map(({ image: _image, ...message }) => message);
      window.sessionStorage.setItem(guestChatSnapshotKey, JSON.stringify({ messages: restorableMessages, draft }));
    } catch { /* The current tab keeps the in-memory chat if storage is unavailable. */ }
  }

  function discoveryOptionsForTurn(userMessage: Message): DiscoveryOptions | undefined {
    if (userMessage.discovery) return { ...userMessage.discovery, trackSearch: false };
    const retry = retryRequestRef.current;
    if (
      retry
      && retry.conversationId === activeConversationIdRef.current
      && retry.conversation.at(-1)?.content === userMessage.content
      && retry.discovery
    ) {
      return { ...retry.discovery, trackSearch: false };
    }
    return discovering ? { personalize: canPersonalize && personalize, trackSearch: false } : undefined;
  }

  async function regenerateResponse(assistantIndex: number) {
    if (pending || memoryLoading || !messages[assistantIndex] || messages[assistantIndex].role !== "assistant") return;
    const lastAssistantIndex = messages.reduce((last, message, index) => message.role === "assistant" ? index : last, -1);
    if (assistantIndex !== lastAssistantIndex) return;
    const userIndex = messages.slice(0, assistantIndex).reduce((last, message, index) => message.role === "user" ? index : last, -1);
    if (userIndex < 0) return;

    const userMessage = messages[userIndex];
    const conversation = messages.slice(0, userIndex + 1);
    const discovery = discoveryOptionsForTurn(userMessage);
    const replaceLast = conversationId && !temporaryChat && sessionUserId
      ? { operation: "regenerate" as const, previousUserContent: userMessage.content }
      : undefined;
    shouldAutoScrollRef.current = true;
    setMessages(conversation);
    setDraft("");
    setCopiedMessageIndex(null);
    setFeedbackByMessage({});
    await requestAnswer(conversation, temporaryChat ? null : activeConversationIdRef.current, discovery, replaceLast, temporaryChat, true);
  }

  async function submitEditedMessage(userIndex: number) {
    const userMessage = messages[userIndex];
    const lastUserIndex = messages.reduce((last, message, index) => message.role === "user" ? index : last, -1);
    if (pending || userIndex !== lastUserIndex || !userMessage || userMessage.role !== "user") return;

    const content = editingMessageValue.trim();
    const discovery = discoveryOptionsForTurn(userMessage);
    const maxEditedLength = discovery ? 1200 : 2000;
    if (content.length < (discovery ? 2 : 1) || content.length > maxEditedLength) return;

    const replaceLast = conversationId && !temporaryChat && sessionUserId
      ? { operation: "edit" as const, previousUserContent: userMessage.content }
      : undefined;
    const conversation = [...messages.slice(0, userIndex), {
      role: "user" as const,
      content,
      ...(discovery ? { discovery } : {}),
    }];
    shouldAutoScrollRef.current = true;
    setEditingMessageIndex(null);
    setEditingMessageValue("");
    setActiveFeaturePanel(null);
    setDraft("");
    setMessages(conversation);
    setCopiedMessageIndex(null);
    setFeedbackByMessage({});
    await requestAnswer(conversation, temporaryChat ? null : activeConversationIdRef.current, discovery, replaceLast, temporaryChat, true);
  }

  const sessionReady = sessionStatus !== "loading"
    && (sessionStatus !== "authenticated" || Boolean(sessionUserId));
  const visibleMessages = sessionReady ? messages : [welcome];

  const chatDisabled = pending || memoryLoading;
  const empty = visibleMessages.every((message) => message === welcome);
  const history = (
    <div className="space-y-2">
      <p className={`mb-3 px-2 text-xs font-semibold ${workspace ? "text-[#c5ddd5]" : "text-muted-foreground"}`}>Recent conversations</p>
      {historyError && <p className="rounded-xl bg-red-50 p-2.5 text-xs leading-5 text-red-800" role="alert">
        {historyError} <button type="button" onClick={() => void loadAccountHistory()} className="font-semibold underline">Retry</button>
      </p>}
      {!historyError && !conversations.length && <p className={`px-2 py-1 text-xs leading-5 ${workspace ? "text-[#d2e5df]" : "text-muted-foreground"}`}>
        {memoryLoading ? "Loading conversations…" : "Your saved chats will appear here."}
      </p>}
      {conversations.map((conversation) => (
        <button key={conversation.id} type="button" disabled={chatDisabled} onClick={() => void openConversation(conversation.id)} aria-current={conversation.id === conversationId ? "true" : undefined}
          className={`flex min-h-10 w-full min-w-0 items-center gap-2 rounded-lg px-2 text-left text-xs font-medium transition focus-visible:ring-2 focus-visible:outline-none disabled:opacity-55 ${workspace ? "text-[#ebf7f2] hover:bg-white/10 focus-visible:ring-white aria-[current=true]:bg-white/15" : "text-primary hover:bg-primary/5 focus-visible:ring-primary aria-[current=true]:bg-primary/10"}`}
          title={conversation.title}>
          <MessageCircle className="size-3.5 shrink-0 opacity-70" aria-hidden="true" />
          <span className="truncate">{conversation.title}</span>
        </button>
      ))}
      {hasMoreConversations && <button type="button" onClick={() => void loadMoreConversations()} disabled={chatDisabled} className={`rounded-lg px-2 py-2 text-xs font-semibold underline underline-offset-4 disabled:opacity-55 ${workspace ? "text-[#d2e5df]" : "text-primary"}`}>
        Show older conversations
      </button>}
    </div>
  );

  const lastUserMessageIndex = visibleMessages.reduce((last, message, index) => message.role === "user" ? index : last, -1);
  const lastAssistantMessageIndex = visibleMessages.reduce((last, message, index) => message.role === "assistant" ? index : last, -1);

  const transcript = (
    <div
      ref={scrollRef}
      onScroll={(event) => {
        const element = event.currentTarget;
        shouldAutoScrollRef.current = element.scrollHeight - element.scrollTop - element.clientHeight < 120;
      }}
      className={workspace ? "h-full min-w-0 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8" : "min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-5"}
      aria-live="polite"
    >
      <div className="mx-auto w-full max-w-[44rem] space-y-6">
        {historyError && <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900" role="status">{historyError}</div>}
        {memoryLoading && <div className="flex items-center gap-2 text-sm text-[#64736a]" role="status"><LoaderCircle className="h-4 w-4 animate-spin text-[#0F4C5C]" />Restoring your conversations…</div>}
        {visibleMessages.map((message, index) => {
          const isStreamingMessage = pending && index === visibleMessages.length - 1 && message.role === "assistant" && message.content.length > 0;
          if (message.role === "assistant" && (!message.content || (workspace && message === welcome))) return null;
          if (message.role === "user") {
            const canEdit = index === lastUserMessageIndex && lastAssistantMessageIndex > index && !pending && !memoryLoading;
              const editLimit = message.discovery || discovering ? 1200 : 2000;
            return <div key={`${index}-${message.role}`} className="flex flex-col items-end gap-1">
              {editingMessageIndex === index
                ? <div className="w-full max-w-[85%] space-y-2">
                  <label className="sr-only" htmlFor={`${inputId}-edit`}>Edit your message</label>
                  <textarea
                    id={`${inputId}-edit`}
                    autoFocus
                    rows={3}
                    maxLength={2000}
                    value={editingMessageValue}
                    onChange={(event) => setEditingMessageValue(event.target.value)}
                    className="w-full resize-y rounded-xl border border-[#cbded4] bg-white px-3 py-2.5 text-sm leading-6 text-[#173b34] outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                  />
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => { setEditingMessageIndex(null); setEditingMessageValue(""); }} className="min-h-8 rounded-lg px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">Cancel</button>
                    <button
                      type="button"
                      onClick={() => void submitEditedMessage(index)}
                      disabled={!editingMessageValue.trim() || editingMessageValue.length > editLimit}
                      className="min-h-8 rounded-lg bg-[#154c40] px-3 text-xs font-semibold text-white transition hover:bg-[#216c56] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
                    >Save &amp; regenerate</button>
                  </div>
                </div>
                : <>
                  <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-[#0F4C5C] px-4 py-2.5 text-sm leading-6 text-white [overflow-wrap:anywhere]">{message.content}</p>
                  {canEdit && <button type="button" onClick={() => { setEditingMessageIndex(index); setEditingMessageValue(message.content); }} aria-label="Edit your latest message" className="rounded-md px-2 py-1 text-[11px] text-muted-foreground transition hover:bg-muted/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">Edit</button>}
                </>}
            </div>;
          }
          const canShowActions = message.content.trim().length > 0 && !isStreamingMessage;
          return <div key={`${index}-${message.role}`} className="group flex w-full min-w-0 items-start gap-2.5">
            <span className="mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#0F4C5C]/10 text-[#0F4C5C]" aria-hidden="true"><Bot className="h-4 w-4" /></span>
            <div className="min-w-0 flex-1 pt-0.5">
              <AssistantMarkdown content={message.content} isStreaming={isStreamingMessage} />
              {message.image && <img src={message.image} alt="AI generated visual concept for the suggested Devisima digital product" className="mt-3 h-auto max-h-[28rem] w-full max-w-lg rounded-2xl border border-[#dce6e1] object-cover shadow-sm" />}
              {message.products && <div className="mt-3"><AssistantProductCards products={message.products} /></div>}
              {canShowActions && <div className="mt-1 flex min-h-7 flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => void copyResponse(message.content, index)}
                  aria-label={copiedMessageIndex === index ? "Response copied" : "Copy response"}
                  title={copiedMessageIndex === index ? "Copied" : "Copy response"}
                  className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] text-[#71807b] transition hover:bg-[#e7f2ef] hover:text-[#0F4C5C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#35D0BA]"
                >
                  {copiedMessageIndex === index ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedMessageIndex === index ? "Copied" : "Copy"}
                </button>
                {copyErrorIndex === index && <span className="text-[11px] text-[#71807b]" role="status">Copy failed. Select the response to copy it.</span>}
                <button
                  type="button"
                  onClick={() => updateFeedback(index, "up")}
                  aria-label="Helpful response"
                  aria-pressed={feedbackByMessage[index] === "up"}
                  title="Helpful"
                  className={`grid h-7 w-7 place-items-center rounded-md transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#35D0BA] ${feedbackByMessage[index] === "up" ? "bg-[#e7f2ef] text-[#0F4C5C]" : "text-[#71807b] hover:bg-[#e7f2ef] hover:text-[#0F4C5C]"}`}
                >
                  <ThumbsUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => updateFeedback(index, "down")}
                  aria-label="Unhelpful response"
                  aria-pressed={feedbackByMessage[index] === "down"}
                  title="Not helpful"
                  className={`grid h-7 w-7 place-items-center rounded-md transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#35D0BA] ${feedbackByMessage[index] === "down" ? "bg-[#e7f2ef] text-[#0F4C5C]" : "text-[#71807b] hover:bg-[#e7f2ef] hover:text-[#0F4C5C]"}`}
                >
                  <ThumbsDown className="h-3.5 w-3.5" />
                </button>
                {index === lastAssistantMessageIndex && lastUserMessageIndex >= 0 && <button
                  type="button"
                  onClick={() => void regenerateResponse(index)}
                  disabled={pending || memoryLoading}
                  aria-label="Regenerate response"
                  title="Regenerate response"
                  className="inline-flex min-h-7 items-center gap-1.5 rounded-md px-2 py-1 text-[11px] text-[#71807b] transition hover:bg-[#e7f2ef] hover:text-[#0F4C5C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#35D0BA] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Regenerate
                </button>}
              </div>}
            </div>
          </div>;
        })}
        {pending && (!visibleMessages[visibleMessages.length - 1]?.content) && <div className="flex items-center gap-2 pl-9 text-xs text-[#526468]" role="status">
          <span className="sr-only">Devi AI is thinking</span>
          <IOSMessageList
            messages={[]}
            font={{ fontFamily: "var(--font-sans), sans-serif", fontSize: 12, lineHeight: "1.35" }}
            showTimestamps={false}
            showTyping
            typingSender="them"
            receivedBubbleColor="color-mix(in srgb, var(--primary) 10%, var(--background))"
            style={{ width: "auto", height: "auto", minWidth: 0, minHeight: 0, padding: 0 }}
          />
        </div>}
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm leading-5 text-red-800" role="alert">{error}<button type="button" onClick={() => { const retry = retryRequestRef.current; if (retry) void requestAnswer(retry.conversation, retry.conversationId, retry.discovery, retry.replaceLast, retry.temporary, retry.preserveOnError); }} disabled={pending} className="ml-2 font-semibold underline disabled:opacity-50">Retry</button></div>}
        {generationNotice && <p className="pl-9 text-xs text-[#526468]" role="status">{generationNotice}</p>}
        {!workspace && visibleMessages.length === 1 && <div className="space-y-2 pt-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#708076]">Suggested questions</p>
          {suggestions.map((suggestion) => <button key={suggestion} type="button" onClick={() => void sendMessage(suggestion)} className="block w-full rounded-xl border border-[#dce6e1] bg-white px-3 py-2.5 text-left text-xs font-medium leading-5 text-[#23453d] transition hover:border-[#35D0BA] hover:bg-[#f4fbf8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#35D0BA]">{suggestion}</button>)}
        </div>}
      </div>
    </div>
  );

  const sendButton = (
    <button
      type={pending ? "button" : "submit"}
      onClick={pending ? stopGenerating : undefined}
      disabled={!pending && (memoryLoading || !sessionReady || draft.trim().length < minLength || draft.length > maxLength)}
      aria-label={pending ? "Stop generating" : discovering ? "Search marketplace" : "Send message"}
      title={pending ? "Stop generating" : discovering ? "Search marketplace" : "Send message"}
      className={`inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#154c40] text-xs font-semibold text-white transition hover:bg-[#216c56] focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${workspace ? "px-3.5" : "w-10"}`}
    >
      {pending ? <Square className="size-3.5 fill-current" aria-hidden="true" /> : workspace ? <ArrowRight className="size-4" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
      {workspace && <span>{pending ? "Stop" : discovering ? "Search" : "Send"}</span>}
    </button>
  );

  function selectWorkspaceFeature(feature: WorkspaceFeature) {
    const currentDraft = draft.trim();
    setActiveFeaturePanel(null);

    if (feature === "market") {
      if (featureRole === "SELLER" || featureRole === "ADMIN") {
        setActiveFeaturePanel("insights");
        return;
      }
      router.push(featureRole === "USER" ? "/become-seller" : "/login?callbackUrl=%2Fbecome-seller");
      return;
    }

    if (feature === "pricing") {
      if (featureRole === "SELLER") {
        setActiveFeaturePanel("pricing");
        return;
      }
      router.push(featureRole === "USER" ? "/become-seller" : featureRole === "ADMIN" ? "/forbidden" : "/login?callbackUrl=%2Fbecome-seller");
      return;
    }

    if (feature === "create" && featureRole !== "SELLER") {
      router.push(featureRole === "USER" ? "/become-seller" : featureRole === "ADMIN" ? "/forbidden" : "/login?callbackUrl=%2Fbecome-seller");
      return;
    }

    if (feature === "find") {
      setMode("discover");
      setPersonalize(false);
      setDraft(currentDraft ? `Find products matching: ${currentDraft}` : "Find products for my project: ");
    } else if (feature === "recommendations") {
      setMode("discover");
      setPersonalize(canPersonalize);
      setDraft(currentDraft
        ? `Recommend products based on my saved interests and this project:\n${currentDraft}`
        : canPersonalize
          ? "Recommend products based on my saved wishlist and this project: "
          : "Recommend products for this project: ");
    } else if (feature === "create") {
      setMode("chat");
      setDraft(currentDraft
        ? `Use these details to draft a product title, descriptions, features, and tags. Ask follow-up questions for missing facts; do not invent capabilities, compatibility, customer results, or statistics:\n${currentDraft}`
        : "Help me create a professional digital product listing. Ask me about its purpose, target buyer, included features or files, technologies, requirements, and license. Then draft a clear title, descriptions, features, and tags. Ask follow-up questions for missing facts; do not invent capabilities, compatibility, customer results, or statistics.");
    } else {
      setMode("chat");
      setDraft(currentDraft || "I need help with: ");
    }

    inputRef.current?.focus();
  }

  function applyVisualAction(action: VisualAction) {
    const currentDraft = draft.trim();
    setActiveFeaturePanel(null);

    if (action === "chat") {
      setMode("chat");
    } else if (action === "find") {
      setMode("discover");
      if (currentDraft) setDraft(`Find products matching: ${currentDraft}`);
    } else {
      setMode("chat");
      if (action === "brainstorm") {
        setDraft(currentDraft ? `Help me brainstorm ideas for: ${currentDraft}` : "Help me brainstorm ideas for: ");
      } else if (action === "plan") {
        setDraft(currentDraft ? `Help me create a step-by-step plan for: ${currentDraft}` : "Help me create a step-by-step plan for: ");
      } else if (action === "trends") {
        setDraft(currentDraft ? `Help me reason about market trends for: ${currentDraft}` : "Help me reason about market trends for: ");
      } else if (action === "improve") {
        setDraft(currentDraft ? `Improve this draft while keeping its meaning:\n${draft}` : "Improve this draft:\n");
      }
    }

    inputRef.current?.focus();
  }

  const composer = (
    <form onSubmit={(event) => { event.preventDefault(); void sendMessage(); }} className={workspace ? "rounded-[1.35rem] border border-[#bfd9cb] bg-white p-2.5 shadow-[0_12px_38px_#13584213] ring-[5px] ring-[#b1decf42] transition focus-within:border-[#66aa92] focus-within:ring-[#9ad1bd59] sm:p-3" : "border-t border-[#e1e8e2] bg-white p-3"}>
      <label className="sr-only" htmlFor={inputId}>{discovering ? "Describe the product you need" : "Your message"}</label>
      <div className={workspace ? "flex flex-col" : "flex items-end gap-2 rounded-2xl border border-[#dce6e1] bg-[#fbfcfa] p-2 focus-within:border-[#35D0BA] focus-within:ring-2 focus-within:ring-[#35D0BA]/20"}>
        <textarea
          id={inputId}
          ref={inputRef}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              void sendMessage();
            }
          }}
          rows={1}
          maxLength={maxLength}
          placeholder={discovering ? `Describe your project or budget in ${country.currency}…` : workspace ? "Ask anything about Devisima…" : "Ask me anything…"}
          className={workspace ? "min-h-14 w-full resize-none overflow-y-auto rounded-xl bg-transparent px-2.5 py-2 text-sm leading-6 text-[#173b34] outline-none placeholder:text-[#596e65] sm:px-3 sm:text-base" : "max-h-28 min-h-10 flex-1 resize-none overflow-y-auto bg-transparent px-2 py-2 text-sm leading-5 text-[#101820] outline-none placeholder:text-[#65756a]"}
        />
        {workspace ? <div className="flex min-h-10 flex-wrap items-center justify-between gap-2 px-0.5 pt-1">
          <div className="flex min-w-0 flex-col items-start gap-1.5">
            {workspace && sessionUserId && <label title="Switching modes starts a fresh conversation. Temporary messages are not saved to history." className="flex items-center gap-1.5 rounded-lg bg-white/70 px-2 py-1.5 text-xs font-medium text-[#345e50]">
              <input type="checkbox" checked={temporaryChat} onChange={toggleTemporaryChat} disabled={chatDisabled} className="size-3.5 accent-primary" />
              Temporary chat
            </label>}
            {temporaryChat && <p className="max-w-[34rem] px-2 text-[10px] leading-4 text-muted-foreground" role="status">
              Not saved to your chat history. Messages still go to the AI provider and may be retained in service or provider logs. <Link href="/privacy" className="font-semibold underline underline-offset-2">Privacy Policy</Link>
            </p>}
            {discovering && canPersonalize && <label className="flex items-center gap-1.5 rounded-lg bg-[#eff6f1] px-2 py-1.5 text-xs font-medium text-[#345e50]">
              <input type="checkbox" checked={personalize} onChange={(event) => setPersonalize(event.target.checked)} disabled={pending} className="size-3.5 accent-primary" /> Use my wishlist
            </label>}
            {empty
              ? <span className="px-2 text-[11px] leading-4 text-[#647267]">Shift + Enter for a new line</span>
              : <VisualElementsToolbar disabled={chatDisabled} onSelect={applyVisualAction} />}
          </div>
          {sendButton}
        </div> : sendButton}
      </div>
      {!workspace && <p className="mt-1.5 px-1 text-[10px] leading-4 text-[#647267]">Never share your password, bank details, or payment credentials here.</p>}
      {draft.length > maxLength && <p className="px-2 py-1 text-xs text-red-700" role="status">Shorten your message to {maxLength.toLocaleString()} characters to send it.</p>}
    </form>
  );

  if (workspace) return <>
    <SignInPromptDialog
      open={showSignupPrompt}
      onClose={() => setShowSignupPrompt(false)}
      action="chatting with Devi AI"
      callbackUrl={pathname === "/ai" ? "/ai" : pathname}
      onProceed={preserveGuestChat}
    />
    <AssistantWorkspace
    mode={mode}
    setMode={(nextMode) => { setActiveFeaturePanel(null); setMode(nextMode); }}
    onNew={() => { resetConversation(); inputRef.current?.focus(); }}
    openHistory={showHistory}
    toggleHistory={() => setShowHistory((current) => !current)}
    signedIn={Boolean(sessionUserId)}
    disabled={chatDisabled}
    empty={empty}
    history={history}
    messages={transcript}
    composer={composer}
    role={featureRole}
    onSelectFeature={selectWorkspaceFeature}
    activeFeaturePanel={activeFeaturePanel}
    featurePanel={<AssistantFeaturePanel
      feature={activeFeaturePanel}
      role={featureRole}
      categories={pricingCategories}
      insightStart={insightStart}
      insightEnd={insightEnd}
    />}
    onCloseFeaturePanel={() => setActiveFeaturePanel(null)}
    temporaryChat={temporaryChat}
    />
  </>;

  return (
    <>
      <SignInPromptDialog
        open={showSignupPrompt}
        onClose={() => setShowSignupPrompt(false)}
        action="continue chatting with Devi AI"
        callbackUrl={pathname === "/ai" ? "/ai" : pathname}
        onProceed={preserveGuestChat}
      />
      {open && <section
        role="dialog"
        aria-modal="false"
        aria-labelledby="devisima-assistant-title"
        className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] top-16 z-[70] flex flex-col overflow-hidden rounded-3xl border border-[#dce6e1] bg-[#F7F5EF] shadow-2xl sm:inset-auto sm:bottom-24 sm:right-6 sm:h-[min(640px,calc(100dvh-8rem))] sm:w-[400px]"
      >
        <header className="flex items-center justify-between gap-3 bg-[#0F4C5C] px-4 py-3.5 text-white">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 text-[#35D0BA]"><Bot className="h-5 w-5" /></span>
            <div className="min-w-0">
              <h2 id="devisima-assistant-title" className="truncate text-sm font-semibold">Devi AI</h2>
              <p className="mt-0.5 text-xs text-white/70">Here to help with Devisima</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Link href="/ai" aria-label="Open Devi AI workspace" title="Open full workspace" className="grid size-9 place-items-center rounded-xl text-white/80 hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#35D0BA] focus-visible:outline-none"><Maximize2 className="size-4" /></Link>
            {sessionStatus === "authenticated" && sessionUserId && <button type="button" onClick={() => setShowHistory((current) => !current)} disabled={pending || memoryLoading} aria-label="View previous conversations" title="Previous conversations" className="grid h-9 w-9 place-items-center rounded-xl text-white/80 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#35D0BA] disabled:opacity-40"><History className="h-4 w-4" /></button>}
            <button type="button" onClick={resetConversation} disabled={pending || memoryLoading} aria-label="Start a new conversation" title="New conversation" className="grid h-9 w-9 place-items-center rounded-xl text-white/80 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#35D0BA] disabled:opacity-40"><RotateCcw className="h-4 w-4" /></button>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close assistant" className="grid h-9 w-9 place-items-center rounded-xl text-white/80 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#35D0BA]"><X className="h-5 w-5" /></button>
          </div>
        </header>

        {showHistory
          ? <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5">{history}<button type="button" onClick={() => setShowHistory(false)} className="mt-3 px-2 text-sm font-semibold text-primary underline">Back to chat</button></div>
          : transcript}
        {composer}
      </section>}
      <button
        type="button"
        aria-label={open ? "Close Devi AI" : "Open Devi AI"}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="fixed right-4 z-[71] grid h-14 w-14 place-items-center rounded-full bg-[#0F4C5C] text-white shadow-xl shadow-[#0F4C5C]/25 transition duration-200 hover:-translate-y-0.5 hover:bg-[#176276] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#35D0BA]/50 sm:right-6"
        style={{ bottom: "calc(env(safe-area-inset-bottom) + 1rem)" }}
      >
        {open ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
      </button>
    </>
  );
}
