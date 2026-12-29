// Small local server: serves the page and keeps the OpenRouter key out of the browser.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { ROOT, KEY, env, Problem, problemFor } from "./settings.js";
import { speakable, savedClip, makeClip } from "./voice.js";
import { readLessons, saveLessons, savePicture, pictureFile } from "./pictures.js";

const PUBLIC = path.join(ROOT, "public");
const PORT = Number(process.env.AIRWRITING_PORT || env.PORT) || 8765;
const MODELS = [env.MODEL || "google/gemini-2.5-flash-lite", env.SECOND_MODEL].filter(Boolean);
const API = process.env.AIRWRITING_API || "https://openrouter.ai/api/v1/chat/completions";
const HOSTS = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`]);
const MAX_BODY = 1_500_000;
const MAX_PER_MINUTE = 40;

const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".wasm": "application/wasm", ".woff2": "font/woff2", ".task": "application/octet-stream",
  ".svg": "image/svg+xml", ".mp3": "audio/mpeg", ".jpg": "image/jpeg",
};

const HEADERS = {
  // connect-src 'self' means the page itself cannot send camera data anywhere else.
  "Content-Security-Policy": "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' blob:; worker-src 'self' blob:; connect-src 'self' blob: data:; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Cross-Origin-Resource-Policy": "same-origin", // another site cannot show the teacher's pictures
  "Cache-Control": "no-cache",
};

// The teacher's games are single files with everything inside them. They may run their own code and
// may stand in a frame of our own page, but they cannot reach anything outside.
const GAME = { "Content-Security-Policy": "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; frame-ancestors 'self'; base-uri 'none'; form-action 'none'" };

// Readers sometimes return a digit for a wobbly letter. Pupils only write letters here.
const DIGITS = { 0: "o", 1: "l", 4: "u", 5: "s", 6: "b", 8: "b", 9: "g" };
export const clean = (s) => String(s).toLowerCase().replace(/[0145689]/g, (d) => DIGITS[d]).replace(/[^a-z]/g, "");

export function matches(reading, expected) {
  const a = clean(reading), b = clean(expected);
  if (a === b) return true;
  return b.length === 1 && a.length === 1 && "il".includes(a) && "il".includes(b);
}

const prompt = (single, cursive) =>
  `A child learning English wrote ${single ? "one letter of the alphabet" : "one or more words"} in the air with a finger, so the lines are wobbly. ` +
  (cursive ? "It is joined cursive handwriting as taught in French schools: tall loops on b, f, h, k and l, small loops on r and s. " : "") +
  "Read the letters exactly as written, left to right. There are no digits. Do not correct spelling: it may be misspelled. " +
  "Reply with only the letters you see, nothing else. If it is a scribble with no readable letters, reply with a single question mark.";

async function readWith(model, image, single, cursive) {
  let res;
  try {
    res = await fetch(API, {
      method: "POST",
      signal: AbortSignal.timeout(12_000),
      headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model, temperature: 0, max_tokens: 60, reasoning: { enabled: false },
        messages: [{ role: "user", content: [{ type: "text", text: prompt(single, cursive) }, { type: "image_url", image_url: { url: image } }] }],
      }),
    });
  } catch (e) {
    throw new Problem(e.name === "TimeoutError" ? "slow" : "offline");
  }
  if (!res.ok) throw problemFor(res.status);
  const data = await res.json().catch(() => null);
  const text = data?.choices?.[0]?.message?.content;
  if (typeof text !== "string") throw new Problem("reader");
  return text.trim().slice(0, 80);
}

// The expected answer is never told to the reader, so it cannot be tempted to agree with it.
async function readDrawing(image, expected, cursive) {
  const single = expected.length === 1;
  let first = null, problem = null;
  for (const model of MODELS) {
    try {
      const reading = await readWith(model, image, single, cursive);
      if (!expected || matches(reading, expected)) return { correct: Boolean(expected), reading: expected ? clean(expected) : reading };
      if (!clean(first ?? "")) first = reading;
    } catch (e) {
      problem = e;
      if (e.code === "key" || e.code === "credit") break;
    }
  }
  if (first === null) throw problem;
  return { correct: false, reading: clean(first) };
}

// A guard on the credit: a stuck key or a loop cannot send endless paid requests.
const recent = { read: [], voice: [] };
function checkRate(kind) {
  const now = Date.now();
  recent[kind] = recent[kind].filter((t) => now - t < 60_000);
  if (recent[kind].length >= MAX_PER_MINUTE) throw new Problem("busy", 429);
  recent[kind].push(now);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const parts = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > MAX_BODY) { reject(new Problem("size", 413)); req.resume(); return; }
      parts.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(parts).toString("utf8")));
    req.on("error", reject);
  });
}

function json(res, status, body) {
  res.writeHead(status, { ...HEADERS, "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

async function sendVoice(res, text) {
  if (!speakable(text)) throw new Problem("request", 400);
  let audio = await savedClip(text);
  if (!audio) { checkRate("voice"); audio = await makeClip(text); }
  res.writeHead(200, { ...HEADERS, "Content-Type": "audio/mpeg", "Content-Length": audio.length });
  res.end(audio);
}

async function api(req, res, url) {
  if (url.pathname === "/api/status") return json(res, 200, { app: "air-writing", reader: Boolean(KEY) });
  const wantsVoice = url.pathname === "/api/voice", wantsPictures = url.pathname === "/api/pictures";
  if (wantsPictures && req.method === "GET") return json(res, 200, { lessons: await readLessons() });
  const known = wantsPictures ? ["POST", "PUT"] : wantsVoice || url.pathname === "/api/read" ? ["POST"] : [];
  if (!known.includes(req.method)) return json(res, 404, { error: "missing" });
  // Only our own page may spend the key or change the pictures.
  const origin = req.headers.origin;
  if (!origin || !HOSTS.has(origin.replace(/^http:\/\//, ""))) return json(res, 403, { error: "origin" });
  let body;
  try { body = JSON.parse(await readBody(req)); } catch (e) { throw e instanceof Problem ? e : new Problem("request", 400); }
  if (wantsVoice) return sendVoice(res, body?.text);
  if (wantsPictures && req.method === "POST") return json(res, 200, { file: await savePicture(body?.image) });
  if (wantsPictures) { await saveLessons(body?.lessons); return json(res, 200, { saved: true }); }
  if (!KEY) throw new Problem("nokey", 503);
  const { image, expected = "", style } = body ?? {};
  if (typeof image !== "string" || !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(image) || typeof expected !== "string" || expected.length > 60) throw new Problem("request", 400);
  checkRate("read");
  json(res, 200, await readDrawing(image, expected.trim(), style === "cursive"));
}

function serveFile(req, res, url) {
  let name;
  try { name = decodeURIComponent(url.pathname); } catch { return json(res, 400, { error: "request" }); }
  const own = name.startsWith("/pictures/"); // a picture of the teacher, kept outside the public folder
  const file = own ? pictureFile(name.slice(10)) : path.join(PUBLIC, name === "/" ? "index.html" : name);
  if (!file || (!own && !file.startsWith(PUBLIC + path.sep))) return json(res, 403, { error: "path" });
  fs.stat(file, (err, stat) => {
    if (err || !stat.isFile()) return json(res, 404, { error: "missing" });
    const cache = name.startsWith("/vendor/") || name.startsWith("/fonts/") ? { "Cache-Control": "max-age=604800" } : {};
    res.writeHead(200, { ...HEADERS, ...cache, ...(/^\/games\/[^/]+\.html$/.test(name) ? GAME : {}), "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Content-Length": stat.size });
    fs.createReadStream(file).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  if (!HOSTS.has(req.headers.host)) return json(res, 403, { error: "host" });
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (!url.pathname.startsWith("/api/")) return serveFile(req, res, url);
  try { await api(req, res, url); } catch (e) {
    if (!(e instanceof Problem)) console.error(e);
    json(res, e.status || 500, { error: e.code || "server" });
  }
});

// Start.bat asks for the page to be opened once the server is ready.
function openPage() {
  if (process.argv.includes("--open") && process.platform === "win32") spawn("cmd", ["/c", "start", "", `http://localhost:${PORT}`], { stdio: "ignore", windowsHide: true });
}

server.on("error", (e) => {
  if (e.code === "EADDRINUSE") { openPage(); console.log(`Air Writing seems to be open already: http://localhost:${PORT}`); }
  else console.error(e.message);
  setTimeout(() => process.exit(1), 1500);
});
server.listen(PORT, "127.0.0.1", () => {
  console.log(`Air Writing is running: http://localhost:${PORT}`);
  console.log("Keep this window open during the lesson. Close it to stop.");
  openPage();
  if (!KEY) console.log("No OpenRouter key in .env: only the shapes of the letters are checked, not by AI.");
});
