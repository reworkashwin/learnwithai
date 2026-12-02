/**
 * Object creation: `new` (class initialization check → allocate → zero → header) → dup → arguments →
 * invokespecial <init> → the constructor chain up to Object.<init>, with initializers and bodies in JLS §12.5 order.
 *
 * The program is the fixture examples/_fixtures/object-creation/CreationFixture.java. Its field initializers,
 * instance initializer and constructor bodies each print the object's fields at that moment; the simulation
 * emits the same lines, and object-creation.test.ts compares the whole log with the real JDK 21 run, line by line.
 * It also checks main's bytecode and every constructor's explicit this(...)/super(...) call against real javap output.
 */
import { InputError, Tracer, clone, type SimulationMeta, type TraceStep } from "./types";

type FieldType = "int" | "String";
type Value = number | string | null;

interface FieldDef {
  name: string;
  type: FieldType;
}
/** Field initializers and instance initializer blocks, in source order (JLS §12.5 step 4). */
type MemberDef =
  | { kind: "field"; name: string; print: string; value: Value; line: number }
  | { kind: "block"; print: string; line: number };
type Stmt = { kind: "note"; text: string; line: number } | { kind: "assign"; field: string; param: string; line: number };
type Arg = { param: string } | { int: number };
interface CtorDef {
  params: { name: string; type: FieldType }[];
  line: number;
  /** Explicit (or, when implicit, javac-inserted) this(...) / super(...) call. */
  call: { kind: "this" | "super"; args: Arg[]; line: number; implicit?: boolean };
  body: Stmt[];
}
interface ClassDef {
  name: string;
  superName?: string; // undefined = java.lang.Object
  line: number;
  clinitLine: number;
  fields: FieldDef[];
  members: MemberDef[];
  ctors: CtorDef[];
}

const P = "CreationFixture$";
export const UNIVERSE: ClassDef[] = [
  {
    name: "Item", line: 8, clinitLine: 9,
    fields: [{ name: "stock", type: "int" }],
    members: [{ kind: "field", name: "stock", print: "Item: initializer of stock", value: 1, line: 10 }],
    ctors: [{ params: [], line: 12, call: { kind: "super", args: [], line: 12, implicit: true }, body: [{ kind: "note", text: "Item(): body", line: 13 }] }],
  },
  {
    name: "Book", superName: "Item", line: 22, clinitLine: 23,
    fields: [{ name: "title", type: "String" }, { name: "pages", type: "int" }],
    members: [
      { kind: "field", name: "title", print: "Book: initializer of title", value: "untitled", line: 24 },
      { kind: "block", print: "Book: instance initializer block", line: 25 },
      { kind: "field", name: "pages", print: "Book: initializer of pages", value: 100, line: 26 },
    ],
    ctors: [
      {
        params: [{ name: "title", type: "String" }], line: 28, call: { kind: "super", args: [], line: 29 },
        body: [
          { kind: "note", text: "Book(String): body starts", line: 30 },
          { kind: "assign", field: "title", param: "title", line: 31 },
          { kind: "note", text: "Book(String): body ends", line: 32 },
        ],
      },
    ],
  },
  {
    name: "Ebook", superName: "Book", line: 38, clinitLine: 39,
    fields: [{ name: "sizeMb", type: "int" }],
    members: [{ kind: "field", name: "sizeMb", print: "Ebook: initializer of sizeMb", value: 1, line: 40 }],
    ctors: [
      {
        params: [{ name: "title", type: "String" }], line: 42, call: { kind: "this", args: [{ param: "title" }, { int: 2 }], line: 43 },
        body: [{ kind: "note", text: "Ebook(String): body after this(...)", line: 44 }],
      },
      {
        params: [{ name: "title", type: "String" }, { name: "sizeMb", type: "int" }], line: 47, call: { kind: "super", args: [{ param: "title" }], line: 48 },
        body: [
          { kind: "note", text: "Ebook(String,int): body starts", line: 49 },
          { kind: "assign", field: "sizeMb", param: "sizeMb", line: 50 },
          { kind: "note", text: "Ebook(String,int): body ends", line: 51 },
        ],
      },
    ],
  },
];

