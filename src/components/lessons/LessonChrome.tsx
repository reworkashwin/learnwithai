"use client";

import { useEffect, useState } from "react";
import { Bookmark, BookmarkCheck, CheckCircle2, Circle } from "lucide-react";
import { useProgress } from "@/lib/progress/store";
import { useHydrated, useIsComplete } from "@/lib/progress/hooks";
import { LayerDots, layerTone } from "./layer-tone";
import { cn } from "@/lib/utils";

/** Records the visit, reading progress, and draws the top reading bar. */
export function LessonTracker({ path }: { path: string }) {
  const hydrated = useHydrated();
  const visit = useProgress((s) => s.visit);
  const setScroll = useProgress((s) => s.setScroll);
  const [pct, setPct] = useState(0);

  useEffect(() => {
    if (hydrated) visit(path);
  }, [hydrated, path, visit]);

  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = document.getElementById("lesson-article");
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const total = rect.height - window.innerHeight * 0.6;
        const p = Math.min(1, Math.max(0, -rect.top / Math.max(total, 1)));
        setPct(p);
        if (hydrated) setScroll(path, Math.round(p * 100) / 100);
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, [hydrated, path, setScroll]);

  return (
    <div className="fixed inset-x-0 top-14 z-30 h-0.5 bg-transparent" aria-hidden>
      <div className="h-full bg-accent transition-[width] duration-150" style={{ width: `${pct * 100}%` }} />
    </div>
  );
}

export function CompleteButton({ path }: { path: string }) {
  const done = useIsComplete(path);
  const toggle = useProgress((s) => s.toggleComplete);
  return (
    <button
      type="button"
      onClick={() => toggle(path)}
      aria-pressed={done}
      className={cn(
        "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors",
        done ? "border border-tip/40 text-tip" : "bg-accent text-accent-fg hover:opacity-90",
      )}
    >
      {done ? <CheckCircle2 className="size-4" /> : <Circle className="size-4" />}
      {done ? "Completed" : "Mark lesson complete"}
    </button>
  );
}

export function BookmarkButton({ path, title }: { path: string; title: string }) {
  const hydrated = useHydrated();
  const marked = useProgress((s) => s.bookmarks.some((b) => b.path === path));
  const toggle = useProgress((s) => s.toggleBookmark);
  const on = hydrated && marked;
  return (
    <button
      type="button"
      onClick={() => toggle(path, title)}
      aria-pressed={on}
      className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm text-muted hover:text-fg"
    >
      {on ? <BookmarkCheck className="size-4 text-accent" /> : <Bookmark className="size-4" />}
      {on ? "Bookmarked" : "Bookmark"}
    </button>
  );
}

export function TableOfContents({ headings }: { headings: { id: string; text: string; layer?: number }[] }) {
  const [active, setActive] = useState<string | null>(headings[0]?.id ?? null);

  useEffect(() => {
    const els = headings.map((h) => document.getElementById(h.id)).filter((e): e is HTMLElement => !!e);
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-80px 0px -65% 0px" },
    );
    els.forEach((e) => obs.observe(e));
    return () => obs.disconnect();
  }, [headings]);

  if (!headings.length) return null;
  return (
    <nav aria-label="On this page">
      <div className="mb-2 text-xs font-semibold uppercase tracking-[0.08em] text-subtle">On this page</div>
      <ol className="space-y-0.5 border-l border-border">
        {headings.map((h) => (
          <li key={h.id}>
            <a
              href={`#${h.id}`}
              className={cn(
                "-ml-px flex items-start gap-2 border-l-2 py-1 pl-3 text-[13px] leading-snug transition-colors",
                active === h.id ? "border-accent text-fg" : "border-transparent text-subtle hover:text-muted",
              )}
            >
              {h.layer && (
                <span className="mt-px font-mono text-[11px] font-semibold" style={{ color: layerTone(h.layer) }}>
                  L{h.layer}
                </span>
              )}
              <span>{h.text}</span>
            </a>
          </li>
        ))}
      </ol>
      {headings.some((h) => h.layer) && (
        <div className="mt-3 flex items-center gap-2 pl-3 text-[11px] text-subtle">
          <LayerDots n={0} /> outside → inside → real world
        </div>
      )}
    </nav>
  );
}
