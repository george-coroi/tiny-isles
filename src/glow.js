// Glow rocks: round boulders with light inside. Hit one three times and it bursts into glowstones; five glowstones make a new heart.
// Broken ones come back one at a time, out of sight. Pure rules, no graphics.
import { ID, HOME, COLD } from './isles.js';
import {
  SITES,
  MOUNTAIN,
  height,
  ground,
  bare,
  rng,
  waterAt,
  caveS,
  inland,
  slope,
  pathDist,
  boulders,
  solids,
  clamp,
  SPAWN,
  POND,
  CAVE,
} from './world.js';
import { solidAt, fruit } from './trees.js';

export const REACH = 2,
  SWING = 0.42,
  STRIKE = 0.14,
  PER_HEART = 5,
  MOST = 300,
  HITS = 3,
  REFILL = 600,
  LEFT = 4, // how many there are on an island: they are meant to be a find
  FAR = 30;
export const rocks = []; // { x, y, z, r, hits left, hurt: time since the last hit, on, fall: height still to drop }
export const shards = []; // { x, y, z, vx, vy, vz, age }
const r = rng(41),
  hyp = Math.hypot;

(function place() {
  const clear = (x, z, d) =>
    SITES.every((s) => hyp(s.x - x, s.z - z) > 5) &&
    !solidAt(x, z, d) &&
    boulders.every((b) => hyp(b.x - x, b.z - z) > b.r + d) &&
    solids.every((b) => hyp(b.x - x, b.z - z) > b.r + d) &&
    rocks.every((b) => hyp(b.x - x, b.z - z) > 4) &&
    fruit.every((f) => hyp(f.x - x, f.z - z) > 1.3);
  const add = (x, z, on, y) => rocks.push({ x, z, y: y ?? height(x, z), r: 0.55, hits: HITS, hurt: 9, on, fall: 0 });
  const near = (cx, cz, from, to, n, on) => {
    for (let k = 0, made = 0; k < 400 && made < n; k++) {
      const a = r() * 6.283,
        d = from + r() * (to - from),
        x = cx + Math.cos(a) * d,
        z = cz + Math.sin(a) * d;
      if (
        height(x, z) > 0.7 &&
        hyp(x - POND.x, z - POND.z) > POND.r + 0.5 &&
        slope(x, z) < 0.35 &&
        pathDist(x, z) > 1.7 &&
        clear(x, z, 0.9) &&
        !(caveS(x, z) < 1 && bare(x, z) < 8)
      ) {
        add(x, z, on);
        made++;
      }
    }
  };
  if (COLD) return; // Pine Isle has trial stones instead
  if (!HOME) {
    near(28, 28, 0, 10, 2, true);
    near(0, 0, 14, 58, ID === 'ring' ? 5 : 8, true);
    near(MOUNTAIN.x, MOUNTAIN.z, 12, 30, 5, true);
    near(0, 0, 14, 58, 4, false);
    return;
  }
  near(29, 29.5, 0, 3.5, 1, true); // one just off the beach, to find straight away
  near(POND.x, POND.z, POND.r + 1, POND.r + 5, 4, true);
  near(POND.x, POND.z, POND.r + 1, POND.r + 7, 4, false);
  for (const [x, z] of [
    [-18.5, -4.6],
    [-9.2, -8.8],
    [-12.6, -11],
  ])
    add(x, z, true, CAVE.floor);
  for (const [x, z] of [
    [14, 20],
    [-4, 22],
    [22, 6],
  ])
    near(x, z, 2, 9, 1, true);
  for (const [x, z] of [
    [6, 30],
    [28, 12],
    [-20, 26],
    [-2, 30],
  ])
    near(x, z, 0, 10, 1, false);
  near(-18, -22, 21, 26, 2, true);
  near(-18, -22, 12, 17, 1, true);
  near(-18, -22, 3, 7, 1, true);
})();

// Keep only a few, as far apart as they will go. The first one is always the one near the start.
if (rocks.length > LEFT) {
  const keep = [rocks[0]];
  while (keep.length < LEFT)
    keep.push(
      rocks
        .filter((b) => !keep.includes(b))
        .map((b) => [Math.min(...keep.map((k) => hyp(k.x - b.x, k.z - b.z))), b])
        .sort((a, b) => b[0] - a[0])[0][1],
    );
  rocks.splice(0, rocks.length, ...keep);
  for (const b of rocks) b.on = true;
}

// A heart costs five glowstones, or ten once he has ten hearts. p.bank: how many towards the next.
export const heartCost = (p) => (p.max >= 200 ? PER_HEART * 2 : PER_HEART);
export function gotStone(p) {
  p.bank = (p.bank ?? p.stones % PER_HEART) + 1;
  p.stones++;
  p.events.push('stone');
  if (p.bank < heartCost(p)) return;
  if (p.max >= MOST) {
    p.bank = heartCost(p);
    return;
  }
  p.bank = 0;
  p.max += 20;
  p.health = p.max;
  p.events.push('heart');
}

