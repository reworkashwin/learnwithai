/** The object-creation simulation must reproduce a real JDK 21 run of CreationFixture, and its real javap output. */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { FIXTURE_LINES, PRESETS, UNIVERSE, ctorCalls, mainBytecode, parseOps, pushInt, run } from "./object-creation";
import { InputError } from "./types";

const fixture = JSON.parse(fs.readFileSync("examples/_fixtures/object-creation/CreationFixture.out.json", "utf8"));
const source: string[] = fs.readFileSync("examples/_fixtures/object-creation/CreationFixture.java", "utf8").split("\n");
const real: string[] = fixture.stdout.trimEnd().split("\n");

/** javap lines of one method, normalized: offsets and constant-pool numbers dropped, as `new CreationFixture$Book`, `ldc Dune`, … */
function javapCode(cls: string, header: string): string[] {
  const text: string = fixture.javap[cls];
  assert.ok(text, `no javap for ${cls}`);
  const lines = text.split("\n");
  const start = lines.findIndex((l) => l.startsWith("  ") && !l.startsWith("   ") && l.includes(header));
  assert.ok(start >= 0, `${header} not in javap of ${cls}`);
  const out: string[] = [];
  for (let i = start + 2; i < lines.length && /^\s+\d+: /.test(lines[i]!); i++) {
    const m = lines[i]!.match(/^\s+\d+: (\w+)\s*([^/]*?)\s*(?:\/\/ (?:Method|class|String|Field) (.*))?$/)!;
    const [, op, operand, comment] = m;
    let target = comment ?? operand ?? "";
    if (op === "invokespecial" && target.startsWith('"<init>"')) target = `${cls}.${target}`; // javap omits the class for this(...)
    out.push(target ? `${op} ${target}`.trim() : op!);
  }
  return out;
}

test("full fixture: the printed log (static initializers, every initializer and body, with field values) matches the real JVM line by line", () => {
  assert.ok(fixture.javaVersion.startsWith("21"));
  const steps = run(parseOps(PRESETS[0]!.ops));
  assert.deepEqual(steps.at(-1)!.state.log, real);
});

test("every preset's log is the matching slice of the real run; a second object of an initialized class runs no <clinit>", () => {
  const section = (log: string[], op: string) => log.slice(log.indexOf(`== ${op}`) + 1, log.findIndex((l, i) => i > log.indexOf(`== ${op}`) && l.startsWith("== ")));
  for (const p of PRESETS.filter((p) => p.ops.split("\n").every((o) => o in FIXTURE_LINES))) {
    const log = run(parseOps(p.ops)).at(-1)!.state.log;
    for (const op of p.ops.split("\n")) {
      const mine = section(log, op).filter((l) => !l.includes("<clinit>"));
      assert.deepEqual(mine, section(real, op).filter((l) => !l.includes("<clinit>")), `${p.name}: ${op}`);
    }
  }
  const log = run(parseOps('new Book("Dune")\nnew Book("Emma")')).at(-1)!.state.log;
  const second = section(log, 'new Book("Emma")');
  assert.ok(!second.some((l) => l.includes("<clinit>")));
  assert.deepEqual(second.map((l) => l.replace("Emma", "Dune")), section(real, 'new Book("Dune")').filter((l) => !l.includes("<clinit>")));
});

test("main's bytecode for each operation is exactly what javac emitted (new, dup, arguments, invokespecial)", () => {
  const code = javapCode("CreationFixture", "public static void main(");
  const ops = parseOps(PRESETS[0]!.ops);
  let from = 0;
  for (const op of ops) {
    const begin = code.findIndex((l, i) => i >= from && l.startsWith("invokestatic op:"));
    const end = code.findIndex((l, i) => i > begin && l.startsWith("invokestatic done:"));
    assert.deepEqual(code.slice(begin + 1, end), mainBytecode(op), op.text);
    from = end;
  }
});

test("each constructor's first call (this(...) or super(...)) and whether it runs the field initializers match javap", () => {
  for (const c of ctorCalls()) {
    const params = c.descriptor.slice(1, c.descriptor.indexOf(")")).replace(/Ljava\/lang\/String;/g, "java.lang.String,").replace(/I/g, "int,").replace(/,$/, "").replace(/,/g, ", ");
    const code = javapCode(c.cls, `${c.cls}(${params});`);
    const first = code.find((l) => l.startsWith("invokespecial"));
    assert.equal(first, `invokespecial ${c.calls}`, `${c.cls}${c.descriptor}`);
    const initializerCalls = code.filter((l) => /invokevirtual (num|str):/.test(l)).length;
    assert.equal(initializerCalls > 0, c.runsInitializers, `${c.cls}${c.descriptor}: initializers in the wrong constructor`);
  }
});

