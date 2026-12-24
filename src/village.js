// The village on Castle Isle: the stone lion called Rumble, the people who come home, and their story. Pure rules, no graphics.
// p.tale says how far the story has got. The lion only moves by itself when nobody is meant to see.
import { ID } from './isles.js';
import { VILLAGE, WELL, STALLS, PLINTHS, HOUSES, solids, height, bare, slope, clamp } from './world.js';
import { add } from './items.js';

export const TALE = { STATUE: 0, STIRS: 1, AWAKE: 2, CHASE: 3, FRIEND: 4, GRAN: 5, HOME: 6, MARKET: 7 };
const { STATUE, STIRS, AWAKE, CHASE, FRIEND, GRAN, HOME, MARKET } = TALE;
export const HERE = ID === 'castle';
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
  words.length = 0;
  if (!HERE) return;
  if (p.tale === CHASE) p.tale = AWAKE;
  if (p.tale >= GRAN) arrive('gran', true);
  if (p.tale >= MARKET) for (const k of ['cook', 'builder']) arrive(k, true);
  if (p.tale === HOME) rumble.wait = 20;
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
  return { x: x - Math.sin(a) * 1.35, z: z - Math.cos(a) * 1.35, to: { x: x + Math.sin(a) * 4, z: z + Math.cos(a) * 4 } };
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
  X0 = 19,
  Z0 = -14,
  NX = 68,
  NZ = 86;
let free = null;
const cell = (x, z) => clamp(Math.round((x - X0) / G), 0, NX - 1) + clamp(Math.round((z - Z0) / G), 0, NZ - 1) * NX;
function grid() {
  free = new Uint8Array(NX * NZ);
  const all = solids.filter((s) => s.x > X0 - 3 && s.x < X0 + NX * G + 3);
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
  const t = p.time ?? 0.2,
    late = bedtime(t),
    eve = evening(t),
    want = late ? 'bed' : eve ? 'eve' : 'day';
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
      s = q.talked > 0 ? 0 : Math.min(1.7, d / dt);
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
      q.now = late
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
const HUSHED = ['Wait. Was the lion there a moment ago?', 'It only moves when your back is turned.'];
export function stepVillage(dt, p) {
  if (!HERE) return;
  const r = rumble;
  p.tale ??= STATUE;
  if (r.ridden && p.mount !== r) r.ridden = false; // washed away, or carried home
  if (words.length) {
    words[0].left -= dt;
    if (words[0].left <= 0 || gap(p, VILLAGE) > 30) words.shift();
  }
  for (const q of people) live(q, p, dt);
  r.shake = Math.max(0, r.shake - dt);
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
    arrive('cook');
    arrive('builder');
    p.events.push('marketcomes');
  }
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
  people.filter((q) => !q.inside && gap(p, q) < 2.2 && Math.abs(p.y - q.y) < 1.5).sort((a, b) => gap(p, a) - gap(p, b))[0] || null;
const TALK = {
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
  const gift = GIFTS[q.id];
  p.gifts ??= {};
  if (gift && p.gifts[q.id] !== p.days && add(p.pack, gift.kind, gift.n)) {
    p.gifts[q.id] = p.days;
    say(q.id, gift.text);
    p.events.push('gift:' + gift.kind);
    return;
  }
  const list = Array.isArray(TALK[q.id]) ? TALK[q.id] : TALK[q.id][p.tale] || TALK[q.id][MARKET];
  q.said = ((q.said ?? -1) + 1) % list.length;
  say(q.id, ...list[q.said]);
  p.events.push('talk');
}
// How the story stands, for the journal.
export const taleGoal = (n = 0) =>
  [
    ['Look at the stone lion', 'Castle Isle. It sits where the path comes into the red village.'],
    ['Catch the lion moving', 'Castle Isle. Turn your back on it, wait until you hear stone, then turn round.'],
    ['Play with Rumble', 'Castle Isle. The lion is awake, and he wants to be chased.'],
    ['Catch Rumble', 'Follow him over the roofs. Climb, jump and glide.'],
    ['Ride Rumble', 'Castle Isle. He can jump on to a roof in one bound.'],
    ['Show Gran that he moves', 'Castle Isle. He turns to stone when she looks. Talk to her: she gives good hints.'],
    ['Wait for the others', 'Castle Isle. Gran has written to them. Stay in the village for a minute.'],
    null, // the next part of the story is not written yet
  ][n] || null;
export { HUSHED };
