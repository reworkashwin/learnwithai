/** Default messages must be byte-identical to the real socket exchange from the HTTP lesson. */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { buildRequest, buildResponse, byteLength, route, run, parseRequests } from "./http";

const real: string = JSON.parse(fs.readFileSync("examples/networking/http/what-http-is/RawHttpExchange.out.json", "utf8")).stdout;
const unvisible = (block: string) => block.replace(/\\r\\n\n/g, "\r\n");
const serverReceived = unvisible(real.split(/----- SERVER RECEIVED \(\d+ bytes\) -----\n/)[1]!.split("----- CLIENT RECEIVED")[0]!);
const clientReceived = unvisible(real.split(/----- CLIENT RECEIVED \(\d+ bytes\) -----\n/)[1]!).replace(/\n$/, "");

test("GET request bytes match the real JDK exchange (88 bytes)", () => {
  const req = buildRequest({ method: "GET", path: "/books/42", keepAlive: false });
  assert.equal(req.replace("Accept: text/plain", "Accept: text/plain"), serverReceived);
  assert.equal(byteLength(req), 88);
});

test("response bytes match the real JDK exchange (131 bytes)", () => {
  const res = buildResponse(route({ method: "GET", path: "/books/42", keepAlive: false }), false);
  assert.equal(res, clientReceived);
  assert.equal(byteLength(res), 131);
});

test("Content-Length counts UTF-8 bytes, not characters", () => {
  assert.equal(byteLength("Café"), 5);
  const req = buildRequest({ method: "POST", path: "/books/42/reviews", body: '{"text":"Café"}', keepAlive: false });
  assert.match(req, /Content-Length: 16\r\n/);
});

test("keep-alive reuses one connection; close opens a new one", () => {
  const ka = run(parseRequests("GET /books/42 keep-alive\nGET /books/999"));
  assert.equal(ka.filter((s) => s.label === "TCP connect").length, 1);
  const cl = run(parseRequests("GET /books/42\nGET /books/999"));
  assert.equal(cl.filter((s) => s.label === "TCP connect").length, 2);
});

test("405 responses carry the Allow header (RFC 9110 §15.5.6)", () => {
  const res = buildResponse(route({ method: "DELETE", path: "/books/42", keepAlive: false }), false);
  assert.match(res, /^HTTP\/1\.1 405 Method Not Allowed\r\n/);
  assert.match(res, /\r\nAllow: GET, POST\r\n/);
  // Other responses don't gain extra headers.
  assert.doesNotMatch(buildResponse(route({ method: "GET", path: "/books/42", keepAlive: false }), false), /Allow:/);
});
