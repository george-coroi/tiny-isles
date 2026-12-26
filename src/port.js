// The floating port: its shape as plain data, and walking and swimming on it. Pure rules, no graphics, no imports.
export const harbour = { open: false }; // not finished: it is neither drawn nor bumped into until this is true
export const PORT = { x: 130, z: -150 }, // where it lies on the sea chart
  SOLID = 19, // the raft cannot come nearer than this to its middle
  REACH = 30, // and can moor from this close
  BOUND = 30; // a swimmer goes no further out than this
// Its own measures, in steps, from its middle. x, z: the middle of a piece; w, d: its size; y: the top, above the water.
export const DECKS = [
  { x: 0, z: 6, w: 16, d: 6, y: 0.6 }, // the quay
  { x: 0, z: -5, w: 18, d: 10, y: 2.2 }, // the upper deck
];
// A flight of steps. It runs along z: 'from' is the height at its low-z edge, 'to' at its high-z edge.
export const RAMPS = [{ x: -2, z: 1.5, w: 4, d: 3, from: 2.2, to: 0.6, steps: 8 }];
export const ARRIVE = { x: 3, z: 8 }, // where he steps off the raft
  RAFT = { x: 3, z: 11.6 }; // where it lies moored

const STEP = 0.45, // the biggest rise he can walk up
  CLIMB = 0.9, // the highest edge he can haul himself on to from the water
  FLOAT = 1.05, // how far below the surface his feet are as he swims (as in player.js)
  R = 0.3; // his half-width, in the water
const hyp = Math.hypot,
  PIECES = [...DECKS, ...RAMPS];
const top = (q, z) => q.y ?? q.from + (q.to - q.from) * Math.max(0, Math.min(1, (z - q.z) / q.d + 0.5));
const within = (q, x, z, r = 0) => Math.abs(x - q.x) <= q.w / 2 + r && Math.abs(z - q.z) <= q.d / 2 + r;
// The height of the boards here, or null over open water.
export function floorAt(x, z) {
  let y = null;
  for (const q of PIECES) if (within(q, x, z)) y = Math.max(y ?? -9, top(q, z));
  return y;
}
// A saved spot, only if it is really on the boards.
export const portSpot = (a) =>
  Array.isArray(a) && Number.isFinite(a[0]) && Number.isFinite(a[1]) && floorAt(a[0], a[1]) !== null ? { x: a[0], z: a[1] } : null;
export function enterPort(p, at = ARRIVE) {
  Object.assign(p, { x: at.x, z: at.z, y: floorAt(at.x, at.z), vx: 0, vy: 0, vz: 0, mode: 'ground', n: [0, 1, 0] });
  p.port = { x: at.x, z: at.z };
}
export const byRaft = (p) => p.mode === 'ground' && hyp(p.x - ARRIVE.x, p.z - ARRIVE.z) < 2.2;

export function stepPort(p, input, dt) {
  const len = hyp(input.x, input.z),
    k = len > 0.05 ? Math.min(1, len) / len : 0,
    wet = p.mode === 'swim',
    run = !wet && input.run && k > 0 && !p.tired,
    speed = wet ? 3 : run ? 7 : 4.6,
    grip = 1 - Math.exp(-12 * dt);
  p.vx += (input.x * k * speed * (p.quick ?? 1) - p.vx) * grip;
  p.vz += (input.z * k * speed * (p.quick ?? 1) - p.vz) * grip;
  p.fast = run;
  p.stamina = run ? Math.max(0, p.stamina - 13 * dt) : Math.min(100, p.stamina + 30 * dt);
  if (p.stamina <= 0) p.tired = true;
  if (p.stamina >= 100) p.tired = false;
  if (k) p.face += Math.atan2(Math.sin(Math.atan2(input.x, input.z) - p.face), Math.cos(Math.atan2(input.x, input.z) - p.face)) * grip;
  p.swing = (p.swing ?? 9) + dt;
  const was = { x: p.x, z: p.z };
  if (wet) swim(p, dt);
  else walk(p, input, dt);
  p.moved += hyp(p.x - was.x, p.z - was.z);
  if (p.mode === 'ground') p.port = { x: p.x, z: p.z }; // what a save remembers
}
function walk(p, input, dt) {
  if (p.mode === 'ground' && input.jump) {
    p.mode = 'air';
    p.vy = 7;
    p.events.push('jump');
  }
  const rise = p.mode === 'ground' ? STEP : 0.15;
  // One way at a time, so that he slides along anything too high.
  for (const [a, v] of [
    ['x', p.vx],
    ['z', p.vz],
  ]) {
    const to = { x: p.x, z: p.z, [a]: p[a] + v * dt },
      f = floorAt(to.x, to.z);
    if (f !== null && f > p.y + rise) p['v' + a] = 0;
    else p[a] = to[a];
  }
  const f = floorAt(p.x, p.z);
  if (p.mode === 'ground') {
    if (f !== null && p.y - f <= STEP) p.y = f;
    else [p.mode, p.vy] = ['air', 0];
    return;
  }
  p.vy -= 24 * dt;
  p.y += p.vy * dt;
  if (f !== null && p.vy <= 0 && p.y <= f) {
    Object.assign(p, { y: f, vy: 0, mode: 'ground' });
    p.events.push('land');
  } else if (f === null && p.y <= -FLOAT) {
    Object.assign(p, { y: -FLOAT, vy: 0, mode: 'swim' });
    p.events.push('splash');
  }
}
function swim(p, dt) {
  p.x += p.vx * dt;
  p.z += p.vz * dt;
  const out = hyp(p.x, p.z);
  if (out > BOUND) {
    p.x *= BOUND / out;
    p.z *= BOUND / out;
  }
  for (const q of PIECES) {
    if (!within(q, p.x, p.z, R)) continue;
    // Out by the nearest side.
    const u = p.x - q.x,
      v = p.z - q.z,
      a = q.w / 2 + R - Math.abs(u),
      b = q.d / 2 + R - Math.abs(v),
      side = a < b ? 'x' : 'z',
      sign = (a < b ? u : v) < 0 ? -1 : 1,
      // Pushing into an edge that is low enough: up he gets.
      ix = a < b ? q.x + sign * (q.w / 2 - 0.4) : p.x,
      iz = a < b ? p.z : q.z + sign * (q.d / 2 - 0.4),
      f = floorAt(ix, iz);
    if (p['v' + side] * sign < -0.5 && f !== null && f <= CLIMB) {
      Object.assign(p, { x: ix, z: iz, y: f, mode: 'ground' });
      p.events.push('land');
      return;
    }
    if (a < b) p.x = q.x + sign * (q.w / 2 + R);
    else p.z = q.z + sign * (q.d / 2 + R);
  }
}
