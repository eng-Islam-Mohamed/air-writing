// A quick eye for a fast hand. A hand that moves fast is only a smear in the camera picture, and
// the hand tracker, which looks for fingers, no longer finds it where it expects it. This eye does
// not know what a hand is. It keeps a small copy of the hand as it last looked and of the empty
// room behind it, and finds the place where that copy explains the new picture best.
const W = 160, H = 90, STEP = 2;

export class Sight {
  constructor() {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    this.ctx = canvas.getContext("2d", { willReadFrequently: true });
    this.now = new Float32Array(W * H * 3);
    this.raw = new Uint8Array(W * H);
    this.room = null;
    this.copy = null;
  }

  // Takes in a new picture. `gain` brightens a dark one. Returns how bright the picture really
  // is, or null when it is the same picture as before.
  look(picture, vw, vh, gain) {
    this.scale = vw / W;
    this.rows = Math.min(H, Math.round(vh / this.scale));
    this.ctx.drawImage(picture, 0, 0, W, this.rows);
    const { data } = this.ctx.getImageData(0, 0, W, this.rows), out = this.now;
    let sum = 0, change = 0;
    for (let i = 0, j = 0; i < data.length; i += 4, j += 3) {
      sum += 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2];
      change += Math.abs(data[i + 1] - this.raw[i >> 2]);
      this.raw[i >> 2] = data[i + 1];
      out[j] = data[i] * gain; out[j + 1] = data[i + 1] * gain; out[j + 2] = data[i + 2] * gain;
    }
    if (!this.room || Math.abs(gain - this.gain) > 0.15 * gain) { this.room = out.slice(); this.copy = null; }
    const same = change < data.length * 1e-4;
    this.gain = gain;
    return same ? null : sum / (data.length / 4);
  }

  box(points, margin) {
    const xs = points.map((p) => p.x / this.scale), ys = points.map((p) => p.y / this.scale), pad = margin * (Math.max(...ys) - Math.min(...ys));
    return { x0: Math.max(0, Math.floor(Math.min(...xs) - pad)), x1: Math.min(W, Math.ceil(Math.max(...xs) + pad)), y0: Math.max(0, Math.floor(Math.min(...ys) - pad)), y1: Math.min(this.rows, Math.ceil(Math.max(...ys) + pad)) };
  }

  // The room is learned slowly from everything outside the hand, so a pupil who sways is part of it.
  learnRoom(points) {
    const b = points ? this.box(points, 0.35) : null, { now, room } = this;
    for (let y = 0; y < this.rows; y++) for (let x = 0; x < W; x++) {
      if (b && x >= b.x0 && x < b.x1 && y >= b.y0 && y < b.y1) continue;
      const i = (y * W + x) * 3;
      for (let c = i; c < i + 3; c++) room[c] += (now[c] - room[c]) * 0.12;
    }
  }

  // The middle of the place where the picture differs most from the empty room: when the hand is
  // lost, the best place to look first. Null when nothing has moved.
  stir() {
    const CELL = 10, w = W / CELL, h = Math.floor(this.rows / CELL), cells = new Float32Array(w * h), { now, room } = this;
    for (let y = 0; y < h * CELL; y += STEP) for (let x = 0; x < W; x += STEP) {
      const i = (y * W + x) * 3;
      if (Math.abs(now[i] - room[i]) + Math.abs(now[i + 1] - room[i + 1]) + Math.abs(now[i + 2] - room[i + 2]) > 60) cells[Math.floor(y / CELL) * w + Math.floor(x / CELL)]++;
    }
    let best = 0, at = null;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (x + i >= 0 && x + i < w && y + j >= 0 && y + j < h) sum += cells[(y + j) * w + x + i];
      if (sum > best) { best = sum; at = { x: (x + 0.5) * CELL * this.scale, y: (y + 0.5) * CELL * this.scale }; }
    }
    return best > 25 ? at : null;
  }

  // Remembers how the hand looks: only the parts that differ from the room behind it.
  learnHand(points) {
    const b = this.box(points, 0.12), spots = [];
    for (let y = b.y0; y < b.y1; y += STEP) for (let x = b.x0; x < b.x1; x += STEP) {
      const i = (y * W + x) * 3, [r, g, k] = [this.now[i], this.now[i + 1], this.now[i + 2]];
      const differs = Math.abs(r - this.room[i]) + Math.abs(g - this.room[i + 1]) + Math.abs(k - this.room[i + 2]);
      if (differs > 45) spots.push(x, y, r, g, k);
    }
    if (spots.length >= 5 * 12) this.copy = Float32Array.from(spots);
  }

  // How much better the copy, moved by dx and dy, explains the picture than the empty room does.
  gainAt(dx, dy) {
    const { copy, now, room } = this;
    let sum = 0, seen = 0;
    for (let k = 0; k < copy.length; k += 5) {
      const x = copy[k] + dx, y = copy[k + 1] + dy;
      if (x < 0 || y < 0 || x >= W || y >= this.rows) continue;
      const i = (y * W + x) * 3;
      const asRoom = Math.abs(now[i] - room[i]) + Math.abs(now[i + 1] - room[i + 1]) + Math.abs(now[i + 2] - room[i + 2]);
      const asHand = Math.abs(now[i] - copy[k + 2]) + Math.abs(now[i + 1] - copy[k + 3]) + Math.abs(now[i + 2] - copy[k + 4]);
      sum += Math.min(150, asRoom) - Math.min(150, asHand);
      seen++;
    }
    return seen < copy.length / 5 * 0.35 ? -Infinity : sum / (copy.length / 5);
  }

  // Where did the hand go? `guess` is the expected movement, in camera pixels since the copy was
  // made. Returns the movement found, or null when nothing in the picture looks like the hand.
  find(guess, reach) {
    if (!this.copy) return null;
    const gx = Math.round(guess.x / this.scale), gy = Math.round(guess.y / this.scale), r = Math.ceil(reach / this.scale);
    let best = { score: -Infinity };
    const test = (dx, dy) => { const score = this.gainAt(dx, dy) - 0.12 * Math.hypot(dx - gx, dy - gy); if (score > best.score) best = { score, dx, dy }; };
    for (let dy = -r; dy <= r; dy += 3) for (let dx = -r; dx <= r; dx += 3) test(gx + dx, gy + dy);
    if (best.score === -Infinity) return null;
    const { dx, dy } = best;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) test(dx + i, dy + j);
    if (best.score < 8) return null;
    // Between the small pixels: a smear is widest around its true middle.
    const at = (i, j) => this.gainAt(best.dx + i, best.dy + j), mid = at(0, 0);
    const part = (a, b) => (Number.isFinite(a) && Number.isFinite(b) && 2 * mid - a - b > 1e-3 ? Math.max(-0.5, Math.min(0.5, (b - a) / (2 * (2 * mid - a - b)))) : 0);
    return { x: (best.dx + part(at(-1, 0), at(1, 0))) * this.scale, y: (best.dy + part(at(0, -1), at(0, 1))) * this.scale, score: best.score };
  }
}
