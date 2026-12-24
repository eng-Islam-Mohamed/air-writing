// The writing itself: how it is kept, how it is drawn, and the clean picture that is sent to be read.
import { layout, LINES } from "./letters.js";

const JOIN_MS = 160;  // a pause this short is the camera doubting the hand, not the pupil lifting
const BLINK_MS = 90;  // a hand mark shorter than this is an accident
const TAIL_MS = 45;   // opening the hand drags the last bit of the line away
const TAIL_PX = 24;

// A pupil often raises the finger just before it arrives at the dot of an "i". The way up to the
// dot is then a line that was not meant: one leap upwards, after which the hand stays there.
function dropRunUp(pts) {
  if (pts.length < 3) return;
  const [a, b] = pts, up = a.y - b.y, leap = Math.hypot(b.x - a.x, up);
  let rest = 0;
  for (let i = 2; i < pts.length; i++) rest += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  if (leap > 40 && b.t - a.t < 120 && Math.abs(b.x - a.x) < up * 1.5 && rest < leap * 0.35 && pts.at(-1).t - b.t > 100) pts.shift();
}

// The places the finger was seen, turned into the line it drew. Slow parts are steadied, because
// there the shaking shows. Fast parts are left exactly as seen, because there the shape matters.
// Each place looks equally far back and forward, so the line never trails behind the hand.
function steady(pts) {
  const n = pts.length;
  return pts.map((p, i) => {
    const reach = Math.min(i, n - 1 - i);
    if (!reach) return p;
    const a = pts[i - 1], b = pts[i + 1], speed = (Math.hypot(p.x - a.x, p.y - a.y) + Math.hypot(b.x - p.x, b.y - p.y)) / Math.max(1, b.t - a.t);
    const span = 8 + 37 * Math.max(0, Math.min(1, (0.9 - speed) / 0.7)); // speed in pixels per millisecond
    let x = 0, y = 0, sum = 0;
    for (let k = -reach; k <= reach; k++) {
      const q = pts[i + k], d = (q.t - p.t) / span;
      if (Math.abs(d) > 3) continue;
      const w = Math.exp(-d * d / 2);
      x += q.x * w; y += q.y * w; sum += w;
    }
    return { x: x / sum, y: y / sum, t: p.t };
  });
}

// A fast hand leaves wide gaps between camera pictures. This curve passes through every place
// (centripetal Catmull-Rom), so a round letter stays round instead of losing its corners.
function curve(pts) {
  const out = [pts[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const b = pts[i], c = pts[i + 1], length = Math.hypot(c.x - b.x, c.y - b.y);
    const steps = Math.ceil(length / 5);
    if (steps > 1) {
      const a = pts[i - 1] ?? { x: 2 * b.x - c.x, y: 2 * b.y - c.y }, d = pts[i + 2] ?? { x: 2 * c.x - b.x, y: 2 * c.y - b.y };
      const gap = (p, q) => Math.max(1e-3, Math.sqrt(Math.hypot(q.x - p.x, q.y - p.y)));
      const t1 = gap(a, b), t2 = t1 + gap(b, c), t3 = t2 + gap(c, d);
      const mix = (p, q, from, to, t) => ({ x: (p.x * (to - t) + q.x * (t - from)) / (to - from), y: (p.y * (to - t) + q.y * (t - from)) / (to - from) });
      for (let k = 1; k < steps; k++) {
        const t = t1 + (t2 - t1) * k / steps;
        const e = mix(a, b, 0, t1, t), f = mix(b, c, t1, t2, t), g = mix(c, d, t2, t3, t);
        out.push(mix(mix(e, f, 0, t2, t), mix(f, g, t1, t3, t), t1, t2, t));
      }
    }
    out.push(c);
  }
  return out;
}

export class Ink {
  constructor() { this.strokes = []; this.open = null; this.liftedAt = -Infinity; this.drawn = new WeakMap(); }
  get empty() { return this.strokes.length === 0; }

  // `joinWithin` is how far, in pixels, a line broken by the camera may be picked up again.
  add(x, y, t, joinWithin = 0) {
    if (!this.open) {
      const last = this.strokes.at(-1), end = last?.at(-1);
      if (end && t - this.liftedAt < JOIN_MS && Math.hypot(x - end.x, y - end.y) < joinWithin) this.open = last;
      else { this.open = [{ x, y, t }]; this.strokes.push(this.open); this.touchedAt = t; return; }
    }
    const last = this.open.at(-1);
    if (Math.hypot(x - last.x, y - last.y) >= 1.5) this.open.push({ x, y, t });
    this.touchedAt = t;
  }

  // `cut` is the moment when the hand began to open. Nothing after it was meant to be drawn.
  lift(now, byHand = false, cut = null) {
    if (!this.open) return;
    if (cut !== null) {
      this.touchedAt = Math.min(this.touchedAt, cut);
      this.open.splice(Math.max(1, this.open.filter((p) => p.t < cut).length));
    }
    if (byHand) {
      const pts = this.open, end = pts.at(-1), kept = pts.filter((p) => end.t - p.t >= TAIL_MS);
      if (this.touchedAt - pts[0].t < BLINK_MS) this.strokes.splice(this.strokes.indexOf(pts), 1);
      else if (kept.length > 6 && Math.hypot(end.x - kept.at(-1).x, end.y - kept.at(-1).y) < TAIL_PX) pts.splice(kept.length);
      dropRunUp(pts);
    }
    this.liftedAt = now;
    this.open = null;
  }

  // The finished lines, ready to be drawn, judged or read.
  lines() {
    return this.strokes.map((s) => {
      let kept = this.drawn.get(s);
      if (kept?.of !== s.length) this.drawn.set(s, kept = { of: s.length, line: curve(steady(s)) });
      return kept.line;
    });
  }

  // Takes away the lines with these numbers.
  remove(ids) { this.open = null; this.strokes = this.strokes.filter((_, i) => !ids.includes(i)); }
  undo() { this.open = null; this.strokes.pop(); }
  clear() { this.open = null; this.strokes = []; }
  scale(fx, fy) {
    for (const s of this.strokes) for (const p of s) { p.x *= fx; p.y *= fy; }
    this.drawn = new WeakMap();
  }
}

export function trace(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  if (pts.length === 1) ctx.lineTo(pts[0].x + 0.01, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
}

export function drawStrokes(ctx, strokes, color, width) {
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  for (const s of strokes) { trace(ctx, s); ctx.stroke(); }
}

// Where the writing lines go. A long word gets smaller lines, so that it fits on the page.
export function placeLines(text, stageW, stageH, style = "print") {
  const { width } = layout(text || "nnnnn", style), [first, , , last] = LINES[style], tall = last - first;
  const scale = Math.min(stageW * 0.76 / width, stageH * 0.588 / tall), top = stageH * 0.3 + (stageH * 0.59 - tall * scale) / 2 - first * scale;
  return { scale, top, line: (y) => top + y * scale };
}

// Black on white, cropped to the writing. No camera picture is ever included.
export function toPicture(strokes) {
  const pts = strokes.flat();
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
  const scale = Math.min(1100 / Math.max(w, 1), 300 / Math.max(h, 1), 3), pad = 45;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(200, Math.round(w * scale + pad * 2));
  canvas.height = Math.max(200, Math.round(h * scale + pad * 2));
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const dx = (canvas.width - w * scale) / 2, dy = (canvas.height - h * scale) / 2;
  drawStrokes(ctx, strokes.map((s) => s.map((p) => ({ x: (p.x - x0) * scale + dx, y: (p.y - y0) * scale + dy }))), "#000", 11);
  return canvas.toDataURL("image/png");
}
