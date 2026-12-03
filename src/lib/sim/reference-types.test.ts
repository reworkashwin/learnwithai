/** The reference-types simulation must reproduce a real JDK 21 run of RefTypesFixture, scenario by scenario, line by line. */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { FIXTURE_LINES, PRESETS, PRESSURE_LINE, levelOf, parseOps, run, type RefTypesState } from "./reference-types";
import { InputError } from "./types";

const fixture = JSON.parse(fs.readFileSync("examples/_fixtures/reference-types/RefTypesFixture.out.json", "utf8"));
const source: string[] = fs.readFileSync("examples/_fixtures/reference-types/RefTypesFixture.java", "utf8").split("\n");
const real: string[] = fixture.stdout.trimEnd().split("\n");

/** The real output split into scenarios: name → printed lines. */
function scenarios(): Map<string, string[]> {
  const out = new Map<string, string[]>();
  let cur: string[] | undefined;
  for (const l of real) {
    if (l.startsWith("== ")) out.set(l.slice(3), (cur = []));
    else cur!.push(l);
  }
  return out;
}

test("the fixture ran on JDK 21 and has one scenario per preset, with the same operations in the same order", () => {
  assert.ok(fixture.javaVersion.startsWith("21"));
  const real = scenarios();
  assert.deepEqual([...real.keys()], PRESETS.map((p) => p.name));
  for (const p of PRESETS) {
    const ops = real.get(p.name)!.filter((l) => l.includes("  ->  ")).map((l) => l.split("  ->  ")[0]);
    assert.deepEqual(ops, p.ops.split("\n"), p.name);
  }
});

test("every preset prints exactly what the real JVM printed: book, each reference (kept / cleared / dropped) and the queue", () => {
  const real = scenarios();
  for (const p of PRESETS) assert.deepEqual(run(parseOps(p.ops)).at(-1)!.state.log, real.get(p.name), p.name);
});

test("the simulation's code lines point at the fixture lines that perform each operation", () => {
  const at = (n: number) => source[n - 1]!;
  assert.match(at(FIXTURE_LINES["new-book"]), /book = new Book\("Dune"\)/);
  assert.match(at(FIXTURE_LINES["book-null"]), /"book = null" -> book = null/);
  assert.match(at(FIXTURE_LINES.gc), /System\.gc\(\)/);
  assert.match(at(PRESSURE_LINE), /pressure\(\)/);
  assert.match(at(FIXTURE_LINES.drain), /drained/);
  assert.match(at(FIXTURE_LINES["new-ref"]), /refs\.put\(m\.group\(1\)/);
  assert.match(at(FIXTURE_LINES.get), /\.get\(\)/);
  assert.match(at(FIXTURE_LINES.drop), /refs\.put\(drop\.group\(1\), null\)/);
});

/** Every op sequence we can build from the grammar, up to a length, to check the invariants beyond the presets. */
function* programs(): Generator<string> {
  const steps = [
    "soft = new SoftReference<>(book, queue)",
    "weak = new WeakReference<>(book, queue)",
    "phantom = new PhantomReference<>(book, queue)",
    "book = null",
    "book = soft.get()",
    "book = weak.get()",
    "book = phantom.get()",
    "weak = null",
    "soft = null",
    "phantom = null",
    "System.gc()",
    "memory pressure",
    "drain queue",
  ];
  const rec = function* (prefix: string[], depth: number): Generator<string> {
    if (depth === 0) return;
    for (const s of steps) {
      const prog = [...prefix, s];
      try {
        parseOps(['book = new Book("Dune")', ...prog].join("\n"));
      } catch (e) {
        if (e instanceof InputError) continue;
        throw e;
      }
      yield ['book = new Book("Dune")', ...prog].join("\n");
      yield* rec(prog, depth - 1);
    }
  };
  yield* rec([], 5);
}

test("invariants over thousands of programs: the reachability ladder, enqueue rules, and phantom get()", () => {
  let n = 0;
  for (const prog of programs()) {
    n++;
    const steps = run(parseOps(prog));
    let prev: RefTypesState | undefined;
    for (const s of steps) {
      const st = s.state;
      if (prev) {
        for (const r of st.refs) {
          const before = prev.refs.find((x) => x.name === r.name);
          // A reference is cleared only by a GC step, and only when the object wasn't reachable in a stronger way.
          if (r.cleared && before && !before.cleared) {
            assert.match(s.label, /^GC #\d+: clear (soft|weak|phantom) references$/, `${prog}: ${r.name} cleared outside a GC`);
            assert.equal(prev.bookVar, false, `${prog}: ${r.name} cleared while strongly reachable`);
            if (r.name === "soft") assert.equal(st.pressure, true, `${prog}: soft cleared without memory pressure`);
            if (r.name === "weak") assert.ok(!st.refs.some((x) => x.name === "soft" && x.held && !x.cleared), `${prog}: weak cleared while softly reachable`);
            if (r.name === "phantom")
              assert.ok(!st.refs.some((x) => x.name !== "phantom" && x.held && !x.cleared), `${prog}: phantom cleared before soft/weak`);
          }
          // Cleared references never come back; queue states only move forward.
          if (before?.cleared) assert.equal(r.cleared, true);
          const order = ["registered", "enqueued", "dequeued"];
          if (before) assert.ok(order.indexOf(r.queue) >= order.indexOf(before.queue), `${prog}: queue state went back`);
          // Only a held, cleared reference can be in the queue.
          if (r.queue === "enqueued") assert.ok(r.cleared && st.queue.includes(r.name), `${prog}: ${r.name} in the queue but not cleared`);
          if (r.queue === "enqueued" && before?.queue === "registered") assert.ok(r.held, `${prog}: ${r.name} enqueued although nothing held it`);
        }
        // The Book is reclaimed only once nothing of any strength refers to it.
        if (st.book === "reclaimed" && prev.book === "alive") assert.equal(levelOf({ ...st, book: "alive" }), "unreachable", prog);
      }
      if (st.book === "alive" && st.level) assert.equal(st.level, levelOf(st), `${prog}: ${s.label}: stale level`);
      if (s.label === "book = phantom.get()") assert.equal(st.bookVar, false, "phantom get() must be null");
      assert.ok(s.label.length <= 40, s.label);
      prev = st;
    }
  }
  assert.ok(n > 1000, `only ${n} programs`);
});

test("friendly errors for programs the simulation won't guess about", () => {
  assert.throws(() => parseOps("soft = new SoftReference<>(book, queue)"), InputError);
  assert.throws(() => parseOps('book = new Book("Dune")\nbook = null\nweak = new WeakReference<>(book, queue)'), /book may be null/);
  assert.throws(() => parseOps('book = new Book("Dune")\nbook = weak.get()'), /create weak first/);
  assert.throws(() => parseOps('book = new Book("Dune")\nsoft = new WeakReference<>(book, queue)'), /named after its kind/);
  assert.throws(() => parseOps('book = new Book("Dune")\nfoo'), /Can't read/);
});
