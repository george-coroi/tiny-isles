// A game controller, in the usual layout. Every button does what a key does, so nothing else in the game has to know. Pure rules: hand it the state of the pad.
//   left stick: move, and press it to run    right stick: look round, and press it to look ahead
export const BUTTONS = {
  0: 'Space', // A: jump, glide, swim up
  1: 'KeyC', // B: let go, dive; in a window: back
  2: 'KeyF', // X: pick up, talk, open
  3: 'KeyR', // Y: inventory
  8: 'KeyT', // view: map
  9: 'Escape', // menu: settings
  12: 'KeyJ', // up: journal
  13: 'KeyX', // down: other hand
  14: 'KeyQ',
  15: 'KeyE',
};
export const NAMES = { F: 'X', Click: 'RT' }; // what the label says instead of the key
const DEAD = 0.2;
const stick = (x = 0, y = 0) => {
  const l = Math.hypot(x, y);
  if (l < DEAD) return [0, 0];
  const k = Math.min(1, (l - DEAD) / (0.95 - DEAD)) / l;
  return [x * k, y * k];
};
// act: key(code, down), use(down), off(), turn(dx, dy), hold(by), ahead(), windowOpen(), inWindow(what)
export function makePad(act) {
  const was = {};
  let runs = false,
    again = 0,
    used = false;
  return {
    move: [0, 0],
    get run() {
      return runs;
    },
    get used() {
      return used;
    },
    forget() {
      used = false;
    },
    step(pad, dt) {
      this.move = [0, 0];
      if (!pad?.connected) return;
      const b = pad.buttons.map((q) => (typeof q === 'object' ? q.pressed || q.value > 0.4 : q > 0.4)),
        L = stick(pad.axes[0], pad.axes[1]),
        R = stick(pad.axes[2], pad.axes[3]),
        went = (i) => b[i] && !was[i],
        open = act.windowOpen();
      if (b.some(Boolean) || L[0] || L[1] || R[0] || R[1]) used = true;
      if (open) {
        // In a window the sticks and the cross move from thing to thing.
        const x = (b[15] ? 1 : 0) - (b[14] ? 1 : 0) + Math.round(L[0]),
          y = (b[13] ? 1 : 0) - (b[12] ? 1 : 0) + Math.round(L[1]);
        if (x || y) {
          if ((again -= dt) <= 0) {
            act.inWindow('move', Math.sign(x), x ? 0 : Math.sign(y));
            again = was.moving ? 0.11 : 0.34;
          }
        } else again = 0;
        was.moving = !!(x || y);
        if (Math.abs(R[1]) > 0.1) act.inWindow('scroll', R[1] * dt * 900);
        if (went(0)) act.inWindow('press');
        if (went(2)) act.inWindow('send');
        if (went(1)) act.inWindow('back');
        if (went(3)) act.inWindow('close');
        if (went(9)) act.inWindow('close');
        if (went(4)) act.inWindow('tab', -1);
        if (went(5)) act.inWindow('tab', 1);
        for (const i in BUTTONS) if (was[i] && !b[i]) act.key(BUTTONS[i], false);
        if (was[7]) act.use(false);
      } else {
        this.move = L;
        if (went(10)) runs = !runs;
        if (!L[0] && !L[1]) runs = false;
        if (R[0] || R[1]) act.turn(R[0] * Math.abs(R[0]) * dt * 3.4, R[1] * Math.abs(R[1]) * dt * 2.4);
        if (!was.open)
          for (const i in BUTTONS) {
            if (went(i)) act.key(BUTTONS[i], true);
            if (was[i] && !b[i]) act.key(BUTTONS[i], false);
          }
        if (went(4)) act.hold(-1);
        if (went(5)) act.hold(1);
        if (went(11)) act.ahead();
        if (went(6)) act.off();
        if (went(7)) act.use(true);
        if (was[7] && !b[7]) act.use(false);
      }
      b.forEach((v, i) => {
        was[i] = v;
      });
      was.open = open;
    },
  };
}
// The next thing to go to in a window: the nearest one that way.
export function nextThing(from, all, x, y) {
  let best = null,
    least = 1e9;
  const c = (r) => [(r.left + r.right) / 2, (r.top + r.bottom) / 2],
    [ax, ay] = c(from);
  all.forEach((r, i) => {
    const [bx, by] = c(r),
      dx = bx - ax,
      dy = by - ay,
      on = x ? dx * x : dy * y,
      off = Math.abs(x ? dy : dx);
    if (on < 3) return;
    const cost = on + off * 2.6;
    if (cost < least) {
      least = cost;
      best = i;
    }
  });
  return best;
}
