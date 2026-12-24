// The teacher's own picture lessons. Pictures and words are kept in the "pictures" folder of this
// computer. They are never sent anywhere.
import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { ROOT, Problem } from "./settings.js";

const FOLDER = process.env.AIRWRITING_PICTURES || path.join(ROOT, "pictures");
const LIST = path.join(FOLDER, "list.json");
const NAME = /^[0-9a-f-]{36}\.jpg$/;

// A list that cannot be read is reported, never treated as empty: the next save would erase it.
export async function readLessons() {
  let text;
  try { text = await fs.readFile(LIST, "utf8"); } catch (e) { if (e.code === "ENOENT") return []; throw e; }
  try { return checked(JSON.parse(text)); } catch { throw new Problem("album", 500); }
}

function checked(lessons) {
  const short = (s, most) => typeof s === "string" && s.length <= most;
  const good = Array.isArray(lessons) && lessons.length <= 200 && lessons.every((l) =>
    short(l?.name, 40) && Array.isArray(l.pictures) && l.pictures.length <= 200 && l.pictures.every((p) => short(p?.word, 40) && NAME.test(p.file)));
  if (!good) throw new Problem("request", 400);
  return lessons.map(({ name, pictures }) => ({ name, pictures: pictures.map(({ file, word }) => ({ file, word })) }));
}

// Written under another name first, so a power cut never leaves half a file behind.
async function write(file, data) {
  await fs.mkdir(FOLDER, { recursive: true });
  await fs.writeFile(`${file}.part`, data);
  await fs.rename(`${file}.part`, file);
}

const files = (lessons) => lessons.flatMap((l) => l.pictures.map((p) => p.file));
let saving = Promise.resolve();

// Saves follow each other, so an older list can never land on top of a newer one.
export function saveLessons(lessons) {
  const next = checked(lessons);
  const done = saving.then(async () => {
    const before = await readLessons(), kept = new Set(files(next));
    await write(LIST, JSON.stringify(next, null, 1));
    // The copies of removed pictures go too. The teacher's own files are somewhere else, untouched.
    for (const file of files(before)) if (!kept.has(file)) await fs.rm(path.join(FOLDER, file), { force: true });
  });
  saving = done.catch(() => {});
  return done;
}

export async function savePicture(image) {
  const data = typeof image === "string" && /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(image)?.[1];
  const picture = data && Buffer.from(data, "base64");
  if (!picture || picture.readUIntBE(0, 3) !== 0xffd8ff) throw new Problem("request", 400);
  const file = `${randomUUID()}.jpg`;
  await write(path.join(FOLDER, file), picture);
  return file;
}

export const pictureFile = (name) => (NAME.test(name) ? path.join(FOLDER, name) : null);
