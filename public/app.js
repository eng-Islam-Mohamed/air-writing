import { HandPen, BONES, ZOOM } from "./hand.js";
import { Ink, drawStrokes, placeLines, toPicture } from "./ink.js";
import { decide } from "./judge.js";
import { albumItems, openAlbum, tidy, writable } from "./album.js";
import { LESSONS as ALL_LESSONS, ASK, PRAISE, RECORDED, SAY, again, canGuess, clipName, tipText } from "./lessons.js";
import { layout, LINES } from "./letters.js";
import { plan, penAt } from "./redpen.js";

const $ = (id) => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const MARKER = "#ffd02e", INK = "#17307a", GOOD = "#5fe39a", BAD = "#ff6b81";
const HOLD_MS = 900;

// The same page runs in two places. On the teacher's computer a small server adds the AI reader and
// makes a voice for new words. On the web there is no server: everything happens on the device.
const LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);
document.documentElement.dataset.place = LOCAL ? "local" : "web";
const LESSONS = ALL_LESSONS.filter((l) => LOCAL || !(l.free || l.own)); // the AI reader and the teacher's pictures need the server

const PROBLEMS = {
  offline: "There is no internet.",
  slow: "The reader took too long.",
  busy: "Too many checks at once. Wait a few seconds.",
  key: "OpenRouter refused the key. Put a working key in the .env file, then start again.",
  nokey: "There is no OpenRouter key. Add one to the .env file, then start again.",
  credit: "The OpenRouter account has no credit left.",
  server: "Air Writing has stopped. Close this page and open Start.bat again.",
};

/* ---------- Saved choices ---------- */
const saved = (() => { try { return JSON.parse(localStorage.getItem("air-writing")) ?? {}; } catch { return {}; } })();
const save = (change) => {
  Object.assign(saved, change);
  try { localStorage.setItem("air-writing", JSON.stringify(saved)); } catch { /* Private window: choices last until it closes. */ }
};

/* ---------- Voice ---------- */
const clips = new Map(); // text -> promise of a sound address, or null when it cannot be had
const player = new Audio();
let turn = 0;

