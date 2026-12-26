// The sea between the islands: steering the raft, wind, things that float past, and where every island lies. Pure rules, no graphics.
import { ID, ISLES } from './isles.js';
import { SPAWN, clamp } from './world.js';
import { PORT, SOLID, REACH, harbour } from './port.js';
import { add, gain } from './items.js';

const hyp = Math.hypot,
  TAU = Math.PI * 2,
  wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  ease = (rate, dt) => 1 - Math.exp(-rate * dt);
// Where the middle of each island is.
export const CHART = {
  home: [0, 0],
  castle: [430, 120],
  ring: [-380, 260],
  fire: [150, -470],
  pine: [-330, -420],
  blossom: [560, -330],
};
export const far = { isles: null }, // small copies of the islands: sealook.js fills this in, as they take a moment to load
  PITCH = 0.42, // how steeply the view looks down out here
  BEND = 0.0034; // how fast the water curves away from the raft
export const SHORE = 74, // as near as the raft can get to the middle of one
  LAND = 92, // and close enough to land
  EDGE = 860,
  TOP = 13.5;
// Little sandbanks with something on them.
export const ISLETS = [
  ['a', 205, 40, { pearl: 3, crystal: 1 }],
  ['b', -170, 95, { copperbar: 3, wood: 6 }],
  ['c', 60, -235, { ironbar: 2, coal: 4 }],
  ['d', -110, -250, { pineapple: 3, moonflower: 2 }],
  ['e', 330, -190, { crystal: 3, obsidian: 2 }],
  ['f', -420, -80, { pearl: 4, shell: 6 }],
  ['g', 220, 330, { metal: 4, clay: 6 }],
].map(([k, x, z, loot], i) => ({ id: 'sea:' + k, x, z, loot, turn: i * 1.7 }));
const DRIFT = [
  [{ wood: 4 }, 5],
  [{ fibre: 5 }, 4],
  [{ coconut: 3 }, 3],
  [{ metal: 2 }, 3],
  [{ copperbar: 1 }, 2],
  [{ clay: 4 }, 2],
  [{ pearl: 1 }, 1],
  [{ ironbar: 1 }, 1],
];
export const boat = { x: 0, z: 0, face: 0, v: 0, lean: 0, out: false, sail: 0 };
export const sea = {
  crates: [],
  due: 6,
  whale: null,
  whaleDue: 50,
  pod: 0,
  podDue: 8,
  wind: 0,
  rough: 0,
  mist: 0,
  told: '',
  wake: [],
  time: 0,
};
export const known = (p, id) => id === ID || !!p.others?.[id];
export const windAt = (t) => 0.7 + Math.sin(t * 0.013) * 1.1 + Math.sin(t * 0.031 + 2) * 0.5; // the way it blows, always changing a little

export function castOff(p) {
  const l = hyp(SPAWN.x, SPAWN.z),
    [x, z] = CHART[ID];
  launch(p, x + (SPAWN.x / l) * (LAND + 3), z + (SPAWN.z / l) * (LAND + 3), Math.atan2(SPAWN.x, SPAWN.z));
}
// Away from the floating port.
export const castOffPort = (p) => launch(p, PORT.x, PORT.z + REACH + 3, 0);
function launch(p, x, z, face) {
  Object.assign(boat, {
    x,
    z,
    face,
    v: 5,
    lean: 0,
    out: true,
    sail: 0.6,
  });
  Object.assign(sea, { crates: [], due: 5, whale: null, whaleDue: 35, pod: 0, podDue: 6, rough: 0, told: '', wake: [] });
  p.shelter = { x: SPAWN.x, z: SPAWN.z }; // a save made at sea puts him back in camp
  ride(p);
}
function ride(p) {
  // He stands by the steering oar.
  Object.assign(p, {
    x: boat.x - Math.sin(boat.face) * 1.2,
    z: boat.z - Math.cos(boat.face) * 1.2,
    y: 0.62 + swell(boat.x, boat.z, sea.time),
    vx: 0,
    vz: 0,
    vy: 0,
    mode: 'ground',
    face: boat.face,
  });
}
// Where each island stands in the view: how far away, how far ahead (on) and to the side, and whether a nearer one covers it.
export const drawnAt = (d) => (d < 95 ? d : 95 + (1 - 95 / d) * 20); // far ones are drawn nearer and smaller, on the horizon
export function bearings(yaw) {
  const all = [...Object.entries(CHART), ...(harbour.open ? [['port', [PORT.x, PORT.z]]] : [])].map(([id, [x, z]]) => {
    const dx = x - boat.x,
      dz = z - boat.z,
      d = hyp(dx, dz) || 1,
      k = drawnAt(d) / d;
    return {
      id,
      d,
      on: (-dx * Math.sin(yaw) - dz * Math.cos(yaw)) / d,
      side: (dx * Math.cos(yaw) - dz * Math.sin(yaw)) * k,
      wide: (id === 'port' ? 24 : 84) * k,
    };
  });
  for (const q of all) q.covered = all.some((o) => o.on > 0 && o.d < q.d && Math.abs(o.side - q.side) < o.wide);
  return all;
}
export const swell = (x, z, t) => Math.sin(x * 0.11 + t * 1.1) * 0.13 + Math.sin(z * 0.09 - t * 0.8 + x * 0.03) * 0.11;
export const nearestIsle = (x = boat.x, z = boat.z) =>
  Object.entries(CHART)
    .map(([id, [a, b]]) => ({ id, d: hyp(a - x, b - z), x: a, z: b }))
    .sort((a, b) => a.d - b.d)[0];
