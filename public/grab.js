// Takes things with the hand: decides when thumb and finger close on something, when they let it go,
// and where the hand really was at that moment.
import { reaches } from "./hand.js";

const THUMB = 4, INDEX = 8, PALM = [0, 5, 9, 13, 17];
const TOUCH = 0.32;    // thumb and finger this near to each other, in palm lengths, hold something
const APART = 0.38;    // from here on they may be open again
const WIDE = 0.62;     // here they are open, whatever was before
const DROP_MS = 95;    // how long the fingers must be open before they let go. The place counts from their first move
const DOUBT_MS = 190;  // the same for a small far hand or a dark room, where one picture is easily wrong
const RUSH = 4;        // a hand that moves this many palm lengths in a second is smeared in the picture
                       // so its fingers seem to open or to close. That is not believed until it slows down
const TILT = 0.3;      // a turning hand seems to open this much in a second. Real opening is quicker
const STIFF_MS = 600;  // how slowly the grip changes its shape while something is held
export const HOLD_MS = 1300; // how long a taken thing waits for a hand that went out of sight

const away = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const deep = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

// How far thumb and first finger are apart, in palm lengths: about 0.7 for a hand that is ready to
// take, 0.2 when they touch. The flat picture is sharp but knows no depth, the 3D guess is the other
// way round, so each counts for one half.
export function spread(points, world) {
  const size = Math.max(away(points[0], points[9]), away(points[5], points[17]) * 1.5) || 1;
  return (away(points[THUMB], points[INDEX]) / size + deep(world[THUMB], world[INDEX]) / (deep(world[0], world[9]) || 1)) / 2;
}

export class Grab {
  constructor() {
    this.closed = false;
    // Where thumb and finger of this pupil meet, seen from the palm. It is learned from what they take.
    this.meet = { along: 0.3, across: 0.5 };
    this.forget();
  }

  // The hand is out of sight. What it holds is kept for a while.
  forget() {
    this.gaps = [];
    this.offset = null;
    this.up = null;
    this.size = 0;
    this.since = null;
    this.way = [];
    this.back = this.closed; // when it is seen again it may already be open
    this.wide = 0;           // a hand that comes in closed takes nothing. It must be open first
  }

  // `hand` comes from HandPen.watch, already mirrored. Returns where the fingers meet, in camera pixels,
  // and "take" or "drop" at the moment it happens. `since` is when the fingers began to close or to open.
  next(hand, now, dark = false) {
    const p = hand.points, middle = (k) => PALM.reduce((sum, i) => sum + p[i][k], 0) / PALM.length;
    const o = { x: middle("x"), y: middle("y") }, up = { x: 0, y: 0 };
    for (const i of PALM.slice(1)) { up.x += p[i].x - p[0].x; up.y += p[i].y - p[0].y; }
    const length = Math.hypot(up.x, up.y) || 1;
    up.x /= length; up.y /= length;
    const step = now - (this.last ?? now - 33), calm = (ms) => 1 - Math.exp(-Math.max(1, Math.min(100, step)) / ms);
    // A hand that holds something is one stiff piece: it turns slowly, and its fingers stay where they are.
    if (this.closed && this.up) {
      const x = this.up.x + (up.x - this.up.x) * calm(STIFF_MS / 2), y = this.up.y + (up.y - this.up.y) * calm(STIFF_MS / 2), l = Math.hypot(x, y) || 1;
      up.x = x / l; up.y = y / l;
    }
    this.up = { ...up };
    const size = Math.max(away(p[0], p[9]), away(p[5], p[17]) * 1.5), dt = Math.max(1, Math.min(100, now - (this.last ?? now - 33)));
    this.last = now;
    this.size = this.size ? this.size + (size - this.size) * (1 - Math.exp(-dt / (this.closed ? STIFF_MS : 160))) : size;
    this.way = [...this.way.filter((w) => now - w.t < 130), { ...o, t: now }];
    const pace = Math.max(0, ...this.way.slice(1).map((w, i) => away(w, this.way[i]) / this.size / Math.max(25, w.t - this.way[i].t) * 1000)); // palm lengths in a second

    let event = null, since = now;
    if (!hand.carried) {
      const gap = spread(p, hand.world), early = this.gaps.findLast((g) => now - g.t > 60) ?? this.gaps[0];
      const speed = early ? Math.abs(gap - early.gap) / Math.max(0.05, (now - early.t) / 1000) : 0;
      this.gaps = [...this.gaps.filter((g) => now - g.t < 1000), { t: now, gap }];
      this.gap = gap;
      ({ event, since } = this.decide(gap, now, dt, pace, dark || this.size < 62));
      // The place where the fingers meet moves with the palm. A closing or opening finger does not move
      // it, only a hand that keeps its shape does. So the word does not slip away while it is taken.
      const share = 0.5 * Math.max(0, Math.min(1, (1.05 - gap) / 0.6));
      const x = p[INDEX].x * (1 - share) + p[THUMB].x * share - o.x, y = p[INDEX].y * (1 - share) + p[THUMB].y * share - o.y;
      const local = { along: (x * up.x + y * up.y) / size, across: (y * up.x - x * up.y) / size }, side = Math.sign(p[5].x * -up.y + p[5].y * up.x - (p[17].x * -up.y + p[17].y * up.x)) || 1;
      if (this.closed) {
        const learn = 1 - Math.exp(-dt / 600);
        this.meet.along += (Math.max(-0.1, Math.min(0.8, local.along)) - this.meet.along) * learn;
        this.meet.across += (Math.max(0.2, Math.min(0.9, local.across * side)) - this.meet.across) * learn;
      } else {
        // An open hand points half with its fingertips and half with the place where they will meet.
        local.along += (this.meet.along - local.along) * 0.5;
        local.across += (this.meet.across * side - local.across) * 0.5;
      }
      const part = this.offset ? Math.exp(-((speed / 0.9) ** 2)) * (1 - Math.exp(-dt / (this.closed ? STIFF_MS : 90))) : 1;
      this.offset ??= local;
      this.offset = { along: this.offset.along + (local.along - this.offset.along) * part, across: this.offset.across + (local.across - this.offset.across) * part };
    }
    if (!this.offset) return null;
    const { along, across } = this.offset, k = this.size;
    return { x: o.x + (up.x * along - up.y * across) * k, y: o.y + (up.y * along + up.x * across) * k, size: k, closed: this.closed, event, since };
  }