function clip(text) {
  if (!clips.has(text)) {
    const sound = LOCAL ? fetch("/api/voice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) })
      : RECORDED.includes(text) ? fetch(`voice/${clipName(text)}`) : Promise.reject();
    clips.set(text, sound
      .then(async (r) => (r.ok ? URL.createObjectURL(await r.blob()) : null))
      .catch(() => null)
      .then((address) => { if (!address) clips.delete(text); return address; }));
  }
  return clips.get(text);
}

function hush() {
  turn++;
  player.pause();
  speechSynthesis.cancel();
}

// Used only when a phrase has no clip and none can be made: the computer's own voice, raised.
function computerVoice(text) {
  return new Promise((done) => {
    const u = new SpeechSynthesisUtterance(text);
    const english = speechSynthesis.getVoices().filter((v) => v.lang.startsWith("en"));
    u.voice = english.find((v) => v.localService && /zira|hazel|susan|female/i.test(v.name)) ?? english.find((v) => v.localService) ?? null;
    u.lang = u.voice?.lang ?? "en-GB";
    u.rate = 0.85;
    u.pitch = 1.7;
    u.onend = u.onerror = done;
    speechSynthesis.speak(u);
  });
}

async function speak(...phrases) {
  hush();
  if (!$("sound").checked) return;
  const mine = turn;
  for (const text of phrases.filter(Boolean)) {
    const address = await clip(text);
    if (mine !== turn) return;
    if (!address) { await computerVoice(text); } else {
      player.src = address;
      await new Promise((done) => { player.onended = player.onerror = player.onpause = done; player.play().catch(done); });
    }
    if (mine !== turn) return;
  }
}

/* ---------- State ---------- */
const stage = $("stage"), paper = $("paper"), ctx = paper.getContext("2d");
const pen = new HandPen($("camera"));
$("camera").style.setProperty("--zoom", ZOOM);
const ink = new Ink();
if (saved.side) stage.dataset.side = saved.side;
let lesson = LESSONS[0], level = "look", style = "print", // style: print or cursive
  items = [], at = 0;
let guide = null, W = 0, H = 0, result = null; // result: what was decided about the writing on the page
let state = "writing"; // writing, checking, correct, wrong
let stars = 0, sparks = [], mouse = false, hold = null, attempt = 0, running = false, cameraOn = false, handSeen = 0;

const item = () => items[at];
const listening = () => level === "listen" && !lesson.free;
const guessing = () => level === "guess" && canGuess(lesson);
// In "Guess" the teacher can help, one step at a time: the first letter, then the sound, then the red pen.
let help = 0;
// How the word at the top looks, when the level allows it to be seen at all.
const boardFor = (look) => (lesson.free || listening() ? "hidden" : guessing() && help < 3 ? (help ? "first" : "hidden") : look);

/* ---------- Opening page ---------- */
$("lessons").innerHTML = LESSONS.map((l) =>
  `<label><input type="radio" name="lesson" value="${l.id}"><span><em aria-hidden="true">${l.sample}</em>${l.name}</span></label>`).join("");
const choose = (name, value) => { const el = document.querySelector(`input[name=${name}][value="${value}"]`); if (el) el.checked = true; };
choose("lesson", LOCAL ? LESSONS[0].id : "animals"); // a visitor on the web begins with "cat"
choose("lesson", saved.lesson);
choose("level", saved.level);
choose("style", saved.style);
choose("gesture", saved.pen);
$("mine").value = saved.mine ?? "";
$("sound").checked = saved.sound ?? true;
pen.gesture = document.querySelector("input[name=gesture]:checked").value;

function showChoices() {
  const id = document.querySelector("input[name=lesson]:checked").value;
  $("mine-box").hidden = id !== "mine";
  $("album").hidden = id !== "pictures";
  $("levels").hidden = id === "free";
  $("guess").hidden = !canGuess(LESSONS.find((l) => l.id === id));
  if ($("guess").hidden && $("guess").querySelector("input").checked) choose("level", "look");
  if (id === "pictures") openAlbum();
}
showChoices();
// The small browsers inside social apps often block the camera.
$("in-app").hidden = !/Instagram|FBAN|FBAV|FB_IAB|Line\/|TikTok|musical_ly|Snapchat/i.test(navigator.userAgent);
$("album").addEventListener("input", () => { $("home-note").textContent = ""; }); // the teacher is putting it right
$("lessons").addEventListener("change", (e) => { showChoices(); if (e.target.value === "pictures") choose("level", "guess"); });

// Each kind of handwriting shows itself: the same word, written in it.
function drawSamples() {
  for (const canvas of document.querySelectorAll("canvas[data-style]")) {
    const kind = canvas.dataset.style, { strokes, width } = layout("cat", kind), dpr = devicePixelRatio || 1, { clientWidth: w, clientHeight: h } = canvas;
    if (!w) continue;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    // The writing line falls on the ruled line of the page.
    const s = Math.min((w - 8) / width, h * 0.72 / 100) * dpr, c = canvas.getContext("2d");
    drawStrokes(c, strokes.map((l) => l.map(([x, y]) => ({ x: x * s + 4 * dpr, y: canvas.height - 6 * dpr + (y - 100) * s }))), INK, 8 * s);
  }
}
drawSamples();

function writeTitle() {
  const canvas = $("title"), dpr = devicePixelRatio || 1, box = canvas.getBoundingClientRect();
  if (!box.width) return;
  canvas.width = box.width * dpr;
  canvas.height = box.height * dpr;
  const c = canvas.getContext("2d");
  const { parts, width } = layout("Air Writing");
  // The title has less room than a page: its capitals and its tail are shorter here.
  const strokes = parts.map(({ at, pts }) => pts.map(([x, y]) => [x, y > 100 ? 100 + (y - 100) * 0.4 : at === 0 || at === 4 ? 100 - (100 - y) / 1.5 : y]));
  // The writing line falls exactly on the third ruled line of the page.
  const rule = canvas.height / 4.4;
  const s = Math.min((canvas.width - 24 * dpr) / width, rule * 1.35 / 46);
  const lines = strokes.map((l) => l.map(([x, y]) => ({ x: x * s + 12 * dpr, y: 3 * rule + (y - 100) * s })));
  const total = lines.reduce((n, l) => n + l.length, 0), start = performance.now();
  const step = (now) => {
    let left = calm ? total : Math.ceil(total * Math.min(1, (now - start) / 2200));
    const done = left >= total;
    const part = [];
    for (const l of lines) { if (left <= 0) break; part.push(l.slice(0, left)); left -= l.length; }
    c.clearRect(0, 0, canvas.width, canvas.height);
    drawStrokes(c, part, INK, 17 * s);
    drawStrokes(c, part, MARKER, 9 * s);
    if (!done && !$("home").hidden) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
writeTitle();

$("setup").addEventListener("submit", async (e) => {
  e.preventDefault();
  const note = $("home-note"), button = e.target.querySelector(".start");
  note.textContent = "";
  lesson = LESSONS.find((l) => l.id === document.querySelector("input[name=lesson]:checked").value);
  level = document.querySelector("input[name=level]:checked").value;
  style = document.querySelector("input[name=style]:checked").value;
  items = typeof lesson.items === "function" ? lesson.items(style) : lesson.items;
  if (lesson.id === "mine") {
    const words = $("mine").value.split(/[\n,;]+/).map(tidy).filter(Boolean);
    const bad = words.filter((w) => !writable(w));
    if (!words.length) { note.textContent = "Write at least one word in the box."; $("mine").focus(); return; }
    if (bad.length) { note.textContent = `Use English letters only, 14 at most. Change: ${bad.slice(0, 3).join(", ")}`; $("mine").focus(); return; }
    items = words.map((text) => ({ text, picture: "" }));
  }
  if (lesson.own) {
    const { problem, items: mine } = await albumItems();
    if (problem) { note.textContent = problem; return; }
    items = mine;
  }
  save({ lesson: lesson.id, level, style, mine: $("mine").value });
  button.disabled = true;
  button.textContent = "Starting…";
  if (!LOCAL) note.textContent = "Allow the camera. The first time, the hand tracker takes a few seconds to arrive.";
  let trouble = "";
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new DOMException("No camera access here", "NotSupportedError");
    await pen.open(saved.camera).catch((err) => {
      if (saved.camera && err.name === "OverconstrainedError") { save({ camera: "" }); return pen.open(); }
      throw err;
    });
    await pen.load();
    cameraOn = true;
  } catch (err) {
    pen.close();
    cameraOn = false;
    trouble = {
      NotAllowedError: "The camera is blocked. Click the camera sign in the address bar and allow it.",
      NotFoundError: "No camera found. Plug one in, then start again.",
      NotSupportedError: "This browser cannot use the camera. Open this page in Chrome, Edge or Safari.",
      NotReadableError: "Another program is using the camera. Close it, then start again.",
    }[err.name] ?? "The camera could not start. Go back to Lessons and try again.";
    console.error(err);
  }
  button.disabled = false;
  button.textContent = "Start the camera";
  note.textContent = "";
  $("home").hidden = true;
  stage.hidden = false;
  resize();
  show(0);
  if (trouble) say(`${trouble} ${matchMedia("(pointer: coarse)").matches ? "You can write with a finger on the screen for now." : "You can write with the mouse for now."}`);
  running = true;
  requestAnimationFrame(frame);
  if (cameraOn) listCameras();
});

$("leave").addEventListener("click", () => {
  running = false;
  attempt++;
  pen.close();
  cameraOn = false;
  hush();
  stage.hidden = true;
  $("home").hidden = false;
  writeTitle();
});

/* ---------- Lesson steps ---------- */
function place() {
  guide = placeLines(lesson.free ? "" : item().text, W, H, style);
  layBoard();
}

const say = (text) => { $("hint").textContent = text; };

function basicHint() {
  if (!cameraOn) return "Write with the mouse, or with a finger on a touch screen.";
  if (pen.dim < 45) return "It is too dark here. Turn on a light so the camera can see the hand.";
  if (performance.now() - handSeen > 1500) return "Stand back a little and show one hand to the camera.";
  return pen.gesture === "point" ? "Raise one finger to write, or close the hand as if it holds a pen. Open the hand to stop." : "Pinch thumb and finger to write. Open them to stop.";
}

function show(index) {
  at = (index + items.length) % items.length;
  attempt++;
  state = "writing";
  ink.clear();
  sparks = [];
  result = null;
  $("answer").hidden = true;
  help = 0;
  const { text, picture, image, hint, family } = item(), hidden = listening(), guess = guessing(), letters = text.replace(/ /g, "").length;
  if (image && !hidden) showPhoto(image); else $("picture").textContent = hidden ? "👂" : picture;
  $("task").textContent = lesson.free ? "Write any word" : hidden ? "Listen, then write" : guess ? `What is it? ${text.includes(" ") ? `${text.split(" ").length} words, ` : ""}${letters} letters` : hint ? `${family ? `${family}: ` : ""}${text} as in ${hint}` : "Write this word";
  $("say").hidden = Boolean(lesson.free);
  sayButton();
  place();
  showWord(boardFor("teach"));
  buttons();
  say("");
  sayItem();
  // Fetch the next phrase early, so it is ready when the pupil gets there.
  if (!lesson.free && $("sound").checked) { if (guess) clip(text); else clip(phrase(items[(at + 1) % items.length])); }
}

// The picture is a button: a click shows it big, for the whole class.
function showPhoto(image) {
  const button = document.createElement("button"), img = new Image();
  button.type = "button";
  button.title = "Show the picture bigger";
  button.ariaLabel = "Show the picture bigger";
  img.src = image;
  img.alt = "";
  button.append(img);
  button.addEventListener("click", () => { $("big").querySelector("img").src = image; $("big").showModal(); });
  $("picture").replaceChildren(button);
}
$("big").addEventListener("click", () => $("big").close());

function sayButton() {
  const helps = guessing() && help < 3, name = helps ? ["Help: show the first letter", "Help: say the word", "Help: show how to write it"][help] : "Say it again";
  $("say").textContent = helps ? "💡" : "🔊";
  $("say").title = `${name} (S)`;
  $("say").ariaLabel = name;
}

// The button beside the word: it says the word, or gives the next help while the pupil is guessing.
function sayOrHelp() {
  if (!guessing() || help >= 3 || state === "correct") return sayItem(true);
  if (state === "checking") return;
  help++;
  sayButton();
  if (boardLook !== "fix") showWord(boardFor("teach"));
  if (help === 2) sayItem(true);
}
const phrase = (i) => i.say ?? i.text;
const sayItem = (word = false) => { if (!lesson.free) speak(guessing() && !word ? ASK : phrase(item())); };

function buttons() {
  for (const b of $("air").children) b.disabled = state === "checking" || (b.dataset.do === "next" && lesson.free) || (b.dataset.do !== "next" && b.dataset.do !== "clear" && state === "correct");
}

function answer(good, title, words, { note = "", canAccept = false } = {}) {
  const box = $("answer");
  box.hidden = false;
  box.classList.toggle("good", good);
  $("answer-title").textContent = title;
  $("answer-text").replaceChildren(...words);
  $("answer-note").textContent = note;
  $("accept").hidden = !canAccept;
}

function bold(text, className = "") {
  const b = document.createElement("b");
  b.textContent = text;
  b.className = className;
  return b;
}

function succeed(tip = "", accepted = false) {
  state = "correct";
  const won = guessing() ? Math.max(1, 3 - help) : 1; // guessing without help is worth more
  stars += won;
  $("stars").querySelector("span").textContent = stars;
  const praise = tip ? SAY.correct : PRAISE[at % PRAISE.length], { text } = item();
  answer(true, praise, [accepted ? "Your teacher says it is correct." : tip ? `Next time: ${tip[0].toLowerCase()}${tip.slice(1)}` : text.length > 1 ? "Every letter is clear." : "This letter is clear."], { note: guessing() ? `${"⭐".repeat(won)}${help ? "" : " No help!"}` : "" });
  showWord("done");
  help = 3;
  sayButton();
  say("Go to Next.");
  speak(praise, tip || (text.length > 1 && text));
  burst();
  buttons();
}

// Asks the AI to read the picture of the line. It is never told which word was wanted.
async function read(image, expected) {
  if (!LOCAL) return { error: "web" };
  try {
    const res = await fetch("/api/read", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ image, expected, style }) });
    return await res.json();
  } catch { return { error: "server" }; }
}

