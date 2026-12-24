// Props and wildlife: camp and wreck, boulders, crystals, beach finds, the reef, and some calm animals.
// Everything is smooth shapes with a colour per vertex, merged into a handful of meshes.
import * as THREE from 'three';
import { material, col } from './look.js';
import { ID as ISLE, HOME, LAVA, COLD } from './isles.js';
import {
  MOUNTAIN,
  WRECK,
  rng,
  noise,
  clamp,
  smooth,
  height,
  bare,
  gradient,
  inland,
  pathDist,
  caveS,
  nearGrotto,
  SPA,
  boulders,
  splat,
  SPAWN,
  CAVE,
  POND,
  SEA,
  HALF,
  RES,
  GN,
} from './world.js';
import { trees } from './trees.js';

const TAU = Math.PI * 2,
  UP = new THREE.Vector3(0, 1, 0);
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const M = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(sx, sy, sz));
const rel = (parent, ...a) => parent.clone().multiply(M(...a));
const turn = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const ease = (dt, rate) => 1 - Math.exp(-dt * rate);
// tones('#a', '#b', ...)(0..1) slides between colours
export const tones = (...hex) => {
  const c = hex.map((h) => (h.isColor ? h : col(h))),
    out = new THREE.Color();
  return (t) => {
    t = clamp(t, 0, 1) * (c.length - 1);
    const i = Math.min(c.length - 2, Math.floor(t));
    return out.copy(c[i]).lerp(c[i + 1], t - i);
  };
};

// ---- Shapes: each is { pos, nor, idx } ----
export class Shape {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.idx = [];
  }
  // paint: a colour, or (local point, world normal, world point) => colour
  add({ pos, nor, idx }, m, paint) {
    const base = this.pos.length / 3,
      nm = new THREE.Matrix3().getNormalMatrix(m),
      p = V(),
      n = V(),
      l = V();
    for (let i = 0; i < pos.length; i += 3) {
      l.fromArray(pos, i);
      p.copy(l).applyMatrix4(m);
      n.fromArray(nor, i).applyMatrix3(nm).normalize();
      const c = paint.isColor ? paint : paint(l, n, p);
      this.pos.push(p.x, p.y, p.z);
      this.nor.push(n.x, n.y, n.z);
      this.col.push(c.r, c.g, c.b);
    }
    const flip = m.determinant() < 0;
    for (let i = 0; i < idx.length; i += 3) this.idx.push(base + idx[i], base + idx[i + (flip ? 2 : 1)], base + idx[i + (flip ? 1 : 2)]);
    return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    return g;
  }
}
const balls = {};
export function ball(w = 8, h = 6) {
  const k = w + ',' + h;
  if (balls[k]) return balls[k];
  const g = new THREE.SphereGeometry(1, w, h);
  return (balls[k] = { pos: g.attributes.position.array, nor: g.attributes.normal.array, idx: g.index.array });
}
// A tube through points, one radius each. ends: 1 = rounded, 0 = sawn off.
export function tube(pts, radii, sides = 7, ends = 1) {
  let P = pts.map((p) => V(...p)),
    rad = [...radii];
  const a = P[1].clone().sub(P[0]).normalize(),
    z = P.at(-1).clone().sub(P.at(-2)).normalize(),
    ra = rad[0],
    rz = rad.at(-1);
  const tips = [
    P[0].clone().addScaledVector(a, -ra * ends),
    P.at(-1)
      .clone()
      .addScaledVector(z, rz * ends),
  ];
  if (ends) {
    P = [
      P[0].clone().addScaledVector(a, -ra * 0.6),
      ...P,
      P.at(-1)
        .clone()
        .addScaledVector(z, rz * 0.6),
    ];
    rad = [ra * 0.75, ...rad, rz * 0.75];
  }
  const pos = [],
    nor = [],
    idx = [],
    n = V(),
    b = V(),
    t = V(),
    d = V(),
    last = P.length - 1;
  n.set(Math.abs(a.x) < 0.8 ? 1 : 0, 0, Math.abs(a.x) < 0.8 ? 0 : 1);
  for (let i = 0; i <= last; i++) {
    const p = P[Math.max(0, i - 1)],
      q = P[Math.min(last, i + 1)],
      len = p.distanceTo(q) || 1;
    t.copy(q).sub(p).divideScalar(len);
    n.addScaledVector(t, -n.dot(t)).normalize();
    b.crossVectors(t, n);
    const lean = -(rad[Math.min(last, i + 1)] - rad[Math.max(0, i - 1)]) / len;
    for (let s = 0; s < sides; s++) {
      const an = (s / sides) * TAU;
      d.copy(n).multiplyScalar(Math.cos(an)).addScaledVector(b, Math.sin(an));
      pos.push(P[i].x + d.x * rad[i], P[i].y + d.y * rad[i], P[i].z + d.z * rad[i]);
      d.addScaledVector(t, lean).normalize();
      nor.push(d.x, d.y, d.z);
      if (i < last) {
        const A = i * sides + s,
          B = i * sides + ((s + 1) % sides);
        idx.push(A, B, A + sides, B, B + sides, A + sides);
      }
    }
  }
  const T = pos.length / 3,
    e = last * sides;
  pos.push(...tips[0].toArray(), ...tips[1].toArray());
  nor.push(-a.x, -a.y, -a.z, z.x, z.y, z.z);
  for (let s = 0; s < sides; s++) {
    const s2 = (s + 1) % sides;
    idx.push(T, s2, s, T + 1, e + s, e + s2);
  }
  return { pos, nor, idx };
}
// A closed flat shape in the x-z plane, a little domed on both faces.
export function lens(outline, up = 0.04, down = up) {
  let area = 0;
  const n = outline.length;
  outline.forEach(([x, z], i) => {
    const [u, v] = outline[(i + 1) % n];
    area += x * v - u * z;
  });
  const o = area > 0 ? [...outline].reverse() : outline,
    cx = o.reduce((s, p) => s + p[0], 0) / n,
    cz = o.reduce((s, p) => s + p[1], 0) / n;
  const pos = [],
    nor = [],
    idx = [];
  for (const [h, f] of [
    [up, 1],
    [-down, -1],
  ]) {
    const c = pos.length / 3;
    pos.push(cx, h, cz);
    nor.push(0, f, 0);
    o.forEach(([x, z], i) => {
      const d = Math.hypot(x - cx, z - cz) || 1;
      pos.push(x, 0, z);
      nor.push(((x - cx) / d) * 0.6, f * 0.8, ((z - cz) / d) * 0.6);
      const a = c + 1 + i,
        b = c + 1 + ((i + 1) % n);
      idx.push(c, f > 0 ? a : b, f > 0 ? b : a);
    });
  }
  return { pos, nor, idx };
}
// A six-sided crystal with flat faces and an off-centre point.
export function crystal(h, r, tip) {
  const pos = [],
    nor = [],
    idx = [],
    A = V(),
    B = V();
  const face = (...p) => {
    const c = pos.length / 3,
      n = A.copy(p[1]).sub(p[0]).cross(B.copy(p[2]).sub(p[0])).normalize();
    p.forEach((v, i) => {
      pos.push(v.x, v.y, v.z);
      nor.push(n.x, n.y, n.z);
      if (i > 1) idx.push(c, c + i - 1, c + i);
    });
  };
  const at = (s, y, k) => V(Math.cos((s / 6) * TAU) * r * k, y, -Math.sin((s / 6) * TAU) * r * k),
    top = V(r * 0.25, h + tip, -r * 0.15);
  for (let s = 0; s < 6; s++) {
    face(at(s, 0, 0.8), at(s + 1, 0, 0.8), at(s + 1, h, 1), at(s, h, 1));
    face(at(s, h, 1), at(s + 1, h, 1), top);
  }
  return { pos, nor, idx };
}
// Lies a shape on the slope of the ground.
function lay(x, z, yaw = 0, lift = 0, s = 1, f = height) {
  const [a, b] = gradient(x, z, f),
    q = new THREE.Quaternion().setFromUnitVectors(UP, V(-a, 1, -b).normalize());
  return new THREE.Matrix4().compose(V(x, f(x, z) + lift, z), q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, yaw)), V(s, s, s));
}

// ---- Still life: collected per 44-unit square so far-off ones are skipped ----
const squares = new Map();
function put(geo, m, paint) {
  const k = Math.floor(m.elements[12] / 44) + ',' + Math.floor(m.elements[14] / 44);
  if (!squares.has(k)) squares.set(k, new Shape());
  squares.get(k).add(geo, m, paint);
}
const ROCK = tones('#6c6660', '#8c8377', '#a89e8b', '#c0b59d');
const BARK = tones('#5d3f2c', '#7f5a3b', '#a07a50'),
  BLEACHED = tones('#94805f', '#bba784', '#dccba6'),
  CUT = col('#d9b883');
const rockPaint = (l, n, p) =>
  ROCK(
    0.26 +
      n.y * 0.34 +
      (noise(p.x * 0.9 + p.y * 0.6, p.z * 0.9 + 5) - 0.5) * 0.8 +
      Math.sin(p.y * 5 + noise(p.x * 0.8, p.z * 0.8) * 5) * 0.1,
  );
const wood = (ramp, seed) => (l, n) => ramp(0.32 + n.y * 0.38 + (noise(l.x * 1.6 + seed, l.y * 5 + l.z * 5) - 0.5) * 0.45);

