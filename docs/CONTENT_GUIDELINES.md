# Content Guidelines

These rules apply to every lesson. They are written for whoever authors content, whether a human or Claude.

---

## 1. The Onion Learning Method (mandatory)

**The most important rule on the platform:** a learner must never finish a lesson feeling that *something happened internally but nobody explained what*. Concepts are peeled layer by layer: outside-in (problem → what the developer sees), then inside-out (implementation → JVM → back up to real engineering).

### 1.1 The 10 layers

| L | Layer | Question it answers | Absorbs (former sections) | MDX |
|---|---|---|---|---|
| 1 | **Problem discovery** | What problem exists? Why can't we solve it with what we know? (Don't reveal the solution yet.) | Why this exists · Objectives · Prerequisites | `<Layer n={1}>` |
| 2 | **Intuition** | What is the idea, in plain words? | Analogy (+ where it breaks) · Simple explanation · first visual | `<Layer n={2}>` |
| 3 | **Developer view** | What does the developer write and see? Inputs, outputs, config, expected behavior. | Technical explanation · Code examples | `<Layer n={3}>` |
| 4 | **Internal architecture** | What classes, fields, data structures and relationships exist inside? | Architecture overview · diagrams | `<Layer n={4}>` |
| 5 | **Step-by-step execution** | What happens, step by step, when this code runs? State after each significant step. | Step-by-step · Interactive viz · Line-by-line walkthrough | `<Layer n={5}>` |
| 6 | **Language & runtime interaction** | Which Java mechanisms are involved (objects, references, dispatch, equals/hashCode, generics, exceptions, reflection, proxies)? | *new* | `<Layer n={6}>` |
| 7 | **JVM & memory** | Where do these objects live? What is reachable? What do class loading, bytecode, JIT, GC, memory visibility contribute? Spec vs implementation. | *new* + SpecVsImpl | `<Layer n={7}>` |
| 8 | **Advanced implementation** | Algorithms, thresholds, optimizations, edge cases, real source code, version differences. | Source tour · version notes | `<Layer n={8}>` |
| 9 | **Performance & trade-offs** | Complexity, memory cost, thread safety, limits, common mistakes, alternatives. | Cost & performance · Common mistakes | `<Layer n={9}>` |
| 10 | **Real-world engineering** | How professionals use it; debugging scenarios; how it connects to other tech. | Real-world usage · Connections · Interview · Exercises · Assessment · Summary | `<Layer n={10}>` |

### 1.2 How layers map onto lessons (granularity rule)

- The **full 10-layer arc applies to a concept**, which usually spans a **chapter** (e.g. HashMap = M03.C4: L1 problem → L2 structure → L3 `put()` execution → L4 `equals()` → L6–L7 resize/treeify → …). The chapter overview page shows that arc as a map.
- **Each lesson** still runs a *mini-arc* that starts at Layer 1 (its own problem) and goes as deep as its single mechanism requires. A lesson declares its layers in the manifest (`layers: [1,2,3,5,6,7,9,10]`).
- **Depth is earned, not padded.** Go as deep as the technology warrants. A layer that doesn't apply is declared `skip` **with a reason** (e.g. "HTTP status codes: no JVM-level behavior"). Never invent lower-level behavior to fill a layer.
- **Layers never break prerequisites.** If a layer needs an unlearned concept (e.g. HashMap thread-safety needs CAS/volatile from M04), give a short **preview + forward link** (`<Preview to="M04.C7.L2">`) and teach it fully where its prerequisites exist.
- **Long ≠ deep.** A lesson is deep when the learner can explain *why and how*, not when it has more words.

### 1.3 Step-by-step execution standard (Layer 5)

For important operations, never show only the final result. Walk through constructor → object creation → method entry → each branch/condition → internal method calls → state changes → return value, showing **internal state after every significant step** (via `<Viz>` or `<Steps>` with state snapshots).

