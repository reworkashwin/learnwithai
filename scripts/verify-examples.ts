/**
 * Compiles and runs every example under examples/ on a real JDK and writes
 * an output snapshot next to it (Foo.java → Foo.out.json).
 *
 * Lessons may only show output that comes from these snapshots
 * (docs/CONTENT_GUIDELINES.md §4.5).
 *
 * Directives (single-line comments at the top of the file):
 *   // @nondeterministic: <reason>   output varies between runs (shown as "one possible output")
 *   // @jvm-flags: -Xmx64m           extra JVM flags
 *   // @expect-exit: 1               expected non-zero exit (e.g. a StackOverflowError demo)
 *   // @javap                        also compile with `javac -g` and capture `javap -c -l -p` for every class
 *   // @javap: -v -p                 same, with custom javap flags (e.g. -v for the constant pool)
 *   // @deps: spring-context tomcat  put pinned libraries (examples/deps.lock.yaml) on the classpath
 *                                    (also in two-step mode, e.g. with @run-on: 21 when a library must load
 *                                    the example's classes by name, which the in-memory source launcher can't offer)
 *   // @javac-flags: --release 17    compile with javac (baseline JDK) using these flags, then run the class
 *   // @run-on: 17                   compile with the baseline JDK, then run the .class on another installed JDK
 *   // @stdout-filter: <regex>       keep only stdout lines matching the regex (e.g. JVM -Xlog output);
 *                                    shown in the displayed command as `| grep -E '<regex>'`
 *
 * In two-step mode the temporary classes directory is shown as `<classes>` (e.g. in -Xlog "source: file:" lines).
 *
 * JDK selection: $EXAMPLES_JAVA_HOME if set, else JDK 21 (the project baseline) found by /usr/libexec/java_home (macOS),
 * else $JAVA_HOME, else `java` on PATH.
 */
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { bundles, classpathFor } from "./deps";
const bundlesOf = (name: string) => bundles()[name] ?? [];

const ROOT = process.cwd();
const EXAMPLES = path.join(ROOT, "examples");

function findJava(): string {
  if (process.env.EXAMPLES_JAVA_HOME) return path.join(process.env.EXAMPLES_JAVA_HOME, "bin/java");
  for (const v of ["21"]) {
    try {
      const home = execFileSync("/usr/libexec/java_home", ["-v", v], { stdio: ["ignore", "pipe", "ignore"] })
        .toString()
        .trim();
      const java = path.join(home, "bin/java");
      // java_home falls back to another version when the requested one is missing; check it really matches.
      const ver = spawnSync(java, ["-version"], { encoding: "utf8" }).stderr;
      if (new RegExp(`version "${v}[".]`).test(ver)) return java;
    } catch {
      /* not installed */
    }
  }
  if (process.env.JAVA_HOME) return path.join(process.env.JAVA_HOME, "bin/java");
  return "java";
}

const java = findJava();
const props = spawnSync(java, ["-XshowSettings:properties", "-version"], { encoding: "utf8" }).stderr;
const prop = (k: string) => props.match(new RegExp(`${k.replace(".", "\\.")} = (.+)`))?.[1]?.trim() ?? "unknown";
const javaVersion = prop("java.runtime.version");
const javaVendor = prop("java.vendor");
console.log(`Using ${java} (${javaVersion}, ${javaVendor})`);
if (!javaVersion.startsWith("21")) console.warn("  note: the project baseline is Java 21; snapshots will record the version actually used.");

const walk = (dir: string): string[] =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith(".java") ? [path.join(dir, e.name)] : [],
      )
    : [];


