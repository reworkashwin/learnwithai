/** The DispatcherServlet simulation must call things in the same order as real Spring MVC 7.1.0 in Tomcat 11. */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { PRESETS, run } from "./dispatcher";

const real: string[] = JSON.parse(fs.readFileSync("examples/_fixtures/spring-mvc/SpringMvcFixture.out.json", "utf8")).stdout.trim().split("\n");
const realFor = (path: string) => {
  const start = real.indexOf(`CLIENT: GET ${path}`);
  const end = real.findIndex((l, i) => i > start && l.startsWith("CLIENT: <-"));
  return real.slice(start, end + 1);
};
const short = (l: string) => (l.startsWith("CLIENT: <-") && l.includes("text/html") ? l.split(" <!doctype")[0]!.replace(/ HTTP Status.*$/, "") : l);

for (const p of PRESETS) {
  test(`call order matches real Spring MVC: ${p.path}`, () => {
    const got = run(p.path).at(-1)!.state.log.map(short);
    assert.deepEqual(got, realFor(p.path).map(short));
  });
}
