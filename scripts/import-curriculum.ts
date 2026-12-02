/**
 * One-off importer: docs/CURRICULUM.md → content/curriculum/*.yaml
 *
 * After the first import the YAML manifests are the source of truth.
 * Re-running with --force overwrites them (and loses manual edits), so it refuses by default.
 */
import fs from "node:fs";
import path from "node:path";
import GithubSlugger from "github-slugger";
import YAML from "yaml";

const ROOT = process.cwd();
const SRC = path.join(ROOT, "docs/CURRICULUM.md");
const OUT = path.join(ROOT, "content/curriculum");

const MODULES: Record<string, { slug: string; shortTitle: string; stage: number }> = {
  M00: { slug: "orientation", shortTitle: "Orientation & Toolchain", stage: 0 },
  M01: { slug: "jvm", shortTitle: "JVM Internals", stage: 1 },
  M02: { slug: "language", shortTitle: "Java Language Deep Dive", stage: 1 },
  M03: { slug: "collections", shortTitle: "Data Structures & Collections", stage: 1 },
  M04: { slug: "concurrency", shortTitle: "Concurrency", stage: 1 },
  M05: { slug: "networking", shortTitle: "Networking & the Web", stage: 2 },
  M06: { slug: "databases", shortTitle: "Databases & JDBC", stage: 3 },
  M07: { slug: "servlets", shortTitle: "Servlets, JSP & Tomcat", stage: 3 },
  M08: { slug: "design", shortTitle: "Software Design & Patterns", stage: 3 },
  M09: { slug: "spring", shortTitle: "Spring Framework Internals", stage: 4 },
  M10: { slug: "spring-boot", shortTitle: "Spring Boot & REST APIs", stage: 5 },
  M11: { slug: "persistence", shortTitle: "JPA, Hibernate & Spring Data", stage: 5 },
  M12: { slug: "security", shortTitle: "Spring Security", stage: 5 },
  M13: { slug: "build-test", shortTitle: "Build, Test & Diagnostics", stage: 5 },
  M14: { slug: "distributed", shortTitle: "Microservices & Distributed Systems", stage: 6 },
  M15: { slug: "production", shortTitle: "Deployment & Production", stage: 7 },
  M16: { slug: "system-design", shortTitle: "System Design", stage: 7 },
  CAP: { slug: "capstone", shortTitle: "Capstone: Bookshelf", stage: 7 },
};

if (fs.existsSync(OUT) && fs.readdirSync(OUT).length > 0 && !process.argv.includes("--force")) {
  console.error("content/curriculum already populated. Manifests are the source of truth now; use --force to overwrite.");
  process.exit(1);
}

