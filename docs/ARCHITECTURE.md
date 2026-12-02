# Architecture

Status: **Proposed (Phase 1)**. Decisions marked 🔬 need a short technical spike at the start of Phase 2.

---

## 1. Key decisions at a glance

| # | Decision | Choice | Why |
|---|---|---|---|
| D1 | Rendering model | **Fully static site** (Next.js `output: 'export'`) | No backend needed. Deploys to any CDN (Vercel, Netlify, GitHub Pages, S3). Fast, cheap, cacheable. |
| D2 | Framework | **Next.js 16.x App Router + React 19 + TypeScript (strict)** | File routing, `generateStaticParams`, mature MDX support, server components shrink client JS for prose-heavy pages. |
| D3 | Curriculum source of truth | **YAML manifests** (structure, order, prerequisites, status) **+ MDX lesson bodies** | Planned lessons can appear in the roadmap with outlines and no placeholder pages. The structure is machine-validated. |
| D4 | Lesson format | **MDX** compiled at build with `@mdx-js/mdx` inside React Server Components (`@next/mdx` is unavailable in the npm registry used here) | Markdown prose plus reusable React teaching components. |
| D5 | Code highlighting | **Shiki** at build time (`@shikijs/rehype` + `@shikijs/transformers`) | Zero client JS, VS Code-grade grammars, line focus/diff/highlight annotations. |
| D6 | Code examples | **Real `.java` files** in `examples/`, compiled and run by a script on **JDK 21** (the installed LTS; project baseline). Outputs are snapshotted and imported into lessons. | Makes "never fabricate output" mechanically true. |
| D7 | Visualizations | **Trace-based simulation engine** (pure TS) + React renderers + shared `Stepper` | Enables play/pause/step-back/reset/scrub, unit-testable correctness, consistent controls everywhere. |
| D8 | Diagrams | **Mermaid** (sequence/flow, lazy, theme-aware) · **React Flow `@xyflow/react`** (clickable architecture) · **custom SVG** (memory/structures) | Each tool used where it fits best (see VISUALIZATION_GUIDELINES). |
| D9 | Animation | **Motion** (`motion/react`, formerly Framer Motion), with `prefers-reduced-motion` respected | Layout animations for structures (buckets, stacks, queues). |
| D10 | Editor | **Monaco**, lazy-loaded **only** on Playground/Exercise pages | ~2–3 MB. Never on normal lesson pages. |
| D11 | Search | **MiniSearch** over a build-time JSON index (lesson titles, outlines, headings, glossary) + **cmdk** command palette | Static, no server. (Pagefind is unavailable in the registry.) |
| D12 | Progress | **localStorage**, versioned schema, wrapped store (Zustand + persist), export/import JSON | Local-first and resilient to storage being unavailable. |
| D13 | Styling | **Tailwind CSS v4** + CSS-variable design tokens + **shadcn/ui** (Radix primitives) | Accessible primitives, tokens shared by UI and visualizations. |
| D14 | Math | **KaTeX** via `rehype-katex`, only where useful (complexity, hashing math) | Build-time rendering. |
| D15 | Quality gates | `content:validate`, `examples:verify`, Vitest (sim engines), Playwright + axe (routes/a11y), link checker | Keeps content honest as the site grows to hundreds of lessons. |

Versions are verified at Phase 2 start with `npm view <pkg> version` and pinned exactly in `package.json`.

---

## 2. Repository structure

