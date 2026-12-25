// Judges handwriting that was written freely on the lines: is it the right word, which letters
// must be written again, and what the pupil should do better. Everything here works without internet.
// Sizes are in grid units, see letters.js: the lines are 50 apart, the letters stand on 100.
import { SHAPES, layout } from "./letters.js";

const LETTERS = Object.keys(SHAPES.print);
const TALL = "bdfhklt";
const TAILS = { print: "gjpqy", cursive: "fgjpqyz" };
const LOOPS = { print: "abdegopqABDOPQR", cursive: "adgoqOQ" }; // must be closed
const BARS = { print: "tfAEFHTQ", cursive: "tAFTZQ" };         // have a short line of their own
let style = "print"; // the handwriting that is being measured: print or cursive
// Letters whose small and capital forms differ only in size.
const same = (a, b) => a === b || (a.toLowerCase() === b.toLowerCase() && "ckopsuvwxz".includes(a.toLowerCase())) || ("Il".includes(a) && "Il".includes(b));

/* ---------- Shapes as evenly spaced points, each with the direction of the line ---------- */
function walk(stroke, step) {
  const even = [{ x: stroke[0].x, y: stroke[0].y }];
  for (let i = 1; i < stroke.length; i++) {
    const p = stroke[i];
    for (let q = even.at(-1), d = Math.hypot(p.x - q.x, p.y - q.y); d >= step; q = even.at(-1), d = Math.hypot(p.x - q.x, p.y - q.y)) {
      even.push({ x: q.x + (p.x - q.x) * step / d, y: q.y + (p.y - q.y) * step / d });
    }
  }
  return even.map((p, i) => {
    const a = even[Math.max(0, i - 1)], b = even[Math.min(even.length - 1, i + 1)], d = Math.hypot(b.x - a.x, b.y - a.y);
    return { ...p, ux: d ? (b.x - a.x) / d : 0, uy: d ? (b.y - a.y) / d : 0 }; // a dot has no direction
  });
}

