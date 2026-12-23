// A pretend pupil: writes a word the way it is taught, with the slant and the shake of a real hand.
import { layout } from "../public/letters.js";

const SCALE = 2.2, TOP = 100;
export const guide = { scale: SCALE, top: TOP };

export function write(text, style, { seed = 1, shake = 1, only = () => true, move = (x, y) => [x, y] } = {}) {
  let n = seed * 7919 + text.length * 131 + text.charCodeAt(0) * 17 + 3;
  const random = () => (n = (n * 16807) % 2147483647) / 2147483647;
  const spread = () => (random() + random() + random() + random() - 2) * 0.144 * shake;
  const slant = spread(), wide = 1 + spread(), tall = 1 + spread(), phase = [0, 0, 0, 0].map(() => random() * 6), size = 3.2 * shake;
  return layout(text, style).strokes.filter((_, i) => only(i)).map((line) => line.map((point) => {
    const [x, y] = move(...point);
    const dx = Math.sin(x / 37 + phase[0]) * size + Math.sin(y / 23 + phase[1] + x / 61) * size * 0.7;
    const dy = Math.sin(x / 31 + phase[2]) * size + Math.sin(y / 29 + phase[3] + x / 47) * size * 0.6;
    return { x: (x * wide - (y - 100) * slant + dx) * SCALE + 60, y: ((y - 100) * tall + 100 + dy) * SCALE + TOP };
  }));
}
