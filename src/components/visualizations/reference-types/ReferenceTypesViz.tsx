"use client";

import { useMemo, useState } from "react";
import { InputError } from "@/lib/sim/types";
import { PRESETS, meta, parseOps, run, type Level, type RefState } from "@/lib/sim/reference-types";
import { OpsInput, VizShell } from "../engine/VizShell";
import { cn } from "@/lib/utils";

const LEVEL: Record<Level, { label: string; cls: string }> = {
  strong: { label: "strongly reachable", cls: "text-tip" },
  soft: { label: "softly reachable", cls: "text-accent" },
  weak: { label: "weakly reachable", cls: "text-warn" },
  phantom: { label: "phantom reachable", cls: "text-danger" },
  unreachable: { label: "unreachable", cls: "text-subtle" },
};

const CLASS = { soft: "SoftReference", weak: "WeakReference", phantom: "PhantomReference" } as const;

function RefCard({ r, focus, level }: { r: RefState; focus: string[]; level: string }) {
  const status = !r.held ? "garbage (nothing holds it)" : r.cleared ? "cleared: referent = null" : "referent → Book";
  return (
    <div
      className={cn("overflow-hidden rounded-lg border", focus.includes(`ref-${r.name}`) && "ring-2 ring-accent", !r.held && "opacity-40")}
      style={{ borderColor: "color-mix(in oklch, var(--c-heap) 55%, transparent)", backgroundImage: !r.held ? "repeating-linear-gradient(45deg, transparent 0 6px, color-mix(in oklch, var(--c-heap) 12%, transparent) 6px 8px)" : undefined }}
    >
      <div className="flex items-center gap-2 px-3 py-1 font-mono text-xs font-semibold" style={{ background: "color-mix(in oklch, var(--c-heap) 16%, transparent)" }}>
        <span>{CLASS[r.name]}</span>
        <span className="ml-auto font-sans text-[10px] font-normal text-muted">held by variable {r.name}: {r.held ? "yes" : "no"}</span>
      </div>
      <div className="px-3 py-1 font-mono text-[12px]">
        <span className={cn(r.cleared ? "text-subtle" : "text-fg")}>{r.cleared ? "- - ✕ " : "- - ▶ "}</span>
        {status}
        {r.name === "phantom" && !r.cleared && r.held && <span className="ml-2 font-sans text-[10.5px] text-muted">(get() returns null)</span>}
      </div>
      {level === "advanced" && (
        <div className="border-t border-border px-3 py-1 font-mono text-[11px] text-muted">
          Reference.java state: {r.cleared ? "inactive" : "active"}/{r.queue}
          {r.clearedAt !== undefined && <span> · cleared in GC #{r.clearedAt}</span>}
        </div>
      )}
    </div>
  );
}

export default function ReferenceTypesViz({ codeHtml, preset }: { codeHtml?: string; preset?: string }) {
  const [src, setSrc] = useState(PRESETS.find((p) => p.name === preset)?.ops ?? PRESETS[0]!.ops);
  const { steps, error } = useMemo(() => {
    try {
      return { steps: run(parseOps(src)), error: null };
    } catch (e) {
      return { steps: run(parseOps(PRESETS[0]!.ops)), error: e instanceof InputError ? e.message : String(e) };
    }
  }, [src]);
  const inFixture = PRESETS.some((p) => p.ops === src);

  return (
    <VizShell
      title={meta.title}
      fidelity={meta.fidelity}
      fidelityNote={meta.fidelityNote}
      steps={steps}
      codeHtml={codeHtml}
      codeTitle="RefTypesFixture.java (the real program the simulation is checked against)"
      input={
        <OpsInput
          presets={PRESETS}
          value={src}
          onRun={setSrc}
          error={error}
          help={
            <>
              One operation per line: <code>book = new Book(&quot;Dune&quot;)</code> (first), <code>soft = new SoftReference&lt;&gt;(book, queue)</code> (also <code>weak</code>/<code>WeakReference</code>,{" "}
              <code>phantom</code>/<code>PhantomReference</code>), <code>book = null</code>, <code>book = soft.get()</code>, <code>weak = null</code>, <code>System.gc()</code> (memory plentiful),{" "}
              <code>memory pressure</code> (the heap fills up), <code>drain queue</code>.
            </>
          }
        />
      }
      render={(step, level) => {
        const st = step.state;
        const focus = step.focus ?? [];
        return (
          <div className="space-y-3">
            <div className="flex flex-wrap items-baseline gap-x-3 font-mono text-[12.5px]">
              {st.op && (
                <span>
                  main runs: <strong>{st.op}</strong>
                </span>
              )}
              <span className="text-muted">GCs so far: {st.gcs}</span>
              {st.phase && (
                <span className={cn("font-sans text-[11px]", st.pressure ? "text-danger" : "text-muted")}>
                  {st.pressure ? "memory pressure · " : st.pressure === false ? "memory plentiful · " : ""}
                  {st.phase}
                </span>
              )}
            </div>
            <div className="grid gap-3 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
              <div className="space-y-2">
                <div className="text-xs font-semibold text-muted">main's variables (roots)</div>
                <div className="overflow-hidden rounded-lg border" style={{ borderColor: "color-mix(in oklch, var(--c-stack) 45%, transparent)" }}>
                  <div className="px-3 py-1 font-mono text-xs font-semibold" style={{ background: "color-mix(in oklch, var(--c-stack) 14%, transparent)", color: "var(--c-stack)" }}>
                    main
                  </div>
                  <div className="space-y-0.5 px-3 py-1.5 font-mono text-[12px]">
                    <div className={cn(focus.includes("var-book") && "bg-accent-soft")}>book = {st.bookVar ? "●→ Book (strong)" : "null"}</div>
                    {st.refs.map((r) => (
                      <div key={r.name}>
                        {r.name} = {r.held ? `●→ ${CLASS[r.name]}` : "null"}
                      </div>
                    ))}
                    <div className="text-subtle">queue = ●→ ReferenceQueue</div>
                  </div>
                </div>
                <div className={cn("rounded-lg border border-border p-2", focus.includes("queue") && "ring-2 ring-accent")}>
                  <div className="text-xs font-semibold text-muted">ReferenceQueue (sorted; real order unspecified)</div>
                  <div className="mt-1 font-mono text-[12px]">{st.queue.length ? st.queue.map((n) => CLASS[n as keyof typeof CLASS]).join(" · ") : <span className="text-subtle">empty</span>}</div>
                </div>
              </div>
              <div className="space-y-2">
                <div className="text-xs font-semibold text-muted">Heap</div>
                {st.book === "none" ? (
                  <div className="rounded-lg border border-dashed border-border p-3 text-xs text-subtle">No Book yet.</div>
                ) : (
                  <div
                    className={cn("overflow-hidden rounded-lg border", focus.includes("book") && "ring-2 ring-accent", st.book === "reclaimed" && "opacity-40")}
                    style={{ borderColor: "color-mix(in oklch, var(--c-heap) 55%, transparent)" }}
                  >
                    <div className="flex items-center gap-2 px-3 py-1 font-mono text-xs font-semibold" style={{ background: "color-mix(in oklch, var(--c-heap) 16%, transparent)" }}>
                      <span>Book</span>
                      <span className="font-normal">title = &quot;Dune&quot;</span>
                      <span className={cn("ml-auto font-sans text-[10.5px] uppercase", st.book === "reclaimed" ? "text-subtle" : st.level ? LEVEL[st.level].cls : "")}>
                        {st.book === "reclaimed" ? "reclaimed" : st.level ? LEVEL[st.level].label : ""}
                      </span>
                    </div>
                  </div>
                )}
                {st.refs.map((r) => (
                  <RefCard key={r.name} r={r} focus={focus} level={level} />
                ))}
              </div>
            </div>
            <details className="text-xs" open={level === "advanced"}>
              <summary className="cursor-pointer text-muted">
                Printed output so far ({st.log.length} lines):{" "}
                {inFixture ? "this preset is one of the fixture's scenarios, and each line matches the real JDK 21 run" : "simulated (the real fixture runs only the presets; the rules are tested against it)"}
              </summary>
              <pre className="mt-1 max-h-56 overflow-auto rounded bg-surface-2/60 p-2 font-mono text-[11.5px]">{st.log.join("\n")}</pre>
            </details>
          </div>
        );
      }}
    />
  );
}
