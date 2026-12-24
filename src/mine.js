// The mine: level under level of caves to dig through. Pure rules, no graphics.
// Each level is a grid of cells: open floor, or rock with something in it. Walls are smooth: "stuff" blends the cells.
import { rng, noise, clamp } from './world.js';
import { ITEMS, add, gain, held, force, wearOut, room } from './items.js';
import { SWING, STRIKE, gotStone } from './glow.js';
import { mendSlowly } from './health.js';
import { hurt } from './player.js';

export const N = 36,
  C = 1.5,
  WALL = 1.9,
  FULL = N * C;
export const OPEN = 0,
  ROCK = 1,
  EDGE = 9,
  ORES = { 2: 'coal', 3: 'copper', 4: 'iron', 5: 'crystal', 6: 'glow' };
// tough: how much digging it takes. needs: the least a pick must hit for.
export const TOUGH = { 1: 3, 2: 3, 3: 4, 4: 6, 5: 7, 6: 4 },
  NEEDS = { 4: 2, 5: 3 };
const hyp = Math.hypot,
  mid = (i) => (i + 0.5) * C;
// How common each thing is at a depth.
const share = (d) => [
  [2, 9],
  [3, 10],
  [4, d < 4 ? 0 : Math.min(9, d - 1)],
  [5, d < 7 ? 0 : Math.min(8, d - 5)],
  [6, d < 2 ? 1 : 3],
];