const box = (pts) => {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
  return { x0, x1, y0, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
};

// How far off a line may be depends on the size of the letter. A tall one gets only half of its
// extra height as room for that: the parts that tell it apart are not bigger.
const sizeOf = ({ w, h }) => Math.max(40, w, style === "print" ? Math.min(h, 25 + h / 2) : h > 100 ? Math.max(100, h / 1.2) : h);

const models = {};
function modelsOf(letter, step) {
  const key = style + letter + step;
  models[key] ??= SHAPES[style][letter].map((strokes) => {
    const pts = strokes.flatMap((s, part) => walk(s, step).map((p) => ({ ...p, part })));
    return { letter, strokes, pts, box: box(pts), size: sizeOf(box(pts)) };
  });
  return models[key];
}
const mirrored = (m) => ({ ...m, pts: m.pts.map((p) => ({ ...p, x: m.box.x0 + m.box.x1 - p.x, ux: -p.ux })) });

/* ---------- Laying a shape over the writing ---------- */
const limit = (v, low, high) => Math.min(high, Math.max(low, v));
const TURN = 14; // a line running the wrong way counts as being this much further off

function nearest(p, others) {
  let best = Infinity, who = null;
  for (const o of others) {
    const plain = (p.ux || p.uy) && (o.ux || o.uy);
    const d = Math.hypot(o.x - p.x, o.y - p.y) + (plain ? TURN * (1 - Math.abs(p.ux * o.ux + p.uy * o.uy)) : 0);
    if (d < best) { best = d; who = o; }
  }
  return { d: best, who };
}

// Finds the size, place and slant that lay the ink best over the model, then measures what is left.
// A pupil may write big, narrow or slanted: that is not a wrong letter.
function fit(ink, model, rounds = 4, quick = false) {
  const b = box(ink), m = model.box;
  let best = null;
  const tall = m.h > 12 && b.h > 6 ? m.h / b.h : 1, wide = m.w > 12 && b.w > 6 ? m.w / b.w : 0;
  // Upright to fill the same space, upright at the size of the lines, and leaning to the right.
  const starts = [[tall, wide, 0], [1, 1, 0], [tall, wide, 0.3]];
  for (const [startY, startX, lean] of quick ? starts.slice(0, 1) : starts) {
    let sy = limit(startY, 0.4, 2.6), sx = limit(startX || sy, sy * 0.55, sy * 1.8), slant = lean * sy, cx = m.cx, cy = m.cy;
    const place = (p) => ({ x: (p.x - b.cx) * sx + (p.y - b.cy) * slant + cx, y: (p.y - b.cy) * sy + cy, ux: p.ux, uy: p.uy });
    let laid = ink.map(place);
    for (let r = 0; r < rounds; r++) {
      // Each ink point is pulled to the nearest model point, and each model point pulls the nearest ink.
      const pairs = [];
      laid.forEach((p, i) => pairs.push([ink[i], nearest(p, model.pts).who, 1]));
      laid.forEach((p, i) => { p.from = ink[i]; });
      const even = ink.length / model.pts.length;
      for (const q of model.pts) pairs.push([nearest(q, laid).who.from, q, even]);
      let n = 0, xx = 0, xy = 0, yy = 0, xt = 0, yt = 0, yv = 0, mx = 0, my = 0, tx = 0, ty = 0;
      for (const [p, q, w] of pairs) { n += w; mx += w * p.x; my += w * p.y; tx += w * q.x; ty += w * q.y; }
      mx /= n; my /= n; tx /= n; ty /= n;
      for (const [p, q, w] of pairs) {
        const x = p.x - mx, y = p.y - my, u = q.x - tx, v = q.y - ty;
        xx += w * x * x; xy += w * x * y; yy += w * y * y; xt += w * x * u; yt += w * y * u; yv += w * y * v;
      }
      const hold = n * 40; // keeps thin letters such as l from being stretched without end
      sy = limit((yv + hold * sy) / (yy + hold), 0.4, 2.6);
      const a11 = xx + hold, a22 = yy + hold * 4, t1 = xt + hold * limit(sx, sy * 0.55, sy * 1.8), det = a11 * a22 - xy * xy;
      sx = limit((t1 * a22 - yt * xy) / det, sy * 0.55, sy * 1.8);
      slant = limit((a11 * yt - xy * t1) / det, -0.45 * sy, 0.45 * sy);
      cx = tx + (b.cx - mx) * sx + (b.cy - my) * slant;
      cy = ty + (b.cy - my) * sy;
      laid = ink.map(place);
    }
    const reach = 0.3 * model.size, off = laid.map((p) => Math.min(reach, nearest(p, model.pts).d)), gone = model.pts.map((q) => nearest(q, laid).d);
    const mean = (list) => list.reduce((s, v) => s + v, 0) / list.length;
    const cost = (mean(off) + mean(gone.map((d) => Math.min(reach, d)))) / (2 * reach) + 0.05 * Math.abs(Math.log(sx / sy)) + 0.08 * Math.abs(slant / sy);
    if (!best || cost < best.cost) best = { cost, gone, sx, sy, letter: model.letter, model, base: b.cy + (100 - cy) / sy };
  }
  return best;
}

const fitLetter = (ink, letter, step, rounds, quick) => modelsOf(letter, step).map((m) => fit(ink, m, rounds, quick)).reduce((a, b) => (b.cost < a.cost ? b : a));

// Tall or short, above or below the line: size on the page tells apart letters that share a shape.
function misplaced(ink, letter) {
  const b = box(ink); // some letters may be written with or without a tail: the nearest form counts
  return Math.min(...modelsOf(letter, 4).map(({ box: m }) => Math.max(0, Math.abs(b.y0 - m.y0) - 14) + Math.max(0, Math.abs(b.y1 - m.y1) - 14)));
}

/* ---------- Which line belongs to which letter ---------- */
const GROUP = 0.55; // lines that share this much of their width are parts of one letter

function group(strokes) {
  const groups = strokes.map((s, i) => ({ ids: [i], box: box(s) })).sort((a, b) => a.box.cx - b.box.cx);
  for (let merged = true; merged;) {
    merged = false;
    search: for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++) {
      const a = groups[i].box, b = groups[j].box, shared = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
      if (shared + 5 > GROUP * (Math.min(a.w, b.w) + 5)) {
        groups[i] = { ids: [...groups[i].ids, ...groups[j].ids], box: box([{ x: a.x0, y: a.y0 }, { x: a.x1, y: a.y1 }, { x: b.x0, y: b.y0 }, { x: b.x1, y: b.y1 }]) };
        groups.splice(j, 1);
        merged = true;
        break search;
      }
    }
  }
  return groups.sort((a, b) => a.box.cx - b.box.cx);
}

