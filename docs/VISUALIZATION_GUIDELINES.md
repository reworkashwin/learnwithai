# Visualization Guidelines

Visualizations are the platform's main differentiator. A visualization exists to make a **mechanism** understandable. If it only decorates the lesson, delete it.

---

## 1. Choosing the right tool

| Need | Tool | Examples |
|---|---|---|
| A sequence of messages between actors | **Mermaid `sequenceDiagram`** (static) or `◆` stepper if learners should step through it | HTTP request/response, OAuth flow |
| A simple flowchart/state diagram | **Mermaid** | Exception hierarchy, decision guides |
| Clickable architecture with "learn more" panels | **React Flow (`@xyflow/react`)** in a `DiagramFrame` | JVM architecture, Tomcat components, microservice topology |
| A data structure or memory changing over time | **Custom SVG + `motion/react`**, driven by a **simulation trace** | HashMap, ArrayList growth, stack/heap, GC |
| Concurrency over time | **Custom swim-lane renderer** (threads as lanes, time → right), trace-driven | Race condition, deadlock, thread pool |
| Static explanatory illustration | **Hand-authored SVG component** using concept tokens | Object layout, class file structure |

Rule: **if the learner should change an input or step through time, it's a trace-driven simulation (`◆`).** Otherwise it's a diagram (`◇`).

## 2. The simulation engine

### 2.1 Contract

```ts
type Fidelity = 'spec' | 'impl' | 'model';

interface TraceStep<S> {
  state: S;              // full immutable snapshot (structural sharing ok)
  label: string;         // ≤ 40 chars, shown on timeline ticks
  narration: string;     // 1–2 sentences: WHAT happened and WHY
  codeLines?: number[];  // highlight in synced code panel
  focus?: string[];      // element ids to emphasize
  fidelity?: Fidelity;   // override when this step shows impl-only detail
  detail?: string;       // optional "advanced" explanation (shown in Advanced view)
}

interface Simulation<Input, S> {
  id: string;
  title: string;
  fidelity: Fidelity;           // the overall level
  fidelityNote: string;         // what is simplified, in one sentence
  verifiedAgainst?: string;     // e.g. "OpenJDK 21.0.11 java.util.HashMap"
  presets: { name: string; input: Input }[];
  validate(input: Input): string | null; // user input errors, friendly
  run(input: Input): TraceStep<S>[];      // PURE and deterministic
}
```

### 2.2 Why traces (instead of imperative animation)
- **Step back** and **scrub** come for free (index into an array).
- **Testable:** `run()` is pure, so unit tests assert states against JDK-derived fixtures.
- **Accessible:** every step already has narration, which forms the transcript.
- **Consistent controls** everywhere through one `<Stepper>`.

### 2.3 Rendering
- Renderer = `(step: TraceStep<S>, view: 'simple' | 'advanced') => JSX`. It holds no internal state about time.
- Animate diffs between consecutive states using stable element keys (e.g. `entry-<key>`), so `motion` layout animations move the same element.
- **Simple view** hides implementation fields (e.g. `modCount`, `threshold`). **Advanced view** shows them, plus the `detail` text.
- Learner input is limited and validated. Example: HashMap accepts ≤ 40 entries, `Integer` or `String` keys, and custom "fixed hashCode" keys to force collisions.

### 2.4 Controls (shared `<Stepper>`)
`⏮ reset` · `◀ prev` · `▶/⏸ play` · `▶| next` · speed (0.5×/1×/2×) · timeline with labeled ticks · "Show transcript".
Keyboard: `Space`, `←`, `→`, `Home`, `End`. Controls are always visible, never hover-only.

### 2.5 Performance
- Each visualization is a lazy chunk registered in `visualizations/registry.ts`, mounted when scrolled near the viewport.
- Traces are capped (e.g. ≤ 500 steps). Larger inputs switch to "summary steps".
- SVG for ≤ ~500 elements. Canvas fallback only if a viz truly needs more (unlikely).

## 3. Honesty rules

1. Every `◆` displays a **FidelityBadge** and a one-line `fidelityNote` ("Simplified: addresses are illustrative; real HotSpot uses compressed pointers").
2. When a step depicts implementation-specific behavior inside an otherwise spec-level viz, that step carries `fidelity: 'impl'` and the badge changes for that step.
3. Where the simulation reproduces real algorithms (HashMap index math, String.hashCode, ArrayList growth), **match the JDK exactly** and add unit tests whose expected values come from a real Java program in `examples/` (run by `examples:verify`).
4. **Addresses, timings and GC moments are illustrative** unless they come from a real run. Label them that way.
5. Never show a JavaScript simulation as "running Java". Wording: "Simulation of…", "Trace of…".

## 4. Visual vocabulary

