// The island's shape: smooth rolling ground, cliffs, a cave and a stream. No graphics in here, so Node can test it.
// Every island has its own shape(). Things an island does not have are put far out at sea (FAR), so no other file needs to ask.
import { ID, HOME, LAVA } from './isles.js';
export const SIZE = 176,
  HALF = SIZE / 2,
  RES = 2,
  GN = SIZE * RES + 1,
  SEA = 0;

export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (x, z) => {
  let h = Math.imul(x, 374761393) + Math.imul(z, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export function noise(x, z) {
  const i = Math.floor(x),
    j = Math.floor(z);
  let u = x - i,
    v = z - j;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  const a = hash(i, j),
    b = hash(i + 1, j),
    c = hash(i, j + 1),
    d = hash(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const fbm = (x, z) => noise(x, z) * 0.6 + noise(x * 2.1 + 7, z * 2.1 + 3) * 0.28 + noise(x * 4.3 + 1, z * 4.3 + 9) * 0.12;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => {
  v = clamp((v - a) / (b - a), 0, 1);
  return v * v * (3 - 2 * v);
};

function polyDist(pts, x, z) {
  let best = 1e9;
  for (let i = 1; i < pts.length; i++) {
    const ax = pts[i - 1][0],
      az = pts[i - 1][1],
      dx = pts[i][0] - ax,
      dz = pts[i][1] - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1),
      u = x - ax - dx * t,
      v = z - az - dz * t;
    if (u * u + v * v < best * best * 1.000001) best = Math.min(best, Math.hypot(u, v)); // hypot is slow: only for the ones that might win
  }
  return best;
}

const mix = (a, b, t) => a + (b - a) * t;

export const SPAWN = { x: 34, z: 36 };
const FAR = -900;
export const MOUNTAIN = {
  home: { x: -18, z: -22 },
  castle: { x: -8, z: -10 },
  ring: { x: FAR, z: FAR },
  fire: { x: -10, z: -10 },
  pine: { x: -16, z: -28 },
  blossom: { x: -6, z: -8 },
}[ID];
export const CAVE = HOME ? { x: -14, z: -7, rx: 9, rz: 6.5, floor: 3 } : { x: FAR, z: FAR, rx: 1, rz: 1, floor: 3 };
export const SHAFT = HOME ? { x: -15.4, z: -9.6 } : { x: FAR, z: FAR }; // the hole in the cave floor that leads down the mine
export const SKYLIGHT = HOME ? { x: -17, z: -7, r: 2.2 } : { x: FAR, z: FAR, r: 2.2 };
export const POND = HOME
  ? { x: 24, z: -22, r: 11.5, level: 2.7 }
  : LAVA
    ? { x: -10, z: -10, r: 7, level: 17.5 }
    : { x: FAR, z: FAR, r: 5, level: -50 }; // the jungle lake; on Fire Isle, the lava in the crater
const TUNNEL = HOME
  ? [
      [-7, 20],
      [-9, 9],
      [-14, -4],
    ]
  : [
      [FAR, FAR],
      [FAR, FAR + 1],
    ];
const PATHS = {
  blossom: [
    [
      [36, 38],
      [29, 30],
      [28, 18],
      [20, 9],
      [10, 4],
      [2, -2],
      [-3, -5.5],
    ],
  ],
  pine: [
    [
      [36, 38],
      [28, 27],
      [16, 18],
      [2, 21],
      [-14, 21],
    ],
    [
      [28, 27],
      [33, 8],
      [25, -14],
      [8, -20],
    ],
  ],
  home: [
    [
      [36, 38],
      [27, 29],
      [15, 27],
      [3, 25],
      [-7, 17],
      [-9.5, 7],
    ],
    [
      [15, 27],
      [20, 12],
      [19, 0],
      [21, -9],
    ],
  ],
  castle: [
    [
      [36, 38],
      [26, 27],
      [16, 17],
      [6, 6],
      [-3, -4],
      [-8, -10],
    ],
    [
      [26, 27],
      [31, 17],
      [32.6, 10.9],
      [36, 4],
    ],
  ],
  ring: [
    [
      [36, 38],
      [38, 24],
      [46, 8],
    ],
    [
      [34, 36],
      [24, 25],
      [12, 12],
      [4, 4],
    ],
  ],
  fire: [
    [
      [36, 38],
      [30, 24],
      [18, 20],
      [12, 8],
      [3, 4],
    ],
    [
      [18, 20],
      [4, 26],
      [-10, 30],
    ],
  ],
}[ID];
export const pathDist = (x, z) => PATHS.reduce((d, p) => Math.min(d, polyDist(p, x, z)), 1e9);
export const WRECK = HOME ? { x: 55.4, z: 19.6 } : { x: FAR, z: FAR };
// The village on Castle Isle: a paved square with houses round it. x, z, which way each faces, how wide it is. villagelook.js draws them.
export const HOUSES =
  ID === 'castle'
    ? [
        [37, 13.6, 0.62, 5],
        [44.6, 4, 0.95, 5.6],
        [32, -1.4, 0.7, 5],
        [40, -7, 0.62, 5],
        [27.6, 8, 1, 5],
      ]
    : [];
export const VILLAGE = ID === 'castle' ? { x: 36.4, z: 4.6, r: 4.9 } : { x: FAR, z: FAR, r: 0 };
export const WELL = { x: VILLAGE.x - 1.2, z: VILLAGE.z - 2.4 },
  STALLS = [
    [VILLAGE.x + 3.2, VILLAGE.z - 3, 0.35],
    [VILLAGE.x - 4.2, VILLAGE.z + 2, 1.15],
  ],
  PLINTHS = [
    [VILLAGE.x - 5.6, VILLAGE.z + 7, 0.5],
    [VILLAGE.x - 2.1, VILLAGE.z + 5.6, 0.5],
  ], // where the two stone lions belong: x, z, how high
  // Bigger things that stand about: what, where, which way, how much room.
  YARD =
    ID === 'castle'
      ? [
          ['rack', 29.7, 4.7, 1, 0.75],
          ['logs', 42.1, 7.1, 0.95, 0.6],
          ['crates', 41.5, 0.9, 0.35, 0.55],
          ['bench', 39.7, 6.9, 0.785, 0.6],
          ['bench', 32.2, 3.4, 0.9, 0.6],
        ]
      : [],
  EAVE = 2.26; // how high the walls are, up to the roof
export const DEN = ID === 'castle' ? { x: 8, z: 27.5 } : { x: FAR, z: FAR }; // a clearing somebody hides in
export const inTown = (x, z, more = 0) => Math.hypot(x - VILLAGE.x, z - VILLAGE.z) < 11.5 + more;
// The way from a point to one of the houses, in the house's own directions: along its front, and out of its door.
export const byHouse = ([X, Z, a], x, z) => [(x - X) * Math.cos(a) - (z - Z) * Math.sin(a), (x - X) * Math.sin(a) + (z - Z) * Math.cos(a)];
// The top of a house at this spot: its roof, its wall, or the stone step round it. You can climb it and walk about up there, like a boulder.
function houseTop(x, z) {
  let top = -99;
  for (const q of HOUSES) {
    const [u, v] = byHouse(q, x, z),
      a = q[3] / 2 + 0.12,
      b = 1.97,
      out = Math.hypot(Math.max(0, Math.abs(u) - a), Math.max(0, Math.abs(v) - b));
    if (out > 0.6) continue;
    const A = a + 0.38,
      B = b + 0.23,
      slant = Math.max(0, Math.min(1, (B - Math.abs(v)) / B, (A - Math.abs(u)) / (B * 0.88))),
      wall = (EAVE + 0.1 + slant * 1.45) * smooth(0.35, 0, out),
      step = 0.45 * smooth(0.6, 0.35, out);
    top = Math.max(top, bare(q[0], q[1]) + Math.max(wall, step));
  }
  return top;
}
// Trodden earth: 1 round the square, by the doors and along the washing line, 0 out in the grass.
export function trodden(x, z) {
  if (!inTown(x, z, 6)) return 0;
  const n = (noise(x * 0.55 + 8, z * 0.55) - 0.5) * 2.2 + (noise(x * 1.7, z * 1.7 + 5) - 0.5) * 0.9;
  let k = smooth(8.2, 6.2, Math.hypot(x - VILLAGE.x, z - VILLAGE.z) + n);
  for (const [X, Z, a] of HOUSES)
    k = Math.max(k, smooth(2.6, 1.5, Math.hypot(x - X - Math.sin(a) * 3.2, z - Z - Math.cos(a) * 3.2) + n * 0.6));
  return k;
}
export const onHouse = (x, z) => inTown(x, z, 6) && houseTop(x, z) > bare(x, z) + 0.05;
// How far inside the coast a point is (negative = out at sea).
// The coral reef on Ring Isle: a garden a few steps down, round a deep blue hole. Both are bowls cut into the lagoon floor.
export const REEF =
  ID === 'ring' ? { x: -13, z: -16, r: 18, hole: 6.5, garden: 3.6, deep: 10 } : { x: FAR, z: FAR, r: 1, hole: 1, garden: 1, deep: 1 };
// Pine Isle: a frozen lake, and the open ground where lichen grows.
export const ICE = ID === 'pine' ? { x: 15, z: 1, r: 10.5, y: 2.6 } : { x: FAR, z: FAR, r: 1, y: -50 };
export const TUNDRA = ID === 'pine' ? { x: -21, z: 19, r: 27 } : { x: FAR, z: FAR, r: 1 };
export const onIce = (x, z) => Math.hypot(x - ICE.x, z - ICE.z) < ICE.r - 0.2;
const O = { home: 0, castle: 70, ring: 130, fire: 210, pine: 290, blossom: 350 }[ID]; // shifts the noise, so no two coasts are alike
export const inland =
  ID === 'ring'
    ? (x, z) => {
        const d = Math.hypot(x, z),
          w = (fbm(x * 0.05 + O, z * 0.05 + 11) - 0.5) * 9,
          gap = 13 * smooth(0.3, 0.12, Math.min(Math.abs(Math.atan2(z, x) + 1.1), Math.abs(Math.atan2(z, x) - 2.7)));
        return Math.max(10.5 - Math.abs(d - 49) + w - gap, 9 - d + w * 0.4);
      }
    : (x, z) => 62 - Math.hypot(x, z) - (fbm(x * 0.035 + 40 + O, z * 0.035 + 11) - 0.5) * 30;
const pondDist = (x, z) => Math.hypot(x - POND.x, z - POND.z) + (noise(x * 0.35, z * 0.35) - 0.5) * 3;

// ---- The cave: negative inside, positive in solid rock ----
export function caveS(x, z) {
  const hall = (Math.hypot((x - CAVE.x) / CAVE.rx, (z - CAVE.z) / CAVE.rz) - 1) * 6.5,
    tunnel = polyDist(TUNNEL, x, z) - 2.2;
  return Math.min(hall, tunnel) + (noise(x * 0.4, z * 0.4) - 0.5) * 0.7;
}
// The secret room behind the waterfall on Home Isle, and the way in through the water. It has its own shape, so nothing that grows on the island has to move.
export const GROTTO = HOME ? { x: 4.4, z: -19.6, rx: 4.6, rz: 3.7 } : { x: FAR, z: FAR, rx: 1, rz: 1 };
export const SPA = { x: 5.6, z: -21.3, r: 1 }; // the warm pool in there
export const nearGrotto = (x, z) => HOME && x > -2 && x < 13.6 && z > -25 && z < -14;
export const grottoS = (x, z) =>
  Math.min(
    (Math.hypot((x - GROTTO.x) / GROTTO.rx, (z - GROTTO.z) / GROTTO.rz) - 1) * 3.7,
    polyDist(
      [
        [6, -19.4],
        [11.6, -19.3],
      ],
      x,
      z,
    ) - 1.35,
  ) +
  (noise(x * 0.5 + 3, z * 0.5) - 0.5) * 0.4;
// Every hollow place in the rock: negative inside.
export const hollow = (x, z) => (nearGrotto(x, z) ? Math.min(caveS(x, z), grottoS(x, z)) : caveS(x, z));
export const caveCeil = (x, z) => {
  const s = hollow(x, z);
  if (s >= 0) return -99;
  return nearGrotto(x, z) ? CAVE.floor + 2.1 + Math.min(-s * 0.9, 1.5) : CAVE.floor + 2.1 + Math.min(-s * 1.2, 3.4);
};

function homeShape(x, z) {
  const c = inland(x, z);
  // Beach, then a wide shallow lagoon, then the drop-off.
  let h =
    c < 0
      ? Math.max(-1.3, c * 0.1) - smooth(-12, -27, c) * 4.7
      : mix(c * 0.13, 1.6 + smooth(12, 21, c) * 1.6, smooth(6, 14, c)) + (fbm(x * 0.055, z * 0.055 + 30) - 0.5) * 3.2 * smooth(12, 26, c);
  h = mix(h, -6, smooth(76, 87, Math.max(Math.abs(x), Math.abs(z))));
  if (c > 8) h = mix(CAVE.floor, h, smooth(11, 16, Math.hypot(x + 7, z - 15)));
  const pd = pondDist(x, z);
  if (pd < POND.r + 5) h = mix(POND.level + 0.35, h, smooth(POND.r, POND.r + 5, pd));
  const md = Math.hypot(x - MOUNTAIN.x, z - MOUNTAIN.z) + (fbm(x * 0.1 + 5, z * 0.1) - 0.5) * 13 + (noise(x * 0.6, z * 0.6) - 0.5) * 1.3;
  const rough = (noise(x * 0.17, z * 0.17) - 0.5) * 1.8;
  h = mix(h, 9 + rough, smooth(29.8, 28.2, md));
  h = mix(h, 16 + rough, smooth(19.8, 18.2, md));
  h = mix(h, 24 + rough * 0.3, smooth(10.8, 9.2, md));
  if (pd < POND.r + 2.6) h = Math.max(h, POND.level + 0.32); // a bank all the way round
  if (pd < POND.r) h = Math.min(h, POND.level + 0.35 - smooth(0, 5, POND.r - pd) * 3.7);
  return mix(CAVE.floor, h, smooth(SKYLIGHT.r - 0.3, SKYLIGHT.r + 0.7, Math.hypot(x - SKYLIGHT.x, z - SKYLIGHT.z)));
}

// Beach and shallows, the same on every island.
const shore = (c, x, z, hills = 3.2) =>
  mix(
    c < 0
      ? Math.max(-1.3, c * 0.1) - smooth(-12, -27, c) * 4.7
      : mix(c * 0.13, 1.6 + smooth(12, 21, c) * 1.6, smooth(6, 14, c)) +
          (fbm(x * 0.055 + O, z * 0.055 + 30) - 0.5) * hills * smooth(12, 26, c),
    -6,
    smooth(76, 87, Math.max(Math.abs(x), Math.abs(z))),
  );
// Castle Isle: a hill in three stone terraces. Each is edged by a wall you can walk along, open where the path comes through.
export const TERRACES = [
  [27, 5.4],
  [18, 9.6],
  [9.5, 14],
]; // how far out, how high
export const hillDist = (x, z) =>
  Math.hypot(x - MOUNTAIN.x, z - MOUNTAIN.z) +
  Math.sin(Math.atan2(z - MOUNTAIN.z, x - MOUNTAIN.x) * 3 + 1) * 1.6 +
  (fbm(x * 0.05 + O, z * 0.05) - 0.5) * 7;
function castleShape(x, z) {
  let h = shore(inland(x, z), x, z);
  h = mix(2.7, h, smooth(9, 13, Math.hypot(x - VILLAGE.x, z - VILLAGE.z)));
  for (const [X, Z] of HOUSES) h = mix(2.7, h, smooth(4.2, 7, Math.hypot(x - X, z - Z)));
  const d = hillDist(x, z),
    way = smooth(3.2, 1.7, pathDist(x, z));
  for (const [r, top] of TERRACES) {
    const sheer = smooth(r + 0.45, r - 0.45, d),
      ramp = smooth(r + 5.5, r - 3.5, d);
    h = mix(h, top + (noise(x * 0.2, z * 0.2) - 0.5) * 0.5, mix(sheer, ramp, way));
    const wall = smooth(r - 0.1, r - 0.5, d) * smooth(r - 2.1, r - 1.7, d) * (1 - way),
      gone = smooth(0.62, 0.7, noise(x * 0.13 + r, z * 0.13));
    h += wall * 2.1 * (1 - gone);
  }
  return h;
}
function ringShape(x, z) {
  let h = shore(inland(x, z), x, z, 1.2);
  const bar = polyDist(PATHS[1], x, z);
  if (bar < 4) h = Math.max(h, mix(-0.22, -1.6, smooth(1.2, 3.4, bar))); // a sand bar you can wade along to the middle
  const far = Math.hypot(x - REEF.x, z - REEF.z) + (fbm(x * 0.09 + 31, z * 0.09 + 7) - 0.5) * 7;
  if (far < REEF.r && h < 0) {
    const bumps = (noise(x * 0.42 + 9, z * 0.42) - 0.4) * 1.5,
      garden = REEF.garden * smooth(REEF.r, REEF.r - 5, far),
      hole = (REEF.deep - REEF.garden) * smooth(REEF.hole + 2.2, REEF.hole - 0.6, far);
    h = Math.min(h, h * 0.25 - (garden + hole - bumps * smooth(REEF.r, REEF.r - 5, far) * (hole > 1 ? 0.3 : 1)) * smooth(0, -0.9, h));
  }
  return h;
}
function fireShape(x, z) {
  let h = shore(inland(x, z), x, z, 2.4);
  const d = Math.hypot(x - POND.x, z - POND.z) + (fbm(x * 0.09 + O, z * 0.09) - 0.5) * 7,
    pd = Math.hypot(x - POND.x, z - POND.z) + (noise(x * 0.35, z * 0.35) - 0.5) * 1.6;
  if (d < 38)
    h += 29 * Math.pow(1 - Math.max(0, d) / 38, 1.15) * smooth(38, 30, d) + (noise(x * 0.3, z * 0.3) - 0.5) * 1.1 * smooth(38, 28, d);
  if (pd < POND.r + 4) h = mix(POND.level + 0.4, h, smooth(POND.r + 0.5, POND.r + 4, pd));
  if (pd < POND.r + 1.6) h = Math.max(h, POND.level + 0.32);
  if (pd < POND.r) h = Math.min(h, POND.level + 0.35 - smooth(0, 4, POND.r - pd) * 3);
  return h;
}
// 1 on the open tundra, 0 in the forest, and in between where only small trees manage.
export const tundra = (x, z) =>
  smooth(TUNDRA.r + 2, TUNDRA.r - 9, Math.hypot(x - TUNDRA.x, z - TUNDRA.z) + (fbm(x * 0.07 + O, z * 0.07 + 3) - 0.5) * 11);
function pineShape(x, z) {
  let h = shore(inland(x, z), x, z, 3.8);
  h = mix(h, 2.5 + (fbm(x * 0.06 + O, z * 0.06) - 0.5) * 2.6, tundra(x, z) * smooth(9, 17, inland(x, z)));
  const d = Math.hypot(x - MOUNTAIN.x, z - MOUNTAIN.z) + (fbm(x * 0.1 + O, z * 0.1) - 0.5) * 11 + (noise(x * 0.6, z * 0.6) - 0.5) * 1.2,
    rough = (noise(x * 0.17 + O, z * 0.17) - 0.5) * 1.8;
  h = mix(h, 9.5 + rough, smooth(22.5, 20.8, d));
  h = mix(h, 17 + rough, smooth(14.2, 12.6, d));
  h = mix(h, 23.5 + rough * 0.3, smooth(7.4, 6, d));
  const e = Math.hypot(x - ICE.x, z - ICE.z);
  return e < ICE.r + 5 ? mix(ICE.y, h, smooth(ICE.r, ICE.r + 5, e)) : h;
}
// Blossom Isle: a hill in seven steps, with a pool on some of them.
const terraced = (x, z) => {
  let h = shore(inland(x, z), x, z, 1.6);
  const d = Math.hypot(x - MOUNTAIN.x, z - MOUNTAIN.z) + (fbm(x * 0.06 + O, z * 0.06) - 0.5) * 8,
    way = smooth(2.8, 1.6, pathDist(x, z));
  for (let k = 0; k < 7; k++) {
    const r = 31 - k * 4.3;
    h = mix(h, 4.2 + k * 1.9, mix(smooth(r + 0.35, r - 0.35, d), smooth(r + 2.4, r - 1.4, d), way));
    h += 0.28 * smooth(r - 0.1, r - 0.3, d) * smooth(r - 0.9, r - 0.7, d) * (1 - way);
  }
  return h;
};
export const POOLS =
  ID === 'blossom'
    ? [
        [0, 0, 2.2],
        [330, 12, 1.9],
        [150, 12, 1.9],
        [20, 22, 2.1],
        [100, 21, 2],
        [200, 22, 2.1],
        [51, 40, 4.4],
        [108, 38, 3.2],
        [190, 39, 3.2],
      ].map(([a, d, r]) => {
        const x = MOUNTAIN.x + Math.cos((a / 180) * Math.PI) * d,
          z = MOUNTAIN.z + Math.sin((a / 180) * Math.PI) * d;
        return { x, z, r, y: Math.max(1.6, terraced(x, z)), fill: 0, bloom: 0 };
      })
    : [];
export const poolAt = (x, z) => POOLS.find((q) => Math.hypot(q.x - x, q.z - z) < q.r + 0.1) || null;
function blossomShape(x, z) {
  let h = terraced(x, z);
  for (const q of POOLS) {
    const d = Math.hypot(x - q.x, z - q.z);
    if (d < q.r + 3) h = mix(q.y, h, smooth(q.r + 0.9, q.r + 2.6, d));
    if (d < q.r + 0.4) h = Math.min(h, mix(q.y - 0.75, q.y, smooth(q.r - 0.9, q.r + 0.1, d)));
  }
  return h;
}
const shape = { home: homeShape, castle: castleShape, ring: ringShape, fire: fireShape, pine: pineShape, blossom: blossomShape }[ID];

// Smooth boulders you can climb. Their domes are added on top of the ground in height().
export const boulders = [];
const grid = new Float32Array(GN * GN);
export const at = (i, j) => grid[Math.min(GN - 1, Math.max(0, j)) * GN + Math.min(GN - 1, Math.max(0, i))];
export function bare(x, z) {
  // ground without boulders
  const u = clamp((x + HALF) * RES, 0, GN - 1.001),
    v = clamp((z + HALF) * RES, 0, GN - 1.001),
    i = Math.floor(u),
    j = Math.floor(v),
    c = j * GN + i;
  const a = u - i,
    b = v - j;
  return (grid[c] * (1 - a) + grid[c + 1] * a) * (1 - b) + (grid[c + GN] * (1 - a) + grid[c + GN + 1] * a) * b;
}
const near = new Map();
export const dome = (b, d) => (d < b.r ? b.h * (1 - (d / b.r) ** 4) : 0);
export function height(x, z) {
  let h = bare(x, z);
  const list = near.get(Math.floor(x / 4) + ',' + Math.floor(z / 4));
  if (list)
    for (const b of list) {
      const d = Math.hypot(x - b.x, z - b.z);
      if (d < b.r) h = Math.max(h, b.y + dome(b, d));
    }
  return HOUSES.length && inTown(x, z, 6) ? Math.max(h, houseTop(x, z)) : h;
}

// A stream springs from the second tier, falls down the cliffs and feeds the pond. Points run downhill.
export const stream = [];
(function build() {
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) grid[j * GN + i] = shape(i / RES - HALF, j / RES - HALF);
  let y = 1e9;
  if (!HOME) for (let k = 0; k < 3; k++) stream.push({ x: FAR + k, z: FAR, y: -50 });
  if (HOME)
    for (let x = -4; x < POND.x; x += 0.25) {
      const z = -18.5 + Math.sin(x * 0.45) * 0.9;
      y = Math.max(POND.level, Math.min(y, bare(x, z) - 0.2));
      stream.push({ x, z, y });
      if (y <= POND.level || pondDist(x, z) < POND.r - 1) break;
    }
  const last = stream[stream.length - 1];
  if (HOME)
    for (let j = 0; j < GN; j++)
      for (let i = 0; i < GN; i++) {
        const x = i / RES - HALF,
          z = j / RES - HALF;
        if (x < -5.5 || x > last.x + 1 || z < -23 || z > -14) continue;
        let d = 9,
          s = null;
        for (const p of stream) {
          const e = Math.hypot(x - p.x, z - p.z);
          if (e < d) {
            d = e;
            s = p;
          }
        }
        if (d < 2) grid[j * GN + i] = mix(Math.min(grid[j * GN + i], s.y - 0.4), grid[j * GN + i], smooth(0.8, 2, d));
      }
  // Never let a boulder overhang a cliff edge.
  const seated = (x, z, r) => {
    for (let a = 0; a < 6.28; a += 0.52)
      if (bare(x + Math.cos(a) * (r + 0.5), z + Math.sin(a) * (r + 0.5)) < bare(x, z) - 0.6) return false;
    return true;
  };
  for (let bx = -8; bx < 8; bx++)
    for (let bz = -8; bz < 8; bz++) {
      const b = hash(bx + 300 + O, bz + 77);
      if (b < 0.66) continue;
      const x = (bx + 0.25 + hash(bx, bz) * 0.5) * 9,
        z = (bz + 0.25 + hash(bz, bx + 9) * 0.5) * 9;
      const r = 1.1 + (b - 0.66) * 3.4,
        c = inland(x, z);
      if (
        c < 5 ||
        pathDist(x, z) < r + 1.8 ||
        Math.hypot(x - SPAWN.x, z - SPAWN.z) < 7 ||
        pondDist(x, z) < POND.r + 2 ||
        caveS(x, z) < 3 ||
        slope(x, z) > 0.4 ||
        inTown(x, z, 3) ||
        HOUSES.some(([X, Z]) => Math.hypot(X - x, Z - z) < 6) ||
        (ID === 'ring' && Math.hypot(x, z) < 14) ||
        POOLS.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 5) ||
        (POOLS.length && Math.hypot(x - MOUNTAIN.x, z - MOUNTAIN.z) < 33)
      )
        continue;
      if (stream.some((p) => Math.hypot(p.x - x, p.z - z) < r + 2) || !seated(x, z, r) || Math.hypot(x - ICE.x, z - ICE.z) < ICE.r + r * 2)
        continue;
      const o = { x, z, r, h: r * (0.85 + hash(bz, bx) * 0.5), y: bare(x, z) - 0.15 };
      boulders.push(o);
      const a = hash(bx, bz + 5) * 6.28,
        x2 = x + Math.cos(a) * r,
        z2 = z + Math.sin(a) * r;
      if (r > 1.5 && seated(x2, z2, r * 0.6)) boulders.push({ x: x2, z: z2, r: r * 0.6, h: r * 0.5, y: bare(x2, z2) - 0.15 });
    }
  for (const b of boulders)
    for (let i = Math.floor((b.x - b.r) / 4); i <= Math.floor((b.x + b.r) / 4); i++)
      for (let j = Math.floor((b.z - b.r) / 4); j <= Math.floor((b.z + b.r) / 4); j++) {
        const k = i + ',' + j;
        if (!near.has(k)) near.set(k, []);
        near.get(k).push(b);
      }
})();

// The old stones by the lake: [x, z, height, broken]. An avenue leads from the path down to the water. ruins.js draws them.
export const pillars = !HOME
  ? []
  : [
      [17, -0.6, 3.9, 0],
      [21.6, -0.9, 3.9, 0],
      [17.9, -4.2, 2.4, 1],
      [22.4, -4.5, 3.3, 0],
      [18.7, -7.9, 3.4, 0],
      [23.6, -8.2, 1.5, 1],
      [35.4, -14.4, 2.9, 1],
      [36.6, -19.6, 3.6, 0],
      [15.6, -10.6, 2.2, 1],
      [30.6, -33.6, 3.2, 0],
      [27.2, -12.6, 2.2, 1],
    ];
export const SPRING = HOME ? { x: 8.9, z: -19.35 } : { x: FAR, z: FAR }; // where the stream goes over the edge above the lake: kept clear of trees
export const GUARDS = HOME
  ? [
      [16.5, 1.9],
      [22.4, 1.6],
    ]
  : ID === 'castle'
    ? [
        [19.2, 14.6],
        [14.2, 20.2],
      ]
    : []; // a pair of stone lion-dogs at the gate
// Old chests with something good in them, one or two on every island but Home: x, z, what is inside.
export const CHESTS = {
  blossom: [
    [-24, 12, { crystal: 2, ironbar: 3, pearl: 2 }],
    [26, -22, { copperbar: 4, metal: 3, wood: 6 }],
  ],
  pine: [[13, -27, { wool: 4, ironbar: 3, crystal: 2 }]],
  home: [[1.6, -19.9, { fountain: 1, pearl: 4, crystal: 4 }, 'low']],
  castle: [
    [-11, -13, { tidecharm: 1, ironbar: 2 }],
    [35.8, -4.6, { yam: 3, copperbar: 3 }],
  ],
  ring: [
    [-1.5, -2, { windcharm: 1, pearl: 2 }],
    [-4.6, -22.2, { wheel: 1, metal: 4, pearl: 2 }, true],
    [-12.4, -16.2, { crystal: 4, ironbar: 4, obsidian: 3 }, true],
  ],
  fire: [[-10, 32.5, { embercharm: 1, obsidian: 4 }]],
}[ID].map(([x, z, loot, where]) => ({ x, z, loot, deep: where === true, low: where === 'low' })); // deep: on the sea bed, by a wreck. low: in a cave
export const chestY = (c) => (c.low ? CAVE.floor : height(c.x, c.z));
// Old ships on the reef: one in the garden, one at the bottom of the blue hole.
export const WRECKS =
  ID === 'ring'
    ? [
        { x: -3.4, z: -24.4, turn: 0.35, tilt: 0.16, long: 7.4 },
        { x: -14.4, z: -17.6, turn: 2.2, tilt: -0.2, long: 6.2 },
      ]
    : [];
// Ruins you can rebuild: which one, where, which way it faces, how near you stand to work on it, and where its signpost goes. What they need is in sites.js.
export const SITES = {
  blossom: [],
  pine: [],
  home: [
    { key: 'hut', x: 25, z: 38, turn: 0.785, reach: 4.4, sign: [3.4, 1.2] },
    { key: 'garden', x: 24.5, z: 15.5, turn: 0.4, reach: 4.6, sign: [2.6, 3.2] },
    { key: 'gate', x: 19.3, z: -0.75, turn: 0.065, reach: 3, sign: [1.6, 2.4] },
    { key: 'lift', x: SHAFT.x - 0.1, z: SHAFT.z - 1.5, turn: 0.5, reach: 2.6, sign: [1.9, 0.9] },
  ],
  castle: [{ key: 'hall', x: MOUNTAIN.x, z: MOUNTAIN.z, turn: 0.72, reach: 5.4, sign: [3.4, 3.2] }],
  ring: [{ key: 'shack', x: 49, z: 4, turn: 0.785, reach: 4.4, sign: [2.6, 2.9] }],
  fire: [{ key: 'forge', x: 27, z: 19, turn: 0.785, reach: 4.2, sign: [2.9, 1.6] }],
}[ID];
// Standing stones on the islet in the middle of Ring Isle.
export const STONES =
  ID === 'ring'
    ? Array.from({ length: 7 }, (_, k) => {
        const a = (k / 7) * 6.283 + 1.25;
        return [Math.cos(a) * 5, Math.sin(a) * 5];
      })
    : [];
export const HUTS =
  ID === 'ring'
    ? [
        [-27, 22],
        [-33, 14],
        [15, -33],
        [33, 14],
      ]
    : []; // on stilts, out over the lagoon
// Big props you walk round, not through: raft, barrel, half a rowing boat (life.js), then the old stones (ruins.js).
export const solids = [
  [SPRING.x - 1.2, SPRING.z, 2],
  [SPRING.x + 0.8, SPRING.z, 1.7],
  ...GUARDS.map(([x, z]) => [x, z, 0.85]),
  ...pillars.map(([x, z]) => [x, z, 0.55]),
  [WELL.x, WELL.z, 0.95],
  ...STALLS.flatMap(([x, z, a]) => [-0.8, 0, 0.8].map((k) => [x + Math.cos(a) * k, z - Math.sin(a) * k, 0.7])),
  ...PLINTHS.map(([x, z]) => [x, z, 1.05]),
  ...YARD.map(([, x, z, , r]) => [x, z, r]),
  ...CHESTS.filter((c) => !c.low).map(({ x, z }) => [x, z, 0.5]),
  ...STONES.map(([x, z]) => [x, z, 0.5]),
  ...HUTS.map(([x, z]) => [x, z, 1.7]),
  ...SITES.flatMap((s) =>
    ['hut', 'shack', 'forge'].includes(s.key)
      ? [-1.2, 0, 1.2].map((k) => [s.x + Math.cos(s.turn) * k, s.z - Math.sin(s.turn) * k, s.key === 'forge' ? 1.5 : 1.75])
      : [],
  ),
  [SPAWN.x + 5, SPAWN.z + 3, 1.45],
  [SPAWN.x + 7.6, SPAWN.z + 0.6, 0.5],
  [WRECK.x, WRECK.z, 1.5],
]
  .filter(([x]) => x > -200)
  .map(([x, z, r]) => ({ x, z, r, y: bare(x, z) }));

// Slope as rise over run, and the direction uphill.
export function gradient(x, z, f = height, e = 0.3) {
  return [(f(x + e, z) - f(x - e, z)) / (2 * e), (f(x, z + e) - f(x, z - e)) / (2 * e)];
}
export function slope(x, z) {
  const [a, b] = gradient(x, z, bare);
  return Math.hypot(a, b);
}

// Standing in the cave's footprint and below its roof?
// By the waterfall the cliff leans, so on its face you are outside until you are right down at the bottom.
export const underRoof = (x, y, z) =>
  hollow(x, z) < 0 && y < caveCeil(x, z) && (!nearGrotto(x, z) || y < CAVE.floor + 0.6 || y < bare(x, z) - 0.6);
// Same, but only where there really is rock overhead (not outside the mouth or under the skylight).
export const inCave = (x, y, z) => underRoof(x, y, z) && bare(x, z) > caveCeil(x, z);
// The surface you stand on, or would land on when falling from y.
export const ground = (x, y, z) => (underRoof(x, y, z) && (!nearGrotto(x, z) || bare(x, z) > CAVE.floor) ? CAVE.floor : height(x, z));
// The stretch of stream at this spot: its surface, and how steeply it drops there. Nothing if there is no stream.
export function streamAt(x, z) {
  if (!HOME || x < -5 || x > POND.x || z < -21 || z > -16) return null;
  const i = Math.max(1, Math.min(stream.length - 2, Math.round((x + 4) / 0.25)));
  let best = null,
    near = 1.25;
  for (let k = Math.max(0, i - 5); k <= Math.min(stream.length - 1, i + 5); k++) {
    const d = Math.hypot(stream[k].x - x, stream[k].z - z);
    if (d < near) {
      near = d;
      best = k;
    }
  }
  return best === null
    ? null
    : { y: stream[best].y, drop: stream[Math.max(0, best - 1)].y - stream[Math.min(stream.length - 1, best + 1)].y };
}
export const inFalls = (x, z) => (streamAt(x, z)?.drop ?? 0) > 0.55;
// y: how high he is, so the stream overhead does not count when he is in the room underneath it.
export const waterAt = (x, z, y = 99) => {
  if (y < 7 && nearGrotto(x, z) && underRoof(x, y, z)) return SEA;
  if (POOLS.length) {
    const q = poolAt(x, z);
    if (q) return q.fill > 0.02 ? q.y - 0.75 + q.fill * 0.68 : SEA;
  }
  if (Math.hypot(x - POND.x, z - POND.z) < POND.r + 2) return POND.level;
  const s = streamAt(x, z);
  return s && s.drop < 0.3 ? s.y : SEA;
};

// How sandy / jungly / path-like / rocky each grid point is (0-255 each). Plain grass is what is left.
export const splat = new Uint8Array(GN * GN * 4);
for (let j = 0; j < GN; j++)
  for (let i = 0; i < GN; i++) {
    const x = i / RES - HALF,
      z = j / RES - HALF,
      k = (j * GN + i) * 4,
      c = inland(x, z),
      high = at(i, j) > (HOME ? 6 : 4.6),
      pd = pondDist(x, z);
    splat[k] = 255 * Math.max(high ? 0 : 1 - smooth(11, 14.5, c - noise(x * 0.2, z * 0.2) * 3), 1 - smooth(POND.r - 0.5, POND.r + 1.4, pd));
    splat[k + 1] = 255 * smooth(0.44, 0.58, fbm(x * 0.07 + 90 + O, z * 0.07));
    splat[k + 2] = 255 * Math.max(1 - smooth(0.9, 1.9, pathDist(x, z) + (noise(x * 0.5, z * 0.5) - 0.5)), trodden(x, z));
    splat[k + 3] =
      255 *
      (LAVA
        ? smooth(6, 10, at(i, j) + noise(x * 0.3, z * 0.3) * 4)
        : ID === 'castle' && at(i, j) > 4.6
          ? smooth(0.4, 0.5, noise(x * 0.24, z * 0.24))
          : high
            ? smooth(0.6, 0.72, noise(x * 0.16, z * 0.16))
            : 0);
  }

// What is underfoot: sets the sound of a step and whether it leaves a print.
export function surface(x, y, z) {
  if (waterAt(x, z, y) - y > 0.08) return 'water';
  if (underRoof(x, y, z) || height(x, z) - bare(x, z) > 0.1 || slope(x, z) > 1) return 'stone';
  const k = (Math.round((clamp(z, -HALF, HALF) + HALF) * RES) * GN + Math.round((clamp(x, -HALF, HALF) + HALF) * RES)) * 4;
  if (ID === 'pine') return onIce(x, z) ? 'ice' : splat[k + 2] > 127 ? 'path' : splat[k + 3] > 140 ? 'stone' : 'snow';
  return splat[k] > 127 ? 'sand' : splat[k + 2] > 127 ? 'path' : splat[k + 3] > 140 ? 'stone' : 'grass';
}
export const wildness = (x, z) =>
  splat[(Math.round((clamp(z, -HALF, HALF) + HALF) * RES) * GN + Math.round((clamp(x, -HALF, HALF) + HALF) * RES)) * 4 + 1] / 255;