export function makeLevel(depth, seed) {
  for (let go = 0; ; go++) {
    const r = rng(seed * 7919 + depth * 104729 + go * 31),
      cell = new Uint8Array(N * N),
      at = (i, j) => (i < 0 || j < 0 || i >= N || j >= N ? 1 : cell[j * N + i]);
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) cell[j * N + i] = i < 2 || j < 2 || i > N - 3 || j > N - 3 || r() < 0.47 ? 1 : 0;
    for (let k = 0; k < 5; k++) {
      const next = cell.slice();
      for (let j = 1; j < N - 1; j++)
        for (let i = 1; i < N - 1; i++) {
          let s = 0;
          for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (a || b) s += at(i + a, j + b) ? 1 : 0;
          next[j * N + i] = i < 2 || j < 2 || i > N - 3 || j > N - 3 || s > 4 || (s === 4 && at(i, j)) ? 1 : 0;
        }
      cell.set(next);
    }
    // Keep the biggest cave. The others stay as hidden pockets to dig into.
    const seen = new Int16Array(N * N).fill(-1),
      flood = (s, mark) => {
        const list = [s];
        seen[s] = mark;
        for (let k = 0; k < list.length; k++)
          for (const d of [1, -1, N, -N]) {
            const n = list[k] + d;
            if (!cell[n] && seen[n] < 0) {
              seen[n] = mark;
              list.push(n);
            }
          }
        return list;
      };
    let best = [];
    for (let k = 0, m = 0; k < N * N; k++)
      if (!cell[k] && seen[k] < 0) {
        const l = flood(k, m++);
        if (l.length > best.length) best = l;
      }
    if (best.length < 210) continue;
    const far = (from) => {
      const dist = new Int16Array(N * N).fill(-1),
        list = [from];
      dist[from] = 0;
      for (let k = 0; k < list.length; k++)
        for (const d of [1, -1, N, -N]) {
          const n = list[k] + d;
          if (!cell[n] && dist[n] < 0) {
            dist[n] = dist[list[k]] + 1;
            list.push(n);
          }
        }
      return { last: list[list.length - 1], dist };
    };
    const clear = (k) => {
      for (const a of [-1, 0, 1])
        for (const b of [-1, 0, 1]) {
          const i = (k % N) + a,
            j = ((k / N) | 0) + b;
          if (i > 1 && j > 1 && i < N - 2 && j < N - 2) cell[j * N + i] = 0;
        }
    };
    const inner = (k) => {
        const i = k % N,
          j = (k / N) | 0;
        return i > 3 && j > 3 && i < N - 4 && j < N - 4;
      },
      some = best.filter(inner);
    if (!some.length) continue;
    const up = some[(r() * some.length) | 0],
      { dist } = far(up),
      down = some.reduce((a, k) => (dist[k] > dist[a] ? k : a), up);
    if (dist[down] < 16) continue;
    clear(up);
    clear(down);
    if (far(up).dist[down] < 15) continue; // clearing room round a ladder may open a short cut
    // Veins: little runs of the same thing, mostly where you can see them.
    const byFloor = (k) => [1, -1, N, -N].some((d) => !cell[k + d]),
      rock = [];
    for (let k = 0; k < N * N; k++) {
      const i = k % N,
        j = (k / N) | 0;
      if (cell[k] && i > 1 && j > 1 && i < N - 2 && j < N - 2) rock.push(k);
    }
    const shares = share(depth),
      total = shares.reduce((s, o) => s + o[1], 0),
      veins = 20 + Math.min(10, depth);
    for (let v = 0; v < veins; v++) {
      let roll = r() * total,
        kind = 2;
      for (const [k, w] of shares) {
        if (roll < w) {
          kind = k;
          break;
        }
        roll -= w;
      }
      let k = -1;
      for (let t = 0; t < 40; t++) {
        const c = rock[(r() * rock.length) | 0];
        if (cell[c] === 1 && (byFloor(c) || r() < 0.12)) {
          k = c;
          break;
        }
      }
      if (k < 0) continue;
      for (let n = kind === 6 ? 1 : (1 + r() * 3) | 0; n >= 0; n--) {
        if (cell[k] === 1 && rock.includes(k)) cell[k] = kind;
        k += [1, -1, N, -N][(r() * 4) | 0];
      }
    }
    // Something worth digging right beside the ladder you arrive by, so nobody has to go looking for the point of the place.
    {
      const near = rock
        .filter((k) => cell[k] && byFloor(k) && hyp((k % N) - (up % N), ((k / N) | 0) - ((up / N) | 0)) < 6)
        .sort((a, b) => hyp((a % N) - (up % N), ((a / N) | 0) - ((up / N) | 0)) - hyp((b % N) - (up % N), ((b / N) | 0) - ((up / N) | 0)));
      [3, 2, 3, 2].forEach((kind, n) => {
        const k = near[n * 2];
        if (k !== undefined) cell[k] = kind;
      });
    }
    for (let k = 0; k < N * N; k++) {
      const i = k % N,
        j = (k / N) | 0;
      if (i < 2 || j < 2 || i > N - 3 || j > N - 3) cell[k] = EDGE;
    }
    const spot = (k) => ({ x: mid(k % N), z: mid((k / N) | 0) });
    const L = { depth, seed, cell, hurt: new Float32Array(N * N), up: spot(up), down: spot(down), version: 0, shrooms: [], picked: 0 };
    for (let k = 0; k < 900 && L.shrooms.length < 14; k++) {
      const x = r() * FULL,
        z = r() * FULL,
        d = stuff(L, x, z);
      if (
        d > 0.08 &&
        d < 0.3 &&
        [L.up, L.down].every((s) => hyp(x - s.x, z - s.z) > 1.8) &&
        L.shrooms.every((s) => hyp(x - s.x, z - s.z) > 2.5)
      )
        L.shrooms.push({ x, z, gone: false });
    }
    // Dangers, on open floor and never by a ladder. Each has a warning: see stepDanger.
    const q = rng(seed * 31 + depth * 977),
      spots = (n, apart, taken) => {
        const out = [];
        for (let k = 0; k < 900 && out.length < n; k++) {
          const x = q() * FULL,
            z = q() * FULL;
          if (
            stuff(L, x, z) < 0.1 &&
            [L.up, L.down].every((s) => hyp(x - s.x, z - s.z) > 3) &&
            [...out, ...taken].every((s) => hyp(x - s.x, z - s.z) > apart)
          )
            out.push({ x, z, t: 0, turn: q() * 3 });
        }
        return out;
      };
    L.rocks = [];
    L.time = 0;
    L.planks = depth >= ROTTEN ? spots(7, 4, []) : [];
    L.vents = depth >= STEAM ? spots(6, 4, L.planks) : [];
    return L;
  }
}
export const cellAt = (L, x, z) => {
  const i = Math.floor(x / C),
    j = Math.floor(z / C);
  return i < 0 || j < 0 || i >= N || j >= N ? EDGE : L.cell[j * N + i];
};
// 0 in the open, 1 deep in rock. The wall face is at a half.
export function stuff(L, x, z) {
  const u = clamp(x / C - 0.5, 0, N - 1.001),
    v = clamp(z / C - 0.5, 0, N - 1.001),
    i = Math.floor(u),
    j = Math.floor(v),
    a = u - i,
    b = v - j,
    m = (p, q) => (L.cell[q * N + p] ? 1 : 0);
  return (
    (m(i, j) * (1 - a) + m(i + 1, j) * a) * (1 - b) +
    (m(i, j + 1) * (1 - a) + m(i + 1, j + 1) * a) * b +
    (noise(x * 1.1 + L.depth * 13, z * 1.1) - 0.5) * 0.16
  );
}
// How deep each danger starts.
export const FALLING = 8,
  ROTTEN = 11,
  STEAM = 16,
  WARN = 1,
  BEAT = 5;
