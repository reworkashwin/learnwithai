/**
 * gc-algorithms is a teaching model, so it is held to two kinds of truth:
 *  1. Which objects survive each preset is exactly what a real JDK 21 run of the same graph kept
 *     (examples/_fixtures/gc-algorithms/GcFixture.java, built from the same preset text, WeakReference probes after System.gc()).
 *  2. The algorithms' own invariants, for every preset and for many generated graphs, under every algorithm.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { ALGORITHMS, LIMITS, PRESETS, parseOps, reachable, run, withAlgorithm, type Algorithm, type GcState, type HeapObj, type Program } from "./gc-algorithms";
import { InputError, type TraceStep } from "./types";

const fixture = JSON.parse(fs.readFileSync("examples/_fixtures/gc-algorithms/GcFixture.out.json", "utf8"));

/** The fixture's report per preset: the text it built and what the real collector kept. */
function realRun(): Map<string, { text: string[]; kept: string[]; collected: string[] }> {
  const out = new Map<string, { text: string[]; kept: string[]; collected: string[] }>();
  let cur: { text: string[]; kept: string[]; collected: string[] } | undefined;
  for (const line of (fixture.stdout as string).trimEnd().split("\n")) {
    if (line.startsWith("== ")) out.set(line.slice(3), (cur = { text: [], kept: [], collected: [] }));
    else if (line.startsWith("| ")) cur!.text.push(line.slice(2));
    else if (line.startsWith("kept:")) cur!.kept = line.slice(5).trim().split(/\s+/).filter(Boolean);
    else if (line.startsWith("collected:")) cur!.collected = line.slice(10).trim().split(/\s+/).filter(Boolean);
  }
  return out;
}

const final = (steps: TraceStep<GcState>[]) => steps.at(-1)!.state;
const doneStep = (steps: TraceStep<GcState>[]) => steps.findLast((s) => s.state.phase === "done")!.state;
const survivors = (s: GcState) => s.objects.filter((o) => !o.fresh).map((o) => o.name).sort();
const objAt = (s: GcState, addr: number | null) => (addr === null ? undefined : [...s.objects, ...(s.toSpace ?? [])].find((o) => o.addr === addr));
const sorted = (x: Iterable<string>) => [...x].sort();

/** Breadth-first order from the roots (roots in order, fields in order): the order Cheney's algorithm copies in. */
function bfs(p: Program): string[] {
  const order: string[] = [];
  const queue = p.roots.map((r) => r.target);
  const seen = new Set<string>();
  const visit = (n: string) => {
    if (!seen.has(n)) {
      seen.add(n);
      order.push(n);
    }
  };
  for (const n of queue) visit(n);
  for (let i = 0; i < order.length; i++) for (const r of p.refs) if (r.from === order[i]) visit(r.to);
  return order;
}

