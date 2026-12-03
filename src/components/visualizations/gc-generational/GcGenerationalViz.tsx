"use client";

import { useMemo, useState } from "react";
import { InputError } from "@/lib/sim/types";
import { PRESETS, desiredSurvivor, meta, parseOps, run, type GcObj, type GenState, type Space } from "@/lib/sim/gc-generational";
import { OpsInput, VizShell, type VizLevel } from "../engine/VizShell";
import { cn } from "@/lib/utils";

const SPACE_NAME: Record<Space, string> = { eden: "Eden", s0: "S0", s1: "S1", old: "Old generation" };

function Cell({ o, st, focus, level }: { o?: GcObj; st: GenState; focus: string[]; level: VizLevel }) {
  if (!o) return <div className="h-7 w-7 rounded border border-dashed border-border" aria-hidden />;
  const dead = st.garbage.includes(o.id);
  const dirty = st.dirty.includes(o.id);
  const long = o.group !== "tmp";
  const title = `${long ? o.group : "short-lived"} #${o.id}, age ${o.age}${dead ? ", garbage" : ", reachable"}${dirty ? ", card dirty" : ""}`;
  return (
    <div
      title={title}
      aria-label={title}
      className={cn(
        "relative flex h-7 w-7 items-center justify-center rounded border font-mono text-[10px] leading-none",
        dead && "opacity-40 [background-image:repeating-linear-gradient(45deg,transparent,transparent_3px,var(--c-garbage)_3px,var(--c-garbage)_4px)]",
        focus.includes(`obj-${o.id}`) && "ring-2 ring-accent",
      )}
      style={{
        borderColor: long ? "var(--c-heap)" : "color-mix(in oklch, var(--c-heap) 40%, transparent)",
        background: dead ? undefined : long ? "color-mix(in oklch, var(--c-heap) 30%, transparent)" : "color-mix(in oklch, var(--c-heap) 10%, transparent)",
      }}
    >
      <span>{long ? o.group.slice(0, 2) : ""}</span>
      {(o.space === "s0" || o.space === "s1" || level === "advanced") && o.space !== "old" && (
        <span className="absolute -right-1 -top-1 rounded bg-surface px-0.5 text-[8.5px] text-muted">{o.age}</span>
      )}
      {dirty && <span className="absolute -left-1 -top-1 h-2 w-2 rounded-full" style={{ background: "var(--c-lock)" }} aria-hidden />}
    </div>
  );
}

function SpaceBox({ sp, st, focus, level, label }: { sp: Space; st: GenState; focus: string[]; level: VizLevel; label: string }) {
  const objs = st.objects.filter((o) => o.space === sp);
  const cap = sp === "eden" ? st.cfg.eden : sp === "old" ? st.cfg.old : st.cfg.survivor;
  return (
    <div className={cn("rounded-lg border border-border p-2", focus.includes(sp) && "ring-2 ring-accent")}>
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-2 text-[11px]">
        <span className="font-semibold">{label}</span>
        <span className="text-muted">
          {objs.length}/{cap}
        </span>
      </div>
      <div className="flex flex-wrap gap-1">
        {Array.from({ length: cap }, (_, i) => (
          <Cell key={objs[i] ? `o-${objs[i]!.id}` : `e-${sp}-${i}`} o={objs[i]} st={st} focus={focus} level={level} />
        ))}
      </div>
    </div>
  );
}

