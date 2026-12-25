import { layCursive, cursiveShapes } from "./cursive.js";

// Letter shapes as pen strokes, in the order a pupil should write them.
// They are the letters on the teacher's own sheets. The small "a" and "g" are as he writes them by hand.
// Grid: the lines are 50 apart and the letters stand on 100. As the teacher teaches it: small letters
// fill one space, "d" and "t" two, the other tall letters and all capitals three. Tails go down two.
// Paths use only absolute M, L and C commands so they can be read here without a browser.
// People draw lines downwards and to the right. Capitals begin at the top (only A climbs first), and
// people lift the pen as little as they can, so one stroke may go back over its own line:
// "b" goes down, up again and around without a lift.
const BOWL = "M46 60 C38 46 5 44 5 75 C5 106 38 106 46 88";
const HUMP = "L5 64 C14 46 48 46 48 75 C48 106 14 104 5 88";
const ROUND = "M54 -50 C-10 -50 -10 100 54 100 C118 100 118 -50 54 -50";

const GLYPHS = {
  A: [96, "M6 100 L48 -50 L90 100", "M22 46 L74 46"],
  B: [79, "M6 -50 L6 100", "M6 -50 L36 -50 C74 -50 74 22 36 22 L6 22 L41 22 C86 22 86 100 41 100 L6 100"],
  C: [91, "M86 -23 C62 -62 6 -58 6 25 C6 108 62 112 86 73"],
  D: [89, "M6 -50 L6 100", "M6 -50 L30 -50 C102 -50 102 100 30 100 L6 100"],
  E: [72, "M6 -50 L6 100", "M6 -50 L66 -50", "M6 22 L58 22", "M6 100 L66 100"],
  F: [70, "M6 -50 L6 100", "M6 -50 L66 -50", "M6 22 L55 22"],
  G: [96, "M86 -23 C62 -62 6 -58 6 25 C6 112 89 118 89 32 L54 32"],
  H: [84, "M6 -50 L6 100", "M78 -50 L78 100", "M6 22 L78 22"],
  I: [12, "M6 -50 L6 100"],
  J: [58, "M50 -50 L50 55 C50 112 6 112 6 62"],
  K: [77, "M6 -50 L6 100", "M70 -50 L6 31 L72 100"],
  L: [70, "M6 -50 L6 100 L66 100"],
  M: [103, "M6 -50 L6 100", "M6 -50 L52 48 L96 -50 L96 100"],
  N: [89, "M6 -50 L6 100", "M6 -50 L82 100 L82 -50"],
  O: [108, ROUND],
  P: [79, "M6 -50 L6 100", "M6 -50 L38 -50 C84 -50 84 31 38 31 L6 31"],
  Q: [110, ROUND, "M66 58 L102 106"],
  R: [82, "M6 -50 L6 100", "M6 -50 L38 -50 C84 -50 84 31 38 31 L6 31 L38 31 L74 100"],
  S: [74, "M67 -26 C53 -59 7 -59 7 -14 C7 28 70 19 70 62 C70 112 14 109 5 76"],
  T: [84, "M42 -50 L42 100", "M4 -50 L80 -50"],
  U: [84, "M6 -50 L6 48 C6 118 78 118 78 48 L78 -50"],
  V: [91, "M4 -50 L46 100 L88 -50"],
  W: [115, "M4 -50 L30 100 L58 -50 L85 100 L112 -50"],
  X: [84, "M6 -50 L78 100", "M78 -50 L6 100"],
  Y: [84, "M4 -50 L42 22", "M80 -50 L42 22 L42 100"],
  Z: [82, "M6 -50 L74 -50 L5 100 L77 100"],
  a: [60, `${BOWL} L46 52 L46 88 C46 101 53 101 60 92`],
  b: [52, `M5 -50 L5 100 ${HUMP}`],
  c: [46, "M43 60 C32 46 5 46 5 75 C5 104 32 106 43 91"],
  d: [50, `${BOWL} L46 0 L46 100`],
  e: [50, "M6 74 L45 74 C45 44 5 42 5 75 C5 106 34 106 44 92"],
  f: [40, "M39 -38 C32 -54 16 -52 16 -30 L16 100", "M3 50 L32 50"],
  g: [58, `${BOWL} L46 52 L46 168 C46 190 38 200 27 200 C15 200 9 190 12 174 C17 146 36 118 56 98`],
  h: [49, "M5 -50 L5 100 L5 68 C14 46 44 44 44 70 L44 100"],
  i: [10, "M5 52 L5 100", "M5 29 L5 32"],
  j: [25, "M20 52 L20 176 C20 202 5 204 2 188", "M20 29 L20 32"],
  k: [45, "M5 -50 L5 100", "M40 52 L5 77 L42 100"],
  l: [10, "M5 -50 L5 100"],
  m: [76, "M5 52 L5 100 L5 66 C12 46 38 46 38 68 L38 100 L38 66 C46 46 71 46 71 68 L71 100"],
  n: [49, "M5 52 L5 100 L5 66 C14 46 44 46 44 70 L44 100"],
  o: [52, "M26 50 C-2 50 -2 100 26 100 C54 100 54 50 26 50"],
  p: [52, `M5 52 L5 200 ${HUMP}`],
  q: [50, `${BOWL} L46 52 L46 200`],
  r: [34, "M5 52 L5 100 L5 68 C10 52 22 48 32 54"],
  s: [42, "M37 58 C30 46 6 48 6 62 C6 76 38 72 38 88 C38 104 10 104 4 92"],
  t: [26, "M5 0 L5 100", "M5 30 L22 30"],
  u: [49, "M5 52 L5 80 C5 106 36 104 44 84 L44 52 L44 100"],
  v: [46, "M3 52 L23 100 L43 52"],
  w: [64, "M3 52 L17 100 L32 52 L47 100 L61 52"],
  x: [44, "M4 52 L40 100", "M40 52 L4 100"],
  y: [50, "M6 52 L30 104", "M46 52 L4 200"],
  z: [46, "M5 52 L40 52 L4 100 L42 100"],
};

