// Castle Isle's village, lived in: white walls, red tiled roofs with a small lion on each, a square with a well, market stalls and washing.
import { Shape, ball, tube, tones, M } from './life.js';
import { box } from './itemlook.js';
import { col } from './look.js';
import { noise } from './world.js';
import { lionDog } from './ruins.js';

const TAU = Math.PI * 2,
  WALL = tones('#d8caae', '#fff6e0', '#fffdf4'),
  CORAL = tones('#7c7468', '#aca28e', '#d6ccb4', '#f2ead2'),
  TIMBER = tones('#40281e', '#6e4630', '#a2704a'),
  // Clay from several firings: no two rows quite the same.
  FIRED = [
    tones('#7c2a1e', '#b8452c', '#e0704a', '#ffa878'),
    tones('#6e261e', '#a63e2a', '#cc6242', '#f29a6c'),
    tones('#8a3420', '#c65632', '#ea8252', '#ffbc88'),
    tones('#6a3430', '#97503e', '#b8745a', '#dca486'),
  ],
  TILE = FIRED[0],
  fired = (i, j) => {
    const q = noise(i * 0.9 + 3, j * 1.3 + i * 0.21);
    return FIRED[q > 0.7 ? 2 : q < 0.26 ? 3 : q < 0.42 ? 1 : 0];
  },
  PLASTER = tones('#c8bca4', '#f4ead2', '#fffcf0'),
  lit =
    (T, k = 0) =>
    (l, n, p) =>
      T(0.42 + k + n.y * 0.28 + n.z * 0.16 - n.x * 0.06 + (noise(p.x * 3 + p.y * 2, p.z * 3 + p.y * 3) - 0.5) * 0.12);