### 1.4 Source code standard (Layer 8)

Clearly distinguish three things, each with its own badge:
- **Actual source**: an excerpt from a tagged release, linked (e.g. OpenJDK `jdk-25+36`, Spring Framework `v7.0.x`).
- **Simplified pseudocode**: labeled "Simplified, not the real implementation".
- **Conceptual diagram**: labeled teaching model.
Show how the public API call reaches the internal implementation (e.g. `put()` → `putVal()` → `resize()` / `treeifyBin()`).

### 1.5 The Ultimate Test

Every major concept ends with a **"Trace this line"** task (`<TraceThisLine>`): *"What happens from the moment this line runs until the operation completes?"* The model answer walks through the relevant layers, from the developer API through internals and runtime to the JVM.

### 1.6 Depth selector

Learners can choose **Simple / Deep / Under the hood**. This is **one text**, never three rewritten versions:
- *Simple*: Layers 1–5 expanded; 6–8 collapsed behind "Go deeper ▸"; 9–10 expanded.
- *Deep*: all expanded except `[deep]`-tagged blocks inside Layer 8.
- *Under the hood*: everything expanded, visualizations default to Advanced view.
Even in Simple mode, every collapsed layer stays visible as a labeled entry, so the learner always knows there is more underneath.

## 2. Voice and language

- **Write like an excellent teacher talking to a curious beginner.** Use second person ("you"), short paragraphs (≤4 sentences) and concrete examples before abstractions.
- **Start simple, then layer.** The first explanation uses everyday words. Then introduce the precise term: *"The JVM keeps a separate stack for each thread. The official name for each entry on it is a **stack frame**."*
- **One idea per paragraph.** If a paragraph needs "also", split it.
- **No filler phrases:** "simply", "just", "obviously", "it's easy to see", "as we all know".
- **Name the actors.** Write "Tomcat's worker thread calls `service()`", not "the method is invoked".
- **Use the Bookshelf case study** for examples when it fits, so modules stay connected.

## 2a. Teacher narration standard (mandatory for every topic)

Write as if you are a patient teacher sitting next to someone who has **never seen this idea before**, then keep going until an expert would still learn something. Every lesson climbs the same ladder:

| Rung | Reader | What the narration does |
|---|---|---|
| **Absolute beginner** | Knows only variables, loops, classes | Explain from zero, in everyday words. Define every word. Build the idea from something they already know. |
| **Beginner** | Gets the idea | Show it working in a tiny example. Walk line by line and say what happens and why. |
| **Intermediate** | Can use it | Show variations, edge cases, "what if…" questions and the common mistakes, each with an example. |
| **Advanced** | Wants the internals | The real mechanism: spec text, JVM/library internals, actual bytecode or source, trade-offs. |
| **Professional** | Builds systems | Production scenarios, debugging stories, design decisions, interview depth. |

**Required narration techniques (use all that fit):**

1. **Scenario first.** Open each concept with a concrete story from Bookshelf: a named developer, a feature they're building, and a bug or decision they face. Use `<Scenario>`. The theory then explains the story.
2. **Pause and predict.** Before revealing an output or an answer, ask the learner to commit to a guess (`<ThinkFirst>`). Explain why the common wrong guess is tempting.
3. **Explain every step in four parts.** In step-throughs: *what happens* → *why it happens* → *what changed* (in memory or state) → *what to notice* (the insight, or the common confusion).
4. **Name the misconception.** Say out loud what beginners usually believe, why it seems reasonable, and exactly where it breaks.
5. **"What if…?" variations.** After the main example, change one thing and explain the new outcome (`<WhatIf>`). This is how understanding generalizes.
6. **Multiple examples.** Teach every core idea with at least two different examples: one minimal, one realistic.
7. **Recap checkpoints.** After every big idea, pause with a 2–4 line recap in plain words (`<Recap>`).
8. **Show the real thing at the top of the ladder.** Advanced layers show genuine artifacts, such as `javap` bytecode (`<Bytecode>`), JDK source and spec text. These are always produced or quoted from real sources, never invented.

