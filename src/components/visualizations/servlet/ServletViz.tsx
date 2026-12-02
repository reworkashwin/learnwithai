"use client";

import { useMemo, useState } from "react";
import { InputError } from "@/lib/sim/types";
import { PRESETS, meta, parseOps, run, type ServletState } from "@/lib/sim/servlet";
import { OpsInput, VizShell } from "../engine/VizShell";
import { cn } from "@/lib/utils";

const PHASE_STYLE: Record<ServletState["servlets"][number]["phase"], string> = {
  "not loaded": "border-dashed border-border-strong text-subtle",
  instantiated: "border-warn text-warn",
  initialized: "border-tip text-tip",
  destroyed: "border-border text-subtle line-through",
};

export default function ServletViz({ codeHtml, preset }: { codeHtml?: string; preset?: string }) {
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
      codeTitle="HttpServlet.service(), Apache Tomcat 11.0.29 (real source)"
      input={
        <OpsInput
          presets={PRESETS}
          value={src}
          onRun={setSrc}
          error={error}
          help={<>Lines: <code>start</code>, <code>GET /books</code> (also POST, PUT, DELETE, PATCH; or <code>/health</code>), <code>stop</code>, and <code>load-on-startup books</code> before start.</>}
        />
      }
      render={(step, level) => {
        const st = step.state;
        return (
          <div className="space-y-3">
            <div className={cn("rounded-xl border-2 p-3", st.container === "running" ? "border-tip/50" : "border-border")}>
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-semibold">Tomcat (web container)</span>
                <span className={cn("rounded-full px-2 py-0.5 font-mono", st.container === "running" ? "bg-[color-mix(in_oklch,var(--tip)_18%,transparent)] text-tip" : "bg-surface-2 text-subtle")}>{st.container}</span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {st.servlets.map((sv) => (
                  <div key={sv.name} className={cn("rounded-lg border-2 p-2.5", PHASE_STYLE[sv.phase], (step.focus ?? []).includes(`servlet-${sv.name}`) && "ring-2 ring-accent")}>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[13px] font-semibold text-fg">{sv.className}</span>
                      <span className="font-mono text-[11px]">{sv.phase}</span>
                    </div>
                    <div className="mt-1 font-mono text-[11.5px] text-muted">
                      {sv.mapping} · load-on-startup {sv.loadOnStartup < 0 ? "none (lazy)" : sv.loadOnStartup}
                    </div>
                    <div className="mt-1.5 grid grid-cols-3 gap-1 text-center font-mono text-[11px]">
                      <span className="rounded bg-surface-2 py-0.5">instances {sv.instances}</span>
                      <span className="rounded bg-surface-2 py-0.5">init {sv.inits}×</span>
                      <span className="rounded bg-surface-2 py-0.5">service {sv.services}×</span>
                    </div>
                  </div>
                ))}
              </div>
              {level === "advanced" && (
                <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                  <span className="text-subtle">worker thread pool:</span>
                  {st.workers.map((w) => (
                    <span key={w.name} className={cn("rounded px-1.5 py-0.5 font-mono", w.busy ? "bg-accent-soft text-fg" : "bg-surface-2 text-subtle")}>
                      {w.name}
                      {w.busy ? ` · ${w.busy}` : " · idle"}
                    </span>
                  ))}
                </div>
              )}
            </div>
            {st.request && (
              <div className="font-mono text-[12.5px]">
                Request: <strong>{st.request.method} {st.request.path}</strong> on thread {st.request.thread}
                {st.request.status ? ` → ${st.request.status}` : ""}
              </div>
            )}
            <details className="text-xs" open={level === "advanced"}>
              <summary className="cursor-pointer text-muted">Event log ({st.log.length} lines, same format as the real Tomcat run)</summary>
              <pre className="mt-1 max-h-48 overflow-auto rounded bg-surface-2/60 p-2 font-mono text-[11.5px]">{st.log.join("\n")}</pre>
            </details>
          </div>
        );
      }}
    />
  );
}
