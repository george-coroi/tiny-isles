// Draws the ruins you can rebuild, at whatever stage they have reached, and what is growing in the garden.
import * as THREE from 'three';
import { SITES, stage, finished, bedAt, CROPS, DONE } from './sites.js';
import { height, bare, rng, noise, CAVE } from './world.js';
import { material, col } from './look.js';
import { Shape, ball, tube, crystal, lens, M, tones } from './life.js';
import { box, shapes } from './itemlook.js';
import { roof } from './isleruins.js';

const TAU = Math.PI * 2,
  WOOD = tones('#5a3b28', '#9a6a44', '#cf9f66'),
  NEW = tones('#7a4e30', '#c08a52', '#edc488'),
  ROCK = tones('#5f6470', '#9a988b', '#d6ccac'),
  CREAM = tones('#77706a', '#b3a58c', '#f0e4c4'),
  THATCH = tones('#8a6a3a', '#c9a25a', '#efd590'),
  TILE = tones('#8f3626', '#cf5a38', '#f09060'),
  RED = tones('#7a221c', '#b83a2c', '#e8694a'),
  DARK = tones('#17151b', '#37333d', '#77707c'),
  SOIL = tones('#3f2a22', '#6b4732', '#94694a');
const old = (l, n, p) => WOOD(0.36 + n.y * 0.3 + n.z * 0.12 + Math.sin(p.y * 11 + p.x * 5) * 0.06),
  fresh = (l, n, p) => NEW(0.42 + n.y * 0.28 + n.z * 0.14 + Math.sin(p.x * 7 + p.z * 5) * 0.05),
  rock = (T) => (l, n, p) => T(0.4 + n.y * 0.3 + n.z * 0.12 + noise(p.x * 3, p.y * 4 + p.z * 3) * 0.16),
  straw = (l, n, p) => THATCH(0.36 + n.y * 0.22 + n.z * 0.12 + noise(p.x * 6, p.y * 3 + p.z * 6) * 0.26);

