// Turns the island's columns, trees and plants into triangles.
import * as THREE from 'three';
import {
  N,
  HALF,
  SEA,
  MAT,
  top,
  floor,
  ceil,
  water,
  mat,
  falls,
  trees,
  cell,
  rng,
  inCave,
  SPAWN,
  CAVE,
  MOUNTAIN,
  pathDist,
} from './world.js';
import { material, terrainMaterial, leafMaterial, waterMaterial, atlas, ATLAS, col, RAMPS } from './look.js';

const CHUNK = 22;

class Mesh {
  // collects quads and triangles, split into chunks so off-screen ones are skipped
  constructor(...extras) {
    this.extras = extras;
    this.chunks = new Map();
  }
  at(x, z) {
    const k = `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`;
    let c = this.chunks.get(k);
    if (!c) {
      c = { position: [], normal: [], index: [], n: 0 };
      for (const [name] of this.extras) c[name] = [];
      this.chunks.set(k, c);
    }
    return c;
  }
  build(mat, shadow, pad = 0) {
    const g = new THREE.Group();
    for (const c of this.chunks.values()) {
      const b = new THREE.BufferGeometry();
      for (const [name, size] of [['position', 3], ['normal', 3], ...this.extras])
        b.setAttribute(name, new THREE.Float32BufferAttribute(c[name], size));
      b.setIndex(c.index);
      b.computeBoundingSphere();
      b.boundingSphere.radius += pad;
      const m = new THREE.Mesh(b, mat);
      m.castShadow = shadow;
      m.receiveShadow = shadow !== 'cast only';
      m.castShadow = !!shadow;
      if (mat.userData.depth) m.customDepthMaterial = mat.userData.depth;
      g.add(m);
    }
    return g;
  }
}
const quad = (c) => {
  const n = c.n;
  c.index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  c.n += 4;
};

function terrain() {
  const m = new Mesh(['info', 4]);
  const spans = (c) =>
    ceil[c] > 0
      ? [
          [-9, floor[c]],
          [ceil[c], top[c]],
        ]
      : [[-9, top[c]]];
  const face = (c, pts, n, hi, lo, roof, shade) => {
    pts.forEach((p, i) => {
      c.position.push(...p);
      c.normal.push(...n);
      c.info.push(hi, lo, roof ? 1 : 0, shade[i]);
    });
    quad(c);
  };
  for (let j = 1; j < N - 1; j++)
    for (let i = 1; i < N - 1; i++) {
      const c = j * N + i,
        x = i - HALF,
        z = j - HALF,
        ch = m.at(x, z);
      spans(c).forEach(([lo, hi], s) => {
        const inside = ceil[c] > 0 && s === 0,
          sign = inside ? -1 : 1,
          roof = s === 1;
        const high = (a, b) => {
          const e = (j + b) * N + i + a;
          return (ceil[e] > 0 && inside ? floor[e] : top[e]) > hi + 0.6 ? 1 : 0;
        };
        const ao = (a, b) => sign * (1 - 0.13 * (high(a, 0) + high(0, b) + high(a, b)));
        face(
          ch,
          [
            [x, hi, z],
            [x, hi, z + 1],
            [x + 1, hi, z + 1],
            [x + 1, hi, z],
          ],
          [0, 1, 0],
          hi,
          hi - 1,
          roof,
          [ao(-1, -1), ao(-1, 1), ao(1, 1), ao(1, -1)],
        );
        for (const [a, b] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const e = (j + b) * N + i + a;
          let open = [[lo, hi]]; // the parts of this wall not hidden by the neighbour
          for (const [l, h] of spans(e))
            open = open.flatMap(([p, q]) =>
              [
                [p, Math.min(q, l)],
                [Math.max(p, h), q],
              ].filter(([u, v]) => v - u > 1e-3),
            );
          for (const [p, q] of open) {
            if (q < -5) continue;
            const caveWall = inside || (ceil[e] > 0 && p < ceil[e]);
            const A = a ? [x + (a > 0 ? 1 : 0), z + (a > 0 ? 1 : 0)] : [x + (b > 0 ? 0 : 1), z + (b > 0 ? 1 : 0)];
            const B = a ? [A[0], z + (a > 0 ? 0 : 1)] : [x + (b > 0 ? 1 : 0), A[1]];
            const w = caveWall ? -1 : 1;
            face(
              ch,
              [
                [A[0], q, A[1]],
                [A[0], p, A[1]],
                [B[0], p, B[1]],
                [B[0], q, B[1]],
              ],
              [a, 0, b],
              q,
              p,
              roof,
              [w, w, w, w],
            );
          }
        }
      });
    }
  return m.build(terrainMaterial(), true);
}

