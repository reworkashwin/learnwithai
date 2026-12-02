"use client";

import { useMemo, useState } from "react";
import { InputError } from "@/lib/sim/types";
import { PRESETS, meta, parseProgram, programText, run } from "@/lib/sim/jvm-memory";
import { MemoryDiagram } from "@/components/lessons/MemoryDiagram";
import { OpsInput, VizShell } from "../engine/VizShell";
import { plainCodeHtml } from "../engine/plainCode";

export default function JvmMemoryViz({ preset }: { preset?: string }) {
  const [src, setSrc] = useState(PRESETS.find((p) => p.name === preset)?.src ?? PRESETS[0]!.src);
  const { steps, error, code } = useMemo(() => {
    try {
      const lines = parseProgram(src);
      return { steps: run(lines), error: null, code: plainCodeHtml(programText(lines)) };
    } catch (e) {
      const lines = parseProgram(PRESETS[0]!.src);
      return { steps: run(lines), error: e instanceof InputError ? e.message : String(e), code: plainCodeHtml(programText(lines)) };
    }
  }, [src]);

  return (
    <VizShell
      title={meta.title}
      fidelity={meta.fidelity}
      fidelityNote={meta.fidelityNote}
      steps={steps}
      codeHtml={code}
      codeTitle="Your program (main) and the helper methods it can call"
      input={
        <OpsInput
          presets={PRESETS.map((p) => ({ name: p.name, ops: p.src }))}
          value={src}
          onRun={setSrc}
          error={error}
          help={
            <>
              Statements for <code>main</code>, one per line: <code>int</code>/<code>Book</code>/<code>String</code> variables, <code>new Book("T", 1)</code>, <code>b.pages = …</code>, <code>==</code>,{" "}
              <code>System.out.println(…)</code>, and calls to <code>addPages(b, n)</code>, <code>replace(b)</code>, <code>bump(n)</code>, <code>copyOf(b)</code>.
            </>
          }
        />
      }
      render={(step) => (
        <div className="space-y-3">
          <MemoryDiagram frames={step.state.frames} heap={step.state.heap} caption="" fidelityNote="Ids stand in for addresses; hatched objects are unreachable (eligible for garbage collection)." />
          <div className="rounded-lg border border-border bg-surface-2/50 px-3 py-2 font-mono text-[12.5px]">
            <div className="mb-1 font-sans text-xs font-semibold text-muted">Console output</div>
            {step.state.output.length ? step.state.output.map((o, i) => <div key={i} className={o === "NullPointerException" ? "text-danger" : ""}>{o === "NullPointerException" ? 'Exception in thread "main" java.lang.NullPointerException' : o}</div>) : <span className="text-subtle">(nothing printed yet)</span>}
          </div>
        </div>
      )}
    />
  );
}
