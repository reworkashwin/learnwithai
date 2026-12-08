# Progress

_Last updated: 2026-12-03_

## Current phase
**Phase 4: Core curriculum. Milestone: M02 Java Language Deep Dive.** M01's 46 lessons stay complete. M02 Chapters 1 and 2 are complete (`java.lang.Object`, Strings). Next: Chapter 3, Primitives and wrappers. M00 stays planned.

## Phase checklist
| Phase | Status | Notes |
|---|---|---|
| 1. Discovery & planning | ✅ Done | Planning docs in `docs/`; Onion method merged |
| 2. Website foundation | ✅ Done (approved) | See Phase 2 status below |
| 3. Visualization engine | ✅ Done (approved) | 7 P1 visualizations, 29 tests against real runs |
| 4. Core curriculum (M00–M05) | 🔨 In progress | M01 JVM complete (46/46). M02 C1 java.lang.Object complete (4/4). M02 C2 Strings complete (6/6). Next: C3 primitives. |
| 5. Advanced ecosystem (M06–M16, Capstone) | ⏳ Not started | |
| 6. Quality & completeness | ⏳ Continuous | |

## Phase 4 status: M01 JVM Internals

Workflow per chapter: research primary sources, write verified examples, write lessons to the teacher + onion standard, validate, check in a real browser, then **independent review by the lesson-reviewer agent → fixes → re-review** until no blocker/major remains.