const measurer = new Worker("measure.js", { type: "module" }), waiting = new Map();
let measureId = 0;
measurer.onmessage = ({ data }) => { waiting.get(data.id)?.(data.measured); waiting.delete(data.id); };
measurer.onerror = (e) => { console.error(e.message); for (const done of waiting.values()) done(null); waiting.clear(); };
const measure = (text) => new Promise((done) => {
  waiting.set(++measureId, done);
  measurer.postMessage({ id: measureId, lines: ink.lines(), guide: { scale: guide.scale, top: guide.top }, text, style });
});

async function check() {
  if (state === "checking" || state === "correct") return;
  ink.lift(performance.now());
  if (ink.empty) { say("Write something first."); return; }
  const mine = ++attempt, { text } = item();
  state = "checking";
  result = null;
  $("answer").hidden = true;
  say("Checking…");
  buttons();
  const [reply, measured] = await Promise.all([read(toPicture(ink.lines()), lesson.free ? "" : text), lesson.free ? null : measure(text)]);
  if (mine !== attempt) return; // The pupil moved on while it was being checked.
  say("");
  state = "writing";
  const problem = LOCAL && reply.error ? (PROBLEMS[reply.error] ?? "The writing could not be read this time.") : "";
  if (lesson.free) {
    const word = (reply.reading ?? "").replace(/[^A-Za-z' ]/g, "").trim();
    if (problem) say(`${problem} Press Check again.`);
    else if (word) { answer(true, "I read", [bold(word)]); speak(word); }
    else answer(false, "I cannot read it yet", ["Write bigger, with space between the letters."]);
  } else if (!measured) say("The writing could not be checked. Press Check again.");
  else {
    // Without the AI, the shapes of the letters alone decide.
    result = { ...decide(measured, reply.error ? null : reply.correct ? text : reply.reading), ids: measured.ids, ink: measured.ink, letters: measured.letters };
    tell(text, problem && `${problem} Only the shapes of the letters were checked.`);
  }
  buttons();
}

// Tells the pupil what was decided: correct, write a letter again, or not the word at all.
function tell(text, note = "") {
  const { verdict, tip, who, wrong, read: got } = result, whole = who.length !== 1, single = text.length === 1;
  if (verdict === "nice" || verdict === "right") return succeed(tip ? tipText(tip, whole) : "");
  state = "wrong";
  const more = { note, canAccept: true };
  if (verdict === "again" && guessing() && help < 3 && wrong.length > 1) {
    // Several letters are wrong: this may be another word, so the answer stays a secret.
    const words = tip === "lift" ? tipText(tip, true) : "";
    answer(false, "Not yet", [words || "The green letters are good. Think about the red ones."], more);
    showWord(boardFor("teach"));
    say("Start writing to try again.");
    speak(words || SAY.wrongWord);
  } else if (verdict === "again") {
    const words = tipText(tip, whole), letter = whole ? "" : text[who[0]], add = ADDS.includes(tip) || addsLast(result);
    answer(false, !letter || add ? "Almost!" : `Write ${letter} again`, [words, ...(letter && add ? [" Letter ", bold(letter)] : [])], more);
    showWord("fix");
    say(add ? "Add it now, then press Check." : "Start writing to try again.");
    speak(letter && !add ? again(letter) : "", words);
  } else {
    const unclear = got !== null && !got, seen = single ? result.looksLike : got;
    const words = unclear ? ["Write bigger and slowly, one letter at a time."] : [...(seen ? ["I see ", bold(seen, "no"), ". "] : []), listening() ? "Listen, then write it again." : guessing() ? "Look at the picture, then write it again." : single ? "Look at the letter, then write it again." : "Look at the word, then write it again."];
    answer(false, unclear ? "I cannot read it" : "Not correct", words, more);
    showWord(boardFor("teach"));
    say("Start writing to try again.");
    speak(unclear ? SAY.unclear : single ? SAY.wrongLetter : SAY.wrongWord, listening() && phrase(item()));
  }
}
const ADDS = ["dot", "bar"]; // the pupil adds these to the letter instead of writing it again
const addsLast = ({ tip, wrong, letters }) => tip === "missing" && wrong.length === 1 && wrong[0] === letters.at(-1).at;

// Called when the pupil starts a new line at x, y. After an answer, what was wrong makes room:
// one letter when they begin there, or else the whole page.
function resume(x = null) {
  if ($("answer").hidden && state !== "wrong") return;
  const old = result, was = state;
  result = null;
  state = "writing";
  $("answer").hidden = true;
  say("");
  showWord(boardFor("rest"));
  if (was !== "wrong" || x === null || !old) return;
  const { verdict, tip, wrong, ids, ink: parts, letters } = old;
  if (verdict === "again" && (ADDS.includes(tip) || addsLast(old))) return;
  const bad = letters.map((l, i) => (wrong.includes(l.at) ? i : -1)).filter((i) => i >= 0), near = 30 * guide.scale;
  const xs = bad.flatMap((i) => parts[i].flat().map((p) => p.x)), shared = ids.flat().length !== new Set(ids.flat()).size;
  if (verdict === "again" && xs.length && !shared && !["extra", "missing"].includes(tip) && x > Math.min(...xs) - near && x < Math.max(...xs) + near) {
    ink.remove(bad.flatMap((i) => ids[i]));
  } else ink.clear();
}

const actions = {
  check,
  next: () => show(at + 1),
  undo: () => { if (state === "checking" || state === "correct") return; resume(); ink.undo(); },
  clear: () => { if (state === "checking") return; if (state === "correct") return show(at); resume(); ink.clear(); },
};
$("air").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && !b.disabled) actions[b.dataset.do](); });
$("say").addEventListener("click", sayOrHelp);
$("accept").addEventListener("click", () => { result = null; succeed("", true); });
$("stars").addEventListener("click", () => { stars = 0; $("stars").querySelector("span").textContent = 0; });