const MISSING = 0.75;
const spare = (length) => Math.min(0.6, length * 0.0038); // the cost of leaving a line out
const lengthOf = (s) => s.reduce((sum, p, i) => sum + (i ? Math.hypot(p.x - s[i - 1].x, p.y - s[i - 1].y) : 0), 0);

// Shares the pieces out over the letters of the word, from left to right, at the lowest total cost.
// `most` is the largest number of pieces one letter may take.
function share(pieces, letters, most, price) {
  const P = pieces.length, N = letters.length;
  const best = Array.from({ length: P + 1 }, () => Array(N + 1).fill(Infinity)), back = Array.from({ length: P + 1 }, () => Array(N + 1));
  best[0][0] = 0;
  for (let i = 0; i <= P; i++) for (let j = 0; j <= N; j++) {
    const now = best[i][j];
    if (now === Infinity) continue;
    const go = (a, b, cost, take) => { if (now + cost < best[a][b]) { best[a][b] = now + cost; back[a][b] = [i, j, take]; } };
    if (i < P) go(i + 1, j, spare(pieces[i].length), null);
    if (j < N) go(i, j + 1, MISSING, null);
    if (j < N) for (let k = 1; k <= most && i + k <= P; k++) {
      const cost = price(i, i + k, letters[j]);
      if (cost !== null) go(i + k, j + 1, cost, [i, i + k]);
    }
  }
  const taken = Array(N).fill(null);
  for (let i = P, j = N; i || j;) { const [a, b, take] = back[i][j]; if (take) taken[b] = take; i = a; j = b; }
  return { cost: best[P][N], taken };
}

const NOISE = 35; // a stray mark shorter than this is forgiven

// Returns, for each letter, the lines (or parts of lines) that make it.
function split(strokes, letters) {
  if (letters.length === 1) return { parts: [strokes.map((_, id) => ({ id }))], extra: 0 };
  const coarse = strokes.map((s) => walk(s, 8)), lengths = strokes.map(lengthOf);
  const groups = group(strokes).map((g) => ({ ...g, length: g.ids.reduce((n, id) => n + lengths[id], 0), pts: g.ids.flatMap((id) => coarse[id]) }));
  const solve = (pieces, most) => {
    const known = new Map();
    const { cost, taken } = share(pieces, letters, most, (from, to, letter) => {
      const key = `${from} ${to} ${letter}`;
      if (!known.has(key)) {
        const own = pieces.slice(from, to), length = own.reduce((n, p) => n + p.length, 0), usual = modelsOf(letter, 4)[0].pts.length * 4;
        const fits = to - from === 1 || (length > usual * 0.4 && length < usual * 2.2), pts = fits && own.flatMap((p) => p.pts);
        known.set(key, fits ? fitLetter(pts, letter, 8, 3, true).cost + 0.004 * misplaced(pts, letter) : null);
      }
      return known.get(key);
    });
    const used = new Set(taken.flatMap((t) => (t ? Array.from({ length: t[1] - t[0] }, (_, i) => t[0] + i) : [])));
    return { cost, taken: taken.map((t) => t && pieces.slice(...t)), extra: pieces.filter((p, i) => !used.has(i) && p.ids && p.length > NOISE).length };
  };
  const plain = solve(groups, 4);
  plain.parts = plain.taken.map((t) => t && t.flatMap((g) => g.ids.map((id) => ({ id }))));
  if (!plain.parts.includes(null) && plain.cost < 0.3 * letters.length) return plain;

  // Perhaps some letters were written together, without opening the hand between them.
  // Cut the wide lines into short pieces and share those out instead.
  const CUT = 12, WIDE = 60, pieces = [], riders = [];
  for (const g of groups) {
    if (g.box.w < WIDE) { pieces.push(g); continue; }
    const longest = Math.max(...g.ids.map((id) => lengths[id]));
    for (const id of [...g.ids].sort((a, b) => box(strokes[a]).x0 - box(strokes[b]).x0)) {
      if (lengths[id] < 45 && lengths[id] < longest / 2) { riders.push(id); continue; } // a dot or a short bar
      const n = Math.max(1, Math.round(lengths[id] / CUT)), fine = walk(strokes[id], 4);
      for (let k = 0; k < n; k++) {
        const pts = fine.slice(Math.floor(k * fine.length / n), Math.ceil((k + 1) * fine.length / n)).filter((_, i) => i % 2 === 0);
        if (pts.length) pieces.push({ id, from: k / n, to: (k + 1) / n, pts, length: lengths[id] / n });
      }
    }
  }
  if (pieces.length > 160) return plain;
  const joined = solve(pieces, 32);
  if (joined.cost >= plain.cost) return plain;
  joined.parts = joined.taken.map((t) => {
    if (!t) return null;
    const out = [];
    for (const p of t) {
      if (p.ids) { out.push(...p.ids.map((id) => ({ id }))); continue; }
      const last = out.at(-1);
      if (last?.id === p.id && last.to === p.from) last.to = p.to; else out.push({ id: p.id, from: p.from, to: p.to });
    }
    return out;
  });
  for (const id of riders) {
    let best = null;
    joined.parts.forEach((p, i) => { if (p) { const d = Math.abs(box(p.flatMap((q) => slice(strokes[q.id], q.from, q.to))).cx - box(strokes[id]).cx); if (!best || d < best.d) best = { d, i }; } });
    if (best) joined.parts[best.i].push({ id });
  }
  return joined;
}