// Hipped roof of round tiles, row beside row, with white plaster along the ridges and curling corners.
function tiled(s, on, w, d, h, y) {
  const a = w / 2,
    b = d / 2,
    r = a - b * 0.88,
    side = { n: 0 },
    face = (n, from, to) => {
      side.n++;
      const id = side.n * 37;
      for (let i = 0; i <= n; i++) {
        const u = i / n,
          [x0, z0, x1, z1, t] = from(u);
        if (t < 0.06) continue;
        const lapped = Math.max(1, Math.round(t * h * 3.6)); // how many tiles long this row is
        s.add(
          tube(
            [
              [x0, 0.02, z0],
              ...Array.from({ length: 2 * lapped - 1 }, (_, q) => (q + 1) / (2 * lapped)).map((k) => [
                x0 + (x1 - x0) * k,
                h * t * (k * 0.84 + k * k * 0.16),
                z0 + (z1 - z0) * k,
              ]),
              [x1, h * t, z1],
            ],
            Array.from({ length: 2 * lapped + 1 }, (_, q) => (q % 2 ? 0.108 : 0.122)),
            6,
            0,
          ),
          on(0, y, 0),
          (l, n2) => {
            // Each tile laps over the one below it: light at its lip, and dark just under the next.
            const ring = Math.round((Math.hypot(l.x - x0, l.z - z0) / (Math.hypot(x1 - x0, z1 - z0) || 1)) * 2 * lapped);
            return fired(i + id, ring >> 1)(0.36 + n2.y * 0.34 + n2.z * 0.14 - n2.x * 0.08 + (ring % 2 ? 0.08 : -0.12));
          },
        );
        s.add(ball(7, 5), on(x0, y + 0.02, z0).multiply(M(0, 0, 0, 0, 0, 0, 0.12)), (l, n2) =>
          Math.hypot(l.x, l.y) < 0.55 && n2.z > 0.5 ? TILE(0.2) : fired(i + id, 3)(0.6 + n2.z * 0.3),
        );
      }
    };
  for (const e of [1, -1]) {
    face(
      Math.round(w / 0.24),
      (u) => {
        const x = -a + u * w,
          k = Math.min(1, (a - Math.abs(x)) / (a - r));
        return [x, e * b, Math.abs(x) > r ? x : x, e * b * (1 - k), k];
      },
      [0, 1],
    );
    face(
      Math.round(d / 0.24),
      (u) => {
        const z = -b + u * d,
          k = Math.min(1, (b - Math.abs(z)) / b);
        return [e * a, z, e * (a - (a - r) * k), z, k];
      },
      [1, 0],
    );
    for (const f of [1, -1]) {
      s.add(
        tube(
          [
            [e * a * 1.03, 0.14, f * b * 1.03],
            [e * (a * 0.6 + r * 0.4), h * 0.4 + 0.08, f * b * 0.6],
            [e * r, h + 0.08, 0],
          ],
          [0.13, 0.12, 0.13],
          7,
        ),
        on(0, y, 0),
        lit(PLASTER, 0.1),
      );
    }
  }
  s.add(
    tube(
      [
        [-r - 0.12, h + 0.12, 0],
        [r + 0.12, h + 0.12, 0],
      ],
      [0.17, 0.17],
      8,
    ),
    on(0, y, 0),
    lit(PLASTER, 0.12),
  );
}
// warm: the windows and lanterns go in here, to be lit when somebody lives there.
export function house(s, on, warm, { w = 5, d = 3.7, high = 1.75 } = {}) {
  s.add(box(w + 0.7, 0.5, d + 0.7), on(0, 0.2, 0), lit(CORAL));
  s.add(box(1.7, 0.2, 0.6), on(0, 0.02, d / 2 + 0.62), lit(CORAL, 0.1));
  s.add(box(w, high, d), on(0, 0.45 + high / 2, 0), lit(WALL));
  for (const x of [-w / 2, -w / 6 - 0.05, w / 6 + 0.05, w / 2])
    for (const z of [-d / 2, d / 2]) s.add(box(0.17, high, 0.17), on(x, 0.45 + high / 2, z), lit(TIMBER));
  for (const z of [-d / 2 - 0.01, d / 2 + 0.01]) for (const y of [0.52, 0.45 + high]) s.add(box(w, 0.13, 0.15), on(0, y, z), lit(TIMBER));
  // Front: an open doorway with a curtain, and two paper windows with warm light behind them.
  s.add(box(1.36, 1.36, 0.08), on(0, 1.14, d / 2 + 0.03), () => col('#3a2620'));
  for (let i = 0; i < 3; i++)
    s.add(box(0.42, 0.62, 0.05), on(-0.45 + i * 0.45, 1.56, d / 2 + 0.13), (l, n) =>
      tones('#1f4a80', '#3c7cc0', '#8cc0ec')(0.5 + n.z * 0.2 + l.y * 0.5),
    );
  s.add(ball(9, 6), on(0, 1.58, d / 2 + 0.17).multiply(M(0, 0, 0, 0, 0, 0, 0.17, 0.17, 0.02)), () => col('#fff6dc').multiplyScalar(1.6));
  for (const e of [1, -1]) {
    const x = e * (w / 3 + 0.03);
    warm.add(box(1.0, 0.86, 0.06), on(x, 1.3, d / 2 + 0.03), () => col('#ffc45c'));
    for (const q of [-0.25, 0, 0.25]) s.add(box(0.05, 0.86, 0.05), on(x + q, 1.3, d / 2 + 0.08), lit(TIMBER));
    s.add(box(1.0, 0.05, 0.05), on(x, 1.3, d / 2 + 0.08), lit(TIMBER));
    warm.add(box(0.06, 0.8, 0.9), on(e * (w / 2 + 0.03), 1.32, 0), () => col('#ffc45c'));
    for (const q of [-0.22, 0.22]) s.add(box(0.05, 0.8, 0.05), on(e * (w / 2 + 0.08), 1.32, q), lit(TIMBER));
  }
  for (const e of [1, -1]) {
    warm.add(ball(9, 7), on(e * 0.95, 1.5, d / 2 + 0.42).multiply(M(0, 0, 0, 0, 0, 0, 0.17, 0.21, 0.17)), () => col('#ff7a4a'));
    s.add(
      tube(
        [
          [0, 0, 0],
          [0, 0.3, 0],
        ],
        [0.015, 0.015],
        4,
      ),
      on(e * 0.95, 1.7, d / 2 + 0.42),
      lit(TIMBER),
    );
  }
  tiled(s, on, w + 1, d + 0.7, 1.45, 0.45 + high + 0.06);
  lionDog(s, on(w * 0.12, 0.45 + high + 1.62, 0.1).multiply(M(0, 0, 0, 0, 0.2, 0, 0.42)), true);
}
export function stall(s, on, stripe, goods, wares = s) {
  for (const x of [-1.1, 1.1])
    for (const z of [-0.6, 0.6])
      s.add(
        tube(
          [
            [x, 0, z],
            [x, z > 0 ? 1.75 : 2.1, z],
          ],
          [0.06, 0.055],
          6,
        ),
        on(0, 0, 0),
        lit(TIMBER),
      );
  s.add(box(2.4, 0.12, 1.2), on(0, 0.78, 0.05), lit(TIMBER, 0.2)).add(box(2.3, 0.6, 0.08), on(0, 0.42, 0.6), lit(TIMBER, 0.05));
  const A = tones(...stripe),
    W = tones('#cfc6b4', '#fbf4e0', '#ffffff');
  for (let i = 0; i < 8; i++) {
    const x = -1.23 + i * 0.35;
    s.add(box(0.35, 0.06, 1.75), on(x, 1.98, 0.08, 0.24), (l, n) => (i % 2 ? W : A)(0.5 + n.y * 0.3));
    s.add(ball(8, 5), on(x, 1.74, 0.93).multiply(M(0, 0, 0, 0, 0, 0, 0.175, 0.14, 0.05)), (l, n) => (i % 2 ? W : A)(0.45 + n.z * 0.2));
  }
  goods.forEach((g, i) => {
    const G = tones(...g),
      x = -0.88 + i * 0.59;
    wares.add(
      tube(
        [
          [0, 0, 0],
          [0, 0.13, 0],
        ],
        [0.23, 0.27],
        10,
        0,
      ),
      on(x, 0.84, 0.15),
      lit(tones('#7a5a2c', '#c09a54', '#ecd08c')),
    );
    for (let q = 0; q < 6; q++)
      wares.add(
        ball(7, 5),
        on(x + Math.cos(q * 1.26) * 0.12 * (q < 5), 1.02 + (q === 5 ? 0.09 : 0), 0.15 + Math.sin(q * 1.26) * 0.12 * (q < 5)).multiply(
          M(0, 0, 0, 0, 0, 0, 0.105),
        ),
        (l, n) => G(0.4 + n.y * 0.5),
      );
  });
}
export function well(s, on) {
  for (let i = 0; i < 12; i++)
    for (const y of [0.16, 0.44]) {
      const a = ((i + (y > 0.3) * 0.5) / 12) * TAU;
      s.add(ball(8, 6), on(Math.cos(a) * 0.78, y, Math.sin(a) * 0.78, 0, -a).multiply(M(0, 0, 0, 0, 0, 0, 0.17, 0.16, 0.23)), lit(CORAL));
    }
  s.add(ball(14, 4), on(0, 0.34, 0).multiply(M(0, 0, 0, 0, 0, 0, 0.7, 0.03, 0.7)), () => col('#2a7c90'));
  for (const e of [1, -1])
    s.add(
      tube(
        [
          [e * 0.86, 0, 0],
          [e * 0.86, 1.9, 0],
        ],
        [0.08, 0.075],
        7,
      ),
      on(0, 0, 0),
      lit(TIMBER),
    );
  s.add(
    tube(
      [
        [-1, 1.5, 0],
        [1, 1.5, 0],
      ],
      [0.06, 0.06],
      6,
    ),
    on(0, 0, 0),
    lit(TIMBER),
  ).add(
    tube(
      [
        [0.1, 1.5, 0],
        [0.1, 0.95, 0],
      ],
      [0.02, 0.02],
      4,
    ),
    on(0, 0, 0),
    () => col('#e8d6a4'),
  );
  s.add(
    tube(
      [
        [0, 0, 0],
        [0, 0.26, 0],
      ],
      [0.13, 0.16],
      9,
      0,
    ),
    on(0.1, 0.7, 0),
    lit(TIMBER, 0.2),
  );
  tiled(s, (x, y, z) => on(x, y, z), 2.5, 1.7, 0.6, 1.92);
}
export function washing(s, from, to) {
  const n = 14,
    at = (t) => [from[0] + (to[0] - from[0]) * t, from[1] - Math.sin(t * Math.PI) * 0.22, from[2] + (to[2] - from[2]) * t],
    a = Math.atan2(to[0] - from[0], to[2] - from[2]) - Math.PI / 2;
  for (const p of [from, to])
    s.add(
      tube(
        [
          [0, -p[1] + p[3], 0],
          [0, 0.1, 0],
        ],
        [0.07, 0.06],
        6,
      ),
      M(p[0], p[1], p[2]),
      lit(TIMBER),
    );
  s.add(
    tube(
      Array.from({ length: n + 1 }, (_, i) => at(i / n)),
      Array(n + 1).fill(0.018),
      4,
    ),
    M(0, 0, 0),
    () => col('#f2e6c4'),
  );
  // Where each piece of washing hangs.
  return Array.from({ length: 5 }, (_, i) => ({ at: at((i + 0.7) / 5.4), turn: a }));
}
export function wall(s, x0, z0, x1, z1, H) {
  const l = Math.hypot(x1 - x0, z1 - z0),
    n = Math.round(l / 0.42);
  for (let i = 0; i <= n; i++)
    for (let y = 0; y < 3; y++) {
      const t = (i + (y % 2) * 0.5) / n;
      if (t > 1) continue;
      const x = x0 + (x1 - x0) * t,
        z = z0 + (z1 - z0) * t,
        q = noise(i * 1.7 + y * 5, x);
      s.add(ball(7, 5), M(x, H(x, z) + 0.12 + y * 0.24, z, 0, q * 6, 0, 0.27 + q * 0.05, 0.17, 0.23), lit(CORAL, (q - 0.5) * 0.3));
    }
}
export function square(s, x, z, R, H) {
  // Flat paving stones that fit together loosely.
  for (let i = 0; i < 190; i++) {
    const a = i * 2.39996,
      d = Math.sqrt((i + 0.5) / 190) * R,
      X = x + Math.cos(a) * d,
      Z = z + Math.sin(a) * d,
      q = noise(i * 3.1, 4);
    s.add(ball(8, 4), M(X, H(X, Z) + 0.015, Z, 0, q * 6, 0, 0.34 + q * 0.12, 0.055, 0.3 + q * 0.1), lit(CORAL, 0.02 + (q - 0.5) * 0.35));
  }
}

