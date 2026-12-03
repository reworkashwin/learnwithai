/** The gc-generational simulation must reproduce real Serial-GC runs (ages, thresholds, promotions) and keep its invariants. */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { DEFAULT_CFG, MAX_AGE, PRESETS, cohortOps, computeThreshold, desiredSurvivor, parseOps, run, type GcObj, type GenState } from "./gc-generational";
import { InputError } from "./types";

const DIR = "examples/_fixtures/gc-generational";
const fixtureNames = ["TenuringFixture", "DynamicThresholdFixture", "SurvivorOverflowFixture"];

interface RealGc { n: number; threshold: number; cohortAge?: number; promotedKb: number; fromKb: number; fromCapKb: number }
/** Parse a fixture's real -Xlog output: one entry per young GC after the cohort was allocated. */
function parseFixture(name: string) {
  const snap = JSON.parse(fs.readFileSync(`${DIR}/${name}.out.json`, "utf8"));
  assert.ok(snap.javaVersion.startsWith("21"), `${name} must be a JDK 21 run`);
  const lines: string[] = snap.stdout.trimEnd().split("\n");
  const src = fs.readFileSync(`${DIR}/${name}.java`, "utf8");
  const threshold = src.match(/MaxTenuringThreshold=(\d+)/)?.[1];
  const cohortBytes = Number(lines.find((l) => l.startsWith(">> ") && l.includes("bytes"))!.match(/(\d+) bytes/)![1]);
  const gcs = Number(lines.at(-1)!.match(/young GCs after the shelf was filled: (\d+)/)![1]);
  const start = lines.findIndex((l) => l.startsWith(">> "));
  const real: RealGc[] = [];
  for (let n = 1; n <= gcs; n++) {
    const mine = lines.slice(start).filter((l) => l.includes(`GC(${n}) `));
    assert.ok(mine.some((l) => l.includes("Pause Young")), `${name}: GC(${n}) should be a young GC`);
    const th = Number(mine.find((l) => l.includes("new threshold"))!.match(/new threshold (\d+)/)![1]);
    const ages = mine.flatMap((l) => { const m = l.match(/- age +(\d+): +(\d+) bytes/); return m ? [{ age: Number(m[1]), bytes: Number(m[2]) }] : []; });
    const big = ages.filter((a) => a.bytes >= cohortBytes * 0.25); // the cohort, not the JVM's own few-KB objects
    const ten = mine.find((l) => l.includes("Tenured:"))!.match(/Tenured: (\d+)K\(\d+K\)->(\d+)K/)!;
    const from = mine.find((l) => l.includes("DefNew:"))!.match(/From: \d+K\((\d+)K\)->(\d+)K/)!;
    real.push({ n, threshold: th, cohortAge: big[0]?.age, promotedKb: Number(ten[2]) - Number(ten[1]), fromKb: Number(from[2]), fromCapKb: Number(from[1]) });
  }
  const survivorBytes = real[0]!.fromCapKb * 1024;
  const cohort = Math.round((cohortBytes / survivorBytes) * DEFAULT_CFG.survivor);
  return { real, cohortBytes, gcs, threshold: threshold ? Number(threshold) : undefined, cohort };
}

const youngEvents = (st: GenState) => st.events.filter((e) => e.kind === "young");
const shelfIds = (st: GenState) => st.roots.find((r) => r.name === "shelf")?.ids ?? [];