// A part of a line, from one share of its length to another.
function slice(stroke, from = 0, to = 1) {
  const n = stroke.length - 1;
  return stroke.slice(Math.floor(from * n), Math.max(Math.floor(from * n) + 1, Math.ceil(to * n) + 1));
}

/* ---------- Joined writing ---------- */
// In joined writing the whole word is one line. Everyone draws it in the same order, so the line of
// the pupil is laid beside the line of the example, from beginning to end, each point beside the one
// that has the same height and direction (dynamic time warping). Where a letter of the example ends,
// the letter of the pupil ends too.
function follow(strokes, text, letters) {
  const lengths = strokes.map(lengthOf), boxes = strokes.map(box);
  const { parts } = layout(text, "cursive");

  // Dots and bars come after the word. They are short, and stand above or across another line.
  const isMark = strokes.map((s, i) => {
    const b = boxes[i], under = boxes.some((o, k) => k !== i && lengths[k] > lengths[i] && Math.min(o.x1, b.x1) - Math.max(o.x0, b.x0) > 0.4 * b.w - 3);
    const straight = Math.hypot(s.at(-1).x - s[0].x, s.at(-1).y - s[0].y) > 0.88 * lengths[i];
    return (under && ((lengths[i] < 40 && b.cy < 52) || (straight && lengths[i] < 100 && b.w > 0.5 * b.h && b.cy < 90))) || (lengths[i] < 14 && b.cy < 48);
  });
  let order = strokes.map((_, i) => i).filter((i) => !isMark[i]);
  if (order.some((i, k) => k && boxes[i].cx < boxes[order[k - 1]].x0 - 20)) order = [...order].sort((a, b) => boxes[a].x0 - boxes[b].x0);
  const none = { shut: [], wide: [], parts: letters.map(() => null), own: letters.map(() => null), extra: 0, loose: 0, joints: 0 };
  if (!order.length) return none;

  const STEP = 4, inkPts = order.flatMap((id) => walk(strokes[id], STEP).map((p, i, all) => ({ ...p, id, part: all.length > 1 ? i / (all.length - 1) : 0 })));
  const example = parts.map((p, k) => ({ ...p, k })).filter((p) => !p.mark);
  const goal = example.flatMap((p) => {
    const way = p.way ? lengthOf(p.pts.slice(0, p.way + 1).map(([x, y]) => ({ x, y }))) : 0;
    return walk(p.pts.map(([x, y]) => ({ x, y })), STEP).map((q, i) => ({ ...q, k: p.k, own: i * STEP >= way }));
  });
  const a = box(inkPts), b = box(goal), sy = limit(b.h / Math.max(20, a.h), 0.5, 2), sx = b.w / Math.max(20, a.w);
  const laid = inkPts.map((p) => ({ x: (p.x - a.x0) * sx + b.x0, y: (p.y - a.cy) * sy + b.cy, ux: p.ux, uy: p.uy }));
  const N = goal.length, M = laid.length, cost = new Float32Array(N * M), from = new Uint8Array(N * M);
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
    const p = goal[i], q = laid[j], here = Math.min(1.2, Math.abs(p.y - q.y) / 40) + 0.6 * (1 - p.ux * q.ux - p.uy * q.uy) + Math.min(1, Math.abs(p.x - q.x) / 110) * 0.7;
    const both = i && j ? cost[(i - 1) * M + j - 1] : Infinity, up = i ? cost[(i - 1) * M + j] + 0.12 : Infinity, left = j ? cost[i * M + j - 1] + 0.12 : Infinity;
    const best = i || j ? Math.min(both, up, left) : 0;
    cost[i * M + j] = best + here;
    from[i * M + j] = best === both ? 0 : best === up ? 1 : 2;
  }
  const first = Array(N).fill(M), last = Array(N).fill(-1);
  for (let i = N - 1, j = M - 1; i >= 0 && j >= 0;) {
    first[i] = Math.min(first[i], j); last[i] = Math.max(last[i], j);
    const f = from[i * M + j];
    if (!i && !j) break;
    if (f !== 2) i--;
    if (f !== 1) j--;
  }

  // The pieces of line that lie beside the points of one letter.
  const pieces = (test, more = 0) => {
    let lo = M, hi = -1;
    goal.forEach((g, i) => { if (test(g)) { lo = Math.min(lo, first[i]); hi = Math.max(hi, last[i]); } });
    const out = [];
    for (let j = lo; j <= Math.min(M - 1, hi + more); j++) {
      const p = inkPts[j], now = out.at(-1);
      if (now?.id === p.id) now.to = p.part; else out.push({ id: p.id, from: p.part, to: p.part });
    }
    return out.filter((q) => q.to > q.from || lengths[q.id] < 8);
  };
  const size = (list) => list.reduce((n, q) => n + (q.to - q.from) * lengths[q.id], 0);
  const result = { ...none, shut: [], wide: [], parts: [], own: [] };
  letters.forEach(({ at }, n) => {
    const mine = example.filter((p) => p.at === at).map((p) => p.k), usual = goal.filter((g) => mine.includes(g.k) && g.own).length * STEP;
    const own = pieces((g) => mine.includes(g.k) && g.own), all = pieces((g) => mine.includes(g.k)), there = size(own) > 0.3 * usual * (a.h / b.h);
    result.own[n] = there ? own : null;
    result.wide[n] = there ? pieces((g) => mine.includes(g.k), 5) : null; // a round letter may be closed by the line that joins it
    // An open "c" whose line comes back to its own beginning is an "o".
    if (there && letters[n].ch === "c") {
      let end = -1, begin = M;
      goal.forEach((g, i) => { if (mine.includes(g.k) && g.own) { end = Math.max(end, last[i]); begin = Math.min(begin, first[i]); } });
      result.shut.push(inkPts.slice(end - 2, end + 14).some((p) => Math.hypot(p.x - inkPts[begin].x, p.y - inkPts[begin].y) < 11) ? n : -1);
    }
    result.parts[n] = there ? all : null;
  });
  // Each dot or bar goes to the nearest letter that needs one, or else to the nearest letter.
  strokes.forEach((s, id) => {
    if (!isMark[id]) return;
    let best = null;
    result.own.forEach((p, i) => {
      if (!p) return;
      const o = box(p.flatMap((q) => slice(strokes[q.id], q.from, q.to))), d = Math.abs((o.x0 + (o.x1 - o.x0) * 0.4) - boxes[id].cx) + ("ijtxAFTZ".includes(letters[i].ch) ? 0 : 45);
      if (!best || d < best.d) best = { d, i };
    });
    if (best) { result.own[best.i].push({ id }); result.parts[best.i] !== result.own[best.i] && result.parts[best.i].push({ id }); }
  });
  // Which letters are really joined? Schools let the pen lift before a round letter, close to it.
  for (let i = 1; i < letters.length; i++) {
    const [p, q] = [result.own[i - 1], result.own[i]].map((l) => l?.filter((s) => s.from !== undefined)), small = /[a-pr-z]/.test(letters[i - 1].ch) && /[a-z]/.test(letters[i].ch);
    if (!small || letters[i].at !== letters[i - 1].at + 1 || !p?.length || !q?.length) continue;
    result.joints++;
    const end = p.at(-1), start = (result.parts[i].find((s) => s.from !== undefined) ?? q[0]);
    const x = strokes[end.id], y = strokes[start.id], e = slice(x, end.from, end.to).at(-1);
    // A round letter begins at its far side: what counts is how close the two lines come.
    const near = Math.min(...y.map((r) => Math.hypot(r.x - e.x, r.y - e.y)), ...slice(y, start.from, start.to).flatMap((r) => slice(x, end.from, end.to).filter((_, k) => k % 4 === 0).map((t) => Math.hypot(r.x - t.x, r.y - t.y))));
    if (end.id !== start.id && near > ("acdgoq".includes(letters[i].ch) ? 26 : 12)) result.loose++;
  }
  return result;
}

