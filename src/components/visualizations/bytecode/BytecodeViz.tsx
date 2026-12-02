"use client";

import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { InputError } from "@/lib/sim/types";
import { PRESETS, meta, parseArgs, parseJavap, run, type BcState, type FrameState } from "@/lib/sim/bytecode";
import { VizShell, type VizLevel } from "../engine/VizShell";
import { cn } from "@/lib/utils";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export default function BytecodeViz({ javap, preset }: { javap?: string; preset?: string }) {
  const methods = useMemo(() => parseJavap(javap ?? ""), [javap]);
  const start = PRESETS.find((p) => p.name === preset) ?? PRESETS[0]!;
  const [method, setMethod] = useState(start.method);
  const [args, setArgs] = useState(start.args.join(", "));
  // Only a run that succeeded is ever "applied", so the steps and the code panel always show the same method.
  const [applied, setApplied] = useState<{ method: string; args: (number | bigint)[] }>({ method: start.method, args: start.args });
  const [error, setError] = useState<string | null>(null);

  const steps = useMemo(() => {
    try {
      return run(methods, applied.method, applied.args);
    } catch {
      return [];
    }
  }, [methods, applied]);

  const tryRun = (name: string, text: string) => {
    const target = methods[name];
    if (!target) return setError(`No method ${name}.`);
    try {
      const parsed = parseArgs(target, text);
      run(methods, name, parsed); // throws InputError for runs the stepper can't show
      setApplied({ method: name, args: parsed });
      setError(null);
    } catch (e) {
      setError(`${e instanceof InputError ? e.message : String(e)} Still showing ${applied.method}(${applied.args.join(", ")}).`);
    }
  };

  const m = methods[applied.method];
  const codeHtml = m
    ? `<pre class="shiki"><code>${[m.header, `  stack=${m.maxStack}, locals=${m.maxLocals}`, ...m.code.map((c) => c.line)]
        .map((l, i) => `<span class="line" data-line="${i + 1}" data-ln="${i < 2 ? "" : m.code[i - 2]!.offset}">${esc(l)}</span>`)
        .join("\n")}</code></pre>`
    : undefined;

  if (!javap || steps.length === 0) return <p className="text-danger">Missing bytecode data.</p>;

  return (
    <VizShell
      title={meta.title}
      fidelity={meta.fidelity}
      fidelityNote={meta.fidelityNote}
      steps={steps}
      codeHtml={codeHtml}
      codeTitle={`javap -c -v: ${applied.method} (real javac output)`}
      input={
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="bc-preset" className="text-xs font-medium text-muted">
              Try a preset
            </label>
            <select
              id="bc-preset"
              className="rounded-md border border-border bg-surface px-2 py-1 text-sm"
              value={PRESETS.find((p) => p.method === applied.method && p.args.join() === applied.args.join())?.name ?? ""}
              onChange={(e) => {
                const p = PRESETS.find((x) => x.name === e.target.value);
                if (p) (setMethod(p.method), setArgs(p.args.join(", ")), setApplied({ method: p.method, args: p.args }), setError(null));
              }}
            >
              {!PRESETS.some((p) => p.method === applied.method && p.args.join() === applied.args.join()) && <option value="">Your own arguments</option>}
              {PRESETS.map((p) => (
                <option key={p.name}>{p.name}</option>
              ))}
            </select>
          </div>
          <form
            className="flex flex-wrap items-center gap-2 text-sm"
            onSubmit={(e) => {
              e.preventDefault();
              tryRun(method, args);
            }}
          >
            <select value={method} onChange={(e) => setMethod(e.target.value)} aria-label="Method" className="rounded border border-border bg-surface px-2 py-0.5 font-mono text-sm">
              {Object.keys(methods)
                .filter((n) => n !== "main" && n !== "<init>" && n !== "StackMachine")
                .map((n) => (
                  <option key={n}>{n}</option>
                ))}
            </select>
            <span className="font-mono">(</span>
            <input value={args} onChange={(e) => setArgs(e.target.value)} aria-label="Arguments" className="w-28 rounded border border-border bg-surface-2/50 px-2 py-0.5 font-mono" />
            <span className="font-mono">)</span>
            <button className="rounded bg-accent px-2 py-0.5 text-xs font-medium text-accent-fg">Run</button>
          </form>
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
        </div>
      }
      render={(step, level) => <BcView st={step.state} level={level} />}
    />
  );
}

