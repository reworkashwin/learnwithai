"use client";

import { useMemo, useState } from "react";
import { InputError } from "@/lib/sim/types";
import { ALGORITHMS, PRESETS, meta, parseOps, run, withAlgorithm, type Algorithm, type Color, type GcState, type HeapObj } from "@/lib/sim/gc-algorithms";
import { OpsInput, VizShell } from "../engine/VizShell";
import { cn } from "@/lib/utils";

const ALGO_LABEL: Record<Algorithm, string> = { "mark-sweep": "Mark-sweep", "mark-compact": "Mark-compact", copying: "Copying" };

const COLOR: Record<Color, { label: string; style: React.CSSProperties; text: string }> = {
  white: { label: "white", style: { background: "var(--surface)", borderStyle: "dashed" }, text: "text-muted" },
  grey: { label: "grey", style: { background: "color-mix(in oklch, var(--c-heap) 35%, var(--surface))" }, text: "text-fg" },
  black: { label: "black", style: { background: "var(--fg)", color: "var(--bg)" }, text: "" },
};
const HATCH = "[background-image:repeating-linear-gradient(135deg,transparent_0_6px,var(--border)_6px_7px)]";
const WORD_REM = 2.6; // width of one heap word

const PHASE: Record<GcState["phase"], string> = {
  before: "before the collection",
  mark: "phase: mark",
  sweep: "phase: sweep",
  forward: "phase 2: compute new addresses",
  adjust: "phase 3: adjust pointers",
  move: "phase 4: move objects",
  copy: "copying",
  flip: "copying: done scanning",
  done: "collection finished",
  alloc: "allocating after the collection",
};

type Block = { kind: "obj"; o: HeapObj; stub?: boolean } | { kind: "free"; addr: number; size: number; listed: boolean } | { kind: "unused"; addr: number; size: number };

/** One space as blocks in address order: objects, free chunks and words that are neither. */
function blocks(objects: HeapObj[], free: { addr: number; size: number }[], base: number, size: number, stubs: boolean): Block[] {
  const out: Block[] = [];
  let a = base;
  const items = [...objects.map((o) => ({ addr: o.addr, size: o.size, b: { kind: "obj", o, stub: stubs && o.forward !== undefined } as Block })), ...free.map((c) => ({ addr: c.addr, size: c.size, b: { kind: "free", ...c, listed: true } as Block }))]
    .filter((x) => x.addr >= base && x.addr < base + size)
    .sort((x, y) => x.addr - y.addr);
  for (const it of items) {
    if (it.addr > a) out.push({ kind: "unused", addr: a, size: it.addr - a });
    out.push(it.b);
    a = it.addr + it.size;
  }
  if (a < base + size) out.push({ kind: "unused", addr: a, size: base + size - a });
  return out;
}