/* ---------- Faults a pupil can put right ---------- */
// A round letter is closed when ink, drawn with a thick pen, shuts in some paper.
function closed(strokes, size) {
  // Joined letters begin beside the place where they close, so there the pen is as thick as on the screen.
  const pts = strokes.flatMap((s) => walk(s, 3)), b = box(pts), cell = 4, pen = Math.max(style === "cursive" ? 7 : 5, size * 0.09), pad = pen + 2 * cell;
  const w = Math.ceil((b.w + 2 * pad) / cell), h = Math.ceil((b.h + 2 * pad) / cell), map = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const px = b.x0 - pad + (x + 0.5) * cell, py = b.y0 - pad + (y + 0.5) * cell;
    if (pts.some((p) => (p.x - px) ** 2 + (p.y - py) ** 2 < pen * pen)) map[y * w + x] = 1;
  }
  const todo = [0];
  map[0] = 1;
  while (todo.length) {
    const i = todo.pop(), x = i % w;
    for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !map[j]) { map[j] = 1; todo.push(j); }
  }
  return map.some((v) => !v);
}

// The dot of i and j: a short mark above the longest line.
function dotted(strokes) {
  const boxes = strokes.map((s) => ({ ...box(s), length: lengthOf(s) })), stem = boxes.reduce((a, b) => (b.length > a.length ? b : a));
  return boxes.some((b) => b !== stem && b.length < 40 && b.cy < stem.y0 + 4);
}

