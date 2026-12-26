// Trees, grass, flowers, creepers and fruit, dressed in the sprites from sprites.js.
import * as THREE from 'three';
import { ID, HOME, LAVA, COLD } from './isles.js';
import {
  onIce,
  tundra,
  SITES,
  hillDist,
  TERRACES,
  rng,
  noise,
  clamp,
  smooth,
  height,
  bare,
  VILLAGE,
  POOLS,
  inTown,
  DEN,
  PLINTHS,
  onHouse,
  trodden,
  gradient,
  slope,
  inland,
  splat,
  GN,
  RES,
  HALF,
  pathDist,
  caveS,
  boulders,
  stream,
  SPAWN,
  MOUNTAIN,
  POND,
  SKYLIGHT,
} from './world.js';
import { trees, fruit, solidAt } from './trees.js';
import { RUNS } from './flume.js';
import { moss } from './secrets.js';
// Small things that would be lost in long grass.
const odd = moss.flatMap((m) =>
    m.kind === 'ring'
      ? [[m.x, m.z, 1.7]]
      : m.kind === 'rock'
        ? [[m.x, m.z, 0.9]]
        : m.kind === 'flower'
          ? m.hops.map((h) => [h.x, h.z, 0.6])
          : [],
  ),
  byOdd = (x, z, d = 0) => odd.some((o) => Math.hypot(o[0] - x, o[1] - z) < o[2] + d);
import { cardMaterial, frondMaterial, woodMaterial, ROW, col } from './look.js';
import { ART, sheet, DOTS, TIERS } from './sprites.js';

export const SUN = new THREE.Vector3(-0.52, 0.7, 0.62).normalize();
const TAU = Math.PI * 2,
  CHUNK = 24;
const facing = (x, y, z) => (x * SUN.x + y * SUN.y + z * SUN.z) / (Math.hypot(x, y, z) || 1);
// Does the mountain stand between this spot and the sun?
function shaded(x, y, z) {
  for (let d = 1.5; d < 40; d += 1.2) if (bare(x + SUN.x * d, z + SUN.z * d) > y + SUN.y * d) return 1;
  return 0;
}

const chunksOf = (size = CHUNK) => {
  const m = new Map();
  return {
    m,
    at(x, z, make) {
      const k = Math.floor(x / size) + ',' + Math.floor(z / size);
      if (!m.has(k)) m.set(k, make());
      return m.get(k);
    },
  };
};

// Flat pictures facing the camera, one instance each.
export class Cards {
  constructor(size) {
    this.c = chunksOf(size);
    this.n = 0;
  }
  // o: scale, base (0 stands, .5 centred, 1 hangs), sway (px; 2 = grass), row, alt, tone, phase, bend, near, pick
  add(
    name,
    r,
    x,
    y,
    z,
    { scale = 1, base = 0, sway = 0, row, alt = row, tone = 0, phase = 0, bend = 0, near = 0, flip = r() < 0.5, pick } = {},
  ) {
    const list = ART[name],
      a = list[pick ?? Math.floor(r() * list.length)],
      [u0, v0, u1, v1] = a.uv,
      c = this.c.at(x, z, () => []);
    c.push(
      x,
      y,
      z,
      (a.w / DOTS) * scale,
      (a.h / DOTS) * scale,
      base,
      sway,
      flip ? u1 : u0,
      v0,
      flip ? u0 : u1,
      v1,
      ROW[row],
      ROW[alt],
      tone,
      0,
      phase,
      bend,
      near,
    );
    this.n++;
  }
  build(mat, { cast = false, receive = false } = {}) {
    const g = new THREE.Group();
    for (const list of this.c.m.values()) {
      const b = new THREE.InstancedBufferGeometry(),
        buf = new THREE.InstancedInterleavedBuffer(new Float32Array(list), 18),
        n = list.length / 18;
      b.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
      b.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
      for (const [name, size, at] of [
        ['spot', 3, 0],
        ['size', 4, 3],
        ['where', 4, 7],
        ['tint', 4, 11],
        ['lean', 3, 15],
      ])
        b.setAttribute(name, new THREE.InterleavedBufferAttribute(buf, size, at));
      b.setIndex([0, 1, 2, 0, 2, 3]);
      b.instanceCount = n;
      const box = new THREE.Box3(),
        v = new THREE.Vector3();
      for (let i = 0; i < n; i++) box.expandByPoint(v.set(list[i * 18], list[i * 18 + 1], list[i * 18 + 2]));
      b.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      b.boundingSphere.radius += 4;
      const m = new THREE.Mesh(b, mat);
      m.castShadow = cast;
      m.receiveShadow = receive;
      m.customDepthMaterial = mat.userData.depth;
      g.add(m);
    }
    return g;
  }
}
// Real surfaces: fronds (sprites on drooping strips) and trunks.
export class Mesh {
  constructor(extras, size) {
    this.extras = extras;
    this.c = chunksOf(size);
    this.tris = 0;
  }
  at(x, z) {
    return this.c.at(x, z, () => ({ position: [], normal: [], index: [], n: 0, ...Object.fromEntries(this.extras.map(([k]) => [k, []])) }));
  }
  build(mat, { cast = true, receive = false } = {}) {
    const g = new THREE.Group();
    for (const c of this.c.m.values()) {
      const b = new THREE.BufferGeometry();
      for (const [name, size] of [['position', 3], ['normal', 3], ...this.extras])
        b.setAttribute(name, new THREE.Float32BufferAttribute(c[name], size));
      b.setIndex(c.index);
      b.computeBoundingSphere();
      b.boundingSphere.radius += 1;
      this.tris += c.index.length / 3;
      const m = new THREE.Mesh(b, mat);
      m.castShadow = cast;
      m.receiveShadow = receive;
      if (mat.userData.depth) m.customDepthMaterial = mat.userData.depth;
      g.add(m);
    }
    return g;
  }
}

