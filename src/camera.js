// Where the view looks from. It comes round when land hides the hero, tilts with the height, and never jerks. Pure rules, no graphics.
// yaw: the side the camera stands on (0 = +z). pitch: how far above flat it looks down from.
import { height, inCave, waterAt, clamp, smooth } from './world.js';

const RAD = Math.PI / 180,
  TAU = Math.PI * 2,
  SKY = 28;
export const TOP_SPEED = 95 * RAD,
  WAIT = 6,
  LOW = 18 * RAD,
  HIGH = 74 * RAD;
const TILT = { ground: 42 * RAD, climb: 25 * RAD, glide: 55 * RAD, edge: 54 * RAD, swim: 44 * RAD };
const hyp = Math.hypot,
  wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  ease = (rate, dt) => 1 - Math.exp(-rate * dt);

// Can a camera on this side see someone standing here? Follows the sight line up from the chest until it is above all land.
export function sees(x, y, z, yaw, pitch) {
  const sx = Math.sin(yaw),
    sz = Math.cos(yaw),
    up = Math.tan(pitch);
  for (let d = 0.5; y + 1 + d * up < SKY && d < 70; d += d < 6 ? 0.4 : 0.8)
    if (height(x + sx * d, z + sz * d) > y + 1 + d * up) return false;
  return true;
}
const wide = (x, y, z, yaw, pitch) => sees(x, y, z, yaw, pitch) && sees(x, y, z, yaw - 0.14, pitch) && sees(x, y, z, yaw + 0.14, pitch);

export const makeCam = () => ({
  yaw: Math.PI / 4,
  pitch: TILT.ground,
  spin: 0,
  turn: 0,
  tip: 0,
  tilt: 0,
  rest: TILT.ground,
  low: LOW,
  top: HIGH,
  base: Math.PI / 4,
  goal: null,
  hands: 9,
  aim: null,
  look: 0,
  open: 0,
  shut: false,
  high: 0,
  keys: '',
});

// Keys and drags. A turn made by hand also turns the way you are walking.
export function steer(c, dYaw, dTilt) {
  if (!dYaw && !dTilt) return;
  c.yaw += dYaw;
  c.base += dYaw;
  // Up and down answers at once, over the whole range, and never winds up past its ends.
  c.pitch = clamp(c.pitch + dTilt, c.low, c.top);
  c.tilt = clamp(c.rest + c.tilt + dTilt, c.low, c.top) - c.rest;
  c.goal = c.aim = null;
  c.hands = 0;
}
// Goes smoothly round to the next eighth of a turn (by: 1 or -1), or to a side you name.
export function swing(c, by, to = null) {
  const E = Math.PI / 4,
    from = c.aim ?? c.yaw;
  c.aim = to === null ? Math.round((from + by * E * 0.75) / E) * E : c.yaw + wrap(to - c.yaw);
  c.goal = null;
  c.hands = 0;
}
function swinging(c, dt) {
  if (c.aim === null) return;
  const off = c.aim - c.yaw,
    d = Math.abs(off) < 0.004 ? off : clamp(off * ease(11, dt), -5 * dt, 5 * dt);
  c.yaw += d;
  c.base += d;
  c.hands = 0;
  c.turn = 0;
  if (Math.abs(off) < 0.004) c.aim = null;
}
// Walking directions are read from the view as it was when the keys last changed, so an automatic turn never bends your path.
export function heading(c, f, s) {
  const k = f + ',' + s;
  if (k !== c.keys) {
    c.keys = k;
    c.base = c.yaw;
  }
  const n = hyp(f, s) || 1,
    sin = Math.sin(c.base),
    cos = Math.cos(c.base);
  return { x: (-sin * f + cos * s) / n, z: (-cos * f - sin * s) / n };
}

// How far the land falls away in front of someone, or behind their back when climbing.
function fallsAway(p) {
  let low = 99;
  for (const d of [3, 5, 7]) low = Math.min(low, height(p.x + Math.sin(p.face) * d, p.z + Math.cos(p.face) * d));
  return p.y - Math.max(low, 0);
}