```
/
├─ docs/                         # Planning docs (this folder)
├─ content/
│  ├─ curriculum/                # Source of truth for structure
│  │  ├─ modules.yaml            # Module order + metadata
│  │  └─ m01-jvm.yaml …          # Chapters + lessons (id, title, status, prereqs, outline, viz, sources)
│  ├─ lessons/
│  │  └─ m01-jvm/c02-class-loading/l03-linking.mdx
│  ├─ glossary/terms.yaml        # Every technical term: definition, introducedIn (lesson id)
│  ├─ quizzes/…                  # Optional: quiz data as YAML if not inline in MDX
│  └─ case-study/                # Bookshelf evolution-thread snippets per stage
├─ examples/                     # Real Java sources, one folder per lesson
│  └─ m01-jvm/…/StackVsHeap.java (+ expected-output snapshot generated)
├─ scripts/
│  ├─ validate-content.ts        # Schema, prereq DAG, glossary, sources, DoD checks
│  ├─ verify-examples.ts         # javac + java on JDK 21 → snapshots
│  └─ build-index.ts             # curriculum.generated.json, search records, prev/next
├─ src/
│  ├─ app/
│  │  ├─ page.tsx                          # Home / Dashboard
│  │  ├─ roadmap/page.tsx
│  │  ├─ learn/[module]/page.tsx           # Module overview
│  │  ├─ learn/[module]/[chapter]/page.tsx # Chapter overview
│  │  ├─ learn/[module]/[chapter]/[lesson]/page.tsx
│  │  ├─ playground/[viz]/page.tsx         # Standalone visualizations
│  │  ├─ challenges/ · interview/ · glossary/ · bookmarks/ · progress/ · search/
│  │  └─ layout.tsx
│  ├─ components/
│  │  ├─ layout/        # AppShell, Header, LeftNav, RightRail, MobileDrawer
│  │  ├─ navigation/    # Breadcrumb, PrevNext, CommandPalette, CurriculumTree
│  │  ├─ lessons/       # Objectives, Prereqs, AnalogyBlock, Callout, SpecVsImpl, History, Summary, RelatedLessons, Term, Source
│  │  ├─ code/          # CodeExample, CodeComparison, CodeWalkthrough, SourceTour, OutputBlock
│  │  ├─ diagrams/      # Mermaid, FlowDiagram (React Flow), DiagramFrame
│  │  ├─ visualizations/
│  │  │  ├─ engine/     # Stepper, Timeline, useTrace, FidelityBadge, VizFrame
│  │  │  └─ hashmap/ jvm-memory/ thread-lifecycle/ http-flow/ …
│  │  ├─ quizzes/       # Quiz, PredictOutput, SpotTheBug, ScenarioQuestion, InterviewQuestion
│  │  ├─ progress/      # CompleteButton, BookmarkButton, ModuleProgress, ResumeCard
│  │  └─ ui/            # shadcn/ui generated primitives
│  ├─ lib/
│  │  ├─ curriculum/    # Typed loaders over generated index; prev/next; prerequisite resolution
│  │  ├─ progress/      # Store, schema, migrations, export/import
│  │  ├─ search/
│  │  └─ sim/           # Pure simulation models (no React): hashmap.ts, jvm-memory.ts …
│  ├─ types/
│  └─ styles/           # tokens.css, prose.css
└─ tests/  (e2e/, a11y/)
```

Notes:
- `content/` sits **outside `src/`** so authors never touch application code. That keeps content separate from logic.
- `lib/sim/` is **framework-free TypeScript**. Each simulation can be unit-tested against known JDK behavior (e.g. HashMap bucket indices for given keys).

---

## 3. Content model

### 3.1 Curriculum manifest (YAML, per module)

```yaml
id: m01-jvm
order: 1
title: How Java Runs — JVM Internals
tagline: From .java to machine code, and everything in between
evolutionStage: 1
chapters:
  - id: c02-class-loading
    title: The Class Loader Subsystem
    lessons:
      - id: l03-linking
        title: Linking — Verification, Preparation, Resolution
        status: planned            # planned | outlined | draft | review | complete
        depth: core                # core | deep-dive | optional
        estMinutes: 25
        prerequisites: [m01-jvm/c02-class-loading/l02-loading]
        introducesTerms: [verification, constant-pool, symbolic-reference]
        outline:                   # Visible on roadmap even when status=planned
          - Why the JVM refuses to trust bytecode
          - Verification (type checking, stack map frames)
          - Preparation (static fields get default values)
          - Resolution (symbolic → direct references; lazy vs eager)
        layers: [1, 2, 3, 4, 5, 7, 8, 9, 10]   # Onion layers covered (see CONTENT_GUIDELINES §1)
        skipLayers: { 6: "Covered in M01.C3.L5 (initialization)" }
        visualizations: [class-loading-pipeline]
        sources:
          - { label: "JVMS §5.4 Linking", url: "https://docs.oracle.com/javase/specs/jvms/se21/html/jvms-5.html#jvms-5.4" }
        javaVersion: "21"
```

### 3.2 Lesson body (MDX)

The MDX holds **only teaching content**. Metadata comes from the manifest. Sections use components so structure is consistent and machine-checkable:

```mdx
<Objectives />                       {/* rendered from manifest */}
<Prerequisites />

## Why does this exist?
…problem-first narrative…

<Analogy title="Airport security">…</Analogy>

## How it works inside
<SpecVsImpl spec="JVMS requires…" impl="HotSpot performs verification…" />

<Viz id="class-loading-pipeline" preset="linking" />

<CodeExample src="m01-jvm/c02/StaticInitOrder.java" output walkthrough />

<Quiz id="linking-check" />
<Summary>…</Summary>
```

### 3.3 Generated index

`scripts/build-index.ts` produces `curriculum.generated.json`. It contains flattened ordering, prev/next, breadcrumbs, prerequisite graph, per-module counts by status, and search records. The UI only ever reads this typed index.

