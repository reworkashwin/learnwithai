# Curriculum — Beyond Java

Status: **Proposed (Phase 1) — awaiting review.**
This is the full structure: modules → chapters → lessons with their key subtopics. During Phase 4 each module is researched again against primary sources, and its lesson outlines are refined into the YAML manifests (see [ARCHITECTURE.md §3](ARCHITECTURE.md#3-content-model)).

**Legend**
- `◆` = signature interactive visualization · `◇` = diagram (Mermaid/React Flow/SVG)
- `[deep]` = deep-dive lesson (optional on first pass, required for "expert" track) · `[opt]` = optional/elective
- `⟵ Mx.Cy` = explicit prerequisite outside the natural order
- IDs: `M01.C02.L03` = Module 01, Chapter 2, Lesson 3

**Sizing:** 17 modules + capstone · 121 chapters · ~580 lessons. Lessons are deliberately small: one mechanism per lesson, ~10–30 min each, roughly 200–250 hours of learning. Lessons tagged `[deep]`/`[opt]` (~15%) can be skipped on a first pass.

---

## Journey overview

```
 Starting point: OOP fundamentals
        │
 M00 Orientation & Toolchain ............ how computers run programs; javac/java by hand; Maven & Git basics
 M01 How Java Runs: JVM Internals ....... ★ flagship / first vertical slice
 M02 Java Language Deep Dive ............ Object, Strings, exceptions, generics, lambdas, streams, reflection, I/O
 M03 Data Structures & Collections ...... DS primer + internals of every major collection
 M04 Concurrency ........................ threads → JMM → locks → executors → virtual threads
 M05 Networking & the Web ............... TCP/IP, DNS, HTTP, TLS, sockets in Java, build-your-own HTTP server
 M06 Databases & JDBC ................... SQL, indexes, transactions, isolation, JDBC, pooling
 M07 Servlets, JSP & Tomcat ............. the foundation under Spring MVC
 M08 Software Design & Patterns ......... coupling, SOLID, patterns (esp. Proxy, Factory, Template Method)
 M09 Spring Framework Internals ......... IoC, DI, bean lifecycle, AOP proxies, transactions, MVC
 M10 Spring Boot & REST APIs ............ auto-configuration, startup, embedded server, API design
 M11 Persistence: JPA, Hibernate, Spring Data
 M12 Spring Security
 M13 Build, Test & Code-Level Production Practices
 M14 Microservices & Distributed Systems  Kafka, Redis, resilience, sagas
 M15 Deployment & Production Engineering  Docker, Kubernetes, CI/CD, observability, JVM troubleshooting
 M16 System Design for Java Developers
 CAP Capstone: Bookshelf, end to end
        │
 Final destination: production-ready Java developer
```

**Evolution thread checkpoints** (each one is a "Life before X" lesson): M05.C6 (before Servlets) → M07.C1 → M09.C1 (before Spring) → M10.C1 (before Boot) → M11.C1 (before ORM) → M14.C1 (before microservices) → M15.C1 (before containers).

---

## M00 — Orientation & Toolchain
**Why:** Later modules assume the learner understands memory, processes, binary numbers and how to compile/run Java without an IDE. Many learners don't, and the original curriculum never teaches it.
**Unlocks:** everything.

### C1 How computers run programs
- **L1 CPU, memory and storage** — what a CPU does (fetch/decode/execute); RAM vs disk; why memory access speed matters (cache intuition). `◇`
- **L2 Binary, hexadecimal and bits** — number bases; bytes; two's complement for `int`; overflow (`Integer.MAX_VALUE + 1`); why hex appears in hash codes and memory addresses.
- **L3 Bitwise operators** — `& | ^ ~ << >> >>>`; masks; powers of two; *used later by HashMap's `(n-1) & hash`* (forward link).
- **L4 Operating systems, processes and the shell** — what an OS does; processes; files & paths; environment variables; terminal essentials.
- **L5 Compiled vs interpreted vs "Java's way"** — machine code; compilers; interpreters; why portability mattered in 1995; bridge to M01.

### C2 Your Java toolchain
- **L1 Installing a JDK and what's inside it** — vendors (OpenJDK builds), `JAVA_HOME`, `PATH`, `bin/` tools.
- **L2 javac and java by hand** — compile/run without an IDE; source-file mode (`java Hello.java`); compact source files & instance `main` (JDK 25, JEP 512).
- **L3 Packages, classpath and JAR files** — packages ↔ directories; `-cp`; creating/running a JAR; manifest.
- **L4 The IDE as a tool, not magic** — what IntelliJ/VS Code do for you; debugger basics (breakpoints, stepping, watches).
- **L5 Maven essentials** — why build tools exist; `pom.xml`; coordinates; dependencies from Maven Central; `mvn package`. *(Depth comes in M13. This is enough for M06/M07.)*
- **L6 Git essentials** — commits, branches, remotes; enough to follow along.

### C3 OOP refresher, with internals hooks
- **L1 static vs instance** — class-level vs object-level state; why `main` is static; *forward: where statics live (M01).*
- **L2 Interfaces vs abstract classes** — default/static/private interface methods; when to use each.
- **L3 Access modifiers, final, and immutability basics.**
- **L4 Nested, inner, local and anonymous classes** — the hidden outer reference; *forward: lambdas (M02).*
- **L5 How to read Javadoc and the JDK source** — navigating docs.oracle.com, the OpenJDK GitHub repo, and the API spec vs implementation. This sets up the "source tour" sections used throughout.

---

## M01 — How Java Runs: JVM Internals ★ flagship
**Why:** The learner writes Java but has no model of what executes it. Every later topic (GC pauses, thread stacks, class loading in Spring/Tomcat, proxies, JIT warm-up) depends on this model.
**Requires:** M00. **Signature viz:** `◆ jvm-memory`, `◆ class-loading-pipeline`, `◆ object-creation`, `◆ gc-generational`, `◆ bytecode-stepper`.

### C1 The big picture
- **L1 Why Java has a virtual machine** — "write once, run anywhere"; the JVM as a spec with many implementations (HotSpot, OpenJ9, GraalVM); *Spec vs impl* introduced.
- **L2 JDK vs JRE vs JVM** — what each contains; jlink and why a separate JRE download no longer exists (since JDK 11); `◇ nested boxes`.
- **L3 The journey of Hello.java** — source → javac → .class → class loader → runtime data areas → execution engine → OS/CPU. `◆ end-to-end overview` (clickable components).
- **L4 Java version history and release cadence** — 6-month cadence, LTS (8, 11, 17, 21, 25); preview features and JEPs; how to read a JEP.

### C2 Bytecode and class files
- **L1 What javac actually produces** — lexing/parsing/attribution (light), desugaring (string concat, enhanced for, autoboxing); `javap -c -v`.
- **L2 Class file structure** — magic number, version, constant pool, access flags, fields, methods, attributes (Code, LineNumberTable, StackMapTable). `◇ annotated hex dump`
- **L3 The operand stack and local variables** — stack-machine model; `iload`, `iadd`, `istore`, `invoke*`, `return`. `◆ bytecode-stepper` (step through `int c = a + b;`)
- **L4 Method invocation bytecodes** — `invokestatic/virtual/special/interface/dynamic`; *connects to polymorphism* (vtables as an implementation technique, labeled impl).
- **L5 invokedynamic** `[deep]` — bootstrap methods; how lambdas and string concatenation use it (forward link to M02).

### C3 The class loader subsystem
- **L1 Loading** — finding bytes, creating the `Class` object; lazy loading (when a class gets loaded). `◆ class-loading-pipeline`
- **L2 The class loader hierarchy** — bootstrap, platform, application loaders; parent delegation; `ClassLoader.getParent()`; demo printing loaders.
- **L3 Linking: verification** — why bytecode isn't trusted; type checking with stack map frames; `VerifyError`.
- **L4 Linking: preparation and resolution** — static fields default values; symbolic → direct references; lazy resolution.
- **L5 Initialization** — `<clinit>`; triggers of initialization (JLS §12.4.1); static init order; initialization is thread-safe (→ holder idiom later).
- **L6 Initialization edge cases** `[deep]` — circular static init, constants (`static final` compile-time constants inlined), interface initialization, `ExceptionInInitializerError` / `NoClassDefFoundError` vs `ClassNotFoundException`.
- **L7 Custom class loaders and why frameworks need them** — isolation in Tomcat webapps, hot reload (Spring DevTools), plugin systems; class identity = name + loader. *(Forward links M07, M10.)*

### C4 Runtime data areas
- **L1 Overview: per-JVM vs per-thread areas** — `◆ jvm-memory` (overview mode).
- **L2 The Java stack and stack frames** — frames, locals, operand stack, return; `StackOverflowError`; recursion visualized. `◆ jvm-memory` (stack mode)
- **L3 The heap** — where objects live; references vs objects; `OutOfMemoryError: Java heap space`.
- **L4 Stack vs heap with real code** — primitives vs references in locals; passing references to methods ("Java is pass-by-value of references"). `◆ jvm-memory` (learner-editable snippet presets)
- **L5 PC register and native method stack** — what "current instruction" means per thread; JNI and native methods (brief).
- **L6 Method area and Metaspace** — class metadata, runtime constant pool; PermGen → Metaspace (JDK 8) history; `OutOfMemoryError: Metaspace` and classloader leaks.
- **L7 Code cache and direct memory** `[deep]` — JIT code storage; off-heap `ByteBuffer.allocateDirect` (forward M05 NIO).

### C5 Objects inside the JVM
- **L1 What `new` really does** — `new` bytecode → class init check → allocate → zero → header → `<init>` constructor chain. `◆ object-creation`
- **L2 Object memory layout (HotSpot)** — mark word, class pointer, fields, padding, alignment; **compact object headers (JDK 25, JEP 519)**; measuring with JOL. *Labeled impl.*
- **L3 Arrays in memory** — array header + length; contiguous elements; why `int[]` vs `Integer[]` matters (forward to Collections).
- **L4 Fast allocation: TLABs and bump-the-pointer** `[deep]` *(impl)*.
- **L5 References and reachability** — strong references; object graphs; what "reachable" means. `◆ jvm-memory` (graph view)

### C6 Garbage collection
- **L1 Why automatic memory management** — manual memory bugs (dangling pointers, leaks) vs GC trade-offs.
- **L2 GC roots and reachability analysis** — what the roots are (stack locals, statics, JNI, active threads…); mark phase. `◆ gc-generational` (mark mode)
- **L3 Core algorithms** — mark-sweep, mark-compact, copying; fragmentation; trade-offs. `◆ gc-algorithms` (compare)
- **L4 Generational hypothesis and the young/old split** — eden, survivor spaces, promotion, tenuring threshold; minor vs major/full GC. `◆ gc-generational`
- **L5 Stop-the-world, safepoints, throughput vs latency** — what a pause is; why it matters to a web app.
- **L6 G1 (the default collector)** — regions, remembered sets (intuition), mixed collections, pause-time goal.
- **L7 ZGC and low-latency collection** `[deep]` — concurrent compaction, colored pointers/load barriers (intuition); generational ZGC (non-generational mode removed in JDK 24). Parallel, Serial, Shenandoah; history (CMS removed in JDK 14).
- **L8 Reading GC logs and choosing a collector** — `-Xlog:gc*`; `-Xms/-Xmx`; basic tuning philosophy ("measure first").
- **L9 Memory leaks in a GC'd language** — static collections, listeners, ThreadLocals, classloader leaks (forward M15 heap dumps).
- **L10 Reference types** — soft, weak, phantom; `ReferenceQueue`; `Cleaner` vs deprecated `finalize()`. `◆ reference-types` *(→ WeakHashMap in M03)*

### C7 The execution engine
- **L1 Interpreter** — how bytecode is executed instruction by instruction.
- **L2 JIT compilation and tiered compilation** — C1/C2, profiling, hot methods, warm-up; `-XX:+PrintCompilation`. `◆ tiered-jit`
- **L3 What the JIT optimizes** `[deep]` — inlining, escape analysis & scalar replacement, lock elision, loop optimizations, deoptimization.
- **L4 Why microbenchmarks lie, and JMH** — dead code elimination, warm-up; intro to JMH.
- **L5 AOT, CDS and startup** `[deep]` — class data sharing, AOT cache (Project Leyden JEPs, version-dependent), GraalVM native image overview. *(Forward to M10 startup.)*

### C8 Putting it together
- **L1 Trace a full program run** — walk-through of a small program from launch to exit: loaders, frames, heap, GC, JIT. `◆ end-to-end` (guided mode)
- **L2 JVM tools you'll use forever** — `jcmd`, `jps`, `jstat`, `jinfo`, JFR + JMC (intro; depth in M15).
- **L3 Module review & interview questions.**

---

## M02 — Java Language Deep Dive
**Why:** Collections, concurrency and every framework depend on these language mechanics. Examples: equals/hashCode for HashMap, generics for type-safe APIs, lambdas for streams and CompletableFuture, reflection and dynamic proxies for Spring.
**Requires:** M01. **Signature viz:** `◆ string-pool`, `◆ exception-propagation`, `◆ type-erasure`, `◆ stream-pipeline`, `◆ dynamic-proxy`.

### C1 java.lang.Object
- **L1 The Object class and its methods** — what every class inherits and why.
- **L2 equals() — identity vs equality** — `==` vs `equals`; the equals contract (reflexive, symmetric, transitive, consistent, null).
- **L3 hashCode() and the equals/hashCode contract** — why both; what breaks if you override one; default identity hash (impl note).
- **L4 toString, getClass, clone** — why `clone` is considered broken; copy constructors.

### C2 Strings
- **L1 String immutability and why** — security, caching hash, thread safety, pool.
- **L2 The String pool** — literals vs `new String`; `intern()`; pool lives in the heap (since JDK 7). `◆ string-pool`
- **L3 String internals** — compact strings (Latin-1/UTF-16 coder, JDK 9); `hashCode` caching; Unicode, code points, `char` limits.
- **L4 Concatenation internals** — `+` → `StringBuilder` (old) → `invokedynamic` `StringConcatFactory` (JDK 9+).
- **L5 StringBuilder vs StringBuffer** — growth strategy; synchronization cost.
- **L6 Text blocks, formatting, and common string pitfalls.**

### C3 Primitives and wrappers
- **L1 Wrapper classes** — why they exist (generics, collections, null).
- **L2 Autoboxing/unboxing internals** — `valueOf`, Integer cache (-128..127), `==` trap, NPE on unboxing. `◆ integer-cache`
- **L3 Numeric pitfalls** — floating point, `BigDecimal` for money, integer overflow.

### C4 Exceptions
- **L1 Why exceptions exist** — error codes vs exceptions.
- **L2 The exception hierarchy** — `Throwable`, `Error`, `Exception`, `RuntimeException`. `◇`
- **L3 Checked vs unchecked** — the debate; how frameworks (Spring) chose unchecked.
- **L4 How an exception propagates** — stack unwinding through frames; exception table in bytecode. `◆ exception-propagation`
- **L5 try/catch/finally and try-with-resources** — `AutoCloseable`; suppressed exceptions; desugaring.
- **L6 Custom exceptions and good practices** — wrapping/chaining causes; don't swallow; meaningful messages.

### C5 Generics
- **L1 Why generics** — raw-type `ArrayList` and `ClassCastException`s.
- **L2 Generic classes, methods and bounds** — `<T extends Comparable<T>>`.
- **L3 Wildcards and PECS** — `? extends` / `? super`; why `List<Integer>` is not a `List<Number>`.
- **L4 Type erasure** — what the bytecode contains; bridge methods; what you can't do (`new T()`, `instanceof List<String>`). `◆ type-erasure`
- **L5 Reifiable types, heap pollution, `@SafeVarargs`** `[deep]`.

### C6 Functional Java
- **L1 Lambdas and functional interfaces** — from anonymous classes to lambdas; `java.util.function`.
- **L2 How lambdas work inside** — `invokedynamic` + `LambdaMetafactory`; capture; effectively final (⟵ M01.C2.L5).
- **L3 Method references.**
- **L4 Streams: the pipeline model** — source → intermediate → terminal; laziness; short-circuiting. `◆ stream-pipeline`
- **L5 Collectors, grouping and reduction.**
- **L6 Optional — intended use and misuse.**
- **L7 Streams internals** `[deep]` — Spliterator, stream flags, why order matters; parallel (forward M04).

### C7 Types, modern Java and the type system
- **L1 Enums and their internals** — enums as classes; `values()`; `EnumMap`/`EnumSet` (forward M03); enum singletons.
- **L2 Records** — what the compiler generates; canonical/compact constructors; immutability limits.
- **L3 Sealed classes and interfaces.**
- **L4 Pattern matching** — `instanceof` patterns, switch expressions & patterns, record patterns; exhaustiveness.
- **L5 `var`, flexible constructor bodies (JDK 25), module import declarations (JDK 25) and other modern features** — with "since" badges.
- **L6 Date & Time API (java.time)** — why `Date`/`Calendar` failed; `Instant`, `LocalDateTime`, `ZonedDateTime`; time zones in servers.

### C8 Annotations, reflection and dynamic proxies
- **L1 Annotations** — declaring them; retention (SOURCE/CLASS/RUNTIME); targets; meta-annotations.
- **L2 Reflection** — `Class`, `Method`, `Field`, `Constructor`; invoking; performance & `MethodHandle`s.
- **L3 Building a mini annotation processor at runtime** — scan a class, find `@MyInject`, set fields. *This is a "baby Spring" foreshadowing M09.*
- **L4 Dynamic proxies (`java.lang.reflect.Proxy`)** — `InvocationHandler`; interface-only limitation. `◆ dynamic-proxy` *(⟶ M08 Proxy, M09 AOP)*
- **L5 Bytecode generation libraries** `[deep]` — CGLIB/ByteBuddy concept; the Class-File API (JDK 24+). *(⟶ M09 CGLIB proxies)*
- **L6 Compile-time annotation processing** `[opt]` — how Lombok/MapStruct-type tools work.

### C9 Java I/O and serialization
- **L1 Streams of bytes and characters** — `InputStream`/`OutputStream`, `Reader`/`Writer`, encodings.
- **L2 Buffering and the decorator design of java.io** — *foreshadows Decorator pattern (M08).*
- **L3 Files with NIO.2** — `Path`, `Files`, directory walking, file attributes.
- **L4 Serialization** — `Serializable`, `serialVersionUID`, why Java serialization is dangerous; JSON as the modern alternative (forward M05).

### C10 Java Platform Module System
- **L1 Why modules** — classpath hell; strong encapsulation.
- **L2 module-info.java** — `requires`, `exports`, `opens` (and why reflection frameworks need `opens`).
- **L3 Modules in practice** — jlink custom runtimes; most Spring apps still on classpath, and why.

---

## M03 — Data Structures & Collections
**Why:** Every real application stores and finds data in memory. The learner needs the data-structure fundamentals the JDK builds on, then the actual implementations.
**Requires:** M02 (equals/hashCode, generics, lambdas, weak refs). **Signature viz:** `◆ arraylist-resize`, `◆ linkedlist-ops`, `◆ hashmap` (flagship), `◆ treemap-rbtree`, `◆ priorityqueue-heap`, `◆ hashset`, `◆ iterator-failfast`.
**Note:** ConcurrentHashMap's full internals move to **M04** because they require CAS and `volatile`. M03 covers its API and shows why `Collections.synchronizedMap` is insufficient.

### C1 Data structures primer
- **L1 Why arrays aren't enough** — fixed size, insertion cost, search by key (the employee-by-ID story).
- **L2 Big-O and how to reason about cost** — O(1), O(log n), O(n), O(n log n); amortized analysis (with ArrayList growth as preview). KaTeX.
- **L3 Linked structures** — nodes and references; singly/doubly linked.
- **L4 Hash tables from scratch** — hash functions, buckets, collisions (chaining vs open addressing), load factor. Build a tiny one in Java.
- **L5 Trees** — BST, balance, why red-black trees; rotations (intuition). `◆ bst-vs-rbtree`
- **L6 Binary heaps** — array-backed heap; sift up/down. `◆ heap`
- **L7 Memory reality** — caches and locality: why `ArrayList` usually beats `LinkedList`.

### C2 The Collections Framework design
- **L1 Why a collections framework** — pre-1.2 `Vector`/`Hashtable`; interfaces vs implementations.
- **L2 The hierarchy** — `Iterable` → `Collection` → `List/Set/Queue/Deque`; `Map` separately; sequenced collections (JDK 21). `◇ interactive hierarchy`
- **L3 Iterable, Iterator and the for-each loop** — desugaring.
- **L4 Fail-fast iterators** — `modCount`; `ConcurrentModificationException` is best-effort, not guaranteed; "weakly consistent" iterators in concurrent collections. `◆ iterator-failfast`
- **L5 ListIterator, removeIf and safe modification patterns.**

### C3 Lists
- **L1 ArrayList internals** — `elementData`, `size`, lazy default capacity, growth (~1.5×, `Arrays.copyOf`), `add/get/remove/contains` flows. `◆ arraylist-resize` *(source tour: `ArrayList.grow`)*
- **L2 LinkedList internals** — `Node<E>` prev/next, `first/last`; index lookup walks from nearer end. `◆ linkedlist-ops`
- **L3 ArrayList vs LinkedList — the honest comparison** — Big-O vs real benchmarks (JMH results, verified).
- **L4 Vector and Stack (legacy)** — why `ArrayDeque` replaces `Stack`.
- **L5 Immutable & unmodifiable lists** — `List.of` vs `Collections.unmodifiableList` vs `toList()`; nulls; views.

### C4 Hashing and HashMap ★
- **L1 The problem HashMap solves** — lookup by key in O(1) average; the analogy of a building's mailboxes.
- **L2 HashMap's structure** — `table`, `Node<K,V>`, `size`, `threshold`, `loadFactor`, `modCount`; lazy table allocation. `◆ hashmap` (structure view)
- **L3 put() step by step** — `hash()` spreading (`h ^ (h >>> 16)`), index `(n-1) & hash` (⟵ M00.C1.L3), empty bucket vs existing key vs collision; `putVal` source tour. `◆ hashmap` (learner types keys)
- **L4 get(), containsKey() and the role of equals()** — hash match → equals; why mutable keys break.
- **L5 Collisions and bad hashCodes** — chaining; degenerate case; `◆ hashmap` "evil hashCode" preset.
- **L6 Resizing and rehashing** — threshold = capacity × 0.75; doubling; lo/hi split without recomputing hashes. `◆ hashmap` (resize mode)
- **L7 Treeification** — `TREEIFY_THRESHOLD = 8`, `MIN_TREEIFY_CAPACITY = 64`, `UNTREEIFY_THRESHOLD = 6`; `TreeNode`; why it exists (hash-flooding DoS). `◆ hashmap` (tree mode)
- **L8 remove(), null keys, iteration order and complexity summary.**
- **L9 Initial capacity, load factor and memory cost** — `HashMap.newHashMap(n)` (JDK 19).

### C5 Other maps
- **L1 LinkedHashMap** — doubly linked entry list; insertion vs access order; building an LRU cache with `removeEldestEntry`. `◆ linkedhashmap-lru`
- **L2 TreeMap** — red-black tree; `compareTo` consistency; navigable APIs. `◆ treemap-rbtree`
- **L3 Hashtable — the legacy synchronized map.**
- **L4 WeakHashMap** — weak keys + `ReferenceQueue` (⟵ M01.C6.L10); caching pitfalls.
- **L5 IdentityHashMap** — reference equality; linear probing; use cases (graph traversal, serialization).
- **L6 EnumMap and EnumSet** — array/bit-vector implementations.

### C6 Sets
- **L1 HashSet is a HashMap** — `PRESENT` dummy value; source tour. `◆ hashset`
- **L2 LinkedHashSet and TreeSet.**
- **L3 Set operations and equality pitfalls.**

### C7 Queues and deques
- **L1 Queue and Deque contracts** — offer/poll/peek vs add/remove/element.
- **L2 ArrayDeque internals** — circular buffer, head/tail. `◆ arraydeque-ring`
- **L3 PriorityQueue internals** — binary heap in an array; comparator. `◆ priorityqueue-heap`
- **L4 Blocking queues** — preview only; full treatment in M04.

### C8 Ordering and sorting
- **L1 Comparable vs Comparator** — natural vs external ordering; consistency with equals.
- **L2 Building comparators** — `comparing`, `thenComparing`, `reversed`, nulls.
- **L3 Sorting internals** — TimSort for objects (stable), dual-pivot quicksort for primitives; why the difference. `◆ timsort-runs` `[deep]`

### C9 Choosing and using collections well
- **L1 Thread safety of collections** — what is/isn't safe; synchronized wrappers and compound actions (forward M04).
- **L2 Concurrent collections overview** — ConcurrentHashMap, CopyOnWriteArrayList, ConcurrentLinkedQueue; full internals in M04.
- **L3 The decision guide** — choose-a-collection interactive flowchart. `◇`
- **L4 Collections in real Spring applications** — caches, request-scoped maps, DTO lists, `Map<String, Handler>` strategy registries.
- **L5 Module review & interview questions.**

---

## M04 — Concurrency
**Why:** Servers handle many users at once. Every web container, connection pool and Kafka consumer is concurrent code. Without this module, Servlet thread-safety, Spring singletons and `@Async` stay mysterious.
**Requires:** M01 (stacks per thread), M03. **Signature viz:** `◆ thread-lifecycle`, `◆ race-condition`, `◆ monitor-lock`, `◆ deadlock`, `◆ thread-pool`, `◆ cas-loop`, `◆ chm-internals`, `◆ virtual-threads`.

### C1 Foundations
- **L1 Why concurrency** — CPU cores, waiting on I/O, responsiveness; concurrency vs parallelism.
- **L2 Processes vs threads** — memory sharing; per-thread stacks (⟵ M01.C4). `◇`
- **L3 Creating and running threads** — `Thread`, `Runnable`, `start()` vs `run()`, join, daemon threads.
- **L4 Thread lifecycle** — NEW, RUNNABLE, BLOCKED, WAITING, TIMED_WAITING, TERMINATED; transitions. `◆ thread-lifecycle`
- **L5 Scheduling, sleep, yield, interruption** — OS scheduling (Java platform threads map 1:1 to OS threads, impl); cooperative interruption.

### C2 The shared-state problem
- **L1 Race conditions** — `count++` is three steps; lost updates. `◆ race-condition` (interleaving explorer)
- **L2 Critical sections and atomicity.**
- **L3 Visibility and reordering** — CPU caches, compiler reordering; the "stuck loop" demo.
- **L4 The Java Memory Model and happens-before** — program order, monitor lock rule, volatile rule, thread start/join; data races defined. `◆ happens-before`
- **L5 Safe publication and immutability** — final fields semantics; immutable objects as a concurrency tool.

### C3 Locks and coordination
- **L1 synchronized and intrinsic locks (monitors)** — methods vs blocks; reentrancy. `◆ monitor-lock`
- **L2 How monitors work in HotSpot** `[deep]` — object header lock bits; lightweight vs inflated monitors (biased locking removed); labeled impl.
- **L3 volatile** — visibility + ordering, not atomicity; double-checked locking done right.
- **L4 wait/notify/notifyAll** — guarded blocks; spurious wakeups; producer-consumer by hand.
- **L5 Deadlock** — four conditions; lock ordering; detection via thread dump. `◆ deadlock`
- **L6 Livelock and starvation** — fairness.
- **L7 ReentrantLock and Condition** — tryLock, timeouts, fairness; AQS overview `[deep]`.
- **L8 ReadWriteLock and StampedLock.**
- **L9 Synchronizers** — CountDownLatch, CyclicBarrier, Semaphore, Phaser (brief).

### C4 Lock-free programming
- **L1 Compare-and-swap (CAS)** — hardware support; retry loops. `◆ cas-loop`
- **L2 Atomic variables** — `AtomicInteger`, `LongAdder` (striping), ABA problem.
- **L3 VarHandles** `[deep]`.

### C5 Executors and thread pools
- **L1 Why not one thread per task** — cost of threads; pooling.
- **L2 ExecutorService and ThreadPoolExecutor internals** — core/max size, work queue, keep-alive, rejection policies; the task-flow decision. `◆ thread-pool`
- **L3 Callable and Future.**
- **L4 Sizing thread pools** — CPU-bound vs I/O-bound; Little's Law intuition.
- **L5 Scheduled executors.**
- **L6 Shutdown correctly** — `shutdown`, `awaitTermination`, `close()` (JDK 19+).

### C6 Asynchronous composition
- **L1 CompletableFuture** — thenApply/thenCompose/thenCombine, exception handling, which thread runs what.
- **L2 ForkJoinPool and work stealing** — `◆ work-stealing`; common pool.
- **L3 Parallel streams — when they help and when they hurt.**

### C7 Concurrent collections internals
- **L1 BlockingQueue implementations** — ArrayBlockingQueue (one lock, two conditions), LinkedBlockingQueue (two locks).
- **L2 ConcurrentHashMap internals (JDK 8+)** — CAS on empty bins, `synchronized` on bin head, `volatile` table reads, `sizeCtl`, cooperative resizing with `ForwardingNode`, `LongAdder`-style counting; JDK 7 segments as history. `◆ chm-internals`
- **L3 CopyOnWriteArrayList and ConcurrentLinkedQueue** — trade-offs.
- **L4 ThreadLocal** — per-thread map; leaks in thread pools (⟶ Spring's request/transaction context).

### C8 Modern concurrency
- **L1 Virtual threads** — the thread-per-request scalability problem; mounting/unmounting on carriers; continuations (impl); pinning and the JDK 24 `synchronized` fix (JEP 491). `◆ virtual-threads`
- **L2 When virtual threads help (I/O) and when they don't (CPU)** — pooling anti-pattern; ThreadLocal caution.
- **L3 Scoped values (final in JDK 25)**.
- **L4 Structured concurrency** — `StructuredTaskScope`; **preview in JDK 21–27, final in JDK 28 (JEP 543)**; version badge and update trigger.

### C9 Diagnosing concurrency
- **L1 Thread dumps** — `jstack`/`jcmd Thread.print`; reading states and lock owners; finding a deadlock.
- **L2 Common concurrency bugs and how to test them** — jcstress overview, stress testing.
- **L3 Performance debugging** — contention, JFR lock events (intro).
- **L4 Module review & interview questions.**

---

## M05 — Networking & the Web
**Why:** Before a learner can understand a Servlet, they must understand what a server, a client, a port, a TCP connection and an HTTP message are. The module ends with the learner **building a tiny HTTP server with raw sockets**. That experience is the motivation for Servlet containers.
**Requires:** M04 (threads per connection), M02.C9 (I/O). **Signature viz:** `◆ packet-journey`, `◆ tcp-handshake`, `◆ dns-resolution`, `◆ http-request-response` (flagship), `◆ tls-handshake`, `◆ nio-selector`.

### C1 How computers talk
- **L1 Networks, the internet and layers** — the TCP/IP model; encapsulation (data → segment → packet → frame). `◆ packet-journey`
- **L2 IP addresses** — IPv4/IPv6, private vs public, localhost, NAT (intuition).
- **L3 Ports and sockets** — a socket = IP + port; well-known ports; what "listening" means.
- **L4 DNS** — resolution chain, records (A, AAAA, CNAME), caching/TTL. `◆ dns-resolution`
- **L5 TCP vs UDP** — reliability, ordering, flow control (intuition); when UDP is used.
- **L6 The TCP handshake and connection teardown** — SYN/SYN-ACK/ACK; FIN; TIME_WAIT (intuition). `◆ tcp-handshake`

### C2 Networking in Java
- **L1 Socket and ServerSocket** — echo server & client; blocking I/O.
- **L2 One thread per connection** — (⟵ M04) scaling limits.
- **L3 NIO: channels, buffers and selectors** — non-blocking I/O, event loops. `◆ nio-selector` *(⟶ Tomcat NIO connector, Netty)*
- **L4 Timeouts and failure modes** — connect vs read timeouts; what a "connection reset" means.

### C3 HTTP
- **L1 What HTTP is** — request/response over TCP; text protocol (HTTP/1.1). `◆ http-request-response`
- **L2 Anatomy of a request** — method, path, query, version, headers, body.
- **L3 Anatomy of a response** — status line, headers, body.
- **L4 HTTP methods and their semantics** — safe, idempotent; GET vs POST vs PUT vs PATCH vs DELETE.
- **L5 Status codes** — classes, the important ones, choosing correctly.
- **L6 Headers that matter** — Content-Type, Content-Length, Accept, Cache-Control, Authorization, Location.
- **L7 Connection lifecycle and keep-alive** — persistent connections; HTTP/2 multiplexing and HTTP/3/QUIC (overview).
- **L8 Statelessness, cookies and sessions** — why HTTP is stateless; `Set-Cookie`; session IDs; cookie flags (HttpOnly, Secure, SameSite).
- **L9 Caching and conditional requests** `[deep]` — ETag, 304.

### C4 Security on the wire
- **L1 Cryptography basics for developers** — hashing vs encryption; symmetric vs asymmetric; signatures; certificates. *(Prerequisite for TLS, JWT, password storage.)*
- **L2 HTTPS and TLS** — handshake (TLS 1.3, simplified), certificate chains, CAs. `◆ tls-handshake`

### C5 Web architecture
- **L1 Client-server architecture and what a "web application" is.**
- **L2 The browser's side** — what happens when you type a URL (full narrative tying DNS → TCP → TLS → HTTP → render). `◆ url-to-page`
- **L3 JSON** — syntax, why it won over XML for APIs; JSON in Java with Jackson (`ObjectMapper` basics).
- **L4 REST architecture** — resources, representations, uniform interface, statelessness, HATEOAS (honest take); REST vs RPC.
- **L5 Web servers vs application servers.**
- **L6 Reverse proxies and load balancers** — Nginx-style proxying; L4 vs L7 balancing; sticky sessions. `◇`
- **L7 Calling HTTP from Java** — `java.net.http.HttpClient` (sync/async).

### C6 Life before Servlets (evolution checkpoint)
- **L1 Build your own HTTP server** — parse request line and headers from a socket by hand; route `/books`; return HTML/JSON. Bookshelf stage 2.
- **L2 What went wrong** — parsing edge cases, threading, routing, sessions, security, every app reinventing it. CGI history. *This motivates the Servlet specification.*

---

## M06 — Databases & JDBC
**Why:** Data must outlive the process. To understand JPA and transactions in Spring, the learner must first understand SQL, indexes, transactions and raw JDBC.
**Requires:** M04 (pools are concurrent resources), M05 (network connection to the DB). **Signature viz:** `◆ jdbc-query-flow`, `◆ btree-index`, `◆ transaction-isolation`, `◆ connection-pool`.

### C1 Why databases
- **L1 Files vs databases** — concurrency, durability, querying; DBMS role.
- **L2 The relational model** — tables, rows, keys, relationships.
- **L3 Normalization (1NF–3NF) and when to denormalize.**

### C2 SQL fundamentals (PostgreSQL)
- **L1 DDL: creating tables, types, constraints.**
- **L2 CRUD queries** — SELECT, INSERT, UPDATE, DELETE.
- **L3 Filtering, sorting, aggregation, GROUP BY/HAVING.**
- **L4 Joins** — inner/left/right/full; `◆ join-visualizer`.
- **L5 Subqueries, CTEs and window functions (intro).**

### C3 How a database executes queries
- **L1 Query lifecycle** — parse → plan → execute; the optimizer. `◇`
- **L2 Indexes and B-trees** — why lookups become O(log n); composite indexes; when indexes hurt writes. `◆ btree-index`
- **L3 Reading EXPLAIN plans** — seq scan vs index scan; basic tuning.

### C4 Transactions
- **L1 ACID** — atomicity, consistency, isolation, durability; the bank transfer story.
- **L2 Concurrency anomalies** — dirty read, non-repeatable read, phantom read, lost update, write skew. `◆ transaction-isolation`
- **L3 Isolation levels** — SQL standard vs PostgreSQL's actual behavior (MVCC; Read Uncommitted behaves as Read Committed). Labeled spec vs impl.
- **L4 Locks and MVCC** — row locks, `SELECT … FOR UPDATE`, deadlocks in the database.
- **L5 Durability inside the database** `[deep]` — write-ahead log (intuition).

### C5 JDBC
- **L1 JDBC architecture** — API vs driver; SPI and `ServiceLoader` driver discovery (⟵ M01.C3). `◇`
- **L2 Driver types and the wire protocol** — what the PostgreSQL driver sends over TCP (⟵ M05).
- **L3 DriverManager and Connection** — what opening a connection costs (TCP + auth + session).
- **L4 Statement vs PreparedStatement** — SQL injection demo and fix; server-side prepared statements.
- **L5 ResultSet** — cursors, fetch size, type mapping.
- **L6 Executing a query: the full flow** — Java call → driver → socket → DB → rows → objects. `◆ jdbc-query-flow`
- **L7 Transactions in JDBC** — `setAutoCommit(false)`, commit, rollback, savepoints, isolation. *(⟶ M09 @Transactional)*
- **L8 Batch processing and generated keys.**
- **L9 CallableStatement and stored procedures** `[opt]`.
- **L10 Resource management and common JDBC bugs** — leaks, try-with-resources.

### C6 Connection pooling
- **L1 Why pools** — connection cost measured.
- **L2 DataSource vs DriverManager.**
- **L3 How a pool works** — borrow/return, max size, timeouts, validation, leak detection; HikariCP design (impl notes). `◆ connection-pool`
- **L4 Sizing a pool** — why "more connections" is often slower.

### C7 Schema evolution
- **L1 Database migrations** — why `ALTER TABLE` by hand fails in teams; Flyway/Liquibase concepts. *(Added: missing from original spec.)*
- **L2 Module review & interview questions.**

---

## M07 — Servlets, JSP & Tomcat
**Why:** Spring MVC *is* a Servlet. Every Spring Boot web app runs inside a Servlet container. This module gives the learner the foundation they need to see through Spring MVC.
**Requires:** M05 (esp. C6), M06, M04. **Signature viz:** `◆ servlet-lifecycle`, `◆ tomcat-request-pipeline` (flagship: Browser → Connector → Engine/Host/Context → FilterChain → Servlet → DB → Response), `◆ forward-vs-redirect`, `◆ session-tracking`.

### C1 Life before Servlets → the Servlet idea
- **L1 The problem Servlets solve** — revisit M05.C6; the container takes over sockets, parsing, threading and lifecycle.
- **L2 What a web container is** — contract between container and your code; Jakarta Servlet spec (6.1 in EE 11). `javax` → `jakarta` history.
- **L3 Your first Servlet on Tomcat** — Maven WAR project; deploy; Bookshelf stage 3 begins.

### C2 Servlet core
- **L1 Servlet architecture** — `Servlet`, `GenericServlet`, `HttpServlet`; how `service()` dispatches to `doGet/doPost` (source tour).
- **L2 The Servlet lifecycle** — loading, `init()`, `service()` per request, `destroy()`; load-on-startup. `◆ servlet-lifecycle`
- **L3 HttpServletRequest** — params, headers, body, attributes; how Tomcat populated it.
- **L4 HttpServletResponse** — status, headers, writers vs output streams, committing a response.
- **L5 Servlet mapping** — URL patterns, precedence rules; `web.xml` vs `@WebServlet`.
- **L6 ServletConfig and ServletContext** — per-servlet vs per-application scope.
- **L7 Forward vs redirect** — `RequestDispatcher` vs `sendRedirect`; round trips. `◆ forward-vs-redirect`
- **L8 Handling forms, POST bodies and multipart uploads.**
- **L9 Error handling** — error pages, exception mapping.

### C3 State and sessions
- **L1 Cookies in Servlets.**
- **L2 HttpSession** — how the container tracks sessions (JSESSIONID cookie, URL rewriting); session storage in memory. `◆ session-tracking`
- **L3 Session scaling problems** — sticky sessions, replication; why stateless + tokens came next (⟶ M12).

### C4 Filters and listeners
- **L1 Filters and the FilterChain** — chain of responsibility; logging/auth/encoding filters. `◆ filter-chain` *(⟶ Spring Security's filter chain)*
- **L2 Listeners** — context, session, request listeners; startup hooks (⟶ how Spring's `ContextLoaderListener` bootstrapped classic apps).

### C5 Concurrency in Servlets
- **L1 The Servlet threading model** — one instance, many threads (⟵ M04). `◆ servlet-threads`
- **L2 Thread-safety rules** — instance fields bug demo; stateless design. *(⟶ Spring singleton beans)*
- **L3 Async Servlets** `[deep]` — `startAsync`, freeing container threads.

### C6 JSP and views
- **L1 JSP fundamentals and why JSP existed** — HTML with Java mixed in.
- **L2 The JSP lifecycle** — JSP → generated servlet source → compile → load; inspect the generated `.java` in Tomcat's work dir. `◆ jsp-translation`
- **L3 Expression Language and JSTL** — removing scriptlets.
- **L4 JSP vs Servlet and the rise of template engines** — Thymeleaf; JSP's decline; SPA + JSON APIs.

### C7 MVC with Servlets
- **L1 Model 1 vs Model 2 (MVC)** — controller servlet + JSP views; Bookshelf refactor.
- **L2 The front controller pattern** — one servlet dispatching to handlers. *This is exactly what DispatcherServlet generalizes (⟶ M09.C8).*

### C8 Tomcat internals
- **L1 Tomcat architecture** — Server, Service, Connector, Engine, Host, Context, Wrapper; Catalina, Coyote, Jasper. `◇ interactive`
- **L2 Request processing inside Tomcat** — Acceptor → Poller (NIO) → worker thread pool → Coyote adapter → pipeline/valves → FilterChain → Servlet. `◆ tomcat-request-pipeline`
- **L3 Webapp class loading** — per-webapp class loaders and the reversed delegation (⟵ M01.C3.L7).
- **L4 WAR packaging and deployment** — WAR structure, `WEB-INF`; external container vs embedded (⟶ M10).
- **L5 Tuning basics** — maxThreads, acceptCount, connection timeouts.
- **L6 What went wrong (evolution checkpoint)** — `new`-everywhere coupling, JDBC boilerplate, XML, testability. *This motivates M08/M09.*
- **L7 Module review & interview questions.**

---

## M08 — Software Design & Patterns
**Why:** Spring is applied design principles at scale. DI is dependency inversion, AOP is the Proxy pattern, `JdbcTemplate` is Template Method, and the BeanFactory is Factory. Teaching these first makes Spring obvious instead of magical.
**Requires:** M02.C8 (proxies), M07. **Signature viz:** `◆ coupling-graph`, `◆ proxy-call-flow`, `◇` class diagrams per pattern.

### C1 Design quality
- **L1 Coupling and cohesion** — measuring pain; Bookshelf's `new` web. `◆ coupling-graph`
- **L2 Separation of concerns.**
- **L3 DRY, KISS, YAGNI** — and their misuse.

### C2 SOLID
- **L1 Single responsibility.**
- **L2 Open/closed.**
- **L3 Liskov substitution.**
- **L4 Interface segregation.**
- **L5 Dependency inversion** — depend on abstractions; who creates the concrete object? → *the question IoC answers.*

### C3 Creational patterns
- **L1 Factory method and abstract factory.**
- **L2 Singleton** — implementations (eager, holder idiom ⟵ M01.C3.L5, enum); why it's often an anti-pattern; contrast with "Spring singleton" (forward).
- **L3 Builder.**

### C4 Structural patterns
- **L1 Adapter.**
- **L2 Decorator** — java.io revisited (⟵ M02.C9).
- **L3 Proxy** — static proxy → dynamic proxy (⟵ M02.C8.L4); cross-cutting concerns. `◆ proxy-call-flow` *(⟶ Spring AOP)*
- **L4 Facade.**

### C5 Behavioral patterns
- **L1 Strategy** — `Comparator` revisited; `Map<String, Strategy>` registries.
- **L2 Observer** — listeners; events (⟶ Spring events, Kafka).
- **L3 Template method** — JDBC boilerplate → `JdbcTemplate` idea.
- **L4 Chain of responsibility** — filters revisited (⟵ M07.C4).
- **L5 Command** `[opt]`.

### C6 Application architecture
- **L1 Layered architecture** — controller/service/repository; dependency direction.
- **L2 Entities, DTOs and mappers** — why not expose entities.
- **L3 Repository and service layer patterns.**
- **L4 Clean architecture and hexagonal (ports & adapters)** — with honest trade-offs.
- **L5 Refactor Bookshelf by hand** — interfaces + a hand-written "assembler" class that wires everything. *This is a manual IoC container and the final bridge into Spring.*

---

## M09 — Spring Framework Internals
**Why:** The hand-written assembler from M08.C6.L5 doesn't scale. Spring automates object creation and wiring, plus cross-cutting concerns, and this module explains exactly how.
**Requires:** M08, M02.C8, M07, M06.C5.L7. **Signature viz:** `◆ ioc-container` (flagship), `◆ dependency-resolution`, `◆ bean-lifecycle`, `◆ aop-proxy`, `◆ transaction-lifecycle`, `◆ dispatcher-servlet`.

### C1 Life before Spring
- **L1 Enterprise Java in the 2000s** — J2EE/EJB 2 complexity; Rod Johnson's critique; POJOs.
- **L2 The problems, concretely** — tight coupling, untestable code, boilerplate (JDBC, transactions), configuration sprawl.
- **L3 Spring's answer** — IoC container + AOP + abstractions; the Spring module map. `◇`

### C2 IoC and dependency injection
- **L1 Inversion of Control** — Hollywood principle; who calls whom.
- **L2 Dependency injection styles** — constructor (recommended), setter, field (drawbacks: hidden deps, final, tests).
- **L3 Build a mini IoC container** — ~150 lines using reflection: scan, instantiate, wire by type. *Demystification lesson.* `◆ ioc-container` (mini mode)

### C3 The container
- **L1 BeanFactory vs ApplicationContext.**
- **L2 Configuration styles** — XML (history), `@Configuration` + `@Bean`, component scanning.
- **L3 BeanDefinition** — the blueprint; how config sources become BeanDefinitions in a registry. `◆ ioc-container`
- **L4 Component scanning internals** — classpath scanning, metadata reading (ASM-based, without loading classes), stereotypes `@Component/@Service/@Repository/@Controller`.
- **L5 The refresh() sequence** — the overall startup algorithm of `AbstractApplicationContext.refresh()` (source tour, simplified).

### C4 Bean creation and dependency resolution
- **L1 How a bean is created** — instantiate → populate properties → initialize; `doCreateBean` source tour.
- **L2 How @Autowired is resolved** — `AutowiredAnnotationBeanPostProcessor`; by type → qualifiers → `@Primary` → name fallback; `NoUniqueBeanDefinitionException`. `◆ dependency-resolution`
- **L3 @Qualifier, @Primary, collections and Optional injection.**
- **L4 Circular dependencies** — why constructor cycles fail; early references and the three-level singleton cache (historical behavior; disallowed by default in Boot since 2.6). Labeled impl.
- **L5 Lazy initialization.**

### C5 Bean lifecycle and extension points
- **L1 Bean lifecycle** — Aware interfaces, `@PostConstruct`, `InitializingBean`, init-method, destroy callbacks. `◆ bean-lifecycle`
- **L2 BeanPostProcessor** — how Spring itself is built on it (autowiring, proxies).
- **L3 BeanFactoryPostProcessor** — modifying definitions; property placeholders.
- **L4 Bean scopes** — singleton, prototype, request, session; scoped proxies.
- **L5 Spring singleton vs GoF singleton** (⟵ M08.C3.L2) — per container, and thread-safety implications (⟵ M07.C5).

### C6 Environment and configuration
- **L1 Environment, PropertySources and property resolution order.**
- **L2 @Value and type conversion.**
- **L3 Profiles.**
- **L4 Resources and resource loading.**
- **L5 Application events** — publishing/listening; transactional event listeners (⟵ M08 Observer).

### C7 AOP
- **L1 Cross-cutting concerns** — logging/security/transactions scattered everywhere.
- **L2 AOP vocabulary** — aspect, join point, pointcut, advice, weaving.
- **L3 How Spring AOP works: proxies** — auto-proxy creator (a BeanPostProcessor) wraps beans. `◆ aop-proxy`
- **L4 JDK dynamic proxies vs CGLIB** — interface vs subclass proxies; Boot defaults to CGLIB (`proxyTargetClass=true`); final classes/methods limits.
- **L5 The self-invocation trap** — why `this.method()` skips advice; demo and fixes.
- **L6 Writing aspects** — `@Aspect`, `@Around`, pointcut expressions; ordering.

### C8 Transactions
- **L1 From JDBC transactions to declarative ones** (⟵ M06.C5.L7).
- **L2 PlatformTransactionManager and resource binding** — `TransactionSynchronizationManager`, ThreadLocal-bound connections (⟵ M04.C7.L4).
- **L3 @Transactional internals** — TransactionInterceptor via proxy; begin → invoke → commit/rollback. `◆ transaction-lifecycle`
- **L4 Rollback rules** — runtime vs checked exceptions; `rollbackFor`.
- **L5 Propagation** — REQUIRED, REQUIRES_NEW, NESTED, etc. `◆ propagation-explorer`
- **L6 Isolation, readOnly and timeouts.**
- **L7 Common @Transactional pitfalls** — self-invocation, private methods, catching exceptions, wrong layer.
- **L8 JdbcTemplate and JdbcClient** — Template Method in practice (⟵ M08.C5.L3).

### C9 Spring MVC
- **L1 DispatcherServlet as front controller** (⟵ M07.C7.L2) — registration in the container.
- **L2 The request flow** — HandlerMapping → HandlerExecutionChain → HandlerAdapter → handler → return value handling → ViewResolver/message converters. `◆ dispatcher-servlet`
- **L3 HandlerMapping and request mapping internals** — `RequestMappingHandlerMapping`; matching conditions.
- **L4 HandlerAdapter and argument resolution** — `HandlerMethodArgumentResolver`s; `@RequestParam`, `@PathVariable`, `@RequestBody` (message converters).
- **L5 Views and ViewResolver** — server-side rendering with Thymeleaf.
- **L6 Interceptors vs Servlet filters** — where each sits.
- **L7 Exception handling** — `@ExceptionHandler`, `@ControllerAdvice`, `HandlerExceptionResolver`.
- **L8 Validation** — Jakarta Bean Validation, `@Valid`, `BindingResult`.
- **L9 Bookshelf on Spring (evolution checkpoint)** — and what still hurts: configuration volume, server setup, dependency versions. *This motivates Boot.*
- **L10 Module review & interview questions.**

### C10 Beyond the basics `[opt]`
- **L1 Spring WebFlux and reactive programming** — event loop model (⟵ M05.C2.L3); when to choose it vs virtual threads.
- **L2 Caching abstraction** — `@Cacheable` is also a proxy (⟶ M14 Redis).
- **L3 @Async and @Scheduled** — proxies + executors (⟵ M04.C5).

---

## M10 — Spring Boot & REST APIs
**Why:** Spring removed coupling, but configuration, server setup and dependency alignment remained. Boot automates them with "opinionated defaults you can override". Here the learner sees exactly how.
**Requires:** M09. **Signature viz:** `◆ boot-startup` (flagship: the `SpringApplication.run()` timeline), `◆ auto-config-conditions`, `◆ rest-request-flow`.

### C1 Life before Spring Boot
- **L1 Setting up a Spring MVC app by hand** — the XML/Java config, external Tomcat, WAR deploy, version matrix pain.
- **L2 Boot's ideas** — starters, auto-configuration, embedded server, externalized config, production-ready features. Spring vs Spring Boot.

### C2 Project anatomy
- **L1 Project structure and the build** — Spring Initializr; parent POM / BOM dependency management (⟵ M00.C2.L5).
- **L2 Starters** — what a starter is (a POM of dependencies); transitive dependency tree.
- **L3 The executable fat JAR** — nested JAR layout and the launcher class loader (⟵ M01.C3.L7).

### C3 Startup internals
- **L1 @SpringBootApplication decomposed** — `@SpringBootConfiguration`, `@EnableAutoConfiguration`, `@ComponentScan`.
- **L2 What SpringApplication.run() does** — deduce app type, bootstrap context, environment prep, banner, context creation, refresh, embedded server start, runners, ready events. `◆ boot-startup`
- **L3 Embedded Tomcat** — how the server is created as a bean and started during refresh; `ServletWebServerFactory`.
- **L4 Startup runners and application events.**
- **L5 Graceful shutdown.**

### C4 Auto-configuration
- **L1 How auto-configuration is discovered** — `AutoConfiguration.imports`; Boot 4's modular auto-configure jars.
- **L2 Conditional annotations** — `@ConditionalOnClass`, `@ConditionalOnMissingBean`, `@ConditionalOnProperty`; evaluation order. `◆ auto-config-conditions`
- **L3 Debugging auto-configuration** — `--debug` condition evaluation report; Actuator `conditions` endpoint.
- **L4 Writing your own auto-configuration and starter.**

### C5 Configuration
- **L1 application.properties vs application.yml.**
- **L2 Externalized configuration order** — command line, env vars, files, profiles.
- **L3 @ConfigurationProperties** — type-safe binding, validation; vs `@Value`.
- **L4 Profiles in Boot.**
- **L5 Logging in Boot** — SLF4J + Logback defaults; levels; (depth in M13).

### C6 Building REST APIs
- **L1 @RestController and @RequestMapping** — `@ResponseBody` + message converters (Jackson 3 in Boot 4).
- **L2 Request data** — `@PathVariable`, `@RequestParam`, `@RequestBody`, headers.
- **L3 ResponseEntity, status codes and headers.**
- **L4 The REST request flow end to end** — Tomcat → filters → DispatcherServlet → argument resolution → controller → service → repository → JSON. `◆ rest-request-flow`
- **L5 Validation of request bodies.**
- **L6 Error handling and ProblemDetail (RFC 9457).**
- **L7 Content negotiation.**
- **L8 Filters and interceptors in Boot.**

### C7 API design (added)
- **L1 Resource modeling and URL design.**
- **L2 Pagination, sorting and filtering.**
- **L3 Idempotency and safe retries** — idempotency keys (⟶ M14).
- **L4 API versioning** — strategies; Spring Framework 7's built-in versioning support.
- **L5 Documenting APIs with OpenAPI.**
- **L6 Calling other APIs** — `RestClient`, HTTP interface clients; timeouts (⟵ M05.C2.L4).

### C8 Production-ready features
- **L1 Actuator** — endpoints, exposure, security.
- **L2 Health checks** — liveness vs readiness (⟶ Kubernetes probes).
- **L3 Metrics with Micrometer** (⟶ M15).
- **L4 Embedded server configuration** — ports, TLS, thread pools, virtual threads (`spring.threads.virtual.enabled`).
- **L5 Bookshelf as a Boot REST API (evolution checkpoint).**
- **L6 Module review & interview questions.**

---

## M11 — Persistence: JPA, Hibernate & Spring Data
**Why:** JDBC code maps rows to objects by hand, again and again. ORM automates that, and brings its own deep behavior (persistence context, dirty checking, lazy loading) that causes most production performance bugs.
**Requires:** M06, M09.C8, M10. **Signature viz:** `◆ entity-state-machine`, `◆ persistence-context` (flagship), `◆ dirty-checking`, `◆ n-plus-one`, `◆ lazy-proxy`.

### C1 Life before ORM
- **L1 The object-relational mismatch** — identity, inheritance, associations, granularity.
- **L2 JDBC mapping pain in Bookshelf** — repeated mapping code.
- **L3 ORM, JPA and Hibernate** — spec (Jakarta Persistence 3.2) vs implementation (Hibernate 7); EntityManager vs Session.

### C2 Entities and mapping
- **L1 Defining entities** — `@Entity`, `@Id`, generation strategies (sequence vs identity and batching impact).
- **L2 Column mapping, embeddables, enums, converters.**
- **L3 Equals/hashCode for entities** (⟵ M02.C1) — the classic pitfalls.

### C3 The persistence context
- **L1 EntityManager and the persistence context** — a first-level cache plus identity map. `◆ persistence-context`
- **L2 Entity states** — transient, managed, detached, removed; `persist`, `merge`, `remove`, `detach`. `◆ entity-state-machine`
- **L3 Dirty checking** — snapshots and flush-time comparison (bytecode enhancement as alternative, impl). `◆ dirty-checking`
- **L4 Flush** — flush modes; flush vs commit; action queue ordering. `◆ sql-log` (shows generated SQL per step)
- **L5 Persistence context and transactions in Spring** — transaction-scoped EntityManager proxy; open-session-in-view (and why Boot warns about it).

### C4 Relationships
- **L1 Many-to-one and one-to-many** — owning side, `mappedBy`, foreign keys.
- **L2 One-to-one.**
- **L3 Many-to-many** — join tables; when to model the join as an entity.
- **L4 Cascading and orphan removal.**
- **L5 Bidirectional sync helpers.**

### C5 Fetching and performance
- **L1 Lazy vs eager loading** — default fetch types; Hibernate proxies (⟵ M09.C7). `◆ lazy-proxy`
- **L2 LazyInitializationException** — why it happens.
- **L3 The N+1 problem** — detection with SQL logs. `◆ n-plus-one`
- **L4 Fixes** — fetch joins, entity graphs, batch fetching, DTO projections.
- **L5 Batching writes** — JDBC batching via Hibernate.

### C6 Querying
- **L1 JPQL.**
- **L2 Criteria API.**
- **L3 Native queries and projections.**

### C7 Spring Data JPA (added — missing from original spec)
- **L1 Repositories** — `JpaRepository`; how Spring generates an implementation at runtime (proxy + `SimpleJpaRepository`).
- **L2 Derived queries** — method-name parsing; `@Query`.
- **L3 Paging and sorting.**
- **L4 Auditing and specifications** `[opt]`.

### C8 Concurrency control and caching
- **L1 Optimistic locking** — `@Version`; lost update prevention (⟵ M06.C4).
- **L2 Pessimistic locking** — `LockModeType`, `FOR UPDATE`.
- **L3 Second-level and query caches** — when they help; cache providers.
- **L4 Connection pooling with JPA** — HikariCP in Boot (⟵ M06.C6).
- **L5 Migrations with Flyway in Boot** (⟵ M06.C7) — `ddl-auto` is not for production.
- **L6 Module review & interview questions.**

---

## M12 — Spring Security
**Why:** Every real API must know who the caller is and what they may do. Spring Security is a Servlet filter chain (⟵ M07.C4) plus proxies (⟵ M09.C7), and this module shows it that way.
**Requires:** M05.C4, M07.C3–C4, M09, M10. **Signature viz:** `◆ security-filter-chain` (flagship), `◆ authentication-flow`, `◆ jwt-anatomy`, `◆ oauth2-code-flow`, `◆ csrf-attack`.

### C1 Security fundamentals
- **L1 Authentication vs authorization.**
- **L2 Threat model basics** — OWASP Top 10 overview.
- **L3 Password storage** — hashing, salting, adaptive hashing (bcrypt/argon2); never encryption.

### C2 Architecture
- **L1 How Spring Security plugs into the Servlet container** — `DelegatingFilterProxy` → `FilterChainProxy` → `SecurityFilterChain`s. `◆ security-filter-chain`
- **L2 The important filters in order.**
- **L3 SecurityContext and SecurityContextHolder** — ThreadLocal strategy (⟵ M04.C7.L4).
- **L4 Configuring SecurityFilterChain beans** (lambda DSL).

### C3 Authentication
- **L1 AuthenticationManager, ProviderManager and AuthenticationProvider.** `◆ authentication-flow`
- **L2 UserDetailsService and PasswordEncoder.**
- **L3 Form login and session-based authentication** (⟵ M07.C3).
- **L4 HTTP Basic and why it's limited.**

### C4 Authorization
- **L1 Roles vs authorities.**
- **L2 Request-level authorization rules.**
- **L3 Method security** — `@PreAuthorize`; implemented with AOP proxies (⟵ M09.C7).

### C5 Stateless and token-based security
- **L1 Sessions vs tokens** — scaling trade-offs.
- **L2 JWT structure and verification** — header.payload.signature; signing algorithms; expiry; revocation problems. `◆ jwt-anatomy`
- **L3 Resource server with JWT** — Spring's OAuth2 resource server support.
- **L4 OAuth 2.0** — roles; authorization code flow with PKCE. `◆ oauth2-code-flow`
- **L5 OpenID Connect** — ID tokens; login with an identity provider.

### C6 Web attacks and defenses
- **L1 CSRF** — attack demo; when to disable (stateless APIs) and why. `◆ csrf-attack`
- **L2 CORS** — same-origin policy; preflight requests; configuring CORS correctly.
- **L3 XSS, injection and security headers.**
- **L4 Security exception handling** — `AuthenticationEntryPoint`, `AccessDeniedHandler`.
- **L5 Testing security** — `@WithMockUser`, MockMvc security.
- **L6 Module review & interview questions.**

---

## M13 — Build, Test & Code-Level Production Practices
**Why:** Professional code must be built reproducibly, tested automatically and diagnosable in production.
**Requires:** M10, M11. (Light testing is introduced from M02 onward through exercises. This module provides the depth.)

### C1 Maven in depth
- **L1 Build lifecycle and phases.**
- **L2 Dependency management** — scopes, transitive dependencies, conflict resolution ("nearest wins"), BOMs, `mvn dependency:tree`. `◆ dependency-resolution-tree`
- **L3 Plugins and goals.**
- **L4 Multi-module projects.**
- **L5 Packaging: JAR, fat JAR, WAR.**

### C2 Gradle
- **L1 Gradle concepts** — tasks, build scripts (Kotlin DSL), dependency configurations.
- **L2 Maven vs Gradle** — honest comparison.

### C3 Testing
- **L1 Why tests and the test pyramid.**
- **L2 JUnit 5 (Jupiter)** — lifecycle, assertions, parameterized tests; how the platform discovers tests.
- **L3 Mockito** — mocks, stubs, verification; how mocks are created (bytecode generation ⟵ M02.C8.L5).
- **L4 Testing Spring components** — slices (`@WebMvcTest`, `@DataJpaTest`), `@SpringBootTest`; context caching.
- **L5 MockMvc** and testing REST controllers.
- **L6 Integration tests with Testcontainers** — real PostgreSQL/Kafka in Docker.
- **L7 Code coverage** — JaCoCo; what coverage does and doesn't mean.

### C4 Logging and diagnostics in code
- **L1 Logging architecture** — SLF4J facade, Logback/Log4j2 backends; levels; appenders.
- **L2 Structured logging and MDC** — correlation IDs (⟶ M14 tracing).
- **L3 Debugging techniques** — remote debugging a JVM; conditional breakpoints.
- **L4 Profiling** — JFR + JMC, async-profiler; CPU vs allocation profiling.
- **L5 Code quality tooling** — static analysis, formatting, null-safety annotations (JSpecify, used by Spring 7).

---

## M14 — Microservices & Distributed Systems
**Why:** One large deployable owned by many teams limits independent scaling and release speed. Splitting it creates new problems: networks fail, data is distributed, and consistency becomes a trade-off.
**Requires:** M10–M13, M05, M06.C4. **Signature viz:** `◆ monolith-to-services`, `◆ service-communication`, `◆ circuit-breaker`, `◆ kafka-flow` (flagship), `◆ consumer-group-rebalance`, `◆ cache-aside`, `◆ saga`, `◆ outbox`, `◆ distributed-trace`.

### C1 Life before microservices
- **L1 The monolith** — benefits it's often unfairly denied; where it hurts (Bookshelf stage 5).
- **L2 The modular monolith** — Spring Modulith-style boundaries.
- **L3 Microservices** — definition, benefits, costs; "distributed monolith" anti-pattern.
- **L4 Fallacies of distributed computing.**

### C2 Designing service boundaries
- **L1 Domain-driven design basics** — bounded contexts, aggregates, ubiquitous language.
- **L2 Database per service** and data ownership.

### C3 Communication
- **L1 Synchronous REST between services** — `RestClient`/HTTP interfaces; timeouts. `◆ service-communication`
- **L2 Asynchronous messaging** — queues vs pub/sub; temporal decoupling.
- **L3 gRPC overview** `[opt]`.

### C4 Infrastructure patterns
- **L1 API Gateway** — routing, auth offloading, rate limiting (Spring Cloud Gateway).
- **L2 Service discovery** — client-side vs server-side; DNS-based in Kubernetes.
- **L3 Configuration management** — config servers vs platform config.
- **L4 Load balancing between services.**

### C5 Resilience
- **L1 Timeouts and retries** — retry storms; backoff + jitter; idempotency (⟵ M10.C7.L3).
- **L2 Circuit breaker** — states; Resilience4j. `◆ circuit-breaker`
- **L3 Bulkhead and rate limiting** — token bucket. `◆ token-bucket`
- **L4 Graceful degradation and fallbacks.**

### C6 Apache Kafka
- **L1 Why a distributed log** — vs traditional message queues.
- **L2 Kafka architecture** — brokers, KRaft controllers (ZooKeeper removed in 4.0, history only), topics, partitions, replicas. `◆ kafka-flow`
- **L3 Producers** — partitioning by key, batching, acks, idempotent producer.
- **L4 Consumers and offsets** — poll loop, commits, lag.
- **L5 Consumer groups and rebalancing** — partition assignment; the new consumer group protocol (KIP-848). `◆ consumer-group-rebalance`
- **L6 Replication and durability** — ISR, leader election, `min.insync.replicas`.
- **L7 Delivery semantics** — at-most/at-least/exactly-once; transactions in Kafka.
- **L8 Kafka with Spring** — `KafkaTemplate`, `@KafkaListener`, error handling and DLTs.

### C7 Redis and caching
- **L1 Why cache** — latency numbers; what's worth caching.
- **L2 Redis fundamentals** — in-memory data structures, single-threaded command execution model (impl), persistence options.
- **L3 Caching strategies** — cache-aside, read/write-through, write-behind; TTLs and eviction. `◆ cache-aside`
- **L4 Cache problems** — stampede, penetration, invalidation, consistency.
- **L5 Redis in Spring** — Spring Cache abstraction backed by Redis (⟵ M09.C10.L2); distributed sessions; distributed locks (and their caveats).

### C8 Data consistency across services
- **L1 CAP and PACELC** — the honest explanation.
- **L2 Eventual consistency.**
- **L3 Why distributed transactions (2PC) are avoided.**
- **L4 Saga pattern** — choreography vs orchestration; compensations. `◆ saga`
- **L5 Transactional outbox and change data capture.** `◆ outbox`
- **L6 Idempotent consumers and deduplication.**
- **L7 Event-driven architecture and event sourcing overview.**

### C9 Observability across services
- **L1 Distributed logging and correlation IDs.**
- **L2 Distributed tracing** — traces/spans, context propagation; OpenTelemetry + Micrometer Tracing. `◆ distributed-trace`
- **L3 Bookshelf as microservices (evolution checkpoint).**
- **L4 Module review & interview questions.**

---

## M15 — Deployment & Production Engineering
**Why:** Code delivers value only when it is running, observable and recoverable.
**Requires:** M14 (for full context), M01 (JVM troubleshooting). **Signature viz:** `◆ container-vs-vm`, `◆ image-layers`, `◆ k8s-objects`, `◆ rolling-deployment`, `◆ heap-dump-explorer`.

### C1 Linux for Java developers
- **L1 Processes, signals and services** — SIGTERM and graceful shutdown (⟵ M10.C3.L5).
- **L2 Files, permissions, networking commands** — `ss`, `curl`, `top`, logs.

### C2 Containers
- **L1 Life before containers** — "works on my machine"; VMs. `◆ container-vs-vm`
- **L2 How containers work** — namespaces, cgroups (intuition); images vs containers.
- **L3 Dockerfiles for Java** — layered JARs, multi-stage builds, JRE images via jlink, Buildpacks. `◆ image-layers`
- **L4 The JVM in containers** — container-aware memory/CPU settings (`MaxRAMPercentage`).
- **L5 Docker Compose for local stacks** (app + Postgres + Kafka + Redis).

### C3 Kubernetes
- **L1 Why orchestration.**
- **L2 Pods, Deployments, ReplicaSets.** `◆ k8s-objects`
- **L3 Services and networking; Ingress.**
- **L4 ConfigMaps and Secrets.**
- **L5 Probes and rolling updates** (⟵ M10.C8.L2). `◆ rolling-deployment`
- **L6 Resource requests/limits and autoscaling.**

### C4 Delivery pipelines
- **L1 CI/CD concepts** — build, test, scan, deploy; environments.
- **L2 A pipeline for Bookshelf** — GitHub Actions or Jenkins (equivalent concepts).
- **L3 Deployment strategies** — rolling, blue-green, canary.

### C5 Cloud fundamentals
- **L1 Cloud concepts** — regions/AZs, IaaS/PaaS, managed services.
- **L2 AWS essentials for Java apps** — compute, managed databases, load balancers, object storage (concept-level, vendor-neutral where possible).

### C6 Observability
- **L1 Metrics, logs and traces** — three signals.
- **L2 Prometheus and Grafana** — scraping Micrometer metrics; dashboards; alerting basics.
- **L3 SLIs, SLOs and alerting philosophy.**

### C7 JVM production troubleshooting (⟵ M01, M04)
- **L1 Production debugging mindset.**
- **L2 Thread dump analysis** — high CPU, stuck threads, deadlocks.
- **L3 Heap dumps and memory leak investigation** — dominator trees, MAT. `◆ heap-dump-explorer`
- **L4 GC tuning in practice.**
- **L5 JVM monitoring** — JFR in production, Actuator metrics.
- **L6 Performance tuning end to end** — from symptom to root cause (case studies).

---

## M16 — System Design for Java Developers
**Why:** This module brings everything together. The learner designs systems and justifies trade-offs.
**Requires:** M14, M15.

### C1 Method
- **L1 Requirements gathering** — functional vs non-functional; estimation.
- **L2 Scalability, availability, reliability** — definitions and measures.
- **L3 Horizontal vs vertical scaling.**

### C2 Building blocks
- **L1 Caching at every layer.**
- **L2 Database scaling** — read replicas, replication lag, partitioning, sharding.
- **L3 Message queues and stream processing.**
- **L4 Rate limiting at scale.**
- **L5 API design at scale.**
- **L6 Trade-off thinking** — consistency vs availability, latency vs throughput, cost.

### C3 Design exercises (each: requirements → API → data model → architecture → bottlenecks → evolution)
- **L1 URL shortener.**
- **L2 Notification service.**
- **L3 E-commerce order platform** (Bookshelf at scale).
- **L4 Payment service** — idempotency, ledgers, reconciliation.
- **L5 Ticket booking** — contention and seat locking.
- **L6 Chat application** — WebSockets, fan-out, presence.
- **L7 Employee management platform** — multi-tenant, RBAC, audit.

---

## CAP — Capstone: Bookshelf, end to end
- **L1 Architecture review** — trace one "place order" request across every layer you learned: JVM → Tomcat → filters → Security → DispatcherServlet → @Transactional proxy → Hibernate → HikariCP → PostgreSQL → outbox → Kafka → inventory service → Redis → response. `◆ grand-tour` (each hop links back to its lesson)
- **L2 Build checklist** — the learner builds their own version with guidance.
- **L3 Failure drills** — inject faults (slow DB, Kafka down, memory leak) and diagnose.
- **L4 "Explain it to an interviewer"** — guided synthesis questions.

---

# Gap analysis — what this curriculum adds to the original specification

| # | Gap in original spec | Why it matters | Where added |
|---|---|---|---|
| 1 | No foundation for **binary, bitwise ops, memory, processes** | HashMap indexing, overflow, threads and containers all depend on it | M00.C1 |
| 2 | No **toolchain lesson** (javac/java, classpath, JAR, Maven basics) before Servlets/JDBC need a build | Learners can't build a WAR or add a JDBC driver until M12 in the original order | M00.C2 |
| 3 | **Lambdas, functional interfaces, streams, Optional** missing | Needed for Comparator, CompletableFuture, Spring config, modern code | M02.C6 |
| 4 | **Nested/inner/anonymous classes, static** | Hidden outer references, lambdas, holder idiom | M00.C3 |
| 5 | **Dynamic proxies & bytecode generation** not explicit before Spring | AOP, @Transactional, Spring Data, Hibernate proxies, Mockito all rely on them | M02.C8.L4–L5 |
| 6 | **Data-structures primer** (Big-O, linked lists, hash tables, trees, heaps) | Collections internals are unteachable without it | M03.C1 |
| 7 | **ConcurrentHashMap internals** listed before CAS/volatile | Dependency inversion in ordering | Moved to M04.C7.L2 |
| 8 | **JMM** listed in both Core Java and Concurrency | Requires threads; duplication | Consolidated in M04.C2 |
| 9 | **Socket programming / Java networking APIs** missing | "How Java communicates over a network" was a stated goal | M05.C2 |
| 10 | **Build-your-own HTTP server** bridge | Makes the Servlet container's value obvious | M05.C6 |
| 11 | **Crypto basics** before TLS/JWT/passwords | Otherwise TLS & JWT are unexplained jargon | M05.C4.L1 |
| 12 | **SQL depth**: joins, normalization, query planning, MVCC, locks | JPA performance and isolation are opaque without it | M06.C2–C4 |
| 13 | **Database migrations** (Flyway/Liquibase) | Universal in real projects | M06.C7, M11.C8.L5 |
| 14 | **JSON in Java (Jackson)** | Every REST API uses it; Boot 4 switches to Jackson 3 | M05.C5.L3, M10.C6 |
| 15 | **Front controller pattern** explicitly bridging Servlets → DispatcherServlet | The key conceptual link to Spring MVC | M07.C7.L2 |
| 16 | **Mini IoC container** built by hand | Demystifies Spring before showing the real one | M08.C6.L5, M09.C2.L3 |
| 17 | **JdbcTemplate/JdbcClient** | Template Method in practice; transactions without JPA | M09.C8.L8 |
| 18 | **Spring Data JPA** missing entirely | Most common persistence API in Boot apps | M11.C7 |
| 19 | **API design**: pagination, versioning, idempotency, OpenAPI, ProblemDetail | Core enterprise REST skills | M10.C7, M10.C6.L6 |
| 20 | **HTTP clients** (`HttpClient`, `RestClient`, HTTP interfaces) | Service-to-service calls | M05.C5.L7, M10.C7.L6 |
| 21 | **@Async, @Scheduled, @Cacheable** | Proxies + executors in daily use | M09.C10 |
| 22 | **Reactive/WebFlux vs virtual threads** positioning | Learners must know when each fits | M09.C10.L1 |
| 23 | **Java Date/Time API**, **BigDecimal** | Real business apps (money, time zones) | M02.C7.L6, M02.C3.L3 |
| 24 | **Modern Java (JDK 21–25)**: sequenced collections, scoped values, compact object headers, compact source files | Current LTS accuracy | throughout, version-badged |
| 25 | **OpenTelemetry / Micrometer tracing**, structured logging & MDC | Modern observability | M13.C4, M14.C9 |
| 26 | **Running case study (Evolution Thread)** | Connects every module; makes the "why" concrete | PROJECT_VISION §3, checkpoints in every module |
| 27 | **Capstone "grand tour"** | Synthesizes the whole stack in one request | CAP |

## Ordering decisions (vs the original roadmap)

1. **Core Java is split into M01 (JVM) and M02 (Language).** The original Module 01 had 50 topics, too many for one module. The JVM module becomes the flagship slice.
2. **Design Patterns (M08) come before Spring.** Spring is presented as these patterns automated.
3. **Persistence (M11) after Boot.** JDBC and transactions come early (M06), so `@Transactional` in M09 has its foundation. JPA comes later, where Boot reduces setup noise.
4. **Testing is spread out.** Exercises use JUnit from M02. M13 gives the depth.
5. **Java I/O sits in M02, NIO selectors in M05.** Selectors are taught where they're needed (servers).