export default function GcGenerationalViz({ codeHtml, preset }: { codeHtml?: string; preset?: string }) {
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
      fidelityNote={meta.fidelityNote}
      steps={steps}
      codeHtml={codeHtml}
      codeTitle="TenuringFixture.java (one of the three real Serial-GC runs the simulation is tested against)"
      input={
        <OpsInput
          presets={PRESETS}
          value={src}
          onRun={setSrc}
          error={error}
          help={
            <>
              One operation per line: <code>new 20 short</code> (garbage at once), <code>new 3 long as shelf</code> (kept by a variable), <code>drop shelf</code>,{" "}
              <code>link shelf -&gt; cart</code> (an object of shelf references cart&apos;s objects), <code>threshold 3</code> (MaxTenuringThreshold, 0–16), <code>minor gc</code>,{" "}
              <code>full gc</code>. Optional first line: <code>heap eden=32 survivor=4 old=48</code>. A young GC also runs by itself whenever eden is full.
            </>
          }
        />
      }
      render={(step, level) => {
        const st = step.state;
        const focus = step.focus ?? [];
        const toSp = st.from === "s0" ? "s1" : "s0";
        return (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px]">
              <span className={cn(focus.includes("threshold") && "rounded bg-accent-soft px-1")}>
                tenuring threshold: <strong>{st.threshold}</strong> <span className="text-muted">(max {st.maxThreshold})</span>
              </span>
              <span>
                young GCs: <strong>{st.youngCount}</strong> · full GCs: <strong>{st.fullCount}</strong>
              </span>
              {st.phase && <span className="font-semibold text-warn">application paused: {st.phase}</span>}
              {st.oom && <span className="font-semibold text-danger">OutOfMemoryError</span>}
            </div>
            <div className={cn("flex flex-wrap gap-1.5 text-[11px]", focus.includes("roots") && "rounded ring-2 ring-accent")}>
              <span className="text-muted">Roots:</span>
              {st.roots.length === 0 && <span className="text-subtle">none</span>}
              {st.roots.map((r) => (
                <span key={r.name} className="rounded border px-1.5 font-mono" style={{ borderColor: "var(--c-stack)", color: "var(--c-stack)" }}>
                  {r.name} → {r.ids.length} object{r.ids.length === 1 ? "" : "s"}
                </span>
              ))}
            </div>
            <div className="grid gap-2 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
              <div className="space-y-2">
                <div className="text-xs font-semibold text-muted">Young generation</div>
                <SpaceBox sp="eden" st={st} focus={focus} level={level} label="Eden (new objects)" />
                <div className="grid grid-cols-2 gap-2">
                  <SpaceBox sp={st.from} st={st} focus={focus} level={level} label={`${st.from.toUpperCase()} (from: survivors)`} />
                  <SpaceBox sp={toSp} st={st} focus={focus} level={level} label={`${toSp.toUpperCase()} (to: empty)`} />
                </div>
              </div>
              <div className="space-y-2">
                <div className="text-xs font-semibold text-muted">Old generation</div>
                <SpaceBox sp="old" st={st} focus={focus} level={level} label="Old (tenured)" />
              </div>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10.5px] text-muted">
              <span>■ strong color = long-lived (letters = variable), pale = short-lived</span>
              <span>hatched = garbage, not yet collected</span>
              <span>small number = GC age (mark word)</span>
              <span>
                <span className="inline-block h-2 w-2 rounded-full align-middle" style={{ background: "var(--c-lock)" }} /> red dot = dirty card (old → young reference)
              </span>
            </div>
            {level === "advanced" && (
              <div className="rounded-md bg-surface-2/60 p-2 font-mono text-[11px]">
                <div>
                  desired survivor size = {st.cfg.survivor} × TargetSurvivorRatio 50% = {desiredSurvivor(st.cfg.survivor)} slots · average promoted per young GC ≈ {st.avgPromoted.toFixed(1)}
                </div>
                <div>
                  age table ({st.from.toUpperCase()}):{" "}
                  {Array.from(new Set(st.objects.filter((o) => o.space === st.from).map((o) => o.age)))
                    .sort((a, b) => a - b)
                    .map((a) => `age ${a}: ${st.objects.filter((o) => o.space === st.from && o.age === a).length}`)
                    .join(", ") || "empty"}
                </div>
              </div>
            )}
            <details className="text-xs" open={level === "advanced"}>
              <summary className="cursor-pointer text-muted">Simulated GC log ({st.log.length} lines; a model of -Xlog:gc+age, counted in slots, not bytes)</summary>
              <pre className="mt-1 max-h-48 overflow-auto rounded bg-surface-2/60 p-2 font-mono text-[11px]">{st.log.join("\n") || "(no GC yet)"}</pre>
            </details>
          </div>
        );
      }}
    />
  );
}