### 3.4 Validation rules (`npm run content:validate`, runs in CI and pre-build)

1. Manifest conforms to Zod schema. IDs are unique and slug-safe.
2. Every lesson with status ≥ `draft` has an MDX file. A `planned` lesson **must not** have one, which prevents placeholders.
3. Prerequisite graph is a DAG, and every prerequisite comes **earlier** in the linear order (or is explicitly flagged `crossLink`).
4. Every `<Term id>` exists in glossary. A term must be introduced (`introducedIn`) at or before the first lesson that uses it.
5. Status `review`/`complete` requires ≥1 source, the required sections present (see CONTENT_GUIDELINES), a quiz, and verified examples.
6. Every `<CodeExample output>` references a snapshot produced by `examples:verify`.
7. Every `<Viz>` id is registered and declares its fidelity level.

---

## 4. Routing strategy

| Route | Page | Generated from |
|---|---|---|
| `/` | Dashboard: resume card, journey map, module progress, recently visited | index + progress |
| `/roadmap` | Full journey with evolution stages, all modules → chapters → lessons with status | index |
| `/learn/[module]` | Module overview: why this module, what you'll be able to do, chapter list, prerequisite modules | manifest |
| `/learn/[module]/[chapter]` | Chapter overview + lesson list with outlines | manifest |
| `/learn/[module]/[chapter]/[lesson]` | Lesson page (only for status ≥ `draft`; planned lessons render an outline card in overviews instead) | MDX |
| `/playground` · `/playground/[viz]` | Gallery and full-screen standalone visualizations | viz registry |
| `/challenges` | Coding/debugging exercises aggregated across lessons | manifest tags |
| `/interview` | Interview questions aggregated, filterable by module/difficulty | MDX-extracted |
| `/glossary` · `/glossary#term` | Terms linked to the lesson that introduces them | glossary.yaml |
| `/search`, `/bookmarks`, `/progress` | Client pages over static data + localStorage | — |

Slugs drop numeric prefixes for readability (`/learn/jvm/class-loading/linking`). The manifest keeps the ordering. `draft` lessons are visible behind a "Draft" badge in development builds and hidden from production nav (configurable).

---

## 5. Layout architecture

```
┌──────────────────────── Header: logo · search (⌘K) · theme · progress ────────────────────────┐
│ LeftNav (280px)         │ Main (prose max ~72ch; "wide" blocks break out to ~1100px)  │ RightRail (240px) │
│ • Module tree           │ Breadcrumb                                                  │ • On this page    │
│ • Chapter/lesson items  │ Title · est. time · depth · Java version                    │ • Key concepts    │
│   with ✓ / ◐ / ○ status │ Objectives · Prerequisites                                  │ • Related lessons │
│ • Collapse/expand       │ …lesson…                                                    │ • Module progress │
│                         │ Mark complete · Bookmark · Prev/Next                         │                   │
└─────────────────────────┴─────────────────────────────────────────────────────────────┴───────────────────┘
```
- ≥1280px: three columns. 1024–1279: right rail collapses into an "On this page" dropdown. <1024: left nav becomes a drawer.
- Reading progress bar at the top of lesson pages.

---

## 6. Visualization architecture (summary; full spec in VISUALIZATION_GUIDELINES.md)

```ts
// lib/sim/types.ts
export type Fidelity = 'spec' | 'impl' | 'model';

export interface TraceStep<S> {
  state: S;                          // immutable snapshot
  label: string;                     // short title for the timeline
  narration: string;                 // what is happening + why (also aria-live text)
  codeLines?: number[];              // lines to highlight in the synced code panel
  focus?: string[];                  // element ids to emphasize
  fidelity?: Fidelity;               // per-step override (e.g. "this resize detail is HotSpot-specific")
}

export interface Simulation<Input, S> {
  id: string;
  fidelity: Fidelity;
  javaVersion?: string;
  initialInput: Input;
  run(input: Input): TraceStep<S>[];  // pure, deterministic
}
```
- **Engine:** `useTrace(sim, input)` memoizes the trace. `<Stepper>` gives play/pause/next/prev/reset/speed/scrub and keyboard shortcuts.
- **Renderers:** pure `(state, level: 'simple' | 'advanced') => JSX`.
- **Registry:** `visualizations/registry.ts` maps ids to lazy imports, so each viz is code-split.
- **Testing:** sims are unit-tested against values taken from real JDK runs (e.g. `examples/` programs that print bucket indices via reflection-free calculation).

---

## 7. Progress & local storage

