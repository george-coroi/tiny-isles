// The living part of Pine Isle. Lichen turns rock into soil, reindeer follow the lichen, wolves move the reindeer on. Nothing here is ever killed. Pure rules, no graphics.
import { COLD } from './isles.js';
import { rng, height, slope, pathDist, clamp, ICE, TUNDRA, tundra, solids, boulders, SPAWN, caveS } from './world.js';
import { trees } from './trees.js';
import { rocks } from './glow.js';
import { DAY } from './sky.js';
import { add, take, count, spend, gain } from './items.js';

// How far into a boulder this is: 0 outside.
const inRock = (x, z) => {
  let deep = 0;
  for (const b of boulders) {
    const dx = b.x - x,
      dz = b.z - z,
      r = b.r + 0.35;
    if (dx < r && dx > -r && dz < r && dz > -r) deep = Math.max(deep, r - Math.sqrt(dx * dx + dz * dz));
  }
  return deep;
};
const hyp = Math.hypot,
  TAU = Math.PI * 2;
export const DEN = { x: -44, z: -4 }, // where the wolves sleep
  EDGE = { x: -30, z: -14 }, // the way off into the hills
  FEWEST = 5,
  MOST_DEER = 16,
  BUSH = 0.7, // this much soil and berries grow
  OLD = 3; // days before a bush dies back
// patches: { x, z, l: lichen, s: soil, a: age of the bush in days, b: days until there are berries again }
export const wild = {
  patches: [],
  deer: [],
  herds: [{ goal: 0, t: 0 }],
  wolves: [],
  pack: { mode: 'rest', t: DAY * 0.9 },
  wool: [],
  season: 0,
  calm: 1,
  shed: 0,
  slow: 0,
  helped: 0,
  food: 0.5,
};

// Where each wolf sleeps: round the den, on open ground.
const beds = [0, 1, 2].map((k) => {
  for (let n = 0; n < 60; n++) {
    const a = k * 2.1 + n * 0.35,
      d = 1.3 + n * 0.05,
      x = DEN.x + Math.cos(a) * d,
      z = DEN.z + Math.sin(a) * d;
    if (!inRock(x, z) && trees.every((t) => hyp(t.x - x, t.z - z) > t.r + 0.8)) return { x, z };
  }
  return DEN;
});
const bed = (k) => beds[k];
const firm = (x, z) => height(x, z) > 0.7;
function lay() {
  const r = rng(606);
  for (let k = 0; k < 6000 && wild.patches.length < 60; k++) {
    const a = r() * TAU,
      d = Math.sqrt(r()) * (TUNDRA.r + 6),
      x = TUNDRA.x + Math.cos(a) * d,
      z = TUNDRA.z + Math.sin(a) * d;
    if (tundra(x, z) < 0.25 || !firm(x, z) || slope(x, z) > 0.4 || pathDist(x, z) < 1.3 || hyp(x - ICE.x, z - ICE.z) < ICE.r + 1.5)
      continue;
    if ([...solids, ...boulders].some((b) => hyp(b.x - x, b.z - z) < b.r + 1) || trees.some((t) => hyp(t.x - x, t.z - z) < t.r + 0.9))
      continue;
    if (rocks.some((b) => hyp(b.x - x, b.z - z) < 2.6) || wild.patches.some((q) => hyp(q.x - x, q.z - z) < 3.7)) continue;
    const s = r() < 0.3 ? 0.7 + r() * 0.3 : r() * 0.6;
    wild.patches.push({ x, z, l: 0.1 + r() * 0.75, s, a: s >= 1 ? r() * OLD : 0, b: 0 });
  }
  settle(Array.from({ length: 11 }, (_, k) => ({ age: k < 2 ? 0.3 + k * 0.4 : 9, trust: 0 })));
  wild.wolves = [0, 1, 2].map((k) => ({ x: bed(k).x, z: bed(k).z, face: k * 2, v: 0 }));
}
// Puts a herd down round the thickest lichen. herd: [{ age, trust }]
function settle(herd) {
  const best = thickest();
  wild.herds = [{ goal: best, t: 60 }];
  const q = wild.patches[best] || TUNDRA;
  wild.deer = herd.map(({ age, trust }, k) => {
    const a = k * 2.4,
      d = 1.6 + Math.sqrt(k) * 1.1;
    let x = q.x + Math.cos(a) * d,
      z = q.z + Math.sin(a) * d;
    if (!firm(x, z) || inRock(x, z)) [x, z] = [q.x, q.z];
    return {
      x,
      z,
      face: a,
      v: 0,
      herd: 0,
      age,
      trust,
      seat: a,
      phase: k * 1.7,
      eating: false,
      leave: 0,
    };
  });
}
const thickest = () => wild.patches.reduce((b, q, i, all) => (q.l > all[b].l ? i : b), 0);
export const isCalf = (d) => d.age < 2;