function BcView({ st, level }: { st: BcState; level: VizLevel }) {
  const frames = [...st.frames].reverse();
  return (
    <div className="space-y-3">
      {frames.length === 0 && (
        <div className="rounded-lg border border-tip/50 p-3 font-mono text-sm">
          All frames returned. Result: <strong>{st.result}</strong>
        </div>
      )}
      {frames.map((f, i) => (
        <FrameView key={st.frames.length - i} f={f} current={i === 0} level={level} />
      ))}
      {level === "advanced" && (
        <p className="text-xs text-muted">
          Instructions executed so far: {st.executed} · deepest operand stack so far: {st.peakDepth} unit{st.peakDepth === 1 ? "" : "s"}
        </p>
      )}
    </div>
  );
}

function FrameView({ f, current, level }: { f: FrameState; current: boolean; level: VizLevel }) {
  return (
    <div className={cn("rounded-xl border-2 p-3", current ? "border-[var(--c-stack)]" : "border-border opacity-70")}>
      <div className="mb-2 flex flex-wrap items-center gap-x-3 font-mono text-xs">
        <span className="font-semibold" style={{ color: "var(--c-stack)" }}>
          frame: {f.method}
        </span>
        {current ? <span className="text-accent" title="The offset of the instruction that runs next; the code panel highlights the one that just ran.">▶ running · next pc = {f.pc}</span> : <span className="text-subtle">waiting for the call at offset {f.pc} to return</span>}
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
        <div>
          <div className="mb-1 text-[11px] font-semibold text-muted">Local variables ({f.maxLocals} slot{f.maxLocals === 1 ? "" : "s"})</div>
          <div className="flex flex-wrap gap-1.5">
            {f.locals.map((l, i) => (
              <div
                key={i}
                className={cn(
                  "min-w-[64px] rounded-md border px-2 py-1 text-center font-mono",
                  l.kind === "empty" ? "border-dashed border-border text-subtle" : "border-[var(--c-stack)]",
                  l.kind === "long-2nd" && "border-dashed",
                )}
              >
                <div className="text-[10px] text-subtle">
                  slot {i}
                  {l.name && l.kind !== "long-2nd" ? ` · ${l.name}` : ""}
                </div>
                <div className="text-[13px] font-semibold">{l.kind === "long-2nd" ? <span className="text-[10.5px] font-normal text-subtle">(2nd half of long)</span> : l.value || "—"}</div>
                {level === "advanced" && l.kind !== "empty" && l.kind !== "long-2nd" && <div className="text-[10px] text-subtle">{l.kind}</div>}
              </div>
            ))}
          </div>
        </div>
        <div>
          <div className="mb-1 text-[11px] font-semibold text-muted">
            Operand stack ({f.stackUnits}/{f.maxStack} used)
          </div>
          <div className="flex min-h-[90px] flex-col-reverse gap-1 rounded-md border border-dashed border-border p-1.5">
            {f.stack.map((v, i) => (
              <motion.div
                key={`${i}-${v.value}`}
                layout
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn("rounded bg-[color-mix(in_oklch,var(--c-stack)_16%,transparent)] px-2 py-0.5 text-center font-mono text-[13px] font-semibold", v.kind === "long" && "py-2")}
              >
                {v.value}
                {i === f.stack.length - 1 && <span className="ml-1 text-[10px] font-normal text-subtle">← top</span>}
              </motion.div>
            ))}
            {f.stack.length === 0 && <div className="py-6 text-center text-[11px] text-subtle">empty</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
