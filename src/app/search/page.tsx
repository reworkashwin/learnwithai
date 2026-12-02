"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type MiniSearch from "minisearch";
import { Search } from "lucide-react";
import { loadSearch } from "@/components/navigation/CommandPalette";
import type { SearchRecord } from "@/lib/curriculum/schema";
import { StatusBadge } from "@/components/ui/primitives";

export default function SearchPage() {
  const [q, setQ] = useState("");
  const [index, setIndex] = useState<MiniSearch<SearchRecord> | null>(null);

  useEffect(() => {
    const initial = new URLSearchParams(window.location.search).get("q");
    if (initial) setQ(initial);
    void loadSearch().then(setIndex);
  }, []);

  const results = useMemo(
    () => {
      if (!index || q.trim().length < 2) return [];
      const all = index.search(q, { combineWith: "AND" });
      return (all.length ? all : index.search(q)).slice(0, 60) as unknown as SearchRecord[];
    },
    [index, q],
  );

  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-8">
      <title>Search · Beyond Java</title>
      <h1 className="text-4xl font-semibold tracking-tight">Search</h1>
      <label className="mt-6 flex items-center gap-3 rounded-xl border border-border bg-surface px-4 focus-within:border-accent">
        <Search className="size-5 text-subtle" />
        <span className="sr-only">Search query</span>
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search lessons, outlines, modules and glossary terms"
          className="h-12 w-full bg-transparent outline-none placeholder:text-subtle"
        />
      </label>
      <p className="mt-2 text-xs text-subtle">Tip: press ⌘K (or /) anywhere to search.</p>
      <ul className="mt-6 space-y-2" aria-live="polite">
        {results.map((r) => (
          <li key={r.id}>
            <Link href={r.href} className="block rounded-xl border border-border bg-surface p-4 hover:border-border-strong">
              <div className="flex items-center gap-2">
                <span className="font-medium">{r.title}</span>
                {r.status && <StatusBadge status={r.status} />}
              </div>
              <div className="text-xs text-subtle">{r.context}</div>
            </Link>
          </li>
        ))}
        {index && q.trim().length >= 2 && results.length === 0 && <li className="text-muted">No matches.</li>}
      </ul>
    </main>
  );
}
