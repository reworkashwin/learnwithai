/**
 * Class loading pipeline: loading (with loader delegation) → linking (verify, prepare) → initialization.
 *
 * The program is the fixture examples/_fixtures/classloading/PipelineFixture.java. For every operation the
 * simulation emits log lines in the same (normalized) format as a real HotSpot run with
 *   -Xlog:class+load=info,class+init=debug
 * and classloading.test.ts checks that the whole log matches the real JDK 21 run, line by line.
 */
import { InputError, Tracer, clone, type SimulationMeta, type TraceStep } from "./types";

export type LoaderName = "bootstrap" | "platform" | "app";
export type Phase = "not loaded" | "loaded" | "linked" | "initializing" | "initialized";

interface FieldDef {
  name: string;
  type: "int";
  value: number;
  /** Compile-time constant: has a ConstantValue attribute, and javac inlines its uses. */
  constant?: boolean;
  line?: number;
}
interface ClassDef {
  binary: string; // binary name, as HotSpot logs it
  short: string;
  superName?: string; // binary name; java.lang.Object (already loaded) when absent
  loader: LoaderName;
  source: string; // where the bytes come from, as HotSpot logs it
  module?: string; // named module (platform classes)
  fields: FieldDef[];
  /** Static initializer prints this line (the fixture's static blocks), or no <clinit> at all. */
  clinitPrint?: string;
  /** A JDK class with its own <clinit> (not modeled field by field): what the real log shows it doing. */
  jdkClinit?: string;
  /** Static methods; each may increment one static field (Book.reprint() does printed++). */
  methods?: string[];
  increments?: Record<string, string>;
  line?: number;
}

const P = "PipelineFixture$";
const CP = "file:<classes>/";
const UNIVERSE: ClassDef[] = [
  {
    binary: P + "Book", short: "Book", loader: "app", source: CP, line: 7, methods: ["reprint"], increments: { reprint: "printed" },
    fields: [{ name: "MAX_PAGES", type: "int", value: 5000, constant: true, line: 8 }, { name: "printed", type: "int", value: 7, line: 9 }],
    clinitPrint: "   Book.<clinit>",
  },
  { binary: P + "Furniture", short: "Furniture", loader: "app", source: CP, line: 13, fields: [{ name: "made", type: "int", value: 1, line: 13 }], clinitPrint: "   Furniture.<clinit>" },
  { binary: P + "Shelf", short: "Shelf", superName: P + "Furniture", loader: "app", source: CP, line: 14, fields: [{ name: "shelves", type: "int", value: 2, line: 14 }], clinitPrint: "   Shelf.<clinit>" },
  { binary: P + "Comic", short: "Comic", loader: "app", source: CP, line: 15, fields: [{ name: "stock", type: "int", value: 3, line: 15 }], clinitPrint: "   Comic.<clinit>" },
  { binary: P + "Manga", short: "Manga", superName: P + "Comic", loader: "app", source: CP, line: 16, fields: [], clinitPrint: "   Manga.<clinit>" },
  { binary: P + "Magazine", short: "Magazine", loader: "app", source: CP, line: 17, fields: [], clinitPrint: "   Magazine.<clinit>" },
  // java.sql.Date extends java.util.Date. The real log loads (and initializes) java.util.Date first.
  {
    binary: "java.util.Date", short: "java.util.Date", loader: "bootstrap", source: "shared objects file", module: "java.base", fields: [],
    jdkClinit: "the real log shows it loading sun.util.calendar classes while it runs",
  },
  { binary: "java.sql.Date", short: "java.sql.Date", superName: "java.util.Date", loader: "platform", source: "jrt:/java.sql", module: "java.sql", fields: [] },
];

export interface ClassState {
  binary: string;
  short: string;
  superShort?: string;
  loader: LoaderName;
  phase: Phase;
  source: string;
  /** Static fields: undefined = no storage yet (not prepared). */
  fields: { name: string; value?: number; constant?: boolean }[];
  hasClinit: boolean;
}

export interface LoadingState {
  classes: ClassState[];
  /** The loader(s) currently involved, for highlighting the hierarchy. */
  active: LoaderName[];
  /** A short "who asked whom" line for the delegation diagram. */
  delegation?: string;
  op?: string;
  log: string[];
}