addEventListener("keydown", (e) => {
  if (stage.hidden || document.querySelector("dialog[open]") || e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
  if (e.key === "Enter" && e.target.closest?.("button")) return; // Let the focused button do its job.
  const run = { Enter: check, n: actions.next, u: actions.undo, Backspace: actions.undo, c: actions.clear, s: sayOrHelp, f: fullScreen }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
  if (run) { e.preventDefault(); run(); }
});
function fullScreen() { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); }

/* ---------- Settings ---------- */
$("tools-open").addEventListener("click", () => $("tools").showModal());
$("tools").addEventListener("change", async (e) => {
  if (e.target.name === "gesture") { pen.gesture = e.target.value; pen.forget(); save({ pen: e.target.value }); }
  if (e.target.id === "sound") { save({ sound: e.target.checked }); if (!e.target.checked) hush(); }
  if (e.target.id === "cameras") {
    save({ camera: e.target.value });
    try { await pen.open(e.target.value); await pen.load(); cameraOn = true; say(""); }
    catch { cameraOn = false; say("That camera could not start. Choose another one in Settings."); }
  }
});
async function listCameras() {
  const list = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput");
  const active = $("camera").srcObject?.getVideoTracks()[0]?.getSettings().deviceId;
  $("cameras").replaceChildren(...list.map((d, i) => new Option(d.label || `Camera ${i + 1}`, d.deviceId, false, d.deviceId === active)));
}

