/**
 * The three core tracing-collection algorithms on a tiny heap of Bookshelf objects:
 *   mark-sweep   — tri-colour marking, then a sweep that threads dead space onto a free list (objects never move)
 *   mark-compact — tri-colour marking, then the sliding "Lisp-2" compaction HotSpot's Serial full GC uses:
 *                  compute new addresses (forwarding) → adjust pointers → move objects
 *   copying      — Cheney's algorithm: copy what the roots reach into an empty to-space, scan it breadth-first, flip
 *
 * TEACHING MODEL (fidelity "model"): a word-addressed heap, one GC thread, everything stop-the-world. Which objects
 * survive is checked against a real JDK 21 run of examples/_fixtures/gc-algorithms/GcFixture.java, which builds the
 * same graphs from the same preset text and asks the real collector (WeakReference probes after System.gc()).
 * gc-algorithms.test.ts also checks the algorithms' invariants (reachable set preserved exactly, references updated,
 * one contiguous free area after compaction, graph isomorphism after copying, tri-colour invariant at every step).
 */
import { InputError, Tracer, clone, type SimulationMeta } from "./types";

export type Algorithm = "mark-sweep" | "mark-compact" | "copying";
export const ALGORITHMS: Algorithm[] = ["mark-sweep", "mark-compact", "copying"];
export type RootKind = "static" | "local" | "thread";
export type Color = "white" | "grey" | "black";

export interface ObjDef {
  name: string;
  size: number;
}
export interface Program {
  algorithm: Algorithm;
  /** Words per space (for copying: per semispace). */
  heapSize: number;
  objects: ObjDef[];
  /** Reference fields, in declaration order per object: from → to. */
  refs: { from: string; to: string }[];
  roots: { kind: RootKind; name: string; target: string }[];
  /** Allocations attempted after the collection. */
  allocAfter: ObjDef[];
}

export interface HeapObj {
  name: string;
  size: number;
  /** Address of the first word (the header). */
  addr: number;
  /** Each reference field holds an address (or null). The renderer resolves it to a name. */
  slots: (number | null)[];
  color: Color;
  /** Forwarding address, written into the header during compaction or copying. */
  forward?: number;
  /** Allocated after the collection. */
  fresh?: boolean;
}
export interface RootSlot {
  kind: RootKind;
  name: string;
  addr: number | null;
}
export interface Chunk {
  addr: number;
  size: number;
}
export interface GcState {
  algorithm: Algorithm;
  phase: "before" | "mark" | "sweep" | "forward" | "adjust" | "move" | "copy" | "flip" | "done" | "alloc";
  heapSize: number;
  /** First address of the active space (0, or heapSize after a copying collection's flip). */
  base: number;
  /** Objects in the space being collected (from-space for copying), in address order. */
  objects: HeapObj[];
  /** Copying only: the to-space (addresses heapSize … 2·heapSize−1). */
  toSpace?: HeapObj[];
  roots: RootSlot[];
  /** Grey objects waiting to be scanned (the mark stack; for copying, the objects between scan and free). */
  worklist: string[];
  /** Free memory: the free list (mark-sweep) or the single area above the bump pointer. */
  free: Chunk[];
  /** Bump pointer: next free word of the active space (compaction / copying), or end of the last object. */
  top: number;
  /** Cheney's scan pointer (copying only). */
  scan?: number;
  /** Address the sweep / compaction walk has reached. */
  cursor?: number;
  log: string[];
}

export const meta: SimulationMeta = {
  id: "gc-algorithms",
  title: "Mark-sweep, mark-compact and copying, step by step",
  fidelity: "model",
  fidelityNote:
    "Teaching model: a tiny word-addressed heap, one GC thread, everything stop-the-world, sizes in words and addresses illustrative. The algorithms are the textbook ones HotSpot's collectors build on (Serial young = copying, Serial full GC = sliding mark-compact in 4 phases, G1 = region evacuation); real collectors add mark bitmaps, regions, parallel threads and many optimizations. Which objects survive each preset is checked against a real JDK 21 run.",
  verifiedAgainst: "examples/_fixtures/gc-algorithms/GcFixture.java on JDK 21.0.11 (survivors of every preset)",
};