export type Origin = "raw" | "default" | "initializer" | "constructor";
export interface FieldState {
  name: string;
  owner: string;
  type: FieldType;
  value?: Value; // undefined = raw memory, not yet zeroed
  origin: Origin;
}
export interface ObjState {
  id: number;
  cls: string;
  fields: FieldState[];
  /** HotSpot header words: undefined until written. */
  header?: { mark: string; klass: string };
  /** Main's view: false until the outermost <init> has returned (JVMS §4.10.2.4 "uninitialized" type). */
  initialized: boolean;
}
export type StackValue = { kind: "ref"; obj: number; uninit: boolean } | { kind: "str"; v: string } | { kind: "int"; v: number };
export interface FrameState {
  /** e.g. "Ebook.<init>(String,int)" */
  method: string;
  cls: string;
  obj: number;
  params: { name: string; value: string }[];
  /** Verifier type of `this` in this frame: uninitializedThis until this(...)/super(...) has returned. */
  thisInit: boolean;
  /** What the frame is doing now. */
  doing: string;
}
export interface CreationState {
  op?: string;
  /** The instruction main is executing (javap style), if any. */
  instr?: string;
  classes: { name: string; superName?: string; initialized: boolean }[];
  stack: StackValue[];
  frames: FrameState[];
  heap: ObjState[];
  log: string[];
}

export const meta: SimulationMeta = {
  id: "object-creation",
  title: "Creating an object: new, dup, <init>",
  fidelity: "spec",
  implLabel: "OpenJDK 21",
  fidelityNote:
    "The order of events is the specification's (JVMS §6.5 new, §4.10.2.4; JLS §12.5) and the printed log is tested line by line against a real JDK 21 run of the fixture. Steps marked impl show HotSpot 21's interpreter (TLAB allocation, zeroing, then mark word and class pointer); object ids stand in for addresses.",
  verifiedAgainst: "examples/_fixtures/object-creation/CreationFixture.java on JDK 21.0.11",
};

export const PRESETS: { name: string; ops: string }[] = [
  { name: "Everything in the fixture, in order", ops: ['new Book("Dune")', 'new Ebook("Dune", 5)', 'new Ebook("Emma")', "new Item()"].join("\n") },
  { name: "One Book: the whole chain", ops: 'new Book("Dune")' },
  { name: "Ebook: four constructors deep", ops: 'new Ebook("Dune", 5)' },
  { name: "this(...): initializers run once", ops: 'new Ebook("Emma")' },
  { name: "Second object: class already initialized", ops: ['new Book("Dune")', 'new Book("Emma")'].join("\n") },
  { name: "The simplest object", ops: "new Item()" },
];

export interface Op {
  text: string;
  cls: ClassDef;
  ctor: CtorDef;
  args: (string | number)[];
}

const byName = (n: string) => UNIVERSE.find((c) => c.name === n);
const superOf = (c: ClassDef) => (c.superName ? byName(c.superName)! : undefined);
/** The class and its superclasses, Object-side first. */
const chain = (c: ClassDef): ClassDef[] => (c.superName ? [...chain(superOf(c)!), c] : [c]);
const sig = (c: CtorDef) => `(${c.params.map((p) => p.type).join(",")})`;
const descriptor = (c: CtorDef) => `(${c.params.map((p) => (p.type === "int" ? "I" : "Ljava/lang/String;")).join("")})V`;
const ctorBySig = (c: ClassDef, types: FieldType[]) => c.ctors.find((k) => k.params.map((p) => p.type).join(",") === types.join(","));