function captureJavap(file: string, src: string, directive: (name: string) => string | undefined): Record<string, string> | undefined {
  let javap: Record<string, string> | undefined;
  if (/^\s*\/\/\s*@javap\b/m.test(src)) {
    const bin = path.dirname(java);
    const tool = (name: string) => (bin === "." ? name : path.join(bin, name));
    const out = fs.mkdtempSync(path.join(os.tmpdir(), "bj-javap-"));
    const jflags = directive("javac-flags")?.split(/\s+/).filter(Boolean) ?? [];
    const c = spawnSync(tool("javac"), ["-g", ...jflags, "-d", out, file], { encoding: "utf8" });
    if (c.status !== 0) {
      throw new Error(`javac failed for javap capture\n${c.stderr}`);
    }
    const javapArg = src.match(/^\s*\/\/\s*@javap:\s*(.+)$/m)?.[1]?.trim();
    const javapFlags = javapArg ? javapArg.split(/\s+/) : ["-c", "-l", "-p"];
    javap = {};
    for (const cls of fs.readdirSync(out).filter((f) => f.endsWith(".class")).sort()) {
      const r = spawnSync(tool("javap"), [...javapFlags, path.join(out, cls)], { encoding: "utf8" });
      javap[cls.replace(/\.class$/, "")] = r.stdout
        .replace(/^Classfile .*\n/m, "")
        .replace(/^\s*Last modified .*\n/m, "")
        .replace(/^\s*SHA-256 checksum .*\n/m, "")
        .replace(/^\s*Compiled from .*\n/m, "");
    }
    fs.rmSync(out, { recursive: true, force: true });
  }
  return javap;
}

function applyFilter(stdout: string, filter: string | undefined) {
  if (!filter) return stdout;
  const re = new RegExp(filter);
  return stdout.split("\n").filter((l) => re.test(l)).join("\n") + "\n";
}
const shellQuote = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;

