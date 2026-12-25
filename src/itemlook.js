// Draws the things you can pick up, the way they fly into the backpack, and their little pictures for the screen.
import * as THREE from 'three';
import { material, col } from './look.js';
import { finds, loose, ITEMS, KINDS, here as isHere } from './items.js';
import { Shape, ball, tube, lens, crystal, M, V, tones } from './life.js';
import { gradient, height, CHESTS, chestY } from './world.js';
import { FIRE } from './craft.js';

const TAU = Math.PI * 2,
  UP = new THREE.Vector3(0, 1, 0);
const WOOD = tones('#5a3b28', '#9a6a44', '#cf9f66'),
  grain = (l, n) => WOOD(0.45 + n.y * 0.35),
  COPPER = tones('#8f4a28', '#e08a4c', '#ffd2a0'),
  IRON = tones('#4a5468', '#8b98ac', '#e2ebf0'),
  FLINT = tones('#4f5463', '#8d8f98', '#cfcdc2'),
  CORD = col('#e2604a'),
  Z = Math.PI / 2;
export function box(w, h, d) {
  const pos = [],
    nor = [],
    idx = [];
  for (const [n, u, v] of [
    [
      [1, 0, 0],
      [0, 0, -1],
      [0, 1, 0],
    ],
    [
      [-1, 0, 0],
      [0, 0, 1],
      [0, 1, 0],
    ],
    [
      [0, 1, 0],
      [1, 0, 0],
      [0, 0, -1],
    ],
    [
      [0, -1, 0],
      [1, 0, 0],
      [0, 0, 1],
    ],
    [
      [0, 0, 1],
      [1, 0, 0],
      [0, 1, 0],
    ],
    [
      [0, 0, -1],
      [-1, 0, 0],
      [0, 1, 0],
    ],
  ]) {
    const b = pos.length / 3;
    for (const [a, c] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      pos.push(((n[0] + u[0] * a + v[0] * c) * w) / 2, ((n[1] + u[1] * a + v[1] * c) * h) / 2, ((n[2] + u[2] * a + v[2] * c) * d) / 2);
      nor.push(...n);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  return { pos, nor, idx };
}
const handle = (s, top = 0.42, bottom = -0.42, r = 0.032) =>
    s.add(
      tube(
        [
          [0, bottom, 0],
          [0.012, 0, 0],
          [0, top, 0],
        ],
        [r * 1.1, r, r],
        7,
      ),
      M(),
      grain,
    ),
  shade = (T) => (l, n) => T(0.4 + n.y * 0.25 + n.z * 0.3);
const axe = (T) => {
  const s = handle(new Shape());
  s.add(
    lens(
      [
        [-0.07, -0.07],
        [0.1, -0.09],
        [0.3, -0.2],
        [0.35, 0],
        [0.3, 0.17],
        [0.1, 0.08],
        [-0.07, 0.07],
      ],
      0.055,
    ),
    M(0, 0.32, 0, -Z),
    shade(T),
  );
  return s.add(ball(8, 5), M(0, 0.32, 0, 0, 0, 0, 0.062, 0.1, 0.07), CORD);
};
const pick = (T) =>
  handle(new Shape())
    .add(
      tube(
        [
          [-0.36, 0.2, 0],
          [-0.17, 0.36, 0],
          [0, 0.4, 0],
          [0.17, 0.36, 0],
          [0.36, 0.2, 0],
        ],
        [0.012, 0.05, 0.064, 0.05, 0.012],
        7,
      ),
      M(),
      shade(T),
    )
    .add(ball(8, 5), M(0, 0.37, 0, 0, 0, 0, 0.066, 0.075, 0.075), CORD);
const bar = (T) => new Shape().add(box(0.5, 0.1, 0.24), M(0, 0.05, 0), shade(T)).add(box(0.4, 0.1, 0.16), M(0, 0.14, 0), shade(T));
const ore = (T) => {
  const s = new Shape(),
    G = tones('#4d5162', '#7f8494', '#b2b4b6'),
    g = (l, n) => G(0.35 + n.y * 0.5);
  s.add(ball(8, 6), M(0, 0.14, 0, 0, 0.4, 0.1, 0.24, 0.17, 0.2), g);
  for (const [x, y, z, r] of [
    [0.14, 0.22, 0.08, 0.075],
    [-0.1, 0.25, 0.09, 0.08],
    [0.02, 0.29, -0.05, 0.07],
    [0.04, 0.13, 0.19, 0.075],
    [-0.2, 0.12, 0.06, 0.06],
  ])
    s.add(ball(7, 5), M(x, y, z, 0, 0, 0, r, r * 0.8, r), (l, n) => T(0.5 + n.y * 0.4));
  return s;
};
const swimmer = (back, belly, fin, fat = 1) => {
  const s = new Shape(),
    B = tones(...back);
  s.add(ball(12, 8), M(0, 0.17, 0, 0, 0, 0, 0.3, 0.13 * fat, 0.075), (l, n) => (l.y < -0.25 ? col(belly) : B(0.5 + n.y * 0.4 + l.x * 0.1)))
    .add(
      lens(
        [
          [0, -0.03],
          [-0.17, -0.15],
          [-0.12, 0],
          [-0.17, 0.15],
          [0, 0.03],
        ],
        0.02,
      ),
      M(-0.26, 0.17, 0, -Z),
      col(fin),
    )
    .add(
      lens(
        [
          [-0.1, 0],
          [0.02, 0.1],
          [0.1, 0],
        ],
        0.02,
      ),
      M(0, 0.17 + 0.11 * fat, 0, -Z),
      col(fin),
    );
  for (const e of [-1, 1])
    s.add(ball(6, 5), M(0.19, 0.2, e * 0.055, 0, 0, 0, 0.034, 0.034, 0.02), col('#fff6e0')).add(
      ball(5, 4),
      M(0.2, 0.2, e * 0.072, 0, 0, 0, 0.017, 0.02, 0.01),
      col('#241d2b'),
    );
  return s;
};
const bowl = (inside, bits) => {
  const s = new Shape(),
    B = tones('#4a2f22', '#8a5a38', '#b98a58');
  s.add(ball(12, 7), M(0, 0.15, 0, 0, 0, 0, 0.27, 0.16, 0.27), (l, n) => B(0.35 + n.y * 0.3 + Math.max(0, n.z) * 0.3)).add(
    ball(12, 4),
    M(0, 0.24, 0, 0, 0, 0, 0.235, 0.06, 0.235),
    col(inside),
  );
  bits.forEach(([x, z, c, r = 0.075]) =>
    s.add(ball(7, 5), M(x, 0.3, z, 0, 0, 0, r, r * 0.8, r), (l, n) => col(c).multiplyScalar(0.82 + n.y * 0.2)),
  );
  return s;
};
const charm = (hex, lit) => {
  const s = new Shape(),
    K = tones(...hex),
    loop = Array.from({ length: 13 }, (_, k) => [Math.cos((k / 12) * TAU) * 0.2, 0.36 + Math.sin((k / 12) * TAU) * 0.17, 0]);
  s.add(
    tube(
      loop,
      loop.map(() => 0.018),
      5,
    ),
    M(),
    col('#8a5230'),
  ).add(ball(12, 9), M(0, 0.13, 0, 0, 0, 0, 0.15, 0.17, 0.09), (l, n) => K(0.4 + n.y * 0.3 + n.z * 0.3));
  return s.add(ball(8, 6), M(0, 0.13, 0.08, 0, 0, 0, 0.055, 0.07, 0.03), col(lit));
};
const OBS = tones('#14101c', '#4c4264', '#d8caf4');
export const shapes = {
  shell() {
    const s = new Shape(),
      T = tones('#e58f86', '#f8cdb4', '#fff1dc');
    for (let k = -3; k <= 3; k++)
      s.add(ball(8, 5), M(k * 0.055, 0.15 - Math.abs(k) * 0.008, 0, 0, 0, -k * 0.24, 0.045, 0.17 - Math.abs(k) * 0.014, 0.05), (l, n) =>
        T(0.35 + l.y * 0.35 + n.z * 0.3 + (k % 2 ? 0.12 : 0)),
      );
    return s.add(ball(7, 5), M(0, 0.02, 0, 0, 0, 0, 0.09, 0.04, 0.05), (l, n) => T(0.3 + n.y * 0.3));
  },
  pearl() {
    const s = new Shape(),
      G = tones('#7d8aa8', '#a9b4c4', '#dfe4e6');
    s.add(ball(12, 5), M(0, 0.05, 0, 0, 0, 0, 0.25, 0.07, 0.2), (l, n) => G(0.25 + n.y * 0.4)).add(
      ball(12, 5),
      M(0, 0.22, -0.14, -1.05, 0, 0, 0.25, 0.06, 0.2),
      (l, n) => G(0.4 + n.z * 0.3),
    );
    return s.add(ball(10, 8), M(0, 0.14, 0.03, 0, 0, 0, 0.085, 0.085, 0.085), (l, n) =>
      tones('#e8d8e8', '#fff6fa', '#ffffff')(0.4 + n.y * 0.5),
    );
  },
  seagrass() {
    const s = new Shape(),
      G = tones('#1f8a5a', '#5fd07a', '#d0ffa0');
    for (let k = 0; k < 11; k++) {
      const a = k * 2.4,
        o = 0.05 + (k % 3) * 0.05,
        h = 0.42 + (k % 4) * 0.09;
      s.add(
        tube(
          [
            [Math.cos(a) * o, 0, Math.sin(a) * o],
            [Math.cos(a) * o * 1.6 + 0.05, h * 0.5, Math.sin(a) * o * 1.6],
            [Math.cos(a) * o * 1.5 - 0.04, h, Math.sin(a) * o * 1.7],
          ],
          [0.036, 0.042, 0.014],
          5,
        ),
        M(),
        (l) => G(l.y * 1.7),
      );
    }
    return s;
  },
  mushroom() {
    const s = new Shape(),
      K = tones('#2f9c9c', '#7deccb', '#e0fff0');
    for (const [x, z, h, r] of [
      [0, 0, 0.27, 0.16],
      [0.17, 0.07, 0.17, 0.1],
      [-0.15, 0.09, 0.14, 0.09],
    ])
      s.add(
        tube(
          [
            [x, 0, z],
            [x, h, z],
          ],
          [0.045, 0.035],
          6,
        ),
        M(),
        col('#f0e8d8'),
      ).add(ball(10, 6), M(x, h, z, 0, 0, 0, r, r * 0.62, r), (l, n) => K(0.35 + n.y * 0.4));
    return s;
  },
  pepper() {
    const s = new Shape(),
      R = tones('#8f1f1c', '#e0382a', '#ff8a5a');
    for (const [x, a] of [
      [-0.1, 0.35],
      [0.08, -0.15],
      [0.2, -0.6],
    ])
      s.add(
        tube(
          [
            [0, 0.36, 0],
            [0.01, 0.2, 0],
            [0.05, 0.03, 0.02],
          ],
          [0.05, 0.062, 0.008],
          7,
        ),
        M(x, 0, x * 0.4, 0, 0, a),
        (l, n) => R(0.4 + n.y * 0.3 + n.z * 0.25),
      ).add(
        tube(
          [
            [0, 0.36, 0],
            [-0.02, 0.45, 0],
          ],
          [0.022, 0.014],
          5,
        ),
        M(x, 0, x * 0.4, 0, 0, a),
        col('#5a983e'),
      );
    return s;
  },
  yam() {
    const s = new Shape(),
      P = tones('#4a2450', '#8a4a94', '#c890d0');
    s.add(ball(11, 8), M(0, 0.14, 0, 0, 0.3, 0.12, 0.3, 0.13, 0.14), (l, n) => P(0.35 + n.y * 0.35 + Math.sin(l.x * 13) * 0.06));
    return s.add(ball(8, 5), M(0.28, 0.17, -0.08, 0, 0.3, 0, 0.02, 0.08, 0.09), col('#d9a0ff'));
  },
  pineapple() {
    const s = new Shape(),
      Y = tones('#a8641e', '#f0a830', '#ffe070'),
      G = tones('#2f6b3a', '#6fae42', '#b9dc5a');
    s.add(ball(12, 10), M(0, 0.22, 0, 0, 0, 0, 0.17, 0.23, 0.17), (l, n) =>
      Y(0.42 + n.y * 0.25 + Math.sin(Math.atan2(l.z, l.x) * 7 + l.y * 9) * 0.13 + Math.sin(Math.atan2(l.z, l.x) * 7 - l.y * 9) * 0.13),
    );
    for (let k = 0; k < 9; k++) {
      const a = k * 2.4,
        o = 0.05 + k * 0.014;
      s.add(
        tube(
          [
            [0, 0.42, 0],
            [Math.cos(a) * o, 0.58, Math.sin(a) * o],
            [Math.cos(a) * o * 2.3, 0.72 - k * 0.012, Math.sin(a) * o * 2.3],
          ],
          [0.035, 0.034, 0.008],
          5,
        ),
        M(),
        (l) => G(l.y * 1.6 - 0.4),
      );
    }
    return s;
  },
  obsidian() {
    const s = new Shape();
    for (const [x, z, h, t, a] of [
      [0, 0, 0.4, 0.15, 0],
      [0.14, 0.05, 0.26, 0.6, 0.4],
      [-0.13, 0.06, 0.3, 0.55, 2.8],
      [0.02, 0.14, 0.2, 0.7, 1.6],
    ])
      s.add(crystal(h, 0.1, 0.13), M(x, 0, z, Math.sin(a) * t, a * 3, -Math.cos(a) * t), (l, n) =>
        OBS(0.2 + n.y * 0.4 + n.z * 0.35 + n.x * 0.15),
      );
    return s;
  },
  bakedyam() {
    const s = new Shape(),
      P = tones('#5a2f3a', '#8f5a50', '#c99a70');
    return s
      .add(ball(11, 8), M(0, 0.14, 0, 0, 0.3, 0, 0.3, 0.13, 0.15), (l, n) =>
        l.y > 0.35 && Math.abs(l.z) < 0.4 ? col('#c070e0') : P(0.4 + n.y * 0.4),
      )
      .add(ball(8, 4), M(0, 0.26, 0, 0, 0.3, 0, 0.1, 0.03, 0.04), col('#fff0a8'));
  },
  skewer() {
    const s = new Shape();
    s.add(
      tube(
        [
          [-0.42, 0.13, 0],
          [0.42, 0.13, 0],
        ],
        [0.018, 0.018],
        5,
      ),
      M(),
      col('#c9a26a'),
    );
    for (const [x, c] of [
      [-0.24, '#c47a3a'],
      [-0.08, '#e0382a'],
      [0.08, '#c47a3a'],
      [0.24, '#e0382a'],
    ])
      s.add(ball(8, 6), M(x, 0.13, 0, 0, 0, 0, 0.085, 0.1, 0.09), (l, n) => col(c).multiplyScalar(0.85 + n.y * 0.3));
    return s;
  },
  curry: () =>
    bowl('#e8a83a', [
      [0.1, 0.06, '#c070e0'],
      [-0.1, 0.05, '#fff0d8'],
      [0, -0.1, '#e0382a', 0.05],
      [-0.02, 0.13, '#c070e0', 0.06],
    ]),
  soup: () =>
    bowl('#5fae8a', [
      [0.1, 0.05, '#2f8a5a', 0.06],
      [-0.09, 0.06, '#f0c0a0'],
      [0, -0.1, '#2f8a5a', 0.06],
    ]),
  moonflower() {
    const s = new Shape(),
      P = tones('#5c7ad8', '#b4ccff', '#ffffff');
    s.add(
      tube(
        [
          [0, 0, 0],
          [0.02, 0.2, 0],
          [0, 0.36, 0],
        ],
        [0.03, 0.026, 0.022],
        6,
      ),
      M(),
      col('#4f9c3e'),
    );
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * TAU;
      s.add(
        ball(8, 5),
        M(Math.cos(a) * 0.14, 0.42, Math.sin(a) * 0.14, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5, 0.11, 0.03, 0.11),
        (l, n) => P(0.4 + n.y * 0.4),
      );
    }
    for (const e of [-1, 1]) s.add(ball(7, 4), M(e * 0.12, 0.08, 0, 0, 0, e * 0.4, 0.13, 0.02, 0.06), col('#3f8a3a'));
    return s.add(ball(8, 6), M(0, 0.45, 0, 0, 0, 0, 0.07, 0.06, 0.07), col('#ffe88a'));
  },
  moonsoup: () =>
    bowl('#8fb4ff', [
      [0.1, 0.05, '#ffffff', 0.06],
      [-0.1, 0.05, '#ffe88a', 0.07],
      [0, -0.1, '#e4eeff', 0.05],
    ]),
  glowsoup: () =>
    bowl('#7deccb', [
      [0.1, 0.05, '#e0fff0', 0.06],
      [-0.1, 0.05, '#3fd0b4', 0.07],
      [0, -0.1, '#e0fff0', 0.05],
    ]),
  blackaxe: () => axe(OBS),
  emberpick: () => pick(tones('#5a1a12', '#e0561e', '#ffd070')),
  pearlcharm: () => charm(['#a9b4c4', '#dfe4e6', '#ffffff'], '#ffd0e8'),
  tidecharm: () => charm(['#155a74', '#249fa6', '#92e8cf'], '#e0fff0'),
  windcharm: () => charm(['#5a983e', '#a8cf52', '#f0f0a4'], '#ffffff'),
  embercharm: () => charm(['#5a160e', '#cf4a1a', '#ffb94a'], '#fff0a4'),
  chest() {
    const s = new Shape(),
      g = (l, n, p) => WOOD(0.42 + n.y * 0.25 + n.z * 0.15 + Math.sin(p.y * 40) * 0.05);
    s.add(box(1, 0.5, 0.62), M(0, 0.26, 0), g).add(
      tube(
        [
          [-0.5, 0.5, 0],
          [0.5, 0.5, 0],
        ],
        [0.31, 0.31],
        12,
        0,
      ),
      M(0, 0, 0, 0, 0, 0, 1, 1, 1),
      g,
    );
    for (const x of [-0.5, 0.5]) s.add(ball(12, 4), M(x, 0.5, 0, 0, 0, 0, 0.012, 0.3, 0.3), g);
    for (const x of [-0.36, 0.36]) s.add(box(0.09, 0.56, 0.67), M(x, 0.27, 0), shade(COPPER));
    return s.add(box(0.16, 0.2, 0.06), M(0, 0.47, 0.33), shade(COPPER)).add(box(0.05, 0.08, 0.03), M(0, 0.46, 0.37), col('#241d2b'));
  },
  wood() {
    const s = new Shape();
    return s
      .add(
        tube(
          [
            [-0.34, 0.13, 0],
            [0.34, 0.13, 0],
          ],
          [0.13, 0.13],
          9,
          0,
        ),
        M(),
        grain,
      )
      .add(ball(9, 4), M(0.345, 0.13, 0, 0, 0, 0, 0.02, 0.105, 0.105), col('#e8c48c'))
      .add(ball(9, 4), M(-0.345, 0.13, 0, 0, 0, 0, 0.02, 0.105, 0.105), col('#e8c48c'))
      .add(ball(7, 4), M(0.36, 0.13, 0, 0, 0, 0, 0.012, 0.05, 0.05), col('#b98a58'));
  },
  coal() {
    const s = new Shape(),
      K = tones('#14121c', '#343244', '#77758c'),
      g = (l, n) => K(0.3 + n.y * 0.5);
    return s
      .add(ball(6, 4), M(0, 0.13, 0, 0.3, 0.4, 0, 0.21, 0.16, 0.18), g)
      .add(ball(6, 4), M(0.19, 0.08, 0.1, 0, 1, 0.3, 0.12, 0.09, 0.11), g)
      .add(ball(5, 4), M(-0.17, 0.07, 0.12, 0, 2, 0, 0.1, 0.08, 0.09), g);
  },
  copper: () => ore(COPPER),
  iron: () => ore(tones('#9a6a58', '#e6bca6', '#fff0e4')),
  crystal() {
    const s = new Shape(),
      T = tones('#7a4fc0', '#c79aff', '#ffffff');
    for (const [x, z, h, t, a] of [
      [0, 0, 0.42, 0, 0],
      [0.12, 0.05, 0.28, 0.5, 0],
      [-0.12, 0.04, 0.3, 0.5, 3.1],
      [0.02, 0.13, 0.22, 0.6, 1.6],
    ])
      s.add(crystal(h, 0.085, 0.1), M(x, 0, z, Math.sin(a) * t, 0, -Math.cos(a) * t), (l, n) => T(0.25 + l.y * 1.1 + n.z * 0.25));
    return s;
  },
  copperbar: () => bar(COPPER),
  ironbar: () => bar(IRON),
  bream: () => swimmer(['#5a7a98', '#a9c4d8', '#f0f8fa'], '#f3fbef', '#6d8cab'),
  parrotfish: () => swimmer(['#1f8f98', '#38c4b4', '#a0f0c8'], '#ff9a8a', '#ffb43a', 1.2),
  carp: () => swimmer(['#5a4a2c', '#9a8446', '#d8c47a'], '#f0dca0', '#a8603a', 1.15),
  snapper: () => swimmer(['#8a1c28', '#d8403c', '#ff9a80'], '#fff0e0', '#b02a34', 1.15),
  flyingfish: () => swimmer(['#1f5a8c', '#3f9ccc', '#b0e8f4'], '#f8fffc', '#7ec8e8', 0.95),
  emberperch: () => swimmer(['#a8401c', '#f0803c', '#ffd070'], '#ffe8b0', '#d83a28'),
  grouper: () => swimmer(['#1c1a24', '#3c3a48', '#74727e'], '#9a98a0', '#28262f', 1.25),
  char: () => swimmer(['#5a7484', '#9cb8c4', '#e8f4f6'], '#ffffff', '#6aa0a8', 1.05),
  petalfish: () => swimmer(['#b84a74', '#f090ac', '#ffd8e0'], '#fff4f4', '#e0688c'),
  lanternfish: () => swimmer(['#1c2860', '#3c54a8', '#7c9ce8'], '#ffe07a', '#2c3c80', 0.9),
  eel: () => swimmer(['#14585c', '#2c9c98', '#9cf0dc'], '#f0ffc0', '#1f7a7c', 0.8),
  squid: () => swimmer(['#8a3a5c', '#d87c94', '#ffc8d0'], '#fff0ee', '#b85c7c', 0.95),
  ray: () => swimmer(['#5a4434', '#94785c', '#d0b894'], '#f0e4cc', '#74583e', 1.05),
  goldcarp: () => swimmer(['#d8801e', '#ffc23a', '#fff0a0'], '#fff6d0', '#ff7a3a', 1.2),
  catfish() {
    const s = swimmer(['#3a4048', '#67717c', '#a4b0b4'], '#d8d8c8', '#4a525c', 0.95);
    for (const e of [-1, 1])
      s.add(
        tube(
          [
            [0.28, 0.13, e * 0.03],
            [0.36, 0.07, e * 0.1],
            [0.4, 0.09, e * 0.17],
          ],
          [0.012, 0.01, 0.006],
          5,
        ),
        M(),
        col('#2b3036'),
      );
    return s;
  },
  grilled() {
    const s = swimmer(['#6b3a1e', '#c47a3a', '#f0b060'], '#e0a058', '#8a4a26');
    for (const x of [-0.1, 0.02, 0.13]) s.add(box(0.03, 0.17, 0.17), M(x, 0.18, 0, 0, 0, 0.3), col('#4a2618'));
    return s.add(
      lens(
        [
          [-0.42, 0],
          [-0.2, 0.17],
          [0.2, 0.17],
          [0.42, 0],
          [0.2, -0.17],
          [-0.2, -0.17],
        ],
        0.02,
      ),
      M(0, 0.02, 0),
      col('#5a983e'),
    );
  },
  salad: () =>
    bowl('#fff0d8', [
      [0.1, 0.05, '#ff8a3a'],
      [-0.1, 0.07, '#ffd338'],
      [0, -0.1, '#ff5f5a'],
      [0.02, 0.13, '#8fd84a', 0.06],
      [-0.13, -0.06, '#fff6e6', 0.065],
      [0.15, -0.07, '#ffd338', 0.06],
    ]),
  stew: () =>
    bowl('#e08a3c', [
      [0.09, 0.06, '#fff0d8'],
      [-0.1, 0.04, '#c4553a'],
      [0, -0.1, '#7dbb45', 0.055],
      [-0.02, 0.13, '#ffd98a', 0.06],
    ]),
  axe: () => axe(FLINT),
  copperaxe: () => axe(COPPER),
  pick: () => pick(FLINT),
  copperpick: () => pick(COPPER),
  ironpick: () => pick(IRON),
  rod() {
    const s = new Shape();
    return s
      .add(
        tube(
          [
            [0, -0.42, 0],
            [0, 0.1, 0],
            [0.02, 0.6, 0],
            [0.07, 1.06, 0],
          ],
          [0.034, 0.028, 0.018, 0.009],
          6,
        ),
        M(),
        grain,
      )
      .add(ball(8, 6), M(0.02, -0.12, 0.055, 0, 0, 0, 0.05, 0.05, 0.04), CORD)
      .add(ball(6, 5), M(0.07, 1.06, 0, 0, 0, 0, 0.018, 0.018, 0.018), CORD);
  },
  torch() {
    const s = handle(new Shape(), 0.26, -0.36, 0.036),
      F = tones('#ff7a2e', '#ffc23a', '#fff6c8');
    return s
      .add(ball(8, 6), M(0, 0.29, 0, 0, 0, 0, 0.075, 0.085, 0.075), col('#4a2c20'))
      .add(ball(8, 7), M(0, 0.42, 0, 0, 0, 0, 0.095, 0.15, 0.095), (l) => F(0.7 - l.y * 0.5))
      .add(ball(7, 6), M(0.02, 0.56, 0, 0, 0, 0, 0.045, 0.09, 0.045), col('#ff9a45'));
  },
  lantern() {
    const s = new Shape(),
      T = tones('#ffb84a', '#ffe79a', '#ffffff'),
      g = shade(COPPER);
    s.add(
      tube(
        [
          [0, -0.2, 0],
          [0, -0.13, 0],
        ],
        [0.17, 0.15],
        8,
      ),
      M(),
      g,
    )
      .add(ball(9, 8), M(0, 0.02, 0, 0, 0, 0, 0.115, 0.16, 0.115), (l, n) => T(0.45 + n.z * 0.3 + l.y * 0.3))
      .add(
        tube(
          [
            [0, 0.17, 0],
            [0, 0.22, 0],
            [0, 0.32, 0],
          ],
          [0.18, 0.14, 0.035],
          8,
        ),
        M(),
        g,
      );
    for (let k = 0; k < 4; k++) {
      const a = (k * TAU) / 4 + 0.5;
      s.add(
        tube(
          [
            [Math.cos(a) * 0.135, -0.14, Math.sin(a) * 0.135],
            [Math.cos(a) * 0.135, 0.18, Math.sin(a) * 0.135],
          ],
          [0.015, 0.015],
          5,
        ),
        M(),
        g,
      );
    }
    return s.add(
      tube(
        [
          [-0.08, 0.28, 0],
          [-0.07, 0.4, 0],
          [0, 0.45, 0],
          [0.07, 0.4, 0],
          [0.08, 0.28, 0],
        ],
        [0.018, 0.018, 0.018, 0.018, 0.018],
        5,
      ),
      M(),
      g,
    );
  },
  lichen() {
    const s = new Shape().add(ball(9, 6), M(0, 0.08, 0, 0, 0, 0, 0.27, 0.11, 0.22), shade(tones('#5f6280', '#8f94a8', '#c4c8cc')));
    for (const [x, z, w, c] of [
      [0.08, 0.05, 0.15, 0],
      [-0.13, 0.04, 0.12, 0],
      [0, -0.1, 0.12, 1],
      [0.17, -0.06, 0.09, 0],
    ])
      s.add(
        ball(6, 4),
        M(x, 0.18, z, 0, 0, 0, w, w * 0.6, w),
        shade(c ? tones('#a85a34', '#f0a050', '#ffe0a0') : tones('#8a9a72', '#d4dca8', '#fdf8d8')),
      );
    return s;
  },
  berry() {
    const s = new Shape();
    for (const [x, y, z] of [
      [0, 0.1, 0.09],
      [0.12, 0.1, -0.05],
      [-0.11, 0.1, -0.05],
      [0, 0.24, 0],
    ])
      s.add(ball(8, 6), M(x, y, z, 0, 0, 0, 0.1), shade(tones('#8a0c20', '#e8323c', '#ff9a90')));
    for (const e of [1, -1])
      s.add(ball(6, 4), M(e * 0.12, 0.33, 0, 0, 0, e * 0.4, 0.13, 0.025, 0.07), shade(tones('#1f6c38', '#5fae44', '#b8e060')));
    return s;
  },
  wool() {
    const s = new Shape();
    for (const [x, y, z, w] of [
      [0, 0.13, 0, 0.19],
      [0.16, 0.1, 0.04, 0.14],
      [-0.15, 0.1, 0.06, 0.14],
      [0.02, 0.1, -0.15, 0.14],
      [0.04, 0.25, 0.02, 0.12],
    ])
      s.add(ball(7, 5), M(x, y, z, 0, 0, 0, w, w * 0.8, w), shade(tones('#b8a894', '#ece0cc', '#fffaf0')));
    return s;
  },
  coat() {
    const s = new Shape(),
      C = shade(tones('#6a3428', '#a85c40', '#d89468')),
      F = shade(tones('#b8a894', '#ece0cc', '#fffaf0'));
    s.add(ball(10, 8), M(0, 0.3, 0, 0, 0, 0, 0.24, 0.3, 0.16), C)
      .add(ball(9, 5), M(0, 0.57, 0, 0, 0, 0, 0.17, 0.08, 0.14), F)
      .add(ball(10, 4), M(0, 0.08, 0, 0, 0, 0, 0.25, 0.06, 0.17), F);
    for (const e of [1, -1])
      s.add(
        tube(
          [
            [e * 0.18, 0.5, 0],
            [e * 0.33, 0.2, 0.02],
          ],
          [0.08, 0.075],
          6,
        ),
        M(),
        C,
      ).add(ball(6, 4), M(e * 0.35, 0.14, 0.02, 0, 0, 0, 0.09, 0.05, 0.09), F);
    return s;
  },
  berrytea: () =>
    bowl('#d8364a', [
      [0.09, 0.05, '#ff9a90'],
      [-0.09, 0.04, '#5fae44', 0.05],
    ]),
  armchair() {
    const s = new Shape(),
      F = shade(tones('#a89880', '#e0d2ba', '#fffaf0'));
    for (const x of [-0.42, 0.42])
      for (const z of [-0.36, 0.36])
        s.add(
          tube(
            [
              [x, 0, z],
              [x, 0.2, z],
            ],
            [0.05, 0.06],
            6,
          ),
          M(),
          grain,
        );
    s.add(box(0.9, 0.3, 0.86), M(0, 0.32, 0), F).add(
      box(0.62, 0.14, 0.66),
      M(0, 0.53, 0.08),
      shade(tones('#8f2a26', '#d8503c', '#ff9a70')),
    );
    for (let k = 0; k < 5; k++) s.add(ball(8, 6), M((k - 2) * 0.19, 1.02 - Math.abs(k - 2) * 0.05, -0.36, 0, 0, 0, 0.16, 0.2, 0.15), F);
    s.add(box(0.92, 0.6, 0.2), M(0, 0.7, -0.37), F);
    for (const e of [1, -1])
      for (let k = 0; k < 4; k++) s.add(ball(8, 6), M(e * 0.47, 0.62, -0.28 + k * 0.21, 0, 0, 0, 0.13, 0.16, 0.14), F);
    return s;
  },
  // A small waterfall on a stack of rocks, for the hut.
  fountain() {
    const s = new Shape(),
      R = shade(tones('#4a5064', '#7c8494', '#b4bac0')),
      W = shade(tones('#1f8ea0', '#5fd0d0', '#d8fbf2'));
    s.add(ball(12, 6), M(0, 0.12, 0, 0, 0, 0, 0.56, 0.16, 0.5), R).add(ball(12, 5), M(0, 0.21, 0.06, 0, 0, 0, 0.45, 0.07, 0.38), W);
    for (const [x, y, z, w] of [
      [-0.2, 0.45, -0.24, 0.27],
      [0.18, 0.42, -0.26, 0.25],
      [0, 0.74, -0.27, 0.25],
      [-0.13, 1.0, -0.29, 0.18],
      [0.15, 0.98, -0.29, 0.17],
    ])
      s.add(ball(7, 5), M(x, y, z, 0, x * 5, 0, w, w * 0.8, w * 0.8), R);
    s.add(box(0.16, 0.8, 0.04), M(0.01, 0.62, -0.03), W).add(ball(6, 4), M(0, 1.03, -0.12, 0, 0, 0, 0.1, 0.05, 0.12), W);
    for (const [x, z, h] of [
      [-0.42, 0.12, 0.2],
      [0.44, -0.02, 0.26],
    ])
      s.add(crystal(h, 0.055, 0.09), M(x, 0.18, z, 0, 0, x * -0.5), shade(tones('#3fd0b4', '#b4f8dc', '#ffffff')));
    return s;
  },
  mosspot() {
    const s = new Shape(),
      C = shade(tones('#7a3a28', '#b86444', '#e8a078')),
      G = tones('#2c5a2c', '#4f8f3a', '#8cc850', '#d4f08c');
    s.add(
      tube(
        [
          [0, 0, 0],
          [0, 0.3, 0],
          [0, 0.36, 0],
        ],
        [0.2, 0.29, 0.32],
        12,
      ),
      M(),
      C,
    ).add(ball(14, 10), M(0, 0.52, 0, 0, 0, 0, 0.27, 0.25, 0.25), (l, n) =>
      G(0.4 + n.y * 0.34 + n.z * 0.14 + Math.sin(l.x * 21) * Math.sin(l.y * 17) * 0.09),
    );
    for (const e of [-1, 1])
      s.add(ball(8, 6), M(e * 0.09, 0.58, 0.23, 0, 0, 0, 0.045, 0.062, 0.03), () => col('#241c28')).add(
        ball(5, 4),
        M(e * 0.077, 0.605, 0.255, 0, 0, 0, 0.016),
        () => col('#ffffff'),
      );
    return s
      .add(
        tube(
          [
            [0, 0.74, 0],
            [0.02, 0.9, 0],
          ],
          [0.022, 0.016],
          5,
        ),
        M(),
        (l, n) => G(0.5 + n.y * 0.3),
      )
      .add(ball(9, 6), M(0.09, 0.95, 0, 0, 0, 0.6, 0.15, 0.03, 0.08), (l, n) => G(0.7 + n.y * 0.3));
  },
  goldacorn() {
    const s = new Shape(),
      G = shade(tones('#a8641c', '#f0b430', '#fff0a4')),
      D = tones('#7a4418', '#c8882c', '#f4cc64');
    s.add(ball(16, 12), M(0, 0.36, 0, 0, 0, 0, 0.29, 0.36, 0.29), G).add(ball(16, 9), M(0, 0.54, 0, 0, 0, 0, 0.34, 0.21, 0.34), (l, n) =>
      D(0.4 + n.y * 0.3 + n.z * 0.15 + ((Math.floor(l.y * 7 + 9) + Math.floor(Math.atan2(l.z, l.x) * 4)) % 2) * 0.13),
    );
    return s.add(
      tube(
        [
          [0, 0.7, 0],
          [0.04, 0.88, 0],
        ],
        [0.045, 0.035],
        7,
      ),
      M(),
      (l, n) => D(0.4 + n.y * 0.3),
    );
  },
  coral() {
    const s = new Shape(),
      T = tones('#c02a5a', '#ff6a8a', '#ffe0e0');
    for (let k = 0; k < 6; k++) {
      const a = k * 1.05,
        o = 0.12 + (k % 3) * 0.06,
        h = 0.3 + (k % 2) * 0.14;
      s.add(
        tube(
          [
            [0, 0, 0],
            [Math.cos(a) * o * 0.6, h * 0.5, Math.sin(a) * o * 0.6],
            [Math.cos(a) * o * 1.6, h, Math.sin(a) * o * 1.6],
          ],
          [0.06, 0.05, 0.025],
          6,
        ),
        M(),
        (l) => T(0.2 + l.y * 1.9),
      );
    }
    return s;
  },
  wheel() {
    const s = new Shape(),
      at = M(0, 0.95, 0.05);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      s.add(
        tube(
          [
            [0, 0, 0],
            [Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0],
          ],
          [0.028, 0.034],
          6,
        ),
        at,
        grain,
      );
    }
    s.add(
      tube(
        Array.from({ length: 21 }, (_, k) => [Math.cos((k / 20) * TAU) * 0.44, Math.sin((k / 20) * TAU) * 0.44, 0]),
        Array(21).fill(0.05),
        6,
      ),
      at,
      grain,
    ).add(ball(10, 7), M(0, 0.95, 0.08, 0, 0, 0, 0.11, 0.11, 0.06), shade(COPPER));
    return s
      .add(
        tube(
          [
            [0, 0, -0.08],
            [0, 0.95, -0.06],
          ],
          [0.1, 0.07],
          8,
        ),
        M(),
        grain,
      )
      .add(box(0.7, 0.08, 0.5), M(0, 0.04, -0.04), grain);
  },
  flippers() {
    const s = new Shape(),
      T = tones('#0f5a6a', '#2fb4b0', '#a8f4e4');
    for (const x of [-0.17, 0.17])
      s.add(
        lens(
          [
            [-0.07, 0.3],
            [0.07, 0.3],
            [0.15, -0.3],
            [0, -0.24],
            [-0.15, -0.3],
          ],
          0.03,
        ),
        M(x, 0.05, 0),
        (l, n) => T(0.4 + n.y * 0.3 + Math.sin(l.x * 40) * 0.15),
      ).add(ball(8, 5), M(x, 0.08, 0.2, 0, 0, 0, 0.09, 0.07, 0.12), T(0.2).clone());
    return s;
  },
  stash() {
    const s = new Shape(),
      g = (l, n, p) => WOOD(0.4 + n.y * 0.25 + n.z * 0.15 + Math.sin(p.x * 21) * 0.04),
      C = shade(COPPER);
    s.add(box(1.76, 0.86, 0.7), M(0, 0.47, 0), g)
      .add(box(1.84, 0.09, 0.78), M(0, 0.93, 0), (l, n) => WOOD(0.62 + n.y * 0.25))
      .add(box(1.84, 0.1, 0.78), M(0, 0.05, 0), WOOD(0.2).clone());
    for (const x of [-0.44, 0.44]) {
      s.add(box(0.8, 0.68, 0.04), M(x, 0.48, 0.36), (l, n) =>
        WOOD(0.6 + n.y * 0.2 - (Math.abs(l.x) > 0.44 || Math.abs(l.y) > 0.42 ? 0.22 : 0)),
      );
      s.add(ball(7, 5), M(x * 0.22, 0.5, 0.41, 0, 0, 0, 0.05, 0.05, 0.04), C);
    }
    for (const x of [-0.86, 0.86]) for (const y of [0.12, 0.84]) s.add(box(0.14, 0.14, 0.76), M(x, y, 0.01), C);
    return s;
  },
  stove() {
    const s = new Shape(),
      K = tones('#6b3a2c', '#b8684a', '#e8a07c'),
      g = (l, n, p) =>
        K(0.42 + n.y * 0.28 + n.z * 0.14 + ((Math.floor(p.y * 6) + Math.floor(p.x * 4 + (Math.floor(p.y * 6) % 2) * 0.5)) % 2) * 0.07);
    s.add(box(1.5, 0.78, 0.85), M(0, 0.39, 0), g).add(box(1.6, 0.09, 0.95), M(0, 0.82, 0), shade(FLINT));
    s.add(box(0.5, 0.4, 0.05), M(-0.36, 0.36, 0.42), col('#1d1418')).add(
      ball(9, 5),
      M(-0.36, 0.25, 0.42, 0, 0, 0, 0.19, 0.11, 0.06),
      (l, n) => tones('#c8401e', '#ff9a45', '#ffe08a')(0.5 + n.y * 0.4),
    );
    s.add(
      tube(
        [
          [0.5, 0.8, -0.28],
          [0.5, 1.5, -0.28],
          [0.5, 2.3, -0.3],
        ],
        [0.13, 0.12, 0.12],
        9,
        0,
      ),
      M(),
      shade(tones('#2b2d38', '#565a6a', '#9aa0ae')),
    );
    s.add(
      tube(
        [
          [-0.36, 0.86, 0.02],
          [-0.36, 1.12, 0.02],
        ],
        [0.24, 0.27],
        12,
        0,
      ),
      M(),
      shade(COPPER),
    ).add(ball(12, 4), M(-0.36, 1.1, 0.02, 0, 0, 0, 0.25, 0.02, 0.25), col('#e8a83a'));
    return s
      .add(box(0.44, 0.04, 0.34), M(0.32, 0.88, 0.14), grain)
      .add(ball(8, 6), M(0.28, 0.95, 0.14, 0, 0, 0, 0.09, 0.08, 0.08), col('#e0382a'))
      .add(ball(8, 6), M(0.42, 0.94, 0.18, 0, 0, 0, 0.07, 0.07, 0.07), col('#4f9c3e'));
  },
  bed() {
    const s = new Shape(),
      Q = tones('#8f2a26', '#d8503c', '#ff9a70'),
      L = tones('#b8b0c4', '#f0ece4', '#ffffff');
    s.add(box(1.36, 0.2, 2.2), M(0, 0.28, 0), grain)
      .add(box(1.4, 0.95, 0.12), M(0, 0.47, -1.09), grain)
      .add(box(1.4, 0.55, 0.12), M(0, 0.27, 1.09), grain)
      .add(box(1.26, 0.2, 2.06), M(0, 0.44, 0), (l, n) => L(0.4 + n.y * 0.3));
    for (let k = 0; k < 7; k++)
      s.add(box(1.33, 0.25, 0.205), M(0, 0.45, -0.34 + k * 0.206), (l, n) =>
        k % 3 === 1 ? tones('#c98a1e', '#ffd060', '#fff0b0')(0.35 + n.y * 0.35) : Q(0.35 + n.y * 0.35),
      );
    return s.add(ball(12, 7), M(0, 0.6, -0.76, 0, 0, 0, 0.5, 0.13, 0.25), (l, n) => L(0.45 + n.y * 0.4));
  },
  table() {
    const s = new Shape();
    s.add(
      tube(
        [
          [0, 0.72, 0],
          [0, 0.82, 0],
        ],
        [0.65, 0.65],
        18,
        0,
      ),
      M(),
      grain,
    )
      .add(ball(18, 4), M(0, 0.815, 0, 0, 0, 0, 0.65, 0.015, 0.65), (l, n) => WOOD(Math.hypot(l.x, l.z) > 0.8 ? 0.95 : 0.74))
      .add(
        tube(
          [
            [0, 0.05, 0],
            [0, 0.4, 0],
            [0, 0.75, 0],
          ],
          [0.16, 0.08, 0.14],
          9,
        ),
        M(),
        grain,
      );
    for (let k = 0; k < 4; k++)
      s.add(
        tube(
          [
            [0, 0.14, 0],
            [Math.cos((k * TAU) / 4) * 0.36, 0.05, Math.sin((k * TAU) / 4) * 0.36],
          ],
          [0.07, 0.05],
          6,
        ),
        M(),
        grain,
      );
    s.add(
      tube(
        [
          [0, 0.82, 0],
          [0, 0.94, 0],
          [0, 1.06, 0],
        ],
        [0.07, 0.1, 0.05],
        9,
      ),
      M(),
      shade(tones('#345ca0', '#6aa4dc', '#d0ecff')),
    );
    for (const [x, z, c] of [
      [-0.08, 0.02, '#ff8aa0'],
      [0.09, 0.03, '#ffe070'],
      [0, -0.07, '#ffffff'],
    ])
      s.add(
        tube(
          [
            [0, 1, 0],
            [x, 1.22, z],
          ],
          [0.012, 0.012],
          4,
        ),
        M(),
        col('#4f9c3e'),
      ).add(ball(7, 5), M(x, 1.25, z, 0, 0, 0, 0.06, 0.05, 0.06), col(c));
    return s;
  },
  chair() {
    const s = new Shape();
    for (const [x, z, h] of [
      [-0.26, -0.26, 1.1],
      [0.26, -0.26, 1.1],
      [-0.26, 0.26, 0.45],
      [0.26, 0.26, 0.45],
    ])
      s.add(
        tube(
          [
            [x, 0, z],
            [x, h, z],
          ],
          [0.045, 0.04],
          6,
        ),
        M(),
        grain,
      );
    s.add(box(0.62, 0.08, 0.62), M(0, 0.46, 0), grain).add(
      box(0.52, 0.07, 0.5),
      M(0, 0.53, 0.02),
      shade(tones('#8f2a26', '#d8503c', '#ff9a70')),
    );
    for (const y of [0.72, 0.98]) s.add(box(0.54, 0.12, 0.05), M(0, y, -0.26), grain);
    return s;
  },
  rug() {
    const s = new Shape(),
      rings = [
        [2.5, 1.7, '#a8382c'],
        [2.2, 1.4, '#e8b850'],
        [1.98, 1.18, '#d8503c'],
        [1.3, 0.6, '#2f7f86'],
        [1.02, 0.36, '#f4e4b8'],
      ];
    rings.forEach(([w, d, c], i) => s.add(box(w, 0.02, d), M(0, 0.012 + i * 0.006, 0), col(c)));
    for (let k = 0; k < 14; k++)
      for (const e of [-1, 1]) s.add(box(0.09, 0.014, 0.05), M(e * 1.28, 0.01, -0.78 + k * 0.12), col('#f4e4b8'));
    return s;
  },
  shelf() {
    const s = new Shape(),
      r = [0.62, 0.5, 0.56, 0.48, 0.6, 0.52],
      C = ['#c83c34', '#3f86c4', '#e8b43c', '#4f9c3e', '#a060c0', '#e07838'];
    for (const x of [-0.7, 0.7]) s.add(box(0.1, 1.9, 0.44), M(x, 0.95, 0), grain);
    for (const y of [0.08, 0.68, 1.28, 1.88]) s.add(box(1.46, 0.08, 0.46), M(0, y, 0), grain);
    s.add(box(1.4, 1.85, 0.05), M(0, 0.95, -0.2), WOOD(0.12).clone());
    for (const [y, from] of [
      [0.12, 0],
      [0.72, 2],
      [1.32, 4],
    ])
      for (let k = 0; k < 6; k++) {
        const h = r[(k + from) % 6] * 0.78;
        s.add(box(0.1, h, 0.26), M((y > 0.5 && y < 1 ? 0.05 : -0.56) + k * 0.115, y + h / 2, 0.02), (l, n) =>
          col(C[(k + from) % 6]).multiplyScalar(0.85 + n.y * 0.2 + n.z * 0.12),
        );
      }
    s.add(ball(9, 7), M(0.38, 0.25, 0.04, 0, 0, 0, 0.17, 0.13, 0.13), shade(tones('#e58f86', '#f8cdb4', '#fff1dc')))
      .add(ball(9, 7), M(-0.36, 0.86, 0.04, 0, 0, 0, 0.13, 0.15, 0.13), shade(tones('#1fa89c', '#7deccb', '#ffffff')))
      .add(ball(9, 7), M(0.4, 1.44, 0.04, 0, 0, 0, 0.12, 0.12, 0.12), shade(tones('#c98a1e', '#ffd060', '#fff0b0')));
    return s;
  },
  plant() {
    const s = new Shape(),
      G = tones('#1f6b3a', '#4f9c3e', '#b0dc5a');
    s.add(
      tube(
        [
          [0, 0, 0],
          [0, 0.42, 0],
        ],
        [0.2, 0.29],
        10,
        0,
      ),
      M(),
      shade(tones('#8f4a34', '#c9704c', '#eda37c')),
    )
      .add(
        tube(
          [
            [0, 0.38, 0],
            [0, 0.46, 0],
          ],
          [0.32, 0.32],
          10,
          0,
        ),
        M(),
        shade(tones('#8f4a34', '#c9704c', '#eda37c')),
      )
      .add(ball(9, 4), M(0, 0.45, 0, 0, 0, 0, 0.27, 0.03, 0.27), col('#3f2a22'));
    for (let k = 0; k < 13; k++) {
      const a = k * 2.4,
        o = 0.16 + (k % 4) * 0.09,
        h = 1.45 - (k % 4) * 0.17;
      s.add(
        tube(
          [
            [0, 0.44, 0],
            [Math.cos(a) * o * 0.6, h - 0.15, Math.sin(a) * o * 0.6],
            [Math.cos(a) * o * 1.4, h, Math.sin(a) * o * 1.4],
            [Math.cos(a) * o * 2, h - 0.2, Math.sin(a) * o * 2],
          ],
          [0.02, 0.075, 0.08, 0.01],
          5,
        ),
        M(),
        (l, n) => G(0.15 + l.y * 0.5 + n.y * 0.15),
      );
    }
    return s;
  },
  lamp() {
    const s = new Shape();
    return s
      .add(
        tube(
          [
            [0, 0, 0],
            [0, 0.07, 0],
          ],
          [0.26, 0.22],
          12,
          0,
        ),
        M(),
        grain,
      )
      .add(
        tube(
          [
            [0, 0.05, 0],
            [0, 1.2, 0],
          ],
          [0.045, 0.04],
          7,
        ),
        M(),
        grain,
      )
      .add(
        tube(
          [
            [0, 1.12, 0],
            [0, 1.6, 0],
          ],
          [0.34, 0.18],
          12,
          0,
        ),
        M(),
        (l, n) => tones('#ffb84a', '#ffe08a', '#fff6cc')(0.45 + n.y * 0.2 + n.z * 0.25),
      )
      .add(ball(12, 4), M(0, 1.6, 0, 0, 0, 0, 0.18, 0.01, 0.18), col('#fff6cc'))
      .add(ball(12, 4), M(0, 0.07, 0, 0, 0, 0, 0.22, 0.01, 0.22), col('#cf9f66'));
  },
  tank() {
    const s = new Shape();
    s.add(box(1.6, 0.5, 0.7), M(0, 0.25, 0), grain)
      .add(box(1.5, 0.1, 0.6), M(0, 0.55, 0), col('#e8cf9a'))
      .add(box(1.5, 0.72, 0.03), M(0, 0.92, -0.29), (l, n) => tones('#2a7f9c', '#58b8c4', '#a8ece4')(0.35 + l.y * 0.5));
    for (const x of [-0.76, 0.76]) for (const z of [-0.31, 0.31]) s.add(box(0.06, 0.8, 0.06), M(x, 0.9, z), shade(COPPER));
    for (const z of [-0.31, 0.31]) s.add(box(1.58, 0.06, 0.06), M(0, 1.31, z), shade(COPPER));
    for (const x of [-0.76, 0.76]) s.add(box(0.06, 0.06, 0.66), M(x, 1.31, 0), shade(COPPER));
    for (const [x, h] of [
      [-0.6, 0.5],
      [-0.5, 0.36],
      [0.55, 0.45],
      [0.42, 0.3],
    ])
      s.add(
        tube(
          [
            [x, 0.58, -0.1],
            [x + 0.05, 0.6 + h * 0.5, -0.1],
            [x - 0.02, 0.6 + h, -0.1],
          ],
          [0.03, 0.04, 0.01],
          5,
        ),
        M(),
        col('#4fb05a'),
      );
    return s.add(ball(8, 5), M(0.1, 0.62, -0.05, 0, 0, 0, 0.16, 0.08, 0.1), col('#e58f86'));
  },
  bench() {
    const s = new Shape();
    for (const z of [-0.2, 0, 0.2]) s.add(box(1.3, 0.09, 0.185), M(0, 0.68, z), (l, n) => WOOD(0.55 + n.y * 0.25 + z * 0.4));
    for (const [x, z] of [
      [-0.52, -0.2],
      [0.52, -0.2],
      [0.52, 0.2],
      [-0.52, 0.2],
    ])
      s.add(
        tube(
          [
            [x, 0, z * 1.15],
            [x, 0.66, z],
          ],
          [0.06, 0.055],
          6,
        ),
        M(),
        grain,
      );
    s.add(
      tube(
        [
          [-0.52, 0.25, 0.2],
          [0.52, 0.25, 0.2],
        ],
        [0.04, 0.04],
        6,
      ),
      M(),
      grain,
    ).add(box(0.24, 0.08, 0.12), M(-0.4, 0.77, 0.06, 0, 0.4), shade(FLINT));
    return s
      .add(
        tube(
          [
            [0.12, 0.76, 0.02],
            [0.46, 0.76, -0.1],
          ],
          [0.026, 0.026],
          6,
        ),
        M(),
        grain,
      )
      .add(ball(7, 5), M(0.46, 0.78, -0.1, 0, 0.4, 0, 0.06, 0.06, 0.12), shade(FLINT));
  },
  furnace() {
    const s = new Shape(),
      K = tones('#6b3a2c', '#b8684a', '#e8a07c'),
      g = (l, n, p) => K(0.42 + n.y * 0.3 + Math.sin(p.x * 23 + p.y * 17) * 0.05 + n.z * 0.15);
    s.add(ball(14, 10), M(0, 0.42, 0, 0, 0, 0, 0.6, 0.62, 0.55), g)
      .add(
        tube(
          [
            [0, 0.85, -0.12],
            [0, 1.32, -0.14],
          ],
          [0.17, 0.14],
          9,
          0,
        ),
        M(),
        g,
      )
      .add(ball(10, 7), M(0, 0.32, 0.47, 0, 0, 0, 0.26, 0.24, 0.12), col('#1d1418'))
      .add(ball(9, 5), M(0, 0.2, 0.52, 0, 0, 0, 0.19, 0.09, 0.08), (l, n) => tones('#c8401e', '#ff9a45', '#ffe08a')(0.4 + n.y * 0.5));
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * TAU;
      s.add(ball(7, 5), M(Math.cos(a) * 0.6, 0.09, Math.sin(a) * 0.55, 0, a, 0, 0.17, 0.13, 0.14), shade(FLINT));
    }
    return s;
  },
  stick() {
    const s = new Shape(),
      W = tones('#8a6a48', '#c9a77a', '#e8cfa4'),
      paint = (l, n) => W(0.45 + n.y * 0.45);
    s.add(
      tube(
        [
          [-0.46, 0.05, 0.04],
          [-0.1, 0.09, -0.03],
          [0.24, 0.07, 0.03],
          [0.5, 0.1, -0.04],
        ],
        [0.062, 0.074, 0.066, 0.045],
        7,
      ),
      M(),
      paint,
    )
      .add(
        tube(
          [
            [0.1, 0.08, 0],
            [0.24, 0.2, 0.12],
            [0.34, 0.24, 0.2],
          ],
          [0.046, 0.038, 0.026],
          6,
        ),
        M(),
        paint,
      )
      .add(
        tube(
          [
            [-0.24, 0.08, 0],
            [-0.33, 0.16, -0.12],
          ],
          [0.03, 0.02],
          6,
        ),
        M(),
        paint,
      );
    return s;
  },
  stone() {
    const s = new Shape(),
      G = tones('#5f6470', '#8d8f98', '#c4c2b6'),
      paint = (l, n) => G(0.4 + n.y * 0.5);
    return s
      .add(ball(9, 7), M(0, 0.12, 0, 0, 0.5, 0.1, 0.23, 0.15, 0.18), paint)
      .add(ball(8, 6), M(0.2, 0.07, 0.13, 0, 0, 0, 0.11, 0.08, 0.1), paint)
      .add(ball(8, 6), M(-0.19, 0.055, 0.14, 0, 0, 0, 0.08, 0.06, 0.075), paint);
  },
  fibre() {
    const s = new Shape(),
      G = tones('#a8893a', '#e8c95a', '#fff0b0');
    for (let k = 0; k < 13; k++) {
      const a = k * 2.4,
        o = 0.05 + (k % 4) * 0.045,
        h = 0.44 + (k % 3) * 0.11;
      s.add(
        tube(
          [
            [Math.cos(a) * 0.03, 0, Math.sin(a) * 0.03],
            [Math.cos(a) * o * 1.5, h * 0.6, Math.sin(a) * o * 1.5],
            [Math.cos(a) * o * 3.4, h, Math.sin(a) * o * 3.4],
          ],
          [0.036, 0.042, 0.014],
          5,
        ),
        M(),
        (l) => G(l.y * 1.6),
      );
    }
    return s.add(
      tube(
        [
          [-0.07, 0.13, 0],
          [0, 0.13, 0.08],
          [0.07, 0.13, 0],
          [0, 0.13, -0.08],
          [-0.07, 0.13, 0],
        ],
        [0.044, 0.044, 0.044, 0.044, 0.044],
        6,
      ),
      M(),
      col('#e2604a'),
    );
  },
  clay() {
    const s = new Shape(),
      C = tones('#8f4a34', '#c9704c', '#eda37c'),
      paint = (l, n) => C(0.35 + n.y * 0.55);
    return s
      .add(ball(9, 7), M(0, 0.12, 0, 0, 0.3, 0.1, 0.25, 0.16, 0.2), paint)
      .add(ball(8, 6), M(0.16, 0.1, 0.12, 0, 0, 0, 0.13, 0.11, 0.12), paint)
      .add(ball(8, 6), M(-0.13, 0.22, -0.02, 0, 0, 0, 0.12, 0.08, 0.1), paint);
  },
  metal() {
    const s = new Shape(),
      R = tones('#5a3a32', '#9a6a4c', '#c9b79a'),
      paint = (l, n, p) => R(0.35 + n.y * 0.4 + Math.sin(p.x * 21 + p.z * 13) * 0.15),
      ring = Array.from({ length: 15 }, (_, k) => [Math.cos((k / 14) * TAU) * 0.21, 0, Math.sin((k / 14) * TAU) * 0.21]);
    s.add(
      tube(
        ring,
        ring.map(() => 0.055),
        6,
      ),
      M(0, 0.12, 0, 0.35, 0, 0.2),
      paint,
    );
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      s.add(
        ball(6, 5),
        M(0, 0.12, 0, 0.35, 0, 0.2).multiply(M(Math.cos(a) * 0.285, 0, Math.sin(a) * 0.285, 0, -a, 0, 0.06, 0.045, 0.05)),
        paint,
      );
    }
    return s.add(
      tube(
        [
          [-0.2, 0, 0],
          [0.2, 0, 0],
        ],
        [0.035, 0.035],
        6,
      ),
      M(0, 0.12, 0, 0.35, 0.6, 0.2),
      paint,
    );
  },
  coconut() {
    const s = new Shape(),
      B = tones('#4a2f22', '#7a5030', '#a9774a');
    s.add(ball(11, 9), M(0, 0.19, 0, 0, 0, 0, 0.21, 0.2, 0.21), (l, n) => B(0.4 + n.y * 0.4 + Math.sin(l.x * 17) * 0.08));
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + 0.5;
      s.add(ball(6, 5), M(Math.cos(a) * 0.065, 0.36, 0.09 + Math.sin(a) * 0.05, 0, 0, 0, 0.026, 0.02, 0.026), col('#2b1c18'));
    }
    return s;
  },
  banana() {
    const s = new Shape(),
      Y = tones('#c98a1e', '#ffd338', '#fff08a');
    for (const [z, y, t] of [
      [-0.13, 0.05, -0.3],
      [0, 0.02, 0],
      [0.13, 0, 0.3],
    ])
      s.add(
        tube(
          [
            [-0.25, 0.32, 0],
            [-0.2, 0.15, 0],
            [-0.03, 0.05, 0],
            [0.16, 0.08, 0],
            [0.3, 0.21, 0],
          ],
          [0.026, 0.056, 0.066, 0.052, 0.014],
          7,
        ),
        M(0, y, z * 0.95, 0, t, 0),
        (l, n) => (l.x > 0.26 ? col('#5a3b20') : Y(0.42 + n.y * 0.5)),
      );
    return s.add(ball(6, 5), M(-0.25, 0.35, 0, 0, 0, 0, 0.05, 0.06, 0.09), col('#6b4526'));
  },
  mango() {
    const s = new Shape(),
      O = tones('#d8483a', '#ff9a3a', '#ffd35a');
    return s
      .add(ball(11, 9), M(0, 0.17, 0, 0, 0, 0.25, 0.2, 0.17, 0.165), (l, n) => O(0.5 + n.y * 0.3 - l.x * 0.35))
      .add(
        tube(
          [
            [0.02, 0.32, 0],
            [0.04, 0.4, 0],
          ],
          [0.02, 0.016],
          5,
        ),
        M(),
        col('#5a3b28'),
      )
      .add(ball(7, 5), M(0.13, 0.4, 0, 0, 0, -0.3, 0.12, 0.02, 0.05), col('#5a983e'));
  },
};

