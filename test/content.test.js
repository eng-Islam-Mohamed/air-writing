import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { LESSONS, RECORDED, clipName } from "../public/lessons.js";
import { canDraw } from "../public/letters.js";
import { script } from "../voice.js";

const folder = new URL("../public/voice/", import.meta.url);

test("every lesson sentence has a voice clip", () => {
  for (const text of RECORDED) assert.ok(fs.existsSync(new URL(clipName(text), folder)), text);
});

// Words typed by a teacher are private. Their clips must never be published by accident.
test("the public voice folder holds lesson sentences only", () => {
  const known = new Set(RECORDED.map(clipName));
  assert.deepEqual(fs.readdirSync(folder).filter((f) => !known.has(f)), []);
});

test("the voice gets text that it reads well", () => {
  assert.equal(script("cat"), "Cat.");
  assert.equal(script("Y. Y is for yoyo."), "Why. Why is for yoyo.");
  assert.equal(script("Yay! You did it!"), "[happy] Yay! You did it!");
});

test("every lesson word can be written on the page", () => {
  for (const lesson of LESSONS) for (const { text } of typeof lesson.items === "function" ? [...lesson.items("print"), ...lesson.items("cursive")] : lesson.items) {
    if (text) assert.ok(canDraw(text), text);
  }
});