```ts
// key: "bj:v1:progress"
interface ProgressStateV1 {
  version: 1;
  lessons: Record<LessonId, { status: 'visited' | 'completed'; completedAt?: string; lastVisitedAt: string; scrollPct?: number }>;
  quizzes: Record<QuizId, { bestScore: number; attempts: number }>;
  bookmarks: { lessonId: LessonId; anchor?: string; createdAt: string }[];
  recent: LessonId[];                // MRU, max 20
  preferences: { vizLevel: 'simple' | 'advanced'; reducedMotion?: boolean };
}
```
- Theme preference is handled by `next-themes` under its own key.
- All storage access goes through one adapter with try/catch. If storage is unavailable (private mode), the site falls back to in-memory with a subtle notice.
- Versioned migrations (`migrate(v0 → v1)`) run on load. Lesson IDs are stable. If an ID is renamed, the manifest keeps `aliases` so progress isn't lost.
- **Export/Import progress** (JSON download/upload) on `/progress`. This is the local-first backup story.
- "Completed" is the learner's explicit action. Completion % per module = completed / lessons with status ≥ `draft`.

---

## 8. Search

- **Pagefind** runs after `next build` over `out/`. It indexes lesson prose with weighting (titles, headings, glossary terms) and loads results lazily on `/search`.
- **Command palette (⌘K)** searches a small generated JSON of lesson titles, glossary terms and visualizations for instant navigation.

---

## 9. Code execution strategy

| Phase | Approach | Honesty guarantee |
|---|---|---|
| v1 | **Verified examples**: real Java compiled/run by `verify-examples` on JDK 21; output snapshots shown. **Trace playback** for step-by-step execution. | Output is real. Simulations carry fidelity badges. |
| v2 (evaluate) | In-browser JVM (e.g. CheerpJ, or a WASM-compiled JVM) for small programs in the Playground | Clearly labeled as "real JVM in browser" only if it is. |
| v3 (evaluate) | Remote sandboxed runner (container per run, time/memory limits) | Requires a backend, so it is outside the initial static scope. |

---

## 10. Performance budget

- Lesson page: ≤ 120 KB JS (gzip) before any visualization is loaded. Visualizations, Mermaid, React Flow and Monaco are lazy, loaded on viewport or interaction.
- LCP < 1.5 s on a mid-range device. No layout shift from diagrams (reserved aspect-ratio frames).

## 11. Accessibility

- WCAG 2.2 AA. Every visualization has keyboard controls, an `aria-live` narration region, and a **text transcript** of the steps.
- `prefers-reduced-motion` replaces animations with instant state changes. Stepping still works.
- Color is never the only channel. Memory regions and states also use labels and patterns.

## 12. Testing & CI

| Layer | Tool | What |
|---|---|---|
| Content | `content:validate` | Manifest schema, DAG, glossary, DoD |
| Examples | `examples:verify` (JDK 21 in CI) | Compile, run, snapshot diff |
| Simulations | Vitest | Trace correctness vs JDK-derived fixtures |
| Components | Vitest + Testing Library | Stepper, Quiz, progress store |
| E2E | Playwright | All routes render; nav; progress/bookmark persistence |
| A11y | `@axe-core/playwright` | Every lesson route |
| Links | `lychee` or custom | Internal anchors + external sources |
| Build | `next build` + Pagefind | Static export succeeds; no console errors |

## 13. Version policy

| Technology | Target | Notes |
|---|---|---|
| Java | **21 (LTS)** for all examples and verified output (the JDK installed on the dev machine; decided 2026-11-30) | Spec and doc links point to Java SE 21. Newer features (22–25+, e.g. scoped values, compact object headers, compact source files; Structured Concurrency final in JDK 28) are taught with a "Newer Java" version badge and code only. Their output is never shown, because it can't be verified on JDK 21. |
| Spring Framework / Boot | **7.x / 4.x** (latest patch at authoring time) | Boot 4: Jackson 3, modularized auto-configuration. Explain `javax.*` → `jakarta.*` for learners reading older material. |
| Jakarta EE | **11** (Servlet 6.1, Persistence 3.2) | |
| Tomcat | **11.x** | Implements Servlet 6.1 |
| Hibernate ORM | **7.x** | Implements Jakarta Persistence 3.2 |
| Kafka | **4.x** | KRaft only (ZooKeeper removed). Teach ZooKeeper only as history. |
| Database | **PostgreSQL** (current major) | Used for all SQL/JDBC/JPA examples |
| Redis | Current stable | Mention the Valkey fork neutrally |

Each lesson records the `javaVersion` (and framework version) it was verified against. A yearly review re-validates version-sensitive lessons, which are tagged `versionSensitive: true`.
