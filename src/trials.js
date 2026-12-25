// Trial stones: touch one and a short challenge begins, through a line of gates against the clock. Win every one on an island for a heart (hearts.js). Pure rules, no graphics.
import { ID } from './isles.js';
import { height } from './world.js';

export const WIDE = { ride: 2.6, slide: 2, glide: 3.4, run: 1.9, roof: 2.2, swim: 2.2, dive: 2.2 }; // how close to the middle of a gate counts
// kind: how it is done. roof: gates on top of things. swim: on the water. dive: under it.
// at: the stone. gates: [x, z, height above the ground]. secs: how long there is.
const LIST = {
  home: [
    {
      id: 'dash',
      name: 'The jungle run',
      kind: 'run',
      how: 'Run through every gate, to the lake and back.',
      at: [33, 31],
      face: -1.77,
      secs: 26,
      gates: [
        [28, 30, 0],
        [21, 28.5, 0],
        [15, 27, 0],
        [16.6, 20, 0],
        [19.6, 13, 0],
        [19.4, 6, 0],
        [19, 0, 0],
        [20.6, -7, 0],
        [19, 0, 0],
        [19.4, 6, 0],
        [19.6, 13, 0],
        [16.6, 20, 0],
        [15, 27, 0],
        [21, 28.5, 0],
        [28, 30, 0],
      ],
    },
    {
      id: 'summit',
      name: 'The summit glide',
      kind: 'glide',
      how: 'Jump, press Space again to glide, and fly all the way down to the beach.',
      at: [-15.6, -19.4],
      face: 0.8,
      secs: 15,
      gates: [
        [-7, -11, 'air', 21.9],
        [-3, -7, 'air', 20.3],
        [1.5, -2.5, 'air', 18.6],
        [8, 3, 'air', 16.3],
        [15, 7, 'air', 14.1],
        [22, 11, 'air', 12],
        [29, 16, 'air', 9.6],
        [34, 23, 'air', 7.3],
      ],
    },
    {
      id: 'lake',
      name: 'Round the lake',
      kind: 'swim',
      how: 'Swim through every gate. Shift is faster, but do not wear yourself out.',
      at: [17.6, -9.8],
      face: 2.44,
      secs: 24,
      gates: [
        [22, -15, 'air', 2.7],
        [28, -15, 'air', 2.7],
        [32, -21, 'air', 2.7],
        [29, -28, 'air', 2.7],
        [22.6, -30, 'air', 2.7],
        [16.6, -25, 'air', 2.7],
        [18, -17, 'air', 2.7],
      ],
    },
  ],
  castle: [
    {
      id: 'climb',
      name: 'Up the castle and back',
      kind: 'run',
      how: 'Run up through the three walls, touch the top, and come back down.',
      at: [22, 21.4],
      face: -2.2,
      secs: 21,
      gates: [
        [16, 17, 0],
        [10.8, 11.4, 0],
        [6, 6, 0],
        [1.6, 1, 0],
        [-3, -4, 0],
        [-6.6, -7.6, 0],
        [-3, -4, 0],
        [1.6, 1, 0],
        [6, 6, 0],
        [10.8, 11.4, 0],
        [16, 17, 0],
      ],
    },
    {
      id: 'towers',
      name: 'The tower glide',
      kind: 'glide',
      how: 'Jump off the wall, press Space again to glide, and fly through every gate.',
      at: [-5, -12.6],
      face: 0.58,
      secs: 15,
      gates: [
        [0, -5, 'air', 13.1],
        [5.4, 0, 'air', 11.2],
        [11, 5, 'air', 10.1],
        [16.6, 10.6, 'air', 7],
        [22, 16.6, 'air', 6.2],
        [27.6, 22, 'air', 5.5],
      ],
    },
    {
      id: 'roofs',
      name: 'Rooftops',
      kind: 'roof',
      how: 'Over the red roofs, one after another. Climb, jump and glide.',
      at: [45.6, 11.4],
      face: -2.33,
      secs: 52,
      gates: [
        [32, -1.4, 0],
        [40, -7, 0],
        [44.6, 4, 0],
        [37, 13.6, 0],
        [27.6, 8, 0],
        [32, -1.4, 0],
        [44.6, 4, 0],
        [27.6, 8, 0],
        [36.4, 5, 0],
      ],
    },
  ],
  ring: [
    {
      id: 'hoops',
      name: 'Coral hoops',
      kind: 'dive',
      how: 'Swim out, press C to dive, and go through every hoop. Watch your breath.',
      at: [-1.7, -4],
      face: -2.11,
      secs: 17,
      gates: [
        [-10, -9, 'air', -2.4],
        [-16, -10, 'air', -3],
        [-20, -15, 'air', -3.2],
        [-17.6, -18, 'air', -6.4],
        [-13, -14, 'air', -8.6],
        [-9.4, -18, 'air', -7],
        [-6, -21, 'air', -3],
        [-12, -26, 'air', -2.6],
        [-19, -22, 'air', -3],
        [-23, -14, 'air', -2.6],
      ],
    },
    {
      id: 'bar',
      name: 'Across the sand bar',
      kind: 'run',
      how: 'Out through the shallows to the beach, and back again.',
      at: [-0.4, 4.3],
      face: 1.18,
      secs: 22,
      gates: [
        [7.6, 7.6, 0],
        [12, 12, 0],
        [18, 18.4, 0],
        [24, 25, 0],
        [29.6, 31, 0],
        [33, 34.6, 0],
        [29.6, 31, 0],
        [24, 25, 0],
        [18, 18.4, 0],
        [12, 12, 0],
        [7.6, 7.6, 0],
      ],
    },
    {
      id: 'sands',
      name: 'The long beach',
      kind: 'run',
      how: 'Run along the sand to the far end and back.',
      at: [39, 34],
      face: -3.04,
      secs: 24,
      gates: [
        [38.4, 28, 0],
        [40, 21, 0],
        [43.6, 14, 0],
        [47.4, 7.6, 0],
        [49.4, -2, 0],
        [48.2, -9.6, 0],
        [49.4, -2, 0],
        [47.4, 7.6, 0],
        [43.6, 14, 0],
        [40, 21, 0],
        [38.4, 28, 0],
      ],
    },
  ],
  fire: [
    {
      id: 'rim',
      name: 'Round the crater',
      kind: 'run',
      how: 'All the way round the rim. Do not fall in.',
      at: [-1, -3.4],
      face: -2.71,
      secs: 44,
      gates: [
        [-1.5, -4.5, 0],
        [-0.2, -10.7, 0],
        [-3, -17.1, 0],
        [-9.1, -18.6, 0],
        [-15.8, -18.4, 0],
        [-19.2, -12.4, 0],
        [-19.3, -4.5, 0],
        [-14.3, -1, 0],
        [-7.4, -0.2, 0],
      ],
    },
    {
      id: 'cinder',
      name: 'The cinder glide',
      kind: 'glide',
      how: 'Jump off the crater, press Space again to glide, and ride it to the beach.',
      at: [-4.8, -4.1],
      face: 0.82,
      secs: 19,
      gates: [
        [6, 6, 'air', 17.1],
        [9.6, 9.4, 'air', 14.3],
        [14, 14, 'air', 12.6],
        [20, 19, 'air', 10.4],
        [26, 24, 'air', 8.3],
        [31.6, 29.6, 'air', 6.2],
      ],
    },
    {
      id: 'ash',
      name: 'The ash slope',
      kind: 'run',
      how: 'Down the black path to the sea, and back up.',
      at: [-1.4, 8.9],
      face: 1.99,
      secs: 24,
      gates: [
        [6, 5.6, 0],
        [12, 8, 0],
        [15, 14, 0],
        [18, 20, 0],
        [24, 22.4, 0],
        [30, 24, 0],
        [33, 31, 0],
        [30, 24, 0],
        [24, 22.4, 0],
        [18, 20, 0],
        [15, 14, 0],
        [12, 8, 0],
        [6, 5.6, 0],
      ],
    },
  ],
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
  if (t.kind === 'dive' && !p.perks?.includes('shack')) {
    p.events.push('needdive');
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
}
export const timeText = (s) => s.toFixed(1) + ' s';