for (const name of fixtureNames) {
  test(`${name}: thresholds, the cohort's age and its promotion match the real Serial-GC log, GC by GC`, () => {
    const fx = parseFixture(name);
    const steps = run(parseOps(cohortOps(fx.cohort, fx.gcs, fx.threshold)));
    const end = steps.at(-1)!.state;
    const ev = youngEvents(end);
    assert.equal(ev.length, fx.gcs, "same number of young GCs");
    const shelf = new Set(shelfIds(end));
    for (let i = 0; i < fx.gcs; i++) {
      const r = fx.real[i]!;
      const e = ev[i]!;
      assert.equal(e.newThreshold, r.threshold, `GC(${r.n}): new threshold`);
      // The age the cohort has in the survivor space after this GC (from the age table), or none.
      const simAges = (e.ageTable ?? []).map((c, a) => (c ? a : 0)).filter(Boolean);
      assert.deepEqual(simAges[0], r.cohortAge, `GC(${r.n}): cohort age in the survivor space`);
      // Did (part of) the cohort get promoted in this GC? Real: tenured grew by at least a quarter of the cohort.
      const realPromoted = r.promotedKb * 1024 >= fx.cohortBytes * 0.25;
      const simPromoted = (e.promotedIds ?? []).some((id) => shelf.has(id));
      assert.equal(simPromoted, realPromoted, `GC(${r.n}): promotion`);
      // Was the survivor space full (overflow)?
      const realFull = r.fromKb >= r.fromCapKb - 2;
      const simFull = (e.copied ?? 0) >= DEFAULT_CFG.survivor;
      assert.equal(simFull, realFull, `GC(${r.n}): survivor space full`);
      assert.equal((e.premature ?? 0) > 0, realFull, `GC(${r.n}): premature promotion iff overflow`);
    }
  });
}

test("the presets for the three fixtures use the same scaled inputs as the test", () => {
  for (const [i, name] of fixtureNames.entries()) {
    const fx = parseFixture(name);
    const preset = parseOps(PRESETS[i]!.ops);
    const ref = parseOps(cohortOps(fx.cohort, fx.gcs, fx.threshold));
    const strip = (ops: typeof preset) => ops.filter((o) => o.kind !== "heap").map((o) => (o.kind === "new" && !o.name ? "short" : o.text));
    assert.deepEqual(strip(preset), strip(ref).map((x) => x), PRESETS[i]!.name);
  }
});

test("Nepotism: a dead old object keeps a young object alive through young GCs; a full GC frees it (matches the real run)", () => {
  const real: string[] = JSON.parse(fs.readFileSync("examples/jvm/garbage-collection/generational-hypothesis-and-the-youngold-split/Nepotism.out.json", "utf8")).stdout.trim().split("\n");
  const exp = (i: number, who: string) => real[i]!.includes(`${who} alive? true`);
  const steps = run(parseOps(PRESETS[3]!.ops));
  // Find the object ids of dune and emma from the step after they were created.
  const created = steps.find((s) => s.state.roots.some((r) => r.name === "emma"))!.state;
  const dune = created.roots.find((r) => r.name === "dune")!.ids[0]!;
  const emma = created.roots.find((r) => r.name === "emma")!.ids[0]!;
  const afterGc = (k: number) => steps.find((s) => s.state.gcCount === k && !s.state.phase && s.label.startsWith(`GC(${k - 1})`) && (s.label.includes("new threshold") || s.label.includes("compact")))!.state;
  const exists = (st: GenState, id: number) => st.objects.some((o) => o.id === id);
  // GC(0) is the full GC that moves the shelf to old; GC(1), GC(2) are young; GC(3) is full.
  assert.equal(exists(afterGc(2), dune), exp(0, "Dune"));
  assert.equal(exists(afterGc(2), emma), exp(0, "Emma"));
  assert.equal(exists(afterGc(3), dune), exp(1, "Dune"));
  assert.equal(exists(afterGc(4), dune), exp(2, "Dune"));
  assert.equal(exp(0, "Dune"), true);
  assert.equal(exp(0, "Emma"), false);
  assert.equal(exp(2, "Dune"), false);
});

