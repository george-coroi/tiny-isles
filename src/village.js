// The village on Castle Isle: the stone lion called Rumble, the people who come home, and their story. Pure rules, no graphics.
// p.tale says how far the story has got. The lion only moves by itself when nobody is meant to see.
import { ID } from './isles.js';
import { DEN as DEN_SPOT, MOUNTAIN, VILLAGE, WELL, STALLS, PLINTHS, HOUSES, solids, height, bare, slope, clamp } from './world.js';
import { add } from './items.js';
import { trees } from './trees.js';

export const TALE = {
  STATUE: 0,
  STIRS: 1,
  AWAKE: 2,
  CHASE: 3,
  FRIEND: 4,
  GRAN: 5,
  HOME: 6,
  MARKET: 7,
  THEFT: 8,
  WATCH: 9,
  DEN: 10,
  CUB: 11,
  SONG: 12,
  BELL: 13,
  TOLD: 14,
  WAIT: 15,
};
const { STATUE, STIRS, AWAKE, CHASE, FRIEND, GRAN, HOME, MARKET, THEFT, WATCH, DEN, CUB, SONG, BELL, TOLD, WAIT } = TALE;
export const HERE = ID === 'castle';
// How far the story goes for now. Quests 4 to 6 are written and tested, but George wants to think them over first: set this to TALE.WAIT to let them in.
export const STORY = { to: MARKET };
const hyp = Math.hypot,
  wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  ease = (rate, dt) => 1 - Math.exp(-rate * dt),
  gap = (a, b) => hyp(a.x - b.x, a.z - b.z);
// How squarely someone who stands here, looking this way, faces a point: 1 straight ahead, -1 right behind.
const facing = (o, q) => (Math.sin(o.face) * (q.x - o.x) + Math.cos(o.face) * (q.z - o.z)) / (gap(o, q) || 1);

// ---- The lion ----
export const NEAR = 2.6, // how close he creeps up behind you
  SPOTS = [
    [37.8, 6.8], // in the square
    [32, -1.4], // then from roof to roof
    [40, -7],
    [44.6, 4],
    [41, 9.6],
    [37, 13.6],
    [30, 16.4],
    [27.6, 8],
    [32, -1.4],
    [37, 13.6],
    [36.4, 5.4],
  ];
export const rumble = {};
const onPlinth = () => ({ x: PLINTHS[0]?.[0] ?? 0, z: PLINTHS[0]?.[1] ?? 0 });
export function resetVillage(p) {
  const at = onPlinth();
  Object.assign(rumble, {
    ...at,
    y: HERE ? height(at.x, at.z) + PLINTHS[0][2] : 0,
    face: 0.75,
    v: 0,
    wind: 100,
    puffed: false,
    spring: 1.42, // he jumps higher than a reindeer: up to a roof in one bound
    seat: 0.34,
    ridden: false,
    lion: true,
    stone: false, // turned to stone because somebody is looking
    hop: null,
    spot: 0,
    rest: 0,
    crept: 0,
    catches: 0,
    shake: 0,
    wait: 6,
    seen: 0,
  });
  people.length = 0;
  looked = 0;
  still = 0;
  words.length = 0;
  cub.on = false;
  if (!HERE) return;
  if (p.tale === WATCH) p.tale = THEFT;
  if (p.tale === CHASE) p.tale = AWAKE;
  if (p.tale >= GRAN) arrive('gran', true);
  if (p.tale >= MARKET) for (const k of ['cook', 'builder']) arrive(k, true);
  if (p.tale === DEN) atDen();
  if (p.tale >= CUB) {
    arrive('kid', true);
    const k = person('kid');
    Object.assign(cub, { on: true, x: k.x + 1, z: k.z, y: k.y });
  }
  if (p.tale >= SONG) arrive('musician', true);
  if (p.tale >= HOME) rumble.wait = 20;
}
export const awake = (p) => p.tale >= AWAKE && !rumble.stone;
export const friend = (p) => p.tale >= FRIEND;
const floorAt = (x, z) => {
  const q = PLINTHS.find((o) => hyp(o[0] - x, o[1] - z) < 1.05);
  return height(x, z) + (q ? q[2] : 0);
};
function hopTo(x, z, high = 1.6) {
  const r = rumble,
    y = floorAt(x, z),
    far = hyp(x - r.x, z - r.z);
  r.face = Math.atan2(x - r.x, z - r.z);
  r.hop = { x0: r.x, y0: r.y, z0: r.z, x, y, z, t: 0, secs: 0.3 + far / 13, high: high + far * 0.12 };
}
function hopping(p, dt) {
  const r = rumble,
    h = r.hop;
  h.t = Math.min(1, h.t + dt / h.secs);
  r.x = h.x0 + (h.x - h.x0) * h.t;
  r.z = h.z0 + (h.z - h.z0) * h.t;
  r.y = Math.max(h.y0 + (h.y - h.y0) * h.t + 4 * h.high * h.t * (1 - h.t), height(r.x, r.z));
  r.v = 9;
  if (h.t < 1) return;
  r.hop = null;
  r.v = 0;
  p.events.push('lionland');
}
// Trots towards a point, bounding up or down whatever is in the way. Gives false when it cannot go on.
function trot(p, x, z, speed, dt) {
  const r = rumble,
    d = hyp(x - r.x, z - r.z) || 1,
    ux = (x - r.x) / d,
    uz = (z - r.z) / d,
    nx = r.x + ux * speed * dt,
    nz = r.z + uz * speed * dt,
    ahead = floorAt(r.x + ux * 0.8, r.z + uz * 0.8);
  r.face += wrap(Math.atan2(ux, uz) - r.face) * ease(9, dt);
  if (Math.abs(ahead - r.y) > 0.8) {
    const far = Math.min(d, 2.6),
      tx = r.x + ux * far,
      tz = r.z + uz * far,
      ty = floorAt(tx, tz);
    if (ty < 0.5 || ty - r.y > 3.4 || r.y - ty > 7 || slope(tx, tz) > 1) {
      r.v = 0;
      return false;
    }
    hopTo(tx, tz, Math.max(0.7, ty - r.y + 0.7));
    return true;
  }
  if (height(nx, nz) < 0.4) {
    r.v = 0;
    return false;
  }
  const s = pushOut(nx, nz, 0.9);
  r.x = s[0];
  r.z = s[1];
  r.y += (floorAt(r.x, r.z) - r.y) * ease(14, dt);
  r.v = speed;
  return true;
}
const blocks = () => solids.filter((s) => hyp(s.x - VILLAGE.x, s.z - VILLAGE.z) < 26 && !PLINTHS.some((q) => q[0] === s.x && q[1] === s.z));
let near = null;
function pushOut(x, z, r) {
  near ??= blocks();
  for (const s of near) {
    const d = hyp(x - s.x, z - s.z),
      m = s.r + r * 0.6;
    if (d < m && d > 0.001) {
      x = s.x + ((x - s.x) / d) * m;
      z = s.z + ((z - s.z) / d) * m;
    }
  }
  return [x, z];
}

