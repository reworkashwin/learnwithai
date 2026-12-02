/**
 * A small interpreter for a strict subset of Java that records the JVM's run-time data
 * areas after every step: one frame per method call on the main thread's stack, objects
 * on the heap, references between them, string-literal interning (JLS §3.10.5), and
 * reachability. Programs are real Java: the presets run unchanged on the JDK in
 * examples/_fixtures/jvm-memory, and jvm-memory.test.ts compares the printed output.
 */
import { InputError, Tracer, clone, type SimulationMeta, type TraceStep } from "./types";

export const meta: SimulationMeta = {
  id: "jvm-memory",
  title: "Stack and heap, while your code runs",
  fidelity: "model",
  fidelityNote: "The JVM-specification model of frames, the heap and references, running your program step by step. Object ids (#1, #2…) stand in for addresses. A real JVM may optimize allocations away (escape analysis) without changing what you can observe. Each preset's output is checked against a real JDK run.",
  verifiedAgainst: "JDK 21 (program output of each preset)",
};

// ---------- Values & state ----------
type Value = { k: "int"; v: number } | { k: "ref"; id: number | null } | { k: "bool"; v: boolean };
type Type = "int" | "Book" | "String" | "boolean" | "String[]";

export interface Slot {
  name: string;
  type?: string;
  value?: string;
  ref?: string | null;
  changed?: boolean;
}
export interface Frame {
  method: string;
  slots: Slot[];
  current?: boolean;
}
export interface HeapObj {
  id: string;
  type: string;
  fields?: Slot[];
  note?: string;
  unreachable?: boolean;
  isNew?: boolean;
}
export interface MemState {
  frames: Frame[]; // bottom first (for MemoryDiagram)
  heap: HeapObj[];
  output: string[];
  line: number | null;
  exception: string | null;
}

// ---------- Program text (what the learner sees in the code panel) ----------
export const LIBRARY = `static void addPages(Book book, int extra) {
    book.pages = book.pages + extra;
}

static void replace(Book book) {
    book = new Book("Emma", 474);
}

static void bump(int n) {
    n = n + 1;
}

static Book copyOf(Book original) {
    return new Book(original.title, original.pages);
}

static class Book {
    String title;
    int pages;

    Book(String title, int pages) {
        this.title = title;
        this.pages = pages;
    }
}`;

export function programText(userLines: string[]) {
  return ["public static void main(String[] args) {", ...userLines.map((l) => `    ${l}`), "}", "", ...LIBRARY.split("\n")];
}

// ---------- Parsing ----------
type Expr =
  | { e: "int"; v: number }
  | { e: "str"; v: string }
  | { e: "null" }
  | { e: "var"; name: string }
  | { e: "field"; obj: Expr; field: "title" | "pages" }
  | { e: "bin"; op: "+" | "-" | "=="; l: Expr; r: Expr }
  | { e: "new"; title: Expr; pages: Expr }
  | { e: "call"; name: string; args: Expr[] };

type Stmt =
  | { s: "decl"; type: Type; name: string; init: Expr; line: number }
  | { s: "assign"; name: string; value: Expr; line: number }
  | { s: "setField"; obj: string; field: "title" | "pages"; value: Expr; line: number }
  | { s: "call"; call: Expr & { e: "call" }; line: number }
  | { s: "print"; value: Expr; line: number }
  | { s: "return"; value: Expr; line: number };

function tokenize(src: string, line: number): string[] {
  const toks: string[] = [];
  const re = /\s*("(?:[^"\\]|\\.)*"|-?\d+|==|[A-Za-z_][\w]*|[().,;=+\-])/y;
  let pos = 0;
  src = src.trim();
  while (pos < src.length) {
    re.lastIndex = pos;
    const m = re.exec(src);
    if (!m) throw new InputError(`Line ${line}: I can't read "${src.slice(pos).trim()}".`);
    toks.push(m[1]!);
    pos = re.lastIndex;
  }
  return toks;
}