const BASE_GRAPH = [
  "new Library 3",
  "new Tmp 2",
  "new Dune 3",
  "new Emma 2",
  "new Herbert 2",
  "new Austen 2",
  "new Cart 2",
  "Library -> Dune",
  "Library -> Cart",
  "Dune -> Herbert",
  "Herbert -> Dune",
  "Emma -> Austen",
  "Austen -> Emma",
  "static shelf -> Library",
];

/** Interleaved live and dead objects: the dead ones leave 2-word holes. */
const FRAG_GRAPH = [
  "heap: 20",
  "new Library 3",
  "new Tmp1 2",
  "new Dune 3",
  "new Tmp2 2",
  "new Herbert 2",
  "new Tmp3 2",
  "new Cart 2",
  "new Order 4",
  "Library -> Dune",
  "Library -> Cart",
  "Dune -> Herbert",
  "Cart -> Order",
  "static shelf -> Library",
  "then new Review 4",
];

export const PRESETS: { name: string; ops: string }[] = [
  { name: "Mark: a live cycle and a garbage cycle", ops: ["collector: mark-sweep", ...BASE_GRAPH, "local cart -> Cart"].join("\n") },
  { name: "Roots of every kind", ops: ["collector: mark-sweep", "new Library 2", "new Dune 2", "new Emma 2", "new Ulysses 1", "new Tmp 2", "new Hamlet 1", "Library -> Dune", "Tmp -> Hamlet", "static shelf -> Library", "local book -> Emma", "thread reading -> Ulysses"].join("\n") },
  { name: "Mark-sweep: holes and fragmentation", ops: ["collector: mark-sweep", ...FRAG_GRAPH].join("\n") },
  { name: "Mark-compact: slide, forward, adjust", ops: ["collector: mark-compact", ...FRAG_GRAPH].join("\n") },
  { name: "Copying: Cheney's breadth-first scan", ops: ["collector: copying", ...FRAG_GRAPH].join("\n") },
  { name: "Copying: a cycle is copied once", ops: ["collector: copying", ...BASE_GRAPH, "local cart -> Cart"].join("\n") },
  { name: "Nothing reachable", ops: ["collector: copying", "new Tmp1 2", "new Tmp2 3", "new Tmp3 2", "Tmp1 -> Tmp2", "Tmp2 -> Tmp1"].join("\n") },
  { name: "Everything live: compaction moves nothing", ops: ["collector: mark-compact", "new Library 3", "new Dune 2", "new Cart 2", "Library -> Dune", "Library -> Cart", "static shelf -> Library"].join("\n") },
];

const NAME = /^[A-Z][A-Za-z0-9]{0,9}$/;
const VAR = /^[a-z][A-Za-z0-9]{0,9}$/;
export const LIMITS = { objects: 12, heap: 40, size: 6, allocs: 3 };

