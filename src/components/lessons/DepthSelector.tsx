"use client";

import { useProgress, type Depth } from "@/lib/progress/store";
import { useHydrated } from "@/lib/progress/hooks";
import { cn } from "@/lib/utils";

const OPTIONS: { value: Depth; label: string; hint: string }[] = [
  { value: "simple", label: "Simple", hint: "Layers 6–8 (runtime, JVM, source) start collapsed" },
  { value: "deep", label: "Deep", hint: "Every layer open; deep-dive boxes collapsed" },
  { value: "under-the-hood", label: "Under the hood", hint: "Everything open, including deep-dive boxes" },
];

export function DepthSelector() {
  const hydrated = useHydrated();
  const depth = useProgress((s) => s.depth);
  const setDepth = useProgress((s) => s.setDepth);
  const current = hydrated ? depth : "deep";

  return (
    <div className="rounded-xl border border-border bg-surface p-3">
      <div className="flex flex-wrap items-center gap-3">
        <span id="depth-label" className="text-sm font-medium">
          How deep?
        </span>
        <div role="radiogroup" aria-labelledby="depth-label" className="flex rounded-lg bg-surface-2 p-0.5">
          {OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={current === o.value}
              onClick={() => setDepth(o.value)}
              className={cn(
                "rounded-md px-3 py-1 text-sm transition-colors",
                current === o.value ? "bg-surface font-medium text-fg shadow-sm" : "text-muted hover:text-fg",
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
        <span className="text-xs text-subtle">{OPTIONS.find((o) => o.value === current)?.hint}</span>
      </div>
    </div>
  );
}
