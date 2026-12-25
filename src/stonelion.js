// The great stone lion, about as tall as two people. Built from soft round lumps, with a curl carved into every lock of its mane.
import * as THREE from 'three';
import { Shape, ball, tube, tones, M } from './life.js';
import { col } from './look.js';
import { noise } from './world.js';

const TAU = Math.PI * 2;
export const LOOKS = {
  guardian: {
    stone: tones('#747a86', '#a6acb2', '#d2d5d0', '#f6f4e8'),
    groove: '#6a7080',
    moss: tones('#4a7c36', '#7cb444', '#c0dc66'),
    iris: '#1fb8a0',
    head: 1.12,
    cord: null,
    mossy: 0.6,
  },
  roof: {
    stone: tones('#a03c24', '#d8643c', '#f69860', '#ffd0a0'),
    groove: '#8c301c',
    moss: null,
    iris: '#ffd24a',
    head: 1.16,
    cord: tones('#1f4f8a', '#3f86c8', '#8cc4f0'),
    belly: tones('#c9a06c', '#f0d8a4', '#fff2d0'),
  },
  puppy: {
    stone: tones('#a09480', '#cfc2a6', '#f0e6cc', '#fffcf0'),
    groove: '#9c8c74',
    moss: tones('#4f8038', '#86b848', '#cce870'),
    iris: '#5a3420',
    head: 1.42,
    cord: tones('#8f1f22', '#dc3a30', '#ff8a5c'),
    mossy: 0.7,
    tongue: true,
  },
};
// pose: 'sit' or 'walk'. open: the loud one, or the quiet one. Gives its parts, so that they can move: body, head, eyes, tail and (walking) four legs, with the points they turn about.
export function stoneLion(look, { pose = 'sit', open = true } = {}) {
  const L = LOOKS[look],
    parts = { body: new Shape(), head: new Shape(), eyes: new Shape(), tail: new Shape(), legs: [], pivots: [] },
    W = col('#fffdf2'),
    INK = col('#241c28'),
    GROOVE = col(L.groove),
    skin =
      (lift = 0, ramp = L.stone) =>
      (l, n, p) =>
        L.moss && n.y > 0.62 && p.y > 1.3 && noise(p.x * 1.1 + 7, p.z * 1.1 + 3) > L.mossy
          ? L.moss(0.2 + n.y * 0.6)
          : ramp(
              (noise(p.x * 5 + p.y * 3, p.z * 5 - p.y * 2) - 0.5) * 0.2 -
                Math.max(0, 0.6 - p.y) * 0.16 +
                0.4 +
                n.y * 0.34 +
                n.z * 0.12 -
                n.x * 0.1 +
                lift,
            ),
    lump = (x, y, z, rx, ry = rx, rz = rx, paint = skin(), a = 0, b = 0, c = 0) =>
      s.add(ball(14, 10), M(x, y, z, a, b, c, rx, ry, rz), paint),
    limb = (pts, w, paint = skin()) => s.add(tube(pts, w, 11), M(0, 0, 0), paint),
    // A lock of mane: a fat round curl with a spiral cut into its face. (nx, ny, nz): the way it faces.
    curl = (x, y, z, w, nx, ny, nz, lift = 0) => {
      const n = new THREE.Vector3(nx, ny, nz).normalize(),
        q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n),
        at = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1));
      s.add(ball(12, 9), at.clone().multiply(M(0, 0, 0, 0, 0, 0, w, w, w * 0.62)), skin(lift));
      s.add(
        tube(
          Array.from({ length: 15 }, (_, i) => {
            const a = (i / 14) * TAU * 1.55,
              d = w * (0.09 + (i / 14) * 0.6);
            return [Math.cos(a) * d, Math.sin(a) * d, w * 0.62 * Math.sqrt(Math.max(0, 1 - (d / w) ** 2)) + 0.004];
          }),
          Array(15).fill(w * 0.085),
          5,
        ),
        at,
        () => GROOVE,
      );
    };
  let s = parts.body;
  const leg = (x, y, z) => {
    parts.legs.push((s = new Shape()));
    parts.pivots.push([x, y, z]);
  };
  const sit = pose === 'sit',
    k = L.head,
    hy = sit ? 2.34 : 2.02,
    hz = sit ? 0.62 : 1.34;
  // Body
  if (sit) {
    limb(
      [
        [0, 0.62, -0.72],
        [0, 1.1, -0.42],
        [0, 1.72, 0.12],
      ],
      [0.78, 0.74, 0.62],
    );
    lump(0, 1.32, 0.3, 0.6, 0.66, 0.5, skin(0.08, L.belly || L.stone));
  } else {
    limb(
      [
        [0, 1.18, -1.1],
        [0, 1.24, -0.2],
        [0, 1.4, 0.72],
      ],
      [0.64, 0.68, 0.7],
    );
    lump(0, 1.24, 0.98, 0.56, 0.62, 0.42, skin(0.08, L.belly || L.stone));
  }
  // Legs, with a curl on every shoulder and hip, and big soft paws.
  const paw = (x, z, w = 1) => {
    lump(x, 0.2, z + 0.12, 0.34 * w, 0.23 * w, 0.42 * w, skin(0.04));
    for (const t of [-1, 0, 1]) {
      lump(x + t * 0.19 * w, 0.17, z + 0.45 * w, 0.115 * w, 0.14 * w, 0.13 * w, skin(0.14));
      lump(x + t * 0.19 * w, 0.09, z + 0.565 * w, 0.045 * w, 0.05 * w, 0.04 * w, () => W);
    }
  };
  for (const e of [-1, 1]) {
    if (sit) {
      lump(e * 0.68, 0.62, -0.42, 0.46, 0.6, 0.7);
      curl(e * 1.02, 0.78, -0.36, 0.3, e, 0.12, 0.25, 0.06);
      lump(e * 0.78, 0.2, 0.2, 0.3, 0.2, 0.44, skin(0.04));
      for (const t of [-1, 0, 1]) lump(e * 0.78 + t * 0.16, 0.16, 0.6, 0.1, 0.12, 0.12, skin(0.14));
      limb(
        [
          [e * 0.46, 1.62, 0.44],
          [e * 0.52, 0.94, 0.72],
          [e * 0.5, 0.34, 0.74],
        ],
        [0.34, 0.27, 0.27],
      );
      curl(e * 0.74, 1.5, 0.5, 0.24, e, 0.15, 0.6, 0.06);
      paw(e * 0.5, 0.78);
    } else {
      const go = 0;
      leg(e * 0.5, 1.2, 0.72);
      limb(
        [
          [e * 0.5, 1.2, 0.72],
          [e * 0.54, 0.72, 0.78 + go],
          [e * 0.52, 0.3, 0.74 + go * 1.5],
        ],
        [0.36, 0.28, 0.26],
      );
      paw(e * 0.52, 0.74 + go * 1.5, 0.95);
      leg(e * 0.46, 1.1, -1.02);
      limb(
        [
          [e * 0.46, 1.1, -1.02],
          [e * 0.54, 0.66, -1.1 - go],
          [e * 0.5, 0.3, -1.18 - go * 1.4],
        ],
        [0.42, 0.3, 0.25],
      );
      paw(e * 0.5, -1.18 - go * 1.4, 0.92);
      s = parts.body;
      curl(e * 0.86, 1.36, 0.74, 0.3, e, 0.2, 0.2, 0.06);
      curl(e * 0.82, 1.24, -1.0, 0.29, e, 0.2, -0.1, 0.06);
    }
  }
  // Tail: a flame of curls.
  const ty = sit ? 0.9 : 1.5,
    tz = sit ? -1.34 : -1.72;
  s = parts.tail;
  limb(
    [
      [0, ty - 0.28, tz + 0.36],
      [0, ty, tz],
      [0, ty + 0.5, tz - 0.06],
    ],
    [0.17, 0.2, 0.24],
  );
  for (const [x, y, w] of [
    [0, 1.28, 0.36],
    [-0.34, 0.86, 0.3],
    [0.34, 0.86, 0.3],
    [-0.2, 0.42, 0.25],
    [0.2, 0.42, 0.25],
  ])
    curl(x, ty + y, tz - 0.12, w, x * 1.4, 0.35, -1, 0.05);
  // Head and face
  s = parts.head;
  const at = (x, y, z) => [x * k, hy + y * k, hz + z * k],
    face = (x, y, z, a, b, c, paint, ...rot) => lump(...at(x, y, z), a * k, b * k, c * k, paint, ...rot);
  face(0, 0.08, 0, 0.68, 0.62, 0.6, skin());
  for (let i = 0; i <= 10; i++) {
    const a = -Math.PI * 0.3 + (i / 10) * Math.PI * 1.6,
      x = Math.cos(a),
      y = Math.sin(a);
    curl(...at(x * 0.84, y * 0.78 + 0.1, 0.02), 0.31 * k, x * 0.5, y * 0.4 + 0.1, 0.95, 0.04);
    lump(...at(x * 0.72, y * 0.7 + 0.1, -0.4), 0.33 * k, 0.33 * k, 0.3 * k, skin(-0.04));
  }
  curl(...at(0, 0.7, 0.26), 0.25 * k, 0, 0.45, 0.95, 0.1);
  for (const e of [-1, 1]) {
    face(e * 0.56, 0.6, 0.02, 0.15, 0.24, 0.12, skin(0.06), 0, 0, -e * 0.55); // ears
    face(e * 0.55, 0.59, 0.09, 0.08, 0.15, 0.06, () => col(look === 'roof' ? '#f4c79a' : '#c98f80'), 0, 0, -e * 0.55);
    s = parts.eyes;
    face(e * 0.28, 0.2, 0.47, 0.235, 0.255, 0.15, () => W);
    face(e * 0.25, 0.19, 0.585, 0.15, 0.175, 0.06, () => col(L.iris));
    face(e * 0.24, 0.18, 0.64, 0.095, 0.125, 0.03, () => INK);
    face(e * 0.21, 0.255, 0.66, 0.045, 0.05, 0.02, () => W);
    s = parts.head;
    // Brows like little flames
    s.add(
      tube([at(e * 0.1, 0.46, 0.6), at(e * 0.28, 0.55, 0.54), at(e * 0.5, 0.48, 0.4)], [0.085 * k, 0.1 * k, 0.05 * k], 8),
      M(0, 0, 0),
      skin(0.16),
    );
    face(e * 0.21, -0.16, 0.62, 0.25, 0.185, 0.2, skin(0.14)); // cheeks
    face(e * 0.27, open ? -0.36 : -0.3, 0.68, 0.055, open ? 0.115 : 0.07, 0.05, () => W); // fangs
  }
  face(0, 0.02, 0.74, 0.17, 0.115, 0.11, () => (look === 'roof' ? col('#5c2018') : INK));
  face(-0.05, 0.05, 0.83, 0.04, 0.025, 0.02, () => col('#9a9098'));
  if (open) {
    face(0, -0.38, 0.5, 0.33, 0.2, 0.23, () => col('#7c2430'));
    face(0, -0.52, 0.5, 0.36, 0.13, 0.27, skin(0.08));
    face(0, L.tongue ? -0.47 : -0.42, L.tongue ? 0.74 : 0.6, 0.15, 0.05, L.tongue ? 0.2 : 0.14, () => col('#f07a86'), L.tongue ? 0.7 : 0.1);
    for (const x of [-0.2, -0.1, 0, 0.1, 0.2]) face(x, -0.43, 0.735 - Math.abs(x) * 0.35, 0.042, 0.05, 0.035, () => W);
  } else {
    face(0, -0.36, 0.5, 0.32, 0.12, 0.24, skin(0.06));
    s.add(
      tube(
        [at(-0.34, -0.25, 0.6), at(-0.18, -0.33, 0.72), at(0, -0.29, 0.77), at(0.18, -0.33, 0.72), at(0.34, -0.25, 0.6)],
        Array(5).fill(0.022 * k),
        5,
      ),
      M(0, 0, 0),
      () => GROOVE,
    );
  }
  // A cord and a bell
  if (L.cord) {
    const y = sit ? 1.76 : 1.5,
      z = sit ? 0.36 : 1.0;
    s.add(
      tube(
        Array.from({ length: 19 }, (_, i) => [
          Math.cos((i / 18) * TAU) * 0.72,
          y + Math.sin((i / 18) * TAU) * -0.16,
          z + Math.sin((i / 18) * TAU) * 0.6,
        ]),
        Array(19).fill(0.085),
        7,
      ),
      M(0, 0, 0),
      (l, n) => L.cord(0.4 + n.y * 0.4),
    );
    const G = tones('#a86a14', '#f4b830', '#fff0a0');
    lump(0, y - 0.32, z + 0.68, 0.17, 0.18, 0.17, (l, n) => G(0.4 + n.y * 0.5));
    lump(0, y - 0.4, z + 0.8, 0.05, 0.03, 0.06, () => INK);
  }
  return { ...parts, neck: [0, hy - 0.35, hz - 0.45], root: [0, ty - 0.28, tz + 0.36] };
}
