import { Fidelity, type FidelityLevel } from "./Fidelity";
import { cn } from "@/lib/utils";

/**
 * A simple sequence diagram: participants as columns, messages as arrows over time
 * (top to bottom). Pure HTML/CSS, theme-aware, readable by screen readers as an ordered list.
 */
export interface SeqMessage {
  from: string;
  to: string;
  label: string;
  detail?: string;
  kind?: "request" | "response" | "control" | "self";
}

const KIND_COLOR: Record<NonNullable<SeqMessage["kind"]>, string> = {
  request: "var(--c-msg)",
  response: "var(--tip)",
  control: "var(--text-subtle)",
  self: "var(--deep)",
};

export function Sequence({
  participants,
  messages,
  caption,
  fidelity = "model",
  fidelityNote,
}: {
  participants: string[];
  messages: SeqMessage[];
  caption?: string;
  fidelity?: FidelityLevel;
  fidelityNote?: string;
}) {
  const col = (name: string) => participants.indexOf(name);
  const pct = (i: number) => ((i + 0.5) / participants.length) * 100;

  return (
    <figure className="wide overflow-hidden rounded-xl border border-border bg-surface p-3 sm:p-4">
      <div className="relative">
        {/* participant headers */}
        <div className="grid" style={{ gridTemplateColumns: `repeat(${participants.length}, minmax(0, 1fr))` }}>
          {participants.map((p) => (
            <div key={p} className="flex justify-center">
              <span className="rounded-lg border border-border-strong bg-surface-2 px-2 py-1 text-center text-xs font-semibold sm:px-3 sm:py-1.5 sm:text-sm">{p}</span>
            </div>
          ))}
        </div>

        <ol className="relative mt-2 !list-none !pl-0" aria-label="Messages in time order">
          {/* lifelines */}
          {participants.map((p, i) => (
            <span
              key={p}
              aria-hidden
              className="absolute bottom-0 top-0 border-l border-dashed border-border-strong"
              style={{ left: `${pct(i)}%` }}
            />
          ))}
          {messages.map((m, n) => {
            const a = col(m.from);
            const b = col(m.to);
            const kind = m.kind ?? (a < b ? "request" : "response");
            const color = KIND_COLOR[kind];
            const left = Math.min(pct(a), pct(b));
            const width = Math.abs(pct(b) - pct(a));
            const rightward = b > a;
            return (
              <li key={n} className="relative !mt-0 py-3" style={{ minHeight: m.detail ? 74 : 52 }}>
                <span className="sr-only">
                  {n + 1}. {m.from} to {m.to}: {m.label}. {m.detail}
                </span>
                {a === b ? (
                  <div className="absolute rounded-md border px-2 py-1 text-xs" style={{ left: `${pct(a)}%`, transform: "translateX(-50%)", borderColor: color }} aria-hidden>
                    <span className="font-medium" style={{ color }}>
                      {m.label}
                    </span>
                    {m.detail && <div className="text-[11px] text-muted">{m.detail}</div>}
                  </div>
                ) : (
                  <div className="absolute" style={{ left: `${left}%`, width: `${width}%` }} aria-hidden>
                    <div className={cn("px-2 text-center text-[12.5px] font-medium leading-snug")} style={{ color }}>
                      <span className="mr-1 font-mono text-[10.5px] text-subtle">{n + 1}</span>
                      {m.label}
                    </div>
                    <div className="relative mx-1 mt-1 h-0 border-t-2" style={{ borderColor: color, borderStyle: kind === "control" ? "dashed" : "solid" }}>
                      <span
                        className="absolute -top-[7px] size-0 border-y-[6px] border-y-transparent"
                        style={
                          rightward
                            ? { right: -2, borderLeft: `9px solid ${color}` }
                            : { left: -2, borderRight: `9px solid ${color}` }
                        }
                      />
                    </div>
                    {m.detail && <div className="mt-1 px-2 text-center text-[11.5px] leading-snug text-muted">{m.detail}</div>}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </div>
      {(caption || fidelityNote) && (
        <figcaption className="mt-3 flex flex-wrap items-start gap-2 border-t border-border pt-3 text-xs text-muted">
          <Fidelity level={fidelity} />
          <span className="flex-1">
            {caption && <span className="text-fg">{caption} </span>}
            {fidelityNote}
          </span>
        </figcaption>
      )}
    </figure>
  );
}