// ---- The people ----
// Each has a house, and things to do by day.
const at = (i, out) => {
  const [x, z, a] = HOUSES[i] || [0, 0, 0];
  return { x: x + Math.sin(a) * out, z: z + Math.cos(a) * out };
};
const LOOK = { x: WELL.x + 1.25, z: WELL.z + 1.05 }; // where Gran leans over the well
const STALL = (k) => {
  const [x, z, a] = STALLS[k] || [0, 0, 0];
  return {
    x: x + Math.cos(a) * 1.9 + Math.sin(a) * 0.4,
    z: z - Math.sin(a) * 1.9 + Math.cos(a) * 0.4,
    to: { x: x + Math.sin(a) * 4, z: z + Math.cos(a) * 4 },
  };
};
const FOLKS = {
  gran: {
    name: 'Gran',
    home: 0,
    day: [
      { ...LOOK, to: WELL, secs: 9, well: true },
      { ...at(0, 3.6), secs: 7, to: VILLAGE },
      { ...LOOK, to: WELL, secs: 9, well: true },
      { x: VILLAGE.x + 2.6, z: VILLAGE.z + 3, secs: 6, to: { x: VILLAGE.x - 6, z: VILLAGE.z + 1 } },
    ],
    eve: { x: VILLAGE.x + 0.6, z: VILLAGE.z + 2.2 },
  },
  cook: {
    name: 'Cook',
    home: 4,
    day: [
      { ...STALL(1), secs: 26 },
      { ...LOOK, x: WELL.x + 0.2, z: WELL.z + 1.7, to: WELL, secs: 6 },
      { ...STALL(1), secs: 22 },
      { ...at(4, 3.5), secs: 6, to: VILLAGE },
    ],
    eve: { x: VILLAGE.x - 1.6, z: VILLAGE.z + 1.6 },
  },
  builder: {
    name: 'Builder',
    home: 1,
    day: [
      { ...STALL(0), secs: 14 },
      { x: 42.4, z: 10.6, to: { x: 44, z: 11.6 }, secs: 16 },
      { ...at(2, 3.4), to: { x: HOUSES[2]?.[0] ?? 0, z: HOUSES[2]?.[1] ?? 0 }, secs: 14 },
      { ...at(3, 3.4), to: { x: HOUSES[3]?.[0] ?? 0, z: HOUSES[3]?.[1] ?? 0 }, secs: 12 },
    ],
    eve: { x: VILLAGE.x + 1.4, z: VILLAGE.z - 0.4 },
  },
  kid: {
    name: 'Kid',
    home: 2,
    pace: 2.9,
    day: [
      { x: VILLAGE.x - 1, z: VILLAGE.z + 3.4, secs: 2 },
      { x: 43, z: 10.4, secs: 3, to: { x: 40, z: 9 } },
      { x: VILLAGE.x + 3, z: VILLAGE.z + 0.6, secs: 2 },
      { ...at(3, 3.6), secs: 3, to: VILLAGE },
      { x: PLINTHS[1]?.[0] ?? 0, z: (PLINTHS[1]?.[1] ?? 0) - 1.9, secs: 4, to: { x: PLINTHS[1]?.[0] ?? 0, z: PLINTHS[1]?.[1] ?? 0 } },
    ],
    eve: { x: VILLAGE.x - 0.4, z: VILLAGE.z + 3.3 },
  },
  musician: {
    name: 'Musician',
    home: 3,
    day: [
      { x: VILLAGE.x + 1.8, z: VILLAGE.z + 1.4, secs: 30, to: { x: VILLAGE.x + 4, z: VILLAGE.z + 6 } },
      { ...at(3, 3.4), secs: 14, to: VILLAGE },
    ],
    eve: { x: VILLAGE.x + 1.9, z: VILLAGE.z + 1.2 },
  },
};
export const people = [];
export const words = []; // what is being said: { who, text, left }
export const say = (who, ...lines) => {
  for (const text of lines) words.push({ who, text, left: 1.6 + text.length * 0.055 });
};
const LANE = { x: 26.6, z: 25.4 }; // where the path comes up from the beach
function arrive(id, settled = false) {
  const f = FOLKS[id],
    door = at(f.home, 3.4),
    q = settled ? door : LANE;
  people.push({
    id,
    ...f,
    x: q.x + people.length * 0.9 * !settled,
    z: q.z,
    y: height(q.x, q.z),
    face: 2.6,
    v: 0,
    step: 0,
    turn: 0,
    left: 1,
    path: [],
    job: -1,
    inside: false,
    lost: 0,
  });
}
export const person = (id) => people.find((q) => q.id === id);