| Chapter | Lessons | Status |
|---|---|---|
| C1 The big picture | Why Java has a virtual machine · JDK vs JRE vs JVM · The journey of Hello.java · Java version history and release cadence | ✅ complete (2–3 independent review rounds; round 1 found an observer-effect class count, 726 → really ~430) |
| C2 Bytecode and class files | What javac actually produces · Class file structure · The operand stack and local variables · Method invocation bytecodes · invokedynamic | ✅ complete (2 independent review rounds, all blocker/major findings fixed) |
| C3 The class loader subsystem | Loading · The class loader hierarchy · Linking: verification · Linking: preparation and resolution · Initialization · Initialization edge cases · Custom class loaders and why frameworks need them | ✅ complete (3 review rounds. Round 1: 6 blockers fixed, e.g. invented ldc→loader trace, verification trigger is getMethod not invoke; round 2: placeholder link, JLS-vs-JVMS superinterface disagreement, missing Recaps) |
| C4 Runtime data areas | Overview · The Java stack and stack frames · The heap · Stack vs heap with real code (✅) · PC register and native method stack · Method area and Metaspace · Code cache and direct memory | ✅ complete (2 review rounds. L1–L3 round 1: SOE trace not built by the constructor, exactly-half-region not humongous, statics contradiction; round 2: minors only. L5–L7 round 1: wrong source files, unverified exercise solutions, code-cache-full and OSR mechanics corrected; round 2: minors only) |
| C5 Objects inside the JVM | What new really does · Object memory layout (HotSpot) · Arrays in memory · Fast allocation: TLABs and bump-the-pointer · References and reachability | ✅ complete (2–3 review rounds; e.g. finalizer slow-path claim false under default flags, viz tests mutation-hardened to catch 15 bug classes, TLAB log's last line is the DestroyJavaVM thread, scope-vs-reachability demo had to keep the call un-inlined so the oop-map explanation is true; L2/L3: JVMS §2.7 note omitted, JOL's guessed class-pointer shift corrected with HotSpot's own log, 2-D array footprint and retained-size quiz fixed with real runs) |
| C6 Garbage collection | Why automatic memory management · GC roots and reachability analysis · Core algorithms · Generational hypothesis · Stop-the-world, safepoints · G1 · ZGC and low-latency collection · Reading GC logs · Memory leaks · Reference types | ✅ complete. L10's second review passed after the phase table was corrected: final references are not cleared in the first phase. |
| C7 The execution engine | Interpreter · JIT and tiered compilation · What the JIT optimizes · Why microbenchmarks lie · AOT, CDS and startup | ✅ complete. L5 passed once the CDS log was no longer treated as proof that `main` was interpreted. |
| C8 Putting it together | Trace a full program run · JVM tools · Module review | ✅ complete. Second review was minor-only: frames after inlining, the `JFR.dump` hint depends on a missing duration, `<clinit>` is six instructions, and the recording has several humongous-allocation events plus one compaction pause. `(16M)` stays committed capacity. |

Chapter 1 highlights, all from real runs: a JDK 21 class rejected by the installed JDK 17 (`UnsupportedClassVersionError`) and fixed with `--release 17`; a 40 MB `jlink` runtime vs the 331 MB JDK; about 430 classes loaded before `Hello` (measured from outside with `-Xlog:class+load`; asking the MXBean from inside reports 726, an observer effect the lesson now teaches); and String Templates running as a JDK 21 preview, then withdrawn in JDK 23 (JEP 465).

Chapter 2 highlights, all from real runs and real `javap`: desugaring of concat/for-each/boxing/string switch; the class file decoded byte by byte (`ca fe ba be`, version 65, constant pool); the **bytecode stepper**, which executes the real `javac` output of `StackMachine` and is tested against the JVM's results (including `int` overflow and two-slot longs); all five invoke instructions; overloading vs overriding in bytecode; the same class compiled with `--release 8` (synthetic `access$000` + `invokespecial`) vs Java 21 (nestmates, `invokevirtual`, JEP 181); `invokedynamic` BootstrapMethods, real `LambdaMetafactory` source, and lambda linking behavior (cached non-capturing instance, per-call-site hidden classes).

Chapter 3 highlights, all from real runs: HotSpot's own `-Xlog:class+load` / `class+init` / `class+resolve` logs showing lazy loading, verification just before initialization, and lazy resolution per constant-pool entry; bytecode forged with JDK 21's internal ASM to get real `VerifyError`s (type confusion, stack underflow, missing StackMapTable); preparation's default values observed from a static initializer; every JLS §12.4.1 trigger and non-trigger; 8 threads racing one `<clinit>`; circular initialization; the stale-constant bug reproduced with the real javac (`MAX_CART = 10` folded into the concat recipe); `NoClassDefFoundError` cause on JDK 11 vs 17/21; class identity (`Book cannot be cast to Book`); two library versions and a hot reload in one JVM; Tomcat 11's real child-first `loadClass`.

## Phase 3 status

**Engine:** `src/lib/sim/*` are pure simulations (input → immutable trace). `VizShell` provides play/pause/step/scrub/speed, keyboard control, aria-live narration, a transcript, Simple/Advanced views, full screen, and a real-source code panel synced per step. Each visualization is its own lazily loaded chunk. `<Viz id>` works in MDX, and `/playground` hosts all of them.

**Tests:** `npm test` runs Node's built-in test runner via tsx (replacing Vitest, which the npm mirror can't install). There are 29 tests. Each simulation is compared with **ground truth from real runs**, captured by `examples:verify` from `examples/_fixtures/*`:

| Visualization | Verified against | What must match |
|---|---|---|
| `hashmap` | OpenJDK 21.0.11 `java.util.HashMap` (reflection fixture) | capacity, threshold, size, return values, chain order and the **exact red-black tree** (parent/left/right/color) after each of ~100 ops; mutation-tested |
| `jvm-memory` | JDK 21 running the same programs (generated fixture) | printed output for every preset, incl. string-literal interning and NPE |
| `thread-lifecycle` | a real thread on JDK 21 (`getState()` checkpoints) | NEW → BLOCKED → WAITING → BLOCKED → TIMED_WAITING → TERMINATED, IllegalThreadStateException |
| `http-request-response` | the real raw-socket exchange from the HTTP lesson | request (88 bytes) and response (131 bytes) byte-identical; UTF-8 Content-Length |
| `servlet-lifecycle` | embedded **Tomcat 11.0.29** | full lifecycle event log |
| `ioc-container` | **Spring Framework 7.1.0** | creation/initialization/destruction order; NoUnique/NoSuchBean/CurrentlyInCreation exceptions and messages |
| `dispatcher-servlet` | **Spring MVC 7.1.0 in Tomcat 11.0.29** | filter/interceptor/controller/exception-handler call order for 4 requests |