// ---- What things are made of: 1 rough stone, 2 wood grain lying down, 3 wood grain standing up, 4 skin with freckles, 5 shining metal, 6 earth, 7 scales, 8 leaf veins ----
const head = (low) => (x, y) => (y > low ? 5 : 3),
  TEX = {
    stick: 2,
    wood: 2,
    stone: 1,
    clay: 6,
    coal: 1,
    copper: 1,
    iron: 1,
    obsidian: 5,
    metal: 5,
    copperbar: 5,
    ironbar: 5,
    fibre: 8,
    seagrass: 8,
    coconut: 4,
    mango: 4,
    banana: 4,
    yam: 6,
    bakedyam: 6,
    pepper: 5,
    pineapple: 4,
    mushroom: 4,
    shell: 8,
    pearl: 5,
    crystal: 5,
    bench: 2,
    chest: 2,
    furnace: 1,
    bed: 2,
    table: 2,
    chair: 2,
    shelf: 2,
    rug: 8,
    plant: 8,
    lamp: 0,
    tank: 0,
    bream: 7,
    parrotfish: 7,
    carp: 7,
    goldcarp: 7,
    snapper: 7,
    flyingfish: 7,
    emberperch: 7,
    grouper: 7,
    char: 7,
    petalfish: 7,
    lanternfish: 7,
    eel: 7,
    squid: 7,
    ray: 7,
    catfish: 7,
    grilled: 7,
    skewer: 4,
    salad: 4,
    stew: 4,
    curry: 4,
    soup: 4,
    glowsoup: 4,
    lantern: (x, y) => (y > 0.16 || y < -0.12 ? 5 : 0),
    torch: (x, y) => (y > 0.24 ? 0 : 3),
    rod: 3,
    axe: head(0.18),
    copperaxe: head(0.18),
    blackaxe: head(0.18),
    pick: head(0.18),
    copperpick: head(0.18),
    ironpick: head(0.18),
    emberpick: head(0.18),
    pearlcharm: 5,
    tidecharm: 5,
    windcharm: 5,
    embercharm: 5,
  };