// The way round the houses, on a grid of half steps. Worked out once.
const G = 0.5,
  X0 = 2,
  Z0 = -14,
  NX = 102,
  NZ = 86;
let free = null;
const cell = (x, z) => clamp(Math.round((x - X0) / G), 0, NX - 1) + clamp(Math.round((z - Z0) / G), 0, NZ - 1) * NX;
function grid() {
  free = new Uint8Array(NX * NZ);
  const all = [...solids, ...trees].filter((s) => s.x > X0 - 3 && s.x < X0 + NX * G + 3 && s.z > Z0 - 3);
  for (let j = 0; j < NZ; j++)
    for (let i = 0; i < NX; i++) {
      const x = X0 + i * G,
        z = Z0 + j * G,
        y = bare(x, z);
      free[j * NX + i] =
        y > 0.7 &&
        slope(x, z) < 0.8 &&
        [0, 1.57, 3.14, 4.71].every((a) => height(x + Math.cos(a) * 0.35, z + Math.sin(a) * 0.35) - y < 0.5) &&
        !all.some((s) => hyp(s.x - x, s.z - z) < s.r + 0.3)
          ? 1
          : 0;
    }
}
const snap = (x, z) => {
  const k = cell(x, z);
  if (free[k]) return k;
  let best = k,
    d = 1e9;
  for (let q = 0; q < free.length; q++)
    if (free[q]) {
      const e = hyp(X0 + (q % NX) * G - x, Z0 + Math.floor(q / NX) * G - z);
      if (e < d) {
        d = e;
        best = q;
      }
    }
  return best;
};
const spotOf = (k) => ({ x: X0 + (k % NX) * G, z: Z0 + Math.floor(k / NX) * G });
function clearLine(a, b) {
  const n = Math.ceil(gap(a, b) / 0.25);
  for (let i = 1; i < n; i++) if (!free[cell(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)]) return false;
  return true;
}
export function route(a, b) {
  if (!free) grid();
  const from = snap(a.x, a.z),
    to = snap(b.x, b.z),
    came = new Int32Array(NX * NZ).fill(-1),
    line = [to];
  came[to] = to;
  for (let n = 0; n < line.length && came[from] < 0; n++) {
    const k = line[n],
      i = k % NX;
    for (const [di, dj] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [-1, -1],
      [1, -1],
      [-1, 1],
    ]) {
      const q = k + di + dj * NX;
      if (i + di < 0 || i + di >= NX || q < 0 || q >= free.length || came[q] >= 0 || !free[q]) continue;
      if (di && dj && !(free[k + di] && free[k + dj * NX])) continue;
      came[q] = k;
      line.push(q);
    }
  }
  if (came[from] < 0) return null;
  const all = [];
  for (let k = from; ; k = came[k]) {
    all.push(spotOf(k));
    if (k === to) break;
  }
  const out = [];
  for (let i = 0; i < all.length - 1;) {
    let j = all.length - 1;
    while (j > i + 1 && !clearLine(all[i], all[j])) j--;
    out.push(all[j]);
    i = j;
  }
  return out;
}
export const bedtime = (t) => t > 0.76 && t < 0.985;
const evening = (t) => t >= 0.64 && t <= 0.76;
function live(q, p, dt) {
  if (q.sneak) return;
  const t = p.time ?? 0.2,
    late = bedtime(t),
    eve = evening(t),
    want = late && !(q.id === 'cook' && p.tale === THEFT) ? 'bed' : eve ? 'eve' : 'day'; // too cross to sleep
  if (q.want !== want) {
    q.want = want;
    q.left = 0;
    q.path = [];
    q.now = null;
    q.inside = q.inside && late;
  }
  q.talked = Math.max(0, (q.talked || 0) - dt);
  if (q.inside) return;
  if (q.path.length) {
    const g = q.path[0],
      d = hyp(g.x - q.x, g.z - q.z),
      s = q.talked > 0 ? 0 : Math.min(q.pace || 1.7, d / dt);
    if (d < 0.12) q.path.shift();
    else {
      q.x += ((g.x - q.x) / d) * s * dt;
      q.z += ((g.z - q.z) / d) * s * dt;
      if (s) q.face += wrap(Math.atan2(g.x - q.x, g.z - q.z) - q.face) * ease(8, dt);
    }
    q.v = s;
    q.step += s * dt;
  } else {
    q.v = 0;
    if (q.now?.to && !(q.talked > 0)) q.face += wrap(Math.atan2(q.now.to.x - q.x, q.now.to.z - q.z) - q.face) * ease(5, dt);
    if (want === 'bed' && q.now) q.inside = true;
    q.left -= dt;
    if (q.left <= 0 && !(q.talked > 0)) {
      q.now =
        want === 'bed'
          ? { ...at(q.home, 2.7), secs: 5 }
          : eve
            ? { ...q.eve, to: { x: VILLAGE.x, z: VILLAGE.z + 1 }, secs: 999 }
            : q.day[(q.job = (q.job + 1) % q.day.length)];
      q.left = q.now.secs;
      q.path = route(q, q.now) || [];
    }
  }
  q.y += (height(q.x, q.z) - q.y) * ease(12, dt);
}
// Nothing in the way between somebody's eyes and a point? Houses are.
function inView(o, q) {
  const n = Math.ceil(gap(o, q) / 0.5),
    a = o.y + 1.4,
    b = q.y + 1.6;
  for (let i = 1; i < n; i++) if (height(o.x + ((q.x - o.x) * i) / n, o.z + ((q.z - o.z) * i) / n) > a + ((b - a) * i) / n) return false;
  return true;
}
// Looking down into the well: she sees what is above and behind her, but only as a reflection.
export const atWell = (q) => !!q && !q.inside && !q.path.length && !!q.now?.well && hyp(q.x - LOOK.x, q.z - LOOK.z) < 0.9;
export function granSees(o) {
  const g = person('gran');
  return !!g && !g.inside && !atWell(g) && gap(g, o) < 12 && facing(g, o) > 0.45 && inView(g, o);
}

