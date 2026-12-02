"use client";

import { Children, isValidElement, useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, RotateCcw, ListOrdered } from "lucide-react";
import { parseLinesClient } from "./lines";
import { cn } from "@/lib/utils";

/** One authored step. `lines` = code lines to highlight while this step is shown. */
export function Frame(props: { title: string; lines?: string; children: React.ReactNode }) {
  return <>{props.children}</>;
}

type FrameEl = React.ReactElement<React.ComponentProps<typeof Frame>>;

export function StepThroughClient({
  title,
  codeHtml,
  fileName,
  children,
}: {
  title: string;
  codeHtml?: string;
  fileName?: string;
  children: React.ReactNode;
}) {
  // Frames arrive from the server as lazy client references, so match on props rather than element type identity.
  const frames = Children.toArray(children).filter(
    (c): c is FrameEl => isValidElement(c) && typeof (c.props as { title?: unknown }).title === "string",
  );
  const [i, setI] = useState(0);
  const [all, setAll] = useState(false);
  const codeRef = useRef<HTMLDivElement>(null);
  const total = frames.length;
  const frame = frames[i];

  const go = useCallback((n: number) => setI(Math.max(0, Math.min(total - 1, n))), [total]);

  useEffect(() => {
    const root = codeRef.current;
    if (!root) return;
    const lines = parseLinesClient(frame?.props.lines);
    let first: HTMLElement | null = null;
    root.querySelectorAll<HTMLElement>(".line").forEach((el) => {
      const on = lines.has(Number(el.dataset.line));
      el.classList.toggle("hl", on);
      if (on && !first) first = el;
    });
    root.toggleAttribute("data-focus", lines.size > 0);
    // Scroll only the code window (never the page) so the highlighted lines are visible.
    const scroller = root.parentElement;
    if (first && scroller) {
      const top = (first as HTMLElement).offsetTop - scroller.clientHeight / 3;
      scroller.scrollTop = Math.max(0, top);
    }
  }, [frame]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") (e.preventDefault(), go(i + 1));
    else if (e.key === "ArrowLeft") (e.preventDefault(), go(i - 1));
    else if (e.key === "Home") (e.preventDefault(), go(0));
    else if (e.key === "End") (e.preventDefault(), go(total - 1));
  };

  return (
    <div
      className="wide overflow-hidden rounded-xl border border-border bg-surface"
      role="group"
      aria-roledescription="step-through"
      aria-label={title}
      tabIndex={0}
      onKeyDown={onKey}
    >
      <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface-2/60 px-4 py-2">
        <ListOrdered className="size-4 text-accent" aria-hidden />
        <span className="text-sm font-semibold">{title}</span>
        <button
          type="button"
          onClick={() => setAll((a) => !a)}
          className="ml-auto rounded-md px-2 py-1 text-xs text-muted hover:bg-surface hover:text-fg"
          aria-pressed={all}
        >
          {all ? "Step mode" : "Show all steps"}
        </button>
      </div>

      {all ? (
        <ol className="divide-y divide-border">
          {frames.map((f, n) => (
            <li key={n} className="p-4">
              <div className="mb-2 text-xs font-semibold text-subtle">
                Step {n + 1}/{total}
                {f.props.lines && <span className="ml-2 font-normal">· code line {f.props.lines}</span>}
              </div>
              <div className="mb-2 font-semibold">{f.props.title}</div>
              <div className="layer-body text-[15.5px]">{f.props.children}</div>
            </li>
          ))}
        </ol>
      ) : (
        <div>
          {codeHtml && (
            <div className="border-b border-border bg-surface-2/30">
              <div className="px-4 pt-2 font-mono text-[11px] text-subtle">{fileName}</div>
              <div className="scrollbar-thin relative max-h-[230px] overflow-y-auto">
                <div ref={codeRef} className="code-frame code-compact" data-numbers="" dangerouslySetInnerHTML={{ __html: codeHtml }} />
              </div>
            </div>
          )}
          <div className="min-w-0 p-4">
            <div className="mb-1 text-xs font-semibold text-subtle">
              Step {i + 1} of {total}
            </div>
            <div aria-live="polite" className="mb-3 font-semibold">
              {frame?.props.title}
            </div>
            <div className="layer-body text-[15.5px]">{frame?.props.children}</div>
          </div>
        </div>
      )}

      {!all && (
        <div className="flex items-center gap-2 border-t border-border px-3 py-2">
          <button type="button" onClick={() => go(0)} className="rounded-md p-1.5 text-muted hover:bg-surface-2" aria-label="Back to first step">
            <RotateCcw className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => go(i - 1)}
            disabled={i === 0}
            className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-sm disabled:opacity-40"
          >
            <ChevronLeft className="size-4" /> Prev
          </button>
          <button
            type="button"
            onClick={() => go(i + 1)}
            disabled={i === total - 1}
            className="inline-flex items-center gap-1 rounded-md bg-accent px-3 py-1 text-sm font-medium text-accent-fg disabled:opacity-40"
          >
            Next <ChevronRight className="size-4" />
          </button>
          <div className="ml-2 flex flex-1 items-center gap-1" aria-hidden>
            {frames.map((_, n) => (
              <button
                key={n}
                type="button"
                tabIndex={-1}
                onClick={() => go(n)}
                className={cn("h-1.5 flex-1 rounded-full", n <= i ? "bg-accent" : "bg-surface-2")}
              />
            ))}
          </div>
          <span className="hidden text-[11px] text-subtle sm:inline">← → keys</span>
        </div>
      )}
    </div>
  );
}