function driftwood(x, z, yaw, len, rad, r) {
  const m = lay(x, z, yaw, rad * 0.55),
    bend = (r() - 0.5) * 0.5,
    seed = r() * 50,
    paint = wood(BLEACHED, seed);
  put(
    tube(
      [
        [-len / 2, 0, 0],
        [-len * 0.2, 0.05, bend * 0.6],
        [len * 0.15, 0.04, bend],
        [len / 2, 0.12, bend * 0.4],
      ],
      [rad * 0.7, rad, rad * 0.9, rad * 0.45],
      7,
    ),
    m,
    paint,
  );
  for (const [k, side] of [
    [0.12, 1],
    [-0.22, -1],
  ])
    if (r() < 0.75)
      put(
        tube(
          [
            [len * k, 0, bend * 0.8],
            [len * k + 0.22, 0.22, bend + side * 0.3],
            [len * k + 0.32, 0.4, bend + side * 0.5],
          ],
          [rad * 0.6, rad * 0.45, rad * 0.32],
          5,
        ),
        m,
        paint,
      );
}

function hull() {
  // both skins of a clinker rowing boat, bow torn away
  const U = 14,
    W = 12,
    L = 4.4,
    wide = (u) => 0.82 * (u > 0.45 ? 1 - ((u - 0.45) / 0.55) ** 2.4 * 0.9 : 0.8 + (0.2 * u) / 0.45),
    rim = (u) => 0.68 + 0.26 * Math.max(0, (u - 0.5) * 2) ** 2;
  const point = (u, a, inset) => V(Math.sin(a) * (wide(u) - inset), rim(u) - (0.68 - inset) * Math.cos(a) ** 0.8, (u - 0.5) * L);
  const out = [];
  for (const inset of [0, 0.1]) {
    const g = { pos: [], nor: [], idx: [] };
    for (let i = 0; i <= U; i++)
      for (let j = 0; j <= W; j++) {
        const u = i / U,
          a = (j / W - 0.5) * 3.12,
          p = point(u, a, inset),
          du = point(Math.min(1, u + 0.02), a, inset).sub(point(Math.max(0, u - 0.02), a, inset)),
          da = point(u, Math.min(1.56, a + 0.05), inset).sub(point(u, Math.max(-1.56, a - 0.05), inset));
        const n = da
          .cross(du)
          .normalize()
          .multiplyScalar(inset ? 1 : -1);
        if (n.x * Math.sin(a) - n.y * Math.cos(a) > 0 === !!inset) n.negate();
        g.pos.push(p.x, p.y, p.z);
        g.nor.push(n.x, n.y, n.z);
        const torn = u > 0.7 + noise(j * 0.9, 4) * 0.28 || (j > 8 && j < 11 && i > 3 && i < 6);
        if (i < U && j < W && !torn) {
          const A = i * (W + 1) + j,
            B = A + 1,
            C = A + W + 1,
            D = C + 1;
          g.idx.push(...(inset ? [A, C, B, B, C, D] : [A, B, C, B, D, C]));
        }
      }
    out.push(g);
  }
  return { skins: out, point };
}

function beach(r) {
  const far = (x, z, d) =>
    boulders.every((b) => Math.hypot(b.x - x, b.z - z) > b.r + d) && trees.every((t) => Math.hypot(t.x - x, t.z - z) > d + 0.3);
  // A random dry spot on the sand, between lo and hi units in from the water's edge.
  const taken = [],
    spot = (lo, hi, d = 0.6) => {
      for (let n = 0; n < 400; n++) {
        const a = r() < 0.35 ? 0.8 + (r() - 0.5) * 0.9 : r() * TAU,
          k = 40 + r() * 38,
          x = Math.cos(a) * k,
          z = Math.sin(a) * k,
          c = inland(x, z);
        if (
          c > lo &&
          c < hi &&
          Math.hypot(x - SPAWN.x, z - SPAWN.z) > 2.5 &&
          Math.hypot(x - SPAWN.x - 4, z - SPAWN.z - 1) > 5 &&
          far(x, z, d) &&
          taken.every((t) => Math.hypot(t[0] - x, t[1] - z) > d + t[2])
        ) {
          taken.push([x, z, d]);
          return [x, z];
        }
      }
      return [SPAWN.x - 6, SPAWN.z + 6];
    };
  // Half a rowing boat, thrown up on the tide line a short walk from the start.
  const { x: bx, z: bz } = WRECK;
  taken.push([bx, bz, 3]);
  for (let k = 0; k < 13; k++) {
    const [x, z] = spot(1.5, 7, 1.4);
    driftwood(x, z, r() * TAU, 1.7 + r() * 1.8, 0.16 + r() * 0.08, r);
  }
  // Shells: ribbed fans and pointed whelks.
  const fan = lens(
    [
      [0, -0.17],
      [0.1, -0.13],
      [0.22, 0.03],
      [0.2, 0.16],
      [0.1, 0.22],
      [0, 0.24],
      [-0.1, 0.22],
      [-0.2, 0.16],
      [-0.22, 0.03],
      [-0.1, -0.13],
    ],
    0.11,
    0.02,
  );
  const whelk = tube(
    [
      [0, 0, -0.3],
      [0, 0.01, -0.12],
      [0, 0.03, 0.04],
      [0, 0.02, 0.16],
      [0, 0, 0.3],
    ],
    [0.04, 0.12, 0.17, 0.12, 0.04],
    6,
    0,
  );
  for (let k = 0; k < 34; k++) {
    const [x, z] = spot(0.8, 6),
      pink = r() < 0.5,
      ramp = pink ? tones('#e58f86', '#f8cdb4', '#fff1dc') : tones('#c98a5a', '#ecc794', '#fff1dc');
    put(k % 3 ? fan : whelk, lay(x, z, r() * TAU, k % 3 ? 0.01 : 0.1, 1 + r() * 0.5), (l) =>
      ramp(k % 3 ? 0.2 + (l.z + 0.17) * 1.6 : 0.5 + Math.sin(l.z * 26) * 0.5),
    );
  }
  const star = Array.from({ length: 20 }, (_, i) => {
    const d = [0.36, 0.27, 0.13, 0.27][i % 4] * (i % 4 === 2 ? 1 : 1),
      a = (i / 20) * TAU;
    return [Math.cos(a) * d, Math.sin(a) * d];
  });
  for (let k = 0; k < (COLD ? 0 : 15); k++) {
    const [x, z] = spot(-1.5, 3.5),
      ramp = [tones('#d9572f', '#f59a55'), tones('#b8446a', '#ee8f9d'), tones('#d08a2c', '#f6cf6a')][k % 3];
    put(lens(star, 0.12, 0), lay(x, z, r() * TAU, 0.015, 0.95 + r() * 0.35), (l) => ramp(1 - Math.hypot(l.x, l.z) * 2.2));
  }
  const HUSK = tones('#54382a', '#8a6242'),
    GREEN = tones('#4f7d34', '#86ad4c'),
    FLESH = tones('#cfc3a6', '#fffaf0');
  for (let k = 0; k < (COLD ? 0 : 15); k++) {
    const [x, z] = spot(2.5, 11),
      green = r() < 0.35,
      s = 0.19 + r() * 0.03,
      m = lay(x, z, r() * TAU, s * 0.75);
    if (k % 5 === 4) {
      // split open: husk, white flesh, hollow
      const h = rel(m, 0, -0.02, 0, 0.35, 0, 0.2);
      put(
        tube(
          [
            [0, -0.17, 0],
            [0, -0.1, 0],
            [0, 0.02, 0],
            [0, 0.09, 0],
          ],
          [0.08, 0.17, 0.215, 0.22],
          10,
          0,
        ),
        h,
        (l, n) => HUSK(0.4 + n.y * 0.5),
      );
      put(
        lens(
          Array.from({ length: 10 }, (_, i) => [Math.cos((i / 10) * TAU) * 0.215, Math.sin((i / 10) * TAU) * 0.215]),
          -0.09,
          0.02,
        ),
        rel(h, 0, 0.095, 0),
        (l) => FLESH(Math.hypot(l.x, l.z) * 6),
      );
    } else put(ball(9, 7), rel(m, 0, 0, 0, 0.3, 0, 0, s, s * 1.12, s), (l, n) => (green ? GREEN : HUSK)(0.45 + n.y * 0.5));
  }
  const boat = lay(bx, bz, -0.95, 0.04, 1.1).multiply(M(0, 0, 0, -0.06, 0, -0.3)),
    { skins, point } = hull();
  const OUT = tones('#7a5236', '#9b6d45', '#b98a5a'),
    IN = tones('#8a6240', '#b58a5c', '#cda673'),
    teal = tones('#2f7f86', '#58aaa6'),
    line = col('#efe4c6');
  put(skins[0], boat, (l, n) => {
    const e = (l.y - (0.68 + 0.26 * Math.max(0, l.z / 2.2) ** 2)) / 0.68;
    return e > -0.3
      ? teal(0.4 + noise(l.z * 2, e * 6) * 0.7)
      : e > -0.44
        ? line
        : OUT(0.25 + 0.5 * Math.abs(Math.sin(e * 16)) + noise(l.z * 1.5, 2) * 0.3);
  });
  put(skins[1], boat, (l) => IN(0.2 + noise(l.z * 1.4, l.y * 6) * 0.8));
  for (const s of [-1, 1])
    put(
      tube(
        [0, 0.15, 0.3, 0.45, 0.6, s > 0 ? 0.72 : 0.84].map((u) => point(u, s * 1.55, 0.03).toArray()),
        [0.09, 0.09, 0.09, 0.09, 0.09, 0.06],
        6,
      ),
      boat,
      wood(BLEACHED, 3),
    );
  for (const u of [0.12, 0.3, 0.48, 0.66])
    put(
      tube(
        [-1.4, -0.9, -0.4, 0, 0.4, 0.9, 1.4].map((a) => point(u, a, 0.13).toArray()),
        Array(7).fill(0.07),
        5,
      ),
      boat,
      wood(BARK, u * 9),
    );
  for (const u of [0.22, 0.52]) {
    const w = point(u, 1.3, 0.12).x;
    put(
      tube(
        [
          [-w, 0, 0],
          [0, 0, 0],
          [w, 0, 0],
        ],
        [0.16, 0.16, 0.16],
        6,
      ),
      rel(boat, 0, 0.5, (u - 0.5) * 4.4, 0, 0, 0, 1, 0.4, 1),
      wood(BLEACHED, u * 20),
    );
  }
  put(
    lens(
      Array.from({ length: 9 }, (_, i) => {
        const p = point(0, (i / 8 - 0.5) * 3, 0.02);
        return [p.x, p.y];
      }),
      0.04,
    ),
    rel(boat, 0, 0, -2.2, -Math.PI / 2),
    (l) => (l.z > 0.45 ? teal(0.6) : OUT(0.6)),
  );
  put(
    tube(
      [
        [0, 0, 0],
        [0, 0.03, 1.1],
        [0, 0, 2.3],
      ],
      [0.07, 0.07, 0.07],
      6,
    ),
    lay(bx - 1.9, bz + 1.4, 0.5, 0.08),
    wood(BLEACHED, 8),
  ); // an oar
  put(
    lens(
      [
        [-0.14, 0],
        [-0.17, 0.35],
        [-0.1, 0.65],
        [0.1, 0.65],
        [0.17, 0.35],
        [0.14, 0],
      ],
      0.05,
    ),
    lay(bx - 1.9, bz + 1.4, 0.5, 0.1).multiply(M(0, 0, 2.25)),
    teal(0.7).clone(),
  );
  return { bow: V(0, 0.72, -2.2).applyMatrix4(boat) };
}

