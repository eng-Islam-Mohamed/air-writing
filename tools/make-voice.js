// Makes every lesson phrase in the chosen voice, skipping those already saved.
import { RECORDED } from "../public/lessons.js";
import { savedClip, makeClip } from "../voice.js";

const wanted = RECORDED;
let made = 0, kept = 0;
const failed = [];
const queue = [...wanted];
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let text; (text = queue.shift());) {
    if (await savedClip(text)) { kept++; continue; }
    try { await makeClip(text); made++; } catch (e) { failed.push(`${text} (${e.code})`); }
  }
}));
console.log(`${wanted.length} phrases: ${made} made, ${kept} already saved, ${failed.length} failed.`);
if (failed.length) { console.log(failed.join("\n")); process.exitCode = 1; }