const GAP = 20;
const SPACE = 45;

function flatten(path) {
  const tokens = path.match(/[MLC]|-?\d+(?:\.\d+)?(?:e-?\d+)?/g);
  const pts = [];
  let i = 0, cmd = "", x = 0, y = 0;
  const num = () => parseFloat(tokens[i++]);
  while (i < tokens.length) {
    if (/[MLC]/.test(tokens[i])) cmd = tokens[i++];
    if (cmd === "M") { x = num(); y = num(); pts.push([x, y]); continue; }
    const from = [x, y];
    if (cmd === "L") {
      x = num(); y = num();
      const n = Math.max(1, Math.round(Math.hypot(x - from[0], y - from[1]) / 4));
      for (let k = 1; k <= n; k++) pts.push([from[0] + (x - from[0]) * k / n, from[1] + (y - from[1]) * k / n]);
    } else {
      const a = [num(), num()], b = [num(), num()];
      x = num(); y = num();
      for (let k = 1; k <= 24; k++) {
        const t = k / 24, u = 1 - t;
        pts.push([0, 1].map((d) => u * u * u * from[d] + 3 * u * u * t * a[d] + 3 * u * t * t * b[d] + t * t * t * [x, y][d]));
      }
    }
  }
  return pts;
}

// Other good ways to write the same letter. They are accepted, but never shown as the example.
const ALSO = {
  B: [["M6 -50 L6 100", "M6 -50 L36 -50 C70 -50 70 19 38 22 C84 22 84 100 38 100 L2 100"]],
  G: [["M86 -23 C62 -62 6 -58 6 25 C6 112 89 118 89 32 L89 106", "M50 32 L91 32"]],
  I: [["M24 -50 L24 100", "M6 -50 L42 -50", "M6 100 L42 100"]],
  J: [["M50 -50 L50 55 C50 112 6 112 6 62", "M24 -50 L74 -50"]],
  M: [["M6 100 L19 -50 L52 61 L84 -50 L98 100"]],
  U: [["M6 -50 L6 48 C6 118 78 118 78 48 L78 -50 L78 100"]],
  W: [["M4 -50 L30 100 L58 -12 L85 100 L112 -50"]],
  Y: [["M4 -50 L42 22", "M80 -50 L26 100"]],
  Z: [["M6 -50 L74 -50 L5 100 L77 100", "M19 25 L62 25"]],
  a: [[`${BOWL} L46 52 L46 100`], ["M8 62 C16 44 44 46 44 66 L44 100", "M44 72 C-6 66 -6 106 26 100 C38 98 44 88 44 80"]],
  f: [["M42 -44 C28 -58 18 -50 18 -28 L18 172 C18 202 4 204 0 190", "M3 50 L36 50"]],
  g: [[`${BOWL} L46 52 L46 174 C46 206 14 206 7 184`]],
  k: [["M5 -50 L5 100", "M5 76 C18 44 46 50 36 66 C30 76 12 74 8 76 C22 76 30 98 44 100"]],
  l: [["M5 -50 L5 84 C5 100 14 102 22 96"]],
  m: [["M5 52 L5 100 C10 78 24 50 34 54 L36 100 C42 78 56 50 66 54 L69 100"]],
  n: [["M5 52 L5 100 C12 78 30 50 40 54 L42 100"]],
  q: [[`${BOWL} L46 52 L46 200 L58 186`]],
  t: [["M18 0 L18 100", "M3 50 L34 50"], ["M18 0 L18 100", "M3 30 L34 30"], ["M16 0 L16 84 C16 102 28 102 34 96", "M3 50 L32 50"]],
  u: [["M5 52 L5 80 C5 106 44 106 44 80 L44 52"], ["M5 52 L5 92 C8 108 30 86 42 54 L42 100"]],
  w: [["M3 52 L17 100 L32 64 L47 100 L61 52"], ["M4 52 C2 112 32 112 32 62 C32 112 62 112 60 52"]],
  y: [["M5 52 L5 76 C5 104 40 104 44 78 L44 52 L44 172 C44 204 12 204 6 184"]],
  z: [["M5 52 L40 52 L4 100 L42 100", "M10 76 L36 76"]],
};