const wet = (...hex) => tones(...hex.map((h) => col(h).multiplyScalar(1.45))); // seen through water, so painted brighter than life
function reef(r) {
  const PINK = wet('#d23a6c', '#ff7f98', '#ffd0c8'),
    ORANGE = wet('#e05a22', '#ff9a44', '#ffd694'),
    VIOLET = wet('#7a4cc0', '#b487ec', '#e2c8ff'),
    GOLD = wet('#cf9422', '#ffd24e', '#fff4b0'),
    CREAM = wet('#b7a27c', '#e9dcb4', '#fffbe4'),
    RAMPS = [PINK, ORANGE, VIOLET, GOLD, CREAM];
  const heads = {
    antler(m, ramp) {
      for (let k = 0; k < 6; k++) {
        const a = k * 2.4 + r(),
          o = k ? 0.22 + r() * 0.2 : 0,
          h = 0.55 + r() * 0.4;
        put(
          tube(
            [
              [Math.cos(a) * o * 0.3, 0, Math.sin(a) * o * 0.3],
              [Math.cos(a) * o, h * 0.5, Math.sin(a) * o],
              [Math.cos(a) * o * 1.5, h, Math.sin(a) * o * 1.5],
            ],
            [0.12, 0.095, 0.075],
            5,
            0,
          ),
          m,
          (l) => ramp(0.15 + l.y),
        );
      }
    },
    brain(m, ramp) {
      put(ball(11, 6), rel(m, 0, 0.05, 0, 0, 0, 0, 0.55, 0.42, 0.5), (l) =>
        ramp(0.35 + 0.45 * Math.sin(l.x * 9 + Math.sin(l.z * 7) * 1.6) * (l.y > 0 ? 1 : 0.3)),
      );
    },
    table(m, ramp) {
      for (let k = 0; k < 3; k++)
        put(
          lens(
            Array.from({ length: 11 }, (_, i) => {
              const a = (i / 11) * TAU,
                d = (0.5 - k * 0.09) * (0.85 + r() * 0.3);
              return [Math.cos(a) * d, Math.sin(a) * d];
            }),
            0.05,
            0.12,
          ),
          rel(m, (r() - 0.5) * 0.4, 0.2 + k * 0.2, (r() - 0.5) * 0.4, (r() - 0.5) * 0.25, 0, (r() - 0.5) * 0.25),
          (l) => ramp(Math.hypot(l.x, l.z) * 1.9),
        );
      put(
        tube(
          [
            [0, 0, 0],
            [0, 0.5, 0],
          ],
          [0.16, 0.1],
          5,
        ),
        m,
        ramp(0.1).clone(),
      );
    },
    pipes(m, ramp) {
      for (let k = 0; k < 5; k++) {
        const a = k * 1.26,
          h = 0.35 + r() * 0.5;
        put(
          tube(
            [
              [0, 0, 0],
              [0.05, h * 0.6, 0],
              [0.07, h, 0],
            ],
            [0.1, 0.12, 0.14],
            7,
            0,
          ),
          rel(m, Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2, 0, a, -0.12),
          (l, n) => (n.y > 0.9 ? ramp(0) : ramp(0.35 + l.y * 0.8)),
        );
      }
    },
  };
  const kinds = Object.keys(heads),
    GRASS = wet('#1f7a4e', '#4fb35c', '#a5dc78');
  for (let p = 0; p < 13; p++) {
    // coral gardens, the first six off the starting beach
    const a = p < 6 ? 0.36 + p * 0.17 : 1.6 + (p - 6) * 0.62 + r() * 0.2,
      c = p % 2 ? -7.5 - r() * 2 : -10.5 - r() * 2;
    let k = 88;
    while (k > 40 && inland(Math.cos(a) * k, Math.sin(a) * k) < c) k -= 0.2;
    const place = (n, d, make) => {
      const w = n * 2.4 + p,
        x = Math.cos(a) * k + Math.cos(w) * d,
        z = Math.sin(a) * k + Math.sin(w) * d,
        h = height(x, z);
      if (h < -0.38 && h > -1.7) make(x, z, h);
    };
    for (let n = 0; n < 6; n++)
      place(n, n ? 0.75 + n * 0.17 : 0, (x, z, h) =>
        heads[kinds[(p + n) % 4]](lay(x, z, r() * TAU, -0.05, Math.min(1.3, -h * (0.95 + r() * 0.2))), RAMPS[(p + n * 2) % 5]),
      );
    for (let n = 0; n < 3; n++)
      place(n + 7, 2.3 + r() * 0.8, (x, z, h) => {
        for (let b = 0; b < 6; b++) {
          const w = r() * TAU,
            d = r() * 0.45,
            t = (0.55 + r() * 0.35) * Math.min(1, -h);
          put(
            tube(
              [
                [0, 0, 0],
                [0.04, t * 0.55, 0],
                [0.16, t, 0],
              ],
              [0.075, 0.085, 0.03],
              3,
              0,
            ),
            M(x + Math.cos(w) * d, h - 0.03, z + Math.sin(w) * d, 0, r() * TAU),
            (l) => GRASS(l.y * 1.3),
          );
        }
      });
    for (let n = 0; n < 2; n++)
      place(n * 3 + 2, 2.4 + r(), (x, z, h) => {
        const q = 0.35 + r() * 0.4;
        put(ball(8, 5), M(x, h + q * 0.15, z, 0, r() * TAU, 0.1, q * 1.25, q * 0.8, q), rockPaint);
      });
  }
}

function camp(r) {
  const at = lay(SPAWN.x + 3, SPAWN.z - 2);
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU,
      s = 0.18 + r() * 0.05;
    put(ball(8, 6), rel(at, Math.cos(a) * 0.85, 0.07, Math.sin(a) * 0.85, 0, r() * 6, 0.15, s * 1.3, s * 0.95, s), rockPaint);
  }
  const CHAR = tones('#2a2024', '#4a3228', '#8a5f3f'),
    EMBER = tones('#ff9a45', '#5a3230'),
    IRON = col('#77767c');
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + 0.3;
    put(
      tube(
        [
          [Math.cos(a) * 0.62, 0.06, Math.sin(a) * 0.62],
          [Math.cos(a) * 0.28, 0.24, Math.sin(a) * 0.28],
          [Math.cos(a + 0.5) * 0.06, 0.4, Math.sin(a + 0.5) * 0.06],
        ],
        [0.1, 0.095, 0.08],
        6,
      ),
      at,
      (l) => CHAR(Math.hypot(l.x, l.z) * 1.7),
    );
  }
  put(ball(10, 6), rel(at, 0, 0.02, 0, 0, 0, 0, 0.55, 0.09, 0.55), (l) => EMBER(Math.hypot(l.x, l.z) * 1.3));
  const seat = lay(SPAWN.x + 1.9, SPAWN.z - 4, -0.55, 0.2);
  put(
    tube(
      [
        [-0.95, 0, 0],
        [0, 0.03, 0.05],
        [0.95, 0, 0],
      ],
      [0.25, 0.26, 0.23],
      9,
      0,
    ),
    seat,
    wood(BARK, 4),
  );
  for (const x of [-0.955, 0.955]) put(ball(8, 4), rel(seat, x, 0, 0, 0, 0, 0, 0.03, 0.2, 0.2), CUT);

  // The raft that brought you here: lashed logs, a leaning mast and what is left of the sail.
  const raft = lay(SPAWN.x + 5, SPAWN.z + 3, 0.5, 0.1).multiply(M(0, 0, 0, 0.05, 0, -0.05));
  for (let k = 0; k < 7; k++) {
    const z = (k - 3) * 0.41,
      a = -1.55 - ((k * 5) % 3) * 0.17,
      b = [1.6, 1.75, 0.7, 1.55, 1.8, 1.1, 1.65][k],
      sawn = k !== 2 && k !== 5;
    put(
      tube(
        [
          [a, 0, 0],
          [0, 0.02, 0],
          [b, 0, 0],
        ],
        [0.2, 0.21, sawn ? 0.2 : 0.09],
        8,
        sawn ? 0 : 1,
      ),
      rel(raft, 0, 0.06, z),
      wood(BARK, k * 7),
    );
    for (const [x, on] of [
      [a - 0.005, 1],
      [b + 0.005, sawn],
    ])
      if (on) put(ball(8, 4), rel(raft, x, 0.06, z, 0, 0, 0, 0.03, 0.17, 0.17), CUT);
  }
  for (const x of [-1, 0.95]) {
    put(
      tube(
        [
          [x, 0.36, -1.5],
          [x + 0.05, 0.38, 0],
          [x, 0.36, 1.45],
        ],
        [0.1, 0.11, 0.1],
        7,
      ),
      raft,
      wood(BLEACHED, x * 5),
    );
    for (const z of [-1.23, -0.41, 0.41, 1.23]) put(ball(8, 5), rel(raft, x, 0.35, z, 0, 0, 0, 0.17, 0.15, 0.1), col('#d8c08c'));
  }
  put(
    tube(
      [
        [0.1, 0.1, 0],
        [0.22, 1.3, 0.03],
        [0.34, 2.5, 0.06],
        [0.4, 2.95, 0.02],
      ],
      [0.13, 0.11, 0.095, 0.05],
      7,
    ),
    raft,
    wood(BARK, 9),
  );
  put(
    tube(
      [
        [-0.8, 2.12, 0.16],
        [0.3, 2.34, 0.18],
        [1.4, 2.5, 0.16],
      ],
      [0.07, 0.085, 0.065],
      6,
    ),
    raft,
    wood(BLEACHED, 2),
  );
  put(ball(8, 6), rel(raft, 0.1, 0.18, 0, 0, 0, 0, 0.24, 0.12, 0.24), col('#cdb583'));
  // A barrel that came ashore with it.
  const barrel = lay(SPAWN.x + 7.6, SPAWN.z + 0.6, 0.9, 0.36).multiply(M(0, 0, 0, 0, 0, 1.45));
  put(
    tube(
      [-0.52, -0.37, -0.36, -0.24, -0.23, 0.23, 0.24, 0.36, 0.37, 0.52].map((y) => [0, y, 0]),
      [0.31, 0.365, 0.38, 0.4, 0.39, 0.39, 0.4, 0.38, 0.365, 0.31],
      11,
      0,
    ),
    barrel,
    (l) => (Math.abs(Math.abs(l.y) - 0.3) < 0.065 ? IRON : BARK(0.45 + 0.4 * Math.abs(Math.sin(Math.atan2(l.z, l.x) * 6)))),
  );
  return { at, raft };
}