// The bar of a "t" is short, and may stand on one side only. It is there when the pen came back for
// it, or when the upper part of the letter reaches well beside its stem.
function barred(strokes) {
  if (strokes.length > 1) return true;
  const pts = walk(strokes[0], 4), top = pts.reduce((a, b) => (b.y < a.y ? b : a)), foot = pts.reduce((a, b) => (b.y > a.y ? b : a)), h = Math.max(1, foot.y - top.y);
  return pts.some((p) => p.y < foot.y - 0.4 * h && Math.abs(p.x - (top.x + (foot.x - top.x) * (p.y - top.y) / h)) > 0.13 * h);
}

const FAIR = 0.34, SURE = 0.22;
const EVEN = "ovwxHIMOTUVWXY"; // the same seen in a mirror: a loop or a curl does not turn them round
const SLIP = 28; // a letter may stand this far from its line: about half a space, for a hand in the air

function judgeLetter(strokes, letter) {
  const ink = strokes.flatMap((s) => walk(s, 5));
  const mine = fitLetter(ink, letter, 5, 6);
  // Which other letter is it most like? A quick look at all of them, then a careful one at the best.
  const thin = strokes.flatMap((s) => walk(s, 9)), away = (l) => 0.003 * misplaced(ink, l);
  const quick = LETTERS.map((l) => [l, fitLetter(thin, l, 9, 2, true).cost + away(l)]).sort((a, b) => a[1] - b[1]);
  const other = quick.filter(([l]) => !same(l, letter)).slice(0, 9)
    .map(([l]) => { const f = fitLetter(ink, l, 5, 4); f.rank = f.cost + away(l); return f; })
    .reduce((a, b) => (b.rank < a.rank ? b : a));
  const limit = quick.find(([l]) => l === letter)[1] + 0.1, near = quick.filter(([, r]) => r < limit).map(([l]) => l).join(""); // letters it could also be
  const rank = mine.cost + 0.003 * misplaced(ink, letter);
  const flipped = Math.min(...modelsOf(letter, 5).map((m) => fit(ink, mirrored(m), 4).cost));
  const part = [0, 0, 0].map((_, k) => { const own = mine.gone.filter((_, i) => mine.model.pts[i].part === k); return own.length ? own.filter((d) => d > 0.2 * mine.model.size).length / own.length : 0; });
  const lost = part.findIndex((p) => p > 0.6), hole = mine.gone.filter((d) => d > 0.24 * mine.model.size).length / mine.gone.length;
  const b = box(ink), height = 1 / mine.sy;
  return {
    letter, style, cost: mine.cost, rank, box: b, base: mine.base, height, ink,
    other: other.letter, otherRank: other.rank, near,
    sure: mine.cost < SURE && rank < other.rank - 0.01,
    fair: mine.cost < FAIR && (style === "cursive" ? rank < other.rank + 0.005 : rank < other.rank + 0.06 || (mine.cost < SURE && mine.cost < other.cost)),
    flipped: !EVEN.includes(letter) && flipped < mine.cost * 0.62 && flipped < 0.2,
    lost, hole, undotted: "ij".includes(letter) && !dotted(strokes), unbarred: letter === "t" && !barred(strokes), open: LOOPS[style].includes(letter) && !closed(strokes, b.h),
  };
}