// input: ahead -1..1, turn -1..1 (right is positive), run
export function stepSea(p, input, dt, r = Math.random) {
  sea.time += dt;
  sea.wind = windAt(sea.time);
  const b = boat,
    tail = Math.cos(wrap(b.face - sea.wind)), // 1: straight behind him
    push = 0.86 + 0.28 * tail,
    quick = input.run && !p.tired && input.ahead > 0.1 ? 1.28 : 1,
    back = input.ahead < -0.3, // a stick held sideways is never quite level, so a little down does not count
    glide = b.v > 4 ? b.v * 0.9 : 0,
    want = back ? -2.2 : input.ahead > 0.1 ? Math.max(TOP * push * quick * input.ahead, glide * Math.abs(input.turn)) : glide;
  if (quick > 1) {
    p.stamina -= 9 * dt;
    if (p.stamina <= 0) [p.stamina, p.tired] = [0, true];
  } else {
    p.stamina = Math.min(100, p.stamina + 26 * dt);
    if (p.stamina >= 100) p.tired = false;
  }
  b.v += (want - b.v) * ease(input.ahead < -0.1 ? 1.5 : input.ahead > 0.1 ? 0.75 : 0.35, dt);
  b.lean += (input.turn * clamp(b.v / 8, 0, 1) - b.lean) * ease(3, dt);
  b.sail += ((input.ahead > 0.1 ? 1 : 0.35) - b.sail) * ease(2, dt);
  b.face = wrap(b.face - b.lean * dt * 1.15 - input.turn * dt * (b.v > 0.5 ? 0.22 : 0.45));
  b.x += Math.sin(b.face) * b.v * dt;
  b.z += Math.cos(b.face) * b.v * dt;
  // Islands and sandbanks are solid. Some water is too rough for a raft with no hull.
  sea.rough = Math.max(0, sea.rough - dt);
  sea.mist = Math.max(0, sea.mist - dt);
  for (const [id, [x, z]] of Object.entries(CHART)) {
    const d = hyp(b.x - x, b.z - z) || 1,
      ux = (b.x - x) / d,
      uz = (b.z - z) / d;
    if (ISLES[id].boat > p.boat && d < 175) {
      const k = clamp((175 - d) / 30, 0, 1) * 17 * dt;
      b.x += ux * k;
      b.z += uz * k;
      if (!sea.rough) p.events.push('roughsea');
      sea.rough = 4;
    }
    if (d < SHORE) {
      b.x = x + ux * SHORE;
      b.z = z + uz * SHORE;
      b.v *= 1 - ease(5, dt);
    }
    // Less than half way to the next one, or two would call out in turn, every step.
    if (d < 200 && sea.told !== id && ISLES[id].boat <= p.boat) {
      sea.told = id;
      if (id !== ID) p.events.push('sighted:' + id);
    } else if (d > 300 && sea.told === id) sea.told = '';
  }
  const q = hyp(b.x - PORT.x, b.z - PORT.z) || 1;
  if (harbour.open && q < SOLID) {
    b.x = PORT.x + ((b.x - PORT.x) / q) * SOLID;
    b.z = PORT.z + ((b.z - PORT.z) / q) * SOLID;
    b.v *= 1 - ease(5, dt);
  }
  for (const o of ISLETS) {
    const d = hyp(b.x - o.x, b.z - o.z) || 1;
    if (d < 7) {
      b.x = o.x + ((b.x - o.x) / d) * 7;
      b.z = o.z + ((b.z - o.z) / d) * 7;
      b.v *= 1 - ease(5, dt);
    }
  }
  const out = hyp(b.x, b.z);
  if (out > EDGE) {
    b.x *= EDGE / out;
    b.z *= EDGE / out;
    if (!(sea.mist > 0)) p.events.push('seaend');
    sea.mist = 6;
  }
  drift(p, dt, r);
  ride(p);
}
const open = (x, z, m = 100) =>
  nearestIsle(x, z).d > m && hyp(PORT.x - x, PORT.z - z) > 40 && ISLETS.every((o) => hyp(o.x - x, o.z - z) > 16) && hyp(x, z) < EDGE;