export const meta: SimulationMeta = {
  id: "class-loading-pipeline",
  title: "Class loading: load, link, initialize",
  fidelity: "impl",
  implLabel: "OpenJDK 21",
  fidelityNote:
    "Follows the JVMS rules for when classes are loaded, linked and initialized. The order of events is HotSpot's: the log is tested line by line against a real JDK 21 run with -Xlog:class+load,class+init, covering the program's own classes plus java.sql.Date and its superclass java.util.Date, with HotSpot's counters and addresses removed. Preparation has no log line in HotSpot; it is shown where the JVMS places it.",
  verifiedAgainst: "examples/_fixtures/classloading/PipelineFixture.java on JDK 21.0.11",
};

export const PRESETS: { name: string; ops: string }[] = [
  {
    name: "Everything in the fixture, in order",
    ops: ["Book.class", "new Book[3]", "Book.MAX_PAGES", "Book.printed", "Book.reprint()", "new Shelf()", "Manga.stock", "forName Magazine noinit", "forName Magazine", "new java.sql.Date(0)"].join("\n"),
  },
  { name: "Loading is not initialization", ops: ["Book.class", "new Book[3]", "Book.MAX_PAGES", "Book.printed"].join("\n") },
  { name: "A subclass: the superclass goes first", ops: "new Shelf()" },
  { name: "Static field declared in a superclass", ops: "Manga.stock" },
  { name: "Class.forName with and without initialization", ops: ["forName Magazine noinit", "forName Magazine"].join("\n") },
  { name: "A JDK class from the platform loader", ops: "new java.sql.Date(0)" },
];

/** Line in PipelineFixture.java where each operation of the fixture is performed. */
const FIXTURE_LINES: Record<string, number> = {
  "Book.class": 22, "new Book[3]": 23, "Book.MAX_PAGES": 24, "Book.printed": 25, "Book.reprint()": 26,
  "new Shelf()": 27, "Manga.stock": 28, "forName Magazine noinit": 29, "forName Magazine": 30, "new java.sql.Date(0)": 31,
};

type Op =
  | { kind: "literal"; cls: ClassDef }
  | { kind: "array"; cls: ClassDef }
  | { kind: "new"; cls: ClassDef }
  | { kind: "field"; cls: ClassDef; field: FieldDef; owner: ClassDef }
  | { kind: "method"; cls: ClassDef; method: string }
  | { kind: "forName"; cls: ClassDef; init: boolean };

const byShort = (s: string) => UNIVERSE.find((c) => c.short === s || c.binary === s || c.short === s.replace(/^PipelineFixture\$/, ""));
const byBinary = (b: string) => UNIVERSE.find((c) => c.binary === b)!;
const CLASS_NAMES = UNIVERSE.map((c) => c.short).join(", ");

function findField(cls: ClassDef, name: string): { field: FieldDef; owner: ClassDef } | undefined {
  for (let c: ClassDef | undefined = cls; c; c = c.superName ? byBinary(c.superName) : undefined) {
    const f = c.fields.find((x) => x.name === name);
    if (f) return { field: f, owner: c };
  }
  return undefined;
}

export function parseOps(src: string): { text: string; op: Op }[] {
  const out: { text: string; op: Op }[] = [];
  const lines = src.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("//"));
  for (const text of lines) {
    const need = (name: string) => {
      const c = byShort(name);
      if (!c) throw new InputError(`"${text}": unknown class ${name}. Classes in this program: ${CLASS_NAMES}.`);
      return c;
    };
    let m: RegExpMatchArray | null;
    if ((m = text.match(/^([\w.$]+)\.class$/))) out.push({ text, op: { kind: "literal", cls: need(m[1]!) } });
    else if ((m = text.match(/^new ([\w.$]+)\[\d+\]$/))) out.push({ text, op: { kind: "array", cls: need(m[1]!) } });
    else if ((m = text.match(/^new ([\w.$]+)\(\w*\)$/))) out.push({ text, op: { kind: "new", cls: need(m[1]!) } });
    else if ((m = text.match(/^forName ([\w.$]+)( noinit)?$/))) out.push({ text, op: { kind: "forName", cls: need(m[1]!), init: !m[2] } });
    else if ((m = text.match(/^(\w+)\.(\w+)\(\)$/))) {
      const cls = need(m[1]!);
      if (!cls.methods?.includes(m[2]!)) throw new InputError(`"${text}": ${cls.short} has no static method ${m[2]}(). Try Book.reprint().`);
      out.push({ text, op: { kind: "method", cls, method: m[2]! } });
    } else if ((m = text.match(/^(\w+)\.(\w+)$/))) {
      const cls = need(m[1]!);
      const f = findField(cls, m[2]!);
      if (!f) throw new InputError(`"${text}": ${cls.short} has no static field ${m[2]}.`);
      out.push({ text, op: { kind: "field", cls, ...f } });
    } else
      throw new InputError(`Can't read "${text}". Use: Book.class · new Book[3] · new Shelf() · Book.printed · Book.reprint() · forName Magazine [noinit] · new java.sql.Date(0)`);
  }
  if (out.length > 30) throw new InputError("Use at most 30 operations.");
  return out;
}

