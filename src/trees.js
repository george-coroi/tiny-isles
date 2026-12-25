// Where plants and fruit stand. No graphics: the movement rules need the trunks and the fruit.
import { ID, HOME, LAVA, COLD } from './isles.js';
import {
  SITES,
  CHESTS,
  HOUSES,
  inTown,
  POOLS,
  DEN,
  hillDist,
  TERRACES,
  rng,
  noise,
  height,
  slope,
  gradient,
  inland,
  splat,
  GN,
  RES,
  HALF,
  pathDist,
  SPAWN,
  MOUNTAIN,
  POND,
  SKYLIGHT,
  SPRING,
  boulders,
  solids,
  stream,
  caveS,
  ICE,
  tundra,
} from './world.js';
import { RUNS } from './flume.js';
// kind, x, z, y, s: size, r: trunk radius, h: trunk height, lean: which way the top leans (angle), bend: how far it leans
export const trees = [];
export const fruit = []; // { kind, x, z, y }
// Room for the pools and the flumes.
const onFlume = (x, z, room) =>
  POOLS.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 1 + room * 0.7) ||
  RUNS.some((u) => u.pts.some((q, i) => i % 3 === 0 && Math.hypot(q.x - x, q.z - z) < 0.9 + room * 0.62));
const r = rng({ home: 11, castle: 21, ring: 31, fire: 41, pine: 51, blossom: 61 }[ID]);
const weight = (x, z, k) => splat[(Math.round((z + HALF) * RES) * GN + Math.round((x + HALF) * RES)) * 4 + k] / 255;

// Trunk radius, trunk height [least, most], and how much room the crown wants.
export const KINDS = {
  palm: { r: 0.28, h: [4.6, 6.8], room: 2.4 },
  banana: { r: 0.24, h: [1.1, 1.8], room: 1.6 },
  fern: { r: 0.22, h: [1.4, 2.6], room: 1.6 },
  broad: { r: 0.42, h: [2.7, 3.8], room: 2.7 },
  gold: { r: 0.36, h: [2.1, 2.9], room: 2.2 },
  giant: { r: 0.8, h: [7.4, 9], room: 4.2 },
  pine: { r: 0.36, h: [5.2, 8.4], room: 2.1 },
  dwarf: { r: 0.2, h: [1.5, 2.7], room: 1.5 },
};
const TALL = new Set(['palm', 'broad', 'gold', 'giant', 'pine']);
const pick = (...list) => {
  let n = r();
  for (const [kind, share] of list) if ((n -= share) < 0) return kind;
  return list[0][0];
};

// The game opens looking towards (-1, -1). Is (x, z) in the strip where a tall crown would stand in front of a spot?
const inFront = (x, z, spot, from, to, half) => {
  const a = (x - spot.x + z - spot.z) * Math.SQRT1_2,
    b = (x - spot.x - z + spot.z) * Math.SQRT1_2;
  return a > from && a < to && Math.abs(b) < half;
};
const MOUTH = { x: -9, z: 8.5 };
// Clear of paths, water, rocks and the places that must stay open?
export function open(x, z, room = 1) {
  const h = height(x, z);
  if (
    (LAVA && h > 9) ||
    (ID === 'castle' &&
      TERRACES.some(([d]) => {
        const e = hillDist(x, z) - d;
        return e > -3 && e < 1.2;
      })) ||
    inTown(x, z) ||
    onFlume(x, z, room) ||
    Math.hypot(DEN.x - 0.5 - x, DEN.z - z) < 4.5 + room * 0.5 ||
    HOUSES.some(([X, Z]) => Math.hypot(X - x, Z - z) < 5 + room * 0.5) ||
    (ID === 'ring' && Math.hypot(x, z) < 11)
  )
    return false; // bare lava slopes, castle walls, houses, the islet
  if (SITES.some((s) => Math.hypot(s.x - x, s.z - z) < 4.6 + room * 0.6)) return false; // room round the ruins
  return (
    h > 0.6 &&
    slope(x, z) < 0.45 &&
    pathDist(x, z) > 1.5 + room * 0.45 &&
    !(h < 8 && caveS(x, z) < 1) &&
    Math.hypot(x - SPAWN.x - 2, z - SPAWN.z - 2) > 6 + room &&
    Math.hypot(x + 7, z - 11) > 6 + room &&
    Math.hypot(x - POND.x, z - POND.z) > POND.r + 1.2 + room * 0.5 &&
    Math.hypot(x - SKYLIGHT.x, z - SKYLIGHT.z) > 3 + room * 0.4 &&
    Math.hypot(x - SPRING.x, z - SPRING.z) > 4.2 + room * 0.4 &&
    !solids.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + 0.7 + room * 0.45) &&
    !boulders.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + 0.6) &&
    !stream.some((p) => Math.hypot(p.x - x, p.z - z) < 1.6 + room * 0.35)
  );
}

function add(kind, x, z, s = 0.85 + r() * 0.4) {
  const K = KINDS[kind],
    beach = inland(x, z) < 13,
    [a, b] = gradient(x, z, inland, 2); // beach palms lean out to sea
  trees.push({
    kind,
    x,
    z,
    y: height(x, z),
    s,
    r: K.r * (kind === 'palm' ? 1 : s),
    h: K.h[0] + (K.h[1] - K.h[0]) * r(),
    room: K.room * s,
    lean: beach ? Math.atan2(-b, -a) + (r() - 0.5) * 1.3 : r() * 6.283,
    bend: kind === 'palm' ? (beach ? 1.5 : 0.7) + r() * 1.1 : r() * 0.35,
  });
}