const slugWords = (s: string, max = 7) => {
  const clean = s
    .replace(/[`*]/g, "")
    .replace(/\(.*?\)/g, "")
    .replace(/[.:]+$/, "")
    .replace(/\s+—.*/, "");
  return new GithubSlugger().slug(clean).split("-").filter(Boolean).slice(0, max).join("-");
};

const stripMd = (s: string) =>
  s
    .replace(/`[◆◇][^`]*`(\s*\([^)]*\))?/g, "")
    .replace(/\.\s*KaTeX\.?/g, "")
    .replace(/[◆◇]\s*[a-z0-9-]+(\s*\([^)]*\))?/g, "")
    .replace(/`\[(deep|opt)\]`/g, "")
    .replace(/\((?:[^()]*[⟵⟶][^()]*)\)/g, "")
    .replace(/\*\*/g, "")
    .replace(/\*/g, "")
    .replace(/`/g, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([.,;])/g, "$1")
    .trim();

type RawLesson = {
  code: string; slug: string; title: string; depth: string; outline: string[];
  visualizations: string[]; refs: string[]; forward: string[];
};
type RawChapter = { code: string; slug: string; title: string; lessons: RawLesson[] };
type RawModule = { code: string; title: string; why: string; requires: string; chapters: RawChapter[] };

const text = fs.readFileSync(SRC, "utf8").split("# Gap analysis")[0];
const modules: RawModule[] = [];
let mod: RawModule | null = null;
let chap: RawChapter | null = null;

for (const line of text.split("\n")) {
  const mh = line.match(/^## (M\d\d|CAP) — (.+)$/);
  if (mh) {
    mod = { code: mh[1], title: stripMd(mh[2].replace(/★.*$/, "")), why: "", requires: "", chapters: [] };
    modules.push(mod);
    chap = null;
    continue;
  }
  if (!mod) continue;
  const why = line.match(/^\*\*Why:\*\* (.+?)(\*\*Unlocks:\*\*.*)?$/);
  if (why) { mod.why = stripMd(why[1]); continue; }
  const req = line.match(/^\*\*Requires:\*\* ([^*]+)/);
  if (req) { mod.requires = stripMd(req[1]).replace(/\.$/, ""); continue; }
  const ch = line.match(/^### (C\d+) (.+)$/);
  if (ch) {
    const title = stripMd(ch[2]);
    chap = { code: ch[1], slug: slugWords(title, 6), title, lessons: [] };
    mod.chapters.push(chap);
    continue;
  }
  // Capstone has lessons without a chapter heading.
  const ls = line.match(/^- \*\*(L\d+) (.+?)\*\*(.*)$/);
  if (ls) {
    if (!chap) {
      chap = { code: "C1", slug: "end-to-end", title: "Bookshelf, end to end", lessons: [] };
      mod.chapters.push(chap);
    }
    const title = ls[2].replace(/\.$/, "").replace(/[`*]/g, "").replace(/\s*\(added[^)]*\)/, "").trim();
    const rest = ls[3];
    const depth = /\[deep\]/.test(rest) ? "deep-dive" : /\[opt\]/.test(rest) ? "optional" : "core";
    const viz = [...rest.matchAll(/◆ ([a-z0-9-]+)/g)].map((m) => m[1]);
    const refs = [...rest.matchAll(/⟵ ((?:M\d\d|CAP)(?:\.C\d+)?(?:\.L\d+)?)/g)].map((m) => m[1]);
    const forward = [...rest.matchAll(/⟶ ((?:M\d\d)(?:\.C\d+)?(?:\.L\d+)?)/g)].map((m) => m[1]);
    const body = rest.replace(/^\s*(`[^`]*`\s*)*—?\s*/, "");
    const outline = stripMd(body)
      .split(/;\s+/)
      .map((s) => s.trim().replace(/\.$/, ""))
      .filter((s) => s.length > 2)
      .map((s) => (/^[a-z]+(\s|$)/.test(s) ? s[0].toUpperCase() + s.slice(1) : s));
    let slug = slugWords(title);
    const taken = new Set(chap.lessons.map((l) => l.slug));
    for (let i = 2; taken.has(slug); i++) slug = `${slugWords(title)}-${i}`;
    chap.lessons.push({ code: ls[1], slug, title, depth, outline, visualizations: viz, refs, forward });
  }
}

// Resolve code references (M01.C3.L7) → slug paths for lesson-level refs.
const byCode = new Map<string, string>();
for (const m of modules) {
  const ms = MODULES[m.code].slug;
  byCode.set(m.code, ms);
  for (const c of m.chapters) {
    byCode.set(`${m.code}.${c.code}`, `${ms}/${c.slug}`);
    for (const l of c.lessons) byCode.set(`${m.code}.${c.code}.${l.code}`, `${ms}/${c.slug}/${l.slug}`);
  }
}

fs.mkdirSync(OUT, { recursive: true });
let lessonCount = 0;
modules.forEach((m, i) => {
  const meta = MODULES[m.code];
  const doc = {
    code: m.code,
    slug: meta.slug,
    order: i,
    title: m.title,
    shortTitle: meta.shortTitle,
    evolutionStage: meta.stage,
    why: m.why,
    requires: m.requires || undefined,
    chapters: m.chapters.map((c) => ({
      code: c.code,
      slug: c.slug,
      title: c.title,
      lessons: c.lessons.map((l) => {
        lessonCount++;
        const prereqs = l.refs.filter((r) => r.split(".").length === 3).map((r) => byCode.get(r)).filter(Boolean);
        const related = [...l.refs.filter((r) => r.split(".").length < 3), ...l.forward]
          .map((r) => byCode.get(r))
          .filter(Boolean);
        return {
          code: l.code,
          slug: l.slug,
          title: l.title,
          status: "planned",
          depth: l.depth === "core" ? undefined : l.depth,
          outline: l.outline.length ? l.outline : undefined,
          prerequisites: prereqs.length ? prereqs : undefined,
          related: related.length ? related : undefined,
          visualizations: l.visualizations.length ? l.visualizations : undefined,
        };
      }),
    })),
  };
  const file = path.join(OUT, `${String(i).padStart(2, "0")}-${meta.slug}.yaml`);
  fs.writeFileSync(file, YAML.stringify(doc, { lineWidth: 0 }));
});
console.log(`Imported ${modules.length} modules, ${lessonCount} lessons → ${path.relative(ROOT, OUT)}`);
