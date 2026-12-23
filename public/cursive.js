// Joined handwriting, as pupils learn it in French and Algerian schools: upright, with loops.
// Grid: top of loops and capitals = -30, middle line = 50, writing line = 100, tails = 170.
//
// The pen stays down from the first letter of a word to the last. Dots and bars come after the
// word. It lifts only after a capital letter and after "q".
//
// Each small letter: [width, arrival, body, more].
//   arrival  the way the line from the letter before runs when it reaches the start of the body
//   body     begins where that line arrives and ends where the line to the next letter leaves
//   lead     how the letter begins when nothing stands before it
//   out      an extra piece that is written only when another letter follows
//   high     arrival and body after a letter that leaves near the middle line: b, o, v and w
//   marks    dots and bars
const foot = (x) => `C${x} 97 ${x + 5} 101 ${x + 11} 99 C${x + 16} 97 ${x + 20} 93 ${x + 25} 86`; // the small turn on the line
const ROUND = "M40 58 C36 52 31 50 25 50 C12 50 4 61 4 75 C4 90 12 100 24 100 C35 100 43 90 44 76";
const LOOP = "M14 68 C25 50 33 18 33 -8 C33 -23 29 -30 24 -30 C18 -30 14 -23 14 -10";
const HIGH_LOOP = "M19 42 C28 26 33 10 33 -8 C33 -23 29 -30 24 -30 C18 -30 14 -23 14 -10";
const RISE = "M0 99 C7 97 9 78 14 68";
const TAIL = (x) => `L${x} 150 C${x} 163 ${x - 4} 170 ${x - 12} 170 C${x - 20} 170 ${x - 24} 163 ${x - 22} 152 C${x - 18} 132 ${x} 108 ${x + 22} 88`;
const OVER = "over", UP = [0.35, -1], TOP = [1, 0], CLIMB = [0.55, -0.85];