/** Normalizes a real HotSpot log line to the simulation's format (drops counters and addresses). */
export function normalizeRealLog(line: string): string | null {
  const init = line.match(/^\d+ Initializing '([^']+)'(\(no method\))?/);
  if (init) return `Initializing ${init[1]!.replace(/\//g, ".")}${init[2] ? " (no <clinit>)" : ""}`;
  return line;
}

export function run(ops: { text: string; op: Op }[]): TraceStep<LoadingState>[] {
  const classes: ClassState[] = UNIVERSE.map((c) => ({
    binary: c.binary,
    short: c.short,
    superShort: c.superName ? byBinary(c.superName).short : undefined,
    loader: c.loader,
    phase: "not loaded",
    source: c.source,
    fields: c.fields.map((f) => ({ name: f.name, constant: f.constant })),
    hasClinit: Boolean(c.clinitPrint || c.jdkClinit) || c.fields.some((f) => !f.constant),
  }));
  const st: LoadingState = { classes, active: [], log: [] };
  const t = new Tracer<LoadingState>(() => clone(st));
  const S = (c: ClassDef) => st.classes.find((x) => x.binary === c.binary)!;
  let line: number | undefined;
  const lines = (extra?: number) => [line, extra].filter((n): n is number => n !== undefined);

  function load(c: ClassDef, why: string) {
    const s = S(c);
    if (s.phase !== "not loaded") return;
    if (c.loader === "app") {
      st.active = ["app", "platform", "bootstrap"];
      st.delegation = `app → platform → bootstrap: nobody has ${c.short} yet`;
      t.emit(`Load ${c.short}: ask the parents`, `${why} The application class loader asks its parents (platform, then bootstrap) for ${c.binary}, and neither has it.`, {
        codeLines: lines(), focus: ["loader-platform", "loader-bootstrap"], fidelity: "impl",
        detail: `${c.short} isn't loaded yet, and its package is not in any named module, so the application loader uses parent-first delegation: it asks the platform loader, which asks the bootstrap loader, and neither finds it among the JDK's modules. OpenJDK 21: BuiltinClassLoader.loadClassOrNull checks the parent first for a package in no named module, then its own class path. That is the classic parent-first delegation of ClassLoader.loadClass.`,
      });
      st.active = ["app"];
      st.delegation = `app finds ${c.binary.replace(/\./g, "/")}.class on the class path`;
      t.emit(`Load ${c.short}: found on the class path`, `Back in the application loader: it finds ${c.binary}.class in the class-path directory and reads its bytes. It is the defining loader of ${c.short}.`, { codeLines: lines(), focus: ["loader-app"] });
    } else if (c.loader === "bootstrap") {
      st.active = ["platform", "bootstrap"];
      st.delegation = `platform → bootstrap (package java.util belongs to module ${c.module})`;
      t.emit(`Load ${c.short}: ask the right loader`, `${why} The platform loader sees that package java.util belongs to ${c.module}, which is defined to the bootstrap loader, so it hands the request straight there.`, {
        codeLines: lines(), focus: ["loader-bootstrap"], fidelity: "impl",
        detail: "OpenJDK 21: a superclass is resolved through the subclass's defining loader (here the platform loader, which defines java.sql.Date). Its BuiltinClassLoader.loadClassOrNull finds the package's module and delegates to the bootstrap loader, which maps the class, already parsed, from the CDS archive (\"source: shared objects file\").",
      });
    } else {
      st.active = ["app", "platform"];
      st.delegation = `app → platform (package java.sql belongs to module ${c.module})`;
      t.emit(`Load ${c.short}: ask the right loader`, `${why} The application loader sees that package java.sql belongs to the named module ${c.module}, which is defined to the platform loader, so it hands the request straight to the platform loader.`, {
        codeLines: lines(), focus: ["loader-platform"], fidelity: "impl",
        detail: "OpenJDK 21: BuiltinClassLoader.loadClassOrNull first looks up the module that contains the package (findLoadedModule) and delegates to that module's loader.",
      });
    }
    if (c.superName) {
      const sup = byBinary(c.superName);
      if (S(sup).phase === "not loaded") {
        t.emit(`${c.short} needs its superclass`, `While creating ${c.short} from its bytes, the JVM reads "extends ${sup.short}". A class can't be created before its superclass exists, so ${sup.short} is loaded first (JVMS §5.3.5).`, { codeLines: lines(sup.line), focus: [`class-${sup.short}`], fidelity: "spec" });
        load(sup, `Loading ${sup.short} because ${c.short} extends it.`);
      }
    }
    s.phase = "loaded";
    st.active = [c.loader];
    st.delegation = undefined;
    st.log.push(`${c.binary} source: ${c.source}`);
    t.emit(`${c.short} is loaded`, `The ${c.loader} loader defines ${c.short}: the JVM creates its internal representation and a java.lang.Class object. It is LOADED, not linked or initialized: no code of ${c.short} has run, and in the JVMS's terms its static fields aren't created until preparation.`, {
      codeLines: lines(c.line), focus: [`class-${c.short}`], fidelity: "spec",
      detail: `HotSpot logs "${c.binary} source: ${c.source}". HotSpot actually allocates the static fields together with the Class object, zeroed, except ConstantValue constants such as MAX_PAGES, which HotSpot stores right away (javaClasses.cpp initialize_mirror_fields). The cards show the JVMS timing (JVMS §5.5 step 6). No Java code can tell the difference. Class metadata goes to Metaspace (HotSpot).`,
    });
  }

  function link(c: ClassDef) {
    const s = S(c);
    if (s.phase !== "loaded") return;
    if (c.superName) link(byBinary(c.superName));
    st.active = [];
    if (c.loader === "bootstrap") {
      t.emit(`Verify ${c.short}: skipped`, `Linking ${c.short}, step 1: HotSpot doesn't verify classes defined by the bootstrap loader by default, so there is no verification log line for ${c.short}.`, {
        codeLines: lines(), focus: [`class-${c.short}`], fidelity: "impl",
        detail: "HotSpot 21 flags: BytecodeVerificationLocal = false (bootstrap classes are trusted) and BytecodeVerificationRemote = true (all other loaders). The JVMS asks for verification; skipping it for the JDK's own core classes is HotSpot's choice.",
      });
    } else {
      st.log.push(`Start class verification for: ${c.binary}`, `End class verification for: ${c.binary}`);
      t.emit(`Verify ${c.short}`, `Linking ${c.short}, step 1: verification. The verifier type-checks every method's bytecode (using the StackMapTable) so no instruction can misuse a value or the stack. Only then may ${c.short}'s code run.`, {
        codeLines: lines(c.line), focus: [`class-${c.short}`], fidelity: "spec",
        detail: "JVMS §4.10 and §5.4.1. HotSpot logs the start and end of verification for each class.",
      });
    }
    for (const f of s.fields) f.value = 0;
    s.phase = "linked";
    t.emit(`Prepare ${c.short}`, c.jdkClinit
      ? `Linking ${c.short}, step 2: preparation. Its static fields (JDK-private, not listed here) get their default values.`
      : s.fields.length
      ? `Linking ${c.short}, step 2: preparation. Storage for its static fields is created and set to default values (${s.fields.map((f) => `${f.name} = 0`).join(", ")}). No Java code runs yet, so the values you wrote in the source are not there.`
      : `Linking ${c.short}, step 2: preparation. ${c.short} has no static fields of its own, so there is nothing to set to default values.`, {
      codeLines: lines(), focus: [`class-${c.short}`], fidelity: "spec",
      detail: "JVMS §5.4.2. HotSpot doesn't log preparation; its static storage is created, zeroed, together with the Class object, except ConstantValue constants such as MAX_PAGES, which HotSpot stores right away (javaClasses.cpp initialize_mirror_fields). The cards show the JVMS timing (JVMS §5.5 step 6). Symbolic references are resolved later, when an instruction first uses them.",
    });
  }

  function initialize(c: ClassDef, why: string) {
    const s = S(c);
    if (s.phase === "initialized") {
      t.emit(`${c.short} is already initialized`, `${why} ${c.short} is already initialized, so nothing happens: initialization runs at most once per class.`, { codeLines: lines(), focus: [`class-${c.short}`], fidelity: "spec" });
      return;
    }
    load(c, why);
    link(c);
    if (c.superName) {
      const sup = byBinary(c.superName);
      if (S(sup).phase !== "initialized") {
        t.emit(`Superclass ${sup.short} first`, `Before ${c.short} is initialized, its superclass must be (JLS §12.4.2, JVMS §5.5 step 7).`, { codeLines: lines(sup.line), focus: [`class-${sup.short}`], fidelity: "spec" });
        initialize(sup, `Initializing ${sup.short} because ${c.short} extends it.`);
      }
    }
    s.phase = "initializing";
    st.log.push(`Initializing ${c.binary}${s.hasClinit ? "" : " (no <clinit>)"}`);
    if (!s.hasClinit) {
      s.phase = "initialized";
      t.emit(`Initialize ${c.short}`, `${why} ${c.short} is initialized. It has no static initializer (no <clinit> method), so there is nothing to run.`, { codeLines: lines(), focus: [`class-${c.short}`], fidelity: "spec" });
      return;
    }
    for (const f of c.fields.filter((f) => f.constant)) S(c).fields.find((x) => x.name === f.name)!.value = f.value;
    const constants = c.fields.filter((f) => f.constant);
    t.emit(`Initialize ${c.short}: start`, `${why} The JVM marks ${c.short} "being initialized" by this thread${constants.length ? ` and first sets its constant fields from their ConstantValue attributes (${constants.map((f) => `${f.name} = ${f.value}`).join(", ")})` : ""}. Then it runs <clinit>, the static initializer javac built from the field initializers and static blocks, top to bottom.`, {
      codeLines: lines(c.line), focus: [`class-${c.short}`], fidelity: "spec", detail: "JVMS §5.5 steps 6 and 9.",
    });
    for (const f of c.fields.filter((f) => !f.constant)) {
      S(c).fields.find((x) => x.name === f.name)!.value = f.value;
      t.emit(`${c.short}.${f.name} = ${f.value}`, `<clinit> assigns ${f.name} = ${f.value}. Only now does the field hold the value written in the source.`, { codeLines: lines(f.line), focus: [`class-${c.short}`] });
    }
    if (c.clinitPrint) st.log.push(c.clinitPrint);
    s.phase = "initialized";
    const ran = c.clinitPrint ? `${c.short}'s static block runs (it prints "${c.clinitPrint.trim()}")` : `${c.short}'s <clinit> runs (${c.jdkClinit})`;
    t.emit(`${c.short} is initialized`, `${ran}, <clinit> returns and ${c.short} is marked INITIALIZED. Its static fields and methods may now be used.`, { codeLines: lines(c.line), focus: [`class-${c.short}`] });
  }

  t.emit("Before the operations", "main is running. PipelineFixture itself is loaded and initialized. None of its nested classes has been loaded yet: the JVM loads classes only when they are needed.", {});

  for (const { text, op } of ops) {
    line = FIXTURE_LINES[text];
    st.op = text;
    st.active = [];
    st.log.push(`== ${text}`);
    switch (op.kind) {
      case "literal":
        t.emit(text, `${text} needs the Class object for ${op.cls.short}, so ${op.cls.short} must be loaded. A class literal does not initialize the class (JLS §12.4.1).`, { codeLines: lines(), fidelity: "spec" });
        if (S(op.cls).phase === "not loaded") load(op.cls, `Loading ${op.cls.short} for the class literal.`);
        else t.emit(`${op.cls.short} already loaded`, `${op.cls.short} is already loaded, so the same Class object is returned.`, { codeLines: lines() });
        break;
      case "array":
        t.emit(text, `Creating an array of ${op.cls.short} needs the array class ${op.cls.short}[], which needs the element class ${op.cls.short} to be loaded. Creating an array does not initialize ${op.cls.short}: no ${op.cls.short} object is created (JLS §12.4.1).`, { codeLines: lines(), fidelity: "spec" });
        if (S(op.cls).phase === "not loaded") load(op.cls, `Loading ${op.cls.short} as the array's element type.`);
        else t.emit(`${op.cls.short} already loaded`, `${op.cls.short} is already loaded. HotSpot creates the array class ${op.cls.short}[] (array classes aren't loaded from a file, and the class+load log doesn't show them). ${op.cls.short} stays uninitialized.`, { codeLines: lines(), fidelity: "impl" });
        break;
      case "field":
        if (op.field.constant) {
          t.emit(text, `${op.owner.short}.${op.field.name} is a compile-time constant. javac copied the value ${op.field.value} straight into main's bytecode (sipush ${op.field.value}), so at run time nothing refers to ${op.owner.short} at all: no loading, no initialization.`, { codeLines: lines(op.field.line), fidelity: "spec", detail: "JLS §13.1 and §12.4.1: a reference to a constant variable is not a use of the class." });
        } else {
          t.emit(text, `Reading the static field ${op.field.name} (getstatic) is a use of a static field: the class that declares it must be initialized first (JLS §12.4.1).${op.owner !== op.cls ? ` The field is written as ${op.cls.short}.${op.field.name}, but it is declared in ${op.owner.short}.` : ""}`, { codeLines: lines(op.field.line), fidelity: "spec" });
          if (op.owner !== op.cls) {
            load(op.cls, `Resolving the field reference ${op.cls.short}.${op.field.name}: javac wrote the class ${op.cls.short} into the instruction, so the JVM loads ${op.cls.short} to look the field up.`);
            t.emit(`Field found in ${op.owner.short}`, `Field resolution searches ${op.cls.short}, then its superclass, and finds ${op.field.name} declared in ${op.owner.short} (JVMS §5.4.3.2). Only the declaring class, ${op.owner.short}, is initialized. ${op.cls.short} stays loaded but uninitialized.`, { codeLines: lines(op.field.line), focus: [`class-${op.owner.short}`, `class-${op.cls.short}`], fidelity: "spec" });
          }
          initialize(op.owner, `Initializing ${op.owner.short} for the field access.`);
        }
        break;
      case "method":
        t.emit(text, `Calling a static method (invokestatic) requires the class to be initialized first (JLS §12.4.1).`, { codeLines: lines(), fidelity: "spec" });
        initialize(op.cls, `Initializing ${op.cls.short} for the static call.`);
        {
          const inc = op.cls.increments?.[op.method];
          const f = inc ? S(op.cls).fields.find((x) => x.name === inc) : undefined;
          if (f && f.value !== undefined) {
            f.value += 1;
            t.emit(`${op.method}() runs`, `${op.cls.short}.${op.method}() runs: ${inc}++ makes ${inc} = ${f.value}.`, { codeLines: lines(op.cls.line), focus: [`class-${op.cls.short}`] });
          }
        }
        break;
      case "new":
        t.emit(text, `Creating an instance (the "new" instruction) requires ${op.cls.short} to be initialized first (JLS §12.4.1).`, { codeLines: lines(), fidelity: "spec" });
        initialize(op.cls, `Initializing ${op.cls.short} for "new".`);
        break;
      case "forName":
        if (!op.init) {
          t.emit(text, `Class.forName(name, false, loader) asks the loader for the class but explicitly says "don't initialize".`, { codeLines: lines(), fidelity: "spec" });
          if (S(op.cls).phase === "not loaded") load(op.cls, `Loading ${op.cls.short} for Class.forName.`);
          else t.emit(`${op.cls.short} already loaded`, `${op.cls.short} is already loaded; forName returns its Class object.`, { codeLines: lines() });
        } else {
          t.emit(text, `Class.forName(name) loads the class and initializes it (its "initialize" argument is true), which is how JDBC drivers used to register themselves.`, { codeLines: lines(), fidelity: "spec" });
          initialize(op.cls, `Initializing ${op.cls.short} for Class.forName.`);
        }
        break;
    }
  }
  st.op = undefined;
  st.active = [];
  st.log.push("== end");
  const loaded = st.classes.filter((c) => c.phase !== "not loaded").map((c) => c.short);
  const never = st.classes.filter((c) => c.phase === "not loaded").map((c) => c.short);
  t.emit("Done", `Loaded: ${loaded.join(", ") || "nothing"}.${never.length ? ` Never loaded: ${never.join(", ")}: nothing needed them.` : ""}`, {});
  return t.steps;
}
