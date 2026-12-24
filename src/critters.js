// How the crabs, seagulls and parrots behave. Crabs guard their patch and make off with things. Gulls land, strut and steal food. Parrots go about
// in twos, copy what they hear, and will sit on his shoulder for a piece of fruit. Pure rules, no graphics.
import { ITEMS, loose, spend } from './items.js';
import { hurt } from './player.js';
import { height, inland, boulders, solids, bare, waterAt, underRoof, rng, clamp, SPAWN, MOUNTAIN } from './world.js';
import { COLD } from './isles.js';

const hyp = Math.hypot,
  TAU = Math.PI * 2;
export const crabs = [],
  gulls = [],
  parrots = [],
  perches = [];
const FRUIT = new Set(['mango', 'banana', 'coconut', 'pineapple', 'berry']),
  RIDE = 300; // seconds a parrot stays on his shoulder
export const isFruit = (kind) => FRUIT.has(kind);
const beach = (x, z) => {
  const h = height(x, z);
  return h > 0.15 && h < 1.7 && h > waterAt(x, z) + 0.1 && ![...boulders, ...solids].some((b) => hyp(b.x - x, b.z - z) < b.r + 0.5);
};
// Somewhere to stand near a place, or null.
function shoreNear(x, z, reach, r) {
  for (let k = 0; k < 40; k++) {
    const a = r() * TAU,
      d = Math.sqrt(r()) * reach,
      X = x + Math.cos(a) * d,
      Z = z + Math.sin(a) * d;
    if (beach(X, Z) && inland(X, Z) < 13) return { x: X, z: Z };
  }
  return null;
}

// ---- Setting them out ----
export function settle(spots) {
  const r = rng(404);
  crabs.length = gulls.length = parrots.length = 0;
  perches.splice(0, perches.length, ...spots);
  for (let n = 0; n < (COLD ? 0 : 9); n++) {
    // In twos and threes, so that they have somebody to argue with.
    const by = n % 3 ? crabs[n - 1].home : null,
      a = n < 3 ? 0.62 : r() * TAU;
    let at = by && shoreNear(by.x, by.z, 4, r);
    for (let k = 80; !at && k > 20; k -= 0.4) {
      const x = Math.cos(a) * k,
        z = Math.sin(a) * k;
      if (inland(x, z) > 2.4 && beach(x, z)) at = { x, z };
    }
    if (!at) continue;
    crabs.push({
      ...at,
      home: { ...at },
      coat: [0, 1, 0, 2, 0, 1, 1, 2, 0][n],
      state: 'idle',
      t: r() * 4,
      dx: 0,
      dz: 0,
      v: 0,
      way: 1,
      step: 0,
      dug: 0,
      loot: null,
      pinch: 0,
    });
  }
  const camp = shoreNear(SPAWN.x + 8, SPAWN.z + 4, 9, r) || SPAWN;
  for (const [x, z, up] of [
    [camp.x, camp.z, 8],
    [camp.x + 1.6, camp.z + 1, 9],
    [camp.x - 1.4, camp.z + 1.8, 10],
    [camp.x + 0.6, camp.z - 2, 9],
    [56, -8, 10],
    [-40, 40, 10],
    [Math.max(-40, MOUNTAIN.x), Math.max(-40, MOUNTAIN.z), 31],
  ]) {
    const n = gulls.length,
      down = n < 3;
    gulls.push({
      cx: x,
      cz: z,
      up,
      x,
      z,
      y: down ? height(x, z) : up,
      a: n * 1.7,
      R: 9 + n,
      dir: n % 2 ? -1 : 1,
      face: n,
      state: down ? 'stand' : 'fly',
      t: 4 + r() * 20,
      step: 0,
      peck: 0,
      flap: r() * 9,
      walk: null,
      high: n === 6,
    });
  }
  for (let n = 0; n < (COLD ? 0 : 6) && perches.length > n + 2; n++) {
    const mate = n % 2 ? parrots[n - 1] : null,
      free = perches
        .filter((q) => !q.used)
        .sort((a, b) => (mate ? hyp(a.x - mate.x, a.z - mate.z) - hyp(b.x - mate.x, b.z - mate.z) : a.order - b.order)),
      at = free[mate ? 0 : Math.min(free.length - 1, n * 3)];
    at.used = true;
    parrots.push({
      x: at.x,
      y: at.y,
      z: at.z,
      perch: at,
      coat: n >> 1,
      mate: null,
      state: 'sit',
      t: 2 + r() * 5,
      face: r() * TAU,
      look: 0,
      bob: 0,
      flap: r() * 9,
      say: 0,
    });
    if (mate) {
      mate.mate = parrots[n];
      parrots[n].mate = mate;
    }
  }
}

