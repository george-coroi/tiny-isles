// Saving. Everything is kept in this browser, on this computer. Pure rules: the caller hands in the storage, so tests can too.
import { ID, ISLES } from './isles.js';
import { portSpot } from './port.js';
import { packWild, unpackWild } from './wild.js';
import { heartsOf, HEART } from './hearts.js';
import { trees, fruit } from './trees.js';
import { rocks, HITS } from './glow.js';
import { SITES, KEYS, DONE, CROPS } from './sites.js';
import { finds, loose, makePack, EXTRA, ITEMS, SLOTS, MORE, HOT, stackOf } from './items.js';
import { TASKS, TIPS } from './guide.js';
import { MOST_BAGS, material } from './bags.js';
import { STATIONS, SHELF, TOP, speedOf, yieldOf } from './base.js';
import { newRoom, settle, fits, WALLS, FLOORS } from './room.js';
import { RECIPES, LINE, timeOf } from './craft.js';
import { height, underRoof, waterAt, clamp, HALF, CAVE } from './world.js';

export const KEY = 'isles-save',
  SPARE = 'isles-save-old',
  VERSION = 1;
const num = (v, a, b, or) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : or),
  tidy = (v) => Math.round(v * 100) / 100,
  list = (v) => (Array.isArray(v) ? v : []);

