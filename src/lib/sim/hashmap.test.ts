/**
 * The simulation must reproduce a REAL java.util.HashMap exactly:
 * examples/_fixtures/hashmap/HashMapFixture.java runs scenarios.txt on OpenJDK 21
 * and records the internal state after every operation (npm run examples:verify).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { bucketsOf, run, type HKey, type KeyKind, type Op } from "./hashmap";

const dir = path.join(process.cwd(), "examples/_fixtures/hashmap");
const fixture = JSON.parse(fs.readFileSync(path.join(dir, "HashMapFixture.out.json"), "utf8"));
const expected: any[] = fixture.stdout.trim().split("\n").map((l: string) => JSON.parse(l));

// Parse scenarios.txt exactly as the Java fixture does.
const scenarios = new Map<string, { line: string; op: Op }[]>();
let current: { line: string; op: Op }[] = [];
for (const raw of fs.readFileSync(path.join(dir, "scenarios.txt"), "utf8").split("\n")) {
  const line = raw.trim();
  if (!line || line.startsWith("#")) continue;
  const p = line.split(" ");
  if (p[0] === "scenario") {
    current = [];
    scenarios.set(p[1]!, current);
    continue;
  }
  const key: HKey = { kind: p[1] as KeyKind, text: p[2]! };
  current.push({ line, op: p[0] === "put" ? { type: "put", key, value: p[3]! } : { type: "get", key } });
}

for (const [name, ops] of scenarios) {
  test(`hashmap simulation matches OpenJDK 21: ${name}`, () => {
    const exp = expected.filter((e) => e.scenario === name);
    assert.equal(exp.length, ops.length, "fixture and scenario lengths differ (re-run examples:verify)");
    for (let i = 0; i < ops.length; i++) {
      const steps = run(ops.slice(0, i + 1).map((o) => o.op));
      const st = steps.at(-1)!.state;
      const e = exp[i];
      const where = `${name} #${i + 1} "${ops[i]!.line}"`;
      assert.equal(st.table?.length ?? 0, e.cap, `${where}: capacity`);
      assert.equal(st.size, e.size, `${where}: size`);
      assert.equal(st.threshold, e.threshold, `${where}: threshold`);
      const last = st.results.at(-1)!;
      const result = last.replace(/^(put|get) → /, "").replace(/^"(.*)"$/, "$1");
      assert.equal(result === "null" ? null : result, e.result, `${where}: return value`);
      const got = bucketsOf(st).map((b) => ({ index: b.index, tree: b.tree, chain: b.chain.map((n) => n.key.text) }));
      assert.deepEqual(got, e.buckets.map((b: any) => ({ index: b.index, tree: b.tree, chain: b.chain })), `${where}: buckets`);
      for (const b of e.buckets.filter((x: any) => x.tree)) {
        for (const n of b.nodes) {
          const node = Object.values(st.nodes).find((x) => x.key.text === n.key)!;
          const name = (id: number | null) => (id == null ? null : st.nodes[id]!.key.text);
          assert.deepEqual(
            { left: name(node.tree!.left), right: name(node.tree!.right), parent: name(node.tree!.parent), red: node.tree!.red },
            { left: n.left, right: n.right, parent: n.parent, red: n.red },
            `${where}: tree node ${n.key}`,
          );
        }
      }
    }
  });
}