// ---- Crabs ----
const material = (o) => !ITEMS[o.kind].uses && !ITEMS[o.kind].place && !ITEMS[o.kind].charm && !ITEMS[o.kind].light;
function crab(c, dt, p, r, quick) {
  const px = c.x - p.x,
    pz = c.z - p.z,
    d = hyp(px, pz) || 1,
    near = p.mode === 'ground' && Math.abs(p.y - height(c.x, c.z)) < 1.6 && !p.inside && !p.depth,
    go = (x, z, pace) => {
      const l = hyp(x, z) || 1;
      c.dx = x / l;
      c.dz = z / l;
      c.pace = pace;
    };
  c.t -= dt;
  c.pinch -= dt;
  c.pace = 0;
  if (c.loot && !loose.includes(c.loot)) c.loot = null; // he got it back
  const rival = crabs.find((o) => o !== c && o.state !== 'dig' && hyp(o.x - c.x, o.z - c.z) < 2.6);
  if (c.state === 'dig') {
    if (near && d < 6) c.t = Math.max(c.t, 3);
    if (c.t <= 0) [c.state, c.t] = ['idle', 2];
  } else if (near && d < 4.5 && (quick || p.mount) && c.state !== 'flee') {
    if (c.loot) c.loot = null; // drops it and runs
    [c.state, c.t] = ['flee', 1.2 + r() * 0.8];
    const s = r() < 0.5 ? 1 : -1;
    c.goal = [px / d + (-pz / d) * s * 0.7, pz / d + (px / d) * s * 0.7];
  } else if (c.state === 'flee') {
    go(...c.goal, 4);
    if (c.t <= 0) [c.state, c.t] = ['dig', 5 + r() * 3];
  } else if (near && d < 2.2 && !c.loot) {
    // Claws up. Stay this close and it pinches.
    if (c.state !== 'guard') [c.state, c.t] = ['guard', 0.9];
    if (d > 0.75) go(-px, -pz, c.t < 0 ? 1.1 : 0);
    if (d < 0.95 && c.t < 0 && c.pinch < 0) {
      c.pinch = 3;
      p.events.push('pinch');
      if (!p.gentle && p.health > 20) hurt(p, 10);
      p.vx -= (px / d) * 5;
      p.vz -= (pz / d) * 5;
    }
  } else if (c.loot) {
    // Off home with it, holding it over its head. It stays an ordinary thing on the ground, so he can always pick it up.
    const x = c.home.x - c.x,
      z = c.home.z - c.z;
    if (near && d < 2.6) {
      c.loot = null;
      [c.state, c.t] = ['flee', 1];
      c.goal = [px, pz];
    } else if (hyp(x, z) < 0.6 || c.t < 0) {
      c.loot = null;
      [c.state, c.t] = ['idle', 6];
    } else go(x, z, 1.5);
  } else {
    if (c.state === 'guard') [c.state, c.t] = ['idle', 1];
    if (c.t <= 0) {
      const find =
        d > 3.5 &&
        loose.find(
          (o) =>
            o.still &&
            o.age > 5 &&
            material(o) &&
            hyp(o.x - c.x, o.z - c.z) < 7 &&
            hyp(o.x - c.home.x, o.z - c.home.z) > 1.4 &&
            beach(o.x, o.z) &&
            !crabs.some((q) => q.loot === o || q.want === o),
        );
      if (c.state === 'fetch') [c.state, c.t, c.want] = ['idle', 3, null];
      else if (find && r() < 0.6) [c.state, c.t, c.want] = ['fetch', 9, find];
      else if (rival && r() < 0.6) [c.state, c.t] = ['wave', 2 + r() * 2.5];
      else if (c.state === 'walk' || c.state === 'wave') [c.state, c.t] = ['idle', 1.5 + r() * 4];
      else {
        const x = c.home.x - c.x,
          z = c.home.z - c.z,
          a = r() * TAU;
        c.goal = hyp(x, z) > 3.5 ? [x, z] : [Math.cos(a), Math.sin(a)];
        [c.state, c.t] = ['walk', 1.2 + r() * 2];
      }
    }
    if (c.state === 'walk') go(...c.goal, 0.8);
    if (c.state === 'fetch') {
      const o = c.want;
      if (!o || !loose.includes(o)) [c.state, c.want] = ['idle', null];
      else if (hyp(o.x - c.x, o.z - c.z) < 0.45) {
        c.loot = o;
        c.want = null;
        [c.state, c.t] = ['idle', 25];
      } else go(o.x - c.x, o.z - c.z, 1.7);
    }
  }
  c.v += (c.pace - c.v) * Math.min(1, dt * 9);
  if (c.v > 0.05) {
    const x = c.x + c.dx * c.v * dt,
      z = c.z + c.dz * c.v * dt;
    if (beach(x + c.dx * 0.25, z + c.dz * 0.25)) [c.x, c.z] = [x, z];
    else if (c.state === 'flee') [c.state, c.t] = ['dig', 5];
    else if (c.state === 'walk') c.t = 0;
    c.step += c.v * dt;
  }
  if (c.loot) Object.assign(c.loot, { x: c.x, z: c.z, y: height(c.x, c.z) + 0.75, still: true });
  else if (c.had) c.had.y = height(c.had.x, c.had.z) + 0.02;
  c.had = c.loot;
  c.dug += ((c.state === 'dig' ? 1 : 0) - c.dug) * Math.min(1, dt * 7);
}

