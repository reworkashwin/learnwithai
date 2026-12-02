/** The IoC simulation must match real Spring Framework 7.1.0 (examples/_fixtures/spring-ioc). */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { DEFAULTS, run } from "./ioc";

const real = JSON.parse(fs.readFileSync("examples/_fixtures/spring-ioc/SpringIocFixture.out.json", "utf8")).stdout.trim().split("\n");
const errors = JSON.parse(fs.readFileSync("examples/_fixtures/spring-ioc/SpringIocErrorsFixture.out.json", "utf8")).stdout.trim().split("\n");
const lifecycle = (l: string) => /^(new |@PostConstruct|@PreDestroy|BeanPostProcessor\.|BeanDefinition registered|refresh\(\)|close\(\)|BookService got)/.test(l);

test("bean creation and destruction order matches Spring 7.1.0", () => {
  const log = run(DEFAULTS).at(-1)!.state.log.filter(lifecycle);
  assert.deepEqual(log, real.filter(lifecycle));
});

const rootCause = (label: string) => errors.find((l: string) => l.startsWith(label))!.split("root cause ")[1];
const message = (label: string) => errors[errors.findIndex((l: string) => l.startsWith(label)) + 1].trim();

for (const [label, options] of [
  ["two candidates, no @Primary", { ...DEFAULTS, primary: false, lazyReports: true }],
  ["no candidate at all", { ...DEFAULTS, noPrices: true }],
] as const) {
  test(`failure "${label}" matches Spring's exception and message`, () => {
    const st = run(options).at(-1)!.state;
    assert.equal(st.error?.root, rootCause(label));
    assert.equal(st.error?.message.replace(/StandardPrice,DiscountPrice/, "StandardPrice,DiscountPrice"), message(label));
  });
}

test("constructor cycle fails with BeanCurrentlyInCreationException like Spring", () => {
  const st = run({ ...DEFAULTS, cycle: true }).at(-1)!.state;
  assert.equal(st.error?.root, rootCause("constructor cycle"));
});
