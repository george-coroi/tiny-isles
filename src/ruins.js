// What the old island people left by the lake: an avenue of pillars, a gate with two stone lion-dogs, a round altar, and the stone dragon the stream pours out of.
import * as THREE from 'three';
import { HOME } from './isles.js';
import { pillars, GUARDS, SPRING, SHAFT, CAVE, POND, bare, rng, gradient, noise } from './world.js';
import { stoneMaterial, material, col } from './look.js';
import { Shape, ball, tube, M, tones } from './life.js';

const TAU = Math.PI * 2,
  GLOW = col('#7deccb');
class Stones {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.stone = [];
    this.color = [];
  }
  // A flat face; points go anticlockwise seen from outside.
  face(pts, m, lit) {
    const p = pts.map((q) => new THREE.Vector3(...q).applyMatrix4(m)),
      n = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize();
    for (let i = 2; i < p.length; i++)
      for (const v of [p[0], p[i - 1], p[i]]) {
        this.pos.push(v.x, v.y, v.z);
        this.nor.push(n.x, n.y, n.z);
        this.stone.push(1, lit ? 1 : 0);
        this.color.push(GLOW.r, GLOW.g, GLOW.b);
      }
  }
  // A block that changes shape from a to b along x. Each end: x, y0, y1 (bottom, top), w0, w1 (half widths there), z (sideways shift).
  prism(m, a, b, lit) {
    const c = ({ x, y0, y1, w0, w1 = w0, z = 0 }) => [
        [x, y0, z - w0],
        [x, y0, z + w0],
        [x, y1, z + w1],
        [x, y1, z - w1],
      ],
      A = c(a),
      B = c(b);
    this.face([B[0], B[3], B[2], B[1]], m, lit);
    this.face([A[0], A[1], A[2], A[3]], m, lit);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.face([A[j], A[i], B[i], B[j]], m, lit);
    }
  }
  // An eight-sided drum; the top may be sliced at a slant.
  drum(m, y0, y1, r0, r1, slant = 0, lit = false, sides = 8) {
    const ring = (y, r, s) =>
        Array.from({ length: sides }, (_, i) => {
          const a = (-i / sides) * TAU;
          return [Math.cos(a) * r, y + s * (Math.cos(a) - 1), Math.sin(a) * r];
        }),
      A = ring(y0, r0, 0),
      B = ring(y1, r1, slant);
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      this.face([A[i], A[j], B[j], B[i]], m, lit);
    }
    this.face(B, m, lit);
  }
  mesh() {
    const g = new THREE.BufferGeometry();
    for (const [k, a, n] of [
      ['position', this.pos, 3],
      ['normal', this.nor, 3],
      ['stone', this.stone, 2],
      ['color', this.color, 3],
    ])
      g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    const m = new THREE.Mesh(g, stoneMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    m.castShadow = m.receiveShadow = true;
    return m;
  }
}
const at = (x, y, z, ry = 0, rx = 0, rz = 0, s = 1) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
    new THREE.Vector3(s, s, s),
  );

// Sitting up straight, looking along +z, about 2 units tall. Sculpted from soft lumps; moss grows on what faces the sky.
const PALE = tones('#6d6a68', '#a39c8c', '#d2c8ae', '#eee3c6'),
  MOSS = tones('#3f6b3a', '#6fae42'),
  INK = col('#2b2430'),
  MOUTH = col('#7d3a34'),
  TOOTH = col('#fff6e0');
