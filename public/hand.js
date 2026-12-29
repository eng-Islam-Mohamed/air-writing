// Finds the writing hand in the camera picture and decides when the pen touches the "paper".
import { FilesetResolver, HandLandmarker } from "./vendor/vision_bundle.mjs";
import { Sight } from "./sight.js";

const WRIST = 0, THUMB = 4, INDEX = 8;
const DOWN_MS = 50;  // how long a raised finger must last before it writes
const UP_MS = 110;   // how long an opened hand must last before it stops
const LOST_MS = 350; // how long the hand may vanish before the pen lifts
const FAST = 0.26;   // a hand that moves this part of its own size between two pictures is smeared
const BLIND_MS = 900; // how long the quick eye alone may follow a smeared hand
const ARMED_MS = 1500; // how long after it was open a hand may still close to write
const COAST_MS = 220; // a hand that is lost for a moment goes on this long as it went before
const SLOW_MS = 30;   // a look that takes longer than this loses pictures of the camera
const FOLD_MS = 500;  // a finger that folds within this time stops the line. A slower one only leans forward
const WAIT_MS = 800;  // how much of a line is kept while it is unclear if a closed hand is a fist
const HABIT_MS = 1500; // a pupil who wrote with a raised finger this short ago will do so again
const RISE_MS = 150; // a finger that is raised within this time starts a new line
const SETTLE_MS = 250; // how long a finger that is still unfolding may keep the line waiting
const BONES = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [0, 17, 18, 19, 20], [5, 9, 13, 17]];
export { BONES };

// The screen shows only the middle of the camera picture. A hand at the edge of the screen,
// over a button for example, is then still whole in front of the camera.
export const ZOOM = 1.25;

// Some computers only pretend to have graphics: the processor draws them, and slowly.
function hasGraphics() {
  const gl = document.createElement("canvas").getContext("webgl2"), info = gl?.getExtension("WEBGL_debug_renderer_info");
  const name = gl ? String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : "";
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return Boolean(gl) && !/swiftshader|basic render|llvmpipe|software/i.test(name);
}

// For the round mark that shows where the hand is: steady when slow, quick when fast (One Euro
// filter). The written line never goes through it, because it trails behind a fast hand.
export class Smoother {
  constructor(minCutoff = 1.4, beta = 0.006) { this.minCutoff = minCutoff; this.beta = beta; this.reset(); }
  reset() { this.last = null; }
  next(x, y, t) {
    if (!this.last) { this.last = { x, y, vx: 0, vy: 0, t }; return { x, y }; }
    const p = this.last, dt = Math.max(0.001, (t - p.t) / 1000);
    const alpha = (cutoff) => { const r = 2 * Math.PI * cutoff * dt; return r / (r + 1); };
    const av = alpha(1);
    const vx = p.vx + av * ((x - p.x) / dt - p.vx), vy = p.vy + av * ((y - p.y) / dt - p.vy);
    const a = alpha(this.minCutoff + this.beta * Math.hypot(vx, vy));
    this.last = { x: p.x + a * (x - p.x), y: p.y + a * (y - p.y), vx, vy, t };
    return { x: this.last.x, y: this.last.y };
  }
}

// How straight a finger is, in degrees: 180 is straight. Measured in 3D, so it is the same for
// the left and the right hand, and for a hand turned towards or away from the camera.
function straight(world, base, joint, tip) {
  const a = ["x", "y", "z"].map((k) => world[base][k] - world[joint][k]), b = ["x", "y", "z"].map((k) => world[tip][k] - world[joint][k]);
  const cos = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b) || 1);
  return Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
}

// How far the fingertips reach past their knuckles, along the hand, in the flat picture: about 1 for
// a stretched finger, 0 or less for a folded one. A finger that points at the camera has almost no
// length there, and its depth is only a guess, so for such a hand the flat picture is the safer one.
export function reaches(p) {
  const size = Math.max(away(p[WRIST], p[9]), away(p[5], p[17]) * 1.5) || 1;
  const up = { x: (p[5].x + p[9].x + p[13].x + p[17].x) / 4 - p[WRIST].x, y: (p[5].y + p[9].y + p[13].y + p[17].y) / 4 - p[WRIST].y }, length = Math.hypot(up.x, up.y) || 1;
  const reach = (knuckle, tip) => ((p[tip].x - p[knuckle].x) * up.x + (p[tip].y - p[knuckle].y) * up.y) / length / size;
  return { index: reach(5, INDEX), others: Math.max(reach(9, 12), reach(13, 16)), hangs: up.y / size, palm: length / size };
}