function sea() {
  const g = { position: [], fall: [], index: [], n: 0 };
  const put = (pts, f) => {
    pts.forEach((p) => {
      g.position.push(...p);
      g.fall.push(f);
    });
    quad(g);
  };
  const E = 400;
  put(
    [
      [-E, SEA, -E],
      [-E, SEA, E],
      [E, SEA, E],
      [E, SEA, -E],
    ],
    0,
  );
  for (let c = 0; c < N * N; c++)
    if (water[c] > SEA) {
      const x = (c % N) - HALF,
        z = ((c / N) | 0) - HALF,
        y = water[c];
      put(
        [
          [x, y, z],
          [x, y, z + 1],
          [x + 1, y, z + 1],
          [x + 1, y, z],
        ],
        0,
      );
    }
  for (const f of falls)
    put(
      [
        [f.x + 0.06, f.hi, f.z + 1],
        [f.x + 0.06, f.lo, f.z + 1],
        [f.x + 0.06, f.lo, f.z],
        [f.x + 0.06, f.hi, f.z],
      ],
      1,
    );
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(g.position, 3));
  b.setAttribute('fall', new THREE.Float32BufferAttribute(g.fall, 1));
  b.setIndex(g.index);
  const m = new THREE.Mesh(b, waterMaterial());
  m.frustumCulled = false;
  m.renderOrder = 10;
  return m;
}

