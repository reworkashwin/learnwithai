/**
 * Builds the curriculum index and validates content.
 *
 *   npm run content:index     → build index; fail on errors
 *   npm run content:validate  → same, and also fail on warnings (used by `prebuild`)
 *
 * Rules: docs/ARCHITECTURE.md §3.4 and docs/CONTENT_GUIDELINES.md (Definition of Done).
 */
import fs from "node:fs";
import path from "node:path";
import YAML from "yaml";
import GithubSlugger from "github-slugger";
import {
  GlossaryTermSchema,
  LAYERS,
  LESSON_STATUSES,
  ModuleSchema,
  statusRank,
  type CurriculumIndex,
  type GlossaryTerm,
  type IndexedLesson,
  type IndexedModule,
  type LessonStatus,
  type ModuleManifest,
  type SearchRecord,
} from "../src/lib/curriculum/schema";

const ROOT = process.cwd();
const CURRICULUM_DIR = path.join(ROOT, "content/curriculum");
const LESSONS_DIR = path.join(ROOT, "content/lessons");
const GLOSSARY_FILE = path.join(ROOT, "content/glossary/terms.yaml");
const EXAMPLES_DIR = path.join(ROOT, "examples");
const strict = process.argv.includes("--strict");

const errors: string[] = [];
const warnings: string[] = [];
let unoutlined = 0; // planned lessons with a title only (outlined during module research)
const err = (m: string) => errors.push(m);
const warn = (m: string) => warnings.push(m);

export const lessonFile = (p: string) => path.join(LESSONS_DIR, `${p}.mdx`);

// ---------- Load modules ----------
const modules: ModuleManifest[] = [];
for (const file of fs.readdirSync(CURRICULUM_DIR).filter((f) => f.endsWith(".yaml")).sort()) {
  const raw = YAML.parse(fs.readFileSync(path.join(CURRICULUM_DIR, file), "utf8"));
  const parsed = ModuleSchema.safeParse(raw);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) err(`${file}: ${issue.path.join(".")}: ${issue.message}`);
    continue;
  }
  modules.push(parsed.data);
}
modules.sort((a, b) => a.order - b.order);

const seenModuleSlugs = new Set<string>();
for (const m of modules) {
  if (seenModuleSlugs.has(m.slug)) err(`Duplicate module slug "${m.slug}"`);
  seenModuleSlugs.add(m.slug);
}

// ---------- Flatten lessons ----------
const lessons: Record<string, IndexedLesson> = {};
const lessonOrder: string[] = [];
const chapterPaths = new Set<string>();

for (const m of modules) {
  const chapterSlugs = new Set<string>();
  for (const c of m.chapters) {
    if (chapterSlugs.has(c.slug)) err(`${m.slug}: duplicate chapter slug "${c.slug}"`);
    chapterSlugs.add(c.slug);
    chapterPaths.add(`${m.slug}/${c.slug}`);
    const lessonSlugs = new Set<string>();
    for (const l of c.lessons) {
      if (lessonSlugs.has(l.slug)) err(`${m.slug}/${c.slug}: duplicate lesson slug "${l.slug}"`);
      lessonSlugs.add(l.slug);
      const p = `${m.slug}/${c.slug}/${l.slug}`;
      lessons[p] = {
        ...l,
        path: p,
        moduleSlug: m.slug,
        chapterSlug: c.slug,
        moduleCode: m.code,
        chapterCode: c.code,
        order: lessonOrder.length,
        headings: [],
      };
      lessonOrder.push(p);
    }
  }
}

// ---------- Glossary ----------
const glossary: GlossaryTerm[] = [];
if (fs.existsSync(GLOSSARY_FILE)) {
  const raw = YAML.parse(fs.readFileSync(GLOSSARY_FILE, "utf8")) ?? [];
  for (const [i, t] of (raw as unknown[]).entries()) {
    const parsed = GlossaryTermSchema.safeParse(t);
    if (!parsed.success) {
      err(`glossary[${i}]: ${parsed.error.issues.map((x) => `${x.path.join(".")} ${x.message}`).join("; ")}`);
      continue;
    }
    glossary.push(parsed.data);
  }
}
const termById = new Map(glossary.map((t) => [t.id, t]));
if (termById.size !== glossary.length) err("glossary: duplicate term ids");
for (const t of glossary) {
  if (t.introducedIn && !lessons[t.introducedIn]) err(`glossary "${t.id}": introducedIn "${t.introducedIn}" does not exist`);
}