// Where the pen point is, and how much the hand is closed (0 to 1). A raised finger writes with its tip.
// The tip of a folded finger is hidden and jumps about in the picture, so a closed hand writes with
// the middle of the finger end and the thumb that holds the pen, which stays much steadier.
export function nib(p) {
  const size = Math.max(away(p[WRIST], p[9]), away(p[5], p[17]) * 1.5) || 1, part = (v) => Math.max(0, Math.min(1, v));
  const closed = part((0.3 - reaches(p).index) / 0.25), end = { x: (p[7].x + p[INDEX].x) / 2, y: (p[7].y + p[INDEX].y) / 2 };
  const thumb = part((0.4 - away(p[THUMB], end) / size) / 0.2);
  const mix = (k) => p[INDEX][k] * (1 - closed) + (p[7][k] + p[INDEX][k] + thumb * (p[THUMB][k] + 1.5 * p[6][k])) / (2 + 2.5 * thumb) * closed;
  return { x: mix("x"), y: mix("y"), closed };
}

// Two closed hands. "pen": it holds a pen that is not there, so the thumb touches the end of the first
// finger, and that finger reaches forward. "fist": the thumb lies across the other fingers and the
// first finger is rolled in. Anything between the two is null.
export function grasp(world) {
  const d = (a, b) => Math.hypot(world[a].x - world[b].x, world[a].y - world[b].y, world[a].z - world[b].z), palm = d(WRIST, 9) || 1;
  return { thumb: Math.min(d(THUMB, 6), d(THUMB, 7), d(THUMB, INDEX)) / palm, forward: (world[5].z - world[INDEX].z) / palm, angle: straight(world, 5, 6, 8) };
}
export const closedAs = ({ thumb, forward, angle }) => thumb < 0.24 && forward > 0.2 && angle > 48 ? "pen" : thumb > 0.13 && forward < 0.17 && angle < 50 ? "fist" : null;

// Decides whether the finger is raised to write. `points` are in screen pixels, `world` in 3D metres.
// `was` is the previous answer: it takes a clear movement to change it, so the line does not flicker.
export function penTouches(points, world, gesture, was) {
  // In the games nothing is written. There the hand that is held up is the one to follow.
  if (gesture === "take") { const { hangs, index } = reaches(points); return hangs < 0.2 && index > 0.25; }
  if (gesture === "pinch") {
    const d = (a, b) => Math.hypot(points[a].x - points[b].x, points[a].y - points[b].y);
    const size = Math.max(d(WRIST, 9), d(5, 17) * 1.5) || 1;
    // In a real pinch the finger reaches forward. In a fist or a resting hand it curls back.
    return d(INDEX, WRIST) > d(6, WRIST) * 0.85 && d(THUMB, INDEX) / size < (was ? 0.45 : 0.28);
  }
  // Index finger straight, and clearly straighter than the fingers beside it.
  const index = straight(world, 5, 6, 8), beside = Math.max(straight(world, 9, 10, 12), straight(world, 13, 14, 16));
  return index > (was ? 105 : 120) && index - beside > (was ? 20 : 38);
}

// A hand with all fingers stretched out. No smear ever looks like that, so it is always believed.
const isOpen = ({ world, points }) => Math.min(straight(world, 9, 10, 12), straight(world, 13, 14, 16)) > 135 && reaches(points).others > 0.55;

const EYE = 512; // pixels on each side of the picture given to the tracker
const away = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const handSize = (h) => Math.hypot(h[0].x - h[9].x, h[0].y - h[9].y) + Math.hypot(h[5].x - h[17].x, h[5].y - h[17].y);
const fingerLength = (h) => away(h[INDEX], h[5]) / handSize(h);

// Where to search for a hand: the whole picture first, so the pupil in front is found before
// the class behind, then closer and closer views for a pupil who stands far away.
function searchViews(vw, vh) {
  const views = [{ x: 0, y: (vh - vw) / 2, side: vw }];
  for (const [side, columns, rows] of [[vh, 3, 1], [vh * 0.6, 4, 2]]) {
    for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) {
      views.push({ x: (vw - side) * c / (columns - 1), y: rows > 1 ? (vh - side) * r / (rows - 1) : 0, side });
    }
  }
  return views;
}

// One tracker looks for hands. A second one follows the chosen hand through a small square that
// moves with it, like a magnifying glass, so a small far hand is as sharp as a near one.
export class HandPen {
  constructor(video) {
    this.video = video;
    this.gesture = "point";
    this.dim = 255;
    this.eye = document.createElement("canvas");
    this.eye.width = this.eye.height = EYE;
    this.sight = new Sight();
    this.smoother = new Smoother();
    this.step = 0;
    this.forget();
  }