const LEAF = {
  broad: ['#2f6b41', '#4f8a3f', '#86ac47'],
  gold: ['#96612c', '#c98b32', '#f2c65a'],
  bush: ['#23603f', '#3d7d3f', '#6a9a3f'],
};
function plants(r) {
  const leaf = new Mesh(['color', 3], ['uv', 2], ['corner', 3]),
    wood = new Mesh(['color', 3]);
  const map = atlas(r);
  const uv = ([x, y, w, h]) =>
    [
      [x, y],
      [x, y + h],
      [x + w, y + h],
      [x + w, y],
    ].map(([a, b]) => [a / 64, b / 64]);
  const sprite = (x, y, z, w, h, base, art, colour, n, sway) => {
    // base: 0 = stands on y, .5 = centred on it
    const c = leaf.at(x, z),
      lo = -h * base,
      hi = h * (1 - base);
    [
      [-w / 2, hi],
      [-w / 2, lo],
      [w / 2, lo],
      [w / 2, hi],
    ].forEach(([a, b], i) => {
      c.position.push(x, y, z);
      c.normal.push(...n);
      c.color.push(colour.r, colour.g, colour.b);
      c.uv.push(...uv(art)[i]);
      c.corner.push(a, b, sway);
    });
    quad(c);
  };
  const clump = (x, y, z, rad, count, tones) => {
    for (let i = 0; i < count; i++) {
      const up = 1 - (1.65 * (i + 0.5)) / count,
        a = i * 2.4 + r() * 0.5,
        s = Math.sqrt(1 - up * up);
      const d = [Math.cos(a) * s, up, Math.sin(a) * s];
      const shade = up * 0.8 + d[2] * 0.35 - d[0] * 0.2 + (r() - 0.5) * 0.5;
      const tone = col(tones[shade > 0.5 ? 2 : shade > -0.15 ? 1 : 0]);
      sprite(
        x + d[0] * rad,
        y + d[1] * rad * 0.8,
        z + d[2] * rad,
        1.35,
        1.35,
        0.5,
        ATLAS.leaf(i % 4),
        tone,
        [d[0] * 0.6, d[1] * 0.6 + 0.6, d[2] * 0.6],
        0.5,
      );
    }
  };
  const tube = (pts, radii, dark, light) => {
    const c = wood.at(pts[0][0], pts[0][2]),
      a = col(dark),
      b = col(light),
      S = 6;
    for (let k = 1; k < pts.length; k++)
      for (let s = 0; s < S; s++) {
        const P = (q, t) => {
          const an = (t / S) * 6.2832;
          return [pts[q][0] + Math.cos(an) * radii[q], pts[q][1], pts[q][2] + Math.sin(an) * radii[q]];
        };
        const an = ((s + 0.5) / S) * 6.2832,
          tint = (k + s) % 3 ? a : b;
        for (const p of [P(k, s + 1), P(k - 1, s + 1), P(k - 1, s), P(k, s)]) {
          c.position.push(...p);
          c.normal.push(Math.cos(an), 0.15, Math.sin(an));
          c.color.push(tint.r, tint.g, tint.b);
        }
        quad(c);
      }
  };
  for (const t of trees) {
    const { x, y, z, s } = t;
    if (t.kind === 'palm') {
      const lean = r() * 6.28,
        h = 3.6 + s * 1.6,
        pts = [],
        rad = [];
      for (let k = 0; k <= 8; k++) {
        const f = k / 8,
          off = f * f * 1.1;
        pts.push([x + Math.cos(lean) * off, y - 0.2 + f * h, z + Math.sin(lean) * off]);
        rad.push(0.27 - f * 0.12 + (k % 2) * 0.03);
      }
      tube(pts, rad, '#7c5237', '#b98a58');
      const [hx, hy, hz] = pts[8],
        turn = r() * 6;
      for (let f = 0; f < 9; f++) {
        const a = turn + f * 0.698,
          L = 2.5 + r() * 0.5,
          dx = Math.cos(a),
          dz = Math.sin(a),
          rise = 0.55 + (f % 2) * 0.45,
          c = leaf.at(hx, hz);
        const tone = col(['#4f8a3f', '#6a9a3f', '#97b944'][f % 3]);
        for (let k = 0; k < 5; k++) {
          const P = (q, side) => {
            const u = q / 5;
            return [
              hx + dx * L * u - dz * side * 0.55,
              hy + rise * Math.sin(u * 2.2) - u * u * 1.7 - Math.abs(side) * 0.12,
              hz + dz * L * u + dx * side * 0.55,
            ];
          };
          [
            [k, -1, 0],
            [k, 1, 1],
            [k + 1, 1, 1],
            [k + 1, -1, 0],
          ].forEach(([q, side, v]) => {
            c.position.push(...P(q, side));
            c.normal.push(dx * 0.3, 1, dz * 0.3);
            c.color.push(tone.r, tone.g, tone.b);
            c.uv.push(q / 5, (48 + v * 16) / 64);
            c.corner.push(0, 0, 0.15 + q * 0.16);
          });
          quad(c);
        }
      }
    } else {
      const h = 2.1 * s,
        tw = (r() - 0.5) * 0.5;
      tube(
        [
          [x, y - 0.2, z],
          [x + tw * 0.3, y + 0.5, z],
          [x + tw, y + h, z],
          [x + tw, y + h + 1, z],
        ],
        [0.45 * s, 0.28 * s, 0.2 * s, 0.12],
        '#4d3329',
        '#7c5237',
      );
      const L = LEAF[t.kind];
      clump(x + tw, y + h + 1.1 * s, z, 1.25 * s, Math.round(34 * s), L);
      for (let k = 0; k < 3; k++) {
        const a = k * 2.1 + r();
        clump(x + tw + Math.cos(a) * s, y + h + 0.35 * s + r() * 0.5, z + Math.sin(a) * s, 0.8 * s, 14, L);
      }
    }
  }
  // Undergrowth: tufts, flowers and bushes.
  for (let c = 0; c < N * N; c++) {
    const m = mat[c];
    if (m > MAT.JUNGLE || top[c] < 0.5 || water[c] > SEA) continue;
    const X = (c % N) - HALF,
      Z = ((c / N) | 0) - HALF,
      thick = m === MAT.JUNGLE ? 1.5 : 1;
    for (let k = 0; k < 3; k++) {
      const x = X + r(),
        z = Z + r(),
        y = top[c];
      const patch = Math.sin(x * 0.31 + Math.sin(z * 0.23) * 2) + Math.cos(z * 0.37 + x * 0.11);
      if (m === MAT.SAND ? r() > 0.02 : r() > (0.16 + patch * 0.22) * thick || pathDist(x, z) < 1.6) continue;
      const ramp = m === MAT.JUNGLE ? RAMPS.jungle : RAMPS.grass,
        s = 0.75 + r() * 0.45;
      if (m !== MAT.SAND && r() < 0.06)
        sprite(
          x,
          y,
          z,
          0.9,
          0.9,
          0,
          ATLAS.flower((r() * 4) | 0),
          col(['#f3fbef', '#ffe28a', '#e67a45', '#a8b9dc'][Math.floor(X / 9 + Z / 7 + 99) % 4]),
          [0, 1, 0],
          1,
        );
      else sprite(x, y - 0.03, z, s * 1.1, s * 1.1, 0, ATLAS.tuft((r() * 4) | 0), col(ramp[r() < 0.45 ? 2 : 3]), [0, 1, 0], 1);
    }
    if (r() < (m === MAT.JUNGLE ? 0.03 : m === MAT.GRASS ? 0.012 : 0) && pathDist(X, Z) > 2.5)
      clump(X + 0.5, top[c] + 0.3, Z + 0.5, 0.55, 11, LEAF.bush);
  }
  const g = new THREE.Group();
  g.add(leaf.build(leafMaterial(map), 'cast only', 3), wood.build(material({ vertexColors: true, side: THREE.DoubleSide }), true, 1));
  return g;
}