// ---- Seagulls ----
const FLY = 5.4;
export function shoo(g, p, r) {
  g.state = 'up';
  g.t = 1.4 + r();
  g.a = Math.atan2(g.x - p.x, g.z - p.z) + (r() - 0.5) * 1.2;
  g.walk = g.want = null;
}
function gull(g, dt, p, r, quick) {
  const d = hyp(g.x - p.x, g.z - p.z),
    low = g.state === 'stand' && p.mode !== 'swim' && !p.inside && !p.depth;
  g.t -= dt;
  g.flap += dt;
  g.peck = Math.max(0, g.peck - dt);
  if (low && (d < (quick ? 6 : 2.3) || (p.mode === 'glide' && d < 7))) {
    // One goes, they all go.
    p.cries.push({ x: g.x, z: g.z, kind: 'gull' });
    for (const o of gulls) if (o.state === 'stand' && hyp(o.x - g.x, o.z - g.z) < 9) shoo(o, p, r);
    return;
  }
  if (g.state === 'stand') {
    // Struts about, pecking, with an eye out for somebody's lunch.
    if (!g.want && r() < dt * 0.8) {
      g.want =
        loose.find(
          (o) =>
            o.still &&
            o.age > 6 &&
            ITEMS[o.kind].food &&
            hyp(o.x - g.x, o.z - g.z) < 12 &&
            beach(o.x, o.z) &&
            hyp(o.x - p.x, o.z - p.z) > 3.5,
        ) || null;
      if (g.want) g.walk = g.want;
    }
    if (g.want && !loose.includes(g.want)) g.want = g.walk = null;
    if (g.walk) {
      const x = g.walk.x - g.x,
        z = g.walk.z - g.z,
        l = hyp(x, z),
        v = g.want ? 2 : 0.9;
      if (l < 0.35) {
        if (g.want) {
          loose.splice(loose.indexOf(g.want), 1);
          p.events.push('gullstole');
          g.want = null;
          shoo(g, p, r); // and away with it
          return;
        }
        g.walk = null;
        g.peck = 0.5;
      } else if (beach(g.x + (x / l) * 0.3, g.z + (z / l) * 0.3)) {
        g.x += (x / l) * v * dt;
        g.z += (z / l) * v * dt;
        g.dx = x / l;
        g.dz = z / l;
        g.step += v * dt;
      } else g.walk = g.want = null;
    } else if (r() < dt * 0.9) {
      if (r() < 0.5) g.peck = 0.5;
      else {
        const to = shoreNear(g.x, g.z, 3, r);
        if (to) g.walk = to;
      }
    }
    g.y = height(g.x, g.z);
    if (g.t < 0 && !g.want) shoo(g, { x: g.x + r() - 0.5, z: g.z + r() - 0.5 }, r);
    return;
  }
  // In the air: climbing away, circling, or coming down to land.
  let tx, tz, ty;
  if (g.state === 'up') {
    [tx, tz, ty] = [g.x + Math.sin(g.a) * 9, g.z + Math.cos(g.a) * 9, g.up];
    if (g.t < 0) [g.state, g.t] = ['fly', 14 + r() * 26];
  } else if (g.state === 'land') {
    [tx, tz, ty] = [g.to.x, g.to.z, height(g.to.x, g.to.z)];
    const l = hyp(tx - g.x, tz - g.z);
    ty += Math.min(g.up, l * 0.55);
    if (d < 4 && l < 6) shoo(g, p, r);
    else if (l < 0.4) {
      Object.assign(g, { state: 'stand', x: tx, z: tz, y: height(tx, tz), t: 15 + r() * 35, walk: null });
      return;
    }
  } else {
    g.a += (g.dir * dt * FLY) / g.R / 1.2;
    [tx, tz, ty] = [g.cx + Math.sin(g.a) * g.R, g.cz + Math.cos(g.a) * g.R, g.up + Math.sin(g.flap * 0.25) * 0.8];
    if (g.t < 0 && !g.high) {
      const lunch = loose.find(
          (o) =>
            o.still &&
            o.age > 6 &&
            ITEMS[o.kind].food &&
            hyp(o.x - g.x, o.z - g.z) < 26 &&
            beach(o.x, o.z) &&
            hyp(o.x - p.x, o.z - p.z) > 7,
        ),
        to = lunch ? shoreNear(lunch.x, lunch.z, 2, r) : shoreNear(g.cx, g.cz, 10, r);
      if (to && hyp(to.x - p.x, to.z - p.z) > 6) Object.assign(g, { state: 'land', to });
      else g.t = 5;
    }
  }
  const x = tx - g.x,
    z = tz - g.z,
    l = hyp(x, z) || 1,
    v = Math.min(FLY, l * 1.6 + 0.6),
    k = Math.min(1, dt * 2.4);
  g.vx = (g.vx || 0) + ((x / l) * v - (g.vx || 0)) * k;
  g.vz = (g.vz || 0) + ((z / l) * v - (g.vz || 0)) * k;
  if (g.state === 'land' && l < 3) [g.vx, g.vz] = [(x / l) * v, (z / l) * v]; // no overshooting
  g.x += g.vx * dt;
  g.z += g.vz * dt;
  g.y += clamp((ty - g.y) * 1.6, -3.4, 4.2) * dt;
  g.y = Math.max(g.y, Math.max(0, height(g.x, g.z)) + (g.state === 'land' ? 0 : 1.2));
  g.rising = ty - g.y > 0.6;
}