export function parseOps(src: string): Op[] {
  const out: Op[] = [];
  const lines = src.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("//"));
  for (const text of lines) {
    const m = text.match(/^new (\w+)\((.*)\)$/);
    if (!m) throw new InputError(`Can't read "${text}". Use: new Item() · new Book("Dune") · new Ebook("Emma") · new Ebook("Dune", 5)`);
    const cls = byName(m[1]!);
    if (!cls) throw new InputError(`"${text}": unknown class ${m[1]}. Classes in this program: Item, Book (extends Item), Ebook (extends Book).`);
    const raw = m[2]!.trim() === "" ? [] : m[2]!.split(",").map((s) => s.trim());
    const args: (string | number)[] = [];
    const types: FieldType[] = [];
    for (const a of raw) {
      const s = a.match(/^"([A-Za-z0-9 ]{1,24})"$/);
      if (s) { args.push(s[1]!); types.push("String"); continue; }
      if (/^\d{1,5}$/.test(a) && Number(a) <= 32767) { args.push(Number(a)); types.push("int"); continue; }
      throw new InputError(`"${text}": arguments must be a string literal like "Dune" (letters, digits, spaces; up to 24) or a whole number from 0 to 32767.`);
    }
    const ctor = ctorBySig(cls, types);
    if (!ctor) {
      const have = cls.ctors.map((k) => `${cls.name}${sig(k).replace("String", "String title").replace("int)", "int sizeMb)")}`).join(" and ");
      throw new InputError(`"${text}": ${cls.name} has no constructor ${cls.name}(${types.join(", ")}). It declares ${have}.`);
    }
    out.push({ text, cls, ctor, args });
  }
  if (out.length > 8) throw new InputError("Use at most 8 operations.");
  return out;
}

/** javac's instruction for pushing an int constant. */
export const pushInt = (n: number) => (n <= 5 ? `iconst_${n}` : n <= 127 ? `bipush ${n}` : `sipush ${n}`);

/** The bytecode main runs for one operation (between op(...) and done(...)), normalized like javap without constant-pool numbers. */
export function mainBytecode(op: Op): string[] {
  return [
    `new ${P}${op.cls.name}`,
    "dup",
    ...op.args.map((a) => (typeof a === "string" ? `ldc ${a}` : pushInt(a))),
    `invokespecial ${P}${op.cls.name}."<init>":${descriptor(op.ctor)}`,
  ];
}

/** Each constructor's first invokespecial, as javap would name it. */
export function ctorCalls(): { cls: string; descriptor: string; calls: string; runsInitializers: boolean }[] {
  return UNIVERSE.flatMap((c) =>
    c.ctors.map((k) => {
      const targetCls = k.call.kind === "this" ? c : superOf(c);
      const targetCtor = targetCls ? ctorBySig(targetCls, k.call.args.map((a) => ("int" in a ? "int" : k.params.find((p) => p.name === a.param)!.type))) : undefined;
      const calls = targetCls ? `${P}${targetCls.name}."<init>":${descriptor(targetCtor!)}` : `java/lang/Object."<init>":()V`;
      return { cls: P + c.name, descriptor: descriptor(k), calls, runsInitializers: k.call.kind === "super" };
    }),
  );
}

/** Line in CreationFixture.java where main performs each fixture operation. */
export const FIXTURE_LINES: Record<string, number> = { 'new Book("Dune")': 61, 'new Ebook("Dune", 5)': 62, 'new Ebook("Emma")': 63, "new Item()": 64 };

const show = (v: Value | undefined) => (v === undefined ? "?" : v === null ? "null" : String(v));

