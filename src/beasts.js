// The crabs, seagulls and parrots, drawn dot by dot: round, friendly, and lit from the top left. Every part goes down with its own dark edge.
// Flying birds are drawn from above, turned eight ways. Pure drawing, no 3D.
const SQUASH = 0.84; // the ground is seen at a slant, so things lying flat look shorter
export class Pic {
  constructor(w, h, turn = null, small = 1) {
    Object.assign(this, {
      w,
      h,
      turn,
      small,
      c: turn === null ? 1 : Math.cos(turn),
      s: turn === null ? 0 : Math.sin(turn),
      g: new Array(w * h).fill(null),
    });
  }
  at([x, y]) {
    if (this.turn === null) return [x * this.small, y * this.small];
    const X = x - this.w / 2,
      Y = y - this.h / 2;
    return [this.w / 2 + X * this.c - Y * this.s, this.h / 2 + (X * this.s + Y * this.c) * SQUASH];
  }
  back(x, y) {
    if (this.turn === null) return [x / this.small, y / this.small];
    const X = x - this.w / 2,
      Y = (y - this.h / 2) / SQUASH;
    return [this.w / 2 + X * this.c + Y * this.s, this.h / 2 - X * this.s + Y * this.c];
  }
  set(x, y, c) {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.g[y * this.w + x] = c;
  }
  get(x, y) {
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.g[y * this.w + x];
  }
  each(f, x0 = 0, y0 = 0, x1 = this.w, y1 = this.h) {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) f(x, y);
    return this;
  }
  // Only the dots round these points, and d further out: most parts are much smaller than their picture.
  round(pts, d, f) {
    const xs = pts.map((p) => p[0]),
      ys = pts.map((p) => p[1]);
    return this.each(
      f,
      Math.max(0, Math.floor(Math.min(...xs) - d)),
      Math.max(0, Math.floor(Math.min(...ys) - d)),
      Math.min(this.w, Math.ceil(Math.max(...xs) + d) + 1),
      Math.min(this.h, Math.ceil(Math.max(...ys) + d) + 1),
    );
  }
  // ramp: edge, dark, middle, light, shine
  ell(cx, cy, rx, ry, ramp, rot = 0, lift = 0) {
    [cx, cy] = this.at([cx, cy]);
    const c = Math.cos(rot + (this.turn || 0)),
      s = Math.sin(rot + (this.turn || 0)),
      k = this.small,
      q = this.turn === null ? 1 : SQUASH;
    return this.round([[cx, cy]], Math.max(rx, ry) * k + 1, (x, y) => {
      const X = x - cx,
        Y = (y - cy) / q,
        u = (X * c + Y * s) / (rx * k),
        v = (Y * c - X * s) / (ry * k),
        r = u * u + v * v;
      if (r > 1) return;
      const t = 0.36 - (u * c - v * s) * 0.4 - (u * s + v * c) * 0.58 + Math.sqrt(1 - r) * 0.24 + lift;
      this.set(x, y, ramp[t < 0.2 ? 1 : t < 0.56 ? 2 : t < 0.86 ? 3 : 4]);
    });
  }
  line(pts, w, ramp, lift = 0) {
    pts = pts.map((p) => this.at(p));
    const W = (Array.isArray(w) ? w : pts.map(() => w)).map((v) => v * (this.small < 1 ? 0.75 : 1));
    return this.round(pts, Math.max(...W) / 2 + 1, (x, y) => {
      let best = 9,
        t0 = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, ay] = pts[i],
          dx = pts[i + 1][0] - ax,
          dy = pts[i + 1][1] - ay,
          t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))),
          ox = x - ax - dx * t,
          oy = y - ay - dy * t,
          r = (W[i] + (W[i + 1] - W[i]) * t) / 2,
          d = Math.hypot(ox, oy) - r;
        if (d < best) {
          best = d;
          t0 = 0.5 - ((ox + oy * 1.3) / Math.max(1, r)) * 0.34 + lift;
        }
      }
      if (best <= 0.05) this.set(x, y, ramp[t0 < 0.2 ? 1 : t0 < 0.56 ? 2 : t0 < 0.86 ? 3 : 4]);
    });
  }
  poly(pts, ramp, tone) {
    pts = pts.map((p) => this.at(p));
    return this.round(pts, 1, (x, y) => {
      let inn = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [a, b] = pts[i],
          [c, d] = pts[j];
        if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) inn = !inn;
      }
      if (inn) this.set(x, y, ramp[typeof tone === 'function' ? tone(...this.back(x, y)) : tone]);
    });
  }
  dots(c, ...list) {
    for (const p of list) this.set(...this.at(p), c);
    return this;
  }
  // Something laid on top, with an edge of its own round it.
  on(f, edge) {
    const q = new Pic(this.w, this.h, this.turn, this.small);
    f(q);
    if (edge)
      this.each((x, y) => {
        if (!q.get(x, y) && (q.get(x, y + 1) || q.get(x + 1, y) || q.get(x - 1, y) || q.get(x, y - 1))) this.set(x, y, edge);
      });
    q.g.forEach((c, i) => {
      if (c) this.g[i] = c;
    });
    return this;
  }
}
const CREAM = ['#7a4a34', '#c98e62', '#f0c08c', '#ffe0b4', '#fff4dc'],
  INK = '#1c1420',
  WHITE = ['#4a5670', '#a4b2c6', '#dfe8ee', '#ffffff', '#ffffff'],
  GREY = ['#3a4560', '#6f8098', '#97a8ba', '#bccad4', '#dce6ea'],
  BILL = ['#7a3a10', '#d07a1c', '#f8a92c', '#ffcf58', '#fff0a8'],
  BLACK = ['#10121c', '#1e2230', '#343a4c', '#4c546a', '#7a849a'],
  HORN = ['#1a1420', '#2c2430', '#463c48', '#6a5e68', '#9c909a'],
  FACE = ['#8a7060', '#d8c0a8', '#f4e4d0', '#fff8ec', '#ffffff'],
  RED = ['#5c0f1c', '#b0202a', '#e2392f', '#ff6a48', '#ffa67c'],
  BLUE = ['#142a5c', '#2450a8', '#3478d4', '#5aa6ee', '#a6d8ff'],
  YEL = ['#7a4a10', '#d8941c', '#f8c436', '#ffe06a', '#fff4b4'],
  GREEN = ['#143c1e', '#2a7a34', '#46a83e', '#86d04c', '#ccf08a'];