// Everything that grows. d: days.
function growth(d) {
  const P = wild.patches;
  let sum = 0;
  for (const q of P) {
    let near = 0;
    for (const o of P) if (o !== q && o.l > 0.5 && Math.abs(o.x - q.x) < 9 && hyp(o.x - q.x, o.z - q.z) < 9) near++;
    const room = 1 - clamp((q.s - BUSH) / 0.3, 0, 1) * 0.85; // a bush shades the lichen out
    q.l = clamp(q.l + (1.5 * q.l * (room - q.l) + 0.05 * Math.min(3, near) * Math.max(0, room - q.l)) * d, 0, 1);
    if (q.a > 0 || q.s >= 1) {
      q.a += d;
      if (q.a > OLD) Object.assign(q, { s: 0.08, a: 0, l: 0.06, b: 0 }); // the old bush falls, and it all begins again
    } else q.s = clamp(q.s + 0.24 * q.l * d, 0, 1);
    if (q.b > 0) q.b = Math.max(0, q.b - d);
    sum += q.l;
  }
  wild.food = P.length ? sum / P.length : 0;
}
const EATS = 0.75, // of a patch, a day, each
  ROOTS = 0.1; // they cannot reach the last of it, so it always grows back
const dung = (q, d) => {
  if (!q.a) q.s = Math.min(1, q.s + 0.05 * d);
};
// Twice a day: a hard winter sends one off into the hills, a good one brings a newcomer or a calf.
const swing = (n) => (wild.food < 0.24 && n > FEWEST ? 'leave' : wild.food > 0.36 && n < MOST_DEER ? (n < 9 ? 'arrive' : 'calf') : null);
function season(d) {
  if ((wild.season += d) < 0.5) return null;
  wild.season = 0;
  const n = wild.deer.filter((q) => !q.leave).length;
  return swing(n);
}

// One careful step: never into the sea, up a cliff or through a tree.
function go(o, vx, vz, dt) {
  const y = height(o.x, o.z),
    stuck = inRock(o.x, o.z); // on one already: only outwards
  for (const turn of [0, 0.7, -0.7, 1.5, -1.5, 2.3, -2.3]) {
    const c = Math.cos(turn),
      s = Math.sin(turn),
      x = o.x + (vx * c - vz * s) * dt,
      z = o.z + (vx * s + vz * c) * dt,
      ax = x + (vx * c - vz * s) * 0.12,
      az = z + (vx * s + vz * c) * 0.12,
      h = height(ax, az);
    if (
      (h < 0.75 && h <= y) || // never down into the sea, but always out of it
      inRock(x, z) > stuck ||
      Math.abs(h - y) > 0.9 ||
      solids.some((b) => hyp(b.x - x, b.z - z) < b.r + 0.5) ||
      rocks.some((b) => b.on && hyp(b.x - x, b.z - z) < 1.1) ||
      trees.some((t) => Math.abs(t.x - x) < 1 && Math.abs(t.z - z) < 1 && hyp(t.x - x, t.z - z) < t.r + 0.45)
    )
      continue;
    o.x = x;
    o.z = z;
    const want = Math.atan2(vx * c - vz * s, vx * s + vz * c);
    o.face += Math.atan2(Math.sin(want - o.face), Math.cos(want - o.face)) * Math.min(1, dt * 6);
    return true;
  }
  return false;
}

