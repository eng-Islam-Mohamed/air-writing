import { WORDS } from "./words.js";

const pairs = (text) => text.trim().split(/\s+/).map((p) => p.split(":")).map(([word, picture]) => ({ text: word, picture }));

const ALPHABET = pairs(`apple:🍎 ball:⚽ cat:🐱 dog:🐶 egg:🥚 fish:🐟 goat:🐐 hat:🎩 ice:🧊 juice:🧃 key:🔑 lion:🦁 moon:🌙
  nose:👃 orange:🍊 pen:🖊️ queen:👸 ring:💍 sun:☀️ tree:🌳 umbrella:☂️ violin:🎻 water:💧 box:📦 yoyo:🪀 zebra:🦓`);

const letters = (upper) => ALPHABET.map(({ text, picture }, i) => {
  const small = String.fromCharCode(97 + i);
  const letter = upper ? small.toUpperCase() : small;
  // "x" has no easy first-letter word, so it uses one that ends with it.
  return { text: letter, picture, hint: text, say: small === "x" ? "X. As in box." : `${small.toUpperCase()}. ${small.toUpperCase()} is for ${text}.` };
});

// Teachers do not teach writing from a to z. They begin with letters that share one movement of the
// hand, because a pupil who can write one of them can nearly write the others.
const FAMILIES = {
  print: { "Round letters": "coadgqes", "Down letters": "litfjuy", "Hill letters": "rnmhbp", "Zigzag letters": "vwxzk" },
  cursive: { "Loop letters": "elbhkf", "Round letters": "coadgq", "Point letters": "iutjp", "Bridge letters": "mnvwy", "Special letters": "rsxz" },
};
const families = (style) => Object.entries(FAMILIES[style]).flatMap(([family, group]) => [...group].map((c) => ({ ...letters(false)[c.charCodeAt(0) - 97], family })));

export const LESSONS = [
  { id: "capitals", name: "Capital letters", sample: "A B C", items: letters(true) },
  { id: "small", name: "Small letters", sample: "a b c", items: letters(false) },
  { id: "families", name: "Letter families", sample: "c o a", items: families },
  { id: "animals", name: "Animals", sample: "🐱", items: pairs("cat:🐱 dog:🐶 cow:🐮 fish:🐟 bird:🐦 duck:🦆 lion:🦁 horse:🐴 sheep:🐑 rabbit:🐰") },
  { id: "food", name: "Food", sample: "🍎", items: pairs("egg:🥚 milk:🥛 apple:🍎 bread:🍞 cake:🍰 rice:🍚 honey:🍯 cheese:🧀 banana:🍌 water:💧") },
  { id: "school", name: "School", sample: "✏️", items: pairs("pen:🖊️ book:📖 bag:🎒 ruler:📏 pencil:✏️ paper:📄 clock:🕒 school:🏫 teacher:🧑‍🏫") },
  { id: "colours", name: "Colours", sample: "🎨", items: pairs("red:🟥 blue:🟦 green:🟩 yellow:🟨 orange:🟧 brown:🟫 black:⬛ white:⬜ purple:🟪") },
  { id: "numbers", name: "Numbers", sample: "1 2 3", items: pairs("one:1 two:2 three:3 four:4 five:5 six:6 seven:7 eight:8 nine:9 ten:10") },
  { id: "pictures", name: "My pictures", sample: "🖼️", items: [], own: true },
  { id: "mine", name: "My words", sample: "✍️", items: [] },
  { id: "free", name: "Free writing", sample: "💬", items: [{ text: "", picture: "" }], free: true },
];

/* In "Guess" the pupil sees only a picture, so every word of the lesson needs one. */
export const canGuess = (lesson) => lesson.id === "pictures" || (typeof lesson.items !== "function" && lesson.items.length > 0 && lesson.items.every((i) => i.picture && i.text.length > 1));

/* What the program says about the writing. Each sentence is shown and also spoken. */
export const PRAISE = ["Yay! You did it!", "Wow! Great writing!", "Woohoo! Well done!", "Yes! Excellent!"];
export const SAY = {
  correct: "Yes! That's right!",
  wrongWord: "Oops! That's not the word. Try again!",
  wrongLetter: "Oops! That's not the letter. Try again!",
  unclear: "Hmm, I can't read it. Write bigger!",
};
export const ASK = "What is it?";

/* What the child says in the games. */
export const PLAY = {
  start: ["Hi! Let's play!", "Yay, a game! Are you ready?"],
  good: ["Yay! You did it!", "Yes! That's right!", "Wow! Super!", "Woohoo! Good job!", "Yes, yes, yes!"],
  bad: ["Oops! Try again!", "Uh oh! Not that one.", "Almost! One more time!", "Hmm, no. Try another one!"],
  won: ["Wow! You finished everything!", "Yay! You are a champion!"],
  pick: ["Ooh, let's see!", "This one? Okay!", "Ooh, what is it?"],
  idle: ["Come on! It's your turn!", "Come on, let's play!"],
  away: ["Hey, where are you? Show me your hand!", "Hello? I can't see your hand!"],
};
// The sentences of the teacher's game "Sentence Builder". The child reads one aloud when it is complete.
const SENTENCES = [
  "I usually play football after school.",
  "She brushes her teeth every morning.",
  "We walk to school with our friends.",
  "My brother likes reading books.",
  "My mother cooks breakfast every morning.",
  "We play in the garden after school.",
  "My sister reads a story before bedtime.",
];
const LETTERS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
export const again = (letter) => `Write the letter ${letter.toUpperCase()} again.`;

// One tip at a time. A pair is: about one letter, about the whole word.
const ONE = {
  turn: "It looks the other way. Turn it around.",
  dot: "Put the dot on top.",
  bar: "Add the short line.",
  small: "Use the small letter.",
  capital: "Use the capital letter.",
  close: "Close the circle.",
  finish: "Finish the whole letter.",
  look: "Look how the red pen writes it.",
  missing: "One letter is missing.",
  extra: "There is one letter too many.",
  lift: "Open your hand after each letter.",
  join: "Join the letters. Keep writing without a stop.",
  line: ["Put this letter on the red line.", "Write on the red line."],
  tail: "Take the tail under the red line.",
  taller: "Make this letter taller.",
  smaller: ["Make this letter smaller.", "Write smaller, between the lines."],
  bigger: ["Make this letter bigger.", "Write bigger, up to the lines."],
  together: "Put the letters closer together.",
  space: "Leave a little space between the letters.",
};
export const tipText = (tip, whole) => (Array.isArray(ONE[tip]) ? ONE[tip][whole ? 1 : 0] : ONE[tip]);
const PHRASES = [ASK, ...PRAISE, ...Object.values(SAY), ...LETTERS, ...LETTERS.map(again), ...SENTENCES, ...Object.values(ONE).flat(), ...Object.values(PLAY).flat(), ...WORDS];

/* Every sentence of the lessons has a recorded clip in the "voice" folder. */
export const RECORDED = [...new Set([...PHRASES, ...LESSONS.flatMap((l) => (typeof l.items === "function" ? [] : l.items).map((i) => i.say ?? i.text))].filter(Boolean))];
export const clipName = (text) => `${text.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "")}.mp3`;
