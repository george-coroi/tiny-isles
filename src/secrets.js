// Things nobody tells you about. SPOILERS all the way down. Pure rules, no graphics.
//   mosslings: 24 small shy green people, four to an island, each hiding behind a little puzzle
//   bottles with letters in them, falling stars, gulls who have had enough, and a buoy that is very lost
import { ID, ISLES } from './isles.js';
import {
  HALF,
  MOUNTAIN,
  SPAWN,
  SITES,
  POOLS,
  height,
  bare,
  slope,
  inland,
  pathDist,
  waterAt,
  solids,
  boulders,
  rng,
  nearGrotto,
  inCave,
} from './world.js';
import { trees } from './trees.js';
import { TRIALS } from './trials.js';
import { RUNS } from './flume.js';
import { add, spend, gain, toss } from './items.js';
import { gulls } from './critters.js';
import { hurt } from './player.js';

const hyp = Math.hypot,
  TAU = Math.PI * 2;
export const HIDES = ['rock', 'flower', 'ring', 'lily'],
  ALL_MOSS = Object.keys(ISLES).flatMap((i) => HIDES.map((k) => i + ':' + k));
const seed = Object.keys(ISLES).indexOf(ID) * 977 + 41;
// No tall tree between it and the usual view, which looks towards (-1, -1).
const inSight = (x, z) =>
  !trees.some((t) => {
    const a = (t.x - x + t.z - z) * Math.SQRT1_2,
      b = (t.x - x - t.z + z) * Math.SQRT1_2;
    return t.h > 1.8 && a > 0 && a < t.h * 1.15 + 1.2 && Math.abs(b) < 1.7;
  });
// Flat, dry, empty ground with room round it.
export const roomy = (x, z, m) =>
  height(x, z) > 0.8 &&
  Math.abs(height(x, z) - bare(x, z)) < 0.05 &&
  slope(x, z) < 0.4 &&
  waterAt(x, z) < height(x, z) &&
  pathDist(x, z) > 1.2 + m * 0.5 &&
  inSight(x, z) &&
  !inCave(x, height(x, z), z) &&
  !nearGrotto(x, z) &&
  ![...trees, ...solids, ...boulders].some((o) => hyp(o.x - x, o.z - z) < o.r + m) &&
  !SITES.some((s) => hyp(s.x - x, s.z - z) < 5) &&
  !TRIALS.some((s) => hyp(s.x - x, s.z - z) < 4) &&
  !POOLS.some((q) => hyp(q.x - x, q.z - z) < q.r + 2) &&
  !RUNS.some((u) => u.pts.some((q) => hyp(q.x - x, q.z - z) < 1.6)) &&
  hyp(SPAWN.x - x, SPAWN.z - z) > 9;
