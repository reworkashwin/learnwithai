/**
 * A small interpreter for REAL javac output: it parses `javap -c -v` text and executes
 * int/long arithmetic, local variables, branches and invokestatic, recording each frame's
 * local-variable slots and operand stack after every instruction (JVMS §2.6, chapter 6).
 * Verified in bytecode.test.ts: results equal the real JVM's, and operand-stack depth and
 * slot use never exceed the stack=/locals= limits javac computed.
 */
import { InputError, Tracer, clone, type SimulationMeta, type TraceStep } from "./types";

export const meta: SimulationMeta = {
  id: "bytecode-stepper",
  title: "The JVM's stack machine, one instruction at a time",
  fidelity: "spec",
  fidelityNote: "A simulation: a small interpreter (written in TypeScript) that steps through the real bytecode javac produced (shown alongside), following the JVM specification's instruction semantics. Its results are tested against the real JVM's. A real JVM may JIT-compile hot methods, without changing the results.",
  verifiedAgainst: "JDK 21 (javac output + program results)",
};

// ---------- Parsing javap -c -v ----------
export interface Insn {
  offset: number;
  op: string;
  args: string[];
  comment?: string;
  line: string; // original text
}
export interface Method {
  name: string;
  header: string;
  descriptor: string;
  maxStack: number;
  maxLocals: number;
  argSlots: number;
  code: Insn[];
  localNames: Record<number, { name: string; sig: string }>;
}

