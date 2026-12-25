// The castaway: a smooth little figure, posed by joint maths instead of stored animations, with a wing of old sailcloth for a glider.
import * as THREE from 'three';
import { material, col } from './look.js';
import { LOOK as L } from './looks.js';
import { shapes } from './itemlook.js';

const TAU = Math.PI * 2,
  UP = new THREE.Vector3(0, 1, 0),
  DOWN = new THREE.Vector3(0, -1, 0);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => {
  v = clamp((v - a) / (b - a), 0, 1);
  return v * v * (3 - 2 * v);
};
const rate = (r, dt) => 1 - Math.exp(-r * dt);

const WOOD = '#8a5a34',
  WOOD2 = '#b98a58',
  INK = '#241d2b';
const BUILD = [1.13, 1.13, 1.13],
  SKULL = [0.92, 0.95, 0.92],
  FLAT = 0.74; // whole body, head, and how deep the chest is for its width

// ---- Smooth shapes, collected into one coloured mesh per bone ----
class Clay {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.i = [];
  }
  add(geo, hex) {
    const base = this.p.length / 3,
      c = col(hex),
      P = geo.attributes.position,
      N = geo.attributes.normal;
    for (let k = 0; k < P.count; k++) {
      this.p.push(P.getX(k), P.getY(k), P.getZ(k));
      this.n.push(N.getX(k), N.getY(k), N.getZ(k));
      this.c.push(c.r, c.g, c.b);
    }
    for (const k of geo.index.array) this.i.push(base + k);
    geo.dispose();
    return this;
  }
  mesh(pos, idx, hex) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return this.add(g, hex);
  }
  ball(hex, x, y, z, rx, ry = rx, rz = rx, turn = [0, 0, 0]) {
    const g = new THREE.SphereGeometry(1, 18, 14);
    g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), V(rx, ry, rz)));
    return this.add(g, hex);
  }
  // A box with soft corners: a ball pushed outwards.
  box(hex, x, y, z, rx, ry, rz) {
    const g = new THREE.SphereGeometry(1, 20, 14),
      p = g.attributes.position,
      f = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.38);
    for (let k = 0; k < p.count; k++) p.setXYZ(k, x + f(p.getX(k)) * rx, y + f(p.getY(k)) * ry, z + f(p.getZ(k)) * rz);
    g.computeVertexNormals();
    return this.add(g, hex);
  }
  // A tube through points, with a radius at each, rounded at both ends.
  tube(hex, pts, radii, sides = 12, rings = 8) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))),
      pos = [],
      idx = [],
      u = V(),
      w = V();
    const size = (t) => {
      const f = t * (radii.length - 1),
        k = Math.min(radii.length - 2, Math.floor(f));
      return mix(radii[k], radii[k + 1], f - k);
    };
    const first = curve.getTangent(0);
    u.copy(Math.abs(first.y) < 0.9 ? UP : V(1, 0, 0));
    let count = 0;
    const ring = (o, d, r) => {
      u.addScaledVector(d, -u.dot(d)).normalize();
      w.crossVectors(d, u);
      for (let s = 0; s < sides; s++) {
        const a = (s / sides) * TAU,
          x = Math.cos(a) * r,
          y = Math.sin(a) * r;
        pos.push(o.x + u.x * x + w.x * y, o.y + u.y * x + w.y * y, o.z + u.z * x + w.z * y);
      }
      if (count++)
        for (let s = 0, b = (count - 2) * sides; s < sides; s++) {
          const e = (s + 1) % sides;
          idx.push(b + s, b + e, b + sides + e, b + s, b + sides + e, b + sides + s);
        }
    };
    const o0 = curve.getPoint(0),
      d0 = curve.getTangent(0),
      o1 = curve.getPoint(1),
      d1 = curve.getTangent(1),
      r0 = radii[0],
      r1 = radii[radii.length - 1];
    for (const a of [1.5, 1.05, 0.52]) ring(o0.clone().addScaledVector(d0, -Math.sin(a) * r0), d0, Math.cos(a) * r0);
    for (let k = 0; k <= rings; k++) ring(curve.getPoint(k / rings), curve.getTangent(k / rings), size(k / rings));
    for (const a of [0.52, 1.05, 1.5]) ring(o1.clone().addScaledVector(d1, Math.sin(a) * r1), d1, Math.cos(a) * r1);
    return this.mesh(pos, idx, hex);
  }
  // Cloth wrapped round the body between two angles (0 = front). profile: [height, radius] from the hem up.
  wrap(hex, profile, from, to, flat, seg = 22) {
    const pos = [],
      idx = [],
      n = seg + 1;
    profile.forEach(([y, r], k) => {
      for (let s = 0; s <= seg; s++) {
        const a = mix(from, to, s / seg);
        pos.push(Math.sin(a) * r, y, Math.cos(a) * r * flat);
      }
      if (k) for (let s = 0, b = (k - 1) * n; s < seg; s++) idx.push(b + s, b + s + 1, b + n + s + 1, b + s, b + n + s + 1, b + n + s);
    });
    return this.mesh(pos, idx, hex);
  }
  done() {
    const g = new THREE.BufferGeometry();
    for (const [k, a] of [
      ['position', this.p],
      ['normal', this.n],
      ['color', this.c],
    ])
      g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3));
    g.setIndex(this.i);
    return g;
  }
}

// ---- A pose is a flat list of numbers, so poses can be mixed ----
const HIP = 0,
  HIPR = 3,
  CHEST = 6,
  HEAD = 9,
  HAND = [12, 15],
  FOOT = [18, 21],
  TOE = 24,
  ELBOW = 26,
  KNEE = 29,
  BASE = 32,
  LEN = 35;
const SIDE = [1, -1]; // the model faces +z, so its left hand is at +x
const ARM = [0.2, 0.2],
  LEG = [0.235, 0.225],
  SHOULDER = [0.157, 0.262, 0],
  HIPJOINT = [0.066, -0.02, 0],
  WAIST = 0.06,
  NECK = 0.33,
  HIPS = 0.5;
const put = (o, i, x, y, z) => {
  o[i] = x;
  o[i + 1] = y;
  o[i + 2] = z;
};

// Breaststroke: five key poses, joined by a smooth looping curve.
const STROKE = {
  hand: [
    [-0.09, 0.385, 0.02],
    [0.2, 0.31, 0.05],
    [0.25, 0.0, 0.15],
    [-0.05, 0.05, 0.2],
    [-0.1, 0.31, 0.1],
  ],
  foot: [
    [0.06, 0.045, 0],
    [0.06, 0.05, -0.01],
    [0.1, 0.17, -0.12],
    [0.2, 0.25, -0.13],
    [0.28, 0.12, -0.03],
  ],
  misc: [
    [1.36, 0.42, 1.3],
    [1.3, 0.44, 1.3],
    [1.14, 0.47, 1.0],
    [1.2, 0.45, 0.35],
    [1.32, 0.42, 0.9],
  ], // body tilt, height, toes
};
const loop = (keys, t, out) => {
  const f = (t - Math.floor(t)) * keys.length,
    k = Math.floor(f),
    u = f - k,
    n = keys.length;
  const a = keys[(k + n - 1) % n],
    b = keys[k % n],
    c = keys[(k + 1) % n],
    d = keys[(k + 2) % n];
  for (let i = 0; i < 3; i++)
    out[i] = b[i] + 0.5 * u * (c[i] - a[i] + u * (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i] + u * (3 * (b[i] - c[i]) + d[i] - a[i])));
  return out;
};

