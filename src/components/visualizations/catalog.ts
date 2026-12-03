/**
 * Every visualization on the platform (docs/VISUALIZATION_GUIDELINES.md §6).
 * Plain data so server pages (playground, lessons) can list them without loading the code.
 */
export interface VizInfo {
  id: string;
  title: string;
  summary: string;
  module: string;
  /** Lesson path that teaches the concept (if written). */
  lesson?: string;
  /** Real-source excerpt id shown in the synced code panel. */
  codeExcerpt?: string;
  fidelity: "spec" | "impl" | "model";
  /** Badge text when fidelity is "impl". */
  implLabel?: string;
  /** Real javap output passed to the visualization: example file + class name. */
  javap?: { src: string; cls: string };
  /** A verified example (path under examples/) shown in the synced code panel with its real line numbers. */
  codeExample?: string;
}

export const VIZ_CATALOG: VizInfo[] = [
  {
    id: "class-loading-pipeline",
    title: "Class loading: load, link, initialize",
    summary: "Run operations like Book.class, new Shelf() or Class.forName and watch loaders delegate, classes get loaded, verified, prepared and initialized, matched line by line against a real HotSpot log.",
    module: "M01 · JVM Internals",
    lesson: "jvm/the-class-loader-subsystem/loading",
    fidelity: "impl",
    implLabel: "OpenJDK 21",
    codeExample: "_fixtures/classloading/PipelineFixture.java",
  },
  {
    id: "object-creation",
    title: "Creating an object: new, dup, <init>",
    summary: "Type new Book(\"Dune\") or new Ebook(\"Emma\") and watch new initialize the class, allocate, zero and stamp the object, then the constructor chain run up to Object.<init> and back, with every field going default → initializer → constructor, matched line by line against a real JDK 21 run.",
    module: "M01 · JVM Internals",
    lesson: "jvm/objects-inside-the-jvm/what-new-really-does",
    fidelity: "spec",
    implLabel: "OpenJDK 21",
    codeExample: "_fixtures/object-creation/CreationFixture.java",
  },
  {
    id: "gc-algorithms",
    title: "Mark-sweep, mark-compact and copying, step by step",
    summary: "Build a small heap of Bookshelf objects and roots, pick an algorithm, and watch tri-colour marking, a sweep that leaves a fragmented free list, sliding compaction with forwarding addresses and pointer updates, or Cheney's copying scan. Which objects survive is checked against a real JDK 21 run.",
    module: "M01 · JVM Internals",
    lesson: "jvm/garbage-collection/core-algorithms",
    fidelity: "model",
    codeExample: "_fixtures/gc-algorithms/GcFixture.java",
  },
  {
    id: "gc-generational",
    title: "Generational GC: eden, survivors, old",
    summary: "Allocate short- and long-lived Books, drop and link references, set the tenuring threshold, and watch young GCs copy survivors between the survivor spaces, age them, promote them (early when a survivor space overflows), find old→young references through dirty cards, and a full GC clean the old generation. Ages, thresholds and promotions are checked against three real Serial-GC runs on JDK 21.",
    module: "M01 · JVM Internals",
    lesson: "jvm/garbage-collection/generational-hypothesis-and-the-youngold-split",
    fidelity: "model",
    codeExample: "_fixtures/gc-generational/TenuringFixture.java",
  },
  {
    id: "reference-types",
    title: "Soft, weak and phantom references through GC cycles",
    summary: "Hold one Book through a strong variable and soft, weak and phantom references registered with a ReferenceQueue, then drop references, call get(), collect with plenty of memory or under memory pressure, and drain the queue. Which references are cleared and enqueued at each step is checked against a real JDK 21 run.",
    module: "M01 · JVM Internals",
    lesson: "jvm/garbage-collection/reference-types",
    fidelity: "model",
    codeExample: "_fixtures/reference-types/RefTypesFixture.java",
  },
  {
    id: "bytecode-stepper",
    title: "The JVM's stack machine, one instruction at a time",
    summary: "A simulation that steps through real javac output instruction by instruction: local-variable slots, the operand stack, branches, loops, recursion with one frame per call, and longs taking two slots.",
    module: "M01 · JVM Internals",
    lesson: "jvm/bytecode-and-class-files/the-operand-stack-and-local-variables",
    fidelity: "spec",
    javap: { src: "jvm/bytecode-and-class-files/the-operand-stack-and-local-variables/StackMachine.java", cls: "StackMachine" },
  },
  {
    id: "hashmap",
    title: "Inside java.util.HashMap",
    summary: "Type your own keys and watch hashing, bucket indexing, collisions, resizing and red-black treeification, matched step by step against OpenJDK 21.",
    module: "M03 · Collections",
    lesson: "collections/hashing-and-hashmap/put-step-by-step",
    codeExcerpt: "hashmap-putval",
    fidelity: "impl",
    implLabel: "OpenJDK 21",
  },
  {
    id: "jvm-memory",
    title: "Stack and heap, while your code runs",
    summary: "Write a small Java program and step through it: frames pushed and popped, objects on the heap, references, shared string literals, garbage, and NullPointerException.",
    module: "M01 · JVM Internals",
    lesson: "jvm/runtime-data-areas/stack-vs-heap-with-real-code",
    fidelity: "model",
  },
  {
    id: "thread-lifecycle",
    title: "Java thread states, one event at a time",
    summary: "Drive threads through NEW, RUNNABLE, BLOCKED, WAITING, TIMED_WAITING and TERMINATED with locks, wait/notify, sleep, join and interrupt, checked against a real JDK 21 thread.",
    module: "M04 · Concurrency",
    lesson: "concurrency/foundations/thread-lifecycle",
    fidelity: "spec",
  },
  {
    id: "http-request-response",
    title: "An HTTP/1.1 request and response, byte by byte",
    summary: "Send requests over a TCP connection and inspect every byte: request-line, headers, the empty line, Content-Length in bytes, keep-alive vs close.",
    module: "M05 · Networking & the Web",
    lesson: "networking/http/what-http-is",
    fidelity: "spec",
  },
  {
    id: "servlet-lifecycle",
    title: "The servlet lifecycle inside Tomcat",
    summary: "Start a container, send requests, stop it: see when a servlet is created, initialized, serviced on pooled threads and destroyed, matched against real Tomcat 11.",
    module: "M07 · Servlets & Tomcat",
    lesson: "servlets/servlet-core/the-servlet-lifecycle",
    codeExcerpt: "tomcat-httpservlet-service",
    fidelity: "spec",
  },
  {
    id: "ioc-container",
    title: "Spring's IoC container building beans",
    summary: "Watch refresh() register definitions and create beans depth-first with constructor injection; break it with ambiguous, missing or circular dependencies, matched against real Spring 7.1.",
    module: "M09 · Spring Framework",
    lesson: "spring/the-container/beandefinition",
    codeExcerpt: "spring-context-refresh",
    fidelity: "impl",
    implLabel: "Spring 7.1",
  },
  {
    id: "dispatcher-servlet",
    title: "A request through Spring MVC's DispatcherServlet",
    summary: "Follow one request through the filter, DispatcherServlet, HandlerMapping, interceptors, HandlerAdapter, your controller and exception resolution, matched against real Spring MVC 7.1.",
    module: "M09 · Spring Framework",
    lesson: "spring/spring-mvc/the-request-flow",
    codeExcerpt: "spring-dispatcher-dodispatch",
    fidelity: "impl",
    implLabel: "Spring MVC 7.1",
  },
];

export const vizInfo = (id: string) => VIZ_CATALOG.find((v) => v.id === id);