// Rocks from the roof (a second of dust first), rotten planks (they creak, then give way) and steam (it hisses, on a steady beat). Returns 'fall' if he goes through the floor.
export function stepDanger(L, p, dt, r = Math.random) {
  L.time += dt;
  if (L.depth >= FALLING) {
    L.next = (L.next ?? 6 + r() * 6) - dt;
    if (L.next <= 0) {
      L.next = Math.max(5, 13 - L.depth * 0.25) + r() * 8;
      const x = p.x + p.vx * 0.6 + (r() - 0.5) * 1.2,
        z = p.z + p.vz * 0.6 + (r() - 0.5) * 1.2;
      if (stuff(L, x, z) < 0.35 && hyp(x - L.up.x, z - L.up.z) > 2) {
        L.rocks.push({ x, z, t: 0, turn: r() * 6 });
        p.events.push('rumble');
      }
    }
  }
  for (let i = L.rocks.length - 1; i >= 0; i--) {
    const o = L.rocks[i],
      was = o.t;
    o.t += dt;
    if (was < WARN && o.t >= WARN) {
      p.events.push('crash');
      if (hyp(o.x - p.x, o.z - p.z) < 0.8 && p.y < 1.3) hurt(p, 20);
    }
    if (o.t > 2.6) L.rocks.splice(i, 1);
    if (p.woke) return null;
  }
  for (const o of L.planks) {
    const on = hyp(o.x - p.x, o.z - p.z) < 0.6 && p.y < 0.1;
    if (on && o.t <= 0) p.events.push('creak');
    o.t = on ? o.t + dt : Math.max(0, o.t - dt * 2);
    if (o.t > 0.75) {
      o.t = 0;
      return 'fall';
    }
  }
  if (L.vents.length) {
    const beat = L.time % BEAT,
      was = (L.time - dt + BEAT) % BEAT;
    if (beat < was)
      for (const o of L.vents)
        if (hyp(o.x - p.x, o.z - p.z) < 9) {
          p.events.push('hiss');
          break;
        }
    if (beat > WARN && beat < WARN + 1.2 && !(p.hurt > 0))
      for (const o of L.vents)
        if (hyp(o.x - p.x, o.z - p.z) < 0.85 && p.y < 1.5) {
          if (!p.fireproof) hurt(p, 20);
          break;
        }
  }
  return null;
}
const NEAR = 0.32; // as close as his shoulders let him get
// Walking, running and hopping on a flat floor. Used in the mine and in the hut.
export function walk(p, input, dt) {
  const len = hyp(input.x, input.z),
    w = len > 0.05 ? { x: input.x / len, z: input.z / len, len: Math.min(1, len) } : { x: 0, z: 0, len: 0 };
  p.rest -= dt;
  p.calm += dt;
  p.hurt = Math.max(0, p.hurt - dt);
  p.buffer = Math.max(0, p.buffer - dt);
  if (input.jump) p.buffer = 0.15;
  const run = input.run && w.len > 0.3 && !p.tired,
    speed = (run ? 7 : 4.6) * (p.quick ?? 1) * w.len * (p.tired ? 0.6 : 1),
    grip = 1 - Math.exp(-(w.len ? 12 : 14) * dt);
  p.vx += (w.x * speed - p.vx) * grip;
  p.vz += (w.z * speed - p.vz) * grip;
  p.fast = run;
  if (run) {
    p.stamina -= 13 * (p.thrift ?? 1) * dt;
    p.rest = 0.5;
    if (p.stamina <= 0) {
      p.stamina = 0;
      p.tired = true;
    }
  } else if (p.rest <= 0) p.stamina = Math.min(100, p.stamina + 45 * dt);
  if (p.stamina >= 100) p.tired = false;
  if (p.mode === 'ground' && p.buffer > 0) {
    p.mode = 'air';
    p.vy = 7;
    p.buffer = 0;
    p.events.push('jump');
  }
  if (p.mode === 'air') {
    p.vy -= 24 * dt;
    p.y += p.vy * dt;
    if (p.y <= 0) {
      p.y = 0;
      p.vy = 0;
      p.mode = 'ground';
      p.events.push('land');
    }
  } else {
    p.mode = 'ground';
    p.y = 0;
    p.vy = 0;
  }
  p.n = [0, 1, 0];
  if (w.len) {
    const goal = Math.atan2(w.x, w.z);
    p.face += Math.atan2(Math.sin(goal - p.face), Math.cos(goal - p.face)) * (1 - Math.exp(-14 * dt));
  }
  mendSlowly(p, dt);
}
export function stepMine(L, p, input, dt) {
  walk(p, input, dt);
  let x = p.x + p.vx * dt,
    z = p.z + p.vz * dt;
  for (let k = 0; k < 8; k++) {
    const s = stuff(L, x, z) - NEAR;
    if (s <= 0) break;
    const e = 0.12,
      gx = (stuff(L, x + e, z) - stuff(L, x - e, z)) / (2 * e),
      gz = (stuff(L, x, z + e) - stuff(L, x, z - e)) / (2 * e),
      g = Math.max(0.25, hyp(gx, gz));
    const step = Math.min(0.2, s / g + 0.004);
    x -= (gx / g) * step;
    z -= (gz / g) * step;
    const into = (p.vx * gx + p.vz * gz) / g;
    if (into > 0) {
      p.vx -= (gx / g) * into;
      p.vz -= (gz / g) * into;
    }
  }
  if (stuff(L, x, z) > 0.46) {
    x = p.x;
    z = p.z;
    p.vx = p.vz = 0;
  }
  p.moved += hyp(x - p.x, z - p.z);
  p.x = x;
  p.z = z;
}
// The bit of rock he would hit: the closest one roughly in front. Returns its place in the grid, or -1.
export function facing(L, p, reach = 1.15) {
  let best = -1,
    least = 9;
  const I = Math.floor(p.x / C),
    J = Math.floor(p.z / C),
    s = Math.sin(p.face),
    c = Math.cos(p.face);
  for (let j = J - 2; j <= J + 2; j++)
    for (let i = I - 2; i <= I + 2; i++) {
      if (i < 0 || j < 0 || i >= N || j >= N || !L.cell[j * N + i]) continue;
      const nx = clamp(p.x, i * C, i * C + C),
        nz = clamp(p.z, j * C, j * C + C),
        d = hyp(nx - p.x, nz - p.z),
        mx = mid(i) - p.x,
        mz = mid(j) - p.z,
        m = hyp(mx, mz),
        dot = (mx * s + mz * c) / m;
      if (d > reach || dot < 0.5) continue;
      const cost = d + (1 - dot) * 2.2;
      if (cost < least) {
        least = cost;
        best = j * N + i;
      }
    }
  return best;
}
export function stepDig(L, p, input, dt) {
  p.swing ??= 9;
  const was = p.swing;
  p.swing += dt;
  if (input.hit && p.swing > SWING) {
    p.swing = 0;
    return;
  }
  if (!(was < STRIKE && p.swing >= STRIKE)) return;
  const k = facing(L, p);
  if (k < 0) {
    p.events.push('swish');
    return;
  }
  const kind = L.cell[k],
    power = force(held(p), 'pick'),
    x = mid(k % N),
    z = mid((k / N) | 0);
  p.chip = { x: (x + p.x) / 2, z: (z + p.z) / 2, kind };
  if (kind === EDGE) {
    p.events.push('clink', 'edge');
    return;
  }
  if (!power) {
    p.events.push('clink', 'needpick');
    return;
  }
  if (Math.ceil(power) < (NEEDS[kind] || 0)) {
    p.events.push('clink', kind === 4 ? 'needcopper' : 'neediron');
    return;
  }
  const gives = kind === ROCK ? 'stone' : ORES[kind];
  if (L.hurt[k] + power >= TOUGH[kind] && kind !== ROCK && gives !== 'glow' && !room(p.pack, gives)) {
    p.events.push('clink', 'full');
    return;
  } // never waste ore on a full backpack
  p.events.push('dig');
  L.hurt[k] += power;
  if (L.hurt[k] < TOUGH[kind]) return;
  L.cell[k] = OPEN;
  L.hurt[k] = 0;
  L.version++;
  wearOut(p);
  p.events.push('broke');
  if (gives === 'glow') gotStone(p);
  else if (kind !== ROCK || (k * 7 + L.seed) % 3 === 0) {
    if (add(p.pack, gives)) gain(p, gives, x, 0.4, z);
  }
}
export const shroom = (L, p) => L.shrooms.find((s) => !s.gone && hyp(s.x - p.x, s.z - p.z) < 1.35);
export function pickShroom(L, p, s) {
  if (!add(p.pack, 'mushroom')) {
    p.events.push('full');
    return;
  }
  s.gone = true;
  L.picked++;
  p.picked = 0;
  p.face = Math.atan2(s.x - p.x, s.z - p.z);
  gain(p, 'mushroom', s.x, 0.2, s.z);
}
// What is left to dig here, by kind.
export function tally(L) {
  const t = {};
  for (const c of L.cell) if (ORES[c]) t[ORES[c]] = (t[ORES[c]] || 0) + 1;
  return t;
}
// The ladder within reach: 'up', 'down' or null.
export const ladder = (L, p) => (hyp(L.down.x - p.x, L.down.z - p.z) < 1.5 ? 'down' : hyp(L.up.x - p.x, L.up.z - p.z) < 1.5 ? 'up' : null);
// Where to stand when you arrive by a ladder.
export function arrive(L, p, by) {
  const s = by === 'down' ? L.up : L.down;
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * 6.283 + 0.785,
      x = s.x + Math.sin(a) * 1,
      z = s.z + Math.cos(a) * 1;
    if (stuff(L, x, z) < 0.2) {
      Object.assign(p, { x, z, y: 0, vx: 0, vy: 0, vz: 0, mode: 'ground', face: a });
      return;
    }
  }
  Object.assign(p, { x: s.x, z: s.z, y: 0, vx: 0, vy: 0, vz: 0, mode: 'ground' });
}
