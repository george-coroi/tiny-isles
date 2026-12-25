// Blossom Isle's water: pools on the steps of the hill, joined by flumes. Open a gate and the water runs down to the next pool; wherever it
// arrives the trees come into flower. A flume with water in it can be ridden, all the way down. Pure rules, no graphics.
import { POOLS, height, clamp } from './world.js';
import { WET, RUNS, ALL, STEP } from './flume.js';
import { count, spend } from './items.js';

const hyp = Math.hypot;
// pool.fill: 0 to 1. pool.bloom: how far round it the trees are in flower.
export const BLOOM = 13.5;
export function resetFlow(p) {
  if (!WET) return;
  p.flow = (p.flow || 0) & ALL;
  for (const q of POOLS) Object.assign(q, { fill: 0, bloom: 0 });
  Object.assign(POOLS[0], { fill: 1, bloom: BLOOM * 0.7 });
  for (const u of RUNS) {
    u.open = !!(p.flow & (1 << u.i)) && POOLS[u.from].fill === 1; // no water without the one above it
    u.front = u.open ? 1 : 0;
    if (u.open) Object.assign(POOLS[u.to], { fill: 1, bloom: BLOOM });
    else p.flow &= ~(1 << u.i);
  }
}
export function stepFlow(dt, p) {
  if (!WET) return;
  for (const u of RUNS) {
    if (!u.open || u.front >= 1) continue;
    u.front = Math.min(1, u.front + (dt * 8.5) / u.long);
    if (u.front >= 1) p.events.push('poolfills');
  }
  for (const u of RUNS) {
    const q = POOLS[u.to];
    if (u.front < 1 || q.bloom >= BLOOM) continue;
    const was = q.fill;
    q.fill = Math.min(1, q.fill + dt / 2.2);
    if (q.fill > 0.5) q.bloom = Math.min(BLOOM, q.bloom + dt * 3.2);
    if (was < 1 && q.fill >= 1) p.events.push(p.flow === ALL && RUNS.every((v) => v.front >= 1) ? 'allbloom' : 'poolfull');
  }
}
const start = (u) => u.pts[0];
export const gateNear = (p) =>
  !WET || p.mode !== 'ground'
    ? null
    : RUNS.filter((u) => POOLS[u.from].fill >= 1 && hyp(start(u).x - p.x, start(u).z - p.z) < 2 && Math.abs(start(u).y - p.y) < 1.8).sort(
        (a, b) => hyp(start(a).x - p.x, start(a).z - p.z) - hyp(start(b).x - p.x, start(b).z - p.z),
      )[0] || null;
export const lacks = (p, u) => Object.entries(u.mend || {}).filter(([k, n]) => count(p.pack, k) < n);
export function openGate(p, u) {
  if (u.open || POOLS[u.from].fill < 1) return false;
  if (lacks(p, u).length) {
    p.events.push('flumebroken');
    return false;
  }
  for (const [k, n] of Object.entries(u.mend || {})) spend(p.pack, k, n);
  u.open = true;
  p.flow = (p.flow || 0) | (1 << u.i);
  p.events.push('gateopen');
  return true;
}

