// Fishing: face some water and cast, wait for the float to go under, pull. Pure rules, no graphics.
import { height, waterAt, POND, SEA } from './world.js';
import { ID } from './isles.js';
import { ITEMS, add, gain, wearOut, room, hours } from './items.js';

export const BITE = 0.95; // seconds you have to pull
// Each island has fish of its own. night and rain: only then. Shares are weighed against each other.
export const LOCAL = {
  home: [['squid', 0.5, 'night']],
  castle: [
    ['snapper', 0.6],
    ['lanternfish', 0.6, 'night'],
  ],
  ring: [
    ['flyingfish', 0.6],
    ['ray', 0.9, 'rain'],
  ],
  fire: [
    ['emberperch', 0.7],
    ['grouper', 0.6, 'night'],
  ],
  pine: [['char', 1.6]],
  blossom: [['petalfish', 0.7]],
};
const TABLE = {
    sea: [
      ['bream', 0.62],
      ['parrotfish', 0.38],
    ],
    lake: [
      ['carp', 0.6],
      ['catfish', 0.34],
      ['goldcarp', 0.06],
      ['eel', 0.5, 'night'],
    ],
  },
  hyp = Math.hypot;
export const biting = (lake, night, rain) =>
  [...TABLE[lake ? 'lake' : 'sea'], ...(lake ? [] : LOCAL[ID] || [])].filter(([, , when]) => !when || (when === 'night' ? night : rain));
const deep = (x, z) => waterAt(x, z) - height(x, z) > 0.28;
// The nearest good water in front, or null.
export function waterAhead(p) {
  for (const turn of [0, 0.3, -0.3, 0.6, -0.6]) {
    const s = Math.sin(p.face + turn),
      c = Math.cos(p.face + turn);
    for (const d of [4.2, 3.4, 5, 2.7, 5.8, 2.1, 6.8, 7.8]) {
      const x = p.x + s * d,
        z = p.z + c * d,
        w = waterAt(x, z);
      if (deep(x, z) && Math.abs(w - p.y) < 3.2) return { x, z, y: w, face: p.face + turn };
    }
  }
  return null;
}
export function cast(p, r = Math.random) {
  const w = waterAhead(p);
  if (!w || p.mode !== 'ground' || waterAt(p.x, p.z) - p.y > 0.7) {
    p.events.push('nowater');
    return false;
  }
  p.face = w.face;
  p.fish = {
    state: 'fly',
    t: 0,
    x: w.x,
    y: w.y,
    z: w.z,
    from: { x: p.x, z: p.z },
    wait: (2.2 + r() * 4.5) * (p.perks?.includes('shack') ? 0.5 : 1) * (p.rain > 0.5 ? 0.6 : 1),
    nibbles: r() < 0.45 ? 1 + (r() < 0.4) : 0,
    dip: 0,
  };
  p.events.push('cast');
  return true;
}
// A click while the line is out: pull it in, with or without a fish.
export function pull(p, r = Math.random) {
  const f = p.fish;
  if (!f || f.state === 'fly') return;
  p.fish = null;
  if (f.state !== 'bite') {
    p.events.push(f.state === 'nibble' ? 'early' : 'reel');
    return;
  }
  const table = biting(f.y > SEA + 0.5, hours.night > 0.5, p.rain > 0.5);
  let roll = r() * table.reduce((s, q) => s + q[1], 0);
  let kind = table[0][0];
  for (const [k, share] of table) {
    if (roll < share) {
      kind = k;
      break;
    }
    roll -= share;
  }
  if (!add(p.pack, kind)) {
    p.events.push('full');
    return;
  }
  wearOut(p);
  p.events.push('caught:' + kind);
  gain(p, kind, f.x, f.y, f.z);
}
export function stepFish(p, dt, rodInHand) {
  const f = p.fish;
  if (!f) return;
  f.t += dt;
  f.dip = Math.max(0, f.dip - dt);
  if (!rodInHand || p.mode !== 'ground' || hyp(p.x - f.from.x, p.z - f.from.z) > 0.7) {
    p.fish = null;
    p.events.push('reel');
    return;
  } // walking off reels it in
  if (f.state === 'fly') {
    if (f.t > 0.55) {
      f.state = 'wait';
      f.t = 0;
      p.events.push('plop');
    }
  } else if (f.state === 'wait') {
    if (f.t > f.wait) {
      f.t = 0;
      if (f.nibbles > 0) {
        f.nibbles--;
        f.state = 'nibble';
        f.dip = 0.3;
        p.events.push('nibble');
      } else {
        f.state = 'bite';
        p.events.push('bite');
      }
    }
  } else if (f.state === 'nibble') {
    if (f.t > 0.5) {
      f.state = 'wait';
      f.t = 0;
      f.wait = 0.7 + (f.wait % 1) * 1.6;
    }
  } else if (f.t > BITE) {
    f.state = 'wait';
    f.t = 0;
    f.wait = 2 + (f.wait % 1) * 3;
    f.nibbles = 0;
    p.events.push('gone');
  } // it got away, but the line stays out
}
