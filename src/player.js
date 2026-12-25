// How the castaway moves: walking, climbing, gliding, swimming, stamina and health. Pure rules, no graphics.
import { HOME, LAVA } from './isles.js';
import { catchRun, slide } from './flow.js';
import {
  onIce,
  POND,
  ground,
  height,
  bare,
  gradient,
  underRoof,
  hollow,
  nearGrotto,
  SPA,
  caveCeil,
  waterAt,
  clamp,
  smooth,
  HALF,
  SEA,
  SPAWN,
  CAVE,
  solids,
  inFalls,
  SITES,
  POOLS,
  poolAt,
} from './world.js';
import { mendSlowly, chilled } from './health.js';
import { trees } from './trees.js';

export const R = 0.3,
  HEIGHT = 1.5;
const WALK = 4.6,
  RUN = 7.4,
  TROT = 5.8,
  GALLOP = 11,
  SWIM = 3.2,
  DASH = 4.8,
  GLIDE = 8,
  CLIMB = 3,
  LEAP = 8;
const GRAVITY = 24,
  JUMP = 8.6,
  GLIDE_FALL = 2.1,
  FLOAT = 1.05;
const STEEP = 1.2; // rise over run, about 50 degrees: the most you can walk up
const LUMP = 0.95; // steep bits lower than this are simply stepped over
const SAFE_LANDING = 21; // speed after a drop of about 9
const COST = { run: 13, glide: 5, climb: 14.5, hang: 2, leap: 20, swim: 5, dash: 12 };
const SPA_TOP = CAVE.floor + 1;
const FIRE = { x: SPAWN.x + 3, z: SPAWN.z - 2, r: 0.7 };
const hyp = Math.hypot,
  ease = (rate, dt) => 1 - Math.exp(-rate * dt);

// The cave test is slow, so skip it away from the cave.
const nearCave = (x, z) => (x > -26 && x < -2 && z > -16 && z < 24) || nearGrotto(x, z);
const under = (x, y, z) => y < 9 && nearCave(x, z) && underRoof(x, y, z);
// The surface below someone at height y.
const surf = (x, y, z) => (nearCave(x, z) ? ground(x, y, z) : height(x, z));
const grade = (x, y, z, e = 0.3) => (under(x, y, z) ? [0, 0] : gradient(x, z, height, e));

const buckets = (list) => {
  const m = new Map();
  for (const t of list) {
    const k = Math.floor(t.x / 4) * 1000 + Math.floor(t.z / 4);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(t);
  }
  return (x, z, visit) => {
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) for (const t of m.get((Math.floor(x / 4) + i) * 1000 + Math.floor(z / 4) + j) || []) visit(t);
  };
};
let nearTrees;

export function makePlayer(x = SPAWN.x, z = SPAWN.z) {
  return {
    x,
    z,
    y: height(x, z),
    vx: 0,
    vy: 0,
    vz: 0,
    face: Math.PI * 1.25,
    mode: 'ground',
    stamina: 100,
    tired: false,
    health: 60,
    max: 60,
    stones: 0,
    swing: 9,
    hurt: 0,
    calm: 9,
    moved: 0,
    n: [0, 1, 0],
    wall: [0, 1],
    wallFace: 0,
    safe: { x, z },
    events: [],
    eaten: [],
    rest: 0,
    push: 0,
    pace: 1,
    aim: null,
    lock: 0,
    leap: 0,
    coyote: 0,
    buffer: 0,
    fall: 0,
    stuck: 0,
    burn: 0,
    fast: false,
    jumped: false,
    held: false,
    mount: null,
    trial: null,
    cries: [], // birds that just took fright, for the game to play
  };
}

function spend(p, amount) {
  // thrift: food and charms can make everything cost less
  p.stamina -= amount * (p.thrift ?? 1);
  p.rest = 0.5;
  if (p.stamina <= 0) {
    p.stamina = 0;
    p.tired = true;
  }
}
// Out of hearts: he wakes at home, or at camp, with half of them. p.woke tells the game to look after the rest (see bags.js).
function die(p) {
  const flat =
      p.y > waterAt(p.x, p.z, p.y) - 0.2 && hyp(...gradient(p.x, p.z)) < 0.8 && !(LAVA && hyp(p.x - POND.x, p.z - POND.z) < POND.r + 1),
    at = p.depth ? { x: 0, z: 0, depth: p.depth } : flat ? { x: p.x, z: p.z } : { ...p.safe },
    hut = HOME && p.sites?.hut === 3 && SITES.find((s) => s.key === 'hut');
  restart(p, hut ? hut.x + hut.sign[0] * 1.15 : SPAWN.x, hut ? hut.z + hut.sign[1] * 1.15 : SPAWN.z);
  p.health = p.gentle ? p.max : Math.min(p.max, Math.max(40, Math.round(p.max / 40) * 20));
  p.extra = 0;
  p.fell = at;
  p.woke = true;
  p.events.push('died');
}
function restart(p, x, z, keep) {
  const { events, eaten, health, max, stones, pack } = p;
  Object.assign(p, makePlayer(x, z), { events, eaten, stones, pack, max, health: max }, keep ? { health, calm: 0 } : {});
  events.push('wash');
}
// Worn out at sea: the waves carry you to the nearest beach. In the pond: back to the last dry spot.
function ashore(p) {
  if (waterAt(p.x, p.z, p.y) > SEA) return p.safe;
  for (let r = 1; r < 90; r++)
    for (let a = 0; a < 6.28; a += 0.26) {
      const x = p.x + Math.sin(a) * r,
        z = p.z + Math.cos(a) * r,
        h = height(x, z);
      if (h > 0.6 && h < 2 && hyp(...gradient(x, z)) < 0.5) return { x, z };
    }
  return p.safe;
}
export function hurt(p, amount) {
  if (amount < 1) return;
  const soak = Math.min(p.extra || 0, amount);
  p.extra = (p.extra || 0) - soak; // gold hearts go first
  p.health -= amount - soak;
  p.hurt = 0.5;
  p.calm = 0;
  p.events.push('hurt');
  if (p.health <= 0) die(p);
}