**Tone:** warm, direct, encouraging ("This is the part that trips up almost everyone, so let's slow down."). Never condescending. Never "simply" or "obviously". Short paragraphs, but **don't skip steps to save space**. Length is fine when every sentence teaches.

## 3. Terminology rules

1. **Every technical term is defined on first use** and wrapped in `<Term id="…">`. The term must exist in `content/glossary/terms.yaml` with `introducedIn` = the lesson that teaches it.
2. A lesson may use a term **without** defining it only if its `introducedIn` lesson comes earlier in the curriculum. The validator enforces this.
3. Acronyms are expanded on first use per lesson (JVM, JIT, ORM…).
4. Keep official names: "Jakarta Servlet" (not "J2EE servlet") except when discussing history. "Metaspace" (not "PermGen") except when discussing history.

## 4. Accuracy rules (mandatory)

1. **Primary sources first.** In order: JLS / JVMS / Javadoc → JEPs → OpenJDK source (`github.com/openjdk/jdk`, tagged release) → official Spring / Jakarta / Hibernate / Tomcat / Kafka / Redis / PostgreSQL / Docker / Kubernetes docs → reputable secondary sources (only to explain, never as sole support for an internal claim).
2. **Label fidelity.** Every claim about internals is one of:
   - **Spec**: guaranteed by a specification or Javadoc contract.
   - **HotSpot / implementation**: true for OpenJDK HotSpot (or a named implementation) at a named version, and may change.
   - **Teaching model**: a deliberate simplification. Say what is simplified.
   Use `<SpecVsImpl>` or inline `<Fidelity level="impl">` markers.
3. **Version-stamp it.** State the version where behavior differs ("Since JDK 8, HashMap converts long bins into trees…"). Set `versionSensitive: true` in the manifest when a lesson's claims are likely to change.
4. **No invented internals.** If something can't be verified, don't state it. Write *"implementation detail; not specified"* or leave it out.
5. **No fabricated output.** Program output shown to learners must come from `examples:verify` (real run on the project baseline JDK 21). Non-deterministic output (thread interleavings, hash ordering, timings) is shown as "one possible output" with an explanation of why it varies.
6. **Source code tours** link to an exact tag (e.g. `jdk-25+36`) or commit, never to `master`. Excerpts are short, attributed, and may be trimmed with `// …` and marked "simplified".
7. **Original language.** Explain in our own words. Don't paste documentation paragraphs. Quotes from specs are short and cited.
8. **Deprecated or legacy APIs** (Vector, Hashtable, `finalize`, `javax.*`, field injection, ZooKeeper-based Kafka) are taught as history with the modern alternative stated explicitly.

## 5. Analogies

- Each analogy must map **specific** parts ("the mailbox number is the bucket index").
- Each analogy ends with **"Where the analogy breaks"**, which prevents misconceptions.
- An analogy is **never** presented as the mechanism.

## 6. Code examples

- Code is real, compilable Java 21, stored in `examples/<module>/<lesson>/`. Features newer than Java 21 may appear only as code snippets with a "Newer Java (JDK n)" note, never with output. Use **no** pseudo-code unless it's labeled as pseudo-code.
- Code is short enough to read (prefer ≤ 40 lines per block). Longer programs use `<CodeWalkthrough>` with focus ranges.
- Code is idiomatic and modern (records, `var` where clearer, try-with-resources), unless the lesson is about the old way. In that case it is labeled `// The old way (pre-Java 8)`.
- Every code block is followed by an explanation. Code is never left alone.
- Prefer domain-meaningful names (`Book`, `OrderService`) over `Foo`/`Bar`.
- Framework examples state the versions they were verified against (Spring Boot 4.x, Hibernate 7.x…).

