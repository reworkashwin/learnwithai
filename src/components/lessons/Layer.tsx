"use client";

import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { LAYERS, type LayerNumber } from "@/lib/curriculum/schema";
import { useProgress, type Depth } from "@/lib/progress/store";
import { useHydrated } from "@/lib/progress/hooks";
import { cn } from "@/lib/utils";
import { LayerDots, layerTone } from "./layer-tone";

/** Which layers start collapsed for each depth (docs/CONTENT_GUIDELINES.md §1.6). */
export const COLLAPSED_BY_DEPTH: Record<Depth, number[]> = {
  simple: [6, 7, 8],
  deep: [],
  "under-the-hood": [],
};

export function Layer({ n, title, children }: { n: LayerNumber; title?: string; children: React.ReactNode }) {
  const hydrated = useHydrated();
  const depth = useProgress((s) => s.depth);
  const collapsedByDepth = hydrated && COLLAPSED_BY_DEPTH[depth].includes(n);
  const [open, setOpen] = useState(!collapsedByDepth);
  useEffect(() => setOpen(!collapsedByDepth), [collapsedByDepth]);

  const info = LAYERS[n];
  const bodyId = `layer-${n}-body`;

  return (
    <section id={`layer-${n}`} data-layer={n} aria-labelledby={`layer-${n}-title`} className="wide scroll-mt-20 pt-6">
      <div className="flex items-start gap-3 border-t border-border pt-6">
        <div
          className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full border-2 font-mono text-sm font-semibold"
          style={{ borderColor: layerTone(n), color: layerTone(n) }}
          aria-hidden
        >
          {n}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-xs font-semibold uppercase tracking-[0.08em]" style={{ color: layerTone(n) }}>
              Layer {n} · {info.name}
            </span>
            <LayerDots n={n} />
          </div>
          <h2 id={`layer-${n}-title`} className="!mt-1 text-2xl font-semibold tracking-tight">
            {title ?? info.question}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls={bodyId}
          className="mt-1 rounded-md p-1.5 text-subtle hover:bg-surface-2 hover:text-fg"
          aria-label={open ? `Collapse layer ${n}` : `Expand layer ${n}`}
        >
          <ChevronDown className={cn("size-5 transition-transform", !open && "-rotate-90")} />
        </button>
      </div>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="ml-12 mt-3 rounded-lg border border-dashed border-border-strong px-4 py-2.5 text-left text-sm text-muted hover:border-accent hover:text-fg"
        >
          <span className="font-medium text-fg">Go deeper ▸</span> This layer is collapsed in{" "}
          {depth === "simple" ? "Simple" : "this"} view. It explains: <em>{info.question}</em>
        </button>
      )}
      <div id={bodyId} hidden={!open} className="layer-body mt-5 sm:ml-12">
        {children}
      </div>
    </section>
  );
}
