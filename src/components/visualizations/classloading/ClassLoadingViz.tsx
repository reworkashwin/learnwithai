"use client";

import { useMemo, useState } from "react";
import { InputError } from "@/lib/sim/types";
import { PRESETS, meta, parseOps, run, type ClassState, type LoaderName, type Phase } from "@/lib/sim/classloading";
import { OpsInput, VizShell } from "../engine/VizShell";
import { cn } from "@/lib/utils";

const PHASES: Phase[] = ["not loaded", "loaded", "linked", "initializing", "initialized"];
const PHASE_STYLE: Record<Phase, string> = {
  "not loaded": "border-dashed border-border-strong text-subtle",
  loaded: "border-warn/70",
  linked: "border-accent/70",
  initializing: "border-accent ring-2 ring-accent/40",
  initialized: "border-tip",
};
const PHASE_TEXT: Record<Phase, string> = {
  "not loaded": "text-subtle",
  loaded: "text-warn",
  linked: "text-accent",
  initializing: "text-accent",
  initialized: "text-tip",
};

const LOADERS: { id: LoaderName; label: string; what: string }[] = [
  { id: "bootstrap", label: "Bootstrap loader", what: "java.base and other core modules (in the JVM itself)" },
  { id: "platform", label: "Platform loader", what: "more Java SE modules, e.g. java.sql" },
  { id: "app", label: "Application loader", what: "your class path" },
];

function ClassCard({ c, focused, level }: { c: ClassState; focused: boolean; level: string }) {
  return (
    <div className={cn("rounded-lg border-2 p-2 transition-colors", PHASE_STYLE[c.phase], focused && "ring-2 ring-accent")}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-mono text-[13px] font-semibold text-fg">{c.short}</span>
        <span className={cn("font-mono text-[11px]", PHASE_TEXT[c.phase])}>{c.phase}</span>
      </div>
      <div className="mt-0.5 text-[11px] text-muted">
        {c.superShort ? <>extends {c.superShort} · </> : null}
        {c.phase === "not loaded" ? "no Class object yet" : <>defined by {c.loader}</>}
      </div>
      {c.fields.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {c.fields.map((f) => (
            <span key={f.name} className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[11px]">
              {f.name}
              {f.constant ? <span className="text-subtle"> (const)</span> : null} ={" "}
              <strong className={f.value === undefined ? "text-subtle" : "text-fg"}>{f.value === undefined ? "—" : f.value}</strong>
            </span>
          ))}
        </div>
      )}
      {level === "advanced" && c.phase !== "not loaded" && <div className="mt-1 truncate font-mono text-[10.5px] text-subtle">source: {c.source}</div>}
    </div>
  );
}

export default function ClassLoadingViz({ codeHtml, preset }: { codeHtml?: string; preset?: string }) {
  const [src, setSrc] = useState(PRESETS.find((p) => p.name === preset)?.ops ?? PRESETS[0]!.ops);
  const { steps, error } = useMemo(() => {
    try {
      return { steps: run(parseOps(src)), error: null };
    } catch (e) {
      return { steps: run(parseOps(PRESETS[0]!.ops)), error: e instanceof InputError ? e.message : String(e) };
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
      codeTitle="PipelineFixture.java (the real program the simulation is checked against)"
      input={
        <OpsInput
          presets={PRESETS}
          value={src}
          onRun={setSrc}
          error={error}
          help={
            <>
              One operation per line, run in order inside <code>main</code>: <code>Book.class</code>, <code>new Book[3]</code>, <code>Book.MAX_PAGES</code>, <code>Book.printed</code>,{" "}
              <code>Book.reprint()</code>, <code>new Shelf()</code>, <code>Manga.stock</code>, <code>forName Magazine noinit</code>, <code>forName Magazine</code>, <code>new java.sql.Date(0)</code>.
              Classes: Book, Furniture, Shelf (extends Furniture), Comic, Manga (extends Comic), Magazine.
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
              <div className="font-mono text-[12.5px]">
                main runs: <strong>{st.op}</strong>
              </div>
            )}
            <div className="grid gap-3 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
              <div>
                <div className="mb-1 text-xs font-semibold text-muted">Class loaders (each asks its parent first)</div>
                <div className="space-y-1.5">
                  {LOADERS.map((l, idx) => (
                    <div key={l.id}>
                      <div
                        className={cn(
                          "rounded-lg border-2 px-2 py-1.5 text-[12px]",
                          st.active.includes(l.id) || focus.includes(`loader-${l.id}`) ? "border-accent bg-accent-soft" : "border-border",
                        )}
                      >
                        <div className="font-semibold">{l.label}</div>
                        <div className="text-[11px] text-muted">{l.what}</div>
                      </div>
                      {idx < LOADERS.length - 1 && <div className="pl-4 text-[11px] leading-4 text-subtle" aria-hidden>▲ parent of the one below</div>}
                    </div>
                  ))}
                </div>
                {st.delegation && <p className="mt-2 font-mono text-[11.5px] text-muted">{st.delegation}</p>}
              </div>
              <div>
                <div className="mb-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  <span className="font-semibold text-muted">Classes of the program</span>
                  {PHASES.filter((p) => p !== "initializing").map((p) => (
                    <span key={p} className={cn("font-mono text-[10.5px]", PHASE_TEXT[p])}>■ {p}</span>
                  ))}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {st.classes.map((c) => (
                    <ClassCard key={c.binary} c={c} focused={focus.includes(`class-${c.short}`)} level={level} />
                  ))}
                </div>
              </div>
            </div>
            <details className="text-xs" open={level === "advanced"}>
              <summary className="cursor-pointer text-muted">JVM log ({st.log.length} lines): a real -Xlog:class+load,class+init run, normalized (counters and addresses removed), filtered to this program's classes, plus java.sql.Date (platform loader) and its superclass java.util.Date (bootstrap)</summary>
              <pre className="mt-1 max-h-56 overflow-auto rounded bg-surface-2/60 p-2 font-mono text-[11.5px]">{st.log.join("\n")}</pre>
            </details>
          </div>
        );
      }}
    />
  );
}
