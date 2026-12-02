"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Fidelity, type FidelityLevel } from "./Fidelity";
import { cn } from "@/lib/utils";

/**
 * Static snapshot of JVM memory: thread stack(s) + heap (+ optional metaspace).
 * Visual vocabulary: docs/DESIGN_SYSTEM.md §3.3 / VISUALIZATION_GUIDELINES.md §4.
 * Phase 3 replaces hand-authored snapshots with the trace-driven `jvm-memory` visualization.
 */
export interface Slot {
  name: string;
  type?: string;
  value?: string; // primitive value, shown inline
  ref?: string | null; // heap object id; null = the null reference
  changed?: boolean;
}
export interface StackFrame {
  method: string;
  slots: Slot[];
  current?: boolean;
}
export interface HeapObject {
  id: string;
  type: string;
  fields?: Slot[];
  unreachable?: boolean;
  isNew?: boolean;
  note?: string;
}

export function MemoryDiagram({
  frames,
  heap,
  metaspace,
  thread = "main",
  caption,
  fidelity = "model",
  fidelityNote = "Object ids (#1, #2…) stand in for real addresses, which the JVM doesn't expose and can move during GC.",
}: {
  frames: StackFrame[]; // bottom of stack first
  heap: HeapObject[];
  metaspace?: string[];
  thread?: string;
  caption?: string;
  fidelity?: FidelityLevel;
  fidelityNote?: string;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const stack = [...frames].reverse();

  return (
    <figure className="wide rounded-xl border border-border bg-surface p-4">
      <div className={cn("grid gap-4", metaspace ? "md:grid-cols-[1fr_1.25fr_0.7fr]" : "md:grid-cols-[1fr_1.25fr]")}>
        {/* Stack */}
        <div>
          <RegionTitle color="var(--c-stack)" title={`Stack · thread "${thread}"`} subtitle="one per thread · frames pushed/popped" />
          <div className="space-y-2">
            {stack.length === 0 && <EmptyRegion text="No frames — the thread has finished." />}
            {stack.map((f, i) => (
              <div
                key={`${f.method}-${i}`}
                className={cn("overflow-hidden rounded-lg border", f.current ? "ring-2 ring-accent/40" : "")}
                style={{ borderColor: "color-mix(in oklch, var(--c-stack) 45%, transparent)" }}
              >
                <div
                  className="flex items-center justify-between px-3 py-1 font-mono text-xs font-semibold"
                  style={{ background: "color-mix(in oklch, var(--c-stack) 14%, transparent)", color: "var(--c-stack)" }}
                >
                  <span>{f.method}</span>
                  {f.current && <span className="font-sans text-[10px] uppercase tracking-wide text-accent">▶ running</span>}
                </div>
                <div className="divide-y divide-border">
                  {f.slots.length === 0 && <div className="px-3 py-1.5 text-xs text-subtle">no local variables yet</div>}
                  {f.slots.map((s) => (
                    <SlotRow key={s.name} slot={s} hover={hover} setHover={setHover} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Heap */}
        <div>
          <RegionTitle color="var(--c-heap)" title="Heap" subtitle="shared by all threads · objects live here" />
          <div className="grid gap-2 sm:grid-cols-2">
            {heap.length === 0 && <EmptyRegion text="No objects yet." />}
            {heap.map((o) => (
              <div
                key={o.id}
                onMouseEnter={() => setHover(o.id)}
                onMouseLeave={() => setHover(null)}
                className={cn(
                  "rounded-lg border transition-shadow",
                  hover === o.id && "ring-2 ring-[var(--c-heap)]",
                  o.unreachable && "opacity-45 [background-image:repeating-linear-gradient(135deg,transparent_0_6px,var(--border)_6px_7px)]",
                  o.isNew && "ring-2 ring-accent/40",
                )}
                style={{ borderColor: "color-mix(in oklch, var(--c-heap) 55%, transparent)" }}
              >
                <div
                  className="flex items-center gap-2 px-3 py-1 font-mono text-xs font-semibold"
                  style={{ background: "color-mix(in oklch, var(--c-heap) 16%, transparent)" }}
                >
                  <span className="rounded bg-surface px-1 text-[10.5px]">#{o.id}</span>
                  <span>{o.type}</span>
                  {o.unreachable && (
                    <span className="ml-auto inline-flex items-center gap-1 font-sans text-[10px] uppercase text-muted">
                      <Trash2 className="size-3" /> unreachable
                    </span>
                  )}
                  {o.isNew && !o.unreachable && <span className="ml-auto font-sans text-[10px] uppercase text-accent">new</span>}
                </div>
                <div className="divide-y divide-border">
                  {(o.fields ?? []).map((s) => (
                    <SlotRow key={s.name} slot={s} hover={hover} setHover={setHover} />
                  ))}
                </div>
                {o.note && <div className="px-3 py-1.5 text-[11.5px] leading-snug text-muted">{o.note}</div>}
              </div>
            ))}
          </div>
        </div>

        {/* Metaspace */}
        {metaspace && (
          <div>
            <RegionTitle color="var(--c-meta)" title="Metaspace" subtitle="class metadata (native memory)" />
            <div className="space-y-1.5">
              {metaspace.map((c) => (
                <div key={c} className="rounded-md border border-dashed px-2.5 py-1 font-mono text-xs" style={{ borderColor: "var(--c-meta)" }}>
                  {c}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      <figcaption className="mt-4 flex flex-wrap items-start gap-2 border-t border-border pt-3 text-xs text-muted">
        <Fidelity level={fidelity} />
        <span className="flex-1">
          {caption && <span className="text-fg">{caption} </span>}
          {fidelityNote}
        </span>
      </figcaption>
    </figure>
  );
}

function SlotRow({ slot, hover, setHover }: { slot: Slot; hover: string | null; setHover: (id: string | null) => void }) {
  const isRef = slot.ref !== undefined;
  return (
    <div className={cn("flex items-center gap-2 px-3 py-1 font-mono text-[12.5px]", slot.changed && "bg-accent-soft")}>
      {slot.type && <span className="text-subtle">{slot.type}</span>}
      <span>{slot.name}</span>
      <span className="ml-auto">
        {isRef ? (
          slot.ref === null ? (
            <span className="text-subtle">null</span>
          ) : (
            <span
              onMouseEnter={() => setHover(slot.ref!)}
              onMouseLeave={() => setHover(null)}
              className={cn(
                "inline-flex cursor-default items-center gap-1 rounded border px-1.5 text-[11.5px]",
                hover === slot.ref ? "border-[var(--c-heap)] bg-[color-mix(in_oklch,var(--c-heap)_18%,transparent)]" : "border-border",
              )}
              title={`Reference to object #${slot.ref}`}
            >
              <span style={{ color: "var(--c-ref)" }}>●→</span> #{slot.ref}
            </span>
          )
        ) : (
          <span className="font-semibold">{slot.value}</span>
        )}
      </span>
    </div>
  );
}

function RegionTitle({ color, title, subtitle }: { color: string; title: string; subtitle: string }) {
  return (
    <div className="mb-2">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <span className="size-2.5 rounded-sm" style={{ background: color }} aria-hidden />
        {title}
      </div>
      <div className="text-[11px] text-subtle">{subtitle}</div>
    </div>
  );
}

function EmptyRegion({ text }: { text: string }) {
  return <div className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-xs text-subtle">{text}</div>;
}