export function pack(p, now = Date.now()) {
  const at = p.shelter ? p.shelter : p.mode === 'ground' && p.y > waterAt(p.x, p.z) - 0.3 ? p : p.safe,
    inside = !!p.shelter || (p.mode === 'ground' && at === p && underRoof(p.x, p.y, p.z)); // shelter: the cave, while he is down the mine. Never saved half-way up a cliff or out at sea
  const bag = (list) => list.map((o) => o && (o.wear === undefined ? [o.kind, o.n] : [o.kind, o.n, o.wear])),
    job = (j) => (j ? [j.make, j.n, tidy(j.left), j.done] : 0),
    rows = (all, key) => all.map((o, i) => (o[key] > 0 ? [i, Math.ceil(o[key])] : 0)).filter(Boolean);
  const here = {
    at: now,
    x: tidy(at.x),
    z: tidy(at.z),
    inside,
    built: p.built.map((b) => [b.kind, tidy(b.x), tidy(b.z), tidy(b.turn), job(b.job), b.store ? bag(b.store) : 0]),
    hearth: job(p.hearth.job),
    opened: p.opened,
    sites: p.sites,
    works: Object.fromEntries(Object.entries(p.works || {}).map(([k, v]) => [k, Math.ceil(v)])),
    room: p.room
      ? [
          p.room.wall,
          p.room.floor,
          p.room.things.map((b) => [
            b.kind,
            tidy(b.x),
            tidy(b.z),
            b.turn,
            job(b.job),
            b.store ? bag(b.store) : 0,
            b.level || 1,
            Math.ceil(b.work || 0),
          ]),
        ]
      : 0,
    beds: p.beds ? p.beds.map((b) => b && [b.kind, Math.ceil(b.left)]) : 0,
    gone: rows(finds, 'gone'),
    fruit: rows(fruit, 'gone'),
    trees: rows(trees, 'rest'),
    wild: packWild(),
    rocks: rocks.map((b) => (b.on ? 1 : 0)).join(''),
    loose: loose.map((o) => {
      const row = [o.kind, tidy(o.x), tidy(o.z)];
      if (underRoof(o.x, o.y + 0.3, o.z))
        row.push(o.wear ?? 0, 1); // lying in a cave
      else if (o.wear !== undefined) row.push(o.wear);
      return row;
    }),
  };
  return JSON.stringify({
    v: VERSION,
    isle: p.sailing || ID,
    port: p.port ? [tidy(p.port.x), tidy(p.port.z)] : 0, // moored at the floating port
    health: tidy(p.health),
    max: p.max,
    stones: p.stones,
    pack: bag(p.pack),
    off: bag(p.off),
    hand: p.hand,
    deepest: p.deepest,
    boat: p.boat,
    time: Math.round(p.time * 1e4) / 1e4,
    days: p.days,
    bank: p.bank,
    extra: p.extra,
    seen: Object.keys(p.seen),
    guide: p.guide,
    tips: p.tips,
    bags: p.bags.map((b) => [b.isle, tidy(b.x), tidy(b.z), b.depth, b.things]),
    perks: p.perks,
    best: p.best || {},
    tale: p.tale || 0,
    flow: p.flow || 0,
    secrets: p.secrets || [],
    letters: p.letters || 0,
    lastBottle: p.lastBottle ?? -1,
    gifts: p.gifts || {},
    heard: p.heard || 0,
    asked: p.asked || 0,
    buff: p.buff && [p.buff.kind, tidy(p.buff.left)],
    isles: { ...p.others, [ID]: here },
  });
}
// Puts a saved game back. Anything missing or odd is skipped, never trusted. Returns false, and changes nothing, if it is not a save at all.
export function unpack(text, p, now = Date.now()) {
  let s;
  try {
    s = JSON.parse(text);
  } catch {
    return false;
  }
  if (!s || typeof s !== 'object' || s.v !== VERSION) return false;
  const plain = (o) => o && typeof o === 'object' && !Array.isArray(o),
    old = !plain(s.isles),
    all = old ? {} : s.isles,
    h = old ? (ID === 'home' ? s : {}) : plain(all[ID]) ? all[ID] : {}; // saves from before there were other islands kept Home at the top
  p.others = {};
  p.port = portSpot(s.port);
  for (const k of Object.keys(ISLES)) if (k !== ID && plain(all[k])) p.others[k] = all[k];
  if (old && ID !== 'home') p.others.home = { ...s };
  const away = Math.max(0, (now - num(h.at, 0, 9e15, now)) / 1000),
    x = num(h.x, -HALF + 3, HALF - 3, null),
    z = num(h.z, -HALF + 3, HALF - 3, null); // things grow back, and dinner cooks, while you are away
  if (x !== null && z !== null && height(x, z) > waterAt(x, z) - 0.6) {
    const y = h.inside === true && underRoof(x, CAVE.floor, z) ? CAVE.floor : height(x, z);
    Object.assign(p, { x, z, y, vx: 0, vy: 0, vz: 0, mode: 'ground', safe: { x, z } });
  }
  unpackWild(h.wild, away);
  p.stones = Math.round(num(s.stones, 0, 9999, 0));
  const wear = (kind, v) => (ITEMS[kind].uses ? { wear: Math.round(num(v, 0, ITEMS[kind].uses, ITEMS[kind].uses)) } : {}),
    known = (k) => typeof k === 'string' && Object.hasOwn(ITEMS, k);
  const bag = (rows, size) => {
    const out = makePack(size);
    list(rows)
      .slice(0, size)
      .forEach((o, i) => {
        if (!Array.isArray(o) || !known(o[0])) return;
        const n = Math.round(num(o[1], 0, stackOf(o[0]), 0));
        if (n) out[i] = { kind: o[0], n, ...wear(o[0], o[2]) };
      });
    return out;
  };
  const job = (j, at, st = null) => {
    if (!Array.isArray(j) || !RECIPES.some((r) => r.time && r.at === at && r.make === j[0])) return null;
    const T = timeOf(j[0]),
      o = {
        make: j[0],
        n: Math.round(num(j[1], 0, LINE, 0)),
        left: num(j[2], 0, T, T) - away * (st ? speedOf(st) : 1),
        done: Math.round(num(j[3], 0, LINE * 2, 0)),
      };
    while (o.n && o.left <= 0) {
      o.n--;
      o.done += st ? yieldOf(st) : 1;
      o.left += T;
    }
    if (o.left <= 0) o.left = T;
    return o.n || o.done ? o : null;
  };
  p.pack = bag(s.pack, list(s.pack).length > SLOTS || list(s.pack).length === 20 ? MORE : SLOTS);
  p.off = bag(s.off, 1); // 20: a bigger backpack from before bags grew
  p.hand = Math.round(num(s.hand, 0, HOT - 1, 0));
  p.deepest = Math.round(num(s.deepest, 0, 9999, 0));
  p.boat = Math.round(num(s.boat, 0, 2, 0));
  {
    const k = Array.isArray(s.buff) && typeof s.buff[0] === 'string' ? s.buff[0] : '',
      e = known(k) ? ITEMS[k] : Object.hasOwn(EXTRA, k) ? EXTRA[k] : null;
    p.buff = e?.effect ? { kind: k, left: num(s.buff[1], 0, e.lasts * 2, 0) } : null;
  }
  p.time = num(s.time, 0, 0.9999, 0.04);
  p.days = Math.round(num(s.days, 0, 99999, 0));
  p.bank = Math.round(num(s.bank, 0, 10, p.stones % 5));
  p.extra = num(s.extra, 0, 40, 0);
  p.seen = {};
  for (const k of list(s.seen).slice(0, 300)) if (known(k) || (typeof k === 'string' && /^(at|reef):[a-z]{1,12}$/.test(k))) p.seen[k] = 1;
  p.guide = Math.round(num(s.guide, 0, TASKS.length, TASKS.length));
  p.tips = Array.isArray(s.tips)
    ? [...TIPS.map((t) => t.id), 'sail'].filter((k) => s.tips.includes(k)) // sail: how to steer the raft, told once
    : TIPS.map((t) => t.id).filter((k) => k !== 'journal' && k !== 'dive' && k !== 'map'); // a save from before the guide knows its way about
  p.bags = [];
  for (const b of list(s.bags).slice(0, MOST_BAGS))
    if (Array.isArray(b) && typeof b[0] === 'string' && Object.hasOwn(ISLES, b[0]) && plain(b[4])) {
      const things = {};
      for (const [k, n] of Object.entries(b[4]))
        if (known(k) && material(k)) {
          const v = Math.round(num(n, 0, 999, 0));
          if (v) things[k] = v;
        }
      if (Object.keys(things).length)
        p.bags.push({
          isle: b[0],
          x: num(b[1], -HALF + 3, HALF - 3, 0),
          z: num(b[2], -HALF + 3, HALF - 3, 0),
          depth: Math.round(num(b[3], 0, 9999, 0)),
          things,
        });
    }
  p.perks = list(s.perks).filter((k, i, a) => (KEYS.includes(k) || k === 'kitchen') && a.indexOf(k) === i);
  p.best = {};
  if (plain(s.best))
    for (const [k, v] of Object.entries(s.best).slice(0, 60))
      if (/^[a-z]{1,12}$/.test(k) && num(v, 1, 600, 0)) p.best[k] = num(v, 1, 600, 0);
  p.tale = Math.round(num(s.tale, 0, 15, 0)); // the stone lion's story
  p.heard = Math.round(num(s.heard, 0, 7, 0));
  p.asked = s.asked === 1 ? 1 : 0;
  p.flow = Math.round(num(s.flow, 0, 255, 0)); // Blossom Isle's gates, one bit each
  p.secrets = list(s.secrets).filter(
    (k, i, a) => typeof k === 'string' && /^[a-z]{1,12}:[a-z]{1,12}$/.test(k) && a.indexOf(k) === i && i < 99,
  );
  p.letters = Math.round(num(s.letters, 0, 9999, 0));
  p.lastBottle = Math.round(num(s.lastBottle, -1, 99999, -1));
  p.gifts = {};
  if (plain(s.gifts)) for (const k of ['cook', 'builder']) if (Number.isInteger(s.gifts[k])) p.gifts[k] = s.gifts[k];
  p.sites = {};
  if (plain(h.sites)) for (const q of SITES) p.sites[q.key] = Math.round(num(h.sites[q.key], 0, DONE, 0));
  p.max = heartsOf(p) * HEART;
  p.health = num(s.health, 20, p.max, p.max);
  p.works = {};
  if (plain(h.works))
    for (const q of SITES) {
      const w = num(h.works[q.key], 0, 600, 0);
      if (w && p.sites[q.key] < DONE) p.works[q.key] = Math.max(0.01, w - away);
    }
  p.room = null;
  if (p.sites.hut === DONE) {
    p.room = newRoom(bag(h.larder, SLOTS));
    if (Array.isArray(h.room)) {
      const [wall, floor, things] = h.room,
        r = p.room;
      r.wall = Math.round(num(wall, 0, WALLS.length - 1, 0));
      r.floor = Math.round(num(floor, 0, FLOORS.length - 1, 0));
      r.things = [];
      for (const b of list(things).slice(0, 80))
        if (Array.isArray(b) && known(b[0]) && ITEMS[b[0]].place) {
          const o = { kind: b[0], x: num(b[1], 0, 99, -1), z: num(b[2], 0, 99, -1), turn: Math.round(num(b[3], 0, 3, 0)) };
          if (STATIONS[o.kind]) {
            o.level = Math.round(num(b[6], 1, TOP, 1));
            const w = num(b[7], 0, 600, 0);
            if (w && o.level < TOP) o.work = Math.max(0.01, w - away); // finished on the first tick, so he is told
          }
          if (o.kind === 'furnace') o.job = job(b[4], 'furnace', o);
          if (o.kind === 'stove') o.job = job(b[4], 'fire', o);
          if (o.kind === 'chest') o.store = bag(b[5], SLOTS);
          if (o.kind === 'stash') o.store = bag(b[5], SHELF * o.level);
          if (o.kind === 'stash' && r.things.some((t) => t.kind === 'stash')) continue;
          if (fits(r, o.kind, o.x, o.z, o.turn)) r.things.push(o);
        }
      settle(r);
    }
  } // before v12 the hut only had a chest, kept as larder
  p.beds =
    p.sites.garden === DONE
      ? Array.from({ length: 6 }, (_, i) => {
          const b = list(h.beds)[i];
          return Array.isArray(b) && Object.hasOwn(CROPS, b[0])
            ? { kind: b[0], left: Math.max(0, num(b[1], 0, CROPS[b[0]].secs, 0) - away) }
            : null;
        })
      : null;
  p.hearth = { job: job(h.hearth, 'fire') };
  p.opened = list(h.opened).filter((k) => Number.isInteger(k) && k >= 0 && k < 20);
  p.built = [];
  for (const b of list(h.built).slice(0, 60))
    if (Array.isArray(b) && known(b[0]) && ITEMS[b[0]].place && !ITEMS[b[0]].home) {
      const X = num(b[1], -HALF, HALF, null),
        Z = num(b[2], -HALF, HALF, null);
      if (X !== null && Z !== null && p.built.every((q) => Math.hypot(q.x - X, q.z - Z) > 0.5)) {
        const o = { kind: b[0], x: X, z: Z, y: height(X, Z), turn: num(b[3], -99, 99, 0) };
        if (b[0] === 'furnace') o.job = job(b[4], 'furnace');
        if (b[0] === 'chest') o.store = bag(b[5], SLOTS);
        p.built.push(o);
      }
    }
  const left = (rows, all, set) => {
    for (const o of all) set(o, 0);
    for (const row of list(rows))
      if (Array.isArray(row) && Number.isInteger(row[0]) && all[row[0]]) set(all[row[0]], Math.max(0, num(row[1], 0, 3600, 0) - away));
  };
  left(h.gone, finds, (o, v) => {
    o.gone = v;
  });
  left(h.trees, trees, (o, v) => {
    o.rest = v;
  });
  left(h.fruit, fruit, (o, v) => {
    o.gone = v;
  });
  p.eaten.length = 0;
  p.eaten.push(...fruit.filter((f) => f.gone > 0).sort((a, b) => a.gone - b.gone));
  if (typeof h.rocks === 'string' && h.rocks.length === rocks.length)
    rocks.forEach((b, i) => {
      b.on = h.rocks[i] === '1';
      b.hits = HITS;
      b.fall = 0;
      b.hurt = 9;
    });
  loose.length = 0;
  for (const o of list(h.loose).slice(0, 40))
    if (Array.isArray(o) && known(o[0])) {
      const X = num(o[1], -HALF, HALF, null),
        Z = num(o[2], -HALF, HALF, null);
      if (X !== null && Z !== null)
        loose.push({
          kind: o[0],
          x: X,
          z: Z,
          y: o[4] === 1 && underRoof(X, CAVE.floor, Z) ? CAVE.floor + 0.02 : height(X, Z),
          vx: 0,
          vy: 0,
          vz: 0,
          age: 9,
          still: true,
          turn: X * 7,
          ...wear(o[0], o[3]),
        });
    }
  return true;
}
// Which island a save was left on, for the page to load the right one. Anything odd means Home.
export function isleOf(text) {
  try {
    const k = JSON.parse(text)?.isle;
    return Object.hasOwn(ISLES, k) ? k : 'home';
  } catch {
    return 'home';
  }
}
// Never throws: a browser may refuse storage, or be full.
export const store = (box, p) => {
  try {
    box.setItem(KEY, pack(p));
    return true;
  } catch {
    return false;
  }
};
// ---- Spare copies, made as he plays: the last three (ten minutes or more apart), and the last one of each of the three days before. ----
export const SPARES = 'isles-backups',
  APART = 600000;