if (HOME) add('gold', MOUNTAIN.x, MOUNTAIN.z, 1.7); // the landmark on the summit
const MOST = { home: 330, castle: 260, ring: 170, fire: 190, pine: 250, blossom: 330 }[ID];
for (let n = 0; n < 7000 && trees.length < MOST; n++) {
  const x = (r() - 0.5) * 128,
    z = (r() - 0.5) * 128;
  const sand = weight(x, z, 0) > 0.5,
    wild = weight(x, z, 1),
    roll = r();
  if (
    roll > (sand ? (ID === 'ring' ? 0.3 : 0.15) + 0.85 * Math.max(0, noise(x * 0.13, z * 0.13) * 2 - 0.7) : 0.35 + wild * 0.65) ||
    weight(x, z, 3) > 0.5
  )
    continue;
  let kind = sand
    ? pick(['palm', 0.93], ['banana', 0.07])
    : wild > 0.5
      ? pick(['broad', 0.33], ['palm', 0.19], ['banana', 0.15], ['fern', 0.13], ['giant', 0.11], ['gold', 0.09])
      : pick(['palm', 0.36], ['broad', 0.24], ['gold', 0.18], ['banana', 0.14], ['fern', 0.08]);
  // A tall crown hides the ground about 1.3 times its height behind it: keep the paths in view.
  if (TALL.has(kind) && pathDist(x - 4.2, z - 4.2) < 2.4) kind = r() < 0.5 ? 'banana' : 'fern';
  if (LAVA && kind === 'gold') kind = 'fern';
  if (ID === 'blossom') kind = sand ? 'palm' : r() < 0.66 ? 'broad' : r() < 0.85 ? 'gold' : 'fern';
  if (COLD) {
    // Tall pines, then small bent ones where the forest gives up, then open ground.
    const t = tundra(x, z);
    if (t > 0.75 && r() < 0.94) continue;
    kind = t > 0.2 || height(x, z) > 15 ? 'dwarf' : pathDist(x - 4.2, z - 4.2) < 2.4 ? 'dwarf' : 'pine';
    if (Math.hypot(x - ICE.x, z - ICE.z) < ICE.r + 1.5 || inFront(x, z, ICE, 0, ICE.r + 9, 5)) continue;
  }
  const room = KINDS[kind].room;
  if (!open(x, z, room)) continue;
  if (TALL.has(kind) && (inFront(x, z, SPAWN, 0, 14, 5) || inFront(x, z, MOUTH, 0, 12, 4) || inFront(x, z, POND, 0, POND.r + 9, 6)))
    continue;
  if (ID === 'castle' && height(x, z) > 4.6) kind = r() < 0.5 ? 'gold' : r() < 0.6 ? 'fern' : 'broad';
  if (TALL.has(kind) && height(x, z) > 20 && inFront(x, z, MOUNTAIN, -4, 14, 8)) continue; // an open view from the top
  if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < (t.room + room) * (0.78 - wild * 0.16))) continue;
  add(kind, x, z);
  // Coconut palms like company.
  if (kind === 'palm' && r() < 0.45) {
    const a = r() * 6.283,
      d = 1 + r() * 0.5,
      X = x + Math.cos(a) * d,
      Z = z + Math.sin(a) * d;
    if (open(X, Z, 1.6)) {
      add('palm', X, Z);
      const t = trees[trees.length - 1];
      t.h *= 0.78;
      t.lean += 1.4;
    }
  }
}

// Ripe fruit on the ground beside the plants it fell from, spread over the island, some near the start.
const FALLS = { palm: 'coconut', banana: 'banana', broad: 'mango' };
const order = trees
  .filter((t) => FALLS[t.kind])
  .map((t) => [Math.hypot(t.x - SPAWN.x, t.z - SPAWN.z) < 17 ? 0 : 1 + r(), t])
  .sort((a, b) => a[0] - b[0]);
for (const [, t] of order) {
  if (fruit.length >= 26) break;
  const kind = FALLS[t.kind];
  if (fruit.filter((f) => f.kind === kind).length >= 10) continue;
  for (let k = 0; k < 6; k++) {
    const a = r() * 6.283,
      d = t.r + 0.9 + r() * 0.8,
      x = t.x + Math.cos(a) * d,
      z = t.z + Math.sin(a) * d;
    if (
      height(x, z) < 0.5 ||
      slope(x, z) > 0.35 ||
      height(x, z) - t.y > 0.6 ||
      boulders.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + 0.5) ||
      trees.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.6)
    )
      continue;
    if (
      stream.some((p) => Math.hypot(p.x - x, p.z - z) < 1.8) ||
      Math.hypot(x - POND.x, z - POND.z) < POND.r + 1 ||
      fruit.some((f) => Math.hypot(f.x - x, f.z - z) < 8)
    )
      continue;
    fruit.push({ kind, x, z, y: height(x, z) });
    break;
  }
}
// Is there a trunk within d of this spot?
export const solidAt = (x, z, d) => trees.some((t) => Math.abs(t.x - x) < t.r + d && Math.abs(t.z - z) < t.r + d);