/* ---------- Mouse and touch ---------- */
paper.addEventListener("pointerdown", (e) => {
  if (e.button !== 0 || state === "checking" || state === "correct") return;
  ink.lift(performance.now());
  resume(e.clientX);
  say("");
  mouse = true;
  paper.setPointerCapture(e.pointerId);
  ink.add(e.clientX, e.clientY, performance.now());
});
paper.addEventListener("pointermove", (e) => {
  if (mouse) for (const p of e.getCoalescedEvents?.() ?? [e]) ink.add(p.clientX, p.clientY, performance.now());
});
const stopMouse = () => { if (mouse) { mouse = false; ink.lift(performance.now()); } };
paper.addEventListener("pointerup", stopMouse);
paper.addEventListener("pointercancel", stopMouse);

/* ---------- Drawing loop ---------- */
function resize() {
  if (stage.hidden) return;
  const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, 1.5);
  if (W && H) ink.scale(w / W, h / H);
  W = w; H = h;
  paper.width = W * dpr;
  paper.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (item()) place();
}
addEventListener("resize", () => { resize(); if (!$("home").hidden) { writeTitle(); drawSamples(); } });

function burst() {
  if (calm) return;
  const pts = ink.strokes.flat(), n = Math.min(130, pts.length * 2);
  sparks = Array.from({ length: n }, () => {
    const p = pts[Math.floor(Math.random() * pts.length)], a = Math.random() * Math.PI * 2, v = 90 + Math.random() * 380;
    return { x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 160, r: 7 + Math.random() * 15, turn: Math.random() * 6, life: 1.1 + Math.random() * 0.7 };
  });
}