  forget() {
    this.down = false;
    this.doubtAt = null;
    this.held = [];
    this.slip = null;
    this.vague = false;
    this.opened = 0;
    this.openAt = -Infinity; // when the hand was last seen open
    this.folded = false;     // the finger was folded to stop the line
    this.raises = 0;         // pictures of this line with a raised finger, less those without one
    this.raisedAt = -Infinity; // when a raised finger was last seen
    this.rises = 0;          // pictures since a closed hand began to raise its finger
    this.began = {};         // how the line began: when, by a closed hand, and after the hand was open
    this.waits = false;      // a line could have begun, but the finger was still unfolding
    this.path = [];          // where a closed hand was, before it writes
    this.grasps = [];        // how a closed hand looked in the last pictures, before it writes
    this.leans = [];         // how far a raised finger reached, in the last moments
    this.bends = [];         // how far the finger reached while it wrote, in the last moments
    this.hold = null;        // where the pen point is in a closed hand, measured from its palm
    this.points = null;
    this.side = null;
    this.leftness = 0;
    this.reach = null;
    this.last = null;   // the hand as it was last seen clearly, in camera pixels
    this.place = null;  // where its middle is now, and how it moves from picture to picture
    this.move = { x: 0, y: 0 };
    this.odd = 0;
    this.still = 0;     // how often a hand that was not believed was seen again at the same place
    this.stranger = null;
    this.seenAt = -Infinity;
    this.current = null;
    this.smoother.reset();
  }