**Supporting infrastructure:** `examples/deps.lock.yaml` + `npm run deps:fetch` (pinned Maven Central jars, SHA-1 verified, cached in `.cache/`); a `// @deps:` directive for examples; `source:extract` now also pulls Spring and Tomcat source from `-sources` jars, verified identical to the GitHub tags `v7.1.0` and `11.0.29`.

**Embedded in lessons:** `hashmap` (HashMap put), `jvm-memory` (Stack vs heap), `http-request-response` (What HTTP is). The other four live in the Playground until their lessons are written.

**Browser check:** every step of every visualization renders in both views (376 renders), all 31 presets run, there are no console errors, and there's no horizontal overflow at 390px.

**Real-world findings to reuse in future lessons:** inside a servlet, an unqualified `log(...)` resolves to `GenericServlet.log()`; Spring 6+ needs `-parameters` (or explicit names) for `@PathVariable`; `notify()` leaves the waiter BLOCKED, not RUNNABLE, while the notifier holds the lock; for `@ResponseBody`, the body is written before `postHandle()`.

## Phase 2 status

**Done (verified by build plus headless-Chrome checks, no console errors):**
- Next.js 16.4 static export, TypeScript strict, Tailwind v4 tokens (light/dark), self-hosted Inter / JetBrains Mono.
- Content pipeline: YAML manifests (imported from CURRICULUM.md, now the source of truth) + MDX via `@mdx-js/mdx` in RSC; `scripts/build-index.ts` validates schema, prerequisite order, no-placeholder rule, glossary use-before-introduction, example snapshots and the Definition-of-Done structure (all 10 layers declared or skipped with a reason).
- `scripts/verify-examples.ts`: runs every example on a real JDK and writes `.out.json` snapshots; lessons can only show those outputs.
- Pages: dashboard (resume card, journey by evolution stage), roadmap, module, chapter (planned lessons show outlines, no pages), lesson, glossary, bookmarks, progress (export/import/reset), search; 404.
- Lesson chrome: breadcrumb, objectives, prerequisite chips (✓ when completed), depth selector (Simple / Deep / Under the hood), layer sections, TOC with scroll-spy, key concepts, "connects to", references, complete/bookmark, prev/next, reading-progress bar.
- Components: Layer, Analogy (with "where it breaks"), callouts, DeepDive, Spec/Impl/Fidelity, Term popovers, CodeExample (verified output), code fences (Shiki dual theme), StepThrough + Frame (code-synced), MemoryDiagram, Quiz, PredictOutput, InterviewQuestion, Exercise/Hint/Solution, TraceThisLine, Summary, Preview, LessonLink.
- Progress store: versioned localStorage with a safe in-memory fallback, export/import; persistence verified across reload.
- Command palette (⌘K or /) with MiniSearch over all 580 lessons and the glossary.
- Sample lesson 1: **M01.C4.L4 Stack vs heap with real code**, rewritten to the teacher narration standard: two story-driven bugs, 6 predict-then-reveal points, a 13-step walkthrough narrated as what/why/what changed/notice, 4 what-if variations, 5 recaps, 6 verified examples, and real `javap` bytecode for main, replace and the constructor. Status: `review`.

