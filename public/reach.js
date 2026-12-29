// Lets the hand reach into one of the teacher's games. The game file itself is not changed: it stands in
// a frame, and here its words, places and buttons are found and touched as a finger on a tablet would.
const FINGER = 77; // the number of our finger among the pointers

export class Reach {
  constructor(frame, game) {
    this.frame = frame;
    this.game = game;
    this.scale = 1;
    this.held = null;
  }

  get win() { return this.frame.contentWindow; }
  get doc() { return this.frame.contentDocument; }

  shown(selector) {
    if (!selector) return false;
    return [...this.doc.querySelectorAll(selector)].some((e) => e.checkVisibility?.() ?? e.offsetWidth > 0);
  }

  // The teacher's own pages need a keyboard, so there the hand rests.
  editing() { return this.shown(this.game.editor); }

  prepare() {
    const { doc, win, game } = this;
    // Not a part of the page, so it is not in the file when the teacher downloads his game.
    this.look = new win.CSSStyleSheet();
    this.look.replaceSync(`html{scrollbar-width:none}${game.hide ? `${game.hide}{display:none!important}` : ""}${game.css ?? ""}[data-air]{transition:none!important}`);
    if (game.pace) this.slowDown();
    // A game that asks for the whole screen would leave the hand behind.
    win.Element.prototype.requestFullscreen = () => Promise.resolve();
    if (game.start) doc.querySelector(game.start)?.click();
  }

  // Words that fall get their time from the clock of the screen. Here that clock can go slower.
  slowDown() {
    const { win } = this, real = win.requestAnimationFrame.bind(win);
    let last = null, shown = 0;
    this.pace = this.game.pace;
    const tick = (now) => { if (last === null) shown = now; else shown += (now - last) * this.pace; last = now; real(tick); };
    real(tick);
    win.requestAnimationFrame = (then) => real(() => then(shown));
  }

  // Makes the whole game as big as the screen allows, so that nothing has to be scrolled.
  fit(W, H, keep = false) {
    const { frame, doc } = this, editing = this.editing();
    doc.adoptedStyleSheets = editing ? [] : [this.look];
    const lay = (scale) => {
      this.scale = scale;
      frame.style.width = `${W / scale}px`;
      frame.style.height = `${H / scale}px`;
      frame.style.transform = scale === 1 ? "" : `scale(${scale})`;
    };
    if (editing) { lay(1); return; }
    const fits = () => this.bottom() <= frame.clientHeight + 2 && doc.documentElement.scrollWidth <= frame.clientWidth + 2;
    // A small change must not make the words jump. Only a message below the edge or a lot of free room does.
    if (keep && fits() && (this.scale >= 2.2 || this.bottom() > frame.clientHeight * 0.8 || this.bottom() === this.end)) return;
    this.win.scrollTo(0, 0);
    let low = 0.45, high = 2.2;
    for (let i = 0; i < 9; i++) { const middle = (low + high) / 2; lay(middle); if (fits()) low = middle; else high = middle; }
    lay(low);
    this.end = this.bottom();
    this.long = this.bottom() > frame.clientHeight + 2; // still too long: the hand can push the page
  }

  // Where the game ends. The page itself is never shorter than the screen, so its parts are asked.
  bottom() {
    let end = 0;
    const look = (parent, depth) => {
      for (const e of parent.children) {
        const style = this.win.getComputedStyle(e);
        if (style.display === "none" || style.position === "fixed" || style.position === "absolute" || /^(SCRIPT|STYLE)$/.test(e.tagName)) continue;
        // A wrapper that only fills the screen says nothing about its content.
        if (depth < 3 && e.children.length && parseFloat(style.minHeight) >= this.win.innerHeight - 2) look(e, depth + 1);
        else { const box = e.getBoundingClientRect(); if (box.height) end = Math.max(end, box.bottom + this.win.scrollY + Math.max(0, parseFloat(style.marginBottom) || 0)); }
      }
    };
    look(this.doc.body, 0);
    return end;
  }

  usable(e) {
    if (e.disabled || e.dataset.air === "ghost" || (this.game.not && e.matches(this.game.not))) return false;
    return e.checkVisibility?.({ checkVisibilityCSS: true, checkOpacity: true }) ?? true;
  }

  // Everything the fingers can close on now: words, and the buttons of the game.
  takeable() {
    const { doc, game } = this;
    const words = game.take ? [...doc.querySelectorAll(game.take)] : [];
    // A word that was only tapped is chosen. Then its place can be tapped too.
    const places = game.chosen && doc.querySelector(game.chosen) ? this.places() : [];
    const buttons = [...doc.querySelectorAll("button, select, [data-image-index], .question-images img")].filter((e) => !(game.take && e.matches(game.take)) && !(game.drop && e.matches(game.drop)));
    return [...words, ...places, ...buttons].filter((e) => this.usable(e));
  }

  places() {
    const from = this.held?.element;
    return [...this.doc.querySelectorAll(this.game.drop ?? "x-none")].filter((e) => e !== from && this.usable(e));
  }

