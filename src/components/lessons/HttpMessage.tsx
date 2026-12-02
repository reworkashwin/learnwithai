import { cn } from "@/lib/utils";

/**
 * A raw HTTP/1.1 message with its four parts labeled (RFC 9112 §2.1):
 * start-line, header field lines, the empty line, and the optional body.
 * Line endings are shown as a \r\n tag so learners see the real CRLF bytes.
 */
const PART = {
  start: { label: "start-line", color: "var(--c-msg)" },
  header: { label: "header field", color: "var(--deep)" },
  blank: { label: "empty line", color: "var(--warn)" },
  body: { label: "body", color: "var(--tip)" },
} as const;

export function HttpMessage({ title, raw, from }: { title: string; raw: string; from?: string }) {
  const text = raw.replace(/\\r\\n/g, "\n").replace(/\r\n/g, "\n");
  const lines = text.split("\n");
  const blankAt = lines.findIndex((l, i) => i > 0 && l === "");
  const rows = lines.map((l, i) => {
    const part: keyof typeof PART = i === 0 ? "start" : blankAt >= 0 && i < blankAt ? "header" : i === blankAt ? "blank" : "body";
    return { text: l, part, crlf: part !== "body" };
  });
  const body = rows.filter((r) => r.part === "body");
  if (body.length && body.every((r) => r.text === "")) rows.splice(blankAt + 1);

  return (
    <figure className="wide overflow-hidden rounded-xl border border-border bg-surface">
      <figcaption className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-border bg-surface-2/60 px-3 py-1.5 text-xs">
        <span className="font-semibold">{title}</span>
        {from && <span className="text-subtle">· {from}</span>}
        <span className="ml-auto flex flex-wrap gap-x-3">
          {Object.values(PART).map((p) => (
            <span key={p.label} className="inline-flex items-center gap-1 text-subtle">
              <span className="size-2 rounded-sm" style={{ background: p.color }} /> {p.label}
            </span>
          ))}
        </span>
      </figcaption>
      <div className="overflow-x-auto py-2 font-mono text-[13.5px] leading-[1.75]">
        {rows.map((r, i) => (
          <div key={i} className="flex items-stretch">
            <span className="w-1 shrink-0" style={{ background: PART[r.part].color }} aria-hidden />
            <span className={cn("whitespace-pre pl-3 pr-4", r.part === "blank" && "italic text-subtle")}>
              {r.part === "blank" ? "(empty line)" : r.text}
              {r.crlf && (
                <span
                  className="ml-1.5 rounded border border-warn/50 px-1 text-[10.5px] text-warn"
                  title="CRLF: carriage return + line feed (bytes 13 and 10)"
                >
                  \r\n
                </span>
              )}
            </span>
          </div>
        ))}
      </div>
    </figure>
  );
}