  async load() {
    if (this.follower) { this.warmUp(); return; }
    const files = await FilesetResolver.forVisionTasks("./vendor/wasm");
    const make = (delegate) => {
      const one = (runningMode, numHands, confidence) => HandLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: "./vendor/hand_landmarker.task", delegate }, runningMode, numHands,
        minHandDetectionConfidence: confidence, minHandPresenceConfidence: confidence, minTrackingConfidence: confidence,
      });
      // The guesser is less strict. It is used only at a place where the quick eye already sees the hand.
      return one("IMAGE", 2, 0.5).then(async (finder) => ({ finder, follower: await one("VIDEO", 1, 0.4), guesser: await one("IMAGE", 1, 0.15) }));
    };
    const use = (engine, tools) => { this.engine = engine; Object.assign(this, tools); return this.warmUp(); };
    // A graphics card is the fastest. A computer without one counts faster on its processor, so when
    // the graphics are slow both are timed and the faster one stays.
    let time = Infinity, tools = null;
    if (hasGraphics()) {
      try { time = use("GPU", tools = await make("GPU")); } catch { tools = null; }
      if (tools && time < SLOW_MS) return;
    }
    const other = await make("CPU").catch((err) => { if (!tools) throw err; });
    if (!other) return;
    const worse = use("CPU", other) < time ? tools : other;
    if (worse === other) use("GPU", tools);
    for (const tool of Object.values(worse ?? {})) tool.close();
  }

  // The first look takes seconds while the computer prepares, so it is done before the lesson opens.
  // Gives back how many milliseconds one look takes after that.
  warmUp() {
    const [whole] = searchViews(this.video.videoWidth, this.video.videoHeight), times = [];
    this.find(whole);
    this.follow(whole);
    this.guess(whole);
    for (let i = 0; i < 5; i++) { const t = performance.now(); this.find(whole); times.push(performance.now() - t); }
    return times.sort((a, b) => a - b)[2];
  }

  async open(deviceId) {
    this.close();
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 }, ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: "user" }) },
    });
    this.video.srcObject = stream;
    // The screen refreshes several times for each camera picture. Look at each picture only once.
    const arrived = () => {
      if (this.video.srcObject !== stream) return;
      this.fresh = true;
      this.video.requestVideoFrameCallback(arrived);
    };
    this.video.requestVideoFrameCallback(arrived);
    await this.video.play();
  }

  close() {
    this.video.srcObject?.getTracks().forEach((t) => t.stop());
    this.video.srcObject = null;
    this.fresh = false;
    this.forget();
  }

  // Copies one square of the camera picture. A dark one is brightened, with a slight blur against
  // the grain and more contrast: on dark film this found the hand in 16 pictures of 16, not 0.
  paint({ x, y, side }) {
    const e = this.eye.getContext("2d");
    e.filter = "none";
    e.fillStyle = "#000";
    e.fillRect(0, 0, EYE, EYE);
    if (this.dim < 90) e.filter = `brightness(${Math.min(9, 105 / Math.max(this.dim, 8)).toFixed(2)}) blur(${Math.min(5, 3 * EYE / side).toFixed(1)}px) contrast(1.3)`;
    e.imageSmoothingQuality = "high";
    e.drawImage(this.picture ?? this.video, x, y, side, side, 0, 0, EYE, EYE);
    return this.eye;
  }

  // Hands in camera pixels, whatever square they were seen in.
  unpack(result, { x, y, side }) {
    return result.landmarks.map((l, i) => ({
      points: l.map((p) => ({ x: x + p.x * side, y: y + p.y * side })),
      world: result.worldLandmarks[i],
      left: (result.handedness[i]?.[0]?.categoryName === "Left" ? 1 : -1) * (result.handedness[i]?.[0]?.score ?? 0),
    }));
  }

  find(view) { return this.unpack(this.finder.detect(this.paint(view)), view); }

  guess(view) { return this.unpack(this.guesser.detect(this.paint(view)), view)[0] ?? null; }

  // The tracker stops for good if its clock ever steps back, and frame times can, after a pause.
  follow(view) {
    this.clock = Math.max((this.clock ?? 0) + 1, performance.now());
    return this.unpack(this.follower.detectForVideo(this.paint(view), this.clock), view)[0] ?? null;
  }

  // Is this the hand that was followed until now? In a smeared picture the tracker may turn it
  // round, take a sleeve for fingers, or mix up the first finger and the last.
  sameHand(hand, now) {
    const { last } = this;
    if (!last || now - this.seenAt > 250 || this.odd > 3) return true;
    const a = last.points, b = hand.points, size = handSize(b) / handSize(a);
    // A slow hand is sharp. Whatever it does then, it really does.
    if (isOpen(hand) || (!this.smeared && away(b[9], this.place) < handSize(a) * FAST)) return true;
    const turn = (p) => Math.atan2(p[9].y - p[0].y, p[9].x - p[0].x), d = Math.abs(((turn(b) - turn(a)) * 180 / Math.PI + 540) % 360 - 180);
    const faces = (p) => Math.sign((p[5].x - p[0].x) * (p[17].y - p[0].y) - (p[5].y - p[0].y) * (p[17].x - p[0].x));
    return size > 0.62 && size < 1.6 && d < 50 && faces(a) === faces(b);
  }

  // Looks for the hand in one picture, in the likely places first, until it is found.
  followClosely(now, began) {
    const { place, move, last } = this, size = handSize(last.points);
    // First ask the quick eye where the hand went, then look closely right there. The tracker does
    // best when the hand stays at the same place in the square it is given.
    const since = { x: place.x - last.points[9].x + move.x, y: place.y - last.points[9].y + move.y }, speed = Math.hypot(move.x, move.y);
    this.spot = this.sight.find(since, size * 0.5 + speed) ?? this.sight.find(since, size * 1.6 + speed);
    // In a dark room the quick eye may take a piece of the wall for the hand. When the word in a hand
    // would leap with it, a leap must be seen very well. If not, the hand goes on as it went before.
    const calm = this.gesture === "take", late = now - this.seenAt;
    if (calm && !(this.spot && this.spot.score > 8 + 22 * away(this.spot, since) / size)) {
      this.spot = late < COAST_MS ? { x: since.x - move.x * 0.3, y: since.y - move.y * 0.3, guessed: true } : null;
    }
    const shift = this.spot ?? since, moved = last.points.map((p) => ({ x: p.x + shift.x, y: p.y + shift.y }));
    // A hand that changed its shape is believed when it is seen twice in the new shape.
    const twice = (h) => this.stranger && away(h.points[9], this.stranger.points[9]) < size * 0.5 && away(h.points[INDEX], this.stranger.points[INDEX]) < size * 0.5 && Math.abs(Math.log(handSize(h.points) / handSize(this.stranger.points))) < 0.2;
    const still = (h) => twice(h) && away(h.points[9], this.stranger.points[9]) < size * 0.15;
    // The quick eye can be wrong as well: when an open hand closes, it may take something else for it.
    // When nothing moves any more, a hand that the tracker sees at one place again and again is there.
    // And a hand near the place where it was last seen clearly is right, wherever the quick eye went.
    const back = (hand) => calm && away(hand.points[9], last.points[9]) < size * (0.5 + late / 200);
    const right = (hand) => hand && (this.sameHand(hand, now) || twice(hand)) && (!this.spot || this.spot.guessed || back(hand) || away(hand.points[9], moved[9]) < size * 0.8 || (this.still > 0 && speed < size * 0.1 && still(hand)));

    let view = this.around(moved, 4.2), hand = this.follow(view);
    if (right(hand)) {
      const offset = { x: (hand.points[9].x - view.x) / view.side, y: (hand.points[9].y - view.y) / view.side };
      // After a sudden turn the first look is a little off. A second look at the same picture,
      // starting from what the first one found, puts it right.
      if (!this.offset || away(offset, this.offset) > 0.025) {
        view = this.around(hand.points, 4.2);
        const again = this.follow(view);
        if (right(again)) hand = again;
      }
      this.offset = { x: (hand.points[9].x - view.x) / view.side, y: (hand.points[9].y - view.y) / view.side };
      return hand;
    }
    this.offset = null;
    const doubtful = hand;
    for (const wide of [4.2, 3.2, 6]) {
      if (performance.now() - began > 30) break;
      hand = this.guess(this.around(moved, wide));
      if (right(hand)) return hand;
    }
    if (doubtful) this.odd++;
    this.still = doubtful && still(doubtful) ? this.still + 1 : 0;
    this.stranger = doubtful;
    return null;
  }

  // A thin finger vanishes in a smear long before the palm does. The tracker then believes that
  // the finger is folded. A hand does not fold its finger in the middle of a fast sweep, so
  // when that seems to happen, the palm is believed and the finger is not.
  fingerLost(hand, now) {
    const { last, place } = this;
    if (!last || !place || now - this.seenAt > 250 || isOpen(hand)) return false;
    // Only a raised finger can be lost. An open hand that closes, or a closed one, shows none.
    if (this.gesture === "point" && !this.writes(last, true) && !(this.down && this.raises > 0) && now - this.raisedAt > HABIT_MS) return false;
    const size = handSize(last.points), a = last.points, b = hand.points;
    const reach = { x: b[INDEX].x - b[9].x, y: b[INDEX].y - b[9].y }, before = { x: a[INDEX].x - a[9].x, y: a[INDEX].y - a[9].y };
    const leap = away(reach, before) / size, length = fingerLength(b) / this.finger, sweep = away(b[9], place) / size;
    // Folded, or suddenly pointing somewhere else.
    const lost = ((leap > 0.25 && length < 0.88) || (leap > 0.45 && length < 1.15)) && sweep > (this.smeared ? FAST / 2 : FAST);
    // A straight finger is believed when the one before was not straight, or when it is seen at
    // the same place again and again.
    const straight = this.writes(hand);
    this.again = lost && straight && this.other && away(reach, this.other) < size * 0.2 ? this.again + 1 : 0;
    this.other = lost && straight ? reach : null;
    return lost && this.again < 2 && !(straight && !this.writes(last));
  }

  writes(hand, was = false) { return penTouches(hand.points, hand.world, this.gesture, was); }

  // Pen down or pen up? A raised finger writes, and so does a hand that closes as if it held a pen or
  // points straight at the screen. Once the line has begun it goes on, however the finger leans, until
  // the hand opens or the finger is folded away. The answer is null while a closed hand may be a fist.
  touches(hand, now) {
    if (this.gesture === "pinch") return this.writes(hand, this.down);
    const { index, others, hangs, palm } = reaches(hand.points), how = grasp(hand.world), as = closedAs(how);
    // A finger that holds a pen can look straight in 3D. A raised one also reaches past the palm.
    const raised = this.writes(hand, this.down) && !(as === "pen" && index < 0.3);
    this.leans = this.leans.filter((l) => now - l.t < FOLD_MS);
    // An open hand shows its whole palm. A closed one that seems to stretch its fingers beside a short
    // palm is only smeared.
    const closed = this.down ? this.raises <= 0 : this.grasps.length > 0;
    if (others > 0.62 && !(closed && palm < 0.65 && others < 0.85)) {
      this.openAt = now;
      this.folded = false;
      this.leans = this.grasps = [];
      return false;
    }
    if (!this.down) this.raises = this.rises = 0;
    else this.raises += raised ? 1 : -1;
    if (raised) {
      // A closed hand that quickly raises its finger was only resting. The line begins now.
      const rises = this.down && this.began.closed && index > 0.6 && (this.rises || this.bends.some((b) => now - b.t < RISE_MS && b.index < 0.25));
      this.rises = rises ? this.rises + 1 : 0;
      this.folded = false;
      if (index > 0.6) this.raisedAt = now;
      this.grasps = [];
      if (this.down) this.leans.push({ t: now, index });
      return true;
    }
    if (this.down) {
      // The hand of a raised finger was open a moment ago. Now it closes for the next line.
      if (this.raises > 0 && now - this.openAt < 1000) return false;
      // A closed hand in a fast sweep can look like a fist or like a raised finger for a moment. Only a
      // finger that was raised for most of this line can be folded away.
      if (this.raises > 0 && (as === "fist" || (index < 0.35 && this.leans.filter((l) => l.index - index > 0.5).length > 1))) this.folded = true;
      return !this.folded;
    }
    if (this.folded || hangs > 0.3) { this.grasps = []; return false; }
    // One picture may take a fist for a hand with a pen, or the other way round. Several together do not.
    this.grasps = [...this.grasps, { ...how, others }].slice(-5);
    const usual = (k) => { const v = this.grasps.map((g) => g[k]).sort((a, b) => a - b), n = v.length; return (v[(n - 1) >> 1] + v[n >> 1]) / 2; };
    const seen = (kind) => this.grasps.filter((g) => closedAs(g) === kind).length;
    // A hand that was open just now closes to write. One that was closed all the time may only be resting,
    // so it must move first.
    const armed = now - this.openAt < ARMED_MS, { x, y } = nib(hand.points);
    this.path = [...this.path.filter((p) => now - p.t < WAIT_MS), { x, y, t: now }];
    if (as === "pen" && others < 0.2 && seen("pen") > seen("fist")) return armed || away(this.path[0], { x, y }) > handSize(hand.points) * 0.2 ? true : null;
    // A resting hand is only half closed: its fingers still reach past the palm.
    if (!armed || usual("others") > 0.45) return as === "pen" ? null : false;
    if (this.grasps.length < 4 || as === "fist" || usual("others") > 0.2) return null;
    return closedAs({ thumb: usual("thumb"), forward: usual("forward"), angle: usual("angle") }) === "fist" ? null : true;
  }

  // When did the finger begin to fold or to stretch, before the pen was lifted at `end`? What it
  // drew from then on was not meant.
  restFrom(end) {
    const early = this.bends.filter((b) => end - b.t > 150), usual = (early.length ? early : this.bends.slice(0, 2)).map((b) => b.index).sort((a, b) => a - b);
    if (!usual.length) return null;
    const middle = usual[usual.length >> 1];
    let cut = null;
    for (const b of this.bends.toReversed()) {
      if (Math.abs(b.index - middle) < 0.12) break;
      cut = b.t;
    }
    return cut;
  }

  // Left and right hands are treated the same. A hand that is writing comes first, then the biggest.
  search(vw, vh, looks = 1) {
    const views = searchViews(vw, vh), stir = looks > 1 && this.sight.stir(), score = (h) => handSize(h.points) * (this.writes(h) ? 3 : this.gesture === "point" && closedAs(grasp(h.world)) === "pen" ? 2 : 1);
    for (; looks > 0; looks--) {
      // The first look goes to the place where something moved.
      const side = (this.usual ?? vh * 0.2) * 4.2, view = stir && looks > 2 ? { x: stir.x - side / 2, y: stir.y - side / 2, side } : views[this.step++ % views.length];
      const hands = this.find(view);
      if (hands.length) { this.step = 0; return hands.reduce((a, b) => (score(b) > score(a) ? b : a)); }
    }
    return null;
  }

  // The pen point. A closed hand moves as one piece, so there the point may move only slowly within
  // the hand: what shakes is the picture, not the pupil. In a fast sweep the fingers of a closed hand
  // are smeared and may look stretched. Then only the palm is believed.
  point() {
    const p = this.points, { x, y, closed } = nib(p), palm = [0, 5, 9, 13, 17], middle = (k) => palm.reduce((sum, i) => sum + p[i][k], 0) / palm.length;
    const at = { x: middle("x"), y: middle("y") }, { hold } = this, sweep = Math.hypot(this.move.x, this.move.y) / handSize(this.last.points);
    if (!(this.down && hold?.closed > 0.5 && closed < hold.closed - 0.3 && sweep > 0.1)) {
      const part = hold ? 1 - closed * 0.5 : 1, mix = (before, seen) => (before ?? 0) * (1 - part) + seen * part;
      this.hold = { x: mix(hold?.x, x - at.x), y: mix(hold?.y, y - at.y), closed };
    }
    return { x: at.x + this.hold.x, y: at.y + this.hold.y, at, closed: this.hold.closed };
  }

  // A square around the hand, some hand sizes wide.
  around(p, wide) {
    const side = Math.max(150, handSize(p) * wide);
    return { x: (p[0].x + p[9].x + p[8].x) / 3 - side / 2, y: (p[0].y + p[9].y + p[8].y) / 3 - side / 2, side };
  }

  // Remembers a hand that was seen clearly.
  keep(hand, now) {
    const middle = hand.points[9];
    this.move = this.place && now - this.seenAt < 250 ? { x: middle.x - this.place.x, y: middle.y - this.place.y } : { x: 0, y: 0 };
    this.place = { x: middle.x, y: middle.y };
    this.last = hand;
    this.seenAt = now;
    this.odd = 0;
    this.stranger = null;
    // One blurred picture can mistake a left hand for a right one, so many pictures vote.
    this.leftness += (hand.left - this.leftness) * 0.08;
    this.side = this.leftness > 0.5 ? "left" : this.leftness < -0.5 ? "right" : null;
    this.sight.learnHand(hand.points);
    this.smeared = false;
    this.finger = fingerLength(hand.points);
    this.usual = handSize(hand.points);
  }

  // The hand is only a smear now. The quick eye still sees where it is, so the fingers are
  // moved along with it until they can be seen again.
  carry(spot) {
    const { last } = this, points = last.points.map((p) => ({ x: p.x + spot.x, y: p.y + spot.y }));
    this.move = { x: points[9].x - this.place.x, y: points[9].y - this.place.y };
    this.place = { x: points[9].x, y: points[9].y };
    return { ...last, points, carried: true };
  }

  // Looks at the newest camera picture. Returns the hand in camera pixels, null when there is none,
  // or undefined when the camera has sent no new picture.
  watch(now) {
    const { video } = this;
    if (!this.follower || !video.srcObject || video.readyState < 2 || !this.fresh) return undefined;
    this.fresh = false;
    const vw = video.videoWidth, vh = video.videoHeight;
    // One picture is looked at several times. Hold it still: the camera does not wait.
    const began = performance.now(), held = window.VideoFrame ? new VideoFrame(video) : null;
    this.picture = held ?? video;
    // Some cameras send each picture twice in a dark room.
    const light = this.sight.look(this.picture, vw, vh, this.dim < 90 ? Math.min(9, 105 / Math.max(this.dim, 8)) : 1);
    if (light === null) { held?.close(); this.picture = null; return undefined; }
    this.dim = light;

    this.spot = null;
    let hand = this.last && this.followClosely(now, began);
    if (!hand && this.spot && now - this.seenAt < BLIND_MS) hand = this.carry(this.spot);
    if (hand && !hand.carried && this.fingerLost(hand, now)) {
      const from = this.last.points, palm = [0, 5, 9, 13, 17], mean = (k) => palm.reduce((sum, i) => sum + hand.points[i][k] - from[i][k], 0) / palm.length;
      hand = this.carry({ x: mean("x"), y: mean("y") });
      this.seenAt = now;
      this.smeared = true;
    }
    // Nothing at all: look everywhere, a few places in each picture.
    if (!hand) { hand = this.search(vw, vh, 3); if (hand) this.odd = 9; }
    // A pupil may rest one hand and raise the other: while nothing is being written, look around.
    if (hand && !hand.carried && !this.down && !this.writes(hand) && now - (this.lookedAt ?? 0) > 300) {
      this.lookedAt = now;
      const other = this.search(vw, vh);
      if (other && this.writes(other) && handSize(other.points) > handSize(hand.points) * 0.6) hand = other;
    }
    held?.close();
    this.picture = null;
    this.sight.learnRoom(hand?.points ?? (now - this.seenAt < 1500 ? this.last?.points : null));
    if (!hand) {
      if (now - this.seenAt > LOST_MS) this.forget();
      return null;
    }
    if (!hand.carried) this.keep(hand, now);
    return hand;
  }

  // Returns { x, y, down, trail } in stage pixels, or null when no hand is in view.
  // `trail` holds the places the fingertip has written since the last call, exactly where they were
  // seen. While it is unclear whether the hand still writes, they are kept back, not lost: a fast
  // hand travels far in that moment.
  read(now, stageW, stageH) {
    if (this.current) this.current = { ...this.current, trail: [], cut: null };
    const hand = this.watch(now);
    if (!hand) return this.current;
    const { videoWidth: vw, videoHeight: vh } = this.video;

    // The picture fills the stage and is mirrored, like a mirror on the wall.
    const scale = Math.max(stageW / vw, stageH / vh) * ZOOM, ox = (stageW - vw * scale) / 2, oy = (stageH - vh * scale) / 2;
    const before = this.points;
    this.points = hand.points.map((p) => ({ x: stageW - (p.x * scale + ox), y: p.y * scale + oy }));
    const size = handSize(this.points), tip = { ...this.point(), t: now, index: reaches(this.points).index };
    if (before && Math.hypot(before[9].x - this.points[9].x, before[9].y - this.points[9].y) > size * 2) {
      this.smoother.reset();
      this.down = false;
      this.doubtAt = this.reach = this.slip = null;
      this.held = [];
    }

    // While only the quick eye sees the hand, the places are kept back. They are used if the finger
    // is still writing when it is seen clearly again, and forgotten if it is not.
    if (hand.carried) {
      if (this.down || this.held.length) this.held.push(tip);
      if (this.down && this.smeared) this.doubtAt ??= now;
      // The hand was seen open twice before it rushed off: it is on its way to another place.
      if (this.down && this.opened > 1 && now - this.doubtAt >= UP_MS) {
        this.down = false;
        this.held = [];
        this.doubtAt = null;
      }
      this.current = { ...this.current, x: tip.x, y: tip.y, down: this.down, trail: [] };
      return this.current;
    }

    // A fingertip that leaps away from its own palm is usually a slip of the tracker. Wait for one
    // more picture: if the tip is still there the pupil moved fast, and both places are kept.
    const reach = { x: tip.x - this.points[9].x, y: tip.y - this.points[9].y };
    const far = (a, b, part) => Math.hypot(a.x - b.x, a.y - b.y) > size * part;
    if (this.down && this.reach && !this.slip && far(reach, this.reach, 0.3) && (this.doubtAt === null || this.writes(hand))) {
      this.slip = { tip, reach, open: isOpen(hand) };
      return this.current;
    }
    const kept = this.slip && !far(reach, this.reach, 0.3) ? [tip] : this.slip ? [this.slip.tip, tip] : [tip];
    const openedBefore = this.slip?.open ? 1 : 0;
    this.slip = null;
    this.reach = reach;

    // An opening hand may look like a writing one for one more picture. Once the lift is in doubt,
    // the finger must be clearly raised, or be seen raised twice, before the line goes on.
    const touching = this.touches(hand, now), trail = [], bend = tip.index - (this.bend ?? tip.index);
    let cut = null;
    this.bend = tip.index;
    if (this.rises > 2) {
      // What a resting hand drew before its finger was raised is taken away again.
      const from = this.bends.filter((b) => b.index < 0.25).at(-1)?.t ?? now;
      this.down = false;
      this.rises = 0;
      this.held = [...kept];
      this.doubtAt = now;
      this.bends = [];
      this.current = { ...this.current, x: tip.x, y: tip.y, down: false, trail: [], cut: this.began.armed ? from : this.began.t };
      return this.current;
    }
    // A short mark, like the dot of an "i", may be over before the finger has come to rest.
    if (touching === false && !this.down && this.waits) {
      const end = this.held.at(-1);
      this.down = true;
      this.waits = false;
      this.began = { t: this.held[0].t, closed: end.closed > 0.5, armed: true };
      this.current = { ...this.current, x: end.x, y: end.y, down: true, trail: this.held.filter((h) => Math.abs(h.index - end.index) < 0.15).map((h, i) => (i ? h : { ...h, t: this.held[0].t })), cut: null };
      this.held = [...kept];
      this.doubtAt = now;
      return this.current;
    }
    const vague = this.down && touching && this.doubtAt !== null && !this.vague && !this.writes(hand);
    this.vague = vague;
    this.opened = this.down && !touching ? this.opened + 1 + openedBefore : 0;
    if (touching === null) {
      this.held = [...this.held, ...kept].filter((h) => now - h.t < WAIT_MS);
      this.doubtAt = null;
    } else if (vague) this.held.push(...kept);
    else if (touching === this.down) {
      if (this.down) {
        trail.push(...this.held, ...kept);
        this.bends = [...this.bends.filter((b) => now - b.t < 500), ...trail.map(({ t, index }) => ({ t, index }))];
      }
      this.held = [];
      this.doubtAt = null;
    } else {
      this.doubtAt ??= now;
      this.held.push(...kept);
      // A finger that is still unfolding would draw its own way up. Wait until it rests. In a hand that
      // rushes along it is only smeared.
      const ripe = now - this.doubtAt >= (this.down ? UP_MS : DOWN_MS) || (!this.down && this.held.length > 2 && this.writes(hand)), sweep = Math.hypot(this.move.x, this.move.y) / handSize(hand.points);
      const unfolding = touching && Math.abs(bend) > 0.07 && sweep < 0.15 && now - this.doubtAt < SETTLE_MS;
      this.waits = ripe && unfolding;
      if (ripe && !unfolding) {
        this.down = touching;
        if (touching) this.began = { t: this.held[0].t, closed: tip.closed > 0.5, armed: now - this.openAt < ARMED_MS + WAIT_MS };
        // The fingers may still have been closing in the first pictures. The palm was already in place.
        // While the palm itself rushes along, a finger that seems to change its length is only smeared.
        const ready = (h) => tip.closed > 0.5 && h.closed > 0.5 ? { ...h, x: h.at.x + this.hold.x, y: h.at.y + this.hold.y } : Math.abs(h.index - tip.index) < (away(h.at, tip.at) > size * 0.3 ? 0.3 : 0.1) ? h : null;
        if (touching) trail.push(...this.held.map(ready).filter(Boolean));
        else cut = this.restFrom(this.doubtAt);
        this.bends = [];
        this.held = [];
        this.doubtAt = null;
      }
    }
    const mark = this.smoother.next(tip.x, tip.y, now);
    this.current = { ...(this.down ? { x: tip.x, y: tip.y } : mark), down: this.down, trail, cut };
    return this.current;
  }
}