  // The nearest of these things to a place on the screen, not further than `far`. The one that was
  // nearest before stays so until another one is clearly nearer, or the light would jump about.
  nearest(list, places, far, before) {
    const { scale, doc } = this;
    let best = null;
    for (const e of list) {
      const box = e.getBoundingClientRect();
      if (!box.width) continue;
      for (const { x: sx, y: sy, extra = 0 } of places) {
        const x = sx / scale, y = sy / scale;
        const near = { x: Math.max(box.left, Math.min(box.right, x)), y: Math.max(box.top, Math.min(box.bottom, y)) };
        const middle = Math.hypot((x - box.left - box.width / 2) / box.width, (y - box.top - box.height / 2) / box.height);
        const gap = Math.hypot(near.x - x, near.y - y) * scale + extra;
        if (gap > far) continue;
        const score = gap + middle * 6 - (e === before ? 14 : 0);
        if (best && score >= best.score) continue;
        // Is it covered by something else, a window for example?
        const inside = (v, a, b) => Math.max(a + Math.min(5, (b - a) / 2), Math.min(b - Math.min(5, (b - a) / 2), v));
        const spot = { x: inside(near.x, box.left, box.right), y: inside(near.y, box.top, box.bottom) };
        const seen = [spot, { x: box.left + box.width / 2, y: box.top + box.height / 2 }].find((s) => e.contains(doc.elementFromPoint(s.x, s.y)));
        if (seen) best = { element: e, score, gap, spot: seen };
      }
    }
    return best;
  }

  // The box of a thing, in screen pixels.
  box(e) {
    const b = e.getBoundingClientRect(), s = this.scale;
    return { x: b.left * s, y: b.top * s, w: b.width * s, h: b.height * s };
  }

  fire(target, type, x, y) {
    const { win, scale } = this, touch = type.startsWith("pointer"), up = type === "pointerup" || type === "pointercancel" || type === "click";
    target.dispatchEvent(new (touch ? win.PointerEvent : win.MouseEvent)(type, {
      bubbles: true, cancelable: true, composed: true, view: win, clientX: x / scale, clientY: y / scale, button: type === "pointermove" ? -1 : 0, buttons: up ? 0 : 1, detail: touch ? 0 : 1,
      ...(touch ? { pointerId: FINGER, pointerType: "touch", isPrimary: true, width: 20, height: 20, pressure: up ? 0 : 0.5 } : {}),
    }));
  }

  // Press a button, choose a card, catch a falling word.
  tap(e) {
    if (e.tagName === "SELECT") {
      const next = [...e.options].findIndex((o, i) => i > e.selectedIndex && !o.disabled);
      e.selectedIndex = next < 0 ? [...e.options].findIndex((o) => !o.disabled) : next;
      for (const type of ["input", "change"]) e.dispatchEvent(new this.win.Event(type, { bubbles: true }));
      return;
    }
    const { x, y, w, h } = this.box(e);
    for (const type of ["pointerdown", "pointerup", "click"]) this.fire(e, type, x + w / 2, y + h / 2);
  }

  // The fingers closed on a thing. A word is lifted, anything else is pressed at once.
  take(e, x, y) {
    const { game } = this;
    if (!(game.take && e.matches(game.take))) { this.tap(e); return false; }
    const { w, h } = this.box(e);
    this.held = { element: e, w, h, x0: x, y0: y, x, y, moved: false };
    if (game.stack) {
      // These words are pressed, and can also be laid on each other. So the game shows it is chosen at once.
      this.held.ghost = this.copy(e);
      this.held.label = e.textContent;
      this.held.index = e.dataset.index;
      this.tap(e);
    } else this.fire(e, "pointerdown", x, y);
    return true;
  }

  copy(e) {
    const box = e.getBoundingClientRect(), ghost = e.cloneNode(true);
    ghost.dataset.air = "ghost";
    ghost.removeAttribute("id");
    Object.assign(ghost.style, { position: "fixed", left: 0, top: 0, margin: 0, width: `${box.width}px`, height: `${box.height}px`, zIndex: 9999, pointerEvents: "none", opacity: 0, boxShadow: "0 14px 30px #0005" });
    this.doc.body.append(ghost);
    return ghost;
  }

  // The word goes with the hand.
  carry(x, y) {
    const { held } = this;
    if (!held) return;
    Object.assign(held, { x, y });
    held.moved ||= Math.hypot(x - held.x0, y - held.y0) > 14;
    if (held.ghost) {
      Object.assign(held.ghost.style, { opacity: held.moved ? 0.95 : 0, transform: `translate(${x / this.scale - held.ghost.offsetWidth / 2}px, ${y / this.scale - held.ghost.offsetHeight / 2}px) rotate(-3deg)` });
    } else this.fire(this.alive(), "pointermove", x, y);
  }

  // The game may have drawn its words anew in the meantime.
  alive() { return this.held.element.isConnected ? this.held.element : this.doc.documentElement; }

  // The fingers opened, over `place` if there is one.
  drop(place) {
    const { held } = this;
    if (!held) return;
    this.held = null;
    const target = held.element.isConnected ? held.element : this.doc.documentElement;
    if (held.ghost) {
      held.ghost.remove();
      if (held.moved && place?.element.isConnected) this.tap(place.element);
      return;
    }
    const x = place ? place.spot.x * this.scale : held.x, y = place ? place.spot.y * this.scale : held.y;
    if (place || held.moved) { this.fire(target, "pointermove", x, y); this.fire(target, "pointerup", x, y); return; }
    // Closed and opened at the same place: the word is chosen, as with one touch on a tablet.
    this.fire(target, "pointerup", held.x0, held.y0);
    this.fire(target, "click", held.x0, held.y0);
  }

  // The hand is gone. The word goes back to where it was.
  release() {
    const { held } = this;
    if (!held) return;
    if (held.ghost) held.ghost.remove(); else this.fire(this.alive(), "pointercancel", held.x, held.y);
    this.held = null;
  }
}