const only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
let failed = 0;
for (const file of walk(EXAMPLES)) {
  const rel = path.relative(EXAMPLES, file);
  if (only.length && !only.some((o) => rel.includes(o))) continue;
  const src = fs.readFileSync(file, "utf8");
  const directive = (name: string) => src.match(new RegExp(`^\\s*//\\s*@${name}:?\\s*(.*)$`, "m"))?.[1]?.trim();
  const flags = directive("jvm-flags")?.split(/\s+/).filter(Boolean) ?? [];
  const expectExit = Number(directive("expect-exit") ?? 0);
  const nondet = directive("nondeterministic");
  const filter = directive("stdout-filter");
  const filterNote = filter ? ` | grep -E ${shellQuote(filter)}` : "";

  const javacFlags = directive("javac-flags")?.split(/\s+/).filter(Boolean);
  const runOn = directive("run-on");
  if (javacFlags || runOn) {
    // Two-step mode: real javac, then real java (possibly a different JDK).
    const bin = path.dirname(java);
    const tool = (name: string) => (bin === "." ? name : path.join(bin, name));
    const out = fs.mkdtempSync(path.join(os.tmpdir(), "bj-x-"));
    // @deps also work here: the pinned jars go on javac's and java's class path (after the compiled classes).
    const depNames = directive("deps")?.split(/\s+/).filter(Boolean) ?? [];
    const depJars = depNames.length ? classpathFor(depNames) : [];
    const depCp = depJars.length ? ["-cp", depJars.join(path.delimiter)] : [];
    const c = spawnSync(tool("javac"), [...(javacFlags ?? []), ...depCp, "-d", out, file], { encoding: "utf8" });
    if (c.status !== 0) {
      failed++;
      console.error(`✗ ${rel}: javac failed\n${c.stderr}`);
      continue;
    }
    let runner = java;
    let runnerVersion = javaVersion;
    if (runOn) {
      const versionOf = (bin: string) =>
        spawnSync(bin, ["-XshowSettings:properties", "-version"], { encoding: "utf8" }).stderr?.match(/java\.runtime\.version = (.+)/)?.[1]?.trim() ?? "";
      const home = spawnSync("/usr/libexec/java_home", ["-v", runOn], { encoding: "utf8" }).stdout?.trim() ?? "";
      runner = path.join(home, "bin/java");
      runnerVersion = home ? versionOf(runner) : "";
      if (!runnerVersion.startsWith(runOn)) {
        // JDKs not registered with java_home (e.g. Homebrew's unversioned `openjdk` keg): look in the Homebrew Cellar.
        const cellar = "/opt/homebrew/Cellar/openjdk";
        const kegs = fs.existsSync(cellar) ? fs.readdirSync(cellar).filter((v) => v === runOn || v.startsWith(`${runOn}.`)).sort().reverse() : [];
        for (const keg of kegs) {
          const bin = path.join(cellar, keg, "libexec/openjdk.jdk/Contents/Home/bin/java");
          if (fs.existsSync(bin) && versionOf(bin).startsWith(runOn)) {
            runner = bin;
            runnerVersion = versionOf(bin);
            break;
          }
        }
      }
      if (!runnerVersion.startsWith(runOn)) throw new Error(`@run-on: ${runOn} but no installed JDK ${runOn} was found (java_home returned ${runnerVersion || "nothing"})`);
    }
    const cls = path.basename(file, ".java");
    const r = spawnSync(runner, [...flags, "-cp", [out, ...depJars].join(path.delimiter), cls], { encoding: "utf8", timeout: 30_000 });
    const real = fs.realpathSync(out);
    const norm = (t: string) => t.split(real + "/").join("<classes>/").split(out + "/").join("<classes>/");
    r.stdout = applyFilter(norm(r.stdout ?? ""), filter);
    r.stderr = norm(r.stderr ?? "");
    fs.rmSync(out, { recursive: true, force: true });
    const code = r.status ?? -1;
    if (code !== expectExit) {
      failed++;
      console.error(`✗ ${rel}: exit ${code} (expected ${expectExit})\n${r.stdout}\n${r.stderr}`);
      continue;
    }
    const snap = {
      file: rel,
      command: `javac ${[...(javacFlags ?? []), ...(depNames.length ? ["-cp", `<${depNames.join(" + ")} jars>`] : []), path.basename(file)].join(" ")}   (JDK ${javaVersion})\n$ java ${[...flags, "-cp", depNames.length ? `<classes>:<${depNames.join(" + ")} jars>` : "<classes>", cls].join(" ")}${filterNote}   (JDK ${runnerVersion})`,
      deps: depNames.length ? depNames.flatMap((d) => bundlesOf(d)) : undefined,
      javaVersion: runOn ? `${runnerVersion} (compiled with ${javaVersion})` : javaVersion,
      javaVendor,
      verifiedAt: new Date().toISOString(),
      exitCode: code,
      stdout: r.stdout,
      stderr: r.stderr,
      nondeterministic: nondet !== undefined,
      nondeterministicReason: nondet || undefined,
      javap: captureJavap(file, src, directive),
    };
    fs.writeFileSync(file.replace(/\.java$/, ".out.json"), JSON.stringify(snap, null, 2) + "\n");
    console.log(`✓ ${rel}`);
    continue;
  }
  const deps = directive("deps")?.split(/\s+/).filter(Boolean) ?? [];
  const cp = deps.length ? ["-cp", classpathFor(deps).join(path.delimiter)] : [];
  // Single-file source-code launcher (JEP 330): compiles in memory and runs.
  const args = [...flags, ...cp, path.basename(file)];
  const res = spawnSync(java, args, { cwd: path.dirname(file), encoding: "utf8", timeout: 30_000 });
  const exitCode = res.status ?? -1;
  const ok = exitCode === expectExit;
  if (!ok) {
    failed++;
    console.error(`✗ ${rel}: exit ${exitCode} (expected ${expectExit})\n--- stdout ---\n${res.stdout}\n--- stderr ---\n${res.stderr}`);
    continue;
  }
  const javap = captureJavap(file, src, directive);
  const snapshot = {
    file: rel,
    command: `java ${[...flags, ...(deps.length ? ["-cp", `<${deps.join(" + ")} jars>`] : []), path.basename(file)].join(" ")}${filterNote}`,
    deps: deps.length ? deps.flatMap((d) => bundlesOf(d)) : undefined,
    javaVersion,
    javaVendor,
    verifiedAt: new Date().toISOString(),
    exitCode,
    stdout: applyFilter(res.stdout, filter),
    stderr: res.stderr,
    nondeterministic: nondet !== undefined,
    nondeterministicReason: nondet || undefined,
    javap,
  };
  fs.writeFileSync(file.replace(/\.java$/, ".out.json"), JSON.stringify(snapshot, null, 2) + "\n");
  console.log(`✓ ${rel}`);
}
if (failed) {
  console.error(`\n${failed} example(s) failed`);
  process.exit(1);
}
