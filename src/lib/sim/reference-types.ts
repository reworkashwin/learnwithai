/**
 * Reference types: one Book, a strong variable, soft / weak / phantom reference objects registered with one
 * ReferenceQueue, and garbage collections with or without memory pressure.
 *
 * Teaching model of the java.lang.ref rules (package summary, SoftReference, WeakReference, PhantomReference,
 * Java SE 21) plus HotSpot 21's soft-reference policy, reduced to two cases: "plenty of memory" keeps a recently
 * used soft reference, "memory pressure" (an allocation that would otherwise fail) clears all of them.
 * The program is the fixture examples/_fixtures/reference-types/RefTypesFixture.java; reference-types.test.ts
 * runs every preset and compares the printed lines with the real JDK 21 run, line by line.
 */
import { InputError, Tracer, clone, type SimulationMeta, type TraceStep } from "./types";

export type RefKind = "soft" | "weak" | "phantom";
export type Level = "strong" | "soft" | "weak" | "phantom" | "unreachable";

export interface RefState {
  name: RefKind;
  /** Is the variable still holding the reference object? (false = "dropped": the reference object is garbage.) */
  held: boolean;
  /** Has the collector (atomically) cleared it? */
  cleared: boolean;
  /** Reference.java's queue states: registered (not yet added), enqueued (in the queue), dequeued (taken out). */
  queue: "registered" | "enqueued" | "dequeued";
  /** GC number that cleared it, if any. */
  clearedAt?: number;
}

export interface RefTypesState {
  op?: string;
  /** Does the variable `book` refer to the Book right now? */
  bookVar: boolean;
  /** Has the Book been created / reclaimed? */
  book: "none" | "alive" | "reclaimed";
  level?: Level;
  refs: RefState[];
  /** Names in the queue, sorted (the real queue's order depends on the collector's processing order). */
  queue: string[];
  gcs: number;
  /** What the current collection is doing, for the renderer. */
  phase?: string;
  pressure?: boolean;
  log: string[];
}

export const meta: SimulationMeta = {
  id: "reference-types",
  title: "Soft, weak and phantom references through GC cycles",
  fidelity: "model",
  fidelityNote:
    "Teaching model: memory is either plentiful (recently used soft references are kept, as HotSpot 21's LRU policy does for a fresh reference) or under pressure (all soft references cleared before OutOfMemoryError, as the SoftReference spec requires). Which references are cleared and enqueued is tested line by line against a real JDK 21 run of the fixture; queue order is shown sorted because the real order is not specified.",
  verifiedAgainst: "examples/_fixtures/reference-types/RefTypesFixture.java on JDK 21.0.11",
};

export const PRESETS: { name: string; ops: string }[] = [
  {
    name: "The ladder under memory pressure",
    ops: [
      'book = new Book("Dune")',
      "soft = new SoftReference<>(book, queue)",
      "weak = new WeakReference<>(book, queue)",
      "phantom = new PhantomReference<>(book, queue)",
      "System.gc()",
      "book = null",
      "System.gc()",
      "memory pressure",
      "drain queue",
    ].join("\n"),
  },
  {
    name: "No soft reference: weak and phantom go together",
    ops: ['book = new Book("Dune")', "weak = new WeakReference<>(book, queue)", "phantom = new PhantomReference<>(book, queue)", "book = null", "System.gc()", "drain queue"].join("\n"),
  },
  {
    name: "get() makes it strong again",
    ops: [
      'book = new Book("Dune")',
      "soft = new SoftReference<>(book, queue)",
      "weak = new WeakReference<>(book, queue)",
      "book = null",
      "System.gc()",
      "book = soft.get()",
      "memory pressure",
      "book = null",
      "memory pressure",
      "drain queue",
    ].join("\n"),
  },
  {
    name: "A dropped reference object is never enqueued",
    ops: [
      'book = new Book("Dune")',
      "weak = new WeakReference<>(book, queue)",
      "phantom = new PhantomReference<>(book, queue)",
      "book = phantom.get()",
      "weak = null",
      "book = null",
      "System.gc()",
      "drain queue",
    ].join("\n"),
  },
];

