// The small film on the games page: a hand takes a word, carries it to its gap and lets it go.
import { drawGlove } from "./glove.js";

// The same hand twice, ready to take and closed. Measured from the wrist side of the palm, in palm lengths.
const OPEN = [[0.16, 0.65], [-0.13, 0.54], [-0.42, 0.34], [-0.69, 0.18], [-0.78, -0.03], [-0.35, -0.15], [-0.53, -0.52], [-0.62, -0.6], [-0.67, -0.6], [-0.15, -0.25], [-0.3, -0.73], [-0.41, -1], [-0.48, -1.17], [0.06, -0.24], [-0.05, -0.7], [-0.12, -0.98], [-0.17, -1.17], [0.27, -0.17], [0.22, -0.53], [0.19, -0.74], [0.16, -0.9]];
const SHUT = [[0.16, 0.65], [-0.13, 0.54], [-0.42, 0.34], [-0.49, 0.23], [-0.45, 0.11], [-0.35, -0.15], [-0.51, -0.38], [-0.51, -0.21], [-0.47, -0.02], [-0.15, -0.25], [-0.31, -0.72], [-0.41, -0.98], [-0.48, -1.14], [0.06, -0.24], [-0.05, -0.7], [-0.12, -0.97], [-0.17, -1.16], [0.27, -0.17], [0.22, -0.53], [0.19, -0.73], [0.16, -0.89]];
const MEET = [-0.46, 0.05];
const INK = "#17307a", MARKER = "#ffd02e", GOOD = "#177a45";
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = (t) => { const v = Math.max(0, Math.min(1, t)); return v * v * (3 - 2 * v); };

export function showDemo(canvas) {
  let on = true;
  const start = performance.now(), c = canvas.getContext("2d");
  const step = (now) => {
    if (!on) return;
    const dpr = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w) return;
    if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    const t = calm ? 2.6 : ((now - start) / 1000) % 6.2, u = h / 240;
    const from = { x: w * 0.16, y: h * 0.42 }, gap = { x: w * 0.64, y: h * 0.47 }, rest = { x: w * 0.4, y: h * 0.74 };
    const come = ease(t / 1.1), close = ease((t - 1.2) / 0.3), go = ease((t - 1.7) / 1.5), open = ease((t - 3.4) / 0.3), leave = ease((t - 3.9) / 1);
    const lift = 27 * u * close, held = close > 0.6 && open < 0.4, there = open >= 0.4;
    const hand = { x: rest.x + (from.x - rest.x) * come + (gap.x - from.x) * go + (rest.x + w * 0.4 - gap.x) * leave, y: rest.y + (from.y - rest.y) * come + (gap.y + lift - from.y) * go + (rest.y - gap.y - lift) * leave };
    // The gap and the picture beside it.
    c.font = `700 ${26 * u}px Andika, sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineWidth = 3 * u;
    const card = (x, y, dashed, colour) => {
      c.beginPath(); c.roundRect(x - 48 * u, y - 23 * u, 96 * u, 46 * u, 10 * u);
      c.setLineDash(dashed ? [8 * u, 6 * u] : []);
      c.fillStyle = dashed ? "#fff" : there ? "#d9f7e6" : MARKER; c.strokeStyle = colour; c.fill(); c.stroke(); c.setLineDash([]);
    };
    c.fillText("🐱", gap.x + 84 * u, gap.y);
    card(gap.x, gap.y, true, there ? GOOD : INK);
    const shut = Math.min(close, 1 - open), size = 62 * u;
    const glove = () => drawGlove(c, OPEN.map(([x, y], i) => ({ x: hand.x + (x + (SHUT[i][0] - x) * shut - MEET[0]) * size, y: hand.y + (y + (SHUT[i][1] - y) * shut - MEET[1]) * size })), size, { fill: held ? MARKER : "#fff", alpha: 0.94 });
    if (held) glove(); // a held word is in front of the hand
    const word = there ? gap : held ? { x: hand.x, y: hand.y - lift } : from;
    card(word.x, word.y, false, there ? GOOD : INK);
    c.fillStyle = INK;
    c.fillText("cat", word.x, word.y + 1);
    if (!held) glove();
    if (!calm) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  return () => { on = false; };
}
