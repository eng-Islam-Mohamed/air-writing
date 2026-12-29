// The pupil's hand on the screen, drawn as a glove. It has exactly the pose of the real hand.
const FINGERS = [[17, 18, 19, 20], [13, 14, 15, 16], [9, 10, 11, 12], [5, 6, 7, 8]], PALM = [0, 1, 5, 9, 13, 17], INK = "#17307a";
let sheet = null;

// `points`: 21 places on the canvas. `size`: the length of the palm there.
export function drawGlove(ctx, points, size, { fill = "#fff", alpha = 0.9 } = {}) {
  sheet ??= document.createElement("canvas");
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y), edge = size * 0.5;
  const x0 = Math.floor(Math.min(...xs) - edge), y0 = Math.floor(Math.min(...ys) - edge), w = Math.ceil(Math.max(...xs) + edge) - x0, h = Math.ceil(Math.max(...ys) + edge) - y0;
  if (sheet.width < w || sheet.height < h) { sheet.width = Math.max(sheet.width, w); sheet.height = Math.max(sheet.height, h); }
  const c = sheet.getContext("2d");
  c.clearRect(0, 0, sheet.width, sheet.height);
  c.save();
  c.translate(-x0, -y0);
  c.lineCap = c.lineJoin = "round";
  const line = Math.max(2.5, size * 0.045);
  const path = (list, close) => {
    c.beginPath();
    list.forEach((i, n) => (n ? c.lineTo(points[i].x, points[i].y) : c.moveTo(points[i].x, points[i].y)));
    if (close) c.closePath();
  };
  const limb = (list, width) => {
    path(list);
    c.strokeStyle = INK; c.lineWidth = width + 2 * line; c.stroke();
    c.strokeStyle = fill; c.lineWidth = width; c.stroke();
  };
  const palm = (width, colour) => { path(PALM, true); c.fillStyle = c.strokeStyle = colour; c.lineWidth = width; c.fill(); c.stroke(); };
  palm(size * 0.34 + 2 * line, INK);
  for (const f of FINGERS) limb(f, size * (f[0] === 17 ? 0.23 : 0.27));
  palm(size * 0.34, fill);
  limb([1, 2, 3, 4], size * 0.29);
  path([0, 1, 2]);
  c.strokeStyle = fill; c.lineWidth = size * 0.3; c.stroke();
  c.restore();
  ctx.globalAlpha = alpha;
  ctx.drawImage(sheet, 0, 0, w, h, x0, y0, w, h);
  ctx.globalAlpha = 1;
}
