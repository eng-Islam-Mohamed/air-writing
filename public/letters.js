import { layCursive, cursiveShapes } from "./cursive.js";

// Letter shapes as pen strokes, in the order a pupil should write them.
// Grid: capital top = 0, middle line = 50, writing line = 100, tail line = 140.
// Paths use only absolute M, L and C commands so they can be read here without a browser.
// People draw lines downwards and to the right. Capitals begin at the top (only A climbs first), and
// people lift the pen as little as they can, so one stroke may go back over its own line:
// "b" goes down, up again and around without a lift.
const BOWL = "M46 60 C38 46 5 44 5 75 C5 106 38 106 46 88";
const HUMP = "L5 64 C14 46 48 46 48 75 C48 106 14 104 5 88";
const ROUND = "M45 0 C-8 0 -8 100 45 100 C98 100 98 0 45 0";

const GLYPHS = {
  A: [80, "M5 100 L40 0 L75 100", "M18 64 L62 64"],
  B: [66, "M5 0 L5 100", "M5 0 L30 0 C62 0 62 48 30 48 L5 48 L34 48 C72 48 72 100 34 100 L5 100"],
  C: [76, "M72 18 C52 -8 5 -5 5 50 C5 105 52 108 72 82"],
  D: [74, "M5 0 L5 100", "M5 0 L25 0 C85 0 85 100 25 100 L5 100"],
  E: [60, "M5 0 L5 100", "M5 0 L55 0", "M5 48 L48 48", "M5 100 L55 100"],
  F: [58, "M5 0 L5 100", "M5 0 L55 0", "M5 48 L46 48"],
  G: [80, "M72 18 C52 -8 5 -5 5 50 C5 108 74 112 74 55 L45 55"],
  H: [70, "M5 0 L5 100", "M65 0 L65 100", "M5 48 L65 48"],
  I: [40, "M20 0 L20 100", "M5 0 L35 0", "M5 100 L35 100"],
  J: [48, "M42 0 L42 70 C42 108 5 108 5 75"],
  K: [64, "M5 0 L5 100", "M58 0 L5 54 L60 100"],
  L: [58, "M5 0 L5 100 L55 100"],
  M: [86, "M5 0 L5 100", "M5 0 L43 70 L80 0 L80 100"],
  N: [74, "M5 0 L5 100", "M5 0 L68 100 L68 0"],
  O: [90, ROUND],
  P: [66, "M5 0 L5 100", "M5 0 L32 0 C70 0 70 54 32 54 L5 54"],
  Q: [92, ROUND, "M55 72 L85 104"],
  R: [68, "M5 0 L5 100", "M5 0 L32 0 C70 0 70 54 32 54 L5 54 L32 54 L62 100"],
  S: [62, "M56 16 C44 -6 6 -6 6 24 C6 52 58 46 58 75 C58 108 12 106 4 84"],
  T: [70, "M35 0 L35 100", "M3 0 L67 0"],
  U: [70, "M5 0 L5 65 C5 112 65 112 65 65 L65 0"],
  V: [76, "M3 0 L38 100 L73 0"],
  W: [96, "M3 0 L25 100 L48 25 L71 100 L93 0"],
  X: [70, "M5 0 L65 100", "M65 0 L5 100"],
  Y: [70, "M3 0 L35 48", "M67 0 L35 48 L35 100"],
  Z: [68, "M5 0 L62 0 L4 100 L64 100"],
  a: [50, `${BOWL} L46 52 L46 100`],
  b: [52, `M5 0 L5 100 ${HUMP}`],
  c: [46, "M43 60 C32 46 5 46 5 75 C5 104 32 106 43 91"],
  d: [50, `${BOWL} L46 0 L46 100`],
  e: [50, "M6 74 L45 74 C45 44 5 42 5 75 C5 106 34 106 44 92"],
  f: [38, "M36 8 C30 -4 16 -2 16 16 L16 100", "M3 50 L32 50"],
  g: [50, `${BOWL} L46 52 L46 118 C46 144 14 144 7 128`],
  h: [49, "M5 0 L5 100 L5 68 C14 46 44 44 44 70 L44 100"],
  i: [10, "M5 52 L5 100", "M5 29 L5 32"],
  j: [25, "M20 52 L20 120 C20 140 6 140 2 132", "M20 29 L20 32"],
  k: [45, "M5 0 L5 100", "M40 52 L5 77 L42 100"],
  l: [10, "M5 0 L5 100"],
  m: [76, "M5 52 L5 100 L5 66 C12 46 38 46 38 68 L38 100 L38 66 C46 46 71 46 71 68 L71 100"],
  n: [49, "M5 52 L5 100 L5 66 C14 46 44 46 44 70 L44 100"],
  o: [52, "M26 50 C-2 50 -2 100 26 100 C54 100 54 50 26 50"],
  p: [52, `M5 52 L5 140 ${HUMP}`],
  q: [50, `${BOWL} L46 52 L46 140`],
  r: [34, "M5 52 L5 100 L5 68 C10 52 22 48 32 54"],
  s: [42, "M37 58 C30 46 6 48 6 62 C6 76 38 72 38 88 C38 104 10 104 4 92"],
  t: [38, "M16 22 L16 84 C16 102 28 102 34 96", "M3 50 L32 50"],
  u: [49, "M5 52 L5 80 C5 106 36 104 44 84 L44 52 L44 100"],
  v: [46, "M3 52 L23 100 L43 52"],
  w: [64, "M3 52 L17 100 L32 60 L47 100 L61 52"],
  x: [44, "M4 52 L40 100", "M40 52 L4 100"],
  y: [46, "M4 52 L23 98", "M43 52 L12 140"],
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
  B: [["M5 0 L5 100", "M5 0 L30 0 C58 0 58 46 32 48 C70 48 70 100 32 100 L2 100"]],
  G: [["M72 18 C52 -8 5 -5 5 50 C5 108 74 112 74 55 L74 104", "M42 55 L76 55"]],
  I: [["M20 0 L20 100"]],
  J: [["M42 0 L42 70 C42 108 5 108 5 75", "M20 0 L62 0"]],
  M: [["M5 100 L16 0 L43 74 L70 0 L82 100"]],
  U: [["M5 0 L5 65 C5 112 65 112 65 65 L65 0 L65 100"]],
  Y: [["M3 0 L35 48", "M67 0 L22 100"]],
  Z: [["M5 0 L62 0 L4 100 L64 100", "M16 50 L52 50"]],
  a: [["M8 62 C16 44 44 46 44 66 L44 100", "M44 72 C-6 66 -6 106 26 100 C38 98 44 88 44 80"]],
  f: [["M42 4 C28 -8 18 0 18 20 L18 120 C18 142 4 142 0 134", "M3 50 L36 50"]],
  g: [[`${BOWL} L46 52 L46 122 C46 150 -6 146 10 120 C18 108 40 112 58 96`]],
  k: [["M5 0 L5 100", "M5 76 C18 44 46 50 36 66 C30 76 12 74 8 76 C22 76 30 98 44 100"]],
  l: [["M5 0 L5 84 C5 100 14 102 22 96"]],
  m: [["M5 52 L5 100 C10 78 24 50 34 54 L36 100 C42 78 56 50 66 54 L69 100"]],
  n: [["M5 52 L5 100 C12 78 30 50 40 54 L42 100"]],
  q: [[`${BOWL} L46 52 L46 140 L58 128`]],
  t: [["M18 22 L18 100", "M3 50 L34 50"]],
  u: [["M5 52 L5 80 C5 106 44 106 44 80 L44 52"], ["M5 52 L5 92 C8 108 30 86 42 54 L42 100"]],
  w: [["M4 52 C2 112 32 112 32 62 C32 112 62 112 60 52"]],
  y: [["M5 52 L5 76 C5 104 40 104 44 78 L44 52 L44 118 C44 146 12 144 6 128"]],
  z: [["M5 52 L40 52 L4 100 L42 100", "M10 76 L36 76"]],
};

// Every accepted form of every letter, as lists of strokes made of { x, y } points.
const PRINT = Object.fromEntries(Object.entries(GLYPHS).map(([letter, [, ...paths]]) =>
  [letter, [paths, ...(ALSO[letter] ?? [])].map((form) => form.map((path) => flatten(path).map(([x, y]) => ({ x, y }))))]));

export const SHAPES = { print: PRINT, cursive: cursiveShapes(flatten, PRINT) };

// The four lines of the page: the top of tall letters, the middle, the red writing line, the tails.
export const LINES = { print: [0, 50, 100, 140], cursive: [-30, 50, 100, 170] };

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