export function stepWild(dt, p, night, r = Math.random) {
  if (!COLD || !wild.patches.length) return;
  const { deer, herds, wolves, pack, patches } = wild,
    d = dt / DAY,
    say = (e) => p.events.push(e);
  if ((wild.slow += dt) > 1) {
    growth(wild.slow / DAY);
    wild.slow = 0;
  }
  wild.calm += d;
  const change = season(d);
  if (change === 'leave') {
    const q = deer.filter((o) => !isCalf(o) && !o.leave && !o.ridden).sort((a, b) => a.trust - b.trust)[0];
    if (q) q.leave = 0.01;
  } else if (change) {
    const mother = deer.find((o) => !isCalf(o) && !o.leave),
      at = change === 'calf' && mother ? mother : EDGE;
    deer.push({
      x: at.x + 0.6,
      z: at.z + 0.4,
      face: 0,
      v: 0,
      herd: mother?.herd || 0,
      age: change === 'calf' ? 0 : 9,
      trust: 0,
      seat: r() * TAU,
      phase: r() * 9,
      eating: false,
      leave: 0,
    });
    say(change === 'calf' ? 'newcalf' : 'newdeer');
  }

  // Where each herd is, and where it is going.
  const mid = herds.map((_, h) => {
    const own = deer.filter((o) => o.herd === h && !o.leave);
    return own.length
      ? { x: own.reduce((s, o) => s + o.x, 0) / own.length, z: own.reduce((s, o) => s + o.z, 0) / own.length, n: own.length }
      : null;
  });
  const hunting = pack.mode === 'chase' || pack.mode === 'stalk';
  herds.forEach((h, i) => {
    h.t -= dt;
    const m = mid[i];
    if (!m) return;
    if (h.t > 0 && patches[h.goal]?.l > 0.13) return;
    let best = h.goal,
      top = -9;
    patches.forEach((q, k) => {
      const other = herds.some((o, j) => j !== i && mid[j] && hyp(patches[o.goal].x - q.x, patches[o.goal].z - q.z) < 12),
        score =
          q.l -
          hyp(q.x - m.x, q.z - m.z) * 0.011 -
          (other && wild.apart < DAY * 0.4 ? 0.45 : 0) -
          wolves.reduce((s, w) => s + (hunting && hyp(w.x - q.x, w.z - q.z) < 16 ? 0.4 : 0), 0);
      if (score > top) {
        top = score;
        best = k;
      }
    });
    h.goal = best;
    h.t = 70 + r() * 50;
  });
  wild.apart = herds.length > 1 ? (wild.apart || 0) + dt : 0; // after most of a day they look for each other again
  if (herds.length > 1) {
    if (!mid[0] || !mid[1] || hyp(mid[0].x - mid[1].x, mid[0].z - mid[1].z) < 9) wild.meet = (wild.meet || 0) + dt;
    else wild.meet = 0;
    if (wild.meet > 25) {
      for (const o of deer) o.herd = 0;
      wild.herds = [mid[0] ? herds[0] : herds[1]];
      wild.meet = 0;
    }
  }

  const walking = hyp(p.vx, p.vz),
    carrying = p.handKind === 'lichen';
  let content = 0;
  for (let i = deer.length - 1; i >= 0; i--) {
    if (deer[i].ridden) continue; // he decides where that one goes
    const o = deer[i],
      q = patches[herds[Math.min(o.herd, herds.length - 1)].goal],
      small = isCalf(o);
    o.age += d;
    let fx = 0,
      fz = 0;
    for (const w of wolves) {
      const x = o.x - w.x,
        z = o.z - w.z,
        e = hyp(x, z);
      if (e < (hunting ? 12 : 4) && e > 0.01) {
        fx += x / e;
        fz += z / e;
      }
    }
    const px = o.x - p.x,
      pz = o.z - p.z,
      pd = hyp(px, pz) || 1;
    if (o.trust < 2 && !carrying && pd < (walking > 5.5 ? 6 : walking > 1 ? 2.2 : 1)) {
      fx += px / pd;
      fz += pz / pd;
    }
    let vx, vz, pace;
    o.eating = false;
    if (o.leave) {
      o.leave += dt;
      vx = EDGE.x - o.x;
      vz = EDGE.z - o.z;
      pace = 1.7;
      if (hyp(vx, vz) < 3 || o.leave > 60) {
        deer.splice(i, 1);
        say('leftdeer');
        continue;
      }
    } else if (fx || fz) {
      vx = fx;
      vz = fz;
      pace = hunting ? 6.6 : 3.4;
    } else {
      const follow = carrying && (o.trust >= 2 || pd < 5) && pd < 14,
        seat = 1.6 + (o.seat % 1) * 3.2,
        gx = follow ? p.x + (px / pd) * 1.7 : q.x + Math.cos(o.seat) * seat,
        gz = follow ? p.z + (pz / pd) * 1.7 : q.z + Math.sin(o.seat) * seat;
      vx = gx - o.x;
      vz = gz - o.z;
      const far = hyp(vx, vz);
      pace = follow ? (far > 0.5 ? clamp(far * 1.8, 1, 7) : 0) : far > 9 ? 2.4 : far > 0.5 ? 1 : 0; // friends keep up, even when he runs
      // Calves chase about while the others eat.
      if (small && !follow && wild.calm > 0.1) {
        o.romp = (o.romp ?? 5) - dt;
        if (o.romp < 0) {
          const a = o.romp * 1.9 + o.phase;
          [vx, vz, pace] = [Math.cos(a) * 2 + vx * 0.25, Math.sin(a) * 2 + vz * 0.25, 4.2];
          if (o.romp < -4) o.romp = 8 + r() * 14;
        }
      }
      if (far < 1.6 && !follow && !(o.romp < 0)) {
        o.eating = q.l > ROOTS;
        if (o.eating) q.l = Math.max(ROOTS, q.l - (small ? 0.4 : 1) * EATS * d);
        dung(q, d);
        if (r() < dt * 0.07) o.seat = r() * TAU; // shuffles round the patch
      }
      // Company: not on top of one another.
      for (const n of deer) {
        const x = o.x - n.x,
          z = o.z - n.z,
          e = hyp(x, z);
        if (n !== o && e < 1.75 && e > 0.01) {
          vx += (x / e) * (1.85 - e) * 2;
          vz += (z / e) * (1.85 - e) * 2;
          pace = Math.max(pace, 0.6);
        }
      }
    }
    // Stuck behind something: walk off sideways for a while, then try again. Out of sight, it just catches up.
    if (!o.leave && !fx && !fz && !carrying && pace > 0.5 && (o.check = (o.check || 0) + dt) > 5) {
      const still = o.was && hyp(q.x - o.x, q.z - o.z) > 8;
      if (still && hyp(o.x - o.was.x, o.z - o.was.z) < 1.5) [o.dodge, o.side] = [3 + r() * 6, r() < 0.5 ? -1 : 1];
      o.tries = still ? (o.tries || 0) + 1 : 0;
      if (o.tries > 12 && hyp(o.x - p.x, o.z - p.z) > 30 && hyp(q.x - p.x, q.z - p.z) > 30) [o.x, o.z, o.tries] = [q.x, q.z, 0];
      o.was = { x: o.x, z: o.z };
      o.check = 0;
    }
    if (o.dodge > 0 && !fx && !fz) {
      o.dodge -= dt;
      [vx, vz, pace] = [-vz * o.side, vx * o.side, 2.4];
    }
    const l = hyp(vx, vz) || 1;
    o.v += (pace - o.v) * Math.min(1, dt * 3);
    if (o.v > 0.05 && !go(o, (vx / l) * o.v, (vz / l) * o.v, dt)) o.v = 0;
    const near = deer.filter((n) => n !== o && hyp(n.x - o.x, n.z - o.z) < 9).length;
    o.happy = !o.leave && !hunting && wild.calm > 0.25 && q.l > 0.12 && near >= 3;
    if (o.happy) content += o.trust >= 2 ? 2 : 1;
  }
  // Happy reindeer drop wool.
  wild.shed += (content * dt) / 1500;
  if (wild.shed > 1) {
    wild.shed = 0;
    const o = deer.filter((q) => q.happy)[Math.floor(r() * deer.filter((q) => q.happy).length)];
    if (o && wild.wool.length < 8) wild.wool.push({ x: o.x, z: o.z });
  }

  // The wolves: rest, stalk, chase, go home. They never catch anything.
  pack.t -= dt;
  const herd = mid.filter(Boolean).sort((a, b) => b.n - a.n)[0],
    lead = wolves[0];
  if (pack.mode === 'rest' && pack.t < 0 && night > 0.3 && herd) {
    Object.assign(pack, { mode: 'stalk', t: 70 });
    say('howl');
  }
  if (pack.mode === 'stalk' && herd && hyp(lead.x - herd.x, lead.z - herd.z) < 11) {
    Object.assign(pack, { mode: 'chase', t: 13 });
    wild.calm = 0;
    say('chased');
  }
  if (hunting && p.torch && wolves.some((w) => hyp(w.x - p.x, w.z - p.z) < 8)) {
    Object.assign(pack, { mode: 'home', t: 80 });
    wild.helped++;
    for (const o of deer) if (hyp(o.x - p.x, o.z - p.z) < 26) o.trust++;
    say('scared');
  } else if (hunting && pack.t < 0) {
    if (pack.mode === 'chase' && herds.length < 2 && deer.length >= 8) {
      // the herd has come apart
      wild.herds.push({ goal: herds[0].goal, t: 0 });
      const turn = lead.face;
      for (const o of deer) o.herd = (o.x - herd.x) * Math.cos(turn) - (o.z - herd.z) * Math.sin(turn) > 0 ? 1 : 0;
      herds[0].t = 0;
      wild.meet = 0;
    }
    Object.assign(pack, { mode: 'home', t: 80 });
  }
  let back = 0;
  wolves.forEach((w, k) => {
    let gx = bed(k).x,
      gz = bed(k).z,
      pace = 2.8;
    if ((pack.mode === 'stalk' || pack.mode === 'chase') && herd) {
      const prey =
        pack.mode === 'chase' ? deer.reduce((b, o) => (hyp(o.x - w.x, o.z - w.z) < hyp(b.x - w.x, b.z - w.z) ? o : b), deer[0]) : herd;
      const away = hyp(prey.x - w.x, prey.z - w.z),
        behind = pack.mode === 'chase' ? 0 : 1.5;
      gx = prey.x + Math.cos(k * 2.1) * behind;
      gz = prey.z + Math.sin(k * 2.1) * behind;
      pace = pack.mode === 'chase' ? (away < 2.4 ? 0 : away < 4 ? 4 : 5.8) : 2.6; // never close enough to catch one
      if (away < 2.4) w.v = Math.min(w.v, 0.5);
    }
    const x = gx - w.x,
      z = gz - w.z,
      l = hyp(x, z);
    if (pack.mode === 'home' && l < 2) back++;
    if (l < 0.5) pace = 0;
    w.v += (pace - w.v) * Math.min(1, dt * 3);
    if (w.v > 0.05 && l > 0.01 && !go(w, (x / l) * w.v, (z / l) * w.v, dt)) w.v = 0;
  });
  if (pack.mode === 'home' && (back === 3 || pack.t < 0)) {
    if (hyp(p.x - lead.x, p.z - lead.z) > 24 || back === 3) {
      if (back < 3) wolves.forEach((w, k) => Object.assign(w, { x: bed(k).x, z: bed(k).z, v: 0 }));
      Object.assign(pack, { mode: 'rest', t: DAY * (1.5 + r() * 0.8) });
    }
  }
}