const SHELLS = [
    ['#5a1020', '#a8242a', '#e0482e', '#ff7a45', '#ffb27a'],
    ['#5a2c0c', '#b0601c', '#ee9030', '#ffbe58', '#ffe4a0'],
    ['#14284c', '#2a5490', '#4488c8', '#7cc0ea', '#c4ecff'],
  ],
  // head and chest, wing, shoulder, tail
  COATS = [
    [RED, BLUE, YEL, BLUE],
    [BLUE, BLUE, YEL, YEL],
    [GREEN, GREEN, RED, BLUE],
  ];

// step: 0 standing, 1 and 2 walking. left, right: how high each claw is. eyes: 1 open, 0 shut
function crab(R, { step = 0, left = 0, right = 0, eyes = 1 }) {
  const p = new Pic(38, 28),
    c = 19,
    a = step === 1 ? 1 : -1;
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const l = (i % 2 ? a : -a) * (step ? 1 : 0),
        x = c + s * (7 + i * 1.6);
      p.on(
        (q) =>
          q.line(
            [
              [c + s * 6, 17 + i],
              [x + s * 4, 15.6 + i * 1.7 + (l > 0 ? -1 : 0)],
              [x + s * 5 + l, 22 + i * 0.8],
            ],
            [2.2, 2, 1],
            R,
            -0.12,
          ),
        R[0],
      );
    }
  for (const s of [-1, 1]) {
    const u = s > 0 ? right : left,
      X = c + s * 13,
      Y = 14 - u;
    p.on(
      (q) =>
        q.line(
          [
            [c + s * 8, 16],
            [c + s * 12, 16.4 - u * 0.5],
          ],
          2.6,
          R,
        ),
      R[0],
    );
    p.on((q) => {
      q.ell(X, Y - 1, 4.6, 4.4, R, 0, 0.05);
      for (const [x, y] of [
        [X, Y - 6],
        [X, Y - 5],
        [X, Y - 4],
        [X + s, Y - 5],
        [X, Y - 3],
      ])
        q.set(x, y, null); // the gap between the pincers
    }, R[0]);
  }
  p.on((q) => q.ell(c, 16, 9.6, 6.6, R, 0, 0.02), R[0]).on((q) => q.ell(c, 20, 6.6, 2.3, CREAM, 0, 0.1));
  for (const s of [-1, 1]) {
    const x = c + s * 3.6;
    p.on(
      (q) =>
        q.line(
          [
            [c + s * 3, 11],
            [c + s * 3.4, 8],
          ],
          2,
          R,
        ),
      R[0],
    ).on((q) => q.ell(x, 6.4, 2.7, eyes ? 2.9 : 0.9, FACE, 0, 0.3), R[0]);
    if (eyes) p.dots(INK, [x - 0.2, 6], [x - 0.2, 7], [x + 0.8, 6], [x + 0.8, 7]);
  }
  return p
    .dots(R[0], [c - 2, 17], [c - 1, 18], [c, 18], [c + 1, 18], [c + 2, 17])
    .dots(R[4], [c - 5, 13], [c - 4, 12], [c - 6, 14])
    .dots('#ff9c8a', [c - 6, 17], [c - 5, 17], [c + 6, 17], [c + 5, 17]);
}
// Dug in: a heap of sand with two eyes on top.
function buried(R) {
  const p = new Pic(26, 14),
    SAND = ['#a07c50', '#c29c68', '#dcba84', '#ecd09c', '#f8e4b8'];
  for (const s of [-1, 1]) {
    const x = 13 + s * 3.6;
    p.on((q) => q.ell(x, 5, 2.7, 2.9, FACE, 0, 0.3), R[0]).dots(INK, [x - 0.2, 5], [x - 0.2, 6], [x + 0.8, 5], [x + 0.8, 6]);
  }
  return p.on((q) => q.ell(13, 11.6, 10, 4, SAND, 0, 0.05));
}
function gull({ step = 0, peck = 0, eyes = 1 }) {
  const p = new Pic(30, 28),
    hx = 9 - peck * 3,
    hy = 8.6 + peck * 9;
  for (const [x, l] of [
    [13, step],
    [16.4, -step],
  ])
    p.line(
      [
        [x, 20],
        [x + l, 25.4],
      ],
      1.1,
      BILL,
    ).dots(BILL[2], [x + l - 1, 26], [x + l, 26], [x + l - 2, 26]);
  p.on(
    (q) =>
      q.poly(
        [
          [19, 14],
          [28, 12.6],
          [28, 15],
          [19, 19],
        ],
        BLACK,
        2,
      ),
    BLACK[0],
  )
    .on((q) => q.ell(15, 16, 7.4, 5.8, WHITE, 0.05, -0.05), WHITE[0])
    .on((q) => q.ell(17.6, 15.2, 6.6, 3.6, GREY, -0.06), GREY[0])
    .on(
      (q) =>
        q.line(
          [
            [11.4, 13.6],
            [hx + 0.6, hy + 1],
          ],
          [6.4, 5.6],
          WHITE,
        ),
      WHITE[0],
    )
    .on((q) => q.ell(hx, hy, 4.6, 4.4, WHITE, 0, 0.12), WHITE[0])
    .on(
      (q) =>
        q.line(
          [
            [hx - 4, hy + 1],
            [hx - 7.4, hy + 1.4],
          ],
          [2.6, 1.4],
          BILL,
        ),
      BILL[0],
    );
  return p
    .dots(
      INK,
      ...(eyes
        ? [
            [hx - 1, hy - 1],
            [hx - 1, hy],
          ]
        : [
            [hx - 1, hy],
            [hx - 2, hy],
          ]),
    )
    .dots('#ff8f7a', [hx + 0.6, hy + 1.4], [hx + 1.6, hy + 1.4]);
}
// f: -1 wings up, 1 wings down
function gullUp(turn, f) {
  const p = new Pic(56, 56, turn),
    c = 28,
    y = 30;
  for (const s of [-1, 1]) {
    const e = c + s * 11,
      ey = y - 5 + f * 4,
      t = c + s * (22 - Math.abs(f) * 2),
      ty = y - 3 + f * 9;
    p.on(
      (q) =>
        q.poly(
          [
            [c + s * 2, y - 3],
            [e, ey - 2.6],
            [t, ty - 0.8],
            [t - s * 2, ty + 1.8],
            [e + s, ey + 3.6],
            [c + s * 2.4, y + 3],
          ],
          GREY,
          (x) => (Math.abs(x - c) > 17.6 ? 0 : s < 0 ? 3 : 2),
        ),
      GREY[0],
    );
  }
  return p
    .on(
      (q) =>
        q.poly(
          [
            [c - 2.6, y + 4],
            [c + 2.6, y + 4],
            [c + 4, y + 9.4],
            [c - 4, y + 9.4],
          ],
          WHITE,
          2,
        ),
      WHITE[0],
    )
    .on((q) => q.ell(c, y + 1, 3.9, 6.9, WHITE), WHITE[0])
    .on((q) => q.ell(c, y - 6.7, 3.6, 3.5, WHITE, 0, 0.12), WHITE[0])
    .on(
      (q) =>
        q.line(
          [
            [c, y - 10],
            [c, y - 13],
          ],
          [2.6, 1.4],
          BILL,
        ),
      BILL[0],
    )
    .dots(INK, [c - 2, y - 7.4], [c + 2, y - 7.4]);
}
function parrot([A, B, C, T], { look = 0, bob = 0, small = 1, eyes = 1, open = 0 }) {
  const p = new Pic(Math.ceil(24 * small), Math.ceil(39 * small), null, small),
    y = 9 + bob,
    x = 10.4 + look;
  p.on(
    (q) =>
      q.line(
        [
          [14, 25],
          [17, 36],
        ],
        [4.6, 2],
        T,
      ),
    T[0],
  )
    .on(
      (q) =>
        q.line(
          [
            [13, 25],
            [14.6, 34],
          ],
          [3, 1.4],
          A,
        ),
      A[0],
    )
    .on((q) => q.ell(12, 19, 6, 8.4, A, -0.12), A[0])
    .on((q) => q.ell(15.4, 19.6, 3.6, 7.4, B, -0.2, -0.02), B[0])
    .on((q) => q.ell(14.8, 15.6, 3.2, 3, C, -0.2))
    .on((q) => q.ell(x, y, 5.8, 5.4, A, 0, 0.05), A[0])
    .on((q) => q.ell(x - 2.8, y + 0.4, 3, 2.9, FACE, 0, 0.2))
    .on((q) => {
      q.ell(x - 5.6, y + 1.6 - open, 2.6, 2.7, HORN, 0.3, 0.05);
      if (open) q.ell(x - 4.8, y + 4.4, 1.8, 1.3, HORN);
    }, HORN[0]);
  if (!eyes) p.dots(INK, [x - 2.4, y], [x - 1.4, y]);
  else if (small < 1) p.dots(INK, [x - 2, y - 0.6]);
  else p.dots(INK, [x - 2.4, y - 1], [x - 2.4, y], [x - 1.4, y - 1], [x - 1.4, y]).dots('#ffffff', [x - 2.4, y - 1]);
  return p.dots(HORN[2], [10, 28], [11, 28], [13, 28], [12, 29]);
}
function parrotUp([A, B, C, T], turn, f) {
  const p = new Pic(56, 56, turn),
    c = 28,
    y = 25,
    wing = (s, to, ramp, tone) => {
      const X = (k) => c + s * (2 + k * (20 - Math.abs(f) * 2)),
        up = (k) => y - 1 - Math.sin(k * 1.7) * 3 + f * k * k * 10,
        a = [],
        b = [];
      for (let i = 0; i <= 6; i++) {
        const k = (to * i) / 6;
        a.push([X(k), up(k) - 3.6 * (1 - k * 0.5)]);
        b.unshift([X(k) - s * k * 1.5, up(k) + 6.8 * (1 - k * 0.62)]);
      }
      return (q) => q.poly([...a, ...b], ramp, s < 0 ? tone + 1 : tone);
    };
  for (const s of [-1, 1])
    p.on((q) => {
      wing(s, 1, B, 2)(q);
      wing(s, 0.62, C, 2)(q);
      wing(s, 0.38, A, 2)(q);
    }, B[0]);
  return p
    .on(
      (q) =>
        q.line(
          [
            [c, y + 7.8],
            [c, y + 21],
          ],
          [5, 1.6],
          A,
        ),
      A[0],
    )
    .on((q) =>
      q.line(
        [
          [c - 1.7, y + 8],
          [c - 2, y + 15],
        ],
        [1.6, 1],
        T,
      ),
    )
    .on((q) =>
      q.line(
        [
          [c + 1.7, y + 8],
          [c + 2, y + 15],
        ],
        [1.6, 1],
        T,
      ),
    )
    .on((q) => q.ell(c, y + 2, 3.9, 7.3, A), A[0])
    .on((q) => q.ell(c, y - 6.7, 3.8, 3.8, A, 0, 0.08), A[0])
    .on((q) => q.ell(c, y - 10.4, 1.9, 2.1, HORN, 0, 0.1), HORN[0])
    .dots(FACE[3], [c - 2, y - 7.8], [c + 2, y - 7.8], [c - 3, y - 6.7], [c + 3, y - 6.7])
    .dots(INK, [c - 2.4, y - 6.7], [c + 2.4, y - 6.7]);
}

