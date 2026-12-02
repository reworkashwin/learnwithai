/**
 * What AbstractApplicationContext.refresh() does with Bookshelf's beans (Spring Framework 7.1):
 * register definitions → BeanFactoryPostProcessors → BeanPostProcessors → eager singletons
 * created depth-first with constructor injection (by type, @Primary breaks ties) →
 * BPP before → @PostConstruct → BPP after → ready; lazy beans on first getBean(); close()
 * destroys in reverse creation order. Failure modes match Spring's exceptions.
 * Verified against real Spring 7.1.0 in examples/_fixtures/spring-ioc (see ioc.test.ts).
 */
import { Tracer, clone, type SimulationMeta, type TraceStep } from "./types";

export const meta: SimulationMeta = {
  id: "ioc-container",
  title: "Spring's IoC container building beans",
  fidelity: "impl",
  implLabel: "Spring 7.1",
  fidelityNote: "A simplified model of AbstractApplicationContext.refresh() and constructor injection. Creation order, lifecycle callbacks and error types are tested against real Spring Framework 7.1.0. Spring's own internal beans are left out.",
  verifiedAgainst: "Spring Framework 7.1.0",
};

export interface BeanDef {
  name: string;
  cls: string;
  types: string[]; // assignable types (class + interfaces)
  deps: string[]; // constructor parameter types, in order
  primary?: boolean;
  lazy?: boolean;
  postConstruct?: boolean;
  preDestroy?: boolean;
  stereotype: string;
}

export interface Options {
  primary: boolean; // @Primary on StandardPrice
  discount: boolean; // DiscountPrice bean present
  lazyReports: boolean; // ReportGenerator is @Lazy
  cycle: boolean; // BookRepository also needs BookController
  noPrices: boolean; // no PriceCalculator at all
}

export const DEFAULTS: Options = { primary: true, discount: true, lazyReports: true, cycle: false, noPrices: false };

export function definitions(o: Options): BeanDef[] {
  const defs: BeanDef[] = [
    { name: "bookController", cls: "BookController", types: ["BookController"], deps: ["BookService"], preDestroy: true, stereotype: "@Component" },
    { name: "bookService", cls: "BookService", types: ["BookService"], deps: ["BookRepository", "PriceCalculator"], postConstruct: true, preDestroy: true, stereotype: "@Service" },
    { name: "bookRepository", cls: "BookRepository", types: ["BookRepository"], deps: o.cycle ? ["BookController"] : [], postConstruct: true, preDestroy: true, stereotype: "@Repository" },
  ];
  if (!o.noPrices) {
    defs.push({ name: "standardPrice", cls: "StandardPrice", types: ["StandardPrice", "PriceCalculator"], deps: [], primary: o.primary, stereotype: o.primary ? "@Primary @Component" : "@Component" });
    if (o.discount) defs.push({ name: "discountPrice", cls: "DiscountPrice", types: ["DiscountPrice", "PriceCalculator"], deps: [], stereotype: "@Component" });
  }
  defs.push({ name: "reportGenerator", cls: "ReportGenerator", types: ["ReportGenerator"], deps: [], lazy: o.lazyReports, stereotype: o.lazyReports ? "@Lazy @Component" : "@Component" });
  return defs;
}

export interface IocState {
  phase: "not started" | "registering" | "post-processing" | "creating singletons" | "ready" | "failed" | "closed";
  defs: (BeanDef & { status: "defined" | "in creation" | "created" | "destroyed"; instance?: number })[];
  creating: string[]; // creation stack (bean names), outermost first
  singletons: string[]; // names in the singleton cache, in creation order
  error: { type: string; root: string; message: string } | null;
  log: string[];
  bppReady: boolean;
}

const REFRESH = { registerDefs: [593], bfpp: [604], bpp: [606], singletons: [622], finish: [625] };

class SpringError extends Error {
  constructor(readonly root: string, message: string) {
    super(message);
  }
}

