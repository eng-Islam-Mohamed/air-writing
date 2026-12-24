// The page where the teacher makes picture lessons: add pictures, type the word of each one.
// Everything is kept on this computer by the local server (pictures.js).
import { canDraw } from "./letters.js";

export const MOST = 14; // a longer word becomes too small on the lines
export const writable = (word) => canDraw(word) && word.length <= MOST;
export const tidy = (word) => word.trim().replace(/\s+/g, " ");

const SIDE = 1000; // pictures are made smaller, so that a photo of a phone does not fill the disk
const $ = (id) => document.getElementById(id);
let lessons = [], at = 0, ready = null, timer = 0, saving = Promise.resolve();

const note = (text, bad = false) => { $("album-note").textContent = text; $("album-note").classList.toggle("bad", bad); };

async function call(method, body) {
  const res = await fetch("/api/pictures", { method, headers: { "Content-Type": "application/json" }, ...(body && { body: JSON.stringify(body) }) });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "server");
  return res.json();
}

// Typing saves a moment after the last key. Everything else saves at once.
function save(wait = 0) {
  clearTimeout(timer);
  timer = setTimeout(() => {
    timer = 0;
    saving = saving.then(() => call("PUT", { lessons })).then(() => note("Saved on this computer."))
      .catch(() => note("The pictures could not be saved. Close this page and open Start.bat again.", true));
  }, wait);
}
// A word typed just before the page closes is kept too.
addEventListener("pagehide", () => {
  if (timer) fetch("/api/pictures", { method: "PUT", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lessons }) });
});
const finish = async () => { if (timer) save(); await new Promise((r) => setTimeout(r)); await saving; };

// Reads the saved lessons once, the first time they are needed.
export function openAlbum() {
  ready ??= call("GET").then((saved) => {
    lessons = saved.lessons;
    const last = lessons.findIndex((l) => l.name === localStorage.getItem("air-writing-album"));
    at = Math.max(0, last);
    if (!lessons.length) lessons.push({ name: "Lesson 1", pictures: [] });
    draw();
  }).catch((e) => {
    ready = null;
    $("album-body").hidden = true;
    note(e.message === "album" ? "The list of pictures is damaged. Look at the file list.json in the folder “pictures”." : "The pictures could not be opened. Close this page and open Start.bat again.", true);
  });
  return ready;
}

/* ---------- Showing the lesson ---------- */
function draw() {
  $("album-body").hidden = false;
  $("album-lesson").replaceChildren(...lessons.map((l, i) => new Option(l.name || "No name", i, false, i === at)));
  $("album-name").value = lessons[at].name;
  $("album-cards").replaceChildren(...lessons[at].pictures.map(card));
  $("album-delete").hidden = lessons.length === 1 && !lessons[0].pictures.length;
  localStorage.setItem("air-writing-album", lessons[at].name);
}

function card(picture) {
  const li = document.createElement("li"), img = new Image(), word = document.createElement("input"), out = document.createElement("button"), tip = document.createElement("p");
  img.src = `pictures/${picture.file}`;
  img.alt = picture.word;
  Object.assign(word, { value: picture.word, placeholder: "Type its word", maxLength: 40, spellcheck: false, autocomplete: "off", ariaLabel: "The word of this picture" });
  Object.assign(out, { type: "button", textContent: "✕", ariaLabel: "Remove this picture", title: "Remove this picture" });
  const judge = () => { tip.textContent = !tidy(word.value) || writable(tidy(word.value)) ? "" : canDraw(tidy(word.value)) ? `${MOST} letters at most.` : "English letters only."; };
  word.addEventListener("input", () => { picture.word = img.alt = tidy(word.value); judge(); save(500); });
  // Enter goes to the next picture instead of starting the camera.
  word.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    (li.nextElementSibling?.querySelector("input") ?? $("album-add")).focus();
  });
  out.addEventListener("click", () => {
    lessons[at].pictures = lessons[at].pictures.filter((p) => p !== picture);
    draw();
    save();
  });
  judge();
  li.append(img, word, tip, out);
  return li;
}

