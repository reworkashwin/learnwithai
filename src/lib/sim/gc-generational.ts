/**
 * Generational garbage collection, as a teaching model of HotSpot's Serial collector (JDK 21):
 * eden + two survivor spaces + an old generation, young (minor) GCs that copy live objects into the empty
 * survivor space and age them, promotion at the tenuring threshold (or earlier when the survivor space
 * overflows), the threshold recomputed after every young GC (ageTable.cpp compute_tenuring_threshold with
 * TargetSurvivorRatio=50), old→young references found through dirty cards, and full GCs that collect everything.
 *
 * Units are "slots" (one object = one slot), not bytes. gc-generational.test.ts scales the three real
 * Serial-GC runs in examples/_fixtures/gc-generational/ (and the Nepotism example) to slots and checks that
 * the simulation reproduces their thresholds, ages and promotions GC by GC.
 */
import { InputError, Tracer, clone, type SimulationMeta, type TraceStep } from "./types";

export type Space = "eden" | "s0" | "s1" | "old";
export interface GcObj {
  id: number;
  /** Root name of the group it was allocated in ("tmp" for short-lived objects). */
  group: string;
  /** GC age as kept in the mark word's 4 age bits: young GCs survived in a survivor space. */
  age: number;
  space: Space;
  /** Ids of objects this one references. */
  refs: number[];
}
export interface GcEvent {
  kind: "young" | "full" | "young-skipped" | "promotion-failed" | "oom";
  n: number;
  cause: string;
  copied?: number;
  promoted?: number;
  /** Promoted before reaching the threshold because the to-space was full. */
  premature?: number;
  freed?: number;
  /** Threshold computed at the end of this young GC (for the next one). */
  newThreshold?: number;
  ageTable?: number[];
  oldBefore?: number;
  oldAfter?: number;
  /** Ids promoted to old in this GC. */
  promotedIds?: number[];
}
export interface GenState {
  cfg: { eden: number; survivor: number; old: number };
  /** -XX:MaxTenuringThreshold */
  maxThreshold: number;
  /** The threshold the next young GC uses. */
  threshold: number;
  /** Which survivor space currently holds survivors ("from"); the other one is empty ("to"). */
  from: "s0" | "s1";
  objects: GcObj[];
  roots: { name: string; ids: number[] }[];
  /** Old objects whose card is dirty (teaching model: one card per old object). */
  dirty: number[];
  gcCount: number;
  youngCount: number;
  fullCount: number;
  /** Simplified HotSpot statistic used by the "is a young GC safe?" check. */
  avgPromoted: number;
  events: GcEvent[];
  log: string[];
  /** Ids that are garbage (unreachable from the roots) right now: shown faded. */
  garbage: number[];
  phase?: string;
  oom?: boolean;
}

export const meta: SimulationMeta = {
  id: "gc-generational",
  title: "Generational GC: eden, survivors, old",
  fidelity: "model",
  fidelityNote:
    "Teaching model of HotSpot 21's Serial collector layout (eden + two survivor spaces + old; G1 uses regions instead). Sizes are slots, not bytes, and one card covers one object; the tenuring-threshold rule is HotSpot's, and the ages, thresholds and promotions are tested against three real -XX:+UseSerialGC runs.",
  verifiedAgainst: "examples/_fixtures/gc-generational/*.java (-Xlog:gc+age=trace, gc+heap) on JDK 21.0.11",
};

export type Op =
  | { kind: "heap"; eden: number; survivor: number; old: number; text: string }
  | { kind: "threshold"; n: number; text: string }
  | { kind: "new"; n: number; name?: string; text: string }
  | { kind: "drop"; name: string; text: string }
  | { kind: "link"; from: string; to: string; text: string }
  | { kind: "minor"; text: string }
  | { kind: "full"; text: string };