// ---- Riding ----
export function mountUp(p, o) {
  if (p.mode !== 'ground' || p.mount) return false;
  p.mount = o;
  Object.assign(o, { ridden: true, eating: false, leave: 0, y: p.y });
  Object.assign(p, { x: o.x, z: o.z, face: o.face, vx: 0, vz: 0 });
  p.events.push('mounted');
  return true;
}
export function dismount(p) {
  const o = p.mount;
  if (!o) return;
  p.mount = null;
  Object.assign(o, { ridden: false, v: 0 }, height(o.x, o.z) < 0.8 ? p.safe : {}); // never left standing in the sea
  const off = o.lion ? 1.3 : 0.6;
  p.x += Math.cos(p.face) * off;
  p.z -= Math.sin(p.face) * off;
  p.events.push('dismounted');
}

// ---- Reading the ground ----
// Which way the wall goes up, judged over about three steps so ribs and dents do not swing it about.
function uphill(x, z, fallback) {
  let u = 0,
    v = 0;
  for (const e of [0.5, 0.9, 1.5]) {
    const g = gradient(x, z, height, e);
    u += g[0] * e;
    v += g[1] * e;
  }
  const l = hyp(u, v);
  return l > 0.3 ? [u / l, v / l] : fallback;
}
// How much higher the steep ground ahead goes before it eases off.
function rise(x, y, z, ux, uz) {
  let last = surf(x, y, z),
    top = last,
    easy = 0;
  for (let d = 0.2; d < 3; d += 0.2) {
    const h = surf(x + ux * d, y, z + uz * d);
    easy = h - last < 0.16 ? easy + 1 : 0;
    top = Math.max(top, h);
    last = h;
    if (d > 0.7 && easy > 1) break;
  }
  return top - y;
}
// On the face itself, steep both above and below? (At the foot or the lip of a cliff you can stand.)
function onFace(x, y, z, ux, uz) {
  const h = surf(x, y, z);
  return Math.min(surf(x + ux * 0.3, y, z + uz * 0.3) - h, h - surf(x - ux * 0.3, y, z - uz * 0.3)) > 0.3 * (STEEP + 0.1);
}

function canStand(x, y, z) {
  const g = grade(x, y, z),
    m = hyp(g[0], g[1]);
  return m <= STEEP || !onFace(x, y, z, g[0] / m, g[1] / m);
}

// Keeps a position out of tree trunks, cave walls and the edge of the world.
function clear(p, x, z) {
  nearTrees(x, z, (t) => {
    const dx = x - t.x,
      dz = z - t.z,
      d = hyp(dx, dz),
      min = R + t.r;
    if (d < min && d > 1e-4 && p.y < t.y + 4 && p.y > t.y - 1.4) {
      x = t.x + (dx / d) * min;
      z = t.z + (dz / d) * min;
    }
  });
  if (under(x, p.y, z) || under(p.x, p.y, p.z))
    for (let i = 0; i < 4; i++) {
      const s = hollow(x, z) + R;
      if (s <= 0 || bare(x, z) < CAVE.floor + 0.3) break;
      const [a, b] = gradient(x, z, hollow, 0.15),
        l = Math.max(0.3, hyp(a, b));
      x -= (a / l) * (s / l + 0.005);
      z -= (b / l) * (s / l + 0.005);
      const into = (p.vx * a + p.vz * b) / l;
      if (into > 0) {
        p.vx -= (into * a) / l;
        p.vz -= (into * b) / l;
      }
    }
  const E = HALF - 3;
  return [clamp(x, -E, E), clamp(z, -E, E)];
}