export type Op =
  | { kind: "new-book"; text: string }
  | { kind: "new-ref"; text: string; ref: RefKind }
  | { kind: "book-null"; text: string }
  | { kind: "get"; text: string; ref: RefKind }
  | { kind: "drop"; text: string; ref: RefKind }
  | { kind: "gc"; text: string; pressure: boolean }
  | { kind: "drain"; text: string };

const CLASS: Record<RefKind, string> = { soft: "SoftReference", weak: "WeakReference", phantom: "PhantomReference" };

const HELP =
  'Use one operation per line: book = new Book("Dune") · soft = new SoftReference<>(book, queue) (also weak / WeakReference, phantom / PhantomReference) · book = null · book = soft.get() · weak = null · System.gc() · memory pressure · drain queue';

export function parseOps(src: string): Op[] {
  const out: Op[] = [];
  for (const raw of src.split("\n")) {
    const text = raw.trim();
    if (!text || text.startsWith("//")) continue;
    let m: RegExpMatchArray | null;
    if (text === 'book = new Book("Dune")') out.push({ kind: "new-book", text });
    else if (text === "book = null") out.push({ kind: "book-null", text });
    else if (text === "System.gc()") out.push({ kind: "gc", text, pressure: false });
    else if (text === "memory pressure") out.push({ kind: "gc", text, pressure: true });
    else if (text === "drain queue") out.push({ kind: "drain", text });
    else if ((m = text.match(/^(soft|weak|phantom) = new (Soft|Weak|Phantom)Reference<>\(book, queue\)$/))) {
      if (m[2]!.toLowerCase() !== m[1]) throw new InputError(`"${text}": in this simulation the variable is named after its kind: ${m[2]!.toLowerCase()} = new ${m[2]}Reference<>(book, queue).`);
      out.push({ kind: "new-ref", text, ref: m[1] as RefKind });
    } else if ((m = text.match(/^book = (soft|weak|phantom)\.get\(\)$/))) out.push({ kind: "get", text, ref: m[1] as RefKind });
    else if ((m = text.match(/^(soft|weak|phantom) = null$/))) out.push({ kind: "drop", text, ref: m[1] as RefKind });
    else throw new InputError(`Can't read "${text}". ${HELP}`);
  }
  if (out.length > 20) throw new InputError("Use at most 20 operations.");
  // Static checks, so the trace never has to invent behavior for a program that wouldn't do what's intended.
  let book = false;
  let created = false;
  const refs = new Set<RefKind>();
  const dropped = new Set<RefKind>();
  for (const op of out) {
    if (op.kind === "new-book") {
      if (created) throw new InputError(`"${op.text}": this simulation follows one Book; create it only once.`);
      created = book = true;
    } else if (op.kind === "new-ref") {
      if (!book) throw new InputError(`"${op.text}": book may be null here. Create the references right after the Book, before book = null or book = ….get().`);
      if (refs.has(op.ref)) throw new InputError(`"${op.text}": ${op.ref} already exists; each kind of reference appears once.`);
      refs.add(op.ref);
    } else if (op.kind === "get" || op.kind === "drop") {
      if (!refs.has(op.ref)) throw new InputError(`"${op.text}": create ${op.ref} first.`);
      if (dropped.has(op.ref)) throw new InputError(`"${op.text}": ${op.ref} is already null.`);
      if (op.kind === "drop") dropped.add(op.ref);
      else book = false; // book = x.get() may or may not give the Book back: that's decided while running
    } else if (op.kind === "book-null") book = false;
  }
  if (!created) throw new InputError('Start with book = new Book("Dune").');
  return out;
}

/** Line numbers in RefTypesFixture.java that perform each kind of operation. */
export const FIXTURE_LINES: Record<Op["kind"], number> = {
  "new-book": 36,
  "book-null": 37,
  gc: 38,
  drain: 40,
  "new-ref": 45,
  get: 50,
  drop: 51,
};
export const PRESSURE_LINE = 39;

