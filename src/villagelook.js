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
  TILE = tones('#7c2a1e', '#b8452c', '#e0704a', '#ffa878'),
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
    face = (n, from, to, flip) => {
      for (let i = 0; i <= n; i++) {
        const u = i / n,
          [x0, z0, x1, z1, t] = from(u);
        if (t < 0.06) continue;
        s.add(
          tube(
            [
              [x0, 0.02, z0],
              [(x0 + x1) / 2, h * t * 0.46, (z0 + z1) / 2],
              [x1, h * t, z1],
            ],
            [0.115, 0.11, 0.1],
            6,
            0,
          ),
          on(0, y, 0),
          (l, n2) =>
            TILE(0.36 + n2.y * 0.36 + n2.z * 0.14 - n2.x * 0.08 + (Math.sin(Math.hypot(l.x * to[0], l.z * to[1]) * 11) > 0.55 ? -0.13 : 0)),
        );
        s.add(ball(7, 5), on(x0, y + 0.02, z0).multiply(M(0, 0, 0, 0, 0, 0, 0.12)), (l, n2) => TILE(0.62 + n2.z * 0.3));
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
  [
    ['#a8242a', '#f06048'],
    ['#d8a01c', '#ffe06a'],
    ['#2450a8', '#7cb8f0'],
    ['#cfc6b4', '#ffffff'],
    ['#2f7a4a', '#8cd48c'],
  ].forEach((c, i) => {
    const p = at((i + 0.7) / 5.4),
      T = tones(...c);
    s.add(box(0.5, 0.62 + (i % 2) * 0.14, 0.04), M(p[0], p[1] - 0.36 - (i % 2) * 0.07, p[2], 0.05, a, (i % 2) * 0.05), (l, n2) =>
      T(0.6 + l.y * 0.5 + n2.z * 0.1),
    );
  });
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