// A thatched roof: rows of straw bundles over a dark underside, with a rolled ridge.
// tiles: rounded red ones in straight lines instead.
function thatch(s, w, d, h, at, tiles = false) {
  const COAT = tiles ? TILE : THATCH,
    wild = tiles ? 0 : 1;
  const a = w / 2,
    b = d / 2,
    r = Math.max(0.1, a - b * 0.9),
    rows = 7,
    pick = rng(31);
  s.add(roof(w - 0.3, d - 0.3, h - 0.12), at, COAT(0.05).clone());
  const side = (p0, p1, q1, q0, turn) => {
    for (let k = 0; k < rows; k++) {
      const v = k / rows,
        m = (x, y) => x.map((e, i) => e + (y[i] - e) * v),
        A = m(p0, q0),
        B = m(p1, q1),
        long = Math.hypot(B[0] - A[0], B[2] - A[2]),
        n = Math.max(1, Math.round(long / 0.27)),
        tone = 0.3 + (k % 2) * 0.09;
      for (let i = 0; i <= n; i++) {
        const t = i / n,
          g = pick(),
          out = turn === 0 ? b : a - r,
          fall = Math.atan2(h, out);
        s.add(
          ball(5, 4),
          at
            .clone()
            .multiply(M(A[0] + (B[0] - A[0]) * t, A[1] + 0.03 + g * 0.03 * wild, A[2] + (B[2] - A[2]) * t, 0, turn, 0))
            .multiply(M(0, 0, 0, fall, 0, (g - 0.5) * 0.2 * wild, tiles ? 0.125 : 0.17, 0.07, 0.34 + g * 0.07 * wild)),
          (l, nn) => COAT(tone + g * (tiles ? 0.14 : 0.3) + nn.y * 0.22 - l.z * 0.16),
        );
      }
    }
  };
  side([-a, 0, b], [a, 0, b], [r, h, 0], [-r, h, 0], 0);
  side([a, 0, -b], [-a, 0, -b], [-r, h, 0], [r, h, 0], Math.PI);
  side([a, 0, b], [a, 0, -b], [r, h, 0], [r, h, 0], Math.PI / 2);
  side([-a, 0, -b], [-a, 0, b], [-r, h, 0], [-r, h, 0], -Math.PI / 2);
  s.add(
    tube(
      [
        [-r - 0.25, h + 0.02, 0],
        [r + 0.25, h + 0.02, 0],
      ],
      [0.16, 0.16],
      8,
    ),
    at,
    (l, n) => COAT(0.5 + n.y * 0.3 + Math.sin(l.x * 30) * 0.12),
  );
  if (!tiles)
    for (const x of [-r, 0, r])
      s.add(
        tube(
          [
            [x - 0.04, h + 0.02, 0],
            [x + 0.04, h + 0.02, 0],
          ],
          [0.185, 0.185],
          8,
        ),
        at,
        col('#8a5230'),
      );
}
const draw = {
  // A cabin on a plank floor. fish: the shack on Ring Isle, with nets and racks.
  hut(s, on, k, r, fish) {
    const plank = k ? fresh : old;
    for (let i = -5; i <= 5; i++)
      if (k || (i * 7 + 20) % 3)
        s.add(
          box(0.39, 0.12, 3.5),
          on(i * 0.42, 0.28 - (k ? 0 : r() * 0.16), k ? 0 : (r() - 0.5) * 0.4, 0, k ? 0 : (r() - 0.5) * 0.16, 0),
          plank,
        );
    for (const [x, z, h] of [
      [-2.2, -1.65, 1],
      [2.2, -1.65, 0.5],
      [2.2, 1.65, 0.8],
      [-2.2, 1.65, 0.35],
      [0.85, 1.65, 0],
      [-0.85, 1.65, 0],
    ])
      if (k || h)
        s.add(
          tube(
            [
              [0, -0.4, 0],
              [0, k ? 2.35 : 2.35 * h, 0],
            ],
            [0.13, 0.12],
            7,
            0,
          ),
          on(x, 0.2, z, 0, 0, k ? 0 : (r() - 0.5) * 0.16),
          plank,
        );
    if (!k) {
      s.add(
        tube(
          [
            [-2, 0.45, -0.4],
            [0.6, 0.6, 1],
          ],
          [0.1, 0.09],
          6,
        ),
        on(0, 0, 0),
        old,
      ).add(
        tube(
          [
            [0.4, 0.4, -1.2],
            [2.3, 0.9, 0.3],
          ],
          [0.1, 0.08],
          6,
        ),
        on(0, 0, 0),
        old,
      );
      for (let i = 0; i < 9; i++) s.add(ball(6, 4), on((r() - 0.5) * 6, 0.12, (r() - 0.5) * 5, 0, r() * 6, 0, 0.55, 0.12, 0.2), straw);
      return;
    }
    for (const z of [-1.65, 1.65]) s.add(box(4.8, 0.17, 0.17), on(0, 2.5, z), fresh);
    for (const x of [-2.2, 2.2]) s.add(box(0.17, 0.17, 3.5), on(x, 2.5, 0), fresh);
    if (k < 2) {
      for (const x of [-2.2, 2.2])
        s.add(
          tube(
            [
              [x, 0.5, -1.6],
              [x, 2.3, 1.6],
            ],
            [0.06, 0.06],
            5,
          ),
          on(0, 0, 0),
          fresh,
        );
      return;
    }
    const slat = (l, n, p) =>
      fresh(l, n, p)
        .clone()
        .multiplyScalar(0.88 + (Math.sin(l.y * 26) > 0 ? 0.14 : 0));
    s.add(box(4.4, 2.1, 0.12), on(0, 1.4, -1.6), slat)
      .add(box(0.12, 2.1, 3.2), on(-2.15, 1.4, 0), slat)
      .add(box(0.12, 2.1, 3.2), on(2.15, 1.4, 0), slat)
      .add(box(1.35, 2.1, 0.12), on(-1.5, 1.4, 1.6), slat)
      .add(box(1.35, 2.1, 0.12), on(1.5, 1.4, 1.6), slat);
    s.add(box(1.05, 1.85, 0.08), on(fish ? 0 : -0.35, 1.25, 1.75, 0, fish ? 0 : -0.7), (l, n) =>
      tones('#2f7f86', '#58aaa6', '#a8e0d0')(0.4 + n.z * 0.25 + (Math.abs(l.x) > 0.4 ? 0.15 : 0)),
    );
    for (const x of [-1.5, 1.5])
      s.add(box(0.62, 0.55, 0.05), on(x, 1.6, 1.68), col('#2c3350')).add(box(0.74, 0.09, 0.1), on(x, 1.28, 1.7), fresh);
    if (fish) {
      for (let i = 0; i < 9; i++)
        s.add(
          tube(
            [
              [2.35, 2.2, -1.4 + i * 0.32],
              [2.55, 1.3, -1.35 + i * 0.32],
              [2.4, 0.5, -1.3 + i * 0.32],
            ],
            [0.018, 0.018, 0.018],
            4,
          ),
          on(0, 0, 0),
          col('#e8dcc0'),
        );
      for (let i = 0; i < 4; i++)
        s.add(
          tube(
            [
              [2.38, 2 - i * 0.42, -1.5],
              [2.55, 1.9 - i * 0.42, 0],
              [2.38, 2 - i * 0.42, 1.4],
            ],
            [0.018, 0.018, 0.018],
            4,
          ),
          on(0, 0, 0),
          col('#e8dcc0'),
        );
    }
    if (k < 3) return;
    thatch(s, 5.9, 4.9, 2, on(0, 2.55, 0));
    for (const x of [-1.9, 1.9])
      s.add(
        tube(
          [
            [x, 0, 3.05],
            [x, 2.15, 2.95],
          ],
          [0.09, 0.08],
          6,
        ),
        on(0, 0, 0),
        fresh,
      );
    s.add(box(4.6, 0.1, 1.5), on(0, 0.24, 2.45), fresh);
    for (let i = 0; i <= 17; i++)
      for (let q = 0; q < 4; q++) {
        const g = r();
        s.add(
          ball(5, 4),
          on(-2.35 + i * 0.277, 2.5 - q * 0.1 + g * 0.03, 1.95 + q * 0.4, 0.24, 0, (g - 0.5) * 0.2, 0.17, 0.06, 0.32),
          (l, n) => THATCH(0.3 + (q % 2) * 0.09 + g * 0.3 + n.y * 0.22 - l.z * 0.16),
        );
      }
    s.add(ball(8, 6), on(1.9, 1.85, 3.2, 0, 0, 0, 0.13, 0.17, 0.13), col('#ffe08a'));
    if (!fish)
      s.add(
        tube(
          [
            [-1.8, 1.45, 3],
            [-0.5, 0.75, 3],
            [0.8, 1.35, 3],
          ],
          [0.05, 0.24, 0.05],
          7,
        ),
        on(0, 0, 0),
        (l, n) => col(Math.sin(l.x * 14) > 0 ? '#e2604a' : '#f6eed8'),
      );
    else
      for (let i = 0; i < 4; i++)
        s.add(ball(7, 5), on(-1.5 + i * 0.75, 1.75, 3.05, 0, 0, 0, 0.09, 0.26, 0.05), col(['#a9c4d8', '#38c4b4', '#d8c47a', '#ff9a8a'][i]));
  },
  shack(s, on, k, r) {
    draw.hut(s, on, k, r, true);
  },
  garden(s, on, k, r) {
    for (let i = 0; i < 6; i++) {
      const x = ((i % 3) - 1) * 1.7,
        z = i < 3 ? -0.95 : 0.95;
      if (k) {
        s.add(box(1.25, 0.16, 1.15), on(x, 0.1, z), (l, n, p) => SOIL(0.4 + n.y * 0.25 + noise(p.x * 8, p.z * 8) * 0.3));
        for (let q = 0; q < 14; q++) {
          const a = (q / 14) * TAU,
            c = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
          s.add(ball(6, 4), on(x + (Math.cos(a) / c) * 0.68, 0.12, z + (Math.sin(a) / c) * 0.63, 0, a, 0, 0.15, 0.13, 0.12), rock(ROCK));
        }
      } else
        for (let q = 0; q < 4; q++)
          s.add(ball(6, 4), on(x + (r() - 0.5) * 1.6, 0.06, z + (r() - 0.5) * 1.5, 0, r() * 6, 0, 0.16, 0.11, 0.13), rock(ROCK));
    }
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * TAU,
        c = Math.max(Math.abs(Math.cos(a)) / 3.4, Math.abs(Math.sin(a)) / 2.7),
        x = Math.cos(a) / c,
        z = Math.sin(a) / c;
      if (z > 2.3 && Math.abs(x) < 0.9) continue;
      if (k < 2 && r() < 0.6) continue;
      s.add(
        tube(
          [
            [0, -0.2, 0],
            [0, k < 2 ? 0.45 : 0.85, 0],
          ],
          [0.065, 0.05],
          5,
        ),
        on(x, 0, z, 0, 0, k < 2 ? (r() - 0.5) * 0.7 : 0),
        k < 2 ? old : fresh,
      );
    }
    if (k > 1)
      for (const h of [0.35, 0.68])
        for (const [a, b] of [
          [
            [-3.4, -2.7],
            [3.4, -2.7],
          ],
          [
            [-3.4, 2.7],
            [-0.9, 2.7],
          ],
          [
            [0.9, 2.7],
            [3.4, 2.7],
          ],
          [
            [-3.4, -2.7],
            [-3.4, 2.7],
          ],
          [
            [3.4, -2.7],
            [3.4, 2.7],
          ],
        ])
          s.add(
            tube(
              [
                [a[0], h, a[1]],
                [b[0], h, b[1]],
              ],
              [0.045, 0.045],
              5,
            ),
            on(0, 0, 0),
            fresh,
          );
    if (k > 2) {
      const cu = (l, n) => tones('#8f4a28', '#e08a4c', '#ffd2a0')(0.4 + n.y * 0.35);
      s.add(
        tube(
          [
            [-3, 0, -2.2],
            [-3, 1.25, -2.2],
            [-2.7, 1.4, -2],
            [-2.4, 1.2, -1.8],
          ],
          [0.08, 0.08, 0.08, 0.07],
          7,
        ),
        on(0, 0, 0),
        cu,
      )
        .add(ball(10, 5), on(-2.4, 0.2, -1.75, 0, 0, 0, 0.42, 0.22, 0.42), rock(ROCK))
        .add(ball(10, 4), on(-2.4, 0.36, -1.75, 0, 0, 0, 0.34, 0.05, 0.34), col('#45a999'))
        .add(box(5.4, 0.05, 0.2), on(0, 0.05, 0), col('#45a999'));
    }
  },
  gate(s, on, k, r) {
    // stands between the old pillars
    if (k < 1)
      for (let i = 0; i < 12; i++)
        s.add(ball(6, 4), on((r() - 0.5) * 5, 0.12, (r() - 0.5) * 2.4, r(), r() * 6, 0, 0.3 + r() * 0.2, 0.2, 0.25), rock(ROCK));
    if (k > 0 && k < 3)
      for (const x of [-1.5, 1.5])
        s.add(
          tube(
            [
              [x, 0, -0.5],
              [x, 3.9, -0.1],
            ],
            [0.09, 0.08],
            6,
          ),
          on(0, 0, 0),
          fresh,
        )
          .add(
            tube(
              [
                [x, 0, 0.7],
                [x, 3.9, 0.1],
              ],
              [0.09, 0.08],
              6,
            ),
            on(0, 0, 0),
            fresh,
          )
          .add(box(0.1, 0.1, 1.2), on(x, 1.4, 0.1), fresh);
    if (k > 1) s.add(box(6.6, 0.28, 1.7), on(0, 5, 0), fresh);
    thatch(s, 7.6, 2.9, 1.2, on(0, 5.15, 0), true);
    if (k > 2)
      for (const x of [-2.3, 2.3])
        s.add(crystal(0.75, 0.2, 0.25), on(x, 0.15, 0.95), (l, n) => tones('#1fa89c', '#7deccb', '#ffffff')(0.3 + n.z * 0.4 + l.y * 0.5));
  },
  lift(s, on, k, r) {
    if (k < 1) {
      s.add(
        tube(
          [
            [-1.2, 0.1, 0.6],
            [1, 0.25, 0.9],
          ],
          [0.1, 0.09],
          6,
        ),
        on(0, 0, 0),
        old,
      )
        .add(
          tube(
            [
              [-0.8, 0.1, 1.1],
              [0.9, 0.1, 0.4],
            ],
            [0.1, 0.08],
            6,
          ),
          on(0, 0, 0),
          old,
        )
        .add(
          tube(
            Array.from({ length: 13 }, (_, i) => [Math.cos((i / 12) * TAU) * 0.5, Math.sin((i / 12) * TAU) * 0.5, 0]),
            Array(13).fill(0.06),
            5,
          ),
          on(-1.3, 0.35, -0.2, -0.9),
          old,
        );
      return;
    }
    for (const e of [-1, 1])
      for (const f of [-1, 1])
        s.add(
          tube(
            [
              [e * 1.25, 0, f * 0.75],
              [e * 1.05, 2.5, 0],
            ],
            [0.1, 0.09],
            6,
          ),
          on(0, 0, 0),
          fresh,
        );
    s.add(
      tube(
        [
          [-1.25, 2.5, 0],
          [1.25, 2.5, 0],
        ],
        [0.11, 0.11],
        7,
      ),
      on(0, 0, 0),
      fresh,
    );
    if (k > 1) {
      const iron = (l, n) => tones('#5a3a32', '#9a6a4c', '#d9c0a0')(0.4 + n.y * 0.3);
      s.add(
        tube(
          Array.from({ length: 17 }, (_, i) => [Math.cos((i / 16) * TAU) * 0.5, Math.sin((i / 16) * TAU) * 0.5, 0]),
          Array(17).fill(0.065),
          6,
        ),
        on(0, 2.5, 0.05),
        iron,
      );
      for (let i = 0; i < 4; i++)
        s.add(
          tube(
            [
              [Math.cos(i * 0.785) * 0.48, Math.sin(i * 0.785) * 0.48, 0],
              [-Math.cos(i * 0.785) * 0.48, -Math.sin(i * 0.785) * 0.48, 0],
            ],
            [0.035, 0.035],
            4,
          ),
          on(0, 2.5, 0.05),
          iron,
        );
    }
    if (k > 2) {
      s.add(
        tube(
          [
            [0.5, 2.5, 0.05],
            [0.5, 1.2, 0.05],
          ],
          [0.035, 0.035],
          4,
        ),
        on(0, 0, 0),
        col('#e8dcc0'),
      );
      s.add(box(1.1, 0.1, 0.9), on(0.5, 0.18, 0.05), fresh);
      for (const x of [0, 1])
        for (const z of [-0.36, 0.46])
          s.add(
            tube(
              [
                [x, 0.2, z],
                [0.5 + (x - 0.5) * 0.8, 1.2, z * 0.8],
              ],
              [0.035, 0.035],
              4,
            ),
            on(0, 0, 0),
            fresh,
          );
      s.add(box(1, 0.08, 0.8), on(0.5, 1.2, 0.05), fresh);
      for (const e of [-1, 1]) s.add(ball(7, 5), on(e * 1.15, 2.2, 0.35, 0, 0, 0, 0.12, 0.16, 0.12), col('#ffe08a'));
    }
  },
  hall(s, on, k, r) {
    const red = (l, n) => RED(0.4 + n.z * 0.3 + n.y * 0.2);
    for (const [x, z] of [
      [-3, -2.2],
      [-1, -2.2],
      [1, -2.2],
      [3, -2.2],
      [-3, 2.2],
      [3, 2.2],
      [-1, 2.2],
      [1, 2.2],
    ]) {
      const h = k ? 3 : z < 0 ? 3 : x < -2 ? 2.4 : x > 2 ? 1.3 : 0;
      if (h)
        s.add(
          tube(
            [
              [0, 0, 0],
              [0, h, 0],
            ],
            [0.2, 0.18],
            8,
            0,
          ),
          on(x, 0, z),
          red,
        );
      s.add(box(0.6, 0.25, 0.6), on(x, 0.1, z), rock(CREAM));
    }
    s.add(box(6.8, 0.26, 0.3), on(0, 3.05, -2.2), red);
    if (k) {
      s.add(box(6.8, 0.26, 0.3), on(0, 3.05, 2.2), red);
      for (const x of [-3, 3]) s.add(box(0.26, 0.26, 4.6), on(x, 3.05, 0), red);
    }
    if (k < 2) thatch(s, 7.6, 3, 1.3, on(0, 3.2, -1.7, 0.1), true);
    else {
      thatch(s, 8.6, 6.4, 1.9, on(0, 3.2, 0), true);
      thatch(s, 4.6, 3.2, 1.2, on(0, 4.75, 0), true);
      for (const e of [-1, 1])
        s.add(
          tube(
            [
              [e * 1.2, 5.75, 0],
              [e * 1.7, 5.95, 0],
              [e * 1.95, 6.35, 0],
            ],
            [0.13, 0.11, 0.05],
            6,
          ),
          on(0, 0, 0),
          (l, n) => TILE(0.5 + n.y * 0.3),
        );
    }
    if (k < 1)
      for (let q = 0; q < 20; q++)
        s.add(box(0.36, 0.08, 0.28), on((r() - 0.3) * 6, 0.12, r() * 4 - 1, r() * 0.6, r() * 6, 0), (l, n) => TILE(0.35 + n.y * 0.35));
    if (k > 2) {
      for (const x of [-2, 2])
        s.add(box(0.9, 1.7, 0.05), on(x, 2.05, 2.35), (l, n) => col(Math.hypot(l.x, l.y * 0.5) < 0.24 ? '#fff0c0' : '#2f7f86')).add(
          ball(8, 6),
          on(x * 1.5, 2.4, 2.55, 0, 0, 0, 0.2, 0.26, 0.2),
          col('#ffd96a'),
        );
      s.add(box(2.6, 0.12, 0.3), on(0, 1.5, -2), fresh);
      [
        ['axe', -0.9],
        ['copperpick', -0.3],
        ['ironpick', 0.3],
        ['blackaxe', 0.9],
      ].forEach(([q, x]) => {
        const g = shapes[q]();
        const m = on(x, 1.45, -1.9);
        for (let i = 0; i < g.pos.length; i += 3) {
          const v = new THREE.Vector3(g.pos[i], g.pos[i + 1], g.pos[i + 2]).applyMatrix4(m),
            n = new THREE.Vector3(g.nor[i], g.nor[i + 1], g.nor[i + 2]).transformDirection(m);
          s.pos.push(v.x, v.y, v.z);
          s.nor.push(n.x, n.y, n.z);
          s.col.push(g.col[i], g.col[i + 1], g.col[i + 2]);
        }
        const b = s.pos.length / 3 - g.pos.length / 3;
        s.idx.push(...g.idx.map((t) => t + b));
      });
    }
  },
  forge(s, on, k, r) {
    const b = rock(DARK);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      if (Math.sin(a) > 0.75) continue;
      const h = k ? 1.5 : 0.35 + r() * 0.7;
      s.add(crystal(h, 0.44, 0.01), on(Math.cos(a) * 2.1, -0.2, Math.sin(a) * 1.7, 0, a), b);
    }
    s.add(box(1.7, k ? 1.1 : 0.7, 1.3), on(0, 0.3, -0.7), b);
    if (k < 1) {
      for (let i = 0; i < 9; i++) s.add(box(0.4, 0.25, 0.3), on((r() - 0.5) * 4, 0.1, (r() - 0.2) * 3, r(), r() * 6, 0), b);
      return;
    }
    if (k > 1) {
      for (let i = 0; i < 7; i++)
        s.add(box(1.25 - i * 0.09, 0.55, 1.05 - i * 0.08), on(0, 1.05 + i * 0.52, -0.95), (l, n, p) =>
          DARK(0.42 + n.y * 0.25 + n.z * 0.15 + (i % 2) * 0.09),
        );
      s.add(box(0.85, 0.12, 0.7), on(0, 4.5, -0.95), b);
    }
    if (k > 2) {
      s.add(ball(9, 6), on(0, 0.62, -0.02, 0, 0, 0, 0.42, 0.34, 0.16), (l, n) =>
        tones('#cf4a1a', '#ff9a3a', '#fff0a4')(0.35 + n.z * 0.4 + l.y * 0.4),
      );
      const iron = (l, n) => tones('#3a4150', '#77839a', '#d0dbe6')(0.4 + n.y * 0.35);
      s.add(box(0.4, 0.5, 0.35), on(1.1, 0.2, 0.75), b)
        .add(box(0.75, 0.2, 0.32), on(1.1, 0.55, 0.75), iron)
        .add(
          tube(
            [
              [0.72, 0.58, 0.75],
              [0.45, 0.56, 0.75],
            ],
            [0.09, 0.02],
            6,
          ),
          on(0, 0, 0),
          iron,
        );
    } else s.add(ball(9, 6), on(0, 0.62, -0.02, 0, 0, 0, 0.42, 0.34, 0.14), col('#0d0b12'));
  },
  sign(s, on) {
    s.add(
      tube(
        [
          [0, 0, 0],
          [0, 1.05, 0],
        ],
        [0.06, 0.055],
        6,
      ),
      on(0, 0, 0),
      fresh,
    )
      .add(box(0.78, 0.55, 0.08), on(0, 1.15, 0.05), fresh)
      .add(
        tube(
          [
            [-0.12, 1, 0.12],
            [0.1, 1.24, 0.12],
          ],
          [0.032, 0.032],
          5,
        ),
        on(0, 0, 0),
        col('#4a2c20'),
      )
      .add(box(0.3, 0.13, 0.08), on(0.12, 1.27, 0.12, 0, 0, -0.75), col('#5f6470'));
  },
};