const otherCase = (j) => j.other !== j.letter && j.other.toLowerCase() === j.letter.toLowerCase();

// The one thing to say about a letter that must be written again.
function reason(j) {
  if (!j) return "missing";
  const { letter, other } = j;
  if (j.flipped || ["bd", "db", "pq", "qp"].includes(letter + other) && j.otherRank < j.rank) return "turn";
  if (j.undotted) return "dot";
  if (j.unbarred || (letter !== "t" && BARS[j.style].includes(letter) && j.lost > 0)) return "bar";
  if (otherCase(j) && j.otherRank < j.rank) return letter === letter.toLowerCase() ? "small" : "capital";
  if (j.open && j.cost < FAIR) return "close";
  if (j.lost >= 0 || j.hole > 0.2) return "finish";
  return "look";
}

// Read as the right letter, but something in it must still be put right.
function slipOf(j) {
  const why = reason(j);
  if (why === "turn") return j.flipped ? why : null;
  if (why === "small" || why === "capital") return j.otherRank < j.rank - 0.06 && j.otherRank < FAIR ? why : null;
  return why === "dot" || why === "bar" ? why : null;
}

// Small things that do not make the word wrong, but would make it nicer. The worst comes first.
function advice(found, text, loose) {
  const list = [], ok = found.filter(Boolean), add = (tip, weight, who) => list.push({ tip, weight, who });
  const drop = ok.map((j) => j.base - 100), typical = (v) => [...v].sort((a, b) => a - b)[v.length >> 1];
  const low = typical(drop), all = ok.map((_, i) => i);
  if (Math.abs(low) > SLIP) add("line", Math.abs(low) / SLIP, all);
  else drop.forEach((d, i) => { if (Math.abs(d - low) > SLIP) add(TAILS[ok[i].style].includes(ok[i].letter) && d < 0 ? "tail" : "line", Math.abs(d - low) / SLIP, [i]); });
  const heights = ok.map((j) => j.height), usual = typical(heights);
  if (usual > 1.4) add("smaller", usual / 1.4, all);
  else if (usual < 0.6) add("bigger", 0.6 / usual, all);
  else heights.forEach((h, i) => {
    if (h / usual > 1.45) add("smaller", h / usual / 1.45, [i]);
    if (h / usual < 0.6) add(TALL.includes(ok[i].letter) ? "taller" : "bigger", 0.6 * usual / h, [i]);
  });
  if (loose) add("join", 1.5, all);
  else if (ok[0]?.style !== "cursive") for (let i = 1; i < ok.length; i++) {
    const gap = ok[i].box.x0 - ok[i - 1].box.x1;
    if (gap > 60 && !text.includes(" ")) add("together", gap / 60, [i - 1, i]);
    if (gap < -14) add("space", -gap / 14, [i - 1, i]);
  }
  ok.forEach((j, i) => { if (j.open) add("close", 1.2, [i]); });
  return list.sort((a, b) => b.weight - a.weight)[0] ?? null;
}

// Pairs the word that was read with the word that was wanted. Returns which wanted letters were read.
function matched(read, wanted) {
  const a = [...read.toLowerCase()], b = [...wanted.toLowerCase()], t = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const got = b.map(() => false);
  for (let i = 0, j = 0; i < a.length && j < b.length;) { if (a[i] === b[j]) { got[j] = true; i++; j++; } else if (t[i + 1][j] >= t[i][j + 1]) i++; else j++; }
  return { got, extra: a.length - t[0][0], share: t[0][0] / Math.max(a.length, b.length) };
}

