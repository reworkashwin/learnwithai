/**
 * An HTTP/1.1 exchange over one TCP connection (RFC 9110 / RFC 9112): connect,
 * request bytes, server reads to the empty line, routing, response with a Content-Length
 * in BYTES, and either close or keep-alive for another request.
 * Default messages are byte-identical to the real exchange in
 * examples/networking/http/what-http-is/RawHttpExchange (see http.test.ts).
 */
import { InputError, Tracer, clone, type SimulationMeta, type TraceStep } from "./types";

export const meta: SimulationMeta = {
  id: "http-request-response",
  title: "An HTTP/1.1 request and response, byte by byte",
  fidelity: "spec",
  fidelityNote: "Message format per RFC 9112; the default messages are byte-identical to a real Java socket exchange. The TCP handshake and timing are simplified.",
  verifiedAgainst: "RFC 9112 + a real JDK 21 socket exchange",
};

export interface HttpRequestSpec {
  method: "GET" | "POST" | "DELETE";
  path: string;
  body?: string;
  keepAlive: boolean;
}

export interface Message {
  dir: "request" | "response";
  text: string; // with real \r\n
  bytes: number;
}

export interface HttpState {
  connection: "closed" | "connecting" | "open";
  handshake: boolean;
  messages: Message[];
  current: Message | null;
  serverRead: string | null;
  route: string | null;
  requestsOnConnection: number;
  arrows: { from: "Client" | "Server"; label: string; kind: "request" | "response" | "control" }[];
}

const enc = new TextEncoder();
export const byteLength = (s: string) => enc.encode(s).length;

export function buildRequest(r: HttpRequestSpec): string {
  const headers = [`Host: bookshelf.local`, `Accept: ${r.method === "POST" ? "application/json" : "text/plain"}`];
  if (r.body !== undefined) headers.push("Content-Type: application/json", `Content-Length: ${byteLength(r.body)}`);
  headers.push(`Connection: ${r.keepAlive ? "keep-alive" : "close"}`);
  return `${r.method} ${r.path} HTTP/1.1\r\n${headers.map((h) => `${h}\r\n`).join("")}\r\n${r.body ?? ""}`;
}

export function route(r: HttpRequestSpec): { status: number; reason: string; type: string; body: string; headers?: string[] } {
  if (r.method === "GET" && r.path === "/books/42") return { status: 200, reason: "OK", type: "text/plain; charset=UTF-8", body: "Dune by Frank Herbert, 412 pages" };
  if (r.method === "POST" && /^\/books\/42\/reviews$/.test(r.path)) return { status: 201, reason: "Created", type: "application/json", body: '{"saved":true}' };
  // RFC 9110 §15.5.6: "The origin server MUST generate an Allow header field in a 405 response".
  if (r.method === "DELETE") return { status: 405, reason: "Method Not Allowed", type: "text/plain; charset=UTF-8", body: "DELETE is not allowed here", headers: ["Allow: GET, POST"] };
  return { status: 404, reason: "Not Found", type: "text/plain; charset=UTF-8", body: "No such book" };
}

export function buildResponse(res: ReturnType<typeof route>, keepAlive: boolean): string {
  const extra = (res.headers ?? []).map((h) => `${h}\r\n`).join("");
  return `HTTP/1.1 ${res.status} ${res.reason}\r\nContent-Type: ${res.type}\r\n${extra}Content-Length: ${byteLength(res.body)}\r\nConnection: ${keepAlive ? "keep-alive" : "close"}\r\n\r\n${res.body}`;
}

export function parseRequests(src: string): HttpRequestSpec[] {
  const out: HttpRequestSpec[] = [];
  src.split("\n").forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith("//")) return;
    const m = line.match(/^(GET|POST|DELETE)\s+(\/\S*)(?:\s+body=(\S.*?))?(\s+keep-alive)?$/);
    if (!m) throw new InputError(`Line ${i + 1}: write e.g. "GET /books/42", "GET /books/42 keep-alive" or "POST /books/42/reviews body={"rating":5}"`);
    out.push({ method: m[1] as HttpRequestSpec["method"], path: m[2]!, body: m[3], keepAlive: Boolean(m[4]) });
  });
  if (!out.length) throw new InputError("Add at least one request.");
  if (out.length > 5) throw new InputError("Please use at most 5 requests.");
  return out;
}

