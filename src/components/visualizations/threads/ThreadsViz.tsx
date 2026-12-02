"use client";

import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { InputError } from "@/lib/sim/types";
import { PRESETS, STATES, meta, parseOps, run, type ThreadsState, type TState } from "@/lib/sim/threads";
import { OpsInput, VizShell } from "../engine/VizShell";
import { cn } from "@/lib/utils";

const POS: Record<TState, { col: number; row: number; hint: string }> = {
  NEW: { col: 1, row: 2, hint: "created, not started" },
  RUNNABLE: { col: 2, row: 2, hint: "running or ready to run" },
  TERMINATED: { col: 3, row: 2, hint: "run() finished" },
  BLOCKED: { col: 1, row: 1, hint: "waiting to enter synchronized" },
  WAITING: { col: 2, row: 1, hint: "wait() / join() with no timeout" },
  TIMED_WAITING: { col: 3, row: 1, hint: "sleep() / wait(ms) / join(ms)" },
};
const COLORS = ["var(--c-thread)", "var(--c-heap)", "var(--deep)", "var(--note)"];

export default function ThreadsViz({ preset }: { preset?: string }) {
  const [src, setSrc] = useState(PRESETS.find((p) => p.name === preset)?.src ?? PRESETS[0]!.src);
  const { steps, error } = useMemo(() => {
    try {
      return { steps: run(parseOps(src)), error: null };
    } catch (e) {
      return { steps: run(parseOps(PRESETS[0]!.src)), error: e instanceof InputError ? e.message : String(e) };
    }
  }, [src]);

  return (
    <VizShell
      title={meta.title}
      fidelity={meta.fidelity}
      fidelityNote={meta.fidelityNote}
      steps={steps}
      input={
        <OpsInput
          presets={PRESETS.map((p) => ({ name: p.name, ops: p.src }))}
          value={src}
          onRun={setSrc}
          error={error}
          help={<>Events: <code>new t</code>, <code>start t</code>, <code>t lock L</code>, <code>t unlock L</code>, <code>t wait L</code>, <code>t notify L</code>, <code>t sleep</code>, <code>t wakes</code>, <code>a interrupt t</code>, <code>a join t</code>, <code>t end</code>.</>}
        />
      }
      render={(step, level) => <ThreadsView st={step.state} level={level} focus={step.focus ?? []} />}
    />
  );
}

function ThreadsView({ st, level, focus }: { st: ThreadsState; level: string; focus: string[] }) {
  const color = (name: string) => COLORS[st.threads.findIndex((t) => t.name === name) % COLORS.length]!;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2" role="list" aria-label="Thread states">
        {[1, 2].flatMap((row) =>
          STATES.filter((s) => POS[s].row === row)
            .sort((a, b) => POS[a].col - POS[b].col)
            .map((s) => {
              const here = st.threads.filter((t) => t.state === s);
              const lit = st.lastTransition?.to === s;
              return (
                <div
                  key={s}
                  role="listitem"
                  className={cn("min-h-[92px] rounded-lg border p-2.5 transition-colors", lit ? "border-accent bg-accent-soft" : "border-border bg-surface-2/40")}
                >
                  <div className="font-mono text-[12px] font-semibold">{s}</div>
                  <div className="text-[11px] text-subtle">{POS[s].hint}</div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {here.map((t) => (
                      <motion.span
                        key={t.name}
                        layout
                        layoutId={`thread-${t.name}`}
                        className={cn("rounded-full px-2 py-0.5 font-mono text-[11.5px] font-semibold text-white", focus.includes(`thread-${t.name}`) && "ring-2 ring-accent ring-offset-1")}
                        style={{ background: color(t.name) }}
                        title={t.reason}
                      >
                        {t.name}
                      </motion.span>
                    ))}
                  </div>
                </div>
              );
            }),
        )}
      </div>

      {st.locks.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-2">
          {st.locks.map((l) => (
            <div key={l.name} className={cn("rounded-lg border p-2.5 text-sm", focus.includes(`lock-${l.name}`) ? "border-accent" : "border-border")}>
              <div className="font-semibold">
                🔒 Monitor of <code className="font-mono">{l.name}</code>
              </div>
              <div className="mt-1 grid gap-0.5 font-mono text-[12px]">
                <span>owner: {l.owner ?? <span className="text-subtle">none (free)</span>}</span>
                <span>entry set (BLOCKED): {l.entrySet.length ? l.entrySet.join(", ") : <span className="text-subtle">empty</span>}</span>
                <span>wait set (WAITING): {l.waitSet.length ? l.waitSet.join(", ") : <span className="text-subtle">empty</span>}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {level === "advanced" && (
        <table className="w-full text-left font-mono text-[12px]">
          <thead className="text-subtle">
            <tr>
              <th className="py-1">thread</th>
              <th>getState()</th>
              <th>why</th>
              <th>holds</th>
            </tr>
          </thead>
          <tbody>
            {st.threads.map((t) => (
              <tr key={t.name} className="border-t border-border">
                <td className="py-1" style={{ color: color(t.name) }}>
                  {t.name}
                </td>
                <td>{t.state}</td>
                <td className="font-sans text-muted">{t.reason}</td>
                <td>{t.holds.join(", ") || "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {st.error && /Exception$/.test(st.error) && (
        <p role="alert" className="rounded-md border border-danger/40 px-3 py-2 font-mono text-[12.5px] text-danger">
          java.lang.{st.error}
        </p>
      )}
    </div>
  );
}
