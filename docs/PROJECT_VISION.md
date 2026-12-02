# Project Vision — Beyond Java

> **Beyond Java. Understand what's happening under the hood.**
> Learn Java from your first object to JVM internals, Spring Boot and distributed systems.

_Working name: **Beyond Java** (alternatives: JavaUnderTheHood, BehindTheJava). Final name is an open decision — see [PROGRESS.md](PROGRESS.md#open-decisions)._

---

## 1. The problem

A developer who knows variables, loops, classes and the four OOP pillars hits a wall. The next step is a pile of separate things: JVM, Collections, threads, HTTP, Servlets, Spring, Boot, Hibernate, Kafka. Existing resources tend to:

- Teach **how to use** an API but not **why it exists** or **how it works inside**.
- Teach topics **separately**. Nobody explains that `@Transactional` is a proxy (Module 9), built on the Proxy pattern (Module 8), using reflection and dynamic proxies (Module 2), driving JDBC `setAutoCommit(false)` (Module 6).
- Use **static images** for systems that are really about **change over time**, such as memory filling up, a bucket chain growing, a request moving through filters, or a bean going through its lifecycle.
- Mix **specification guarantees**, **HotSpot implementation details** and **simplified teaching models** without saying which is which.
- Skip the history. Learners use Spring Boot without knowing the pain it removed.

## 2. The promise

A learner who finishes the platform can explain, with no hand-waving:

1. What happens between `javac Hello.java` and the CPU executing machine code.
2. Where every object, reference and local variable lives, and when it dies.
3. Exactly what `map.put(k, v)` does, step by step, including hashing, indexing, collisions, treeification and resizing.
4. Why two threads incrementing a counter lose updates, and the three different ways to fix it.
5. What bytes travel over the wire when a browser loads a page.
6. How Tomcat turns a TCP connection into a `doGet()` call.
7. What problem Spring solved, and what the container does with `@Autowired`.
8. What Spring Boot does during `SpringApplication.run()`.
9. Why a Hibernate entity change gets saved without calling `save()`.
10. How an order flows through an API gateway, three services, Kafka and Redis in production, and how to debug it when it breaks.

## 3. Positioning — what makes this different

| Typical tutorial site | Beyond Java |
|---|---|
| Topic-first ("Here is HashMap") | **Problem-first** ("You need to find an employee by ID in 2 million records…") |
| API usage | **Usage + internal mechanism + source code tour** |
| Static diagrams | **Interactive, steppable simulations** driven by the learner's input |
| Independent articles | **One connected journey** with explicit prerequisite links and "this connects to…" bridges |
| Technology snapshot | **Evolution narrative**: plain Java → Servlets → Spring → Boot → microservices, each step motivated by the last one's pain |
| Unspecified accuracy | **Fidelity labels** on every claim and visualization: _Spec_ / _HotSpot impl_ / _Teaching model_ |
| Example output typed by hand | **Every code output comes from a real JDK run**, checked in CI |

### The Evolution Thread (signature feature)

A single running case study, **"Bookshelf"**, a small online bookstore (provisional), is rebuilt as the learner moves through the stack:

| Stage | Module | Bookshelf becomes… | The pain that forces the next stage |
|---|---|---|---|
| 1 | 01–04 | In-memory Java program (collections, threads) | Data lost on restart; no way for users to reach it |
| 2 | 05 | Raw socket HTTP server, hand-written | Parsing HTTP, threads and routing by hand for every app |
| 3 | 06–07 | Servlet + JSP + JDBC app on Tomcat | `new` everywhere, tight coupling, repeated JDBC boilerplate, XML config |
| 4 | 09 | Spring Framework app (IoC, MVC, transactions) | Lots of configuration, external Tomcat, dependency version juggling |
| 5 | 10–12 | Spring Boot + JPA + Security REST API | One deployable owned by many teams, scaling everything together |
| 6 | 14 | Microservices with Kafka, Redis, gateway | Ops complexity, so containers, orchestration and observability |
| 7 | 15–16 | Containerized, observable, deployed system | — production-ready |

Every framework module begins with a **"Life before X"** lesson that uses Bookshelf to make the pain concrete.

## 4. Target learner

- Knows: variables, loops, conditions, methods, constructors, classes/objects, inheritance, polymorphism, abstraction, encapsulation.
- Does **not** know: anything about the JVM, collections internals, threads, networking, HTTP, databases, Servlets, Spring, build tools, or production systems.
- Assumption rule: **a term is unknown until a lesson has introduced it.** The build enforces this through glossary links and prerequisite checks (see [CONTENT_GUIDELINES.md](CONTENT_GUIDELINES.md)).

Secondary audiences: developers preparing for interviews, and working Spring developers who never learned the internals.

## 5. Product principles

1. **Depth over breadth.** One excellent module beats ten shallow ones. Lessons the platform has not finished are shown as _planned_, with their outline. They are never padded.
2. **Problem → concept → mechanism → practice.** Every lesson follows this arc.
3. **Honest simulations.** A JavaScript visualization is a teaching model, not a JVM. We say so.
4. **Verified, cited, versioned.** Technical claims link to primary sources (JLS, JVMS, JEPs, OpenJDK source, official framework docs) and name the version they apply to.
5. **Calm, readable, premium UI.** Motion explains things; it is never decoration.
6. **Local-first.** No account and no backend. Progress lives in the browser and can be exported.

## 6. Success criteria

### Milestone 1 (validates the approach)
The **JVM Internals module (Module 01)** is complete to the quality bar. A beginner can:
- Draw the stack/heap/metaspace picture for a given snippet.
- Narrate class loading → linking → initialization for a class.
- Explain why an object becomes garbage, and roughly what G1 does about it.
- Explain interpreter vs JIT and why "warm-up" exists.

### Product-level
- All 17 modules complete (status `complete` per the Definition of Done in [CONTENT_GUIDELINES.md](CONTENT_GUIDELINES.md#definition-of-done)).
- 26+ required interactive visualizations shipped, each with fidelity labels, keyboard control and a text alternative.
- Zero fabricated outputs: every `Output:` block is produced by the example-verification pipeline.
- Lighthouse ≥ 95 performance/accessibility on lesson pages; WCAG 2.2 AA.

## 7. Non-goals (for v1)

- User accounts, server-side progress, social features, comments.
- Real in-browser Java execution. v1 uses verified traces and simulations. Real execution is evaluated in a later phase (see [ARCHITECTURE.md §9](ARCHITECTURE.md#9-code-execution-strategy)).
- Video content.
- Covering every Java library. The curriculum targets what an enterprise Java developer needs to understand deeply.
