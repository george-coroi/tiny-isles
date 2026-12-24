// How Pine Isle looks: the lichen fields, the reindeer and the wolves, and snow in the air. The rules are in wild.js.
import * as THREE from 'three';
import { COLD } from './isles.js';
import { Shape, Zoo, ball, tube, tones, M } from './life.js';
import { U, COMMON, material, col } from './look.js';
import { rng, height, clamp } from './world.js';
import { wild, isCalf } from './wild.js';

const TAU = Math.PI * 2;

// ---- The lichen fields: every patch owns a few cushions, some moss and two bushes, and they swell and shrink with it ----
const lit =
  (T, k = 0.4) =>
  (l, n) =>
    T(k + n.y * 0.32 + n.z * 0.16 - n.x * 0.12);
function blobs(list, T, w = 5, h = 4) {
  const s = new Shape();
  for (const [x, y, z, a, b = a] of list) s.add(ball(w, h), M(x, y, z, 0, x * 9, 0, a, b, a), lit(T));
  return s;
}
const MAT = [
  [0, 0.05, 0, 0.21, 0.13],
  [0.2, 0.03, 0.08, 0.15, 0.1],
  [-0.14, 0.03, 0.17, 0.16, 0.11],
  [-0.07, 0.03, -0.2, 0.14, 0.09],
];
const HIDE = new THREE.Matrix4().makeScale(0, 0, 0),
  mat = new THREE.Matrix4(),
  limb = new THREE.Matrix4(),
  at = new THREE.Matrix4();
