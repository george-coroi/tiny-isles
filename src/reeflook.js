// Draws the coral reef on Ring Isle: corals, an arch, two wrecks, and everything that lives there.
import * as THREE from 'three';
import { REEF, CHESTS, WRECKS, bare, gradient, rng, noise, smooth } from './world.js';
import { finds } from './items.js';
import { LANTERNS, HUSH } from './hush.js';
const lidAt = (d) => ({ x: HUSH.x + Math.sin(HUSH.face) * d, z: HUSH.z + Math.cos(HUSH.face) * d }); // kept clear in front of her too
import { material, col } from './look.js';
import { Shape, Zoo, ball, tube, lens, M, tones } from './life.js';

const TAU = Math.PI * 2;
export const REEF_LIFE = {
  clown: { name: 'Clownfish', hint: 'It never goes far from its anemone.' },
  seahorse: { name: 'Seahorse', hint: 'Holding on tight among the tall weed.' },
  octopus: { name: 'Octopus', hint: 'It likes old ships.' },
  manta: { name: 'Manta ray', hint: 'Circling the blue hole.' },
  jelly: { name: 'Moon jelly', hint: 'Rises from the deep at night.' },
};
const k = 1.12,
  lively = (...hex) => tones(...hex.map((h) => col(h).multiplyScalar(k))); // seen through blue water, so painted brighter than life
const HUES = [
  ['#a80f45', '#f0305e', '#ff9aa0'],
  ['#c03a08', '#ff6a1c', '#ffc070'],
  ['#5a18a8', '#9a3ce8', '#e09cff'],
  ['#c07c00', '#ffbe14', '#fff08a'],
  ['#b81a80', '#f050b8', '#ffb8e4'],
  ['#0f7a3a', '#46c84a', '#d0f890'],
].map((h) => lively(...h));
const STONE = lively('#3c4650', '#5e6a72', '#8c9894'),
  WEED = lively('#1c5a2a', '#4a9a3a', '#b8e060'),
  TIMBER = lively('#2e2420', '#5c4838', '#927a5c');

