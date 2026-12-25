// Draws Blossom Isle's water: wooden flumes on posts, gates, stone-edged pools, fish, falling petals, and the flowering that follows the water.
import * as THREE from 'three';
import { material, col, U } from './look.js';
import { Shape, ball, tube, tones, M } from './life.js';
import { box } from './itemlook.js';
import { MOUNTAIN, POOLS, height, noise, rng, waterAt } from './world.js';
import { WET, RUNS, STEP, HILL } from './flume.js';

const TAU = Math.PI * 2,
  WOOD = tones('#4a2c26', '#7c4e38', '#ac7850', '#d8aa78'),
  ROCK = tones('#5c5a68', '#8e8a94', '#bcb4b6', '#ece4de'),
  R = 0.72; // how wide a flume is, from the middle
const plank =
  (k = 0) =>
  (l, n, p) =>
    WOOD(0.42 + k + n.y * 0.28 + n.z * 0.14 - n.x * 0.06 + (noise(p.x * 2.4 + p.y * 3, p.z * 2.4) - 0.5) * 0.2);
// The way across a flume at each point of it.
const sides = (pts) =>
  pts.map((q, i) => {
    const a = pts[Math.max(0, i - 1)],
      b = pts[Math.min(pts.length - 1, i + 1)],
      d = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return [-(b.z - a.z) / d, (b.x - a.x) / d];
  });