const vizIds = new Set([...fs.readFileSync(path.join(ROOT, "src/components/visualizations/catalog.ts"), "utf8").matchAll(/^\s+id: "([^"]+)"/gm)].map((m) => m[1]!));

// ---------- Per-lesson checks ----------
const attr = (tag: string, name: string) => tag.match(new RegExp(`${name}=["{]([^"}]+)["}]`))?.[1];

for (const p of lessonOrder) {
  const l = lessons[p]!;
  const file = lessonFile(p);
  const hasFile = fs.existsSync(file);
  const written = statusRank(l.status) >= statusRank("draft");

  if (written && !hasFile) err(`${p}: status "${l.status}" requires ${path.relative(ROOT, file)}`);
  if (!written && hasFile) err(`${p}: status "${l.status}" must not have an MDX file (no placeholder lessons)`);
  if (!l.outline?.length && !written) unoutlined++;

  for (const pre of l.prerequisites ?? []) {
    const target = lessons[pre];
    if (!target) err(`${p}: prerequisite "${pre}" does not exist`);
    else if (target.order >= l.order) err(`${p}: prerequisite "${pre}" comes later in the curriculum`);
  }
  for (const r of l.related ?? []) {
    if (!lessons[r] && !chapterPaths.has(r) && !seenModuleSlugs.has(r)) err(`${p}: related "${r}" does not exist`);
  }
  for (const t of l.introducesTerms ?? []) {
    const term = termById.get(t);
    if (!term) err(`${p}: introducesTerms "${t}" missing from glossary`);
    else if (term.introducedIn !== p) err(`${p}: introduces "${t}" but glossary says introducedIn=${term.introducedIn}`);
  }

  if (!hasFile) continue;
  const src = fs.readFileSync(file, "utf8");

  // Headings for the table of contents: <Layer n={k} title="…"> and ## headings.
  const slugger = new GithubSlugger();
  const layersInFile: number[] = [];
  for (const line of src.split("\n")) {
    const layer = line.match(/^<Layer\s+n=\{(\d+)\}(?:\s+title="([^"]*)")?/);
    if (layer) {
      const n = Number(layer[1]) as keyof typeof LAYERS;
      layersInFile.push(n);
      l.headings.push({ id: `layer-${n}`, text: layer[2] || LAYERS[n]?.name || `Layer ${n}`, layer: n });
      continue;
    }
    const h2 = line.match(/^## (.+)$/);
    if (h2) l.headings.push({ id: slugger.slug(h2[1]!), text: h2[1]!.replace(/`/g, "") });
  }

  // Markdown links must have a real target, not a leftover template placeholder such as ]({URL}).
  for (const m of src.matchAll(/\]\(\s*\{[^)]*\)/g)) err(`${p}: markdown link target "${m[0].slice(1)}" looks like an unfilled placeholder`);

  // <Spec> renders "Guaranteed by the specification": implementation documents (HotSpot guides, JEPs, man pages) belong in <Impl>.
  for (const m of src.matchAll(/<Spec\b[^>]*?label:\s*"([^"]*)"/g))
    if (/HotSpot|Tuning Guide|Troubleshooting|\bJEP\b|man page|java reference|OpenJDK/i.test(m[1]!))
      err(`${p}: <Spec> cites "${m[1]}", which is implementation documentation, not a specification; use <Impl>`);

  // Terms used must exist and be introduced at or before this lesson.
  for (const m of src.matchAll(/<Term\s+id="([^"]+)"/g)) {
    const term = termById.get(m[1]!);
    if (!term) err(`${p}: <Term id="${m[1]}"> is not in the glossary`);
    else if (term.introducedIn && lessons[term.introducedIn] && lessons[term.introducedIn]!.order > l.order)
      err(`${p}: uses term "${m[1]}" before it is introduced (${term.introducedIn})`);
  }

  // Code examples must exist; outputs must come from examples:verify.
  for (const m of src.matchAll(/<CodeExample\b[^>]*>/g)) {
    const tag = m[0];
    const s = attr(tag, "src");
    if (!s) { err(`${p}: <CodeExample> without src`); continue; }
    const javaFile = path.join(EXAMPLES_DIR, s);
    if (!fs.existsSync(javaFile)) err(`${p}: example "${s}" not found in examples/`);
    else if (/\boutput\b/.test(tag) && !fs.existsSync(javaFile.replace(/\.java$/, ".out.json")))
      err(`${p}: example "${s}" shows output but has no verified snapshot — run npm run examples:verify`);
  }

  for (const m of src.matchAll(/<Viz\s+id="([^"]+)"/g)) {
    if (!vizIds.has(m[1]!)) err(`${p}: <Viz id="${m[1]}"> is not in src/components/visualizations/catalog.ts`);
  }
  for (const m of src.matchAll(/<SourceExcerpt\s+id="([^"]+)"/g)) {
    if (!fs.existsSync(path.join(ROOT, "content/source-excerpts", `${m[1]}.json`)))
      err(`${p}: <SourceExcerpt id="${m[1]}"> not extracted — add it to excerpts.yaml and run npm run source:extract`);
  }
  for (const m of src.matchAll(/<Bytecode\b[^>]*src="([^"]+)"/g)) {
    const snap = path.join(EXAMPLES_DIR, m[1]!.replace(/\.java$/, ".out.json"));
    if (!fs.existsSync(snap) || !JSON.parse(fs.readFileSync(snap, "utf8")).javap)
      err(`${p}: <Bytecode src="${m[1]}"> has no javap snapshot — add // @javap and run npm run examples:verify`);
  }

  // Definition of Done (structure part). Errors for review/complete, warnings for draft.
  const dod = statusRank(l.status) >= statusRank("review") ? err : warn;
  if (!l.sources?.length) dod(`${p}: no sources`);
  if (!l.layers?.length) dod(`${p}: no layers declared`);
  for (let n = 1; n <= 10; n++) {
    const declared = l.layers?.includes(n);
    const skipped = l.skipLayers?.[String(n)];
    if (!declared && !skipped) dod(`${p}: layer ${n} neither declared nor skipped with a reason`);
    if (declared && !layersInFile.includes(n)) dod(`${p}: layer ${n} declared but no <Layer n={${n}}> in MDX`);
  }
  for (const n of layersInFile) if (!l.layers?.includes(n)) dod(`${p}: <Layer n={${n}}> present but not declared in manifest`);
  const count = (re: RegExp) => (src.match(re) ?? []).length;
  if (count(/<(Quiz|PredictOutput|SpotTheBug)\b/g) < 1) dod(`${p}: no knowledge check`);
  if (count(/<InterviewQuestion\b/g) < 2) dod(`${p}: fewer than 2 interview questions`);
  if (count(/<Exercise\b/g) < 1) dod(`${p}: no exercise`);
  if (count(/<Summary\b/g) < 1) dod(`${p}: no summary`);
}

// ---------- Assemble index ----------
const emptyCounts = () => Object.fromEntries(LESSON_STATUSES.map((s) => [s, 0])) as Record<LessonStatus, number>;
const indexedModules: IndexedModule[] = modules.map((m) => {
  const statusCounts = emptyCounts();
  const chapters = m.chapters.map((c) => {
    const paths = c.lessons.map((l) => `${m.slug}/${c.slug}/${l.slug}`);
    for (const lp of paths) statusCounts[lessons[lp]!.status]++;
    const { lessons: _omit, ...rest } = c;
    return { ...rest, path: `${m.slug}/${c.slug}`, lessons: paths };
  });
  const { chapters: _c, ...rest } = m;
  return { ...rest, chapters, lessonCount: chapters.reduce((n, c) => n + c.lessons.length, 0), statusCounts };
});

const index: CurriculumIndex = {
  generatedAt: new Date().toISOString(),
  modules: indexedModules,
  lessons,
  lessonOrder,
  glossary,
};

const search: SearchRecord[] = [
  ...indexedModules.map((m) => ({
    id: `m:${m.slug}`,
    kind: "module" as const,
    title: `${m.code} · ${m.shortTitle}`,
    text: `${m.title} ${m.why}`,
    href: `/learn/${m.slug}/`,
    context: "Module",
  })),
  ...lessonOrder.map((p) => {
    const l = lessons[p]!;
    const m = indexedModules.find((x) => x.slug === l.moduleSlug)!;
    const c = m.chapters.find((x) => x.slug === l.chapterSlug)!;
    const hasPage = statusRank(l.status) >= statusRank("draft");
    return {
      id: `l:${p}`,
      kind: "lesson" as const,
      title: l.title,
      text: [...(l.outline ?? []), ...l.headings.map((h) => h.text)].join(" · "),
      href: hasPage ? `/learn/${p}/` : `/learn/${m.slug}/${c.slug}/#${l.slug}`,
      context: `${m.shortTitle} › ${c.title}`,
      status: l.status,
    };
  }),
  ...glossary.map((t) => ({
    id: `t:${t.id}`,
    kind: "term" as const,
    title: t.term,
    text: `${t.definition} ${(t.aliases ?? []).join(" ")}`,
    href: `/glossary/#${t.id}`,
    context: "Glossary",
  })),
];

fs.mkdirSync(path.join(ROOT, "src/generated"), { recursive: true });
fs.mkdirSync(path.join(ROOT, "public/generated"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "src/generated/curriculum.json"), JSON.stringify(index));
fs.writeFileSync(path.join(ROOT, "public/generated/search.json"), JSON.stringify(search));

// ---------- Report ----------
const totals = emptyCounts();
for (const p of lessonOrder) totals[lessons[p]!.status]++;
console.log(
  `Curriculum: ${modules.length} modules, ${lessonOrder.length} lessons ` +
    `(${LESSON_STATUSES.map((s) => `${totals[s]} ${s}`).join(", ")}), ${glossary.length} glossary terms`,
);
if (unoutlined) console.log(`  info  ${unoutlined} planned lessons have a title but no outline yet`);
for (const w of warnings) console.warn(`  warn  ${w}`);
for (const e of errors) console.error(`  ERROR ${e}`);
if (errors.length || (strict && warnings.length)) {
  console.error(`\n✗ Content validation failed: ${errors.length} error(s), ${warnings.length} warning(s)${strict ? " (strict)" : ""}`);
  process.exit(1);
}
console.log("✓ Content valid");
