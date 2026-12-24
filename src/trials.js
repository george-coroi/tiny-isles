// Trial stones: touch one and a short challenge begins, through a line of gates against the clock. The first win gives a heart. Pure rules, no graphics.
import { ID } from './isles.js';
import { height } from './world.js';
import { MOST } from './glow.js';

export const WIDE = { ride: 2.6, slide: 2, glide: 3.4 }; // how close to the middle of a gate counts
// at: the stone. gates: [x, z, height above the ground]. secs: how long there is.
const LIST = {
  pine: [
    {
      id: 'herd',
      name: 'The reindeer race',
      kind: 'ride',
      how: 'Ride through every gate. Hold Shift to gallop.',
      at: [-3, 24],
      face: -1.6,
      secs: 48,
      gates: [
        [-10, 27, 0],
        [-19, 31, 0],
        [-29, 30, 0],
        [-36, 23, 0],
        [-37, 13, 0],
        [-29, 6, 0],
        [-18, 9, 0],
        [-8, 18, 0],
        [2, 21, 0],
        [16, 18, 0],
        [27, 25, 0],
        [32, 11, 0],
        [29, -5, 0],
        [21, -16, 0],
        [29, -5, 0],
        [32, 11, 0],
        [27, 25, 0],
        [16, 18, 0],
        [3, 21, 0],
      ],
    },
    {
      id: 'ice',
      name: 'The ice slide',
      kind: 'slide',
      how: 'Slide through every gate. Turn early: ice is slow to change its mind.',
      at: [15, 13.4],
      face: 3.14,
      secs: 46,
      gates: [
        [15, 8.4, 0],
        [20.4, 5, 0],
        [22.4, -1, 0],
        [18, -5.6, 0],
        [14.6, 0.6, 0],
        [9.6, -4.4, 0],
        [7.6, 2.4, 0],
        [12, 7, 0],
        [17, 3, 0],
        [21.6, -3, 0],
        [15, -6.4, 0],
        [8, -1, 0],
        [13, 3.4, 0],
        [19.6, 1, 0],
        [14.6, -3, 0],
        [15, 7.6, 0],
      ],
    },
    {
      id: 'peak',
      name: 'The long glide',
      kind: 'glide',
      how: 'Jump off the peak, press Space again to glide, and fly through every gate.',
      at: [-13.6, -26.4],
      face: 0.6,
      secs: 20,
      gates: [
        [-9.4, -18.6, 'air', 22.4],
        [-6.4, -11.4, 'air', 20.2],
        [-3.4, -4, 'air', 18],
        [-1, 4, 'air', 15.8],
        [1, 12, 'air', 13.6],
        [-3, 19.6, 'air', 11.4],
        [-10.6, 23.6, 'air', 9.4],
        [-19, 23, 'air', 7.4],
        [-26.4, 19.6, 'air', 5.6],
      ],
    },
  ],
};
// Every trial there is, for the journal.
export const ALL_TRIALS = Object.entries(LIST).flatMap(([isle, l]) => l.map((t) => ({ ...t, isle })));
export const TRIALS = (LIST[ID] || []).map((t) => ({
  ...t,
  x: t.at[0],
  z: t.at[1],
  gates: t.gates.map(([x, z, lift, y]) => ({ x, z, y: lift === 'air' ? y : height(x, z) + 0.9 })),
}));
export const trialNear = (p) =>
  TRIALS.find((t) => Math.hypot(t.x - p.x, t.z - p.z) < 1.9 && Math.abs(height(t.x, t.z) - p.y) < 1.6) || null;
export const bestOf = (p, t) => p.best?.[t.id] || 0;

export function startTrial(p, t) {
  if (t.kind === 'ride' && !p.mount) {
    p.events.push('needmount');
    return false;
  }
  p.trial = { id: t.id, next: 0, t: 0, ready: 3 };
  p.events.push('trialstart');
  return true;
}
export const trialNow = (p) => (p.trial ? TRIALS.find((t) => t.id === p.trial.id) : null);
export function stopTrial(p, why) {
  if (!p.trial) return;
  p.trial = null;
  if (why) p.events.push(why);
}
export function stepTrial(p, dt) {
  const r = p.trial,
    t = trialNow(p);
  if (!t) return;
  if (r.ready > 0) {
    // Three, two, one. He may line up, but the clock has not started.
    const was = Math.ceil(r.ready);
    r.ready -= dt;
    if (Math.ceil(r.ready) !== was) p.events.push(r.ready > 0 ? 'count' : 'go');
    return;
  }
  r.t += dt;
  if (t.kind === 'ride' && !p.mount) return stopTrial(p, 'trialfell');
  if (t.kind === 'glide' && r.t > 6 && p.mode === 'ground') return stopTrial(p, 'triallanded');
  if (r.t > t.secs) return stopTrial(p, 'triallate');
  const g = t.gates[r.next];
  if (Math.hypot(g.x - p.x, g.z - p.z) < WIDE[t.kind] && Math.abs(g.y - 0.9 - p.y) < (t.kind === 'glide' ? 3.2 : 2.4)) {
    r.next++;
    p.events.push('gate');
    if (r.next >= t.gates.length) win(p, t, r.t);
  }
}
function win(p, t, secs) {
  const old = bestOf(p, t),
    time = Math.round(secs * 100) / 100;
  p.trial = null;
  p.best ??= {};
  p.won = { name: t.name, time, old, first: !old, record: !old || time < old };
  if (p.won.record) p.best[t.id] = time;
  p.events.push('trialwon');
  if (old) return;
  if (p.max < MOST) {
    p.max += 20;
    p.events.push('heart');
  } else p.lungs = (p.lungs || 0) + 1; // hearts are full: everything tires him a little less, for good
  p.health = p.max;
}
export const timeText = (s) => s.toFixed(1) + ' s';