/** Every check that must hold after a collection, whatever the algorithm. */
function checkInvariants(p: Program, label: string) {
  const steps = run(p);
  const live = reachable(p);
  const s = doneStep(steps);
  const before = steps[0]!.state;
  const ctx = `${label} [${p.algorithm}]`;

  // Reachable set preserved exactly: no live object lost, no dead object retained.
  assert.deepEqual(survivors(s), sorted(live), `${ctx}: survivors`);
  // Every survivor keeps its size and its references (resolved through the possibly-moved addresses).
  for (const o of s.objects) {
    const orig = p.objects.find((d) => d.name === o.name)!;
    assert.equal(o.size, orig.size, `${ctx}: size of ${o.name}`);
    assert.deepEqual(
      o.slots.map((a) => objAt(s, a)?.name),
      p.refs.filter((r) => r.from === o.name).map((r) => r.to),
      `${ctx}: references of ${o.name} after the collection`,
    );
    assert.equal(o.color, "white", `${ctx}: ${o.name}'s mark must be cleared after the collection`);
    assert.equal(o.forward, undefined, `${ctx}: ${o.name} still has a forwarding address`);
  }
  // Roots still lead to the same objects.
  for (const r of s.roots) assert.equal(objAt(s, r.addr)?.name, p.roots.find((x) => x.name === r.name)!.target, `${ctx}: root ${r.name}`);

  // Objects and free chunks tile the active space exactly: no overlap, no lost word.
  const words = new Array<string>(p.heapSize).fill("");
  const put = (addr: number, size: number, who: string) => {
    for (let w = addr; w < addr + size; w++) {
      const i = w - s.base;
      assert.ok(i >= 0 && i < p.heapSize, `${ctx}: ${who} outside the active space (${w})`);
      assert.equal(words[i], "", `${ctx}: word ${w} used by both ${words[i]} and ${who}`);
      words[i] = who;
    }
  };
  for (const o of s.objects) put(o.addr, o.size, o.name);
  for (const c of s.free) put(c.addr, c.size, `free@${c.addr}`);
  assert.ok(words.every((w) => w), `${ctx}: some words are neither live nor free`);
  assert.equal(s.toSpace, undefined, `${ctx}: to-space must be gone after the flip`);

  if (p.algorithm === "mark-sweep") {
    // Non-moving: every survivor is exactly where it was allocated.
    for (const o of s.objects) assert.equal(o.addr, before.objects.find((b) => b.name === o.name)!.addr, `${ctx}: mark-sweep moved ${o.name}`);
    // The free list is coalesced: no two chunks touch.
    for (let i = 1; i < s.free.length; i++) assert.ok(s.free[i - 1]!.addr + s.free[i - 1]!.size < s.free[i]!.addr, `${ctx}: free chunks not coalesced`);
    for (const c of s.free) assert.ok(c.size > 0);
  }
  if (p.algorithm === "mark-compact") {
    // Sliding: survivors contiguous from the bottom, in their original order; one free area above them.
    const order = before.objects.filter((o) => live.has(o.name)).map((o) => o.name);
    assert.deepEqual(s.objects.map((o) => o.name), order, `${ctx}: compaction must keep address order`);
    let next = 0;
    for (const o of s.objects) {
      assert.equal(o.addr, next, `${ctx}: gap before ${o.name}`);
      next += o.size;
    }
    assert.equal(s.top, next);
    assert.deepEqual(s.free, next < p.heapSize ? [{ addr: next, size: p.heapSize - next }] : [], `${ctx}: exactly one contiguous free area`);
  }
  if (p.algorithm === "copying") {
    // Cheney: copies packed from the bottom of to-space in breadth-first order; graph isomorphic (checked above by name).
    assert.equal(s.base, p.heapSize);
    assert.deepEqual(s.objects.map((o) => o.name), bfs(p), `${ctx}: Cheney copies in breadth-first order`);
    let next = p.heapSize;
    for (const o of s.objects) {
      assert.equal(o.addr, next, `${ctx}: gap before ${o.name} in to-space`);
      next += o.size;
    }
    assert.equal(s.top, next);
    assert.equal(new Set(s.objects.map((o) => o.addr)).size, s.objects.length, `${ctx}: two copies of one object`);
  }

  // Tri-colour invariant at every marking/copying step: no black object refers to a white one (in the same space),
  // and grey == worklist. (Sweeping and compaction clear the marks as they go, so the colours stop meaning anything.)
  for (const st of steps) {
    const x = st.state;
    if (x.phase !== "mark" && x.phase !== "copy" && x.phase !== "flip") continue;
    const space = x.toSpace ?? x.objects;
    for (const o of space) {
      if (o.color !== "black") continue;
      for (const a of o.slots) {
        const target = space.find((t) => t.addr === a);
        assert.ok(target, `${ctx} / ${st.label}: black ${o.name} points outside its space`);
        assert.notEqual(target!.color, "white", `${ctx} / ${st.label}: black ${o.name} → white ${target!.name}`);
      }
    }
    if (x.phase === "mark" || x.phase === "copy")
      assert.deepEqual(sorted(space.filter((o) => o.color === "grey").map((o) => o.name)), sorted(x.worklist), `${ctx} / ${st.label}: grey objects = worklist`);
  }
  // Marking ends with no grey object, and black = reachable.
  if (p.algorithm !== "copying") {
    const m = steps.find((st) => st.label === "Marking done")!.state;
    assert.equal(m.worklist.length, 0);
    assert.deepEqual(sorted(m.objects.filter((o) => o.color === "black").map((o) => o.name)), sorted(live), `${ctx}: marked set`);
    assert.ok(m.objects.every((o) => o.color !== "grey"));
  }
  return steps;
}