// A half pipe of long boards, from point i0 to point i1.
function trough(s, u, i0, i1) {
  const across = sides(u.pts),
    N = 8,
    pos = [],
    nor = [],
    idx = [];
  for (const [r, out] of [
    [R, -1],
    [R + 0.11, 1],
  ]) {
    const base = pos.length / 3;
    for (let i = i0; i <= i1; i++) {
      const q = u.pts[i],
        [ax, az] = across[i];
      for (let k = 0; k <= N; k++) {
        const a = Math.PI * (1.04 + (k / N) * 0.92),
          c = Math.cos(a),
          d = Math.sin(a);
        pos.push(q.x + ax * c * r, q.y + 0.42 + d * r * 0.68, q.z + az * c * r);
        nor.push(ax * c * out, d * out, az * c * out);
      }
    }
    for (let i = 0; i < i1 - i0; i++)
      for (let k = 0; k < N; k++) {
        const a = base + i * (N + 1) + k,
          b = a + N + 1;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
  }
  let v = 0;
  const each = (N + 1) * (i1 - i0 + 1);
  s.add({ pos, nor, idx }, M(0, 0, 0), (l, n, p) => {
    const k = (v % each) % (N + 1),
      inner = v < each;
    v++;
    return WOOD(0.36 + n.y * 0.22 + n.z * 0.12 + (k % 2) * 0.13 + (inner ? 0.06 : 0) + (noise(p.x * 1.6, p.z * 1.6 + k * 3) - 0.5) * 0.2);
  });
  for (const e of [-1, 1]) {
    const rail = [];
    for (let i = i0; i <= i1; i++)
      rail.push([u.pts[i].x + across[i][0] * e * (R + 0.05), u.pts[i].y + 0.42, u.pts[i].z + across[i][1] * e * (R + 0.05)]);
    if (rail.length > 1) s.add(tube(rail, Array(rail.length).fill(0.075), 6, 0), M(0, 0, 0), plank(0.14));
  }
  for (let i = i0 + 2; i <= i1; i += 5) {
    const q = u.pts[i],
      [ax, az] = across[i],
      y = height(q.x, q.z),
      turn = Math.atan2(-az, ax);
    s.add(box(R * 2 + 0.5, 0.12, 0.2), M(q.x, q.y - 0.16, q.z, 0, turn), plank(0.04));
    if (q.y - y > 0.45)
      for (const e of [-1, 1]) {
        const x = q.x + ax * e * (R + 0.02),
          z = q.z + az * e * (R + 0.02),
          g = height(x, z);
        if (q.y + 0.3 > g)
          s.add(
            tube(
              [
                [x + ax * e * 0.14, g - 0.15, z + az * e * 0.14],
                [x, q.y + 0.34, z],
              ],
              [0.1, 0.085],
              7,
            ),
            M(0, 0, 0),
            plank(),
          );
      }
  }
}
// Running water. run: how far along, in steps. The pattern slides downhill, on a grid of its own, so it does not shimmer.
const running = (still) =>
  material(
    { emissive: col('#1c5a68'), emissiveIntensity: 0.2 },
    {
      smooth: true,
      vertexHead: 'attribute vec2 run; varying vec2 vRun;',
      vertex: 'vRun = run;',
      head: 'varying vec2 vRun;',
      colour: still
        ? `vec2 q = floor(vW.xz * 16.) / 16.; float n = vn(q * 1.3 + vec2(uTime * .22, -uTime * .16)), m = vn(q * 2.7 - uTime * .2), e = length(vRun);
           vec3 c = mix(vec3(.12, .45, .52), vec3(.36, .76, .74), step(.45, n * .7 + m * .3)); c = mix(c, vec3(.09, .36, .46), step(e, .62) * step(n, .5)); c = mix(c, vec3(.9, 1., .97), step(abs(n - .5), .018) * step(.42, m) + step(.93 + n * .05, e) * .8); diffuseColor.rgb = c;`
        : `vec2 q = floor(vRun * vec2(7., 9.)) / vec2(7., 9.); float t = uTime * 6.5, n = vn(vec2(q.x * .9 - t * .9, q.y * 3.4)), m = vn(vec2(q.x * 2.2 - t * 1.5, q.y * 6. + 9.));
           vec3 c = mix(vec3(.16, .54, .6), vec3(.44, .84, .82), step(.48, n)); c = mix(c, vec3(.94, 1., .98), step(.7, n * .55 + m * .45) + step(.4, abs(q.y)) * step(.5, m)); diffuseColor.rgb = c;`,
    },
  );
export function buildFlow(scene, bits) {
  if (!WET) return null;
  const s = new Shape(),
    mat = material({ vertexColors: true }, { smooth: true }),
    r = rng(17),
    mesh = (g, m = mat) => {
      const o = new THREE.Mesh(g, m);
      o.castShadow = o.receiveShadow = true;
      scene.add(o);
      return o;
    },
    flowing = running(false),
    still = running(true);
  // Pools: a ring of stones, open where the water comes in and goes out.
  const pools = POOLS.map((q, i) => {
    const gaps = RUNS.flatMap((u) => (u.from === i ? [u.pts[0]] : u.to === i ? [u.pts[u.pts.length - 1]] : [])),
      n = Math.round(q.r * 9);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU,
        e = r(),
        x = q.x + Math.cos(a) * (q.r + 0.12),
        z = q.z + Math.sin(a) * (q.r + 0.12);
      if (
        gaps.some(
          (g) =>
            Math.abs(Math.atan2(Math.sin(a - Math.atan2(g.z - q.z, g.x - q.x)), Math.cos(a - Math.atan2(g.z - q.z, g.x - q.x)))) * q.r <
            0.85,
        )
      )
        continue;
      s.add(ball(8, 6), M(x, height(x, z) + 0.08 + e * 0.05, z, 0, e * 6, 0, 0.32 + e * 0.1, 0.2 + e * 0.09, 0.27), (l, m) =>
        ROCK(0.38 + m.y * 0.34 + m.z * 0.16 + e * 0.14),
      );
    }
    const g = new THREE.CircleGeometry(1, 30);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    g.setAttribute('run', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, k) => [p.getX(k), p.getZ(k)]).flat(), 2));
    const w = mesh(g, still);
    w.castShadow = false;
    w.position.set(q.x, q.y, q.z);
    w.scale.set(q.r + 0.05, 1, q.r + 0.05);
    return w;
  });
  // Flumes. A broken one has a gap, and its boards lie on the ground.
  const flumes = RUNS.map((u) => {
    const last = u.pts.length - 1,
      a = Math.round(last * 0.38),
      b = Math.round(last * 0.62);
    let patch = null,
      fallen = null;
    if (u.mend) {
      trough(s, u, 0, a);
      trough(s, u, b, last);
      const t = new Shape();
      trough(t, u, a, b);
      patch = mesh(t.geometry());
      const f = new Shape();
      for (let k = 0; k < 7; k++) {
        const q = u.pts[a + Math.floor(((b - a) * k) / 7)],
          x = q.x + (r() - 0.5) * 1.6,
          z = q.z + (r() - 0.5) * 1.6;
        f.add(box(0.2, 0.07, 1.1 + r() * 0.5), M(x, height(x, z) + 0.06, z, (r() - 0.5) * 0.3, r() * 6, (r() - 0.5) * 0.3), plank(0.05));
      }
      fallen = mesh(f.geometry());
    } else trough(s, u, 0, last);
    // The water in it
    const across = sides(u.pts),
      pos = [],
      nor = [],
      run = [],
      idx = [];
    u.pts.forEach((q, i) => {
      for (let k = 0; k <= 4; k++) {
        const e = (k / 4) * 2 - 1;
        pos.push(q.x + across[i][0] * e * 0.52, q.y + 0.1 + e * e * 0.05, q.z + across[i][1] * e * 0.52);
        nor.push(0, 1, 0);
        run.push(i * STEP, e * 0.5);
        if (i < last && k < 4) {
          const c = i * 5 + k;
          idx.push(c, c + 1, c + 5, c + 1, c + 6, c + 5);
        }
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('run', new THREE.Float32BufferAttribute(run, 2));
    g.setIndex(idx);
    const water = mesh(g, flowing);
    water.material.side = THREE.DoubleSide;
    water.castShadow = false;
    // Its gate: a board between two posts, which slides up when it is opened.
    const q = u.pts[0],
      q1 = u.pts[1],
      turn = Math.atan2(q1.x - q.x, q1.z - q.z),
      at = M(q.x, q.y, q.z, 0, turn),
      on = (...v) => at.clone().multiply(M(...v)),
      RED = tones('#7a2430', '#c0443c', '#ec8058');
    for (const e of [-1, 1])
      s.add(
        tube(
          [
            [e * 0.92, -0.6, 0],
            [e * 0.92, 1.5, 0],
          ],
          [0.12, 0.1],
          8,
        ),
        at,
        plank(0.1),
      ).add(ball(8, 6), on(e * 0.92, 1.56, 0, 0, 0, 0, 0.15), (l, n) => RED(0.4 + n.y * 0.4));
    s.add(box(2.1, 0.14, 0.16), on(0, 1.36, 0), plank(0.2));
    const b2 = new Shape();
    b2.add(box(1.5, 0.78, 0.09), M(0, 0, 0), (l, n) => RED(0.42 + n.y * 0.2 + n.z * 0.12 + (Math.floor(l.x * 5 + 9) % 2) * 0.12));
    b2.add(
      tube(
        [
          [0, 0.38, 0],
          [0, 0.95, 0],
        ],
        [0.05, 0.05],
        6,
      ),
      M(0, 0, 0),
      plank(0.2),
    ).add(
      tube(
        [
          [-0.2, 0.95, 0],
          [0.2, 0.95, 0],
        ],
        [0.055, 0.055],
        6,
      ),
      M(0, 0, 0),
      plank(0.3),
    );
    const board = mesh(b2.geometry());
    board.rotation.y = turn;
    board.position.set(q.x, q.y, q.z);
    return { u, water, patch, fallen, board, up: u.open ? 1 : 0, y: q.y };
  });
  mesh(s.geometry());
  // Koi, three or four to a pool.
  const fish = [],
    COATS = [
      ['#f8f4ec', '#f07838', '#ffd0a0'],
      ['#f0883c', '#fbb45c', '#fff0d0'],
      ['#f4f0ea', '#e8ecf0', '#ffffff'],
    ];
  POOLS.forEach((q, i) => {
    for (let k = 0; k < (i === 6 ? 7 : 3); k++) {
      const t = tones(...COATS[(i + k) % 3]),
        f = new Shape();
      f.add(ball(9, 7), M(0, 0, 0, 0, 0, 0, 0.09, 0.07, 0.23), (l, n) =>
        t(0.35 + (noise(l.x * 9 + k * 5, l.z * 4 + i) > 0.5 ? 0.35 : 0) + n.y * 0.2),
      );
      f.add(ball(6, 4), M(0, 0, -0.27, 0, 0, 0, 0.11, 0.02, 0.09), (l, n) => t(0.9));
      const m = mesh(f.geometry());
      m.castShadow = false;
      fish.push({ m, q, a: r() * TAU, d: 0.35 + r() * 0.4, v: (r() < 0.5 ? -1 : 1) * (0.3 + r() * 0.25), k: r() * 9 });
    }
  });
  let petal = 0,
    spray = 0,
    steam = 0;
  const pink = { hues: ['#ffd0dc', '#ffffff', '#f8a6b4'], out: 0.55, up: -0.55, pull: 0.1, life: 5.5, size: 3 };
  return (dt, time, p) => {
    POOLS.forEach((q, i) => {
      U.uPools.value[i].set(q.x, q.z, q.bloom, 0);
      pools[i].visible = q.fill > 0.02;
      pools[i].position.y = q.fill > 0.02 ? waterAt(q.x, q.z) + 0.02 : q.y;
    });
    for (const f of flumes) {
      const { u } = f;
      f.up += ((u.open ? 1 : 0) - f.up) * (1 - Math.exp(-dt * 5));
      f.board.position.y = f.y + 0.32 + f.up * 0.92;
      f.water.visible = u.front > 0;
      f.water.geometry.setDrawRange(0, Math.floor((u.pts.length - 1) * u.front) * 24);
      if (f.patch) {
        f.patch.visible = u.open;
        f.fallen.visible = !u.open;
      }
      // Foam where the water has got to, and where it falls into the pool.
      const tip = u.pts[Math.min(u.pts.length - 1, Math.floor((u.pts.length - 1) * u.front))];
      if (u.front > 0 && Math.hypot(tip.x - p.x, tip.z - p.z) < 26 && Math.random() < dt * (u.front < 1 ? 60 : 14))
        bits.add(tip.x + (Math.random() - 0.5) * 0.9, tip.y + 0.15, tip.z + (Math.random() - 0.5) * 0.9, {
          hues: ['#f3fffb', '#b9ecea', '#7ed0c8'],
          out: 0.9,
          up: u.front < 1 ? 2.6 : 1.4,
          pull: 9,
          life: 0.5,
          size: 3,
        });
    }
    for (const f of fish) {
      f.m.visible = f.q.fill > 0.6 && Math.hypot(f.q.x - p.x, f.q.z - p.z) < 30;
      if (!f.m.visible) continue;
      // They dart to the far side when he steps in.
      const shy = Math.hypot(f.q.x - p.x, f.q.z - p.z) < f.q.r + 0.4 ? 3.4 : 1;
      f.a += f.v * shy * dt;
      const d = f.q.r * (f.d + Math.sin(time * 0.4 + f.k) * 0.1);
      f.m.position.set(f.q.x + Math.cos(f.a) * d, waterAt(f.q.x, f.q.z) + 0.035, f.q.z + Math.sin(f.a) * d);
      f.m.rotation.y = -f.a + (f.v > 0 ? 0 : Math.PI) + Math.sin(time * 5 * shy + f.k) * 0.16;
    }
    // Petals, only where the trees are in flower.
    if ((petal += dt * 15) > 1) {
      petal = 0;
      const x = p.x + (Math.random() - 0.5) * 34,
        z = p.z + (Math.random() - 0.5) * 34;
      if (inFlower(x, z)) bits.add(x, height(x, z) + 3 + Math.random() * 3, z, pink);
    }
    if ((steam += dt * 2.4) > 1) {
      steam = 0;
      const q = POOLS.find((o) => o.fill >= 1 && Math.hypot(o.x - p.x, o.z - p.z) < 14);
      if (q) {
        const a = Math.random() * TAU,
          d = Math.random() * q.r;
        bits.add(q.x + Math.cos(a) * d, q.y + 0.15, q.z + Math.sin(a) * d, {
          hues: ['#ffffff', '#e8f4f2'],
          out: 0.1,
          up: 0.6,
          pull: -0.1,
          life: 2.2,
          size: 3,
        });
      }
    }
    // Spray from under him as he rides
    if (p.mode === 'chute' && (spray += dt * (14 + p.chute.v * 3)) > 1) {
      spray = 0;
      for (const e of [-1, 1])
        bits.add(p.x + Math.cos(p.face) * e * 0.4, p.y + 0.15, p.z - Math.sin(p.face) * e * 0.4, {
          hues: ['#f3fffb', '#b9ecea'],
          out: 1.1,
          up: 2.2,
          pull: 9,
          life: 0.45,
          size: 3,
        });
    }
  };
}
export const inFlower = (x, z) =>
  Math.hypot(x - MOUNTAIN.x, z - MOUNTAIN.z) > HILL || POOLS.some((q) => Math.hypot(q.x - x, q.z - z) < q.bloom);