// How every tree is put together. The sea uses it too, for the islands seen from the raft.
export function painter({ crown, low, frond, wood, r, ground }) {
  // A drooping leaf: two strips folded along the rib. o: L length, W half width, rise, drop, fold, art, row, tone, sway
  function blade(x, y, z, a, o) {
    const c = frond.at(x, z),
      dx = Math.cos(a),
      dz = Math.sin(a),
      S = o.seg || 6,
      list = ART[o.art],
      [u0, v0, u1, v1] = list[Math.floor(r() * list.length)].uv;
    const P = (u) => {
      const out = o.L * (u - 0.16 * u * u * (o.drop > 1.4 ? 1.6 : 1));
      return [x + dx * out, y + o.rise * Math.sin(u * 2.3) - o.drop * Math.pow(u, 2.1), z + dz * out];
    };
    for (const s of [-1, 1])
      for (let k = 0; k <= S; k++) {
        const u = k / S,
          p = P(u),
          W = o.W,
          fold = o.fold * W,
          n = facing(-dz * s * o.fold + dx * 0.25, 1, dx * s * o.fold + dz * 0.25);
        const tone = o.tone + 0.55 + (n - 0.62) * 1.5 - u * 0.1;
        for (const e of [0, 1]) {
          c.position.push(p[0] - dz * s * W * e, p[1] - fold * e, p[2] + dx * s * W * e);
          c.normal.push(0, 1, 0);
          c.arts.push(u0 + (u1 - u0) * u, (v0 + v1) / 2 + (s * e * (v1 - v0)) / 2);
          c.tint.push(ROW[o.row], ROW[o.row], tone, 0);
          c.rock.push(o.phase, (o.sway ?? 1.3) * (0.7 + u * 0.6));
        }
        if (k) {
          const b = c.n + k * 2;
          c.index.push(b - 2, b - 1, b, b - 1, b + 1, b);
        }
        if (k === S) c.n += (S + 1) * 2;
      }
  }
  function tube(pts, radii, dark, light, { rings = 0, sides = 7, phase = 0, sway = 0 } = {}) {
    const c = wood.at(pts[0][0], pts[0][2]),
      a = col(dark),
      b = col(light),
      base = c.n;
    let run = 0;
    pts.forEach((p, k) => {
      if (k) run += Math.hypot(p[0] - pts[k - 1][0], p[1] - pts[k - 1][1], p[2] - pts[k - 1][2]);
      for (let s = 0; s <= sides; s++) {
        const an = (s / sides) * TAU,
          nx = Math.cos(an),
          nz = Math.sin(an),
          t = clamp(0.5 + facing(nx, 0.1, nz) * 0.75, 0, 1);
        c.position.push(p[0] + nx * radii[k], p[1], p[2] + nz * radii[k]);
        c.normal.push(nx * 0.8, 0.5, nz * 0.8);
        c.color.push(a.r + (b.r - a.r) * t, a.g + (b.g - a.g) * t, a.b + (b.b - a.b) * t);
        c.bark.push(rings, run);
        c.rock.push(phase, (sway * k) / (pts.length - 1));
        if (k && s) {
          const q = base + k * (sides + 1) + s;
          c.index.push(q - 1, q, q - sides - 1, q - 1, q - sides - 1, q - sides - 2);
        }
      }
    });
    c.n += pts.length * (sides + 1);
  }
  // A ball of leaf clumps, lit from the sun's side.
  function lobe(
    x,
    y,
    z,
    R,
    n,
    art,
    row,
    { flat = 0.78, scale = 1, tone = 0, phase = 0, sway = 1.3, cards = crown, bottom = 1.65, rand = 0.9 } = {},
  ) {
    for (let i = 0; i < n; i++) {
      const up = 1 - (bottom * (i + 0.5)) / n,
        a = i * 2.4 + r() * 0.6,
        s = Math.sqrt(Math.max(0, 1 - up * up)),
        dx = Math.cos(a) * s,
        dz = Math.sin(a) * s;
      cards.add(art, r, x + dx * R, y + up * R * flat, z + dz * R, {
        scale: scale * (0.88 + r() * 0.24),
        base: 0.5,
        sway,
        row,
        tone: tone + facing(dx, up * 0.9, dz) * 2.3 - 0.75 + (r() - 0.5) * rand,
        phase,
      });
    }
  }

  // A pine: drooping branches in rings, wide at the bottom, with snow on the upper ones. Small ones lean, and lose half their branches to the wind.
  const conifer = (t, T, ph, small) => {
    const a = r() * TAU,
      bend = small ? 0.22 : 0.04,
      at = (f) => [t.x + Math.cos(a) * bend * f * f * t.h, t.y + t.h * f, t.z + Math.sin(a) * bend * f * f * t.h],
      w = small ? 0.09 : 0.21,
      tiers = small ? 4 : Math.round(3 + t.h * 0.7),
      wide = small ? 0.36 + t.h * 0.13 : 0.86 + t.h * 0.1;
    tube([[t.x, t.y - 0.3, t.z], at(0.35), at(0.89)], [w * 1.3, w, 0.04], '#2c2228', '#80604c', { phase: ph, sway: small ? 0.5 : 0.7 });
    for (let i = 0; i < tiers; i++) {
      const f = i / (tiers - 1),
        q = at((small ? 0.42 : 0.36) + 0.64 * f),
        dots = (wide * (1 - f * 0.86) + 0.12) * 2 * DOTS * (small ? 0.8 + r() * 0.35 : 0.95 + r() * 0.1),
        size = TIERS.reduce((m, v) => (Math.abs(v - dots) < Math.abs(m - dots) ? v : m));
      crown.add('tier' + size, r, q[0], q[1], q[2], {
        base: 1,
        sway: small ? 0.5 : 0.7,
        row: 'broad',
        tone: T * 0.8,
        phase: ph,
        near: 0.1,
      });
    }
  };
  const draw = {
    pine: (t, T, ph) => conifer(t, T, ph, false),
    dwarf: (t, T, ph) => conifer(t, T, ph, true),
    palm(t, T, ph) {
      const n = 10,
        pts = [],
        rad = [],
        top = [t.x + Math.cos(t.lean) * t.bend, t.y + t.h, t.z + Math.sin(t.lean) * t.bend];
      for (let k = 0; k <= n; k++) {
        const f = k / n;
        pts.push([t.x + Math.cos(t.lean) * t.bend * f * f, t.y - 0.3 + f * (t.h + 0.3), t.z + Math.sin(t.lean) * t.bend * f * f]);
        rad.push(0.25 - f * 0.12 + (k === 0 ? 0.1 : 0));
      }
      tube(pts, rad, '#5e4032', '#b99263', { rings: 1, phase: ph, sway: 1.3 });
      const turn = r() * TAU,
        count = 11 + ((r() * 3) | 0);
      for (let f = 0; f < 3; f++)
        blade(...top, turn + f * 2.2 + r(), {
          L: 1.9,
          W: 0.5,
          rise: -0.1,
          drop: 2.2,
          fold: 0.5,
          art: 'frond',
          row: 'dry',
          tone: T - 0.9,
          phase: ph,
        });
      for (let f = 0; f < count; f++)
        blade(top[0], top[1] + 0.05, top[2], turn + (f / count) * TAU + (r() - 0.5) * 0.2, {
          L: (2.7 + r() * 0.6) * (0.85 + t.s * 0.15),
          W: 0.66,
          rise: f % 2 ? 1.0 : 0.45,
          drop: f % 2 ? 1.75 : 2.05,
          fold: 0.42,
          art: 'frond',
          row: 'palm',
          tone: T + (f % 2 ? 0.35 : -0.35),
          phase: ph,
        });
      for (let k = 0; k < 4; k++) {
        const a = k * 1.7 + turn;
        crown.add('coconut', r, top[0] + Math.cos(a) * 0.24, top[1] - 0.16 - r() * 0.14, top[2] + Math.sin(a) * 0.24, {
          base: 0.5,
          sway: 1.3,
          row: 'dry',
          tone: -1.4 + T,
          phase: ph,
        });
      }
    },
    broad(t, T, ph) {
      const s = t.s,
        tx = t.x + Math.cos(t.lean) * t.bend,
        tz = t.z + Math.sin(t.lean) * t.bend,
        y = t.y + t.h;
      tube(
        [
          [t.x, t.y - 0.3, t.z],
          [t.x, t.y + 0.4, t.z],
          [(t.x + tx) / 2, t.y + t.h * 0.5, (t.z + tz) / 2],
          [tx, y + 0.6, tz],
        ],
        [0.62 * s, 0.4 * s, 0.3 * s, 0.2 * s],
        '#38262a',
        '#805940',
        { phase: ph, sway: 1.3 },
      );
      lobe(tx, y + 1.35 * s, tz, 1.4 * s, 24, 'broad', 'broad', { tone: T + 0.25, phase: ph });
      const turn = r() * TAU;
      for (let k = 0; k < 5; k++) {
        const a = turn + k * 1.257,
          d = 1.5 * s;
        lobe(tx + Math.cos(a) * d, y + (0.35 + r() * 0.6) * s, tz + Math.sin(a) * d, 0.92 * s, 13, 'broad', 'broad', {
          tone: T - 0.1,
          phase: ph,
          bottom: 1.5,
        });
      }
    },
    gold(t, T, ph) {
      const s = t.s,
        tx = t.x + Math.cos(t.lean) * t.bend,
        tz = t.z + Math.sin(t.lean) * t.bend,
        y = t.y + t.h;
      tube(
        [
          [t.x, t.y - 0.3, t.z],
          [t.x, t.y + 0.4, t.z],
          [tx, y + 0.7, tz],
        ],
        [0.55 * s, 0.34 * s, 0.18 * s],
        '#33242a',
        '#7c5237',
        { phase: ph, sway: 1.3 },
      );
      lobe(tx, y + 1.05 * s, tz, 1.3 * s, 34, 'small', 'gold', { tone: T + 0.3, phase: ph });
      const turn = r() * TAU;
      for (let k = 0; k < 4; k++) {
        const a = turn + k * 1.6,
          d = 1.1 * s;
        lobe(tx + Math.cos(a) * d, y + (0.25 + r() * 0.5) * s, tz + Math.sin(a) * d, 0.8 * s, 14, 'small', 'gold', {
          tone: T,
          phase: ph,
          bottom: 1.5,
        });
      }
      for (let k = 0; k < 7; k++) {
        const a = r() * TAU,
          d = r() * 2.6;
        low.add('litter', r, t.x + Math.cos(a) * d, ground(t.x + Math.cos(a) * d, t.z + Math.sin(a) * d) + 0.02, t.z + Math.sin(a) * d, {
          base: 0.3,
          row: 'gold',
          tone: 1,
          near: 0.15,
        });
      }
    },
    giant(t, T, ph) {
      const s = t.s,
        y = t.y + t.h,
        turn = r() * TAU;
      tube(
        [
          [t.x, t.y - 0.4, t.z],
          [t.x, t.y + 1, t.z],
          [t.x, t.y + 3, t.z],
          [t.x, y - 1, t.z],
          [t.x, y + 0.6, t.z],
        ],
        [0.95, 0.66, 0.5, 0.44, 0.3],
        '#3a2a30',
        '#927058',
        { sides: 9, phase: ph, sway: 1 },
      );
      for (let k = 0; k < 5; k++) {
        const a = turn + k * 1.257,
          c = Math.cos(a),
          q = Math.sin(a),
          R = 1.25;
        const g = ground(t.x + c * R, t.z + q * R);
        tube(
          [
            [t.x + c * 0.3, t.y + 2.7, t.z + q * 0.3],
            [t.x + c * 0.62, t.y + 1.3, t.z + q * 0.62],
            [t.x + c * 0.95, (t.y + 0.5 + g) / 2, t.z + q * 0.95],
            [t.x + c * R, g - 0.3, t.z + q * R],
          ],
          [0.16, 0.24, 0.2, 0.18],
          '#3a2a30',
          '#8a684f',
        );
      }
      lobe(t.x, y + 1.7, t.z, 2, 30, 'broad', 'broad', { flat: 0.55, tone: T + 0.2, phase: ph, scale: 1.12 });
      for (let k = 0; k < 7; k++) {
        const a = turn + (k / 7) * TAU,
          d = 2.5 + r() * 0.5;
        tube(
          [
            [t.x, y - 0.6, t.z],
            [t.x + Math.cos(a) * d * 0.6, y + 0.3, t.z + Math.sin(a) * d * 0.6],
            [t.x + Math.cos(a) * d, y + 0.8, t.z + Math.sin(a) * d],
          ],
          [0.26, 0.17, 0.09],
          '#3a2a30',
          '#8a684f',
          { phase: ph, sway: 1 },
        );
        lobe(t.x + Math.cos(a) * d, y + 0.75 + r() * 0.6, t.z + Math.sin(a) * d, 1.35, 16, 'broad', 'broad', {
          flat: 0.6,
          tone: T - 0.15,
          phase: ph,
          scale: 1.1,
          bottom: 1.5,
        });
      }
      for (let k = 0; k < 9; k++) {
        const a = r() * TAU,
          d = 1.4 + r() * 2.2;
        crown.add('vine', r, t.x + Math.cos(a) * d, y + 0.5, t.z + Math.sin(a) * d, {
          base: 1,
          sway: 1.3,
          row: 'wild',
          tone: T - 0.3,
          phase: ph,
          scale: 1 + r() * 0.35,
        });
      }
    },
    banana(t, T, ph) {
      const y = t.y + t.h,
        turn = r() * TAU;
      tube(
        [
          [t.x, t.y - 0.2, t.z],
          [t.x, t.y + t.h * 0.6, t.z],
          [t.x, y + 0.15, t.z],
        ],
        [0.24, 0.17, 0.12],
        '#4a6a38',
        '#b4b862',
        { phase: ph, sway: 0.8 },
      );
      for (let f = 0; f < 8; f++)
        blade(t.x, y, t.z, turn + f * 2.4, {
          L: (2 + r() * 0.7) * t.s,
          W: 0.64,
          rise: 1.5 - f * 0.1,
          drop: 1.1 + f * 0.14,
          fold: 0.32,
          art: 'banana',
          row: 'banana',
          tone: T - 0.2 - f * 0.08,
          phase: ph,
          sway: 1,
        });
      if (r() < 0.6)
        crown.add('bananas', r, t.x + Math.cos(turn) * 0.3, y - 0.25, t.z + Math.sin(turn) * 0.3, {
          base: 0.5,
          sway: 1,
          row: 'gold',
          tone: T,
          phase: ph,
          near: 0.3,
        });
    },
    fern(t, T, ph) {
      const y = t.y + t.h,
        turn = r() * TAU;
      tube(
        [
          [t.x, t.y - 0.2, t.z],
          [t.x, t.y + t.h * 0.5, t.z],
          [t.x, y, t.z],
        ],
        [0.26, 0.18, 0.2],
        '#33242a',
        '#7a5a44',
        { phase: ph, sway: 1 },
      );
      for (let f = 0; f < 13; f++)
        blade(t.x, y, t.z, turn + f * 2.4, {
          L: 1.9 * t.s,
          W: 0.52,
          rise: 0.95 - f * 0.05,
          drop: 1.0 + f * 0.09,
          fold: 0.3,
          art: 'fern',
          row: 'wild',
          tone: T + 0.7 - f * 0.05,
          phase: ph,
          sway: 1,
        });
    },
  };
  return { blade, tube, lobe, draw };
}
export const FROND = [
    ['arts', 2],
    ['tint', 4],
    ['rock', 2],
  ],
  TRUNK = [
    ['color', 3],
    ['bark', 2],
    ['rock', 2],
  ];