// Never from inside the cave: the rock above it is a different surface.
const inside = (x, y, z) => under(x, y, z) && bare(x, z) > CAVE.floor + 0.3;
const canGrab = (p) => !p.mount && !inFalls(p.x, p.z) && !tooWet(p) && !p.tired && p.lock <= 0 && !inside(p.x, p.y, p.z);
const tooWet = (p) => inFalls(p.x + Math.sin(p.face) * 0.6, p.z + Math.cos(p.face) * 0.6); // nobody can hold on under a waterfall
function grab(p, x, z, u, w) {
  // Go in until the rock is at the height of our feet.
  let d = 0;
  while (d < 0.9 && height(x + u[0] * (d + 0.05), z + u[1] * (d + 0.05)) <= p.y + 0.02) d += 0.05;
  if (d < 0.9) {
    x += u[0] * d;
    z += u[1] * d;
  }
  p.x = x;
  p.z = z;
  p.y = Math.max(p.y, height(x, z));
  p.mode = 'climb';
  p.wall = u;
  p.vx = p.vy = p.vz = 0;
  p.push = p.leap = p.buffer = 0;
  p.pace = 1;
  p.events.push('grab');
  p.aim = w.len ? [w.x, w.z] : null; // you got here by pushing this way, so this way means up for as long as you hold it
}
function letGo(p, speed, vy, lock) {
  p.mode = 'air';
  p.vx = -p.wall[0] * speed;
  p.vz = -p.wall[1] * speed;
  p.vy = vy;
  p.lock = lock;
  p.fall = 0;
  p.coyote = 0;
  p.jumped = false;
  p.fast = false;
  p.leap = 0;
}
function takeOff(p, vy) {
  p.mode = 'air';
  p.vy = vy;
  p.coyote = 0;
  p.buffer = 0;
  p.fall = 0;
  p.jumped = true;
  p.events.push('jump');
}