// ---- Parrots ----
function perchFor(q, p, r, by = null) {
  const free = perches.filter((o) => !o.used),
    good = free.filter((o) => hyp(o.x - p.x, o.z - p.z) > 9 && hyp(o.x - q.x, o.z - q.z) < 55),
    list = good.length ? good : free;
  if (!list.length) {
    // Nowhere left to sit: the beach will do.
    const at = shoreNear(q.x, q.z, 25, r);
    return at && { ...at, y: height(at.x, at.z) };
  }
  if (by) return list.sort((a, b) => hyp(a.x - by.x, a.z - by.z) - hyp(b.x - by.x, b.z - by.z))[0];
  return list[Math.floor(r() * list.length)];
}
function flyTo(q, to, state) {
  const run = hyp(to.x - q.x, to.z - q.z);
  let top = Math.max(q.y, to.y);
  for (let k = 1; k < 10; k++) top = Math.max(top, bare(q.x + ((to.x - q.x) * k) / 10, q.z + ((to.z - q.z) * k) / 10) + 5);
  Object.assign(q, {
    state,
    from: { x: q.x, y: q.y, z: q.z },
    to,
    k: 0,
    secs: Math.max(0.9, run / 6.5),
    arch: state === 'come' ? 1 : Math.max(1.5, top - Math.max(q.y, to.y)),
  });
}
function away(q, p, r, by) {
  const to = perchFor(q, p, r, by);
  if (!to) return null;
  if (q.perch) q.perch.used = false;
  to.used = true;
  q.perch = to;
  flyTo(q, to, 'fly');
  return to;
}
function parrot(q, dt, p, r, quick) {
  q.t -= dt;
  q.flap += dt;
  q.say = Math.max(0, q.say - dt);
  const d = hyp(q.x - p.x, q.z - p.z),
    treat = isFruit(p.handKind) && p.mode === 'ground' && !p.inside && !p.depth;
  if (q.state === 'shoulder') {
    if (q.t < 0 || ['swim', 'dive', 'climb'].includes(p.mode) || p.hurt > 0.4 || p.inside || p.depth) {
      p.events.push('parrotoff');
      if (!away(q, p, r)) q.t = 5;
    }
    return;
  }
  if (q.state === 'fly' || q.state === 'come') {
    q.k = Math.min(1, q.k + dt / q.secs);
    const e = q.k * q.k * (3 - 2 * q.k),
      { from, to } = q,
      ox = q.x,
      oz = q.z;
    q.x = from.x + (to.x - from.x) * e;
    q.z = from.z + (to.z - from.z) * e;
    q.y = from.y + (to.y - from.y) * e + Math.sin(e * Math.PI) * q.arch;
    if (hyp(q.x - ox, q.z - oz) > 1e-4) q.face = Math.atan2(q.x - ox, q.z - oz);
    if (q.k >= 1) {
      q.t = q.state === 'come' ? 12 : 3 + r() * 5;
      q.state = q.state === 'come' ? 'beg' : 'sit';
    }
    return;
  }
  if (q.state === 'beg') {
    // On the ground by his feet, waiting for the fruit.
    q.face = Math.atan2(p.x - q.x, p.z - q.z);
    if (!treat || d > 5 || quick || q.t < 0) away(q, p, r);
    return;
  }
  if (treat && !quick && d < 9 && !parrots.some((o) => ['come', 'beg', 'shoulder'].includes(o.state))) {
    const a = Math.atan2(q.x - p.x, q.z - p.z),
      x = p.x + Math.sin(a) * 1.5,
      z = p.z + Math.cos(a) * 1.5;
    if (height(x, z) > waterAt(x, z) + 0.1 && Math.abs(height(x, z) - p.y) < 0.8 && !underRoof(p.x, p.y, p.z)) {
      if (q.perch) q.perch.used = false;
      q.perch = null;
      flyTo(q, { x, z, y: height(x, z) }, 'come');
      return;
    }
  }
  if (!treat && d < 4.6 && Math.abs(q.y - p.y) < 6) {
    p.cries.push({ x: q.x, z: q.z, kind: 'squawk' });
    const to = away(q, p, r);
    if (to && q.mate?.state === 'sit') away(q.mate, p, r, to); // where one goes the other goes
    return;
  }
  if (q.t < 0) {
    q.t = 1.5 + r() * 4;
    q.look = r() < 0.4 ? 0 : r() < 0.5 ? 1 : -1;
    if (r() < 0.3) q.bob = 0.8;
  }
  q.bob = Math.max(0, q.bob - dt);
}
export const beggar = (p) => parrots.find((q) => q.state === 'beg' && hyp(q.x - p.x, q.z - p.z) < 2.6) || null;
export function treat(p, q) {
  if (!isFruit(p.handKind) || !spend(p.pack, p.handKind, 1)) return false;
  Object.assign(q, { state: 'shoulder', t: RIDE });
  p.events.push('parroton');
  return true;
}
// Something was heard near by: now and then a parrot says it back.
export function heard(kind, p, r = Math.random) {
  const q = parrots.find((o) => ['sit', 'shoulder', 'beg'].includes(o.state) && (o.state === 'shoulder' || hyp(o.x - p.x, o.z - p.z) < 11));
  if (!q || (q.quiet || 0) > p.clock || r() > 0.4) return null;
  q.quiet = p.clock + 9;
  q.bob = 0.8;
  q.say = 1.6;
  return { kind, q };
}
export function stepCritters(dt, p, r = Math.random) {
  p.clock = (p.clock || 0) + dt;
  p.cries ??= [];
  const quick = hyp(p.vx, p.vz) > 5.4,
    close = (o, d) => Math.abs(o.x - p.x) < d && Math.abs(o.z - p.z) < d;
  for (const c of crabs) if (close(c, 40) || c.loot) crab(c, dt, p, r, quick);
  for (const g of gulls) gull(g, dt, p, r, quick);
  for (const q of parrots) if (close(q, 45) || q.state !== 'sit') parrot(q, dt, p, r, quick);
}