export function buildPlants(scene) {
  const t0 = performance.now(),
    r = rng(7);
  const crown = new Cards(),
    low = new Cards(),
    frond = new Mesh([
      ['arts', 2],
      ['tint', 4],
      ['rock', 2],
    ]),
    wood = new Mesh([
      ['color', 3],
      ['bark', 2],
      ['rock', 2],
    ]);

  const { blade, tube, lobe, draw } = painter({ crown, low, frond, wood, r, ground: height });
  for (const t of trees) draw[t.kind](t, shaded(t.x, t.y + t.h, t.z) ? -1 : 0, r() * TAU);

  // ---- Undergrowth. It takes the shadows of whatever stands over it, so it is never brighter than the ground it grows on. ----
  const weight = (x, z, k) => splat[(Math.round((z + HALF) * RES) * GN + Math.round((x + HALF) * RES)) * 4 + k] / 255;
  const groundFern = (x, y, z, s) => {
    const turn = r() * TAU,
      n = 7;
    for (let f = 0; f < n; f++)
      blade(x, y, z, turn + (f / n) * TAU, {
        L: (0.95 + r() * 0.3) * s,
        W: 0.4 * s,
        rise: 0.62 * s,
        drop: 0.62 * s,
        fold: 0.25,
        art: 'fern',
        row: 'wild',
        tone: 0.5 - shaded(x, y, z) * 1.2,
        phase: turn,
        sway: 0.4,
        seg: 4,
      });
  };
  const bigLeaf = (x, y, z, s) => {
    for (const [pick, near, k] of [
      [2, -0.1, 1.12],
      [1, 0.06, 1],
      [3, 0.12, 1.02],
      [0, 0.24, 0.86],
      [4, 0.3, 0.84],
    ])
      low.add('monstera', r, x, y - 0.03, z, {
        row: 'wild',
        tone: 0.9 - near * 5.5 + (r() - 0.5) * 0.4,
        scale: s * k * (0.9 + r() * 0.15),
        pick,
        near,
        flip: false,
      });
  };
  const bush = (x, y, z, s, bloom) => {
    lobe(x, y + 0.42 * s, z, 0.62 * s, 13, 'small', 'bush', { cards: low, sway: 0, tone: 0.35, scale: 0.92 * s, bottom: 1.35 });
    if (bloom)
      for (let k = 0; k < 9; k++) {
        const up = 0.95 - k * 0.11,
          a = k * 2.4 + r(),
          q = Math.sqrt(1 - up * up);
        low.add('bloom', r, x + Math.cos(a) * q * 0.72 * s, y + (0.52 + up * 0.62) * s, z + Math.sin(a) * q * 0.72 * s, {
          base: 0.5,
          row: 'bush',
          alt: bloom,
          tone: 0.2 + up * 0.6,
          near: 0.42,
        });
      }
  };
  const BLOOM = ['red', 'pink', 'white', 'gold'],
    // Nothing grows up through a flume, or in a pool.
    onWater = (x, z, d) =>
      POOLS.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + d) ||
      RUNS.some((u) => u.pts.some((q, i) => i % 2 === 0 && Math.abs(q.x - x) < 0.6 + d && Math.abs(q.z - z) < 0.6 + d)),
    busy = (x, z, d) =>
      onWater(x, z, d) ||
      byOdd(x, z, d) ||
      Math.hypot(x - DEN.x, z - DEN.z) < 4.5 ||
      (inTown(x, z) && (Math.hypot(x - VILLAGE.x, z - VILLAGE.z) < 9.5 || onHouse(x, z))) ||
      SITES.some((s) => s.key !== 'gate' && Math.hypot(s.x - x, s.z - z) < 3.6) ||
      solidAt(x, z, d) ||
      boulders.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + d * 0.5) ||
      stream.some((p) => Math.hypot(p.x - x, p.z - z) < 1.7);
  for (let gx = -66; gx < 66; gx++)
    for (let gz = -66; gz < 66; gz++) {
      const X = gx + 0.5,
        Z = gz + 0.5,
        Y = height(X, Z);
      if (SITES.some((s) => ['hut', 'garden', 'shack', 'forge'].includes(s.key) && Math.hypot(s.x - X, s.z - Z) < 3.4)) continue;
      if (Y < 0.55 || Math.hypot(X - POND.x, Z - POND.z) < POND.r - 2) continue;
      const sand = weight(X, Z, 0),
        wild = weight(X, Z, 1) > 0.5,
        path = pathDist(X, Z),
        c = inland(X, Z),
        patch = noise(X * 0.16 + 5, Z * 0.16),
        other = noise(X * 0.21 + 60, Z * 0.21 + 9),
        camp = Math.hypot(X - SPAWN.x - 4, Z - SPAWN.z) < 7,
        rock = weight(X, Z, 3) > 0.5;
      if (
        (LAVA && Y > 8 + noise(X * 0.3, Z * 0.3) * 3) ||
        (ID === 'castle' &&
          TERRACES.some(([d]) => {
            const e = hillDist(X, Z) - d;
            return e > -2.4 && e < 0;
          }))
      )
        continue;
      if (slope(X, Z) > 1 || (Y < 8 && caveS(X, Z) < 0.4 && bare(X, Z) < 3.4 && Math.hypot(X - SKYLIGHT.x, Z - SKYLIGHT.z) > 2)) continue;
      const town = Math.hypot(X - VILLAGE.x, Z - VILLAGE.z);
      if (
        Math.hypot(X - DEN.x + 1, Z - DEN.z + 0.6) < 2.9 ||
        town < VILLAGE.r + 1.5 ||
        (town < 11.5 && r() < 0.6) ||
        height(X, Z) - bare(X, Z) > 1.5
      )
        continue; // trodden ground, and roofs
      const row = wild ? 'wild' : 'grass';
      if (sand < 0.5)
        for (let k = 0; k < 7; k++) {
          const x = gx + r(),
            z = gz + r(),
            y = height(x, z),
            roll = r(),
            p = pathDist(x, z);
          if (COLD && (roll > (tundra(x, z) > 0.4 ? 0.055 : patch > 0.6 ? 0.16 : 0.025) || onIce(x, z))) continue; // mostly bare snow
          if (
            p < 1.1 ||
            slope(x, z) > 1.1 ||
            onHouse(x, z) ||
            trodden(x, z) > 0.35 + r() * 0.5 ||
            onWater(x, z, 0.35) ||
            byOdd(x, z) ||
            PLINTHS.some((q) => Math.hypot(q[0] - x, q[1] - z) < 1.5) ||
            boulders.some((b) => Math.hypot(b.x - x, b.z - z) < b.r)
          )
            continue;
          const long = patch > 0.5 ? 0.42 + (patch - 0.5) : 0.1,
            T = (patch - 0.5) * 1.4 + (r() - 0.5) * 0.8;
          if (roll < (rock ? 0.05 : long) && p > 1.6)
            low.add('tuft', r, x, y - 0.04, z, { sway: 2, row, tone: 0.35 + T, phase: x * 0.7, bend: 1, scale: 0.8 + r() * 0.45 });
          else if (roll < (rock ? 0.12 : 0.72))
            low.add('short', r, x, y - 0.03, z, { row, tone: 0.1 + T, bend: 1, scale: 0.85 + r() * 0.4 });
          else if (roll > 0.955 && other > 0.5 && !COLD)
            low.add('flower', r, x, y - 0.03, z, {
              sway: 2,
              row,
              alt: BLOOM[Math.floor(noise(X * 0.08 + 3, Z * 0.08) * 7.9) % 4],
              tone: 0.3,
              phase: x,
              bend: 1,
            });
        }
      else if (c > 7.5 && !camp && r() < smooth(7.5, 13, c) * 0.5)
        low.add(r() < 0.3 ? 'tuft' : 'short', r, gx + r(), Y - 0.02, gz + r(), {
          sway: 2,
          row: 'grass',
          tone: 0.6,
          phase: gx,
          bend: 1,
          scale: 0.8 + r() * 0.3,
        });
      if (COLD || camp || busy(X, Z, 0.9) || path < 2.2 || Y < 0.9) continue;
      const roll = r(),
        s = 0.85 + r() * 0.35;
      if (sand > 0.5) {
        if (c > 8.5 && roll < 0.05) (r() < 0.5 ? groundFern : bigLeaf)(X, Y, Z, s);
        else if (c > 8.5 && roll < 0.085) bush(X, Y, Z, s, r() < 0.6 && BLOOM[(r() * 2) | 0]);
        continue;
      }
      if (path < 4.5 && other > 0.52 && roll < 0.16)
        bush(X, Y, Z, s * 1.1, BLOOM[Math.floor(noise(X * 0.09 + 20, Z * 0.09) * 7) % 3]); // hibiscus along the paths
      else if (wild ? roll < 0.075 : roll < 0.018) groundFern(X, Y, Z, s * 1.15);
      else if (wild ? roll < 0.13 : roll < 0.03) bigLeaf(X, Y, Z, s * 1.15);
      else if (roll < (wild ? 0.155 : 0.042)) bush(X, Y, Z, s * 1.15, r() < 0.3 && 'pink');
      else if (wild && roll < 0.185 && other > 0.45) low.add('shroom', r, X, Y, Z, { row: 'glow', alt: 'glow', tone: -0.5 });
      if (wild && r() < 0.3) low.add('litter', r, X, Y + 0.02, Z, { base: 0.3, row: 'dry', tone: 0, near: 0.12 });
    }
  // Under the hole in the cave roof, where light gets in.
  if (HOME)
    for (const [a, d, f] of [
      [0.4, 1.1, bigLeaf],
      [2.2, 1.3, groundFern],
      [3.9, 1.2, bigLeaf],
      [5.3, 1.35, groundFern],
    ])
      f(SKYLIGHT.x + Math.cos(a) * d, 3, SKYLIGHT.z + Math.sin(a) * d, 0.85);
  // The lake: reeds in stands along the banks, rafts of lilies, open water in the middle.
  if (HOME)
    for (let a = 0; a < TAU; a += 0.035) {
      if (noise(Math.cos(a) * 3 + 9, Math.sin(a) * 3 + 3) < 0.5) continue;
      for (let d = POND.r - 5; d < POND.r + 3; d += 0.15) {
        const x = POND.x + Math.cos(a) * d,
          z = POND.z + Math.sin(a) * d,
          h = bare(x, z);
        if (h > POND.level - 0.45) {
          if (h < POND.level + 0.4 && pathDist(x, z) > 3)
            low.add('reed', r, x + (r() - 0.5) * 0.5, h - 0.05, z + (r() - 0.5) * 0.5, {
              sway: 2,
              row: 'grass',
              alt: 'dry',
              tone: 0.2,
              phase: a * 9,
              scale: 0.85 + r() * 0.3,
            });
          break;
        }
      }
    }
  const pads = [];
  for (let n = 0; HOME && n < 900 && pads.length < 95; n++) {
    const a = r() * TAU,
      d = 4.5 + r() * 6,
      x = POND.x + Math.cos(a) * d,
      z = POND.z + Math.sin(a) * d;
    if (
      bare(x, z) > POND.level - 0.35 ||
      noise(x * 0.35 + 7, z * 0.35) < 0.52 ||
      Math.hypot(x - 14, z + 19) < 4.5 ||
      pads.some((p) => Math.hypot(p[0] - x, p[1] - z) < 0.85)
    )
      continue;
    pads.push([x, z]);
    low.add('lily', r, x, POND.level + 0.06, z, {
      base: 0.5,
      row: 'wild',
      alt: 'pink',
      tone: 0.7,
      near: 0.5,
      pick: r() < 0.2 ? 1 : r() < 0.5 ? 0 : 2,
      scale: 0.7 + r() * 0.35,
      flip: false,
    });
  }
  // Creepers hanging over the cliff edges.
  for (let n = 0, made = 0; !LAVA && !COLD && n < 9000 && made < 260; n++) {
    const a = r() * TAU,
      d = 8 + r() * 26,
      x = MOUNTAIN.x + Math.cos(a) * d,
      z = MOUNTAIN.z + Math.sin(a) * d,
      h = bare(x, z);
    if (h < 7 || caveS(x, z) < 0.5 || noise(x * 0.22, z * 0.22 + 4) < 0.5) continue;
    const [u, v] = gradient(x, z, bare, 0.4),
      l = Math.hypot(u, v);
    if (l < 1.2 || h - bare(x - (u / l) * 1.4, z - (v / l) * 1.4) < 2.4 || bare(x + (u / l) * 0.7, z + (v / l) * 0.7) - h > 1.2) continue;
    low.add('vine', r, x - (u / l) * 0.35, h + 0.35, z - (v / l) * 0.35, {
      base: 1,
      row: 'wild',
      tone: 0.3 - shaded(x - (u / l) * 2, h, z - (v / l) * 2) * 1.2,
      near: 0.35,
      scale: 0.8 + r() * 0.5,
    });
    made++;
  }

  const cards = cardMaterial(sheet),
    fronds = frondMaterial(sheet),
    still = [
      crown.build(cards, { cast: true }),
      low.build(cards, { receive: true }),
      frond.build(fronds),
      wood.build(woodMaterial(), { receive: true }),
    ];
  scene.add(...still);

  // Fruit: one little batch, redrawn only when something is eaten or grows back.
  const LOOK = { coconut: ['dry', 'dry', -0.6], banana: ['gold', 'gold', 1], mango: ['red', 'grass', 0.8] },
    food = new Cards();
  let mesh = null,
    eaten = '';
  const lay = () => {
    if (mesh) {
      scene.remove(mesh);
      mesh.children.forEach((m) => m.geometry.dispose());
    }
    food.c = chunksOf();
    for (const f of fruit)
      if (!(f.gone > 0)) {
        const [row, alt, tone] = LOOK[f.kind];
        food.add(f.kind === 'banana' ? 'bananas' : f.kind, r, f.x, f.y + 0.02, f.z, {
          row,
          alt,
          tone,
          near: 0.3,
          scale: 1.15,
          flip: false,
        });
      }
    mesh = food.build(cards, { receive: true });
    scene.add(mesh);
  };
  buildPlants.stats = {
    ms: Math.round(performance.now() - t0),
    cards: crown.n + low.n,
    crown: crown.n,
    low: low.n,
    strips: frond.tris + wood.tris,
  };
  return () => {
    const now = fruit.map((f) => (f.gone > 0 ? 1 : 0)).join('');
    if (now !== eaten) {
      eaten = now;
      lay();
    }
  };
}
