import fs from "node:fs";
import path from "node:path";
import { FileCode2, ExternalLink } from "lucide-react";
import { highlight } from "@/lib/mdx/highlight";

interface Excerpt {
  id: string;
  file: string;
  from: number;
  to: number;
  trimmed: boolean;
  tag: string;
  url: string;
  rows: { line: number; text: string }[];
}

/**
 * Real source code from a pinned OpenJDK tag (content/source-excerpts, produced by
 * `npm run source:extract`). Line numbers are the real ones in that file.
 */
export async function SourceExcerpt({ id, highlight: hl, title }: { id: string; highlight?: string; title?: string }) {
  const file = path.join(process.cwd(), "content/source-excerpts", `${id}.json`);
  if (!fs.existsSync(file)) throw new Error(`<SourceExcerpt id="${id}">: run npm run source:extract`);
  const ex: Excerpt = JSON.parse(fs.readFileSync(file, "utf8"));
  const code = ex.rows.map((r) => r.text).join("\n");
  const html = await highlight(code, "java", hl, ex.rows.map((r) => (r.text === "// …" ? -1 : r.line)));

  return (
    <figure className="wide overflow-hidden rounded-xl border border-border bg-surface">
      <figcaption className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border bg-surface-2/60 px-3 py-1.5 text-xs">
        <FileCode2 className="size-3.5 text-deep" aria-hidden />
        <span className="font-mono text-muted">{title ?? `${path.basename(ex.file)} · lines ${ex.from}–${ex.to}`}</span>
        <span className="rounded border border-deep px-1.5 text-[10px] font-semibold uppercase tracking-wide text-deep">
          Actual source{ex.trimmed ? " · lines omitted" : ""}
        </span>
        <a href={ex.url} target="_blank" rel="noreferrer" className="ml-auto inline-flex items-center gap-1 text-subtle hover:text-accent">
          {(ex as Excerpt & { label?: string }).label ?? "OpenJDK"} {ex.tag} <ExternalLink className="size-3" />
        </a>
      </figcaption>
      <div className="code-frame" data-real-numbers="" dangerouslySetInnerHTML={{ __html: html }} />
    </figure>
  );
}
