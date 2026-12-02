/**
 * One HTTP request through Spring MVC 7.1 inside Tomcat 11: servlet filter →
 * DispatcherServlet.doDispatch() → HandlerMapping → interceptors → HandlerAdapter
 * (argument resolution, controller, return-value handling) → exception resolution →
 * afterCompletion. Line numbers refer to the real DispatcherServlet.java at v7.1.0.
 * Verified against real Spring MVC 7.1.0 + Tomcat 11.0.29 in examples/_fixtures/spring-mvc.
 */
import { Tracer, clone, type SimulationMeta, type TraceStep } from "./types";

export const meta: SimulationMeta = {
  id: "dispatcher-servlet",
  title: "A request through Spring MVC's DispatcherServlet",
  fidelity: "impl",
  implLabel: "Spring MVC 7.1",
  fidelityNote: "Follows DispatcherServlet.doDispatch() in Spring Framework 7.1.0; the call order for each request is tested against real Spring MVC running in embedded Tomcat 11. Internal classes are named but simplified.",
  verifiedAgainst: "Spring Framework 7.1.0 + Tomcat 11.0.29",
};

export type Stage = "client" | "tomcat" | "filter" | "dispatcher" | "mapping" | "interceptor" | "adapter" | "controller" | "converter" | "resolver";

export interface MvcState {
  request: { method: "GET"; path: string };
  active: Stage | null;
  visited: Stage[];
  handler: string | null;
  pathVars: Record<string, string> | null;
  response: { status: number | null; contentType: string | null; body: string | null; committed: boolean };
  exception: string | null;
  log: string[];
}

const L = { doDispatch: 935, getHandler: [950, 951], noHandler: [952, 953, 954], preHandle: [957], adapter: [961, 962], handle: [963], postHandle: [970], caught: [972, 973], result: [980], after: [980] };

const BOOKS: Record<number, { id: number; title: string; pages: number }> = { 42: { id: 42, title: "Dune", pages: 412 } };

