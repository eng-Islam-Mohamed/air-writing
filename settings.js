import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.dirname(fileURLToPath(import.meta.url));

export const env = {};
try {
  for (const line of fs.readFileSync(path.join(ROOT, ".env"), "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m) env[m[1]] = m[2];
  }
} catch { /* No .env: the page still works, reading by AI does not. */ }

export const KEY = env.OPENROUTER_API_KEY || "";

export class Problem extends Error {
  constructor(code, status = 502) { super(code); this.code = code; this.status = status; }
}
export const problemFor = (status) => new Problem({ 401: "key", 402: "credit", 403: "key", 429: "busy" }[status] || "reader");