function choose(c, p, pitch) {
  const ax = p.x + p.vx * 1.1,
    az = p.z + p.vz * 1.1,
    ay = Math.max(p.y, height(ax, az)),
    climbing = p.mode === 'climb';
  const here = sees(p.x, p.y, p.z, c.yaw, pitch);
  c.shut = !here || !sees(p.x + p.vx * 0.35, Math.max(p.y, height(p.x + p.vx * 0.35, p.z + p.vz * 0.35)), p.z + p.vz * 0.35, c.yaw, pitch);
  const out = climbing ? Math.atan2(-p.wall[0], -p.wall[1]) : 0;
  if (climbing && Math.abs(wrap(c.yaw - out)) > 1.15) {
    /* round behind the climber */
  } else if (here && (climbing || sees(ax, ay, az, c.yaw, pitch))) {
    if (wide(p.x, p.y, p.z, c.yaw, pitch)) c.goal = null;
    return;
  }
  let best = null,
    least = 1e9;
  for (let i = 0; i < 36; i++) {
    const yaw = (i / 36) * TAU,
      off = wrap(yaw - c.yaw);
    if ((climbing && Math.abs(wrap(yaw - out)) > 0.9) || !wide(p.x, p.y, p.z, yaw, pitch)) continue;
    let cost = Math.abs(off) + (sees(ax, ay, az, yaw, pitch) ? 0 : 0.7);
    if (c.goal !== null) cost += Math.abs(wrap(yaw - c.goal)) * 0.6; // stick with a choice already made
    if (off * c.turn < 0) cost += Math.min(0.8, Math.abs(c.turn) * 1.5); // and with the way we are already turning
    if (cost < least) {
      least = cost;
      best = yaw;
    }
  }
  c.goal = best;
}

export function follow(c, p, dt, still = false) {
  c.hands += dt;
  swinging(c, dt);
  const caved = inCave(p.x, p.y + 0.5, p.z),
    air = (p.mode === 'air' || p.mode === 'glide') && p.y - Math.max(height(p.x, p.z), 0) > 4;
  // Tilt
  let want = TILT.ground,
    drop = caved ? 0 : fallsAway(p);
  if (p.mode === 'climb') want = TILT.climb;
  else if (p.mode === 'glide' || air) want = TILT.glide;
  else if (p.mode === 'swim') want = TILT.swim;
  else want += (TILT.edge - TILT.ground) * smooth(3, 7, drop);
  c.rest = want;
  c.low = LOW;
  c.top = HIGH;
  want = clamp(want + c.tilt, LOW, HIGH);
  c.tip += (clamp((want - c.pitch) * 3, -1.3, 1.3) - c.tip) * ease(12, dt);
  c.pitch = clamp(c.pitch + c.tip * dt, LOW, HIGH);
  // Further out when high up or gliding
  c.high += ((p.mode === 'glide' || air ? 1 : smooth(4, 9, drop) * 0.8) - c.high) * ease(2.2, dt);

  // Turn
  if ((c.look -= dt) <= 0) {
    c.look = 0.1;
    if (caved) {
      c.shut = false;
      c.goal = null;
    } else choose(c, p, want);
  }
  let spin = 0;
  if (c.hands > WAIT && !still) {
    if (c.goal !== null) {
      const off = wrap(c.goal - c.yaw);
      if (Math.abs(off) < 0.02) c.goal = null;
      spin = clamp(off * 2.3, -TOP_SPEED, TOP_SPEED);
    }
  }
  c.turn += (spin - c.turn) * ease(7, dt);
  c.yaw += c.turn * dt;
  if (c.goal === null && Math.abs(c.turn) < 0.05) c.base += wrap(c.yaw - c.base) * ease(1.1, dt); // once it has settled, W gently becomes 'up the screen' again
  // The window in the rock, for when no side is clear or the turn is still on its way
  c.open += ((c.shut && !caved ? 1 : 0) - c.open) * ease(c.shut ? 9 : 3, dt);
  if (c.open < 0.01) c.open = 0;
}

// Down the mine: looking well down over the walls. It never turns by itself, as there is nothing to see round.
export function indoors(c, dt) {
  c.hands += dt;
  swinging(c, dt);
  c.rest = 56 * RAD;
  c.low = 34 * RAD;
  c.top = 74 * RAD;
  const want = clamp(c.rest + c.tilt, c.low, c.top);
  c.tip += (clamp((want - c.pitch) * 3, -1.3, 1.3) - c.tip) * ease(12, dt);
  c.pitch = clamp(c.pitch + c.tip * dt, LOW, 74 * RAD);
  c.high += (0 - c.high) * ease(2, dt);
  c.turn += (0 - c.turn) * ease(5, dt);
  c.yaw += c.turn * dt;
  c.goal = null;
  c.open = 0;
  c.shut = false;
}
