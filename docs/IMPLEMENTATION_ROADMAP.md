# Implementation Roadmap

Strategy: **foundation → engine → one excellent vertical slice (JVM) → replicate module by module**, with validation as a gate after every module, not only at the end.

Each phase has **exit criteria**. A phase is not done because its files exist.

---

## Phase 1 — Discovery & planning ✅ (this phase)
- Repository inspected (empty). Git initialized.
- Planning documents created in `docs/`.
- Versions researched (Java 25 LTS / 27 current; Spring Boot 4.x / Framework 7; Jakarta EE 11; Hibernate 7.x; Kafka 4.x; Next.js 16.x).
- **Exit:** user approves curriculum, architecture and open decisions (see PROGRESS.md).

---

## Phase 2 — Website foundation
**Goal:** a production-quality shell with the content pipeline, proven on 3 representative real lessons.

### 2.0 Spikes (≤ 1 day each, results recorded in PROGRESS decision log)
- MDX pipeline with `output: 'export'` + Turbopack (`@next/mdx` vs alternatives). Must support importing components, Shiki rehype, and dynamic lesson routes.
- Pagefind indexing of the exported site.
- `examples:verify` on local JDK 25 + CI image.

### 2.1 Project setup
- Next.js 16 + TS strict + Tailwind v4 + shadcn/ui + ESLint/Prettier; exact versions pinned.
- `content/` + manifests + Zod schemas; `scripts/validate-content.ts`, `scripts/build-index.ts`.
- `examples/` + `scripts/verify-examples.ts` (javac/java, snapshot outputs).
- CI: typecheck, lint, content:validate, examples:verify, unit tests, build.

### 2.2 Shell & navigation
- AppShell, Header (search trigger, theme toggle, progress), LeftNav (curriculum tree with status), RightRail (TOC with scroll-spy, key concepts, related), mobile drawer.
- Breadcrumbs, Prev/Next, keyboard shortcuts (⌘K, `[`/`]` prev/next lesson).

### 2.3 Pages
- Dashboard (resume, journey map, module progress, recent), Roadmap (evolution stages + all modules, planned outlines visible), Module overview, Chapter overview, Lesson page, Glossary, Bookmarks, Progress (with export/import), Search.

### 2.4 Lesson components (v1)
- Objectives, Prerequisites, Callout family (Note/Tip/Mistake/Danger/DeepDive/History), Analogy, SpecVsImpl, Fidelity, Term (+ popover), Source/References, CodeExample (+ verified Output), CodeWalkthrough, CodeComparison, SourceTour, Mermaid, Quiz, PredictOutput, InterviewQuestion, Exercise, Summary, Connections.

### 2.5 Progress & bookmarks
- Versioned localStorage store, migrations, safe adapter, export/import.

### 2.6 Representative sample lessons (real content, full DoD)
1. **M01.C4.L4 Stack vs heap with real code** (memory-heavy, will host `jvm-memory`).
2. **M03.C4.L3 HashMap put() step by step** (algorithm-heavy, will host `hashmap`).
3. **M05.C3.L1 What HTTP is** (protocol/sequence-heavy).

These three stress-test the content schema across very different lesson types. Until Phase 3, visualization slots show a static diagram fallback.

**Exit criteria**
- `next build` static export succeeds; Lighthouse ≥ 95 perf/a11y on a lesson page; axe clean.
- Validator catches: missing prereq, undefined term, placeholder MDX for planned lesson, missing sources.
- Progress/bookmarks survive reload; export→import round-trips.
- The 3 sample lessons pass the Definition of Done.
- **User review of look & feel and lesson experience.**

---

## Phase 3 — Visualization engine
**Goal:** the reusable engine plus the 7 P1 visualizations, each proven inside a real lesson.

