// The lake dragon. Every minute or so the water stirs, it bursts out, flies over the castaway shedding glow rocks, and dives back in.
import * as THREE from 'three';
import { material, col, U } from './look.js';
import { POND, height, bare, clamp, smooth, rng, HALF } from './world.js';
import { Shape, Zoo, ball, tube, lens, crystal, M, V, tones } from './life.js';
import { drop } from './glow.js';

const TAU = Math.PI * 2,
  UP = V(0, 1, 0),
  mix = (a, b, t) => a + (b - a) * t;
export const LENGTH = 36,
  STEP = 0.5,
  RINGS = LENGTH / STEP + 1,
  SIDES = 12,
  GAP = 0.25;
const DEEP = -LENGTH - 9,
  LAKE = V(POND.x, POND.level, POND.z);
// Half-thickness of the body, d units behind the neck.
const girth = (d) => 0.62 + 0.4 * smooth(0, 7, d) - 0.94 * smooth(LENGTH * 0.45, LENGTH, d);

// ---- The way it flies: up out of the lake, once round the player, and back. Sampled every GAP units with a frame at each sample ----
export function plan(px, pz) {
  const L = LAKE,
    dx = px - L.x,
    dz = pz - L.z,
    far = Math.hypot(dx, dz) || 1,
    ux = dx / far,
    uz = dz / far,
    R = 8.5,
    away = clamp(far, 19, 90),
    k = Math.min(1, (HALF - 20) / Math.max(1, Math.hypot(L.x + ux * away, L.z + uz * away)));
  const cx = (L.x + ux * away) * k,
    cz = (L.z + uz * away) * k,
    base = Math.max(height(cx, cz), 0) + 7.4,
    P = [];
  for (const y of [DEEP, DEEP * 0.6, DEEP * 0.25, 2, 9]) P.push(V(L.x, y, L.z));
  P.push(V(L.x + ux * 2, 16, L.z + uz * 2));
  if (away > 34) for (const f of [0.35, 0.68]) P.push(V(mix(L.x, cx, f) - uz * 5, mix(18, base + 3, f), mix(L.z, cz, f) + ux * 5));
  const from = Math.atan2(L.z - cz, L.x - cx);
  for (let i = 1; i <= 6; i++) {
    const a = from + 0.5 - i * 0.93;
    P.push(V(cx + Math.cos(a) * R, base + Math.sin(i * 1.7) * 1.4, cz + Math.sin(a) * R));
  }
  if (away > 34) for (const f of [0.6, 0.3]) P.push(V(mix(L.x, cx, f) + uz * 7, mix(19, base + 4, f), mix(L.z, cz, f) - ux * 7));
  P.push(V(L.x - ux * 1.5 + uz * 3, 19, L.z - uz * 1.5 - ux * 3));
  for (const y of [10, 1, DEEP * 0.25, DEEP * 0.6, DEEP]) P.push(V(L.x - ux * 2.5, y, L.z - uz * 2.5));
  let pts = new THREE.CatmullRomCurve3(P, false, 'centripetal', 0.5).getPoints(1600),
    out = [pts[0]],
    left = GAP;
  for (let i = 1; i < pts.length; i++) {
    let a = pts[i - 1],
      b = pts[i],
      d = a.distanceTo(b);
    while (d >= left) {
      a = a.clone().lerp(b, left / d);
      out.push(a);
      d = a.distanceTo(b);
      left = GAP;
    }
    left -= d;
  }
  // Iron out the bends, then climb early and gently over hills and tree tops.
  const N = out.length,
    iron = () => {
      out = out.map((p, i) =>
        i < 8 || i > N - 9
          ? p
          : V()
              .add(out[i - 8])
              .add(out[i - 4])
              .add(p)
              .add(p)
              .add(out[i + 4])
              .add(out[i + 8])
              .divideScalar(6),
      );
    };
  for (let n = 0; n < 22; n++) iron();
  const W = 34,
    need = out.map((p) => (Math.hypot(p.x - L.x, p.z - L.z) > 9 ? bare(p.x, p.z) + 7 : -99)),
    most = need.map((_, i) => {
      let m = -99;
      for (let k = Math.max(0, i - W); k <= Math.min(N - 1, i + W); k++) m = Math.max(m, need[k]);
      return m;
    });
  const gentle = most.map((_, i) => {
    let s = 0;
    for (let k = i - W; k <= i + W; k++) s += Math.max(most[clamp(k, 0, N - 1)], out[clamp(k, 0, N - 1)].y);
    return s / (2 * W + 1);
  });
  out.forEach((p, i) => {
    const free = smooth(0, 8, Math.hypot(p.x - L.x, p.z - L.z) - 3);
    p.y = mix(p.y, Math.max(p.y, gentle[i]), free);
  });
  for (let n = 0; n < 16; n++) iron();
  const back = [],
    side = [],
    ahead = out.map((p, i) =>
      out[Math.min(out.length - 1, i + 1)]
        .clone()
        .sub(out[Math.max(0, i - 1)])
        .normalize(),
    );
  let n = V(-ux, 0, -uz);
  out.forEach((p, i) => {
    const t = ahead[i],
      bend = ahead[Math.min(out.length - 1, i + 6)].clone().sub(ahead[Math.max(0, i - 6)]);
    const want = UP.clone().addScaledVector(bend, 0.9);
    want.addScaledVector(t, -want.dot(t));
    n = n.clone().addScaledVector(want, 0.07);
    n.addScaledVector(t, -n.dot(t)).normalize();
    back.push(n);
    side.push(n.clone().cross(t));
  });
  let leaves = 0;
  while (out[leaves].y < POND.level) leaves++;
  let dives = out.length - 1;
  while (out[dives].y < POND.level) dives--;
  return { at: out, ahead, back, side, length: (out.length - 1) * GAP, leaves: leaves * GAP, dives: dives * GAP };
}

