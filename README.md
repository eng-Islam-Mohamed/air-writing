# Air Writing

**Pupils write English in the air with one finger. The camera follows the hand, draws the line, and every letter is checked, in script or cursive. Then they play games with the same hand.**

[**Try it: air-writing-studio.vercel.app**](https://air-writing-studio.vercel.app) · nothing to install, nothing is uploaded · tested in Chrome

![A hand writes the word apple in cursive in the air, and the program answers: Excellent!](docs/demo.gif)

I built this for my father, who teaches English to young pupils. Writing on paper again and again is boring at that age. Standing up and writing a word in the air is not, and the pupil still learns the real movement of each letter.

## What it does

| | |
|---|---|
| **Follows a fast hand** | Left or right hand, near or far, about 14 ms for each camera picture on my laptop. |
| **Script and cursive** | Every letter in both styles. Script stands for separate letters, as pupils here call it. Cursive is the round upright style taught in French and Algerian schools. |
| **Finds the wrong letter** | Good letters turn green. The wrong one turns red, and the pupil writes only that one again. |
| **Says why** | "It looks the other way. Turn it around." "Put the dot on top." "Join the letters." |
| **Shows the movement** | A red pen writes the example in the order and direction taught at school, and slows down in the turns as a hand does. |
| **Lets the pupil guess** | Only a picture is shown. The pupil thinks of the word and writes it. Help comes step by step, and less help wins more stars. |
| **Takes the teacher's pictures** | On the teacher's computer, photos and their words become a lesson. They stay in a folder on that computer. |
| **Plays games** | My father's thirteen classroom games are played with the hand. The pupil closes two fingers on a word, carries it, and opens them to let it go. |
| **Speaks** | A small child says each word, cheers, and comforts after a mistake. The child is not real: its voice was made by a computer. |

![The start page with two doors: write in the air, and play games](docs/start.jpg)

| Correct | One letter to write again |
|---|---|
| ![The word apple in green with stars](docs/correct.jpg) | ![The pupil wrote b instead of d; only that letter is red](docs/again.jpg) |

*The pictures show the real program. The hand in front of the camera is a demo film made from photos, not a pupil.*

## How it works

```mermaid
flowchart LR
  A[Camera picture] --> B[Hand tracker]
  A --> C[Quick eye for a fast hand]
  B --> D{Is the pen down?}
  C --> D
  D --> E[Line of the finger]
  E --> F[Find each letter]
  F --> G[Compare with the correct shapes]
  G --> H[Answer and one tip]
```

**Following a fast hand.** MediaPipe finds 21 points on the hand, but a fast hand is only a smear in the picture and the tracker loses it. A second, much simpler eye takes over for that moment: it keeps a small copy of the hand and of the empty room, and looks for the place where that copy explains the new picture best ([`sight.js`](public/sight.js), [`hand.js`](public/hand.js)).

**Pen up, pen down.** One raised finger writes, and so does a hand that closes as if it held a pen or points straight at the screen. An open hand stops. The angles of the fingers are measured in 3D, so it works for both hands and for a hand that is turned a little.

**Drawing the line.** Slow parts are steadied because there the shaking shows. Fast parts are left as seen. A curve through every point keeps round letters round ([`ink.js`](public/ink.js)).

**Checking the writing.** There is no trained model here, only geometry. In script, the lines are shared out over the letters of the word at the lowest total cost. In cursive, the whole word is one line, so it is laid beside the example with dynamic time warping to find where each letter ends. Each letter is then compared with every accepted form of all the letters, whatever its size and slant ([`judge.js`](public/judge.js)).

**AI as a second opinion.** On the teacher's computer, a small vision model can also read the drawn line. It is never told which word was expected, so it cannot simply agree. A second model is asked when the first one disagrees.

## Two editions, one code

| | On the web | On the teacher's computer |
|---|---|---|
| Hand tracking, checking, lessons, games, voice | yes | yes |
| AI reader and free writing | no | yes, with an OpenRouter key |
| Lessons made from the teacher's own pictures | no | yes |
| The child's voice | all lessons and games, and 500 more school words | also any new word: made once, then kept |
| What leaves the device | nothing | only the drawn line, never the camera picture |

The web edition is a static site with no key and no server code, so it costs nothing to run and there is nothing to steal.

## Tests

`npm test` checks the letters of both styles, right and wrong words, the tips, the voice clips and the local server. It needs no packages.

I also measured the program on films and handwriting made by a script, where the right answer is known:

| Measured | Result |
|---|---|
| Line that stays on the hand, finger at 4000 pixels per second, good light | 99 to 100 % |
| The same at 6000 pixels per second | 90 to 99 % |
| The same in a dark classroom with a fast hand | 39 to 92 % |
| Other cursive words that were refused | 384 of 384 |
| Joined words read by the AI reader | 48 of 48 |
| Hand followed on an imitated office computer (small Intel graphics, two cores at half speed) | 26 to 29 times a second |
| The same without any graphics | 19 to 26 times a second |

A script writes more neatly than a child. These numbers show where the limits are; they do not replace a real classroom.

## Limits

- Light matters. In a dark room the picture is blurred, and a fast hand can be lost for a moment.
- Letters that look alike, such as **a** and **o** in a hurry, can be confused when only the shapes decide. The teacher can always click **Count it as correct**.
- One pupil writes at a time.

## Run it on your computer

You need [Node.js](https://nodejs.org) 20 or newer, and Chrome or Edge.

```
git clone https://github.com/eng-Islam-Mohamed/air-writing.git
cd air-writing
npm start
```

Then open http://localhost:8765. On Windows you can double-click `Start.bat` instead.

To turn on the AI reader, copy `.env.example` to `.env` and add your own OpenRouter key. The key stays on your computer: the local server keeps it out of the browser, accepts requests only from its own page, and limits how many can be sent in a minute.

## Built with

Plain JavaScript and Node.js, with no framework and no build step.

- [MediaPipe Hand Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker) by Google, Apache License 2.0 ([licence](public/vendor/LICENSE)). The hand photos in the demo film are MediaPipe sample pictures.
- [Andika](https://software.sil.org/andika/) by SIL International, a typeface made for new readers, SIL Open Font License 1.1 ([licence](public/fonts/LICENSE)).
- The child's voice was designed with ByteDance Seed Audio and speaks through Fish Audio S3 Pro, both through OpenRouter. No real child was recorded.

Made by [Mohamed Islam](https://mohamed-islam-showcase.vercel.app).