export function buildSites(scene, bits) {
  const look = material({ vertexColors: true, side: THREE.DoubleSide }),
    lamps = [],
    all = SITES.map((s, i) => {
      const m = new THREE.Mesh(new THREE.BufferGeometry(), look);
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      scene.add(m);
      return { s, m, was: -1, up: 1, i };
    });
  const glowA = new THREE.Color('#7deccb'),
    portal = new THREE.Mesh(
      new THREE.PlaneGeometry(3.7, 3.7, 14, 14),
      new THREE.MeshBasicMaterial({ color: '#7deccb', transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false }),
    );
  portal.visible = false;
  scene.add(portal);
  const green = {},
    leafy = ['#1f6b3a', '#4f9c3e', '#b0dc5a'];
  // A plant in three sizes: a sprout, half grown, and ripe with its crop showing.
  const sprout = (kind, size) => {
    const k = kind + size;
    if (green[k]) return green[k];
    const s = new Shape(),
      G = tones(...(kind === 'mushroom' ? ['#2f9c9c', '#7deccb', '#e0fff0'] : leafy)),
      h = [0.22, 0.5, 0.72][size],
      n = [4, 7, 10][size];
    for (const [X, Z] of [
      [-0.3, -0.25],
      [0.3, -0.2],
      [0, 0.27],
    ]) {
      for (let i = 0; i < n; i++) {
        const a = i * 2.4 + X * 9,
          o = h * 0.5;
        s.add(
          tube(
            [
              [X, 0.1, Z],
              [X + Math.cos(a) * o * 0.5, 0.1 + h * 0.75, Z + Math.sin(a) * o * 0.5],
              [X + Math.cos(a) * o, 0.1 + h, Z + Math.sin(a) * o],
            ],
            [0.03, 0.045, 0.01],
            5,
          ),
          M(),
          (l) => G(l.y * 1.3),
        );
      }
      if (size === 2) {
        const c = shapes[kind === 'fibre' ? 'fibre' : kind](),
          b = s.pos.length / 3,
          q = 0.62;
        for (let i = 0; i < c.pos.length; i += 3) {
          s.pos.push(X + c.pos[i] * q, 0.28 + c.pos[i + 1] * q, Z + c.pos[i + 2] * q);
          s.nor.push(c.nor[i], c.nor[i + 1], c.nor[i + 2]);
          s.col.push(c.col[i], c.col[i + 1], c.col[i + 2]);
        }
        s.idx.push(...c.idx.map((t) => t + b));
      }
    }
    return (green[k] = s.geometry());
  };
  const beds = Array.from({ length: SITES.some((s) => s.key === 'garden') ? 6 : 0 }, (_, i) => {
    const m = new THREE.Mesh(new THREE.BufferGeometry(), look),
      b = bedAt(i);
    m.position.set(b.x, height(b.x, b.z), b.z);
    m.rotation.y = i * 1.3;
    m.castShadow = true;
    m.visible = false;
    scene.add(m);
    return { m, was: '' };
  });
  return (dt, time, p, under) => {
    for (const o of all) {
      const { s, m } = o,
        k = stage(p, s.key),
        y = s.key === 'lift' ? CAVE.floor : s.key === 'gate' ? Math.min(bare(s.x - 1, s.z), bare(s.x + 1, s.z)) : bare(s.x, s.z);
      if (k !== o.was) {
        const shape = new Shape(),
          r = rng(o.i * 77 + 5),
          at = M(0, 0, 0, 0, s.turn),
          on = (X, Y, Z, a = 0, b = 0, c = 0, sx = 1, sy = sx, sz = sx) => at.clone().multiply(M(X, Y, Z, a, b, c, sx, sy, sz));
        draw[s.key](shape, on, k, r);
        if (k < DONE) {
          const [X, Z] = s.sign,
            dy = (s.key === 'lift' ? CAVE.floor : height(s.x + X, s.z + Z)) - y;
          draw.sign(shape, (a, b, c, d = 0, e = 0, f = 0) => M(X, dy, Z, 0, 0.785).multiply(M(a, b, c, d, e, f)));
        }
        m.geometry.dispose();
        m.geometry = shape.geometry();
        m.position.set(s.x, y, s.z);
        if (o.was >= 0) {
          o.up = 0;
          for (let q = 0; q < 46; q++) {
            const a = Math.random() * TAU,
              d = 1.4 + Math.random() * 1.8;
            bits.add(s.x + Math.cos(a) * d, y + Math.random() * 1.6, s.z + Math.sin(a) * d, {
              hues: ['#e8dcc0', '#c4a878', '#fff3cf'],
              out: 1.4,
              up: 1.6,
              pull: 3,
              life: 1,
              size: 4.4,
            });
          }
        }
        o.was = k;
      }
      o.up = Math.min(1, o.up + dt * 2.6);
      const e = 1 - (1 - o.up) ** 3;
      m.scale.set(1, 0.72 + 0.28 * e + Math.sin(o.up * Math.PI) * 0.09, 1);
      m.visible = !under;
      if (k === DONE && !under && Math.hypot(s.x - p.x, s.z - p.z) < 30) {
        if (s.key === 'forge' && Math.random() < dt * 7) {
          const q = Math.random() < 0.5;
          bits.add(s.x + Math.sin(s.turn) * -0.95, y + 4.7, s.z - Math.cos(s.turn) * 0.95, {
            hues: q ? ['#ffb94a', '#ff7f2a'] : ['#6a646c', '#8f8a94'],
            out: 0.3,
            up: 1.3,
            pull: q ? 0.6 : -0.3,
            life: 1.6,
            size: q ? 2.6 : 4.4,
          });
        }
        if (s.key === 'gate' && Math.random() < dt * 8)
          bits.add(s.x + (Math.random() - 0.5) * 3.2, y + 0.3 + Math.random() * 3, s.z, {
            hues: ['#e0fff0', '#7deccb'],
            out: 0.3,
            up: 0.6,
            pull: -0.1,
            life: 1.1,
            size: 2.8,
          });
      }
    }
    const g = SITES.find((s) => s.key === 'gate');
    portal.visible = !!g && !under && finished(p, 'gate');
    if (portal.visible) {
      const y = Math.min(bare(g.x - 1, g.z), bare(g.x + 1, g.z));
      portal.position.set(g.x, y + 1.95, g.z);
      portal.rotation.y = g.turn;
      portal.material.opacity = 0.5 + Math.sin(time * 1.7) * 0.07;
      const a = portal.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(time * 1.9 + a.getX(i) * 2.1 + a.getY(i) * 1.6) * 0.09);
      a.needsUpdate = true;
    }
    beds.forEach((o, i) => {
      const b = p.beds?.[i],
        size = b ? (b.left <= 0 ? 2 : b.left < CROPS[b.kind].secs * 0.55 ? 1 : 0) : -1,
        key = b ? b.kind + size : '';
      if (key !== o.was) {
        o.was = key;
        if (b) o.m.geometry = sprout(b.kind, size);
      }
      o.m.visible = !!b && !under;
      if (size === 2 && !under && Math.random() < dt * 0.8) {
        const q = o.m.position;
        bits.add(q.x + (Math.random() - 0.5), q.y + 0.9, q.z + (Math.random() - 0.5), {
          hues: ['#fff3cf', '#ffd96a'],
          out: 0.05,
          up: 0.6,
          pull: 0,
          life: 0.8,
          size: 2.6,
        });
      }
    });
  };
}