// ---- Walking ----
function walk(p, w, input, dt) {
  const depth = waterAt(p.x, p.z, p.y) - p.y;
  if (depth > FLOAT + 0.15) {
    p.mode = 'swim';
    p.vy = 0;
    return;
  }
  const ride = p.mount,
    running = ride ? input.run && w.len > 0.3 && !ride.puffed : input.run && w.len > 0.3 && !p.tired,
    lump = LUMP + Math.max(0, depth); // water lifts you over higher banks
  const here = grade(p.x, p.y, p.z),
    climbing = w.x * here[0] + w.z * here[1];
  let speed =
    (ride ? (running ? GALLOP : TROT) : running ? RUN : WALK) * (ride ? 1 : (p.quick ?? 1)) * w.len * (p.tired && !ride ? 0.6 : 1);
  speed *= 1 - 0.45 * clamp((climbing - 0.3) / 0.9, 0, 1); // slower as the hill gets steep
  speed *= 1 - 0.4 * clamp((depth - 0.3) / 0.8, 0, 1); // and when wading
  // Quick to answer, quick to start, then a short slide to a stop. Running takes wider turns.
  const slide = onIce(p.x, p.z) ? 0.13 : 1, // the frozen lake
    grip = ease((ride ? (running ? 3.4 : 6) : w.len ? (p.fast ? 9.5 : 12) : 9) * slide, dt);
  p.vx += (w.x * speed - p.vx) * grip;
  p.vz += (w.z * speed - p.vz) * grip;
  if (!w.len) {
    const v = hyp(p.vx, p.vz),
      k = v > 0 ? Math.max(0, 1 - (12 * slide * slide * dt) / v) : 0;
    p.vx *= k;
    p.vz *= k;
  }
  p.fast = running;
  p.coyote = 0.12;
  p.jumped = false;
  p.fall = 0;
  if (ride) {
    // The reindeer gets out of breath, not him.
    ride.wind = clamp((ride.wind ?? 100) + (running ? -9 : 26) * dt, 0, 100);
    if (ride.wind <= 0) ride.puffed = true;
    if (ride.wind > 45) ride.puffed = false;
  } else if (running) spend(p, COST.run * dt);
  if (p.buffer > 0) {
    takeOff(p, JUMP * (ride?.spring || 1) + Math.max(0, climbing) * speed * 0.6);
    return;
  }

  // Pushing into something too steep and too tall to walk up? A firm push grabs at once; a glancing one must be held.
  const ax = p.x + w.x * 0.12,
    az = p.z + w.z * 0.12,
    ahead = grade(ax, p.y, az),
    am = hyp(ahead[0], ahead[1]),
    stuck = p.pace < 0.3;
  let hold = 0;
  // The lion does not climb: it bounds up anything as high as a roof.
  if (
    ride?.spring &&
    w.len &&
    am > STEEP &&
    (w.x * ahead[0] + w.z * ahead[1]) / am > 0.4 &&
    rise(ax, p.y, az, ahead[0] / am, ahead[1] / am) > lump &&
    surf(ax + (ahead[0] / am) * 0.9, p.y, az + (ahead[1] / am) * 0.9) - p.y < 2.95
  ) {
    if ((p.push += dt) >= 0.06) {
      p.push = 0;
      takeOff(p, JUMP * ride.spring);
      return;
    }
    hold = 1;
  }
  if (w.len && canGrab(p) && am > STEEP && rise(ax, p.y, az, ahead[0] / am, ahead[1] / am) > lump) {
    const u = uphill(ax, az, [ahead[0] / am, ahead[1] / am]),
      into = w.x * u[0] + w.z * u[1];
    hold = into > 0.65 || (stuck && into > 0.1) ? 1 : into > 0.5 ? 0.32 : into > 0.38 ? 0.16 : 0;
    if (hold && (p.push += dt * hold) >= 0.08) {
      grab(p, p.x, p.z, u, w);
      return;
    }
  }
  if (!hold) p.push = Math.max(0, p.push - dt * 0.5);

  let nx = p.x + p.vx * dt,
    nz = p.z + p.vz * dt,
    wall = false,
    scramble = false;
  for (let i = 0; i < 2; i++) {
    // twice, for corners
    const g = grade(nx, p.y, nz),
      m = hyp(g[0], g[1]),
      v = (p.vx * g[0] + p.vz * g[1]) / (m || 1);
    if (m <= STEEP || v <= 0) break;
    const gx = g[0] / m,
      gz = g[1] / m;
    if (rise(nx, p.y, nz, gx, gz) < lump) {
      // small lump: scramble over it, not too fast
      const k = Math.min(1, 5 / (m * v));
      nx = p.x + p.vx * k * dt;
      nz = p.z + p.vz * k * dt;
      scramble = true;
      break;
    }
    p.vx -= gx * v;
    p.vz -= gz * v;
    nx = p.x + p.vx * dt;
    nz = p.z + p.vz * dt;
    wall = true; // slide along it
  }
  for (let i = 0; wall && i < 8; i++) {
    // and stay at its foot, never part of the way up
    const g = grade(nx, p.y, nz),
      m = hyp(g[0], g[1]);
    if (canStand(nx, p.y, nz)) break;
    nx -= (g[0] / m) * 0.04;
    nz -= (g[1] / m) * 0.04;
  }

  // Caught on a cliff face with a drop below: slip off it. (In the water you just sink or swim.)
  const m = hyp(here[0], here[1]);
  if (
    !scramble &&
    depth < 0.1 &&
    !canStand(p.x, p.y, p.z) &&
    p.y - surf(p.x - (here[0] / m) * 0.6, p.y, p.z - (here[1] / m) * 0.6) > LUMP
  ) {
    p.wall = [here[0] / m, here[1] / m];
    letGo(p, 1.5, -1, 0);
    return;
  }

  [nx, nz] = clear(p, nx, nz);
  const h = surf(nx, p.y, nz),
    d = hyp(nx - p.x, nz - p.z),
    drop = p.y - h;
  const squeezed = h - p.y > Math.max(0.08, d * STEEP * 1.5) && rise(nx, p.y, nz, here[0] / (m || 1), here[1] / (m || 1)) > lump; // against a wall, by a tree say
  p.pace = w.len ? p.pace + ((squeezed ? 0 : d / (speed * dt)) - p.pace) * ease(8, dt) : 1; // how much of the wanted speed we are getting
  if (squeezed) {
    p.vx = p.vz = 0;
    return;
  }
  p.moved += d;
  // Off an edge? Only if the ground really falls away, not for a dip.
  if (
    d > 1e-4 &&
    depth < 0.1 &&
    drop > d * STEEP * 1.1 + 0.01 &&
    p.y - surf(nx + ((nx - p.x) / d) * 0.6, p.y, nz + ((nz - p.z) / d) * 0.6) > 0.95
  ) {
    p.x = nx;
    p.z = nz;
    p.mode = 'air';
    p.vy = 0;
    return;
  }
  p.x = nx;
  p.z = nz;
  p.y = Math.max(h, p.y - 10 * dt); // dropping off a small lump is quick but not instant
}

