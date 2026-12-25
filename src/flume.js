// Where Blossom Isle's flumes run, worked out from the shape of the hill. No graphics, and nothing but the land is needed for it.
import { ID } from './isles.js';
import { MOUNTAIN, POOLS, height, pathDist } from './world.js';

export const WET = ID === 'blossom';
const hyp = Math.hypot,
  RAD = Math.PI / 180;
export const HILL = 36; // the trees this near the top wait for the water
export const STEP = 0.5; // how far apart the points of a flume are
// from and to: which pools. weave: how far it swings from side to side on the way. at: the angle it leaves by. mend: what a broken one needs.
const LINKS = [
  { from: 0, to: 1, at: 205 },
  { from: 0, to: 2, at: 72 },
  { from: 1, to: 3, at: 345 },
  { from: 2, to: 4, at: 128, mend: { wood: 4, fibre: 2 } },
  { from: 2, to: 5, at: 172 },
  { from: 3, to: 6, at: 32, weave: 9 },
  { from: 4, to: 7, at: 94, weave: 12 },
  { from: 5, to: 8, at: 206, weave: 13, mend: { wood: 4, fibre: 2 } },
];
const polar = (x, z) => [Math.atan2(z - MOUNTAIN.z, x - MOUNTAIN.x) / RAD, hyp(x - MOUNTAIN.x, z - MOUNTAIN.z)],
  near = (a, b) => a - Math.round((a - b) / 360) * 360,
  soft = (t) => t * t * (3 - 2 * t);
function lay({ from, to, at, weave = 0 }) {
  const A = POOLS[from],
    B = POOLS[to];
  let [a0, r0] = polar(A.x, A.z);
  const [a1, r1] = polar(B.x, B.z);
  // It leaves the rim of the upper pool, winds round the hill, and comes over the rim of the lower one.
  const sx = from ? A.x + Math.cos(at * RAD) * (A.r + 0.1) : MOUNTAIN.x + Math.cos(at * RAD) * (A.r + 0.1),
    sz = from ? A.z + Math.sin(at * RAD) * (A.r + 0.1) : MOUNTAIN.z + Math.sin(at * RAD) * (A.r + 0.1);
  [a0, r0] = polar(sx, sz);
  const end = near(a1, a0),
    raw = [];
  for (let i = 0; i <= 160; i++) {
    const t = i / 160,
      a = (a0 + (end - a0) * soft(t) * 0.55 + (end - a0) * t * 0.45 + Math.sin(t * Math.PI * 3) * Math.sin(t * Math.PI) * weave) * RAD,
      r = r0 + (r1 - r0) * t;
    raw.push([MOUNTAIN.x + Math.cos(a) * r, MOUNTAIN.z + Math.sin(a) * r]);
  }
  // Even steps, stopping just inside the lower pool.
  const pts = [{ x: raw[0][0], z: raw[0][1] }];
  for (const [x, z] of raw) {
    let q = pts[pts.length - 1];
    while (hyp(x - q.x, z - q.z) >= STEP) {
      const d = hyp(x - q.x, z - q.z);
      q = { x: q.x + ((x - q.x) / d) * STEP, z: q.z + ((z - q.z) / d) * STEP };
      pts.push(q);
    }
    if (hyp(q.x - B.x, q.z - B.z) < B.r - 0.5) break;
  }
  // Always downhill, clear of the ground, and high enough to walk under where it crosses the path.
  const n = pts.length,
    low = pts.map((q, i) => Math.max(height(q.x, q.z), i ? -9 : A.y) + (pathDist(q.x, q.z) < 2.2 ? 2.7 : 0.28)),
    top = A.y + 0.32;
  low[n - 1] = low[n - 2] = low[n - 3] = B.y + 0.35;
  const y = low.slice();
  for (let i = n - 2; i >= 0; i--) y[i] = Math.max(low[i], y[i + 1] + 0.02);
  for (let k = 0; k < 14; k++) for (let i = 1; i < n - 1; i++) y[i] = Math.max(low[i], (y[i - 1] + y[i + 1]) / 2);
  for (let i = 0; i < n; i++) y[i] = Math.min(y[i], top - i * 0.004);
  for (let i = n - 2; i >= 0; i--) y[i] = Math.max(y[i], y[i + 1] + 0.004);
  pts.forEach((q, i) => (q.y = y[i]));
  return pts;
}
export const RUNS = WET ? LINKS.map((l, i) => ({ ...l, i, pts: lay(l), open: false, front: 0 })) : [];
for (const u of RUNS) u.long = (u.pts.length - 1) * STEP;
export const ALL = (1 << LINKS.length) - 1;
