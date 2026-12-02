"use client";

import { useMemo, useState } from "react";
import { DEFAULTS, PRESETS, meta, run, type IocState, type Options } from "@/lib/sim/ioc";
import { VizShell } from "../engine/VizShell";
import { cn } from "@/lib/utils";

const TOGGLES: { key: keyof Options; label: string }[] = [
  { key: "primary", label: "@Primary on StandardPrice" },
  { key: "discount", label: "DiscountPrice bean exists" },
  { key: "lazyReports", label: "ReportGenerator is @Lazy" },
  { key: "cycle", label: "BookRepository needs BookController (cycle)" },
  { key: "noPrices", label: "No PriceCalculator beans at all" },
];

const STATUS: Record<IocState["defs"][number]["status"], string> = {
  defined: "border-dashed border-border-strong text-subtle",
  "in creation": "border-warn bg-[color-mix(in_oklch,var(--warn)_10%,transparent)]",
  created: "border-tip bg-[color-mix(in_oklch,var(--tip)_10%,transparent)]",
  destroyed: "border-border text-subtle line-through",
};

export default function IocViz({ codeHtml, preset }: { codeHtml?: string; preset?: string }) {
  const [opts, setOpts] = useState<Options>(PRESETS.find((p) => p.name === preset)?.options ?? DEFAULTS);
  const steps = useMemo(() => run(opts), [opts]);

  return (
    <VizShell
      title={meta.title}
      fidelity={meta.fidelity}
      implLabel={meta.implLabel}
      fidelityNote={meta.fidelityNote}
      steps={steps}
      codeHtml={codeHtml}
      codeTitle="AbstractApplicationContext.refresh(), Spring Framework 7.1.0 (real source)"
      input={
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="ioc-preset" className="text-xs font-medium text-muted">
              Try a preset
            </label>
            <select
              id="ioc-preset"
              className="rounded-md border border-border bg-surface px-2 py-1 text-sm"
              value={PRESETS.find((p) => JSON.stringify(p.options) === JSON.stringify(opts))?.name ?? ""}
              onChange={(e) => setOpts(PRESETS.find((p) => p.name === e.target.value)?.options ?? DEFAULTS)}
            >
              {!PRESETS.some((p) => JSON.stringify(p.options) === JSON.stringify(opts)) && <option value="">Custom</option>}
              {PRESETS.map((p) => (
                <option key={p.name}>{p.name}</option>
              ))}
            </select>
          </div>
          <fieldset className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
            <legend className="sr-only">Application configuration</legend>
            {TOGGLES.map((t) => (
              <label key={t.key} className="inline-flex items-center gap-1.5">
                <input type="checkbox" checked={opts[t.key]} onChange={(e) => setOpts({ ...opts, [t.key]: e.target.checked })} />
                {t.label}
              </label>
            ))}
          </fieldset>
        </div>
      }
      render={(step, level) => <IocView st={step.state} level={level} focus={step.focus ?? []} />}
    />
  );
}

function IocView({ st, level, focus }: { st: IocState; level: string; focus: string[] }) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 text-xs">
        <span className="rounded-full bg-surface-2 px-2 py-0.5 font-mono">phase: {st.phase}</span>
        {st.bppReady && <span className="rounded-full bg-surface-2 px-2 py-0.5 font-mono">BeanPostProcessors registered</span>}
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {st.defs.map((d) => (
          <div key={d.name} className={cn("rounded-lg border-2 p-2.5", STATUS[d.status], focus.includes(`bean-${d.name}`) && "ring-2 ring-accent")}>
            <div className="text-[10.5px] text-subtle">{d.stereotype}</div>
            <div className="font-mono text-[13px] font-semibold text-fg">{d.cls}</div>
            <div className="mt-0.5 text-[11px] text-muted">{d.deps.length ? `needs ${d.deps.join(", ")}` : "no dependencies"}</div>
            <div className="mt-1 flex items-center justify-between font-mono text-[11px]">
              <span>{d.status}</span>
              {d.instance && level === "advanced" && <span className="text-subtle">instance #{d.instance}</span>}
            </div>
          </div>
        ))}
      </div>
      {st.creating.length > 0 && (
        <div className="text-xs">
          <span className="font-semibold">Currently in creation (stack): </span>
          <span className="font-mono">{st.creating.join(" → ")}</span>
        </div>
      )}
      <div className="text-xs">
        <span className="font-semibold">Singleton cache: </span>
        <span className="font-mono">{st.singletons.length ? st.singletons.join(", ") : "empty"}</span>
      </div>
      {st.error && (
        <div role="alert" className="rounded-lg border border-danger/40 p-2.5 font-mono text-[12px] text-danger">
          {st.error.type}
          <br />
          caused by {st.error.root}: {st.error.message}
        </div>
      )}
      <details className="text-xs" open={level === "advanced"}>
        <summary className="cursor-pointer text-muted">Callback log (same format as the real Spring run)</summary>
        <pre className="mt-1 max-h-48 overflow-auto rounded bg-surface-2/60 p-2 font-mono text-[11.5px]">{st.log.join("\n")}</pre>
      </details>
    </div>
  );
}