// ---- What he can do ----
export const patchNear = (p, reach = 1.7) =>
  wild.patches.reduce((b, q) => (hyp(q.x - p.x, q.z - p.z) < Math.min(reach, b ? hyp(b.x - p.x, b.z - p.z) : 99) ? q : b), null);
export const bare_ = (q) => q.l < 0.12 && q.s < BUSH;
export const thick = (q) => q.l > 0.5;
export const berries = (q) => q.s >= BUSH && q.b <= 0;
export function plantLichen(p, q) {
  if (!bare_(q) || !spend(p.pack, 'lichen', 1)) return false;
  q.l = 0.3;
  wild.helped++;
  p.events.push('planted');
  return true;
}
export function gather(p, q) {
  const kind = berries(q) ? 'berry' : thick(q) ? 'lichen' : null,
    n = kind && add(p.pack, kind, kind === 'berry' ? 3 : 2);
  if (!kind) return false;
  if (!n) {
    p.events.push('full');
    return false;
  }
  if (kind === 'berry') q.b = 0.8;
  else q.l -= 0.3;
  for (let k = 0; k < n; k++) gain(p, kind, q.x, height(q.x, q.z) + 0.3, q.z);
  return true;
}
export const deerNear = (p, reach = 2.3) =>
  wild.deer.reduce((b, o) => (hyp(o.x - p.x, o.z - p.z) < Math.min(reach, b ? hyp(b.x - p.x, b.z - p.z) : 99) ? o : b), null);
