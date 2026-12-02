/** The bytecode stepper runs javac's REAL output; its results must equal the real JVM's. */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { PRESETS, parseArgs, parseJavap, run } from "./bytecode";
import { InputError } from "./types";

const snap = JSON.parse(fs.readFileSync("examples/jvm/bytecode-and-class-files/the-operand-stack-and-local-variables/StackMachine.out.json", "utf8"));
const methods = parseJavap(snap.javap.StackMachine);
// "factorial(5)     = 120" → { method, args, expected }
const cases = (snap.stdout as string)
  .trim()
  .split("\n")
  .map((l) => l.match(/^(\w+)\(([^)]*)\)\s*=\s*(-?\d+)/))
  .filter((m): m is RegExpMatchArray => !!m)
  .map((m) => ({ method: m[1]!, args: m[2]!.split(",").map((a) => Number(a.trim())), expected: m[3]! }));

test("parses stack=, locals= and code from javap -v", () => {
  assert.equal(methods.area!.maxStack, 2);
  assert.equal(methods.area!.maxLocals, 3);
  assert.equal(methods.bigProduct!.maxLocals, 5);
  assert.equal(methods.factorial!.code.at(-1)!.op, "ireturn");
  assert.ok(cases.length >= 14, "expected the real results of all calls in main()");
});

test("every preset is one of the real, verified calls", () => {
  for (const p of PRESETS) assert.ok(cases.some((c) => c.method === p.method && c.args.join() === p.args.join()), p.name);
});

for (const c of cases) {
  test(`${c.method}(${c.args.join(", ")}) = ${c.expected}, like the real JVM, within javac's limits`, () => {
    const steps = run(methods, c.method, c.args);
    assert.equal(steps.at(-1)!.state.result!.replace(/L$/, ""), c.expected);
    for (const st of steps) {
      for (const f of st.state.frames) {
        assert.ok(f.stackUnits <= f.maxStack, `${f.method}: operand stack ${f.stackUnits} > max_stack ${f.maxStack}`);
        assert.equal(f.locals.length, f.maxLocals);
        f.locals.forEach((l, i) => {
          if (l.kind === "long") assert.equal(f.locals[i + 1]?.kind, "long-2nd", `${f.method}: long in slot ${i} must also occupy slot ${i + 1}`);
          const lvt = methods[f.method]!.localNames[i];
          if (lvt && l.kind !== "empty") assert.equal(l.kind, lvt.sig === "J" ? "long" : "int", `${f.method}: slot ${i} (${lvt.name}) has the wrong type`);
        });
      }
    }
  });
}

test("parseArgs: int parameters must fit in 32 bits, long parameters may use the full 64", () => {
  assert.deepEqual(parseArgs(methods.bigProduct!, "100000, 3000000000"), [100000, 3000000000n]);
  assert.deepEqual(parseArgs(methods.area!, "50000, 50000"), [50000, 50000]);
  assert.throws(() => parseArgs(methods.area!, "3000000000, 1"), InputError);
  assert.throws(() => parseArgs(methods.area!, "5"), InputError);
  assert.throws(() => parseArgs(methods.area!, "5, x"), InputError);
  assert.throws(() => parseArgs(methods.bigProduct!, "1, 9223372036854775808"), InputError);
});

test("an overflowing imul says that the result wrapped around; an exact one doesn't", () => {
  const wrap = run(methods, "area", [50000, 50000]).find((s) => s.label.includes("imul"))!;
  assert.match(wrap.narration, /doesn't fit in 32 bits/);
  const exact = run(methods, "area", [5, 3]).find((s) => s.label.includes("imul"))!;
  assert.doesNotMatch(exact.narration, /doesn't fit/);
});

test("runs the stepper cannot show are rejected with an InputError", () => {
  assert.throws(() => run(methods, "sumTo", [200]), InputError);
  assert.throws(() => run(methods, "factorial", [45]), InputError);
});
