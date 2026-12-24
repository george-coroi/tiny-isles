// What people left behind on the other islands: Castle Isle's gates, hall and village, Ring Isle's stilt huts and standing stones, Fire Isle's black columns.
import * as THREE from 'three';
import { ID } from './isles.js';
import { MOUNTAIN, HOUSES, HUTS, STONES, GUARDS, CHESTS, TERRACES, hillDist, height, bare, rng, noise, SEA } from './world.js';
import { material, col } from './look.js';
import { Shape, ball, tube, crystal, M, tones } from './life.js';
import { box } from './itemlook.js';
import { lionDog } from './ruins.js';

const TAU = Math.PI * 2,
  CREAM = tones('#77706a', '#b3a58c', '#ddd0b0', '#f6ecd0'),
  MOSS = tones('#3f6b3a', '#7db045'),
  TILE = tones('#8f3626', '#cf5a38', '#f09060'),
  TIMBER = tones('#4a3024', '#85583a', '#bd8a58'),
  THATCH = tones('#8a6a3a', '#c9a25a', '#efd590'),
  BASALT = tones('#17151b', '#37333d', '#6f6872');
const stone = (l, n, p) =>
    n.y > 0.7 && noise(p.x * 0.9 + 4, p.z * 0.9) > 0.6
      ? MOSS(0.5)
      : CREAM(0.42 + n.y * 0.26 + n.z * 0.12 + noise(p.x * 3, p.y * 4 + p.z * 3) * 0.2),
  wood = (l, n, p) => TIMBER(0.42 + n.y * 0.3 + n.z * 0.1 + Math.sin(p.y * 9 + p.x * 5) * 0.05);

// A hipped roof: four slopes of tiles over w by d, rising to a short ridge.
export function roof(w, d, h) {
  const a = w / 2,
    b = d / 2,
    r = Math.max(0.1, a - b * 0.9),
    pos = [],
    nor = [],
    idx = [],
    A = new THREE.Vector3(),
    B = new THREE.Vector3(),
    rows = 7;
  const slope = (p0, p1, q1, q0) => {
    const n = A.set(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2])
      .cross(B.set(q0[0] - p0[0], q0[1] - p0[1], q0[2] - p0[2]))
      .normalize()
      .clone();
    for (let k = 0; k < rows; k++) {
      const u = k / rows,
        v = Math.min(1, (k + 1.35) / rows),
        c = pos.length / 3,
        mixp = (x, y, t) => x.map((s, i) => s + (y[i] - s) * t),
        lift = 0.05;
      for (const [q, up] of [
        [mixp(p0, q0, u), lift],
        [mixp(p1, q1, u), lift],
        [mixp(p1, q1, v), 0],
        [mixp(p0, q0, v), 0],
      ]) {
        pos.push(q[0], q[1] + up, q[2]);
        nor.push(n.x, n.y, n.z);
      }
      idx.push(c, c + 1, c + 2, c, c + 2, c + 3);
    }
  };
  slope([-a, 0, b], [a, 0, b], [r, h, 0], [-r, h, 0]);
  slope([a, 0, -b], [-a, 0, -b], [-r, h, 0], [r, h, 0]);
  slope([a, 0, b], [a, 0, -b], [r, h, 0], [r, h, 0]);
  slope([-a, 0, -b], [-a, 0, b], [-r, h, 0], [-r, h, 0]);
  return { pos, nor, idx };
}
const tile = (l, n, p) =>
  TILE(
    0.4 +
      n.y * 0.22 +
      n.z * 0.12 +
      (Math.sin((Math.abs(n.x) > Math.abs(n.z) ? l.z : l.x) * 17) > 0.3 ? 0.14 : 0) +
      noise(p.x * 2, p.z * 2) * 0.14,
  );