// ---- Small things that make it look lived in ----
const CLAY = [
    tones('#5a2c20', '#a0583c', '#d08a60', '#f0bc90'),
    tones('#3c3a44', '#6a6874', '#9a98a0', '#ccc8c8'),
    tones('#1c3a5c', '#2f6a9c', '#64a4cc', '#c0e4f0'),
  ],
  LEAF = tones('#1f4a26', '#3a7a34', '#78b048', '#c4dc78'),
  STRAW = tones('#8a6a34', '#c8a254', '#ecd48c');
const round =
  (T, k = 0) =>
  (l, n) =>
    T(0.42 + k + n.y * 0.3 + n.z * 0.2 - n.x * 0.12);
export function pot(s, on, { size = 1, clay = 0, bloom = ['#c8204c', '#ff6a80', '#ffd0c8'], seed = 0 } = {}) {
  const T = CLAY[clay];
  s.add(
    tube(
      [
        [0, 0, 0],
        [0, 0.14, 0],
        [0, 0.3, 0],
        [0, 0.38, 0],
      ],
      [0.15, 0.22, 0.2, 0.24].map((v) => v * size),
      10,
      0,
    ),
    on(0, 0, 0),
    round(T),
  );
  s.add(ball(10, 4), on(0, 0.36, 0).multiply(M(0, 0, 0, 0, 0, 0, 0.21 * size, 0.04, 0.21 * size)), () => col('#4a3428'));
  const B = tones(...bloom);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + seed,
      d = 0.09 + (i % 3) * 0.07,
      y = 0.52 + ((i * 7) % 5) * 0.07;
    s.add(
      ball(7, 5),
      on(Math.cos(a) * d * size * 1.5, y * size, Math.sin(a) * d * size * 1.5).multiply(
        M(0, 0, 0, 0, a, 0.5, 0.17 * size, 0.07 * size, 0.1 * size),
      ),
      round(LEAF, (i % 3) * 0.06),
    );
    if (i % 2)
      s.add(
        ball(7, 5),
        on(Math.cos(a) * d * size * 1.8, (y + 0.12) * size, Math.sin(a) * d * size * 1.8).multiply(M(0, 0, 0, 0, 0, 0, 0.085 * size)),
        round(B, 0.05),
      );
  }
}
// A big water jar with a wooden lid.
export function jar(s, on, size = 1, clay = 1) {
  s.add(
    tube(
      [
        [0, 0, 0],
        [0, 0.2, 0],
        [0, 0.5, 0],
        [0, 0.72, 0],
        [0, 0.8, 0],
      ],
      [0.2, 0.33, 0.35, 0.22, 0.25].map((v) => v * size),
      12,
      0,
    ),
    on(0, 0, 0),
    (l, n) => CLAY[clay](0.42 + n.y * 0.26 + n.z * 0.2 - n.x * 0.12 + (Math.abs(l.y - 0.5) < 0.05 ? 0.2 : 0)),
  );
  s.add(
    tube(
      [
        [0, 0.8, 0],
        [0, 0.86, 0],
      ],
      [0.27 * size, 0.27 * size],
      12,
      0,
    ),
    on(0, 0, 0),
    lit(TIMBER, 0.2),
  ).add(ball(6, 4), on(0, 0.9, 0).multiply(M(0, 0, 0, 0, 0, 0, 0.06)), lit(TIMBER, 0.1));
}
export function basket(s, on, fruit) {
  s.add(
    tube(
      [
        [0, 0, 0],
        [0, 0.26, 0],
      ],
      [0.24, 0.32],
      11,
      0,
    ),
    on(0, 0, 0),
    (l, n) => STRAW(0.4 + n.y * 0.3 + n.z * 0.15 + ((Math.floor(l.y * 16) + Math.floor(Math.atan2(l.z, l.x) * 5)) % 2) * 0.12),
  );
  const F = tones(...fruit);
  for (let q = 0; q < 8; q++)
    s.add(
      ball(7, 5),
      on(Math.cos(q * 0.9) * 0.17 * (q < 7), 0.29 + (q === 7 ? 0.1 : 0), Math.sin(q * 0.9) * 0.17 * (q < 7)).multiply(
        M(0, 0, 0, 0, 0, 0, 0.11),
      ),
      round(F),
    );
}
export function crate(s, on, size = 1) {
  s.add(box(0.62 * size, 0.46 * size, 0.5 * size), on(0, 0.23 * size, 0), lit(TIMBER, 0.12));
  for (const y of [0.08, 0.38])
    for (const z of [-0.26, 0.26]) s.add(box(0.66 * size, 0.08 * size, 0.04), on(0, y * size, z * size), lit(TIMBER, 0.28));
  for (const x of [-0.3, 0.3]) s.add(box(0.06, 0.48 * size, 0.54 * size), on(x * size, 0.24 * size, 0), lit(TIMBER, 0.24));
}
export function bench(s, on) {
  s.add(box(1.5, 0.09, 0.42), on(0, 0.42, 0), lit(TIMBER, 0.24));
  for (const x of [-0.58, 0.58]) s.add(box(0.12, 0.4, 0.36), on(x, 0.2, 0), lit(TIMBER));
}
export function logs(s, on) {
  const T = tones('#5a3a26', '#93643f', '#c8976a', '#f0d0a0');
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 5 - row; i++)
      s.add(
        tube(
          [
            [-0.42, 0, 0],
            [0.42, 0, 0],
          ],
          [0.11, 0.11],
          7,
          0,
        ),
        on(0, 0.11 + row * 0.19, (i - (4 - row) / 2) * 0.22),
        (l, n) => T(Math.abs(n.x) > 0.7 ? 0.9 : 0.3 + n.y * 0.3 + n.z * 0.1),
      );
}
// Fish drying in the sun.
export function rack(s, on) {
  for (const x of [-0.95, 0.95])
    for (const e of [-1, 1])
      s.add(
        tube(
          [
            [x, 0, e * 0.35],
            [x, 1.35, 0],
          ],
          [0.045, 0.04],
          5,
        ),
        on(0, 0, 0),
        lit(TIMBER, 0.1),
      );
  s.add(
    tube(
      [
        [-1.05, 1.3, 0],
        [1.05, 1.3, 0],
      ],
      [0.035, 0.035],
      5,
    ),
    on(0, 0, 0),
    lit(TIMBER, 0.2),
  );
  const F = tones('#4c6478', '#8aa8b4', '#d8e8e4', '#ffffff');
  for (let i = 0; i < 6; i++) {
    const at = on(-0.78 + i * 0.31, 1.02, 0);
    s.add(ball(8, 6), at.clone().multiply(M(0, 0, 0, 0, 0, 0, 0.085, 0.21, 0.045)), (l, n) => F(0.4 + n.z * 0.3 + n.y * 0.2));
    s.add(ball(5, 4), at.clone().multiply(M(0, -0.23, 0, 0, 0, 0, 0.1, 0.05, 0.02)), (l, n) => F(0.35 + n.z * 0.3));
  }
}
// The stone a lion sits on: two steps, and a carved wave on every side.
export function plinth(s, on, h) {
  const rock =
    (k = 0) =>
    (l, n, p) =>
      CORAL(0.4 + k + n.y * 0.26 + n.z * 0.18 - n.x * 0.06 + (noise(p.x * 2.4, p.z * 2.4 + p.y * 3) - 0.5) * 0.2);
  s.add(box(2.36, h * 0.36, 2.5), on(0, h * 0.18, 0), rock(-0.04))
    .add(box(1.94, h * 0.5, 2.1), on(0, h * 0.58, 0), rock(-0.02))
    .add(box(2.14, h * 0.2, 2.3), on(0, h * 0.9, 0), rock(0.08));
  const GOLD = tones('#6a6254', '#a49a84', '#e0d6bc');
  for (const [turn, d] of [
    [0, 1.07],
    [Math.PI / 2, 0.99],
    [Math.PI, 1.07],
    [-Math.PI / 2, 0.99],
  ])
    for (let i = -2; i <= 2; i++)
      s.add(
        tube(
          Array.from({ length: 9 }, (_, k) => {
            const a = (k / 8) * 4.6,
              r = 0.03 + k * 0.0085;
            return [i * 0.36 + Math.cos(a) * r, h * 0.56 + Math.sin(a) * r, 0];
          }),
          Array(9).fill(0.022),
          4,
        ),
        on(0, 0, 0, 0, turn).multiply(M(0, 0, d)),
        round(GOLD, 0.1),
      );
}
// Cloth that hangs from its top edge, a shape of its own so that it can swing.
export function cloth(kind, hues) {
  const T = tones(...hues),
    s = new Shape(),
    c = (l, n) => T(0.55 + l.y * 0.35 + n.z * 0.14 + Math.sin(l.x * 13) * 0.07);
  if (kind === 'shirt') {
    s.add(box(0.5, 0.62, 0.05), M(0, -0.34, 0), c);
    for (const e of [-1, 1]) s.add(box(0.27, 0.22, 0.05), M(e * 0.35, -0.16, 0, 0, 0, e * -0.35), c);
  } else {
    s.add(box(0.72, 0.84, 0.04), M(0, -0.44, 0), c);
    for (const y of [-0.2, -0.68]) s.add(box(0.73, 0.06, 0.05), M(0, y, 0), () => T(1));
  }
  return s;
}
