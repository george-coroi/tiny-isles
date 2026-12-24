// What falling costs: half of each pile of materials waits in a bag where it happened. Nothing is ever lost for good. Pure rules, no graphics.
import { ITEMS, add } from './items.js';
import { ID, ISLES } from './isles.js';

export const MOST_BAGS = 3;
export const material = (kind) => {
  const i = ITEMS[kind];
  return !i.tool && !i.food && !i.light && !i.place && !i.charm;
};
// Called when he wakes up after a fall: p.fell says where it happened. Gives back the bag, or null.
export function wakeUp(p) {
  const at = p.fell;
  p.woke = false;
  p.fell = null;
  if (!at || p.gentle) return null;
  const things = {};
  for (const o of p.pack) {
    if (!o || !material(o.kind)) continue;
    const n = Math.floor(o.n / 2);
    if (n) {
      o.n -= n;
      things[o.kind] = (things[o.kind] || 0) + n;
    }
  }
  if (!Object.keys(things).length) return null;
  const b = { isle: ID, x: at.x, z: at.z, depth: at.depth || 0, things };
  p.bags.push(b);
  if (p.bags.length > MOST_BAGS) {
    const old = p.bags.shift(),
      next = p.bags[0];
    for (const [k, n] of Object.entries(old.things)) next.things[k] = (next.things[k] || 0) + n;
  } // a fourth bag: the oldest one's things move into the next oldest
  return b;
}
export const bagsHere = (p, depth = 0) => p.bags.filter((b) => b.isle === ID && b.depth === depth);
// Takes back all that fits. Returns how many things that was.
export function openBag(p, b) {
  let took = 0;
  for (const [k, n] of Object.entries(b.things)) {
    const got = add(p.pack, k, n);
    took += got;
    if (got === n) delete b.things[k];
    else b.things[k] = n - got;
  }
  if (!Object.keys(b.things).length) p.bags.splice(p.bags.indexOf(b), 1);
  p.events.push(took ? 'bagback' : 'full');
  return took;
}
export const whereIs = (b) => (b.depth ? `Mine level ${b.depth}, by the ladder` : ISLES[b.isle].name);