const SMALL = {
  a: [69, OVER, `${ROUND} L44 50 L44 88 ${foot(44)}`],
  b: [62, CLIMB, `${LOOP} L14 78 C14 93 20 100 29 100 C41 100 48 90 48 76 C48 62 45 55 41 51`, { lead: RISE, out: "C43 59 50 63 62 57", high: true }],
  c: [48, OVER, "M41 61 C37 53 31 50 25 50 C12 50 4 61 4 75 C4 90 12 100 25 100 C34 100 41 96 48 86"],
  d: [69, OVER, `${ROUND} L44 0 L44 88 ${foot(44)}`],
  e: [52, [0.8, -0.6], "M16 78 C27 72 36 68 36 61 C36 54 31 50 25 50 C15 50 10 60 10 73 C10 90 19 100 31 100 C39 100 46 95 52 86", { lead: "M0 98 C7 95 10 83 16 78", high: [[0.6, 0.8], "M12 69 C18 78 36 75 36 61 C36 54 31 50 25 50 C15 50 10 60 10 73 C10 90 19 100 31 100 C39 100 46 95 52 86"] }],
  f: [46, CLIMB, "M16 68 C27 50 35 18 35 -8 C35 -23 31 -30 26 -30 C20 -30 16 -23 16 -10 L16 152 C16 164 19 170 25 170 C32 170 36 160 36 146 C36 122 28 98 17 82 C24 87 36 86 46 80", { lead: "M0 99 C8 97 11 78 16 68", high: true }],
  g: [66, OVER, `${ROUND} L44 50 ${TAIL(44)}`],
  h: [72, CLIMB, `${LOOP} L14 100 L14 72 C18 57 26 50 34 50 C43 50 47 57 47 67 L47 88 ${foot(47)}`, { lead: RISE, high: true }],
  i: [39, UP, `M14 50 L14 88 ${foot(14)}`, { marks: ["M14 28 L14 31"] }],
  j: [38, UP, `M16 50 ${TAIL(16)}`, { marks: ["M16 28 L16 31"] }],
  k: [65, CLIMB, `${LOOP} L14 100 L14 78 C20 60 30 49 39 51 C49 54 45 70 30 75 C25 76 20 77 16 77 C30 76 33 100 46 100 C53 100 60 95 65 86`, { lead: RISE, high: true }],
  l: [39, CLIMB, `${LOOP} L14 88 ${foot(14)}`, { lead: RISE, high: true }],
  m: [104, TOP, `M13 50 C20 50 23 56 23 66 L23 100 L23 72 C26 58 32 50 40 50 C48 50 51 57 51 66 L51 100 L51 72 C54 58 60 50 68 50 C76 50 79 57 79 66 L79 88 ${foot(79)}`, { lead: "M4 66 C4 56 7 50 13 50" }],
  n: [78, TOP, `M13 50 C20 50 23 56 23 66 L23 100 L23 72 C27 57 34 50 41 50 C50 50 53 57 53 67 L53 88 ${foot(53)}`, { lead: "M4 66 C4 56 7 50 13 50" }],
  o: [58, OVER, "M37 55 C34 51 30 50 25 50 C12 50 4 61 4 75 C4 90 12 100 25 100 C38 100 46 89 46 75 C46 64 43 58 37 54", { out: "C36 62 46 65 58 57" }],
  p: [72, UP, `M14 50 L14 170 L14 72 C18 57 26 50 34 50 C43 50 47 57 47 67 L47 88 ${foot(47)}`],
  q: [58, OVER, `${ROUND} L44 50 L44 170`, { lift: true }],
  r: [67, [0.25, -1], `M14 64 C16 54 18 45 14 44 C9 44 11 56 19 57 C27 58 34 51 39 54 C44 57 42 72 42 88 ${foot(42)}`, { lead: "M0 99 C8 97 12 80 14 64", high: [[0.8, -0.6], `M17 45 C10 38 7 56 19 57 C27 58 34 51 39 54 C44 57 42 72 42 88 ${foot(42)}`] }],
  s: [48, [0.3, -1], "M14 70 C17 60 20 50 18 46 C14 43 14 52 19 57 C27 65 39 69 39 84 C39 96 31 100 23 100 C17 100 13 98 10 95", { lead: "M0 99 C6 97 11 82 14 70", out: "C18 103 37 102 48 86", high: [[0.8, -0.6], "M18 46 C13 42 13 52 19 57 C27 65 39 69 39 84 C39 96 31 100 23 100 C17 100 13 98 10 95"] }],
  t: [41, [0.15, -1], `M16 15 L16 88 ${foot(16)}`, { marks: ["M3 50 L31 50"] }],
  u: [74, UP, `M14 50 L14 78 C14 93 20 100 29 100 C40 100 48 90 49 78 L49 50 L49 88 ${foot(49)}`],
  v: [66, TOP, "M13 50 C20 50 22 57 22 67 L22 78 C22 92 28 100 36 100 C47 100 54 88 54 74 C54 62 51 54 46 50", { lead: "M4 66 C4 56 7 50 13 50", out: "C48 59 56 63 66 57" }],
  w: [97, TOP, "M13 50 C20 50 22 57 22 67 L22 78 C22 92 27 100 35 100 C45 100 52 90 53 78 L53 50 L53 78 C53 92 59 100 67 100 C78 100 85 88 85 74 C85 62 82 54 77 50", { lead: "M4 66 C4 56 7 50 13 50", out: "C79 59 87 63 97 57" }],
  x: [65, TOP, "M13 50 C21 50 25 60 30 75 C35 90 39 100 47 100 C54 100 60 95 65 86", { lead: "M3 62 C4 54 8 50 13 50", marks: ["M52 50 L14 100"] }],
  y: [71, UP, `M14 50 L14 78 C14 93 20 100 29 100 C40 100 48 90 49 78 L49 50 ${TAIL(49)}`],
  z: [62, CLIMB, "M10 60 C14 53 20 50 26 50 C36 50 41 57 39 64 C37 72 27 80 18 83 C32 82 40 92 40 110 L40 148 C40 163 36 170 28 170 C20 170 16 163 18 152 C22 132 40 112 62 88"],
};