// ---- Things that move a little: flames and the sail ----
function flames(scene, at) {
  const s = new Shape();
  // The outer layers show only their far side, so each paler flame sits inside a darker rim.
  [
    [1.35, 0.4, '#ec6f34', 1],
    [1.02, 0.29, '#ffae42', 1],
    [0.66, 0.18, '#fff0b4', 0],
  ].forEach(([h, w, c, inside]) => {
    const g = tube(
      [0, 0.1, 0.24, 0.42, 0.62, 0.82, 1].map((y) => [0, y * h, 0]),
      [0.5, 0.86, 1, 0.86, 0.55, 0.26, 0.05].map((k) => k * w),
      10,
      0,
    );
    if (inside) for (let i = 0; i < g.idx.length; i += 3) [g.idx[i], g.idx[i + 1]] = [g.idx[i + 1], g.idx[i]];
    s.add(g, new THREE.Matrix4(), col(c));
  });
  const g = s.geometry(),
    rest = Float32Array.from(s.pos),
    mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true }));
  mesh.position.setFromMatrixPosition(at);
  mesh.position.y += 0.12;
  mesh.frustumCulled = false;
  scene.add(mesh);
  return {
    mesh,
    sway(t) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = rest[i * 3],
          y = rest[i * 3 + 1],
          z = rest[i * 3 + 2],
          k = y * y * 0.55;
        p.setXYZ(
          i,
          x + (Math.sin(t * 2.1 - y * 2.6) * 0.17 + Math.sin(t * 3.3 - y * 4) * 0.05) * k,
          y * (1 + Math.sin(t * 1.7) * 0.05),
          z + Math.sin(t * 1.6 - y * 2.2 + 2) * 0.12 * k,
        );
      }
      p.needsUpdate = true;
    },
  };
}
function sail(scene, raft) {
  const W = 9,
    H = 8,
    drop = [0.95, 0.84, 1, 0.72, 0.86, 1.02, 0.9, 0.66, 0.78, 0.5],
    s = new Shape(),
    pos = [],
    nor = [],
    idx = [],
    CLOTH = tones('#fbf2d8', '#d9caa4'),
    RED = col('#d8604c');
  let n = 0;
  for (let j = 0; j <= H; j++)
    for (let i = 0; i <= W; i++) {
      const u = i / W,
        v = j / H;
      pos.push(-0.7 + u * 2, 2.12 + u * 0.36 - v * 1.62 * drop[i], 0.24 + Math.sin(u * 3.1) * Math.sin(v * 2.6) * 0.3);
      nor.push(-Math.cos(u * 3.1) * 0.5, 0.15 + Math.cos(v * 2.6) * -0.25, 0.85);
      const hole = (i === 5 && j === 3) || (i === 6 && j === 3) || (i === 5 && j === 4) || (i === 1 && j === 6);
      if (i < W && j < H && !hole) {
        const a = j * (W + 1) + i;
        idx.push(a, a + W + 1, a + 1, a + 1, a + W + 1, a + W + 2);
      }
    }
  s.add({ pos, nor, idx }, new THREE.Matrix4(), () => {
    const row = Math.floor(n++ / (W + 1));
    return row === 2 || row === 3 ? RED : CLOTH(row / H);
  });
  const g = s.geometry(),
    mesh = new THREE.Mesh(g, material({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.applyMatrix4(raft);
  mesh.castShadow = true;
  scene.add(mesh);
  return (t) => {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = Math.floor(i / (W + 1)) / H,
        u = (i % (W + 1)) / W;
      p.setZ(i, pos[i * 3 + 2] + Math.sin(t * 0.9 + u * 2.4 - v * 1.8) * 0.11 * v);
    }
    p.needsUpdate = true;
  };
}

function crystals(scene, r) {
  if (!HOME) return { lights: [], tris: 0 };
  const s = new Shape(),
    ICE = tones('#2b8f9c', '#4fc4c6', '#a4f1e6', '#f2fffb'),
    lights = [];
  const cluster = (x, z, size, n) => {
    const y = CAVE.floor;
    for (let k = 0; k < n; k++) {
      const a = k * 2.4 + r(),
        lean = k ? 0.22 + r() * 0.4 : 0.06,
        h = size * (k ? 0.45 + r() * 0.5 : 1.15),
        d = k ? 0.16 + size * 0.14 : 0;
      s.add(
        crystal(h, 0.13 + size * 0.07 * (k ? 0.8 : 1.1), 0.28 * size + 0.08),
        M(x + Math.cos(a) * d, y - 0.08, z - Math.sin(a) * d, 0, a, -lean),
        (l, n) => ICE(0.3 + n.y * 0.25 + n.z * 0.25 + (l.y / (h + 0.3)) * 0.35),
      );
    }
  };
  // Tuck each cluster just inside the wall, wherever the wall really is.
  const inside = (x, z) => {
    for (let k = 0; k < 40 && caveS(x, z) > -0.95; k++) {
      x += (CAVE.x - x) * 0.06;
      z += (CAVE.z - z) * 0.06;
    }
    return [x, z];
  };
  [
    [-20.8, -10.2, 1.35, 7, 1],
    [-9.6, -11.2, 1.25, 7, 1],
    [-7, -5.6, 0.8, 5, 0],
    [-18.4, -2.6, 0.7, 5, 0],
  ].forEach(([X, Z, size, n, lit]) => {
    const [x, z] = inside(X, Z);
    cluster(x, z, size, n);
    if (lit) {
      const l = new THREE.PointLight('#74e6de', 0, 14, 1.1);
      l.position.set(x + (CAVE.x - x) * 0.14, CAVE.floor + 2.4, z + (CAVE.z - z) * 0.14);
      scene.add(l);
      lights.push(l);
    }
  });
  cluster(-5.6, 10.5, 1.15, 7); // marks the way in
  // The secret room: crystals round the walls, and a warm pool with a rim of stones.
  cluster(1.3, -21.2, 1.3, 7);
  cluster(6.9, -17.5, 1, 6);
  cluster(2.2, -17.6, 0.75, 5);
  cluster(8.2, -20.6, 0.6, 4);
  s.add(ball(18, 5), M(SPA.x, CAVE.floor - 0.02, SPA.z, 0, 0, 0, SPA.r, 0.1, SPA.r), (l) => ICE(0.5 + (0.5 - Math.hypot(l.x, l.z)) * 0.7));
  for (let k = 0; k < 15; k++) {
    const a = (k / 15) * TAU,
      w = 0.2 + r() * 0.12;
    s.add(
      ball(7, 5),
      M(SPA.x + Math.cos(a) * (SPA.r + 0.08), CAVE.floor + 0.04, SPA.z + Math.sin(a) * (SPA.r + 0.08), 0, a, 0, w, w * 0.75, w),
      (l, n) => ROCK(0.1 + n.y * 0.25).multiplyScalar(0.5),
    );
  }
  const mesh = new THREE.Mesh(s.geometry(), material({ vertexColors: true, emissive: col('#1f7f8a'), emissiveIntensity: 0.6 }));
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  return {
    lights,
    home: lights.map((l) => l.position.clone()),
    hidden: [V(2.4, CAVE.floor + 2.3, -20.6), V(6.3, CAVE.floor + 2.3, -18.6)],
    tris: s.idx.length / 3,
  };
}

// ---- Animals: one mesh for all of them. Each part is moved by writing its vertices, so a whole flock is one draw call ----
export class Zoo {
  constructor() {
    this.all = new Shape();
  }
  part(shape) {
    const start = this.all.pos.length;
    this.all.add(
      shape,
      ID,
      (() => {
        let i = 0;
        return () => C.fromArray(shape.col, 3 * i++);
      })(),
    );
    return { start, pos: shape.pos, nor: shape.nor };
  }
  build(scene) {
    this.geo = this.all.geometry();
    this.p = this.geo.attributes.position;
    this.n = this.geo.attributes.normal;
    const m = (this.mesh = new THREE.Mesh(this.geo, material({ vertexColors: true })));
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    scene.add(m);
  }
  write(part, m) {
    const e = m.elements,
      P = this.p.array,
      N = this.n.array,
      { pos, nor, start } = part;
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i],
        y = pos[i + 1],
        z = pos[i + 2],
        a = nor[i],
        b = nor[i + 1],
        c = nor[i + 2],
        o = start + i;
      P[o] = e[0] * x + e[4] * y + e[8] * z + e[12];
      P[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      P[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      N[o] = e[0] * a + e[4] * b + e[8] * c;
      N[o + 1] = e[1] * a + e[5] * b + e[9] * c;
      N[o + 2] = e[2] * a + e[6] * b + e[10] * c;
    }
    this.dirty = true;
  }
}
const ID = new THREE.Matrix4(),
  C = new THREE.Color(),
  root = new THREE.Matrix4(),
  limb = new THREE.Matrix4(),
  hand = new THREE.Matrix4(),
  out = new THREE.Matrix4();
const Q = new THREE.Quaternion(),
  Q2 = new THREE.Quaternion(),
  E = new THREE.Euler(0, 0, 0, 'YXZ'),
  P1 = V(),
  P2 = V(),
  P3 = V(),
  S1 = V(1, 1, 1);
const set = (m, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => m.compose(P1.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S1.set(s, s, s));

// Two-part wings. lift and tip are angles; fold 1 tucks them against the body.
function wings(zoo, a, x, y, z, span, lift, tip, fold) {
  a.wings.forEach(([inner, outer], i) => {
    const s = i ? -1 : 1;
    Q.setFromEuler(E.set(0, 0, s * lift));
    Q2.setFromEuler(E.set(0, s * 1.45, 0));
    Q2.premultiply(Q3.setFromEuler(E.set(0, 0, -s * 1.25)));
    Q.slerp(Q2, fold);
    limb.compose(P1.set(s * x, y, z), Q, S1.set(1, 1, 1));
    limb.premultiply(root);
    zoo.write(inner, limb);
    set(hand, s * span * (1 - fold * 0.55), 0, 0, 0, 0, s * tip * (1 - fold));
    hand.premultiply(limb);
    zoo.write(outer, hand);
  });
}
const Q3 = new THREE.Quaternion();
const add = (zoo, m, part, ...a) => {
  set(limb, ...a);
  out.multiplyMatrices(m, limb);
  zoo.write(part, out);
};
const wing = (inner, outer, paintIn, paintOut) =>
  [1, -1].map((s) =>
    [
      [inner, paintIn],
      [outer, paintOut],
    ].map(([o, paint]) =>
      new Shape().add(
        lens(
          o.map(([x, z]) => [x * s, z]),
          0.035,
        ),
        ID,
        (l) => paint(l.x * s, l.z),
      ),
    ),
  );

function animals(scene, r, perches) {
  const zoo = new Zoo(),
    near = (a, p, d = 45) => Math.abs(a.x - p.x) < d && Math.abs(a.z - p.z) < d;
  // A smooth loop round the island at a set distance from the coast.
  const loop = (c) => {
    let k = Array.from({ length: 180 }, (_, i) => {
      const a = (i / 180) * TAU;
      let d = 34;
      while (d < 84 && inland(Math.cos(a) * d, Math.sin(a) * d) > c) d += 0.25;
      return d;
    });
    for (let n = 0; n < 5; n++) k = k.map((v, i) => (k[(i + 179) % 180] + v * 2 + k[(i + 1) % 180]) / 4);
    return (a, out = 0) => {
      const u = ((((a / TAU) % 1) + 1) % 1) * 180,
        i = Math.floor(u),
        d = k[i % 180] + (k[(i + 1) % 180] - k[i % 180]) * (u - i) + out;
      return [Math.cos(a) * d, Math.sin(a) * d];
    };
  };

  // Crabs: sidle about, run from the player, dig in, peep out again.
  // Facing +z. A wide flat shell with a point at each side, eyes on stalks, big curved pincers and thin arched legs.
  const crabKind = (dark, mid, light, pale) => {
    const T = tones(dark, mid, light),
      P = tones(mid, pale, '#fff6e6'),
      INK = col('#1c1622'),
      side = (f) => [1, -1].map(f);
    const body = new Shape().add(ball(16, 9), M(0, 0.23, -0.02, 0.1, 0, 0, 0.37, 0.125, 0.245), (l, n) =>
      n.y < -0.25
        ? P(0.6)
        : T(
            0.3 +
              n.y * 0.42 +
              l.z * 0.12 +
              (Math.abs(Math.hypot(l.x * 1.3, l.z + 0.3) - 0.5) < 0.09 ? -0.2 : 0) +
              (Math.hypot(Math.abs(l.x) - 0.45, l.z - 0.25) < 0.17 ? 0.38 : 0),
          ),
    );
    for (const s of [1, -1])
      body
        .add(
          tube(
            [
              [s * 0.29, 0.24, 0.04],
              [s * 0.37, 0.25, 0.09],
              [s * 0.45, 0.27, 0.16],
            ],
            [0.09, 0.055, 0.008],
            6,
          ),
          ID,
          (l, n) => T(0.45 + n.y * 0.3),
        )
        .add(
          tube(
            [
              [s * 0.1, 0.28, 0.16],
              [s * 0.115, 0.4, 0.215],
            ],
            [0.034, 0.028],
            6,
          ),
          ID,
          T(0.55).clone(),
        )
        .add(ball(9, 7), M(s * 0.12, 0.455, 0.225, 0, 0, 0, 0.078, 0.084, 0.074), col('#fffaf0'))
        .add(ball(7, 6), M(s * 0.115, 0.462, 0.272, 0, 0, 0, 0.042, 0.055, 0.038), INK);
    body.add(
      tube(
        [
          [-0.06, 0.2, 0.215],
          [0, 0.185, 0.225],
          [0.06, 0.2, 0.215],
        ],
        [0.012, 0.016, 0.012],
        5,
      ),
      ID,
      INK,
    );
    const legs = side((s) =>
      new Shape().add(
        tube(
          [
            [0, 0, 0],
            [s * 0.13, 0.13, 0],
            [s * 0.25, 0.1, 0],
            [s * 0.33, -0.05, 0],
            [s * 0.37, -0.2, 0],
          ],
          [0.042, 0.046, 0.038, 0.027, 0.007],
          6,
        ),
        ID,
        (l) =>
          Math.abs(l.x) > 0.325
            ? T(0).clone().multiplyScalar(0.6)
            : T(0.62 - Math.abs(l.x) * 0.9 + (Math.abs(Math.abs(l.x) - 0.2) < 0.03 ? 0.3 : 0)),
      ),
    );
    // An arm, a fat palm, and two fingers that nearly meet. The right one is the bigger.
    const claws = side((s) => {
      const k = s > 0 ? 1.16 : 0.94,
        c = new Shape(),
        at = M(s * 0.17, 0.05, 0.13, 0, -s * 0.3, s * 0.12, k),
        paint = (l, n) => T(0.42 + n.y * 0.35 + l.z * 0.25);
      c.add(
        tube(
          [
            [0, 0, 0],
            [s * 0.12, 0.05, 0.02],
            [s * 0.17, 0.05, 0.12],
          ],
          [0.045, 0.05, 0.05],
          6,
        ),
        ID,
        T(0.35).clone(),
      ).add(ball(11, 8), rel(at, 0, 0.02, 0.09, 0, 0, 0, 0.115, 0.1, 0.13), paint);
      const finger = (pts, r) => c.add(tube(pts, r, 6), at, (l) => (l.z > 0.27 ? P(0.8) : l.z > 0.21 ? P(0.35) : T(0.6)));
      finger(
        [
          [s * 0.06, 0.02, 0.17],
          [s * 0.115, 0.025, 0.25],
          [s * 0.085, 0.03, 0.33],
          [s * 0.02, 0.03, 0.375],
        ],
        [0.06, 0.05, 0.035, 0.008],
      );
      finger(
        [
          [-s * 0.055, 0.02, 0.17],
          [-s * 0.085, 0.03, 0.23],
          [-s * 0.065, 0.03, 0.3],
          [-s * 0.015, 0.03, 0.335],
        ],
        [0.045, 0.038, 0.026, 0.007],
      );
      return c;
    });
    return { body, legs, claws };
  };
  const crabs = [],
    CRABS = [
      crabKind('#8f1f22', '#dc4028', '#ff8a4a', '#ffd9a8'),
      crabKind('#9a4a1e', '#ee8a34', '#ffd070', '#fff0cc'),
      crabKind('#26407a', '#3f86c4', '#8fdcdc', '#ffd9a8'),
    ];
  for (let n = 0; n < (COLD ? 0 : 8); n++) {
    let x,
      z,
      tries = 0;
    do {
      const a = n < 4 ? 0.45 + n * 0.21 : r() * TAU;
      let k = 80;
      const c = 2.2 + r() * 3;
      while (inland(Math.cos(a) * k, Math.sin(a) * k) < c) k -= 0.2;
      x = Math.cos(a) * k;
      z = Math.sin(a) * k;
    } while (++tries < 20 && boulders.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + 1));
    crabs.push({
      x,
      z,
      home: [x, z],
      y: height(x, z),
      nx: 0,
      nz: 0,
      dir: r() * TAU,
      goal: 0,
      face: r() * TAU,
      side: 1,
      speed: 0,
      dug: 0,
      state: 'idle',
      wait: r() * 4,
      phase: r() * 6,
      size: 0.95 + r() * 0.3,
      ...((k) => ({
        body: zoo.part(k.body),
        claws: k.claws.map((c) => zoo.part(c)),
        legs: [0, 1, 2, 3, 4, 5].map((i) => zoo.part(k.legs[i % 2])),
      }))(CRABS[[0, 1, 0, 2, 0, 1, 2, 0][n]]),
    });
  }
  const head = (c, to, state, wait) => {
    c.goal = to;
    c.state = state;
    c.wait = wait;
    c.side = Math.abs(turn(c.face, to + Math.PI / 2)) < Math.PI / 2 ? 1 : -1;
  };
  function crab(c, dt, player, time) {
    const dx = c.x - player.x,
      dz = c.z - player.z,
      d = Math.hypot(dx, dz),
      home = Math.atan2(c.home[0] - c.x, c.home[1] - c.z);
    c.wait -= dt;
    if (c.state === 'hide') {
      if (d < 6) c.wait = Math.max(c.wait, 3.5);
      if (c.wait <= 0) {
        c.state = 'idle';
        c.wait = 2.5;
      }
    } else if (d < 4 && c.state !== 'flee') {
      const [gx, gz] = gradient(c.x, c.z, bare, 1),
        g = Math.hypot(gx, gz) || 1,
        s = dx * -gz + dz * gx > 0 ? 1 : -1;
      head(c, Math.atan2((dx / d) * 0.35 - (gz / g) * s, (dz / d) * 0.35 + (gx / g) * s), 'flee', 1 + r() * 0.7);
    } // along the shore, not into the sea
    else if (c.wait <= 0) {
      if (c.state === 'flee') {
        c.state = 'hide';
        c.wait = 6;
      } else if (c.state === 'walk') {
        c.state = 'idle';
        c.wait = 2 + r() * 5;
      } else head(c, Math.hypot(c.home[0] - c.x, c.home[1] - c.z) > 3.5 ? home : r() * TAU, 'walk', 1.4 + r() * 2.2);
    }
    const pace = c.state === 'flee' ? 3.3 : c.state === 'walk' ? 0.6 : 0;
    c.speed += (pace - c.speed) * ease(dt, 6);
    c.dir += turn(c.dir, c.goal) * ease(dt, c.speed > 1 ? 9 : 4);
    const nx = c.x + Math.sin(c.dir) * c.speed * dt,
      nz = c.z + Math.cos(c.dir) * c.speed * dt,
      ax = c.x + Math.sin(c.dir) * 0.5,
      az = c.z + Math.cos(c.dir) * 0.5,
      h = height(ax, az);
    if (h > 0.12 && h < 1.5 && Math.abs(h - c.y) < 0.45) {
      c.x = nx;
      c.z = nz;
    } else if (c.state === 'flee') {
      c.state = 'hide';
      c.wait = 6;
    } else if (c.state === 'walk') head(c, home, 'walk', 1.5);
    c.face += turn(c.face, c.goal + (c.side * Math.PI) / 2) * ease(dt, c.speed > 0.05 ? 6 : 0);
    const [gx, gz] = gradient(c.x, c.z),
      k = ease(dt, 10);
    c.nx += (-gx - c.nx) * k;
    c.nz += (-gz - c.nz) * k;
    c.y += (height(c.x, c.z) - c.y) * ease(dt, 20);
    c.dug += ((c.state === 'hide' ? (d < 3.5 ? 1 : 0.72) : 0) - c.dug) * ease(dt, c.state === 'hide' ? 5 : 2);
    c.phase += c.speed * dt * 7;
    root.compose(
      P1.set(c.x, c.y - c.dug * 0.58 * c.size, c.z),
      Q.setFromUnitVectors(UP, P2.set(c.nx, 1, c.nz).normalize()).multiply(Q2.setFromAxisAngle(UP, c.face)),
      S1.setScalar(c.size),
    );
    zoo.write(c.body, root);
    const busy = Math.min(1, c.speed * 0.8),
      up = c.state === 'flee' || c.state === 'hide' ? 0.5 : 0;
    c.raise = (c.raise || 0) + (up - (c.raise || 0)) * ease(dt, 6);
    const wave = (1 - busy) * smooth(0.75, 0.95, Math.sin(time * 0.5 + c.size * 40)) * (0.55 + Math.sin(time * 4) * 0.35);
    c.claws.forEach((p, i) => {
      const s = i ? -1 : 1;
      add(zoo, root, p, s * 0.24, 0.22, 0.13, -c.raise - 0.12 - (i ? 0 : wave), s * 0.12, 0);
    });
    c.legs.forEach((p, i) => {
      const s = i % 2 ? -1 : 1,
        row = (i >> 1) - 1;
      add(
        zoo,
        root,
        p,
        s * 0.26,
        0.2,
        row * 0.13 - 0.06,
        0,
        -s * row * 0.5,
        s * Math.sin(c.phase + row * 2.1 + (s > 0 ? 0 : 1.6)) * 0.32 * busy,
      );
    });
  }

  // Macaws: perch, look about, and glide off to another perch when you come close.
  const COATS = [
    {
      back: tones('#a3221f', '#d8342a', '#f0603f'),
      belly: col('#e2452f'),
      inner: tones('#2f66c4', '#f3bb35', '#d8342a'),
      outer: tones('#2a55b0', '#3f86d8'),
      tail: tones('#2f66c4', '#d8342a'),
    },
    {
      back: tones('#1d5fae', '#2f8fd6', '#58b6e6'),
      belly: col('#f6b52e'),
      inner: tones('#1d4f9e', '#2f8fd6', '#46a8de'),
      outer: tones('#1d4f9e', '#2f6fc0'),
      tail: tones('#1d4f9e', '#2f8fd6'),
    },
    {
      back: tones('#2c7a35', '#49a83f', '#86cc4d'),
      belly: col('#9fd552'),
      inner: tones('#2a62b8', '#49a83f', '#86cc4d'),
      outer: tones('#2c7a35', '#2a62b8'),
      tail: tones('#d8483a', '#49a83f'),
    },
  ].map((c) => ({
    body: new Shape().add(ball(10, 7), M(0, 0, 0, 0, 0, 0, 0.16, 0.165, 0.29), (l, n) => (l.y < -0.1 ? c.belly : c.back(0.35 + n.y * 0.5))),
    head: new Shape()
      .add(ball(8, 6), M(0, 0.05, 0.08, 0, 0, 0, 0.14, 0.14, 0.15), (l, n) => c.back(0.5 + n.y * 0.5))
      .add(ball(6, 5), M(0, 0.0, 0.225, 0.5, 0, 0, 0.06, 0.09, 0.075), col('#2a2530'))
      .add(ball(6, 4), M(0.075, 0.03, 0.13, 0, 0, 0, 0.075, 0.07, 0.075), col('#fff4e2'))
      .add(ball(6, 4), M(-0.075, 0.03, 0.13, 0, 0, 0, 0.075, 0.07, 0.075), col('#fff4e2')),
    tail: new Shape().add(ball(6, 5), M(0, 0, -0.33, 0, 0, 0, 0.085, 0.045, 0.38), (l) => c.tail(l.z * 0.5 + 0.5)),
    wings: wing(
      [
        [-0.02, 0.1],
        [0.2, 0.14],
        [0.36, 0.12],
        [0.37, -0.18],
        [0.18, -0.22],
        [-0.02, -0.18],
      ],
      [
        [-0.03, 0.12],
        [0.2, 0.1],
        [0.42, 0],
        [0.5, -0.12],
        [0.34, -0.2],
        [0.16, -0.22],
        [-0.03, -0.18],
      ],
      (x, z) => c.inner(z * 3 + 0.65),
      (x) => c.outer(x * 2),
    ),
  }));
  const parrots = [];
  for (let n = 0; n < (COLD ? 0 : 6); n++) {
    const c = COATS[[0, 1, 0, 1, 2, 0][n]],
      at = n ? perches.filter((p) => !p.used).sort((a, b) => a.order - b.order)[n < 3 ? 0 : 2 + n * 3] : perches[0];
    at.used = true;
    parrots.push({
      perch: at,
      x: at.x,
      y: at.y + 0.32,
      z: at.z,
      yaw: r() * TAU,
      pitch: -0.72,
      bank: 0,
      fold: 1,
      amp: 0,
      phase: r() * 6,
      look: 0,
      gaze: 0,
      wait: r() * 3,
      body: zoo.part(c.body),
      head: zoo.part(c.head),
      tail: zoo.part(c.tail),
      wings: c.wings.map((w) => w.map((s) => zoo.part(s))),
    });
  }
  function takeOff(p, player) {
    const free = perches.filter((q) => !q.used && Math.hypot(q.x - player.x, q.z - player.z) > 11 && Math.hypot(q.x - p.x, q.z - p.z) < 48);
    if (!free.length) return;
    const to = free[Math.floor(r() * free.length)];
    p.perch.used = false;
    to.used = true;
    p.perch = to;
    const a = V(p.x, p.y, p.z),
      d = V(to.x, to.y + 0.32, to.z),
      run = Math.hypot(d.x - a.x, d.z - a.z);
    let top = 0;
    for (let k = 1; k < 12; k++) top = Math.max(top, bare(a.x + ((d.x - a.x) * k) / 12, a.z + ((d.z - a.z) * k) / 12));
    const y = Math.max((top + 6.5 - (a.y + d.y) / 8) / 0.75, a.y + 3, d.y + 3),
      away = Math.atan2(a.x - player.x, a.z - player.z),
      k = Math.min(9, run * 0.35);
    cries.push({ x: p.x, z: p.z });
    p.path = [
      a,
      V(a.x + Math.sin(away) * k, y, a.z + Math.cos(away) * k),
      V(d.x - ((d.x - a.x) / run) * k * 0.8, y, d.z - ((d.z - a.z) / run) * k * 0.8),
      d,
    ];
    p.t = 0;
    p.time = (run + (y - a.y)) / 6 + 0.8;
  }
  const curve = (o, [a, b, c, d], t) => {
    const s = 1 - t;
    return o
      .set(0, 0, 0)
      .addScaledVector(a, s * s * s)
      .addScaledVector(b, 3 * s * s * t)
      .addScaledVector(c, 3 * s * t * t)
      .addScaledVector(d, t * t * t);
  };
  function parrot(p, dt, player, time) {
    if (!p.path && Math.hypot(p.x - player.x, p.z - player.z) < 5 && Math.abs(p.y - player.y) < 6) takeOff(p, player);
    let fold = 1,
      pitch = -0.72,
      bank = 0,
      amp = 0;
    if (p.path) {
      p.t = Math.min(1, p.t + dt / p.time);
      const u = p.t * p.t * (3 - 2 * p.t);
      curve(P2, p.path, u);
      curve(P3, p.path, Math.min(1, u + 0.02)).sub(P2);
      p.x = P2.x;
      p.y = P2.y;
      p.z = P2.z;
      const flat = Math.hypot(P3.x, P3.z),
        t = p.t * p.time,
        left = p.time - t;
      if (flat > 1e-3) {
        const want = turn(p.yaw, Math.atan2(P3.x, P3.z));
        p.yaw += want * ease(dt, 5);
        bank = clamp(-want * 1.2, -0.6, 0.6);
        pitch = left < 0.9 ? -0.5 : clamp(-Math.atan2(P3.y, flat) * 0.6, -0.6, 0.45);
      }
      fold = left < 0.15 ? 1 : 0;
      amp = t < 1.5 || left < 1 ? 0.7 : 0.1 + 0.45 * smooth(0.1, 0.8, Math.sin(time * 0.9)); // flap away, then mostly glide
      if (p.t >= 1) p.path = null;
    } else {
      p.wait -= dt;
      if (p.wait < 0) {
        p.wait = 1.5 + r() * 4;
        p.look = (r() - 0.5) * 1.9;
      }
    }
    p.gaze += ((p.path ? 0 : p.look) - p.gaze) * ease(dt, 4);
    p.fold += (fold - p.fold) * ease(dt, 7);
    p.pitch += (pitch - p.pitch) * ease(dt, 5);
    p.bank += (bank - p.bank) * ease(dt, 4);
    p.amp += (amp - p.amp) * ease(dt, 4);
    p.phase += dt * TAU * 2.3;
    const flap = Math.sin(p.phase) * p.amp,
      late = Math.sin(p.phase - 0.9) * p.amp;
    set(root, p.x, p.y - flap * 0.05, p.z, p.pitch, p.yaw, p.bank, 1.35);
    zoo.write(p.body, root);
    add(zoo, root, p.head, 0, 0.07, 0.2, -p.pitch * 0.85, p.gaze, 0);
    add(zoo, root, p.tail, 0, 0, -0.22, p.fold * 0.5, 0, 0);
    wings(zoo, p, 0.11, 0.07, 0.1, 0.34, 0.14 + flap, late * 0.8 - 0.08, p.fold);
  }

  // Gulls: wide lazy circles.
  const WHITE = tones('#cfd8dc', '#ffffff'),
    GREY = tones('#8c9aa6', '#b9c4cb');
  const gullBody = new Shape()
    .add(ball(8, 6), M(0, 0, 0, 0, 0, 0, 0.14, 0.13, 0.36), (l, n) => WHITE(0.6 + n.y * 0.4))
    .add(ball(6, 5), M(0, 0.05, 0.36, 0, 0, 0, 0.11, 0.11, 0.13), col('#ffffff'))
    .add(ball(5, 4), M(0, 0.02, 0.5, 0, 0, 0, 0.05, 0.05, 0.1), col('#f4a93a'))
    .add(ball(6, 4), M(0, 0, -0.42, 0, 0, 0, 0.13, 0.04, 0.16), col('#ffffff'));
  const gullWings = wing(
    [
      [-0.02, 0.1],
      [0.3, 0.17],
      [0.56, 0.15],
      [0.57, -0.13],
      [0.28, -0.15],
      [-0.02, -0.16],
    ],
    [
      [-0.04, 0.14],
      [0.3, 0.09],
      [0.62, -0.04],
      [0.92, -0.2],
      [0.6, -0.19],
      [0.3, -0.16],
      [-0.04, -0.13],
    ],
    (x, z) => GREY(0.5 - z * 2),
    (x) => (x > 0.55 ? C.set('#2c3038') : GREY(0.6 - x * 0.4)),
  );
  const gulls = [
    [44, 44, 10, 9.5],
    [47, 40, 13, 12],
    [56, -8, 11, 10],
    [-40, 40, 12, 10],
    [MOUNT.x, MOUNT.z, 13, 31],
  ].map(([x, z, R, up], n) => ({
    cx: x,
    cz: z,
    x,
    z,
    R,
    up,
    a: n * 1.7,
    dir: n % 2 ? -1 : 1,
    phase: n,
    amp: 0,
    body: zoo.part(gullBody),
    wings: gullWings.map((w) => w.map((s) => zoo.part(s))),
  }));
  function gull(g, dt, time) {
    g.a += (g.dir * dt * 3.1) / g.R;
    const R = g.R * (1 + Math.sin(time * 0.11 + g.up) * 0.18);
    g.x = g.cx + Math.sin(g.a) * R;
    g.z = g.cz + Math.cos(g.a) * R;
    g.phase += dt * TAU * 1.5;
    g.amp += ((Math.sin(time * 0.37 + g.up * 3) > 0.72 ? 0.42 : 0) - g.amp) * ease(dt, 1.6);
    const flap = Math.sin(g.phase) * g.amp;
    set(root, g.x, g.up + Math.sin(time * 0.23 + g.up) * 0.7, g.z, 0.02, g.a + (g.dir * Math.PI) / 2, -g.dir * 0.3, 1.25);
    zoo.write(g.body, root);
    wings(zoo, g, 0.08, 0.05, 0.05, 0.54, 0.2 + flap, -0.24 + Math.sin(g.phase - 0.9) * g.amp * 0.7, 0);
  }

  // Butterflies: drift round a clearing with slow wingbeats.
  const OUTLINE = [
      [0, 0.1],
      [0.12, 0.27],
      [0.31, 0.31],
      [0.36, 0.16],
      [0.22, 0.02],
      [0.29, -0.12],
      [0.22, -0.27],
      [0.08, -0.22],
      [0, -0.08],
    ],
    flutter = [];
  const HUES = [
    ['#2c4fb8', '#4fa8f0'],
    ['#d9731f', '#ffc044'],
    ['#c9417c', '#ff9fc0'],
    ['#d8c33a', '#fff29a'],
  ].map(([a, b]) => {
    const t = tones(b, b, a);
    return [1, -1].map((s) =>
      new Shape().add(
        lens(
          OUTLINE.map(([x, z]) => [x * s, z]),
          0.025,
        ),
        ID,
        (l) => t(Math.hypot(l.x, l.z) * 2.6),
      ),
    );
  });
  const bug = new Shape().add(ball(5, 4), M(0, 0, 0, 0, 0, 0, 0.055, 0.055, 0.2), col('#3a2b33'));
  for (let n = 0, tries = 0; !COLD && n < 9 && tries < 4000; tries++) {
    const x = (r() - 0.5) * 110,
      z = (r() - 0.5) * 110,
      h = height(x, z),
      k = (Math.round((z + HALF) * RES) * GN + Math.round((x + HALF) * RES)) * 4;
    if (h < 1.6 || h > 6 || splat[k] > 40 || pathDist(x, z) > (n < 6 ? 5 : 20) || flutter.some((f) => Math.hypot(f.cx - x, f.cz - z) < 9))
      continue;
    flutter.push({
      cx: x,
      cz: z,
      x,
      z,
      seed: r() * 50,
      dx: 0,
      dz: 0,
      yaw: 0,
      y: h + 1,
      wings: HUES[n % 4].map((s) => zoo.part(s)),
      body: zoo.part(bug),
    });
    n++;
  }
  function butterfly(f, dt, player, time) {
    const t = time * 0.34 + f.seed,
      x = f.cx + Math.sin(t) * 2.6 + Math.sin(t * 2.3 + 1) * 0.8,
      z = f.cz + Math.cos(t * 0.8) * 2.6 + Math.sin(t * 1.9) * 0.8;
    const ax = x - player.x,
      az = z - player.z,
      d = Math.hypot(ax, az) || 1,
      shy = 1.6 * (1 - smooth(1, 3, d));
    f.dx += ((ax / d) * shy - f.dx) * ease(dt, 2);
    f.dz += ((az / d) * shy - f.dz) * ease(dt, 2);
    const ox = f.x,
      oz = f.z;
    f.x = x + f.dx;
    f.z = z + f.dz;
    f.y += (height(f.x, f.z) + 1.15 + Math.sin(t * 3.1) * 0.35 - f.y) * ease(dt, 2);
    if (dt > 0) f.yaw += turn(f.yaw, Math.atan2(f.x - ox, f.z - oz)) * ease(dt, 4);
    set(root, f.x, f.y, f.z, -0.25, f.yaw, 0, 1.1);
    zoo.write(f.body, root);
    const beat = 0.62 + Math.sin(time * 9 + f.seed) * 0.5 * smooth(-0.5, 0.2, Math.sin(time * 0.8 + f.seed));
    f.wings.forEach((p, i) => add(zoo, root, p, 0, 0.02, 0, 0, 0, (i ? -1 : 1) * beat));
  }

  // Fish: small shoals looping through the lagoon and the pond.
  const fishShape = (a, b, band) => {
    const t = wet(a, b),
      s = band && col(band).multiplyScalar(1.3);
    return [
      new Shape().add(ball(8, 6), M(0, 0, 0, Math.PI / 2, 0, 0, 0.1, 0.25, 0.17), (l, n) =>
        s && Math.abs(l.y - 0.15) < 0.25 ? s : t(0.45 + n.y * 0.55),
      ),
      new Shape().add(
        lens(
          [
            [0, 0.05],
            [0.16, -0.17],
            [0.05, -0.12],
            [-0.05, -0.12],
            [-0.16, -0.17],
          ],
          0.045,
        ),
        M(0, 0, 0, 0, 0, Math.PI / 2),
        t(0.3).clone(),
      ),
    ];
  };
  const FISH = [
      fishShape('#e8722a', '#ffb347', '#fff6e4'),
      fishShape('#d9b321', '#fff07a'),
      fishShape('#2a6fd0', '#6fc4ff', '#ffe066'),
      fishShape('#c8452f', '#ff9a6a'),
    ],
    lagoon = loop(-8.5),
    shoals = [];
  const shoal = (n, path, y, kind, rate) =>
    shoals.push({
      path,
      y,
      rate,
      f: r() * 6,
      scare: 0,
      dx: 0,
      dz: 0,
      x: path(0)[0],
      z: path(0)[1],
      fish: Array.from({ length: n }, (_, i) => ({
        lag: i * 0.13 + r() * 0.05,
        off: (r() - 0.5) * 1.1,
        deep: r() * 0.16,
        seed: r() * 9,
        body: zoo.part(FISH[kind][0]),
        tail: zoo.part(FISH[kind][1]),
      })),
    });
  [0.62, 0.98, 1.9, 3.1, 4.3, 5.5].forEach((a, i) =>
    shoal(6, (f) => lagoon(a + Math.sin(f) * 0.075, Math.cos(f) * 2), SEA - 0.32, i % 3, 0.24),
  );
  if (HOME) shoal(5, (f) => [POND.x + Math.sin(f) * 3.4, POND.z + Math.cos(f) * 3], POND.level - 0.3, 3, 0.26);
  function swim(s, dt, player, time) {
    const [cx, cz] = s.path(s.f - 0.35),
      ax = cx - player.x,
      az = cz - player.z,
      d = Math.hypot(ax, az) || 1;
    s.x = cx;
    s.z = cz;
    s.scare += ((d < 4 ? 1 : 0) - s.scare) * ease(dt, d < 4 ? 4 : 0.7);
    s.f += dt * s.rate * (1 + s.scare * 2.4);
    s.dx += ((ax / d) * s.scare * 1.8 - s.dx) * ease(dt, 2);
    s.dz += ((az / d) * s.scare * 1.8 - s.dz) * ease(dt, 2);
    for (const f of s.fish) {
      const a = s.f - f.lag,
        [x, z] = s.path(a),
        [u, v] = s.path(a + 0.12),
        yaw = Math.atan2(u - x, v - z),
        w = f.off + Math.sin(time * 0.7 + f.seed) * 0.18;
      set(
        root,
        x + Math.cos(yaw) * w + s.dx,
        s.y - f.deep,
        z - Math.sin(yaw) * w + s.dz,
        0,
        yaw + Math.sin(time * 4 + f.seed) * 0.07,
        0,
        1.15,
      );
      zoo.write(f.body, root);
      add(zoo, root, f.tail, 0, 0, -0.23, 0, Math.sin(time * 4 + f.seed - 1) * 0.32, 0);
    }
  }

  // Sea turtles: one long slow lap of the lagoon.
  const BACK = tones('#3f5a36', '#6f8a48', '#a9b565'),
    SKIN = tones('#5c7a55', '#a3b87c');
  const turtleBody = new Shape()
    .add(ball(16, 9), M(0, 0.02, 0, 0, 0, 0, 0.56, 0.27, 0.7), (l, n) =>
      l.y < -0.12 ? C.set('#e6d9a6') : BACK(0.25 + 0.55 * smooth(-0.35, 0.35, Math.sin(l.x * 7) * Math.sin(l.z * 6 + 0.8)) + n.y * 0.15),
    )
    .add(ball(9, 7), M(0, 0.02, 0.82, 0, 0, 0, 0.15, 0.13, 0.21), (l, n) => SKIN(0.5 + n.y * 0.4));
  const flipper = (s, w, d) =>
      new Shape().add(ball(8, 5), M(s * w * 0.8, 0, -d * 0.35, 0, s * 0.45, 0, w, 0.05, d), (l) => SKIN(0.75 - s * l.x * 0.4)),
    FLIP = [flipper(1, 0.42, 0.17), flipper(-1, 0.42, 0.17), flipper(1, 0.2, 0.13), flipper(-1, 0.2, 0.13)];
  const lap = loop(-11.5),
    turtles = (COLD ? [] : [0.42, 3.4]).map((a, n) => ({
      a,
      x: lap(a)[0],
      z: lap(a)[1],
      out: 0,
      yaw: 0,
      seed: n * 3,
      body: zoo.part(turtleBody),
      flips: FLIP.map((f) => zoo.part(f)),
    }));
  function turtle(t, dt, player, time, close) {
    t.a += (dt * 0.95) / 74;
    const [x, z] = lap(t.a, t.out),
      [u, v] = lap(t.a + 0.02, t.out);
    t.x = x;
    t.z = z;
    if (!close) return;
    t.out += ((Math.hypot(x - player.x, z - player.z) < 3.5 ? 3 : Math.sin(time * 0.09 + t.seed) * 1.4) - t.out) * ease(dt, 0.6);
    t.yaw += turn(t.yaw, Math.atan2(u - x, v - z)) * (dt ? ease(dt, 2) : 1);
    const s = time * 1.5 + t.seed;
    set(root, x, SEA - 0.3 + Math.sin(time * 0.33 + t.seed) * 0.1, z, Math.sin(s) * 0.03, t.yaw, 0, 1.2);
    zoo.write(t.body, root);
    t.flips.forEach((p, i) => {
      const side = i % 2 ? -1 : 1,
        front = i < 2;
      add(
        zoo,
        root,
        p,
        side * (front ? 0.36 : 0.32),
        -0.02,
        front ? 0.42 : -0.5,
        0,
        side * (front ? 0.15 + Math.cos(s) * 0.38 : 0.7 + Math.cos(s + 2) * 0.15),
        side * (front ? Math.sin(s) * 0.42 : Math.sin(s + 2) * 0.12),
      );
    });
  }

  zoo.build(scene);
  const step = (dt, time, player, all) => {
    for (const c of crabs) if (all || near(c, player)) crab(c, dt, player, time);
    for (const p of parrots) if (all || p.path || near(p, player)) parrot(p, dt, player, time);
    for (const g of gulls) if (all || near({ x: g.cx, z: g.cz }, player, 60)) gull(g, dt, time);
    for (const f of flutter) if (all || near(f, player)) butterfly(f, dt, player, time);
    for (const s of shoals) if (all || near(s, player)) swim(s, dt, player, time);
    for (const t of turtles) turtle(t, dt, player, time, all || near(t, player));
    if (zoo.dirty) {
      zoo.p.needsUpdate = zoo.n.needsUpdate = true;
      zoo.dirty = false;
    }
  };
  step(0, 0, { x: 999, y: 0, z: 999 }, true); // everyone takes their place
  return { step, mesh: zoo.mesh, tris: zoo.all.idx.length / 3, crabs, parrots, gulls, flutter, shoals, turtles };
}
const MOUNT = { x: Math.max(-40, MOUNTAIN.x), z: Math.max(-40, MOUNTAIN.z) };

export const cries = []; // birds that just took fright: { x, z }. The game empties it.
export function buildLife(scene) {
  const r = rng({ home: 29, castle: 39, ring: 49, fire: 59, pine: 69 }[ISLE]);
  const { at, raft } = camp(r),
    { bow } = beach(r);
  reef(r);
  const mast = V(0.41, 3, 0.02).applyMatrix4(raft);
  let tris = 0;
  const still = material({ vertexColors: true });
  for (const s of squares.values()) {
    const m = new THREE.Mesh(s.geometry(), still);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    tris += s.idx.length / 3;
  }
  const fire = flames(scene, at),
    flap = sail(scene, raft),
    ice = crystals(scene, r);
  const glow = new THREE.PointLight('#ff7a2e', 1.6, 6.5, 1.5);
  glow.position.setFromMatrixPosition(at);
  glow.position.y += 1.5;
  scene.add(glow);

  // Perches: the mast first, then the wreck, then boulders and palm tops from nearest the start outwards.
  const palms = trees
    .filter((t, i) => t.kind === 'palm' && t.h && i % 3 === 0)
    .map((t) => V(t.x + Math.cos(t.lean) * t.bend, t.y + t.h + 0.35, t.z + Math.sin(t.lean) * t.bend));
  const perches = [mast, HOME ? bow : mast, ...boulders.filter((b) => b.r > 1.2).map((b) => V(b.x, b.y + b.h, b.z)), ...palms].map(
    (p, i) => ({ x: p.x, y: p.y, z: p.z, order: i < 2 ? i : Math.hypot(p.x - SPAWN.x, p.z - SPAWN.z) }),
  );
  const zoo = animals(scene, r, perches);

  function update(time, dt, player, inCave) {
    fire.mesh.visible = inCave < 0.5;
    if (Math.hypot(player.x - SPAWN.x, player.z - SPAWN.z) < 60) {
      fire.sway(time);
      flap(time);
    }
    glow.intensity = (1.6 + Math.sin(time * 2.7) * 0.1 + Math.sin(time * 4.3) * 0.07) * (1 - inCave);
    // The same two lights serve both caves, wherever he is.
    const hid = nearGrotto(player.x, player.z);
    ice.lights.forEach((l, i) => {
      l.intensity = 12 * inCave;
      l.position.copy(hid ? ice.hidden[i] : ice.home[i]);
    });
    zoo.step(Math.min(dt, 0.1), time, player);
  }
  update.triangles = Math.round(tris + ice.tris + zoo.tris + fire.mesh.geometry.index.count / 3 + 144);
  update.zoo = zoo;
  update.wreck = bow; // for tests
  return update;
}
