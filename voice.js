// The young voice. A phrase is made once by OpenRouter, saved, and read from disk ever after.
import fs from "node:fs/promises";
import path from "node:path";
import { ROOT, KEY, env, Problem, problemFor } from "./settings.js";
import { clipName } from "./public/lessons.js";

const MODEL = env.VOICE_MODEL || "minimax/speech-2.8-turbo";
const RECORDED_VOICE = "English_PlayfulGirl"; // the voice of the clips in public/voice
const VOICE = env.VOICE || RECORDED_VOICE;
const API = process.env.AIRWRITING_VOICE_API || "https://openrouter.ai/api/v1/audio/speech";
// New words are private to this computer: this folder is never published.
const FOLDER = path.join(ROOT, "voice", VOICE.replace(/[^A-Za-z0-9_-]/g, "_"));
const making = new Map();

// The voice misreads some single letters, so their names are spelled out for it.
const NAMES = { K: "Kay", U: "You", Y: "Why", Z: "Zed" };
const script = (text) => text.replace(/\b[KUYZ]\b/g, (c) => NAMES[c]).replace(/([a-z])$/i, "$1.");

export const speakable = (text) => typeof text === "string" && /^[A-Za-z][A-Za-z' .,!?]{0,59}$/.test(text);
const fileFor = (text) => path.join(FOLDER, clipName(text));

export async function savedClip(text) {
  const places = [fileFor(text), ...(VOICE === RECORDED_VOICE ? [path.join(ROOT, "public", "voice", clipName(text))] : [])];
  for (const file of places) {
    const audio = await fs.readFile(file).catch(() => null);
    if (audio) return audio;
  }
  return null;
}

export function makeClip(text) {
  const file = fileFor(text);
  if (!making.has(file)) making.set(file, fetchClip(text, file).finally(() => making.delete(file)));
  return making.get(file);
}

async function fetchClip(text, file) {
  if (!KEY) throw new Problem("nokey", 503);
  let audio;
  try {
    const res = await fetch(API, {
      method: "POST",
      signal: AbortSignal.timeout(15_000),
      headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: MODEL, voice: VOICE, input: script(text), response_format: "mp3", speed: 0.85 }),
    });
    if (!res.ok) throw problemFor(res.status);
    audio = Buffer.from(await res.arrayBuffer());
  } catch (e) {
    throw e instanceof Problem ? e : new Problem("offline");
  }
  if (audio.length < 1000) throw new Problem("reader");
  await fs.mkdir(FOLDER, { recursive: true });
  // Written under another name first, so a power cut never leaves half a clip behind.
  await fs.writeFile(`${file}.part`, audio);
  await fs.rename(`${file}.part`, file);
  return audio;
}
