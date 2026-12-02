"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import * as Dialog from "@radix-ui/react-dialog";
import MiniSearch from "minisearch";
import { Search, BookOpen, Layers, BookA, CornerDownLeft } from "lucide-react";
import type { SearchRecord } from "@/lib/curriculum/schema";
import { cn } from "@/lib/utils";

let cache: Promise<MiniSearch<SearchRecord>> | null = null;
export function loadSearch() {
  cache ??= fetch("/generated/search.json")
    .then((r) => r.json() as Promise<SearchRecord[]>)
    .then((records) => {
      const ms = new MiniSearch<SearchRecord>({
        fields: ["title", "text", "context"],
        storeFields: ["title", "href", "context", "kind", "status"],
        searchOptions: { boost: { title: 4, context: 1.5 }, prefix: true, fuzzy: 0.15 },
      });
      ms.addAll(records);
      return ms;
    });
  return cache;
}

const KIND_ICON = { lesson: BookOpen, module: Layers, term: BookA } as const;

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState<MiniSearch<SearchRecord> | null>(null);
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !isTyping(e))) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open && !index) void loadSearch().then(setIndex);
  }, [open, index]);

  const results = useMemo(() => {
    if (!index || query.trim().length < 2) return [];
    // Prefer results matching every word; fall back to any word.
    const all = index.search(query, { combineWith: "AND" });
    return (all.length ? all : index.search(query)).slice(0, 30) as unknown as (SearchRecord & { score: number })[];
  }, [index, query]);

  const go = useCallback(
    (href: string) => {
      setOpen(false);
      setQuery("");
      router.push(href);
    },
    [router],
  );

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          className="flex h-9 items-center gap-2 rounded-lg border border-border bg-surface px-2.5 text-sm text-subtle transition-colors hover:border-border-strong hover:text-muted sm:w-64"
          aria-label="Search lessons, modules and terms"
        >
          <Search className="size-4" />
          <span className="hidden sm:inline">Search the curriculum…</span>
          <kbd className="ml-auto hidden rounded border border-border px-1.5 font-mono text-[11px] sm:inline">⌘K</kbd>
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[2px]" />
        <Dialog.Content
          className="fixed left-1/2 top-[12vh] z-50 w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-xl border border-border bg-surface shadow-2xl"
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            inputRef.current?.focus();
          }}
        >
          <Dialog.Title className="sr-only">Search</Dialog.Title>
          <Dialog.Description className="sr-only">Search lessons, modules and glossary terms</Dialog.Description>
          <Command shouldFilter={false} label="Search">
            <div className="flex items-center gap-2 border-b border-border px-4">
              <Search className="size-4 text-subtle" />
              <Command.Input
                ref={inputRef}
                value={query}
                onValueChange={setQuery}
                placeholder="HashMap, class loader, @Transactional…"
                className="h-12 w-full bg-transparent text-[15px] outline-none placeholder:text-subtle"
              />
            </div>
            <Command.List className="scrollbar-thin max-h-[60vh] overflow-y-auto p-2">
              {query.trim().length >= 2 && (
                <Command.Empty className="px-3 py-8 text-center text-sm text-muted">
                  {index ? "No matches." : "Loading index…"}
                </Command.Empty>
              )}
              {query.trim().length < 2 && (
                <p className="px-3 py-6 text-center text-sm text-subtle">
                  Type to search {""}
                  <span className="text-muted">580 lessons</span>, modules and glossary terms.
                </p>
              )}
              {results.map((r) => {
                const Icon = KIND_ICON[r.kind];
                return (
                  <Command.Item
                    key={r.id}
                    value={r.id}
                    onSelect={() => go(r.href)}
                    className="group flex cursor-pointer items-start gap-3 rounded-lg px-3 py-2.5 text-sm data-[selected=true]:bg-accent-soft"
                  >
                    <Icon className="mt-0.5 size-4 shrink-0 text-subtle" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-medium">{r.title}</span>
                        {r.status && r.status !== "complete" && r.status !== "review" && (
                          <span className="rounded border border-border px-1 text-[10px] uppercase tracking-wide text-subtle">
                            {r.status}
                          </span>
                        )}
                      </div>
                      <div className="truncate text-xs text-subtle">{r.context}</div>
                    </div>
                    <CornerDownLeft className={cn("mt-0.5 size-3.5 text-subtle opacity-0", "group-data-[selected=true]:opacity-100")} />
                  </Command.Item>
                );
              })}
            </Command.List>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function isTyping(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null;
  return !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
}