1. Engine: `Simulation` types, `useTrace`, `<Stepper>`, `<VizFrame>`, FidelityBadge, transcript, registry + lazy loading, reduced-motion handling.
2. Renderers: memory (stack/heap graph), bucket array/structure, state machine, sequence/swim-lane, container graph, clickable flow (React Flow).
3. P1 visualizations: `jvm-memory`, `hashmap`, `thread-lifecycle`, `http-request-response`, `servlet-lifecycle`, `ioc-container`, `dispatcher-servlet`.
4. `/playground` gallery + `/playground/[id]` full-screen pages.
5. Vitest suites with JDK-derived fixtures (`hashmap`, `jvm-memory` presets).

**Exit:** all 7 meet the viz DoD (VISUALIZATION_GUIDELINES §9). Engine API frozen (v1). User review.

---

## Phase 4 — Curriculum development (module by module)

### 4a. ★ Milestone: M01 — JVM Internals, complete (the validation slice)
Per-module workflow (applies to every module):
1. **Research:** gather primary sources per lesson. Update manifest `sources`, `outline`, `introducesTerms`.
2. **Prerequisite audit:** run validator. Add glossary terms and fix ordering.
3. **Outlines → drafts** chapter by chapter (not the whole module at once).
4. **Examples** written and verified on JDK 25.
5. **Diagrams + P2 visualizations** for the module.
6. **Assessments** (quiz, predict-output, interview, exercises).
7. **Audit pass** ("strict Java architect + strict educator" prompt) → fix → re-validate.
8. **Beginner pass** (read assuming only prerequisites) → fix.
9. Mark lessons `complete`; update the coverage report in PROGRESS.md.

**M01 exit:** all non-optional lessons `complete`. A reader with only M00 knowledge can explain the 4 milestone outcomes in PROJECT_VISION §6. **User review before continuing.** Template/engine improvements from this review are folded back before M02.

### 4b. M00 Orientation (small, quick) and M02 Language Deep Dive
### 4c. M03 Data Structures & Collections (P2 vizzes: arraylist, linkedlist, treemap, pq, hashset)
### 4d. M04 Concurrency
### 4e. M05 Networking & the Web

---

## Phase 5 — Advanced Java ecosystem
Same per-module workflow, in order: **M06 Databases & JDBC → M07 Servlets/JSP/Tomcat → M08 Design & Patterns → M09 Spring → M10 Spring Boot → M11 Persistence → M12 Security → M13 Build/Test → M14 Microservices → M15 Production → M16 System Design → Capstone.**

Framework modules additionally require the "Life before X" lesson and Bookshelf evolution checkpoint code (kept in `content/case-study/stage-N`, built and verified in CI where feasible).

---

## Phase 6 — Quality & completeness (continuous + final)
Run after each module (lightweight) and before launch (full):
- Navigation, all routes, internal links + external source links.
- Examples re-verified; diagram rendering in both themes; console errors.
- Responsive layouts (360 / 768 / 1280 / 1920).
- Search relevance spot checks; progress/bookmark persistence.
- Accessibility (axe + manual keyboard/screen-reader pass on visualizations).
- Technical accuracy re-audit of `versionSensitive` lessons.
- Curriculum coverage report (PROGRESS.md) and gap review against the original brief.
- Build & deploy (static export → Vercel or any static host).

---

## Later (post-v1, evaluate)
- In-browser JVM in Playground (CheerpJ / WASM JVM); remote sandboxed runner (needs backend).
- Spaced-repetition review of quiz items.
- Optional accounts + sync (only if learners ask for cross-device progress).
- Content translations.

## Risk register

| Risk | Mitigation |
|---|---|
| Content volume (~580 lessons) leads to shallow lessons | Status workflow + DoD + validator; learners see "planned" instead of padding; module-by-module gates |
| Technical inaccuracy in internals | Primary-source rule, fidelity labels, JDK-fixture tests, audit pass per module |
| Version drift (JDK 28, Boot 4.x/5) | `versionSensitive` tags, version policy, yearly review |
| Visualizations become bespoke one-offs | Frozen engine API after Phase 3; renderer reuse; viz DoD |
| Bundle bloat (Mermaid, React Flow, Monaco) | Lazy chunks, per-page budgets, Monaco only in Playground |
| MDX + static export friction in Next 16 | Phase 2.0 spike with fallback options documented |
