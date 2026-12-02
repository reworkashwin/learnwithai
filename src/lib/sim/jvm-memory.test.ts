/** Each preset is real Java: it must appear verbatim in the JDK fixture and print the same output there. */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { PRESETS, parseProgram, run } from "./jvm-memory";

const javaSrc = fs.readFileSync("examples/_fixtures/jvm-memory/JvmMemoryFixture.java", "utf8");
const out: string = JSON.parse(fs.readFileSync("examples/_fixtures/jvm-memory/JvmMemoryFixture.out.json", "utf8")).stdout;
const sections = out.split(/== preset \d+\n/).slice(1).map((s) => s.trim().split("\n"));

PRESETS.forEach((p, i) => {
  test(`preset "${p.name}" prints what the real JDK prints`, () => {
    for (const line of p.src.split("\n")) assert.ok(javaSrc.includes(`        ${line}`), `fixture is out of date: missing "${line}"`);
    const steps = run(parseProgram(p.src));
    assert.deepEqual(steps.at(-1)!.state.output, sections[i]);
  });
});

test("unreachable objects are detected", () => {
  const steps = run(parseProgram(PRESETS[2]!.src));
  const afterReassign = steps.find((s) => s.label === "a = …")!.state;
  const dune = afterReassign.heap.find((o) => o.type === "Book" && o.fields?.find((f) => f.name === "pages")?.value === "412")!;
  assert.equal(dune.unreachable, true);
});

test("a returned reference is reachable until the caller stores it; the argument copy is garbage", () => {
  const steps = run(parseProgram(PRESETS[5]!.src));
  const book = (st: (typeof steps)[number]["state"], id: string) => st.heap.find((o) => o.id === id)!;
  const ctorReturns = steps.find((s) => s.label === "constructor returns")!.state;
  assert.equal(book(ctorReturns, "3").unreachable, false, "the new Book is in flight to copyOf, not garbage");
  const copyReturns = steps.find((s) => s.label === "copyOf returns")!.state;
  assert.equal(book(copyReturns, "3").unreachable, true, "the original was referenced only by copyOf's frame");
  assert.equal(book(copyReturns, "4").unreachable, false, "the copy is being returned");
  const lastAssign = steps.filter((s) => s.label === "alias = …").at(-1)!.state;
  assert.equal(book(lastAssign, "4").unreachable, true);
  assert.equal(lastAssign.heap.find((o) => o.type === "String")!.unreachable, false, "string literals stay reachable");
});

test("compile-style errors are reported, not executed", () => {
  assert.throws(() => run(parseProgram("int x = 1;\nint x = 2;")), /already declared/);
  assert.throws(() => run(parseProgram("Book b = new Book(\"Dune\", 1);\nSystem.out.println(b);")), /toString/);
});