const place = (m, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => m.copy(M(x, y, z, rx, ry, rz, s));
const flush = (zoo) => {
  if (!zoo.dirty) return;
  zoo.p.needsUpdate = zoo.n.needsUpdate = true;
  zoo.dirty = false;
};
function fields(scene) {
  const zoo = new Zoo(),
    r = rng(99),
    lichen = [
      blobs(MAT, tones('#7f9a86', '#b4c8a4', '#e2e8c2', '#fbf8dc')),
      blobs(MAT, tones('#8a8a62', '#c4bc7c', '#ecdf9c', '#fdf6cc')),
      blobs([...MAT].reverse(), tones('#a85a34', '#dd8a48', '#f6b868', '#ffe0a0')),
    ],
    moss = blobs(
      MAT.map(([x, y, z, a, b]) => [x * 1.4, y * 0.5, z * 1.4, a * 1.45, b * 0.7]),
      tones('#34483a', '#50684a', '#76885a', '#a4ac78'),
    ),
    LEAF = tones('#1c3a30', '#2f5e3c', '#5a8a46', '#9ab864'),
    BERRY = tones('#8a0c20', '#e02838', '#ff8a80'),
    bush = blobs(
      [
        [0, 0.26, 0, 0.34, 0.26],
        [0.26, 0.2, 0.1, 0.24, 0.2],
        [-0.22, 0.2, 0.16, 0.25, 0.2],
        [0.02, 0.18, -0.26, 0.24, 0.19],
        [0.1, 0.42, 0.04, 0.2, 0.15],
      ],
      LEAF,
      7,
      5,
    ),
    fruit = blobs(
      Array.from({ length: 13 }, (_, k) => {
        const a = k * 2.4,
          u = 0.95 - k * 0.06,
          q = Math.sqrt(1 - u * u);
        return [Math.cos(a) * q * 0.45, 0.2 + u * 0.36, Math.sin(a) * q * 0.45, 0.058];
      }),
      BERRY,
      5,
      4,
    );
  const list = wild.patches.map((q) => {
    const spread = (n, R, shape) =>
      Array.from({ length: n }, (_, k) => {
        const a = k * 2.4 + r() * 0.8,
          d = Math.sqrt((k + 0.4) / n) * R,
          x = q.x + Math.cos(a) * d,
          z = q.z + Math.sin(a) * d;
        return { x, z, y: height(x, z), turn: r() * TAU, from: k / n, size: 0.8 + r() * 0.5, part: zoo.part(shape(k)) };
      });
    return {
      q,
      l: spread(13, 1.75, (k) => lichen[k % 7 === 3 ? 2 : k % 3 === 1 ? 1 : 0]),
      m: spread(7, 1.5, () => moss),
      b: spread(3, 0.8, () => bush).map((o) => ({ ...o, fruit: zoo.part(fruit) })),
    };
  });
  zoo.build(scene);
  const show = (o, grown) => {
    const k = clamp((grown - o.from) * 3.5, 0, 1) * o.size;
    zoo.write(o.part, k < 0.02 ? HIDE : place(mat, o.x, o.y - 0.02, o.z, 0, o.turn, 0, k));
    return k;
  };
  const draw = (p) => {
    const { l, s, b } = p.q;
    for (const o of p.l) show(o, l * 1.1);
    for (const o of p.m) show(o, clamp((s - 0.3) * 1.7, 0, 1));
    for (const o of p.b) {
      const k = show(o, clamp((s - 0.62) * 3.2, 0, 1) * 1.3);
      zoo.write(o.fruit, k < 0.3 || b > 0 || s < 0.7 ? HIDE : mat);
    }
    p.was = [l, s, b > 0];
  };
  list.forEach(draw);
  flush(zoo);
  let next = 0;
  return () => {
    // One patch a frame is looked at, and only drawn again if it has really changed.
    const p = list[next++ % list.length],
      { l, s, b } = p.q;
    if (Math.abs(l - p.was[0]) > 0.035 || Math.abs(s - p.was[1]) > 0.035 || b > 0 !== p.was[2]) draw(p);
    flush(zoo);
  };
}

// ---- The animals ----
function deerParts(coat, pale) {
  const T = tones(...coat),
    W = tones(...pale),
    HOOF = col('#2a2028'),
    ANTLER = tones('#7a5a40', '#b89470', '#e8d0a4'),
    body = new Shape()
      .add(ball(12, 9), M(0, 0, 0, 0, 0, 0, 0.3, 0.33, 0.62), (l, n) => (l.y < -0.45 || l.z < -0.86 ? W : T)(0.4 + n.y * 0.34 + n.z * 0.1))
      .add(ball(9, 7), M(0, 0.08, 0.42, 0, 0, 0, 0.27, 0.33, 0.32), lit(W, 0.4))
      .add(ball(6, 5), M(0, 0.13, -0.64, 0.5, 0, 0, 0.08, 0.14, 0.08), lit(W, 0.7)),
    head = (antlers) => {
      const s = new Shape()
        .add(
          tube(
            [
              [0, -0.1, -0.04],
              [0, 0.2, 0.2],
              [0, 0.38, 0.3],
            ],
            [0.22, 0.17, 0.13],
            8,
          ),
          M(0, 0, 0),
          (l, n) => W(0.35 + n.y * 0.3 + n.z * 0.2),
        )
        .add(ball(9, 7), M(0, 0.46, 0.4, 0.35, 0, 0, 0.13, 0.14, 0.19), lit(T, 0.45))
        .add(ball(8, 6), M(0, 0.39, 0.57, 0.35, 0, 0, 0.085, 0.085, 0.14), lit(W, 0.5))
        .add(ball(5, 4), M(0, 0.39, 0.7, 0, 0, 0, 0.05, 0.045, 0.03), HOOF);
      for (const e of [1, -1]) {
        s.add(ball(5, 4), M(e * 0.115, 0.5, 0.48, 0, 0, 0, 0.026, 0.036, 0.03), HOOF).add(
          ball(6, 4),
          M(e * 0.19, 0.53, 0.29, 0, e * 0.5, e * -0.35, 0.11, 0.045, 0.06),
          lit(T, 0.5),
        );
        if (!antlers) continue;
        const A = (pts, w) =>
          s.add(
            tube(
              pts.map(([x, y, z]) => [e * x, y, z]),
              w,
              5,
            ),
            M(0, 0, 0),
            lit(ANTLER, 0.5),
          );
        A(
          [
            [0.07, 0.57, 0.32],
            [0.24, 0.78, 0.14],
            [0.33, 1.04, 0.16],
            [0.26, 1.26, 0.34],
          ],
          [0.034, 0.034, 0.03, 0.014],
        );
        A(
          [
            [0.1, 0.6, 0.3],
            [0.13, 0.7, 0.5],
            [0.1, 0.8, 0.62],
          ],
          [0.026, 0.024, 0.012],
        );
        A(
          [
            [0.32, 1.0, 0.16],
            [0.44, 1.14, 0.08],
          ],
          [0.024, 0.01],
        );
        A(
          [
            [0.31, 1.13, 0.22],
            [0.4, 1.28, 0.24],
          ],
          [0.022, 0.01],
        );
      }
      return s;
    },
    leg = new Shape()
      .add(
        tube(
          [
            [0, 0.02, 0],
            [0, -0.3, 0.015],
            [0, -0.56, 0],
          ],
          [0.085, 0.052, 0.042],
          6,
        ),
        M(0, 0, 0),
        (l, n) => T(0.25 + n.z * 0.25 - l.y * 0.2),
      )
      .add(ball(6, 4), M(0, -0.6, 0.015, 0, 0, 0, 0.055, 0.045, 0.07), HOOF),
    scarf = new Shape()
      .add(ball(9, 5), M(0, 0.13, 0.16, 0.7, 0, 0, 0.225, 0.075, 0.215), lit(tones('#8a1c26', '#d63a34', '#ff8a5c')))
      .add(ball(6, 4), M(0.14, -0.05, 0.27, 0.2, 0, 0.2, 0.06, 0.17, 0.035), lit(tones('#8a1c26', '#d63a34', '#ff8a5c')));
  return { body, head: head(true), young: head(false), leg, scarf };
}
function wolfParts() {
  const T = tones('#2c3040', '#565c6e', '#8c92a0', '#c0c4cc'),
    W = tones('#8a8e9c', '#c8ccd4', '#f0f2f4'),
    INK = col('#14121a');
  const body = new Shape()
    .add(ball(10, 8), M(0, 0, 0.02, 0, 0, 0, 0.2, 0.225, 0.46), (l, n) => (l.y < -0.4 ? W : T)(0.42 + n.y * 0.34 + n.z * 0.1))
    .add(ball(8, 7), M(0, 0.06, 0.28, 0, 0, 0, 0.255, 0.29, 0.25), lit(T, 0.5))
    .add(
      tube(
        [
          [0, 0.05, -0.36],
          [0, -0.03, -0.62],
          [0, -0.2, -0.82],
        ],
        [0.07, 0.14, 0.04],
        7,
      ),
      M(0, 0, 0),
      lit(T, 0.45),
    );
  const head = new Shape()
    .add(ball(8, 7), M(0, 0.12, 0.12, 0, 0, 0, 0.18, 0.17, 0.18), lit(T, 0.5))
    .add(ball(7, 6), M(0, 0.07, 0.29, 0.1, 0, 0, 0.07, 0.065, 0.15), lit(W, 0.5))
    .add(ball(5, 4), M(0, 0.1, 0.43, 0, 0, 0, 0.032, 0.028, 0.025), INK);
  for (const e of [1, -1])
    head
      .add(
        tube(
          [
            [e * 0.08, 0.2, 0.08],
            [e * 0.1, 0.34, 0.05],
          ],
          [0.055, 0.008],
          4,
        ),
        M(0, 0, 0),
        lit(T, 0.35),
      )
      .add(ball(5, 4), M(e * 0.075, 0.15, 0.245, 0, 0, 0, 0.022, 0.026, 0.02), col('#ffd24e'));
  const leg = new Shape().add(
    tube(
      [
        [0, 0.02, 0],
        [0, -0.22, 0.01],
        [0, -0.42, 0.03],
      ],
      [0.066, 0.042, 0.04],
      6,
    ),
    M(0, 0, 0),
    (l, n) => T(0.4 + n.z * 0.25 - l.y * 0.5),
  );
  return { body, head, leg };
}
const LEGS = [
  [0.16, 0.36, 0],
  [-0.16, 0.36, Math.PI],
  [0.16, -0.4, Math.PI * 1.15],
  [-0.16, -0.4, Math.PI * 0.15],
];
function herd(scene) {
  const zoo = new Zoo(),
    COATS = [
      deerParts(['#3c2c2c', '#6a4e42', '#96755c', '#c0a080'], ['#8a7c78', '#c4b8ac', '#f2ece0']),
      deerParts(['#54443e', '#8a7462', '#b8a188', '#dccab0'], ['#a09488', '#dcd2c4', '#fffaf0']),
    ],
    slots = Array.from({ length: 18 }, (_, i) => {
      const c = COATS[i % 3 === 1 ? 1 : 0];
      return {
        body: zoo.part(c.body),
        head: zoo.part(c.head),
        young: zoo.part(c.young),
        scarf: zoo.part(c.scarf),
        legs: LEGS.map(() => zoo.part(c.leg)),
      };
    }),
    w = wolfParts(),
    pack = [0, 1, 2].map(() => ({ body: zoo.part(w.body), head: zoo.part(w.head), legs: LEGS.map(() => zoo.part(w.leg)) })),
    tuft = blobs(
      [
        [0, 0.09, 0, 0.17, 0.12],
        [0.13, 0.07, 0.05, 0.12, 0.09],
        [-0.1, 0.07, 0.09, 0.13, 0.1],
        [-0.02, 0.07, -0.13, 0.12, 0.09],
      ],
      tones('#8f7866', '#cdb7a0', '#f6e9d8'),
      7,
      5,
    ),
    wool = Array.from({ length: 8 }, () => zoo.part(tuft));
  zoo.build(scene);
  const gone = (s) => [s.body, s.head, s.young, s.scarf, ...s.legs].forEach((q) => q && zoo.write(q, HIDE)),
    ways = new WeakMap(); // how each one was last drawn
  const put = (part, x, y, z, rx = 0, ry = 0, rz = 0) => {
    place(limb, x, y, z, rx, ry, rz);
    zoo.write(part, at.multiplyMatrices(mat, limb));
  };
  function pose(o, s, dt, time, tall, size, bow) {
    let k = ways.get(o);
    if (!k) ways.set(o, (k = { step: o.x * 3, head: 0, y: height(o.x, o.z), pitch: 0 }));
    const fx = Math.sin(o.face),
      fz = Math.cos(o.face),
      a = height(o.x + fx * 0.4, o.z + fz * 0.4),
      b = height(o.x - fx * 0.4, o.z - fz * 0.4),
      e = 1 - Math.exp(-dt * 9);
    k.y = o.ridden ? o.at.y : k.y + ((a + b) / 2 - k.y) * (dt ? e : 1);
    k.pitch += (clamp(Math.atan2(b - a, 0.8), -0.5, 0.5) - k.pitch) * (dt ? e : 1);
    k.step += (dt * o.v * 4.4) / size;
    k.head += (bow - k.head) * (1 - Math.exp(-dt * 2.6));
    const go = clamp(o.v / 1.2, 0, 1),
      run = clamp((o.v - 2.5) / 3, 0, 1),
      bob = Math.abs(Math.sin(k.step)) * 0.035 * go + Math.abs(Math.sin(k.step)) * 0.09 * run;
    place(
      mat,
      o.ridden ? o.at.x : o.x,
      k.y + (tall + bob) * size,
      o.ridden ? o.at.z : o.z,
      k.pitch + Math.sin(k.step) * 0.09 * run,
      o.face,
      0,
      size,
    );
    zoo.write(s.body, mat);
    LEGS.forEach(([x, z, f], i) => {
      const beat = run > 0.5 ? (i < 2 ? 0 : 2.4) + (i % 2) * 0.5 : f;
      put(
        s.legs[i],
        x * (s.wide || 1),
        -0.16 * (s.wide ? 0.6 : 1),
        z * (s.wide || 1),
        Math.sin(k.step + beat) * (0.42 * go + 0.3 * run) + (s.lie || 0) * (i < 2 ? 1.45 : -1.45),
      );
    });
    return k;
  }
  let shown = -1;
  return (dt, time, p, all) => {
    const dark = U.uNight.value,
      calm = wild.pack.mode === 'rest' || wild.pack.mode === 'home';
    const close = (o) => all || (Math.abs(o.x - p.x) < 40 && Math.abs(o.z - p.z) < 40);
    slots.forEach((s, i) => {
      const o = wild.deer[i];
      if (!o || !close(o)) {
        if (!s.off) gone(s);
        s.off = true;
        return;
      }
      s.off = false;
      const calf = isCalf(o),
        size = calf ? 0.56 + clamp(o.age / 2, 0, 1) * 0.24 : 0.98 + ((i * 7) % 5) * 0.025,
        w = ways.get(o) || {},
        dx = p.x - o.x,
        dz = p.z - o.z,
        him = Math.hypot(dx, dz),
        // It stops eating and watches him when he comes by.
        watch = !o.ridden && him < 7 && him > 0.5 && (Math.hypot(p.vx || 0, p.vz || 0) > 0.6 || him < 3) ? 1 : 0,
        sleepy = dark > 0.6 && calm && !o.ridden && !watch && o.v < 0.1 && i % 4 !== 0 ? 1 : 0,
        rel = Math.atan2(dx, dz) - o.face;
      w.lie = (w.lie || 0) + (sleepy - (w.lie || 0)) * (1 - Math.exp(-dt * 1.6));
      w.watch = (w.watch || 0) + (watch - (w.watch || 0)) * (1 - Math.exp(-dt * 5));
      s.lie = w.lie;
      const k = pose(o, s, dt, time, 0.74 - 0.4 * w.lie, size, o.eating && !watch && !sleepy ? 1 : 0),
        nod = k.head * (1.42 + Math.sin(time * 1.7 + o.phase) * 0.06) + Math.sin(time * 0.6 + o.phase) * 0.05 * (1 - k.head),
        look =
          Math.sin(time * 0.23 + o.phase * 2) * 0.35 * (1 - k.head) * (1 - w.watch) +
          clamp(Math.atan2(Math.sin(rel), Math.cos(rel)), -1.1, 1.1) * w.watch;
      put(calf ? s.young : s.head, 0, 0.12, 0.44, nod, look);
      zoo.write(calf ? s.head : s.young, HIDE);
      if (o.trust >= 2) zoo.write(s.scarf, at);
      else zoo.write(s.scarf, HIDE);
    });
    pack.forEach((s, i) => {
      const o = wild.wolves[i];
      if (!o || !close(o)) {
        if (!s.off) gone(s);
        s.off = true;
        return;
      }
      s.off = false;
      s.wide = 0.66;
      const asleep = wild.pack.mode === 'rest' && o.v < 0.1,
        k = pose(o, s, dt, time, asleep ? 0.24 : 0.52, 1.24, asleep ? 1 : 0);
      put(s.head, 0, 0.13, 0.4, k.head * 0.7 + (wild.pack.mode === 'stalk' ? 0.25 : 0), Math.sin(time * 0.3 + i * 2) * 0.2 * (1 - k.head));
    });
    if (shown !== wild.wool.length || all) {
      shown = wild.wool.length;
      wool.forEach((q, i) => {
        const o = wild.wool[i];
        zoo.write(q, o ? place(mat, o.x, height(o.x, o.z), o.z, 0, i, 0, 1.45) : HIDE);
      });
    }
    flush(zoo);
  };
}

// ---- Snow: few, soft, slow flakes that belong to the world, so they slide past as he walks ----
function snow(scene) {
  const N = 260,
    g = new THREE.InstancedBufferGeometry(),
    seed = new Float32Array(N * 4),
    much = { value: 0.3 };
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const mesh = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: { ...U, uMuch: much },
      transparent: true,
      depthWrite: false,
      vertexShader: `${COMMON} attribute vec4 seed; uniform float uMuch; void main(){
        vec2 drift = vec2(uTime * .5 + sin(uTime * .5 + seed.w * 40.) * .7, uTime * .16 + cos(uTime * .4 + seed.z * 40.) * .4);
        vec2 at = (fract(seed.xy + (drift - uPlayer.xz) / 40.) - .5) * 40. + uPlayer.xz; float y = uPlayer.y - 6. + 19. * fract(seed.z - uTime * (.045 + seed.w * .03));
        vec3 p = vec3(at.x, y, at.y) + (uRight * position.x + uUp * position.y) * (seed.w > .7 ? 3. : 2.) / uPpu;
        gl_Position = fract(seed.w * 7.) < uMuch ? projectionMatrix * viewMatrix * vec4(p, 1.) : vec4(2., 2., 2., 1.); }`,
      fragmentShader: `${COMMON} void main(){ gl_FragColor = vec4(mix(vec3(1.), vec3(.56, .68, .92), uNight), .85); }`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  scene.add(mesh);
  return (heavy, hidden) => {
    mesh.visible = !hidden;
    much.value = 0.3 + heavy * 0.7;
  };
}
export function buildTaiga(scene) {
  if (!COLD) return null;
  const grow = fields(scene),
    move = herd(scene),
    fall = snow(scene);
  move(0, 0, { x: 0, z: 0 }, true);
  // rider: where he is drawn, so the one he rides is drawn exactly under him
  const update = (dt, time, p, sheets, hidden, rider) => {
    if (p.mount) p.mount.at = rider;
    grow();
    move(Math.min(dt, 0.1), time, p);
    fall(sheets, hidden);
  };
  return update;
}
