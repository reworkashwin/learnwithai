import { Fidelity, type FidelityLevel } from "./Fidelity";
import { cn } from "@/lib/utils";

/**
 * A HashMap's bucket array (table) with node chains.
 * Static snapshot; Phase 3's `hashmap` simulation will animate it.
 */
export interface BucketNode {
  key: string;
  value: string;
  hash?: number;
  isNew?: boolean;
  changed?: boolean;
}

export function BucketDiagram({
  capacity,
  buckets = {},
  highlight,
  size,
  threshold,
  modCount,
  caption,
  fidelity = "impl",
  fidelityNote = "Layout of OpenJDK 21's java.util.HashMap (table of Node chains), confirmed by the PeekInside program in this lesson.",
}: {
  /** Table length; 0 = table not allocated yet (null). */
  capacity: number;
  /** bucket index → chain of nodes (in order) */
  buckets?: Record<string, BucketNode[]>;
  highlight?: number;
  size: number;
  threshold: number;
  modCount?: number;
  caption?: string;
  fidelity?: FidelityLevel;
  fidelityNote?: string;
}) {
  // Collapse runs of empty buckets so a 16- or 32-slot table stays readable.
  const rows: ({ kind: "bucket"; i: number } | { kind: "empty"; from: number; to: number })[] = [];
  for (let i = 0; i < capacity; i++) {
    const has = (buckets[String(i)]?.length ?? 0) > 0 || i === highlight;
    if (has) rows.push({ kind: "bucket", i });
    else {
      const last = rows.at(-1);
      if (last?.kind === "empty" && last.to === i - 1) last.to = i;
      else rows.push({ kind: "empty", from: i, to: i });
    }
  }

  return (
    <figure className="wide rounded-xl border border-border bg-surface p-4">
      <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1 font-mono text-xs">
        <Field name="table" value={capacity === 0 ? "null" : `Node[${capacity}]`} />
        <Field name="size" value={size} />
        <Field name="threshold" value={threshold} />
        <Field name="loadFactor" value="0.75" />
        {modCount !== undefined && <Field name="modCount" value={modCount} />}
      </div>

      {capacity === 0 ? (
        <div className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-subtle">
          No bucket array yet. <code className="font-mono">table</code> is <code className="font-mono">null</code> until the first{" "}
          <code className="font-mono">put</code>.
        </div>
      ) : (
        <ol className="space-y-1" aria-label={`Bucket array with ${capacity} buckets`}>
          {rows.map((r) =>
            r.kind === "empty" ? (
              <li key={`e${r.from}`} className="flex items-center gap-3 px-1 py-0.5 font-mono text-[11.5px] text-subtle">
                <span className="w-14 text-right">{r.from === r.to ? `[${r.from}]` : `[${r.from}–${r.to}]`}</span>
                <span>null</span>
              </li>
            ) : (
              <li
                key={r.i}
                className={cn(
                  "flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg px-1 py-1",
                  r.i === highlight && "bg-accent-soft ring-1 ring-accent/40",
                )}
              >
                <span className="w-14 text-right font-mono text-xs font-semibold" style={{ color: "var(--c-ref)" }}>
                  [{r.i}]
                </span>
                {(buckets[String(r.i)] ?? []).length === 0 ? (
                  <span className="font-mono text-xs text-subtle">null ← we are looking here</span>
                ) : (
                  (buckets[String(r.i)] ?? []).map((n, k) => (
                    <span key={n.key} className="flex items-center gap-2">
                      {k > 0 && (
                        <span className="font-mono text-[11px] text-subtle" title="next reference">
                          next →
                        </span>
                      )}
                      <span
                        className={cn(
                          "inline-flex items-center gap-2 rounded-md border px-2 py-1 font-mono text-[12.5px]",
                          n.isNew && "ring-2 ring-accent/50",
                          n.changed && "bg-accent-soft",
                        )}
                        style={{ borderColor: "color-mix(in oklch, var(--c-heap) 55%, transparent)", background: n.changed ? undefined : "color-mix(in oklch, var(--c-heap) 10%, transparent)" }}
                      >
                        {n.hash !== undefined && <span className="text-[10.5px] text-subtle">hash {n.hash}</span>}
                        <span className="font-semibold">{n.key}</span>
                        <span className="text-subtle">=</span>
                        <span>{n.value}</span>
                        {n.isNew && <span className="font-sans text-[10px] uppercase text-accent">new</span>}
                      </span>
                    </span>
                  ))
                )}
              </li>
            ),
          )}
        </ol>
      )}

      <figcaption className="mt-4 flex flex-wrap items-start gap-2 border-t border-border pt-3 text-xs text-muted">
        <Fidelity level={fidelity} label={fidelity === "impl" ? "OpenJDK 21" : undefined} />
        <span className="flex-1">
          {caption && <span className="text-fg">{caption} </span>}
          {fidelityNote}
        </span>
      </figcaption>
    </figure>
  );
}

function Field({ name, value }: { name: string; value: string | number }) {
  return (
    <span>
      <span className="text-subtle">{name}</span> = <span className="font-semibold">{value}</span>
    </span>
  );
}