/* ---------- Adding pictures ---------- */
async function shrink(file) {
  const picture = await createImageBitmap(file), scale = Math.min(1, SIDE / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(picture.width * scale));
  canvas.height = Math.max(1, Math.round(picture.height * scale));
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff"; // behind a picture with see-through parts
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  return canvas.toDataURL("image/jpeg", 0.86);
}

async function add(chosen) {
  const lesson = lessons[at], failed = [];
  let first = null;
  note("Adding…");
  for (const file of chosen) {
    let image;
    try { image = await shrink(file); } catch { failed.push(file.name); continue; }
    try {
      const picture = { file: (await call("POST", { image })).file, word: "" };
      lesson.pictures.push(picture);
      first ??= picture;
    } catch { note("The picture could not be saved. Close this page and open Start.bat again.", true); return; }
  }
  draw();
  if (first) {
    save();
    $("album-cards").children[lesson.pictures.indexOf(first)]?.querySelector("input").focus();
  }
  if (failed.length) note(`Not a picture this program can open: ${failed.slice(0, 3).join(", ")}. Use JPG or PNG.`, true);
}

$("album-add").addEventListener("click", () => $("album-files").click());
$("album-files").addEventListener("change", (e) => { const chosen = [...e.target.files]; e.target.value = ""; if (chosen.length) add(chosen); });
const pictures = (data) => [...(data?.files ?? [])].filter((f) => f.type.startsWith("image/"));
for (const kind of ["dragover", "drop"]) $("album").addEventListener(kind, (e) => {
  e.preventDefault();
  $("album").classList.toggle("over", kind === "dragover");
  if (kind === "drop" && pictures(e.dataTransfer).length) add(pictures(e.dataTransfer));
});
$("album").addEventListener("dragleave", () => $("album").classList.remove("over"));
// A picture copied from another page or program can be pasted.
addEventListener("paste", (e) => {
  const copied = pictures(e.clipboardData);
  if (!copied.length || $("home").hidden || $("album").hidden || $("album-body").hidden) return;
  e.preventDefault();
  add(copied);
});

/* ---------- Lessons ---------- */
$("album-lesson").addEventListener("change", (e) => { at = +e.target.value; draw(); note(""); });
$("album-name").addEventListener("input", (e) => {
  lessons[at].name = e.target.value.trim();
  $("album-lesson").options[at].text = lessons[at].name || "No name";
  localStorage.setItem("air-writing-album", lessons[at].name);
  save(500);
});
$("album-name").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("album-add").focus(); } });
$("album-new").addEventListener("click", () => {
  let n = lessons.length + 1;
  while (lessons.some((l) => l.name === `Lesson ${n}`)) n++;
  at = lessons.push({ name: `Lesson ${n}`, pictures: [] }) - 1;
  draw();
  save();
  $("album-name").select();
});
$("album-delete").addEventListener("click", () => {
  const { name, pictures: list } = lessons[at];
  if (list.length && !confirm(`Delete the lesson “${name}” and its ${list.length} ${list.length === 1 ? "picture" : "pictures"}? Your own picture files stay where they are.`)) return;
  lessons.splice(at, 1);
  if (!lessons.length) lessons.push({ name: "Lesson 1", pictures: [] });
  at = Math.max(0, at - 1);
  draw();
  save();
});

// What the pupils will see, or what the teacher must still do first.
export async function albumItems() {
  await openAlbum();
  if (!ready) return { problem: "The pictures could not be opened." };
  await finish();
  const list = lessons[at].pictures, bad = list.findIndex((p) => !writable(p.word));
  if (!list.length) { $("album-add").focus(); return { problem: "Add at least one picture." }; }
  if (bad >= 0) {
    $("album-cards").children[bad].querySelector("input").focus();
    return { problem: list[bad].word ? `Change the word “${list[bad].word}”: English letters only, ${MOST} at most.` : "Type the word of every picture first." };
  }
  return { items: list.map((p) => ({ text: p.word, picture: "", image: `pictures/${p.file}` })) };
}