// ---- The story, step by step ----
let looked = 0;
export const WATCHED = {
  theft: 'The cook is shouting about something.',
  watch: 'Shh... There, behind the stall!',
  thiefheard: 'It heard you! Give it some room.',
  denfound: 'A hiding place! And that is not one thief, but two...',
  dawned: 'It is getting light. Whoever it was has gone. Try again tonight.',
  cubhome: 'The kid and the cub are coming home.',
  cubmeets: 'Rumble has a new friend. A very small one.',
  musiccomes: 'Somebody is walking up the path, humming.',
  songdone: 'The song is whole again.',
  toodark: 'A stone lion, fast asleep. Perhaps the lanterns wake her. Light all three.',
  hushmet: 'You should tell Gran.',
  toldgran: 'Rumble sits down, and looks out to sea.',
};
const HUSHED = ['Wait. Was the lion there a moment ago?', 'It only moves when your back is turned.'];
export function stepVillage(dt, p) {
  if (!HERE) return;
  const r = rumble;
  p.tale ??= STATUE;
  if (r.ridden && p.mount !== r) r.ridden = false; // washed away, or carried home
  if (words.length) {
    words[0].left -= dt;
    const q = person(words[0].who);
    if (words[0].left <= 0 || !q || gap(p, q) > 16) words.shift();
  }
  for (const q of people) live(q, p, dt);
  r.shake = Math.max(0, r.shake - dt);
  if (p.tale >= MARKET) onward(dt, p);
  if (r.hop) return hopping(p, dt);

  if (p.tale === STATUE) return;
  const d = gap(p, r);
  if (p.tale === STIRS) {
    // Grandmother's footsteps: it creeps up behind him, and is stone again the moment he turns round.
    const see = facing(p, r);
    if (see < 0.1 && d < 30) {
      const g = d > NEAR && Math.abs(p.y - r.y) < 3 && trot(p, p.x, p.z, 2.7, dt);
      if (g) {
        r.crept += 2.7 * dt;
        if ((r.rest -= dt) < 0) {
          r.rest = 0.55;
          p.events.push('lionstep');
        }
      } else r.v = 0;
      r.creep = 1;
    } else if (see > 0.3) {
      r.v = 0;
      if (r.crept > 2.2) {
        r.crept = 0;
        r.catches++;
        if (r.catches >= 3 && d < 5.5) {
          p.tale = AWAKE;
          r.shake = 1.4;
          p.events.push('lionwake');
        } else p.events.push('lionmoved');
      }
    } else r.v = 0;
    return;
  }
  if (p.tale === CHASE) {
    r.rest -= dt;
    r.v = 0;
    r.face += wrap(Math.atan2(p.x - r.x, p.z - r.z) - r.face) * ease(6, dt);
    const last = r.spot === SPOTS.length - 1,
      level = Math.abs(p.y - r.y) < 2.4;
    if (last && d < 2.4 && level) {
      p.tale = FRIEND;
      r.shake = 1.2;
      r.wait = 14;
      p.events.push('lionfriend');
    } else if (!last && r.rest <= 0 && d < 4 && level) {
      r.spot++;
      r.rest = 0.5;
      hopTo(...SPOTS[r.spot], 1.8);
      p.events.push('lionhop');
    }
    return;
  }

  // From here on he is awake, unless Gran is looking.
  const g = person('gran');
  if (p.tale === GRAN && g) {
    const was = r.stone;
    r.seen = granSees(r) ? 0.9 : Math.max(0, r.seen - dt);
    r.stone = r.seen > 0;
    if (r.stone && !was) {
      if (p.mount === r) p.events.push('lionstone');
      else if (d < 14 && r.v > 0.5) p.events.push('lionfroze');
    }
    // She will only believe what she sees in the water.
    looked = atWell(g) && gap(r, WELL) < 5.5 && r.v > 1.5 ? looked + dt : Math.max(0, looked - dt * 0.4);
    if (looked > 0.7) {
      looked = 0;
      p.tale = HOME;
      r.stone = false;
      r.seen = 0;
      r.wait = 50;
      g.talked = 16;
      g.face = Math.atan2(r.x - g.x, r.z - g.z);
      words.length = 0;
      say(
        'gran',
        'That... that lion in the water. It is moving!',
        'Rumble? Is that you, you great lump?',
        'You always did come when the well was full.',
        'But there were two of you. Where is Hush?',
      );
      p.events.push('granhome');
      return;
    }
  }
  if (p.tale === FRIEND && (r.wait -= dt) < 0) {
    p.tale = GRAN;
    arrive('gran');
    p.events.push('grancomes');
  }
  if (p.tale === HOME && (r.wait -= dt) < 0) {
    p.tale = MARKET;
    r.wait = 45;
    arrive('cook');
    arrive('builder');
    p.events.push('marketcomes');
  }
  if (p.tale === WATCH && !r.ridden) return void (r.v = 0); // told to stay: he is not good at tiptoes
  if (r.ridden || r.stone) return void (r.stone && (r.v = 0));
  // Loose, he keeps you company in the village and sits down when you stop.
  if (d > 34) {
    const o = onPlinth();
    if (gap(r, o) > 1) Object.assign(r, o, { y: floorAt(o.x, o.z), face: 0.75 });
    r.v = 0;
  } else if (d > (r.v > 0 ? 3.4 : 6.5)) trot(p, p.x, p.z, clamp(d * 1.1, 3.4, 8), dt);
  else {
    r.v = 0;
    r.wind = Math.min(100, r.wind + 26 * dt);
    if (Math.abs(floorAt(r.x, r.z) - r.y) > 0.02) r.y += (floorAt(r.x, r.z) - r.y) * ease(10, dt);
  }
}