/** Parses the small graph language (one statement per line; `#` starts a comment). */
export function parseOps(src: string, algorithmOverride?: Algorithm): Program {
  const p: Program = { algorithm: "mark-sweep", heapSize: 0, objects: [], refs: [], roots: [], allocAfter: [] };
  let heap: number | undefined;
  const names = new Set<string>();
  const vars = new Set<string>();
  const lines = src.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!.replace(/#.*$/, "").trim();
    if (!line) continue;
    const at = `Line ${i + 1} ("${line}")`;
    let m: RegExpMatchArray | null;
    if ((m = line.match(/^collector:\s*(\S+)$/))) {
      if (!ALGORITHMS.includes(m[1] as Algorithm)) throw new InputError(`${at}: the collector must be one of ${ALGORITHMS.join(", ")}.`);
      p.algorithm = m[1] as Algorithm;
    } else if ((m = line.match(/^heap:\s*(\d+)$/))) {
      heap = Number(m[1]);
      if (heap < 1 || heap > LIMITS.heap) throw new InputError(`${at}: the heap size must be 1–${LIMITS.heap} words.`);
    } else if ((m = line.match(/^(then\s+)?new\s+(\S+)\s+(\d+)$/))) {
      const name = m[2]!;
      const size = Number(m[3]);
      if (!NAME.test(name)) throw new InputError(`${at}: object names start with a capital letter and use letters and digits only (max 10), e.g. Dune.`);
      if (names.has(name)) throw new InputError(`${at}: there is already an object called ${name}.`);
      if (size < 1 || size > LIMITS.size) throw new InputError(`${at}: object sizes are 1–${LIMITS.size} words (1 word of header, the rest fields).`);
      names.add(name);
      if (m[1]) {
        if (p.allocAfter.length >= LIMITS.allocs) throw new InputError(`${at}: at most ${LIMITS.allocs} allocations after the collection.`);
        p.allocAfter.push({ name, size });
      } else {
        if (p.allocAfter.length) throw new InputError(`${at}: write every "new" before the first "then new".`);
        if (p.objects.length >= LIMITS.objects) throw new InputError(`${at}: at most ${LIMITS.objects} objects.`);
        p.objects.push({ name, size });
      }
    } else if ((m = line.match(/^(\S+)\s*->\s*(\S+)$/)) && !/^(static|local|thread)\b/.test(line)) {
      const [, from, to] = m;
      for (const n of [from!, to!])
        if (!p.objects.some((o) => o.name === n)) throw new InputError(`${at}: there is no object called ${n} (declare it first with "new ${n} 2").`);
      p.refs.push({ from: from!, to: to! });
    } else if ((m = line.match(/^(static|local|thread)\s+(\S+)\s*->\s*(\S+)$/))) {
      const [, kind, name, target] = m;
      if (!VAR.test(name!)) throw new InputError(`${at}: variable names start with a lower-case letter, e.g. shelf.`);
      if (vars.has(name!)) throw new InputError(`${at}: there is already a root variable called ${name}.`);
      if (!p.objects.some((o) => o.name === target)) throw new InputError(`${at}: there is no object called ${target}.`);
      vars.add(name!);
      p.roots.push({ kind: kind as RootKind, name: name!, target: target! });
    } else {
      throw new InputError(
        `${at}: not understood. Write "new Dune 3", "Dune -> Herbert", "static shelf -> Library", "local cart -> Cart", "thread reader -> Emma", "then new Review 4", "collector: mark-compact" or "heap: 24".`,
      );
    }
  }
  if (!p.objects.length) throw new InputError('Declare at least one object, e.g. "new Dune 3".');
  for (const o of p.objects) {
    const fields = p.refs.filter((r) => r.from === o.name).length;
    if (fields > o.size - 1) throw new InputError(`${o.name} has ${fields} reference fields but only ${o.size - 1} word(s) for fields: give it size ${fields + 1} or more.`);
  }
  const used = p.objects.reduce((n, o) => n + o.size, 0);
  p.heapSize = heap ?? Math.min(LIMITS.heap, Math.max(used + 4, 12));
  if (used > p.heapSize) throw new InputError(`The objects need ${used} words but the heap has only ${p.heapSize}.`);
  if (algorithmOverride) p.algorithm = algorithmOverride;
  return p;
}

/** Changes (or adds) the "collector:" line of a program text. */
export function withAlgorithm(src: string, algorithm: Algorithm): string {
  return /^\s*collector:.*$/m.test(src) ? src.replace(/^\s*collector:.*$/m, `collector: ${algorithm}`) : `collector: ${algorithm}\n${src}`;
}

const ROOT_WORD: Record<RootKind, string> = { static: "static field", local: "local variable in main's frame", thread: "local variable of a live thread" };

