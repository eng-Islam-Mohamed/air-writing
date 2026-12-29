import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { spawn } from "node:child_process";
import { GAMES } from "../public/gamelist.js";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PORT = 18765, HOST = `localhost:${PORT}`;
const album = fs.mkdtempSync(path.join(os.tmpdir(), "air-writing-")); // never the real pictures of a teacher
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
    env: { ...process.env, AIRWRITING_PORT: String(PORT), AIRWRITING_API: "http://127.0.0.1:9/x", AIRWRITING_VOICE_API: "http://127.0.0.1:9/x", AIRWRITING_PICTURES: album },
  });
  await new Promise((ready) => server.stdout.on("data", (d) => String(d).includes("running") && ready()));
});
after(() => { server.kill(); fs.rmSync(album, { recursive: true, force: true }); });

test("serves the page with a strict security policy", async () => {
  const { status, headers } = await ask("/");
  assert.equal(status, 200);
  assert.match(headers["content-security-policy"], /connect-src 'self'/);
});

test("a game may run its own code, but reaches nothing outside", async () => {
  const { status, headers } = await ask("/games/drag-match.html");
  assert.equal(status, 200);
  assert.match(headers["content-security-policy"], /default-src 'none'; script-src 'unsafe-inline'/);
  assert.match(headers["content-security-policy"], /frame-ancestors 'self'/);
  assert.doesNotMatch((await ask("/games.html")).headers["content-security-policy"], /script-src[^;]*unsafe-inline/);
});

test("every game in the list has its file and its picture", () => {
  for (const { id } of GAMES) for (const end of ["html", "jpg"]) assert.ok(fs.existsSync(new URL(`../public/games/${id}.${end}`, import.meta.url)), `${id}.${end}`);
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

const own = { Origin: `http://${HOST}` };
const send = (method, body, headers = own) => ask("/api/pictures", { method, headers, body: JSON.stringify(body) });
const JPEG = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]).toString("base64")}`;

test("a picture lesson is kept, shown, and removed again", async () => {
  assert.deepEqual(JSON.parse((await ask("/api/pictures")).body), { lessons: [] });
  const { file } = JSON.parse((await send("POST", { image: JPEG })).body);
  const lessons = [{ name: "The house", pictures: [{ file, word: "kitchen" }] }];
  assert.equal((await send("PUT", { lessons })).status, 200);
  assert.deepEqual(JSON.parse((await ask("/api/pictures")).body), { lessons });
  const shown = await ask(`/pictures/${file}`);
  assert.equal(shown.headers["content-type"], "image/jpeg");
  assert.equal(shown.body.length, 8);
  await send("PUT", { lessons: [{ name: "The house", pictures: [] }] });
  assert.equal((await ask(`/pictures/${file}`)).status, 404);
});

test("only this page can change the pictures, and only pictures are accepted", async () => {
  assert.equal((await send("PUT", { lessons: [] }, { Origin: "http://evil.example" })).status, 403);
  assert.equal((await send("POST", { image: "data:text/html;base64,PGI+" })).status, 400);
  assert.equal((await send("POST", { image: `data:image/jpeg;base64,${Buffer.from("not a picture").toString("base64")}` })).status, 400);
  assert.equal((await send("PUT", { lessons: [{ name: "x", pictures: [{ file: "../../.env", word: "a" }] }] })).status, 400);
  for (const path of ["/pictures/list.json", "/pictures/..%2f..%2f.env"]) assert.equal((await ask(path)).status, 403, path);
});

test("a damaged list is reported and never overwritten", async () => {
  fs.writeFileSync(path.join(album, "list.json"), "{ half");
  assert.equal((await ask("/api/pictures")).status, 500);
  assert.equal((await send("PUT", { lessons: [] })).status, 500);
  assert.equal(fs.readFileSync(path.join(album, "list.json"), "utf8"), "{ half");
});