// ---- Climbing: towards the wall is up, away from it is down, along it is sideways ----
function climb(p, w, input, dt) {
  if (inFalls(p.x, p.z)) {
    p.events.push('splash');
    letGo(p, 3, -1, 0.6);
    return;
  } // washed off
  const want = uphill(p.x, p.z, p.wall),
    k = ease(7, dt);
  let ux = p.wall[0] + (want[0] - p.wall[0]) * k,
    uz = p.wall[1] + (want[1] - p.wall[1]) * k;
  const l = hyp(ux, uz) || 1;
  ux /= l;
  uz /= l;
  p.wall = [ux, uz];
  const into = w.x * ux + w.z * uz,
    along = w.z * ux - w.x * uz,
    a = Math.abs(into);
  let up = w.len * Math.sign(into) * smooth(0.17, 0.6, a),
    side = w.len * along * (1 - 0.8 * smooth(0.17, 0.65, a));
  // Holding the same way keeps going up even where the wall bends away.
  if (p.aim && w.len && w.x * p.aim[0] + w.z * p.aim[1] > 0.93 && into > -0.3) {
    up = w.len;
    side = w.len * along * 0.2;
  } else p.aim = up > 0.6 ? [w.x, w.z] : null;

  if (input.drop) {
    letGo(p, 2, 0, 0.7);
    return;
  }
  if (p.buffer > 0) {
    p.buffer = 0;
    if (into < -0.35) {
      letGo(p, 6.5, 7, 0.35);
      p.events.push('jump');
      return;
    }
    if (p.leap <= 0) {
      spend(p, COST.leap * (p.grip ?? 1) * (1 + (p.rain ?? 0) * 0.25));
      p.leap = 0.28;
      p.events.push('leap');
    }
  }
  spend(p, (w.len || p.leap > 0 ? COST.climb : COST.hang) * (p.grip ?? 1) * (1 + (p.rain ?? 0) * 0.25) * dt);
  if (p.tired && p.leap <= 0) {
    letGo(p, 1, 0, 0);
    return;
  }

  const rate = p.leap > 0 ? LEAP : up * CLIMB,
    slide = side * CLIMB;
  p.leap = Math.max(0, p.leap - dt);
  const y0 = p.y,
    tilt = (x, z) => (height(p.x + x * 0.12, p.z + z * 0.12) - height(p.x, p.z)) / 0.12;
  const s1 = Math.sign(rate) || 1,
    s2 = Math.sign(slide) || 1;
  const fu = (rate * dt) / hyp(1, tilt(ux * s1, uz * s1)),
    fs = (slide * dt) / hyp(1, tilt(-uz * s2, ux * s2));
  const most = hyp(rate, slide) * dt * 1.25 + 1e-4;
  let nx = p.x + ux * fu - uz * fs,
    nz = p.z + uz * fu + ux * fs,
    y = height(nx, nz);
  if (y > y0 + most) {
    nx = p.x;
    nz = p.z;
    y = Math.max(y0 + Math.max(0, rate) * dt, height(nx, nz));
  } // sheer here: straight up
  else y = Math.max(y, y0 - most);
  if (under(nx, y, nz)) {
    p.x = nx;
    p.z = nz;
    p.y = y;
    letGo(p, 0, 0, 0.2);
    return;
  } // the cave mouth: nothing to hold
  p.moved += hyp(nx - p.x, nz - p.z, y - y0);
  p.x = nx;
  p.z = nz;
  p.y = y;

  const at = (d) => height(nx + ux * d, nz + uz * d);
  if (rate > 0) {
    // a proper ledge ahead? then stand up on it
    const a1 = at(0.3),
      a2 = at(0.6),
      a3 = at(0.95);
    if (Math.max((a1 - y) / 0.3, (a2 - a1) / 0.3, (a3 - a2) / 0.35) < STEEP - 0.1 && canStand(nx, y, nz)) {
      p.mode = 'ground';
      p.leap = 0;
      p.vx = ux * 2.5;
      p.vz = uz * 2.5;
      p.vy = 0;
      p.events.push('mantle');
    }
  } else if (y - at(-0.5) < 0.45 && canStand(nx, y, nz)) {
    p.mode = 'ground';
    p.push = 0;
  } // feet back on the ground
  if (waterAt(nx, nz, p.y) - y > FLOAT + 0.15) p.mode = 'swim';
}

// Hot air, for the ember sail: over campfires, the lit forge and the lava. Gives how fast it lifts, or 0.
export const HEAT = [
  { x: FIRE.x, z: FIRE.z, r: 2.6, y: height(FIRE.x, FIRE.z), top: 13 },
  ...SITES.filter((s) => s.key === 'forge').map((s) => ({ x: s.x, z: s.z, r: 3, y: height(s.x, s.z), top: 15 })),
  ...(LAVA ? [{ x: POND.x, z: POND.z, r: POND.r + 1, y: POND.level, top: 17 }] : []),
];
const lift = (p) =>
  p.perks?.includes('forge') && HEAT.some((h) => hyp(p.x - h.x, p.z - h.z) < h.r && p.y > h.y - 1 && p.y < h.y + h.top) ? 6.5 : 0;

