"use client";

import { useMemo, useState } from "react";
import { LoaderCircle, Plus, Sparkles, X } from "lucide-react";
import { normalizeMarketplaceTag, tagSearchKey, type TagSuggestion, type TagSuggestionSource } from "@/lib/catalog/tag-suggestions";

const SOURCE_LABELS: Record<TagSuggestionSource, string> = {
  category: "Category",
  subtype: "Subtype",
  type: "Product type",
  details: "Details",
  metadata: "Details",
  marketplace: "Marketplace",
  ai: "Devi AI",
};

export function TagInput({
  id,
  value,
  onChange,
  suggestions,
  disabled = false,
  maxTags = 20,
  maxLength = 80,
  placeholder = "Add a tag and press Enter",
  onSuggestWithAi,
}: {
  id?: string;
  value: string[];
  onChange: (tags: string[]) => void;
  suggestions: TagSuggestion[];
  disabled?: boolean;
  maxTags?: number;
  maxLength?: number;
  placeholder?: string;
  onSuggestWithAi?: () => Promise<string[]>;
}) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [aiSuggestions, setAiSuggestions] = useState<TagSuggestion[]>([]);
  const [aiPending, setAiPending] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiMessage, setAiMessage] = useState("");

  const selectedKeys = useMemo(() => new Set(value.map(tagSearchKey).filter(Boolean)), [value]);
  const allSuggestions = useMemo(() => [...suggestions, ...aiSuggestions], [suggestions, aiSuggestions]);
  const searchKey = tagSearchKey(query.replace(/^#+/, ""));
  const visibleSuggestions = useMemo(() => allSuggestions
    .filter((suggestion) => {
      const key = tagSearchKey(suggestion.tag);
      return key && !selectedKeys.has(key) && !dismissed.has(key) && (!searchKey || key.includes(searchKey) || searchKey.includes(key));
    })
    .slice(0, 8), [allSuggestions, dismissed, searchKey, selectedKeys]);

  function commit(raw: string) {
    const additions = raw
      .split(/[,;\n]+/)
      .map((part) => normalizeMarketplaceTag(part).slice(0, maxLength))
      .filter(Boolean);
    if (!additions.length) {
      setQuery("");
      return;
    }
    const next = [...value];
    const seen = new Set(next.map(tagSearchKey));
    for (const tag of additions) {
      const key = tagSearchKey(tag);
      if (!key || seen.has(key) || next.length >= maxTags) continue;
      seen.add(key);
      next.push(tag);
    }
    onChange(next);
    setQuery("");
    setActiveIndex(-1);
  }

  function addSuggestion(suggestion: TagSuggestion) {
    const tag = normalizeMarketplaceTag(suggestion.tag).slice(0, maxLength);
    const key = tagSearchKey(tag);
    if (!tag || !key || selectedKeys.has(key) || value.length >= maxTags) return;
    onChange([...value, tag]);
    setQuery("");
    setActiveIndex(-1);
  }

  function dismissSuggestion(suggestion: TagSuggestion) {
    setDismissed((current) => new Set(current).add(tagSearchKey(suggestion.tag)));
  }

  async function suggestWithAi() {
    if (!onSuggestWithAi || aiPending) return;
    setAiPending(true);
    setAiError("");
    setAiMessage("");
    try {
      const tags = await onSuggestWithAi();
      const seen = new Set([...value, ...suggestions, ...aiSuggestions].map((tag) => typeof tag === "string" ? tagSearchKey(tag) : tagSearchKey(tag.tag)));
      const next = tags
        .map((tag) => normalizeMarketplaceTag(tag))
        .filter((tag) => tag && !seen.has(tagSearchKey(tag)) && !dismissed.has(tagSearchKey(tag)))
        .slice(0, 10)
        .map((tag, index) => ({ tag, source: "ai" as const, score: 200 - index }));
      setAiSuggestions(next);
      setAiMessage(next.length ? "Review the Devi AI suggestions below, then add the ones that fit." : "Devi AI did not return any new tag ideas.");
    } catch (error) {
      setAiError(error instanceof Error ? error.message : "Devi AI could not suggest tags.");
    } finally {
      setAiPending(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {value.map((tag) => (
          <span key={tag} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1.5 text-xs font-semibold text-foreground">
            <span className="truncate">#{tag}</span>
            <button
              type="button"
              aria-label={`Remove tag ${tag}`}
              disabled={disabled}
              onClick={() => onChange(value.filter((item) => item !== tag))}
              className="grid h-4 w-4 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:opacity-50"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
      </div>

      <div className="relative">
        <div className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 transition focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/10">
          <Plus className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            id={id}
            value={query}
            disabled={disabled || value.length >= maxTags}
            maxLength={maxLength}
            aria-label="Tags"
            placeholder={value.length >= maxTags ? `Up to ${maxTags} tags` : placeholder}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(-1);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === ",") {
                event.preventDefault();
                if (activeIndex >= 0 && visibleSuggestions[activeIndex]) addSuggestion(visibleSuggestions[activeIndex]);
                else commit(query);
              } else if (event.key === "Backspace" && !query && value.length) {
                onChange(value.slice(0, -1));
              } else if (event.key === "ArrowDown" && visibleSuggestions.length) {
                event.preventDefault();
                setActiveIndex((current) => (current + 1) % visibleSuggestions.length);
              } else if (event.key === "ArrowUp" && visibleSuggestions.length) {
                event.preventDefault();
                setActiveIndex((current) => (current <= 0 ? visibleSuggestions.length - 1 : current - 1));
              } else if (event.key === "Escape") {
                setQuery("");
                setActiveIndex(-1);
              }
            }}
            className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed"
            role="combobox"
            aria-expanded={visibleSuggestions.length > 0}
            aria-controls={id ? `${id}-suggestions` : undefined}
            aria-autocomplete="list"
          />
          {query.trim() && value.length < maxTags && (
            <button type="button" onClick={() => commit(query)} className="shrink-0 rounded-lg bg-primary px-2.5 py-1.5 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90">
              Add
            </button>
          )}
        </div>

        {visibleSuggestions.length > 0 && (
          <div id={id ? `${id}-suggestions` : undefined} className="absolute left-0 right-0 top-full z-20 mt-2 overflow-hidden rounded-2xl border border-border bg-card shadow-xl" role="listbox" aria-label="Tag suggestions">
            {visibleSuggestions.map((suggestion, index) => {
              const key = tagSearchKey(suggestion.tag);
              return (
                <div key={key} className={`flex items-center gap-1 px-2 py-1.5 ${index === activeIndex ? "bg-primary/10" : ""}`}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={index === activeIndex}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => addSuggestion(suggestion)}
                    className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left text-sm text-foreground transition hover:bg-muted/70"
                  >
                    <span className="truncate font-medium">#{suggestion.tag}</span>
                    <span className="shrink-0 text-[11px] font-medium text-muted-foreground">{SOURCE_LABELS[suggestion.source]}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Dismiss suggestion ${suggestion.tag}`}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => dismissSuggestion(suggestion)}
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs leading-5 text-muted-foreground">
          {value.length}/{maxTags} tags · Suggestions are optional and never added automatically.
        </p>
        {onSuggestWithAi && (
          <button
            type="button"
            disabled={disabled || aiPending || value.length >= maxTags}
            onClick={() => void suggestWithAi()}
            className="inline-flex min-h-9 items-center gap-2 rounded-xl border border-primary/25 bg-primary/5 px-3 py-2 text-xs font-semibold text-primary transition hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {aiPending ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            {aiPending ? "Devi AI is thinking…" : aiSuggestions.length ? "Refresh Devi AI tags" : "Suggest with Devi AI"}
          </button>
        )}
      </div>
      {aiPending && <p className="text-xs text-muted-foreground" role="status">Devi AI is reviewing your product details…</p>}
      {aiError && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive" role="alert">{aiError}</p>}
      {aiMessage && !aiPending && <p className="text-xs text-muted-foreground" role="status">{aiMessage}</p>}
    </div>
  );
}
