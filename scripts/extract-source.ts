/**
 * Extracts the source excerpts listed in content/source-excerpts/excerpts.yaml into
 * content/source-excerpts/<id>.json. Lessons and visualizations render them; nobody types source by hand.
 *
 * Sources:
 *   jdk    — the installed JDK's lib/src.zip (version must match the pinned tag)
 *   maven  — a "-sources" jar from Maven Central (SHA-1 verified), e.g. Spring, Tomcat
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import YAML from "yaml";
import { resolveJar } from "./deps";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "content/source-excerpts");
const cfg = YAML.parse(fs.readFileSync(path.join(DIR, "excerpts.yaml"), "utf8"));

type Source = { kind: "jdk" | "maven"; tag: string; repo: string; srcPrefix: string; zipPrefix?: string; coord?: string; label: string };
const sources: Record<string, Source> = cfg.sources;

function archiveFor(src: Source): string {
  if (src.kind === "maven") return resolveJar(src.coord!);
  const home = process.env.EXAMPLES_JAVA_HOME ?? execFileSync("/usr/libexec/java_home", ["-v", "21"], { encoding: "utf8" }).trim();
  const version = fs.readFileSync(path.join(home, "release"), "utf8").match(/JAVA_VERSION="([^"]+)"/)?.[1] ?? "";
  if (!src.tag.startsWith(`jdk-${version}`)) throw new Error(`JDK at ${home} is ${version}, but excerpts are pinned to ${src.tag}.`);
  return path.join(home, "lib/src.zip");
}

const cache = new Map<string, string[]>();
for (const ex of cfg.excerpts) {
  const src = sources[ex.source ?? "jdk"];
  if (!src) throw new Error(`excerpt ${ex.id}: unknown source ${ex.source}`);
  const key = `${ex.source ?? "jdk"}:${ex.file}`;
  if (!cache.has(key)) {
    const text = execFileSync("unzip", ["-p", archiveFor(src), (src.zipPrefix ?? "") + ex.file], { encoding: "utf8", maxBuffer: 1 << 26 });
    cache.set(key, text.split(/\r?\n/));   // CRLF sources (e.g. Tomcat) must not leave \r in rows
  }
  const lines = cache.get(key)!;
  const rows: { line: number; text: string }[] = [];
  for (let n = ex.from; n <= ex.to; n++) {
    if (ex.keep && !ex.keep.includes(n)) {
      if (rows.at(-1)?.text !== "…") rows.push({ line: n, text: "…" });
      continue;
    }
    rows.push({ line: n, text: lines[n - 1] ?? "" });
  }
  const indent = Math.min(...rows.filter((r) => r.text.trim() && r.text !== "…").map((r) => r.text.match(/^[ \t]*/)![0].replace(/\t/g, "    ").length));
  const detab = (t: string) => t.replace(/^\t+/, (m) => "    ".repeat(m.length));
  const out = {
    id: ex.id,
    file: ex.file,
    from: ex.from,
    to: ex.to,
    trimmed: Boolean(ex.keep),
    tag: src.tag,
    label: src.label,
    // urlFile: link to a different repo file than the extracted one, e.g. the template a build-time-generated
    // source is produced from (line numbers must match; check them when adding one).
    url: `${src.repo}/blob/${src.tag}/${src.srcPrefix}${ex.urlFile ?? ex.file}#L${ex.from}-L${ex.to}`,
    rows: rows.map((r) => ({ line: r.line, text: r.text === "…" ? "// …" : detab(r.text).slice(indent) })),
  };
  fs.writeFileSync(path.join(DIR, `${ex.id}.json`), JSON.stringify(out, null, 2) + "\n");
  console.log(`✓ ${ex.id}  ${src.label} ${ex.file}:${ex.from}-${ex.to}`);
}