// ---- Jumping, falling and gliding ----
function fly(p, w, input, dt) {
  const above = p.y - surf(p.x, p.y, p.z);
  if (!input.jumpHeld) p.held = false;
  if (input.jump) {
    if (p.mode === 'glide') {
      p.mode = 'air';
      p.buffer = 0;
      p.fall = 0;
      p.held = true;
    } else if (p.coyote > 0 && !p.jumped) {
      takeOff(p, JUMP * (p.mount?.spring || 1));
    } else if (!p.tired && !(p.vy <= 0 && above < 1.1)) {
      dismount(p); // straight off its back and into the air
      p.mode = 'glide';
      p.buffer = 0;
    } // that low, it is an early jump press instead
  } else if (p.mode === 'air' && input.jumpHeld && !p.held && !p.tired && p.fall > 0.35 && above > 1.5 && !p.mount) p.mode = 'glide';
  p.coyote -= dt;
  const gliding = p.mode === 'glide';
  p.fall = p.vy < 0 && !gliding ? p.fall + dt : 0;

  let tx, tz, k;
  if (gliding) {
    const v = w.len ? GLIDE * Math.max(0.5, w.len) : 2;
    tx = (w.len ? w.x : Math.sin(p.face)) * v;
    tz = (w.len ? w.z : Math.cos(p.face)) * v;
    k = 3.5;
    const hot = lift(p);
    if (hot && !p.lifted) p.events.push('updraught');
    p.lifted = hot > 0;
    p.vy += ((hot || -GLIDE_FALL) - p.vy) * ease(hot ? 3.5 : 6, dt);
    if (!hot) spend(p, COST.glide * (p.windborne ?? 1) * dt);
    if (p.tired) p.mode = 'air';
  } else {
    const v = (p.mount ? (p.fast ? GALLOP : TROT) : (p.fast ? RUN : WALK) * (p.quick ?? 1)) * w.len;
    tx = w.x * v;
    tz = w.z * v;
    k = w.len ? 6 : 2;
    p.vy = Math.max(-38, p.vy - GRAVITY * (p.vy > 0 && p.jumped && input.jumpHeld === false && !p.mount?.spring ? 2.2 : 1) * dt);
  }
  p.vx += (tx - p.vx) * ease(k, dt);
  p.vz += (tz - p.vz) * ease(k, dt);

  let [nx, nz] = clear(p, p.x + p.vx * dt, p.z + p.vz * dt),
    ny = p.y + p.vy * dt;
  const x0 = p.x,
    y0 = p.y,
    z0 = p.z;
  if (under(nx, p.y, nz) && bare(nx, nz) > caveCeil(nx, nz) && ny + HEIGHT > caveCeil(nx, nz)) {
    ny = Math.max(CAVE.floor, caveCeil(nx, nz) - HEIGHT);
    p.vy = Math.min(0, p.vy);
  }

  const level = waterAt(nx, nz, p.y);
  if (p.vy <= 0 && ny < level - 0.7 && level - surf(nx, p.y, nz) > FLOAT + 0.15) {
    p.x = nx;
    p.z = nz;
    p.y = Math.max(ny, surf(nx, p.y, nz));
    p.vy *= 0.35;
    p.mode = 'swim';
    p.events.push('splash');
    return;
  }

  let h = surf(nx, p.y, nz); // judged from where we were, so a fast fall cannot pass through the cave's roof
  if (ny <= h) {
    const g = grade(nx, p.y, nz),
      m = hyp(g[0], g[1]) || 1,
      u = m > 0.3 ? uphill(nx, nz, [g[0] / m, g[1] / m]) : [0, 0];
    const face = !canStand(nx, p.y, nz),
      tall = h - p.y > 0.5;
    if (!face && !tall) {
      if (p.vy <= m * hyp(p.vx, p.vz) + 0.5) {
        p.x = nx;
        p.z = nz;
        p.y = h;
        land(p, level - h);
        return;
      }
      ny = h;
    } else {
      const into = w.x * u[0] + w.z * u[1];
      if (into > 0.5 && canGrab(p) && rise(nx, ny, nz, u[0], u[1]) > 0.3) {
        const drop = p.vy;
        grab(p, x0, z0, u, w);
        if (-drop > SAFE_LANDING + 6) hurt(p, 10);
        return;
      }
      const q = (p.vx * g[0]) / m + (p.vz * g[1]) / m;
      if (q > 0) {
        p.vx -= (g[0] / m) * q;
        p.vz -= (g[1] / m) * q;
      }
      nx = p.x + p.vx * dt;
      nz = p.z + p.vz * dt;
      for (let i = 0; i < 6 && (h = surf(nx, p.y, nz)) > ny; i++) {
        const s = Math.min(0.15, (h - ny) / Math.max(m, STEEP) + 0.002);
        nx -= (g[0] / m) * s;
        nz -= (g[1] / m) * s;
      }
      [nx, nz] = clear(p, nx, nz);
      h = surf(nx, p.y, nz);
      if (h > ny + 0.3) {
        nx = p.x;
        nz = p.z;
        h = surf(nx, p.y, nz);
      }
      ny = Math.max(ny, h);
      if (p.vy < -10) p.vy += (-10 - p.vy) * ease(5, dt); // scraping down the rock slows you
    }
  }
  p.x = nx;
  p.z = nz;
  p.y = ny;
  p.stuck = hyp(nx - x0, ny - y0, nz - z0) < 0.004 ? p.stuck + dt : 0;
  if (p.stuck > 0.2) {
    p.stuck = 0;
    land(p, 0);
  }
}
function land(p, depth) {
  const speed = -p.vy;
  p.mode = 'ground';
  p.vy = 0;
  p.stuck = 0;
  p.push = 0;
  p.held = false;
  if (speed > 3) p.events.push('land');
  hurt(p, (speed - SAFE_LANDING) * (depth > 0.4 ? 2.1 : 4.2));
}

// ---- Swimming: every shore is a way out ----
// Under the water, once the fishing shack has taught him how. C goes down, Space comes up, and he hangs where he is in between.
export const BREATH = 5, // how much of 100 each second takes
  SHALLOW = 1.9;