export const WAYS = 8,
  FLAPS = [-1, -0.2, 0.7];
// Every picture there is: name -> Pic. Only the ones this island needs.
export function drawBeasts({ crabs = true, parrots = true } = {}) {
  const all = {};
  if (crabs)
    SHELLS.forEach((R, i) => {
      const add = (k, o) => (all[`crab${i}${k}`] = crab(R, o));
      add('stand', {});
      add('blink', { eyes: 0 });
      add('walk1', { step: 1 });
      add('walk2', { step: 2 });
      add('wave1', { right: 5 });
      add('wave2', { right: 2 });
      add('guard1', { left: 5, right: 5 });
      add('guard2', { left: 3, right: 6 });
      add('carry1', { left: 6, right: 6, step: 1 });
      add('carry2', { left: 6, right: 6, step: 2 });
      all[`crab${i}dug`] = buried(R);
    });
  Object.assign(all, {
    gullstand: gull({}),
    gullblink: gull({ eyes: 0 }),
    gullwalk1: gull({ step: 1.4 }),
    gullwalk2: gull({ step: -1.4 }),
    gullpeck1: gull({ peck: 0.55 }),
    gullpeck2: gull({ peck: 1 }),
  });
  for (let w = 0; w < WAYS; w++) FLAPS.forEach((f, k) => (all[`gullfly${w}${k}`] = gullUp((w / WAYS) * Math.PI * 2, f)));
  if (parrots)
    COATS.forEach((C, i) => {
      all[`parrot${i}sit`] = parrot(C, {});
      all[`parrot${i}look`] = parrot(C, { look: 1.4 });
      all[`parrot${i}bob`] = parrot(C, { bob: 1.6 });
      all[`parrot${i}blink`] = parrot(C, { eyes: 0 });
      all[`parrot${i}say`] = parrot(C, { bob: -0.6, open: 1 });
      all[`parrot${i}small`] = parrot(C, { small: 0.6 });
      all[`parrot${i}smallbob`] = parrot(C, { small: 0.6, bob: 1.8 });
      for (let w = 0; w < WAYS; w++) FLAPS.forEach((f, k) => (all[`parrot${i}fly${w}${k}`] = parrotUp(C, (w / WAYS) * Math.PI * 2, f)));
    });
  return all;
}