function drift(p, dt, r) {
  const b = boat,
    ahead = (d, a) => ({ x: b.x + Math.sin(b.face + a) * d, z: b.z + Math.cos(b.face + a) * d });
  // Crates and barrels, ahead of him, while he is under way.
  if (b.v > 5 && (sea.due -= dt) < 0) {
    sea.due = 7 + r() * 8;
    const at = ahead(60 + r() * 45, (r() - 0.5) * 0.9);
    if (open(at.x, at.z) && sea.crates.length < 8) {
      let roll = r() * DRIFT.reduce((s, o) => s + o[1], 0),
        loot = DRIFT[0][0];
      for (const [l, w] of DRIFT)
        if ((roll -= w) < 0) {
          loot = l;
          break;
        }
      sea.crates.push({ ...at, loot, kind: r() < 0.5 ? 'crate' : 'barrel', turn: r() * TAU });
    }
  }
  for (let i = sea.crates.length - 1; i >= 0; i--) {
    const c = sea.crates[i],
      d = hyp(c.x - b.x, c.z - b.z);
    if (d < 3.4) {
      if (p.sailing) continue; // he is landing, and the game is already saved
      if (haul(p, c.loot, c.x, c.z, c.left)) {
        sea.crates.splice(i, 1);
        p.events.push('hauled');
      } else c.left = true;
    } else if (d > 150) sea.crates.splice(i, 1);
    else c.left = false;
  }
  // A whale, now and then: alongside for a while, then down again.
  const w = sea.whale;
  if (w) {
    w.t += dt;
    // It keeps him company, a little off to one side.
    const ax = b.x + Math.cos(b.face) * w.side * 15 + Math.sin(b.face) * 9,
      az = b.z - Math.sin(b.face) * w.side * 15 + Math.cos(b.face) * 9,
      l = hyp(ax - w.x, az - w.z),
      v = clamp(b.v + (l - 3) * 0.8, 3, 17);
    if (l > 2) w.face += wrap(Math.atan2(ax - w.x, az - w.z) - w.face) * ease(w.t < 14 ? 1.4 : 0, dt);
    w.x += Math.sin(w.face) * v * dt;
    w.z += Math.cos(w.face) * v * dt;
    if (!w.met && w.t > 1.5 && hyp(w.x - b.x, w.z - b.z) < 34) {
      w.met = true;
      p.events.push('whale');
    }
    if (w.t > 19) sea.whale = null;
  } else if ((sea.whaleDue -= dt) < 0) {
    sea.whaleDue = 90 + r() * 90;
    const side = r() < 0.5 ? 1 : -1,
      at = ahead(30, side * 0.55);
    if (open(at.x, at.z, 130)) sea.whale = { ...at, face: b.face, side: -side, t: 0, met: false };
  }
  // Dolphins keep up with anybody who is going fast enough.
  sea.pod = Math.max(0, sea.pod - dt);
  if (b.v > 11) {
    if ((sea.podDue -= dt) < 0 && !sea.pod) {
      sea.pod = 13;
      sea.podDue = 35 + r() * 40;
      if (open(b.x, b.z, 110)) p.events.push('dolphins');
      else sea.pod = 0;
    }
  } else sea.podDue = Math.max(sea.podDue, 5);
}
// All of it or none: there is nowhere out here to put down what does not fit.
function haul(p, loot, x, z, told) {
  const trial = p.pack.map((o) => o && { ...o }),
    all = Object.entries(loot);
  if (!all.every(([k, n]) => add(trial, k, n) === n)) {
    if (!told) p.events.push('full');
    return false;
  }
  for (const [k, n] of all) {
    add(p.pack, k, n);
    for (let i = 0; i < n; i++) gain(p, k, x, 1, z);
  }
  return true;
}
// What F does here: land, or look over a sandbank.
export function seaOffer(p) {
  const n = nearestIsle(),
    o = ISLETS.find((q) => !p.secrets?.includes(q.id) && hyp(q.x - boat.x, q.z - boat.z) < 12);
  if (n.d < LAND && ISLES[n.id].boat <= p.boat) return { land: n.id };
  if (harbour.open && hyp(boat.x - PORT.x, boat.z - PORT.z) < REACH) return { port: true };
  return o ? { islet: o } : null;
}
export function search(p, o) {
  if (p.secrets?.includes(o.id) || !haul(p, o.loot, o.x, o.z)) return false;
  (p.secrets ??= []).push(o.id);
  p.events.push('treasure');
  return true;
}
