"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Maximize2, Minimize2, Pause, Play, RotateCcw, SkipBack, SkipForward, ScrollText, ChevronDown, Code2 } from "lucide-react";
import type { Fidelity, TraceStep } from "@/lib/sim/types";
import { Fidelity as FidelityBadge } from "@/components/lessons/Fidelity";
import { cn } from "@/lib/utils";

export type VizLevel = "simple" | "advanced";

/**
 * The shared player for every trace-driven visualization
 * (docs/VISUALIZATION_GUIDELINES.md §2.4): play/pause/step/scrub/speed, keyboard,
 * aria-live narration, transcript, Simple/Advanced view, full-screen, synced source code.
 */
export function VizShell<S>({
  title,
  fidelity,
  fidelityNote,
  steps,
  render,
  input,
  codeHtml,
  codeTitle,
  initialLevel = "simple",
  implLabel,
}: {
  title: string;
  fidelity: Fidelity;
  fidelityNote: string;
  steps: TraceStep<S>[];
  render: (step: TraceStep<S>, level: VizLevel, index: number) => React.ReactNode;
  input?: React.ReactNode;
  /** Shiki HTML with data-ln attributes (real line numbers) for the synced code panel. */
  codeHtml?: string;
  codeTitle?: string;
  initialLevel?: VizLevel;
  implLabel?: string;
}) {
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [level, setLevel] = useState<VizLevel>(initialLevel);
  const [expanded, setExpanded] = useState(false);
  const [transcript, setTranscript] = useState(false);
  const [showCode, setShowCode] = useState(true);
  const codeRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const total = steps.length;
  const step = steps[Math.min(i, total - 1)];

  // Restart when the trace changes (new input).
  useEffect(() => {
    setI(0);
    setPlaying(false);
  }, [steps]);

  const go = useCallback((n: number) => setI(Math.max(0, Math.min(total - 1, n))), [total]);

  useEffect(() => {
    if (!playing) return;
    if (i >= total - 1) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setI((x) => x + 1), 1400 / speed);
    return () => clearTimeout(t);
  }, [playing, i, total, speed]);

  // Highlight and scroll the synced code panel.
  useEffect(() => {
    const root = codeRef.current;
    if (!root) return;
    const lines = new Set(step?.codeLines ?? []);
    let first: HTMLElement | null = null;
    root.querySelectorAll<HTMLElement>(".line").forEach((el) => {
      const on = lines.has(Number(el.dataset.ln));
      el.classList.toggle("hl", on);
      if (on && !first) first = el;
    });
    root.toggleAttribute("data-focus", lines.size > 0);
    const scroller = root.parentElement;
    if (first && scroller) scroller.scrollTop = Math.max(0, (first as HTMLElement).offsetTop - scroller.clientHeight / 3);
  }, [step, showCode, expanded]);

  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setExpanded(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [expanded]);

  const onKey = (e: React.KeyboardEvent) => {
    const t = e.target as HTMLElement;
    if (t.tagName === "TEXTAREA" || t.tagName === "INPUT" || t.tagName === "SELECT") return;
    if (e.key === "ArrowRight") (e.preventDefault(), go(i + 1));
    else if (e.key === "ArrowLeft") (e.preventDefault(), go(i - 1));
    else if (e.key === "Home") (e.preventDefault(), go(0));
    else if (e.key === "End") (e.preventDefault(), go(total - 1));
    else if (e.key === " " && t.tagName !== "BUTTON") (e.preventDefault(), setPlaying((p) => !p));
  };

  const effectiveFidelity = step?.fidelity ?? fidelity;
  const ticks = useMemo(() => steps.map((s, n) => ({ n, label: s.label })), [steps]);

  return (
    <div
      ref={rootRef}
      role="group"
      aria-roledescription="interactive visualization"
      aria-label={title}
      tabIndex={-1}
      onKeyDown={onKey}
      className={cn(
        "wide overflow-hidden rounded-xl border border-border bg-surface",
        expanded && "fixed inset-0 z-50 m-0 flex flex-col overflow-auto rounded-none border-0",
      )}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface-2/60 px-4 py-2">
        <span className="text-sm font-semibold">{title}</span>
        <FidelityBadge level={effectiveFidelity} label={effectiveFidelity === "impl" ? implLabel : undefined} />
        <div className="ml-auto flex items-center gap-1">
          <div role="radiogroup" aria-label="Detail level" className="flex rounded-md bg-surface p-0.5 text-xs">
            {(["simple", "advanced"] as const).map((l) => (
              <button
                key={l}
                type="button"
                role="radio"
                aria-checked={level === l}
                onClick={() => setLevel(l)}
                className={cn("rounded px-2 py-0.5 capitalize", level === l ? "bg-accent-soft font-medium text-fg" : "text-muted hover:text-fg")}
              >
                {l}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setTranscript((t) => !t)} aria-pressed={transcript} className="rounded-md p-1.5 text-muted hover:bg-surface hover:text-fg" title="Show transcript">
            <ScrollText className="size-4" />
          </button>
          <button type="button" onClick={() => setExpanded((x) => !x)} className="rounded-md p-1.5 text-muted hover:bg-surface hover:text-fg" title={expanded ? "Exit full screen (Esc)" : "Full screen"}>
            {expanded ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
          </button>
        </div>
      </div>

      {input && <div className="border-b border-border px-4 py-3">{input}</div>}

      <div className={cn(expanded && codeHtml && "xl:grid xl:grid-cols-[minmax(0,1fr)_480px]", expanded && "flex-1")}>
        <div className="min-w-0">
          {/* Narration */}
          <div className="border-b border-border px-4 py-3">
            <div className="flex items-baseline gap-2 text-xs text-subtle">
              <span className="font-semibold">
                Step {i + 1} of {total}
              </span>
              <span className="truncate font-mono">{step?.label}</span>
            </div>
            <p aria-live="polite" className="mt-1 text-[15px] leading-relaxed">
              {step?.narration}
            </p>
            {level === "advanced" && step?.detail && <p className="mt-1 text-sm text-muted">{step.detail}</p>}
          </div>
          {/* Canvas */}
          <div className="p-4">{step && render(step, level, i)}</div>
        </div>

        {codeHtml && (
          <div className={cn("border-t border-border", expanded && "xl:border-l xl:border-t-0")}>
            <button
              type="button"
              onClick={() => setShowCode((c) => !c)}
              aria-expanded={showCode}
              className="flex w-full items-center gap-2 px-4 py-2 text-left text-xs text-muted hover:text-fg"
            >
              <Code2 className="size-3.5" /> {codeTitle ?? "Source"}
              <ChevronDown className={cn("ml-auto size-3.5 transition-transform", !showCode && "-rotate-90")} />
            </button>
            <div hidden={!showCode} className={cn("scrollbar-thin overflow-y-auto border-t border-border", expanded ? "max-h-[70vh]" : "max-h-[240px]")}>
              <div ref={codeRef} className="code-frame code-compact" data-real-numbers="" dangerouslySetInnerHTML={{ __html: codeHtml }} />
            </div>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2 border-t border-border px-3 py-2">
        <button type="button" onClick={() => (go(0), setPlaying(false))} className="rounded-md p-1.5 text-muted hover:bg-surface-2" aria-label="Reset to first step">
          <RotateCcw className="size-4" />
        </button>
        <button type="button" onClick={() => go(i - 1)} disabled={i === 0} className="rounded-md border border-border p-1.5 disabled:opacity-40" aria-label="Previous step">
          <SkipBack className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => (i >= total - 1 ? (go(0), setPlaying(true)) : setPlaying((p) => !p))}
          className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-accent-fg"
          aria-label={playing ? "Pause" : "Play"}
        >
          {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
          {playing ? "Pause" : i >= total - 1 ? "Replay" : "Play"}
        </button>
        <button type="button" onClick={() => go(i + 1)} disabled={i >= total - 1} className="rounded-md border border-border p-1.5 disabled:opacity-40" aria-label="Next step">
          <SkipForward className="size-4" />
        </button>
        <label className="ml-1 flex items-center gap-1 text-xs text-subtle">
          <span className="sr-only">Speed</span>
          <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="rounded border border-border bg-surface px-1 py-0.5">
            {[0.5, 1, 2, 4].map((s) => (
              <option key={s} value={s}>
                {s}×
              </option>
            ))}
          </select>
        </label>
        <input
          type="range"
          min={0}
          max={Math.max(0, total - 1)}
          value={i}
          onChange={(e) => (setPlaying(false), go(Number(e.target.value)))}
          aria-label="Timeline"
          aria-valuetext={`Step ${i + 1} of ${total}: ${step?.label ?? ""}`}
          className="h-1.5 min-w-[120px] flex-1 cursor-pointer accent-[var(--accent)]"
          list={undefined}
          title={ticks[i]?.label}
        />
        <span className="hidden text-[11px] text-subtle md:inline">← → step · Space play</span>
      </div>

      {transcript && (
        <ol className="max-h-[320px] overflow-y-auto border-t border-border bg-surface-2/40 px-4 py-3 text-sm" aria-label="Transcript of all steps">
          {steps.map((s, n) => (
            <li key={n} className={cn("py-1", n === i && "font-medium")}>
              <button type="button" onClick={() => go(n)} className="text-left hover:text-accent">
                <span className="mr-2 font-mono text-xs text-subtle">{n + 1}.</span>
                <span className="font-mono text-xs">{s.label}</span>: {s.narration}
              </button>
            </li>
          ))}
        </ol>
      )}

      <div className="border-t border-border px-4 py-2 text-[11px] text-subtle">{fidelityNote}</div>
    </div>
  );
}

/** Shared editor for op-list inputs with presets and parse errors. */
export function OpsInput({
  presets,
  value,
  onRun,
  error,
  help,
}: {
  presets: { name: string; ops: string }[];
  value: string;
  onRun: (src: string) => void;
  error: string | null;
  help: React.ReactNode;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-xs font-medium text-muted" htmlFor="viz-preset">
          Try a preset
        </label>
        <select
          id="viz-preset"
          className="rounded-md border border-border bg-surface px-2 py-1 text-sm"
          value={presets.find((p) => p.ops === value)?.name ?? ""}
          onChange={(e) => {
            const p = presets.find((x) => x.name === e.target.value);
            if (p) onRun(p.ops);
          }}
        >
          {!presets.some((p) => p.ops === value) && <option value="">Your own operations</option>}
          {presets.map((p) => (
            <option key={p.name}>{p.name}</option>
          ))}
        </select>
      </div>
      <details className="group">
        <summary className="cursor-pointer text-xs text-accent">Edit the operations yourself</summary>
        <div className="mt-2 space-y-2">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={6}
            spellCheck={false}
            className="w-full rounded-md border border-border bg-surface-2/50 p-2 font-mono text-[13px]"
            aria-label="Operations, one per line"
          />
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => onRun(draft)} className="rounded-md bg-accent px-3 py-1 text-sm font-medium text-accent-fg">
              Run
            </button>
            <span className="text-xs text-subtle">{help}</span>
          </div>
        </div>
      </details>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