class P {
  i = 0;
  constructor(private t: string[], private line: number) {}
  peek = () => this.t[this.i];
  next = () => this.t[this.i++];
  expect(x: string) {
    if (this.next() !== x) throw new InputError(`Line ${this.line}: expected "${x}".`);
  }
  done() {
    if (this.i !== this.t.length) throw new InputError(`Line ${this.line}: unexpected "${this.t.slice(this.i).join(" ")}".`);
  }
  expr(): Expr {
    let l = this.term();
    while (this.peek() === "+" || this.peek() === "-") {
      const op = this.next() as "+" | "-";
      l = { e: "bin", op, l, r: this.term() };
    }
    if (this.peek() === "==") {
      this.next();
      l = { e: "bin", op: "==", l, r: this.expr() };
    }
    return l;
  }
  term(): Expr {
    const tok = this.next();
    if (tok === undefined) throw new InputError(`Line ${this.line}: the statement ends too early.`);
    if (/^-?\d+$/.test(tok)) return { e: "int", v: Number(tok) | 0 };
    if (tok.startsWith('"')) return { e: "str", v: JSON.parse(tok) };
    if (tok === "null") return { e: "null" };
    if (tok === "new") {
      if (this.next() !== "Book") throw new InputError(`Line ${this.line}: only "new Book(title, pages)" is supported.`);
      this.expect("(");
      const title = this.expr();
      this.expect(",");
      const pages = this.expr();
      this.expect(")");
      return { e: "new", title, pages };
    }
    if (/^[A-Za-z_]\w*$/.test(tok)) {
      let ex: Expr = { e: "var", name: tok };
      if (this.peek() === "(") {
        this.next();
        const args: Expr[] = [];
        if (this.peek() !== ")") {
          args.push(this.expr());
          while (this.peek() === ",") (this.next(), args.push(this.expr()));
        }
        this.expect(")");
        ex = { e: "call", name: tok, args };
      }
      while (this.peek() === ".") {
        this.next();
        const f = this.next();
        if (f !== "title" && f !== "pages") throw new InputError(`Line ${this.line}: a Book has only the fields title and pages.`);
        ex = { e: "field", obj: ex, field: f };
      }
      return ex;
    }
    throw new InputError(`Line ${this.line}: unexpected "${tok}".`);
  }
}

function parseStmt(src: string, line: number, inMethod = false): Stmt {
  let text = src.trim();
  const print = text.match(/^System\.out\.println\((.*)\);$/);
  if (print) {
    const p = new P(tokenize(print[1]!, line), line);
    const value = p.expr();
    p.done();
    return { s: "print", value, line };
  }
  if (!text.endsWith(";")) throw new InputError(`Line ${line}: every statement ends with ";".`);
  text = text.slice(0, -1);
  const t = tokenize(text, line);
  const p = new P(t, line);
  if (inMethod && t[0] === "return") {
    p.next();
    const value = p.expr();
    p.done();
    return { s: "return", value, line };
  }
  if (t[0] === "int" || t[0] === "Book" || t[0] === "String" || t[0] === "boolean") {
    const type = p.next() as Type;
    const name = p.next()!;
    if (!/^[a-z_]\w*$/i.test(name)) throw new InputError(`Line ${line}: "${name}" isn't a valid variable name.`);
    p.expect("=");
    const init = p.expr();
    p.done();
    return { s: "decl", type, name, init, line };
  }
  if (t[1] === "." && t[3] === "=") {
    const obj = p.next()!;
    p.next();
    const field = p.next();
    if (field !== "title" && field !== "pages") throw new InputError(`Line ${line}: a Book has only the fields title and pages.`);
    p.expect("=");
    const value = p.expr();
    p.done();
    return { s: "setField", obj, field, value, line };
  }
  if (t[1] === "=") {
    const name = p.next()!;
    p.next();
    const value = p.expr();
    p.done();
    return { s: "assign", name, value, line };
  }
  const call = p.expr();
  p.done();
  if (call.e !== "call") throw new InputError(`Line ${line}: this isn't a statement Java allows on its own.`);
  return { s: "call", call, line };
}

interface Method {
  name: string;
  returns: Type | "void";
  params: { name: string; type: Type }[];
  body: Stmt[];
  firstLine: number;
}