export function textured(g, kind, tex = TEX[kind] || 0) {
  const p = g.attributes.position,
    a = new Float32Array(p.count),
    t = tex;
  for (let i = 0; i < p.count; i++) a[i] = typeof t === 'function' ? t(p.getX(i), p.getY(i)) : t;
  g.setAttribute('aTex', new THREE.BufferAttribute(a, 1));
  g.setAttribute('aAt', p.clone());
  return g;
}
// Small square marks fixed to the thing itself, so they never swim as it turns.
export const itemMaterial = (plain) =>
  material(
    { vertexColors: true, side: THREE.DoubleSide },
    {
      plain,
      vertexHead: 'attribute float aTex; attribute vec3 aAt; varying float vTex; varying vec3 vAt;',
      vertex: 'vTex = aTex; vAt = aAt;',
      head: `varying float vTex; varying vec3 vAt;
  float bit(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }`,
      colour: `{ vec3 c = floor(vAt * 23. + .01), k = vec3(1.); float h = bit(c + 40.); int t = int(vTex + .5);
    if (t == 1) k *= h < .16 ? .72 : h > .84 ? 1.26 : 1.;
    else if (t == 2 || t == 3) { vec3 g = t == 2 ? vec3(floor(vAt.x * 5.), floor(vAt.yz * 27.)) : vec3(floor(vAt.x * 27.), floor(vAt.y * 5.), floor(vAt.z * 27.)); float s = bit(g + 60.); k *= s < .3 ? .78 : s > .78 ? 1.16 : 1.; }
    else if (t == 4) k *= h > .88 ? 1.2 : h < .07 ? .82 : 1.;
    else if (t == 5) { float s = fract((vAt.x + vAt.y * .8 - vAt.z * .5) * 2.6 + .15); k *= s > .84 ? 1.42 : s > .7 && s < .76 ? 1.22 : s < .22 ? .88 : 1.; }
    else if (t == 6) k *= h < .2 ? .8 : h > .9 ? 1.16 : 1.;
    else if (t == 7) { vec2 q = vec2(vAt.x * 15., vAt.y * 17.); q.x += mod(floor(q.y), 2.) * .5; k *= fract(q.x) < .3 && fract(q.y) < .6 ? .8 : 1.04; }
    else if (t == 8) k *= fract(vAt.y * 7. + abs(vAt.x) * 3.) < .24 ? .85 : 1.05;
    diffuseColor.rgb *= k; }`,
    },
  );
