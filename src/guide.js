// The first few minutes: one small job at a time, and each control the first time it is needed. Pure rules, no graphics.
import { count } from './items.js';
const has = (p, kind) => p.built.some((b) => b.kind === kind) || !!p.room?.things.some((b) => b.kind === kind);
export const TASKS = [
  {
    pic: 'stick',
    text: 'Pick up sticks and fibre',
    parts: (p) => [
      ['stick', Math.min(6, count(p.pack, 'stick')), 6],
      ['fibre', Math.min(2, count(p.pack, 'fibre')), 2],
    ],
    done: (p) => (count(p.pack, 'stick') >= 6 && count(p.pack, 'fibre') >= 2) || count(p.pack, 'bench') > 0 || has(p, 'bench'),
  },
  { pic: 'bench', text: 'Press R and make a workbench', done: (p) => count(p.pack, 'bench') > 0 || has(p, 'bench') },
  { pic: 'bench', text: 'Hold it, then left click', done: (p) => has(p, 'bench') },
  {
    pic: 'axe',
    text: 'Make an axe at the workbench',
    parts: (p) => [
      ['stick', Math.min(3, count(p.pack, 'stick')), 3],
      ['stone', Math.min(2, count(p.pack, 'stone')), 2],
      ['fibre', Math.min(2, count(p.pack, 'fibre')), 2],
    ],
    done: (p) => !!p.seen.axe || !!p.seen.copperaxe,
  },
  { pic: 'wood', text: 'Start rebuilding the beach hut', done: (p) => (p.sites.hut || 0) > 0 },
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
  { id: 'move', text: 'WASD to walk. Shift to run', when: (w) => w.age > 1 && w.moved < 2 },
  { id: 'pick', text: 'F picks things up', when: (w) => w.found },
  { id: 'climb', text: 'Walk into a cliff to climb it', when: (w) => w.cliff },
  { id: 'tired', text: 'Tired? Stand still for a moment', when: (w) => w.tired },
  { id: 'glide', text: 'Space, then Space again, to glide', when: (w) => w.ledge },
  { id: 'turn', text: 'Q and E turn the view', when: (w) => w.age > 40 },
  { id: 'torch', text: 'X puts a torch in your other hand', when: (w) => w.torch },
  { id: 'hurt', text: 'Eat to get your hearts back', when: (w) => w.weak && w.food },
  { id: 'dive', text: 'C dives. Space comes back up', when: (w) => w.divable },
  { id: 'journal', text: 'J shows what to do next', when: (w) => w.guided },
];
export const nextTip = (p, w) => TIPS.find((t) => !p.tips.includes(t.id) && t.when(w)) || null;