function parseLibrary(offset: number): Record<string, Method> {
  const lines = LIBRARY.split("\n");
  const methods: Record<string, Method> = {};
  let cur: Method | null = null;
  lines.forEach((l, i) => {
    const ln = offset + i;
    const head = l.match(/^static (void|Book) (\w+)\((.*)\) \{$/);
    if (head) {
      cur = {
        name: head[2]!,
        returns: head[1] as "void" | "Book",
        params: head[3]!.split(",").map((p) => {
          const [type, name] = p.trim().split(" ");
          return { type: type as Type, name: name! };
        }),
        body: [],
        firstLine: ln,
      };
      methods[cur.name] = cur;
    } else if (cur && l.startsWith("    ") && l.trim()) {
      (cur as Method).body.push(parseStmt(l, ln, true));
    } else if (l === "}") cur = null;
  });
  return methods;
}

export function parseProgram(src: string): string[] {
  const lines = src.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("//"));
  if (lines.length === 0) throw new InputError("Write at least one statement.");
  if (lines.length > 30) throw new InputError("Please keep the program under 30 lines.");
  return lines;
}

// ---------- Interpreter ----------
interface RFrame {
  method: string;
  vars: { name: string; type: Type; value: Value }[];
}
interface RObj {
  id: number;
  type: "Book" | "String" | "String[]";
  fields: Record<string, Value>;
  text?: string;
  literal?: boolean;
}