function Space({ title, list, focus, nameAt, level, marker }: { title: string; list: Block[]; focus: string[]; nameAt: (a: number | null) => string; level: string; marker?: Record<number, string> }) {
  return (
    <div className="space-y-1">
      <div className="text-xs font-semibold text-muted">{title}</div>
      <div className="flex flex-wrap gap-y-2">
        {list.map((b) => {
          const w = `${(b.kind === "obj" ? b.o.size : b.size) * WORD_REM}rem`;
          const addr = b.kind === "obj" ? b.o.addr : b.addr;
          const mk = marker?.[addr];
          if (b.kind !== "obj")
            return (
              <div key={`${b.kind}-${addr}`} style={{ width: w }} className="relative pr-0.5">
                <div className={cn("flex h-14 items-center justify-center rounded border border-dashed border-border text-[10.5px] text-subtle", b.kind === "free" && HATCH, focus.includes(`free-${addr}`) && "ring-2 ring-accent")}>
                  {b.kind === "free" ? `free ${b.size}` : b.size > 1 ? "—" : ""}
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-subtle">@{addr}{mk && <span className="ml-1 font-semibold text-accent">{mk}</span>}</div>
              </div>
            );
          const o = b.o;
          const c = COLOR[o.color];
          return (
            <div key={`obj-${o.name}-${o.addr}`} style={{ width: w }} className="relative pr-0.5">
              <div
                className={cn("h-14 overflow-hidden rounded border px-1 py-0.5 text-[11px] leading-tight", c.text, b.stub && cn("opacity-60", HATCH), focus.includes(`obj-${o.name}`) && "ring-2 ring-accent")}
                style={{ borderColor: "color-mix(in oklch, var(--c-heap) 60%, transparent)", ...(b.stub ? { background: "var(--surface)" } : c.style) }}
                title={`${o.name}: ${o.size} words at ${o.addr}`}
              >
                <div className="truncate font-mono font-semibold">{o.name}{o.fresh ? " (new)" : ""}</div>
                <div className="truncate text-[10px]">{b.stub ? `moved → @${o.forward}` : o.fresh ? "just allocated" : c.label}</div>
                {level === "advanced" && !b.stub && (
                  <div className="truncate font-mono text-[9.5px] opacity-80">
                    {o.forward !== undefined ? `fwd @${o.forward} ` : ""}
                    {o.slots.map((a) => `@${a ?? "null"}`).join(" ")}
                  </div>
                )}
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-subtle">@{o.addr}{mk && <span className="ml-1 font-semibold text-accent">{mk}</span>}</div>
              {level !== "advanced" && o.slots.length > 0 && !b.stub && <div className="truncate font-mono text-[9.5px] text-subtle">→ {o.slots.map(nameAt).join(", ")}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function GcAlgorithmsViz({ codeHtml, preset }: { codeHtml?: string; preset?: string }) {
  const [src, setSrc] = useState(PRESETS.find((p) => p.name === preset)?.ops ?? PRESETS[0]!.ops);
  const { steps, error, algorithm } = useMemo(() => {
    try {
      const p = parseOps(src);
      return { steps: run(p), error: null, algorithm: p.algorithm };
    } catch (e) {
      return { steps: run(parseOps(PRESETS[0]!.ops)), error: e instanceof InputError ? e.message : String(e), algorithm: "mark-sweep" as Algorithm };
    }
  }, [src]);

  return (
    <VizShell
      title={meta.title}
      fidelity={meta.fidelity}
      fidelityNote={meta.fidelityNote}
      steps={steps}
      codeHtml={codeHtml}
      codeTitle="GcFixture.java (the real program that builds every preset's graph and asks the JDK 21 collector what it keeps)"
      input={
        <div className="space-y-2">
          <div
            role="radiogroup"
            aria-label="Collector algorithm"
            className="flex flex-wrap items-center gap-2"
            onKeyDown={(e) => {
              const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
              if (!d) return;
              e.preventDefault();
              e.stopPropagation(); // don't also step the trace
              const next = ALGORITHMS[(ALGORITHMS.indexOf(algorithm) + d + ALGORITHMS.length) % ALGORITHMS.length]!;
              setSrc(withAlgorithm(src, next));
              const group = e.currentTarget;
              requestAnimationFrame(() => group.querySelector<HTMLButtonElement>(`[data-algo="${next}"]`)?.focus());
            }}
          >
            <span className="text-xs font-medium text-muted">Algorithm</span>
            {ALGORITHMS.map((a) => (
              <button
                key={a}
                type="button"
                role="radio"
                data-algo={a}
                aria-checked={a === algorithm}
                tabIndex={a === algorithm ? 0 : -1}
                onClick={() => setSrc(withAlgorithm(src, a))}
                className={cn("rounded-md border px-2.5 py-1 text-sm", a === algorithm ? "border-accent bg-accent text-accent-fg" : "border-border bg-surface")}
              >
                {ALGO_LABEL[a]}
              </button>
            ))}
          </div>
          <OpsInput
            presets={PRESETS}
            value={src}
            onRun={setSrc}
            error={error}
            help={
              <>
                One statement per line: <code>new Dune 3</code> (an object of 3 words: 1 header + fields), <code>Dune -&gt; Herbert</code> (a reference field), roots <code>static shelf -&gt; Library</code>,{" "}
                <code>local cart -&gt; Cart</code>, <code>thread reader -&gt; Emma</code>, then <code>then new Review 4</code> (allocate after the GC), <code>heap: 20</code>, <code>collector: copying</code>. Up to 12 objects, 40 words.
              </>
            }
          />
        </div>
      }
      render={(step, level) => {
        const st = step.state;
        const focus = step.focus ?? [];
        const all = [...st.objects, ...(st.toSpace ?? [])];
        const nameAt = (a: number | null) => (a === null ? "null" : all.find((o) => o.addr === a)?.name ?? `@${a}`);
        const copying = st.algorithm === "copying";
        const fromActive = !copying || st.base === 0;
        const markers: Record<number, string> = {};
        if (st.scan !== undefined) markers[st.scan] = "◀ scan";
        if (copying && st.toSpace) markers[st.top] = (markers[st.top] ? markers[st.top] + " " : "") + "◀ free";
        if (st.cursor !== undefined) markers[st.cursor] = "◀ here";
        const freeTotal = st.free.reduce((n, c) => n + c.size, 0);
        const largest = Math.max(0, ...st.free.map((c) => c.size));
        return (
          <div className="space-y-3">
            <div className="flex flex-wrap items-baseline gap-x-3 text-[12.5px]">
              <strong>{ALGO_LABEL[st.algorithm]}</strong>
              <span className="text-muted">{PHASE[st.phase]}</span>
              <span className="ml-auto flex flex-wrap gap-2 text-[10.5px]">
                {(Object.keys(COLOR) as Color[]).map((k) => (
                  <span key={k} className="inline-flex items-center gap-1">
                    <span className="inline-block h-3 w-3 rounded-sm border border-border" style={COLOR[k].style} /> {k === "white" ? "white: not proved reachable" : k === "grey" ? "grey: found, fields not scanned" : "black: found and scanned"}
                  </span>
                ))}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5 text-[11.5px]">
              <span className="text-xs font-semibold text-muted">Roots</span>
              {st.roots.length === 0 && <span className="text-subtle">none</span>}
              {st.roots.map((r) => (
                <span
                  key={r.name}
                  className={cn("rounded border px-1.5 py-0.5 font-mono", focus.includes(`root-${r.name}`) && "ring-2 ring-accent")}
                  style={{ borderColor: `color-mix(in oklch, var(${r.kind === "thread" ? "--c-thread" : r.kind === "local" ? "--c-stack" : "--c-meta"}) 60%, transparent)` }}
                >
                  {r.kind} {r.name} = @{r.addr ?? "null"} <span className="text-subtle">({nameAt(r.addr)})</span>
                </span>
              ))}
            </div>

            <Space
              title={copying ? `From-space (words 0–${st.heapSize - 1})${fromActive ? "" : ": discarded, all free"}` : `Heap (words 0–${st.heapSize - 1})`}
              list={fromActive ? blocks(st.objects, st.free, 0, st.heapSize, copying) : [{ kind: "free", addr: 0, size: st.heapSize, listed: false }]}
              focus={focus}
              nameAt={nameAt}
              level={level}
              marker={!copying ? markers : undefined}
            />
            {copying && (
              <Space
                title={`To-space (words ${st.heapSize}–${2 * st.heapSize - 1})${st.base === st.heapSize ? ": now the active space" : ""}`}
                list={blocks(st.toSpace ?? (st.base === st.heapSize ? st.objects : []), st.base === st.heapSize ? st.free : [], st.heapSize, st.heapSize, false)}
                focus={focus}
                nameAt={nameAt}
                level={level}
                marker={markers}
              />
            )}

            <div className="grid gap-2 text-[11.5px] sm:grid-cols-2">
              <div className="rounded border border-border px-2 py-1">
                <span className="font-semibold text-muted">{copying ? "Grey copies (between scan and free): " : "Mark stack (grey, top on the right): "}</span>
                <span className="font-mono">{st.worklist.length ? st.worklist.join(" · ") : "empty"}</span>
              </div>
              <div className="rounded border border-border px-2 py-1">
                <span className="font-semibold text-muted">{st.algorithm === "mark-sweep" ? "Free list: " : "Free: "}</span>
                <span className="font-mono">{st.free.length ? st.free.map((c) => `@${c.addr}+${c.size}`).join("  ") : "none"}</span>
                <span className="text-subtle"> ({freeTotal} words, largest {largest})</span>
              </div>
            </div>
            {st.log.length > 0 && (
              <div className="font-mono text-[11.5px]">
                {st.log.map((l) => (
                  <div key={l} className={l.endsWith("failed") ? "text-danger" : "text-tip"}>{l}</div>
                ))}
              </div>
            )}
            {level === "advanced" && (
              <p className="text-[11px] text-subtle">Advanced view: each object shows the addresses stored in its reference fields (and its forwarding address while it has one). Watch them change during &quot;adjust pointers&quot; and while copies are scanned.</p>
            )}
          </div>
        );
      }}
    />
  );
}