**Sample lessons (all to the teacher narration standard, examples verified on JDK 21):**
- M01.C4.L4 **Stack vs heap with real code**: `complete` (reviewed and approved by you).
- M03.C4.L3 **HashMap put() step by step**: `review`. 7 verified examples, including `PeekInside`, which reads a real HashMap's private table with reflection. Real OpenJDK 21 source excerpts (`jdk-21.0.11-ga`) with exact line numbers. 8-step bucket walkthrough.
- M05.C3.L1 **What HTTP is**: `review`. A raw-socket HTTP exchange shown byte by byte, HttpClient/HttpServer, a thread blocked in `accept()` reporting `RUNNABLE`, checked against RFC 9110/9112.

**Added during the sample lessons:** Scenario, ThinkFirst, WhatIf, Recap, Bytecode (real javap), SourceExcerpt (real JDK source via `npm run source:extract`, pinned to tag), BucketDiagram, Sequence, HttpMessage. Code ligatures are off; long inline code wraps on phones.

**Known gaps (not blocking):**
- ~~Vitest can't be installed~~ Resolved in Phase 3 by using Node's built-in test runner (`npm test`).
- No Lighthouse or axe audit yet (no tooling installed). Manual checks pass: 390px phone width with no overflow, keyboard step-through, no console errors.
- Nothing has been committed to git yet (you chose to commit at the end).

## Curriculum coverage report

Status counts by lesson (`planned / outlined / draft / review / complete`). Pages existing does not count as done.

| Module | Chapters | Lessons | Planned | Outlined | Draft | Review | Complete |
|---|---|---|---|---|---|---|---|
| M00 Orientation & Toolchain | 3 | 16 | 16 | 0 | 0 | 0 | 0 |
| M01 JVM Internals ★ | 8 | 46 | 0 | 0 | 0 | 0 | 46 |
| M02 Java Language Deep Dive | 10 | 50 | 40 | 0 | 0 | 0 | 10 |
| M03 Data Structures & Collections | 9 | 47 | 46 | 0 | 0 | 0 | 1 |
| M04 Concurrency | 9 | 43 | 43 | 0 | 0 | 0 | 0 |
| M05 Networking & the Web | 6 | 30 | 29 | 0 | 0 | 0 | 1 |
| M06 Databases & JDBC | 7 | 32 | 32 | 0 | 0 | 0 | 0 |
| M07 Servlets, JSP & Tomcat | 8 | 33 | 33 | 0 | 0 | 0 | 0 |
| M08 Design & Patterns | 6 | 25 | 25 | 0 | 0 | 0 | 0 |
| M09 Spring Framework | 10 | 53 | 53 | 0 | 0 | 0 | 0 |
| M10 Spring Boot & REST | 8 | 39 | 39 | 0 | 0 | 0 | 0 |
| M11 Persistence | 8 | 34 | 34 | 0 | 0 | 0 | 0 |
| M12 Spring Security | 6 | 25 | 25 | 0 | 0 | 0 | 0 |
| M13 Build & Test | 4 | 19 | 19 | 0 | 0 | 0 | 0 |
| M14 Microservices | 9 | 41 | 41 | 0 | 0 | 0 | 0 |
| M15 Production | 7 | 27 | 27 | 0 | 0 | 0 | 0 |
| M16 System Design | 3 | 16 | 16 | 0 | 0 | 0 | 0 |
| Capstone | 1 | 4 | 4 | 0 | 0 | 0 | 0 |

_Once Phase 2 exists, this table is regenerated from the manifests by `scripts/build-index.ts`._

## Visualizations
P1: **7/7** · P2: 4/22 (`bytecode-stepper`, `class-loading-pipeline`, `object-creation`, `gc-algorithms`; `gc-generational` built, in review) · P3: 0/1

