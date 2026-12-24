// Draws one level of the mine: smooth rock walls, ore in them, ladders and light. It is a scene of its own; the island waits meanwhile.
import * as THREE from 'three';
import { mineMaterial, material, col } from './look.js';
import { Shape, ball, tube, crystal, M, tones } from './life.js';
import { N, C, WALL, FULL, EDGE, ORES, WARN, BEAT, stuff } from './mine.js';
import { rng, noise, smooth } from './world.js';

const TAU = Math.PI * 2,
  R = 3,
  G = N * R; // R: ground points per cell
// The rock changes as you go down: pale limestone, wet green stone, violet, then ember red.
const BANDS = [
  ['#f6e2c8', '#ffcf94'],
  ['#b9e6d8', '#ffe0a8'],
  ['#cdbcf0', '#d8d0ff'],
  ['#f0b8a0', '#ffc890'],
];
const ORE = {
  2: tones('#14121c', '#2b2836', '#6a6880'),
  3: tones('#2f7f6c', '#e08a4c', '#ffc98a'),
  4: tones('#5a3a32', '#a8604a', '#e8b8a0'),
  5: tones('#7a4fc0', '#c79aff', '#ffffff'),
  6: tones('#1f9c8c', '#7deccb', '#ffffff'),
};

// What each ore's own light and glints look like.
const GLOW = {
  2: ['#5a5f8a', 0.5, ['#ffffff', '#b9c4ff']],
  3: ['#ff8a3a', 0.62, ['#fff0c0', '#ffb060']],
  4: ['#e0705a', 0.62, ['#ffe0d0', '#ff9a80']],
  5: ['#b070ff', 0.7, ['#ffffff', '#dcb8ff']],
  6: ['#5fd8c0', 0.95, ['#e0fff0', '#7deccb']],
};
export function buildMine() {
  const scene = new THREE.Scene(),
    sky = new THREE.HemisphereLight('#a8b4e0', '#7a6a7c', 1.75),
    lamp = new THREE.PointLight('#ffd9a0', 6, 9.5, 0.75),
    fill = new THREE.DirectionalLight('#7f8fd0', 0.5);
  fill.position.set(1, 1.4, 0.6);
  scene.background = new THREE.Color('#0b0d18');
  scene.add(sky, lamp, fill, fill.target);
  const rock = mineMaterial(),
    still = material({ vertexColors: true }, { plain: true }),
    veins = {};
  for (const k in GLOW) {
    const look = material({ vertexColors: true, emissive: col(GLOW[k][0]), emissiveIntensity: GLOW[k][1] }, { plain: true });
    veins[k] = new THREE.Mesh(new THREE.BufferGeometry(), look);
  }
  const wall = new THREE.Mesh(new THREE.BufferGeometry(), rock),
    fungi = new THREE.Mesh(new THREE.BufferGeometry(), veins[6].material),
    props = new THREE.Mesh(new THREE.BufferGeometry(), still);
  for (const m of [wall, props, fungi, ...Object.values(veins)]) {
    m.frustumCulled = false;
    scene.add(m);
  }
  const pools = Array.from({ length: 5 }, () => {
      const l = new THREE.PointLight('#5fe0d0', 0, 5.5, 1.3);
      scene.add(l);
      return l;
    }),
    exits = [0, 1].map((k) => {
      const l = new THREE.PointLight(k ? '#8fb0ff' : '#fff0c0', k ? 1.6 : 3.2, k ? 5 : 7, 0.9);
      scene.add(l);
      return l;
    });
  // Dangers: rocks on their way down with a shadow that grows, rotten planks, and vents.
  const STONE_ = tones('#4a4a5a', '#8d8f98', '#c4c2b6'),
    rockShape = new Shape()
      .add(ball(8, 6), M(0, 0.3, 0, 0.3, 0.4, 0, 0.42, 0.34, 0.38), (l, n) => STONE_(0.35 + n.y * 0.45))
      .add(ball(6, 5), M(0.3, 0.16, 0.15, 0, 0, 0, 0.2, 0.17, 0.2), (l, n) => STONE_(0.3 + n.y * 0.45))
      .geometry(),
    tumble = Array.from({ length: 3 }, () => {
      const m = new THREE.Mesh(rockShape, still),
        s = new THREE.Mesh(
          new THREE.CircleGeometry(0.75, 16).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({ color: '#07070c', transparent: true, opacity: 0, depthWrite: false }),
        );
      m.visible = s.visible = false;
      scene.add(m, s);
      return { m, s };
    });
  let L = null,
    version = -1,
    picked = -1,
    spots = [],
    seen = [];
  const mark = new THREE.PointLight('#fff3cf', 0, 3.4, 0.8);
  scene.add(mark);
  const swapIn = (mesh, g) => {
    mesh.geometry.dispose();
    mesh.geometry = g;
  };
  function carve() {
    const pos = new Float32Array((G + 1) * (G + 1) * 3),
      idx = [],
      h = (x, z) => {
        const s = stuff(L, x, z);
        return WALL * smooth(0.4, 0.62, s) * (0.9 + noise(x * 0.8, z * 0.8 + 9) * 0.22) + noise(x * 1.4, z * 1.4) * 0.05;
      };
    for (let j = 0, k = 0; j <= G; j++)
      for (let i = 0; i <= G; i++, k += 3) {
        const x = (i / R) * C,
          z = (j / R) * C;
        pos[k] = x;
        pos[k + 1] = h(x, z);
        pos[k + 2] = z;
        if (i && j) {
          const a = (j - 1) * (G + 1) + i - 1,
            b = a + 1,
            c = a + G + 1,
            d = c + 1;
          if ((i + j) % 2) idx.push(a, c, b, b, c, d);
          else idx.push(a, c, d, a, d, b);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    swapIn(wall, g);
    // Ore shows as lumps on every side you could reach it from, and on top so you can spot it over a wall.
    const all = {};
    for (const k in GLOW) all[k] = new Shape();
    spots = [];
    seen = [];
    for (let j = 1; j < N - 1; j++)
      for (let i = 1; i < N - 1; i++) {
        const kind = L.cell[j * N + i];
        if (kind < 2 || kind === EDGE) continue;
        const r = rng(j * N + i + L.depth * 5000),
          T = ORE[kind],
          paint = (l, n) => T(0.3 + n.y * 0.35 + r() * 0.12),
          out = all[kind],
          x = (i + 0.5) * C,
          z = (j + 0.5) * C,
          open = [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ].filter(([u, v]) => !L.cell[(j + v) * N + i + u]);
        const lump = (X, Y, Z, s, tilt = 0, way = 0) =>
          kind === 5 || kind === 6
            ? out.add(crystal(s * 1.9, s * 0.5, s * 0.5), M(X, Y - s * 0.3, Z, Math.cos(way) * tilt, r() * 6, -Math.sin(way) * tilt), paint)
            : out.add(ball(6, 5), M(X, Y, Z, r() * 3, r() * 3, 0, s, s * 0.85, s * 0.95), paint);
        if (open.length) seen.push({ x: x + open[0][0] * 0.7, z: z + open[0][1] * 0.7, kind });
        if (open.length || r() < 0.25)
          for (let k = 0; k < 5; k++)
            lump(x + (r() - 0.5) * 1, WALL * 1.02, z + (r() - 0.5) * 1, 0.19 + r() * 0.12, (r() - 0.5) * 0.7, r() * 6);
        for (const [u, v] of open)
          for (let k = 0; k < 8; k++) {
            const along = (r() - 0.5) * 1.2,
              y = 0.22 + r() * 1.35,
              lean = 0.76 - y * 0.05;
            lump(
              x + u * C * lean * 0.72 + (u ? 0 : along),
              y,
              z + v * C * lean * 0.72 + (v ? 0 : along),
              0.19 + r() * 0.13,
              1.1,
              Math.atan2(v, -u) + Math.PI / 2,
            );
          }
        if (kind === 6 && open.length) spots.push([x + open[0][0], z + open[0][1]]);
      }
    for (const k in GLOW) {
      const g = all[k].idx.length ? all[k].geometry() : new THREE.BufferGeometry();
      swapIn(veins[k], g);
      veins[k].visible = !!all[k].idx.length;
    }
    version = L.version;
  }
  function furnish() {
    // ladders and loose stones
    const s = new Shape(),
      W = tones('#6b4526', '#a9774a', '#dcb070'),
      wood = (l, n) => W(0.45 + n.y * 0.4),
      r = rng(L.seed + L.depth),
      BLACK = col('#05060c'),
      STONE = tones('#4a4a5a', '#8d8f98', '#c4c2b6');
    const ladderAt = (x, z, from, to, lean) => {
      const m = M(x, 0, z, 0, 0.785, 0);
      for (const e of [-1, 1])
        s.add(
          tube(
            [
              [e * 0.27, from, 0],
              [e * 0.27, to, -lean],
            ],
            [0.062, 0.058],
            6,
          ),
          m,
          wood,
        );
      for (let y = from + 0.2; y < to; y += 0.36)
        s.add(
          tube(
            [
              [-0.3, y, (-lean * (y - from)) / (to - from)],
              [0.3, y, (-lean * (y - from)) / (to - from)],
            ],
            [0.045, 0.045],
            5,
          ),
          m,
          wood,
        );
    }; // turned to face the usual view
    ladderAt(L.up.x, L.up.z, 0, 3.6, 0.35);
    s.add(ball(18, 4), M(L.down.x, 0.03, L.down.z, 0, 0, 0, 0.72, 0.03, 0.72), BLACK);
    for (let k = 0; k < 11; k++) {
      const a = (k / 11) * TAU;
      s.add(ball(7, 5), M(L.down.x + Math.cos(a) * 0.82, 0.07, L.down.z + Math.sin(a) * 0.82, 0, a, 0, 0.2, 0.13, 0.16), (l, n) =>
        STONE(0.4 + n.y * 0.5),
      );
    }
    ladderAt(L.down.x, L.down.z + 0.3, -0.1, 0.95, 0.12);
    for (const o of L.planks) {
      const D = tones('#2a1a14', '#4a3226', '#6e4e38'),
        at = M(o.x, 0.04, o.z, 0, o.turn);
      s.add(ball(14, 4), M(o.x, 0.015, o.z, 0, 0, 0, 0.78, 0.02, 0.78), BLACK);
      for (let k = -2; k <= 2; k++)
        s.add(
          tube(
            [
              [-0.72 + Math.abs(k) * 0.08, 0.03, k * 0.27],
              [0.72 - Math.abs(k) * 0.08, 0.03 + (k % 2) * 0.03, k * 0.27 + 0.04],
            ],
            [0.12, 0.11],
            4,
            0,
          ),
          at,
          (l, n) => D(0.4 + n.y * 0.35 + (k % 2) * 0.12),
        );
    }
    for (const o of L.vents) {
      s.add(ball(12, 4), M(o.x, 0.02, o.z, 0, 0, 0, 0.36, 0.03, 0.36), col('#1a0a08'));
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU;
        s.add(ball(6, 5), M(o.x + Math.cos(a) * 0.46, 0.06, o.z + Math.sin(a) * 0.46, 0, a, 0, 0.17, 0.13, 0.14), (l, n) =>
          tones('#6a2a1c', '#b85a34', '#ffb070')(0.35 + n.y * 0.45),
        );
      }
    }
    let left = 18;
    for (let k = 0; k < 700 && left; k++) {
      const x = r() * FULL,
        z = r() * FULL,
        d = stuff(L, x, z);
      if (d < 0.12 || d > 0.34 || Math.hypot(x - L.up.x, z - L.up.z) < 1.6 || Math.hypot(x - L.down.x, z - L.down.z) < 1.6) continue;
      left--;
      for (let n = 0; n < 3; n++) {
        const a = r() * TAU,
          e = r() * 0.2;
        s.add(
          ball(6, 5),
          M(x + Math.cos(a) * e, 0.05, z + Math.sin(a) * e, 0, r() * 3, 0, 0.07 + r() * 0.07, 0.06, 0.07 + r() * 0.05),
          (l, n) => STONE(0.25 + n.y * 0.4),
        );
      }
    }
    swapIn(props, s.geometry());
    grow();
  }
  // Glow mushrooms: picked ones leave a gap.
  function grow() {
    const s = new Shape(),
      CAP = tones('#2f9c9c', '#7deccb', '#e0fff0'),
      r = rng(L.seed + 3);
    for (const q of L.shrooms)
      if (!q.gone)
        for (let n = 0; n < 4; n++) {
          const a = n * 2.1 + r(),
            e = n ? 0.2 : 0,
            t = n ? 0.16 + r() * 0.1 : 0.34,
            X = q.x + Math.cos(a) * e,
            Z = q.z + Math.sin(a) * e,
            w = n ? 0.1 : 0.18;
          s.add(
            tube(
              [
                [X, 0, Z],
                [X, t, Z],
              ],
              [0.045, 0.035],
              5,
            ),
            M(),
            col('#e8e0d0'),
          ).add(ball(9, 6), M(X, t, Z, 0, 0, 0, w, w * 0.62, w), (l, n) => CAP(0.35 + n.y * 0.4));
        }
    if (s.idx.length) swapIn(fungi, s.geometry());
    fungi.visible = !!s.idx.length;
    picked = L.picked;
  }
  return {
    scene,
    lamp,
    get level() {
      return L;
    },
    show(level) {
      L = level;
      carve();
      furnish();
      const [tint, warm] = BANDS[Math.min(BANDS.length - 1, Math.floor((L.depth - 1) / 5))];
      rock.userData.uniforms.uTint.value.set(tint);
      lamp.color.set(warm);
      exits[0].position.set(L.up.x, 2.6, L.up.z);
      exits[1].position.set(L.down.x, 0.8, L.down.z);
    },
    update(dt, time, p, view, light, bits, aim) {
      // aim: the bit of rock he would dig, { x, z }, or null
      tumble.forEach(({ m, s }, i) => {
        const o = L.rocks[i];
        m.visible = !!o && o.t > WARN - 0.28;
        s.visible = !!o && o.t < WARN;
        if (!o) return;
        s.position.set(o.x, 0.07, o.z);
        s.material.opacity = 0.2 + Math.min(1, o.t / WARN) * 0.45;
        s.scale.setScalar(0.4 + Math.min(1, o.t / WARN) * 0.7);
        const down = Math.min(1, (o.t - WARN + 0.28) / 0.28);
        m.position.set(o.x, (1 - down * down) * 6, o.z);
        m.rotation.y = o.turn;
        m.scale.setScalar(o.t > 2.2 ? Math.max(0.01, (2.6 - o.t) / 0.4) : 1);
        if (o.t < WARN && Math.random() < dt * 26)
          bits.add(o.x + (Math.random() - 0.5), 2.4 + Math.random(), o.z + (Math.random() - 0.5), {
            hues: ['#8d8f98', '#c4c2b6'],
            out: 0.1,
            up: -1.5,
            pull: 5,
            life: 0.7,
            size: 2.8,
          });
        if (o.t >= WARN && !o.hit) {
          o.hit = true;
          bits.spray(18, o.x, 0.3, o.z, {
            hues: ['#5f6470', '#8d8f98', '#b7b09a'],
            out: 2.4,
            up: 2.6,
            pull: 9,
            life: 0.6,
            size: 3.2,
            wide: 0.5,
          });
        }
      });
      {
        const beat = L.time % BEAT;
        for (const o of L.vents)
          if (Math.hypot(o.x - p.x, o.z - p.z) < 14) {
            if (beat < WARN && Math.random() < dt * 12)
              bits.add(o.x, 0.2, o.z, { hues: ['#d8d0c8'], out: 0.15, up: 0.9, pull: 0, life: 0.6, size: 2.6 });
            if (beat > WARN && beat < WARN + 1.2)
              for (let k = 0; k < 2; k++)
                if (Math.random() < dt * 60)
                  bits.add(o.x + (Math.random() - 0.5) * 0.4, 0.2, o.z + (Math.random() - 0.5) * 0.4, {
                    hues: ['#ffffff', '#e8e4dc', '#c8c0b8'],
                    out: 0.5,
                    up: 4.2,
                    pull: 1.5,
                    life: 0.7,
                    size: 5,
                  });
          }
      }
      if (L.version !== version) carve();
      if (L.picked !== picked) grow();
      // Ore winks at you: the nearer, the more often.
      for (const o of seen) {
        const d = Math.hypot(o.x - p.x, o.z - p.z);
        if (d < 13 && Math.random() < dt * (d < 6 ? 1.5 : 0.7))
          bits.add(o.x + (Math.random() - 0.5) * 0.9, 0.5 + Math.random() * 1.4, o.z + (Math.random() - 0.5) * 0.9, {
            hues: GLOW[o.kind][2],
            out: 0.05,
            up: 0.35,
            pull: 0,
            life: 0.6,
            size: 3.6,
          });
      }
      const throb = 0.8 + 0.2 * Math.sin(time * 2.6);
      for (const k in GLOW) veins[k].material.emissiveIntensity = GLOW[k][1] * throb;
      mark.intensity += ((aim ? 1.5 + Math.sin(time * 6) * 0.4 : 0) - mark.intensity) * (1 - Math.exp(-dt * 12));
      if (aim) mark.position.set((aim.x + p.x) / 2, 1.5, (aim.z + p.z) / 2);
      const flick = Math.sin(time * 9.1) * 0.02 + Math.sin(time * 5.3 + 1) * 0.03;
      lamp.position.set(view.x, view.y + 3, view.z);
      lamp.distance += (light - lamp.distance) * (1 - Math.exp(-dt * 4));
      lamp.intensity = (4.9 + lamp.distance * 0.2) * (1 + flick);
      const near = spots.map(([x, z]) => [Math.hypot(x - p.x, z - p.z), x, z]).sort((a, b) => a[0] - b[0]);
      pools.forEach((l, i) => {
        const s = near[i];
        l.intensity = s && s[0] < 16 ? 1.7 : 0;
        if (s) l.position.set(s[1], 0.9, s[2]);
      });
    },
  };
}