const box = (w, h, d, c, x, y, z, m = {}) => {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material({ color: col(c), ...m }));
  b.position.set(x, y, z);
  b.castShadow = b.receiveShadow = true;
  return b;
};

export function buildIsland(scene) {
  const r = rng(3);
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(800, 800).rotateX(-Math.PI / 2), material({ color: col('#17474e') }));
  bed.position.y = -6.02;
  scene.add(terrain(), sea(), plants(r), bed);

  // The wreck you washed up with, and a fire to find your bearings by.
  const camp = new THREE.Group(),
    y = top[cell(SPAWN.x + 3, SPAWN.z - 2)];
  camp.position.set(SPAWN.x + 3, y, SPAWN.z - 2);
  for (let k = 0; k < 5; k++) {
    const l = box(0.22, 0.22, 1.1, k % 2 ? '#6b4526' : '#4d3329', 0, 0.12, 0);
    l.rotation.set(0.25, k * 1.26, 0);
    camp.add(l);
  }
  for (let k = 0; k < 7; k++) {
    const s = box(0.34, 0.26, 0.34, '#7a7d80', Math.cos(k * 0.9) * 0.85, 0.1, Math.sin(k * 0.9) * 0.85);
    s.rotation.y = k;
    camp.add(s);
  }
  const flames = ['#e67a45', '#ffb45e', '#fff4c4'].map((c, i) => {
    const f = box(0.5 - i * 0.14, 0.8 - i * 0.2, 0.5 - i * 0.14, c, 0, 0.45, 0, { emissive: col(c) });
    f.castShadow = false;
    camp.add(f);
    return f;
  });
  const wx = SPAWN.x + 5,
    wz = SPAWN.z + 3,
    wreck = new THREE.Group();
  wreck.position.set(wx, top[cell(wx, wz)], wz);
  wreck.rotation.set(0.06, 0.5, -0.1);
  for (let k = 0; k < 6; k++)
    wreck.add(box(3 + ((k * 7) % 3) * 0.5, 0.24, 0.42, k % 2 ? '#7c5237' : '#96612c', ((k * 5) % 3) * 0.2, 0.12, k * 0.47 - 1.2));
  wreck.add(box(0.2, 2.1, 0.2, '#6b4526', 0.4, 1.1, 0), box(0.06, 1.1, 1.2, '#d8c9a4', 0.4, 1.5, 0.62));
  scene.add(camp, wreck);
  const fire = new THREE.PointLight('#ff9a45', 14, 9, 1.4);
  fire.position.set(SPAWN.x + 3, y + 1.4, SPAWN.z - 2);
  scene.add(fire);

  // Glowing crystals light the cave.
  const crystals = new THREE.Group(),
    glow = [];
  for (const [x, z] of [
    [CAVE.x + 5, CAVE.z + 2.5],
    [CAVE.x - 5.5, CAVE.z - 2.5],
    [CAVE.x + 3, CAVE.z - 3.5],
    [-5.6, 10.5],
  ]) {
    // the last one marks the way in
    for (let k = 0; k < 5; k++) {
      const h = 0.5 + r() * 1.1,
        s = box(0.28, h, 0.28, k % 2 ? '#48a6a0' : '#6fe0d8', x + (r() - 0.5) * 1.1, 3 + h / 2, z + (r() - 0.5) * 1.1, {
          emissive: col(k % 2 ? '#1f6167' : '#48a6a0'),
        });
      s.rotation.set((r() - 0.5) * 0.6, r() * 3, (r() - 0.5) * 0.6);
      crystals.add(s);
    }
    if (!inCave(x, 3.5, z)) continue;
    const l = new THREE.PointLight('#6fe0d8', 0, 11, 1.2);
    l.position.set(x, 5, z);
    glow.push(l);
    scene.add(l);
  }
  scene.add(crystals);

  return (time) => {
    flames.forEach((f, i) => {
      const k = 1 + Math.sin(time * (7 + i * 2) + i * 2) * 0.16;
      f.scale.set(1, k, 1);
      f.position.y = 0.15 + ((0.8 - i * 0.2) * k) / 2;
      f.rotation.y = time * 0.4 + i;
    });
    fire.intensity = 13 + Math.sin(time * 9) * 1.5 + Math.sin(time * 5.3) * 1.5;
    return glow;
  };
}

