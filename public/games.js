// The games page: choose a game, then play it with the hand.
import { HandPen, Smoother } from "./hand.js";
import { Grab, Frame, HOLD_MS, plays } from "./grab.js";
import { Reach } from "./reach.js";
import { drawGlove } from "./glove.js";
import { GAMES, KINDS } from "./gamelist.js";
import { showDemo } from "./demo.js";
import { Child } from "./child.js";
import { voice, hush } from "./speech.js";

const $ = (id) => document.getElementById(id);
const OPEN = "#ffffff", HOLDS = "#ffd02e", INK = "#17307a", RING = "#e2445c", TARGET = "#17a05a";
const NEAR = 48;   // how near the fingers must come to a thing, in screen pixels at a height of 700
const PLACE = 85;  // how near a word must come to its place
// How the mark follows the hand: the cut-off for a resting hand, and how much it opens with speed. A
// hand that carries something is calmed more, because its trembling would shake the whole word.
const FREE = [1.5, 0.009], CARRY = [0.7, 0.006];
// The glove and the word glide to the mark like something with weight, at every picture of the screen.
const QUICK = 70, HEAVY = 38;
const LIFT_MS = 160; // a taken word moves up a little, so that the fingers do not hide it

const saved = (() => { try { return JSON.parse(localStorage.getItem("air-writing")) ?? {}; } catch { return {}; } })();
const save = (change) => {
  Object.assign(saved, change);
  try { localStorage.setItem("air-writing", JSON.stringify(saved)); } catch { /* Private window. */ }
};

const pen = new HandPen($("camera")), grab = new Grab(), view = new Frame(), steady = new Smoother(...FREE);
pen.gesture = "take";
const over = $("over"), ctx = over.getContext("2d");
let game = null, reach = null, W = 0, H = 0, running = false, cameraOn = false, stopDemo = () => {};
let mark = null, trail = [], lit = [], target = null, seenAt = -Infinity, liftAt = 0, pulse = null, pose = null, view0 = "", fitAt = 0, child = null;

/* ---------- The list ---------- */
const card = (g) => {
  const item = document.createElement("li"), button = document.createElement("button"), picture = new Image(), name = document.createElement("b"), what = document.createElement("span");
  button.type = "button";
  button.dataset.game = g.id;
  picture.src = `games/${g.id}.jpg`;
  picture.alt = "";
  name.textContent = g.name;
  what.textContent = g.what;
  button.append(picture, name, what);
  button.addEventListener("click", () => begin(g));
  item.append(button);
  return item;
};
$("list").replaceChildren(...Object.entries(KINDS).flatMap(([kind, title]) => {
  const head = document.createElement("h2"), list = document.createElement("ul");
  head.textContent = title;
  list.append(...GAMES.filter((g) => g.kind === kind).map(card));
  return [head, list];
}));
stopDemo = showDemo($("demo"));

/* ---------- Start and stop ---------- */
async function begin(chosen) {
  game = chosen;
  $("home-note").textContent = "";
  $("home").hidden = true;
  $("play").hidden = false;
  stopDemo();
  $("name").textContent = game.name;
  $("wait").textContent = "Starting the camera…";
  say("");
  $("slower").hidden = !game.pace;
  let trouble = "";
  const ready = openGame();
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
      NotFoundError: "No camera found. Plug one in, then open the game again.",
      NotSupportedError: "This browser cannot use the camera.",
      NotReadableError: "Another program is using the camera. Close it, then open the game again.",
    }[err.name] ?? "The camera could not start. Open the game again.";
    console.error(err);
  }
  await ready;
  if ($("play").hidden) { pen.close(); return; } // the teacher went back in the meantime
  $("wait").textContent = "";
  layOut();
  if (trouble) say(`${trouble} You can play with the mouse for now.`);
  running = true;
  child = new Child(reach, game);
  requestAnimationFrame(frame);
}