function star(x, y, r, turn) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = turn + i * Math.PI / 5, d = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.closePath();
  ctx.fill();
}

/* ---------- The word at the top ---------- */
// The word stands on the same lines as the pupil's page, written with the same pen strokes. A red
// pen shows how people write it: where to begin, which way to go, when to lift.
const board = $("board"), chalk = board.getContext("2d");
let word = null, boardLook = "hidden", boardFrom = 0, boardDone = false, demo = null; // demo: the planned way of the red pen

function layBoard() {
  const text = lesson.free ? "" : item().text, { strokes, parts, width } = layout(text || "nnn", style);
  const first = LINES[0].y, tall = LINES.at(-1).y - first;
  const high = board.clientHeight, dpr = devicePixelRatio || 1;
  let s = high / (tall + 20), wide = Math.max(150, width + 40) * s;
  const most = W * (item().image ? 0.26 : 0.44); // a photo needs the room
  if (wide > most) { s *= most / wide; wide = most; }
  board.style.width = `${wide}px`;
  board.width = wide * dpr;
  board.height = high * dpr;
  board.setAttribute("aria-label", listening() || guessing() || !text ? "Writing lines" : text);
  const ox = (wide - width * s) / 2, oy = (high - tall * s) / 2 - first * s, line = (y) => oy + y * s, put = (l) => l.map(([x, y]) => ({ x: ox + x * s, y: line(y) }));
  word = { s, dpr, wide, high, line, strokes: strokes.map(put), parts: parts.map((p) => ({ at: p.at, pts: put(p.pts) })) };
  boardDone = false;
  demo = null;
}