test("Old generation fills up: like the real OldGenFills log, young GCs promote until a full GC triggered by allocation frees most of old", () => {
  const real: string[] = JSON.parse(fs.readFileSync("examples/jvm/garbage-collection/generational-hypothesis-and-the-youngold-split/OldGenFills.out.json", "utf8")).stdout.split("\n");
  const full = real.find((l) => l.includes("Pause Full (Allocation Failure)"))!;
  const [, b, a] = full.match(/(\d+)M->(\d+)M/)!;
  assert.ok(Number(a) < Number(b) / 2, "real: the full GC frees more than half of the heap");
  assert.ok(real.findIndex((l) => l.includes("Pause Young")) < real.indexOf(full), "real: young GCs come first");
  const st = run(parseOps(PRESETS[4]!.ops)).at(-1)!.state;
  const fulls = st.events.filter((e) => e.kind === "full");
  assert.ok(fulls.length >= 1, "sim: a full GC happens");
  assert.equal(fulls[0]!.cause, "Allocation Failure");
  assert.ok(fulls[0]!.oldAfter! < fulls[0]!.oldBefore! / 2, "sim: old usage more than halves");
  assert.ok(st.events.findIndex((e) => e.kind === "young") < st.events.indexOf(fulls[0]!));
  // Real: the line just before the first full GC is a young "pause" that freed nothing (HotSpot found it unsafe and skipped it).
  const prevLine = real[real.indexOf(full) - 1]!;
  const [, pb, pa] = prevLine.match(/Pause Young \(Allocation Failure\) (\d+)M->(\d+)M/)!;
  assert.equal(pb, pa, "real: the young attempt before the full GC freed nothing");
  assert.equal(st.events[st.events.indexOf(fulls[0]!) - 1]!.kind, "young-skipped", "sim: the young GC right before is skipped as not safe");
});

test("compute_tenuring_threshold: the first age whose running total EXCEEDS the desired size, capped at the max", () => {
  const table = (o: Record<number, number>) => Array.from({ length: 16 }, (_, a) => o[a] ?? 0);
  assert.equal(desiredSurvivor(4), 2);
  assert.equal(computeThreshold(table({ 1: 2 }), 2, 15), 15, "exactly the desired size doesn't pass it");
  assert.equal(computeThreshold(table({ 1: 3 }), 2, 15), 1);
  assert.equal(computeThreshold(table({ 1: 1, 2: 1, 3: 1 }), 2, 15), 3);
  assert.equal(computeThreshold(table({}), 2, 15), 15);
  assert.equal(computeThreshold(table({}), 2, 3), 3);
  assert.equal(computeThreshold(table({ 1: 5 }), 2, 0), 0);
});

/** Deterministic pseudo-random op sequences for invariant checks. */
function randomProgram(seed: number): string {
  let x = seed;
  const rnd = (n: number) => ((x = (Math.imul(x, 1103515245) + 12345) >>> 0) % n);
  const live: string[] = [];
  const lines = [`heap eden=${8 + rnd(24)} survivor=${1 + rnd(6)} old=${10 + rnd(40)}`];
  if (rnd(2)) lines.push(`threshold ${rnd(17)}`);
  for (let i = 0; i < 25; i++) {
    const k = rnd(8);
    if (k < 3) lines.push(`new ${1 + rnd(30)} short`);
    else if (k < 5) { const nm = `g${i}`; lines.push(`new ${1 + rnd(4)} long as ${nm}`); live.push(nm); }
    else if (k === 5 && live.length) lines.push(`drop ${live.splice(rnd(live.length), 1)[0]}`);
    else if (k === 6 && live.length > 1) lines.push(`link ${live[rnd(live.length)]} -> ${live[rnd(live.length)]}`);
    else lines.push(rnd(4) ? "minor gc" : "full gc");
  }
  return lines.join("\n");
}

