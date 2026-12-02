/**
 * Servlet lifecycle as a Jakarta Servlet 6.1 container (Tomcat 11) runs it:
 * load-on-startup servlets are created and initialized at startup; others lazily on
 * their first request; one instance per servlet declaration; service() per request on
 * pooled worker threads; destroy() at shutdown. Verified against real embedded Tomcat
 * 11.0.29 in examples/_fixtures/servlet (see servlet.test.ts).
 */
import { InputError, Tracer, clone, type SimulationMeta, type TraceStep } from "./types";

export const meta: SimulationMeta = {
  id: "servlet-lifecycle",
  title: "The servlet lifecycle inside Tomcat",
  fidelity: "spec",
  fidelityNote: "Follows the Jakarta Servlet 6.1 lifecycle; the event order is tested against a real embedded Tomcat 11.0.29. Which pooled worker thread handles a request is chosen by Tomcat at run time, so thread names here are illustrative.",
  verifiedAgainst: "Apache Tomcat 11.0.29 (embedded)",
};

export type Method = "GET" | "POST" | "PUT" | "DELETE" | "PATCH";
export type ServletOp = { type: "start" } | { type: "stop" } | { type: "request"; method: Method; path: string } | { type: "eager"; servlet: string };

interface ServletDecl {
  name: string;
  className: string;
  mapping: string;
  loadOnStartup: number; // < 0 = lazy (the default)
  overrides: Method[]; // doXxx methods the class overrides
  ok: Partial<Record<Method, { status: number; body: string }>>;
}

const DECLS = (): ServletDecl[] => [
  { name: "books", className: "BookServlet", mapping: "/books", loadOnStartup: -1, overrides: ["GET", "POST"], ok: { GET: { status: 200, body: "Dune" }, POST: { status: 201, body: "" } } },
  { name: "health", className: "HealthServlet", mapping: "/health", loadOnStartup: 1, overrides: ["GET"], ok: { GET: { status: 200, body: "UP" } } },
];

export interface ServletState {
  container: "stopped" | "running";
  servlets: {
    name: string;
    className: string;
    mapping: string;
    loadOnStartup: number;
    phase: "not loaded" | "instantiated" | "initialized" | "destroyed";
    instances: number;
    inits: number;
    services: number;
  }[];
  workers: { name: string; busy: string | null }[];
  request: { method: Method; path: string; thread: string; status?: number } | null;
  log: string[];
}

/** HttpServlet.service() lines (Tomcat 11.0.29 jakarta/servlet/http/HttpServlet.java). */
const SERVICE_LINES: Record<Method, number[]> = {
  GET: [627, 629, 631, 632, 633, 634, 637],
  POST: [627, 629, 631, 664],
  PUT: [627, 629, 631, 665],
  DELETE: [627, 629, 631, 666],
  PATCH: [627, 629, 631, 669],
};

export function parseOps(src: string): ServletOp[] {
  const ops: ServletOp[] = [];
  src.split("\n").forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith("//")) return;
    let m: RegExpMatchArray | null;
    if (line === "start") ops.push({ type: "start" });
    else if (line === "stop") ops.push({ type: "stop" });
    else if ((m = line.match(/^(GET|POST|PUT|DELETE|PATCH)\s+(\/\S*)$/))) ops.push({ type: "request", method: m[1] as Method, path: m[2]! });
    else if ((m = line.match(/^load-on-startup\s+(books|health)$/))) ops.push({ type: "eager", servlet: m[1]! });
    else throw new InputError(`Line ${i + 1}: use "start", "stop", "GET /books" (or POST, PUT, DELETE, PATCH), or "load-on-startup books".`);
  });
  if (ops.length > 40) throw new InputError("Please use at most 40 lines.");
  return ops;
}

