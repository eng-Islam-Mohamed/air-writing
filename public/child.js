// The child plays along in the games: is happy about a right answer, comforts after a wrong one, says
// the words that are taken, and calls the pupil who waits too long. The games are watched from outside.
import { PLAY } from "./lessons.js";
import { voice, clip, speak } from "./speech.js";

const IDLE_MS = 14_000, CALL_AGAIN_MS = 28_000;
const last = {};
// Another sentence each time.
function pick(kind) {
  const list = PLAY[kind].filter((s) => s !== last[kind]);
  return (last[kind] = list[Math.floor(Math.random() * list.length)]);
}

const plain = (text) => text.trim().replace(/\s+/g, " ").replace(/[.,!?;:]+$/, "").toLowerCase();
// A single letter is said by its name.
const word = (text) => (/^[a-z]$/.test(plain(text)) ? plain(text).toUpperCase() : /^[a-z][a-z' ]{0,23}$/.test(plain(text)) ? plain(text) : null);

export class Child {
  constructor(reach, game) {
    this.reach = reach;
    this.signs = game.signs ?? {};
    this.reads = game.reads;
    this.counts = this.count();
    this.at = performance.now();
    this.called = 0;
    this.calls = 0;
    this.quiet = game.quiet;
    // This game brings the voice of a machine. Its beeps stay, but only the child speaks.
    if (game.mute) reach.win.HTMLMediaElement.prototype.play = () => Promise.resolve();
    // A sign may be there for a moment only, so the game is watched and not asked now and then.
    this.watcher = new reach.win.MutationObserver(() => { this.timer ??= setTimeout(() => { this.timer = null; this.look(); }, 40); });
    this.watcher.observe(reach.doc.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "hidden"] });
    // In some games the teacher decides, with a button.
    for (const [kind, button] of Object.entries(game.says ?? {})) reach.doc.addEventListener("click", (e) => { if (e.target.closest(button)) this.say(kind); });
    for (const kind of ["good", "bad"]) for (const text of PLAY[kind]) clip(text);
    this.learn();
    speak(pick("start"));
  }

  stop() { this.watcher.disconnect(); clearTimeout(this.timer); this.gone = true; }

  count() {
    const { doc } = this.reach, n = {};
    for (const [kind, selector] of Object.entries(this.signs)) n[kind] = [...doc.querySelectorAll(selector)].filter((e) => e.checkVisibility()).length;
    return n;
  }

  look() {
    if (this.gone || this.reach.editing()) return;
    const now = this.count(), before = this.counts;
    this.counts = now;
    const more = (kind) => now[kind] > before[kind];
    // A finished game shows many right answers again when it is opened. Only a new one counts.
    if (more("won")) this.say("won");
    else if (more("whole")) { const text = this.whole(); this.say(text ? "good" : "won", text); }
    else if (more("good")) this.say("good");
    else if (more("bad")) this.say("bad");
    else if (more("pick")) this.say("pick");
  }

  // The word or the sentence that the pupil has built.
  whole() {
    const text = [...this.reach.doc.querySelectorAll(this.reads)].map((e) => e.textContent.trim()).join(" ").replace(/\s+/g, " ").replace(/ (?=[.,!?])/g, "").trim();
    return word(text) ?? text;
  }

  say(kind, first) {
    this.at = performance.now();
    this.calls = 0;
    clearTimeout(this.wait);
    // The last word of a game brings "right" and "finished" one after the other: only the second is said.
    // A word that is being said may come to its end first.
    const until = performance.now() + (voice.speaking ? 1100 : 0);
    const now = () => {
      if (this.gone) return;
      if (voice.speaking && performance.now() < until) this.wait = setTimeout(now, 60); else speak(first, pick(kind));
    };
    this.wait = setTimeout(now, kind === "good" ? 120 : 0);
  }

  // The words of this game are fetched before they are needed.
  async learn() {
    const words = new Set([...this.reach.doc.querySelectorAll(".word-tile, .word-bank .tile, .tiles .tile, .candy, .wordCard, .word-drop, .front-text")].map((e) => word(e.textContent)).filter(Boolean));
    for (const w of [...words].slice(0, 40)) { if (this.gone) return; await clip(w); }
  }

  taken(text) {
    this.at = performance.now();
    this.calls = 0;
    const w = word(text);
    if (w) speak(w);
  }

  // Called often. `seen` is false while no hand is in the picture.
  wake(now, seen, busy) {
    if (this.quiet || this.calls > 1) return; // time to think, or nobody is there
    if (busy || voice.speaking) { this.at = now; return; }
    if (now - this.at < IDLE_MS || now - this.called < CALL_AGAIN_MS) return;
    this.called = now;
    this.calls++;
    speak(pick(seen ? "idle" : "away"));
  }
}