export const canDive = (p) => !!p.perks?.includes('shack') && waterAt(p.x, p.z, p.y) - height(p.x, p.z) > SHALLOW;
function dive(p, w, input, dt) {
  const level = waterAt(p.x, p.z, p.y),
    top = level - FLOAT,
    dash = input.run && w.len > 0.3 && p.breath > 0;
  p.breath = Math.max(0, p.breath - BREATH * (p.buoyant ?? 1) * (dash ? 1.6 : 1) * dt);
  if (p.breath <= 0 && !p.gasped) {
    p.gasped = true;
    p.events.push('gasp');
    if (p.health > 20) hurt(p, Math.min(20, p.health - 20));
  }
  const up = p.gasped || input.jumpHeld,
    speed = (dash ? 6.4 : 4.2) * (p.quick ?? 1) * (p.swift ?? 1) * w.len,
    k = ease(5, dt),
    rise_ = p.gasped ? 6 : up ? 3.8 : input.dropHeld ? -3.8 : 0;
  p.vx += (w.x * speed - p.vx) * k;
  p.vz += (w.z * speed - p.vz) * k;
  p.vy += (rise_ - p.vy) * k;
  let nx = p.x + p.vx * dt,
    nz = p.z + p.vz * dt;
  [nx, nz] = clear(p, nx, nz);
  if (height(nx, nz) > p.y + 0.5) {
    // a wall: slide along it
    if (height(nx, p.z) <= p.y + 0.5) nz = p.z;
    else if (height(p.x, nz) <= p.y + 0.5) nx = p.x;
    else [nx, nz] = [p.x, p.z];
  }
  p.moved += hyp(nx - p.x, nz - p.z);
  p.x = nx;
  p.z = nz;
  p.y = Math.max(height(nx, nz) + 0.15, p.y + p.vy * dt);
  if (p.y >= top - 0.05 && (up || p.vy > 0.2 || level - height(nx, nz) < SHALLOW - 0.4)) {
    p.mode = 'swim';
    p.gasped = false;
    p.vy = 0;
    p.events.push('surfaced');
  } else p.y = Math.min(p.y, top);
}

function swim(p, w, input, dt) {
  const level = waterAt(p.x, p.z, p.y),
    dash = input.run && w.len > 0.3;
  if (input.drop && canDive(p)) {
    p.mode = 'dive';
    p.vy = -3.5;
    p.y -= 0.1;
    p.gasped = false;
    p.events.push('dive');
    return;
  }
  if (w.len) spend(p, (dash ? COST.dash : COST.swim) * (p.buoyant ?? 1) * w.len * dt);
  else if (p.rest <= 0) p.stamina = Math.min(100, p.stamina + 6 * dt);
  if (p.tired) {
    p.health = Math.min(p.health, Math.max(20, p.health - 20));
    const s = ashore(p);
    restart(p, s.x, s.z, true);
    p.hurt = 0.5;
    return;
  }
  const speed = (dash ? DASH : SWIM) * (p.quick ?? 1) * (p.swift ?? 1) * w.len,
    k = ease(6, dt);
  p.vx += (w.x * speed - p.vx) * k;
  p.vz += (w.z * speed - p.vz) * k;
  if (p.buffer > 0 && p.y > level - FLOAT - 0.4) {
    p.fast = false;
    takeOff(p, 7);
    return;
  }

  let nx = p.x + p.vx * dt,
    nz = p.z + p.vz * dt;
  const feet = level - FLOAT;
  p.vy += ((feet - p.y) * 30 - p.vy * 8) * dt; // bob up to the surface
  const h0 = height(nx, nz);
  if (h0 > feet) {
    // the bottom has come up to our feet
    const g = grade(nx, p.y, nz),
      m = hyp(g[0], g[1]) || 1,
      u = uphill(nx, nz, [g[0] / m, g[1] / m]),
      into = w.x * u[0] + w.z * u[1];
    if (m > STEEP && rise(nx, feet, nz, u[0], u[1]) > FLOAT + LUMP) {
      // a cliff: climb it, or slide along it
      if (into > 0.3 && canGrab(p)) {
        p.y = Math.max(p.y, height(p.x, p.z));
        grab(p, p.x, p.z, u, w);
        return;
      }
      const v = (p.vx * g[0] + p.vz * g[1]) / m;
      if (v > 0) {
        p.vx -= (g[0] / m) * v;
        p.vz -= (g[1] / m) * v;
      }
      nx = p.x + p.vx * dt;
      nz = p.z + p.vz * dt;
      if (height(nx, nz) > p.y + 0.3) {
        nx = p.x;
        nz = p.z;
      }
    }
  }
  [nx, nz] = clear(p, nx, nz);
  const h = height(nx, nz);
  p.moved += hyp(nx - p.x, nz - p.z);
  p.x = nx;
  p.z = nz;
  p.y = Math.max(h, p.y + p.vy * dt);
  if (level - h < FLOAT) {
    p.mode = 'ground';
    p.vy = 0;
    p.y = h;
  }
}