export function buildIsleRuins(scene) {
  if (ID === 'home') return;
  const s = new Shape(),
    r = rng(77),
    put = (g, m, p) => s.add(g, m, p);
  if (ID === 'castle') {
    for (const [x, z, a, left] of HOUSES) {
      const y = bare(x, z),
        at = M(x, y, z, 0, a),
        on = (X, Y, Z, rx = 0, ry = 0, rz = 0) => at.clone().multiply(M(X, Y, Z, rx, ry, rz));
      put(box(4.9, 0.7, 3.5), on(0, 0.12, 0), stone);
      put(box(1.5, 0.35, 0.7), on(0, 0, 2), stone);
      for (const [X, Z] of [
        [-2, 1.35],
        [2, 1.35],
        [-2, -1.35],
        [2, -1.35],
        [0.75, 1.35],
        [-0.75, 1.35],
      ])
        put(box(0.2, 1.75 * (r() < left ? 1 : 0.35 + r() * 0.4), 0.2), on(X, 1.2, Z), wood);
      if (left > 0.3) {
        put(box(4.1, 1.6, 0.12), on(0, 1.25, -1.38), wood);
        put(box(0.12, 1.6, 2.7), on(-2.02, 1.25, 0), wood);
        if (left > 0.6) put(box(0.12, 1.6, 2.7), on(2.02, 1.25, 0), wood);
        put(box(1.2, 1.3, 0.1), on(-1.4, 1.15, 1.34), wood);
      }
      if (left > 0.8) {
        put(roof(5.9, 4.5, 1.55), on(0, 2.05, 0), tile);
        put(ball(7, 5), on(0, 3.65, 0).multiply(M(0, 0, 0, 0, 0, 0, 0.22, 0.2, 0.17)), (l, n) => TILE(0.5 + n.y * 0.4));
      } else if (left > 0.5) {
        put(roof(5.9, 4.5, 1.55), on(0.1, 1.85, 0.1, 0.05, 0, 0.13), (l, n, p) =>
          noise(l.x * 1.3 + 3, l.z * 1.3) > 0.62 ? TIMBER(0.3) : tile(l, n, p),
        );
      } else
        for (const X of [-1.5, 0, 1.4])
          put(
            tube(
              [
                [X, 1.9, -1.4],
                [X + 0.2, 2.6, 0],
                [X + 0.1, 1.95, 1.4],
              ],
              [0.08, 0.09, 0.08],
              5,
            ),
            at,
            wood,
          );
      if (left < 0.7)
        for (let k = 0; k < 26; k++) {
          const X = (r() - 0.5) * 5.4,
            Z = (r() - 0.5) * 4.6;
          put(
            box(0.34, 0.07, 0.26),
            on(X, 0.5 + r() * 0.12 - (Math.abs(X) > 2.4 || Math.abs(Z) > 1.7 ? 0.4 : 0), Z, r() * 0.7, r() * 6, r() * 0.5),
            (l, n) => TILE(0.35 + n.y * 0.35),
          );
        }
      for (let k = 0; k < 15; k++) {
        const b = (k / 15) * TAU + 0.35;
        if (k > 11 || r() < 0.22) continue;
        const X = x + Math.cos(b) * 4.6,
          Z = z + Math.sin(b) * 4.6;
        put(ball(7, 5), M(X, height(X, Z) + 0.22, Z, 0, r() * 3, 0, 0.55 + r() * 0.2, 0.42 + r() * 0.15, 0.4), stone);
      } // a low garden wall
    }
    // Gates where the path goes through each terrace wall.
    const path = [
        [36, 38],
        [26, 27],
        [16, 17],
        [6, 6],
        [-3, -4],
        [-8, -10],
      ],
      walk = [];
    for (let i = 1; i < path.length; i++)
      for (let k = 0; k < 40; k++)
        walk.push([
          path[i - 1][0] + ((path[i][0] - path[i - 1][0]) * k) / 40,
          path[i - 1][1] + ((path[i][1] - path[i - 1][1]) * k) / 40,
          Math.atan2(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]),
        ]);
    TERRACES.forEach(([d, top], n) => {
      const g = walk.find(([x, z]) => hillDist(x, z) < d - 1);
      if (!g) return;
      const [x, z, way] = g,
        y = Math.max(bare(x, z), top - 1.2),
        at = M(x, y, z, 0, way),
        on = (X, Y, Z, q = 0) => at.clone().multiply(M(X, Y, Z, 0, 0, q));
      for (const e of [-1, 1]) {
        put(box(1.5, 5, 1.9), on(e * 2.55, 0.6, 0), stone);
        put(box(1.75, 0.3, 2.15), on(e * 2.55, 3.15, 0), stone);
      }
      for (let k = -3; k <= 3; k++) put(box(0.82, 0.75, 1.5), on(k * 0.72, 3.62 - Math.abs(k) ** 1.7 * 0.1, 0, -k * 0.09), stone);
      if (n === 0) {
        put(box(6.6, 0.3, 2.3), on(0, 4.2, 0), wood);
        put(roof(7.4, 3.2, 1.25), on(0, 4.35, 0), tile);
      }
    });
    GUARDS.forEach(([x, z], k) => {
      const m = M(x, Math.min(bare(x, z), bare(x + 0.7, z), bare(x, z + 0.7)) - 0.1, z, 0, 0.785);
      put(box(1.9, 1.2, 1.8), m.clone().multiply(M(0, 0.4, 0)), stone);
      lionDog(s, m.multiply(M(0, 1, 0)), !k);
    });
  }
  if (ID === 'ring') {
    for (const [x, z] of HUTS) {
      const bed = bare(x, z),
        way = Math.atan2(x, z),
        at = M(x, SEA + 0.95, z, 0, way),
        on = (X, Y, Z, a = 0, b = 0, c = 0) => at.clone().multiply(M(X, Y, Z, a, b, c));
      for (const [X, Z] of [
        [-1.4, -1.2],
        [1.4, -1.2],
        [1.4, 1.2],
        [-1.4, 1.2],
      ])
        put(
          tube(
            [
              [X, bed - SEA - 1, Z],
              [X, 1.6, Z],
            ],
            [0.12, 0.1],
            6,
          ),
          at,
          wood,
        );
      for (let k = -4; k <= 4; k++) put(box(0.36, 0.1, 3.1), on(k * 0.38, 0, 0), wood);
      put(box(3, 1.4, 0.1), on(0, 0.75, -1.2), (l, n, p) => THATCH(0.35 + Math.sin(l.x * 24) * 0.08 + n.z * 0.1));
      put(box(0.1, 1.4, 2.3), on(-1.4, 0.75, 0), (l, n) => THATCH(0.35 + Math.sin(l.z * 24) * 0.08));
      put(roof(4.4, 3.8, 1.9), on(0, 1.45, 0), (l, n, p) =>
        THATCH(0.35 + n.y * 0.25 + n.z * 0.1 + noise(p.x * 5, p.y * 3 + p.z * 5) * 0.25),
      );
      for (let k = 0; k < 9; k++) {
        if (k === 4 || k === 6) continue;
        const Z = 1.9 + k * 0.55;
        put(box(1.1, 0.09, 0.42), on((r() - 0.5) * 0.1, -0.12 - k * 0.03, Z, 0, (r() - 0.5) * 0.15, (r() - 0.5) * 0.1), wood);
        if (k % 2 === 0)
          for (const e of [-1, 1])
            put(
              tube(
                [
                  [e * 0.5, -2.4, Z],
                  [e * 0.5, 0.3, Z],
                ],
                [0.07, 0.06],
                5,
              ),
              at,
              wood,
            );
      } // a jetty with planks missing
    }
    STONES.forEach(([x, z], k) => {
      const h = 2.3 + r() * 1.3,
        m = M(x, bare(x, z) - 0.2, z, (r() - 0.5) * 0.14, Math.atan2(-x, -z), (r() - 0.5) * 0.14);
      put(box(0.95, h, 0.5), m.clone().multiply(M(0, h / 2, 0)), stone);
      put(ball(9, 5), m.clone().multiply(M(0, h, 0, 0, 0, 0, 0.47, 0.22, 0.25)), stone);
      const c = Array.from({ length: 13 }, (_, i) => {
        const a = (i / 12) * TAU * 1.6,
          q = 0.05 + i * 0.022;
        return [Math.cos(a) * q, h * 0.62 + Math.sin(a) * q, 0.27];
      });
      put(
        tube(
          c,
          c.map(() => 0.028),
          5,
        ),
        m,
        col('#7deccb'),
      );
    });
  }
  if (ID === 'fire') {
    for (const [X, Z, n, q] of [
      [-10, 35, 16, 2.6],
      [-14, 31, 9, 1.9],
      [26, 6, 12, 2.2],
      [-34, 16, 12, 2.4],
      [6, 33, 8, 1.7],
    ])
      for (let k = 0; k < n; k++) {
        const a = k * 2.4,
          d = Math.sqrt(k) * 0.62,
          x = X + Math.cos(a) * d,
          z = Z + Math.sin(a) * d,
          h = Math.max(0.4, q * 1.5 - d * 0.75 + r() * 0.8);
        put(crystal(h, 0.42, 0.01), M(x, bare(x, z) - 0.3, z, 0, 0.26), (l, n) => BASALT(0.3 + n.y * 0.45 + n.z * 0.18 + r() * 0.05));
      }
    for (let k = 0; k < 60; k++) {
      const a = r() * TAU,
        d = 13 + r() * 22,
        x = MOUNTAIN.x + Math.cos(a) * d,
        z = MOUNTAIN.z + Math.sin(a) * d;
      if (Math.abs(bare(x + 1, z) - bare(x, z)) > 1.6) continue;
      put(crystal(0.4 + r() * 0.7, 0.14 + r() * 0.1, 0.25), M(x, bare(x, z) - 0.1, z, r() * 0.6, r() * 6, r() * 0.6), (l, n) =>
        tones('#0d0b12', '#3a3346', '#a89cc0')(0.2 + n.y * 0.4 + n.z * 0.3),
      );
    }
  }
  if (!s.idx.length) return;
  const m = new THREE.Mesh(s.geometry(), material({ vertexColors: true, side: THREE.DoubleSide }, { smooth: true }));
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
}
