// Inside the beach hut: what stands where, walking about, and moving things. Pure rules, no graphics.
import { ITEMS, add, makePack } from './items.js';
import { walk } from './mine.js';
import { clamp } from './world.js';
import { oneOnly } from './base.js';

export const W = 11,
  D = 8,
  WAY = { x: 7.5, z: 0 },
  POT = { x: 10.3, z: 0.55 }; // WAY: the door, in the back wall. POT: the paint pots beside it
export const WALLS = ['Wood', 'White', 'Sea blue', 'Leaf green', 'Coral', 'Bamboo'],
  FLOORS = ['Boards', 'Dark boards', 'Woven mat', 'Stone', 'Blue tiles'];
const flat = (kind) => kind === 'rug',
  hyp = Math.hypot;
// Width and depth on the floor, for the way it is turned.
export const size = (kind, turn = 0) => {
  const [w, d] = ITEMS[kind].size;
  return turn % 2 ? [d, w] : [w, d];
};
export const newRoom = (store) => ({
  wall: 0,
  floor: 0,
  version: 0,
  things: [
    { kind: 'bed', x: 1.25, z: 1.5, turn: 0 },
    { kind: 'stash', x: 3.5, z: 0.5, turn: 0, level: 1, store: store || makePack() },
  ],
});
export function fits(room, kind, x, z, turn, except = null, him = null) {
  const [w, d] = size(kind, turn);
  if (x - w / 2 < 0.05 || z - d / 2 < 0.05 || x + w / 2 > W - 0.05 || z + d / 2 > D - 0.05) return false;
  if (!flat(kind)) {
    if (Math.abs(x - WAY.x) < w / 2 + 0.75 && z - d / 2 < 1.3) return false;
    if (Math.abs(x - POT.x) < w / 2 + 0.4 && z - d / 2 < 1) return false;
    if (him && Math.abs(x - him.x) < w / 2 + 0.24 && Math.abs(z - him.z) < d / 2 + 0.24) return false;
  }
  return room.things.every((t) => {
    if (t === except || flat(t.kind) !== flat(kind)) return true;
    const [a, b] = size(t.kind, t.turn);
    return Math.abs(t.x - x) >= (a + w) / 2 - 0.02 || Math.abs(t.z - z) >= (b + d) / 2 - 0.02;
  });
}
// Where something would go: just in front of him, a quarter of a step at a time. If it will not fit there it tries a little to each side.
export function spotIn(room, p, kind, turn, except = null) {
  const [w, d] = size(kind, turn),
    s = Math.sin(p.face),
    c = Math.cos(p.face),
    away = 0.42 + Math.min(w / 2 / Math.max(0.01, Math.abs(s)), d / 2 / Math.max(0.01, Math.abs(c))),
    snap = (v) => Math.round(v * 4) / 4,
    x = clamp(snap(p.x + s * away), w / 2 + 0.06, W - w / 2 - 0.06),
    z = clamp(snap(p.z + c * away), d / 2 + 0.06, D - d / 2 - 0.06);
  for (const [a, b] of [
    [0, 0],
    [0.25, 0],
    [-0.25, 0],
    [0, 0.25],
    [0, -0.25],
    [0.5, 0],
    [-0.5, 0],
    [0, 0.5],
    [0, -0.5],
  ])
    if (fits(room, kind, x + a, z + b, turn, except, p)) return { x: x + a, z: z + b, turn, ok: true };
  return { x, z, turn, ok: false };
}
export function putIn(room, p, bag, i, spot) {
  const o = bag[i];
  if (!o || !ITEMS[o.kind].place || !spot.ok) {
    p.events.push('noroom');
    return false;
  }
  if (oneOnly(room, o.kind)) {
    p.events.push('oneonly');
    return false;
  }
  room.things.push({ kind: o.kind, x: spot.x, z: spot.z, turn: spot.turn, ...(o.kind === 'chest' ? { store: makePack() } : {}) });
  bag[i] = null;
  room.version++;
  p.events.push('built');
  return true;
}
export function shiftTo(room, p, t, spot) {
  if (!spot.ok) {
    p.events.push('noroom');
    return false;
  }
  Object.assign(t, { x: spot.x, z: spot.z, turn: spot.turn });
  room.version++;
  p.events.push('built');
  return true;
}
export function takeUp(room, p, t) {
  if (t.store?.some(Boolean) || t.job?.n || t.job?.done) {
    p.events.push('notempty');
    return false;
  }
  if (!add(p.pack, t.kind)) {
    p.events.push('full');
    return false;
  }
  room.things.splice(room.things.indexOf(t), 1);
  room.version++;
  p.events.push('put');
  return true;
}
// Huts from before there were stashes: the first chest becomes one, where it stands or as near as it will go.
export function settle(room) {
  if (room.things.some((t) => t.kind === 'stash')) return;
  const i = room.things.findIndex((t) => t.kind === 'chest'),
    old = room.things[i],
    store = old?.store || makePack(),
    at = old || { x: 3.5, z: 0.5, turn: 0 };
  const spots = [[at.x, at.z]];
  for (let z = 0.5; z < D; z += 0.25) for (let x = 1; x < W; x += 0.25) spots.push([x, z]);
  spots.sort((a, b) => hyp(a[0] - at.x, a[1] - at.z) - hyp(b[0] - at.x, b[1] - at.z));
  for (const [x, z] of spots)
    for (const turn of [at.turn, 0, 1])
      if (fits(room, 'stash', x, z, turn, old)) {
        if (old) room.things.splice(i, 1);
        room.things.push({ kind: 'stash', x, z, turn, level: 1, store });
        return;
      }
}
// Carries a bench, furnace or chest in from outside with everything still in it.
export function moveIn(room, p, b) {
  if (oneOnly(room, b.kind)) {
    p.events.push('oneonly');
    return false;
  }
  for (let z = 0.5; z < D; z += 0.25)
    for (let x = 0.5; x < W; x += 0.25)
      if (fits(room, b.kind, x, z, 0)) {
        p.built.splice(p.built.indexOf(b), 1);
        room.things.push({ kind: b.kind, x, z, turn: 0, ...(b.store ? { store: b.store } : {}), ...(b.job ? { job: b.job } : {}) });
        room.version++;
        p.events.push('built');
        return true;
      }
  p.events.push('noroom');
  return false;
}
// One step inside. Returns 'out' if he walks through the door.
export function stepRoom(room, p, input, dt, carried = null) {
  walk(p, input, dt);
  let x = clamp(p.x + p.vx * dt, 0.34, W - 0.34),
    z = p.z + p.vz * dt;
  const door = Math.abs(x - WAY.x) < 0.6;
  if (door && z < 0.2 && p.vz < -0.5) return 'out';
  z = clamp(z, door ? 0.1 : 0.34, D - 0.34);
  for (let k = 0; k < 3; k++)
    for (const t of room.things) {
      if (flat(t.kind) || t === carried) continue;
      const [w, d] = size(t.kind, t.turn),
        a = w / 2 + 0.24,
        b = d / 2 + 0.24,
        u = x - t.x,
        v = z - t.z;
      if (Math.abs(u) >= a || Math.abs(v) >= b) continue;
      if (a - Math.abs(u) < b - Math.abs(v)) x = t.x + (u < 0 ? -a : a);
      else z = t.z + (v < 0 ? -b : b);
    }
  x = clamp(x, 0.34, W - 0.34);
  z = clamp(z, 0.1, D - 0.34);
  if (
    room.things.some((t) => {
      if (flat(t.kind) || t === carried) return false;
      const [w, d] = size(t.kind, t.turn);
      return Math.abs(x - t.x) < w / 2 + 0.2 && Math.abs(z - t.z) < d / 2 + 0.2;
    })
  ) {
    x = p.x;
    z = p.z;
  }
  p.moved += hyp(x - p.x, z - p.z);
  p.x = x;
  p.z = z;
  p.swing = (p.swing ?? 9) + dt;
  if (input.hit && p.swing > 0.42) p.swing = 0;
  return null;
}
// What he could use: the closest thing, best if he is facing it. A rug only counts when nothing else is near.
export function reachIn(room, p) {
  let best = null,
    least = 9;
  const s = Math.sin(p.face),
    c = Math.cos(p.face);
  for (const t of room.things) {
    const [w, d] = size(t.kind, t.turn),
      u = clamp(p.x, t.x - w / 2, t.x + w / 2) - p.x,
      v = clamp(p.z, t.z - d / 2, t.z + d / 2) - p.z,
      e = hyp(u, v);
    if (e > 0.95) continue;
    const m = hyp(t.x - p.x, t.z - p.z) || 1,
      cost = e + (1 - ((t.x - p.x) * s + (t.z - p.z) * c) / m) * 0.45 + (flat(t.kind) ? 2 : 0);
    if (cost < least) {
      least = cost;
      best = t;
    }
  }
  return best;
}