export function run(userLines: string[]): TraceStep<MemState>[] {
  const text = programText(userLines);
  const libOffset = userLines.length + 4; // "main {", user lines, "}", blank → library starts here (1-based)
  const LIB = parseLibrary(libOffset);
  const ctorLine = libOffset + LIBRARY.split("\n").findIndex((l) => l.startsWith("    Book(String title"));
  const main: Stmt[] = userLines.map((l, i) => parseStmt(l, i + 2));

  const frames: RFrame[] = [];
  const heap: RObj[] = [];
  const interned = new Map<string, number>();
  const output: string[] = [];
  let nextId = 1;
  let line: number | null = 1;
  let exception: string | null = null;
  let changed = new Set<string>();
  let newObj: number | null = null;
  // A reference that's been produced but not stored yet (a constructor's or method's result, on the caller's
  // operand stack) is still reachable: the next instruction will use it.
  let inFlight: number | null = null;

  const typeName = (o: RObj) => (o.type === "String[]" ? "String[] (length 0)" : o.type);
  const reachable = (): Set<number> => {
    const seen = new Set<number>();
    const visit = (id: number | null) => {
      if (id == null || seen.has(id)) return;
      seen.add(id);
      const o = heap.find((x) => x.id === id)!;
      for (const v of Object.values(o.fields)) if (v.k === "ref") visit(v.id);
    };
    for (const f of frames) for (const v of f.vars) if (v.value.k === "ref") visit(v.value.id);
    for (const id of interned.values()) visit(id);
    visit(inFlight);
    return seen;
  };
  const slot = (name: string, type: string, v: Value, key: string): Slot =>
    v.k === "ref" ? { name, type, ref: v.id == null ? null : String(v.id), changed: changed.has(key) } : { name, type, value: String(v.v), changed: changed.has(key) };
  const snapshot = (): MemState => {
    const live = reachable();
    return {
      frames: frames.map((f, i) => ({ method: f.method, current: i === frames.length - 1, slots: f.vars.map((v) => slot(v.name, v.type, v.value, `${i}:${v.name}`)) })),
      heap: heap.map((o) => ({
        id: String(o.id),
        type: typeName(o),
        isNew: o.id === newObj,
        unreachable: !live.has(o.id),
        note: o.type === "String" ? `"${o.text}"${o.literal ? " (string literal, shared)" : ""}` : undefined,
        fields: o.type === "Book" ? Object.entries(o.fields).map(([n, v]) => slot(n, n === "title" ? "String" : "int", v, `obj${o.id}:${n}`)) : undefined,
      })),
      output: [...output],
      line,
      exception,
    };
  };
  const tr = new Tracer<MemState>(() => clone(snapshot()), 500);
  const emit = (label: string, narration: string, ln: number | null, fidelity?: "model" | "spec" | "impl") => {
    line = ln;
    tr.emit(label, narration, { codeLines: ln ? [ln] : [], fidelity });
    changed = new Set();
    newObj = null;
  };
  const top = () => frames[frames.length - 1]!;
  const find = (name: string, ln: number) => {
    const v = top().vars.find((x) => x.name === name);
    if (!v) throw new InputError(`Line ${ln}: "${name}" isn't a variable in ${top().method.split("(")[0]} (Java would say: cannot find symbol).`);
    return v;
  };
  const obj = (id: number) => heap.find((o) => o.id === id)!;
  const describe = (v: Value): string => (v.k === "ref" ? (v.id == null ? "null" : `a reference to #${v.id}`) : String(v.v));
  const exprText = (e: Expr): string => {
    switch (e.e) {
      case "int": return String(e.v);
      case "str": return JSON.stringify(e.v);
      case "null": return "null";
      case "var": return e.name;
      case "field": return `${exprText(e.obj)}.${e.field}`;
      case "bin": return `${exprText(e.l)} ${e.op} ${exprText(e.r)}`;
      case "new": return `new Book(${exprText(e.title)}, ${exprText(e.pages)})`;
      case "call": return `${e.name}(${e.args.map(exprText).join(", ")})`;
    }
  };
  class NPE extends Error {}

  function literal(textValue: string): number {
    const known = interned.get(textValue);
    if (known != null) return known;
    const id = nextId++;
    heap.push({ id, type: "String", fields: {}, text: textValue, literal: true });
    interned.set(textValue, id);
    newObj = id;
    return id;
  }

  function evalExpr(e: Expr, ln: number): Value {
    switch (e.e) {
      case "int":
        return { k: "int", v: e.v };
      case "str":
        return { k: "ref", id: literal(e.v) };
      case "null":
        return { k: "ref", id: null };
      case "var":
        return find(e.name, ln).value;
      case "field": {
        const target = evalExpr(e.obj, ln);
        if (target.k !== "ref") throw new InputError(`Line ${ln}: only a Book has fields.`);
        if (target.id == null) throw new NPE(`Cannot read field "${e.field}" because "${exprText(e.obj)}" is null`);
        const o = obj(target.id);
        if (o.type !== "Book") throw new InputError(`Line ${ln}: only a Book has the field ${e.field}.`);
        return o.fields[e.field]!;
      }
      case "bin": {
        const l = evalExpr(e.l, ln), r = evalExpr(e.r, ln);
        if (e.op === "==") {
          if (l.k !== r.k) throw new InputError(`Line ${ln}: can't compare an int with a reference.`);
          return { k: "bool", v: l.k === "ref" ? l.id === (r as typeof l).id : (l as { v: number }).v === (r as { v: number }).v };
        }
        if (l.k !== "int" || r.k !== "int") throw new InputError(`Line ${ln}: + and - work on ints here (string concatenation isn't supported in this simulator).`);
        return { k: "int", v: (e.op === "+" ? l.v + r.v : l.v - r.v) | 0 };
      }
      case "new":
        return construct(e, ln);
      case "call":
        return call(e, ln);
    }
  }

  function construct(e: Expr & { e: "new" }, ln: number): Value {
    const title = evalExpr(e.title, ln);
    const pages = evalExpr(e.pages, ln);
    if (title.k !== "ref" || pages.k !== "int") throw new InputError(`Line ${ln}: new Book needs (String title, int pages).`);
    const id = nextId++;
    heap.push({ id, type: "Book", fields: { title: { k: "ref", id: null }, pages: { k: "int", v: 0 } } });
    newObj = id;
    frames.push({ method: "Book(String title, int pages)", vars: [{ name: "this", type: "Book", value: { k: "ref", id } }, { name: "title", type: "String", value: title }, { name: "pages", type: "int", value: pages }] });
    emit(`new Book(...) → #${id}`, `new allocates a Book (#${id}) on the heap with default field values (title = null, pages = 0), then calls the constructor, which gets its own frame with this, title and pages.`, ln);
    const o = obj(id);
    o.fields.title = title;
    o.fields.pages = pages;
    changed.add(`obj${id}:title`).add(`obj${id}:pages`);
    emit(`constructor fills #${id}`, `this.title = title; this.pages = pages; copy the parameter values into the object's fields: ${describe(title)} and ${pages.k === "int" ? pages.v : ""}.`, ctorLine + 1);
    frames.pop();
    inFlight = id;
    emit(`constructor returns`, `The constructor's frame is popped (its variables are gone). The object #${id} stays on the heap, and the expression's value is a reference to it.`, ln);
    inFlight = null;
    return { k: "ref", id };
  }

  function call(e: Expr & { e: "call" }, ln: number): Value {
    const m = LIB[e.name];
    if (!m) throw new InputError(`Line ${ln}: there's no method ${e.name}(). Available: addPages(book, extra), replace(book), bump(n), copyOf(book).`);
    if (m.params.length !== e.args.length) throw new InputError(`Line ${ln}: ${e.name} takes ${m.params.length} argument(s).`);
    const args = e.args.map((a) => evalExpr(a, ln));
    frames.push({ method: `${m.name}(${m.params.map((p) => `${p.type} ${p.name}`).join(", ")})`, vars: m.params.map((p, i) => ({ name: p.name, type: p.type, value: args[i]! })) });
    m.params.forEach((p) => changed.add(`${frames.length - 1}:${p.name}`));
    emit(`call ${m.name}(...)`, `Calling ${m.name} pushes a new frame. Its parameters are new variables holding COPIES of the argument values: ${m.params.map((p, i) => `${p.name} = ${describe(args[i]!)}`).join(", ")}.`, m.firstLine);
    let result: Value = { k: "int", v: 0 };
    for (const st of m.body) {
      if (st.s === "return") {
        result = evalExpr(st.value, st.line);
        inFlight = result.k === "ref" ? result.id : null;
        emit(`return ${describe(result)}`, `return hands ${describe(result)} back to the caller. Only the VALUE travels back; the frame and its variables are about to disappear.`, st.line);
        break;
      }
      exec(st);
    }
    frames.pop();
    inFlight = result.k === "ref" ? result.id : null;
    emit(`${m.name} returns`, `${m.name}'s frame is popped: its parameters and local variables no longer exist. Any object that was only referenced from that frame is now unreachable${inFlight != null ? `, except the returned #${inFlight}, which is now on the caller's operand stack` : ""}.`, ln);
    inFlight = null;
    return result;
  }

  function assignTo(v: { name: string; type: Type; value: Value }, value: Value, ln: number) {
    if ((v.type === "int") !== (value.k === "int")) throw new InputError(`Line ${ln}: type mismatch: ${v.name} is ${v.type}.`);
    v.value = value;
    changed.add(`${frames.length - 1}:${v.name}`);
  }

  function exec(st: Stmt) {
    const ln = st.line;
    switch (st.s) {
      case "decl": {
        if (top().vars.some((v) => v.name === st.name)) throw new InputError(`Line ${ln}: ${st.name} is already declared.`);
        const value = evalExpr(st.init, ln);
        if ((st.type === "int") !== (value.k === "int")) throw new InputError(`Line ${ln}: can't store ${value.k === "int" ? "an int" : "a reference"} in ${st.type} ${st.name}.`);
        top().vars.push({ name: st.name, type: st.type, value });
        changed.add(`${frames.length - 1}:${st.name}`);
        emit(
          `${st.type} ${st.name} = …`,
          value.k !== "ref"
            ? `${st.name} is a primitive ${st.type}, so the value ${value.v} is stored directly in the frame's slot.`
            : value.id == null
              ? `${st.name} is a reference variable holding null: it points to no object.`
              : `${st.name} gets a copy of a reference to #${value.id}. The object itself isn't copied.`,
          ln,
        );
        break;
      }
      case "assign": {
        const v = find(st.name, ln);
        const value = evalExpr(st.value, ln);
        assignTo(v, value, ln);
        emit(`${st.name} = …`, `${st.name} now holds ${describe(value)}. Assignment copies a value into THIS variable only; other variables (and other frames) are untouched.`, ln);
        break;
      }
      case "setField": {
        const target = find(st.obj, ln).value;
        if (target.k !== "ref") throw new InputError(`Line ${ln}: ${st.obj} isn't a Book.`);
        const value = evalExpr(st.value, ln);
        if (target.id == null) throw new NPE(`Cannot assign field "${st.field}" because "${st.obj}" is null`);
        obj(target.id).fields[st.field] = value;
        changed.add(`obj${target.id}:${st.field}`);
        emit(`${st.obj}.${st.field} = …`, `Follow the reference in ${st.obj} to object #${target.id} and change its ${st.field} field. Every variable referring to #${target.id} sees this change, because there's only one object.`, ln);
        break;
      }
      case "call":
        evalExpr(st.call, ln);
        break;
      case "print": {
        const v = evalExpr(st.value, ln);
        if (v.k === "ref" && v.id != null && obj(v.id).type === "Book") throw new InputError(`Line ${ln}: printing a Book would print its default toString(), like Book@1b6d3586. Print a field instead, e.g. ${exprText(st.value)}.title.`);
        const out = v.k === "ref" ? (v.id == null ? "null" : obj(v.id).text!) : String(v.v);
        output.push(out);
        emit(`println → ${out}`, `System.out.println prints ${out}.`, ln);
        break;
      }
      case "return":
        throw new InputError("return is only allowed inside a method.");
    }
  }

  const args = nextId++;
  heap.push({ id: args, type: "String[]", fields: {} });
  frames.push({ method: "main(String[] args)", vars: [{ name: "args", type: "String[]", value: { k: "ref", id: args } }] });
  emit("main(String[] args)", "The JVM calls main and pushes its frame. Its parameter args refers to an empty String[] array on the heap.", 1);
  try {
    for (const st of main) exec(st);
    frames.pop();
    emit("main returns", "main finishes, its frame is popped, and the program ends. With no frames left, only the string literals, which the loaded class still refers to, stay reachable.", userLines.length + 2);
  } catch (e) {
    if (!(e instanceof NPE)) throw e;
    exception = "NullPointerException";
    output.push("NullPointerException");
    emit("NullPointerException", `The variable holds null: it points to no object, so there's no field to read or write. The JVM throws NullPointerException (JDK 14+ adds a helpful message such as: ${e.message}). Nothing catches it, so the frames unwind and the thread dies.`, line, "spec");
  }
  return tr.steps;
}

export const PRESETS = [
  {
    name: "The lesson's program (StackVsHeap)",
    src: `int count = 2;\nBook first = new Book("Dune", 412);\nBook second = first;\nsecond.pages = 500;\nSystem.out.println(first.pages);\naddPages(first, 10);\nSystem.out.println(first.pages);\nreplace(first);\nSystem.out.println(first.title);\nbump(count);\nSystem.out.println(count);`,
  },
  {
    name: "A real copy vs an alias",
    src: `Book original = new Book("Dune", 412);\nBook alias = original;\nBook copy = copyOf(original);\ncopy.pages = 1;\nalias.pages = 2;\nSystem.out.println(original.pages);\nSystem.out.println(copy.pages);`,
  },
  {
    name: "Making garbage",
    src: `Book a = new Book("Dune", 412);\nBook b = new Book("Emma", 474);\na = b;\nb = null;\nSystem.out.println(a.title);`,
  },
  {
    name: "Same string literal, same object",
    src: `Book x = new Book("Dune", 412);\nBook y = new Book("Dune", 500);\nSystem.out.println(x == y);\nSystem.out.println(x.title == y.title);`,
  },
  {
    name: "NullPointerException",
    src: `Book b = new Book("Dune", 412);\nb = null;\nSystem.out.println(b.pages);`,
  },
  {
    name: "Reachable only through a path",
    src: `Book kept = copyOf(new Book("Dune", 412));\nBook alias = kept;\nkept = null;\nSystem.out.println(alias.title);\nalias = null;`,
  },
];