// One swing: time, hand from the shoulder (x, y, z), where the stick points (x, y, z), twist, lean.
const CHOP = [
  [0, -0.08, -0.05, 0.16, 0, 1, 0.1, 0, 0],
  [0.07, -0.13, 0.31, -0.1, -0.15, 0.62, -0.8, -0.6, -0.1],
  [0.12, -0.02, 0.24, 0.26, 0, 0.95, 0.3, 0.05, 0.12],
  [0.16, 0.05, 0.03, 0.38, 0.12, 0.05, 1, 0.38, 0.3],
  [0.22, 0.13, -0.15, 0.32, 0.35, -0.5, 0.8, 0.6, 0.32],
  [0.32, 0.15, -0.2, 0.26, 0.5, -0.6, 0.6, 0.55, 0.2],
  [0.42, 0.02, -0.2, 0.18, 0.1, 0.5, 0.8, 0.1, 0.05],
];
const chop = (t, o) => {
  let i = 1;
  while (i < CHOP.length - 1 && CHOP[i][0] < t) i++;
  const a = CHOP[i - 1],
    b = CHOP[i],
    k = smooth(0, 1, clamp((t - a[0]) / (b[0] - a[0]), 0, 1));
  for (let n = 1; n < 9; n++) o[n] = mix(a[n], b[n], k);
  return o;
};