export function feed(p, o) {
  if (!spend(p.pack, 'lichen', 1)) return false;
  o.trust++;
  wild.helped++;
  p.events.push(o.trust === 2 ? 'befriended' : 'fed');
  return true;
}
// A grown reindeer that trusts him, near enough to climb on.
export const steed = (p) => {
  const o = deerNear({ ...p, x: p.x, z: p.z }, 2);
  return o && o.trust >= 2 && !isCalf(o) && !o.leave ? o : null;
};
export const woolNear = (p) => wild.wool.find((w) => hyp(w.x - p.x, w.z - p.z) < 1.5) || null;
export function pickWool(p, w) {
  if (!add(p.pack, 'wool', 1)) {
    p.events.push('full');
    return false;
  }
  wild.wool.splice(wild.wool.indexOf(w), 1);
  gain(p, 'wool', w.x, height(w.x, w.z) + 0.2, w.z);
  return true;
}
export const summary = () => ({
  deer: wild.deer.length,
  calves: wild.deer.filter(isCalf).length,
  herds: wild.herds.length,
  food: Math.round(wild.food * 100),
  bushes: wild.patches.filter((q) => q.s >= BUSH).length,
  bare: wild.patches.filter(bare_).length,
  wolves: wild.pack.mode,
  friends: wild.deer.filter((o) => o.trust >= 2).length,
  helped: wild.helped,
});