## 7. Diagrams and visualizations in content

- Every diagram has **a caption that explains what to look at** and a text alternative.
- Every component in a diagram is explained in the prose, or in a click-to-learn panel.
- See VISUALIZATION_GUIDELINES.md for building visualizations.

## 8. Assessments

- Test **understanding of mechanism**, not recall of definitions. Example: "After 13 `put()`s with distinct keys into a default HashMap, what's the table length? Why?"
- Every option, right or wrong, has an explanation.
- Mix types per lesson: conceptual, predict-output, spot-the-bug, scenario ("Production shows X, what's the likely cause?").
- Interview questions include a model answer **and** the follow-up an interviewer would ask.
- Exercises state the expected outcome and include a hint ladder (hint 1 → hint 2 → solution).

## 9. Connections

- Each lesson's `<Connections>` names **what this builds on** (with links) and **where it leads** (forward links, including to future modules: "In M09 you'll see Spring use exactly this to…").
- Each module opens with **Why this module exists** and ends with a **Module review** lesson (synthesis + interview set).
- Framework modules open with a **Life before X** lesson using the Bookshelf thread.

## 10. Lesson status workflow

| Status | Meaning | Visible to learners? |
|---|---|---|
| `planned` | In the manifest with an outline only. **No MDX file allowed.** | Yes, as an outline card labeled "Planned" (no page) |
| `outlined` | Detailed outline + sources gathered (in manifest) | Outline card |
| `draft` | MDX written; not yet reviewed | Dev builds only (configurable) |
| `review` | Passes validator; awaiting technical + pedagogical review | Yes, with "In review" badge |
| `complete` | Passes the Definition of Done | Yes |

A module is `complete` only when **all its non-optional lessons are `complete`** and the module review checklist passes. Pages existing is not enough.

## Definition of Done

A lesson is `complete` when **all** are true:

- [ ] Every declared layer present and substantive. Every skipped layer has a reason (validator + human check).
- [ ] **Depth validation:** the original problem is explained, the developer API, internal architecture, execution flow and important internal methods are covered, JVM/memory behavior is covered where relevant, and trade-offs are covered.
- [ ] A "Trace this line" task exists for each major concept, with a layered model answer.
- [ ] Source excerpts are badged as *actual source* / *simplified* / *conceptual*, from a version-matched tag.
- [ ] Every technical term is defined here or linked to an earlier lesson.
- [ ] Every internal-mechanism claim has a source and a fidelity label.
- [ ] Version-dependent behavior is stamped.
- [ ] Code examples compile and run in `examples:verify`. Outputs are snapshots, not typed by hand.
- [ ] Listed visualizations work: keyboard-operable, have a transcript, show fidelity, and are unit-tested against JDK-derived fixtures.
- [ ] Every diagram has a caption + alt text; every component is explained.
- [ ] ≥3 assessment items, ≥2 interview questions, ≥1 exercise, with explanations.
- [ ] Connections (back and forward) are present and link-checked.
- [ ] **Technical review:** read against sources by a reviewer pass ("strict Java architect" audit prompt).
- [ ] **Beginner review:** read assuming only the listed prerequisites. Any unexplained jump is fixed.
- [ ] Renders correctly in light/dark and on mobile. No console errors.

## 11. Anti-patterns (reject in review)

- A lesson that is a title and a paragraph.
- A definition followed by a code example, with no layers in between.
- Jumping from Layer 3 to Layer 8 (e.g. "What is HashMap?" → "treeification") without the layers between.
- Filling a layer with invented JVM behavior.
- Bullet lists that replace explanation.
- "Spring magically…" or any "magic" without the mechanism.
- The same generic paragraph reused across different concepts.
- A diagram whose components are never explained.
- Introducing a framework before the problem it solves.
- Hand-typed outputs or invented benchmark numbers.
- Presenting HotSpot behavior as "what Java does" in general.