export function run(ops: ServletOp[]): TraceStep<ServletState>[] {
  const decls = DECLS();
  const s: ServletState = {
    container: "stopped",
    servlets: decls.map((d) => ({ name: d.name, className: d.className, mapping: d.mapping, loadOnStartup: d.loadOnStartup, phase: "not loaded", instances: 0, inits: 0, services: 0 })),
    workers: [1, 2, 3].map((n) => ({ name: `http-nio-exec-${n}`, busy: null })),
    request: null,
    log: [],
  };
  const tr = new Tracer<ServletState>(() => clone(s));
  const sv = (name: string) => s.servlets.find((x) => x.name === name)!;
  const decl = (name: string) => decls.find((d) => d.name === name)!;
  let nextWorker = 0;
  const log = (line: string) => s.log.push(line);

  tr.emit("Web app deployed, container stopped", "Two servlets are declared: BookServlet mapped to /books (no load-on-startup, so it's lazy), and HealthServlet mapped to /health with load-on-startup = 1. Declaring a servlet doesn't create it: the container decides when.");

  function create(name: string, why: string) {
    const x = sv(name);
    const d = decl(name);
    x.phase = "instantiated";
    x.instances++;
    log(`${d.className}: constructor${name === "books" ? " (container creates the instance)" : ""}`);
    tr.emit(`new ${d.className}()`, `${why} The container loads the class and calls its public no-argument constructor through reflection. You never write "new ${d.className}()" yourself.`, { focus: [`servlet-${name}`] });
    x.phase = "initialized";
    x.inits++;
    log(name === "books" ? `${d.className}: init(ServletConfig) servlet-name=${name}` : `${d.className}: init() (load-on-startup=1)`);
    tr.emit(`${d.className}.init()`, `The container calls init(ServletConfig) exactly once, before the servlet handles any request. This is where a servlet opens resources it keeps for its whole life. (GenericServlet.init(ServletConfig) stores the config, then calls the no-argument init() you can override.)`, { focus: [`servlet-${name}`] });
  }

  for (const op of ops) {
    if (op.type === "eager") {
      if (s.container === "running") throw new InputError("load-on-startup must be set before start.");
      const x = sv(op.servlet);
      x.loadOnStartup = 1;
      decl(op.servlet).loadOnStartup = 1;
      tr.emit(`${x.className}: load-on-startup = 1`, `${x.className} is now marked load-on-startup = 1, like <load-on-startup>1</load-on-startup> in web.xml or @WebServlet(loadOnStartup = 1). It will be created when the container starts instead of on its first request.`);
    } else if (op.type === "start") {
      if (s.container === "running") throw new InputError("The container is already running.");
      log("CONTAINER: start");
      tr.emit("Container starting", "Tomcat starts: it opens its connector (listening port) and starts the web application. During startup it initializes every servlet that has a non-negative load-on-startup value, lowest number first.");
      for (const d of [...decls].filter((d) => d.loadOnStartup >= 0).sort((a, b) => a.loadOnStartup - b.loadOnStartup)) {
        if (sv(d.name).phase === "not loaded") create(d.name, `${d.className} has load-on-startup = ${d.loadOnStartup}, so it's created during startup.`);
      }
      s.container = "running";
      log("CONTAINER: started");
      const lazy = s.servlets.filter((x) => x.phase === "not loaded").map((x) => x.className);
      tr.emit("Container started", `The container is ready for requests.${lazy.length ? ` ${lazy.join(" and ")} still ${lazy.length > 1 ? "don't" : "doesn't"} exist: lazy servlets are created on their first request.` : ""}`);
    } else if (op.type === "request") {
      if (s.container !== "running") throw new InputError(`"${op.method} ${op.path}": start the container first.`);
      const target = decls.find((d) => d.mapping === op.path);
      const worker = s.workers[nextWorker++ % s.workers.length]!;
      worker.busy = `${op.method} ${op.path}`;
      s.request = { method: op.method, path: op.path, thread: worker.name };
      log(`CLIENT: ${op.method} ${op.path}`);
      tr.emit(`${op.method} ${op.path} arrives`, `A request arrives on the connector. Tomcat hands it to a worker thread from its pool (${worker.name}) and maps the path ${op.path} to ${target ? `the "${target.name}" servlet` : "no servlet"}.`, {
        focus: target ? [`servlet-${target.name}`] : [],
        fidelity: "model",
      });
      if (!target) {
        s.request.status = 404;
        log("CLIENT: <- 404");
        worker.busy = null;
        tr.emit("404 Not Found", `No servlet is mapped to ${op.path}, so the container itself answers 404 Not Found. No servlet code runs.`);
        s.request = null;
        continue;
      }
      if (sv(target.name).phase === "not loaded") create(target.name, `This is the first request for ${target.className}, and it has no load-on-startup, so the container creates it now, on this request's thread, before handling the request.`);
      const x = sv(target.name);
      x.services++;
      if (target.name === "books") log(`${target.className}: service(${op.method} ${op.path})`);
      tr.emit(`service(${op.method})`, `The container calls service(request, response) on the one ${target.className} instance${x.services > 1 ? ` (call number ${x.services}; it's the same object every time)` : ""}. HttpServlet.service() looks at the HTTP method and switches to the matching doXxx() method.`, {
        codeLines: SERVICE_LINES[op.method],
        focus: [`servlet-${target.name}`],
      });
      const handled = target.overrides.includes(op.method);
      const result = handled ? target.ok[op.method]! : { status: 405, body: "" };
      if (handled) {
        if (target.name === "books") log(`${target.className}: do${op.method[0]}${op.method.slice(1).toLowerCase()}`);
        tr.emit(`do${op.method[0]}${op.method.slice(1).toLowerCase()}()`, `${target.className} overrides do${op.method[0]}${op.method.slice(1).toLowerCase()}(), so its code runs and writes the response: status ${result.status}${result.body ? `, body "${result.body}"` : ""}.`, { codeLines: SERVICE_LINES[op.method] });
      } else {
        tr.emit(`do${op.method[0]}${op.method.slice(1).toLowerCase()}() not overridden → 405`, `${target.className} doesn't override do${op.method[0]}${op.method.slice(1).toLowerCase()}(), so HttpServlet's default version runs, and it answers 405 Method Not Allowed.`, { codeLines: SERVICE_LINES[op.method] });
      }
      s.request.status = result.status;
      log(`CLIENT: <- ${result.status}${result.body ? ` ${result.body}` : ""}`);
      worker.busy = null;
      tr.emit(`← ${result.status}`, `The response goes back to the client and the worker thread returns to the pool, ready for another request. The servlet object stays alive: it isn't created per request.`);
      s.request = null;
    } else {
      if (s.container !== "running") throw new InputError("The container isn't running.");
      log("CONTAINER: stop");
      tr.emit("Container stopping", "The application is being shut down (undeployed, or Tomcat is stopping). Before removing each servlet, the container gives it one last call.");
      for (const x of s.servlets) {
        if (x.phase !== "initialized") continue;
        x.phase = "destroyed";
        log(`${x.className}: destroy()`);
        tr.emit(`${x.className}.destroy()`, `destroy() is called exactly once, after all requests in progress have finished. The servlet releases its resources; afterwards the instance is never used again and becomes garbage.`, { focus: [`servlet-${x.name}`] });
      }
      s.container = "stopped";
      log("CONTAINER: stopped");
      const never = s.servlets.filter((x) => x.phase === "not loaded").map((x) => x.className);
      tr.emit("Container stopped", `Lifecycle complete.${never.length ? ` ${never.join(" and ")} never received a request, so ${never.length > 1 ? "they were" : "it was"} never created, initialized or destroyed.` : ""}`);
    }
  }
  return tr.steps;
}

export const PRESETS = [
  { name: "Lazy BookServlet (the default)", ops: `start\nGET /books\nGET /books\nPOST /books\nGET /health\nstop` },
  { name: "BookServlet with load-on-startup", ops: `load-on-startup books\nstart\nGET /books\nstop` },
  { name: "Methods the servlet doesn't override", ops: `start\nGET /books\nPUT /books\nPATCH /books\nGET /nowhere\nstop` },
];