const grow = {
  branch(s, m, T, r) {
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + r() * 0.6,
        o = 0.25 + r() * 0.25,
        h = 0.55 + r() * 0.5,
        p = [Math.cos(a) * o, h, Math.sin(a) * o];
      s.add(tube([[0, 0, 0], [p[0] * 0.5, h * 0.55, p[2] * 0.5], p], [0.09, 0.07, 0.045], 5), m, (l) => T(0.2 + l.y * 0.8));
      for (const e of [-1, 1])
        s.add(
          tube(
            [
              [p[0] * 0.6, h * 0.62, p[2] * 0.6],
              [p[0] * 0.8 + Math.sin(a) * 0.2 * e, h * 0.95, p[2] * 0.8 - Math.cos(a) * 0.2 * e],
            ],
            [0.05, 0.03],
            5,
          ),
          m,
          (l) => T(0.3 + l.y * 0.8),
        );
    }
  },
  brain(s, m, T) {
    s.add(ball(14, 9), m.clone().multiply(M(0, 0.22, 0, 0, 0, 0, 0.46, 0.34, 0.43)), (l, n) =>
      T(0.42 + n.y * 0.25 + Math.sin(l.x * 13 + Math.sin(l.z * 9) * 2) * 0.16),
    );
  },
  fan(s, m, T, r) {
    s.add(
      tube(
        [
          [0, 0, 0],
          [0, 0.35, 0],
        ],
        [0.06, 0.04],
        5,
      ),
      m,
      T(0.2).clone(),
    ).add(ball(14, 10), m.clone().multiply(M(0, 0.85, 0, 0, 0, 0, 0.66, 0.6, 0.035)), (l) =>
      T(0.45 + Math.sin(Math.atan2(l.x, l.y + 1.1) * 26) * 0.22 + (Math.hypot(l.x, l.y) > 0.86 ? 0.25 : 0)),
    );
  },
  pipes(s, m, T, r) {
    for (let k = 0; k < 6; k++) {
      const a = k * 2.4,
        o = 0.1 + k * 0.05,
        h = 0.45 + r() * 0.65,
        x = Math.cos(a) * o,
        z = Math.sin(a) * o;
      s.add(
        tube(
          [
            [x, 0, z],
            [x * 1.3, h, z * 1.3],
          ],
          [0.09, 0.12],
          7,
          0,
        ),
        m,
        (l) => T(0.3 + l.y * 0.6),
      ).add(ball(7, 3), m.clone().multiply(M(x * 1.3, h, z * 1.3, 0, 0, 0, 0.085, 0.015, 0.085)), col('#20243c'));
    }
  },
  table(s, m, T) {
    s.add(
      tube(
        [
          [0, 0, 0],
          [0, 0.4, 0],
        ],
        [0.16, 0.1],
        7,
      ),
      m,
      T(0.15).clone(),
    ).add(ball(14, 5), m.clone().multiply(M(0, 0.46, 0, 0.08, 0, 0.06, 0.85, 0.09, 0.75)), (l, n) =>
      T(0.4 + n.y * 0.25 + noise(l.x * 9 + 5, l.z * 9) * 0.35),
    );
  },
  anemone(s, m, T, r) {
    for (let k = 0; k < 20; k++) {
      const a = k * 2.4,
        o = 0.06 + (k / 20) * 0.34;
      s.add(
        tube(
          [
            [Math.cos(a) * o * 0.7, 0, Math.sin(a) * o * 0.7],
            [Math.cos(a) * o, 0.22, Math.sin(a) * o],
            [Math.cos(a) * o * 1.5, 0.42 - o * 0.3, Math.sin(a) * o * 1.5],
          ],
          [0.045, 0.045, 0.05],
          5,
        ),
        m,
        (l) => (l.y > 0.36 - o * 0.3 ? T(0.95) : T(0.45)),
      );
    }
  },
  weed(s, m, T, r) {
    for (let k = 0; k < 4; k++) {
      const a = k * 1.7,
        h = 1.5 + r() * 1.3,
        x = Math.cos(a) * 0.22,
        z = Math.sin(a) * 0.22;
      s.add(
        tube(
          [
            [x, 0, z],
            [x + 0.14, h * 0.33, z],
            [x - 0.12, h * 0.66, z + 0.08],
            [x + 0.08, h, z],
          ],
          [0.05, 0.1, 0.09, 0.015],
          5,
        ),
        m,
        (l) => WEED(0.2 + (l.y / h) * 0.7),
      );
    }
  },
};