export function buildDragon(scene, bits) {
  const r = rng(77),
    BLUE = tones('#1b2444', '#283a68', '#3a5a98', '#5a8acc', '#96c0ec'),
    CREAM = tones('#a08f78', '#cfc6b4', '#f6eed8'),
    GOLD = tones('#8a5226', '#d79634', '#f3bb35', '#fbd76e'),
    GLOW = tones('#157a7c', '#3fd0b4', '#7deccb', '#e0fff0');

  // ---- Body, crest, tail, mane and whiskers: one mesh, rewritten each frame ----
  const strips = []; // ribbons that trail along the body: d = where they start, a = angle round it (0 = the back)
  for (let k = 0; k < 11; k++) {
    const a = (k - 5) * 0.4;
    strips.push({
      d: -0.35 + Math.abs(a) * 0.12,
      a,
      len: 3.1 - Math.abs(a) * 0.55 + (k % 2) * 0.5,
      wide: 0.27,
      flare: 0.62,
      n: 8,
      kind: 20,
      seed: k * 1.3,
    });
  }
  for (const a of [-1.75, 1.75]) strips.push({ d: -3, a, len: 7, wide: 0.085, flare: 1.5, n: 14, kind: 30, seed: a });
  for (const a of [-2.7, 2.7, 3.14]) strips.push({ d: -1.7, a, len: 2.2, wide: 0.16, flare: 0.75, n: 6, kind: 20, seed: a * 3 }); // beard
  const COLS = SIDES + 1,
    body = RINGS * COLS,
    sails = RINGS * 4,
    count = body + sails + strips.reduce((n, s) => n + (s.n + 1) * 2, 0);
  const pos = new Float32Array(count * 3),
    nor = new Float32Array(count * 3),
    hide = new Float32Array(count * 2),
    idx = [];
  for (let i = 0; i < RINGS; i++) {
    for (let j = 0; j < COLS; j++) {
      const o = (i * COLS + j) * 2;
      hide[o] = i * STEP;
      hide[o + 1] = (j / SIDES - 0.5) * TAU;
      if (i && j) {
        const a = (i - 1) * COLS + j - 1;
        idx.push(a, a + COLS, a + 1, a + 1, a + COLS, a + COLS + 1);
      }
    }
    for (let j = 0; j < 4; j++) {
      const v = body + i * 4 + j;
      hide[v * 2] = i * STEP;
      hide[v * 2 + 1] = 10 + (j % 2);
      if (i && j % 2 === 0) idx.push(v - 4, v, v - 3, v - 3, v, v + 1);
    }
  }
  let v = body + sails;
  for (const s of strips) {
    s.at = v;
    for (let i = 0; i <= s.n; i++)
      for (let j = 0; j < 2; j++, v++) {
        hide[v * 2] = s.seed * 7 + j;
        hide[v * 2 + 1] = s.kind + i / s.n;
        if (i && j) idx.push(v - 3, v - 2, v - 1, v - 2, v, v - 1);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('hide', new THREE.BufferAttribute(hide, 2));
  g.setIndex(idx);
  const v3 = (h) => {
      const c = col(h);
      return `vec3(${c.r.toFixed(3)},${c.g.toFixed(3)},${c.b.toFixed(3)})`;
    },
    list = (...h) => `vec3[${h.length}](${h.map(v3).join(',')})`;
  const skin = material(
    { side: THREE.DoubleSide },
    {
      vertexHead: 'attribute vec2 hide; varying vec2 vHide;',
      world: 'vHide = hide;',
      head: `varying vec2 vHide; const vec3 BLUE[5] = ${list('#1b2444', '#283a68', '#3a5a98', '#5a8acc', '#96c0ec')}; const vec3 PALE[4] = ${list('#8f8a94', '#cfc6b4', '#f6eed8', '#fff3cf')}; const vec3 SHINE[5] = ${list('#157a7c', '#1fa89c', '#3fd0b4', '#7deccb', '#e0fff0')};`,
      colour: `{
      float d = vHide.x, a = vHide.y, k = fract(a); vec3 c; float lit = 0., pulse = .5 + .5 * sin(d * .55 - uTime * 2.2);
      if (a < 9.) {
        float w = abs(a), row = floor(d * 2.6), f = fract(d * 2.6), s = fract(a * 2.2 + .5 * mod(row, 2.));
        float rim = step(.80, f + pow(abs(s - .5) * 2., 2.) * .5), shine = step(f, .34) * step(abs(s - .5), .2);
        float t = 3.1 - w * .5 - rim * 1.2 + shine * .9 + step(w, .3) * .5;
        c = BLUE[int(clamp(t, 0., 4.))];
        float plate = step(.24, fract(d * 1.5)); if (w > 2.05) c = PALE[int(clamp(plate * 2.4 + step(2.6, w) * .6, 0., 3.))]; else if (w > 1.9) c = ${v3('#d79634')};
        float spot = step(length(vec2((fract(d * .62) - .5) * 1.55, (w - 1.38) * 1.15)), .3) * step(d, 31.);   // a row of lights down each side
        float ring = step(length(vec2((fract(d * .62) - .5) * 1.55, (w - 1.38) * 1.15)), .42) * step(d, 31.);
        if (ring > .5) c = BLUE[0]; if (spot > .5) { c = SHINE[int(2. + pulse * 2.4)]; lit = .85; }
      } else if (a < 12.) { float v = a - 10.; float rib = step(.72, fract(d * 2.)); c = SHINE[int(clamp(v * 3.6 + pulse * .9 - rib, 0., 4.))]; lit = .35 + v * .4; }
      else if (a < 29.) { c = SHINE[int(clamp((1. - k) * 2.2 + step(.5, fract(d)) * .8 + step(.86, k) * 3., 0., 4.))]; lit = .3 + step(.86, k) * .5; }
      else { c = k > .9 ? SHINE[4] : ${v3('#f3bb35')}; lit = .3 + step(.9, k) * .6; }
      diffuseColor.rgb = c * (1. - lit * .8); totalEmissiveRadiance += c * max(lit, .3); }`,
    },
  );
  const mesh = new THREE.Mesh(g, skin);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);

  // ---- Head, legs and fins. +z is forward, +y is the back, +x is its left ----
  const face = new Shape(),
    jaw = new Shape(),
    scale = (l, n) => BLUE(0.36 + n.y * 0.26 + (Math.sin(l.z * 11 + Math.abs(l.x) * 6) > 0.75 ? -0.18 : 0));
  face
    .add(ball(14, 10), M(0, 0.12, 0.15, 0, 0, 0, 0.78, 0.68, 0.98), scale)
    .add(
      tube(
        [
          [0, 0.06, 0.7],
          [0, 0.03, 1.4],
          [0, 0.0, 2.2],
        ],
        [0.56, 0.45, 0.4],
        12,
      ),
      M(0, 0, 0, 0, 0, 0, 1, 0.74, 1),
      scale,
    )
    .add(ball(10, 7), M(0, 0.12, 2.3, 0, 0, 0, 0.42, 0.3, 0.32), scale)
    .add(
      tube(
        [
          [0, 0.5, 0.3],
          [0, 0.36, 1.2],
          [0, 0.3, 2.1],
        ],
        [0.16, 0.13, 0.1],
        6,
      ),
      M(0, 0, 0),
      (l, n) => BLUE(0.66 + n.y * 0.2),
    );
  for (const s of [-1, 1]) {
    face
      .add(ball(8, 6), M(s * 0.2, 0.32, 2.42, 0, 0, 0, 0.13, 0.12, 0.14), (l, n) => BLUE(0.7))
      .add(ball(6, 5), M(s * 0.24, 0.3, 2.53, 0, 0, 0, 0.07, 0.07, 0.07), col('#1b2444'))
      .add(
        tube(
          [
            [s * 0.34, 0.62, 0.25],
            [s * 0.52, 0.56, 0.75],
            [s * 0.42, 0.4, 1.12],
          ],
          [0.13, 0.17, 0.07],
          7,
        ),
        M(0, 0, 0),
        (l, n) => GOLD(0.45 + n.y * 0.5),
      ) // brow
      .add(ball(10, 8), M(s * 0.56, 0.3, 0.72, 0, s * 0.2, 0, 0.17, 0.2, 0.27), col('#fbd76e'))
      .add(ball(8, 6), M(s * 0.68, 0.3, 0.76, 0, s * 0.2, 0, 0.09, 0.19, 0.085), col('#1b2444'))
      .add(ball(8, 6), M(s * 0.56, 0.3, 0.72, 0, s * 0.2, 0, 0.13, 0.25, 0.33), col('#1b2444')) // eye
      .add(ball(9, 7), M(s * 0.56, -0.14, 0.35, 0, 0, 0, 0.34, 0.4, 0.55), scale);
    // Antlers like driftwood branches, tipped with buds of light.
    const horn = (pts, rad) =>
      face.add(
        tube(
          pts.map(([x, y, z]) => [x * s, y, z]),
          rad,
          7,
        ),
        M(0, 0, 0),
        (l, n) => GOLD(0.35 + n.y * 0.3 + Math.sin(l.z * 9 + l.y * 7) * 0.13),
      );
    horn(
      [
        [0.34, 0.6, -0.15],
        [0.62, 1.15, -0.7],
        [0.95, 1.55, -1.5],
        [1.0, 2.15, -2.3],
      ],
      [0.17, 0.145, 0.11, 0.05],
    );
    horn(
      [
        [0.62, 1.15, -0.7],
        [0.72, 1.75, -0.62],
        [0.95, 2.15, -0.3],
      ],
      [0.11, 0.09, 0.045],
    );
    horn(
      [
        [0.95, 1.55, -1.5],
        [1.42, 1.85, -1.75],
        [1.78, 2.25, -1.7],
      ],
      [0.095, 0.08, 0.04],
    );
    for (const [x, y, z] of [
      [1.0, 2.2, -2.36],
      [0.98, 2.2, -0.26],
      [1.82, 2.3, -1.7],
    ])
      face.add(ball(7, 6), M(x * s, y, z, 0, 0, 0, 0.13), col('#e0fff0'));
    for (let k = 0; k < 4; k++)
      face.add(
        crystal(0.05, 0.075, k === 3 ? 0.34 : 0.2),
        M(s * (0.42 - k * 0.045), -0.17, 1.15 + k * 0.36, Math.PI, 0, 0),
        col('#fff3cf'),
      ); // teeth
    face.add(
      lens(
        [
          [0, 0],
          [0.5, -0.1],
          [1.05, -0.75],
          [0.62, -0.62],
          [0.42, -0.95],
          [0.12, -0.55],
        ].map(([x, z]) => [x * s, z]),
        0.05,
      ),
      M(s * 0.6, 0.25, -0.05, 0.1, 0, s * 0.35),
      (l) => GLOW(0.15 + Math.hypot(l.x, l.z) * 0.75),
    ); // ear fins
  }
  jaw.add(
    tube(
      [
        [0, 0, 0],
        [0, -0.04, 0.8],
        [0, 0.03, 1.75],
      ],
      [0.4, 0.33, 0.24],
      9,
    ),
    M(0, 0, 0, 0, 0, 0, 1, 0.62, 1),
    (l, n) => (n.y > 0.45 ? col('#b8322e') : CREAM(0.75 - n.y * 0.3)),
  );
  for (const s of [-1, 1])
    for (let k = 0; k < 3; k++) jaw.add(crystal(0.04, 0.06, 0.17), M(s * (0.29 - k * 0.05), 0.1, 0.85 + k * 0.36), col('#fff3cf'));
  const thigh = new Shape().add(
    tube(
      [
        [0, 0, 0],
        [0, -0.45, -0.1],
        [0, -0.85, 0.05],
      ],
      [0.34, 0.25, 0.17],
      8,
    ),
    M(0, 0, 0),
    (l, n) => BLUE(0.5 + n.y * 0.3 + (Math.sin(l.y * 13) > 0.7 ? -0.2 : 0)),
  );
  const claw = new Shape().add(
    tube(
      [
        [0, 0, 0],
        [0, -0.35, -0.25],
        [0, -0.62, -0.42],
      ],
      [0.17, 0.14, 0.15],
      7,
    ),
    M(0, 0, 0),
    (l, n) => BLUE(0.45 + n.y * 0.3),
  );
  for (const a of [-0.6, 0, 0.6])
    claw.add(
      tube(
        [
          [0, -0.62, -0.42],
          [Math.sin(a) * 0.3, -0.82, -0.36 + Math.cos(a) * 0.12],
          [Math.sin(a) * 0.42, -1.02, -0.3 + Math.cos(a) * 0.1],
        ],
        [0.11, 0.09, 0.03],
        6,
      ),
      M(0, 0, 0),
      (l) => GOLD(0.5 - l.y * 0.4),
    );
  // Front fins, like a flying fish: ribs and a pale edge.
  const wide = [
      [0, 0.55],
      [0.9, 0.62],
      [1.9, 0.3],
      [1.95, -0.7],
      [1.0, -0.95],
      [0, -0.6],
    ],
    tip = [
      [0, 0.32],
      [1.2, 0.05],
      [2.3, -0.75],
      [1.75, -0.95],
      [1.35, -1.55],
      [0.85, -1.2],
      [0.5, -1.5],
      [0.05, -0.68],
    ];
  const finPaint = (off) => (l) =>
      GLOW(0.1 + (Math.abs(l.x) + off) * 0.17 + (Math.sin((l.z + Math.abs(l.x) * 0.25) * 9) > 0.55 ? -0.12 : 0.05)),
    fin = (o, s, off) =>
      new Shape().add(
        lens(
          o.map(([x, z]) => [x * s, z]),
          0.05,
        ),
        M(0, 0, 0),
        finPaint(off),
      );
  const zoo = new Zoo(),
    parts = {
      face: zoo.part(face),
      jaw: zoo.part(jaw),
      fins: [1, -1].map((s) => [zoo.part(fin(wide, s, 0)), zoo.part(fin(tip, s, 1.95))]),
      legs: [0, 1, 2, 3].map(() => [zoo.part(thigh), zoo.part(claw)]),
    };
  zoo.build(scene);
  zoo.mesh.visible = false;
  zoo.mesh.material.emissive = col('#141c2e');

  // ---- State ----
  const me = { state: 'sleep', wait: 16, t: 0, s: 0, path: null, dropped: 0, nextDrop: 0, head: V(0, -99, 0), flights: 0, rate: 0 };
  const p = V(),
    f = V(),
    b = V(),
    a = V(),
    q = V(),
    root = new THREE.Matrix4(),
    limb = new THREE.Matrix4(),
    out = new THREE.Matrix4(),
    P = Array.from({ length: RINGS }, () => V()),
    B = Array.from({ length: RINGS }, () => V()),
    S = Array.from({ length: RINGS }, () => V());
  const look = (s, at, back, side, ahead) => {
    const w = me.path,
      u = clamp(s / GAP, 0, w.at.length - 1.001),
      i = Math.floor(u),
      k = u - i;
    at?.lerpVectors(w.at[i], w.at[i + 1], k);
    back?.lerpVectors(w.back[i], w.back[i + 1], k);
    side?.lerpVectors(w.side[i], w.side[i + 1], k);
    ahead?.lerpVectors(w.ahead[i], w.ahead[i + 1], k);
  };
  const sway = (d, t) => Math.sin(d * 0.36 - t * 2.3) * mix(0.15, 1.05, smooth(0, 9, d)),
    bob = (d, t) => Math.cos(d * 0.27 - t * 1.7) * 0.4 * smooth(0, 6, d);
  const set = (i, at, n) => {
    pos[i * 3] = at.x;
    pos[i * 3 + 1] = at.y;
    pos[i * 3 + 2] = at.z;
    nor[i * 3] = n.x;
    nor[i * 3 + 1] = n.y;
    nor[i * 3 + 2] = n.z;
  };
  const add = (m, part, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => {
    limb.copy(M(x, y, z, rx, ry, rz, s));
    out.multiplyMatrices(m, limb);
    zoo.write(part, out);
    return out;
  };

  function pose(t) {
    for (let i = 0; i < RINGS; i++) {
      const d = i * STEP,
        R = girth(d);
      look(me.s - d, P[i], B[i], S[i]);
      B[i].normalize();
      S[i].normalize();
      const calm = smooth(POND.level - 2, POND.level + 9, P[i].y);
      P[i].addScaledVector(S[i], sway(d, t) * mix(0.3, 1, calm)).addScaledVector(B[i], bob(d, t) * calm);
      for (let j = 0; j < COLS; j++) {
        const w = (j / SIDES - 0.5) * TAU;
        q.copy(B[i]).multiplyScalar(Math.cos(w)).addScaledVector(S[i], Math.sin(w));
        p.copy(P[i]).addScaledVector(q, R);
        set(i * COLS + j, p, q);
      }
      const saw = [1, 0.62, 0.3][i % 3],
        end = smooth(LENGTH - 5, LENGTH - 1, d),
        high = mix(0.35 + 0.62 * saw * smooth(1.5, 5, d), 1.7 * (i % 2 ? 1 : 0.72), end),
        low = 1.5 * end * (i % 2 ? 1 : 0.7);
      const flick = Math.sin(d * 0.9 - t * 3.2) * 0.18;
      for (const [k, sign, h] of [
        [0, 1, high],
        [2, -1, low],
      ]) {
        p.copy(P[i]).addScaledVector(B[i], sign * R * 0.85);
        set(body + i * 4 + k, p, S[i]);
        p.addScaledVector(B[i], sign * h).addScaledVector(S[i], flick * h);
        set(body + i * 4 + k + 1, p, S[i]);
      }
    }
    for (const s of strips)
      for (let i = 0; i <= s.n; i++) {
        const u = i / s.n,
          d = s.d + u * s.len;
        look(me.s - d, a, b, f);
        const D = Math.max(0, d);
        a.addScaledVector(f, sway(D, t)).addScaledVector(b, bob(D, t));
        const w = s.a + Math.sin(d * 0.8 - t * 2.6 + s.seed) * 0.22 * u;
        q.copy(b).multiplyScalar(Math.cos(w)).addScaledVector(f, Math.sin(w)).normalize();
        const lift = (d < 0 ? 0.42 : girth(D)) * 0.92 + s.flare * Math.sin(u * 2.1) + Math.sin(d * 1.1 - t * 3.1 + s.seed) * 0.16 * u;
        a.addScaledVector(q, lift);
        const half = s.wide * (s.kind === 30 ? 1 - u * 0.5 : Math.sin(Math.min(1, u * 1.5 + 0.35) * 1.57) * (1 - u ** 3));
        b.crossVectors(q, B[0]);
        f.copy(q).applyAxisAngle(me.nose, Math.PI / 2);
        p.copy(a).addScaledVector(f, half);
        set(s.at + i * 2, p, q);
        p.copy(a).addScaledVector(f, -half);
        set(s.at + i * 2 + 1, p, q);
      }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
    // Head: follows the neck, nods a little.
    look(me.s + 0.4, a, b, f, q);
    const nod = Math.sin(t * 1.3) * 0.07,
      turn = Math.sin(t * 0.7) * 0.14;
    root.makeBasis(f.normalize(), b.normalize(), q.normalize());
    a.copy(P[0]).addScaledVector(q, 0.35);
    root.setPosition(a);
    me.head.copy(a).addScaledVector(q, 1.6);
    root.multiply(M(0, 0.08, 0, nod, turn, Math.sin(t * 0.9) * 0.06));
    add(root, parts.face, 0, 0, 0);
    add(root, parts.jaw, 0, -0.32, 0.45, 0.16 + 0.13 * smooth(0.2, 0.9, Math.sin(t * 0.8)) + me.roar * 0.4, 0, 0);
    const joint = (d, i = Math.round(d / STEP)) => {
      q.crossVectors(S[i], B[i]).normalize();
      return root.makeBasis(S[i], B[i], q).setPosition(P[i]);
    };
    const beat = Math.sin(t * 2.1),
      late = Math.sin(t * 2.1 - 0.9);
    joint(4);
    parts.fins.forEach(([inner, outer], i) => {
      const s = i ? -1 : 1;
      limb.copy(M(s * girth(4) * 0.85, 0.05, 0, 0.12, 0, s * (0.18 + beat * 0.42)));
      const base = root.clone().multiply(limb);
      zoo.write(inner, base);
      add(base, outer, s * 1.88, 0, -0.1, 0, 0, s * (late * 0.4 - 0.05));
    });
    parts.legs.forEach(([upper, lower], i) => {
      const s = i % 2 ? -1 : 1,
        d = i < 2 ? 7.5 : 20;
      joint(d);
      const w = Math.sin(t * 2.1 + i * 1.9) * 0.24,
        base = root.clone().multiply(M(s * girth(d) * 0.8, -0.35, 0, 0.55 + w, 0, s * 0.45));
      zoo.write(upper, base);
      add(base, lower, 0, -0.85, 0.05, 0.25 - w * 1.4);
    });
    zoo.p.needsUpdate = zoo.n.needsUpdate = true;
  }
  me.nose = V(0, 0, 1);
  me.roar = 0;

  const splash = (n) => {
    for (let k = 0; k < n; k++) {
      const w = r() * TAU,
        d = 0.6 + r() * 1.4;
      bits.add(LAKE.x + Math.cos(w) * d, POND.level + 0.1, LAKE.z + Math.sin(w) * d, {
        hues: SPRAY,
        out: 1.5 + r() * 4.5,
        up: 5 + r() * 9,
        pull: 15,
        life: 1.1 + r() * 0.7,
        size: 2 + r() * 3,
        way: w,
      });
    }
  };
  const SPRAY = ['#f3fbef', '#b9e6d0', '#7ed0b8', '#45a999'],
    MOTES = ['#e0fff0', '#7deccb', '#3fd0b4'];
  me.start = (player) => {
    me.path = plan(player.x + player.vx * 2.5, player.z + player.vz * 2.5);
    me.state = 'stir';
    me.t = 0;
  };
  me.update = (time, dt, player) => {
    const near = Math.hypot(player.x - LAKE.x, player.z - LAKE.z),
      glow = U.uDragon.value,
      light = U.uGlow.value;
    if (me.state === 'sleep') {
      me.wait -= dt * (near < 27 && me.wait > 3 && me.rested > 30 ? 12 : 1);
      me.rested = (me.rested ?? 99) + dt; // it rises soon after you reach the lake
      glow.w = Math.max(0, glow.w - dt * 0.4);
      light.w = 0;
      if (me.wait <= 0) me.start(player);
      return;
    }
    me.t += dt;
    glow.x = LAKE.x;
    glow.z = LAKE.z;
    glow.y = LAKE.z;
    if (me.state === 'stir') {
      glow.w = smooth(0, 2.6, me.t);
      if (r() < glow.w * 0.6) {
        const w = r() * TAU,
          d = r() * 3;
        bits.add(LAKE.x + Math.cos(w) * d, POND.level + 0.05, LAKE.z + Math.sin(w) * d, {
          hues: SPRAY,
          out: 0.4,
          up: 1.5 + r() * 2.5,
          pull: 9,
          life: 0.6,
          size: 2,
          way: w,
        });
      }
      if (me.t > 3.2) {
        me.state = 'fly';
        me.s = me.path.leaves - 1;
        me.t = 0;
        me.dropped = 0;
        me.nextDrop = me.path.leaves + 22;
        mesh.visible = zoo.mesh.visible = true;
        me.flights++;
        me.out = me.back = false;
      }
      return;
    }
    const w = me.path,
      before = me.s;
    me.rate = mix(17, 11, smooth(0, 26, me.s - w.leaves)) + 5 * smooth(w.dives - 14, w.dives, me.s);
    me.s += me.rate * dt;
    look(me.s, null, null, null, me.nose);
    me.nose.normalize();
    me.roar = smooth(6, 12, me.s - w.leaves) * (1 - smooth(18, 26, me.s - w.leaves));
    if (!me.out && me.s >= w.leaves) {
      me.out = true;
      splash(70);
    }
    if (!me.back && me.s >= w.dives) {
      me.back = true;
      splash(60);
    }
    const through = (me.s > w.leaves && me.s < w.leaves + LENGTH) || (me.s > w.dives && me.s < w.dives + LENGTH);
    if (through && r() < 0.8) splash(1);
    glow.w = through ? 1 : Math.max(me.s > w.dives - 30 ? 0.5 : 0, glow.w - dt * 0.4);
    pose(time);
    light.x = me.head.x;
    light.y = me.head.y;
    light.z = me.head.z;
    light.w = me.back ? 0 : smooth(0, 8, me.s - w.leaves);
    // Motes of light drift off its sides, and now and then a glow rock comes loose.
    if (r() < dt * 34) {
      const i = Math.floor(r() * 50),
        at = P[i];
      if (at.y > POND.level + 1)
        bits.add(at.x + (r() - 0.5) * 2, at.y - 0.4, at.z + (r() - 0.5) * 2, {
          hues: MOTES,
          out: 0.5,
          up: -0.4,
          pull: 0.7,
          life: 1.3 + r() * 1.2,
          size: 1 + r() * 2,
        });
    }
    if (me.s > me.nextDrop && me.s < w.dives - 24 && me.dropped < 6) {
      me.nextDrop = me.s + 9;
      if (drop(me.head.x, me.head.z)) me.dropped++;
    }
    if (me.s - LENGTH > w.dives + 6 || me.s > w.length) {
      me.state = 'sleep';
      me.wait = 75;
      me.rested = 0;
      mesh.visible = zoo.mesh.visible = false;
      me.head.set(0, -99, 0);
    }
  };
  return me;
}