All visualizations use the concept palette and glyphs from DESIGN_SYSTEM.md §3.3:
- **Object** = amber rounded card: class name tag on top, fields as rows, identity label (e.g. `#3`, not fake hex addresses unless the lesson is about addresses).
- **Reference** = slate arrow from a dot (the variable slot) to the object card edge.
- **Stack frame** = blue block with method name header; newest on top.
- **Thread** = teal horizontal lane with a name chip; the current instruction is marked by a ▶ marker.
- **Message/request** = cyan packet moving along an edge; its payload is inspectable on click.
- **Bean** = green pill; **proxy** = violet-gray outline wrapping the bean pill.
- **Unreachable** = 40% opacity + hatching; **focus** = indigo outline + "now" label.

## 5. Interaction patterns

| Pattern | Use when | Example |
|---|---|---|
| **Step-through** | Any process | Class loading phases |
| **Edit input → re-run** | Behavior depends on input | HashMap keys; thread pool sizes vs task count |
| **Presets** | Show interesting edge cases quickly | "Force collisions", "Trigger resize", "Treeify" |
| **Click to inspect** | Components with internals | Click a Tomcat Connector to see Acceptor/Poller/Workers |
| **Compare (A/B)** | Two approaches | `synchronized` vs `AtomicInteger`; JDK proxy vs CGLIB |
| **Interleaving explorer** | Concurrency | Pick the thread to run next; watch the lost update happen |
| **Predict, then reveal** | Assessment inside a viz | "Which bucket will key 33 land in?" before stepping |
| **Simple ↔ Advanced** | Beginners and deep-divers | Hide/show `threshold`, `modCount`, `TreeNode` fields |

## 6. Required visualization catalog

Priority **P1** = built in Phase 3 (engine validation). **P2** = built with their module in Phase 4. Fidelity is the default level.

| # | Id | Module | Type | Fidelity | Priority |
|---|---|---|---|---|---|
| 1 | `jvm-memory` (stack/heap/metaspace, editable snippet presets) | M01 | ◆ trace | model + impl steps | **P1** |
| 2 | `class-loading-pipeline` | M01 | ◆ trace | impl (OpenJDK 21) | P2 |
| 3 | `object-creation` | M01 | ◆ trace | spec + impl (layout) | P2 |
| 4 | `gc-generational` / `gc-algorithms` | M01 | ◆ trace | model (labeled) | P2 |
| 5 | `bytecode-stepper` | M01 | ◆ trace | spec | P2 |
| 6 | `hashmap` (put/get/remove/resize/treeify) | M03 | ◆ trace | impl (exact JDK 21 math, the project baseline) | **P1** |
| 7 | `arraylist-resize` | M03 | ◆ trace | impl | P2 |
| 8 | `linkedlist-ops` / `hashset` / `treemap-rbtree` / `priorityqueue-heap` | M03 | ◆ trace | impl | P2 |
| 9 | `thread-lifecycle` | M04 | ◆ state machine | spec | **P1** |
| 10 | `race-condition` (interleaving explorer) | M04 | ◆ swim-lane | model | P2 |
| 11 | `monitor-lock` / `deadlock` | M04 | ◆ swim-lane | spec | P2 |
| 12 | `thread-pool` (ThreadPoolExecutor decision flow) | M04 | ◆ trace | impl | P2 |
| 13 | `chm-internals` | M04 | ◆ trace | impl | P2 |
| 14 | `http-request-response` (browser ↔ server, inspect raw bytes) | M05 | ◆ sequence | spec (RFC 9110/9112) | **P1** |
| 15 | `tcp-handshake` / `dns-resolution` / `tls-handshake` | M05 | ◆ sequence | model | P2 |
| 16 | `servlet-lifecycle` | M07 | ◆ trace | spec | **P1** |
| 17 | `tomcat-request-pipeline` | M07 | ◆ clickable flow | impl (Tomcat 11) | P2 |
| 18 | `jdbc-query-flow` / `connection-pool` / `transaction-isolation` | M06 | ◆ trace | model + spec | P2 |
| 19 | `ioc-container` (definitions → instances → wiring) | M09 | ◆ trace | impl (simplified Spring 7) | **P1** |
| 20 | `dependency-resolution` / `bean-lifecycle` | M09 | ◆ trace | impl | P2 |
| 21 | `aop-proxy` / `transaction-lifecycle` / `propagation-explorer` | M09 | ◆ trace | impl | P2 |
| 22 | `dispatcher-servlet` (MVC request flow) | M09 | ◆ clickable flow | impl | **P1** |
| 23 | `boot-startup` (SpringApplication.run timeline) | M10 | ◆ timeline | impl (Boot 4) | P2 |
| 24 | `persistence-context` / `dirty-checking` / `entity-state-machine` / `n-plus-one` | M11 | ◆ trace | impl (Hibernate 7) | P2 |
| 25 | `security-filter-chain` / `jwt-anatomy` / `authentication-flow` | M12 | ◆ trace | impl | P2 |
| 26 | `service-communication` / `circuit-breaker` | M14 | ◆ trace | model | P2 |
| 27 | `kafka-flow` / `consumer-group-rebalance` | M14 | ◆ trace | model (labeled) | P2 |
| 28 | `saga` / `outbox` / `distributed-trace` | M14 | ◆ sequence | model | P2 |
| 29 | `grand-tour` (capstone: one request across the whole stack) | CAP | ◆ clickable flow | model linking to lessons | P3 |
| 30 | `reference-types` (soft / weak / phantom references and a ReferenceQueue through GC cycles, with and without memory pressure) | M01 | ◆ trace | model (labeled; clearing/enqueueing tested against a JDK 21 fixture) | P3 |