test("the simulation's source lines point at the right lines of the fixture", () => {
  const at = (n: number) => source[n - 1]!;
  for (const c of UNIVERSE) {
    assert.match(at(c.line), new RegExp(`class ${c.name}\\b`));
    assert.match(at(c.clinitLine), new RegExp(`<clinit> ${c.name}`));
    for (const m of c.members) assert.ok(at(m.line).includes(m.print), m.print);
    for (const k of c.ctors) {
      assert.match(at(k.line), new RegExp(`${c.name}\\(`));
      for (const s of k.body) assert.ok(s.kind === "note" ? at(s.line).includes(s.text) : at(s.line).includes(`this.${s.field} = ${s.param}`));
      if (!k.call.implicit) assert.match(at(k.call.line), new RegExp(`${k.call.kind}\\(`));
    }
  }
  for (const [op, n] of Object.entries(FIXTURE_LINES)) assert.ok(at(n).includes(`done(${op})`), op);
});

test("invariants: zeroed, then header, before any assignment; superclass fields first; initializers run in their own class's frame", () => {
  for (const p of PRESETS) {
    const steps = run(parseOps(p.ops));
    for (const s of steps) {
      const m = s.label.match(/^(\w+): initializer of (\w+)$/);
      if (m) {
        const top = s.state.frames.at(-1)!;
        assert.equal(top.cls, m[1], `${p.name}: ${s.label} runs in ${top.cls}'s frame`);
        assert.equal(top.thisInit, true, `${p.name}: ${s.label} before this is initialized`);
        const o = s.state.heap.find((x) => x.id === top.obj)!;
        assert.equal(o.fields.find((f) => f.name === m[2])!.owner, m[1]);
      }
      if (/: (super|this)\(\.\.\.\)$/.test(s.label)) assert.equal(s.state.frames.at(-1)!.thisInit, false, `${p.name}: ${s.label}: this already initialized`);
      if (/super\(\) → Object\.<init>$/.test(s.label)) {
        assert.equal(s.state.frames.at(-1)!.method, "Object.<init>()");
        assert.equal(s.state.frames.at(-2)!.thisInit, false);
      }
    }
    for (const o of steps.at(-1)!.state.heap) {
      const objAt = (s: (typeof steps)[number]) => s.state.heap.find((x) => x.id === o.id);
      const firstSet = steps.findIndex((s) => objAt(s)?.fields.some((f) => f.origin === "initializer" || f.origin === "constructor"));
      const zeroed = steps.findIndex((s) => objAt(s)?.fields.every((f) => f.origin === "default"));
      const header = steps.findIndex((s) => objAt(s)?.header);
      assert.ok(zeroed >= 0 && header >= 0 && zeroed < header && header < firstSet, `${p.name}: #${o.id} order of zero/header/first assignment is wrong`);
      // Superclass fields get their initializer values before subclass fields.
      const originAt = (s: (typeof steps)[number], name: string) => objAt(s)?.fields.find((y) => y.name === name)?.origin;
      const order = o.fields.map((f) => steps.findIndex((s) => originAt(s, f.name) === "initializer" || originAt(s, f.name) === "constructor"));
      const owners = o.fields.map((f) => f.owner);
      for (let i = 1; i < order.length; i++) if (owners[i] !== owners[i - 1]) assert.ok(order[i - 1]! < order[i]!, `${p.name}: ${owners[i]} field set before ${owners[i - 1]}`);
    }
  }
});

test("main's operand stack: two uninitialized refs after dup, one after invokespecial, typed only after <init> returns", () => {
  for (const p of PRESETS) {
    const steps = run(parseOps(p.ops));
    for (const s of steps) {
      const st = s.state.stack;
      if (s.label === "dup") {
        assert.equal(st.length, 2, p.name);
        assert.ok(st.every((r) => r.kind === "ref" && r.uninit && r.obj === (st[0] as { obj: number }).obj), `${p.name}: dup`);
      }
      if (s.label.startsWith("invokespecial ")) {
        assert.equal(st.length, 1, `${p.name}: arguments not popped`);
        assert.ok(st[0]!.kind === "ref" && st[0]!.uninit, `${p.name}: reference typed too early`);
      }
      if (s.state.frames.length > 0) for (const r of st) if (r.kind === "ref") assert.equal(r.uninit, true, `${p.name}: typed while <init> runs`);
      if (/^#\d+ is a \w+$/.test(s.label)) {
        assert.equal(st.length, 1, p.name);
        assert.ok(st[0]!.kind === "ref" && !st[0]!.uninit, `${p.name}: still uninitialized after <init>`);
      }
    }
  }
});