// After b, o, v and w the line is already near the middle: it runs straight up into the loop.
for (const row of Object.values(SMALL)) {
  if (row[3]?.high !== true) continue;
  const f = row[2].startsWith("M16"), up = f ? HIGH_LOOP.replace(/(-?\d+) (-?\d+)/g, (_, a, b) => `${+a + 2} ${b}`) : HIGH_LOOP;
  row[3].high = [[0.45, -0.85], row[2].replace(/^M.*? 1[46] -10/, up)];
}

const STEM = "M30 -12 L30 78 C30 94 24 100 16 100 C8 100 3 95 0 88";
const WAVE = "M0 -12 C2 -26 10 -29 20 -25 C30 -21 40 -22";
const CROOK = "M0 -12 C6 -24 14 -30 22 -30 C32 -30 34 -22 34 -8";
const CAPITAL = {
  A: [116, "M0 97 C22 106 32 84 42 46 C50 14 54 -10 57 -30 C62 -6 70 30 80 62 C86 84 91 100 100 100 C108 100 112 94 116 88", "M34 56 L80 56"],
  B: [104, STEM, "M2 -8 C10 -22 30 -30 52 -30 C80 -30 94 -18 94 2 C94 20 78 32 56 32 C82 32 100 46 100 66 C100 88 84 100 62 100 C54 100 48 98 43 95"],
  C: [88, "M86 -8 C78 -22 66 -30 50 -30 C20 -30 4 0 4 36 C4 74 22 100 50 100 C66 100 78 92 88 80"],
  D: [112, "M28 -12 L28 78 C28 92 22 100 12 100 C4 100 0 95 0 90 C0 84 5 80 12 80 C26 80 36 100 60 100 C92 100 110 72 110 36 C110 -4 88 -30 52 -30 C24 -30 4 -20 0 2"],
  E: [76, "M70 -16 C62 -26 54 -30 42 -30 C22 -30 10 -18 10 0 C10 20 24 32 44 32 L54 32 L44 32 C18 32 4 46 4 68 C4 88 18 100 40 100 C56 100 68 92 76 80"],
  F: [94, "M40 -28 L40 78 C40 94 34 100 24 100 C14 100 8 95 4 88", "M4 -12 C12 -24 22 -28 36 -28 L94 -28", "M40 36 L86 36"],
  G: [122, "M0 83 C40 62 84 30 84 -4 C84 -20 76 -30 62 -30 C34 -30 14 0 14 40 C14 74 26 98 48 98 C72 98 90 74 94 38 L94 150 C94 163 88 170 78 170 C68 170 62 163 62 154 C62 132 92 110 122 88"],
  H: [124, "M0 -12 C6 -24 14 -30 22 -30 C32 -30 36 -22 36 -10 L36 78 C36 92 32 100 24 100 C16 100 12 92 12 84 C12 68 24 56 40 48 L84 26 C102 18 114 6 114 -12 C114 -24 110 -30 102 -30 C94 -30 90 -22 90 -8 L90 76 C90 92 96 100 106 100 C114 100 120 95 124 88"],
  I: [50, `${WAVE} 44 -30 L44 76 C44 92 36 100 24 100 C14 100 6 96 0 88`],
  J: [72, `${WAVE} 44 -30 L44 150 C44 163 38 170 28 170 C18 170 12 163 12 154 C12 132 42 110 72 88`],
  K: [126, `${WAVE} 42 -30 L42 100`, "M120 -26 C112 -31 104 -30 98 -24 C84 -8 86 34 56 34 L44 34 L56 34 C86 34 84 78 96 94 C104 104 118 100 126 88"],
  L: [94, "M0 -4 C12 8 30 14 48 14 C70 14 84 4 84 -12 C84 -24 76 -30 64 -30 C44 -30 30 -14 28 10 L28 74 C28 92 22 100 12 100 C4 100 0 95 0 90 C0 84 5 80 12 80 C26 80 38 98 60 98 C80 98 90 88 94 74"],
  M: [164, "M10 62 C0 78 2 100 14 100 C34 100 46 50 58 -30 C64 20 74 60 88 100 C102 60 116 14 126 -30 C128 14 132 60 140 84 C146 102 158 102 164 88"],
  N: [138, "M6 62 C0 82 4 100 16 100 C32 100 38 84 38 60 L38 -28 L100 100 L100 0 C100 -20 108 -30 120 -30 C128 -30 134 -27 138 -22"],
  O: [102, "M34 -24 C12 -10 4 14 4 38 C4 76 22 100 52 100 C82 100 100 74 100 36 C100 -4 82 -30 60 -30 C46 -30 36 -20 32 -6"],
  P: [98, STEM, "M2 -8 C10 -22 30 -30 52 -30 C80 -30 96 -18 96 4 C96 28 76 44 46 44"],
  Q: [114, "M52 -30 C20 -30 4 0 4 36 C4 74 22 100 52 100 C82 100 100 74 100 36 C100 0 82 -30 52 -30", "M48 64 C66 64 72 110 92 110 C102 110 110 104 114 96"],
  R: [118, STEM, "M2 -8 C10 -22 30 -30 52 -30 C80 -30 94 -18 94 4 C94 24 76 40 50 38 C66 44 80 100 100 100 C108 100 114 95 118 88"],
  S: [98, "M0 14 C14 26 34 32 50 30 C82 28 98 12 98 -8 C98 -22 90 -30 78 -30 C62 -30 54 -16 54 4 L54 76 C54 92 46 100 32 100 C22 100 14 97 8 90"],
  T: [104, "M0 -4 C2 -22 14 -30 30 -28 C50 -26 64 -14 84 -18 C92 -20 98 -24 102 -28 C80 -8 44 14 34 40 C26 66 34 100 62 100 C80 100 94 90 104 74", "M12 42 L64 42"],
  U: [126, `${CROOK} L34 66 C34 90 44 100 60 100 C82 100 94 84 96 64 L96 -30 L96 84 C96 96 102 100 110 100 C117 100 122 95 126 88`],
  V: [122, "M0 -12 C6 -24 12 -30 20 -30 C30 -30 31 -20 32 -6 C34 50 40 100 64 100 C90 100 102 60 98 -26 C102 -18 112 -14 122 -14"],
  W: [168, "M0 -12 C6 -24 12 -30 20 -30 C30 -30 31 -20 32 -6 C34 50 38 100 56 100 C78 100 88 50 90 8 C92 50 102 100 118 100 C142 100 150 50 144 -26 C148 -18 158 -14 168 -14"],
  X: [112, "M4 -12 C10 -24 18 -30 28 -30 C48 -30 56 2 56 36 C56 74 46 100 24 100 C14 100 6 94 2 84", "M108 -12 C102 -24 94 -30 84 -30 C64 -30 56 2 56 36 C56 74 66 100 88 100 C98 100 106 94 110 84"],
  Y: [124, `${CROOK} L34 54 C34 80 44 90 60 90 C82 90 94 76 96 58 L96 -30 L96 150 C96 163 90 170 80 170 C70 170 64 163 64 154 C64 132 94 110 124 88`],
  Z: [100, "M4 -14 C8 -26 18 -30 32 -28 C50 -26 70 -20 94 -28 L2 98 C18 86 40 94 58 98 C80 102 94 94 100 74", "M18 34 L80 34"],
};