// "teach": the red pen writes it, again and again until the pupil begins. "fix": it writes the marked letter again and again.
// "rest", "done": only the word. "first": only its first letter. "hidden": only the lines.
function showWord(look) {
  boardLook = look;
  boardFrom = performance.now() + 700;
  boardDone = false;
  demo = null;
  if (look === "done" || look === "fix") board.setAttribute("aria-label", item().text);
}

function drawBoard(now) {
  if (boardDone || !word) return;
  const { s, dpr, wide, high, line, strokes, parts } = word;
  chalk.setTransform(dpr, 0, 0, dpr, 0, 0);
  chalk.clearRect(0, 0, wide, high);
  for (const { y, color } of LINES) { chalk.fillStyle = color; chalk.fillRect(0, line(y) - 1, wide, 2); }
  if (boardLook === "hidden") { boardDone = true; return; }
  const wrong = boardLook === "fix" ? result?.wrong ?? [] : [], width = Math.max(4, (style === "cursive" ? 7 : 9) * s);
  if (boardLook === "first") { drawStrokes(chalk, parts.filter((p) => p.at === 0).map((p) => p.pts), INK, width); boardDone = true; return; }
  if (boardLook === "fix") for (const p of parts) drawStrokes(chalk, [p.pts], wrong.includes(p.at) ? "#f3a9b4" : "#177a45", width);
  else drawStrokes(chalk, strokes, boardLook === "done" ? "#177a45" : INK, width);
  if (boardLook === "rest" || boardLook === "done" || calm) { boardDone = true; return; }
  if (!demo) {
    // The pen shows the whole word, or the letter that the tip is about.
    const target = result?.who.length === 1 ? result.who : wrong, chosen = boardLook === "fix" ? parts.filter((p) => target.includes(p.at)).map((p) => p.pts) : strokes;
    if (!chosen.length) { boardDone = true; return; }
    const long = chosen.reduce((sum, l) => sum + runLength(l), 0) / s;
    demo = plan(chosen, s, Math.max(210, long / 6)); // a long word may not take too long
  }
  const time = now - boardFrom, { lines: written, tip, up, over } = penAt(demo, Math.max(0, time));
  if (over > (boardLook === "teach" ? 2200 : 900)) {
    if (boardLook === "teach" && !ink.empty) return showWord("rest");
    boardFrom = now + 700;
  }
  drawStrokes(chalk, written, "#e2445c", width * 0.62);
  chalk.fillStyle = chalk.strokeStyle = "#e2445c";
  const r = Math.max(6, 8 * s);
  if (time < 0) {
    // Before it writes, a ring closes on the place where the pupil must begin.
    chalk.lineWidth = 3;
    chalk.beginPath(); chalk.arc(demo.start.x, demo.start.y, r + (r * 2.2) * Math.min(1, -time / 700), 0, 7); chalk.stroke();
  }
  if (tip && over < 0) {
    // A lifted pen is a ring above the page. A pen that writes is a full dot on it.
    chalk.lineWidth = 3;
    chalk.beginPath(); chalk.arc(tip.x, tip.y - up * r * 1.6, r, 0, 7);
    if (up > 0.05) { chalk.save(); chalk.fillStyle = "#fbfdff"; chalk.fill(); chalk.restore(); chalk.stroke(); } else chalk.fill();
  }
}
const runLength = (l) => l.reduce((sum, p, i) => sum + (i ? Math.hypot(p.x - l[i - 1].x, p.y - l[i - 1].y) : 0), 0);