test("invariants over 300 random programs: capacities, no lost live object, no missed old→young card, ages, swap, threshold rule", () => {
  for (let seed = 1; seed <= 300; seed++) {
    const steps = run(parseOps(randomProgram(seed)));
    let prev: GenState | undefined;
    for (const step of steps) {
      const st = step.state;
      const ids = st.objects.map((o) => o.id);
      assert.equal(new Set(ids).size, ids.length, `seed ${seed}: duplicate object`);
      const count = (sp: string) => st.objects.filter((o) => o.space === sp).length;
      assert.ok(count("eden") <= st.cfg.eden && count("old") <= st.cfg.old, `seed ${seed}: capacity`);
      assert.ok(count("s0") <= st.cfg.survivor && count("s1") <= st.cfg.survivor, `seed ${seed}: survivor capacity`);
      const toSp = st.from === "s0" ? "s1" : "s0";
      if (!st.phase) assert.equal(count(toSp), 0, `seed ${seed}: the to-space is empty between GCs`);
      // Every object reachable from the roots still exists (never collect a live object).
      const has = new Set(ids);
      for (const r of st.roots) for (const id of r.ids) assert.ok(has.has(id), `seed ${seed}: live object ${id} lost at "${step.label}"`);
      for (const o of st.objects) if (!st.garbage.includes(o.id)) for (const ref of o.refs) assert.ok(has.has(ref), `seed ${seed}: live object's referent ${ref} lost`);
      // Card invariant: every old object that points into the young generation is on a dirty card.
      for (const o of st.objects.filter((o) => o.space === "old"))
        if (o.refs.some((r) => { const t = st.objects.find((x) => x.id === r); return t && t.space !== "old"; })) assert.ok(st.dirty.includes(o.id), `seed ${seed}: missed card for ${o.id}`);
      // Ages: young objects in a survivor space have age ≥ 1; eden objects are age 0 unless left there by a full GC.
      for (const o of st.objects) {
        if (o.space === "s0" || o.space === "s1") assert.ok(o.age >= 1 && o.age <= MAX_AGE, `seed ${seed}: age ${o.age}`);
      }
      if (prev && step.label.includes("copy survivors")) {
        // An object that stayed young in this GC aged by exactly one; old objects never move or vanish in a young GC.
        for (const o of st.objects) {
          const before: GcObj | undefined = prev.objects.find((p) => p.id === o.id);
          if (before && (o.space === "s0" || o.space === "s1")) assert.equal(o.age, Math.min(before.age + 1, MAX_AGE), `seed ${seed}: aging`);
        }
        for (const p of prev.objects.filter((p) => p.space === "old")) assert.ok(st.objects.some((o) => o.id === p.id && o.space === "old"), `seed ${seed}: old object ${p.id} vanished in a young GC`);
        // No object at or above the threshold stays young; an object below it is promoted only if the to-space is full.
        const ev = st.events.at(-1);
        for (const o of st.objects) {
          const before: GcObj | undefined = prev.objects.find((p) => p.id === o.id);
          if (!before || before.space === "old") continue;
          if (o.space === "old" && before.age < prev.threshold) assert.equal(st.objects.filter((x) => x.space === toSpOf(prev!)).length, st.cfg.survivor, `seed ${seed}: early promotion without overflow`);
          if (o.space !== "old") assert.ok(before.age < prev.threshold, `seed ${seed}: object at age ${before.age} ≥ threshold ${prev.threshold} stayed young`);
        }
        void ev;
      }
      if (step.label.includes("full GC: compact")) assert.equal(st.garbage.length, 0, `seed ${seed}: garbage survived a full GC`);
      if (step.label.includes("new threshold")) {
        const ev = st.events.at(-1)!;
        assert.equal(st.threshold, computeThreshold(ev.ageTable!, desiredSurvivor(st.cfg.survivor), st.maxThreshold), `seed ${seed}: threshold rule`);
        assert.equal(st.objects.filter((o) => o.space === "eden").length, 0, `seed ${seed}: eden empty after a young GC`);
      }
      prev = st;
    }
  }
});
const toSpOf = (st: GenState) => (st.from === "s0" ? "s1" : "s0");

test("a young GC reclaims dead young objects but leaves old garbage alone; a full GC reclaims both", () => {
  const steps = run(parseOps(["new 2 long as a", "full gc", "drop a", "new 5 short", "minor gc"].join("\n")));
  const afterMinor = steps.at(-2)!.state;
  assert.equal(afterMinor.objects.filter((o) => o.space === "old").length, 2, "old garbage survives a young GC");
  assert.equal(afterMinor.objects.filter((o) => o.space !== "old").length, 0, "dead young objects are gone");
  const st = run(parseOps(["new 2 long as a", "full gc", "drop a", "full gc"].join("\n"))).at(-1)!.state;
  assert.equal(st.objects.length, 0);
});