export function lionDog(out, m, open) {
  const put = (geo, at, paint) => out.add(geo, m.clone().multiply(at), paint),
    skin =
      (lift = 0) =>
      (l, n) =>
        n.y > 0.72 && noise(l.x * 3 + 7, l.z * 3 + l.y * 2) > 0.62 ? MOSS(n.y - 0.3) : PALE(0.52 + n.y * 0.34 + lift),
    lump = (x, y, z, rx, ry = rx, rz = rx, paint = skin(), a = 0, b = 0, c = 0) => put(ball(12, 9), M(x, y, z, a, b, c, rx, ry, rz), paint),
    limb = (pts, radii, paint = skin()) => put(tube(pts, radii, 10), M(0, 0, 0), paint);
  limb(
    [
      [0, 0.34, -0.34],
      [0, 0.66, -0.16],
      [0, 1.0, 0.1],
    ],
    [0.4, 0.4, 0.33],
  );
  lump(0, 0.78, 0.2, 0.34, 0.36, 0.28); // back and chest
  for (const e of [-1, 1]) {
    lump(e * 0.36, 0.3, -0.24, 0.24, 0.32, 0.4);
    lump(e * 0.42, 0.08, 0.06, 0.15, 0.1, 0.26); // haunches and back paws
    limb(
      [
        [e * 0.25, 0.86, 0.26],
        [e * 0.29, 0.45, 0.4],
        [e * 0.29, 0.1, 0.42],
      ],
      [0.16, 0.12, 0.13],
    );
    lump(e * 0.29, 0.08, 0.5, 0.17, 0.1, 0.2); // front legs
    for (const t of [-1, 0, 1]) lump(e * 0.29 + t * 0.1, 0.07, 0.66, 0.055, 0.065, 0.06, skin(0.12));
    lump(e * 0.17, 1.33, 0.74, 0.18, 0.13, 0.15, skin(0.14));
    lump(e * 0.205, 1.62, 0.62, 0.135, 0.135, 0.09, TOOTH);
    lump(e * 0.19, 1.62, 0.7, 0.066, 0.075, 0.04, INK); // cheeks and eyes
    limb(
      [
        [e * 0.05, 1.72, 0.7],
        [e * 0.2, 1.82, 0.64],
        [e * 0.38, 1.72, 0.5],
      ],
      [0.06, 0.08, 0.05],
      skin(0.18),
    );
    lump(e * 0.5, 1.68, 0.18, 0.09, 0.2, 0.13, skin(0.1), 0, 0, e * 0.5); // brows and ears
    lump(e * 0.19, open ? 1.16 : 1.2, 0.79, 0.035, open ? 0.09 : 0.06, 0.03, TOOTH); // fangs
  }
  lump(0, 1.48, 0.3, 0.46, 0.42, 0.42);
  lump(0, 1.47, 0.83, 0.13, 0.085, 0.08, INK); // head and nose
  if (open) {
    lump(0, 1.17, 0.62, 0.27, 0.13, 0.2, MOUTH);
    lump(0, 1.04, 0.6, 0.27, 0.085, 0.22, skin(0.08));
  } else {
    lump(0, 1.16, 0.62, 0.28, 0.11, 0.2, skin(0.06));
    lump(0, 1.235, 0.72, 0.24, 0.022, 0.15, INK);
  }
  for (const [n, r, z, size, lift] of [
    [11, 0.47, 0.16, 0.135, 0.2],
    [10, 0.45, -0.06, 0.16, 0],
    [6, 0.24, -0.2, 0.18, 0.1],
  ])
    for (let k = 0; k < n; k++) {
      const a = n > 9 ? -0.62 + (k / (n - 1)) * (Math.PI + 1.24) : (k / n) * TAU;
      lump(Math.cos(a) * r * 1.04, 1.48 + Math.sin(a) * r, z, size, size, size, skin(k % 2 ? lift : lift - 0.22));
    } // a mane of curls
  limb(
    [
      [0, 0.3, -0.66],
      [0, 0.75, -0.86],
      [0, 1.15, -0.72],
    ],
    [0.12, 0.17, 0.15],
  );
  for (const [x, y, z, r] of [
    [0, 1.3, -0.7, 0.2],
    [0.17, 1.08, -0.78, 0.15],
    [-0.17, 1.08, -0.78, 0.15],
  ])
    lump(x, y, z, r, r, r, skin(0.12)); // tail
}