// The ribs and planks of an old ship, lying on one side.
function ship(s, { x, z, turn, tilt, long }) {
  const m = M(x, bare(x, z) + 0.1, z, 0, turn, tilt),
    wood = (l, n) => TIMBER(0.42 + n.y * 0.3 + Math.sin(l.x * 9 + l.z * 5) * 0.08),
    half = (u) => Math.sqrt(Math.max(0.03, 1 - Math.abs(u) ** 2.4)) * 1.35;
  s.add(
    tube(
      Array.from({ length: 9 }, (_, k) => [(k / 8 - 0.5) * long, 0.05 + Math.abs(k / 4 - 1) ** 3 * 1.1, 0]),
      Array(9).fill(0.12),
      6,
    ),
    m,
    wood,
  );
  for (let k = 0; k <= 10; k++) {
    const u = k / 5 - 1,
      w = half(u * 0.94);
    if (k === 6 || k === 3) continue;
    s.add(
      tube(
        [
          [(u * long) / 2, 1.35 + (k % 3) * 0.12, w],
          [(u * long) / 2, 0.6, w * 0.95],
          [(u * long) / 2, 0.1, 0],
          [(u * long) / 2, 0.6, -w * 0.95],
          [(u * long) / 2, 0.75 + (k % 4) * 0.2, -w],
        ],
        [0.05, 0.07, 0.08, 0.07, 0.05],
        5,
      ),
      m,
      wood,
    );
  }
  for (const e of [-1, 1])
    for (const [y, q] of [
      [0.35, 0.72],
      [0.62, 0.93],
      [0.9, 0.99],
      [1.18, 1],
    ]) {
      if (e < 0 && y > 0.7) continue;
      const from = y > 1 ? -0.55 : -0.92,
        to = y > 0.8 ? 0.4 : 0.92;
      s.add(
        tube(
          Array.from({ length: 7 }, (_, k) => {
            const u = from + ((to - from) * k) / 6;
            return [(u * long) / 2, y + Math.abs(u) ** 3 * 0.35, half(u) * q * e];
          }),
          Array(7).fill(0.1),
          4,
        ),
        m,
        wood,
      );
    }
  s.add(
    tube(
      [
        [-long * 0.1, 0.2, 0],
        [long * 0.05, 2.1, 0.5],
      ],
      [0.13, 0.09],
      7,
    ),
    m,
    wood,
  ).add(
    tube(
      [
        [long * 0.12, 0.9, -1.5],
        [long * 0.5, 0.35, -2.2],
      ],
      [0.1, 0.07],
      6,
    ),
    m,
    wood,
  );
}

