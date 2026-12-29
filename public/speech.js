// The child who speaks. Every sentence is a recording: the lessons and many school words bring theirs
// along, and on the teacher's computer the server makes a recording for a new word once and keeps it.
import { RECORDED, clipName } from "./lessons.js";

const LOCAL = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
const brought = new Set(RECORDED.map(clipName));
const clips = new Map(); // text -> promise of a sound address, or null when it cannot be had
const player = new Audio();
let turn = 0;

export const voice = { on: true, speaking: false, missing: () => {} };

export function clip(text) {
  if (!clips.has(text)) {
    const sound = brought.has(clipName(text)) ? fetch(`voice/${clipName(text)}`)
      : LOCAL ? fetch("/api/voice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) }) : Promise.reject();
    clips.set(text, sound
      .then(async (r) => (r.ok ? URL.createObjectURL(await r.blob()) : null))
      .catch(() => null)
      .then((address) => { if (!address) clips.delete(text); return address; }));
  }
  return clips.get(text);
}

export function hush() {
  turn++;
  voice.speaking = false;
  player.pause();
}

export async function speak(...phrases) {
  hush();
  if (!voice.on) return;
  const mine = turn;
  voice.speaking = true;
  for (const text of phrases.filter(Boolean)) {
    const address = await clip(text);
    if (mine !== turn) return;
    if (address) {
      player.src = address;
      await new Promise((done) => { player.onended = player.onerror = player.onpause = done; player.play().catch(done); });
    } else voice.missing(text); // better no voice than the voice of a machine
    if (mine !== turn) return;
  }
  voice.speaking = false;
}
