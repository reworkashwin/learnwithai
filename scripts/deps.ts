/**
 * Resolves `// @deps:` bundles from examples/deps.lock.yaml to local jar paths,
 * downloading from Maven Central and verifying SHA-1 checksums on first use.
 */
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import YAML from "yaml";

const ROOT = process.cwd();
const CACHE = path.join(ROOT, ".cache/jars");
const CENTRAL = "https://repo1.maven.org/maven2";

export function bundles(): Record<string, string[]> {
  return YAML.parse(fs.readFileSync(path.join(ROOT, "examples/deps.lock.yaml"), "utf8")).bundles;
}

function coordPath(coord: string) {
  const [g, a, v, classifier] = coord.split(":");
  if (!g || !a || !v) throw new Error(`Bad coordinate ${coord}`);
  const name = `${a}-${v}${classifier ? `-${classifier}` : ""}.jar`;
  return { url: `${CENTRAL}/${g.replace(/\./g, "/")}/${a}/${v}/${name}`, file: path.join(CACHE, `${g}__${name}`) };
}

export function resolveJar(coord: string): string {
  const { url, file } = coordPath(coord);
  if (fs.existsSync(file)) return file;
  fs.mkdirSync(CACHE, { recursive: true });
  const expected = execFileSync("curl", ["-fsS", "--max-time", "60", `${url}.sha1`], { encoding: "utf8" }).trim().split(/\s+/)[0];
  const tmp = `${file}.part`;
  execFileSync("curl", ["-fsS", "--max-time", "120", "-o", tmp, url]);
  const actual = crypto.createHash("sha1").update(fs.readFileSync(tmp)).digest("hex");
  if (actual !== expected) {
    fs.rmSync(tmp);
    throw new Error(`SHA-1 mismatch for ${coord}: expected ${expected}, got ${actual}`);
  }
  fs.renameSync(tmp, file);
  console.log(`  fetched ${coord} (sha1 ok)`);
  return file;
}

export function classpathFor(bundleNames: string[]): string[] {
  const all = bundles();
  const coords = new Set<string>();
  for (const b of bundleNames) {
    if (!all[b]) throw new Error(`Unknown deps bundle "${b}" (see examples/deps.lock.yaml)`);
    for (const c of all[b]) coords.add(c);
  }
  return [...coords].map(resolveJar);
}

if (process.argv[1]?.endsWith("deps.ts")) {
  const all = bundles();
  for (const b of Object.keys(all)) classpathFor([b]);
  console.log("✓ all dependency bundles present and verified");
}
