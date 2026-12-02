import fs from "node:fs";
import path from "node:path";
import { highlight } from "@/lib/mdx/highlight";
import { readExample } from "@/lib/mdx/examples";
import { vizInfo } from "./catalog";
import { VizLoader } from "./VizLoader";

/** MDX / page entry point: <Viz id="hashmap" preset="…" />. Prepares the real source panel on the server. */
export async function Viz({ id, preset }: { id: string; preset?: string }) {
  const info = vizInfo(id);
  if (!info) throw new Error(`<Viz id="${id}">: not in visualizations/catalog.ts`);
  let codeHtml: string | undefined;
  if (info.codeExcerpt) {
    const ex = JSON.parse(fs.readFileSync(path.join(process.cwd(), "content/source-excerpts", `${info.codeExcerpt}.json`), "utf8"));
    codeHtml = await highlight(
      ex.rows.map((r: { text: string }) => r.text).join("\n"),
      "java",
      undefined,
      ex.rows.map((r: { line: number; text: string }) => (r.text === "// …" ? -1 : r.line)),
    );
  }
  if (info.codeExample) {
    const { code } = readExample(info.codeExample);
    const lines = code.split("\n");
    codeHtml = await highlight(code, "java", undefined, lines.map((_, n) => n + 1));
  }
  const javap = info.javap ? readExample(info.javap.src).snapshot?.javap?.[info.javap.cls] : undefined;
  if (info.javap && !javap) throw new Error(`<Viz id="${id}">: no javap snapshot for ${info.javap.src}`);
  return <VizLoader id={id} codeHtml={codeHtml} preset={preset} javap={javap} />;
}
