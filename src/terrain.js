// The smooth ground, boulders, the cave's inside, the sea, the lake and the stream.
import * as THREE from 'three';
import { ID } from './isles.js';
import { U } from './look.js';
import { HOME } from './isles.js';
import { GN, HALF, RES, SEA, POND, CAVE, at, bare, hollow, smooth, clamp, stream, boulders, dome, rng } from './world.js';
import { terrainMaterial, caveMaterial, waterMaterial, stoneMaterial } from './look.js';

const geometry = (attributes, index) => {
  const b = new THREE.BufferGeometry();
  for (const [name, data, size] of attributes) b.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
  if (index) b.setIndex(index);
  b.computeBoundingSphere();
  return b;
};

// For each grid point: how high the cliff top above it is (its own height on gentle ground), and how open to the sky it is.
const rim = new Float32Array(GN * GN),
  sky = new Float32Array(GN * GN);
// Where to look for something that shuts the sky out: across, along, how far, how much it counts.
const ROUND = [];
for (let a = 0; a < 8; a++)
  for (const [d, w] of [
    [1, 1],
    [2, 0.7],
    [3.4, 0.4],
  ])
    ROUND.push([Math.cos(a * 0.785) * d, Math.sin(a * 0.785) * d, d, w]);
for (let j = 0; j < GN; j++)
  for (let i = 0; i < GN; i++) {
    const k = j * GN + i,
      h = at(i, j),
      x = i / RES - HALF,
      z = j / RES - HALF;
    rim[k] = h;
    sky[k] = 1;
    if (h < -1.5) continue;
    const gx = ((at(i + 1, j) - at(i - 1, j)) * RES) / 2,
      gz = ((at(i, j + 1) - at(i, j - 1)) * RES) / 2,
      m = Math.hypot(gx, gz);
    if (m > 0.8) {
      const march = (s) => {
        let last = h,
          end = h,
          easy = 0;
        for (let d = 0.25; d < 4; d += 0.25) {
          const q = bare(x + (gx / m) * d * s, z + (gz / m) * d * s);
          easy = Math.abs(q - last) < 0.16 ? easy + 1 : 0;
          end = q;
          last = q;
          if (easy > 1) break;
        }
        return end;
      };
      rim[k] = Math.max(h, march(1));
      sky[k] = 0.55 + 0.45 * smooth(0, 1.8, h - march(-1));
    } else {
      let shut = 0;
      for (let n = 0; n < ROUND.length; n++) {
        const o = ROUND[n],
          up = bare(x + o[0], z + o[1]) - h;
        if (up > 0.7) shut += o[3] * Math.min(1, up / o[2] / 1.5);
      }
      sky[k] = 1 - clamp(shut / 7, 0, 0.75);
    }
  }
export const rimAt = (i, j) => rim[j * GN + i];

function sheet(i0, i1, j0, j1, h, extra) {
  // a patch of height-field with soft normals
  const pos = [],
    nor = [],
    idx = [],
    info = [],
    w = i1 - i0 + 1;
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1; i++) {
      pos.push(i / RES - HALF, h(i, j), j / RES - HALF);
      const n = new THREE.Vector3(((h(i - 1, j) - h(i + 1, j)) * RES) / 2, 1, ((h(i, j - 1) - h(i, j + 1)) * RES) / 2).normalize();
      nor.push(n.x, n.y, n.z);
      if (extra) info.push(rim[j * GN + i], sky[j * GN + i]);
      if (i < i1 && j < j1) {
        const a = (j - j0) * w + i - i0,
          b = a + 1,
          c = a + w,
          d = c + 1;
        // Split each square along its flatter diagonal, so ridges stay smooth instead of saw-toothed.
        if (Math.abs(h(i, j) - h(i + 1, j + 1)) < Math.abs(h(i + 1, j) - h(i, j + 1))) idx.push(a, c, d, a, d, b);
        else idx.push(a, c, b, b, c, d);
      }
    }
  return geometry([['position', pos, 3], ['normal', nor, 3], ...(extra ? [['info', info, 2]] : [])], idx);
}