export const DEFAULT_CFG = { eden: 32, survivor: 4, old: 48 };
/** HotSpot's -XX:TargetSurvivorRatio default (gc_globals.hpp). */
export const TARGET_SURVIVOR_RATIO = 50;
/** markWord::max_age: the age field has 4 bits. */
export const MAX_AGE = 15;
const AGE_TABLE_SIZE = MAX_AGE + 1;

const NAME = /^[a-z][a-z0-9]{0,11}$/;
export function parseOps(src: string): Op[] {
  const ops: Op[] = [];
  const lines = src.split("\n").map((l) => l.replace(/#.*/, "").trim()).filter(Boolean);
  if (lines.length > 60) throw new InputError("At most 60 operations.");
  lines.forEach((text, i) => {
    let m: RegExpMatchArray | null;
    const num = (s: string, lo: number, hi: number, what: string) => {
      const n = Number(s);
      if (!Number.isInteger(n) || n < lo || n > hi) throw new InputError(`Line "${text}": ${what} must be a whole number from ${lo} to ${hi}.`);
      return n;
    };
    if ((m = text.match(/^heap\s+eden=(\d+)\s+survivor=(\d+)\s+old=(\d+)$/))) {
      if (i !== 0) throw new InputError(`"heap ..." must be the first line.`);
      ops.push({ kind: "heap", eden: num(m[1]!, 4, 64, "eden"), survivor: num(m[2]!, 1, 16, "survivor"), old: num(m[3]!, 4, 96, "old"), text });
    } else if ((m = text.match(/^threshold\s+(\d+)$/))) {
      ops.push({ kind: "threshold", n: num(m[1]!, 0, MAX_AGE + 1, "The threshold (MaxTenuringThreshold allows 0 to markWord::max_age + 1)"), text });
    } else if ((m = text.match(/^new\s+(\d+)\s+short$/))) {
      ops.push({ kind: "new", n: num(m[1]!, 1, 400, "The count"), text });
    } else if ((m = text.match(/^new\s+(\d+)\s+long\s+as\s+(\S+)$/))) {
      if (!NAME.test(m[2]!) || m[2] === "tmp") throw new InputError(`Line "${text}": names are lowercase letters and digits, like shelf or cart1.`);
      ops.push({ kind: "new", n: num(m[1]!, 1, 64, "The count"), name: m[2]!, text });
    } else if ((m = text.match(/^drop\s+(\S+)$/))) {
      ops.push({ kind: "drop", name: m[1]!, text });
    } else if ((m = text.match(/^link\s+(\S+)\s*->\s*(\S+)$/))) {
      ops.push({ kind: "link", from: m[1]!, to: m[2]!, text });
    } else if (/^minor\s+gc$/.test(text)) {
      ops.push({ kind: "minor", text });
    } else if (/^full\s+gc$/.test(text)) {
      ops.push({ kind: "full", text });
    } else {
      throw new InputError(
        `Line "${text}" isn't understood. Use: new 20 short · new 3 long as shelf · drop shelf · link shelf -> cart · threshold 3 · minor gc · full gc (and optionally heap eden=32 survivor=4 old=48 first).`,
      );
    }
  });
  return ops;
}

/** HotSpot's AgeTable::compute_tenuring_threshold (ageTable.cpp), in slots instead of words. */
export function computeThreshold(ageTable: number[], desiredSurvivor: number, maxThreshold: number): number {
  let total = 0;
  let age = 1;
  while (age < AGE_TABLE_SIZE) {
    total += ageTable[age] ?? 0;
    if (total > desiredSurvivor) break; // including objects of this age passes the desired size
    age++;
  }
  return age < maxThreshold ? age : maxThreshold;
}
/** DefNewGeneration::adjust_desired_tenuring_threshold: half the survivor space (TargetSurvivorRatio=50). */
export const desiredSurvivor = (survivorCap: number) => Math.floor((survivorCap * TARGET_SURVIVOR_RATIO) / 100);

const isYoung = (s: Space) => s !== "old";

export function run(ops: Op[]): TraceStep<GenState>[] {
  const heapOp = ops[0]?.kind === "heap" ? ops[0] : undefined;
  const s: GenState = {
    cfg: heapOp ? { eden: heapOp.eden, survivor: heapOp.survivor, old: heapOp.old } : { ...DEFAULT_CFG },
    maxThreshold: MAX_AGE,
    threshold: MAX_AGE, // DefNewGeneration's constructor: _tenuring_threshold = MaxTenuringThreshold
    from: "s0",
    objects: [],
    roots: [],
    dirty: [],
    gcCount: 0,
    youngCount: 0,
    fullCount: 0,
    avgPromoted: 0,
    events: [],
    log: [],
    garbage: [],
  };
  let nextId = 1;
  const t = new Tracer<GenState>(() => clone({ ...s, garbage: garbageNow() }));
  const to = (): "s0" | "s1" => (s.from === "s0" ? "s1" : "s0");
  const inSpace = (sp: Space) => s.objects.filter((o) => o.space === sp);
  const byId = (id: number) => s.objects.find((o) => o.id === id);
  const root = (name: string) => s.roots.find((r) => r.name === name);

  /** Everything reachable from the roots, following every reference (what a full GC marks). */
  function reachableAll(): Set<number> {
    const seen = new Set<number>();
    const work = s.roots.flatMap((r) => r.ids);
    while (work.length) {
      const id = work.pop()!;
      if (seen.has(id)) continue;
      const o = byId(id);
      if (!o) continue;
      seen.add(id);
      work.push(...o.refs);
    }
    return seen;
  }
  function garbageNow(): number[] {
    const live = reachableAll();
    return s.objects.filter((o) => !live.has(o.id)).map((o) => o.id);
  }
  /** Card marking: every old object that references a young object must have a dirty card. */
  function recomputeCards() {
    s.dirty = s.objects.filter((o) => o.space === "old" && o.refs.some((r) => { const x = byId(r); return x !== undefined && isYoung(x.space); })).map((o) => o.id);
  }

  /**
   * Young-GC liveness: start from the roots and from old objects on dirty cards, and follow references
   * only through young objects. Old objects are never traced: they're assumed live (that's why a dead old
   * object can keep a young one alive until the next full GC).
   */
  function liveYoungInCopyOrder(): GcObj[] {
    const order: GcObj[] = [];
    const seen = new Set<number>();
    const queue: number[] = [];
    const push = (id: number) => {
      const o = byId(id);
      if (!o || !isYoung(o.space) || seen.has(id)) return;
      seen.add(id);
      queue.push(id);
    };
    for (const r of s.roots) r.ids.forEach(push);
    for (const id of s.dirty) byId(id)?.refs.forEach(push);
    while (queue.length) {
      const o = byId(queue.shift()!)!;
      order.push(o);
      o.refs.forEach(push);
    }
    return order;
  }

  function youngUsed() {
    return s.objects.filter((o) => isYoung(o.space)).length;
  }
  function oldFree() {
    return s.cfg.old - inSpace("old").length;
  }
  const logLine = (line: string) => s.log.push(line);

  function fullGc(cause: string): boolean {
    s.gcCount++;
    s.fullCount++;
    const n = s.gcCount - 1;
    const oldBefore = inSpace("old").length;
    const before = s.objects.length;
    s.phase = `GC(${n}) Pause Full: mark`;
    t.emit(`GC(${n}) full GC: mark everything`, `The whole application stops. A full GC marks from the roots through the entire heap, old generation included, so this time garbage in the old generation is found too.`, {
      focus: ["roots", "old"],
      detail: "Serial's full GC is a mark-compact of both generations (GenMarkSweep): mark, compute new addresses, adjust pointers, slide objects together. Mark-compact itself is explained in the Core algorithms lesson.",
    });
    const live = reachableAll();
    const freed = s.objects.filter((o) => !live.has(o.id)).length;
    s.objects = s.objects.filter((o) => live.has(o.id));
    // Compact: old survivors stay (slid together), then young survivors move into old while there is room.
    const young = s.objects.filter((o) => isYoung(o.space));
    for (const o of young) {
      if (oldFree() > 0) o.space = "old";
    }
    // Whatever didn't fit stays young, compacted into eden.
    for (const o of s.objects) if (isYoung(o.space)) o.space = "eden";
    recomputeCards();
    const oldAfter = inSpace("old").length;
    s.events.push({ kind: "full", n, cause, freed, oldBefore, oldAfter });
    logLine(`GC(${n}) Pause Full (${cause}) ${before}->${s.objects.length} objects`);
    s.phase = undefined;
    t.emit(`GC(${n}) full GC: compact`, `${freed} unreachable object${freed === 1 ? "" : "s"} reclaimed in all generations. The live objects are slid together, young ones into the old generation as far as it has room. Old used: ${oldBefore} → ${oldAfter} of ${s.cfg.old}.`, {
      focus: ["old", "eden"],
    });
    return true;
  }

  /** A young (minor) collection. Returns false if the program ran out of memory. */
  function youngGc(cause: string) {
    // DefNewGeneration::collection_attempt_is_safe → TenuredGeneration::promotion_attempt_is_safe
    const free = oldFree();
    const used = youngUsed();
    if (!(free >= Math.ceil(s.avgPromoted) || free >= used)) {
      s.gcCount++;
      const n = s.gcCount - 1;
      s.events.push({ kind: "young-skipped", n, cause });
      logLine(`GC(${n}) Pause Young (${cause}) skipped: not safe`);
      t.emit(`GC(${n}) young GC not safe`, `Before copying anything, the collector checks that the old generation could take the survivors: ${free} free slot${free === 1 ? "" : "s"} there, but up to ${used} young objects might need promoting. It's not safe, so it goes straight to a full GC.`, {
        focus: ["old"],
        fidelity: "impl",
        detail: "HotSpot 21: DefNewGeneration::collect returns early when collection_attempt_is_safe() is false; TenuredGeneration::promotion_attempt_is_safe requires available ≥ padded average promoted OR available ≥ young used. This simulation uses a plain average (HotSpot pads it with 3 standard deviations). In a real log this shows up as a Pause Young of a few microseconds followed by Pause Full.",
      });
      fullGc(cause);
      return;
    }
    s.gcCount++;
    s.youngCount++;
    const n = s.gcCount - 1;
    const threshold = s.threshold;
    s.phase = `GC(${n}) Pause Young: roots`;
    const dirtyNow = [...s.dirty];
    t.emit(`GC(${n}) young GC: find roots`, `Eden is full, so the application stops for a young GC. Its starting points are the roots (local and static variables)${dirtyNow.length ? ` plus the ${dirtyNow.length} old object${dirtyNow.length === 1 ? "" : "s"} on dirty cards, which point into the young generation` : ", and there are no dirty cards: no old object points into the young generation"}.`, {
      focus: ["roots", ...dirtyNow.map((d) => `obj-${d}`)],
      detail: "SerialHeap::young_process_roots: process_roots (thread stacks, statics via class loader data, code cache) and then old_gen()->younger_refs_iterate, which scans only the dirty cards of the old generation.",
    });
    const order = liveYoungInCopyOrder();
    const liveIds = new Set(order.map((o) => o.id));
    const deadYoung = s.objects.filter((o) => isYoung(o.space) && !liveIds.has(o.id)).length;
    s.phase = `GC(${n}) Pause Young: copy`;
    const toSp = to();
    let copied = 0;
    let promoted = 0;
    let premature = 0;
    let failed = false;
    const promotedIds: number[] = [];
    for (const o of order) {
      // DefNewGeneration::copy_to_survivor_space: to-space unless too old, else (or if to-space is full) promote.
      if (o.age < threshold && inSpace(toSp).length < s.cfg.survivor) {
        o.space = toSp;
        o.age = Math.min(o.age + 1, MAX_AGE); // obj->incr_age(): only objects that stay young age; 4 bits saturate at 15
        copied++;
      } else if (oldFree() > 0) {
        if (o.age < threshold) premature++;
        o.space = "old";
        promoted++;
        promotedIds.push(o.id);
      } else {
        failed = true; // promotion failure: the object stays where it is
      }
    }
    const oldBefore = inSpace("old").length - promoted;
    if (failed) {
      s.events.push({ kind: "promotion-failed", n, cause, copied, promoted, premature, oldBefore, oldAfter: inSpace("old").length, promotedIds });
      logLine(`GC(${n}) Pause Young (${cause}) promotion failed`);
      recomputeCards();
      t.emit(`GC(${n}) promotion failed`, `The old generation filled up in the middle of the young GC: some survivors could neither stay young nor be promoted, so they stay where they are. The collector follows up with a full GC in the same pause.`, {
        focus: ["old"],
        fidelity: "impl",
        detail: "HotSpot 21: handle_promotion_failure self-forwards the object; after the young GC, \"Promotion failed\" is logged (gc+promotion) and GenCollectedHeap::do_collection runs a full collection.",
      });
      fullGc(cause);
      return;
    }
    // Everything left in eden and from-space is garbage; both are emptied, then the survivor spaces swap roles.
    s.objects = s.objects.filter((o) => !(o.space === "eden" || o.space === s.from));
    recomputeCards();
    const parts = [`${copied} copied to ${toSp.toUpperCase()} (ages +1)`];
    if (promoted) parts.push(`${promoted} promoted to old${premature ? ` (${premature} early: ${toSp.toUpperCase()} was full)` : ` (reached age ${threshold})`}`);
    t.emit(`GC(${n}) copy survivors`, `Live young objects are found by following references from the roots. ${parts.join("; ")}. The ${deadYoung} dead young object${deadYoung === 1 ? " is" : "s are"} never touched: ${deadYoung === 1 ? "its" : "their"} memory is reclaimed by emptying eden and ${s.from.toUpperCase()} in one go.`, {
      focus: [toSp, "old", "eden"],
      detail: `copy_to_survivor_space: if (age < tenuring_threshold=${threshold}) allocate in to-space; if that fails or the object is old enough, _old_gen->promote(). Copied objects get incr_age() and are added to the age table; promoted ones aren't counted.`,
    });
    s.from = toSp;
    // adjust_desired_tenuring_threshold
    const ageTable = new Array(AGE_TABLE_SIZE).fill(0) as number[];
    for (const o of inSpace(s.from)) ageTable[o.age]!++;
    const desired = desiredSurvivor(s.cfg.survivor);
    const newThreshold = computeThreshold(ageTable, desired, s.maxThreshold);
    s.threshold = newThreshold;
    s.avgPromoted = (s.avgPromoted * (s.youngCount - 1) + promoted) / s.youngCount;
    s.events.push({ kind: "young", n, cause, copied, promoted, premature, freed: deadYoung, newThreshold, ageTable, oldBefore, oldAfter: inSpace("old").length, promotedIds });
    logLine(`GC(${n}) Pause Young (${cause}) new threshold ${newThreshold} (max ${s.maxThreshold}); ages ${ageTable.map((c, a) => (c ? `${a}:${c}` : "")).filter(Boolean).join(" ") || "none"}`);
    s.phase = undefined;
    const survUsed = inSpace(s.from).length;
    t.emit(`GC(${n}) swap, new threshold ${newThreshold}`, `${s.from.toUpperCase()} is now the "from" survivor space and the other one is empty, ready for the next GC. Survivors use ${survUsed} of ${s.cfg.survivor} slots; the target is half (${desired}). ${newThreshold < threshold && newThreshold < s.maxThreshold ? `That target was passed by objects of age ${newThreshold}, so the threshold drops to ${newThreshold}: those objects will be promoted at the next young GC.` : `The threshold for the next young GC is ${newThreshold}.`}`, {
      focus: [s.from, "threshold"],
      detail: `AgeTable::compute_tenuring_threshold: add up the age table from age 1; the first age at which the total exceeds the desired survivor size (${desired} = ${s.cfg.survivor} × TargetSurvivorRatio 50%) becomes the threshold, capped at MaxTenuringThreshold (${s.maxThreshold}). Age table now: ${ageTable.map((c, a) => (c ? `age ${a}: ${c}` : "")).filter(Boolean).join(", ") || "empty"}.`,
    });
  }

  /** Allocate one object in eden, collecting first if eden is full. Returns false on OutOfMemoryError. */
  function allocOne(group: string): GcObj | undefined {
    if (inSpace("eden").length >= s.cfg.eden) {
      youngGc("Allocation Failure");
      if (inSpace("eden").length >= s.cfg.eden) {
        s.oom = true;
        s.gcCount++;
        s.events.push({ kind: "oom", n: s.gcCount - 1, cause: "Allocation Failure" });
        logLine("java.lang.OutOfMemoryError: Java heap space");
        t.emit("OutOfMemoryError", "Even after a full GC there is no free slot in eden: everything left is reachable. The allocation fails with OutOfMemoryError and the simulation stops.", { focus: ["eden", "old"] });
        return undefined;
      }
    }
    const o: GcObj = { id: nextId++, group, age: 0, space: "eden", refs: [] };
    s.objects.push(o);
    return o;
  }

  t.emit("Start", `An empty heap: eden (${s.cfg.eden} slots), two survivor spaces (${s.cfg.survivor} each, one always empty) and the old generation (${s.cfg.old}). New objects go into eden.`, { focus: ["eden"] });

  for (const op of ops) {
    if (s.oom) break;
    switch (op.kind) {
      case "heap":
        break;
      case "threshold":
        s.maxThreshold = op.n;
        s.threshold = op.n;
        t.emit(`threshold ${op.n}`, `-XX:MaxTenuringThreshold=${op.n}: an object is promoted once it has survived ${op.n} young GC${op.n === 1 ? "" : "s"} in a survivor space${op.n === 0 ? " (0 means: promote every survivor at its first GC)" : ""}. HotSpot may use a lower threshold when the survivor spaces fill up; never a higher one.`, { focus: ["threshold"] });
        break;
      case "new": {
        const group = op.name ?? "tmp";
        if (op.name) {
          if (root(op.name)) throw new InputError(`"${op.name}" already exists; drop it first or use another name.`);
        }
        const ids: number[] = [];
        let gcBetween = s.gcCount;
        let batch = 0;
        for (let k = 0; k < op.n; k++) {
          const before = s.gcCount;
          const o = allocOne(group);
          if (!o) break;
          if (s.gcCount !== before && batch > 0) {
            // A GC happened in the middle of this line: the objects allocated before it were already shown.
            batch = 0;
          }
          batch++;
          ids.push(o.id);
          if (op.name) {
            const r = root(op.name);
            if (r) r.ids.push(o.id);
            else s.roots.push({ name: op.name, ids: [o.id] });
          }
        }
        if (s.oom) break;
        gcBetween = s.gcCount - gcBetween;
        t.emit(op.text, op.name
          ? `${op.n} long-lived object${op.n === 1 ? "" : "s"} allocated in eden, held by the variable ${op.name} (a root)${gcBetween ? `; ${gcBetween} GC${gcBetween === 1 ? "" : "s"} ran while allocating` : ""}.`
          : `${op.n} short-lived object${op.n === 1 ? "" : "s"} allocated in eden. Nothing keeps a reference to them, so each is garbage as soon as it's created${gcBetween ? `; ${gcBetween} GC${gcBetween === 1 ? "" : "s"} ran while allocating` : ""}.`, { focus: ["eden"] });
        break;
      }
      case "drop": {
        const r = root(op.name);
        if (!r) throw new InputError(`"${op.name}" doesn't exist (create it with new N long as ${op.name}).`);
        s.roots = s.roots.filter((x) => x !== r);
        t.emit(op.text, `The variable ${op.name} no longer refers to its objects. Unless something else points to them, they are garbage now, but they stay in memory until a collection of their generation finds them.`, { focus: r.ids.map((id) => `obj-${id}`) });
        break;
      }
      case "link": {
        const a = root(op.from);
        const b = root(op.to);
        if (!a || !b) throw new InputError(`Line "${op.text}": both ${op.from} and ${op.to} must exist (and not be dropped yet).`);
        const holder = byId(a.ids[0]!)!;
        for (const id of b.ids) if (!holder.refs.includes(id)) holder.refs.push(id);
        const marks = holder.space === "old" && b.ids.some((id) => isYoung(byId(id)!.space));
        recomputeCards();
        t.emit(op.text, marks
          ? `An object of ${op.from} (in the old generation) now references ${op.to}'s young object${b.ids.length === 1 ? "" : "s"}. The write barrier, a few instructions the JIT and the interpreter add after every reference store, marks that old object's card dirty so the next young GC will look at it.`
          : `An object of ${op.from} now references ${op.to}. ${holder.space === "old" ? "The target isn't young, so no card needs to be dirty." : "The holder is young itself, so no card is involved: a young GC traces young objects anyway."}`, {
          focus: [`obj-${holder.id}`],
          detail: "HotSpot 21, CardTableBarrierSet::write_ref_field_post: *byte_for(field) = dirty_card. Serial and Parallel use this unconditional card mark; G1 has its own, filtering barrier (G1 lesson). A real card covers 512 bytes (GCCardSizeInBytes), i.e. several small objects; here each old object has its own card.",
        });
        break;
      }
      case "minor":
        youngGc("explicit");
        break;
      case "full":
        fullGc("System.gc()");
        break;
    }
  }
  if (!s.oom) t.emit("End", `Done: ${s.youngCount} young GC${s.youngCount === 1 ? "" : "s"} and ${s.fullCount} full GC${s.fullCount === 1 ? "" : "s"}.`);
  return t.steps;
}

export const PRESETS: { name: string; ops: string }[] = [
  {
    name: "Aging and promotion (threshold 3)",
    ops: ["threshold 3", "new 1 long as shelf", "new 160 short"].join("\n"),
  },
  {
    name: "Threshold drops: survivors more than half full",
    ops: ["new 3 long as shelf", "new 96 short"].join("\n"),
  },
  {
    name: "Survivor overflow: premature promotion",
    ops: ["new 8 long as shelf", "new 89 short"].join("\n"),
  },
  {
    name: "Old garbage keeps a young object alive",
    ops: ["new 1 long as shelf", "full gc", "new 1 long as dune", "new 1 long as emma", "link shelf -> dune", "drop dune", "drop emma", "drop shelf", "minor gc", "minor gc", "full gc"].join("\n"),
  },
  {
    name: "Old generation fills up: full GC",
    ops: [
      "heap eden=16 survivor=2 old=16",
      "new 6 long as c1", "new 12 short",
      "new 6 long as c2", "drop c1", "new 12 short",
      "new 6 long as c3", "drop c2", "new 12 short",
      "new 6 long as c4", "drop c3", "new 12 short",
      "new 6 long as c5", "drop c4", "new 12 short",
      "new 6 long as c6", "drop c5", "new 12 short",
    ].join("\n"),
  },
];

/** Build the simulation input for a fixture-like run: a cohort of `cohort` long-lived objects, then enough short-lived ones for `gcs` young GCs. */
export function cohortOps(cohort: number, gcs: number, threshold?: number, cfg = DEFAULT_CFG): string {
  const lines = [`heap eden=${cfg.eden} survivor=${cfg.survivor} old=${cfg.old}`];
  if (threshold !== undefined) lines.push(`threshold ${threshold}`);
  lines.push(`new ${cohort} long as shelf`, `new ${cfg.eden * gcs - cohort + 1} short`);
  return lines.join("\n");
}
