/** The thread simulation must report the same states as a real thread on JDK 21 (examples/_fixtures/threads). */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { FIXTURE_PRESET, parseOps, run } from "./threads";

const real: string[] = JSON.parse(fs.readFileSync("examples/_fixtures/threads/ThreadStatesFixture.out.json", "utf8")).stdout.trim().split("\n");

test("worker's states at each checkpoint match JDK 21", () => {
  const steps = run(parseOps(FIXTURE_PRESET));
  // step 0 is the initial state; step k is after op k
  const worker = (k: number) => steps[k]!.state.threads.find((t) => t.name === "worker")!.state;
  const checkpoints = [1, 4, 6, 8, 11, 13]; // after: new, worker lock, worker wait, main notify, worker sleep, worker end
  const expected = real.slice(0, 6).map((l) => l.split(" -> ")[1]);
  assert.deepEqual(checkpoints.map(worker), expected);
  assert.equal(steps.at(-1)!.state.error, "IllegalThreadStateException");
  assert.ok(real[6]!.includes("IllegalThreadStateException"));
});

test("wait() without owning the monitor throws IllegalMonitorStateException", () => {
  const st = run(parseOps("new worker\nstart worker\nworker wait L")).at(-1)!.state;
  assert.equal(st.error, "IllegalMonitorStateException");
});