function hideouts() {
  const r = rng(seed),
    out = {},
    apart = (x, z, d) => Object.values(out).every((o) => hyp(o.x - x, o.z - z) > d);
  const look = (ok, from = 0, to = 58) => {
    for (let slack = 1; slack > 0.2; slack *= 0.8)
      for (let k = 0; k < 2500; k++) {
        const a = r() * TAU,
          d = from + Math.sqrt(r()) * (to - from),
          x = Math.cos(a) * d,
          z = Math.sin(a) * d;
        if (ok(x, z, slack)) return { x, z };
      }
    return null;
  };
  // One odd rock, somewhere high up.
  let best = null;
  for (let k = 0; k < 1500; k++) {
    const x = (r() - 0.5) * 100,
      z = (r() - 0.5) * 100;
    if (roomy(x, z, 0.7) && (!best || height(x, z) > best.h) && hyp(x - MOUNTAIN.x, z - MOUNTAIN.z) > 3) best = { x, z, h: height(x, z) };
  }
  out.rock = best;
  // A flower that will not stay where it is.
  for (let go = 0; go < 60 && !out.flower; go++) {
    const at = look((x, z, s) => roomy(x, z, 0.8 * s) && apart(x, z, 14 * s) && inland(x, z) > 12);
    const hops = [at];
    for (let n = 0; at && n < 4; n++) {
      const last = hops[hops.length - 1];
      let to = null;
      for (let k = 0; k < 160 && !to; k++) {
        const a = r() * TAU,
          d = 5 + r() * 4,
          x = last.x + Math.cos(a) * d,
          z = last.z + Math.sin(a) * d;
        if (roomy(x, z, 0.5) && Math.abs(height(x, z) - height(last.x, last.z)) < 1.6 && hops.every((h) => hyp(h.x - x, h.z - z) > 3.5))
          to = { x, z };
      }
      if (!to) break;
      hops.push(to);
    }
    if (hops.length === 5) out.flower = { ...at, hops };
  }
  // A ring of stones with a gap in it.
  const g = look((x, z, s) => roomy(x, z, 1.5 * s) && apart(x, z, 16 * s));
  if (g) out.ring = { ...g, gap: 0.785 };
  // Lilies floating in a circle, a little way out.
  const l = look(
    (x, z) => {
      const d = waterAt(x, z) - height(x, z);
      return (
        waterAt(x, z) < 0.5 && d > 1.2 && d < 4.6 && hyp(x - SPAWN.x, z - SPAWN.z) > 16 && Math.max(Math.abs(x), Math.abs(z)) < HALF - 12
      );
    },
    20,
    84,
  );
  if (l) out.lily = l;
  return out;
}
export const moss = Object.entries(hideouts())
  .filter(([, o]) => o)
  .map(([kind, o]) => ({ kind, id: ID + ':' + kind, ...o, y: kind === 'lily' ? 0 : height(o.x, o.z), at: 0, show: 0 }));
export const has = (p, id) => !!p.secrets?.includes(id);
export const mossCount = (p) => (p.secrets || []).filter((k) => ALL_MOSS.includes(k)).length;
const LITTLE = { rock: ['crystal', 1], flower: ['moonflower', 2], ring: ['pearl', 1], lily: ['pearl', 1] };
export const THANKS = { 6: { crystal: 3, ironbar: 2 }, 12: { mosspot: 1 }, 24: { goldacorn: 1 } };
const give = (p, kind, n, x, y, z) => {
  const got = add(p.pack, kind, n);
  for (let k = 0; k < got; k++) gain(p, kind, x, y + 0.8, z);
  for (let k = got; k < n; k++) toss(kind, p.x, p.y + 1, p.z, Math.cos(k), 2, Math.sin(k));
};
export function find(p, m) {
  if (has(p, m.id)) return false;
  (p.secrets ??= []).push(m.id);
  m.show = 4.5;
  const n = mossCount(p),
    [kind, k] = LITTLE[m.kind];
  give(p, kind, k, m.x, m.y, m.z);
  p.events.push('moss:' + n);
  for (const [kind, k] of Object.entries(THANKS[n] || {})) give(p, kind, k, m.x, m.y, m.z);
  return true;
}
// What F would do with one, if he is standing by it.
export function mossNear(p) {
  if (p.mode !== 'ground') return null;
  for (const m of moss) {
    if (has(p, m.id) || Math.abs(m.y - p.y) > 1.6) continue;
    if (m.kind === 'rock' && hyp(m.x - p.x, m.z - p.z) < 1.3) return m;
    if (m.kind === 'ring' && hyp(m.x - p.x, m.z - p.z) < 1.9) return m;
  }
  return null;
}
export function fillGap(p, m) {
  if (!spend(p.pack, 'stone', 1)) {
    p.events.push('gapstone');
    return false;
  }
  return find(p, m);
}