// The slow part: finds the letters in the writing and measures each one. `lines` are in screen
// pixels, `guide` says where the writing lines are ({ scale, top }), `text` is the wanted word.
export function measure(lines, { scale, top }, text, kind = "print") {
  style = kind;
  // Evenly spaced points, so that a share of a line is also a share of its length.
  const strokes = lines.map((s) => {
    const line = s.map((p) => ({ x: p.x / scale, y: (p.y - top) / scale }));
    return [...walk(line, 2), line.at(-1)];
  });
  const letters = [...text].map((ch, at) => ({ ch, at })).filter((l) => l.ch !== " ");
  const { parts, own = parts, extra, joined = false, loose = 0, joints = 0, shut = [], wide = parts } = style === "cursive" && letters.length > 1 ? follow(strokes, text, letters) : split(strokes, letters.map((l) => l.ch));
  const cut = (list) => list.map((p) => p?.map((q) => slice(strokes[q.id], q.from, q.to)));
  return {
    text, letters, extra, joined, loose, joints,
    found: cut(own).map((p, i) => {
      const j = p && judgeLetter(p, letters[i].ch);
      if (j?.open && wide !== parts) j.open = !closed(cut(wide)[i], j.box.h);
      return j && shut.includes(i) ? { ...j, sure: false, fair: false, other: "o", otherRank: j.rank - 0.1 } : j;
    }),
    ids: parts.map((p) => (p ? [...new Set(p.map((q) => q.id))] : [])), // which lines each letter uses
    ink: cut(parts).map((p) => (p ?? []).map((s) => s.map(({ x, y }) => ({ x: x * scale, y: y * scale + top })))),
  };
}

// The quick part. `reading` is what the AI read without being told the word, or null when it was
// not asked. The verdict is "nice", "right" (with one tip), "again" (some letters) or "wrong".
export function decide(measured, reading = null) {
  const { text, letters, found, extra, joined, loose, joints } = measured;
  const word = letters.map((l) => l.ch).join(""), read = reading === null ? null : reading.replace(/[^A-Za-z]/g, "");
  const pairs = read === null ? null : matched(read, word), agrees = pairs !== null && pairs.got.every(Boolean) && pairs.extra === 0;
  const certain = extra === 0 && found.every((j) => j?.sure);

  // The AI reads the word as a whole, the measurements look at each letter. A letter passes when
  // the AI read it and its shape is not far off, or when its shape alone leaves no doubt.
  const good = found.map((j, i) => {
    if (!j) return false;
    // The example leads the eye in joined writing. When the AI, who does not know the word, reads
    // a letter that is nearly as likely, the AI is right.
    if (j.style === "cursive" && (word.length > 1 || j.otherRank < j.rank + 0.05) && read?.length === word.length && !same(read[i], word[i]) && (j.near + j.other).toLowerCase().includes(read[i].toLowerCase())) return false;
    if (certain || (joined && agrees)) return true;
    return pairs ? pairs.got[i] && j.cost < 0.5 : j.fair;
  });
  // Letters that pass, but lack a part or face the wrong way, are still written again.
  const why = found.map((j, i) => (good[i] ? slipOf(j) : reason(j)));
  const bad = why.map((w, i) => (w ? i : -1)).filter((i) => i >= 0), at = (i) => letters[i].at;
  const wrongAt = new Set(bad.map(at)), result = (verdict, tip = null, who = [], wrong = wrongAt) => ({ verdict, tip, who, wrong: [...wrong], read });

  const more = pairs !== null && !agrees && pairs.got.every(Boolean); // the AI also read something else
  if (!bad.length && (agrees || (extra === 0 && !more))) {
    // Joined writing with hardly a join in it is print.
    if (loose > joints / 2) return result("again", "join", []);
    const tip = advice(found, text, loose);
    return tip ? result("right", tip.tip, tip.who.map(at)) : result("nice");
  }
  const single = letters.length === 1, fine = (letters.length - bad.length) / letters.length;
  if (single ? why[0] === "look" && !found[0]?.fair : !agrees && (fine < 0.5 || (pairs && pairs.share < 0.5))) {
    return { ...result("wrong", null, [], letters.map((l) => l.at)), looksLike: single && found[0].otherRank < 0.2 ? found[0].other : null };
  }
  if (!bad.length) return result("again", "extra");
  const worst = bad.reduce((a, b) => ((found[b]?.cost ?? 1) > (found[a]?.cost ?? 1) ? b : a));
  const tip = joined && ["look", "finish", "missing"].includes(why[worst]) ? "lift" : why[worst];
  return result("again", tip, [at(worst)]);
}