// ---- The second part: a thief, a cub, and a song ----
export const DEN_AT = DEN_SPOT;
export const cub = { on: false, x: 0, y: 0, z: 0, face: 0, v: 0 };
export const TUNES = ['well', 'wind', 'waves'];
export const heardAll = (p) => (p.heard || 0) === 7;
let still = 0;
function atDen() {
  if (!person('kid')) arrive('kid');
  const k = person('kid');
  Object.assign(k, DEN_AT, { y: height(DEN_AT.x, DEN_AT.z), sneak: 'den', path: [], v: 0 });
  Object.assign(cub, { on: true, x: DEN_AT.x - 1.2, z: DEN_AT.z + 0.4, face: 0.9, v: 0 });
  cub.y = height(cub.x, cub.z);
}
// The cook will wait up with you.
export function keepWatch(p) {
  p.tale = WATCH;
  p.time = Math.max(p.time < 0.9 ? p.time : 0, 0.775);
  if (!person('kid')) arrive('kid');
  const k = person('kid'),
    [X, Z, a] = STALLS[1],
    s = { x: X - Math.sin(a) * 1.35, z: Z - Math.cos(a) * 1.35 }; // behind the stall
  Object.assign(k, {
    x: s.x,
    z: s.z,
    y: height(s.x, s.z),
    sneak: 'go',
    path: route(s, DEN_AT) || [DEN_AT],
    walked: 0,
    look: 5,
    pause: 2.5,
    v: 0,
  });
  p.events.push('watch');
}
// Somebody small creeps off with the fish cakes. Every so often they stop and look back: keep still, or keep out of sight.
export const LOOKING = 1.9;
function creep(k, dt, p) {
  const d = gap(k, p),
    moving = hyp(p.vx, p.vz) > 0.7,
    to = Math.atan2(p.x - k.x, p.z - k.z);
  k.v = 0;
  if (k.sneak === 'wary') {
    // It heard something. It waits until there is room again.
    k.face += wrap(to - k.face) * ease(8, dt);
    k.pause = d > 7.5 ? k.pause - dt : 1.6;
    if (k.pause < 0) Object.assign(k, { sneak: 'go', pause: 0, look: 4.5 });
    return;
  }
  if (d < 3 || (k.sneak === 'look' && d < 14 && moving && k.pause < LOOKING - 0.55 && inView(k, p))) {
    Object.assign(k, { sneak: 'wary', pause: 1.6 });
    words.length = 0;
    words.push({ who: 'kid', text: '!', left: 1.4 });
    p.events.push('thiefheard');
    return;
  }
  if (k.sneak === 'look') {
    k.face += wrap(to - k.face) * ease(9, dt);
    if ((k.pause -= dt) < 0) Object.assign(k, { sneak: 'go', look: 3.2 + ((k.walked * 7) % 3) });
    return;
  }
  if (k.pause > 0) return void (k.pause -= dt);
  if (d > 21) return; // it waits for you, or rather for its nerves
  if ((k.look -= dt) < 0) {
    Object.assign(k, { sneak: 'look', pause: LOOKING });
    words.length = 0;
    words.push({ who: 'kid', text: '...?', left: LOOKING });
    p.events.push('thieflook');
    return;
  }
  const g = k.path[0];
  if (!g) {
    p.tale = DEN;
    atDen();
    p.events.push('denfound');
    return;
  }
  const e = gap(k, g),
    s = Math.min(3.1, e / dt);
  if (e < 0.12) return void k.path.shift();
  k.x += ((g.x - k.x) / e) * s * dt;
  k.z += ((g.z - k.z) / e) * s * dt;
  k.y += (height(k.x, k.z) - k.y) * ease(12, dt);
  k.face += wrap(Math.atan2(g.x - k.x, g.z - k.z) - k.face) * ease(8, dt);
  k.v = s;
  k.step += s * dt;
  k.walked += s * dt;
}
// Where each lost bit of the song can be heard: in the well, at the top of the castle, and where the waves come in.
export function hearing(p) {
  if (p.mode !== 'ground') return -1;
  if (gap(p, WELL) < 3.4) return 0;
  if (gap(p, MOUNTAIN) < 7 && p.y > 12) return 1;
  return p.y > -0.4 && p.y < 0.75 ? 2 : -1;
}
function onward(dt, p) {
  const k = person('kid'),
    r = rumble;
  if (p.tale === MARKET && STORY.to > MARKET && !bedtime(p.time) && (r.wait -= dt) < 0) {
    p.tale = THEFT;
    words.length = 0;
    say('cook', 'My fish cakes! Gone! AGAIN!');
    p.events.push('theft');
  }
  if (p.tale === WATCH && k) {
    if (!bedtime(p.time)) {
      p.tale = THEFT;
      people.splice(people.indexOf(k), 1);
      p.events.push('dawned');
      return;
    }
    creep(k, dt, p);
  }
  if (p.tale === DEN && k?.told && !words.length) {
    p.tale = CUB;
    r.wait = 60;
    Object.assign(k, { sneak: null, left: 0, want: null, talked: 0 });
    p.events.push('cubhome');
  }
  if (p.tale === CUB && !bedtime(p.time) && (r.wait -= dt) < 0) {
    p.tale = SONG;
    arrive('musician');
    p.events.push('musiccomes');
  }
  if (p.tale === SONG && p.asked) {
    const n = hearing(p),
      fresh = n >= 0 && !((p.heard || 0) & (1 << n));
    // Stand still and listen.
    if (fresh && hyp(p.vx, p.vz) < 0.4) {
      if (still === 0) p.events.push('hum:' + n);
      if ((still += dt) > 3) {
        still = 0;
        p.heard = (p.heard || 0) | (1 << n);
        p.events.push('heard:' + n);
      }
    } else still = 0;
  }
  // In the evening, once the song is whole again, there is music.
  const m = person('musician');
  if (p.tale >= BELL && m && !m.path.length && evening(p.time) && (m.tune = (m.tune ?? 3) - dt) < 0) {
    m.tune = 17;
    if (gap(m, p) < 22) p.events.push('song');
  }
  // The cub trots after the kid.
  if (cub.on && k) {
    const d = gap(cub, k),
      s = d > 1.7 || (cub.v && d > 1.2) ? Math.min(4.4, d * 2) : 0;
    cub.v = s;
    if (s) {
      cub.face += wrap(Math.atan2(k.x - cub.x, k.z - cub.z) - cub.face) * ease(9, dt);
      cub.x += Math.sin(cub.face) * s * dt;
      cub.z += Math.cos(cub.face) * s * dt;
    }
    cub.y += (Math.min(height(cub.x, cub.z), k.y + 0.6) - cub.y) * ease(12, dt);
    if (!cub.met && gap(cub, r) < 5 && p.tale >= CUB) {
      cub.met = true;
      r.shake = 1;
      p.events.push('cubmeets');
    }
  }
}
// Putting the song back together. line: which gap. Gives true when that was the right bit.
export const VERSES = [
  { line: 'Round the towers and up the wall...', want: 1 },
  { line: 'Drop by drop, so far to fall...', want: 0 },
  { line: 'In and out, and over it all...', want: 2 },
];
export function songDone(p) {
  p.tale = BELL;
  words.length = 0;
  say(
    'musician',
    'That is it! That is all of it!',
    'Seven stones stand in the sea. Where the blue turns black, light three...',
    '...and there she sits and there she stays, and holds it shut for all our days.',
    'It is about her. It was always about her.',
  );
  p.events.push('songdone');
}