// Chipped rocks with flat faces. They follow dome(), the shape the player really stands on.
function rocks(scene) {
  const r = rng(5),
    chunks = new Map();
  for (const b of boulders) {
    const key = Math.floor(b.x / 44) + ',' + Math.floor(b.z / 44);
    if (!chunks.has(key)) chunks.set(key, { pos: [], nor: [] });
    const { pos, nor } = chunks.get(key),
      seg = b.r > 1.5 ? 9 : 7,
      turn = r() * 6;
    const rings = [0.5, 0.8, 0.96, 1.06].map((k, n) =>
      Array.from({ length: seg }, (_, s) => {
        const a = turn + ((s + (r() - 0.5) * 0.5 + n * 0.35) / seg) * 6.283,
          d = b.r * k * (1 + (r() - 0.5) * (n < 3 ? 0.1 : 0.03)),
          x = Math.cos(a) * d,
          z = Math.sin(a) * d;
        return [b.x + x, n === 3 ? Math.min(b.y, bare(b.x + x, b.z + z)) - 0.5 : b.y + dome(b, k * b.r) + (r() - 0.5) * 0.1 * b.r, b.z + z];
      }),
    );
    const tri = (p, q, s) => {
      const ux = q[0] - p[0],
        uy = q[1] - p[1],
        uz = q[2] - p[2],
        vx = s[0] - p[0],
        vy = s[1] - p[1],
        vz = s[2] - p[2];
      const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx],
        l = Math.hypot(...n) || 1;
      for (const v of [p, q, s]) {
        pos.push(...v);
        nor.push(n[0] / l, n[1] / l, n[2] / l);
      }
    };
    const top = [b.x + (r() - 0.5) * 0.3, b.y + b.h, b.z + (r() - 0.5) * 0.3];
    for (let s = 0; s < seg; s++) {
      const e = (s + 1) % seg;
      tri(top, rings[0][e], rings[0][s]);
      for (let n = 1; n < 4; n++) {
        tri(rings[n - 1][s], rings[n - 1][e], rings[n][s]);
        tri(rings[n - 1][e], rings[n][e], rings[n][s]);
      }
    }
  }
  const mat = stoneMaterial();
  mat.shadowSide = THREE.DoubleSide;
  for (const { pos, nor } of chunks.values()) {
    const m = new THREE.Mesh(
      geometry([
        ['position', pos, 3],
        ['normal', nor, 3],
        ['stone', new Float32Array((pos.length / 3) * 2), 2],
      ]),
      mat,
    );
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  }
}

export function buildTerrain(scene) {
  const mat = terrainMaterial(),
    STEP = 44;
  mat.shadowSide = THREE.DoubleSide;
  for (let j = 0; j < GN - 1; j += STEP)
    for (let i = 0; i < GN - 1; i += STEP) {
      const m = new THREE.Mesh(sheet(i, i + STEP, j, j + STEP, at, true), mat);
      m.castShadow = m.receiveShadow = true;
      m.renderOrder = 1; // after everything that stands on it, so that hidden ground is never painted
      scene.add(m);
    }
  rocks(scene);
  const g = (v) => Math.round((v + HALF) * RES),
    wall = (i, j) => CAVE.floor + smooth(-0.15, 0.8, hollow(i / RES - HALF, j / RES - HALF)) * 6.5;
  if (HOME) {
    const look = caveMaterial();
    for (const [x0, x1, z0, z1] of [
      [-26, -1, -17, 16],
      [-1.5, 13.5, -25, -14.5],
    ]) {
      const cave = new THREE.Mesh(sheet(g(x0), g(x1), g(z0), g(z1), wall), look);
      cave.receiveShadow = true;
      scene.add(cave);
    }
  }

  const pos = [],
    flow = [],
    bank = [],
    idx = [];
  const E = 400;
  for (const [x, z] of [
    [-E, -E],
    [-E, E],
    [E, E],
    [E, -E],
  ]) {
    pos.push(x, SEA, z);
    flow.push(0, -2);
  }
  idx.push(0, 1, 2, 0, 2, 3);
  // The lake reaches exactly to its banks.
  const c = pos.length / 3,
    N = 120;
  pos.push(POND.x, POND.level, POND.z);
  flow.push(0, -1);
  for (let k = 0; k < N; k++) {
    const a = (k / N) * 6.2832;
    let r = POND.r * 0.5;
    while (r < POND.r + 5 && bare(POND.x + Math.cos(a) * r, POND.z + Math.sin(a) * r) < POND.level + 0.05) r += 0.1;
    r += 0.4;
    pos.push(POND.x + Math.cos(a) * r, POND.level, POND.z + Math.sin(a) * r);
    flow.push(0, -1);
    idx.push(c, c + 1 + ((k + 1) % N), c + 1 + k);
  }
  let run = 0;
  stream.forEach((p, i) => {
    const q = stream[Math.max(0, i - 1)],
      o = stream[Math.min(stream.length - 1, i + 1)],
      dx = o.x - q.x,
      dz = o.z - q.z,
      L = Math.hypot(dx, dz) || 1,
      drop = q.y - o.y;
    run += Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
    const steep = smooth(0.25, 1.2, drop),
      w = 1.55,
      push = steep * 0.4;
    for (const s of [-1, 1]) {
      while (bank.length < flow.length / 2) bank.push(0);
      pos.push(p.x + (dx / L) * push - (dz / L) * w * s, p.y, p.z + (dz / L) * push + (dx / L) * w * s);
      flow.push(run, steep);
      bank.push(s);
    }
    const n = pos.length / 3;
    if (i) idx.push(n - 4, n - 2, n - 3, n - 3, n - 2, n - 1);
  });
  const water = new THREE.Mesh(
    geometry(
      [
        ['position', pos, 3],
        ['flow', flow, 2],
        ['bank', bank, 1],
      ],
      idx,
    ),
    waterMaterial(),
  );
  water.frustumCulled = false;
  water.renderOrder = 10;
  water.onBeforeRender = () => {
    water.material.depthWrite = U.uDive.value < 0.3; // seen from below, the surface hides nothing
  };
  scene.add(water);
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#123f5a' }));
  bed.position.y = ID === 'ring' ? -13 : -6.1; // the blue hole goes deeper than the sea round the other islands
  scene.add(bed);
}
