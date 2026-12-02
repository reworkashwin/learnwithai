"use client";

import { useMemo, useState } from "react";
import { motion, LayoutGroup } from "motion/react";
import { InputError } from "@/lib/sim/types";
import { PRESETS, bucketsOf, keyLabel, meta, parseOps, run, type HNode, type HState } from "@/lib/sim/hashmap";
import { OpsInput, VizShell, type VizLevel } from "../engine/VizShell";
import { cn } from "@/lib/utils";

const bin32 = (x: number) => (x >>> 0).toString(2).padStart(32, "0").replace(/(.{8})(?!$)/g, "$1 ");

export default function HashMapViz({ codeHtml, preset }: { codeHtml?: string; preset?: string }) {
  const initial = PRESETS.find((p) => p.name === preset)?.ops ?? PRESETS[0]!.ops;
  const [src, setSrc] = useState(initial);
  const { steps, error } = useMemo(() => {
    try {
      return { steps: run(parseOps(src)), error: null };
    } catch (e) {
      return { steps: run([]), error: e instanceof InputError ? e.message : String(e) };
    }
  }, [src]);

  return (
    <VizShell
      title={meta.title}
      fidelity={meta.fidelity}
      implLabel={meta.implLabel}
      fidelityNote={`${meta.fidelityNote} Steps marked "Teaching model" involve a tie-break the JDK makes with System.identityHashCode, which can't be predicted.`}
      steps={steps}
      codeHtml={codeHtml}
      codeTitle="HashMap.putVal(), OpenJDK 21 (real source)"
      input={
        <OpsInput
          presets={PRESETS}
          value={src}
          onRun={setSrc}
          error={error}
          help={<>One per line: <code>put 101 Ashwin</code>, <code>put "Aa" x</code>, <code>put a#5 x</code> (a key whose hashCode() is 5), <code>get 117</code>.</>}
        />
      }
      render={(step, level) => <HashMapView st={step.state} level={level} focus={step.focus ?? []} />}
    />
  );
}

function HashMapView({ st, level, focus }: { st: HState; level: VizLevel; focus: string[] }) {
  const buckets = bucketsOf(st);
  const byIndex = new Map(buckets.map((b) => [b.index, b]));
  const cap = st.table?.length ?? 0;
  const isFocus = (id: string) => focus.includes(id);

  const rows: ({ kind: "bucket"; i: number } | { kind: "empty"; from: number; to: number })[] = [];
  for (let i = 0; i < cap; i++) {
    if (byIndex.has(i) || st.bucket === i) rows.push({ kind: "bucket", i });
    else {
      const last = rows.at(-1);
      if (last?.kind === "empty" && last.to === i - 1) last.to = i;
      else rows.push({ kind: "empty", from: i, to: i });
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-x-5 gap-y-1 font-mono text-xs">
        <F name="table" value={cap === 0 ? "null" : `Node[${cap}]`} />
        <F name="size" value={st.size} />
        <F name="threshold" value={st.threshold} />
        <F name="loadFactor" value="0.75" />
        {level === "advanced" && <F name="modCount" value={st.modCount} />}
      </div>

      {st.math && (
        <div className="rounded-lg border border-border bg-surface-2/50 p-3 font-mono text-[12.5px]">
          <div className="mb-1.5 font-sans text-xs font-semibold text-muted">How {st.math.key} picks its bucket</div>
          <table className="w-full">
            <tbody className="[&_td]:py-0.5 [&_td]:pr-3">
              <Row label={`${st.math.key}.hashCode()`} dec={st.math.hashCode} bin={level === "advanced" ? bin32(st.math.hashCode) : undefined} />
              {level === "advanced" && <Row label="h >>> 16" dec={st.math.shifted} bin={bin32(st.math.shifted)} />}
              <Row label="hash = h ^ (h >>> 16)" dec={st.math.hash} bin={level === "advanced" ? bin32(st.math.hash) : undefined} strong />
              {level === "advanced" && <Row label={`n − 1 = ${st.math.n - 1}`} dec={st.math.n - 1} bin={bin32(st.math.n - 1)} />}
              <Row label={`index = (${st.math.n} − 1) & hash`} dec={st.math.index} strong />
            </tbody>
          </table>
        </div>
      )}

      {cap === 0 ? (
        <div className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-subtle">
          table = null. No buckets until the first put.
        </div>
      ) : (
        <LayoutGroup>
          <ol className="space-y-1" aria-label={`Bucket array with ${cap} buckets`}>
            {rows.map((r) =>
              r.kind === "empty" ? (
                <li key={`e${r.from}`} className="flex gap-3 px-1 font-mono text-[11.5px] text-subtle">
                  <span className="w-16 text-right">{r.from === r.to ? `[${r.from}]` : `[${r.from}–${r.to}]`}</span>
                  <span>null</span>
                </li>
              ) : (
                <li
                  key={`b${r.i}`}
                  className={cn("flex items-start gap-3 rounded-lg px-1 py-1", isFocus(`bucket-${r.i}`) || st.bucket === r.i ? "bg-accent-soft ring-1 ring-accent/40" : "")}
                >
                  <span className="mt-1 w-16 shrink-0 text-right font-mono text-xs font-semibold" style={{ color: "var(--c-ref)" }}>
                    [{r.i}]
                  </span>
                  <Bucket b={byIndex.get(r.i)} st={st} level={level} isFocus={isFocus} />
                </li>
              ),
            )}
          </ol>
        </LayoutGroup>
      )}

      {st.results.length > 0 && (
        <div className="font-mono text-xs text-muted">
          <span className="font-sans font-semibold">Returned so far: </span>
          {st.results.join(" · ")}
        </div>
      )}
    </div>
  );
}

function Bucket({ b, st, level, isFocus }: { b?: ReturnType<typeof bucketsOf>[number]; st: HState; level: VizLevel; isFocus: (id: string) => boolean }) {
  if (!b) return <span className="mt-1 font-mono text-xs text-subtle">null ← looking here</span>;
  if (b.tree) {
    const rootId = b.chain[0]!.id;
    return (
      <div className="min-w-0 flex-1">
        <div className="mb-1 text-xs font-semibold text-deep">Red-black tree bin · {b.chain.length} TreeNodes</div>
        {level === "advanced" ? (
          <div className="overflow-x-auto pb-1">
            <TreeNodeView id={rootId} st={st} isFocus={isFocus} />
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {b.chain.map((n) => (
              <Chip key={n.id} n={n} level={level} focus={isFocus(`node-${n.id}`)} />
            ))}
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      {b.chain.map((n, k) => (
        <span key={n.id} className="flex items-center gap-2">
          {k > 0 && <span className="font-mono text-[11px] text-subtle">next →</span>}
          <Chip n={n} level={level} focus={isFocus(`node-${n.id}`)} />
        </span>
      ))}
    </div>
  );
}

function Chip({ n, level, focus }: { n: HNode; level: VizLevel; focus: boolean }) {
  return (
    <motion.span
      layout
      layoutId={`node-${n.id}`}
      transition={{ type: "spring", stiffness: 380, damping: 32 }}
      className={cn("inline-flex items-center gap-2 rounded-md border px-2 py-1 font-mono text-[12.5px]", focus && "ring-2 ring-accent")}
      style={{ borderColor: "color-mix(in oklch, var(--c-heap) 55%, transparent)", background: "color-mix(in oklch, var(--c-heap) 10%, transparent)" }}
    >
      {level === "advanced" && <span className="text-[10.5px] text-subtle">hash {n.hash}</span>}
      <span className="font-semibold">{keyLabel(n.key)}</span>
      <span className="text-subtle">=</span>
      <span>{n.value}</span>
    </motion.span>
  );
}

function TreeNodeView({ id, st, isFocus }: { id: number | null; st: HState; isFocus: (id: string) => boolean }) {
  if (id == null) return <span className="inline-block size-3" aria-hidden />;
  const n = st.nodes[id]!;
  const t = n.tree!;
  const hasKids = t.left != null || t.right != null;
  return (
    <div className="flex flex-col items-center">
      <motion.span
        layout
        layoutId={`node-${n.id}`}
        className={cn(
          "inline-flex items-center rounded-full border-2 px-2 py-0.5 font-mono text-[11.5px] font-semibold",
          isFocus(`node-${n.id}`) && "ring-2 ring-accent ring-offset-1",
        )}
        style={t.red ? { borderColor: "var(--danger)", color: "var(--danger)" } : { borderColor: "var(--text)", color: "var(--text)" }}
        title={`${t.red ? "red" : "black"} node`}
      >
        {keyLabel(n.key)}
      </motion.span>
      {hasKids && (
        <div className="mt-1 flex items-start gap-2 border-t border-border-strong pt-1">
          <TreeNodeView id={t.left} st={st} isFocus={isFocus} />
          <TreeNodeView id={t.right} st={st} isFocus={isFocus} />
        </div>
      )}
    </div>
  );
}

function F({ name, value }: { name: string; value: string | number }) {
  return (
    <span>
      <span className="text-subtle">{name}</span> = <span className="font-semibold">{value}</span>
    </span>
  );
}

function Row({ label, dec, bin, strong }: { label: string; dec: number; bin?: string; strong?: boolean }) {
  return (
    <tr>
      <td className="whitespace-nowrap text-muted">{label}</td>
      <td className={cn("text-right tabular-nums", strong && "font-semibold")}>{dec}</td>
      {bin !== undefined && <td className="whitespace-nowrap text-subtle">{bin}</td>}
    </tr>
  );
}