function drawPaper() {
  ctx.clearRect(0, 0, W, H);
  // Handwriting lines, like the ones in the pupils' exercise books.
  const thick = Math.max(2, 2.4 * guide.scale);
  for (const { y, color } of LINES) { ctx.fillStyle = color; ctx.fillRect(0, guide.line(y) - thick / 2, W, thick); }
  const width = Math.min(20, Math.max(8, 7 * guide.scale)), lines = ink.lines();
  drawStrokes(ctx, lines, INK, width + 7);
  drawStrokes(ctx, lines, state === "correct" ? GOOD : MARKER, width);
  // After the check, each letter shows whether it was good.
  if (result && state === "wrong") result.ink.forEach((part, i) => drawStrokes(ctx, part, result.wrong.includes(result.letters[i].at) ? BAD : GOOD, width));
}

// The hand as the camera understands it, so a pupil can see at once whether it is writing.
function drawPen(p) {
  if (pen.points) {
    const at = (i) => pen.points[i];
    drawStrokes(ctx, BONES.map((b) => b.map(at)), "#ffffff80", 4);
    if (p.down) drawStrokes(ctx, [[5, 6, 7, 8].map(at)], MARKER, 8);
  }
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.fillStyle = p.down ? MARKER : "#ffffffb0";
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.down ? 11 : 17, 0, 7);
  ctx.fill();
  ctx.stroke();
}

// The buttons stand on the side of the writing hand, so the arm never crosses the page.
function followSide() {
  const { side } = pen;
  if (!side || side === (stage.dataset.side || "right") || !ink.empty || state !== "writing" || hold) return;
  stage.dataset.side = side;
  save({ side });
}

// Keep the finger, or the open hand, on a round button for a moment to press it.
function holdButton(p, now) {
  let over = null;
  // A pointing finger presses with its tip. An open hand presses with whatever part covers the button.
  const touch = !p || ink.open ? [] : p.down || !pen.points ? [p] : [p, pen.points[12], pen.points[9]];
  for (const b of $("air").children) {
    const r = b.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
    if (!over && !b.disabled && touch.some((t) => Math.hypot(t.x - x, t.y - y) < r.width / 2 + 10)) over = b;
  }
  if (hold && hold.button !== over) { hold.button.style.setProperty("--fill", 0); hold = null; }
  if (!over) return;
  hold ??= { button: over, since: now, used: false };
  if (hold.used) return;
  const part = Math.min(1, (now - hold.since) / HOLD_MS);
  over.style.setProperty("--fill", part);
  if (part === 1) { hold.used = true; over.style.setProperty("--fill", 0); over.click(); }
}

let before = 0, hintAt = 0, trackerFailed = false;
function frame(now) {
  if (!running) return;
  const dt = Math.min(0.05, (now - before) / 1000);
  before = now;
  let p = null;
  try { p = pen.read(now, W, H); } catch (err) {
    // One bad camera frame must not stop the lesson.
    if (!trackerFailed) console.error(err);
    trackerFailed = true;
    pen.forget();
  }
  if (p) handSeen = now;
  if (!mouse) {
    const box = $("air").getBoundingClientRect(), row = box.width > box.height,
      overButtons = p && p.x > box.left - 14 && p.x < box.right + 14 && (!row || p.y > box.top - 14);
    if (p?.down && !document.querySelector("dialog[open]") && state !== "checking" && state !== "correct" && (ink.open || !overButtons)) {
      if (p.trail.length) { if (!ink.open) resume(p.trail[0].x); say(""); }
      for (const q of p.trail) ink.add(q.x, q.y, q.t, H * 0.05);
    } else ink.lift(now, true, p?.cut);
    followSide();
  }
  holdButton(p, now);
  drawPaper();
  drawBoard(now);
  if (p) drawPen(p);
  if (sparks.length) {
    ctx.fillStyle = MARKER;
    for (const k of sparks) {
      k.life -= dt; k.vy += 620 * dt; k.x += k.vx * dt; k.y += k.vy * dt; k.turn += 4 * dt;
      ctx.globalAlpha = Math.max(0, Math.min(1, k.life * 2));
      star(k.x, k.y, k.r, k.turn);
    }
    ctx.globalAlpha = 1;
    sparks = sparks.filter((k) => k.life > 0 && k.y < H + 40);
  }
  if (now - hintAt > 400) {
    hintAt = now;
    // Show a dark room a little brighter, so the pupil can see their own hand.
    $("camera").style.setProperty("--light", Math.min(2.6, Math.max(0.72, 72 / Math.max(pen.dim, 1))).toFixed(2));
    const shown = $("hint").textContent;
    if (ink.empty && state === "writing" && (!shown || shown === basicHint.last)) say(basicHint.last = basicHint());
  }
  requestAnimationFrame(frame);
}