const AFTER_CAPITAL = 10, SPACE = 60;

// Turns text into strokes. `flatten` turns a path into points. Returns the strokes in the order
// they are written, and `parts`: which piece of line belongs to which letter.
export function layCursive(text, flatten) {
  const strokes = [], parts = [], later = [];
  let x = 0, line = null, leaving = null, width = 1;
  const put = (path, at, dx, mark = false) => { const pts = flatten(path).map(([px, py]) => [px + dx, py]); strokes.push(pts); parts.push({ at, pts, way: 0, mark }); };
  const finish = () => { line = leaving = null; for (const [path, at, dx] of later.splice(0)) put(path, at, dx, true); };
  const chars = [...text];
  for (const [at, ch] of chars.entries()) {
    if (ch === " ") { finish(); x += SPACE; continue; }
    if (CAPITAL[ch]) {
      finish();
      const [w, ...paths] = CAPITAL[ch];
      for (const path of paths) put(path, at, x);
      width = x + w;
      x += w + AFTER_CAPITAL;
      continue;
    }
    if (!SMALL[ch]) continue;
    const [w, low, plain, { lead, out, high, marks = [], lift } = {}] = SMALL[ch], follows = Boolean(SMALL[chars[at + 1]]);
    const from = line?.at(-1), above = from && from[1] < 70, [arrive, body] = above && high ? high : [low, plain];
    if (from && arrive === OVER) x += above ? 3 : 8; // room for the line that climbs over a round letter
    const own = flatten(body + (out && follows ? ` ${out}` : "")).map(([px, py]) => [px + x, py]);
    let start = [];
    if (from && arrive === OVER) {
      // Up beside the round letter, over its top, and back the same way: so people write "ca".
      const c = above ? [from[0] + 8, from[1] - 4, x + 14, 50] : [from[0] + 9, from[1] - 8, x + 8, 50], [sx, sy] = own[0];
      start = flatten(`M${from.join(" ")} C${c.join(" ")} ${x + 25} 50 C${x + 30} 50 ${sx - 4} ${sy - 5} ${sx} ${sy}`).slice(1, -1);
    } else if (from) {
      // The line from the letter before leaves the way it was going and arrives the way this letter begins.
      const to = own[0], reach = Math.hypot(to[0] - from[0], to[1] - from[1]) * 0.4, size = Math.hypot(...arrive);
      const c = [from[0] + leaving[0] * reach, from[1] + leaving[1] * reach, to[0] - arrive[0] / size * reach, to[1] - arrive[1] / size * reach, ...to];
      start = flatten(`M${from.join(" ")} C${c.join(" ")}`).slice(1, -1);
    } else {
      line = [];
      strokes.push(line);
      if (lead) start = flatten(lead).slice(0, -1).map(([px, py]) => [px + x, py]);
    }
    const pts = [...start, ...own], before = from;
    line.push(...pts);
    parts.push({ at, pts: before ? [before, ...pts] : pts, way: start.length }); // way: the points that only lead to the letter
    const a = own.at(-3), b = own.at(-1), d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    leaving = [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
    for (const m of marks) later.push([m, at, x]);
    width = Math.max(width, x + w);
    x += w;
    if (lift) line = null;
  }
  finish();
  return { strokes, parts, width };
}

// Other ways to write the same letter that are also right.
const ALSO = {
  f: [["M16 68 C27 50 35 18 35 -8 C35 -23 31 -30 26 -30 C20 -30 16 -23 16 -10 L16 100", "M2 50 L34 50"]],
  p: [["M14 50 L14 170 L14 66 C22 46 50 46 50 75 C50 106 22 104 14 88"]],
  r: [["M10 52 L10 100 L10 68 C16 52 28 48 38 54"]],
  s: [["M37 58 C30 46 6 48 6 62 C6 76 38 72 38 88 C38 104 10 104 4 92"]],
  x: [["M10 58 C12 52 16 50 21 50 C31 50 34 64 34 75 C34 88 31 100 21 100 C15 100 11 97 9 92", "M60 58 C57 52 53 50 48 50 C38 50 34 64 34 75 C34 88 38 100 48 100 C54 100 59 96 62 88"]],
  z: [["M5 52 L40 52 L4 100 L42 100"]],
  t: [["M16 15 L16 100", "M3 50 L31 50"]],
};

// Every accepted form of every letter, for the checker.
export function cursiveShapes(flatten, print) {
  const points = (path) => flatten(path).map(([x, y]) => ({ x, y }));
  const small = Object.entries(SMALL).map(([letter, [, , body, { lead, out, high, marks = [] } = {}]]) => {
    const forms = [[body, ...marks], ...(lead ? [[lead + body.replace(/^M\S+ \S+/, ""), ...marks]] : []), ...(out ? [[`${body} ${out}`, ...marks]] : []), ...(high ? [[high[1], ...marks]] : []), ...(ALSO[letter] ?? [])];
    return [letter, forms.map((form) => form.map(points))];
  });
  // Capitals may also be written the simple way.
  const capital = Object.entries(CAPITAL).map(([letter, [, ...paths]]) => [letter, [paths.map(points), ...print[letter].map((form) => form.map((s) => s.map((p) => ({ x: p.x, y: p.y * 1.3 - 30 }))))]]);
  return Object.fromEntries([...small, ...capital]);
}