test("a full GC moves live young objects into the old generation (as Serial's did in the fixtures: DefNew → 0K, Tenured grew)", () => {
  const snap = JSON.parse(fs.readFileSync(`${DIR}/TenuringFixture.out.json`, "utf8")).stdout as string;
  const defNew = snap.match(/GC\(0\) DefNew: (\d+)K\(\d+K\)->(\d+)K/)!;
  const ten = snap.match(/GC\(0\) Tenured: (\d+)K\(\d+K\)->(\d+)K/)!;
  assert.equal(Number(defNew[2]), 0);
  assert.ok(Number(ten[2]) > Number(ten[1]));
  const st = run(parseOps("new 3 long as a\nfull gc")).at(-1)!.state;
  assert.deepEqual(st.objects.map((o) => o.space), ["old", "old", "old"]);
});

test("young GC not safe → straight to a full GC; promotion that can't fit → full GC; nothing fits → OutOfMemoryError", () => {
  const st = run(parseOps(["heap eden=4 survivor=1 old=4", "new 4 long as a", "new 4 long as b", "new 4 long as c"].join("\n"))).at(-1)!.state;
  assert.ok(st.events.some((e) => e.kind === "young-skipped" || e.kind === "promotion-failed"));
  assert.ok(st.events.some((e) => e.kind === "full"));
  const oom = run(parseOps(["heap eden=4 survivor=1 old=4", "new 4 long as a", "new 4 long as b", "new 4 long as c", "new 4 long as d"].join("\n"))).at(-1)!.state;
  assert.equal(oom.oom, true);
});

test("validation: friendly errors for bad input; the 4-bit age limit; determinism", () => {
  assert.throws(() => parseOps("threshold 17"), InputError);
  assert.doesNotThrow(() => parseOps("threshold 16"));
  const never = run(parseOps("threshold 16\nnew 1 long as a\n" + Array(20).fill("minor gc").join("\n"))).at(-1)!.state;
  assert.deepEqual(never.objects.map((o) => [o.space === "old", o.age]), [[false, 15]], "16: never promoted by age; the 4-bit age saturates at 15");
  assert.throws(() => parseOps("new 3 long as Shelf"), InputError);
  assert.throws(() => parseOps("allocate 3"), InputError);
  assert.throws(() => parseOps("new 1 short\nheap eden=8 survivor=1 old=8"), InputError);
  assert.throws(() => run(parseOps("drop x")), InputError);
  assert.throws(() => run(parseOps("new 1 long as a\nnew 1 long as a")), InputError);
  for (const p of PRESETS) assert.deepEqual(run(parseOps(p.ops)), run(parseOps(p.ops)), p.name);
  for (const p of PRESETS) assert.ok(run(parseOps(p.ops)).length < 600, p.name);
  for (const p of PRESETS) for (const s of run(parseOps(p.ops))) assert.ok(s.label.length <= 40, `label too long: ${s.label}`);
});

test("cards: a dirty card is cleaned once its young referent has been promoted; promoted objects keep their age", () => {
  const steps = run(parseOps(["new 1 long as shelf", "full gc", "threshold 1", "new 1 long as dune", "link shelf -> dune", "minor gc", "minor gc"].join("\n")));
  const linked = steps.find((s) => s.label === "link shelf -> dune")!.state;
  const holder = linked.roots.find((r) => r.name === "shelf")!.ids[0]!;
  const dune = linked.roots.find((r) => r.name === "dune")!.ids[0]!;
  assert.ok(linked.dirty.includes(holder), "card dirty after the old -> young store");
  const afterFirst = steps.find((s) => s.label.startsWith("GC(1)") && s.label.includes("new threshold"))!.state;
  assert.equal(afterFirst.objects.find((o) => o.id === dune)!.space !== "old", true, "still young after its first GC (age 1)");
  assert.ok(afterFirst.dirty.includes(holder), "card stays dirty while the referent is young");
  const end = steps.at(-1)!.state;
  const d = end.objects.find((o) => o.id === dune)!;
  assert.equal(d.space, "old", "promoted at the second GC");
  assert.equal(d.age, 1, "a promoted object keeps the age it had (promotion doesn't age it)");
  assert.ok(!end.dirty.includes(holder), "card cleaned: nothing young is referenced any more");
});
