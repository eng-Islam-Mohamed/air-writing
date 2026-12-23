import test from "node:test";
import assert from "node:assert/strict";
import { measure, decide } from "../public/judge.js";
import { LESSONS } from "../public/lessons.js";
import { layout } from "../public/letters.js";
import { guide, write } from "./pupil.js";

// `read` is what the AI reader answered, or null when only the shapes decide, as on the website.
const check = (wanted, lines, style, read = null) => decide(measure(lines, guide, wanted, style), read);
const accepted = ({ verdict }) => verdict === "nice" || verdict === "right";
const words = LESSONS.filter((l) => ["animals", "food", "colours", "numbers"].includes(l.id)).flatMap((l) => l.items.map((i) => i.text));

for (const style of ["print", "cursive"]) {
  test(`${style}: shaky but correct words are accepted`, () => {
    for (const word of words) assert.ok(accepted(check(word, write(word, style), style)), word);
  });

  test(`${style}: another word is refused`, () => {
    for (const [wanted, wrote] of [["cat", "dog"], ["fish", "bird"], ["red", "blue"], ["milk", "cake"], ["two", "six"]]) {
      assert.ok(!accepted(check(wanted, write(wrote, style), style)), `${wrote} for ${wanted}`);
    }
  });

  test(`${style}: every letter is accepted as itself`, () => {
    for (const letter of "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ") {
      assert.ok(accepted(check(letter, write(letter, style, { shake: 0.5 }), style)), letter);
    }
  });

  test(`${style}: a forgotten dot is noticed`, () => {
    const dot = layout("fish", style).parts.findIndex((p) => p.at === 1 && p.pts.length < 12 && p.pts.every(([, y]) => y < 50));
    const short = layout("fish", style).strokes.map((s) => Math.max(...s.map(([, y]) => y)));
    const index = dot >= 0 && style === "print" ? dot : short.findIndex((y) => y < 45);
    const result = check("fish", write("fish", style, { only: (i) => i !== index }), style);
    assert.equal(result.tip, "dot");
  });
}

test("one wrong letter is found, and only that one", () => {
  const { verdict, wrong } = check("yellow", write("yallow", "cursive"), "cursive", "yallow");
  assert.equal(verdict, "again");
  assert.deepEqual(wrong, [1]);
});

test("a letter written backwards gets its own advice", () => {
  assert.equal(check("b", write("d", "print"), "print").tip, "turn");
});

test("writing above the line is correct, with a tip", () => {
  const { verdict, tip } = check("cat", write("cat", "print", { move: (x, y) => [x, y - 34] }), "print");
  assert.equal(verdict, "right");
  assert.equal(tip, "line");
});