export function run(o: Options): TraceStep<IocState>[] {
  const defs = definitions(o);
  const s: IocState = { phase: "not started", defs: defs.map((d) => ({ ...d, status: "defined" })), creating: [], singletons: [], error: null, log: [], bppReady: false };
  const tr = new Tracer<IocState>(() => clone(s));
  const def = (name: string) => s.defs.find((d) => d.name === name)!;
  const log = (l: string) => s.log.push(l);
  const full = (name: string) => `springIocFixture.${name[0]!.toUpperCase()}${name.slice(1)}`;
  let instances = 0;

  tr.emit("new AnnotationConfigApplicationContext()", "The application context is created, and the Bookshelf classes are registered with it (in a real app, @ComponentScan finds them). Nothing has been created yet: Spring only knows the classes' names.");
  log("refresh() starts");

  // 1. Bean definitions
  s.phase = "registering";
  for (const d of defs) log(`BeanDefinition registered: ${full(d.name)}${d.lazy ? " (lazy)" : ""}${d.primary ? " (primary)" : ""}`);
  tr.emit("Bean definitions registered", `refresh() first builds a BeanDefinition for each class: a recipe saying which class to create, its scope (singleton), and whether it's @Lazy or @Primary. ${defs.length} definitions now exist, but still no objects: definitions are just metadata.`, { codeLines: REFRESH.registerDefs });

  // 2. BeanFactoryPostProcessors
  s.phase = "post-processing";
  tr.emit("BeanFactoryPostProcessors run", "invokeBeanFactoryPostProcessors() lets special beans inspect and change the definitions before any bean exists. This is where @Configuration classes are parsed and ${…} property placeholders are resolved. Our LoggingFactoryPostProcessor printed the definitions above at this moment.", { codeLines: REFRESH.bfpp });

  // 3. BeanPostProcessors
  log("new LoggingPostProcessor()  (BeanPostProcessors are created before ordinary beans)");
  s.bppReady = true;
  tr.emit("BeanPostProcessors created", "registerBeanPostProcessors() creates every BeanPostProcessor first, so that they can intercept the creation of all other beans. Spring's own post-processors (for @Autowired, @PostConstruct, AOP proxies…) are registered here too.", { codeLines: REFRESH.bpp });

  // 4. Singletons
  s.phase = "creating singletons";
  tr.emit("Instantiate non-lazy singletons", "finishBeanFactoryInitialization() goes through the definitions in order and creates every singleton that isn't @Lazy. Creating a bean first requires creating everything its constructor needs.", { codeLines: REFRESH.singletons });

  function resolve(type: string, forBean: string): string {
    const candidates = s.defs.filter((d) => d.types.includes(type));
    if (candidates.length === 0)
      throw new SpringError("NoSuchBeanDefinitionException", `No qualifying bean of type '${type}' available: expected at least 1 bean which qualifies as autowire candidate. Dependency annotations: {}`);
    if (candidates.length === 1) return candidates[0]!.name;
    const primaries = candidates.filter((d) => d.primary);
    if (primaries.length === 1) {
      tr.emit(`${forBean}: choose a ${type}`, `${def(forBean).cls}'s constructor needs a ${type}, and ${candidates.length} beans match (${candidates.map((c) => c.cls).join(", ")}). Exactly one is marked @Primary, ${primaries[0]!.cls}, so Spring injects that one.`, { focus: candidates.map((c) => `bean-${c.name}`) });
      return primaries[0]!.name;
    }
    throw new SpringError("NoUniqueBeanDefinitionException", `No qualifying bean of type '${type}' available: expected single matching bean but found ${candidates.length}: ${candidates.map((c) => c.cls).join(",")}`);
  }

  function getBean(name: string, requestedBy?: string): void {
    const d = def(name);
    if (d.status === "created") {
      if (requestedBy) tr.emit(`${name}: already created`, `${d.cls} is already in the singleton cache, so ${def(requestedBy).cls} receives the same instance. A singleton is created once per container.`, { focus: [`bean-${name}`] });
      return;
    }
    if (d.status === "in creation") throw new SpringError("BeanCurrentlyInCreationException", `Error creating bean with name '${d.cls}': Requested bean is currently in creation: Is there an unresolvable circular reference or an asynchronous initialization dependency?`);
    d.status = "in creation";
    s.creating.push(name);
    tr.emit(
      `create ${name}`,
      d.deps.length
        ? `Creating ${d.cls}. Its constructor needs ${d.deps.join(" and ")}, so Spring must get ${d.deps.length > 1 ? "those beans" : "that bean"} first. ${d.cls} is marked "currently in creation" while it waits.`
        : `Creating ${d.cls}. Its constructor takes no arguments, so it can be instantiated right away.`,
      { focus: [`bean-${name}`] },
    );
    const args: string[] = [];
    for (const t of d.deps) {
      const dep = resolve(t, name);
      getBean(dep, name);
      args.push(def(dep).cls);
    }
    instances++;
    d.instance = instances;
    log(d.deps.length ? `new ${d.cls}(${d.name === "bookService" ? args.join(", ") : d.deps.join(", ")})` : `new ${d.cls}()${d.lazy ? "  (lazy: created on first use)" : ""}`);
    tr.emit(`new ${d.cls}(${args.join(", ")})`, `All dependencies are ready, so Spring calls the constructor${args.length ? `, passing ${args.join(" and ")}` : ""}. This is dependency injection: ${d.cls} never calls "new" for what it needs.`, { focus: [`bean-${name}`] });
    log(`BeanPostProcessor.before ${full(name)}`);
    if (d.postConstruct) log(`@PostConstruct ${d.cls}`);
    tr.emit(
      `initialize ${name}`,
      `initializeBean(): every BeanPostProcessor's postProcessBeforeInitialization() runs${d.postConstruct ? ", then the @PostConstruct method (Spring calls it from its own InitDestroyAnnotationBeanPostProcessor)" : ""}, then every postProcessAfterInitialization(). The "after" step is where Spring can return a proxy instead of the original object (that's how @Transactional works).`,
      { focus: [`bean-${name}`] },
    );
    log(`BeanPostProcessor.after ${full(name)}`);
    d.status = "created";
    s.creating.pop();
    s.singletons.push(name);
    tr.emit(`${name} ready`, `${d.cls} is fully initialized and stored in the singleton cache. Every later request for it returns this same object.`, { focus: [`bean-${name}`] });
  }

  try {
    for (const d of defs) {
      if (d.lazy) {
        tr.emit(`skip ${d.name} (@Lazy)`, `${d.cls} is @Lazy, so it is not created during startup. It will be created the first time someone asks for it.`, { focus: [`bean-${d.name}`] });
        continue;
      }
      getBean(d.name);
    }
  } catch (e) {
    if (!(e instanceof SpringError)) throw e;
    s.phase = "failed";
    s.error = { type: "UnsatisfiedDependencyException", root: e.root, message: e.message };
    tr.emit(`refresh() failed: ${e.root}`, `Startup fails with UnsatisfiedDependencyException, caused by ${e.root}: "${e.message}" ${e.root === "BeanCurrentlyInCreationException" ? "Each constructor needs the other's object to exist first, so neither can ever be created. Constructor injection makes the cycle fail fast instead of producing half-built objects." : e.root === "NoUniqueBeanDefinitionException" ? "Spring won't guess between equal candidates. Fix it with @Primary, @Qualifier, or by removing a candidate." : "Nothing provides that type. Add a bean for it, or make the dependency optional."}`, { codeLines: [622] });
    for (const name of [...s.singletons].reverse()) {
      const d = def(name);
      d.status = "destroyed";
      if (d.preDestroy) log(`@PreDestroy ${d.cls}`);
    }
    tr.emit("Already-created beans destroyed", "refresh() catches the exception, destroys the singletons it had already created (calling their @PreDestroy methods) so nothing is left half-running, and rethrows. The application doesn't start.", { codeLines: [622] });
    return tr.steps;
  }

  s.phase = "ready";
  log("refresh() finished: context ready");
  tr.emit("Context ready", `finishRefresh(): every eager singleton exists and is wired. Creation order was ${s.singletons.map((n) => def(n).cls).join(" → ")}: dependencies first, depth-first. The order isn't alphabetical or random; it comes from the definitions' order and their constructor parameters.`, { codeLines: REFRESH.finish });

  // Use the context
  log("getBean(BookController) returns the same instance: true");
  tr.emit("getBean(BookController)", "Asking the context for BookController twice returns the very same object (==), because it's a singleton held in the container's cache.", { focus: ["bean-bookController"] });
  const prices = s.defs.find((d) => d.name === "bookService");
  if (prices && !o.noPrices) {
    const chosen = s.defs.filter((d) => d.types.includes("PriceCalculator")).find((d) => d.primary) ?? s.defs.find((d) => d.types.includes("PriceCalculator"))!;
    log(`BookService got ${chosen.cls} (the @Primary candidate)`);
  }
  log("getBean(ReportGenerator) ...");
  getBean("reportGenerator");
  log("close() starts");
  s.phase = "closed";
  tr.emit("close()", "The context is shutting down. Spring destroys singletons in the reverse order they were created, so that a bean is destroyed before the beans it depends on. Beans with @PreDestroy get that call.");
  for (const name of [...s.singletons].reverse()) {
    const d = def(name);
    d.status = "destroyed";
    if (d.preDestroy) log(`@PreDestroy ${d.cls}`);
  }
  log("close() finished");
  tr.emit("Context closed", `Destroyed in reverse creation order: ${[...s.singletons].reverse().map((n) => def(n).cls).join(" → ")}. BookController went first, because it depends on BookService, which depends on BookRepository.`);
  return tr.steps;
}

export const PRESETS: { name: string; options: Options }[] = [
  { name: "Bookshelf app (works)", options: DEFAULTS },
  { name: "Two PriceCalculators, no @Primary", options: { ...DEFAULTS, primary: false } },
  { name: "Constructor cycle", options: { ...DEFAULTS, cycle: true } },
  { name: "Missing PriceCalculator", options: { ...DEFAULTS, noPrices: true } },
  { name: "ReportGenerator not lazy", options: { ...DEFAULTS, lazyReports: false } },
];
