import fs from "node:fs";
import path from "node:path";

/** Snapshot written by scripts/verify-examples.ts — never edited by hand. */
export interface ExampleSnapshot {
  file: string;
  command: string;
  javaVersion: string;
  javaVendor: string;
  verifiedAt: string;
  exitCode: number;
  stdout: string;
  stderr: string;
  nondeterministic: boolean;
  nondeterministicReason?: string;
  /** `javap -c -l -p` per compiled class (examples marked // @javap). */
  javap?: Record<string, string>;
}

const EXAMPLES = path.join(process.cwd(), "examples");

export function readExample(src: string) {
  const file = path.join(EXAMPLES, src);
  const raw = fs.readFileSync(file, "utf8");
  // Strip verification directives (// @…) from what learners see.
  const code = raw
    .split("\n")
    .filter((l) => !/^\s*\/\/\s*@(nondeterministic|jvm-flags|expect-exit|args|javap|deps|javac-flags|run-on|stdout-filter)\b/.test(l))
    .join("\n")
    .replace(/^\n+/, "");
  const snapFile = file.replace(/\.java$/, ".out.json");
  const snapshot: ExampleSnapshot | null = fs.existsSync(snapFile) ? JSON.parse(fs.readFileSync(snapFile, "utf8")) : null;
  // The flags javap was run with (see captureJavap in scripts/verify-examples.ts).
  const javapFlags = raw.match(/^\s*\/\/\s*@javap:\s*(.+)$/m)?.[1]?.trim() ?? "-c -l -p";
  return { code, snapshot, fileName: path.basename(file), javapFlags };
}
