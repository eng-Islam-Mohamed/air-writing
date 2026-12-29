// The young voice. A phrase is made once by OpenRouter, saved, and read from disk ever after.
import fs from "node:fs/promises";
import path from "node:path";
import { ROOT, KEY, env, Problem, problemFor } from "./settings.js";
import { clipName } from "./public/lessons.js";

// The first model costs nothing but may be busy. Then the same model is asked for a very small price.
const MODELS = (env.VOICE_MODEL || "fish-audio/s3-pro:free,fish-audio/s3-pro").split(",").map((m) => m.trim());
const RECORDED_VOICE = "child"; // the voice of the clips in public/voice
const VOICE = env.VOICE || RECORDED_VOICE;
const API = process.env.AIRWRITING_VOICE_API || "https://openrouter.ai/api/v1/audio/speech";
// New words are private to this computer: this folder is never published.
const FOLDER = path.join(ROOT, "voice", VOICE.replace(/[^A-Za-z0-9_-]/g, "_"));
const making = new Map();

// The child does not exist: its voice was made by a computer. This sample keeps it always the same child.
const SAMPLE = path.join(ROOT, "child.mp3");
const SAMPLE_WORDS = "Hi! I'm Emma, and I'm six. Um, do you want to play with me? Do you want to play with me? Look, I drew a big cat today! Now it's your turn. Yay, you did it! That's so good!";

// Single letters are easy to misread, so some names are spelled out. Joy stands in
// brackets, and only where it belongs: a child who is always excited sounds like a cartoon.
const NAMES = { K: "Kay", U: "You", Y: "Why", Z: "Zed" };
const mood = (text) => (/^(yay|woo|wow|hooray|yes)/i.test(text) ? "[happy] " : "");
export const script = (text) => {
  const spoken = text.replace(/\b[KUYZ]\b/g, (c) => NAMES[c]).replace(/([a-z])$/i, "$1.");
  return mood(text) + spoken[0].toUpperCase() + spoken.slice(1);
};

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

async function ask(model, text, sample) {
  const res = await fetch(API, {
    method: "POST",
    signal: AbortSignal.timeout(15_000),
    headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model, input: script(text), response_format: "mp3", input_references: [
      { type: "input_audio", input_audio: { data: `data:audio/mpeg;base64,${sample}` } },
      { type: "text", text: SAMPLE_WORDS },
    ] }),
  });
  if (!res.ok) throw problemFor(res.status);
  return Buffer.from(await res.arrayBuffer());
}

async function fetchClip(text, file) {
  if (!KEY) throw new Problem("nokey", 503);
  const sample = (await fs.readFile(SAMPLE)).toString("base64");
  let audio, problem;
  for (const model of MODELS) {
    try { audio = await ask(model, text, sample); break; } catch (e) { problem = e instanceof Problem ? e : new Problem("offline"); }
  }
  if (!audio) throw problem;
  if (audio.length < 1000) throw new Problem("reader");
  await fs.mkdir(FOLDER, { recursive: true });
  // Written under another name first, so a power cut never leaves half a clip behind.
  await fs.writeFile(`${file}.part`, audio);
  await fs.rename(`${file}.part`, file);
  return audio;
}