// ---- What F does here ----
export function lookCloser(p) {
  p.tale = STIRS;
  Object.assign(rumble, { crept: 0, catches: 0 });
  p.events.push('lionlook');
}
export function startChase(p) {
  Object.assign(rumble, { spot: 0, rest: 0.8 });
  p.tale = CHASE;
  hopTo(...SPOTS[0], 1.8);
  p.events.push('lionplay');
}
export const lionNear = (p) => HERE && !rumble.hop && gap(p, rumble) < 2.7 && Math.abs(p.y - rumble.y) < 1.7;
export const personNear = (p) =>
  people
    .filter((q) => !q.inside && !(q.sneak && p.tale === WATCH) && gap(p, q) < 2.4 && Math.abs(p.y - q.y) < 1.5)
    .sort((a, b) => gap(p, a) - gap(p, b))[0] || null;
const TALK = {
  kid: {
    [CUB]: [['His name is Pebble. I did not steal him. I only stole the fish cakes.'], ['Pebble can nearly roar. Listen! ...He is shy.']],
    [WAIT]: [
      ['Pebble sleeps on my feet. My feet have never been so warm.'],
      ['Bet you cannot catch us!'],
      ['Pebble always looks at the empty stone. I think he knows her.'],
    ],
  },
  musician: {
    [SONG]: [
      [
        'There is a song about this place, but it has three holes in it. I have forgotten the middle, the other middle, and the end.',
        'My teacher said the island knows it. The well, the castle top, and the edge of the sea. Stand still there and listen.',
      ],
    ],
    [WAIT]: [
      ['Come to the square in the evening. I play until somebody asks me to stop.'],
      ['A song with a hole in it is only a noise. Now it is a song again.'],
    ],
  },
  gran: {
    [GRAN]: [
      ['I was born in that house, you know. I never thought I would see it again.'],
      ['A stone lion that walks? Do not be daft. I will believe it when I see it.', 'And whenever I look at him, he is sitting still.'],
      ['Look how clear the well is today. You can see everything in it, even what is behind you.'],
      ['My mother used to say: he is shy when you stare. But water does not stare.'],
    ],
    [HOME]: [
      ['Two lions sat on those stones. Rumble shouts the bad things away. Hush keeps the good things in.'],
      ['One night Hush was gone. After that the music went, and then the people did.'],
      ['I have written to the others. Tell them the lion is awake, I said. They will come.'],
    ],
    [TOLD]: [
      [
        'At the bottom of the sea? All this time?',
        'So she never left us. She went to hold the door shut.',
        'She could not say goodbye. She would have had to open her mouth.',
        '...And what happens to us when she gets tired?',
      ],
    ],
    [MARKET]: [
      ['Have you seen him at night? He sits on the roofs and looks out to sea.'],
      ['Hush never opened her mouth. Not once. I always wondered what she was holding.'],
      ['It smells like a village again. Go and eat something, you are all bones.'],
    ],
  },
  cook: [
    ['Hungry? Silly question. Everyone is hungry.'],
    ['I brought my big pot all the way across the sea. I sat in it.'],
    ['That lion stole a fish cake. I saw nothing, he says. He had crumbs on his nose!'],
  ],
  builder: [
    ['Oh! Um. Hello. Nice roofs.'],
    ['I fix things. Things do not ask questions.'],
    ['The lion is heavier than he looks. Please ask him to land softly.'],
  ],
};
export const GIFTS = {
  cook: { kind: 'stew', n: 1, text: 'Here, one bowl a day. I am watching you eat it.' },
  builder: { kind: 'wood', n: 5, text: 'I had some wood left over. You have it.' },
};
export function talkTo(p, q) {
  q.talked = 5;
  q.face = Math.atan2(p.x - q.x, p.z - q.z);
  words.length = 0;
  if (q.id === 'kid' && p.tale === DEN) {
    q.told = true;
    say(
      'kid',
      'Do not tell! Please do not tell!',
      'He was all alone on the beach, and he only eats fish cakes.',
      'I have been hiding here since everyone left. I did not want to leave him.',
      'We could come back? Both of us? Really?',
    );
    p.events.push('talk');
    return;
  }
  if (q.id === 'musician' && p.tale === SONG) p.asked = 1;
  if (q.id === 'gran' && p.tale === TOLD) {
    say('gran', ...TALK.gran[TOLD][0]);
    q.talked = 18;
    p.tale = WAIT;
    p.events.push('toldgran');
    return;
  }
  const gift = GIFTS[q.id];
  p.gifts ??= {};
  if (gift && p.gifts[q.id] !== p.days && add(p.pack, gift.kind, gift.n)) {
    p.gifts[q.id] = p.days;
    say(q.id, gift.text);
    p.events.push('gift:' + gift.kind);
    return;
  }
  const list = Array.isArray(TALK[q.id]) ? TALK[q.id] : TALK[q.id][p.tale] || TALK[q.id][WAIT] || TALK[q.id][MARKET];
  q.said = ((q.said ?? -1) + 1) % list.length;
  say(q.id, ...list[q.said]);
  p.events.push('talk');
}
// How the story stands, for the journal.
export const taleGoal = (n = 0, p = {}) =>
  n === MARKET && STORY.to === MARKET
    ? null
    : [
        ['Look at the stone lion', 'Castle Isle. It sits where the path comes into the red village.'],
        ['Catch the lion moving', 'Castle Isle. Turn your back on it, wait until you hear stone, then turn round.'],
        ['Play with Rumble', 'Castle Isle. The lion is awake, and he wants to be chased.'],
        ['Catch Rumble', 'Follow him over the roofs. Climb, jump and glide.'],
        ['Ride Rumble', 'Castle Isle. He can jump on to a roof in one bound.'],
        ['Show Gran that he moves', 'Castle Isle. He turns to stone when she looks. Talk to her: she gives good hints.'],
        ['Wait for the others', 'Castle Isle. Gran has written to them. Stay in the village for a minute.'],
        ['See how the village is doing', 'Castle Isle. Something is always going on there.'],
        ['Find out who takes the fish cakes', 'Castle Isle. Talk to the cook. She will wait up with you until dark.'],
        ['Follow the thief', 'Castle Isle, at night. When it looks back, stand still. Do not get too close.'],
        ['Talk to the kid', 'Castle Isle, in the clearing west of the path.'],
        ['See how the village is doing', 'Castle Isle. Somebody else may have heard that it is waking up.'],
        p.asked
          ? [
              'Find the missing bits of the song',
              `Castle Isle. Stand still and listen: ${['by the well', 'at the castle top', 'where the waves come in'].filter((_, i) => !((p.heard || 0) & (1 << i))).join(', ') || 'you have all three, so go back to the musician'}.`,
            ]
          : ['Talk to the musician', 'Castle Isle. There is a song with holes in it.'],
        [
          'Follow the song',
          p.perks?.includes('shack')
            ? 'Ring Isle, where the blue turns black. Dive, and light the three old sea lanterns. Each one gives you your breath back.'
            : 'Ring Isle. The song goes under the sea. First rebuild the fishing shack, to learn how to dive.',
        ],
        ['Tell Gran what you saw', 'Castle Isle. She ought to know.'],
        null, // the last part of the story is not written yet
      ][n] || null;
export { HUSHED };