  decide(gap, now, dt, pace, doubtful) {
    const most = Math.min(0.95, Math.max(...this.gaps.map((g) => g.gap))), before = this.gaps.at(-2)?.gap ?? gap;
    let wants;
    if (gap > APART) this.wide++;
    if (this.closed) {
      this.tight = Math.min(gap, this.tight + TILT * dt / 1000);
      wants = !(gap > WIDE || gap > Math.max(APART, this.tight + 0.17));
    } else {
      // Fingers that do not quite touch count too, when they came together from far and rest there.
      wants = this.wide > 1 && (gap < TOUCH || (gap < 0.5 && gap < most * 0.62 && Math.abs(gap - before) < 0.09));
    }
    if (wants === this.closed || pace > RUSH) { this.since = null; this.back &&= !wants; return { event: null, since: now }; }
    this.since ??= { t: now, looks: 0 };
    this.since.looks++;
    const { looks, t } = this.since;
    const sure = this.closed ? looks > 1 && now - t >= (doubtful ? DOUBT_MS : DROP_MS) - 5 : looks > 1 || gap < TOUCH * 0.75;
    if (!sure) return { event: null, since: now };
    const lost = this.back, since = this.turned(now);
    this.closed = wants;
    this.tight = gap;
    this.since = null;
    this.back = false;
    return { event: wants ? "take" : lost ? "lose" : "drop", since };
  }

  // When did the fingers begin to move? That is when they were last nearly as wide open, or nearly as
  // closed, as in the time before. One wrong picture in between does not matter.
  turned(now) {
    const list = this.gaps.filter((g) => now - g.t < 700), last = list.at(-1).gap;
    const usual = list.map((g) => g.gap).sort((a, b) => a - b)[Math.floor(list.length * (this.closed ? 0.25 : 0.75))];
    const still = list.findLast((g) => (g.gap - last) / ((usual - last) || 1) > 0.8);
    return still?.t ?? now;
  }
}

// Which part of the camera picture is the screen? For a near pupil most of it. A pupil who stands far
// away cannot reach that wide, so there a smaller part does, and it goes along when the hand leaves it.
export class Frame {
  constructor() { this.box = null; }
  place({ x, y, size }, vw, vh, W, H, held) {
    const most = Math.min(vw * 0.8, vh * 0.74 * W / H), want = Math.max(vw * 0.4, Math.min(most, size * 14));
    this.box ??= { w: want, x: (vw - want) / 2, y: Math.max(vh * 0.05, (vh - want * H / W) * 0.32) };
    const b = this.box, h = () => b.w * H / W;
    if (!held && Math.abs(Math.log(want / b.w)) > (this.easing ? 0.02 : 0.14)) {
      // Only the scale changes. The mark stays where it is.
      const u = (x - b.x) / b.w, v = (y - b.y) / h();
      this.easing = true;
      b.w += (want - b.w) * 0.04;
      b.x = x - u * b.w;
      b.y = y - v * h();
    } else this.easing = false;
    b.x = Math.min(Math.max(b.x, x - b.w), x);
    b.y = Math.min(Math.max(b.y, y - h()), y);
    b.x = Math.min(Math.max(b.x, vw * 0.06), vw * 0.94 - b.w);
    b.y = Math.min(Math.max(b.y, vh * 0.03), Math.max(vh * 0.03, vh * 0.86 - h()));
    const part = (v) => Math.max(0, Math.min(1, v));
    return { x: part((x - b.x) / b.w) * W, y: part((y - b.y) / h()) * H, scale: W / b.w };
  }
}

// A hand that hangs down, or one with all fingers rolled in, is not playing.
export const plays = (points) => reaches(points).hangs < 0.35;
