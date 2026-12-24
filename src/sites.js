// Ruins you can rebuild, one stage at a time, and what each does for you once it stands again. Pure rules, no graphics.
import { ID } from './isles.js';
import { SITES as PLACES_, height, underRoof, CAVE } from './world.js';
import { ITEMS, EXTRA, add, count, spend, gain } from './items.js';
import { newRoom } from './room.js';
import { sleep } from './sky.js';
import { MOST } from './glow.js';

// need: what each of the three stages takes. gives: what you get at the end. perk: works everywhere, for good.
const PLANS = {
  hut: {
    name: 'Beach hut',
    text: 'Four posts and half a floor. It must have been a good place to wake up.',
    gives: 'A home of your own to go into, sleep in and decorate.',
    need: [
      { stick: 10, fibre: 6 },
      { wood: 10, stone: 6 },
      { wood: 8, clay: 6, fibre: 6 },
    ],
    steps: ['Floor and frame', 'Walls and a door', 'Roof and porch'],
  },
  garden: {
    name: 'Old garden',
    text: 'Somebody used to grow things here.',
    gives: 'Six beds to grow your own food in.',
    need: [
      { stone: 8, clay: 4 },
      { wood: 6, stick: 6 },
      { copperbar: 2, seagrass: 4 },
    ],
    steps: ['Six stone beds', 'A fence', 'A copper spout'],
  },
  gate: {
    name: 'Stone gate',
    text: 'The carvings are warm to the touch.',
    gives: 'Step through to anywhere important on the island.',
    need: [
      { stone: 10, wood: 4 },
      { clay: 8, copperbar: 2 },
      { crystal: 2, shell: 6 },
    ],
    steps: ['Clear and prop it up', 'A new roof', 'Set the crystals'],
  },
  lift: {
    name: 'Mine lift',
    text: 'A winch, a wheel and no rope.',
    gives: 'Ride straight down to any level you have reached.',
    need: [
      { wood: 8, fibre: 6 },
      { wood: 6, metal: 3 },
      { ironbar: 3, copperbar: 2 },
    ],
    steps: ['The frame', 'The wheel', 'The cage'],
  },
  hall: {
    name: 'Castle hall',
    text: 'You can see the whole island from up here.',
    gives: 'An armoury that mends all your tools for nothing, and a grip that makes every climb a third easier.',
    perk: true,
    need: [
      { stone: 12, wood: 8 },
      { clay: 10, wood: 8 },
      { ironbar: 2, pearl: 2 },
    ],
    steps: ['Raise the posts', 'A red tiled roof', 'Banners and racks'],
  },
  shack: {
    name: 'Fishing shack',
    text: 'It still smells of fish.',
    gives: 'Fish bite twice as fast, on every island, and you learn how to dive.',
    perk: true,
    need: [
      { wood: 8, fibre: 8 },
      { stick: 10, seagrass: 6 },
      { shell: 8, copperbar: 2 },
    ],
    steps: ['Floor and frame', 'Walls and nets', 'Roof and racks'],
  },
  forge: {
    name: 'Black forge',
    text: 'Built where the ground is always hot.',
    gives: 'Every furnace works twice as fast, and hot air over a fire lifts your glider.',
    perk: true,
    need: [
      { stone: 14, clay: 6 },
      { obsidian: 6, coal: 6 },
      { ironbar: 4, crystal: 2 },
    ],
    steps: ['The walls', 'The chimney', 'Light the fire'],
  },
};
export const KEYS = Object.keys(PLANS),
  plan = (key) => PLANS[key],
  SITES = PLACES_.map((s) => ({ ...s, ...PLANS[s.key] })),
  DONE = 3;
export const stage = (p, key) => p.sites[key] || 0,
  finished = (p, key) => stage(p, key) >= DONE;
// Building takes time, and goes on while he is away. p.works: key -> seconds left
export const BUILD_TIME = [30, 90, 180],
  working = (p, key) => p.works?.[key] || 0,
  howLong = (secs) =>
    secs < 60 ? `${Math.ceil(secs)} s` : `${Math.floor(secs / 60)} min${Math.ceil(secs % 60) ? ` ${Math.ceil(secs % 60)} s` : ''}`;
export const needs = (p, s) => s.need[stage(p, s.key)] || null,
  canBuild = (p, s) => {
    const n = needs(p, s);
    return !!n && !working(p, s.key) && Object.entries(n).every(([k, v]) => count(p.pack, k) >= v);
  };