// Every accepted form of every letter, as lists of strokes made of { x, y } points.
const PRINT = Object.fromEntries(Object.entries(GLYPHS).map(([letter, [, ...paths]]) =>
  [letter, [paths, ...(ALSO[letter] ?? [])].map((form) => form.map((path) => flatten(path).map(([x, y]) => ({ x, y }))))]));

export const SHAPES = { print: PRINT, cursive: cursiveShapes(flatten, PRINT) };

// The seven lines of the page, as in the teacher's exercise book. The letters stand on the lower red one.
const RED = "#ff0000", GREEN = "#008d33";
export const LINES = [[-100, RED], [-50, GREEN], [0, GREEN], [50, GREEN], [100, RED], [150, GREEN], [200, GREEN]].map(([y, color]) => ({ y, color }));

// Turns text into strokes on the writing grid, in the order a pupil writes them. Unknown
// characters are skipped. `parts` says which piece of line belongs to which letter of the text.
export function layout(text, style = "print") {
  if (style === "cursive") return layCursive(text, flatten);
  const strokes = [], parts = [];
  let x = 0;
  for (const [at, ch] of [...text].entries()) {
    if (ch === " ") { x += SPACE; continue; }
    const glyph = GLYPHS[ch];
    if (!glyph) continue;
    for (const path of glyph.slice(1)) {
      const pts = flatten(path).map(([px, py]) => [px + x, py]);
      strokes.push(pts);
      parts.push({ at, pts });
    }
    x += glyph[0] + GAP;
  }
  return { strokes, parts, width: Math.max(1, x - GAP) };
}

export const canDraw = (text) => /^[A-Za-z ]+$/.test(text) && /[A-Za-z]/.test(text);
