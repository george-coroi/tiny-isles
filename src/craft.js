// What can be made, where, and out of what; and the benches you put down. Pure rules, no graphics.
import { ITEMS, KINDS, MORE, SLOTS, add, count, spend, take, room, held, makePack, gain } from './items.js';
import { height, slope, waterAt, boulders, solids, underRoof, inFalls, pathDist, SPAWN } from './world.js';
import { solidAt } from './trees.js';
import { rocks } from './glow.js';
import { SITES } from './world.js';
import { stores, cost, freeMending, speedOf, yieldOf } from './base.js';

const hyp = Math.hypot;
// at: where you make it. '@fish' means any fish. special: does something other than give you a thing. time: seconds on the fire or in the furnace.
export const RECIPES = [
  { make: 'bench', at: 'hand', from: { stick: 6, fibre: 2 } },
  { make: 'torch', at: 'hand', from: { stick: 1, fibre: 1 } },
  { make: 'salad', at: 'hand', from: { coconut: 1, banana: 1, mango: 1 } },
  { make: 'axe', at: 'bench', from: { stick: 3, stone: 2, fibre: 2 } },
  { make: 'pick', at: 'bench', from: { stick: 3, stone: 2, fibre: 2 } },
  { make: 'rod', at: 'bench', from: { stick: 3, fibre: 3 } },
  { make: 'furnace', at: 'bench', from: { stone: 8, clay: 4 } },
  { make: 'copperpick', at: 'bench', from: { wood: 2, copperbar: 3 } },
  { make: 'copperaxe', at: 'bench', from: { wood: 2, copperbar: 3 } },
  { make: 'ironpick', at: 'bench', from: { wood: 2, ironbar: 3 } },
  { make: 'chest', at: 'bench', from: { wood: 8 } },
  { make: 'pearlcharm', at: 'bench', from: { pearl: 3, shell: 4, fibre: 4 } },
  { make: 'blackaxe', at: 'bench', from: { obsidian: 4, ironbar: 2, wood: 2 } },
  { make: 'emberpick', at: 'bench', from: { obsidian: 6, ironbar: 2, crystal: 2 } },
  { make: 'lantern', at: 'bench', from: { crystal: 2, copperbar: 1 } },
  {
    special: 'pockets',
    name: 'Bigger backpack',
    text: 'Ten more slots.',
    icon: 'fibre',
    at: 'bench',
    from: { fibre: 8, copperbar: 2, metal: 2 },
  },
  { make: 'coat', at: 'bench', from: { wool: 8, fibre: 4 } },
  { make: 'armchair', at: 'bench', from: { wool: 4, wood: 5 } },
  { make: 'flippers', at: 'bench', from: { coral: 6, pearl: 3, fibre: 6 } },
  { make: 'stove', at: 'bench', from: { stone: 10, clay: 6, copperbar: 1 } },
  { make: 'bed', at: 'bench', from: { wood: 6, fibre: 10 } },
  { make: 'table', at: 'bench', from: { wood: 5 } },
  { make: 'chair', at: 'bench', from: { wood: 3, fibre: 2 } },
  { make: 'rug', at: 'bench', from: { fibre: 8, shell: 2 } },
  { make: 'shelf', at: 'bench', from: { wood: 6, shell: 1 } },
  { make: 'plant', at: 'bench', from: { clay: 3, fibre: 2 } },
  { make: 'lamp', at: 'bench', from: { wood: 1, copperbar: 1, crystal: 1 } },
  { make: 'tank', at: 'bench', from: { crystal: 3, copperbar: 2, '@fish': 1 } },
  { make: 'copperbar', at: 'furnace', time: 10, from: { copper: 2, coal: 1 } },
  { make: 'ironbar', at: 'furnace', time: 15, from: { iron: 2, coal: 1 } },
  { make: 'grilled', at: 'fire', time: 14, from: { '@fish': 1 } },
  { make: 'bakedyam', at: 'fire', time: 12, from: { yam: 1 } },
  { make: 'skewer', at: 'fire', time: 20, from: { '@fish': 1, pepper: 2 } },
  { make: 'soup', at: 'fire', time: 24, from: { seagrass: 3, '@fish': 1 } },
  { make: 'glowsoup', at: 'fire', time: 24, from: { mushroom: 3, coconut: 1 } },
  { make: 'moonsoup', at: 'fire', time: 28, from: { moonflower: 3, mushroom: 1 } },
  { make: 'berrytea', at: 'fire', time: 16, from: { berry: 5 } },
  { make: 'curry', at: 'fire', time: 32, from: { coconut: 1, yam: 1, pepper: 1 } },
  { make: 'stew', at: 'fire', time: 36, from: { '@fish': 2, coconut: 1 } },
  {
    special: 'raft',
    name: 'Mend the raft',
    text: 'New logs, new rope and a patched sail. Takes you to other islands.',
    icon: 'wood',
    at: 'raft',
    from: { wood: 10, fibre: 8, metal: 2 },
  },
  {
    special: 'hull',
    name: 'Copper hull',
    text: 'Strong enough for the hot, rough water round Fire Isle.',
    icon: 'copperbar',
    at: 'raft',
    from: { copperbar: 6, wood: 8, shell: 4 },
  },
];
export const PLACES = { hand: 'By hand', bench: 'Workbench', furnace: 'Furnace', fire: 'Campfire', chest: 'Chest', raft: 'Raft' };
const fish = KINDS.filter((k) => ITEMS[k].fish && k !== 'goldcarp'); // nobody wants to find their golden carp in a stew
export const has = (pack, kind) => (kind === '@fish' ? fish.reduce((s, k) => s + count(pack, k), 0) : count(pack, kind));
// In the hut, what is in the stash counts too.
export const have = (p, kind) => stores(p).reduce((s, b) => s + has(b, kind), has(p.pack, kind));
export const ready = (p, r, st = null) =>
  Object.entries(cost(r, st)).every(([k, n]) => have(p, k) >= n) &&
  !(r.special === 'pockets' && p.pack.length >= MORE) &&
  !(r.special === 'raft' && p.boat >= 1) &&
  !(r.special === 'hull' && p.boat !== 1);