// input: { x, z: wanted direction on the ground, length up to 1; run, jumpHeld; jump and drop: true only on the step the key went down }
export function step(p, input, dt) {
  nearTrees ||= buckets([...trees, ...solids]);
  const len = hyp(input.x, input.z),
    w = len > 0.05 ? { x: input.x / len, z: input.z / len, len: Math.min(1, len) } : { x: 0, z: 0, len: 0 };
  for (const k of ['lock', 'hurt', 'burn', 'buffer']) p[k] = Math.max(0, p[k] - dt);
  p.rest -= dt;
  p.calm += dt;
  if (input.jump) p.buffer = 0.15;
  if (p.mode !== 'dive') p.breath = Math.min(100, (p.breath ?? 100) + 60 * dt);

  if ((p.mode === 'air' || p.mode === 'glide') && catchRun(p)) input.jump = false;
  ({ ground: walk, climb, air: fly, glide: fly, swim, dive, chute: slide })[p.mode](p, w, input, dt);
  if (p.mount && p.mode !== 'ground' && p.mode !== 'air') dismount(p); // it will not swim or climb
  const floor = surf(p.x, p.y, p.z);
  if (p.y < floor) p.y = floor;
  if (p.mount) Object.assign(p.mount, { x: p.x, z: p.z, y: p.y, v: hyp(p.vx, p.vz), face: p.face });

  // Facing and lean
  const goal =
    p.mode === 'chute'
      ? p.face
      : p.mode === 'climb'
        ? Math.atan2(p.wall[0], p.wall[1])
        : p.mode === 'glide' && hyp(p.vx, p.vz) > 1
          ? Math.atan2(p.vx, p.vz)
          : w.len
            ? Math.atan2(w.x, w.z)
            : p.face;
  p.face += Math.atan2(Math.sin(goal - p.face), Math.cos(goal - p.face)) * ease(p.mount ? 6 : 14, dt);
  p.wallFace = Math.atan2(p.wall[0], p.wall[1]);
  const g = p.mode === 'ground' || p.mode === 'climb' ? grade(p.x, p.y, p.z, 0.45) : [0, 0],
    l = hyp(g[0], 1, g[1]),
    s = ease(10, dt);
  p.n = [p.n[0] + (-g[0] / l - p.n[0]) * s, p.n[1] + (1 / l - p.n[1]) * s, p.n[2] + (-g[1] / l - p.n[2]) * s];

  if (p.mode === 'ground') {
    if (p.y > waterAt(p.x, p.z, p.y) + 0.15 && hyp(g[0], g[1]) < 0.8) p.safe = { x: p.x, z: p.z };
    if (p.rest <= 0) p.stamina = Math.min(100, p.stamina + (p.chilly ? 22 : 45) * dt);
    if (p.stamina >= 100) p.tired = false;
  }

  // Lava: a jump out of it, and it hurts, unless something keeps the heat off
  if (LAVA && p.y < POND.level + 0.05 && waterAt(p.x, p.z, p.y) === POND.level) {
    const ax = p.x - POND.x,
      az = p.z - POND.z,
      d = hyp(ax, az) || 1;
    if (!p.fireproof || p.burn <= 0) {
      p.mode = 'air';
      p.vy = p.fireproof ? 7 : 11;
      p.vx = (ax / d) * 6;
      p.vz = (az / d) * 6;
      p.y = POND.level + 0.1;
      p.fall = 0;
      p.jumped = true;
      p.lock = 0.4;
    }
    if (!p.burn) {
      p.burn = 0.5;
      p.events.push('sizzle');
      if (!p.fireproof) hurt(p, 26);
    }
  }

  // Fire, fruit growing back, and healing
  const fx = p.x - FIRE.x,
    fz = p.z - FIRE.z,
    fd = hyp(fx, fz);
  if (fd < FIRE.r && !p.burn && p.y < height(FIRE.x, FIRE.z) + 1) {
    p.burn = 0.8;
    p.vx = (fx / (fd || 1)) * 7;
    p.vz = (fz / (fd || 1)) * 7;
    if (!p.fireproof) hurt(p, 12);
  }
  for (const f of p.eaten) f.gone -= dt;
  if (p.eaten.length && p.eaten[0].gone <= 0) p.eaten.shift().gone = 0;
  p.chilly = chilled(p, fd < 3.8);
  if (
    (HOME && p.mode === 'ground' && p.y < SPA_TOP && hyp(p.x - SPA.x, p.z - SPA.z) < SPA.r + 0.3) ||
    (POOLS.length && p.mode === 'ground' && poolAt(p.x, p.z)?.fill >= 1 && p.y < poolAt(p.x, p.z).y - 0.3)
  ) {
    // the warm pool in the secret room
    if (!p.soak) p.events.push('soak');
    p.soak = true;
    p.health = Math.min(p.max, p.health + 14 * dt);
  } else p.soak = false;
  mendSlowly(p, dt, fd < 3.8);
}