export function buildHero(scene) {
  const root = new THREE.Group(),
    body = new THREE.Group();
  root.add(body);
  scene?.add(root);

  // One material for the whole figure: three flat tones, like a drawn sprite.
  const skin = material({ vertexColors: true, side: THREE.DoubleSide, emissive: new THREE.Color(0, 0, 0) }, { plain: true });
  const patch = skin.onBeforeCompile,
    key = skin.customProgramCacheKey?.() ?? '';
  skin.onBeforeCompile = (s, r) => {
    patch?.(s, r);
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `{
    vec3 flatc = diffuseColor.rgb; float k = dot(outgoingLight - totalEmissiveRadiance, vec3(.34)) / max(.02, dot(flatc, vec3(.34)));
    outgoingLight = flatc * (k > .86 ? vec3(1.08, 1.05, .98) : k > .36 ? vec3(.90, .86, .87) : mix(vec3(.60, .60, .74), vec3(.75, .62, .62), smoothstep(.15, .3, flatc.r - flatc.b))) + totalEmissiveRadiance; }
    #include <opaque_fragment>`,
    );
  };
  skin.customProgramCacheKey = () => key + 'hero4';
  const part = (geometry, parent = body, moving = false) => {
    const m = new THREE.Mesh(geometry, skin);
    m.castShadow = true;
    m.frustumCulled = !moving;
    parent.add(m);
    return m;
  };

  const made = (draw, parent) => {
    const c = new Clay();
    draw(c);
    return part(c.done(), parent);
  };

  // ---- The figure ----
  const pelvis = part(L.pelvis(new Clay()).done()),
    chest = made(L.chest);
  const pack = made(L.pack, chest);
  pack.position.set(0, 0.29, -0.13);
  pack.scale.set(1, 1, 1 / FLAT);
  chest.scale.z = FLAT;
  // The stick lives on the back and jumps to the hand for a swing.
  const stick = part(
    new Clay()
      .tube(
        WOOD,
        [
          [0, -0.42, 0],
          [0.012, 0, 0],
          [-0.01, 0.42, 0],
        ],
        [0.02, 0.025, 0.034],
        8,
        10,
      )
      .ball(WOOD2, -0.01, 0.45, 0, 0.037, 0.02, 0.037)
      .done(),
  );
  stick.scale.setScalar(0.85);
  // Tools he can hold. Each is modelled with the handle down and the head up.
  const tools = {};
  for (const k of ['axe', 'copperaxe', 'blackaxe', 'pick', 'copperpick', 'ironpick', 'emberpick', 'rod', 'torch', 'lantern']) {
    const m = (tools[k] = part(shapes[k]().geometry()));
    m.scale.setScalar(k === 'rod' ? 0.95 : k === 'lantern' ? 0.75 : 0.82);
    m.visible = false;
  }
  const lefts = {};
  for (const k in tools) {
    const m = (lefts[k] = part(tools[k].geometry));
    m.scale.copy(tools[k].scale);
    m.visible = false;
  }
  let readyL = 0; // the same, for his other hand
  let ready = 0; // how far the tool is out: 0 = put away, 1 = in his hand
  const SLUNG = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, 0, -0.14));

  const head = part(
    new Clay()
      .ball(L.skin, 0, 0.01, 0, 0.208, 0.205, 0.21)
      .ball(L.skin, 0, -0.085, 0.045, 0.162, 0.125, 0.155)
      .ball(L.skin, 0, -0.155, 0.08, 0.085, 0.05, 0.08) // skull, jaw, chin
      .ball(L.skin, 0.208, -0.03, -0.01, 0.028, 0.046, 0.034)
      .ball(L.skin, -0.208, -0.03, -0.01, 0.028, 0.046, 0.034)
      .done(),
  ); // ears
  const eyes = made(L.eyes, head);
  const hair = made(L.hair, head);

  const limbs = SIDE.map(() => ({
    upperArm: part(
      new Clay()
        .tube(
          L.skin,
          [
            [0, 0, 0],
            [0, -ARM[0], 0],
          ],
          [0.041, 0.035],
        )
        .tube(
          L.sleeve,
          [
            [0, 0.005, 0],
            [0, -0.06, 0],
            [0, -0.115, 0],
          ],
          [0.053, 0.056, 0.06],
        )
        .done(),
    ),
    foreArm: part(
      new Clay()
        .tube(
          L.skin,
          [
            [0, 0, 0],
            [0, -0.07, 0],
            [0, -ARM[1] + 0.03, 0],
          ],
          [0.036, 0.037, 0.026],
        )
        .ball(L.skin, 0, -ARM[1] + 0.005, 0.005, 0.031, 0.046, 0.038)
        .done(),
    ),
    thigh: part(
      new Clay()
        .tube(
          L.skin,
          [
            [0, 0, 0],
            [0, -LEG[0], 0],
          ],
          [0.055, 0.043],
        )
        .tube(
          L.leg,
          [
            [0, 0.005, 0],
            [0, -0.1, 0],
            [0, -0.185, 0],
          ],
          [0.069, 0.07, 0.069],
        )
        .tube(
          L.cuff,
          [
            [0, -0.19, 0],
            [0, -0.203, 0],
          ],
          [0.072, 0.071],
        )
        .done(),
    ),
    shin: part(
      new Clay()
        .tube(
          L.skin,
          [
            [0, 0, 0],
            [0, -0.075, -0.012],
            [0, -LEG[1], 0],
          ],
          [0.042, 0.047, 0.027],
        )
        .done(),
    ),
    foot: part(new Clay().ball(L.skin, 0, -0.005, -0.008, 0.032, 0.036, 0.04).ball(L.skin, 0, -0.022, 0.05, 0.042, 0.022, 0.075).done()),
  }));

  for (const l of limbs)
    for (const [k, w] of [
      ['upperArm', 1.22],
      ['foreArm', 1.28],
      ['thigh', 1.16],
      ['shin', 1.25],
      ['foot', 1.25],
    ])
      l[k].geometry.scale(w, k === 'foot' ? 1.15 : 1, k === 'foot' ? 1.12 : w); // a little sturdier than life, so they read when small
  for (const l of limbs) {
    l.upperArm.userData.out = V(0, 0, -1);
    l.thigh.userData.out = V(0, 0, 1);
  }

  // ---- The glider: a wing cut from the raft's old sail, on a driftwood pole. Rebuilt while it opens and flexes ----
  const NU = 40,
    NW = 8,
    SPAN = 0.8,
    HIGH = 1.63; // short and high enough that he shows from every side
  const spine = (u, open, out) =>
    out.set(u * SPAN * mix(0.1, 1, open), mix(1.2, HIGH, open) - mix(0.5, 0.13, open) * u * u, -0.02 - 0.08 * u * u);
  const chord = (u) => 0.3 * (1 - 0.28 * smooth(0.7, 1, Math.abs(u)));
  const sail = (() => {
    const g = new THREE.BufferGeometry(),
      idx = [],
      c = [],
      n = NW + 1,
      cream = col('#f6eed8'),
      red = col('#e2604a'),
      teal = col('#3f9c97'),
      hem = col('#cfc0a0');
    for (let i = 0; i <= NU; i++)
      for (let j = 0; j <= NW; j++) {
        const a = Math.abs((i / NU) * 2 - 1),
          patch = i > 26 && i < 32 && j > 1 && j < 5,
          t = j === 0 || j === NW ? hem : a < 0.16 ? red : a > 0.74 ? teal : patch ? hem : cream;
        c.push(t.r, t.g, t.b);
        if (i && j) {
          const a = (i - 1) * n + j - 1;
          idx.push(a, a + 1, a + n + 1, a, a + n + 1, a + n);
        }
      }
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((NU + 1) * n * 3), 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array((NU + 1) * n * 3), 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    g.setIndex(idx);
    return part(g, body, true);
  })();
  const pole = part(
    new Clay()
      .tube(
        WOOD,
        [-1.04, -0.5, 0, 0.5, 1.04].map((u) => {
          const p = spine(u, 1, V());
          return [p.x, p.y - HIGH - 0.02, p.z];
        }),
        [0.02, 0.024, 0.02],
        7,
        16,
      )
      .done(),
  );
  const ropes = SIDE.map(() =>
    part(
      new Clay()
        .tube(
          '#7a5a34',
          [
            [0, 0, 0],
            [0, -1, 0],
          ],
          [0.01, 0.01],
          6,
          1,
        )
        .done(),
    ),
  );

  // ---- State ----
  const now = new Float32Array(LEN),
    goal = new Float32Array(LEN),
    one = new Float32Array(LEN),
    tmp3 = [0, 0, 0];
  const weight = { chute: 0, ride: 0, ground: 1, air: 0, glide: 0, climb: 0, swim: 0 },
    SPEED = { chute: 12, ride: 12, ground: 13, air: 11, glide: 8, climb: 10, swim: 7 };
  let tip = 0;
  const slow = V(),
    last = V(),
    wall = new THREE.Quaternion(),
    yawQ = new THREE.Quaternion(),
    wantQ = new THREE.Quaternion(),
    basis = new THREE.Matrix4();
  let started = false,
    yaw = 0,
    v = 0,
    stride = 0,
    reach = 0,
    stroke = 0,
    climbing = 0,
    upward = 0,
    sideways = 0,
    wasMoved = 0,
    wasMode = 'ground',
    wasVy = 0,
    lead = 1;
  const cut = Array(9).fill(0);
  let grip = 0;
  let drop = 0,
    dropV = 0,
    tired = 0,
    red = 0,
    open = 0,
    bank = 0,
    gaze = 0,
    squash = 0,
    squashV = 0,
    skid = 0,
    swell = 0; // you did not see this
  const loose = [0, 0],
    looseV = [0, 0],
    lastV = V();

  // One stride: how far each foot reaches, and the share of the time it is on the ground. The length of a stride follows from
  // those two, so a planted foot moves back exactly as fast as he moves on: it stays where it landed.
  const gait = (v) => {
    const jog = smooth(1.2, 4.2, v),
      run = smooth(4.8, 7.2, v),
      A = mix(mix(0.15, 0.215, jog), 0.245, run),
      duty = mix(mix(0.58, 0.26, jog), 0.2, run);
    return { jog, run, A, duty, length: (2 * A * BUILD[2]) / duty };
  };
  const footAt = (g, t, out) => {
    // t: 0 = just landed. Gives how far forward, how high, how much the toes point down
    if (t < g.duty) {
      const u = t / g.duty;
      out[0] = g.A * (1 - 2 * u);
      out[1] = 0;
      out[2] = 0.75 * smooth(0.62, 1, u) - 0.2 * (1 - smooth(0, 0.25, u));
      return out;
    }
    const u = (t - g.duty) / (1 - g.duty),
      m = ((-2 * g.A * (1 - g.duty)) / g.duty) * 0.5,
      u2 = u * u,
      u3 = u2 * u; // swings through, leaving and landing at nearly ground speed
    out[0] = (2 * u3 - 3 * u2 + 1) * -g.A + (u3 - 2 * u2 + u) * m + (3 * u2 - 2 * u3) * g.A + (u3 - u2) * m;
    out[1] = Math.sin(Math.PI * Math.pow(u, 0.8)) * mix(0.07, mix(0.15, 0.21, g.run), g.jog);
    out[2] = 1.15 * (1 - smooth(0.15, 0.75, u)) * mix(0.6, 1, g.jog) - 0.2 * smooth(0.7, 1, u);
    return out;
  };

  // Idle, walk and run are one cycle; how much of each depends on speed.
  function onGround(o, t) {
    const g = gait(v),
      go = smooth(0.12, 1.3, v),
      run = g.jog * (0.6 + 0.4 * g.run),
      still = 1 - go,
      c = Math.cos(stride),
      s = Math.sin(stride),
      mid = Math.cos(2 * (stride - Math.PI * g.duty)); // mid: 1 as a foot passes under him
    const breath = Math.sin(t * mix(1.9, 3.6, tired)) * mix(0.009, 0.016, tired),
      sway = Math.sin(t * 0.7),
      lean = 1 - skid;
    put(
      o,
      HIP,
      go * (1 - run) * 0.025 * s + still * 0.02 * sway,
      0.478 + breath * 0.5 + go * (-0.012 - mid * mix(-0.012, 0.04, run)) - tired * 0.035,
      0,
    );
    put(o, HIPR, go * mix(0.05, 0.2, run) * lean + tired * 0.14, -go * mix(0.2, 0.34, run) * c, go * 0.06 * s + still * 0.03 * sway);
    put(
      o,
      CHEST,
      go * mix(0.03, 0.12, run) * lean + breath * 1.8 + tired * 0.34,
      go * mix(0.38, 0.62, run) * c,
      -go * 0.07 * s - still * 0.04 * sway,
    );
    put(
      o,
      HEAD,
      -0.2 - 0.8 * (o[HIPR] + o[CHEST]) + tired * 0.22 + go * 0.035 * Math.cos(2 * stride - 1.6) + still * 0.05 * Math.sin(t * 0.37),
      -0.85 * (o[HIPR + 1] + o[CHEST + 1]) + still * gaze,
      still * gaze * -0.12,
    );
    SIDE.forEach((side, i) => {
      const a = stride + (i ? Math.PI : 0),
        f = footAt(g, (((a / TAU) % 1) + 1) % 1, tmp3),
        k = -Math.cos(a - 0.35); // arms trail the legs a little
      put(
        o,
        FOOT[i],
        side * mix(0.082, 0.045, go),
        0.045 + go * (f[1] + 0.05 * Math.max(0, f[2])),
        go * f[0] + still * (i ? -0.035 : 0.03),
      );
      o[TOE + i] = go * f[2];
      const wx = side * 0.055,
        wy = -0.37 + 0.06 * k * k * go,
        wz = 0.04 + 0.2 * k * go; // loose arms
      const rx = side * (0.02 - 0.05 * k),
        ry = -0.2 + 0.08 * k,
        rz = 0.06 + 0.2 * k; // bent, pumping arms
      put(o, HAND[i], mix(wx, rx, run * go) - side * tired * 0.03, mix(wy, ry, run * go), mix(wz, rz, run * go) + tired * still * 0.05);
      // Skidding: weight back, feet out in front, arms up for balance
      if (skid) {
        o[FOOT[i]] = mix(o[FOOT[i]], side * 0.12, skid);
        o[FOOT[i] + 1] = mix(o[FOOT[i] + 1], 0.055, skid);
        o[FOOT[i] + 2] = mix(o[FOOT[i] + 2], i ? 0.21 : 0.06, skid);
        o[TOE + i] = mix(o[TOE + i], i ? -0.35 : 0, skid);
        put(o, HAND[i], mix(o[HAND[i]], side * 0.24, skid), mix(o[HAND[i] + 1], -0.03, skid), mix(o[HAND[i] + 2], 0.12, skid));
      }
    });
    o[HIPR] -= skid * 0.3;
    o[HIP + 1] -= skid * 0.06;
    o[HIPR + 1] *= 1 - skid;
    o[CHEST + 1] *= 1 - skid;
    put(o, ELBOW, 0.22, -0.3, -1);
    put(o, KNEE, 0.1, 0, 1);
    put(o, BASE, 0, 0, 0);
  }
  function inAir(o, t, vy) {
    const rise = smooth(0.6, 7, vy),
      fall = smooth(0, 8, -vy),
      apex = 1 - rise - fall,
      sway = Math.sin(t * 3.6);
    const m = (a, b, c) => a * rise + b * apex + c * fall;
    put(o, HIP, 0, m(0.53, 0.51, 0.5), 0);
    put(o, HIPR, m(0.1, 0.2, 0.1), 0, 0);
    put(o, CHEST, m(-0.1, 0.08, 0.1), 0, 0);
    put(o, HEAD, m(-0.22, 0, 0.2), 0, 0);
    SIDE.forEach((side, i) => {
      const f = side === lead;
      put(
        o,
        FOOT[i],
        side * m(0.07, 0.09, 0.11),
        f ? m(0.2, 0.23, 0.12) : m(0.0, 0.15, 0.05),
        f ? m(0.15, 0.15, 0.1) : m(-0.14, -0.14, -0.06),
      );
      o[TOE + i] = f ? m(0.35, 0.3, 0.12) : m(0.95, 0.75, 0.3);
      put(o, HAND[i], side * m(0.14, 0.28, 0.27), m(0.24, 0.0, 0.17) + sway * side * 0.02 * fall, m(0.17, 0.1, 0.03) + sway * 0.03 * fall);
    });
    put(o, ELBOW, 1, -0.5, -0.5);
    put(o, KNEE, 0.25, 0, 1);
    put(o, BASE, 0, 0, 0);
  }
  function onSail(o, t) {
    const a = Math.sin(t * 1.45),
      b = Math.sin(t * 1.45 - 0.9);
    put(o, HIP, 0, 0.5 + b * 0.008, -0.03);
    put(o, HIPR, 0.16 + v * 0.016 + a * 0.03, 0, a * 0.03);
    put(o, CHEST, -0.1, 0, 0);
    put(o, HEAD, -0.05 - v * 0.01, gaze * 0.4, 0);
    SIDE.forEach((side, i) => {
      put(o, FOOT[i], side * 0.075, 0.07 + (i ? 0.035 : 0), -0.09 - v * 0.012 + 0.05 * (i ? a : b));
      o[TOE + i] = 0.75;
      put(o, HAND[i], side * 0.15, 0.35, 0.05);
    });
    put(o, ELBOW, 1, -0.3, 0.2);
    put(o, KNEE, 0.2, 0, 1);
    put(o, BASE, 0, 0, 0);
  }
  // On a wall the figure's own "forward" points into the rock, whose face is the plane z = 0.
  function onWall(o, t) {
    const go = smooth(0.15, 1.3, climbing),
      leap = smooth(3.6, 5.6, climbing) * smooth(0, 2, upward),
      c = Math.cos(reach),
      down = smooth(0.2, 1.6, -upward),
      across = clamp(sideways / 2.4, -1, 1);
    const breath = Math.sin(t * 1.9) * 0.006 * (1 - go);
    put(o, HIP, -0.03 * c * (1 - leap), 0.455 + breath + leap * 0.05, -0.265 - leap * 0.03);
    put(o, HIPR, -0.05, 0.1 * c * (1 - leap), 0.09 * c * (1 - leap));
    put(o, CHEST, 0.16 + leap * 0.04, -0.12 * c * (1 - leap), -0.05 * c * (1 - leap) - across * 0.12);
    put(o, HEAD, mix(mix(-0.42, 0.12, down), -0.6, leap), across * 0.6 + gaze * 0.5 * (1 - go), 0);
    SIDE.forEach((side, i) => {
      const a = reach + (i ? Math.PI : 0),
        up = Math.cos(a),
        off = Math.max(0, -Math.sin(a)) * go * (1 - leap),
        fup = -up; // opposite hand and foot move together
      const foff = Math.max(0, Math.sin(a)) * go * (1 - leap);
      put(o, HAND[i], side * (0.06 + 0.02 * off) + across * 0.1 * up, mix(0.17 + 0.155 * up, 0.33, leap), 0.185 - 0.1 * off - leap * 0.02);
      put(o, FOOT[i], side * 0.155 + across * 0.07 * fup, mix(0.13 + 0.105 * fup, 0.02 + (i ? 0.05 : 0), leap), -0.09 - 0.08 * foff);
      o[TOE + i] = mix(-0.25, 0.7, leap);
    });
    put(o, ELBOW, 1, -0.75, -0.45);
    put(o, KNEE, 0.95, 0.25, 0.35);
    put(o, BASE, 0, 0, 0);
  }
  function inWater(o, t) {
    const go = smooth(0.25, 1.7, v),
      still = 1 - go,
      m = loop(STROKE.misc, stroke, [0, 0, 0]),
      a = t * 1.9;
    put(o, HIP, 0, 0.5, 0);
    put(o, HIPR, 0, 0, 0);
    put(o, CHEST, mix(0.02, -0.1, go), 0, still * 0.03 * Math.sin(t * 1.1));
    put(o, HEAD, mix(-0.1, -m[0] + 0.32, go), still * gaze, 0);
    SIDE.forEach((side, i) => {
      const h = loop(STROKE.hand, stroke, tmp3),
        hx = h[0],
        hy = h[1],
        hz = h[2],
        f = loop(STROKE.foot, stroke, tmp3),
        k = a + i * Math.PI;
      put(
        o,
        HAND[i],
        side * mix(0.27 + 0.05 * Math.cos(a), hx, go),
        mix(-0.07 + 0.025 * Math.sin(a), hy, go),
        mix(0.13 + 0.08 * Math.sin(a), hz, go),
      );
      put(
        o,
        FOOT[i],
        side * mix(0.13 + 0.05 * Math.cos(k), f[0], go),
        mix(0.1 + 0.045 * Math.sin(k), f[1], go),
        mix(0.03 + 0.06 * Math.cos(k), f[2], go),
      );
      o[TOE + i] = mix(0.5, m[2], go);
    });
    put(o, ELBOW, 0.9, mix(-0.4, 0.2, go), mix(-0.6, -0.7, go));
    put(o, KNEE, 0.8, 0, 0.8);
    put(o, BASE, mix(0.14, m[0], go), mix(0.02 + 0.022 * Math.sin(t * 1.5), m[1], go), -0.32 * go);
  }
  // Sitting on a reindeer: hips on its back, a leg down each side, hands in its mane, leaning in at a gallop.
  let seat = 0; // how much higher than a reindeer the thing he rides is
  function onBack(o, t) {
    const fast = smooth(6, 10, v),
      beat = Math.sin(t * mix(5, 15, fast)) * smooth(0.5, 4, v);
    put(o, HIP, 0, 0.8 + seat + beat * mix(0.012, 0.03, fast), -0.04);
    put(o, HIPR, 0.08 + fast * 0.34, 0, 0);
    put(o, CHEST, 0.02 + fast * 0.16, 0, 0);
    put(o, HEAD, -0.05 - fast * 0.36, gaze * 0.5 * (1 - fast), 0);
    SIDE.forEach((side, i) => {
      put(o, FOOT[i], side * (0.235 + seat * 0.3), 0.47 + seat + beat * 0.01, 0.07);
      o[TOE + i] = 0.12;
      put(o, HAND[i], side * 0.075, -0.17 + fast * 0.05, 0.25);
    });
    put(o, ELBOW, 0.9, -0.5, -0.4);
    put(o, KNEE, 0.75, 0, 1);
    put(o, BASE, 0, 0, 0);
  }
  // Sitting in the water, feet first, hands up, leaning into the bends.
  function onSlide(o, t) {
    const wob = Math.sin(t * 9) * 0.02;
    put(o, HIP, 0, 0.17 + wob * 0.4, -0.1);
    put(o, HIPR, -0.42, 0, bank * 0.3);
    put(o, CHEST, 0.12, 0, 0);
    put(o, HEAD, 0.16, gaze * 0.3, 0);
    SIDE.forEach((side, i) => {
      put(o, FOOT[i], side * 0.12, 0.2 + wob * side, 0.52);
      o[TOE + i] = -0.35;
      put(o, HAND[i], side * 0.3, 0.3 + wob * 2 * side, 0.12);
    });
    put(o, ELBOW, 1, -0.5, -0.4);
    put(o, KNEE, 0.1, 1, 0.4);
    put(o, BASE, 0, 0, 0);
  }
  const POSES = { chute: onSlide, ride: onBack, ground: onGround, air: inAir, glide: onSail, climb: onWall, swim: inWater };

  // Bend a two-part limb so its end reaches "to", with the joint pointing towards "pole".
  const dir = V(),
    out = V(),
    joint = V(),
    seg = V();
  function bend(from, to, pole, [a, b], upper, lower, k) {
    dir.subVectors(to, from);
    const L = clamp(dir.length(), 0.07, (a + b) * 0.996);
    dir.normalize();
    to.copy(from).addScaledVector(dir, L);
    const cos = clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1);
    out.copy(pole).addScaledVector(dir, -pole.dot(dir));
    if (out.lengthSq() > 1e-4) out.normalize();
    else out.copy(upper.userData.out);
    const memo = upper.userData.out;
    memo.lerp(out, k);
    memo.addScaledVector(dir, -memo.dot(dir));
    if (memo.lengthSq() > 1e-3) out.copy(memo.normalize());
    else memo.copy(out);
    joint
      .copy(from)
      .addScaledVector(dir, a * cos)
      .addScaledVector(out, a * Math.sqrt(1 - cos * cos));
    upper.position.copy(from);
    upper.quaternion.setFromUnitVectors(DOWN, seg.subVectors(joint, from).normalize());
    lower.position.copy(joint);
    lower.quaternion.setFromUnitVectors(DOWN, seg.subVectors(to, joint).normalize());
  }

  const D = V(),
    yawTurn = new THREE.Quaternion(),
    euler = new THREE.Euler(),
    hipQ = new THREE.Quaternion(),
    chestQ = new THREE.Quaternion(),
    q = new THREE.Quaternion(),
    A = V(),
    B = V(),
    P = V(),
    C = V(),
    hands = [V(), V()],
    flat = V(),
    thick = V();

  function spreadSail(time) {
    sail.visible = open > 0.015;
    pole.visible = open > 0.3;
    ropes.forEach((m) => {
      m.visible = open > 0.05;
    });
    if (!sail.visible) return;
    const pos = sail.geometry.attributes.position,
      wide = mix(0.22, 1, open);
    for (let i = 0, n = 0; i <= NU; i++) {
      const u = (i / NU) * 2 - 1,
        c = chord(u) * wide,
        puff = Math.abs(Math.sin(u * Math.PI * 2));
      spine(u, open, P); // the cloth fills between four seams
      for (let j = 0; j <= NW; j++, n++) {
        const w = (j / NW) * 2 - 1,
          belly = 1 - w * w,
          flap = Math.sin(time * 9 + u * 7) * 0.012 * Math.max(0, -w) * open;
        pos.setXYZ(n, P.x, P.y + (0.045 * puff * belly + 0.05 * w) * open + flap, P.z + c * w - 0.05 * puff * Math.max(0, -w) * open);
      }
    }
    pos.needsUpdate = true;
    sail.geometry.computeVertexNormals();
    spine(0, open, P);
    pole.position.set(0, P.y, 0);
    pole.scale.x = mix(0.1, 1, open);
    ropes.forEach((m, i) => {
      spine(SIDE[i] * 0.5, open, A);
      A.y -= 0.02;
      m.position.copy(hands[i]);
      B.subVectors(A, hands[i]);
      const L = B.length();
      m.scale.set(1, L, 1);
      m.quaternion.setFromUnitVectors(DOWN, B.divideScalar(L || 1));
    });
  }

  const steps = []; // each time a foot, hand or swimming stroke lands: { kind, x, z, side, face, speed }. The game empties it.
  function update(p, dt, time) {
    const stride0 = stride,
      reach0 = reach,
      stroke0 = stroke,
      skid0 = skid;
    dt = clamp(dt, 0, 0.1);
    const n = p.n && Number.isFinite(p.n[1]) ? p.n : [0, 1, 0],
      mode = ((seat = p.mount?.seat || 0), p.mount) ? 'ride' : p.mode === 'dive' ? 'swim' : POSES[p.mode] ? p.mode : 'ground',
      vy = p.vy || 0;
    const jumpCut = !started || Math.hypot(p.x - root.position.x, p.y - root.position.y, p.z - root.position.z) > 3;

    // Follow the player. The small lead cancels the lag that smoothing would add.
    if (jumpCut) {
      root.position.set(p.x, p.y, p.z);
      yaw = p.face;
      slow.set(p.vx, 0, p.vz);
      last.copy(root.position);
    } else {
      const k = rate(50, dt),
        lx = clamp(p.vx / 50, -0.2, 0.2),
        lz = clamp(p.vz / 50, -0.2, 0.2),
        ly = mode === 'air' || mode === 'glide' ? clamp(vy / 50, -0.4, 0.4) : 0;
      root.position.x += (p.x + lx - root.position.x) * k;
      root.position.z += (p.z + lz - root.position.z) * k;
      root.position.y += (p.y + ly - root.position.y) * k;
    }
    const turn = Math.atan2(Math.sin(p.face - yaw), Math.cos(p.face - yaw));
    yaw += turn * rate(18, dt);
    v += (Math.hypot(p.vx, p.vz) - v) * rate(13, dt);

    // How far we moved drives the cycles, so feet and hands stop when we do.
    const step = clamp((p.moved || 0) - wasMoved, 0, 0.8);
    wasMoved = p.moved || 0;
    A.set(p.x, p.y, p.z).sub(last);
    last.set(p.x, p.y, p.z);
    if (jumpCut) A.set(0, 0, 0);
    if (dt > 0) {
      const k = rate(9, dt);
      climbing += (A.length() / dt - climbing) * k;
      upward += (A.y / dt - upward) * k;
      sideways += ((A.x * Math.cos(yaw) - A.z * Math.sin(yaw)) / dt - sideways) * k;
    }
    if (mode === 'ground') stride += (step * TAU) / gait(Math.hypot(p.vx, p.vz)).length;
    if (mode === 'climb') reach += ((step * TAU) / 1.55) * (upward < -0.25 ? -1 : 1);
    if (mode === 'swim') stroke += step / 2.9;

    if (!jumpCut && mode === 'ground' && v > 0.5 && skid < 0.4)
      SIDE.forEach((side, i) => {
        if (Math.floor(stride / TAU + i / 2) !== Math.floor(stride0 / TAU + i / 2)) {
          const f = gait(v).A * BUILD[2],
            s = Math.sin(yaw),
            c = Math.cos(yaw),
            w = side * 0.055;
          steps.push({ kind: 'foot', x: p.x + s * f + c * w, z: p.z + c * f - s * w, side, face: yaw, speed: v });
        }
      });
    if (mode === 'climb' && Math.floor(reach / Math.PI) !== Math.floor(reach0 / Math.PI)) steps.push({ kind: 'grip' });
    if (mode === 'swim' && Math.floor(stroke) !== Math.floor(stroke0)) steps.push({ kind: 'stroke' });

    // Leaning: "slow" trails behind the real velocity, and the difference is how hard we are pushing.
    A.set(p.vx, 0, p.vz);
    const push = B.subVectors(A, slow),
      forward = push.x * Math.sin(yaw) + push.z * Math.cos(yaw),
      aside = push.x * Math.cos(yaw) - push.z * Math.sin(yaw);
    slow.lerp(A, rate(mode === 'glide' ? 2.2 : 5.5, dt));
    bank += (clamp(-aside * (mode === 'glide' ? 0.085 : 0.06), -0.42, 0.42) - bank) * rate(6, dt);
    skid += ((mode === 'ground' ? smooth(1.9, 4.2, -forward) : 0) - skid) * rate(14, dt);
    if (skid < 0.01) skid = 0;
    if (skid > 0.35 && skid0 <= 0.35) steps.push({ kind: 'skid' });

    // Landing: knees soak it up like a soft spring.
    if (mode === 'ground' && (wasMode === 'air' || wasMode === 'glide') && !jumpCut) {
      dropV += clamp(-wasVy * 0.36, 0.9, 5.2);
      squashV -= clamp(-wasVy * 0.32, 0.8, 4.2);
    }
    if (mode === 'air' && wasMode !== 'air' && vy > 3) {
      squash = -0.12;
      squashV = 4.2;
    } // a quick dip, then a stretch
    if (mode === 'ground' && wasMode === 'climb') {
      drop = 0.2;
      dropV = 0;
      squashV += 1.5;
    } // over the top from a crouch
    if (mode === 'air' && wasMode !== 'air') lead = Math.cos(stride) >= 0 ? 1 : -1;
    if (mode === 'climb' && wasMode !== 'climb') {
      climbing = 0;
      upward = 0;
      sideways = 0;
    }
    wasMode = mode;
    wasVy = vy;
    for (let k = 0; k < 4; k++) {
      const h = dt / 4;
      dropV += (-190 * drop - 22 * dropV) * h;
      drop += dropV * h;
      squashV += (-260 * squash - 17 * squashV) * h;
      squash = clamp(squash + squashV * h, -0.24, 0.2);
    }
    // Hair, backpack and stick hang loosely: they trail behind every start, stop, turn and landing, then settle.
    if (dt > 0) {
      B.set(p.vx, vy, p.vz);
      C.subVectors(B, lastV);
      if (jumpCut || C.length() > 30) C.set(0, 0, 0);
      lastV.copy(B);
      const fwd = C.x * Math.sin(yaw) + C.z * Math.cos(yaw),
        out = C.x * Math.cos(yaw) - C.z * Math.sin(yaw);
      looseV[0] -= fwd * 0.55 + C.y * 0.22;
      looseV[1] += out * 0.5;
    }
    for (let n = 0; n < 2; n++)
      for (let k = 0; k < 4; k++) {
        const h = dt / 4;
        looseV[n] += (-150 * loose[n] - 9 * looseV[n]) * h;
        loose[n] = clamp(loose[n] + looseV[n] * h, -0.34, 0.34);
      }

    tired += ((p.tired ? 1 : 0) - tired) * rate(4, dt);
    red += ((p.hurt > 0 ? 1 : 0) - red) * rate(p.hurt > 0 ? 11 : 5, dt);
    open += ((mode === 'glide' ? 1 : 0) - open) * rate(mode === 'glide' ? 8.5 : 11, dt);
    if (open < 0.004) open = 0;
    gaze += (0.62 * Math.tanh(2.6 * Math.sin(time * 0.43) * Math.sin(time * 0.19 + 1)) - gaze) * rate(2.6, dt);

    // Mix the poses of every mode still fading in or out.
    let sum = 0;
    for (const k in weight) {
      weight[k] = started && !jumpCut ? weight[k] + ((k === mode ? 1 : 0) - weight[k]) * rate(SPEED[mode], dt) : +(k === mode);
      if (weight[k] < 0.002 && k !== mode) weight[k] = 0;
      sum += weight[k];
    }
    goal.fill(0);
    for (const k in weight)
      if (weight[k]) {
        POSES[k](one, time, vy);
        const w = weight[k] / sum;
        for (let i = 0; i < LEN; i++) goal[i] += one[i] * w;
      }

    const firm = weight.ground / sum;
    goal[HIPR] += clamp(forward * 0.055, -0.26, 0.24) * firm - red * 0.12;
    goal[HIPR + 2] += bank * firm;
    goal[HEAD] += red * 0.12;
    goal[HIP + 1] -= drop;
    goal[HIPR] += drop * 1.1;
    goal[CHEST] += drop * 1.7;
    goal[HEAD] -= drop * 1.6;
    SIDE.forEach((side, i) => {
      goal[HAND[i]] += side * (drop * 0.9 + Math.max(0, -forward) * 0.022 * firm);
      goal[HAND[i] + 1] += drop * 0.9;
      // Feet follow the slope they stand on.
      const fx = goal[FOOT[i]],
        fz = goal[FOOT[i] + 2],
        wx = fx * Math.cos(yaw) + fz * Math.sin(yaw),
        wz = fz * Math.cos(yaw) - fx * Math.sin(yaw);
      const rise = clamp(-(n[0] * wx + n[2] * wz) / Math.max(0.5, n[1]), -0.2, 0.2) * firm;
      goal[FOOT[i] + 1] += rise;
      if (rise < 0) goal[HIP + 1] += rise * 0.45;
    });
    // Bending down to pick something up
    if (p.picked < 0.34 && mode === 'ground') {
      const b = Math.sin(Math.PI * Math.min(1, p.picked / 0.34));
      goal[HIP + 1] -= 0.17 * b;
      goal[HIPR] += 0.55 * b;
      goal[CHEST] += 0.45 * b;
      goal[HEAD] -= 0.35 * b;
      goal[HAND[1]] += (0.03 - goal[HAND[1]]) * b;
      goal[HAND[1] + 1] += (-0.36 - goal[HAND[1] + 1]) * b;
      goal[HAND[1] + 2] += (0.2 - goal[HAND[1] + 2]) * b;
    }
    if (p.fish && p.tool === 'rod' && mode === 'ground') {
      const pull = p.fish.state === 'bite' ? 0.06 : p.fish.state === 'fly' ? 0.12 * Math.sin(Math.min(1, p.fish.t / 0.3) * Math.PI) : 0;
      put(goal, HAND[1], 0.02, -0.12 + pull, 0.27 - pull);
      put(goal, HAND[0], -0.13, -0.17 + pull, 0.25 - pull);
      goal[CHEST] += 0.08 - pull;
    } else if (tools[p.tool] && firm > 0.5 && !(p.picked < 0.34)) {
      const up = p.tool === 'torch' || p.tool === 'lantern' ? 1 : 0.55;
      goal[HAND[1]] += (-0.05 - goal[HAND[1]]) * 0.6 * up;
      goal[HAND[1] + 1] += ((p.tool === 'torch' ? -0.1 : -0.2) - goal[HAND[1] + 1]) * up;
      goal[HAND[1] + 2] += (0.2 - goal[HAND[1] + 2]) * 0.75 * up;
    }
    if (lefts[p.offTool] && firm > 0.5 && !p.fish) {
      const h = HAND[0];
      goal[h] += (0.05 - goal[h]) * 0.6;
      goal[h + 1] += -0.12 - goal[h + 1];
      goal[h + 2] += (0.2 - goal[h + 2]) * 0.75;
    }
    const k = jumpCut ? 1 : rate(30, dt),
      kf = jumpCut ? 1 : rate(mix(30, 160, firm * (1 - skid)), dt);
    for (let i = 0; i < LEN; i++) now[i] += (goal[i] - now[i]) * (i >= FOOT[0] && i < ELBOW ? kf : k);
    const swinging = p.swing < 0.42 && (mode === 'ground' || mode === 'air'),
      hit = swinging ? smooth(0, 0.05, p.swing) * (1 - smooth(0.32, 0.42, p.swing)) : 0;
    if (swinging) {
      chop(p.swing, cut);
      for (let i = 0; i < 3; i++) now[HAND[1] + i] += (cut[1 + i] - now[HAND[1] + i]) * hit;
      now[CHEST + 1] += (cut[7] - now[CHEST + 1]) * hit;
      now[HEAD + 1] -= cut[7] * hit * 0.8;
      now[CHEST] += (cut[8] - now[CHEST]) * hit;
    }
    started = true;

    // Face the way we move, or lie flat against the wall.
    yawQ.setFromAxisAngle(UP, yaw);
    if (mode === 'climb') {
      A.set(-n[0], -n[1], -n[2]).normalize();
      B.copy(UP).addScaledVector(A, -A.y);
      if (B.lengthSq() > 0.03) {
        B.normalize();
        basis.makeBasis(C.crossVectors(B, A), B, A);
        wantQ.setFromRotationMatrix(basis);
        if (weight.climb < 0.3) wall.copy(wantQ);
        else wall.slerp(wantQ, rate(10, dt));
      }
    }
    root.quaternion.copy(yawQ).slerp(wall, smooth(0, 1, weight.climb / sum));

    // Build, squash and stretch, then the whole-body tilt about the hips.
    tip += ((p.mode === 'dive' ? 0.45 - clamp(p.vy * 0.13, -0.5, 0.9) : 0) - tip) * rate(5, dt); // nose down into a dive, up on the way back
    const tall = BUILD[1] * (1 + squash),
      fat = 1 / Math.sqrt(1 + squash);
    body.scale.set(BUILD[0] * fat, tall, BUILD[2] * fat);
    body.quaternion.setFromEuler(euler.set(now[BASE] + tip, 0, (bank * (weight.glide + weight.swim * 0.6)) / sum));
    A.set(0, HIPS * tall, 0);
    body.position.copy(A).sub(B.copy(A).applyQuaternion(body.quaternion));
    body.position.y += now[BASE + 1];
    body.position.z += now[BASE + 2];

    hipQ.setFromEuler(euler.set(now[HIPR], now[HIPR + 1], now[HIPR + 2]));
    pelvis.position.set(now[HIP], now[HIP + 1], now[HIP + 2]);
    pelvis.quaternion.copy(hipQ);
    chestQ.copy(hipQ).multiply(q.setFromEuler(euler.set(now[CHEST], now[CHEST + 1], now[CHEST + 2])));
    chest.quaternion.copy(chestQ);
    chest.position.set(0, WAIST, 0).applyQuaternion(hipQ).add(pelvis.position);
    head.position.set(0, NECK, 0).applyQuaternion(chestQ).add(chest.position);
    head.quaternion.copy(chestQ).multiply(q.setFromEuler(euler.set(now[HEAD], now[HEAD + 1], now[HEAD + 2])));
    head.position.add(A.set(0, 0.222, 0.018).applyQuaternion(head.quaternion));
    head.scale.set(SKULL[0] / BUILD[0], (SKULL[1] / BUILD[1]) * (1 - squash * 0.4), SKULL[2] / BUILD[2]);
    swell += ((p.bighead ? 1 : 0) - swell) * rate(5, dt);
    if (swell > 0.01) {
      head.scale.multiplyScalar(1 + swell * 1.1);
      head.position.add(A.set(0, 0.17 * swell, 0).applyQuaternion(head.quaternion));
    }
    hair.rotation.set(loose[0] * 0.3, 0, loose[1] * 0.3);
    pack.rotation.set(-loose[0] * 0.7, 0, loose[1] * 0.5);
    pack.position.y = 0.29 + squash * 0.2;
    const blink = time % 4.7;
    eyes.scale.y = blink < 0.2 ? Math.max(0.12, Math.abs(blink - 0.1) * 10) : 1;

    const soft = jumpCut ? 1 : rate(17, dt);
    limbs.forEach((l, i) => {
      const side = SIDE[i];
      A.set(side * SHOULDER[0], SHOULDER[1], SHOULDER[2])
        .applyQuaternion(chestQ)
        .add(chest.position);
      hands[i]
        .set(now[HAND[i]], now[HAND[i] + 1], now[HAND[i] + 2])
        .applyQuaternion(chestQ)
        .add(A);
      bend(A, hands[i], P.set(side * now[ELBOW], now[ELBOW + 1], now[ELBOW + 2]).applyQuaternion(chestQ), ARM, l.upperArm, l.foreArm, soft);
      A.set(side * HIPJOINT[0], HIPJOINT[1], HIPJOINT[2])
        .applyQuaternion(hipQ)
        .add(pelvis.position);
      bend(
        A,
        B.set(now[FOOT[i]], now[FOOT[i] + 1], now[FOOT[i] + 2]),
        P.set(side * now[KNEE], now[KNEE + 1], now[KNEE + 2]),
        LEG,
        l.thigh,
        l.shin,
        soft,
      );
      l.foot.position.copy(B);
      l.foot.rotation.set(now[TOE + i], side * mix(0.14, 0.5, weight.climb / sum), 0);
    });
    grip = jumpCut ? 0 : grip + ((swinging ? 1 : 0) - grip) * rate(swinging ? 70 : 13, dt);
    A.set(-0.15, -0.07, -0.16).applyQuaternion(chestQ).add(chest.position);
    q.copy(chestQ).multiply(SLUNG);
    B.set(cut[4], cut[5], cut[6]);
    if (B.lengthSq() < 0.01) B.set(0, 1, 0);
    B.normalize().applyQuaternion(chestQ);
    wantQ.setFromUnitVectors(UP, B);
    C.copy(hands[1]).addScaledVector(B, 0.3);
    stick.position.lerpVectors(A, C, grip);
    stick.quaternion.slerpQuaternions(q, wantQ, grip);
    if (grip < 0.5) {
      stick.rotateX(loose[0] * 0.6);
      stick.rotateZ(loose[1] * 0.6);
    }
    // The tool in his hand: held upright as he goes, following the swing when he uses it, reaching out over the water when he fishes.
    const tool = tools[p.tool],
      can = mode === 'ground' || mode === 'air';
    ready += ((tool && can ? 1 : 0) - ready) * rate(14, dt);
    for (const k in tools) tools[k].visible = tools[k] === tool && ready > 0.15;
    if (tool) {
      const lamp = p.tool === 'lantern',
        fishing = p.fish && p.tool === 'rod';
      B.set(-0.1, lamp ? 1 : fishing ? 0.62 : 0.88, lamp ? 0 : fishing ? 0.78 : 0.42);
      if (hit > 0) B.lerp(D.set(cut[4], cut[5], cut[6]), hit);
      B.normalize();
      if (!lamp) B.applyQuaternion(chestQ);
      wantQ.setFromUnitVectors(UP, B);
      tool.quaternion.copy(yawTurn.setFromAxisAngle(UP, -Math.PI / 2)).premultiply(wantQ);
      tool.position.copy(hands[1]).addScaledVector(B, lamp ? -0.24 : mix(0.12, 0.28, hit));
    }
    const other = lefts[p.offTool];
    readyL += ((other && can && !p.fish ? 1 : 0) - readyL) * rate(14, dt);
    for (const k in lefts) lefts[k].visible = lefts[k] === other && readyL > 0.15;
    if (other) {
      const lamp = p.offTool === 'lantern';
      B.set(0.1, lamp ? 1 : 0.88, lamp ? 0 : 0.42).normalize();
      if (!lamp) B.applyQuaternion(chestQ);
      wantQ.setFromUnitVectors(UP, B);
      other.quaternion.copy(yawTurn.setFromAxisAngle(UP, -Math.PI / 2)).premultiply(wantQ);
      other.position.copy(hands[0]).addScaledVector(B, lamp ? -0.24 : 0.12);
    }
    stick.visible = !tool && grip > 0.05; // tucked away until he swings it
    skin.emissive.setRGB(0.3 * red, 0.03 * red, 0.02 * red);

    spreadSail(time);
  }
  return {
    root,
    eyes,
    steps,
    feet: limbs.map((l) => l.foot),
    get stride() {
      return stride;
    },
    get skid() {
      return skid;
    },
    update,
    show(on) {
      skin.colorWrite = skin.depthWrite = on;
    },
  };
}
