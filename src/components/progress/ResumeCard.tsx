"use client";

import Link from "next/link";
import { ArrowRight, History } from "lucide-react";
import { useProgress } from "@/lib/progress/store";
import { useHydrated } from "@/lib/progress/hooks";

/** Shows the most recently visited published lesson. */
export function ResumeCard({ titles }: { titles: Record<string, string> }) {
  const hydrated = useHydrated();
  const recent = useProgress((s) => s.recent);
  const lessons = useProgress((s) => s.lessons);
  const path = hydrated ? recent.find((r) => titles[r]) : undefined;
  if (!path) return null;
  const p = lessons[path];
  const title = titles[path];

  return (
    <section className="flex flex-wrap items-center gap-4 rounded-xl border border-accent/30 bg-accent-soft/50 p-5">
      <History className="size-5 text-accent" />
      <div className="min-w-0 flex-1">
        <div className="text-xs font-semibold uppercase tracking-wide text-subtle">Continue where you left off</div>
        <div className="mt-0.5 truncate font-semibold">{title}</div>
        {p?.scrollPct !== undefined && <div className="text-xs text-subtle">{Math.round(p.scrollPct * 100)}% read</div>}
      </div>
      <Link href={`/learn/${path}/`} className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-fg">
        Resume <ArrowRight className="size-4" />
      </Link>
    </section>
  );
}