// At a fire or furnace (st), things take time: they join the queue there instead. st.job: { make, n still to do, left: seconds on this one, done }
export const LINE = 10;
// Takes materials out of these bags, first ones first.
function pay(bags, need) {
  for (const [k, n] of Object.entries(need)) {
    let left = n;
    for (const b of bags)
      for (const q of k === '@fish' ? fish : [k]) {
        const m = Math.min(left, count(b, q));
        if (m) spend(b, q, m);
        left -= m;
      }
  }
}
export function buy(p, need) {
  if (!Object.entries(need).every(([k, n]) => have(p, k) >= n)) return false;
  pay([p.pack, ...stores(p)], need);
  return true;
}
export function make(p, r, st = null) {
  if (!ready(p, r, st)) return false;
  const j = st?.job;
  if (r.time) {
    if (!st) return false;
    if (j && j.make !== r.make && (j.n || j.done)) {
      p.events.push('busy');
      return false;
    }
    if (j && j.n + j.done >= LINE) {
      p.events.push('busy');
      return false;
    }
  }
  const copy = (b) => b.map((o) => o && { ...o }),
    trial = copy(p.pack),
    others = stores(p),
    spare = others.map(copy); // try it on a copy, so nothing is lost if the result will not fit
  pay([trial, ...spare], cost(r, st));
  if (r.time) {
    if (!j || j.make !== r.make || !(j.n || j.done)) st.job = { make: r.make, n: 1, left: r.time, done: 0 };
    else {
      if (!j.n) j.left = r.time;
      j.n++;
    }
  } else if (r.special === 'raft') p.boat = 1;
  else if (r.special === 'hull') p.boat = 2;
  else if (r.special === 'pockets') {
    while (trial.length < MORE) trial.push(null);
  } else if (!add(trial, r.make)) {
    p.events.push('full');
    return false;
  }
  p.pack.length = 0;
  p.pack.push(...trial);
  others.forEach((b, i) => b.splice(0, b.length, ...spare[i]));
  p.events.push(r.time ? 'cooking' : 'made:' + (r.make || r.special));
  return true;
}
export const timeOf = (kind) => RECIPES.find((r) => r.make === kind)?.time || 0;
export function stepJobs(p, dt) {
  for (const st of [p.hearth, ...p.built, ...(p.room?.things || [])]) {
    const j = st.job;
    if (!j?.n) continue;
    j.left -= dt * (st.kind === 'furnace' && p.perks?.includes('forge') ? 2 : 1) * speedOf(st);
    while (j.n && j.left <= 0) {
      j.n--;
      j.done += yieldOf(st);
      j.left += timeOf(j.make);
      p.events.push('done');
    }
  }
}
// Takes whatever is finished. Returns how many fitted in the backpack.
export function collect(p, st, x, y, z) {
  const j = st?.job;
  if (!j?.done) return 0;
  const n = add(p.pack, j.make, j.done);
  if (!n) {
    p.events.push('full');
    return 0;
  }
  j.done -= n;
  for (let k = 0; k < n; k++) gain(p, j.make, x, y, z);
  if (!j.n && !j.done) st.job = null;
  return n;
}
// Moves a whole slot from one bag to another: backpack to chest, or back.
export function shift(from, i, to) {
  const o = from[i];
  if (!o) return 0;
  const n = add(to, o.kind, o.n, o.wear);
  if (n) take(from, i, n);
  return n;
}
// Mending: one of what it is made of, and it is as good as new.
export const worn = (p) => p.pack.map((o, i) => (o && ITEMS[o.kind].uses && o.wear < ITEMS[o.kind].uses ? i : -1)).filter((i) => i >= 0);
export function mend(p, slot, st = null) {
  const o = p.pack[slot],
    it = o && ITEMS[o.kind];
  if (!it?.uses || o.wear >= it.uses || !(freeMending(st) || buy(p, { [it.mend]: 1 }))) return false;
  o.wear = it.uses;
  p.events.push('mended');
  return true;
}