export function buildRuins(scene) {
  if (!HOME) return;
  const r = rng(19),
    s = new Stones();
  pillars.forEach(([x, z, h, broken], k) => {
    const y = Math.min(bare(x, z), bare(x + 0.5, z), bare(x, z + 0.5), bare(x - 0.5, z), bare(x, z - 0.5)) - 0.4,
      m = at(x, y, z, r() * 0.7, (r() - 0.5) * 0.07, (r() - 0.5) * 0.07);
    s.drum(m, 0, 0.75, 0.78, 0.7);
    s.drum(m, 0.75, 0.86, 0.6, 0.6, 0, k % 3 === 0);
    let t = 0.86;
    while (t < h - 0.1) {
      const n = Math.min(h, t + 0.8 + r() * 0.35),
        last = n >= h - 0.1;
      s.drum(
        m.clone().multiply(at((r() - 0.5) * 0.06, 0, (r() - 0.5) * 0.06, r() * 0.5)),
        t,
        n - 0.05,
        0.5,
        0.48,
        last && broken ? 0.35 : 0,
      );
      if (!last) s.drum(m, n - 0.05, n, 0.43, 0.43);
      t = n;
    }
    if (!broken) {
      s.drum(m, h, h + 0.22, 0.52, 0.72);
      s.drum(m, h + 0.22, h + 0.5, 0.74, 0.74);
    } else
      for (let i = 0; i < 2; i++) {
        const a = r() * TAU,
          d = 1.1 + r() * 0.8,
          X = x + Math.cos(a) * d,
          Z = z + Math.sin(a) * d;
        s.drum(at(X, bare(X, Z) + 0.22, Z, r() * 6, 1.45, 0), -0.35, 0.3, 0.42, 0.4);
      }
  });
  // The gate: a beam across the first two pillars, with a carved eye in the middle.
  const [a, b] = pillars,
    gy = Math.min(bare(a[0], a[1]), bare(b[0], b[1])) + a[2] + 0.08,
    gate = at((a[0] + b[0]) / 2, gy, (a[1] + b[1]) / 2, -Math.atan2(b[1] - a[1], b[0] - a[0]), 0, 0.02),
    L = Math.hypot(a[0] - b[0], a[1] - b[1]) / 2 + 0.9;
  s.prism(gate, { x: -L, y0: 0, y1: 0.62, w0: 0.5, w1: 0.56 }, { x: L, y0: 0, y1: 0.62, w0: 0.5, w1: 0.56 });
  s.prism(gate, { x: -L * 0.62, y0: 0.62, y1: 0.95, w0: 0.42 }, { x: L * 0.62, y0: 0.62, y1: 0.95, w0: 0.42 });
  for (const e of [-1, 1]) {
    s.prism(
      gate,
      { x: e * L * 0.98 - 0.3, y0: 0.6, y1: 1.05, w0: 0.5, w1: 0.3 },
      { x: e * L * 0.98 + 0.3, y0: 0.6, y1: e > 0 ? 1.3 : 1.05, w0: 0.5, w1: 0.3 },
    );
    const eye = gate.clone().multiply(at(0, 0.36, e * 0.5, 0, (e * Math.PI) / 2));
    s.drum(eye, 0, 0.1, 0.42, 0.42);
    s.drum(eye, 0.1, 0.13, 0.27, 0.27, 0, true);
    s.drum(eye, 0.13, 0.17, 0.13, 0.13);
  }
  // The altar at the water's edge, set flat into the ground.
  const X = 21.4,
    Z = -10.2,
    [gx, gz] = gradient(X, Z, bare, 1),
    al = at(X, bare(X, Z) + 0.02, Z, 0.4, -gz * 0.5, gx * 0.5);
  s.drum(al, -0.6, 0.06, 1.75, 1.7, 0, false, 12);
  s.drum(al, 0.06, 0.075, 1.4, 1.4, 0, true, 12);
  s.drum(al, 0.075, 0.09, 1.25, 1.25, 0, false, 12);
  s.drum(al, 0.09, 0.105, 0.72, 0.72, 0, true, 12);
  s.drum(al, 0.105, 0.12, 0.58, 0.58, 0, false, 12);

  // A pair of stone lion-dogs at the gate, like the shisa of Okinawa: one with its mouth open, one closed.
  const guards = new Shape();
  GUARDS.forEach(([x, z], k) => {
    const y = Math.min(bare(x - 0.7, z), bare(x + 0.7, z), bare(x, z + 0.7), bare(x, z - 0.7)) - 0.25,
      m = at(x, y, z, k ? -0.18 : 0.18);
    s.prism(m, { x: -0.8, y0: 0, y1: 0.85, w0: 0.95, w1: 0.9 }, { x: 0.8, y0: 0, y1: 0.85, w0: 0.95, w1: 0.9 });
    s.prism(m, { x: -0.9, y0: 0.85, y1: 1, w0: 1.02 }, { x: 0.9, y0: 0.85, y1: 1, w0: 1.02 });
    lionDog(guards, m.multiply(at(0, 1, -0.05, 0, 0, 0, 1.12)), !k);
  });
  // The way down the mine, in the cave floor: a dark hole ringed with stones, and the top of a ladder.
  {
    const { x, z } = SHAFT,
      y = CAVE.floor,
      WOOD = tones('#5a3b28', '#9a6a44', '#cf9f66'),
      wood = (l, n) => WOOD(0.45 + n.y * 0.4);
    guards.add(ball(18, 4), M(x, y + 0.035, z, 0, 0, 0, 0.78, 0.03, 0.78), col('#05060c'));
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU;
      guards.add(ball(7, 5), M(x + Math.cos(a) * 0.88, y + 0.08, z + Math.sin(a) * 0.88, 0, a, 0, 0.22, 0.15, 0.17), (l, n) =>
        PALE(0.4 + n.y * 0.4),
      );
    }
    for (const e of [-1, 1])
      guards.add(
        tube(
          [
            [x + e * 0.26, y - 0.1, z - 0.3],
            [x + e * 0.26, y + 1.15, z - 0.42],
          ],
          [0.055, 0.05],
          6,
        ),
        M(),
        wood,
      );
    for (const h of [0.25, 0.6, 0.95])
      guards.add(
        tube(
          [
            [x - 0.3, y + h, z - 0.33 - h * 0.08],
            [x + 0.3, y + h, z - 0.33 - h * 0.08],
          ],
          [0.038, 0.038],
          5,
        ),
        M(),
        wood,
      );
  }
  const pair = new THREE.Mesh(guards.geometry(), material({ vertexColors: true }));
  pair.castShadow = pair.receiveShadow = true;
  scene.add(pair);
  // The stone dragon. x points out of its mouth, over the falls.
  const d = at(SPRING.x, 8.05, SPRING.z, 0, 0, 0, 1.12);
  s.prism(d, { x: -2.6, y0: -0.8, y1: 2.9, w0: 1.75, w1: 1.35 }, { x: -0.4, y0: 0.95, y1: 3.25, w0: 1.8, w1: 1.35 }); // skull
  for (const e of [-1, 1])
    s.prism(d, { x: -2.6, y0: -0.9, y1: 1.4, w0: 0.42, z: e * 1.62 }, { x: -0.2, y0: -0.9, y1: 1.5, w0: 0.36, z: e * 1.66 }); // cheeks, so the stream runs between them
  s.prism(d, { x: -0.4, y0: 0.95, y1: 2.75, w0: 1.72, w1: 1.15 }, { x: 1.6, y0: 1, y1: 2.05, w0: 1.35, w1: 0.95 }); // snout
  s.prism(d, { x: 1.6, y0: 0.95, y1: 2.2, w0: 1.4, w1: 0.95 }, { x: 2.35, y0: 1.05, y1: 1.85, w0: 1.1, w1: 0.72 }); // nose
  s.prism(d, { x: -0.6, y0: -1.1, y1: -0.45, w0: 1.75 }, { x: 2.05, y0: -0.95, y1: -0.4, w0: 1.2 }); // lower jaw
  s.prism(d, { x: -2.3, y0: 2.9, y1: 3.75, w0: 0.28, w1: 0.12 }, { x: 0.2, y0: 2.6, y1: 3.1, w0: 0.2, w1: 0.08 }); // crest
  for (const e of [-1, 1]) {
    s.prism(
      d,
      { x: 1.75, y0: 2.1, y1: 2.5, w0: 0.26, w1: 0.16, z: e * 0.55 },
      { x: 2.2, y0: 1.8, y1: 2.15, w0: 0.24, w1: 0.12, z: e * 0.52 },
    ); // nostrils
    s.prism(
      d,
      { x: -0.9, y0: 2.5, y1: 3.5, w0: 0.34, w1: 0.2, z: e * 1.3 },
      { x: 0.65, y0: 2.2, y1: 2.72, w0: 0.26, w1: 0.12, z: e * 1.12 },
    ); // brow
    s.prism(d, { x: -0.55, y0: 1.95, y1: 2.5, w0: 0.12, z: e * 1.62 }, { x: 0.3, y0: 1.95, y1: 2.3, w0: 0.1, z: e * 1.4 }, true); // eye
    let p = [-1.7, 2.9, 1.0],
      w = 0.42;
    for (const q of [
      [-2.7, 3.9, 1.35],
      [-3.9, 4.5, 1.6],
      [-5, 4.6, 1.45],
    ]) {
      s.prism(
        d,
        { x: p[0] + 0.1, y0: p[1] - w, y1: p[1] + w * 0.7, w0: w * 0.7, z: e * p[2] },
        { x: q[0], y0: q[1] - w * 0.62, y1: q[1] + w * 0.42, w0: w * 0.45, z: e * q[2] },
      );
      p = q;
      w *= 0.66;
    } // horns
    for (let k = 0; k < 3; k++)
      s.prism(
        d,
        { x: -2.2 - k * 0.15, y0: 0.3 + k * 0.95, y1: 1.2 + k * 0.95, w0: 0.16, z: e * (1.7 - k * 0.1) },
        { x: -3.6 - k * 0.2, y0: 0.7 + k * 1.05, y1: 1.05 + k * 1.05, w0: 0.08, z: e * (2.3 - k * 0.15) },
      ); // mane
    for (let k = 0; k < 5; k++) {
      const x = 0.1 + k * 0.46,
        z = e * (1.55 - k * 0.12),
        t = k === 4 ? 0.62 : 0.42;
      s.prism(
        d,
        { x: x - 0.14, y0: 1.02 - t, y1: 1.02, w0: 0.03, w1: 0.12, z },
        { x: x + 0.14, y0: 1.02 - t, y1: 1.02, w0: 0.03, w1: 0.12, z },
      );
    } // teeth
    for (let k = 0; k < 4; k++) {
      const x = 0.35 + k * 0.45,
        z = e * (1.5 - k * 0.13);
      s.prism(
        d,
        { x: x - 0.12, y0: -0.45, y1: -0.08, w0: 0.11, w1: 0.03, z },
        { x: x + 0.12, y0: -0.45, y1: -0.08, w0: 0.11, w1: 0.03, z },
      );
    }
    const eye = d.clone().multiply(at(-1.55, 1.7, e * 1.72, 0, (e * Math.PI) / 2 - e * 0.1));
    s.drum(eye, 0, 0.1, 0.5, 0.5);
    s.drum(eye, 0.1, 0.13, 0.36, 0.36, 0, true);
    s.drum(eye, 0.13, 0.16, 0.24, 0.24); // carved rings on the cheek
  }
  scene.add(s.mesh());
}