test("every preset: the survivors are exactly what the real JDK 21 collector kept for the same graph", () => {
  assert.ok(fixture.javaVersion.startsWith("21"));
  const real = realRun();
  assert.equal(real.size, PRESETS.length, "the fixture runs every preset");
  for (const preset of PRESETS) {
    const r = real.get(preset.name);
    assert.ok(r, `fixture has no run for "${preset.name}"`);
    assert.deepEqual(r.text, preset.ops.split("\n"), `${preset.name}: the fixture must build the same text`);
    const p = parseOps(preset.ops);
    assert.deepEqual(sorted(reachable(p)), r.kept, `${preset.name}: reachability`);
    assert.deepEqual(sorted(p.objects.map((o) => o.name).filter((n) => !reachable(p).has(n))), r.collected);
    for (const a of ALGORITHMS) assert.deepEqual(survivors(doneStep(run(parseOps(preset.ops, a)))), r.kept, `${preset.name} under ${a}`);
  }
});

test("every preset under every algorithm keeps its invariants", () => {
  for (const preset of PRESETS) for (const a of ALGORITHMS) checkInvariants(parseOps(preset.ops, a), preset.name);
});

/** Deterministic pseudo-random graphs (cycles, self-references, shared targets, garbage islands). */
function* generated(count: number): Generator<Program> {
  let seed = 42;
  const rnd = (n: number) => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) >>> 8) % n;
  for (let g = 0; g < count; g++) {
    const n = 1 + rnd(LIMITS.objects);
    const lines: string[] = [];
    const sizes: number[] = [];
    let used = 0;
    for (let i = 0; i < n; i++) {
      sizes.push(1 + rnd(Math.min(LIMITS.size, LIMITS.heap - 4 - used - (n - i - 1)))); // always leaves room to fit
      used += sizes[i]!;
      lines.push(`new O${i} ${sizes[i]}`);
    }
    for (let i = 0; i < n; i++) for (let f = 0; f < sizes[i]! - 1; f++) if (rnd(3)) lines.push(`O${i} -> O${rnd(n)}`);
    const kinds = ["static", "local", "thread"];
    const roots = rnd(4);
    for (let r = 0; r < roots; r++) lines.push(`${kinds[rnd(3)]} v${r} -> O${rnd(n)}`);
    yield parseOps(lines.join("\n"));
  }
}

test("300 generated graphs under every algorithm keep every invariant", () => {
  let i = 0;
  for (const p of generated(300)) {
    for (const a of ALGORITHMS) checkInvariants({ ...p, algorithm: a }, `generated #${i}`);
    i++;
  }
});

test("fragmentation: after mark-sweep a 4-word object doesn't fit in 6 free words; after compaction or copying it does", () => {
  const [sweep, compact, copy] = ["Mark-sweep: holes and fragmentation", "Mark-compact: slide, forward, adjust", "Copying: Cheney's breadth-first scan"].map(
    (n) => final(run(parseOps(PRESETS.find((p) => p.name === n)!.ops))),
  );
  const swept = doneStep(run(parseOps(PRESETS.find((p) => p.name === "Mark-sweep: holes and fragmentation")!.ops)));
  assert.equal(swept.free.reduce((n, c) => n + c.size, 0), 6);
  assert.deepEqual(swept.free.map((c) => c.size), [2, 2, 2]);
  assert.deepEqual(sweep!.log, ["new Review (4 words): failed"]);
  assert.deepEqual(compact!.log, ["new Review (4 words): at 14"]);
  assert.deepEqual(copy!.log, ["new Review (4 words): at 34"]);
  // First fit uses a hole when one is big enough.
  const fits = final(run(parseOps(withAlgorithm(PRESETS[2]!.ops, "mark-sweep").replace("then new Review 4", "then new Review 2"))));
  assert.deepEqual(fits.log, ["new Review (2 words): at 3"]);
});