export function run(ops: Op[]): TraceStep<CreationState>[] {
  const st: CreationState = {
    classes: UNIVERSE.map((c) => ({ name: c.name, superName: c.superName, initialized: false })),
    stack: [],
    frames: [],
    heap: [],
    log: [],
  };
  const t = new Tracer<CreationState>(() => clone(st));
  let nextId = 1;
  let opLine: number | undefined;
  const lines = () => (opLine === undefined ? [] : [opLine]);

  const obj = (id: number) => st.heap.find((o) => o.id === id)!;
  /** What the fixture's state() prints: every field of the object's class, superclass fields first. */
  const stateText = (o: ObjState) => o.fields.map((f) => `${f.name}=${show(f.value)}`).join(" ");
  const note = (o: ObjState, where: string) => st.log.push(`   ${where}  [${stateText(o)}]`);
  const top = () => st.frames.at(-1)!;
  const fieldOf = (o: ObjState, name: string) => o.fields.find((f) => f.name === name)!;

  function initializeClasses(c: ClassDef) {
    const pending = chain(c).filter((x) => !st.classes.find((s) => s.name === x.name)!.initialized);
    if (pending.length === 0) {
      t.emit(`${c.name} is already initialized`, `new first checks that ${c.name} is initialized. It already is, so nothing runs: static initializers run once per class, not once per object.`, {
        codeLines: lines(), fidelity: "spec",
        detail: "HotSpot 21: the interpreter's template for new (TemplateTable::_new) compares the class's init_state with fully_initialized. If it is (and the class doesn't need the slow path for another reason), it allocates right there; otherwise it calls InterpreterRuntime::_new, which initializes the class first.",
      });
      return;
    }
    t.emit(`${c.name} is not initialized yet`, `JVMS §6.5 new: the class must be initialized before an instance is created. ${pending.map((x) => x.name).join(", ")} ${pending.length > 1 ? "aren't" : "isn't"} yet, and a class's superclass is initialized first, so the JVM runs ${pending.map((x) => `${x.name}.<clinit>`).join(", then ")}.`, {
      codeLines: lines(), fidelity: "spec", focus: pending.map((x) => `class-${x.name}`),
      detail: "This is the class-initialization trigger from the Class loader chapter (JLS §12.4.1: an instance of the class is created). HotSpot 21 (implementation detail): the interpreter's fast path sees init_state != fully_initialized and calls InterpreterRuntime::_new, which calls klass->initialize() before allocate_instance().",
    });
    for (const x of pending) {
      st.classes.find((s) => s.name === x.name)!.initialized = true;
      st.log.push(`   <clinit> ${x.name}`);
      t.emit(`${x.name}.<clinit> runs`, `${x.name}'s static initializer runs (it prints "<clinit> ${x.name}"). This happens once for the class, before any ${x.name} object exists.`, {
        codeLines: [x.clinitLine], focus: [`class-${x.name}`], fidelity: "spec",
      });
    }
  }

  function runCtor(c: ClassDef, k: CtorDef, args: (string | number)[], o: ObjState) {
    const method = `${c.name}.<init>${sig(k)}`;
    st.frames.push({
      method, cls: c.name, obj: o.id, thisInit: false, doing: "starting",
      params: [{ name: "this", value: `#${o.id}` }, ...k.params.map((p, i) => ({ name: p.name, value: typeof args[i] === "string" ? `"${args[i]}"` : String(args[i]) }))],
    });
    const bound = (a: Arg) => ("int" in a ? a.int : args[k.params.findIndex((p) => p.name === a.param)]!);
    const callArgs = k.call.args.map(bound);
    const sup = superOf(c);
    if (k.call.kind === "this") {
      const target = ctorBySig(c, callArgs.map((a) => (typeof a === "number" ? "int" : "String")))!;
      top().doing = `this(${callArgs.map((a) => (typeof a === "string" ? `"${a}"` : a)).join(", ")})`;
      t.emit(`${method}: this(...)`, `${method} starts by delegating to another constructor of ${c.name}: invokespecial ${c.name}.<init>${sig(target)}. JLS §12.5 step 2: that constructor is processed first, and this one will NOT run the field initializers itself.`, {
        codeLines: [k.call.line], focus: [`frame-${st.frames.length - 1}`], fidelity: "spec",
        detail: "In javap, this constructor has no code for the field initializers: javac copies them only into constructors that call super(...), so each initializer runs exactly once per object.",
      });
      runCtor(c, target, callArgs, o);
    } else if (sup) {
      const target = ctorBySig(sup, callArgs.map((a) => (typeof a === "number" ? "int" : "String")))!;
      top().doing = `super(${callArgs.map((a) => (typeof a === "string" ? `"${a}"` : a)).join(", ")})`;
      t.emit(`${method}: super(...)`, `Before anything else, ${method} calls its superclass constructor ${sup.name}.<init>${sig(target)}${k.call.implicit ? " (javac inserted this call: no super(...) was written)" : ""}. JLS §12.5 step 3: the superclass part of the object is built first.`, {
        codeLines: [k.call.line], focus: [`frame-${st.frames.length - 1}`], fidelity: "spec",
        detail: `Bytecode: aload_0${callArgs.length ? ", the arguments" : ""}, invokespecial ${sup.name}."<init>". Until this call returns, the verifier types 'this' as uninitializedThis: the only thing the code may do with it is assign fields declared in ${c.name} (JVMS §4.10.2.4).`,
      });
      runCtor(sup, target, callArgs, o);
    } else {
      top().doing = "super()";
      st.frames.push({ method: "Object.<init>()", cls: "Object", obj: o.id, thisInit: false, doing: "nothing to do", params: [{ name: "this", value: `#${o.id}` }] });
      t.emit(`${method}: super() → Object.<init>`, `${method} calls Object.<init>()${k.call.implicit ? " (javac inserted this call: no super(...) was written)" : ""}, the top of every chain: ${st.frames.length} constructor frames are now stacked. Object has no fields and its constructor does nothing, so it returns at once.`, {
        codeLines: [k.call.line], focus: [`frame-${st.frames.length - 1}`], fidelity: "spec",
        detail: "JLS §12.5 Example 12.5-1: the recursion terminates at Object, whose constructor 'executes without effect and returns'.",
      });
      st.frames.pop();
      t.emit("Object.<init> returns", `Object.<init>() returns to ${method}. From here the chain runs back down: each class, from the top, now runs its initializers and its constructor body.`, {
        codeLines: [k.call.line], focus: [`frame-${st.frames.length - 1}`], fidelity: "spec",
      });
    }
    top().thisInit = true;
    if (k.call.kind === "super") {
      for (const m of c.members) {
        top().doing = m.kind === "field" ? `initializer of ${m.name}` : "instance initializer block";
        note(o, m.print);
        if (m.kind === "field") {
          t.emit(`${c.name}: initializer of ${m.name}`, `Back in ${method}, the superclass part is done. Now ${c.name}'s field initializers and instance initializer blocks run, top to bottom (JLS §12.5 step 4). The initializer of ${m.name} prints the fields as they are now: ${m.name} is still ${show(fieldOf(o, m.name).value)}.`, {
            codeLines: [m.line], focus: [`field-${m.name}`], fidelity: "spec",
          });
          Object.assign(fieldOf(o, m.name), { value: m.value, origin: "initializer" });
          t.emit(`${m.name} = ${show(m.value)}`, `The initializer's value is stored: ${m.name} = ${typeof m.value === "string" ? `"${m.value}"` : show(m.value)} (putfield). Only now does the field hold the value written in its declaration.`, {
            codeLines: [m.line], focus: [`field-${m.name}`], fidelity: "spec",
          });
        } else {
          t.emit(`${c.name}: instance initializer`, `The instance initializer block { ... } runs in its place in the source, between the field initializers. javac copied it into ${method} too.`, {
            codeLines: [m.line], fidelity: "spec",
          });
        }
      }
    }
    for (const s of k.body) {
      if (s.kind === "note") {
        top().doing = "body";
        note(o, s.text);
        t.emit(s.text.replace(/: body.*/, ": body"), `${s.text}: the constructor body runs (JLS §12.5 step 5)${k.call.kind === "this" ? ", after the delegated constructor finished" : ", after the superclass constructor and this class's initializers"}. It prints [${stateText(o)}].`, {
          codeLines: [s.line], fidelity: "spec",
        });
      } else {
        const v = args[k.params.findIndex((p) => p.name === s.param)]!;
        Object.assign(fieldOf(o, s.field), { value: v, origin: "constructor" });
        t.emit(`${s.field} = ${typeof v === "string" ? `"${v}"` : v}`, `this.${s.field} = ${s.param}: the constructor overwrites the initializer's value with its argument (${typeof v === "string" ? `"${v}"` : v}).`, {
          codeLines: [s.line], focus: [`field-${s.field}`], fidelity: "spec",
        });
      }
    }
    st.frames.pop();
    const caller = st.frames.at(-1);
    t.emit(`${method} returns`, caller ? `${method} returns to ${caller.method}. Its frame is gone; ${caller.method} continues where it left off.` : `${method} returns to main. The constructor chain is complete.`, {
      codeLines: caller ? [] : lines(), fidelity: "spec",
    });
  }

  t.emit("Before the operations", "main is running. None of Item, Book and Ebook has been initialized yet, and the heap holds none of their objects.", {});

  for (const op of ops) {
    opLine = FIXTURE_LINES[op.text];
    st.op = op.text;
    st.instr = undefined;
    st.log.push(`== ${op.text}`);
    const fixtureLine = opLine === undefined ? [] : [opLine];
    t.emit(op.text, `main evaluates ${op.text}. javac compiled it to: ${mainBytecode(op).map((s) => s.replace(P, "")).join(" · ")}. Let's run those instructions one by one.`, { codeLines: fixtureLine, fidelity: "spec" });

    // 1. new
    st.instr = `new ${op.cls.name}`;
    initializeClasses(op.cls);
    const id = nextId++;
    const o: ObjState = {
      id, cls: op.cls.name, initialized: false,
      fields: chain(op.cls).flatMap((c) => c.fields.map((f) => ({ name: f.name, owner: c.name, type: f.type, origin: "raw" as Origin }))),
    };
    st.heap.push(o);
    t.emit(`Allocate #${id} on the heap`, `new allocates memory for a ${op.cls.name} from the heap, with room for every field it declares and inherits: ${o.fields.map((f) => `${f.owner}.${f.name}`).join(", ")} (JLS §12.5). Right now the memory is raw. (The specification treats allocating and zeroing as one step; no Java code can ever see the raw state. They're shown apart here to make each visible.)`, {
      codeLines: fixtureLine, focus: [`obj-${id}`], fidelity: "spec",
      detail: "HotSpot 21 (implementation detail): the interpreter's fast path bumps a pointer in the thread's TLAB (thread-local allocation buffer, a private chunk of eden). If the TLAB is full or the class needs the slow path, InterpreterRuntime::_new → InstanceKlass::allocate_instance → MemAllocator::allocate does the same work in C++. The specification only says 'allocated from the garbage-collected heap'.",
    });
    for (const f of o.fields) Object.assign(f, { value: f.type === "int" ? 0 : null, origin: "default" });
    t.emit(`Zero the fields of #${id}`, `Every field gets its default value: 0 for int, null for references (JVMS §6.5 new, JLS §4.12.5). No constructor or initializer has run, yet the object already has valid values.`, {
      codeLines: fixtureLine, focus: [`obj-${id}`], fidelity: "spec",
      detail: "HotSpot 21 (implementation detail): it clears the field area itself (ZeroTLAB is false by default): a loop of zero stores in TemplateTable::_new, or Copy::fill_to_aligned_words in MemAllocator::mem_clear.",
    });
    o.header = { mark: "prototype (unlocked, no hash yet)", klass: `→ ${op.cls.name}` };
    t.emit(`Write #${id}'s header`, `HotSpot writes the object's header: the mark word (lock state, identity hash, GC age) set to its initial value, then the class pointer, so the object knows it is a ${op.cls.name}.`, {
      codeLines: fixtureLine, focus: [`obj-${id}`], fidelity: "impl",
      detail: "OpenJDK 21: markWord::prototype() is stored first, the klass pointer last (MemAllocator::finish uses a release store so a concurrent GC never sees a klass before the zeroed body). The header's layout is the next lesson. The JVMS doesn't define headers at all.",
    });
    st.stack.push({ kind: "ref", obj: id, uninit: true });
    t.emit(`Push #${id} (uninitialized)`, `new pushes a reference to #${id}. The verifier gives it a special type, "uninitialized ${op.cls.name}", until a constructor has run on it (JVMS §4.10.2.4).`, {
      codeLines: fixtureLine, focus: [`obj-${id}`, "stack"], fidelity: "spec",
    });
    // 2. dup
    st.instr = "dup";
    st.stack.push({ kind: "ref", obj: id, uninit: true });
    t.emit("dup", `dup copies the reference. invokespecial will consume one copy as 'this' and the constructor returns nothing (void), so without the copy main would have no way to reach its new object.`, {
      codeLines: fixtureLine, focus: ["stack"], fidelity: "spec",
    });
    // 3. arguments
    for (const a of op.args) {
      st.instr = typeof a === "string" ? `ldc "${a}"` : pushInt(a);
      st.stack.push(typeof a === "string" ? { kind: "str", v: a } : { kind: "int", v: a });
      t.emit(st.instr, `Push the argument ${typeof a === "string" ? `"${a}"` : a}. Arguments are evaluated after new: the object already exists, zeroed, while they are computed (JLS §15.9.4).`, {
        codeLines: fixtureLine, focus: ["stack"], fidelity: "spec",
      });
    }
    // 4. invokespecial
    st.instr = `invokespecial ${op.cls.name}.<init>${sig(op.ctor)}`;
    st.stack.splice(st.stack.length - 1 - op.args.length);
    t.emit(`invokespecial ${op.cls.name}.<init>`, `invokespecial pops the arguments and one copy of #${id}, and calls the constructor ${op.cls.name}.<init>${sig(op.ctor)}: a new frame with this = #${id} in slot 0. invokespecial, not invokevirtual: exactly this class's constructor, no dynamic dispatch.`, {
      codeLines: [op.ctor.line], focus: ["stack"], fidelity: "spec",
    });
    runCtor(op.cls, op.ctor, op.args, o);
    o.initialized = true;
    st.stack = st.stack.map((s) => (s.kind === "ref" && s.obj === id ? { ...s, uninit: false } : s));
    st.instr = undefined;
    t.emit(`#${id} is a ${op.cls.name}`, `The reference left on main's operand stack now has the type ${op.cls.name}: the verifier replaces "uninitialized" everywhere once the constructor has run. Only now may main use the object.`, {
      codeLines: fixtureLine, focus: [`obj-${id}`, "stack"], fidelity: "spec",
    });
    // 5. done(obj)
    st.instr = "invokestatic done";
    st.stack.pop();
    st.log.push(`   main gets  [${stateText(o)}]`);
    t.emit("main uses the object", `main passes the reference to done(...), which prints [${stateText(o)}]. Every field went default → initializer → constructor, in that order.`, {
      codeLines: fixtureLine, focus: [`obj-${id}`], fidelity: "spec",
    });
    st.instr = undefined;
  }
  st.op = undefined;
  st.log.push("== end");
  t.emit("Done", `${st.heap.length} object${st.heap.length === 1 ? "" : "s"} created. Each one was allocated and zeroed by new before any of its constructors ran, and each constructor first finished its superclass's part.`, {});
  return t.steps;
}