export function burst(b, events) {
  b.on = false;
  b.hits = HITS;
  events.push('burst');
  for (let k = 0; k < 3; k++) {
    const a = k * 2.1 + r(),
      v = 2 + r() * 1.2;
    shards.push({ x: b.x, y: b.y + 0.7, z: b.z, vx: Math.cos(a) * v, vy: 6 + r() * 1.5, vz: Math.sin(a) * v, age: 0, seed: r() * 9 });
  }
}
// Fills the empty place nearest the point given, from above.
export function drop(x, z) {
  let best = null,
    d = 1e9;
  for (const b of rocks)
    if (!b.on && hyp(b.x - x, b.z - z) < d) {
      best = b;
      d = hyp(b.x - x, b.z - z);
    }
  if (best && d < 16) {
    best.on = true;
    best.hits = HITS;
    best.hurt = 9;
    best.fall = 14;
  }
  return best;
}

export function stepGlow(p, input, dt) {
  p.stones ??= 0;
  p.max ??= 100;
  p.swing ??= 9;
  const was = p.swing;
  p.swing += dt;
  if (input.hit && p.swing > SWING && (p.mode === 'ground' || p.mode === 'air')) {
    p.swing = 0;
    let near = REACH + 0.6; // turn and step in to the nearest one, so you never miss by a hair
    for (const b of rocks) {
      const dx = b.x - p.x,
        dz = b.z - p.z,
        d = hyp(dx, dz);
      if (b.on && b.fall <= 0 && d < near && Math.abs(b.y - p.y) < 1.6) {
        near = d;
        p.face = Math.atan2(dx, dz);
        if (d > 1.4) {
          p.vx += (dx / d) * 5;
          p.vz += (dz / d) * 5;
        }
      }
    }
  } else if (was < STRIKE && p.swing >= STRIKE) {
    let hit = null,
      near = REACH;
    for (const b of rocks)
      if (b.on && b.fall <= 0) {
        const dx = b.x - p.x,
          dz = b.z - p.z,
          d = hyp(dx, dz);
        if (d < near && Math.abs(b.y - p.y) < 1.6 && dx * Math.sin(p.face) + dz * Math.cos(p.face) > d * 0.25) {
          near = d;
          hit = b;
        }
      }
    if (hit) {
      hit.hits--;
      hit.hurt = 0;
      if (hit.hits <= 0) burst(hit, p.events);
      else p.events.push('crack');
    } else p.events.push('swish');
  }
  if ((p.refill = (p.refill ?? 0) + dt) > REFILL) {
    p.refill = 0;
    const b = rocks.find((b) => !b.on && hyp(b.x - p.x, b.z - p.z) > FAR);
    if (b) {
      drop(b.x, b.z);
      b.fall = 0;
    }
  }
  for (const b of rocks) {
    b.hurt += dt;
    if (b.fall > 0) {
      b.fall = Math.max(0, b.fall - dt * 7);
      if (!b.fall) p.events.push('thud');
    }
    if (!b.on || b.fall > 1) continue;
    const dx = p.x - b.x,
      dz = p.z - b.z,
      d = hyp(dx, dz),
      min = b.r + 0.3; // solid
    if (d < min && d > 1e-4 && p.y < b.y + 1 && p.y > b.y - 1.2 && p.mode !== 'climb') {
      p.x = b.x + (dx / d) * min;
      p.z = b.z + (dz / d) * min;
      if (p.mode === 'ground') p.y = ground(p.x, p.y, p.z);
    }
  }
  for (let i = shards.length - 1; i >= 0; i--) {
    const s = shards[i];
    s.age += dt;
    const dx = p.x - s.x,
      dy = p.y + 0.7 - s.y,
      dz = p.z - s.z,
      d = hyp(dx, dy, dz);
    if (s.age > 0.55 && d < 4.2) {
      const k = (13 * dt) / d;
      s.x += dx * k;
      s.y += dy * k;
      s.z += dz * k;
      s.vx = s.vy = s.vz = 0;
    } // flies to you
    else {
      s.vy -= 20 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      const g = Math.max(ground(s.x, s.y + 0.5, s.z), waterAt(s.x, s.z)) + 0.22;
      if (s.y < g) {
        s.y = g;
        s.vy = Math.abs(s.vy) > 2 ? -s.vy * 0.4 : 0;
        s.vx *= 0.6;
        s.vz *= 0.6;
      }
    }
    if (d < 0.6 && s.age > 0.3) {
      shards.splice(i, 1);
      gotStone(p);
    }
  }
}