// ---- Letters in bottles ----
export const LETTERS = [
  'To whoever finds this: I am fine. I have run out of paper, so this is the last',
  'I put a rock on the highest place I could find. Then I put somebody under it. They asked me to.',
  'Do NOT chase the seagulls. I chased the seagulls. They have a list now, and I am on it.',
  'I followed a flower today. It moved when I got close. I am telling you this because nobody else believes me.',
  'Some nights a star falls down and just lies there, glowing. Run. It does not wait.',
  'Dear Hilda, the soup is nearly gone. So is the spoon. I do not want to talk about the spoon.',
  'A ring of stones with one missing is not a ring. It is a question.',
  'If you swim to the far corner of the sea by Home Isle, you will find out why nobody swims there.',
  'I counted them. Four on every island. They giggle when you walk past.',
  'The lilies were floating in a circle. Lilies do not DO that.',
  'Up, up, down, down, left, right, left, right. My doctor says that this is not a cure. My head has never felt bigger.',
  'This is my last bottle. I hope somebody has been collecting the glass.',
];
export const bottle = { x: 0, y: 0, z: 0, out: false };
function washUp(p) {
  // A new place each day, where the waves come in.
  const r = rng(seed + (p.days || 0) * 131);
  for (let k = 0; k < 900; k++) {
    const a = r() * TAU,
      d = 34 + r() * 30,
      x = Math.cos(a) * d,
      z = Math.sin(a) * d,
      h = height(x, z);
    if (
      h > 0.15 &&
      h < 0.5 &&
      slope(x, z) < 0.35 &&
      hyp(SPAWN.x - x, SPAWN.z - z) > 9 &&
      ![...trees, ...solids, ...boulders].some((o) => hyp(o.x - x, o.z - z) < o.r + 0.8)
    )
      return Object.assign(bottle, { x, z, y: h, out: true });
  }
  bottle.out = false;
}
export const bottleNear = (p) => p.mode === 'ground' && bottle.out && hyp(bottle.x - p.x, bottle.z - p.z) < 1.5;
export function readBottle(p) {
  bottle.out = false;
  const n = p.letters || 0;
  p.letters = n + 1;
  p.lastBottle = p.days || 0;
  p.events.push('letter');
  return { n: (n % LETTERS.length) + 1, text: LETTERS[n % LETTERS.length] };
}

// ---- Falling stars: one on a clear night, if he is out of doors ----
export const star = { on: false, fall: 0, left: 0, x: 0, y: 0, z: 0, night: -1, wait: 30 };
export const STAYS = 80;
function stars(dt, p, night, r) {
  if (star.on) {
    if (star.fall < 1) {
      star.fall = Math.min(1, star.fall + dt / 1.7);
      if (star.fall === 1) p.events.push('starlands');
    } else if ((star.left -= dt) < 0) {
      star.on = false;
      p.events.push('stargone');
    }
    return;
  }
  if (night < 0.8 || star.night === p.days || p.inside || p.depth || p.rain > 0.3) return;
  if ((star.wait -= dt) > 0) return;
  for (let k = 0; k < 300; k++) {
    const a = r() * TAU,
      d = 18 + r() * 16,
      x = p.x + Math.cos(a) * d,
      z = p.z + Math.sin(a) * d;
    if (Math.max(Math.abs(x), Math.abs(z)) > 60 || !roomy(x, z, 0.6)) continue;
    Object.assign(star, { on: true, fall: 0, left: STAYS, x, z, y: height(x, z), night: p.days, wait: 20 + r() * 60 });
    p.events.push('starfalls');
    return;
  }
}
export const starNear = (p) => star.on && star.fall >= 1 && p.mode === 'ground' && hyp(star.x - p.x, star.z - p.z) < 1.7;
export function catchStar(p) {
  star.on = false;
  p.extra = Math.min(40, (p.extra || 0) + 20);
  give(p, 'crystal', 2, star.x, star.y, star.z);
  p.events.push('starcaught', 'goldheart');
}

