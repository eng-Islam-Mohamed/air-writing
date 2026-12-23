// The red pen that shows how a letter is written. It moves like a hand, not like a machine: it
// starts gently, runs on the straight parts, slows down in the turns, almost stops at a corner,
// and between two lines it is lifted and carried through the air to the next beginning.
const TURN_SPAN = 7; // how far to each side, in grid units, a turn is felt
const LIFT_MS = 170;

// `strokes` are lists of points, `unit` is the size of one grid unit in them, `speed` in units per second.
export function plan(strokes, unit, speed) {
  const moves = [];
  let clock = 0, last = null;
  for (const raw of strokes) {
    // Evenly spaced points, so that a turn weighs the same everywhere.
    const pts = [raw[0]], step = 1.5 * unit;
    for (const p of raw) for (let q = pts.at(-1), d = Math.hypot(p.x - q.x, p.y - q.y); d >= step; q = pts.at(-1), d = Math.hypot(p.x - q.x, p.y - q.y)) pts.push({ x: q.x + (p.x - q.x) * step / d, y: q.y + (p.y - q.y) * step / d });
    pts.push(raw.at(-1));
    if (last) {
      const far = Math.hypot(pts[0].x - last.x, pts[0].y - last.y) / unit, lasts = 2 * LIFT_MS + far / speed * 700;
      moves.push({ from: clock, to: clock += lasts, air: [last, pts[0]] });
    }
    const n = pts.length, span = Math.round(TURN_SPAN / 1.5);
    const pace = pts.map((p, i) => {
      const a = pts[Math.max(0, i - span)], b = pts[Math.min(n - 1, i + span)];
      const ux = p.x - a.x, uy = p.y - a.y, vx = b.x - p.x, vy = b.y - p.y, long = Math.hypot(ux, uy) * Math.hypot(vx, vy);
      const turn = long ? Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy) / long))) : 0; // 0 is straight on, 3.14 is back again
      const ends = Math.min(1, 0.4 + Math.min(i, n - 1 - i) * 1.5 / 14);
      return Math.max(0.2, 1 / (1 + 1.5 * turn)) * ends;
    });
    const times = [clock];
    for (let i = 1; i < n; i++) {
      let mean = 0, count = 0;
      for (let k = Math.max(0, i - 3); k <= Math.min(n - 1, i + 3); k++) { mean += pace[k]; count++; }
      times.push(clock += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y) / unit / (speed * mean / count) * 1000);
    }
    if (n < 3) clock += 160; // a dot is pressed for a moment
    moves.push({ from: times[0], to: clock, pts, times });
    last = pts.at(-1);
  }
  return { moves, lasts: clock, start: strokes[0][0] };
}

// The lines written after `time`, and where the tip is. `up` is how high the pen is lifted, 0 to 1.
export function penAt({ moves, lasts }, time) {
  const lines = [];
  let tip = null, up = 0;
  for (const m of moves) {
    if (time < m.from) break;
    if (m.air) {
      const t = Math.min(1, (time - m.from) / (m.to - m.from)), s = t * t * (3 - 2 * t), [a, b] = m.air;
      tip = { x: a.x + (b.x - a.x) * s, y: a.y + (b.y - a.y) * s };
      up = Math.sin(Math.PI * t);
      continue;
    }
    up = 0;
    let i = m.times.findIndex((t) => t > time);
    if (i < 0) { lines.push(m.pts); tip = m.pts.at(-1); continue; }
    i = Math.max(1, i);
    const a = m.pts[i - 1], b = m.pts[i], f = Math.max(0, (time - m.times[i - 1]) / (m.times[i] - m.times[i - 1] || 1));
    tip = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
    lines.push([...m.pts.slice(0, i), tip]);
  }
  return { lines, tip, up, over: time - lasts };
}