// ---- Riding the water ----
export const WIDE = 0.62; // how far up the side he can swing
const along = (pts, s) => {
  const k = clamp(s / STEP, 0, pts.length - 1.001),
    i = Math.floor(k),
    f = k - i,
    a = pts[i],
    b = pts[i + 1],
    d = hyp(b.x - a.x, b.z - a.z) || 1;
  return {
    x: a.x + (b.x - a.x) * f,
    y: a.y + (b.y - a.y) * f,
    z: a.z + (b.z - a.z) * f,
    dx: (b.x - a.x) / d,
    dz: (b.z - a.z) / d,
    fall: (a.y - b.y) / d,
  };
};
export function hopIn(p, u, s = 0.6, v = 3.4) {
  if (u.front < 1) return false;
  p.chute = { pts: u.pts, run: u.i, s, v, off: 0, side: 0, far: 0, t: 0 };
  Object.assign(p, { mode: 'chute', vy: 0 });
  p.events.push('hopin');
  return true;
}
// Falling on to a flume with water in it: he is carried off.
export function catchRun(p) {
  if (!WET || p.vy > 0 || p.mount) return false;
  for (const u of RUNS) {
    if (u.front < 1) continue;
    for (let i = 1; i < u.pts.length - 4; i++) {
      const q = u.pts[i];
      if (Math.abs(q.x - p.x) < 0.6 && Math.abs(q.z - p.z) < 0.6 && p.y < q.y + 0.35 && p.y > q.y - 0.5)
        return hopIn(p, u, i * STEP, Math.max(3, hyp(p.vx, p.vz)));
    }
  }
  return false;
}
// Moves him along. Gives 'off' when he flies out of the end, or jumps.
export function slide(p, w, input, dt) {
  const c = p.chute;
  let q = along(c.pts, c.s);
  const lean = w.len ? (w.x * -q.dz + w.z * q.dx) * w.len : 0; // to his right is positive
  c.t += dt;
  c.v = clamp(c.v + (q.fall * 11 + 1.5 - c.v * 0.2) * dt, 3, 13);
  // Swinging up the sides: his own lean, the bend throwing him outwards, and the round floor bringing him back.
  const next = along(c.pts, c.s + 1.6),
    bend = q.dx * next.dz - q.dz * next.dx;
  c.side += (lean * 7 - bend * c.v * 1.5 - c.off * 13 - c.side * 2.6) * dt;
  c.off = clamp(c.off + c.side * dt, -WIDE, WIDE);
  if (Math.abs(c.off) === WIDE) c.side *= 0.3;
  c.s += c.v * dt;
  c.far += c.v * dt;
  const end = (c.pts.length - 1) * STEP;
  if (c.s >= end) {
    // Straight on into the next one, if there is one with water in it. Where there are two, the way he leans.
    const here = c.run === null ? c.next : null,
      u = here !== null ? RUNS[here] : null;
    if (u) Object.assign(c, { pts: u.pts, run: u.i, s: c.s - end, next: null });
    else {
      const ways = RUNS.filter((v) => c.run !== null && v.from === RUNS[c.run].to && v.front >= 1);
      if (ways.length) {
        const turn = (v) => {
            const g = start(v);
            return (g.x - q.x) * -q.dz + (g.z - q.z) * q.dx;
          },
          pick = ways.sort((a, b) => (lean >= 0 ? turn(b) - turn(a) : turn(a) - turn(b)))[0],
          from = c.pts[c.pts.length - 1],
          to = start(pick),
          n = Math.max(3, Math.ceil(hyp(to.x - from.x, to.z - from.z) / STEP)),
          mid = POOLS[pick.from],
          line = Array.from({ length: n + 1 }, (_, i) => {
            // across the pool in a curve through its middle
            const t = i / n,
              a = (1 - t) * (1 - t),
              b = 2 * t * (1 - t),
              e = t * t;
            return {
              x: a * from.x + b * mid.x + e * to.x,
              y: a * from.y + b * (mid.y + 0.1) + e * to.y,
              z: a * from.z + b * mid.z + e * to.z,
            };
          });
        Object.assign(c, { pts: line, run: null, next: pick.i, s: 0, v: Math.max(c.v, 6) });
        p.events.push('skim');
      } else {
        const v = Math.min(c.v, 9) * 0.55;
        Object.assign(p, {
          mode: 'air',
          vx: q.dx * v,
          vz: q.dz * v,
          vy: 2.6,
          jumped: true,
          coyote: 0,
          fall: 0,
          held: true,
          chute: null,
          rode: c.far,
        });
        p.events.push('flungout');
        return;
      }
    }
  }
  q = along(c.pts, c.s);
  const x = q.x - q.dz * c.off,
    z = q.z + q.dx * c.off;
  p.moved += hyp(x - p.x, z - p.z);
  Object.assign(p, {
    x,
    z,
    y: Math.max(height(x, z), q.y + c.off * c.off * 0.7),
    vx: q.dx * c.v,
    vz: q.dz * c.v,
    face: Math.atan2(q.dx, q.dz),
    fast: false,
    rest: 0,
  });
  p.stamina = Math.min(100, p.stamina + 20 * dt);
  if (input.jump && c.t > 0.25) {
    const v = Math.min(c.v, 10);
    Object.assign(p, {
      mode: 'air',
      y: p.y + 0.45,
      vx: q.dx * v - q.dz * lean * 4,
      vz: q.dz * v + q.dx * lean * 4,
      vy: 8.6,
      jumped: true,
      coyote: 0,
      buffer: 0,
      fall: 0,
      held: true,
      chute: null,
      rode: c.far,
    });
    p.events.push('jump');
  }
}
