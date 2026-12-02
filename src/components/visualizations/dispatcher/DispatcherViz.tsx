"use client";

import { useMemo, useState } from "react";
import { PRESETS, meta, run, type MvcState, type Stage } from "@/lib/sim/dispatcher";
import { VizShell } from "../engine/VizShell";
import { cn } from "@/lib/utils";

const PIPELINE: { stage: Stage; label: string; who: string }[] = [
  { stage: "client", label: "Client", who: "browser / app" },
  { stage: "tomcat", label: "Tomcat", who: "connector + worker thread" },
  { stage: "filter", label: "Filter", who: "jakarta.servlet.Filter" },
  { stage: "dispatcher", label: "DispatcherServlet", who: "front controller" },
  { stage: "mapping", label: "HandlerMapping", who: "finds the @GetMapping" },
  { stage: "interceptor", label: "Interceptor", who: "preHandle / postHandle / afterCompletion" },
  { stage: "adapter", label: "HandlerAdapter", who: "arguments, invoke, return value" },
  { stage: "controller", label: "BookController", who: "your code" },
  { stage: "converter", label: "MessageConverter", who: "object → JSON" },
  { stage: "resolver", label: "ExceptionResolver", who: "@ExceptionHandler / defaults" },
];

export default function DispatcherViz({ codeHtml, preset }: { codeHtml?: string; preset?: string }) {
  const [path, setPath] = useState(PRESETS.find((p) => p.name === preset)?.path ?? PRESETS[0]!.path);
  const [draft, setDraft] = useState(path);
  const steps = useMemo(() => run(path), [path]);

  return (
    <VizShell
      title={meta.title}
      fidelity={meta.fidelity}
      implLabel={meta.implLabel}
      fidelityNote={meta.fidelityNote}
      steps={steps}
      codeHtml={codeHtml}
      codeTitle="DispatcherServlet.doDispatch(), Spring Framework 7.1.0 (real source)"
      input={
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="mvc-preset" className="text-xs font-medium text-muted">
            Request
          </label>
          <select
            id="mvc-preset"
            className="rounded-md border border-border bg-surface px-2 py-1 text-sm"
            value={PRESETS.find((p) => p.path === path)?.name ?? ""}
            onChange={(e) => {
              const p = PRESETS.find((x) => x.name === e.target.value);
              if (p) (setPath(p.path), setDraft(p.path));
            }}
          >
            {!PRESETS.some((p) => p.path === path) && <option value="">GET {path}</option>}
            {PRESETS.map((p) => (
              <option key={p.name}>{p.name}</option>
            ))}
          </select>
          <form
            className="flex items-center gap-1"
            onSubmit={(e) => {
              e.preventDefault();
              if (/^\/[\w./-]*$/.test(draft)) setPath(draft);
            }}
          >
            <span className="font-mono text-xs text-subtle">GET</span>
            <input value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Request path" className="w-40 rounded border border-border bg-surface-2/50 px-2 py-0.5 font-mono text-sm" />
            <button className="rounded bg-accent px-2 py-0.5 text-xs font-medium text-accent-fg">Send</button>
          </form>
        </div>
      }
      render={(step, level) => <MvcView st={step.state} level={level} />}
    />
  );
}

function MvcView({ st, level }: { st: MvcState; level: string }) {
  return (
    <div className="space-y-3">
      <ol className="grid grid-cols-2 gap-1.5 sm:grid-cols-5" aria-label="Request pipeline">
        {PIPELINE.map((p) => {
          const active = st.active === p.stage;
          const visited = st.visited.includes(p.stage);
          return (
            <li
              key={p.stage}
              className={cn(
                "rounded-lg border p-2 text-center transition-colors",
                active ? "border-accent bg-accent-soft ring-2 ring-accent/40" : visited ? "border-tip/50" : "border-dashed border-border text-subtle",
              )}
            >
              <div className={cn("text-[12.5px] font-semibold", p.stage === "controller" && "text-accent")}>{p.label}</div>
              <div className="text-[10.5px] leading-tight text-subtle">{p.who}</div>
            </li>
          );
        })}
      </ol>
      <div className="grid gap-2 text-[12.5px] sm:grid-cols-2">
        <div className="rounded-lg border border-border p-2.5 font-mono">
          <div className="font-sans text-xs font-semibold text-muted">Request</div>
          GET {st.request.path}
          {st.handler && <div className="mt-1 text-muted">handler: {st.handler}</div>}
          {st.pathVars && <div className="text-muted">path variables: id = "{st.pathVars.id}"</div>}
          {st.exception && <div className="mt-1 text-danger">exception: {st.exception}</div>}
        </div>
        <div className="rounded-lg border border-border p-2.5 font-mono">
          <div className="font-sans text-xs font-semibold text-muted">Response</div>
          {st.response.status ? (
            <>
              <div>status {st.response.status}</div>
              <div className="text-muted">{st.response.contentType}</div>
              <div className="break-all">{st.response.body}</div>
            </>
          ) : (
            <span className="text-subtle">not written yet</span>
          )}
        </div>
      </div>
      <details className="text-xs" open={level === "advanced"}>
        <summary className="cursor-pointer text-muted">Call log (same format as the real Spring MVC run)</summary>
        <pre className="mt-1 max-h-48 overflow-auto rounded bg-surface-2/60 p-2 font-mono text-[11.5px]">{st.log.join("\n")}</pre>
      </details>
    </div>
  );
}