export function parseJavap(text: string): Record<string, Method> {
  const methods: Record<string, Method> = {};
  const lines = text.split("\n");
  let cur: Method | null = null;
  let mode: "none" | "code" | "lvt" = "none";
  for (const raw of lines) {
    const header = raw.match(/^ {2}(?:[\w$]+ )*?(?:static )?[\w.$\[\]<>]+ ([\w$]+)\((.*)\);$/);
    if (header && !raw.startsWith("    ")) {
      cur = { name: header[1]!, header: raw.trim(), descriptor: "", maxStack: 0, maxLocals: 0, argSlots: 0, code: [], localNames: {} };
      methods[cur.name] = cur;
      mode = "none";
      continue;
    }
    if (!cur) continue;
    let m: RegExpMatchArray | null;
    if ((m = raw.match(/^\s+descriptor: (.+)$/))) cur.descriptor = m[1]!;
    else if ((m = raw.match(/^\s+stack=(\d+), locals=(\d+), args_size=(\d+)/))) {
      cur.maxStack = Number(m[1]);
      cur.maxLocals = Number(m[2]);
      mode = "code";
    } else if (/^\s+LineNumberTable:/.test(raw)) mode = "none";
    else if (/^\s+LocalVariableTable:/.test(raw)) mode = "lvt";
    else if (mode === "code" && (m = raw.match(/^\s+(\d+): (\w+)\s*([^/]*?)\s*(?:\/\/ (.*))?$/))) {
      cur.code.push({ offset: Number(m[1]), op: m[2]!, args: m[3]!.split(/[,\s]+/).filter(Boolean), comment: m[4], line: raw.trim() });
    } else if (mode === "lvt" && (m = raw.match(/^\s+\d+\s+\d+\s+(\d+)\s+(\S+)\s+(\S+)$/))) {
      cur.localNames[Number(m[1])] = { name: m[2]!, sig: m[3]! };
    }
  }
  for (const m of Object.values(methods)) {
    const params = m.descriptor.match(/^\((.*)\)/)?.[1] ?? "";
    m.argSlots = [...params.matchAll(/[JD]|[IZBCSF]|L[^;]+;|\[+(?:[IZBCSFJD]|L[^;]+;)/g)].reduce((n, t) => n + (t[0] === "J" || t[0] === "D" ? 2 : 1), 0);
  }
  return methods;
}

// ---------- State ----------
export type Val = { t: "int"; v: number } | { t: "long"; v: string } ;
export interface FrameState {
  method: string;
  header: string;
  pc: number;
  locals: ({ name?: string; value: string; kind: "int" | "long" | "long-2nd" | "empty" })[];
  stack: { value: string; kind: "int" | "long" }[];
  maxStack: number;
  maxLocals: number;
  stackUnits: number;
}
export interface BcState {
  frames: FrameState[]; // bottom first
  result: string | null;
  executed: number;
  peakDepth: number;
}

const unitsOf = (v: Val) => (v.t === "long" ? 2 : 1);
const show = (v: Val) => (v.t === "long" ? `${v.v}L` : String(v.v));

const NARRATE: Record<string, string> = {
  iload: "Push a copy of an int from a local-variable slot onto the operand stack. The local itself is unchanged.",
  istore: "Pop the int on top of the operand stack and store it into a local-variable slot.",
  iconst: "Push a small constant int that is built into the instruction itself (no operand bytes needed).",
  bipush: "Push a constant that fits in one byte, given as part of the instruction.",
  sipush: "Push a constant that fits in two bytes, given as part of the instruction.",
  iadd: "Pop two ints, add them, push the result.",
  isub: "Pop two ints, subtract the top one from the one below it, push the result.",
  imul: "Pop two ints, multiply them, push the result.",
  idiv: "Pop two ints, divide the lower by the top (integer division), push the result.",
  irem: "Pop two ints, push the remainder of dividing the lower by the top.",
  iinc: "Add a constant directly to an int local-variable slot, without using the operand stack. Typical for i++ in loops.",
  goto: "Jump unconditionally to another offset in this method.",
  ireturn: "Pop the int on top of the stack, discard this frame, and push the value onto the caller's operand stack.",
  lreturn: "Pop the long on top of the stack, discard this frame, and push it onto the caller's operand stack.",
  invokestatic: "Call a static method: pop its arguments from this operand stack, create a NEW frame, and copy the arguments into the new frame's first local slots.",
  i2l: "Pop an int, convert it to a long (64-bit), push the long. A long takes two units of stack space.",
  lload: "Push a long from local slots n and n+1 (a long uses TWO slots).",
  lstore: "Pop a long and store it into local slots n and n+1.",
  lmul: "Pop two longs, multiply them, push the long result.",
  ladd: "Pop two longs, add them, push the long result.",
};

const paramTypes = (m: Method) => [...(m.descriptor.match(/^\((.*)\)/)?.[1] ?? "").matchAll(/[JD]|[IZBCSF]|L[^;]+;/g)].map((x) => x[0]);

const INT_MIN = -(2 ** 31), INT_MAX = 2 ** 31 - 1;
const LONG_MIN = -(2n ** 63n), LONG_MAX = 2n ** 63n - 1n;

/** Parse "100000, 3000000000" for a method: int parameters must fit in 32 bits, long (J) parameters in 64. */
export function parseArgs(m: Method, text: string): (number | bigint)[] {
  const parts = text.trim() === "" ? [] : text.split(",").map((a) => a.trim().replace(/L$/i, ""));
  const params = paramTypes(m);
  if (parts.length !== params.length) throw new InputError(`${m.name} takes ${params.length} argument(s); you gave ${parts.length}.`);
  return params.map((p, i) => {
    const raw = parts[i]!;
    if (!/^-?\d+$/.test(raw)) throw new InputError(`Argument ${i + 1} ("${raw}") is not a whole number.`);
    const v = BigInt(raw);
    if (p === "J") {
      if (v < LONG_MIN || v > LONG_MAX) throw new InputError(`Argument ${i + 1} is a long: it must be between ${LONG_MIN} and ${LONG_MAX}.`);
      return v;
    }
    if (v < BigInt(INT_MIN) || v > BigInt(INT_MAX)) throw new InputError(`Argument ${i + 1} is an int: it must be between ${INT_MIN} and ${INT_MAX}.`);
    return Number(v);
  });
}

export function run(methods: Record<string, Method>, entry: string, args: (number | bigint)[]): TraceStep<BcState>[] {
  const root = methods[entry];
  if (!root) throw new InputError(`No method ${entry}.`);
  const s: BcState = { frames: [], result: null, executed: 0, peakDepth: 0 };
  const tr = new Tracer<BcState>(() => clone(s), 700);
  type RFrame = { m: Method; pc: number; locals: (Val | null | "2nd")[]; stack: Val[] };
  const rframes: RFrame[] = [];

  const sync = () => {
    s.frames = rframes.map((f) => ({
      method: f.m.name,
      header: f.m.header,
      pc: f.m.code[f.pc]?.offset ?? -1,
      maxStack: f.m.maxStack,
      maxLocals: f.m.maxLocals,
      stackUnits: f.stack.reduce((n, v) => n + unitsOf(v), 0),
      locals: f.locals.map((v, i) => ({
        name: f.m.localNames[i]?.name,
        value: v === "2nd" ? "" : v == null ? "" : show(v),
        kind: v === "2nd" ? "long-2nd" : v == null ? "empty" : v.t,
      })),
      stack: f.stack.map((v) => ({ value: show(v), kind: v.t })),
    }));
    s.peakDepth = Math.max(s.peakDepth, ...s.frames.map((f) => f.stackUnits));
  };

  const push = (m: Method, argVals: Val[]) => {
    const locals: RFrame["locals"] = new Array(m.maxLocals).fill(null);
    let slot = 0;
    for (const a of argVals) {
      locals[slot] = a;
      if (a.t === "long") locals[slot + 1] = "2nd";
      slot += unitsOf(a);
    }
    rframes.push({ m, pc: 0, locals, stack: [] });
  };

  // Build arguments from the descriptor.
  const params = paramTypes(root);
  if (params.length !== args.length) throw new InputError(`${entry} takes ${params.length} argument(s).`);
  const argVals: Val[] = params.map((p, i) => (p === "J" ? { t: "long", v: String(BigInt(args[i]!)) } : { t: "int", v: Number(args[i]!) | 0 }));
  push(root, argVals);
  sync();
  tr.emit(
    `call ${entry}(${args.join(", ")})`,
    `A new frame for ${entry} is pushed. javac computed its size ahead of time: ${root.maxLocals} local-variable slot${root.maxLocals === 1 ? "" : "s"} and an operand stack of at most ${root.maxStack}. The arguments are copied into the first slots${argVals.some((a) => a.t === "long") ? " (the long argument takes two slots)" : ""}; the operand stack starts empty.`,
    { codeLines: [] },
  );

  const findIdx = (m: Method, offset: number) => {
    const i = m.code.findIndex((c) => c.offset === offset);
    if (i < 0) throw new Error(`bad branch target ${offset}`);
    return i;
  };
  const popInt = (f: RFrame): number => {
    const v = f.stack.pop();
    if (!v || v.t !== "int") throw new Error("expected int on stack");
    return v.v;
  };
  const popLong = (f: RFrame): bigint => {
    const v = f.stack.pop();
    if (!v || v.t !== "long") throw new Error("expected long on stack");
    return BigInt(v.v);
  };
  const wrapLong = (x: bigint) => String(BigInt.asIntN(64, x));

  for (let guard = 0; rframes.length > 0; guard++) {
    if (guard > 600) throw new InputError("This run is too long to step through. Try smaller arguments.");
    const f = rframes[rframes.length - 1]!;
    const insn = f.m.code[f.pc]!;
    const op = insn.op;
    const base = op.replace(/_(m1|\d)$/, "");
    let narration = NARRATE[base] ?? NARRATE[op] ?? "";
    let detail: string | undefined;
    let next = f.pc + 1;
    const slotArg = () => (op.includes("_") ? Number(op.split("_")[1]) : Number(insn.args[0]));
    s.executed++;

    switch (base) {
      case "iconst": {
        const v = op === "iconst_m1" ? -1 : Number(op.split("_")[1]);
        f.stack.push({ t: "int", v });
        detail = `Pushed ${v}.`;
        break;
      }
      case "bipush":
      case "sipush":
        f.stack.push({ t: "int", v: Number(insn.args[0]) });
        break;
      case "iload": {
        const n = slotArg();
        const v = f.locals[n];
        if (!v || v === "2nd" || v.t !== "int") throw new Error(`slot ${n} is not an int`);
        f.stack.push(v);
        detail = `Slot ${n}${f.m.localNames[n] ? ` (${f.m.localNames[n]!.name})` : ""} holds ${v.v}.`;
        break;
      }
      case "istore": {
        const n = slotArg();
        f.locals[n] = { t: "int", v: popInt(f) };
        detail = `Slot ${n}${f.m.localNames[n] ? ` is the variable ${f.m.localNames[n]!.name}` : ""}.`;
        break;
      }
      case "lload": {
        const n = slotArg();
        const v = f.locals[n];
        if (!v || v === "2nd" || v.t !== "long") throw new Error(`slot ${n} is not a long`);
        f.stack.push(v);
        break;
      }
      case "lstore": {
        const n = slotArg();
        f.locals[n] = { t: "long", v: String(popLong(f)) };
        f.locals[n + 1] = "2nd";
        break;
      }
      case "iadd":
      case "isub":
      case "imul":
      case "idiv":
      case "irem": {
        const b = popInt(f), a = popInt(f);
        if ((op === "idiv" || op === "irem") && b === 0) throw new InputError("Division by zero: the JVM would throw ArithmeticException here.");
        const r = op === "iadd" ? (a + b) | 0 : op === "isub" ? (a - b) | 0 : op === "imul" ? Math.imul(a, b) : op === "idiv" ? (a / b) | 0 : a % b | 0;
        f.stack.push({ t: "int", v: r });
        detail = `${a} ${{ iadd: "+", isub: "−", imul: "×", idiv: "÷", irem: "%" }[op]} ${b} = ${r}.`;
        const exact = op === "iadd" ? a + b : op === "isub" ? a - b : op === "imul" ? a * b : r;
        if (exact !== r && op !== "idiv" && op !== "irem")
          narration += ` The true ${op === "imul" ? "product" : op === "iadd" ? "sum" : "difference"} (${op === "imul" ? String(BigInt(a) * BigInt(b)) : exact}) doesn't fit in 32 bits, so the result wraps around: only the low 32 bits are kept (JVMS §6.5 ${op}). No exception is thrown.`;
        break;
      }
      case "lmul":
      case "ladd": {
        const b = popLong(f), a = popLong(f);
        f.stack.push({ t: "long", v: wrapLong(op === "lmul" ? a * b : a + b) });
        break;
      }
      case "i2l":
        f.stack.push({ t: "long", v: String(BigInt(popInt(f))) });
        break;
      case "iinc": {
        const n = Number(insn.args[0]), c = Number(insn.args[1]);
        const v = f.locals[n];
        if (!v || v === "2nd" || v.t !== "int") throw new Error("iinc on non-int");
        f.locals[n] = { t: "int", v: (v.v + c) | 0 };
        detail = `Slot ${n}${f.m.localNames[n] ? ` (${f.m.localNames[n]!.name})` : ""}: ${v.v} → ${(v.v + c) | 0}.`;
        break;
      }
      case "goto":
        next = findIdx(f.m, Number(insn.args[0]));
        break;
      case "ireturn":
      case "lreturn":
      case "return": {
        const v = op === "return" ? null : f.stack.pop()!;
        rframes.pop();
        const caller = rframes[rframes.length - 1];
        if (caller && v) {
          caller.stack.push(v);
          caller.pc++;
          narration = `${NARRATE[op]} Back in ${caller.m.name}, execution continues after the call.`;
        } else {
          s.result = v ? show(v) : "void";
          narration = `${op} ends the last frame: the method's result is ${s.result}. Its frame is discarded: the locals and operand stack are gone.`;
        }
        sync();
        s.executed = s.executed;
        tr.emit(`${insn.offset}: ${op}${v ? ` → ${show(v)}` : ""}`, narration, { codeLines: [insn.offset], detail });
        continue;
      }
      case "invokestatic": {
        const target = insn.comment?.match(/Method ([\w$]+):/)?.[1];
        const m = target ? methods[target] : undefined;
        if (!m) throw new InputError(`This stepper only follows calls to static methods of the same class (${insn.comment}).`);
        const nArgs = [...(m.descriptor.match(/^\((.*)\)/)?.[1] ?? "").matchAll(/[JD]|[IZBCSF]|L[^;]+;/g)].length;
        const argsPopped = f.stack.splice(f.stack.length - nArgs, nArgs);
        if (rframes.length > 40) throw new InputError("Too many nested calls to show. Try a smaller argument.");
        push(m, argsPopped);
        sync();
        tr.emit(`${insn.offset}: invokestatic ${m.name}(${argsPopped.map(show).join(", ")})`, `${NARRATE.invokestatic} The caller's frame (${f.m.name}) waits underneath, paused at offset ${insn.offset}. The new frame has its own ${m.maxLocals} slot${m.maxLocals === 1 ? "" : "s"} and its own empty operand stack.`, { codeLines: [insn.offset] });
        continue;
      }
      default: {
        const cmp = op.match(/^if_icmp(eq|ne|lt|ge|gt|le)$/);
        const zero = op.match(/^if(eq|ne|lt|ge|gt|le)$/);
        if (cmp || zero) {
          const b = cmp ? popInt(f) : 0;
          const a = popInt(f);
          const rel = (cmp ?? zero)![1]!;
          const taken = { eq: a === b, ne: a !== b, lt: a < b, ge: a >= b, gt: a > b, le: a <= b }[rel as "eq"];
          const sym = { eq: "==", ne: "!=", lt: "<", ge: ">=", gt: ">", le: "<=" }[rel as "eq"];
          if (taken) next = findIdx(f.m, Number(insn.args[0]));
          narration = `Pop ${cmp ? "two ints" : "one int"} and compare: is ${a} ${sym} ${b}? ${taken ? `Yes, so jump to offset ${insn.args[0]}.` : "No, so continue with the next instruction."}`;
          detail = "javac often compiles a condition as its opposite: \"if (x > y) return x;\" becomes \"jump past the return if x <= y\".";
          break;
        }
        throw new InputError(`The stepper doesn't support the instruction "${op}" yet.`);
      }
    }
    f.pc = next;
    sync();
    tr.emit(`${insn.offset}: ${insn.line.replace(/^\d+:\s*/, "").replace(/\s+\/\/.*$/, "").replace(/\s+/g, " ")}`, narration, { codeLines: [insn.offset], detail });
  }
  return tr.steps;
}

export const PRESETS = [
  { name: "area(5, 3): arithmetic", method: "area", args: [5, 3] },
  { name: "area(50000, 50000): int overflow wraps around", method: "area", args: [50000, 50000] },
  { name: "max(7, 12): a branch", method: "max", args: [7, 12] },
  { name: "sumTo(4): a loop", method: "sumTo", args: [4] },
  { name: "factorial(5): recursion, frame by frame", method: "factorial", args: [5] },
  { name: "bigProduct(3, 4L): a long takes two slots", method: "bigProduct", args: [3, 4] },
];