The 7 P1 items match the project brief's Phase 3 list. Together they exercise every renderer type: memory/structure (`jvm-memory`, `hashmap`), state machine (`thread-lifecycle`, `servlet-lifecycle`), sequence (`http-request-response`), container graph (`ioc-container`) and clickable flow (`dispatcher-servlet`).

## 7. Worked example — HashMap fidelity contract

`lib/sim/hashmap.ts` must reproduce OpenJDK 21 (the project baseline, verified against 21.0.11) `java.util.HashMap` behavior for the supported inputs:

- `hash(key) = (h = key.hashCode()) ^ (h >>> 16)`; null key → 0.
- `Integer.hashCode()` = value. `String.hashCode()` = `s[0]*31^(n-1) + … + s[n-1]` with **32-bit int overflow** (use `Math.imul` / `| 0` in JS).
- Table allocated lazily on first `put`: default capacity 16, threshold 12 (0.75 load factor).
- Index = `(n - 1) & hash`. New nodes are appended to the bin's tail.
- After insert, `if (++size > threshold) resize()`: capacity doubles; each bin splits into "lo" (same index) and "hi" (index + oldCap) by `(hash & oldCap)`, preserving relative order.
- Treeify when a bin reaches **8** nodes (`TREEIFY_THRESHOLD`) **and** table length ≥ **64** (`MIN_TREEIFY_CAPACITY`); otherwise resize instead. Untreeify at ≤ **6** on split.
- Red-black tree balancing inside treeified bins is shown in **Advanced** view, marked `fidelity: 'impl'`. Simple view shows "this bin is now a tree" without rebalancing detail (`fidelity: 'model'`).

Test fixtures: `examples/m03-collections/hashmap/IndexFixture.java` prints `hash`, `index` and capacity transitions for the preset inputs. Its verified output becomes the Vitest expectation.

## 8. Diagram authoring rules (Mermaid / React Flow / SVG)

- ≤ 12 nodes per view. Beyond that, use grouping or a click-to-expand subgraph.
- Every node label is a noun the lesson has defined. Edges are labeled with verbs ("calls", "returns", "publishes").
- Caption explains *what to notice*. Alt text describes the structure.
- React Flow diagrams are **not** freely draggable by default (layout is part of the meaning). Pan/zoom are allowed on large views.
- Use theme tokens only. No hard-coded colors.

## 8a. Ground truth (how "verified" is achieved)

Each simulation has a fixture in `examples/_fixtures/<name>/`: a real program that exercises the same behavior on the real JDK, Tomcat or Spring and prints what happened. `npm run examples:verify` records the output, and `src/lib/sim/<name>.test.ts` compares the simulation with it. Library versions are pinned in `examples/deps.lock.yaml` and fetched with SHA-1 checks. A fixture's scenario and the simulation's preset must share the same input text; tests assert this where possible. After changing a simulation, run a quick **mutation check** (break a branch on purpose and confirm a test fails) to make sure that branch is actually covered.

## 9. Definition of Done for a visualization

- [ ] Simulation pure, deterministic, unit-tested against a real-run fixture (JDK / Tomcat / Spring as applicable).
- [ ] Fidelity badge + note; per-step overrides where needed.
- [ ] Simple and Advanced views (if the topic has internals).
- [ ] Presets demonstrate the edge cases named in the lesson.
- [ ] Keyboard operation; narration `aria-live`; transcript; reduced-motion mode.
- [ ] Works at 360px width (stacked layout) and in both themes.
- [ ] Lazy-loaded; no console errors; ≤ 60KB gzip per viz chunk (excluding shared engine) as a soft budget.
- [ ] Embedded in its lesson with an explanation of every visual element, and available at `/playground/[id]`.
