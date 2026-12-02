"use client";

import { useMemo, useState } from "react";
import { InputError } from "@/lib/sim/types";
import { FIXTURE_LINES, PRESETS, meta, parseOps, run, type FieldState, type ObjState, type StackValue } from "@/lib/sim/object-creation";
import { OpsInput, VizShell } from "../engine/VizShell";
import { cn } from "@/lib/utils";

const ORIGIN: Record<FieldState["origin"], { label: string; cls: string }> = {
  raw: { label: "raw memory", cls: "text-subtle" },
  default: { label: "default", cls: "text-warn" },
  initializer: { label: "initializer", cls: "text-accent" },
  constructor: { label: "constructor", cls: "text-tip" },
};

const fmt = (f: FieldState) => (f.value === undefined ? "?" : f.value === null ? "null" : typeof f.value === "string" ? `"${f.value}"` : String(f.value));
const stackText = (s: StackValue) => (s.kind === "ref" ? `●→ #${s.obj}${s.uninit ? " (uninitialized)" : ""}` : s.kind === "str" ? `"${s.v}"` : String(s.v));

function ObjectCard({ o, focus, level }: { o: ObjState; focus: string[]; level: string }) {
  return (
    <div
      className={cn("overflow-hidden rounded-lg border", focus.includes(`obj-${o.id}`) && "ring-2 ring-accent")}
      style={{ borderColor: "color-mix(in oklch, var(--c-heap) 55%, transparent)" }}
    >
      <div className="flex items-center gap-2 px-3 py-1 font-mono text-xs font-semibold" style={{ background: "color-mix(in oklch, var(--c-heap) 16%, transparent)" }}>
        <span className="rounded bg-surface px-1 text-[10.5px]">#{o.id}</span>
        <span>{o.cls}</span>
        <span className={cn("ml-auto font-sans text-[10px] uppercase", o.initialized ? "text-tip" : "text-warn")}>{o.initialized ? "constructed" : "under construction"}</span>
      </div>
      {level === "advanced" && (
        <div className="border-b border-border px-3 py-1 font-mono text-[11px] text-muted">
          <div>
            mark word: <span className="text-fg">{o.header?.mark ?? "not written yet"}</span>
          </div>
          <div>
            class pointer: <span className="text-fg">{o.header?.klass ?? "not written yet"}</span>
          </div>
          <div className="text-[10px] text-subtle">header (HotSpot 21; layout in the next lesson)</div>
        </div>
      )}
      <div className="divide-y divide-border">
        {o.fields.map((f) => (
          <div key={f.name} className={cn("flex items-baseline gap-2 px-3 py-1 font-mono text-[12px]", focus.includes(`field-${f.name}`) && "bg-accent-soft")}>
            <span className="text-subtle">{f.owner}.</span>
            <span>{f.name}</span>
            <strong className="text-fg">= {fmt(f)}</strong>
            <span className={cn("ml-auto font-sans text-[10.5px]", ORIGIN[f.origin].cls)}>{ORIGIN[f.origin].label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ObjectCreationViz({ codeHtml, preset }: { codeHtml?: string; preset?: string }) {
  const [src, setSrc] = useState(PRESETS.find((p) => p.name === preset)?.ops ?? PRESETS[1]!.ops);
  const { steps, error, inFixture } = useMemo(() => {
    try {
      const ops = parseOps(src);
      return { steps: run(ops), error: null, inFixture: ops.every((o) => o.text in FIXTURE_LINES) };
    } catch (e) {
      return { steps: run(parseOps(PRESETS[1]!.ops)), error: e instanceof InputError ? e.message : String(e), inFixture: true };
    }
  }, [src]);

  return (
    <VizShell
      title={meta.title}
      fidelity={meta.fidelity}
      implLabel={meta.implLabel}
      fidelityNote={meta.fidelityNote}
      steps={steps}
      codeHtml={codeHtml}
      codeTitle="CreationFixture.java (the real program the simulation is checked against)"
      input={
        <OpsInput
          presets={PRESETS}
          value={src}
          onRun={setSrc}
          error={error}
          help={
            <>
              One <code>new</code> per line, run in order inside <code>main</code>: <code>new Item()</code>, <code>new Book(&quot;Dune&quot;)</code>, <code>new Ebook(&quot;Emma&quot;)</code>,{" "}
              <code>new Ebook(&quot;Dune&quot;, 5)</code>. Titles: letters, digits and spaces; sizes 0–32767. Classes: Item, Book extends Item, Ebook extends Book.
            </>
          }
        />
      }
      render={(step, level) => {
        const st = step.state;
        const focus = step.focus ?? [];
        return (
          <div className="space-y-3">
            {st.op && (
              <div className="flex flex-wrap items-baseline gap-x-3 font-mono text-[12.5px]">
                <span>
                  main runs: <strong>{st.op}</strong>
                </span>
                {st.instr && <span className="text-muted">instruction: {st.instr}</span>}
              </div>
            )}
            <div className="flex flex-wrap gap-1.5 text-[11px]">
              {st.classes.map((c) => (
                <span
                  key={c.name}
                  className={cn("rounded border px-1.5 py-0.5 font-mono", c.initialized ? "border-tip text-tip" : "border-dashed border-border-strong text-subtle", focus.includes(`class-${c.name}`) && "ring-2 ring-accent")}
                >
                  {c.name}
                  {c.superName ? ` extends ${c.superName}` : ""}: {c.initialized ? "initialized" : "not initialized"}
                </span>
              ))}
            </div>
            <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
              <div className="space-y-2">
                <div className="text-xs font-semibold text-muted">Thread main: frames (newest on top)</div>
                {[...st.frames].reverse().map((f, ri) => {
                  const i = st.frames.length - 1 - ri;
                  return (
                    <div
                      key={`${f.method}-${i}`}
                      className={cn("overflow-hidden rounded-lg border", ri === 0 && "ring-2 ring-accent/40", focus.includes(`frame-${i}`) && "ring-2 ring-accent")}
                      style={{ borderColor: "color-mix(in oklch, var(--c-stack) 45%, transparent)" }}
                    >
                      <div className="flex justify-between px-3 py-1 font-mono text-xs font-semibold" style={{ background: "color-mix(in oklch, var(--c-stack) 14%, transparent)", color: "var(--c-stack)" }}>
                        <span>{f.method}</span>
                        <span className="font-sans text-[10px] font-normal text-muted">{f.doing}</span>
                      </div>
                      <div className="px-3 py-1 font-mono text-[11.5px]">
                        {f.params.map((p) => (
                          <span key={p.name} className="mr-3">
                            {p.name} = {p.value}
                            {p.name === "this" && level === "advanced" && <span className="text-subtle"> ({f.thisInit ? f.cls : "uninitializedThis"})</span>}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
                <div className="overflow-hidden rounded-lg border" style={{ borderColor: "color-mix(in oklch, var(--c-stack) 45%, transparent)" }}>
                  <div className="px-3 py-1 font-mono text-xs font-semibold" style={{ background: "color-mix(in oklch, var(--c-stack) 14%, transparent)", color: "var(--c-stack)" }}>
                    main
                  </div>
                  <div className={cn("px-3 py-1.5 font-mono text-[11.5px]", focus.includes("stack") && "bg-accent-soft")}>
                    operand stack (top on the right): {st.stack.length ? st.stack.map(stackText).join("  ·  ") : <span className="text-subtle">empty</span>}
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-x-3 text-xs">
                  <span className="font-semibold text-muted">Heap</span>
                  {(Object.keys(ORIGIN) as FieldState["origin"][]).map((k) => (
                    <span key={k} className={cn("text-[10.5px]", ORIGIN[k].cls)}>■ {ORIGIN[k].label}</span>
                  ))}
                </div>
                {st.heap.length === 0 && <div className="rounded-lg border border-dashed border-border p-3 text-xs text-subtle">No objects of this program yet.</div>}
                {[...st.heap].reverse().map((o) => (
                  <ObjectCard key={o.id} o={o} focus={focus} level={level} />
                ))}
              </div>
            </div>
            <details className="text-xs" open={level === "advanced"}>
              <summary className="cursor-pointer text-muted">Printed output so far ({st.log.length} lines):{" "}
                {inFixture
                  ? "every operation here is one the fixture runs, and each prints the same lines as in the real JDK 21 run (static initializers print wherever a class is first used)"
                  : "simulated (the real fixture runs only the preset operations; the simulation's rules are tested against it)"}
              </summary>
              <pre className="mt-1 max-h-56 overflow-auto rounded bg-surface-2/60 p-2 font-mono text-[11.5px]">{st.log.join("\n")}</pre>
            </details>
          </div>
        );
      }}
    />
  );
}