export function build(p, s) {
  if (!canBuild(p, s)) return false;
  for (const [k, v] of Object.entries(needs(p, s))) spend(p.pack, k, v);
  (p.works ??= {})[s.key] = BUILD_TIME[stage(p, s.key)];
  p.events.push('started');
  return true;
}
export function stepWorks(p, dt) {
  for (const k in p.works)
    if ((p.works[k] -= dt) <= 0) {
      delete p.works[k];
      raiseUp(
        p,
        SITES.find((s) => s.key === k),
      );
    }
}
function raiseUp(p, s) {
  p.sites[s.key] = stage(p, s.key) + 1;
  p.events.push('raised');
  if (finished(p, s.key)) {
    if (s.perk && !p.perks.includes(s.key)) p.perks.push(s.key);
    if (p.max < MOST) p.max += 20;
    p.health = p.max;
    p.events.push('heart', 'restored');
    if (s.key === 'hut') p.room ??= newRoom();
    if (s.key === 'garden') p.beds ??= Array(6).fill(null);
  }
}
// The site he is standing by, or null.
export function siteNear(p) {
  let best = null;
  for (const s of SITES) {
    const d = Math.hypot(s.x - p.x, s.z - p.z),
      y = s.key === 'lift' ? CAVE.floor : height(s.x, s.z);
    if (
      d < Math.max(s.reach, finished(p, s.key) ? 0 : Math.hypot(...s.sign) + 1.5) &&
      Math.abs(y - p.y) < 2.2 &&
      (s.key !== 'lift' || underRoof(p.x, p.y, p.z)) &&
      (!best || d < best.d)
    )
      best = { ...s, y, d };
  }
  return best;
}

// ---- The hut's bed, the hall's armoury ----
export function rest(p) {
  sleep(p);
  p.health = p.max;
  p.stamina = 100;
  p.tired = false;
  p.buff = { kind: 'rested', left: EXTRA.rested.lasts };
  p.events.push('rested');
}
export function mendAll(p) {
  let n = 0;
  for (const o of [...p.pack, ...p.off])
    if (o && ITEMS[o.kind].uses && o.wear < ITEMS[o.kind].uses) {
      o.wear = ITEMS[o.kind].uses;
      n++;
    }
  p.events.push(n ? 'mended' : 'nothingworn');
  return n;
}

// ---- The garden: six beds, each { kind, left } or null ----
export const CROPS = {
  yam: { secs: 150, n: 3 },
  pepper: { secs: 180, n: 4 },
  pineapple: { secs: 240, n: 3 },
  banana: { secs: 200, n: 3 },
  mushroom: { secs: 160, n: 4 },
  fibre: { secs: 90, n: 4 },
};
export const bedAt = (i) => {
  const s = SITES.find((q) => q.key === 'garden'),
    u = ((i % 3) - 1) * 1.7,
    v = i < 3 ? -0.95 : 0.95,
    c = Math.cos(s.turn),
    n = Math.sin(s.turn);
  return { x: s.x + c * u + n * v, z: s.z - n * u + c * v };
};
export function bedNear(p) {
  if (!SITES.some((s) => s.key === 'garden') || !finished(p, 'garden')) return -1;
  let best = -1,
    near = 1.25;
  for (let i = 0; i < 6; i++) {
    const b = bedAt(i),
      d = Math.hypot(b.x - p.x, b.z - p.z);
    if (d < near) {
      near = d;
      best = i;
    }
  }
  return best;
}
export function plant(p, i, kind) {
  if (p.beds[i] || !CROPS[kind] || !spend(p.pack, kind, 1)) return false;
  p.beds[i] = { kind, left: CROPS[kind].secs };
  p.events.push('planted');
  return true;
}
export function pick(p, i) {
  const b = p.beds[i];
  if (!b || b.left > 0) return false;
  const c = CROPS[b.kind],
    n = add(p.pack, b.kind, c.n),
    at = bedAt(i);
  if (!n) {
    p.events.push('full');
    return false;
  }
  for (let k = 0; k < n; k++) gain(p, b.kind, at.x, height(at.x, at.z) + 0.4, at.z);
  p.beds[i] = null;
  return true;
}
export function growBeds(p, dt) {
  for (const b of p.beds || [])
    if (b?.left > 0) {
      b.left -= dt;
      if (b.left <= 0) {
        b.left = 0;
        p.events.push('ripe');
      }
    }
}