function openGame() {
  const frame = $("game");
  return new Promise((done) => {
    frame.onload = () => {
      if (!frame.contentDocument?.body?.children.length || !frame.src.endsWith(".html")) return;
      reach = new Reach(frame, game);
      reach.prepare();
      paceButton();
      done();
    };
    frame.src = `games/${game.id}.html`;
  });
}

function voiceButton() {
  voice.on = saved.sound ?? true;
  $("voice").textContent = voice.on ? "🔊" : "🔇";
  $("voice").title = voice.on ? "The child speaks. Click for silence" : "Let the child speak";
  $("voice").ariaLabel = $("voice").title;
  if (!voice.on) hush();
}
$("voice").addEventListener("click", () => { save({ sound: !voice.on }); voiceButton(); });
voiceButton();

$("leave").addEventListener("click", () => {
  running = false;
  child?.stop();
  child = null;
  hush();
  reach?.release();
  pen.close();
  cameraOn = false;
  grab.closed = false;
  grab.forget();
  mark = target = pose = null;
  reach = null;
  $("game").onload = null;
  $("game").src = "about:blank";
  $("play").hidden = true;
  $("home").hidden = false;
  stopDemo = showDemo($("demo"));
});

$("teacher").addEventListener("click", () => {
  if (!reach) return;
  reach.release();
  for (const button of reach.editing() ? [game.back] : game.edit) reach.doc.querySelector(button)?.click();
});

function paceButton() {
  if (!game.pace || !reach) return;
  const pace = saved.pace ?? game.pace;
  reach.pace = pace;
  $("slower").textContent = pace < 1 ? "Words fall slowly" : "Words fall fast";
  $("slower").title = pace < 1 ? "Let the words fall as fast as in the game itself" : "Let the words fall slowly";
}
$("slower").addEventListener("click", () => { save({ pace: (saved.pace ?? game.pace) < 1 ? 1 : game.pace }); paceButton(); });

const fullScreen = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); };
$("full").addEventListener("click", fullScreen);
addEventListener("keydown", (e) => { if (!$("play").hidden && e.key.toLowerCase() === "f" && !e.ctrlKey && !e.metaKey) fullScreen(); });