export function run(reqs: HttpRequestSpec[]): TraceStep<HttpState>[] {
  const s: HttpState = { connection: "closed", handshake: false, messages: [], current: null, serverRead: null, route: null, requestsOnConnection: 0, arrows: [] };
  const tr = new Tracer<HttpState>(() => clone(s));
  tr.emit("Nothing connected yet", "The server is listening on its port; the client hasn't connected. HTTP can't send anything until a TCP connection exists.");

  reqs.forEach((r, n) => {
    if (s.connection === "closed") {
      s.connection = "open";
      s.handshake = true;
      s.requestsOnConnection = 0;
      s.arrows.push({ from: "Client", label: "TCP handshake (SYN → SYN-ACK → ACK)", kind: "control" });
      tr.emit("TCP connect", "The client opens a TCP connection. The two operating systems exchange the three handshake packets, and now there's a reliable byte pipe in each direction. Still no HTTP: this is the same for any TCP protocol.", { fidelity: "model" });
    } else {
      tr.emit("Reuse the open connection", `The previous response said "Connection: keep-alive", so the client sends request ${n + 1} on the same TCP connection, with no new handshake. This is HTTP/1.1's default behavior, and it saves a round trip per request.`);
    }
    const text = buildRequest(r);
    const msg: Message = { dir: "request", text, bytes: byteLength(text) };
    s.messages.push(msg);
    s.current = msg;
    s.requestsOnConnection++;
    s.arrows.push({ from: "Client", label: `${r.method} ${r.path} (${msg.bytes} bytes)`, kind: "request" });
    tr.emit(
      `${r.method} ${r.path}: ${msg.bytes} bytes sent`,
      `The client writes the request: the request-line "${r.method} ${r.path} HTTP/1.1", the headers (including the mandatory Host), an empty line${r.body !== undefined ? `, then a ${byteLength(r.body)}-byte body (Content-Length says exactly how many bytes)` : ""}. Everything is plain text encoded as bytes: ${msg.bytes} in total.`,
    );
    const headerEnd = text.indexOf("\r\n\r\n") + 4;
    s.serverRead = text.slice(0, headerEnd);
    tr.emit("Server reads to the empty line", `The server reads bytes until it sees \\r\\n\\r\\n (${headerEnd} bytes): the end of the headers. ${r.body !== undefined ? `Because Content-Length is ${byteLength(r.body)}, it then reads exactly that many more bytes as the body.` : "There's no Content-Length or Transfer-Encoding, so a request has no body, and the server knows the request is complete."}`);
    const res = route(r);
    s.route = `${r.method} ${r.path} → ${res.status} ${res.reason}`;
    tr.emit(`Route → ${res.status}`, `The server looks at the method and target and decides the answer: ${res.status} ${res.reason}. The status code is the machine-readable result; the reason phrase is just for humans.${res.status === 405 ? " A 405 must also list the methods that are allowed, in an Allow header (RFC 9110 §15.5.6)." : ""}`);
    const keep = r.keepAlive && n < reqs.length - 1 ? true : r.keepAlive;
    const resText = buildResponse(res, keep);
    const rmsg: Message = { dir: "response", text: resText, bytes: byteLength(resText) };
    s.messages.push(rmsg);
    s.current = rmsg;
    s.arrows.push({ from: "Server", label: `${res.status} ${res.reason} (${rmsg.bytes} bytes)`, kind: "response" });
    tr.emit(
      `${res.status} ${res.reason}: ${rmsg.bytes} bytes back`,
      `The server writes the status-line, headers, the empty line and the body. Content-Length is ${byteLength(res.body)}: the body's size in BYTES (UTF-8), so the client knows exactly where the response ends${/[^\x00-\x7f]/.test(res.body) ? " (some characters here take more than one byte)" : ""}.`,
    );
    if (!r.keepAlive) {
      s.connection = "closed";
      s.arrows.push({ from: "Server", label: "close connection (FIN)", kind: "control" });
      tr.emit("Connection closed", `The request said "Connection: close", so after this response the connection is closed. ${n < reqs.length - 1 ? "The next request will need a brand-new TCP connection and handshake." : "The conversation is over."}`, { fidelity: "model" });
    } else {
      tr.emit("Connection stays open", `"Connection: keep-alive": the TCP connection stays open after the response${n === reqs.length - 1 ? ". With no more requests, an idle connection is eventually closed by a timeout on either side" : ", ready for the next request"}.`);
    }
  });
  return tr.steps;
}

export const PRESETS = [
  { name: "The lesson: GET /books/42, then close", src: "GET /books/42" },
  { name: "Not found: GET /books/999", src: "GET /books/999" },
  { name: "Keep-alive: two requests, one connection", src: "GET /books/42 keep-alive\nGET /books/999" },
  { name: "POST with a JSON body", src: 'POST /books/42/reviews body={"rating":5,"text":"Great!"}' },
  { name: "Bytes vs characters: a body with é", src: 'POST /books/42/reviews body={"text":"Café"}' },
];