export function run(path: string): TraceStep<MvcState>[] {
  const s: MvcState = {
    request: { method: "GET", path },
    active: "client",
    visited: [],
    handler: null,
    pathVars: null,
    response: { status: null, contentType: null, body: null, committed: false },
    exception: null,
    log: [],
  };
  const tr = new Tracer<MvcState>(() => clone(s));
  const at = (st: Stage) => {
    s.active = st;
    if (!s.visited.includes(st)) s.visited.push(st);
  };
  const log = (l: string) => s.log.push(l);

  log(`CLIENT: GET ${path}`);
  tr.emit(`GET ${path}`, `The client sends GET ${path} with "Accept: application/json".`);
  at("tomcat");
  tr.emit("Tomcat accepts it", "Tomcat's connector reads the HTTP request, picks a worker thread from its pool, and builds HttpServletRequest and HttpServletResponse objects. The URL matches the DispatcherServlet, which is mapped to \"/\" and so receives every request, but first the request passes through the servlet filters.");
  at("filter");
  log(`  Filter: before GET ${path}`);
  tr.emit("Filter (before)", "A jakarta.servlet.Filter runs before any Spring MVC code. It wraps the whole request: whatever it does before calling chain.doFilter() happens first, and whatever comes after runs once the response is done. Spring Security, CORS and logging filters work exactly here.");
  at("dispatcher");
  tr.emit("DispatcherServlet.doDispatch()", "The filter chain reaches the DispatcherServlet: Spring MVC's single front controller. Every request goes through doDispatch(), which decides which of your methods should handle it.", { codeLines: [L.doDispatch] });

  // Handler mapping
  at("mapping");
  const m = path.match(/^\/books\/([^/]+)$/);
  if (!m) {
    tr.emit("getHandler() → null", `getHandler() asks each HandlerMapping, mainly RequestMappingHandlerMapping, which knows every @GetMapping/@RequestMapping. Nothing matches ${path}: the only mapping is GET /books/{id}.`, { codeLines: L.getHandler });
    s.response = { status: 404, contentType: "text/html;charset=utf-8", body: "HTTP Status 404 – Not Found", committed: true };
    tr.emit("noHandlerFound → 404", "noHandlerFound() sends 404 and returns. No interceptor and no controller runs, because there is no handler to intercept. Tomcat renders its standard 404 error page.", { codeLines: L.noHandler });
    at("filter");
    log("  Filter: after (status 404)");
    tr.emit("Filter (after)", "Control returns up the stack into the filter, after its chain.doFilter() call. The filter sees the final status 404.");
    at("client");
    log(`CLIENT: <- 404 text/html;charset=utf-8 ${s.response.body}`);
    tr.emit("← 404", "The client receives 404 Not Found.");
    return tr.steps;
  }
  s.handler = "BookController#book(int)";
  s.pathVars = { id: m[1]! };
  tr.emit("getHandler() → BookController#book", `RequestMappingHandlerMapping matches the pattern /books/{id} and captures id = "${m[1]}" (still text). It returns a HandlerExecutionChain: the handler method plus the interceptors that apply to it.`, { codeLines: L.getHandler });

  at("interceptor");
  log("  Interceptor.preHandle (handler: BookController#book())");
  tr.emit("Interceptor.preHandle()", "applyPreHandle() calls each HandlerInterceptor's preHandle(). Unlike a filter, an interceptor knows which controller method will run. If any preHandle() returned false, processing would stop here.", { codeLines: L.preHandle });

  at("adapter");
  tr.emit("HandlerAdapter", "getHandlerAdapter() picks RequestMappingHandlerAdapter, the component that knows how to call an annotated controller method. ha.handle() does three jobs: resolve the method's arguments, call the method, and handle its return value.", { codeLines: [...L.adapter, ...L.handle] });

  const raw = m[1]!;
  const id = /^-?\d+$/.test(raw) ? Number(raw) : NaN;
  if (Number.isNaN(id)) {
    s.exception = "MethodArgumentTypeMismatchException";
    tr.emit("@PathVariable(\"id\") int → conversion fails", `Argument resolution: PathVariableMethodArgumentResolver must turn the text "${raw}" into an int, and it can't. It throws MethodArgumentTypeMismatchException before your method is ever called.`, { codeLines: [...L.handle, ...L.caught] });
    at("resolver");
    s.response = { status: 400, contentType: "text/html;charset=utf-8", body: "HTTP Status 400 – Bad Request", committed: true };
    tr.emit("Exception resolved → 400", "doDispatch() catches the exception and skips postHandle(). processDispatchResult() asks the HandlerExceptionResolvers. There's no @ExceptionHandler for this type, so Spring's DefaultHandlerExceptionResolver maps it to 400 Bad Request.", { codeLines: L.result });
  } else {
    at("controller");
    log(`  BookController.book(id=${id})`);
    tr.emit(`book(id = ${id})`, `PathVariableMethodArgumentResolver converts "${raw}" to the int ${id}, and the adapter calls your controller method book(${id}) by reflection. This is the only part of the request that is your code.`, { codeLines: L.handle });
    const book = BOOKS[id];
    if (!book) {
      s.exception = "BookNotFound";
      tr.emit("throws BookNotFound", `There's no book ${id}, so the method throws BookNotFound. The exception travels back out of ha.handle(), and doDispatch() catches it (dispatchException).`, { codeLines: L.caught });
      at("resolver");
      log(`  @ExceptionHandler notFound(No book ${id})`);
      s.response = { status: 404, contentType: "application/json", body: `{"error":"No book ${id}"}`, committed: true };
      tr.emit("@ExceptionHandler → 404 JSON", "postHandle() is skipped, because the handler didn't complete normally. processDispatchResult() asks the exception resolvers; ExceptionHandlerExceptionResolver finds the @ExceptionHandler(BookNotFound.class) method in the @RestControllerAdvice. Its @ResponseStatus(NOT_FOUND) and return value become a 404 JSON response.", { codeLines: L.result });
    } else {
      at("converter");
      const json = JSON.stringify(book);
      s.response = { status: 200, contentType: "application/json", body: json, committed: true };
      tr.emit("Return value → JSON", `The method returns a Book record. Because the class is a @RestController (which implies @ResponseBody), RequestResponseBodyMethodProcessor chooses an HttpMessageConverter for "application/json" (Jackson 3 in Spring 7), which writes ${json} straight into the response. The response is committed now, inside ha.handle().`, { codeLines: L.handle });
      at("interceptor");
      log("  Interceptor.postHandle");
      tr.emit("Interceptor.postHandle()", "applyPostHandle() calls postHandle(). For @ResponseBody methods the body is already written and committed, so postHandle() can no longer change it. That's why Spring's documentation recommends other hooks (such as ResponseBodyAdvice) for changing the body.", { codeLines: L.postHandle });
    }
  }

  at("interceptor");
  log("  Interceptor.afterCompletion");
  tr.emit("Interceptor.afterCompletion()", `afterCompletion() always runs once preHandle() has returned true, even after an exception. Here its exception argument is null${s.exception ? `: the ${s.exception} was already resolved into a response` : ""}. It's the place for clean-up such as timing or releasing resources.`, { codeLines: L.after });
  at("filter");
  log(`  Filter: after (status ${s.response.status})`);
  tr.emit("Filter (after)", `doDispatch() returns, and control unwinds back into the filter, which sees status ${s.response.status}.`);
  at("client");
  log(`CLIENT: <- ${s.response.status} ${s.response.contentType} ${s.response.body}`);
  tr.emit(`← ${s.response.status}`, `The client receives ${s.response.status} with ${s.response.contentType}${s.response.body?.startsWith("{") ? `: ${s.response.body}` : ""}.`);
  return tr.steps;
}

export const PRESETS = [
  { name: "GET /books/42 (found)", path: "/books/42" },
  { name: "GET /books/999 (controller throws)", path: "/books/999" },
  { name: "GET /books/abc (can't convert id)", path: "/books/abc" },
  { name: "GET /authors/7 (no handler)", path: "/authors/7" },
];