test("values: body assignments are constructor values equal to the argument, the final origins are right, the header names the object's own class", () => {
  const expectedOrigin: Record<string, string> = { stock: "initializer", title: "constructor", pages: "initializer", sizeMb: "constructor" };
  for (const p of PRESETS) {
    const steps = run(parseOps(p.ops));
    for (const s of steps) {
      const a = s.narration.match(/^this\.(\w+) = (\w+): /);
      if (a) {
        const top = s.state.frames.at(-1)!;
        const f = s.state.heap.find((o) => o.id === top.obj)!.fields.find((x) => x.name === a[1])!;
        assert.equal(f.origin, "constructor", `${p.name}: ${s.label}`);
        const arg = top.params.find((x) => x.name === a[2])!.value;
        assert.equal(typeof f.value === "string" ? `"${f.value}"` : String(f.value), arg, `${p.name}: ${s.label} stored the wrong value`);
      }
      for (const o of s.state.heap) if (o.header) assert.equal(o.header.klass, `→ ${o.cls}`, `${p.name}: header of #${o.id}`);
      if (s.label === "main uses the object") {
        const o = s.state.heap.at(-1)!;
        for (const f of o.fields) assert.equal(f.origin, expectedOrigin[f.name], `${p.name}: final origin of ${f.name}`);
      }
    }
  }
});

test("frames: each <init> frame holds this plus exactly its constructor's parameters, bound to the caller's arguments", () => {
  const ctorOf = (method: string) => {
    const m = method.match(/^(\w+)\.<init>\((.*)\)$/)!;
    if (m[1] === "Object") return { cls: undefined, ctor: { params: [] as { name: string; type: string }[], call: { kind: "super", args: [] as ({ param: string } | { int: number })[] } } };
    const cls = UNIVERSE.find((c) => c.name === m[1])!;
    return { cls, ctor: cls.ctors.find((k) => k.params.map((x) => x.type).join(",") === m[2])! };
  };
  for (const p of PRESETS) {
    const ops = parseOps(p.ops);
    let opIndex = -1;
    for (const s of run(ops)) {
      if (ops.some((o) => o.text === s.label)) opIndex = ops.findIndex((o) => o.text === s.label);
      s.state.frames.forEach((fr, i) => {
        const { ctor } = ctorOf(fr.method);
        assert.equal(fr.params.length, 1 + ctor.params.length, `${p.name}: ${fr.method} params`);
        assert.equal(fr.params[0]!.name, "this");
        const expected =
          i === 0
            ? ops[opIndex]!.args.map((a) => (typeof a === "string" ? `"${a}"` : String(a)))
            : ctorOf(s.state.frames[i - 1]!.method).ctor.call.args.map((a) => ("int" in a ? String(a.int) : s.state.frames[i - 1]!.params.find((x) => x.name === a.param)!.value));
        assert.deepEqual(fr.params.slice(1).map((x) => x.value), expected, `${p.name}: ${fr.method} argument values`);
      });
    }
  }
});

test("pushInt chooses the same instruction as javac (iconst, bipush, sipush), checked against PushIntFixture's javap", () => {
  const fx = JSON.parse(fs.readFileSync("examples/_fixtures/object-creation/PushIntFixture.out.json", "utf8"));
  const code: string[] = fx.javap.PushIntFixture.split("\n").filter((l: string) => /^\s+\d+: /.test(l)).map((l: string) => l.replace(/^\s+\d+: /, "").replace(/\s+/g, " ").trim());
  const pushes = code.filter((_, i) => code[i - 1]?.startsWith("ldc ") && code[i + 1]?.startsWith("invokespecial"));
  assert.deepEqual(pushes, [0, 5, 6, 127, 128, 32767].map(pushInt));
});

test("Object.<init> is reached before any initializer runs, and the frames unwind in reverse order", () => {
  const steps = run(parseOps('new Ebook("Emma")'));
  const objectStep = steps.findIndex((s) => s.label.includes("Object.<init>"));
  const firstInit = steps.findIndex((s) => s.label.startsWith("Item: initializer"));
  assert.ok(objectStep > 0 && objectStep < firstInit);
  assert.deepEqual(steps[objectStep]!.state.frames.map((f) => f.method), ["Ebook.<init>(String)", "Ebook.<init>(String,int)", "Book.<init>(String)", "Item.<init>()", "Object.<init>()"]);
});

test("bad input is rejected with a helpful message", () => {
  assert.throws(() => parseOps("new Car()"), InputError);
  assert.throws(() => parseOps("new Book()"), InputError);
  assert.throws(() => parseOps('new Ebook(5, "x")'), InputError);
  assert.throws(() => parseOps("hello"), InputError);
  assert.throws(() => parseOps('new Book("a\\"b")'), InputError);
});