// ---- Benches and furnaces: { kind, x, z, y, turn } ----
export const FIRE = { x: SPAWN.x + 3, z: SPAWN.z - 2 },
  RAFT = { x: SPAWN.x + 5, z: SPAWN.z + 3 },
  WIDE = 0.75;
// Where it would go: just in front, on level dry ground with nothing in the way. Null if it will not fit.
export function spotFor(p, built) {
  for (const d of [1.5, 1.8, 1.25, 2.2])
    for (const turn of [0, 0.4, -0.4]) {
      const a = p.face + turn,
        x = p.x + Math.sin(a) * d,
        z = p.z + Math.cos(a) * d,
        y = height(x, z);
      if (
        Math.abs(y - p.y) < 0.6 &&
        slope(x, z) < 0.3 &&
        y > waterAt(x, z) + 0.15 &&
        !underRoof(x, y, z) &&
        !inFalls(x, z) &&
        !solidAt(x, z, WIDE) &&
        boulders.every((b) => hyp(b.x - x, b.z - z) > b.r + WIDE) &&
        solids.every((b) => hyp(b.x - x, b.z - z) > b.r + WIDE) &&
        rocks.every((b) => hyp(b.x - x, b.z - z) > 1.6) &&
        SITES.every((s) => hyp(s.x - x, s.z - z) > 4.2) &&
        built.every((b) => hyp(b.x - x, b.z - z) > 1.9) &&
        hyp(x - FIRE.x, z - FIRE.z) > 2.2 &&
        hyp(x - SPAWN.x, z - SPAWN.z) > 1.6
      )
        return { x, z, y, turn: p.face + Math.PI };
    }
  return null;
}
export function putDown(p, bag = p.pack, i = p.hand) {
  const o = bag[i];
  if (!o || !ITEMS[o.kind].place) return false;
  if (ITEMS[o.kind].home) {
    p.events.push('forhome');
    return false;
  }
  const s = spotFor(p, p.built);
  if (!s) {
    p.events.push('noroom');
    return false;
  }
  take(bag, i);
  p.built.push({ kind: o.kind, ...s, ...(o.kind === 'chest' ? { store: makePack(SLOTS) } : {}) });
  p.events.push('built');
  return true;
}
export function packUp(p, b) {
  const i = p.built.indexOf(b);
  if (i < 0) return false;
  if (b.store?.some(Boolean) || b.job?.n || b.job?.done) {
    p.events.push('notempty');
    return false;
  }
  if (!add(p.pack, b.kind)) {
    p.events.push('full');
    return false;
  }
  p.built.splice(i, 1);
  p.events.push('put');
  return true;
}
// Nobody walks through a workbench.
export function stepBuilt(p) {
  for (const b of p.built || []) {
    const dx = p.x - b.x,
      dz = p.z - b.z,
      d = hyp(dx, dz),
      min = WIDE + 0.25;
    if (d < min && d > 1e-4 && Math.abs(p.y - b.y) < 1 && p.mode !== 'climb') {
      const x = b.x + (dx / d) * min,
        z = b.z + (dz / d) * min;
      if (Math.abs(height(x, z) - p.y) < 0.6) {
        p.x = x;
        p.z = z;
        if (p.mode === 'ground') p.y = height(x, z);
      }
    }
  }
}
// The bench, furnace or fire within reach: { at, x, y, z, b, d }
export function station(p) {
  let best = null;
  const see = (at, x, z, y, r, b) => {
    const d = hyp(x - p.x, z - p.z);
    if (d < r && Math.abs(y - p.y) < 1.4 && (!best || d < best.d)) best = { at, x, y, z, b, d };
  };
  for (const b of p.built || []) see(b.kind, b.x, b.z, b.y, 2, b);
  see('fire', FIRE.x, FIRE.z, height(FIRE.x, FIRE.z), 2.3, p.hearth);
  see('raft', RAFT.x, RAFT.z, height(RAFT.x, RAFT.z), 3.1);
  return best;
}
