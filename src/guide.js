// The first few minutes: one small job at a time, and each control the first time it is needed. Pure rules, no graphics.
import { count, HOT } from './items.js';
import { plan } from './sites.js';
// How many he has of each thing, out of how many he needs.
const need =
  (...list) =>
  (p) =>
    list.map(([k, n]) => [k, Math.min(n, count(p.pack, k)), n]);
const has = (p, kind) => p.built.some((b) => b.kind === kind) || !!p.room?.things.some((b) => b.kind === kind);
export const TASKS = [
  {
    pic: 'stick',
    text: 'Pick up sticks and fibre',
    parts: need(['stick', 6], ['fibre', 2]),
    done: (p) => (count(p.pack, 'stick') >= 6 && count(p.pack, 'fibre') >= 2) || count(p.pack, 'bench') > 0 || has(p, 'bench'),
  },
  {
    pic: 'bench',
    text: 'Press R and make a workbench',
    parts: need(['stick', 6], ['fibre', 2]),
    done: (p) => count(p.pack, 'bench') > 0 || has(p, 'bench'),
  },
  {
    pic: 'bench',
    text: (p) => {
      const i = p.pack.findIndex((o) => o?.kind === 'bench');
      return i === p.hand
        ? 'Left click to put it down'
        : i < HOT
          ? `Press ${(i + 1) % 10} to hold the workbench`
          : 'Press R, move it to the bottom row';
    },
    done: (p) => has(p, 'bench'),
  },
  {
    pic: 'axe',
    text: 'Make an axe at the workbench',
    parts: need(['stick', 3], ['stone', 2], ['fibre', 2]),
    done: (p) => !!p.seen.axe || !!p.seen.copperaxe,
  },
  {
    pic: 'stick',
    text: 'Start the beach hut, at its signpost',
    parts: need(...Object.entries(plan('hut').need[0])),
    done: (p) => (p.sites.hut || 0) > 0 || !!p.works?.hut,
  },
];
export function stepGuide(p) {
  if (p.guide >= TASKS.length) return null;
  while (p.guide < TASKS.length && TASKS[p.guide].done(p)) {
    p.guide++;
    p.events.push(p.guide === TASKS.length ? 'guided' : 'task');
  }
  return TASKS[p.guide] || null;
}
// Never more than eight words. when: what the game sees round him.
export const TIPS = [
  { id: 'move', text: 'WASD to walk. Shift to run', pad: 'Left stick walks. Press it to run', when: (w) => w.age > 1 && w.moved < 2 },
  { id: 'pick', text: 'F picks things up', pad: 'X picks things up', when: (w) => w.found },
  { id: 'climb', text: 'Walk into a cliff to climb it', when: (w) => w.cliff },
  { id: 'tired', text: 'Tired? Stand still for a moment', when: (w) => w.tired },
  { id: 'glide', text: 'Space, then Space again, to glide', pad: 'A, then A again, to glide', when: (w) => w.ledge },
  { id: 'turn', text: 'Q and E turn the view', pad: 'The right stick turns the view', when: (w) => w.age > 40 },
  { id: 'torch', text: 'X puts a torch in your other hand', pad: 'Down puts a torch in your other hand', when: (w) => w.torch },
  { id: 'hurt', text: 'Eat to get your hearts back', when: (w) => w.weak && w.food },
  { id: 'dive', text: 'C dives. Space comes back up', pad: 'B dives. A comes back up', when: (w) => w.divable },
  { id: 'journal', text: 'J shows what to do next', pad: 'Up shows what to do next', when: (w) => w.guided },
  { id: 'map', text: 'T opens the map', pad: 'The view button opens the map', when: (w) => w.guided && w.age > 30 },
];
export const nextTip = (p, w) => TIPS.find((t) => !p.tips.includes(t.id) && t.when(w)) || null;