// What each station gains at level 2 and level 3, on top of what was there.
const JEWEL = (l, n) => tones('#7a4fc0', '#c79aff', '#ffffff')(0.3 + n.z * 0.4 + l.y * 0.8),
  GOLD = tones('#a8641e', '#f0b43a', '#ffe89a'),
  JAR = ['#e0382a', '#f2c65a', '#4f9c3e', '#5c94d8', '#c79aff'];
const EXTRAS = {
  bench: [
    (s) => {
      s.add(box(1.34, 0.72, 0.06), M(0, 1.12, -0.32), grain);
      for (const [x, h] of [
        [-0.45, 0.4],
        [-0.2, 0.32],
        [0.1, 0.44],
      ])
        s.add(
          tube(
            [
              [x, 0.92, -0.26],
              [x, 0.92 + h, -0.26],
            ],
            [0.022, 0.022],
            5,
          ),
          M(),
          WOOD(0.8).clone(),
        ).add(box(0.17, 0.09, 0.05), M(x, 0.92 + h, -0.25), shade(IRON));
      s.add(box(1.36, 0.06, 0.08), M(0, 1.5, -0.32), shade(COPPER));
    },
    (s) => {
      s.add(box(0.26, 0.2, 0.2), M(0.48, 0.82, 0.12), shade(IRON)).add(
        tube(
          [
            [0.48, 0.84, 0.2],
            [0.48, 0.84, 0.42],
          ],
          [0.03, 0.03],
          6,
        ),
        M(),
        shade(IRON),
      );
      for (const x of [-0.6, 0.6]) s.add(crystal(0.3, 0.07, 0.09), M(x, 1.5, -0.32), JEWEL);
    },
  ],
  furnace: [
    (s) => {
      for (const [y, r] of [
        [0.3, 0.6],
        [0.66, 0.53],
      ])
        s.add(
          tube(
            Array.from({ length: 17 }, (_, k) => [Math.cos((k / 16) * TAU) * r * 1.02, y, Math.sin((k / 16) * TAU) * r * 0.95]),
            Array(17).fill(0.035),
            5,
          ),
          M(),
          shade(COPPER),
        );
      s.add(
        tube(
          [
            [0, 1.25, -0.14],
            [0, 1.75, -0.15],
          ],
          [0.17, 0.2],
          9,
          0,
        ),
        M(),
        shade(COPPER),
      );
    },
    (s) => {
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI + Math.PI;
        s.add(
          crystal(0.42, 0.09, 0.12),
          M(Math.cos(a) * 0.62, 0.05, Math.sin(a) * 0.52, Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4),
          (l, n) => tones('#8f2712', '#ff7f2a', '#fff0a4')(0.3 + l.y + n.z * 0.2),
        );
      }
      s.add(
        tube(
          [
            [0, 1.74, -0.15],
            [0, 1.84, -0.15],
          ],
          [0.24, 0.24],
          10,
          0,
        ),
        M(),
        shade(GOLD),
      );
    },
  ],
  stove: [
    (s) => {
      s.add(box(0.95, 0.06, 0.26), M(-0.28, 1.62, -0.34), grain);
      for (let k = 0; k < 5; k++)
        s.add(
          tube(
            [
              [-0.64 + k * 0.18, 1.65, -0.34],
              [-0.64 + k * 0.18, 1.82, -0.34],
            ],
            [0.06, 0.055],
            8,
          ),
          M(),
          col(JAR[k]),
        );
      s.add(box(1.62, 0.05, 0.97), M(0, 0.76, 0), shade(COPPER));
    },
    (s) => {
      for (const [x, r] of [
        [-0.6, 0.12],
        [-0.3, 0.15],
        [0.02, 0.1],
      ])
        s.add(ball(10, 6), M(x, 1.42, -0.3, 0, 0, 0, r, r, 0.04), shade(GOLD)).add(
          tube(
            [
              [x, 1.42 + r, -0.3],
              [x, 1.6, -0.3],
            ],
            [0.014, 0.014],
            4,
          ),
          M(),
          shade(IRON),
        );
      s.add(crystal(0.26, 0.06, 0.08), M(0.7, 0.86, -0.3), JEWEL).add(
        tube(
          [
            [0.5, 2.28, -0.3],
            [0.5, 2.42, -0.3],
          ],
          [0.2, 0.2],
          10,
          0,
        ),
        M(),
        shade(GOLD),
      );
    },
  ],
  stash: [
    (s) => {
      for (const [x, w] of [
        [-0.45, 0.82],
        [0.46, 0.76],
      ])
        s.add(box(w, 0.5, 0.62), M(x, 1.23, 0), (l, n, p) => WOOD(0.5 + n.y * 0.2 + n.z * 0.12 + Math.sin(p.y * 38) * 0.05)).add(
          box(w * 0.3, 0.07, 0.05),
          M(x, 1.25, 0.33),
          shade(COPPER),
        );
    },
    (s) => {
      s.add(box(0.6, 0.4, 0.5), M(-0.42, 1.68, 0, 0, 0.2), (l, n) => WOOD(0.64 + n.y * 0.2))
        .add(ball(10, 8), M(0.42, 1.66, 0, 0, 0, 0, 0.26, 0.22, 0.24), (l, n) => tones('#6b4a2a', '#b08448', '#e0bc7c')(0.4 + n.y * 0.4))
        .add(
          tube(
            [
              [0.42, 1.82, 0],
              [0.42, 1.98, 0],
            ],
            [0.07, 0.12],
            8,
          ),
          M(),
          CORD,
        );
      for (const x of [-0.9, 0.9]) s.add(box(0.06, 0.94, 0.8), M(x, 0.5, 0), shade(GOLD));
    },
  ],
};
const UPRIGHT = new Set(KINDS.filter((k) => ITEMS[k].tool || ITEMS[k].light)); // modelled standing up, so he can hold them; on the ground they lie down
export function buildItems(scene, bits) {
  const root = new THREE.Group();
  scene.add(root);
  const more = {},
    geo = {},
    BIG = {
      stick: 1.35,
      stone: 1.45,
      fibre: 1.3,
      clay: 1.4,
      metal: 1.4,
      coconut: 1,
      banana: 1.35,
      mango: 1.2,
      wood: 1.2,
      bench: 1,
      furnace: 1,
      chest: 1,
      bed: 1,
      wheel: 1,
      coral: 1.6,
      armchair: 1,
      fountain: 1,
      mosspot: 1,
      goldacorn: 1,
      stove: 1,
      stash: 1,
      moonflower: 1.7,
      table: 1,
      chair: 1,
      rug: 1,
      shelf: 1,
      plant: 1,
      lamp: 1,
      tank: 1,
      shell: 1.5,
      pearl: 1.4,
      seagrass: 1.5,
      obsidian: 1.5,
      pepper: 1.35,
      yam: 1.35,
      pineapple: 1.15,
    }; // a little larger than life, so they stand out
  for (const k of KINDS) {
    geo[k] = textured(shapes[k]().geometry(), k);
    if (UPRIGHT.has(k)) geo[k].rotateZ(Math.PI / 2 - 0.12).translate(0, 0.09, 0);
    else {
      const b = BIG[k] || 1.15;
      geo[k].scale(b, b, b);
    }
  }
  const look = itemMaterial(false),
    indoors = itemMaterial(true),
    q = new THREE.Quaternion(),
    n = new THREE.Vector3();
  const made = (kind, size = 1) => {
    const m = new THREE.Mesh(geo[kind], look);
    m.castShadow = m.receiveShadow = true;
    m.scale.setScalar(size);
    m.visible = false;
    root.add(m);
    return m;
  };
  const lying = finds.map((f) => {
    const m = made(f.kind),
      [a, b] = gradient(f.x, f.z);
    m.position.set(f.x, f.y, f.z);
    if (f.kind !== 'fibre') m.quaternion.setFromUnitVectors(UP, n.set(-a, 1, -b).normalize());
    m.quaternion.multiply(q.setFromAxisAngle(UP, f.turn));
    return { f, m, size: isHere(f) ? 1 : 0 };
  });
  const mineish = (o) => (o.b.depth ? indoors : look),
    spare = {},
    flying = [],
    borrow = (kind) => {
      const all = (spare[kind] ||= []);
      return all.pop() || made(kind);
    },
    back = (kind, m) => {
      m.visible = false;
      m.scale.setScalar(1);
      spare[kind].push(m);
    };
  const tumbling = new Map(),
    stood = new Map();
  let dish = null,
    turn = 0;
  // The old chests on this island. An opened one tips its lid back.
  const old = CHESTS.map((c) => {
    const m = made('chest');
    m.position.set(c.x, chestY(c) - 0.03, c.z);
    m.rotation.y = Math.atan2(34 - c.x, 36 - c.z);
    m.visible = true;
    return m;
  });
  const sackShape = (() => {
    const s = new Shape(),
      T = tones('#6b4a2a', '#b08448', '#e0bc7c');
    s.add(ball(12, 9), M(0, 0.34, 0, 0, 0, 0, 0.42, 0.38, 0.36), (l, n) => T(0.4 + n.y * 0.35 + Math.sin(l.x * 9) * 0.05)).add(
      tube(
        [
          [0, 0.62, 0],
          [0, 0.72, 0],
          [0.03, 0.92, 0],
        ],
        [0.2, 0.1, 0.2],
        9,
      ),
      M(),
      (l, n) => T(0.5 + n.y * 0.3),
    );
    return s.add(
      tube(
        Array.from({ length: 11 }, (_, k) => [Math.cos((k / 10) * TAU) * 0.12, 0.72, Math.sin((k / 10) * TAU) * 0.12]),
        Array(11).fill(0.035),
        5,
      ),
      M(),
      CORD,
    );
  })();
  let sacks = [];
  return {
    root,
    // The bags left where he fell.
    sacks(list) {
      for (const o of sacks) root.remove(o.m);
      sacks = list.map((o) => {
        const m = new THREE.Mesh(sackShape.geometry(), mineish(o));
        m.position.set(o.x, o.y, o.z);
        m.castShadow = true;
        root.add(m);
        return { m, ...o };
      });
    },
    // One thing flies from the ground into his backpack.
    fly(kind, x, y, z) {
      flying.push({ kind, m: borrow(kind), x, y, z, t: 0 });
    },
    update(dt, player, under = false) {
      for (const o of sacks)
        if (Math.random() < dt * 9)
          bits.add(o.x + (Math.random() - 0.5) * 0.3, o.y + 0.9, o.z + (Math.random() - 0.5) * 0.3, {
            hues: ['#fff3cf', '#ffd96a'],
            out: 0.04,
            up: 1.7,
            pull: 0,
            life: 1.7,
            size: 3,
          });
      old.forEach((m, i) => {
        const was = player.opened.includes(i);
        m.visible = !under;
        m.rotation.x = was ? -0.22 : 0;
        if (!under && !was && Math.random() < dt * 1.2)
          bits.add(CHESTS[i].x + (Math.random() - 0.5), m.position.y + 0.9, CHESTS[i].z + (Math.random() - 0.5), {
            hues: ['#fff3cf', '#ffd96a', '#7deccb'],
            out: 0.1,
            up: 0.7,
            pull: 0,
            life: 1.1,
            size: 2.8,
          });
      });
      // Benches and furnaces he has put down. The furnace smokes a little.
      for (const [b, m] of stood)
        if (!player.built.includes(b)) {
          root.remove(m);
          stood.delete(b);
        }
      for (const b of player.built) {
        let m = stood.get(b);
        if (!m) {
          m = made(b.kind);
          m.material = look;
          stood.set(b, m);
          m.up_ = 0;
        }
        m.up_ = Math.min(1, m.up_ + dt * 5);
        m.visible = !under;
        m.position.set(b.x, b.y - 0.03, b.z);
        m.rotation.y = b.turn;
        m.scale.setScalar(0.6 + 0.4 * m.up_ + Math.sin(m.up_ * Math.PI) * 0.12);
        if (!under && b.kind === 'furnace' && Math.random() < dt * (b.job?.n ? 9 : 1.2))
          bits.add(b.x - Math.sin(b.turn) * 0.14, b.y + 1.4, b.z - Math.cos(b.turn) * 0.14, {
            hues: ['#8f8a94', '#b7b0a8'],
            out: 0.12,
            up: 0.8,
            pull: -0.2,
            life: 1.6,
            size: 3.4,
          });
      }
      // Dinner on the fire: it turns as it cooks, and hops and sparkles when it is ready.
      {
        const j = player.hearth?.job;
        if (dish && dish.kind !== j?.make) {
          back(dish.kind, dish.m);
          dish = null;
        }
        if (j && !dish) {
          spare[j.make] ||= [];
          dish = { kind: j.make, m: borrow(j.make) };
        }
        if (dish) {
          turn += dt;
          const y = height(FIRE.x, FIRE.z),
            ready = j.done && !j.n;
          dish.m.visible = !under;
          dish.m.position.set(FIRE.x, y + 1.02 + (ready ? Math.abs(Math.sin(turn * 4)) * 0.14 : 0), FIRE.z);
          dish.m.rotation.set(0, turn * (ready ? 0.5 : 1.6), 0);
          dish.m.scale.setScalar(0.95);
          if (!under && Math.random() < dt * (ready ? 5 : 3))
            bits.add(FIRE.x + (Math.random() - 0.5) * 0.4, y + 1.3, FIRE.z + (Math.random() - 0.5) * 0.4, {
              hues: ready ? ['#fff3cf', '#ffd96a'] : ['#d8d0c8', '#b7b0a8'],
              out: 0.15,
              up: 0.8,
              pull: -0.1,
              life: 1,
              size: 2.8,
            });
        }
      }
      if (under) for (const o of lying) o.m.visible = false;
      else
        for (const o of lying) {
          const here = isHere(o.f);
          if (here && o.f.night && Math.random() < dt * 1.6 && Math.abs(o.f.x - player.x) + Math.abs(o.f.z - player.z) < 24)
            bits.add(o.f.x + (Math.random() - 0.5) * 0.5, o.f.y + 0.6, o.f.z + (Math.random() - 0.5) * 0.5, {
              hues: ['#ffffff', '#b4ccff'],
              out: 0.05,
              up: 0.5,
              pull: 0,
              life: 1.3,
              size: 2.6,
            });
          o.size += ((here ? 1 : 0) - o.size) * (here ? 1 - Math.exp(-dt * 6) : 1);
          const near = Math.abs(o.f.x - player.x) + Math.abs(o.f.z - player.z);
          o.m.visible = o.size > 0.02 && near < 42;
          if (o.m.visible) {
            o.m.scale.setScalar(o.size);
            if (here && near < 12 && Math.random() < dt * 0.5)
              bits.add(o.f.x + (Math.random() - 0.5) * 0.4, o.f.y + 0.35, o.f.z + (Math.random() - 0.5) * 0.4, {
                hues: ['#fff6d8', '#ffe9a8'],
                out: 0.05,
                up: 0.5,
                pull: 0.2,
                life: 0.7,
                size: 2.4,
              });
          }
        }
      for (const [o, m] of tumbling)
        if (!loose.includes(o)) {
          back(o.kind, m);
          tumbling.delete(o);
        }
      for (const o of loose) {
        let m = tumbling.get(o);
        if (!m) {
          spare[o.kind] ||= [];
          m = borrow(o.kind);
          tumbling.set(o, m);
        }
        m.visible = !under && Math.abs(o.x - player.x) + Math.abs(o.z - player.z) < 42;
        m.position.set(o.x, o.y, o.z);
        m.rotation.set(o.still ? 0 : o.age * 5, o.turn, 0);
      }
      for (let i = flying.length - 1; i >= 0; i--) {
        const f = flying[i];
        f.t += dt / 0.34;
        if (f.t >= 1) {
          back(f.kind, f.m);
          flying.splice(i, 1);
          continue;
        }
        const t = f.t * f.t * (3 - 2 * f.t),
          s = Math.sin(player.face),
          c = Math.cos(player.face);
        f.m.visible = true;
        f.m.position.set(
          f.x + (player.x - s * 0.2 - f.x) * t,
          f.y + (player.y + 1 - f.y) * t + Math.sin(t * Math.PI) * 0.75,
          f.z + (player.z - c * 0.2 - f.z) * t,
        );
        f.m.rotation.set(t * 3, t * 5, 0);
        f.m.scale.setScalar(1 - t * 0.65);
      }
    },
    // A copy of one thing, for the hut.
    model(kind, level = 1) {
      const m = new THREE.Mesh(geo[kind], indoors);
      m.castShadow = m.receiveShadow = true;
      for (let k = 2; k <= level && EXTRAS[kind]; k++) {
        const g = (more[kind + k] ||= (() => {
            const s = new Shape();
            EXTRAS[kind][k - 2](s);
            return textured(s.geometry(), kind, 0);
          })()),
          e = new THREE.Mesh(g, indoors);
        e.castShadow = e.receiveShadow = true;
        m.add(e);
      }
      return m;
    },
  };
}