export function buildReef(scene, bits) {
  if (REEF.r < 2) return null;
  const r = rng(404),
    s = new Shape(),
    homes = { clown: [], seahorse: [] },
    keep = [
      ...finds.filter((f) => f.deep),
      ...CHESTS.filter((c) => c.deep),
      ...WRECKS,
      ...LANTERNS,
      HUSH,
      lidAt(-0.6),
      lidAt(1),
      lidAt(2.6),
      lidAt(4),
    ];
  let made = 0;
  for (let k = 0; k < 5000 && made < 270; k++) {
    const a = r() * TAU,
      d = Math.sqrt(r()) * (REEF.r + 1),
      x = REEF.x + Math.cos(a) * d,
      z = REEF.z + Math.sin(a) * d,
      y = bare(x, z),
      g = Math.hypot(...gradient(x, z));
    if (y > -1.5 || g > 1.1 || keep.some((o) => Math.hypot(o.x - x, o.z - z) < (o.long ? 3.4 : 1.1)) || noise(x * 0.3 + 60, z * 0.3) < 0.36)
      continue;
    const spot = noise(x * 0.16 + 20, z * 0.16 + 4),
      kinds =
        y < -7
          ? ['pipes', 'fan', 'rock']
          : spot > 0.6
            ? ['branch', 'branch', 'branch', 'table', 'anemone', 'pipes']
            : spot > 0.42
              ? ['fan', 'pipes', 'brain', 'branch']
              : ['weed', 'weed', 'branch', 'brain', 'rock', 'anemone', 'fan'],
      kind = kinds[Math.floor(r() * kinds.length)],
      size = 0.75 + r() * 0.7,
      m = M(x, y - 0.05, z, 0, r() * 6, 0, size);
    if (kind === 'rock')
      s.add(ball(8, 6), M(x, y + 0.1, z, 0, r() * 3, 0, 0.5 + r() * 0.5, 0.4, 0.5 + r() * 0.3), (l, n) => STONE(0.35 + n.y * 0.4));
    else grow[kind](s, m, HUES[Math.floor((noise(x * 0.23, z * 0.23 + 40) * 7 + r() * 2.2) % HUES.length)], r);
    if (kind === 'anemone' && homes.clown.length < 5) homes.clown.push([x, y + 0.7, z]);
    if (kind === 'weed' && y < -2.6 && homes.seahorse.length < 4 && homes.seahorse.every((h) => Math.hypot(h[0] - x, h[2] - z) > 4))
      homes.seahorse.push([x + 0.5, y + 1, z + 0.3]);
    made++;
  }
  // An arch to swim under, on the edge of the drop.
  {
    const [ax, az, bx, bz] = [REEF.x - 9.5, REEF.z + 6, REEF.x - 3.5, REEF.z + 10],
      a = bare(ax, az),
      b = bare(bx, bz),
      top = Math.max(a, b) + 3,
      at = (u) => [
        ax + (bx - ax) * u,
        u < 0.5 ? a - 0.4 + (top - a) * smooth(0, 0.42, u) : b - 0.4 + (top - b) * smooth(1, 0.58, u),
        az + (bz - az) * u,
      ];
    s.add(
      tube(
        Array.from({ length: 11 }, (_, k) => at(k / 10)),
        Array.from({ length: 11 }, (_, k) => 1.05 - Math.sin((k / 10) * Math.PI) * 0.4),
        9,
      ),
      M(),
      (l, n, p) => STONE(0.32 + n.y * 0.35 + (noise(p.x * 2, p.y * 2 + p.z * 2) - 0.5) * 0.4),
    );
    for (let k = 1; k < 9; k++) {
      const [x, y, z] = at(k / 9);
      grow[['branch', 'pipes', 'brain'][k % 3]](s, M(x, y + 0.55, z, 0, k, 0, 0.55), HUES[k % 6], r);
    }
  }
  for (const w of WRECKS) ship(s, w);
  const mesh = new THREE.Mesh(s.geometry(), material({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);

  // ---- What lives there ----
  const zoo = new Zoo(),
    root = new THREE.Matrix4(),
    limb = new THREE.Matrix4(),
    fishy = (a, b, c, band) => {
      const T = lively(a, b, c);
      return new Shape()
        .add(ball(9, 7), M(0, 0, 0, 0, 0, 0, 0.09, 0.17, 0.27), (l, n) =>
          band && band.some((q) => Math.abs(l.z - q) < 0.13) ? col('#ffffff') : T(0.45 + n.y * 0.4),
        )
        .add(
          lens(
            [
              [0, 0.04],
              [0.15, -0.16],
              [0, -0.1],
              [-0.15, -0.16],
            ],
            0.02,
          ),
          M(0, 0, -0.25, 0, 0, Math.PI / 2),
          T(0.35).clone(),
        )
        .add(ball(5, 4), M(0.075, 0.04, 0.17, 0, 0, 0, 0.02, 0.035, 0.035), col('#10101c'))
        .add(ball(5, 4), M(-0.075, 0.04, 0.17, 0, 0, 0, 0.02, 0.035, 0.035), col('#10101c'));
    },
    CLOWN = fishy('#d0401a', '#ff8a30', '#ffc070', [0.45, -0.1, -0.7]),
    TANG = fishy('#1a3ac0', '#3a7af0', '#90c8ff'),
    LEMON = fishy('#c89a10', '#ffe03a', '#fff8a0'),
    ROSE = fishy('#a02a6a', '#ff7ab0', '#ffd0e4');
  const clowns = homes.clown.flatMap((h, i) => [0, 1].map((k) => ({ h, k, seed: i * 2.3 + k * 3, part: zoo.part(CLOWN) }))),
    shoals = [
      [TANG, 9, -3, 7, 0.16],
      [LEMON, 10, -2.4, 12.5, -0.11],
      [ROSE, 9, -5.4, 4.6, 0.2],
      [LEMON, 7, -3.4, 14.5, 0.09],
    ].map(([S, n, y, far, rate], j) => ({
      y,
      far,
      rate,
      at: j * 1.7,
      dx: 0,
      dz: 0,
      fish: Array.from({ length: n }, () => ({
        lag: r() * 0.5,
        off: (r() - 0.5) * 2,
        up: (r() - 0.5) * 1.1,
        seed: r() * 9,
        part: zoo.part(S),
      })),
    }));
  const H = lively('#c8821e', '#ffc84a', '#fff0a8'),
    horse = new Shape()
      .add(
        tube(
          [
            [0, -0.5, 0.14],
            [0, -0.52, 0],
            [0, -0.36, -0.08],
            [0, -0.1, 0.02],
            [0, 0.18, 0.04],
            [0, 0.36, -0.02],
            [0, 0.42, 0.1],
            [0, 0.38, 0.28],
          ],
          [0.02, 0.035, 0.05, 0.1, 0.1, 0.075, 0.085, 0.03],
          7,
        ),
        M(),
        (l, n) => H(0.4 + n.z * 0.3 + Math.sin(l.y * 40) * 0.12),
      )
      .add(
        lens(
          [
            [0, 0],
            [-0.12, 0.09],
            [-0.1, -0.09],
          ],
          0.012,
        ),
        M(0, 0.08, -0.08, 0, Math.PI / 2, 0),
        H(0.9).clone(),
      )
      .add(ball(5, 4), M(0, 0.45, 0.08, 0, 0, 0, 0.09, 0.03, 0.03), col('#141020')),
    horses = homes.seahorse.map((h, i) => ({ h, seed: i * 2, part: zoo.part(horse) }));
  const D = lively('#1c2a48', '#34507c', '#6a90b8'),
    manta = new Shape()
      .add(ball(12, 7), M(0, 0, 0, 0, 0, 0, 0.5, 0.17, 0.75), (l, n) => (n.y < -0.3 ? col('#f0f4ff') : D(0.35 + n.y * 0.4)))
      .add(
        tube(
          [
            [0, 0, -0.6],
            [0, 0.02, -1.9],
          ],
          [0.05, 0.008],
          5,
        ),
        M(),
        D(0.2).clone(),
      );
  for (const e of [-1, 1])
    manta.add(
      tube(
        [
          [e * 0.2, 0, 0.6],
          [e * 0.24, -0.03, 0.95],
        ],
        [0.07, 0.035],
        5,
      ),
      M(),
      D(0.6).clone(),
    );
  const fin = [1, -1].map((e) =>
      new Shape().add(
        lens(
          [
            [0, 0.55],
            [e * 0.7, 0.3],
            [e * 1.5, -0.25],
            [e * 0.7, -0.35],
            [0, -0.5],
          ],
          0.05,
        ),
        M(),
        (l, n) => (n.y < 0 ? col('#e4ecff') : D(0.5 - Math.abs(l.x) * 0.15)),
      ),
    ),
    ray = { at: 0, x: 0, y: 0, z: 0, part: zoo.part(manta), fins: fin.map((f) => zoo.part(f)) };
  const O = lively('#8a2a4a', '#d85a6a', '#ffb09a'),
    octo = new Shape().add(ball(12, 9), M(0, 0.52, -0.08, -0.35, 0, 0, 0.3, 0.38, 0.32), (l, n) =>
      O(0.45 + n.y * 0.35 + (noise(l.x * 7 + 4, l.y * 7) - 0.5) * 0.3),
    );
  for (const e of [-1, 1])
    octo
      .add(ball(7, 6), M(e * 0.15, 0.42, 0.22, 0, 0, 0, 0.075, 0.085, 0.06), col('#fffbe0'))
      .add(ball(5, 4), M(e * 0.15, 0.42, 0.28, 0, 0, 0, 0.055, 0.025, 0.02), col('#141020'));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + 0.2;
    octo.add(
      tube(
        [
          [Math.cos(a) * 0.1, 0.22, Math.sin(a) * 0.1],
          [Math.cos(a) * 0.42, 0.13, Math.sin(a) * 0.42],
          [Math.cos(a + 0.25) * 0.75, 0.04, Math.sin(a + 0.25) * 0.75],
          [Math.cos(a + 0.7) * 0.85, 0.1, Math.sin(a + 0.7) * 0.85],
        ],
        [0.1, 0.085, 0.055, 0.02],
        6,
      ),
      M(),
      (l, n) => O(0.35 + n.y * 0.4),
    );
  }
  const w0 = WRECKS[0],
    ink = { x: w0.x + Math.cos(w0.turn) * 1.9 + 0.6, z: w0.z - Math.sin(w0.turn) * 1.9 + 2, part: zoo.part(octo) };
  ink.y = bare(ink.x, ink.z);
  const J = lively('#5a7ae0', '#b8ccff', '#ffffff'),
    bell = new Shape().add(ball(12, 7), M(0, 0.1, 0, 0, 0, 0, 0.32, 0.24, 0.32), (l, n) => J(0.5 + n.y * 0.4));
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU;
    bell.add(
      tube(
        [
          [Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2],
          [Math.cos(a) * 0.26, -0.35, Math.sin(a) * 0.2],
          [Math.cos(a) * 0.16, -0.8, Math.sin(a) * 0.24],
        ],
        [0.03, 0.025, 0.008],
        4,
      ),
      M(),
      J(0.7).clone(),
    );
  }
  const jellies = Array.from({ length: 7 }, (_, k) => ({
    a: k * 0.9,
    far: 1.5 + (k % 3) * 2,
    seed: k * 1.3,
    x: 0,
    y: -20,
    z: 0,
    part: zoo.part(bell),
  }));
  zoo.build(scene);

  const set = (m, x, y, z, rx, ry, rz, size = 1) => m.copy(M(x, y, z, 0, ry, 0)).multiply(M(0, 0, 0, rx, 0, rz, size)),
    lights = [];
  let out = 0,
    was = -1;
  return {
    lights,
    // Gives the name of anything new and close enough to see properly.
    update(dt, time, p, night) {
      const d = Math.hypot(p.x - REEF.x, p.z - REEF.z);
      if (d > REEF.r + 24 && was === 0) return null;
      was = d > REEF.r + 24 ? 0 : 1;
      const diving = p.mode === 'dive',
        near = (x, y, z, far = 3.4) => diving && Math.hypot(x - p.x, y - p.y - 0.4, z - p.z) < far;
      let spotted = null;
      for (const c of clowns) {
        const a = time * (0.9 + c.k * 0.3) + c.seed,
          hide = near(...c.h, 2) ? 0.35 : 1,
          x = c.h[0] + Math.cos(a) * 0.55 * hide,
          z = c.h[2] + Math.sin(a * 1.3) * 0.5 * hide,
          y = c.h[1] - (1 - hide) * 0.35 + Math.sin(a * 2) * 0.08;
        set(root, x, y, z, 0, Math.atan2(-Math.sin(a), Math.cos(a * 1.3)) + Math.sin(time * 9 + c.seed) * 0.15, 0, 0.95);
        zoo.write(c.part, root);
        if (near(x, y, z)) spotted = 'clown';
      }
      for (const q of shoals) {
        q.at += dt * q.rate;
        const cx = REEF.x + Math.cos(q.at) * q.far,
          cz = REEF.z + Math.sin(q.at) * q.far,
          ax = cx - p.x,
          az = cz - p.z,
          e = Math.hypot(ax, az) || 1,
          shy = diving && e < 4 ? 2.4 : 0;
        q.dx += ((ax / e) * shy - q.dx) * Math.min(1, dt * 2.5);
        q.dz += ((az / e) * shy - q.dz) * Math.min(1, dt * 2.5);
        for (const f of q.fish) {
          const a = q.at - f.lag * Math.sign(q.rate) * 0.5,
            far = q.far + f.off,
            x = REEF.x + Math.cos(a) * far + q.dx,
            z = REEF.z + Math.sin(a) * far + q.dz,
            y = Math.min(-0.7, Math.max(bare(x, z) + 0.6, q.y + f.up + Math.sin(time * 0.8 + f.seed) * 0.15));
          set(root, x, y, z, 0, Math.atan2(-Math.sin(a) * q.rate, Math.cos(a) * q.rate) + Math.sin(time * 8 + f.seed) * 0.13, 0, 1.05);
          zoo.write(f.part, root);
        }
      }
      for (const h of horses) {
        const y = h.h[1] + Math.sin(time * 1.1 + h.seed) * 0.16;
        set(root, h.h[0], y, h.h[2], 0, 0.78 + Math.sin(time * 0.4 + h.seed) * 0.8, Math.sin(time * 0.9 + h.seed) * 0.1, 1.15);
        zoo.write(h.part, root);
        if (near(h.h[0], y, h.h[2])) spotted = 'seahorse';
      }
      {
        ray.at += dt * 0.19;
        const a = ray.at;
        ray.x = REEF.x + Math.cos(a) * 7.5;
        ray.z = REEF.z + Math.sin(a) * 7.5;
        ray.y = -2.6 + Math.sin(a * 1.7) * 0.7;
        set(root, ray.x, ray.y, ray.z, 0, Math.atan2(-Math.sin(a), Math.cos(a)), -0.16, 1.35);
        zoo.write(ray.part, root);
        const beat = Math.sin(time * 1.7) * 0.42;
        ray.fins.forEach((f, i) => zoo.write(f, limb.copy(root).multiply(M(i ? -0.3 : 0.3, 0, 0, 0, 0, (i ? -1 : 1) * beat))));
        if (near(ray.x, ray.y, ray.z, 4.6)) spotted = 'manta';
      }
      const breathe = 1 + Math.sin(time * 1.5) * 0.035;
      set(root, ink.x, ink.y, ink.z, 0, Math.atan2(p.x - ink.x, p.z - ink.z) * (near(ink.x, ink.y, ink.z, 6) ? 1 : 0), 0, 1.1 * breathe);
      zoo.write(ink.part, root);
      if (near(ink.x, ink.y, ink.z)) spotted = 'octopus';
      lights.length = 0;
      for (const j of jellies) {
        const a = j.a + time * 0.06,
          beat = Math.sin(time * 1.6 + j.seed);
        j.x = REEF.x + Math.cos(a) * j.far;
        j.z = REEF.z + Math.sin(a) * j.far;
        j.y = -9 + night * (6.4 + Math.sin(time * 0.3 + j.seed) * 1.3) + beat * 0.12;
        set(root, j.x, j.y, j.z, 0, a, Math.sin(time * 0.5 + j.seed) * 0.15, night < 0.05 ? 0.001 : 1 + beat * 0.06);
        zoo.write(j.part, root);
        if (night > 0.5) {
          lights.push([j.x, j.y, j.z, 2.6]);
          if (near(j.x, j.y, j.z)) spotted = 'jelly';
        }
      }
      if (zoo.dirty) {
        zoo.p.needsUpdate = zoo.n.needsUpdate = true;
        zoo.dirty = false;
      }
      // Bubbles: his own, and little strings of them from the coral.
      if (diving) {
        out -= dt * (p.gasped ? 4 : 1);
        if (out < 0) {
          out = 0.35 + Math.random() * 0.5;
          for (let k = 0; k < 3; k++)
            bits.add(p.x + Math.sin(p.face) * 0.5 + (Math.random() - 0.5) * 0.2, p.y + 0.8, p.z + Math.cos(p.face) * 0.5, {
              hues: ['#e8fbff', '#a8e8f0'],
              out: 0.15,
              up: 1.7,
              pull: -0.6,
              life: 1.3,
              size: 2.4 + Math.random() * 1.6,
            });
        }
        if (Math.random() < dt * 5) {
          const a = Math.random() * TAU,
            q = 2 + Math.random() * 8,
            x = p.x + Math.cos(a) * q,
            z = p.z + Math.sin(a) * q,
            y = bare(x, z);
          if (y < -2) bits.add(x, y + 0.2, z, { hues: ['#e8fbff', '#a8e8f0'], out: 0.05, up: 1.2, pull: 0, life: 1.8, size: 2 });
        }
      }
      return spotted;
    },
  };
}
