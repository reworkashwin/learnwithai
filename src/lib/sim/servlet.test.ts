/** The servlet simulation must produce the same lifecycle log as a real embedded Tomcat 11. */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { PRESETS, parseOps, run } from "./servlet";

const fixture = JSON.parse(fs.readFileSync("examples/_fixtures/servlet/ServletLifecycleFixture.out.json", "utf8"));
const real = fixture.stdout.trim().split("\n").filter((l: string) => !l.startsWith("INFO:"));

test("servlet lifecycle matches real Tomcat 11.0.29", () => {
  const steps = run(parseOps(PRESETS[0]!.ops));
  assert.deepEqual(steps.at(-1)!.state.log, real);
});

test("load-on-startup creates the servlet during startup", () => {
  const log = run(parseOps(PRESETS[1]!.ops)).at(-1)!.state.log;
  assert.ok(log.indexOf("BookServlet: constructor (container creates the instance)") < log.indexOf("CONTAINER: started"));
});

test("unhandled methods get 405, unmapped paths 404", () => {
  const log = run(parseOps(PRESETS[2]!.ops)).at(-1)!.state.log;
  assert.ok(log.includes("CLIENT: <- 405"));
  assert.ok(log.includes("CLIENT: <- 404"));
});