## Decision log
| Date | Decision | Rationale |
|---|---|---|
| 2026-11-30 | Fully static Next.js export; no backend in v1 | Brief: client-side learning platform; local-first progress |
| 2026-11-30 | YAML manifests + MDX bodies | Planned lessons visible without placeholder pages; machine-validated prerequisites |
| 2026-11-30 | Real Java examples verified on a real JDK; outputs snapshotted | "Never fabricate output" becomes mechanical |
| 2026-11-30 | Trace-based simulation engine | Step-back/scrub, testability, accessibility, consistent controls |
| 2026-11-30 | ~~Java 25 LTS baseline~~ (superseded below); Spring Boot 4.x / Framework 7; Jakarta EE 11; Hibernate 7.x; Kafka 4.x | Current stable LTS + framework generation as of Nov 2026 |
| 2026-11-30 | Split Core Java into M01 (JVM) + M02 (Language); add M00 Orientation | Original Module 01 was 50 topics; missing foundations |
| 2026-11-30 | Planning docs live in `docs/` | Keeps repo root clean for the Next.js app |
| 2026-11-30 | **Onion Learning Method** (10 layers) is the governing pedagogy; the 21 sections are folded into layers | Enforces progressive depth + language/JVM connection; arc per concept (chapter), mini-arc per lesson |
| 2026-11-30 | **Teacher narration standard** (CONTENT_GUIDELINES §2a): scenarios, predict-then-reveal, 4-part step narration, what-if variations, recaps, beginner→professional ladder; new components Scenario/ThinkFirst/WhatIf/Recap/Bytecode; `// @javap` captures real bytecode | User asked for far more detailed, teacher-style explanations from very-beginner to very-advanced for every topic |
| 2026-11-30 | Real JDK source shown only via `source:extract` from the installed JDK's src.zip, pinned to an OpenJDK tag verified byte-for-byte against GitHub | Never hand-typed source; links match the code exactly |
| 2026-11-30 | Tests use Node's built-in runner via `tsx --test` | Vitest can't be installed from the npm mirror; no new dependency needed |
| 2026-11-30 | Simulations are verified against real JDK, Tomcat and Spring runs (fixtures in `examples/_fixtures`, deps pinned and SHA-1 checked) | A JavaScript simulation should never claim behavior a real run doesn't show |
| 2026-11-30 | Implementation fidelity badges name the implementation (OpenJDK 21, Spring 7.1…) instead of always "HotSpot" | Accuracy: HashMap and Spring aren't HotSpot |
| 2026-11-30 | Verifier supports `@javac-flags` and `@run-on: <version>` (javac on JDK 21, then run on another installed JDK) | Real cross-version demos (e.g. UnsupportedClassVersionError on JDK 17) without changing the baseline |
| 2026-11-30 | Depth selector = one text with layers collapsed/expanded (not 3 versions) | Avoids triple authoring and drift |
| 2026-11-30 | Defaults adopted: name "Beyond Java", Bookshelf case study, production hides `draft` (shows `review` with badge), static export (Vercel-ready) | User said to proceed; revisit anytime |
| 2026-11-30 | MDX compiled with `@mdx-js/mdx` in server components (not `@next/mdx`); search via MiniSearch prebuilt index (not Pagefind) | `@next/mdx` and `pagefind` unavailable in the corporate npm registry |
| 2026-11-30 | Bytecode stepper interprets the **real `javap` output** of a verified example (not hand-written bytecode); tests compare every printed call against the JVM's result plus frame-size/slot-layout invariants | Same "never fabricate" rule as program output |
| 2026-11-30 | `// @javap: <flags>` directive (e.g. `-c -v -p`); `<Bytecode section="header\|constant-pool\|bootstrap-methods">`; captions show the real flags | Lessons need constant pool and BootstrapMethods, not only method code |
| 2026-12-02 | Validator rejects `<Spec>` blocks citing HotSpot guides, JEPs or man pages; objectives list and Spec/Impl grid wrap long words on mobile | Reviews found tuning-guide quotes badged "Guaranteed by the specification"; mobile overflow from unbreakable identifiers |
| 2026-11-30 | Verifier: `// @stdout-filter: <regex>` (shown honestly as `\| grep -E` in the displayed command) and `<classes>` placeholder for the temp classes dir; `<Bytecode section="bootstrap-methods">`; captions show the real javap flags; catalog `codeExample` for viz code panels | JVM log demos (-Xlog) need filtering; outputs must not leak temp paths |
| 2026-11-30 | class-loading-pipeline simulation is tested line by line against a real HotSpot `-Xlog:class+load,class+init` log (fixture `examples/_fixtures/classloading/PipelineFixture.java`), mutation-tested | Same rule as every other viz: no behavior a real run doesn't show |
| 2026-11-30 | **Autonomous build + independent review:** human review gates replaced by the `lesson-reviewer` agent; all earlier lessons re-reviewed too | User: "review yourself and go for next… without my human intervention… only ask for really needed support" |
| 2026-11-30 | **Java 21 LTS is the baseline** (user decision: keep the installed JDK, no JDK 25). Examples, spec links and lesson `javaVersion` use 21. Newer features are taught as code-only with a version badge | Spring Boot 4 / Spring 7 support Java 17+, so 21 works for the whole stack |
| 2026-12-03 | **Narration voice** (CONTENT_GUIDELINES §2): patient Indian classroom teacher. Plain words, purpose and a relatable example before the formal term and the mechanism. Everyday Indian contexts when they explain better; Bookshelf remains the connecting case study. Onion layers and §2a techniques unchanged. Applies to lessons written or revised after this date | User supplied the global teaching and narration guidelines |
| 2026-12-03 | **Beginner-curve pass on completed M01 chapters C1–C5.** Plain openings and bridges before spec/HotSpot jumps in all 28 lessons. `src=` props unchanged. Review fixes included: linking may resolve on first use; `Lower` is not the only `javac` rewrite class; a call site here is one `invokedynamic`; HeapWord is 8 bytes; GC is reachability; Metaspace stores method-area metadata; the class-loader hierarchy does not name the winning loader before the question; verification stays inside linking. C6 is still an open chapter and was not part of this pass | User asked to revisit completed chapters for narration, depth and a beginner learning curve |
| 2026-12-03 | **C7 L1 Interpreter written, status `review`.** JDK 21 snapshots: `total(12, 40)` prints 480; `-Xint` loop prints 28000000 with no compilation line for that class; default `PrintCompilation` names `total` and `main` and prints the same total. Log columns that move between runs are not taught as stable facts. Not marked `complete` until the independent reviewer passes it | User asked to finish M01 in the beginner teaching voice |
| 2026-12-03 | **C6 L10 and C7 L1 marked complete** after a second independent review. Final references stay uncleared in the first HotSpot phase. The interpreter lesson gained its line trace and lesson links | Reviewer returned PASS on both |
| 2026-12-03 | **C7 L2–L5 first review fixed, still `review`.** Blocker: the optimization recap swapped which `Point` allocated 0 bytes. Majors: the JIT lesson now walks `BusyShelf::total` and adds the line trace; 5000 is not taught as the level-4 cutoff; the startup lesson no longer treats a filtered log as proof that `main` was interpreted, and the machine-code sentence is attributed to the Chapter 2 introduction. | Independent review of the four open execution-engine lessons |
| 2026-12-03 | **C8 first review fixed, still `review`.** The tools lesson now quotes `JFR.start name=shelf filename=<recording>` for both start and stop. The module-review answer calls `(16M)` committed capacity, equal to the max only because both heap flags were 16m. The trace lesson's slip reachability follows `astore` then `putstatic`. | Independent review of the three closing lessons |
| 2026-12-03 | **C8 marked complete** after the second review returned only minors. The recap no longer says every compiled call pushes a frame. `JFR.dump` is the hint when duration is omitted. `<clinit>` is six instructions. The recording has several `G1 Humongous Allocation` events and one `G1 Compaction Pause`. | Re-review of the three closing lessons |
| 2026-12-03 | **C7 L2–L4 marked complete.** The second review's remaining notes were the order inside `make_not_entrant` (print, then unlink), the `LoopExit` log order, and the inner quotes on the JVMS §2.13 sentence. L5 stays in review until the "this run interpreted `main`" sentence is re-checked. | Re-review of the four execution-engine lessons |
| 2026-12-03 | **C7 L5 and M01 marked complete.** The startup lesson passed. The CDS log is not evidence that `main` was interpreted. All 46 JVM lessons are `complete`. | Final review of aot-cds-and-startup |
| 2026-12-03 | **M02 C1 written, status `review`.** Four lessons on `java.lang.Object`, from JDK 21 runs: inherited `equals` is identity; an isbn override keeps symmetry with `getClass` and breaks it with a narrower subclass; isbn hash 56538 finds the twin and an identity hash missed on the recorded run; `clone` shares the tags array and `copy()` does not. Not `complete` until independent review. | User asked to proceed to Java Language Deep Dive |
| 2026-12-03 | **M02 C1 first review fixed, still `review`.** `equals` now prints the third book and a second call. The broken `equals` uses `instanceof` plus a cast, not pattern matching. `clone` no longer says every caller must catch `CloneNotSupportedException`. The clone lesson links backward and forward. | Independent review of the four Object lessons |
| 2026-12-03 | **M02 C1 marked complete.** The re-review was a pass on the Object lesson and minor-only on the other three: `hashCode` says "as far as is reasonably practical," `equals(null)` stays "should," `hashIsZero` is named, and the copy constructor's array is a third array. | Re-review of the four Object lessons |
| 2026-12-07 | **M02 C2 written, status `review`.** Six Strings lessons from JDK 21.0.11 runs: `concat` leaves `"978"` in place and empty `concat` returns the same object; literals share an instance and `new String` does not until `intern`; compact-string coder 0/1 and the hash cache including `hashIsZero`; JDK 21 `invokedynamic` recipe `Book \u0001 x\u0001` versus a `--release 8` `StringBuilder` chain; builder capacity 16 then 34 from `newLength(16, 1, 18)`; text block lines 2, `+ null` is `978null`, `replace` leaves the original. No string-pool visualization. Not `complete` until independent review. | User asked to complete the pending chapter |
| 2026-12-07 | **M02 C2 first review fixed, still `review`.** `grown` stays reachable through `same=`. `new String` shares the byte array and copies the hash cache. The string table is weak. JDK 21 `hashCode` on a copy stores 56538 only because this literal's copied hash was still 0. Java 8 emits four `append`s. A rupee as the 17th character still prints capacity 34, and `(16 * 2) + 2` is what `newLength` returns for this small overflow. | Independent review of the six Strings lessons |
| 2026-12-07 | **M02 C2 marked complete.** Re-review passed five lessons and minor-only on the pool spec punctuation. The text-blocks lesson fixed the step-2 narration sentence. All six Strings lessons are `complete`. | Re-review after first-review fixes |

## Open decisions (need user input)
1. **Name:** "Beyond Java" (recommended) or another?
2. **Module structure:** approve the 17-module + capstone structure (M00 added; Core Java split; ConcurrentHashMap internals moved to Concurrency)?
3. **Case study domain:** "Bookshelf" online bookstore for the Evolution Thread, or an employee-management/HR domain?
4. **Draft visibility:** show `draft`/`review` lessons to learners in production with badges, or only `complete` ones?
5. **Deployment target:** Vercel (recommended) or another static host?

## Known follow-ups
- Re-verify exact latest patch versions (Spring Boot 4.x, Hibernate 7.x, Tomcat 11.x, Next.js 16.x) at Phase 2 start and pin them.
- Structured Concurrency lesson (M04.C8.L4) must be updated when JDK 28 ships (expected March 2027).
