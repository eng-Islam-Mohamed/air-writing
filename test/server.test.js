import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const PORT = 18765, HOST = `localhost:${PORT}`;
let server;

const ask = (path, { method = "GET", headers = {}, body } = {}) => new Promise((done, fail) => {
  const req = http.request({ host: "127.0.0.1", port: PORT, path, method, headers: { Host: HOST, ...headers } }, (res) => {
    const parts = [];
    res.on("data", (c) => parts.push(c)).on("end", () => done({ status: res.statusCode, headers: res.headers, body: Buffer.concat(parts) }));
  });
  req.on("error", fail);
  req.end(body);
});

before(async () => {
  // The address of the AI leads nowhere, so a test can never spend money.
  server = spawn(process.execPath, [fileURLToPath(new URL("../server.js", import.meta.url))], {
    env: { ...process.env, AIRWRITING_PORT: String(PORT), AIRWRITING_API: "http://127.0.0.1:9/x", AIRWRITING_VOICE_API: "http://127.0.0.1:9/x" },
  });
  await new Promise((ready) => server.stdout.on("data", (d) => String(d).includes("running") && ready()));
});
after(() => server.kill());

test("serves the page with a strict security policy", async () => {
  const { status, headers } = await ask("/");
  assert.equal(status, 200);
  assert.match(headers["content-security-policy"], /connect-src 'self'/);
});

test("never leaves the public folder", async () => {
  for (const path of ["/../.env", "/..%2f.env", "/%2e%2e/settings.js", "/..%5csettings.js"]) assert.ok((await ask(path)).status >= 400, path);
});

test("refuses other sites and other host names", async () => {
  assert.equal((await ask("/", { headers: { Host: "evil.example" } })).status, 403);
  assert.equal((await ask("/api/read", { method: "POST", body: "{}" })).status, 403);
  assert.equal((await ask("/api/read", { method: "POST", headers: { Origin: "http://evil.example" }, body: "{}" })).status, 403);
});

test("lesson words are spoken from the saved clips", async () => {
  const { status, headers, body } = await ask("/api/voice", { method: "POST", headers: { Origin: `http://${HOST}` }, body: JSON.stringify({ text: "cat" }) });
  assert.equal(status, 200);
  assert.equal(headers["content-type"], "audio/mpeg");
  assert.ok(body.length > 5000);
});
