// The hut as a home base: one workbench, one furnace, one kitchen and one stash, each with three levels. Pure rules, no graphics.
import { ITEMS, sendSlot } from './items.js';

export const STATIONS = {
  bench: {
    name: 'Workbench',
    text: 'Where tools, charms and furniture are made.',
    steps: ['Makes and mends everything', 'Things cost a quarter less, and mending is free', 'Things cost two fifths less'],
    need: [null, { wood: 10, copperbar: 4, metal: 2 }, { ironbar: 6, crystal: 3, obsidian: 3 }],
  },
  furnace: {
    name: 'Furnace',
    text: 'Turns ore into bars.',
    steps: ['Melts ore', 'Twice as fast', 'Two bars from every melt'],
    need: [null, { stone: 12, clay: 8, copperbar: 3 }, { ironbar: 4, obsidian: 4, crystal: 2 }],
  },
  stove: {
    name: 'Kitchen',
    text: 'Everything a campfire can cook, without the sand.',
    steps: ['Cooks every dish', 'Twice as fast', 'Dishes work for twice as long'],
    need: [null, { stone: 8, clay: 6, copperbar: 3 }, { ironbar: 4, pearl: 2, crystal: 2 }],
  },
  stash: {
    name: 'Stash',
    text: 'One big store. Every station in the hut can use what is in it.',
    steps: ['30 slots', '60 slots', '90 slots'],
    need: [null, { wood: 14, metal: 3 }, { wood: 20, ironbar: 4 }],
  },
};
export const TOP = 3,
  SHELF = 30;
export const levelOf = (t) => t?.level || 1,
  stationIn = (p, kind) => p.room?.things.find((t) => t.kind === kind) || null,
  upgradeNeed = (t) => STATIONS[t.kind]?.need[levelOf(t)] || null;
// Bags the stations can take from while he is inside: the stash, and any chests standing in the hut.
export const stores = (p) => (p.inside && p.room ? p.room.things.filter((t) => t.store).map((t) => t.store) : []);
// What a recipe costs here. A better workbench wastes less.
export const cost = (r, st) => {
  const k = r.at === 'bench' && st?.kind === 'bench' ? [1, 0.75, 0.6][levelOf(st) - 1] : 1;
  return k === 1 ? r.from : Object.fromEntries(Object.entries(r.from).map(([q, n]) => [q, Math.max(1, Math.ceil(n * k - 1e-9))]));
};
export const freeMending = (st) => st?.kind === 'bench' && levelOf(st) >= 2;
export const speedOf = (st) => ((st.kind === 'furnace' || st.kind === 'stove') && levelOf(st) >= 2 ? 2 : 1),
  yieldOf = (st) => (st.kind === 'furnace' && levelOf(st) >= 3 ? 2 : 1);
// Called once the materials are paid. The station carries on as it was until the work is done.
export const UPGRADE_TIME = [0, 120, 300];
export function startRaise(p, t) {
  t.work = UPGRADE_TIME[levelOf(t)];
  p.events.push('started');
}
export function stepUpgrades(p, dt) {
  for (const t of p.room?.things || [])
    if (t.work > 0 && (t.work -= dt) <= 0) {
      raise(p, t);
      p.events.push('upgraded:' + t.kind);
    }
}
export function raise(p, t) {
  t.work = 0;
  t.level = levelOf(t) + 1;
  if (t.kind === 'stash') while (t.store.length < t.level * SHELF) t.store.push(null);
  if (t.kind === 'stove' && t.level >= TOP && !p.perks.includes('kitchen')) p.perks.push('kitchen');
  p.room.version++;
  p.events.push('raised');
}
// Empties a bag into the stash as far as it will go. only: which kinds. Gives back how many things moved.
export function toStash(p, bag, only = () => true) {
  const stash = stationIn(p, 'stash');
  if (!stash || bag === stash.store) return 0;
  let moved = 0;
  bag.forEach((o, i) => {
    if (o && only(o.kind)) moved += sendSlot(bag, i, [[stash.store, 0, stash.store.length]]);
  });
  p.events.push(moved ? 'put' : bag.some((o) => o && only(o.kind)) ? 'stashfull' : 'stashnone');
  return moved;
}
export const oneOnly = (room, kind) => !!STATIONS[kind] && room.things.some((t) => t.kind === kind);
export const names = (need) => Object.keys(need).map((k) => ITEMS[k].name);