export function backups(box) {
  try {
    const l = JSON.parse(box.getItem(SPARES));
    return Array.isArray(l) ? l.filter((o) => o && Number.isFinite(o.at) && typeof o.text === 'string') : [];
  } catch {
    return [];
  }
}
const dayOf = (at) => new Date(at).toDateString();
export function thin(list) {
  const out = list.slice(0, 3),
    days = new Set(out.map((o) => dayOf(o.at)));
  for (const o of list.slice(3))
    if (!days.has(dayOf(o.at)) && out.length < 6) {
      days.add(dayOf(o.at));
      out.push(o);
    }
  return out;
}
export function backUp(box, text, now = Date.now()) {
  const list = backups(box);
  if (list[0] && (now - list[0].at < APART || list[0].text === text)) return false;
  let next = thin([{ at: now, text }, ...list]);
  // If there is no room for them all, fewer is better than none.
  for (; next.length; next = next.slice(0, -1))
    try {
      box.setItem(SPARES, JSON.stringify(next));
      return true;
    } catch {}
  return false;
}
export function restore(box, p) {
  let text = null;
  try {
    text = box.getItem(KEY);
  } catch {
    return 'none';
  }
  if (!text) return 'none';
  if (unpack(text, p)) return 'back';
  try {
    box.setItem(SPARE, text);
  } catch {}
  for (const o of backups(box)) if (unpack(o.text, p)) return 'spare';
  return 'broken'; // a save we cannot read is put aside, not thrown away
}
export function forget(box) {
  try {
    const t = box.getItem(KEY);
    if (t) box.setItem(SPARE, t);
    box.removeItem(KEY);
    return true;
  } catch {
    return false;
  }
}