test("compaction leaves a fully live heap in place; copying with no roots copies nothing", () => {
  const live = run(parseOps(PRESETS.find((p) => p.name === "Everything live: compaction moves nothing")!.ops));
  assert.ok(live.every((st) => !st.label.startsWith("Slide")));
  const none = run(parseOps(PRESETS.find((p) => p.name === "Nothing reachable")!.ops));
  assert.ok(none.every((st) => !(st.state.toSpace?.length)));
  assert.deepEqual(doneStep(none).objects, []);
  assert.deepEqual(doneStep(none).free, [{ addr: 12, size: 12 }]);
});

test("a cycle is marked and copied exactly once", () => {
  const p = parseOps(PRESETS.find((x) => x.name === "Copying: a cycle is copied once")!.ops);
  const steps = run(p);
  assert.equal(steps.filter((st) => st.label === "Scan Dune").length, 1);
  assert.equal(steps.filter((st) => st.label === "Scan Herbert").length, 1);
  const marked = run(parseOps(p === undefined ? "" : PRESETS[0]!.ops));
  assert.equal(marked.filter((st) => st.label === "Scan Dune").length, 1);
});

test("the trace is pure and deterministic, and every label fits the timeline", () => {
  for (const preset of PRESETS) {
    const a = run(parseOps(preset.ops));
    const b = run(parseOps(preset.ops));
    assert.deepEqual(a, b);
    a[0]!.state.objects[0]!.addr = 999; // snapshots are independent copies
    assert.notEqual(a[1]!.state.objects[0]?.addr, 999);
    for (const st of a) assert.ok(st.label.length <= 40, `label too long: ${st.label}`);
  }
});

test("input errors are friendly, and the collector line can be switched", () => {
  const bad: [string, RegExp][] = [
    ["new dune 2", /capital letter/],
    ["new Dune 2\nnew Dune 3", /already an object/],
    ["new Dune 9", /1–6 words/],
    ["new Dune 2\nDune -> Emma", /no object called Emma/],
    ["new Dune 1\nDune -> Dune", /size 2 or more/],
    ["heap: 4\nnew Dune 3\nnew Emma 3", /need 6 words/],
    ["collector: refcount\nnew Dune 2", /must be one of/],
    ["new Dune 2\nstatic Shelf -> Dune", /lower-case/],
    ["new Dune 2\nstatic shelf -> Dune\nlocal shelf -> Dune", /already a root variable/],
    ["free Dune", /not understood/],
    ["", /at least one object/],
    [Array.from({ length: 13 }, (_, i) => `new O${i} 1`).join("\n"), /at most 12/],
  ];
  for (const [src, re] of bad) assert.throws(() => parseOps(src), (e: unknown) => e instanceof InputError && re.test(e.message), src);
  const src = "collector: copying\nnew Dune 2\nstatic shelf -> Dune";
  assert.equal(parseOps(withAlgorithm(src, "mark-compact")).algorithm, "mark-compact" as Algorithm);
  assert.equal(parseOps(withAlgorithm("new Dune 2", "copying")).algorithm, "copying");
  const p = parseOps("new Dune 2");
  assert.equal(p.heapSize, 12);
  assert.deepEqual(p.objects, [{ name: "Dune", size: 2 }]);
  const o: HeapObj = run(p)[0]!.state.objects[0]!;
  assert.equal(o.addr, 0);
});
