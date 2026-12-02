import { BookOpenText, Brain, GitBranch, Pause } from "lucide-react";
import { Reveal } from "@/components/quizzes/Reveal";

/** A concrete story that opens a concept (CONTENT_GUIDELINES §2a.1). */
export function Scenario({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <aside className="wide overflow-hidden rounded-xl border border-border bg-surface">
      <div className="flex items-center gap-2 border-b border-border bg-[color-mix(in_oklch,var(--analogy)_10%,transparent)] px-5 py-2.5">
        <BookOpenText className="size-4 text-analogy" aria-hidden />
        <span className="text-xs font-semibold uppercase tracking-wide text-analogy">Scenario</span>
        <span className="text-sm font-semibold">{title}</span>
      </div>
      <div className="layer-body px-5 py-4 text-[16px]">{children}</div>
    </aside>
  );
}

/** Pause and predict before reading on (CONTENT_GUIDELINES §2a.2). */
export function ThinkFirst({ answer, children }: { answer: React.ReactNode; children: React.ReactNode }) {
  return (
    <aside className="wide rounded-xl border-2 border-dashed border-accent/40 px-5 py-4">
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-accent">
        <Brain className="size-4" aria-hidden /> Think first, then reveal
      </div>
      <div className="layer-body text-[16px] font-medium">{children}</div>
      <div className="mt-3">
        <Reveal label="I've made my guess. Show me">
          <div className="layer-body mt-1 rounded-lg bg-surface-2/70 px-4 py-3 text-[15.5px]">{answer}</div>
        </Reveal>
      </div>
    </aside>
  );
}

/** A variation on the main example (CONTENT_GUIDELINES §2a.5). */
export function WhatIf({ q, children }: { q: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-surface px-4 py-3">
      <div className="flex items-start gap-2 font-semibold">
        <GitBranch className="mt-1 size-4 shrink-0 text-deep" aria-hidden />
        <span>
          <span className="text-deep">What if</span> {q}
        </span>
      </div>
      <div className="layer-body mt-2 pl-6 text-[15.5px]">{children}</div>
    </div>
  );
}

/** A plain-words checkpoint after a big idea (CONTENT_GUIDELINES §2a.7). */
export function Recap({ children }: { children: React.ReactNode }) {
  return (
    <aside className="rounded-lg border-l-[3px] border-tip bg-[color-mix(in_oklch,var(--tip)_6%,transparent)] px-4 py-3">
      <div className="mb-1 flex items-center gap-2 text-sm font-semibold text-tip">
        <Pause className="size-4" aria-hidden /> Let&apos;s pause and recap
      </div>
      <div className="layer-body text-[15.5px] [&_li]:!mt-1">{children}</div>
    </aside>
  );
}
