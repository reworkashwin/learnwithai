/** The class-loading simulation must reproduce the real HotSpot class+load / class+init log (JDK 21). */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { PRESETS, normalizeRealLog, parseOps, run } from "./classloading";
import { InputError } from "./types";

const fixture = JSON.parse(fs.readFileSync("examples/_fixtures/classloading/PipelineFixture.out.json", "utf8"));
const realLines: string[] = fixture.stdout.trimEnd().split("\n");
// Compare from the first operation marker: before it, the JVM is loading and initializing PipelineFixture itself.
const real = realLines.slice(realLines.findIndex((l) => l.startsWith("== "))).map((l) => normalizeRealLog(l)!);

test("full fixture: the log of the program's classes plus java.sql.Date and java.util.Date (counters and addresses normalized) matches the real JVM line by line", () => {
  const steps = run(parseOps(PRESETS[0]!.ops));
  assert.equal(fixture.javaVersion.split(" ")[0].startsWith("21"), true);
  assert.deepEqual(steps.at(-1)!.state.log, real);
  // The superclass of java.sql.Date is part of the comparison: loaded first, never verified (bootstrap), initialized first.
  assert.ok(real.includes("java.util.Date source: shared objects file"));
  assert.ok(real.indexOf("Initializing java.util.Date") < real.indexOf("Initializing java.sql.Date (no <clinit>)"));
  assert.ok(!real.some((l) => l.includes("verification for: java.util.Date")));
});

test("loading never runs code: static fields have no storage until preparation, and source values only after <clinit>", () => {
  const steps = run(parseOps("Book.class\nBook.printed"));
  const afterLoad = steps.find((s) => s.label === "Book is loaded")!.state.classes.find((c) => c.short === "Book")!;
  assert.equal(afterLoad.fields.every((f) => f.value === undefined), true);
  const afterPrepare = steps.find((s) => s.label === "Prepare Book")!.state.classes.find((c) => c.short === "Book")!;
  assert.deepEqual(afterPrepare.fields.map((f) => f.value), [0, 0]);
  const end = steps.at(-1)!.state.classes.find((c) => c.short === "Book")!;
  assert.deepEqual(end.fields.map((f) => f.value), [5000, 7]);
  assert.equal(end.phase, "initialized");
});

test("phases only move forward, and a class is initialized only after its superclass", () => {
  const order = ["not loaded", "loaded", "linked", "initializing", "initialized"];
  for (const p of PRESETS) {
    const steps = run(parseOps(p.ops));
    for (let i = 1; i < steps.length; i++) {
      for (const c of steps[i]!.state.classes) {
        const before = steps[i - 1]!.state.classes.find((x) => x.binary === c.binary)!;
        assert.ok(order.indexOf(c.phase) >= order.indexOf(before.phase), `${p.name}: ${c.short} went backwards`);
        if (c.phase === "initialized" && c.superShort) {
          const sup = steps[i]!.state.classes.find((x) => x.short === c.superShort)!;
          assert.equal(sup.phase, "initialized", `${c.short} initialized before ${sup.short}`);
        }
      }
    }
  }
});

test("Manga.stock loads Manga but initializes only Comic; constants load nothing", () => {
  const end = run(parseOps("Manga.stock\nBook.MAX_PAGES")).at(-1)!.state.classes;
  assert.equal(end.find((c) => c.short === "Manga")!.phase, "loaded");
  assert.equal(end.find((c) => c.short === "Comic")!.phase, "initialized");
  assert.equal(end.find((c) => c.short === "Book")!.phase, "not loaded");
});

test("bad input is rejected with a helpful message", () => {
  assert.throws(() => parseOps("new Car()"), InputError);
  assert.throws(() => parseOps("Book.nope"), InputError);
  assert.throws(() => parseOps("Book.read()"), InputError);
  assert.throws(() => parseOps("hello"), InputError);
});