function layOut(keep = false) {
  const box = $("table").getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
  W = box.width;
  H = box.height;
  if (over.width !== Math.round(W * dpr) || over.height !== Math.round(H * dpr)) { over.width = Math.round(W * dpr); over.height = Math.round(H * dpr); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  reach?.fit(W, H, keep);
}
addEventListener("resize", () => { if (running) layOut(); });

// What the game shows now: its page, and whether a window is open. A change may need another size.
function screenKey() {
  const { doc } = reach;
  return `${reach.editing()}|${[...doc.querySelectorAll("main, section, .view, .screen")].map((e) => (e.offsetWidth ? 1 : 0)).join("")}`;
}

const say = (text, now = false) => { const p = $("hint"); if (p.textContent !== text) p.textContent = text; p.classList.toggle("now", now); };

function hint(now, editing) {
  if (editing) return say("Here you work with mouse and keyboard.");
  if (!cameraOn) return;
  if (reach.held) return say(game.carry ?? "Open your fingers to let it go.", true);
  if (pen.dim < 45) return say("It is too dark here. Turn on a light so the camera can see the hand.");
  if (now - seenAt > 1500) return say("Stand back a little and show one hand to the camera.");
  if (mark && (grab.closed || (grab.wide < 2 && grab.gap < 0.38))) return say("Now open your fingers.", true);
  if (target) return say(game.take && target.element.matches(game.take) ? "Close your fingers to take it." : "Close your fingers to choose it.", true);
  say(game.how);
}

/* ---------- Playing ---------- */
const near = () => H / 700;
// Where the mark was at an earlier moment: when the fingers began to close, for example.
const markAt = (t) => trail.findLast((m) => m.t <= t) ?? trail[0] ?? mark;
const lift = (now) => (reach.held ? Math.min(1, (now - liftAt) / LIFT_MS) * (game.take && !game.line ? reach.held.h / 2 + 10 : 0) : 0);

function look(now) {
  const seen = pen.watch(now);
  if (!seen) {
    if (now - seenAt > 350) grab.forget();
    if (grab.closed && now - seenAt > HOLD_MS) { grab.closed = false; pen.down = false; reach.release(); }
    if (now - seenAt > 600 && !reach.held) rest();
    return;
  }
  const vw = pen.video.videoWidth, vh = pen.video.videoHeight;
  const hand = { ...seen, points: seen.points.map((p) => ({ x: vw - p.x, y: p.y })) }; // like a mirror
  if (!plays(hand.points) && !grab.closed) { rest(); grab.forget(); return; }
  const spot = grab.next(hand, now, pen.dim < 90);
  if (!spot) return;
  seenAt = now;
  pen.down = grab.closed; // while something is held, no other hand is looked for
  const place = view.place(spot, vw, vh, W, H, grab.closed);
  [steady.minCutoff, steady.beta] = reach.held ? CARRY : FREE;
  const m = steady.next(place.x, place.y, now);
  mark = { x: m.x, y: m.y, t: now };
  trail = [...trail.filter((p) => now - p.t < 700), mark];
  keepPose(hand.points, spot);
  if (spot.event === "take") take(now, spot.since);
  else if (reach.held) {
    if (spot.event === "drop") drop(markAt(spot.since), now);
    else if (spot.event === "lose") { reach.release(); pulse = null; }
    else target = findPlace({ x: mark.x, y: mark.y - lift(now) }, mark);
  } else aim();
}

// No hand plays now.
function rest() {
  mark = target = pose = null;
  trail = lit = [];
  steady.reset();
}

function aim() {
  target = reach.nearest(reach.takeable(), [mark], NEAR * near(), target?.element);
  lit = [...lit.filter((l) => mark.t - l.t < 900), { t: mark.t, element: target?.element ?? null }];
}

// The thing that was lit when the fingers began to close is the one that was meant.
function meant(since) {
  const votes = new Map();
  for (const l of lit) if (l.element && l.t > since - 260 && l.t <= since + 20) votes.set(l.element, (votes.get(l.element) ?? 0) + 1);
  return [...votes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

function take(now, since) {
  const list = reach.takeable(), first = meant(since), places = [markAt(since), { ...mark, extra: 25 }];
  const chosen = (list.includes(first) && reach.nearest([first], places, NEAR * near() * 3)) || reach.nearest(list, places, NEAR * near() * 1.25);
  if (!chosen) { pulse = { at: now, x: mark.x, y: mark.y, colour: INK }; return; }
  const box = reach.box(chosen.element);
  pulse = { at: now, box, colour: TARGET };
  const named = chosen.element.matches(`${game.take ?? "x-none"}, .word-drop`) ? chosen.element : game.label && chosen.element.querySelector(game.label);
  if (named) child?.taken(named.textContent);
  if (reach.take(chosen.element, mark.x, mark.y)) { liftAt = now; target = null; } else target = null;
}

// The camera sends 15 to 30 pictures in a second, the screen shows 60 or more. In between, the glove
// and the word in it glide on together: a spring without any swinging.
function glide(now) {
  if (!mark) { shown = null; return; }
  if (!shown) { shown = { x: mark.x, y: mark.y, vx: 0, vy: 0 }; return; }
  let left = Math.min(100, now - last) / 1000;
  const pull = reach.held ? HEAVY : QUICK;
  while (left > 0) {
    const dt = Math.min(0.008, left);
    left -= dt;
    for (const [k, v] of [["x", "vx"], ["y", "vy"]]) {
      shown[v] += (pull * pull * (mark[k] - shown[k]) - 2 * pull * shown[v]) * dt;
      shown[k] += shown[v] * dt;
    }
  }
  if (reach.held) reach.carry(shown.x, shown.y - lift(now));
}

// The word itself counts first, but the fingers below it may also point at the place.
const findPlace = (word, fingers) => (game.drop ? reach.nearest(reach.places(), [word, { ...fingers, extra: 18 }], PLACE * near(), target?.element) : null);

function drop(from, now) {
  const word = { x: from.x, y: from.y - lift(now) };
  const place = findPlace(word, from);
  if (place) pulse = { at: now, box: reach.box(place.element), colour: TARGET };
  reach.drop(reach.held.moved ? place : null);
  target = null;
}

/* ---------- Drawing ---------- */
// The pose of the hand, measured from the place where the fingers meet.
function keepPose(points, spot) {
  const next = points.map((p) => ({ x: (p.x - spot.x) / spot.size, y: (p.y - spot.y) / spot.size }));
  const part = grab.closed ? 0.15 : 0.55; // the glove holds still while it carries
  pose = pose ? pose.map((p, i) => ({ x: p.x + (next[i].x - p.x) * part, y: p.y + (next[i].y - p.y) * part })) : next;
}

let shown = null, last = 0;
function draw(now) {
  ctx.clearRect(0, 0, W, H);
  if (pulse && now - pulse.at < 380) {
    const k = (now - pulse.at) / 380;
    ctx.strokeStyle = pulse.colour;
    ctx.globalAlpha = 1 - k;
    ctx.lineWidth = 5;
    ctx.beginPath();
    if (pulse.box) { const { x, y, w, h } = pulse.box, e = 6 + k * 16; ctx.roundRect(x - e, y - e, w + 2 * e, h + 2 * e, 18 + e); } else ctx.arc(pulse.x, pulse.y, 12 + k * 26, 0, 7);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (!mark || !pose || !shown) return;
  if (target?.element.isConnected) {
    const { x, y, w, h } = reach.box(target.element), e = 5;
    ctx.strokeStyle = reach.held ? TARGET : RING;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(x - e, y - e, w + 2 * e, h + 2 * e, Math.min(22, h / 3 + e));
    ctx.stroke();
  }
  const size = Math.min(96, Math.max(64, H * 0.115)), away = Math.max(0, now - seenAt - 200);
  drawGlove(ctx, pose.map((p) => ({ x: shown.x + p.x * size, y: shown.y + p.y * size })), size, { fill: grab.closed ? HOLDS : OPEN, alpha: Math.max(0.3, (grab.closed ? 0.92 : 0.8) - away / 900) });
  // A held word is in front of the hand, so that it can be read.
  const word = reach.held?.moved && !game.line && reach.doc.querySelector(".drag-ghost, .drag-float, .word-ghost, [data-air=ghost]");
  if (word) {
    const { x, y, w, h } = reach.box(word);
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, w - 4, h - 4, 16);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
  }
  if (!grab.closed) {
    ctx.beginPath();
    ctx.arc(shown.x, shown.y, 7, 0, 7);
    ctx.fillStyle = RING;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#fff";
    ctx.stroke();
  }
}

function frame(now) {
  if (!running) return;
  requestAnimationFrame(frame);
  const key = screenKey();
  if (key !== view0) { view0 = key; layOut(); target = null; } else if (now - fitAt > 400 && !reach.held) { fitAt = now; layOut(true); }
  const editing = reach.editing();
  over.hidden = editing;
  $("teacher").textContent = editing ? "Back to the game" : "Teacher’s page";
  if (cameraOn && !editing) look(now);
  hint(now, editing);
  $("eye").classList.toggle("sees", Boolean(mark));
  if (cameraOn && !editing) child?.wake(now, now - seenAt < 2500, Boolean(reach.held));
  if (!editing) { glide(now); draw(now); }
  last = now;
}

// For the tests: what the page believes at this moment.
export const state = () => ({ pen, grab, mark, closed: grab.closed, gap: grab.gap, target: target?.element ?? null, held: reach?.held ?? null, reach, view: view.box, seenAt, W, H });
if (["localhost", "127.0.0.1"].includes(location.hostname)) window.airState = state;