// ---- Time passing while he is away, and saving ----
export function drift(days) {
  days = clamp(days, 0, 3); // however long he is gone, he comes back to an island that is still busy
  if (days < 0.02) return;
  const herd = wild.deer.map(({ age, trust }) => ({ age, trust }));
  for (let t = 0; t < days; t += 0.05) {
    growth(0.05);
    let left = herd.length * EATS * 0.6 * 0.05; // they do not graze every minute of the day
    for (const o of herd) o.age += 0.05;
    for (const q of [...wild.patches].sort((a, b) => b.l - a.l)) {
      const bite = Math.min(left, Math.max(0, q.l - ROOTS), 0.3);
      q.l -= bite;
      dung(q, 0.05);
      if ((left -= bite) <= 0) break;
    }
    const change = seasonOf(herd.length, 0.05);
    if (change === 'leave') {
      const shy = herd.filter((o) => !isCalf(o)).sort((a, b) => a.trust - b.trust)[0]; // friends are the last to go
      if (shy) herd.splice(herd.indexOf(shy), 1);
    } else if (change) herd.push({ age: change === 'calf' ? 0 : 9, trust: 0 });
  }
  settle(herd);
  const dropped = Math.min(8 - wild.wool.length, Math.floor(days * 4));
  for (let k = 0; k < dropped; k++) {
    const o = wild.deer[(k * 5) % wild.deer.length];
    wild.wool.push({ x: o.x + 0.5, z: o.z - 0.4 });
  }
}
function seasonOf(n, d) {
  if ((wild.season += d) < 0.5) return null;
  wild.season = 0;
  return swing(n);
}
const two = (v) => Math.round(v * 100) / 100;
export const packWild = () =>
  COLD
    ? {
        p: wild.patches.map((q) => [two(q.l), two(q.s), two(q.a), two(q.b)]),
        d: wild.deer.map((o) => [two(Math.min(9, o.age)), o.trust]),
        t: Math.round(wild.pack.mode === 'rest' ? wild.pack.t : DAY),
        h: wild.helped,
        e: two(wild.season),
        w: wild.wool.map((o) => [two(o.x), two(o.z)]),
      }
    : 0;
export function unpackWild(s, away) {
  if (!COLD || !s || typeof s !== 'object') return;
  const list = (v) => (Array.isArray(v) ? v : []),
    num = (v, a, b, or) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : or);
  list(s.p)
    .slice(0, wild.patches.length)
    .forEach(
      (v, i) =>
        Array.isArray(v) &&
        Object.assign(wild.patches[i], {
          l: num(v[0], 0, 1, 0.3),
          s: num(v[1], 0, 1, 0.3),
          a: num(v[2], 0, OLD, 0),
          b: num(v[3], 0, 1, 0),
        }),
    );
  const d = list(s.d).filter(Array.isArray).slice(0, MOST_DEER);
  if (d.length >= 3) {
    settle(d.map((o) => ({ age: num(o[0], 0, 9, 9), trust: Math.round(num(o[1], 0, 99, 0)) })));
  }
  wild.pack.t = num(s.t, 0, DAY * 3, DAY);
  wild.helped = Math.round(num(s.h, 0, 99999, 0));
  wild.season = num(s.e, 0, 0.5, 0);
  wild.wool = list(s.w)
    .filter(Array.isArray)
    .slice(0, 8)
    .map((o) => ({ x: num(o[0], -70, 70, NaN), z: num(o[1], -70, 70, NaN) }))
    .filter((o) => Number.isFinite(o.x + o.z) && firm(o.x, o.z));
  growth(0);
  drift(away / DAY);
}
if (COLD) {
  lay();
  growth(0);
}