// The castaway, with a big palm leaf for a glider.
export function buildHero() {
  const root = new THREE.Group(),
    body = new THREE.Group(),
    parts = {};
  const part = (w, h, d, c, x, y, z) => {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      material({ color: col(c), emissive: col(c), emissiveIntensity: 0.22 }, { plain: true }),
    );
    m.position.set(x, y, z);
    m.castShadow = true;
    m.renderOrder = 6;
    // When something hides the hero, a dotted silhouette shows through it.
    const ghost = new THREE.Mesh(m.geometry, ghostMat);
    ghost.renderOrder = 5;
    m.add(ghost);
    return m;
  };
  const ghostMat = new THREE.ShaderMaterial({
    depthFunc: THREE.GreaterDepth,
    depthWrite: false,
    vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z -= .012; }',
    fragmentShader:
      'void main(){ if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.) < .5) discard; gl_FragColor = vec4(1., .89, .54, 1.); }',
  });
  const limb = (name, w, h, c, x, y, end) => {
    const g = new THREE.Group();
    g.position.set(x, y, 0);
    g.add(part(w, h, w, c, 0, -h / 2, 0), part(w + 0.02, 0.13, w + (end === '#4d3329' ? 0.1 : 0.02), end, 0, -h, 0));
    parts[name] = g;
    body.add(g);
  };
  body.add(
    part(0.44, 0.46, 0.27, '#f4ecd2', 0, 0.8, 0),
    part(0.46, 0.15, 0.29, '#1f6167', 0, 0.55, 0),
    part(0.5, 0.13, 0.34, '#c4523a', 0, 1.05, 0),
  );
  const tail = new THREE.Group();
  tail.position.set(0.1, 1.05, -0.16);
  tail.add(part(0.14, 0.46, 0.06, '#c4523a', 0, -0.2, 0));
  body.add(tail);
  parts.tail = tail;
  const head = new THREE.Group();
  head.position.y = 1.12;
  head.add(
    part(0.36, 0.34, 0.34, '#e8b088', 0, 0.18, 0),
    part(0.44, 0.18, 0.43, '#6b4526', 0, 0.38, -0.02),
    part(0.42, 0.26, 0.14, '#6b4526', 0, 0.24, -0.17),
    part(0.14, 0.12, 0.12, '#7c5237', 0.1, 0.49, 0.08),
    part(0.05, 0.08, 0.02, '#241d2b', -0.09, 0.18, 0.175),
    part(0.05, 0.08, 0.02, '#241d2b', 0.09, 0.18, 0.175),
  );
  body.add(head);
  parts.head = head;
  limb('legL', 0.17, 0.46, '#2d8285', -0.12, 0.54, '#4d3329');
  limb('legR', 0.17, 0.46, '#2d8285', 0.12, 0.54, '#4d3329');
  limb('armL', 0.13, 0.4, '#e8b088', -0.29, 0.98, '#e8b088');
  limb('armR', 0.13, 0.4, '#e8b088', 0.29, 0.98, '#e8b088');
  const stick = part(0.07, 1.05, 0.07, '#96612c', 0.02, 0.82, -0.2);
  stick.rotation.z = 0.6;
  body.add(stick);
  const wing = new THREE.Group();
  wing.position.y = 1.85;
  for (const s of [-1, 1])
    for (let k = 0; k < 3; k++) {
      const l = part(
        0.52,
        0.06,
        1.15 - k * 0.25,
        ['#97b944', '#6a9a3f', '#4f8a3f'][k],
        s * (0.27 + k * 0.5),
        -0.04 - k * k * 0.07,
        -k * 0.1,
      );
      l.rotation.z = -s * (0.08 + k * 0.16);
      wing.add(l);
    }
  wing.add(part(0.09, 0.09, 1.6, '#c3cd58', 0, 0.02, -0.1));
  body.add(wing);
  parts.wing = wing;
  root.add(body);
  parts.body = body;
  parts.root = root;
  return parts;
}