// ---- Gulls with long memories ----
export const mob = { left: 0, rude: [], peck: 0 };
export const PATIENCE = 5;
function revenge(dt, p) {
  const now = p.clock || 0;
  if (mob.left <= 0) {
    if (p.cries.some((c) => c.kind === 'gull') && !(mob.rude.at(-1) > now - 1.5)) mob.rude.push(now);
    mob.rude = mob.rude.filter((t) => t > now - 75);
    if (mob.rude.length >= PATIENCE) {
      Object.assign(mob, { left: 11, rude: [], peck: 1.5 });
      p.events.push('gullmob');
    }
    return;
  }
  mob.left -= dt;
  if (p.mode === 'swim' || p.mode === 'dive' || p.inside || p.depth) mob.left = Math.min(mob.left, 0);
  if (mob.left <= 0) {
    for (const g of gulls) Object.assign(g, { state: 'up', t: 5 });
    p.events.push('gullsdone');
    return;
  }
  // They come from all over, wheel round his head, and peck. Never his last heart.
  gulls.forEach((g, i) => {
    const a = now * (2.3 + i * 0.12) + (i / gulls.length) * TAU,
      R = 1.1 + (i % 3) * 0.55 + Math.sin(now * 3 + i) * 0.3,
      x = p.x + Math.cos(a) * R,
      z = p.z + Math.sin(a) * R,
      y = p.y + 1.7 + Math.sin(now * 4 + i * 2) * 0.5,
      far = hyp(x - g.x, z - g.z),
      k = Math.min(1, (dt * (far > 6 ? 14 : 9)) / Math.max(far, 0.4));
    Object.assign(g, {
      state: 'fly',
      want: null,
      walk: null,
      vx: -Math.sin(a) * 5,
      vz: Math.cos(a) * 5,
      x: g.x + (x - g.x) * k,
      z: g.z + (z - g.z) * k,
      y: g.y + (y - g.y) * Math.min(1, dt * 5),
    });
  });
  if ((mob.peck -= dt) < 0) {
    mob.peck = 1.1;
    if (gulls.some((g) => hyp(g.x - p.x, g.z - p.z) < 3)) {
      p.cries.push({ x: p.x, z: p.z, kind: 'gull' });
      if (!p.gentle && p.health > 25) hurt(p, 5);
      p.events.push('gullpeck');
    }
  }
}

// ---- A very lost buoy ----
export const BUOY = ID === 'home' ? { x: -(HALF - 9), z: -(HALF - 9) } : null;
export const buoyNear = (p) => !!BUOY && p.mode === 'swim' && hyp(BUOY.x - p.x, BUOY.z - p.z) < 2.6;

export function resetSecrets(p) {
  p.secrets = (p.secrets || []).filter((k, i, a) => a.indexOf(k) === i);
  for (const m of moss) Object.assign(m, { at: 0, show: 0 });
  Object.assign(star, { on: false, night: -1, wait: 30 });
  Object.assign(mob, { left: 0, rude: [] });
  bottle.out = false;
  if (p.lastBottle !== p.days) washUp(p);
}
export function stepSecrets(dt, p, night, r = Math.random) {
  for (const m of moss) {
    m.show = Math.max(0, m.show - dt);
    if (has(p, m.id)) continue;
    if (m.kind === 'flower') {
      const h = m.hops[m.at];
      if (hyp(h.x - p.x, h.z - p.z) < 1.1 && Math.abs(height(h.x, h.z) - p.y) < 1.4) {
        if (m.at < m.hops.length - 1) {
          m.at++;
          p.events.push('flowerhops');
        } else {
          Object.assign(m, { x: h.x, z: h.z, y: height(h.x, h.z) });
          find(p, m);
        }
      }
    }
    if (m.kind === 'lily' && (p.mode === 'swim' || p.mode === 'dive') && hyp(m.x - p.x, m.z - p.z) < 0.8) find(p, m);
  }
  if (!bottle.out && p.lastBottle !== p.days && !p.inside) washUp(p);
  stars(dt, p, night, r);
  revenge(dt, p);
}
// Two ups, two downs, left, right, left, right.
const CODE = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight'],
  SAME = { KeyW: 'ArrowUp', KeyS: 'ArrowDown', KeyA: 'ArrowLeft', KeyD: 'ArrowRight' };
let last = [];
export function typed(code) {
  last = [...last, SAME[code] || code].slice(-CODE.length);
  if (last.join() !== CODE.join()) return false;
  last = [];
  return true;
}