export function run(p: Program) {
  // ---- Allocate the program's objects one after another (bump-the-pointer). ----
  let top = 0;
  const objects: HeapObj[] = p.objects.map((d) => {
    const o: HeapObj = { name: d.name, size: d.size, addr: top, slots: [], color: "white" };
    top += d.size;
    return o;
  });
  const byName = (n: string) => objects.find((o) => o.name === n)!;
  for (const r of p.refs) byName(r.from).slots.push(byName(r.to).addr);
  const s: GcState = {
    algorithm: p.algorithm,
    phase: "before",
    heapSize: p.heapSize,
    base: 0,
    objects,
    roots: p.roots.map((r) => ({ kind: r.kind, name: r.name, addr: byName(r.target).addr })),
    worklist: [],
    free: top < p.heapSize ? [{ addr: top, size: p.heapSize - top }] : [],
    top,
    log: [],
  };
  const t = new Tracer<GcState>(() => clone(s));
  const at = (addr: number | null) => (addr === null ? undefined : [...s.objects, ...(s.toSpace ?? [])].find((o) => o.addr === addr));
  const nameAt = (addr: number | null) => at(addr)?.name ?? "null";

  t.emit(
    "The heap before the collection",
    `The program allocated ${objects.length} objects one after another (${top} of ${p.heapSize} words used). Every object starts white: the collector hasn't proved anything about it yet. The application threads are stopped for the whole collection.`,
    { detail: "In HotSpot every collector here runs at a safepoint: all Java threads are paused (stop-the-world). Concurrent collectors such as G1's concurrent marking or ZGC need extra machinery (barriers) that this model leaves out." },
  );

  if (p.algorithm === "copying") copying();
  else {
    mark();
    if (p.algorithm === "mark-sweep") sweep();
    else compact();
  }
  allocate();
  return t.steps;

  // ------------------------------------------------------------------ marking (tri-colour)
  function shade(o: HeapObj) {
    o.color = "grey";
    s.worklist.push(o.name);
  }
  function mark() {
    s.phase = "mark";
    for (const r of s.roots) {
      const o = at(r.addr);
      if (!o) continue;
      const was = o.color;
      if (was === "white") shade(o);
      t.emit(
        `Root ${r.name} → ${o.name}`,
        was === "white"
          ? `The root ${r.name} (${ROOT_WORD[r.kind]}) refers to ${o.name}, so ${o.name} is reachable: shade it grey ("found, fields not scanned yet") and push it on the mark stack.`
          : `${r.name} refers to ${o.name}, which is already ${was}: nothing to do.`,
        { focus: [`root-${r.name}`, `obj-${o.name}`] },
      );
    }
    if (!s.roots.length) t.emit("No roots", "No root refers to any object, so nothing can be reached: every object stays white.");
    while (s.worklist.length) {
      const o = byName(s.worklist.pop()!);
      const greyed: string[] = [];
      for (const a of o.slots) {
        const target = at(a);
        if (target && target.color === "white") {
          shade(target);
          greyed.push(target.name);
        }
      }
      o.color = "black";
      const seen = [...new Set(o.slots.map((a) => at(a)).filter((x): x is HeapObj => !!x && !greyed.includes(x.name)))].map((x) => `${x.name} (${x === o ? "itself" : x.color})`);
      t.emit(
        `Scan ${o.name}`,
        `Pop ${o.name} from the mark stack and look at its reference fields. ` +
          (greyed.length ? `${greyed.join(" and ")} ${greyed.length > 1 ? "were" : "was"} white: shade grey and push. ` : o.slots.length ? "" : `${o.name} has no reference fields. `) +
          (seen.length ? `${seen.join(" and ")}: already found, skip (this is how a cycle ends the walk). ` : "") +
          `${o.name} is now black: reachable, and all its fields scanned.`,
        {
          focus: [`obj-${o.name}`, ...greyed.map((g) => `obj-${g}`)],
          detail: "HotSpot's Serial full GC does exactly this with a mark bit in each object's mark word and an explicit stack (MarkSweep::mark_and_push, follow_stack). G1 marks in a separate bitmap; its code calls a marked-but-unscanned object grey (G1CMTask::make_reference_grey).",
        },
      );
    }
    const white = s.objects.filter((o) => o.color === "white").map((o) => o.name);
    const black = s.objects.filter((o) => o.color === "black").map((o) => o.name);
    t.emit(
      "Marking done",
      `The mark stack is empty, so there is no grey object left. Black = reachable: ${black.join(", ") || "none"}. White = unreachable garbage: ${white.join(", ") || "none"}. No black object refers to a white one.`,
    );
  }

  // ------------------------------------------------------------------ sweep
  function sweep() {
    s.phase = "sweep";
    const freeList: Chunk[] = [];
    const tail = s.top < p.heapSize ? [{ addr: s.top, size: p.heapSize - s.top }] : []; // never allocated: free all along
    const add = (addr: number, size: number) => {
      const last = freeList.at(-1);
      if (last && last.addr + last.size === addr) last.size += size; // coalesce neighbours
      else freeList.push({ addr, size });
    };
    for (const o of [...s.objects]) {
      s.cursor = o.addr;
      if (o.color === "black") {
        o.color = "white"; // clear the mark for the next cycle
        t.emit(`Sweep ${o.name}: live`, `The sweeper walks the heap in address order. ${o.name} (address ${o.addr}) is marked: it stays exactly where it is. Clear its mark for the next collection.`, { focus: [`obj-${o.name}`] });
      } else {
        s.objects = s.objects.filter((x) => x !== o);
        const before = freeList.length;
        add(o.addr, o.size);
        s.free = [...freeList.map((c) => ({ ...c })), ...tail];
        t.emit(
          `Sweep ${o.name}: free`,
          `${o.name} (address ${o.addr}, ${o.size} word${o.size === 1 ? "" : "s"}) is unmarked: garbage. Its words go on the free list` +
            (freeList.length === before ? `, merged with the free chunk right before it into one chunk of ${freeList.at(-1)!.size} words.` : ` as a new chunk.`) +
            " Nothing is copied: the dead object's memory is simply reused later.",
          { focus: [`free-${o.addr}`] },
        );
      }
    }
    if (s.top < p.heapSize) add(s.top, p.heapSize - s.top);
    s.free = freeList;
    s.cursor = undefined;
    s.phase = "done";
    const total = freeList.reduce((n, c) => n + c.size, 0);
    const largest = Math.max(0, ...freeList.map((c) => c.size));
    t.emit(
      "Sweep done: a free list",
      `Free memory is now ${total} words in ${freeList.length} chunk${freeList.length === 1 ? "" : "s"} (largest ${largest}). The live objects never moved, so no reference had to change. ` +
        (freeList.length > 1 ? "But the free space is scattered between them: that is fragmentation." : "Here the dead objects happened to sit next to each other, so the free space is in one piece."),
      { focus: freeList.map((c) => `free-${c.addr}`) },
    );
  }

  // ------------------------------------------------------------------ mark-compact (sliding, Lisp-2 style)
  function compact() {
    // Phase 2: compute new addresses.
    s.phase = "forward";
    let compactTop = 0;
    for (const o of s.objects) {
      s.cursor = o.addr;
      if (o.color !== "black") {
        t.emit(`Skip ${o.name}`, `${o.name} (address ${o.addr}) is white: dead. It gets no new address; its words will simply be overwritten.`, { focus: [`obj-${o.name}`] });
        continue;
      }
      o.forward = compactTop;
      t.emit(
        `Forward ${o.name} → ${compactTop}`,
        o.forward === o.addr
          ? `${o.name} is live and nothing dead lies before it: its new address is its old one, ${o.addr}. It won't move.`
          : `${o.name} is live. Walking in address order, the next free spot at the bottom of the heap is ${compactTop}: write ${compactTop} into ${o.name}'s header as its forwarding address. Nothing moves yet.`,
        {
          focus: [`obj-${o.name}`],
          detail: "Phase 2 of HotSpot's Serial full GC (\"Compute new object addresses\"): ContiguousSpace::forward stores the new address in the object's mark word (q->forward_to). Mark words worth keeping, such as one holding an identity hash, were saved during marking (MarkSweep::mark_object → preserve_mark) and are restored at the end.",
        },
      );
      compactTop += o.size;
    }
    s.cursor = undefined;
    // Phase 3: adjust pointers.
    s.phase = "adjust";
    const fwd = (a: number | null) => (a === null ? null : at(a)!.forward!);
    const rootChanges = s.roots.map((r) => {
      const old = r.addr;
      r.addr = fwd(r.addr);
      return `${r.name}: ${old} → ${r.addr}`;
    });
    t.emit("Adjust the roots", `Every root is rewritten to hold its object's forwarding address (${rootChanges.join(", ") || "no roots"}). The objects are still at their old addresses.`, {
      focus: s.roots.map((r) => `root-${r.name}`),
      detail: "Phase 3 (\"Adjust pointers\") visits the roots again with an adjusting closure instead of a marking one.",
    });
    for (const o of s.objects.filter((x) => x.color === "black")) {
      if (!o.slots.length) continue;
      const changes = o.slots.map((a) => `${nameAt(a)} ${a} → ${fwd(a)}`);
      o.slots = o.slots.map(fwd);
      t.emit(`Adjust ${o.name}'s fields`, `Each reference field of ${o.name} is rewritten to the forwarding address of the object it refers to: ${changes.join(", ")}. Now every reference points where its object is about to be.`, {
        focus: [`obj-${o.name}`],
      });
    }
    // Phase 4: move.
    s.phase = "move";
    for (const o of [...s.objects]) {
      s.cursor = o.addr;
      if (o.color !== "black") {
        s.objects = s.objects.filter((x) => x !== o);
        t.emit(`${o.name} is overwritten`, `${o.name} was dead: the space it used is part of the gap that live objects slide into.`, { focus: [] });
        continue;
      }
      const from = o.addr;
      o.addr = o.forward!;
      o.forward = undefined;
      o.color = "white";
      t.emit(
        from === o.addr ? `${o.name} stays at ${from}` : `Slide ${o.name}: ${from} → ${o.addr}`,
        from === o.addr
          ? `${o.name} is already at its new address. Reset its header (forwarding address removed, mark cleared).`
          : `Copy ${o.name}'s ${o.size} words down from ${from} to ${o.addr} and reset its header. Objects are moved in address order, and each moves down, so a move never overwrites a live object that hasn't moved yet.`,
        { focus: [`obj-${o.name}`] },
      );
    }
    s.cursor = undefined;
    s.top = compactTop;
    s.free = compactTop < p.heapSize ? [{ addr: compactTop, size: p.heapSize - compactTop }] : [];
    s.phase = "done";
    t.emit(
      "Compaction done",
      `All live objects now sit together at the bottom of the heap, in their original order, and all free memory is one contiguous block of ${p.heapSize - compactTop} words from address ${compactTop}. New objects can be allocated with a bump pointer again. The price: three passes over the heap after marking (compute, adjust, move) and every reference rewritten.`,
      { focus: s.free.map((c) => `free-${c.addr}`) },
    );
  }

  // ------------------------------------------------------------------ copying (Cheney)
  function copying() {
    s.phase = "copy";
    const toBase = p.heapSize;
    s.toSpace = [];
    s.scan = toBase;
    s.top = toBase;
    s.free = [];
    t.emit(
      "An empty to-space",
      `Copying uses two equal spaces. All objects are in from-space (addresses 0–${p.heapSize - 1}); to-space (${toBase}–${toBase + p.heapSize - 1}) is empty. Two pointers start at its bottom: scan (next copy to scan) and free (where the next copy goes).`,
    );
    const evacuate = (a: number | null): number | null => {
      if (a === null) return null;
      const o = s.objects.find((x) => x.addr === a)!;
      if (o.forward !== undefined) return o.forward; // already copied: follow the forwarding pointer
      const copy: HeapObj = { name: o.name, size: o.size, addr: s.top, slots: [...o.slots], color: "grey" };
      s.toSpace!.push(copy);
      s.worklist.push(copy.name);
      o.forward = copy.addr; // the from-space original is now a forwarding stub
      s.top += o.size;
      return copy.addr;
    };
    for (const r of s.roots) {
      const old = r.addr;
      const o = at(old)!;
      const already = o.forward !== undefined;
      r.addr = evacuate(old);
      t.emit(
        `Root ${r.name}: copy ${o.name}`,
        already
          ? `${r.name} refers to ${o.name}, which was already copied: its from-space header holds the forwarding address ${r.addr}. Update ${r.name} to ${r.addr}.`
          : `The root ${r.name} (${ROOT_WORD[r.kind]}) refers to ${o.name}: copy it to free (${r.addr}), leave its new address in the old copy's header (a forwarding pointer), and update ${r.name} to ${r.addr}. The copy is grey: its fields still point into from-space.`,
        { focus: [`root-${r.name}`, `obj-${o.name}`] },
      );
    }
    if (!s.roots.length) t.emit("No roots", "No root refers to any object, so nothing is copied. The collection's work is zero, however much garbage from-space holds.");
    while (s.scan! < s.top) {
      const o = s.toSpace!.find((x) => x.addr === s.scan)!;
      const notes = o.slots.map((a) => {
        const target = s.objects.find((x) => x.addr === a)!;
        const was = target.forward !== undefined;
        const n = evacuate(a);
        return `${target.name} ${was ? `already copied (forwarding pointer → ${n})` : `copied to ${n}`}`;
      });
      o.slots = o.slots.map((a) => (a === null ? null : s.objects.find((x) => x.addr === a)!.forward!));
      o.color = "black";
      s.worklist = s.worklist.filter((n) => n !== o.name);
      s.scan! += o.size;
      t.emit(
        `Scan ${o.name}`,
        `scan reaches ${o.name}. ` +
          (notes.length ? `For each field: ${notes.join("; ")}. Its fields now point into to-space. ` : `${o.name} has no reference fields. `) +
          `${o.name} is black; scan moves past it. Copies between scan and free are grey: copied, not yet scanned.`,
        {
          focus: [`obj-${o.name}`],
          detail: "HotSpot's Serial young collection (DefNewGeneration) uses this scheme: copy_to_survivor_space copies an object and installs the forwarding pointer (old->forward_to); ContiguousSpace::oop_since_save_marks_iterate scans from a saved mark up to top, exactly like Cheney's scan and free pointers.",
        },
      );
    }
    const dead = s.objects.filter((o) => o.forward === undefined).map((o) => o.name);
    s.phase = "flip";
    t.emit(
      "scan caught up with free",
      `scan = free: every copy has been scanned, so everything reachable has been copied. Left behind in from-space: forwarding stubs of the live objects, and ${dead.length ? dead.join(", ") + ", which nobody reached" : "no garbage"}.`,
    );
    s.objects = s.toSpace!.map((o) => ({ ...o, color: "white" as Color }));
    s.toSpace = undefined;
    s.worklist = [];
    s.scan = undefined;
    s.base = toBase;
    s.free = s.top < toBase + p.heapSize ? [{ addr: s.top, size: toBase + p.heapSize - s.top }] : [];
    s.phase = "done";
    t.emit(
      "Flip",
      `To-space becomes the active space. All of from-space, garbage included, is free in one go: the collector never even looked at ${dead.length ? dead.join(", ") : "the garbage"}. The live objects are packed together in breadth-first order, and allocation continues with a bump pointer at ${s.top}. The price: half the memory is always kept empty for the next copy.`,
      { focus: s.free.map((c) => `free-${c.addr}`) },
    );
  }

  // ------------------------------------------------------------------ allocation after the collection
  function allocate() {
    for (const d of p.allocAfter) {
      s.phase = "alloc";
      if (p.algorithm === "mark-sweep") {
        const chunk = s.free.find((c) => c.size >= d.size);
        if (!chunk) {
          const total = s.free.reduce((n, c) => n + c.size, 0);
          const largest = Math.max(0, ...s.free.map((c) => c.size));
          s.log.push(`new ${d.name} (${d.size} words): failed`);
          t.emit(
            `new ${d.name}: no hole is big enough`,
            total >= d.size
              ? `${d.name} needs ${d.size} contiguous words. There are ${total} free words in total, but the largest hole is only ${largest}: the allocation fails because of fragmentation, not because memory ran out. A non-moving collector can only grow the heap or fall back to compacting it.`
              : `${d.name} needs ${d.size} words, but only ${total} are free: the heap really is full.`,
            { focus: s.free.map((c) => `free-${c.addr}`) },
          );
          continue;
        }
        const o: HeapObj = { name: d.name, size: d.size, addr: chunk.addr, slots: [], color: "white", fresh: true };
        insert(o);
        chunk.addr += d.size;
        chunk.size -= d.size;
        s.free = s.free.filter((c) => c.size > 0);
        s.log.push(`new ${d.name} (${d.size} words): at ${o.addr}`);
        t.emit(`new ${d.name} at ${o.addr}`, `First fit: walk the free list and take the first chunk with at least ${d.size} words. ${d.name} goes at address ${o.addr}. Searching a list is slower than bumping a pointer.`, { focus: [`obj-${d.name}`] });
      } else {
        const end = s.base + p.heapSize;
        if (s.top + d.size > end) {
          s.log.push(`new ${d.name} (${d.size} words): failed`);
          t.emit(`new ${d.name}: heap full`, `${d.name} needs ${d.size} words but only ${end - s.top} are left above the bump pointer: the heap really is full.`);
          continue;
        }
        const o: HeapObj = { name: d.name, size: d.size, addr: s.top, slots: [], color: "white", fresh: true };
        insert(o);
        s.top += d.size;
        s.free = s.top < end ? [{ addr: s.top, size: end - s.top }] : [];
        s.log.push(`new ${d.name} (${d.size} words): at ${o.addr}`);
        t.emit(`new ${d.name} at ${o.addr}`, `Bump-the-pointer: ${d.name} goes at the top (${o.addr}) and the pointer moves up by ${d.size}. One addition and one comparison, because the free space is contiguous.`, { focus: [`obj-${d.name}`] });
      }
    }
  }
  function insert(o: HeapObj) {
    s.objects = [...s.objects, o].sort((a, b) => a.addr - b.addr);
  }
}

/** Names of the objects reachable from the roots, computed directly on the program (used by tests and the renderer). */
export function reachable(p: Program): Set<string> {
  const seen = new Set<string>();
  const todo = p.roots.map((r) => r.target);
  while (todo.length) {
    const n = todo.pop()!;
    if (seen.has(n)) continue;
    seen.add(n);
    for (const r of p.refs) if (r.from === n) todo.push(r.to);
  }
  return seen;
}