/** Reachability of the Book, by the java.lang.ref package definitions (strongest first). */
export function levelOf(st: RefTypesState): Level {
  if (st.bookVar) return "strong";
  const live = (k: RefKind) => st.refs.some((r) => r.name === k && r.held && !r.cleared);
  if (live("soft")) return "soft";
  if (live("weak")) return "weak";
  if (live("phantom")) return "phantom";
  return "unreachable";
}

export function run(ops: Op[]): TraceStep<RefTypesState>[] {
  const st: RefTypesState = { bookVar: false, book: "none", refs: [], queue: [], gcs: 0, log: [] };
  const t = new Tracer<RefTypesState>(() => clone(st));
  const ref = (k: RefKind) => st.refs.find((r) => r.name === k)!;
  const line = (op: Op) => [op.kind === "gc" && op.pressure ? PRESSURE_LINE : FIXTURE_LINES[op.kind]];
  const describe = () =>
    `book=${st.bookVar ? "Dune" : "null"}${st.refs.map((r) => ` ${r.name}=${!r.held ? "dropped" : r.cleared ? "cleared" : "kept"}`).join("")} queue=[${st.queue.join(", ")}]`;
  const levelText: Record<Level, string> = {
    strong: "strongly reachable (the variable book refers to it)",
    soft: "softly reachable (not strongly, but through a soft reference)",
    weak: "weakly reachable (only weak references, after the soft ones are gone)",
    phantom: "phantom reachable (only a phantom reference is left)",
    unreachable: "unreachable",
  };

  t.emit("Start", "main is about to run. There is a ReferenceQueue called queue, and no Book yet.", {});

  for (const op of ops) {
    st.op = op.text;
    st.phase = undefined;
    st.pressure = undefined;
    switch (op.kind) {
      case "new-book":
        st.book = "alive";
        st.bookVar = true;
        st.level = "strong";
        t.emit("new Book(\"Dune\")", "A Book is allocated and the local variable book refers to it: an ordinary, strong reference. A newly created object is strongly reachable by the thread that created it.", {
          codeLines: line(op), focus: ["book", "var-book"], fidelity: "spec",
        });
        break;
      case "new-ref":
        st.refs.push({ name: op.ref, held: true, cleared: false, queue: "registered" });
        t.emit(`new ${CLASS[op.ref]}`, `A ${CLASS[op.ref]} object is created. Its referent is the Book, and it is registered with queue. The variable ${op.ref} refers to the reference object (strongly); the reference object refers to the Book ${op.ref === "phantom" ? "in a way that can never be read back: get() always returns null" : "in a way that doesn't count as strong"}.`, {
          codeLines: line(op), focus: [`ref-${op.ref}`], fidelity: "spec",
          detail: "Reference.java: the referent field is 'treated specially by GC'. A new reference starts in the state active/registered: subject to special treatment by the collector, associated with a queue.",
        });
        break;
      case "book-null":
        st.bookVar = false;
        st.level = st.book === "alive" ? levelOf(st) : undefined;
        t.emit("book = null", st.book === "alive"
          ? `The only strong path to the Book is gone. Nothing changes in memory yet; the Book is now ${levelText[st.level!]}. Only a garbage collection acts on that.`
          : "book was already null; nothing changes.", { codeLines: line(op), focus: ["var-book", "book"], fidelity: "spec" });
        break;
      case "get": {
        const r = ref(op.ref);
        const gives = op.ref !== "phantom" && !r.cleared && st.book === "alive";
        st.bookVar = gives;
        st.level = st.book === "alive" ? levelOf(st) : undefined;
        t.emit(`book = ${op.ref}.get()`, op.ref === "phantom"
          ? "PhantomReference.get() always returns null, so book is now null. If book was the last strong reference, this line just made the Book unreachable except through phantom (and any other) references."
          : gives
            ? `${op.ref}.get() returns a strong reference to the Book and book stores it: the Book is strongly reachable again, so no collector may clear ${op.ref} now.`
            : `${op.ref} has been cleared, so get() returns null. The Book can't be brought back.`, {
          codeLines: line(op), focus: ["var-book", `ref-${op.ref}`], fidelity: "spec",
          detail: op.ref === "soft" && gives ? "SoftReference.get() also updates the reference's timestamp to the collector's clock; HotSpot's LRU policy then treats it as recently used." : undefined,
        });
        break;
      }
      case "drop": {
        const r = ref(op.ref);
        r.held = false;
        st.level = st.book === "alive" ? levelOf(st) : undefined;
        t.emit(`${op.ref} = null`, r.queue === "enqueued"
          ? `The variable no longer refers to the ${CLASS[op.ref]} object, but it is already in the queue, and the queue holds it: draining the queue still returns it.`
          : `Now nothing refers to the ${CLASS[op.ref]} object itself: it is garbage. The package documentation is explicit: if a registered reference becomes unreachable itself, it will never be enqueued.`, {
          codeLines: line(op), focus: [`ref-${op.ref}`], fidelity: "spec",
        });
        break;
      }
      case "drain": {
        st.log.push(`   drained: [${st.queue.join(", ")}]`);
        for (const n of st.queue) ref(n as RefKind).queue = "dequeued";
        const had = st.queue.length;
        st.queue = [];
        t.emit("drain queue", had ? `The program takes every reference out of the queue (poll() or remove()). This is where cleanup code runs: it learns which referents are gone. A dequeued reference never comes back to the queue.` : "The program polls the queue: it is empty, so nothing has been reported.", {
          codeLines: line(op), focus: ["queue"], fidelity: "spec",
        });
        break;
      }
      case "gc":
        collect(op.pressure);
        break;
    }
    st.log.push(`${op.text}  ->  ${describe()}`);
  }

  function collect(pressure: boolean) {
    st.gcs++;
    st.pressure = pressure;
    const lines = [pressure ? PRESSURE_LINE : FIXTURE_LINES.gc];
    const gc = st.gcs;
    if (st.book !== "alive") {
      st.phase = "nothing to do";
      t.emit(`GC #${gc}: no Book`, st.book === "none" ? "There is no Book yet, so this collection has nothing to show." : "The Book was reclaimed in an earlier collection; there's nothing left of it to process.", { codeLines: lines, fidelity: "model" });
      return;
    }
    st.phase = "marking";
    st.level = levelOf(st);
    t.emit(`GC #${gc}: trace from the roots`, `${pressure ? "An allocation can't be satisfied: the heap is full, so the collector runs with memory pressure. " : "System.gc() asks for a collection while memory is plentiful. "}The collector traces strong references from the roots. ${st.refs.some((r) => !r.held) ? "Reference objects nobody holds are garbage and get no special treatment. " : ""}The Book is ${levelText[st.level]}.`, {
      codeLines: lines, focus: ["book"], fidelity: "spec",
      detail: "HotSpot 21 (Serial, Parallel, G1): while marking, each live Reference object whose referent isn't known to be strongly reachable is 'discovered' (ReferenceProcessor::discover_reference) and put on a list per kind; the referents are processed after marking.",
    });
    const cleared: RefKind[] = [];
    const clear = (k: RefKind) => {
      for (const r of st.refs) if (r.name === k && r.held && !r.cleared) { r.cleared = true; r.clearedAt = gc; cleared.push(k); }
    };
    if (st.level === "strong") {
      st.phase = "nothing cleared";
      t.emit(`GC #${gc}: the Book is strongly reachable`, `Strongly reachable objects are never collected, and no reference to them is cleared, ${pressure ? "even under memory pressure (a real program would get OutOfMemoryError if this was all the memory)" : "whatever kind it is"}.`, {
        codeLines: lines, focus: ["book"], fidelity: "spec",
      });
    }
    if (st.level === "soft") {
      if (!pressure) {
        st.phase = "soft references kept";
        t.emit(`GC #${gc}: soft reference kept`, "Memory is plentiful and the soft reference is recent, so the collector keeps it. The Book stays softly reachable, and that also means the weak and phantom references are left alone: an object is weakly reachable only once it is no longer softly reachable.", {
          codeLines: lines, focus: ["ref-soft", "book"], fidelity: "impl",
          detail: "HotSpot 21: the LRU policy (LRUMaxHeapPolicy with C2) keeps a soft reference whose idle time is at most (free heap in MB at the last GC) × SoftRefLRUPolicyMSPerMB (1000 ms by default). Such a reference isn't even discovered: the GC marks through it as if it were strong.",
        });
      } else {
        st.phase = "clearing soft references";
        clear("soft");
        st.level = levelOf(st);
        t.emit(`GC #${gc}: clear soft references`, "Under memory pressure the collector clears, atomically, all soft references to the softly reachable Book. The spec guarantees that all of them are cleared before the JVM throws OutOfMemoryError.", {
          codeLines: lines, focus: ["ref-soft"], fidelity: "spec",
          detail: "HotSpot 21 G1: after a full GC that doesn't free enough, G1 runs a second full GC that clears all soft references ('Attempting maximal full compaction clearing soft references' in -Xlog:gc+ergo).",
        });
        st.level = levelOf(st);
      }
    }
    if (st.level === "weak") {
      st.phase = "clearing weak references";
      clear("weak");
      st.level = levelOf(st);
      t.emit(`GC #${gc}: clear weak references`, "The Book is weakly reachable, so the collector clears, atomically, every weak reference to it. Weak references never wait for memory pressure: the first collection that finds the object weakly reachable clears them.", {
        codeLines: lines, focus: ["ref-weak"], fidelity: "spec",
        detail: "HotSpot 21 processes the discovered lists in this order in one collection: SoftReference, WeakReference, FinalReference (phase 1), keep-alive for finalizable objects (phase 2), PhantomReference (phase 3).",
      });
      st.level = levelOf(st);
    }
    if (st.level === "phantom") {
      st.phase = "clearing phantom references";
      clear("phantom");
      st.level = levelOf(st);
      t.emit(`GC #${gc}: clear phantom references`, "Only a phantom reference is left: the Book is phantom reachable. The collector clears the phantom reference (automatically since JDK 9) so the Book can be reclaimed; the reference will tell the program it's gone.", {
        codeLines: lines, focus: ["ref-phantom"], fidelity: "spec",
        detail: "Before JDK 9 (JDK-8071507), phantom references were not cleared automatically: the referent stayed in memory until the program cleared the reference or it became unreachable.",
      });
      st.level = levelOf(st);
    }
    if (st.level === "unreachable") {
      st.book = "reclaimed";
      st.level = undefined;
      st.phase = "reclaimed";
      t.emit(`GC #${gc}: the Book is reclaimed`, "No reference of any kind keeps the Book any more: it is unreachable, and this collection reclaims its memory.", {
        codeLines: lines, focus: ["book"], fidelity: "spec",
      });
    }
    const toQueue = cleared.filter((k) => ref(k).held && ref(k).queue === "registered");
    if (toQueue.length) {
      for (const k of toQueue) ref(k).queue = "enqueued";
      st.queue = [...st.queue, ...toQueue].sort();
      st.phase = "enqueued";
      t.emit(`GC #${gc}: enqueue ${toQueue.join(", ")}`, `The newly cleared reference${toQueue.length > 1 ? "s are" : " is"} added to queue, because ${toQueue.length > 1 ? "they were" : "it was"} registered with it: ${toQueue.join(", ")}. The program will find ${toQueue.length > 1 ? "them" : "it"} when it polls.`, {
        codeLines: lines, focus: ["queue", ...toQueue.map((k) => `ref-${k}`)], fidelity: "spec",
        detail: "HotSpot 21: the collector links cleared references into the pending list; the Java thread 'Reference Handler' (Reference.processPendingReferences) then calls enqueue on each one's queue. That's why the program sees them shortly after the collection, not during it.",
      });
    } else if (cleared.length === 0 && st.book === "alive" && st.level !== "strong" && st.level !== "soft") {
      t.emit(`GC #${gc}: nothing to report`, "No reference was cleared in this collection.", { codeLines: lines, fidelity: "model" });
    }
  }

  st.op = undefined;
  st.phase = undefined;
  st.pressure = undefined;
  t.emit("Done", st.book === "reclaimed" ? "The Book is gone. Every reference that was still held and registered has reported it through the queue." : "The program ends here.", {});
  return t.steps;
}
