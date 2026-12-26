// Run with: node tools/check.mjs   Walks, climbs, glides and swims the island with no graphics.
import assert from 'node:assert';
import { ID, ISLES, HOME, LAVA, COLD } from '../src/isles.js';
import * as T from '../src/wild.js';
import * as Q from '../src/trials.js';
import * as C from '../src/critters.js';
import { mountUp, dismount } from '../src/player.js';
import * as W from '../src/world.js';
import { trees, fruit } from '../src/trees.js';
import { makePlayer, step, HEIGHT } from '../src/player.js';
import { makeCam, follow as film, heading, steer, indoors, sees, TOP_SPEED, WAIT } from '../src/camera.js';
import {
  hours,
  ITEMS,
  KINDS,
  SLOTS,
  MORE,
  HOT,
  STACK,
  stackOf,
  finds,
  loose,
  makePack,
  putBack,
  count,
  add,
  take,
  swap,
  spend,
  held,
  force,
  nearest,
  stepPick,
  stepStrike,
  eat,
  boons,
  clickSlot,
  sendSlot,
  throwDown,
  drop as putDown,
} from '../src/items.js';
import {
  RECIPES,
  FIRE,
  ready,
  make,
  mend,
  putDown as build,
  packUp,
  stepBuilt,
  station,
  spotFor,
  stepJobs,
  buy,
  collect,
  shift,
  timeOf,
  LINE,
} from '../src/craft.js';
import { cast, pull, stepFish, waterAhead, BITE } from '../src/fish.js';
import * as MINE from '../src/mine.js';
import * as V from '../src/village.js';
import * as D from '../src/hush.js';
import * as MU from '../src/music.js';
import * as X from '../src/secrets.js';
import * as SEA from '../src/sea.js';
import * as PT from '../src/port.js';
import { FAR_ISLES, POINTS, WIDE as BAKED } from '../src/seadata.js';
import { gulls } from '../src/critters.js';
import { makePad, nextThing } from '../src/pad.js';
import { existsSync } from 'node:fs';
import { backUp, backups, thin, SPARES } from '../src/save.js';
import { biting, LOCAL } from '../src/fish.js';
import { tidyUp } from '../src/items.js';
import * as FL from '../src/flow.js';
import { WET, RUNS, ALL } from '../src/flume.js';
import { isleOf, pack as saveText, unpack, store, restore, forget, KEY, SPARE } from '../src/save.js';
import * as R from '../src/sites.js';
import * as BAG from '../src/bags.js';
import * as B from '../src/base.js';
import * as SKY from '../src/sky.js';
import * as J from '../src/journal.js';
import * as G from '../src/guide.js';
import { hurt, HEAT, canDive } from '../src/player.js';
import { gotStone } from '../src/glow.js';
import { heartsOf, growHearts } from '../src/hearts.js';
import * as H from '../src/room.js';
import { DRAWN, dots } from '../src/icons.js';
import { rocks, shards, stepGlow, drop, PER_HEART } from '../src/glow.js';
const DT = 1 / 60,
  TAU = Math.PI * 2,
  none = { x: 0, z: 0, run: false, jump: false, jumpHeld: false, drop: false };
const seen = new Set();
// Plays until stop(p) or the time is up. Checks on every step that nothing impossible happened.
function play(p, input, secs, stop) {
  let last = p.mode,
    flips = 0;
  for (let t = 0; t < secs; t += DT) {
    const y0 = p.y,
      m0 = p.mode,
      caved = W.inCave(p.x, p.y, p.z);
    const keys = { ...none, ...(typeof input === 'function' ? input(p, t) : input) };
    step(p, keys, DT);
    stepPick(p, keys, DT);
    stepGlow(p, keys, DT);
    stepStrike(p);
    stepBuilt(p);
    const where = () => `${p.mode} at ${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)}`;
    assert(
      Number.isFinite(p.x + p.y + p.z + p.vx + p.vy + p.vz + p.stamina + p.health + p.face + p.n[0]),
      'numbers went wrong: ' + where(),
    );
    assert(p.y >= W.ground(p.x, p.y, p.z) - 1e-6, 'below ground: ' + where());
    assert(!W.inCave(p.x, p.y, p.z) || p.y + HEIGHT <= W.caveCeil(p.x, p.z) + 0.05, 'head in the cave roof: ' + where());
    assert(!W.inCave(p.x, p.y, p.z) || W.hollow(p.x, p.z) < -0.1, 'in the cave wall: ' + where());
    assert(Math.abs(p.x) <= W.HALF && Math.abs(p.z) <= W.HALF, 'left the world');
    if (!p.events.includes('wash') && ((m0 === 'ground' && p.mode === 'ground') || (m0 === 'climb' && p.mode === 'climb')))
      assert(Math.abs(p.y - y0) < 0.3, `hop of ${(p.y - y0).toFixed(2)}: ` + where());
    assert(!(caved && p.mode === 'climb'), 'climbed out through the cave roof: ' + where());
    if (m0 !== 'climb' && p.mode === 'climb') assert(Math.abs(p.y - y0) < 0.6, `grab moved ${(p.y - y0).toFixed(2)}: ` + where());
    if (p.mode !== last) {
      if ([last, p.mode].sort().join() === 'climb,ground') flips++;
      last = p.mode;
    }
    p.events.forEach((e) => seen.add(e));
    p.log = (p.log || []).concat(p.events);
    p.events.length = 0;
    p.flips = flips;
    if (stop?.(p)) return true;
  }
  return !stop;
}
const dry = (p) => p.mode === 'ground' && p.y > W.waterAt(p.x, p.z) + 0.1;
const toward = (p, x, z) => {
  const d = Math.hypot(x - p.x, z - p.z) || 1;
  return { x: (x - p.x) / d, z: (z - p.z) / d };
};
const spot = (x, z, y) => {
  const p = makePlayer(x, z);
  if (y !== undefined) {
    p.y = y;
    p.mode = 'air';
  }
  p.log = [];
  Object.assign(p, {
    health: 100, // five hearts, so there is room to measure things
    max: 100,
    pack: makePack(),
    hand: 0,
    built: [],
    deepest: 0,
    gains: [],
    off: [null],
    sites: {},
    perks: [],
    room: null,
    beds: null,
    time: 0.04,
    days: 0,
    bank: 0,
    extra: 0,
    seen: {},
    guide: 0,
    tips: [],
    bags: [],
    depth: 0,
    off: [null],
    swing: 9,
    boat: 0,
    buff: null,
    hearth: { job: null },
    opened: [],
    others: {},
  });
  return p;
};
function follow(p, points, run) {
  for (const [x, z] of points)
    assert(
      play(
        p,
        (q) => ({ ...toward(q, x, z), run }),
        40,
        (q) => Math.hypot(q.x - x, q.z - z) < 0.8,
      ),
      `could not walk to ${x},${z}: stuck at ${p.x.toFixed(1)},${p.z.toFixed(1)} ${p.mode}`,
    );
}

// Places at the foot of the mountain's cliffs, all the way round: where to stand and which way the wall faces.
const feet = [];
if (HOME)
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU,
      dx = Math.cos(a),
      dz = Math.sin(a);
    let r = 50;
    const h = (d) => W.height(W.MOUNTAIN.x + dx * d, W.MOUNTAIN.z + dz * d);
    while (h(r) < 6.2) r -= 0.1;
    while (h(r) - h(r + 0.5) > 0.25) r += 0.1; // back down to the flat
    const x = W.MOUNTAIN.x + dx * r,
      z = W.MOUNTAIN.z + dz * r,
      g = [1.5, 2.5].map((e) => W.gradient(x - dx * 0.8, z - dz * 0.8, W.height, e)),
      u = g[0][0] + g[1][0],
      v = g[0][1] + g[1][1],
      l = Math.hypot(u, v);
    if (W.caveS(x, z) > 3) feet.push({ i, x, z, ux: u / l, uz: v / l });
  }
// These are about things only Home has: its mountain, cave, lake and stream, or lists written for it.
const AT_HOME = new Set([
  'the floating port: up the steps, into the water, out again, and saved',
  'walk the paths',
  'climb the first cliff from 40 sides, straight and 45 degrees off',
  'climbing keys',
  'summit, resting on ledges',
  'glide',
  'jumps',
  'brush along walls without grabbing',
  'the camera keeps you in view, softly',
  'the ground knows what it is made of',
  'every mine level can be walked and dug',
  'you can make everything, starting with nothing',
  'the backpack counts properly',
  'the hut can be lived in and moved about',
  'the hut is a proper base',
  'falling costs a little, and nothing is lost for good',
  'the deep mine is dangerous, but always warns you',
  'saving brings everything back, and survives rubbish',
  'falls hurt, water does not',
]);
const tests = {
  'walk the paths'() {
    const start = [
        [36, 38],
        [27, 29],
        [15, 27],
      ],
      cave = [
        [3, 25],
        [-7, 17],
        [-9.3, 8],
        [-13.5, -3],
        [-14, -7],
      ],
      pond = [
        [20, 12],
        [19, 0],
        [21, -9],
      ];
    for (const run of [false, true]) {
      const a = spot(W.SPAWN.x, W.SPAWN.z);
      follow(a, [...start, ...cave], run);
      assert(W.inCave(a.x, a.y, a.z) && a.y === 3);
      assert(!a.log.includes('grab'), 'no climbing on the way to the cave');
      follow(
        a,
        [
          [-17, -7],
          [-14, -4],
          [-9.3, 8],
          [-7, 17],
        ],
        run,
      );
      const b = spot(W.SPAWN.x, W.SPAWN.z);
      follow(b, [...start, ...pond], run);
      assert(!b.log.includes('grab'), 'no climbing on the way to the pond');
      const c = spot(-7, 17);
      follow(c, [[-16, 15]], run);
      assert(!c.log.includes('grab'));
    }
    const p = spot(30, 32);
    play(p, { x: -0.7, z: -0.7 }, 1);
    const v = Math.hypot(p.vx, p.vz);
    play(p, none, 0.2);
    assert(v > 4 && Math.hypot(p.vx, p.vz) < 0.2, 'starts and stops crisply');
  },
  'swim out and back, everywhere'() {
    let longest = 0;
    for (let i = 0; i < 72; i++)
      for (const off of [0, 0.6, -0.6]) {
        const a = (i / 72) * TAU,
          dx = Math.cos(a),
          dz = Math.sin(a);
        let r = 80;
        while (W.height(dx * r, dz * r) < 0.5) r -= 0.25;
        if (ID === 'ring' && r < 40) continue; // one of the gaps in the ring
        for (const s of W.solids) if (Math.hypot(s.x - dx * r, s.z - dz * r) < s.r + 0.5) r += s.r + 1; // start on the sea side of the raft or boat
        const p = spot(dx * r, dz * r);
        assert(
          play(p, { x: dx, z: dz }, 25, (q) => q.mode === 'swim'),
          `never reached deep water at ${i * 5} degrees`,
        );
        play(p, { x: dx, z: dz }, 3);
        let secs = 0;
        const b = a + Math.PI + off;
        assert(
          play(
            p,
            () => {
              secs += DT;
              return { x: Math.cos(b), z: Math.sin(b) };
            },
            60,
            dry,
          ),
          `could not leave the sea at ${i * 5} degrees: ${p.mode} ${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}`,
        );
        assert(!p.log.includes('wash'), 'made it without washing up');
        longest = Math.max(longest, secs);
      }
    if (HOME)
      for (let i = 0; i < 24; i++) {
        const p = spot(W.POND.x, W.POND.z, W.POND.level);
        play(p, none, 1);
        assert.equal(p.mode, 'swim');
        const falls = [...Array(120).keys()].some((k) =>
          W.inFalls(W.POND.x + Math.cos((i / 24) * TAU) * (6 + k * 0.1), W.POND.z + Math.sin((i / 24) * TAU) * (6 + k * 0.1)),
        );
        if (falls) {
          assert.equal(i, 11, 'only one way out is blocked by the waterfall');
          play(p, { x: Math.cos((i / 24) * TAU), z: Math.sin((i / 24) * TAU) }, 15, (q) => {
            assert(q.y < 7, 'climbed the waterfall');
            return false;
          });
          assert(play(p, { x: 0, z: 1 }, 15, dry), 'could not leave the foot of the waterfall');
          continue;
        }
        assert(
          play(p, { x: Math.cos((i / 24) * TAU), z: Math.sin((i / 24) * TAU) }, 15, dry),
          `could not leave the pond, direction ${i * 15}`,
        );
      }
    return `longest way back ${longest.toFixed(0)} s`;
  },
  'climb the first cliff from 40 sides, straight and 45 degrees off'() {
    let tries = 0,
      most = 0,
      total = 0,
      slowest = 0;
    const missed = [];
    for (const { i, x, z, ux, uz } of feet) {
      for (const off of [0, 0.785, -0.785]) {
        const c = Math.cos(off),
          s = Math.sin(off),
          dir = { x: ux * c - uz * s, z: uz * c + ux * s },
          p = spot(x - ux * 0.8, z - uz * 0.8);
        let secs = 0;
        const ok = play(
          p,
          () => {
            secs += DT;
            return dir;
          },
          14,
          (q) => q.mode === 'ground' && q.y > 7.2,
        );
        if (!ok) missed.push(`side ${i}, ${off}: ${p.mode} at ${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)} ${p.log.join(' ')}`);
        tries++;
        most = Math.max(most, p.flips);
        total += p.flips;
        slowest = Math.max(slowest, secs);
      }
    }
    // Straight on must always work. At 45 degrees a few slide past the end of a wall, as they should.
    assert(
      !missed.some((m) => m.includes(', 0:')) && missed.length <= tries * 0.06,
      `${missed.length} of ${tries} missed\n      ` + missed.join('\n      '),
    );
    assert(most <= 4, `climb flickers: ${most} changes`);
    return `${tries - missed.length} of ${tries} climbs, changes of mode: ${(total / tries).toFixed(1)} on average, ${most} at most, slowest ${slowest.toFixed(1)} s`;
  },
  'climbing keys'() {
    const p = spot(-24.5, 14),
      up = { x: 0, z: -1 };
    assert(
      play(p, up, 8, (q) => q.mode === 'climb' && q.y > 5.5),
      'on the wall',
    );
    const at = { ...p },
      put = () => Object.assign(p, at, { events: [], log: [], stamina: 100, n: [...at.n], wall: [...at.wall] });
    const [ux, uz] = p.wall;
    put();
    play(p, { x: ux, z: uz }, 0.5);
    assert(p.y > at.y + 0.9, 'towards the wall goes up');
    put();
    play(p, { x: -ux, z: -uz }, 0.4);
    assert(p.y < at.y - 0.7 && p.mode === 'climb', 'away goes down');
    for (const s of [1, -1]) {
      put();
      play(p, { x: -uz * s, z: ux * s }, 0.7);
      assert((p.x - at.x) * -uz * s + (p.z - at.z) * ux * s > 0.8, 'along goes sideways');
    }
    put();
    play(p, none, 1);
    assert(p.mode === 'climb' && Math.abs(p.y - at.y) < 0.01 && p.stamina > 96, 'letting go of the keys just hangs');
    put();
    play(p, (q, t) => ({ jump: t === 0, jumpHeld: true }), 0.35);
    assert(p.y > at.y + 1.4, 'jump leaps up');
    put();
    play(p, (q, t) => ({ x: -ux, z: -uz, jump: t === 0, jumpHeld: true }), 0.3);
    assert(p.mode === 'air' && (p.x - at.x) * -ux + (p.z - at.z) * -uz > 1, 'jump while pressing away jumps off');
    put();
    play(p, (q, t) => ({ drop: t === 0 }), 0.2);
    assert.equal(p.mode, 'air');
    put();
    assert(play(p, { x: -ux, z: -uz }, 6, (q) => q.mode === 'ground') && p.y < 5, 'climbs down to the ground');
    put();
    p.stamina = 3;
    assert(play(p, { x: ux, z: uz }, 6, (q) => q.mode === 'ground') && p.tired && p.y < 6, 'worn out: slides to the bottom');
    assert(p.health > 60);
  },
  'summit, resting on ledges'() {
    for (const [x, z] of [
      [-24.5, 14],
      [14, -30],
      [-50, -20],
    ]) {
      const p = spot(x, z);
      let resting = false,
        secs = 0;
      assert(
        play(
          p,
          (q) => {
            secs += DT;
            if (q.mode === 'ground') resting = resting ? q.stamina < 99 : q.stamina < 60;
            return resting && q.mode === 'ground' ? none : toward(q, W.MOUNTAIN.x, W.MOUNTAIN.z);
          },
          90,
          (q) => q.y > 23 && q.mode === 'ground',
        ),
        `summit from ${x},${z}: ${p.mode} ${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}`,
      );
      assert(p.log.includes('mantle'));
    }
  },
  glide() {
    const p = spot(W.MOUNTAIN.x, W.MOUNTAIN.z + 4),
      dir = { x: 0.7, z: 0.7 };
    assert(
      play(p, { ...dir, run: true }, 6, (q) => q.mode === 'air'),
      'ran off the summit',
    );
    p.stamina = 100;
    play(p, (q, t) => ({ ...dir, jump: t > 0.2 && t < 0.2 + DT }), 0.4);
    assert.equal(p.mode, 'glide');
    const s = [p.x, p.z];
    assert(play(p, dir, 30, (q) => q.mode !== 'glide'));
    const far = Math.hypot(p.x - s[0], p.z - s[1]);
    assert(far > 40 && p.health === 100);
    const q = spot(-7, 17, 20);
    play(q, { jumpHeld: true }, 0.6);
    assert.equal(q.mode, 'glide', 'holding jump opens the leaf');
    play(q, (r, t) => ({ jump: t === 0, jumpHeld: true }), 0.1);
    assert.equal(q.mode, 'air', 'press again closes it');
    const j = spot(30, 32);
    play(j, (r, t) => ({ jump: t === 0, jumpHeld: true }), 1.2);
    assert(j.mode === 'ground' && !j.log.includes('hurt'), 'a held jump on flat ground just lands');
    return `${far.toFixed(0)} units from the summit`;
  },
  jumps() {
    const top = (held) => {
      const p = spot(30, 32),
        y = p.y;
      let best = 0;
      play(
        p,
        (q, t) => {
          best = Math.max(best, q.y - y);
          return { jump: t === 0, jumpHeld: held || t < 0.05 };
        },
        1,
      );
      return best;
    };
    assert(top(true) > 1.35 && top(false) < 0.95, 'tap for a hop, hold for a jump');
    const p = spot(30, 32);
    p.y += 1;
    p.mode = 'air';
    p.vy = -2;
    play(p, (q, t) => ({ jump: q.y - W.height(q.x, q.z) < 0.4 && !q.log.includes('jump'), jumpHeld: true }), 0.4);
    assert(p.log.includes('jump'), 'an early press still jumps');
  },
  'brush along walls without grabbing'() {
    let tries = 0;
    const bad = [];
    for (const { i, x, z, ux, uz } of feet) {
      for (const s of [1, -1]) {
        // always 17 degrees into the wall, whichever way the wall bends
        const p = spot(x - ux * 0.4, z - uz * 0.4),
          x0 = p.x,
          z0 = p.z;
        play(
          p,
          (q) => {
            const h = W.gradient(q.x, q.z, W.height, 1.5),
              m = Math.hypot(...h) || 1,
              u = m > 0.5 ? [h[0] / m, h[1] / m] : [ux, uz];
            return { x: -u[1] * s + u[0] * 0.3, z: u[0] * s + u[1] * 0.3 };
          },
          2,
        );
        const far = Math.hypot(p.x - x0, p.z - z0);
        if (trees.some((t) => Math.hypot(t.x - p.x, t.z - p.z) < 1.5)) continue; // wedged behind a tree, climbing is the way out
        if (p.log.includes('grab') || far < 3)
          bad.push(
            `side ${i}, ${s}: ${p.log.join(' ')} moved ${far.toFixed(1)}, now ${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}`,
          );
        tries++;
      }
    }
    assert(bad.length <= tries * 0.05, `${bad.length} of ${tries}\n      ` + bad.join('\n      '));
    return `${tries} walls, ${bad.length} grabbed (inside corners)`;
  },
  'falls hurt, water does not'() {
    const loss = (drop) => {
      const p = spot(30, 32);
      p.y += drop;
      p.mode = 'air';
      p.health = p.max = 60; // as he is at the start
      play(p, none, 4, (q) => q.mode === 'ground');
      return p.log.includes('wash') ? 100 : Math.round(60 - p.health);
    };
    const at = [3, 8, 9, 13, 18, 21, 30].map(loss);
    assert(at[0] === 0 && at[1] === 0 && at[2] <= 3 && at[3] > 10 && at[3] < 25 && at[4] > 25 && at[6] === 100, 'fall damage ' + at);
    const p = spot(W.POND.x, W.POND.z, 24);
    play(p, none, 3);
    assert(p.mode === 'swim' && p.health === 100 && p.log.includes('splash'));
    const s = spot(W.SKYLIGHT.x, W.SKYLIGHT.z, 18);
    play(
      s,
      (q, t) => ({ jumpHeld: true }),
      9,
      (q) => q.mode === 'ground',
    );
    assert(s.y === 3 && s.health === 100, 'glide down the skylight');
    play(s, { x: 1, z: 0 }, 1);
    assert(W.inCave(s.x, s.y, s.z), 'and walk on into the cave');
    return 'damage for drops of 3, 8, 9, 13, 18, 21, 30: ' + at.join(', ');
  },
  'cannot walk through trees, the raft, the barrel or the boat'() {
    for (const s of [...W.solids, ...trees.filter((t) => t.y < 6).slice(0, 40)])
      for (let a = 0; a < 6.28; a += 0.785) {
        const p = spot(s.x + Math.cos(a) * (s.r + 1.5), s.z + Math.sin(a) * (s.r + 1.5));
        if (Math.abs(p.y - s.y) > 1) continue;
        play(p, { x: -Math.cos(a), z: -Math.sin(a) }, 1.5, (q) => {
          assert(q.mode !== 'ground' || Math.hypot(q.x - s.x, q.z - s.z) > s.r, `inside something at ${s.x.toFixed(1)}, ${s.z.toFixed(1)}`);
          return false;
        });
      }
  },
  'health, fire, fruit and washing ashore'() {
    const p = spot(W.SPAWN.x + 5, W.SPAWN.z - 2);
    play(p, { x: -1, z: 0 }, 1, (q) => q.log.includes('hurt'));
    assert(p.health < 95 && p.hurt > 0, 'the fire burns');
    p.x = W.SPAWN.x - 3;
    p.z = W.SPAWN.z - 6;
    p.y = W.height(p.x, p.z);
    p.health = 30;
    p.calm = 0;
    play(p, none, 13);
    assert.equal(p.health, 30);
    if (COLD) {
      play(p, none, 20);
      assert.equal(p.health, 30, 'the cold stops him getting better');
      p.warm = true;
    }
    play(p, none, 5);
    assert(p.health > 30, 'heals after a rest');
    play(p, none, 60);
    assert.equal(p.health, 40, 'but only to two hearts');
    p.max = 100;
    p.health = 5;
    p.y += 20;
    p.mode = 'air';
    p.vy = 0;
    p.log = [];
    play(p, none, 3, (q) => q.log.includes('wash'));
    assert(p.health === 60 && Math.hypot(p.x - W.SPAWN.x, p.z - W.SPAWN.z) < 0.5, 'back at the beach with half of them');
    p.max = 160;
    p.health = 5;
    p.y += 20;
    p.mode = 'air';
    p.vy = 0;
    p.log = [];
    play(p, none, 3, (q) => q.log.includes('wash'));
    assert(p.health === 80 && p.max === 160, 'keeps the extra hearts');
    const w = spot(60, 40, -0.5);
    play(w, { x: 1, z: 1 }, 25, (q) => q.mode === 'swim');
    w.safe = { x: W.MOUNTAIN.x, z: W.MOUNTAIN.z };
    w.stamina = 4;
    const sea = [w.x, w.z];
    w.health = 100;
    assert(play(w, { x: 1, z: 1 }, 10, (q) => q.log.includes('wash')));
    assert(w.health === 80 && dry(w), 'worn out at sea: ashore, minus 20');
    assert(w.y < 2.5 && Math.hypot(w.x - sea[0], w.z - sea[1]) < 40, 'on the nearest beach, not the last dry spot: ' + [w.x, w.y, w.z]);
  },
  'glow rocks break, pay out and come back'() {
    if (COLD) return assert(!rocks.length) || 'none: this island has trial stones';
    assert(
      rocks.filter((b) => b.on).length === 4 && rocks.some((b) => b.on && Math.hypot(b.x - W.SPAWN.x, b.z - W.SPAWN.z) < (HOME ? 12 : 18)),
      'one near the start',
    );
    const p = spot(W.SPAWN.x, W.SPAWN.z);
    let broken = 0;
    for (const b of rocks) {
      if (!b.on) {
        drop(b.x, b.z);
        assert(b.on && b.fall > 0, 'an empty place can be filled');
      }
      const a = [0, 1, 2, 3, 4, 5, 6, 7]
        .map((k) => k * 0.785)
        .find((a) => {
          const x = b.x + Math.cos(a) * 1.9,
            z = b.z + Math.sin(a) * 1.9;
          return (
            Math.abs(W.ground(x, b.y + 0.5, z) - b.y) < 0.7 &&
            !W.solids.some((s) => Math.hypot(s.x - x, s.z - z) < s.r + 0.4) &&
            !trees.some((s) => Math.hypot(s.x - x, s.z - z) < s.r + 0.4)
          );
        });
      assert(a !== undefined, `no room to stand by the rock at ${b.x.toFixed(1)}, ${b.z.toFixed(1)}`);
      Object.assign(p, makePlayer(b.x + Math.cos(a) * 1.9, b.z + Math.sin(a) * 1.9), {
        stones: p.stones,
        extra: p.extra,
        bank: p.bank,
        max: p.max,
        health: p.max - 10,
        log: [],
        events: [],
      });
      p.y = W.ground(p.x, b.y + 0.5, p.z);
      p.face = a; // looking away: a swing turns you round
      const had = p.stones,
        gold = p.extra || 0;
      assert(
        play(
          p,
          (q, t) => ({ hit: Math.floor(t / 0.5) !== Math.floor((t - DT) / 0.5) }),
          8,
          () => !b.on,
        ),
        `rock at ${b.x.toFixed(1)}, ${b.z.toFixed(1)} did not break`,
      );
      assert.equal(p.log.filter((e) => e === 'crack').length, 2, 'three hits');
      play(p, none, 4);
      assert.equal(p.stones, had + 3, `stones come to you at ${b.x.toFixed(1)}, ${b.z.toFixed(1)}`);
      assert.equal(shards.length, 0);
      assert.equal((p.extra || 0) - gold, p.log.includes('goldheart') ? 20 : 0, 'five stones make a gold heart');
      broken++;
    }
    assert(p.max === 100 && p.extra <= 40, 'stones never add hearts of his own');
    const b = rocks[0];
    drop(b.x, b.z);
    const q = spot(b.x + 3, b.z);
    play(q, none, 3);
    assert(b.on && b.fall === 0);
    play(q, { x: -1, z: 0 }, 2, (r) => {
      assert(Math.hypot(r.x - b.x, r.z - b.z) > b.r, 'walked into a glow rock');
      return false;
    });
    for (const b of rocks) b.on = false;
    const s = spot(W.SPAWN.x, W.SPAWN.z);
    play(s, none, 601);
    const back = rocks.filter((b) => b.on);
    assert(back.length === 1 && back[0].fall === 0 && Math.hypot(back[0].x - s.x, back[0].z - s.z) > 30, 'one comes back, far from you');
    return `${broken} rocks`;
  },
  'everything lying about can be picked up'() {
    const tally = {},
      all = [...finds.filter((f) => !f.deep).map((f) => ['finds', f]), ...fruit.map((f) => ['fruit', f])];
    loose.length = 0;
    for (const [, f] of all) f.gone = 0; // other tests may have eaten some
    for (const [from, f] of all) {
      hours.night = f.night ? 1 : 0; // moonflowers only open after dark
      tally[f.kind] = (tally[f.kind] || 0) + 1;
      const cave = f.y === W.CAVE.floor && W.hollow(f.x, f.z) < 0;
      const way = [...Array(16).keys()]
        .map((k) => (k / 16) * TAU)
        .find((a) => {
          const p = makePlayer(f.x + Math.cos(a) * 1.05, f.z + Math.sin(a) * 1.05);
          p.y = W.ground(p.x, f.y + 0.4, p.z);
          p.log = [];
          p.pack = makePack();
          if (Math.abs(p.y - f.y) > 0.9 || (!cave && p.y < W.waterAt(p.x, p.z) - 1.1)) return false;
          p.gotAt = nearest(p);
          if (p.gotAt?.thing !== f) return false;
          play(p, (q, s) => ({ pick: s === 0 }), 0.1);
          const ok = count(p.pack, f.kind) === 1 && f.gone > 0 && p.log.includes('got:' + f.kind);
          f.gone = 0;
          return ok;
        });
      assert(way !== undefined, `cannot pick up the ${f.kind} at ${f.x.toFixed(1)}, ${f.z.toFixed(1)}`);
    }
    for (const [k, least] of Object.entries(
      {
        home: { stick: 24, stone: 16, fibre: 16, clay: 6, metal: 5, coconut: 5, banana: 3, mango: 3, shell: 6, seagrass: 6 },
        castle: { yam: 10, pineapple: 6, pepper: 4, metal: 2, shell: 4 },
        ring: { shell: 14, pearl: 5, seagrass: 12, coconut: 5 },
        fire: { obsidian: 7, pepper: 8, shell: 3 },
        pine: { stick: 12, stone: 10, metal: 3, crystal: 2 },
        blossom: { stick: 10, stone: 10, yam: 4, clay: 3, metal: 2, shell: 3 },
      }[ID],
    ))
      assert((tally[k] || 0) >= least, `only ${tally[k]} of ${k}`);
    if (HOME) {
      const close = finds.filter((f) => Math.hypot(f.x - W.SPAWN.x, f.z - W.SPAWN.z) < 14);
      assert(new Set(close.map((f) => f.kind)).size >= 3, 'the first things are near the camp');
    }
    return JSON.stringify(tally);
  },
  'the backpack counts properly'() {
    const p = makePack(),
      r = W.rng(5),
      total = {};
    let put = 0;
    for (let n = 0; n < 6000; n++) {
      const k = KINDS[Math.floor(r() * KINDS.length)],
        act = r();
      if (act < 0.5) {
        const w = 1 + Math.floor(r() * 5),
          g = add(p, k, w);
        assert(g >= 0 && g <= w);
        total[k] = (total[k] || 0) + g;
        put += g;
      } else if (act < 0.7) {
        const o = take(p, Math.floor(r() * SLOTS), 1 + Math.floor(r() * 4));
        if (o) total[o.kind] -= o.n;
      } else if (act < 0.85) swap(p, Math.floor(r() * SLOTS), Math.floor(r() * SLOTS));
      else {
        const w = 1 + Math.floor(r() * 9);
        if (spend(p, k, w)) total[k] -= w;
      }
      for (const o of p)
        assert(!o || (o.n > 0 && o.n <= stackOf(o.kind) && (o.wear === undefined) === !ITEMS[o.kind].uses), JSON.stringify(o));
      for (const c of KINDS) assert.equal(count(p, c), total[c] || 0, c);
    }
    const full = makePack();
    assert.equal(add(full, 'stick', 9999), SLOTS * STACK);
    assert.equal(add(full, 'stone'), 0);
    const q = spot(finds[0].x + 0.8, finds[0].z);
    q.pack = full;
    play(q, { pick: true }, 0.05);
    assert(q.log.includes('full') && finds[0].gone === 0, 'a full pack leaves it lying there');
    const e = spot(34, 36);
    add(e.pack, 'mango', 2);
    assert(!eat(e, 0) && count(e.pack, 'mango') === 2, 'no wasted food');
    e.health = 50;
    assert(eat(e, 0) && e.health === 75 && count(e.pack, 'mango') === 1);
    assert(!eat(e, 5));
    loose.length = 0;
    e.face = 0;
    putDown(e, 0, 99);
    play(e, none, 1.5);
    assert.equal(count(e.pack, 'mango'), 0);
    assert(loose.length === 1 && loose[0].still);
    play(
      e,
      (q) => ({ ...toward(q, loose[0]?.x ?? q.x, loose[0]?.z ?? q.z), pickHeld: true }),
      2,
      () => count(e.pack, 'mango') === 1,
    );
    assert.equal(count(e.pack, 'mango'), 1, 'what you drop you can pick up again');
    const w = spot(34, 36);
    add(w.pack, 'axe');
    w.pack[0].wear = 7;
    loose.length = 0;
    putDown(w, 0);
    play(w, none, 1.5);
    play(
      w,
      (q) => ({ ...toward(q, loose[0]?.x ?? q.x, loose[0]?.z ?? q.z), pickHeld: true }),
      2,
      () => count(w.pack, 'axe') === 1,
    );
    assert.equal(w.pack[0]?.wear, 7, 'a dropped tool keeps its wear');
    return put + ' moved';
  },
  'you can make everything, starting with nothing'() {
    // Everything a recipe needs must come from somewhere, in an order that works.
    const have = new Set(['stick', 'stone', 'fibre', 'clay', 'metal', 'coconut', 'banana', 'mango', 'shell', 'seagrass']),
      places = new Set(['hand', 'fire', 'raft']);
    let steps = 0;
    for (let go = true; go && steps < 30; steps++) {
      go = false;
      for (const r of RECIPES)
        if (!have.has(r.make) && places.has(r.at) && Object.keys(r.from).every((k) => have.has(k))) {
          have.add(r.make || r.special);
          if (ITEMS[r.make]?.place) places.add(r.make);
          go = !!r.make || go;
        }
      const power = Math.max(0, ...[...have].map((k) => (ITEMS[k]?.tool === 'pick' ? ITEMS[k].power : 0)));
      const gain = (k, ok) => {
        if (ok && !have.has(k)) {
          have.add(k);
          go = true;
        }
      };
      gain(
        'wood',
        [...have].some((k) => ITEMS[k]?.tool === 'axe'),
      );
      gain('coal', power >= 1);
      gain('copper', power >= 1);
      gain('iron', power >= 2);
      gain('crystal', power >= 3);
      gain('mushroom', true);
      gain('moonflower', true);
      gain('stash', true); // comes with the hut
      gain('fountain', true); // in the chest behind the waterfall
      gain('mosspot', true); // secrets
      gain('goldacorn', true);
      gain('coral', have.has('raft'));
      gain('wheel', have.has('raft'));
      for (const k of ['yam', 'pineapple', 'pepper', 'tidecharm', 'pearl', 'windcharm']) gain(k, have.has('raft'));
      for (const k of ['obsidian', 'embercharm', 'lichen', 'berry', 'wool']) gain(k, have.has('hull'));
      if (have.has('rod')) for (const k of [...J.FISH, '@fish']) gain(k, true);
    }
    for (const k of KINDS) assert(have.has(k), 'there is no way to get ' + k);
    assert(have.has('pockets') && have.has('raft') && have.has('hull'));
    for (const r of RECIPES) {
      const p = spot(34, 36),
        st = {};
      if (r.special === 'hull') p.boat = 1;
      assert(!ready(p, r) && !make(p, r));
      for (const [k, n] of Object.entries(r.from)) add(p.pack, k === '@fish' ? 'carp' : k, n);
      if (r.time) assert(!make(p, r), 'needs a fire');
      assert(ready(p, r) && make(p, r, st), 'cannot make ' + (r.make || r.special));
      if (r.time) {
        assert(p.pack.every((o) => !o) && st.job.n === 1);
        p.hearth = st;
        stepJobs(p, r.time - 0.1);
        assert(!collect(p, st));
        stepJobs(p, 0.2);
        assert(collect(p, st) === 1 && !st.job);
      }
      if (r.special === 'raft') assert.equal(p.boat, 1);
      else if (r.special === 'hull') assert.equal(p.boat, 2);
      else if (r.make)
        assert.equal(
          p.pack.reduce((s, o) => s + (o ? o.n : 0), 0),
          1,
          'uses up exactly what it says',
        );
      else assert.equal(p.pack.length, MORE);
    }
    const f = spot(34, 36);
    f.pack = f.pack.map(() => ({ kind: 'stick', n: 12 }));
    f.pack[0] = { kind: 'fibre', n: 12 };
    const before = JSON.stringify(f.pack);
    assert(!make(f, RECIPES[0]) && JSON.stringify(f.pack) === before && f.events.includes('full'), 'nothing is lost if it will not fit');
    const m = spot(34, 36);
    add(m.pack, 'pick');
    m.pack[0].wear = 0;
    assert.equal(force(m.pack[0], 'pick'), 0.5);
    assert(!mend(m, 0));
    add(m.pack, 'stone');
    assert(mend(m, 0) && m.pack[0].wear === 60 && count(m.pack, 'stone') === 0 && !mend(m, 0));
    return RECIPES.length + ' recipes';
  },
  'cooking takes its time, and nothing is lost'() {
    const p = spot(34, 36),
      fire = p.hearth,
      R = (k) => RECIPES.find((r) => r.make === k);
    add(p.pack, 'carp', 12);
    add(p.pack, 'yam', 3);
    for (let i = 0; i < 12; i++) make(p, R('grilled'), fire);
    assert.equal(fire.job.n, LINE);
    assert.equal(count(p.pack, 'carp'), 2, 'a full fire takes no more');
    assert(!make(p, R('bakedyam'), fire) && p.events.includes('busy') && count(p.pack, 'yam') === 3);
    let t = 0;
    while (fire.job.n) {
      stepJobs(p, DT);
      t += DT;
    }
    assert(Math.abs(t - LINE * timeOf('grilled')) < 0.5, 'ten fish take ten times as long as one');
    p.pack = p.pack.map(() => ({ kind: 'stick', n: 12 }));
    p.pack[3] = { kind: 'grilled', n: 9 };
    assert.equal(collect(p, fire), 3, 'takes what fits');
    assert.equal(fire.job.done, 7);
    p.pack[4] = null;
    assert.equal(collect(p, fire), 7);
    assert.equal(fire.job, null);
    const store = makePack(),
      bag = makePack();
    add(bag, 'axe');
    bag[0].wear = 5;
    add(bag, 'stone', 30);
    for (let i = 0; i < bag.length; i++) shift(bag, i, store);
    assert(bag.every((o) => !o) && count(store, 'stone') === 30 && store.find((o) => o?.kind === 'axe').wear === 5);
    return 'ok';
  },
  'dishes and charms do what they say'() {
    const race = (set, secs = 2) => {
        const p = spot(34, 36);
        set(p);
        let d = 0;
        for (let t = 0; t < secs; t += DT) {
          boons(p, DT);
          const x = p.x,
            z = p.z;
          step(p, { ...none, x: Math.sin(t * 2), z: Math.cos(t * 2), run: true }, DT);
          d += Math.hypot(p.x - x, p.z - z);
        }
        return [d, 100 - p.stamina];
      },
      plain = race(() => {}),
      hot = race((p) => {
        p.buff = { kind: 'skewer', left: 99 };
      }),
      curry = race((p) => {
        p.buff = { kind: 'curry', left: 99 };
      }),
      charm = race((p) => add(p.pack, 'pearlcharm'));
    assert(
      hot[0] > plain[0] * 1.2 && Math.abs(curry[1] / plain[1] - 0.5) < 0.05 && Math.abs(charm[1] / plain[1] - 0.75) < 0.05,
      JSON.stringify([plain, hot, curry, charm]),
    );
    const p = spot(34, 36);
    add(p.pack, 'soup');
    assert(eat(p, 0) && p.buff.kind === 'soup', 'dishes with an effect can be eaten on full hearts');
    boons(p, 1);
    assert.equal(p.buoyant, 0);
    boons(p, 200);
    assert(!p.buff && p.events.includes('faded'));
    boons(p, 0);
    assert(p.buoyant === 1 && p.quick === 1);
    const s = spot(34, 36);
    let k = 34;
    while (W.height(k, k * 1.06) > -1.6) k += 0.5;
    Object.assign(s, { x: k, z: k * 1.06, y: -1, mode: 'swim' });
    s.buff = { kind: 'soup', left: 999 };
    for (let t = 0; t < 40; t += DT) {
      boons(s, DT);
      step(s, { ...none, x: 0.7, z: 0.7 }, DT);
    }
    assert(
      s.mode === 'swim' && s.stamina > 99 && !s.events.includes('wash') && Math.max(s.x, s.z) > W.HALF - 7,
      'sea soup gets you to the edge of the chart',
    );
    return 'ok';
  },
  'benches go down, block the way, and pack up again'() {
    const r = W.rng(3);
    let put = 0,
      refused = 0;
    for (let n = 0; n < 300; n++) {
      const p = spot((r() - 0.5) * 90, (r() - 0.5) * 90);
      p.face = r() * 6;
      if (!dry(p) || W.slope(p.x, p.z) > 0.6) continue;
      add(p.pack, 'bench');
      if (!build(p)) {
        refused++;
        assert(count(p.pack, 'bench') === 1 && p.events.includes('noroom'));
        continue;
      }
      put++;
      const b = p.built[0];
      assert(count(p.pack, 'bench') === 0 && Math.abs(b.y - W.height(b.x, b.z)) < 1e-9 && W.slope(b.x, b.z) < 0.3);
      play(
        p,
        (q) => ({ ...toward(q, b.x, b.z) }),
        1.2,
        (q) => {
          assert(Math.hypot(q.x - b.x, q.z - b.z) > 0.9 || q.mode === 'climb', 'walked into the bench');
          return false;
        },
      );
      if (p.mode === 'ground' && Math.hypot(p.x - b.x, p.z - b.z) < 2) assert.equal(station(p)?.at, 'bench');
      assert(packUp(p, b) && count(p.pack, 'bench') === 1 && !p.built.length);
    }
    assert(put > 60, 'only ' + put + ' fitted');
    const f = spot(FIRE.x + 1.6, FIRE.z);
    assert.equal(station(f)?.at, 'fire');
    return put + ' put down, ' + refused + ' places refused';
  },
  'fishing works from every shore'() {
    let shores = 0,
      landed = 0;
    const got = {},
      r = W.rng(12);
    const go = (x, z, face) => {
      const p = spot(x, z);
      p.face = face;
      add(p.pack, 'rod');
      if (!waterAhead(p)) return false;
      assert(cast(p, r));
      let bit = 0;
      for (let t = 0; t < 40 && p.fish; t += DT) {
        stepFish(p, DT, true);
        if (p.fish?.state === 'bite' && p.fish.t > 0.3) {
          pull(p, r);
          bit = 1;
        }
        if (!bit) p.events.length = 0;
      }
      assert(bit, 'no bite in 40 seconds');
      const c = p.events.find((e) => e.startsWith('caught:'));
      assert(c && count(p.pack, c.slice(7)) === 1 && p.pack[0].wear === 79);
      got[c.slice(7)] = (got[c.slice(7)] || 0) + 1;
      landed++;
      return true;
    };
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * TAU;
      let d = 80;
      while (W.height(Math.cos(a) * d, Math.sin(a) * d) < 0.4) d -= 0.25;
      shores++;
      go(Math.cos(a) * d, Math.sin(a) * d, Math.atan2(Math.cos(a), Math.sin(a)));
      if (!HOME) continue;
      d = W.POND.r - 1;
      while (W.height(W.POND.x + Math.cos(a) * d, W.POND.z + Math.sin(a) * d) < W.POND.level + 0.1 && d < 16) d += 0.2;
      shores++;
      go(W.POND.x + Math.cos(a) * d, W.POND.z + Math.sin(a) * d, Math.atan2(-Math.cos(a), -Math.sin(a)));
    }
    assert(landed > shores * 0.75, landed + ' of ' + shores);
    assert(Object.keys(got).length >= (HOME ? 4 : 2));
    if (!HOME) return JSON.stringify(got);
    const p = spot(0, 0);
    p.face = 0;
    add(p.pack, 'rod');
    assert(!cast(p) && p.events.includes('nowater'));
    const q = spot(W.POND.x, W.POND.z + W.POND.r + 1.6);
    q.face = Math.PI;
    add(q.pack, 'rod');
    assert(cast(q, () => 0.9));
    play(q, none, 0.1);
    pull(q);
    assert(q.fish, 'cannot pull before it lands');
    for (let t = 0; t < 1; t += DT) stepFish(q, DT, true);
    pull(q);
    assert(!q.fish && q.events.includes('reel') && q.pack.filter(Boolean).length === 1, 'pulling early gets nothing');
    cast(q, () => 0.1);
    q.x += 2;
    stepFish(q, DT, true);
    assert(!q.fish, 'walking off reels it in');
    q.x -= 2;
    cast(q, () => 0.9);
    let fled = false;
    for (let t = 0; t < 12 && !fled; t += DT) {
      stepFish(q, DT, true);
      fled = q.events.includes('gone');
    }
    assert(fled && q.fish, 'too slow: it gets away but the line stays out');
    return JSON.stringify(got);
  },
  'every mine level can be walked and dug'() {
    const { N, C, FULL, OPEN, ROCK, EDGE, TOUGH, NEEDS, ORES } = MINE;
    const seenOre = {};
    let far = 0,
      times = 0;
    for (let depth = 1; depth <= 40; depth++)
      for (const seed of [1, 99, 123456]) {
        const t0 = performance.now(),
          L = MINE.makeLevel(depth, seed);
        times = Math.max(times, performance.now() - t0);
        const at = (x, z) => MINE.cellAt(L, x, z);
        assert(at(L.up.x, L.up.z) === OPEN && at(L.down.x, L.down.z) === OPEN);
        assert.deepEqual([...MINE.makeLevel(depth, seed).cell], [...L.cell], 'the same level twice');
        for (let k = 0; k < N; k++) for (const c of [k, (N - 1) * N + k, k * N, k * N + N - 1]) assert.equal(L.cell[c], EDGE);
        for (const c of L.cell)
          if (ORES[c]) {
            seenOre[ORES[c]] = (seenOre[ORES[c]] || 0) + 1;
            if (c === 4) assert(depth >= 4);
            if (c === 5) assert(depth >= 7);
          }
        // Walk from one ladder to the other, following the open cells, with the real walking rules.
        const id = (x, z) => Math.floor(z / C) * N + Math.floor(x / C),
          goal = id(L.down.x, L.down.z),
          dist = new Int32Array(N * N).fill(-1),
          list = [goal];
        dist[goal] = 0;
        for (let k = 0; k < list.length; k++)
          for (const d of [1, -1, N, -N]) {
            const n = list[k] + d;
            if (!L.cell[n] && dist[n] < 0) {
              dist[n] = dist[list[k]] + 1;
              list.push(n);
            }
          }
        const start = dist[id(L.up.x, L.up.z)];
        assert(start >= 15, 'ladders too close: ' + start);
        far = Math.max(far, start);
        const p = makePlayer(0, 0);
        Object.assign(p, { pack: makePack(), hand: 0, gains: [], built: [] });
        MINE.arrive(L, p, 'down');
        assert.equal(MINE.ladder(L, p), 'up');
        let left = start * 1.2 + 25;
        for (; left > 0 && MINE.ladder(L, p) !== 'down'; left -= DT) {
          let k = id(p.x, p.z),
            best = k;
          for (const d of [1, -1, N, -N]) if (dist[k + d] >= 0 && (dist[k] < 0 || dist[k + d] < dist[best])) best = k + d;
          const gx = ((best % N) + 0.5) * C,
            gz = (Math.floor(best / N) + 0.5) * C;
          MINE.stepMine(L, p, { ...none, ...toward(p, gx, gz) }, DT);
          assert(Number.isFinite(p.x + p.z + p.y) && MINE.stuff(L, p.x, p.z) < 0.5, 'inside the rock');
        }
        assert(left > 0, `stuck on level ${depth}, trip ${seed}, at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
      }
    // Push at random for a while: never inside the rock. Then dig a long tunnel.
    const L = MINE.makeLevel(9, 5),
      r = W.rng(4),
      p = makePlayer(0, 0);
    Object.assign(p, { pack: makePack(), hand: 0, gains: [], built: [], swing: 9 });
    MINE.arrive(L, p, 'down');
    let k = none;
    for (let i = 0; i < 9000; i++) {
      if (i % 40 === 0) {
        const a = r() * TAU;
        k = { ...none, x: Math.cos(a), z: Math.sin(a), run: r() < 0.5, jump: r() < 0.3 };
      }
      MINE.stepMine(L, p, k, DT);
      k.jump = false;
      assert(MINE.stuff(L, p.x, p.z) < 0.5);
    }
    MINE.arrive(L, p, 'down');
    add(p.pack, 'ironpick');
    let dug = 0;
    const x0 = p.x,
      dir = p.x < FULL / 2 ? 1 : -1;
    for (let i = 0; i < 60 * 90 && dug < 12; i++) {
      MINE.stepMine(L, p, { ...none, x: dir }, DT);
      p.face = (dir * Math.PI) / 2;
      const v = L.version;
      MINE.stepDig(L, p, { hit: true }, DT);
      if (L.version > v) dug++;
      p.events.length = 0;
    }
    assert(dug >= 8 && Math.abs(p.x - x0) > 9, `dug ${dug}, moved ${(p.x - x0).toFixed(1)}`);
    assert.equal(p.pack[0].wear, 400 - dug);
    // Each ore asks for the right pick, and is never lost on a full backpack.
    for (const [kind, ore] of Object.entries(ORES))
      for (const [tool, power] of [
        ['pick', 1],
        ['copperpick', 2],
        ['ironpick', 3],
        [null, 0],
      ]) {
        const l = MINE.makeLevel(3, 7),
          q = makePlayer(0, 0);
        Object.assign(q, { pack: makePack(), hand: 0, gains: [], stones: 0, max: 100, swing: 9 });
        l.cell.fill(1);
        const c = 10 * N + 10;
        l.cell[c] = 0;
        l.cell[c + 1] = +kind;
        Object.assign(q, { x: 10.5 * C, z: 10.5 * C, y: 0, face: Math.PI / 2 });
        if (tool) add(q.pack, tool);
        let secs = 0;
        for (; secs < 12 && l.cell[c + 1]; secs += DT) MINE.stepDig(l, q, { hit: true }, DT);
        const can = power >= Math.max(1, NEEDS[kind] || 0);
        assert.equal(!l.cell[c + 1], can, ore + ' with ' + tool);
        if (can) assert(ore === 'glow' ? q.stones === 1 : count(q.pack, ore) === 1);
      }
    const f = MINE.makeLevel(3, 7),
      q = makePlayer(0, 0);
    Object.assign(q, {
      pack: makePack()
        .fill(null)
        .map(() => ({ kind: 'stick', n: 12 })),
      hand: 0,
      gains: [],
      swing: 9,
    });
    q.pack[0] = { kind: 'pick', n: 1, wear: 60 };
    f.cell.fill(1);
    f.cell[10 * N + 10] = 0;
    f.cell[10 * N + 11] = 3;
    Object.assign(q, { x: 10.5 * C, z: 10.5 * C, face: Math.PI / 2 });
    for (let s = 0; s < 8; s += DT) MINE.stepDig(f, q, { hit: true }, DT);
    assert(f.cell[10 * N + 11] === 3 && q.events.includes('full'));
    return `120 levels, up to ${far} steps between ladders, slowest to make ${times.toFixed(0)} ms, ${JSON.stringify(seenOre)}`;
  },
  'trees drop things when hit, then rest'() {
    const seenKinds = {};
    for (const t of trees.filter((t, i) => i % 9 === 0)) {
      const a = [...Array(12).keys()]
        .map((k) => (k / 12) * TAU)
        .find((a) => {
          const x = t.x + Math.cos(a) * (t.r + 0.9),
            z = t.z + Math.sin(a) * (t.r + 0.9);
          return (
            Math.abs(W.height(x, z) - t.y) < 0.5 &&
            W.slope(x, z) < 0.6 &&
            W.height(x, z) > W.waterAt(x, z) &&
            !trees.some((o) => o !== t && Math.hypot(o.x - x, o.z - z) < o.r + 0.6) &&
            !finds.some((f) => Math.hypot(f.x - x, f.z - z) < 1.7) &&
            !fruit.some((f) => Math.hypot(f.x - x, f.z - z) < 1.7) &&
            !rocks.some((b) => Math.hypot(b.x - x, b.z - z) < 3)
          );
        });
      if (a === undefined) continue;
      const p = spot(t.x + Math.cos(a) * (t.r + 0.9), t.z + Math.sin(a) * (t.r + 0.9));
      p.face = Math.atan2(t.x - p.x, t.z - p.z);
      p.pack = makePack();
      loose.length = 0;
      t.rest = 0;
      t.hits = 0;
      play(
        p,
        (q, s) => ({ hit: Math.floor(s / 0.6) !== Math.floor((s - DT) / 0.6) }),
        1.9,
        () => loose.length > 0,
      );
      assert(loose.length > 0, `nothing fell from the ${t.kind} at ${t.x.toFixed(1)}, ${t.z.toFixed(1)}`);
      assert(p.struck.rest > 200);
      play(p, none, 4);
      for (const o of loose) {
        assert(o.still && Number.isFinite(o.x + o.y + o.z));
        seenKinds[o.kind] = (seenKinds[o.kind] || 0) + 1;
      }
      const n = loose.length;
      t.hits = 2;
      p.face = Math.atan2(t.x - p.x, t.z - p.z);
      play(p, (q, s) => ({ hit: s === 0 }), 0.5);
      assert(loose.length <= n, 'it needs a rest');
      t.rest = 0;
      t.hits = 0;
    }
    loose.length = 0;
    return JSON.stringify(seenKinds);
  },
  'this island makes sense'() {
    assert(dry(spot(W.SPAWN.x, W.SPAWN.z)) && W.slope(W.SPAWN.x, W.SPAWN.z) < 0.4, 'a dry place to land');
    assert(station(Object.assign(spot(W.SPAWN.x + 5, W.SPAWN.z + 1)))?.at === 'raft', 'the raft can be reached');
    for (const [i, c] of W.CHESTS.entries()) {
      const a = [...Array(16).keys()]
        .map((k) => (k / 16) * TAU)
        .find((a) => {
          const x = c.x + Math.cos(a) * 1.3,
            z = c.z + Math.sin(a) * 1.3;
          return (
            Math.abs(W.height(x, z) - W.height(c.x, c.z)) < 0.9 &&
            W.slope(x, z) < 1 &&
            (c.deep || W.height(x, z) > 0) &&
            !W.solids.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + 0.2)
          );
        });
      assert(a !== undefined, 'nowhere to stand by chest ' + i);
      for (const k of Object.keys(c.loot)) assert(ITEMS[k]);
    }
    // Walk from the raft to every chest, climbing and wading like a person would: head straight for it, and round things when stuck.
    const seek = (p, x, z, secs) => {
      let side = 0,
        best = 1e9,
        since = 0;
      const r = W.rng(6);
      return play(
        p,
        (q) => {
          const d = Math.hypot(q.x - x, q.z - z);
          if (d < best - 0.3) {
            best = d;
            since = 0;
          } else if ((since += DT) > 1.5) {
            side = (r() - 0.5) * 3;
            since = 0;
            best = d + 1;
          }
          const a = Math.atan2(z - q.z, x - q.x) + side;
          side *= 1 - DT * 0.5;
          if (q.stamina < 25 && q.mode === 'ground') return none;
          return { x: Math.cos(a), z: Math.sin(a), jump: r() < 0.01 };
        },
        secs,
        (q) => Math.hypot(q.x - x, q.z - z) < 1.8,
      );
    };
    for (const c of W.CHESTS) {
      let ok = false;
      for (let k = 0; k < 4 && !ok; k++) {
        const p = spot(W.SPAWN.x + k - 2, W.SPAWN.z - k);
        p.max = p.health = 200;
        ok = seek(p, c.x, c.z, 200);
      }
      assert(ok, `never reached the chest at ${c.x}, ${c.z}`);
    }
    if (LAVA) {
      const p = spot(W.POND.x + 1, W.POND.z, W.POND.level + 1),
        q = spot(W.POND.x + 1, W.POND.z, W.POND.level + 1);
      play(p, none, 1.2);
      assert(p.log.includes('sizzle') && p.log.includes('hurt') && p.health < 80, 'lava hurts');
      add(q.pack, 'embercharm');
      boons(q, 0);
      play(q, none, 1.2);
      assert(q.log.includes('sizzle') && !q.log.includes('hurt'), 'unless you carry the ember charm');
    }
    return ISLES[ID].name + ', ' + W.CHESTS.length + ' chests';
  },
  'axes give wood and picks break boulders'() {
    const give = (kind, list, want) => {
      let n = 0;
      for (const t of list) {
        const a = [...Array(12).keys()]
          .map((k) => (k / 12) * TAU)
          .find((a) => {
            const x = t.x + Math.cos(a) * (t.r + 0.8),
              z = t.z + Math.sin(a) * (t.r + 0.8);
            return (
              Math.abs(W.height(x, z) - t.y) < 0.6 &&
              W.slope(x, z) < 0.6 &&
              W.height(x, z) > W.waterAt(x, z) &&
              ![...trees, ...W.boulders].some((o) => o !== t && Math.hypot(o.x - x, o.z - z) < o.r + 1.4) &&
              !rocks.some((b) => Math.hypot(b.x - x, b.z - z) < 3)
            );
          });
        if (a === undefined) continue;
        const p = spot(t.x + Math.cos(a) * (t.r + 0.8), t.z + Math.sin(a) * (t.r + 0.8));
        p.face = Math.atan2(t.x - p.x, t.z - p.z);
        add(p.pack, kind);
        loose.length = 0;
        Object.assign(t, { rest: 0, logs: 0, hits: 0, cuts: 0, cracks: 0 });
        play(p, (q, s) => ({ hit: Math.floor(s / 0.6) !== Math.floor((s - DT) / 0.6) }), 4);
        assert(loose.filter((o) => o.kind === want).length >= 2, `no ${want} from the ${t.kind || 'boulder'}: ${p.log}`);
        assert(p.pack[0].wear < ITEMS[kind].uses);
        Object.assign(t, { rest: 0, logs: 0 });
        if (++n > 11) break;
      }
      assert(n > (list.length > 20 ? 3 : 0), 'only tried ' + n);
      return n;
    };
    const a = give(
        'axe',
        trees.filter((t) => t.kind !== 'fern' && t.kind !== 'banana'),
        'wood',
      ),
      b = give('pick', W.boulders, 'stone');
    loose.length = 0;
    return a + ' trees, ' + b + ' boulders';
  },
  'the hut can be lived in and moved about'() {
    const p = spot(0, 0),
      r = W.rng(12);
    p.room = H.newRoom();
    const room = p.room,
      set = (kind) => {
        p.pack = makePack();
        add(p.pack, kind);
      };
    for (const k of KINDS) assert(DRAWN.includes(k) && dots(k).some(Boolean), 'no picture of ' + k);
    assert.equal(DRAWN.length, KINDS.length);
    for (const t of room.things) assert(H.fits(room, t.kind, t.x, t.z, t.turn, t));
    let down = 0;
    for (let n = 0; n < 1500; n++) {
      const kinds = KINDS.filter((k) => ITEMS[k].place),
        kind = kinds[Math.floor(r() * kinds.length)];
      Object.assign(p, { x: 0.5 + r() * (H.W - 1), z: 0.5 + r() * (H.D - 1), y: 0, face: r() * TAU });
      set(kind);
      const s = H.spotIn(room, p, kind, Math.floor(r() * 4)),
        had = room.things.length;
      if (H.putIn(room, p, p.pack, p.pack.findIndex(Boolean), s)) {
        down++;
        assert(s.ok && room.things.length === had + 1 && p.pack.every((o) => !o));
      } else assert((!s.ok || B.oneOnly(room, kind)) && count(p.pack, kind) === 1);
      const t = room.things[Math.floor(r() * room.things.length)];
      if (r() < 0.6 && room.things.length > 6) {
        set('stick');
        p.pack = makePack();
        assert(H.takeUp(room, p, t) && count(p.pack, t.kind) === 1);
      } else if (t) H.shiftTo(room, p, t, H.spotIn(room, p, t.kind, Math.floor(r() * 4), t));
      for (const q of room.things) assert(H.fits(room, q.kind, q.x, q.z, q.turn, q), 'overlaps');
    }
    // Walking about: never through the walls or the furniture, and always able to leave.
    p.room = H.newRoom();
    Object.assign(p, { x: H.WAY.x, z: 0.8, y: 0, mode: 'ground' });
    let out = 0;
    for (let t = 0; t < 60 * 120; t++) {
      const a = Math.floor(t / 40) * 2.4;
      if (H.stepRoom(p.room, p, { ...none, x: Math.sin(a), z: Math.cos(a), run: t % 200 < 90 }, DT) === 'out') {
        out++;
        Object.assign(p, { x: H.WAY.x, z: 0.8, vx: 0, vz: 0 });
      }
      assert(p.x > 0.3 && p.x < H.W - 0.3 && p.z > 0 && p.z < H.D - 0.3);
      for (const q of p.room.things) {
        const [w, d] = H.size(q.kind, q.turn);
        assert(Math.abs(p.x - q.x) >= w / 2 + 0.19 || Math.abs(p.z - q.z) >= d / 2 + 0.19, 'walked into the ' + q.kind);
      }
    }
    Object.assign(p, { x: H.WAY.x, z: 1.5, vx: 0, vz: 0 });
    let left = false;
    for (let t = 0; t < 120 && !left; t++) left = H.stepRoom(p.room, p, { ...none, x: 0, z: -1 }, DT) === 'out';
    assert(left, 'could not walk out of the door');
    // Things from outside come in with everything still in them.
    const c = { kind: 'chest', x: 5, z: 25, y: 0, turn: 0, store: makePack() };
    add(c.store, 'pearl', 7);
    p.built = [c];
    assert(H.moveIn(p.room, p, c) && !p.built.length && count(p.room.things.at(-1).store, 'pearl') === 7);
    assert(!H.takeUp(p.room, p, p.room.things.at(-1)), 'a full chest stays put');
    set('bed');
    p.hand = p.pack.findIndex(Boolean);
    assert(!build(p) && p.events.includes('forhome'), 'beds do not go on the beach');
    return `${down} things put down`;
  },
  'falling costs a little, and nothing is lost for good'() {
    const r = W.rng(21);
    let falls = 0;
    for (let n = 0; n < 300; n++) {
      const p = spot(W.SPAWN.x, W.SPAWN.z);
      p.pack = makePack();
      p.max = 60 + 20 * Math.floor(r() * 11);
      p.health = 20;
      for (let k = 0; k < 14; k++) {
        const kind = KINDS[Math.floor(r() * KINDS.length)];
        add(p.pack, kind, 1 + Math.floor(r() * 14));
      }
      p.off[0] = { kind: 'torch', n: 1 };
      const had = {};
      for (const o of p.pack) if (o) had[o.kind] = (had[o.kind] || 0) + o.n;
      p.depth = n % 3 ? 0 : 9;
      hurt(p, 500);
      assert(p.woke && p.events.includes('died') && p.health >= Math.min(40, p.max) && p.health <= p.max / 2 + 11 && dry(p));
      BAG.wakeUp(p);
      assert(!p.woke && p.bags.length <= 1);
      const b = p.bags[0];
      for (const [k, v] of Object.entries(had)) {
        const now = count(p.pack, k);
        assert.equal(now + (b?.things[k] || 0), v, 'lost some ' + k);
        if (!BAG.material(k)) assert.equal(now, v, 'never takes ' + k);
        else assert(now >= v / 2);
      }
      assert.equal(p.off[0].kind, 'torch');
      if (b) {
        falls++;
        assert.equal(b.depth, p.depth);
        assert(BAG.openBag(p, b) > 0 && !p.bags.length);
        for (const [k, v] of Object.entries(had)) assert.equal(count(p.pack, k), v);
      }
    }
    // Four falls leave three bags, with everything still in them.
    const p = spot(W.SPAWN.x, W.SPAWN.z);
    p.pack = makePack();
    for (let k = 0; k < 4; k++) {
      p.pack.fill(null);
      add(p.pack, 'wood', 12);
      hurt(p, 500);
      BAG.wakeUp(p);
    }
    assert(p.bags.length === 3 && p.bags.reduce((s, b) => s + b.things.wood, 0) === 24);
    p.gentle = true;
    p.pack.fill(null);
    add(p.pack, 'wood', 12);
    hurt(p, 500);
    assert.equal(p.health, p.max);
    assert.equal(BAG.wakeUp(p), null);
    assert.equal(count(p.pack, 'wood'), 12);
    // Hearts come back by themselves only as far as three.
    const q = spot(W.SPAWN.x - 3, W.SPAWN.z - 6);
    q.max = 200;
    q.health = 20;
    q.calm = 0;
    play(q, none, 14);
    assert.equal(q.health, 20);
    play(q, none, 40);
    assert.equal(q.health, 40);
    q.gentle = true;
    play(q, none, 90);
    assert.equal(q.health, 200);
    const f = spot(W.SPAWN.x + 3 + 2.6, W.SPAWN.z - 2);
    f.max = 200;
    f.health = 20;
    f.calm = 0;
    play(f, none, 45);
    assert.equal(f.health, 100, 'a fire warms you to half');
    q.gentle = false;
    q.pack = makePack();
    add(q.pack, 'stew', 1);
    assert(eat(q, q.pack.findIndex(Boolean)) && q.extra === 40);
    hurt(q, 30);
    assert(q.extra === 10 && q.health === 200);
    hurt(q, 30);
    assert(q.extra === 0 && q.health === 180);
    return `${falls} bags left and fetched`;
  },
  'days pass, and the light with them'() {
    let last = SKY.light(0),
      dark = 0;
    for (let k = 1; k <= 20000; k++) {
      const l = SKY.light((k / 20000) % 1);
      assert(
        l.night >= 0 &&
          l.night <= 1 &&
          l.warm >= 0 &&
          l.warm <= 1 &&
          Math.abs(l.night - last.night) < 0.01 &&
          Math.abs(l.warm - last.warm) < 0.01,
        'the light jumped at ' + k / 20000,
      );
      if (l.night > 0.5) dark++;
      last = l;
    }
    assert(dark > 3500 && dark < 5500);
    const p = spot(W.SPAWN.x, W.SPAWN.z);
    for (let t = 0; t < 1201; t++) SKY.passTime(p, 1);
    assert(p.days === 1 && p.events.includes('nightfall') && p.events.includes('daybreak'));
    p.time = 0.8;
    SKY.sleep(p);
    assert(p.days === 2 && SKY.light(p.time).night < 0.01);
    return `dark for ${((dark / 20000) * 20).toFixed(1)} minutes in 20`;
  },
  'the journal always knows what is next, and the guide can be finished'() {
    const r = W.rng(5),
      titles = new Set();
    for (let n = 0; n < 4000; n++) {
      const p = spot(W.SPAWN.x, W.SPAWN.z);
      p.boat = Math.floor(r() * 3);
      p.deepest = Math.floor(r() * 26);
      for (const k of KINDS) if (r() < (n / 4000) * 1.2) p.seen[k] = 1;
      for (const k of Object.keys(J.PLACES)) if (r() < 0.6) p.seen['at:' + k] = 1;
      p.others = {};
      for (const k of R.KEYS) {
        const w = J.WHERE[k],
          v = Math.floor(r() * 4.5);
        if (w === ID) p.sites[k] = Math.min(3, v);
        else (p.others[w] ||= { sites: {} }).sites[k] = Math.min(3, v);
      }
      const g = J.goals(p);
      assert(g.length > 0 && g.every((o) => o.title && o.how && DRAWN.includes(o.pic) && !/undefined|NaN/.test(o.title + o.how)));
      titles.add(g[0].title);
    }
    for (const t of G.TIPS) assert(t.text.split(' ').length <= 8, t.text);
    const p = spot(W.SPAWN.x, W.SPAWN.z);
    assert.equal(G.stepGuide(p).pic, 'stick');
    add(p.pack, 'stick', 6);
    add(p.pack, 'fibre', 2);
    assert.equal(G.stepGuide(p).pic, 'bench');
    assert(
      make(
        p,
        RECIPES.find((q) => q.make === 'bench'),
      ),
    );
    G.stepGuide(p);
    assert.equal(p.guide, 2);
    p.built.push({ kind: 'bench' });
    G.stepGuide(p);
    assert.equal(p.guide, 3);
    p.seen.axe = 1;
    G.stepGuide(p);
    assert.equal(p.guide, 4);
    p.sites.hut = 1;
    assert.equal(G.stepGuide(p), null);
    assert(p.events.includes('guided'));
    return `${titles.size} different goals`;
  },
  'the deep mine is dangerous, but always warns you'() {
    let hits = 0,
      fell = 0,
      near = 0;
    for (const depth of [3, 8, 12, 17, 25])
      for (let n = 0; n < 6; n++) {
        const L = MINE.makeLevel(depth, n + 3),
          p = spot(0, 0),
          r = W.rng(depth * 50 + n);
        p.depth = depth;
        MINE.arrive(L, p, 'down');
        for (const o of [...L.planks, ...L.vents])
          assert([L.up, L.down].every((s) => Math.hypot(o.x - s.x, o.z - s.z) > 3) && MINE.stuff(L, o.x, o.z) < 0.1);
        assert(depth >= 11 ? L.planks.length : !L.planks.length);
        assert(depth >= 16 ? L.vents.length : !L.vents.length);
        for (let t = 0; t < 60 * 90; t++) {
          const a = Math.floor(t / 50) * 2.4 + n,
            w = p.health;
          MINE.stepMine(L, p, { ...none, x: Math.sin(a), z: Math.cos(a) }, DT);
          p.health = 100;
          p.max = 100;
          const e = MINE.stepDanger(L, p, DT, r);
          if (e === 'fall') {
            fell++;
            MINE.arrive(L, p, 'down');
          }
          if (p.health < 100) {
            hits++;
            assert.equal(p.health, 80, 'one heart at a time');
          }
        }
        if (depth < 8) assert(!p.events.some((e) => ['rumble', 'crash', 'creak', 'hiss'].includes(e)));
        else assert(p.events.filter((e) => e === 'crash').length <= p.events.filter((e) => e === 'rumble').length);
        if (depth === 12) near += p.events.filter((e) => e === 'creak').length;
      }
    assert(hits > 3, `only ${hits} hits`);
    for (const depth of [11, 18]) {
      const L = MINE.makeLevel(depth, 4),
        o = L.planks[0],
        p = spot(0, 0);
      Object.assign(p, { x: o.x, z: o.z, y: 0 });
      let secs = 0,
        e = null;
      while (!e && secs < 3) {
        e = MINE.stepDanger(L, p, DT, () => 0.5);
        secs += DT;
      }
      assert(e === 'fall' && secs > 0.7 && p.events[0] === 'creak' && p.health === 100, 'planks creak, then give way');
      Object.assign(p, { x: o.x, z: o.z, events: [] });
      o.t = 0;
      for (let k = 0; k < 20; k++) MINE.stepDanger(L, p, DT, () => 0.5);
      p.x += 3;
      for (let k = 0; k < 60; k++) assert(!MINE.stepDanger(L, p, DT, () => 0.5), 'time to step off');
      fell++;
    }
    {
      const L = MINE.makeLevel(18, 4),
        v = L.vents[0],
        p = spot(0, 0);
      Object.assign(p, { x: v.x, z: v.z, y: 0 });
      L.next = 99;
      let at = 0;
      L.time = MINE.BEAT - DT;
      for (let t = 0; t < 3 && p.health === 100; t += DT) {
        MINE.stepDanger(L, p, DT, () => 0.5);
        at = t;
      }
      assert(p.health === 80 && at >= 0.95 && p.events[0] === 'hiss', 'steam hisses for a second first');
    }
    return `hit ${hits} times in 45 minutes of blundering about`;
  },
  'nothing is short of room to lie about'() {
    if (ID === 'fire') assert(finds.filter((f) => f.kind === 'obsidian').length >= 15, 'obsidian');
    assert(
      !RECIPES.some(
        (q) =>
          q.from['@fish'] &&
          (() => {
            const p = spot(W.SPAWN.x, W.SPAWN.z);
            add(p.pack, 'goldcarp', 5);
            for (const [k, n] of Object.entries(q.from)) if (k !== '@fish') add(p.pack, k, n);
            return ready(p, q);
          })(),
      ),
      'golden carp are never cooked',
    );
  },
  'the hut is a proper base'() {
    const p = spot(0, 0);
    p.room = H.newRoom();
    p.inside = true;
    const stash = B.stationIn(p, 'stash'),
      give = (need) => Object.entries(need).forEach(([k, n]) => assert.equal(add(stash.store, k, n), n));
    for (const kind of ['bench', 'furnace', 'stove']) {
      p.pack = makePack();
      add(p.pack, kind);
      const i = p.pack.findIndex(Boolean),
        at = { x: { bench: 2, furnace: 5, stove: 8 }[kind], z: 5, turn: 0, ok: true };
      assert(H.putIn(p.room, p, p.pack, i, at));
      add(p.pack, kind);
      assert(!H.putIn(p.room, p, p.pack, p.pack.findIndex(Boolean), { ...at, z: 7 }) && p.events.includes('oneonly'), 'only one ' + kind);
    }
    p.pack = makePack();
    const [bench, furnace, stove] = ['bench', 'furnace', 'stove'].map((k) => B.stationIn(p, k)),
      axe = RECIPES.find((q) => q.make === 'copperaxe'),
      bar = RECIPES.find((q) => q.make === 'copperbar'),
      stew = RECIPES.find((q) => q.make === 'bakedyam');
    // Stations use the stash, but only from inside.
    give({ wood: 2, copperbar: 3 });
    p.inside = false;
    assert(!make(p, axe, bench));
    p.inside = true;
    assert(make(p, axe, bench) && count(p.pack, 'copperaxe') === 1 && !count(stash.store, 'copperbar') && !count(stash.store, 'wood'));
    for (const t of [stash, bench, furnace, stove])
      while (B.upgradeNeed(t)) {
        const n = B.upgradeNeed(t),
          was = B.levelOf(t);
        assert(!buy(p, n), 'upgrades are not free');
        give(n);
        assert(buy(p, n));
        B.raise(p, t);
        assert.equal(B.levelOf(t), was + 1);
      }
    assert(stash.store.length === 90 && stash.store.every((o) => !o) && p.perks.includes('kitchen'));
    assert.deepEqual(B.cost(axe, bench), { wood: 2, copperbar: 2 });
    p.pack[p.pack.findIndex((o) => o?.kind === 'copperaxe')].wear = 3;
    assert(
      mend(
        p,
        p.pack.findIndex((o) => o?.kind === 'copperaxe'),
        bench,
      ),
      'mending is free',
    );
    give({ copper: 4, coal: 2, yam: 1 });
    assert(make(p, bar, furnace) && make(p, bar, furnace) && make(p, stew, stove));
    let secs = 0;
    while (furnace.job.n && secs < 60) {
      stepJobs(p, 0.1);
      secs += 0.1;
    }
    assert(furnace.job.done === 4 && Math.abs(secs - timeOf('copperbar')) < 0.5 && stove.job.done === 1, 'twice as fast, two bars each');
    add(p.pack, 'skewer');
    p.health = 10;
    eat(
      p,
      p.pack.findIndex((o) => o?.kind === 'skewer'),
    );
    assert.equal(p.buff.left, ITEMS.skewer.lasts * 2);
    // Putting things away keeps tools and food in the bag. Old huts get a stash from their chest.
    p.pack = makePack();
    for (const [k, n] of [
      ['wood', 20],
      ['axe', 1],
      ['mango', 3],
    ])
      add(p.pack, k, n);
    assert(
      B.toStash(p, p.pack, BAG.material) === 20 &&
        count(p.pack, 'axe') === 1 &&
        count(p.pack, 'mango') === 3 &&
        count(stash.store, 'wood') === 20,
    );
    const old = {
      wall: 0,
      floor: 0,
      version: 0,
      things: [
        { kind: 'bed', x: 1.25, z: 1.5, turn: 0 },
        { kind: 'chest', x: 3.25, z: 0.75, turn: 0, store: makePack() },
        { kind: 'chest', x: 4.5, z: 0.5, turn: 0, store: makePack() },
      ],
    };
    add(old.things[1].store, 'pearl', 9);
    H.settle(old);
    assert(
      old.things.length === 3 &&
        count(old.things.find((t) => t.kind === 'stash').store, 'pearl') === 9 &&
        old.things.every((t) => H.fits(old, t.kind, t.x, t.z, t.turn, t)),
    );
  },
  'rain comes now and then, and helps'() {
    let wet = 0,
      two = 0,
      secs = 0;
    for (let d = 0; d < 2000; d++) {
      if (SKY.wetDay(d)) wet++;
      if (SKY.wetDay(d) && SKY.wetDay(d + 1)) two++;
    }
    let last = 0;
    for (let k = 0; k < 40000; k++) {
      const v = SKY.rain(Math.floor(k / 400), (k % 400) / 400);
      assert(v >= 0 && v <= 1);
      if (v > 0.5) secs += 3;
      last = v;
    }
    assert(!two && wet > 300 && wet < 500, `${wet} wet days in 2000`);
    const c = (rain) => {
      const p = spot(W.SPAWN.x, W.SPAWN.z);
      p.rain = rain;
      return p;
    };
    assert(c(1).rain === 1);
    return `${((wet / 2000) * 100).toFixed(0)}% of days, ${(secs / 60 / 100).toFixed(1)} minutes a day on average`;
  },
  'hot air lifts the ember sail, and moonflowers shut by day'() {
    const up = (perk) => {
      const h = HEAT[0],
        p = spot(h.x, h.z, h.y + 5);
      p.perks = perk ? ['forge'] : [];
      p.mode = 'glide';
      p.stamina = 60;
      let top = p.y;
      play(p, { jumpHeld: true }, 2, (q) => {
        q.x = h.x;
        q.z = h.z;
        q.vx = q.vz = 0;
        top = Math.max(top, q.y);
        return q.mode !== 'glide';
      });
      return [top - h.y, p.stamina];
    };
    const [high, left] = up(true),
      [low] = up(false);
    assert(high > 11 && high < 15 && low < 5.2 && left >= 55, `${high} ${low} ${left}`);
    const moon = finds.filter((f) => f.kind === 'moonflower');
    assert(moon.length >= (ID === 'ring' ? 3 : 7) && moon.every((f) => f.night), moon.length + ' moonflowers');
    const f = moon[0],
      p = spot(f.x + 0.3, f.z);
    hours.night = 0;
    assert(nearest(p)?.thing !== f);
    hours.night = 1;
    assert.equal(nearest(p)?.thing, f);
    hours.night = 0;
    return `up ${high.toFixed(0)} from the campfire`;
  },
  'you can dive to the reef and always come back'() {
    if (ID !== 'ring') {
      const p = spot(W.SPAWN.x, W.SPAWN.z);
      assert(!canDive(p));
      return;
    }
    const R_ = W.REEF,
      sink = (perk) => {
        const p = spot(R_.x, R_.z, -1);
        p.mode = 'swim';
        p.y = -1.05;
        if (perk) p.perks = ['shack'];
        step(p, { ...none, drop: true }, DT);
        return p;
      };
    assert(sink(false).mode === 'swim' && sink(true).mode === 'dive', 'the shack teaches you');
    // Down to the bottom of the hole and back on one breath, with time to spare.
    const p = sink(true);
    let secs = 0;
    while (p.y > W.height(p.x, p.z) + 0.3 && secs < 20) {
      step(p, { ...none, dropHeld: true }, DT);
      secs += DT;
    }
    assert(p.y < -9 && secs < 5 && p.breath > 70, `bottom at ${p.y.toFixed(1)} after ${secs.toFixed(1)} s`);
    for (let t = 0; t < 1; t += DT) step(p, none, DT);
    assert(p.y < -8.5, 'he hangs where he is');
    while (p.mode === 'dive' && secs < 40) {
      step(p, { ...none, jumpHeld: true }, DT);
      secs += DT;
    }
    assert(p.mode === 'swim' && p.health === 100);
    for (let t = 0; t < 3; t += DT) step(p, none, DT);
    assert.equal(p.breath, 100);
    // Out of air: up he goes, one heart worse off, never dead.
    for (const health of [100, 30, 20]) {
      const q = sink(true);
      q.health = health;
      let t = 0;
      while (q.mode === 'dive' && t < 60) {
        q.calm = 0; // no healing while we measure
        step(q, { ...none, dropHeld: true }, DT);
        t += DT; //
      }
      assert(q.mode === 'swim' && t > 19 && t < 25 && q.health === Math.max(20, health - 20) && !q.woke, `${q.mode} ${t} ${q.health}`);
    }
    const tide = sink(true);
    tide.buoyant = 0;
    for (let t = 0; t < 40; t += DT) step(tide, { ...none, dropHeld: true }, DT);
    assert(tide.breath === 100, 'sea soup lets you stay for ever');
    // Blundering about for ten minutes never gets him stuck or through the floor.
    const b = sink(true),
      r = W.rng(9);
    let k = null;
    for (let i = 0; i < 60 * 600; i++) {
      if (i % 40 === 0)
        k = { ...none, x: r() * 2 - 1, z: r() * 2 - 1, run: r() < 0.3, dropHeld: r() < 0.4, jumpHeld: r() < 0.2, drop: r() < 0.5 };
      if (Math.hypot(b.x - R_.x, b.z - R_.z) > R_.r) ((k.x = R_.x - b.x), (k.z = R_.z - b.z));
      step(b, k, DT);
      b.health = 100;
      assert(Number.isFinite(b.x + b.y + b.z) && b.y >= W.height(b.x, b.z) - 0.01 && (b.mode !== 'dive' || b.y <= -1), `${b.mode} ${b.y}`);
    }
    // Everything down there can be reached.
    for (const f of finds.filter((q) => q.deep)) {
      const q = spot(f.x + 0.4, f.z, -5);
      Object.assign(q, { mode: 'dive', y: f.y + 0.3 });
      q.pack = makePack();
      hours.night = 0;
      stepPick(q, { ...none, pick: true }, DT);
      assert(count(q.pack, f.kind) === 1, 'cannot pick up the ' + f.kind);
      f.gone = 0;
    }
    for (const c of W.CHESTS.filter((q) => q.deep)) assert(W.height(c.x, c.z) < -2.5 && Object.keys(c.loot).every((k) => ITEMS[k]));
    return `${finds.filter((q) => q.deep).length} things on the bottom, hole ${(-W.height(R_.x, R_.z)).toFixed(0)} deep`;
  },
  'piles move about without losing or making anything'() {
    const r = W.rng(4),
      bag = makePack(),
      box = makePack(),
      off = [null],
      c = { o: null },
      bags = [bag, box, off],
      total = () => {
        const t = {};
        for (const o of [...bag, ...box, ...off, c.o])
          if (o) {
            assert(o.n > 0 && o.n <= stackOf(o.kind), 'too big a pile');
            t[o.kind] = (t[o.kind] || 0) + o.n;
          }
        return JSON.stringify(Object.entries(t).sort());
      };
    for (const [k, n] of [
      ['stick', 30],
      ['stone', 25],
      ['mango', 14],
      ['axe', 1],
      ['torch', 2],
      ['bench', 1],
    ])
      add(bag, k, n);
    const was = total();
    for (let n = 0; n < 20000; n++) {
      const b = bags[Math.floor(r() * 3)],
        i = Math.floor(r() * b.length);
      if (r() < 0.75) clickSlot(c, b, i, r() < 0.4);
      else if (r() < 0.6) sendSlot(b, i, [[bags[Math.floor(r() * 2)], 0, 30]]);
      else swap(bag, Math.floor(r() * 30), Math.floor(r() * 10), r() < 0.5);
      if (n % 50 === 0) assert.equal(total(), was);
    }
  },
  'every ruin can be rebuilt, and does its job'() {
    const out = [];
    for (const s of R.SITES) {
      const p = spot(s.x + s.sign[0] * 1.2, s.z + s.sign[1] * 1.2);
      if (s.key === 'lift') p.y = W.CAVE.floor;
      play(p, none, 0.5);
      let got = null;
      for (let a = 0; a < 24 && !got; a++)
        for (const d of [1, 0.8, 0.6]) {
          const x = s.x + Math.cos((a / 24) * TAU) * s.reach * d,
            z = s.z + Math.sin((a / 24) * TAU) * s.reach * d,
            y = s.key === 'lift' ? W.CAVE.floor : W.height(x, z);
          const q = R.siteNear({ x, y, z, sites: {} });
          if (q?.key === s.key && W.solids.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + 0.3)) {
            got = q;
            break;
          }
        }
      assert(got, 'cannot get near the ' + s.key);
      const X = s.x + s.sign[0],
        Z = s.z + s.sign[1];
      assert(
        R.siteNear({ sites: {}, x: X, z: Z, y: s.key === 'lift' ? W.CAVE.floor : W.height(X, Z) })?.key === s.key,
        'the signpost of the ' + s.key + ' is out of reach',
      );
      for (let k = 0; k < 3; k++) {
        assert(!R.build(p, s), 'nothing is free');
        for (const [kind, n] of Object.entries(R.needs(p, s))) {
          assert(ITEMS[kind], kind);
          assert.equal(add(p.pack, kind, n), n);
        }
        assert(R.build(p, s) && p.pack.every((o) => !o) && R.stage(p, s.key) === k, 'work takes time');
        assert(!R.build(p, s) && R.working(p, s.key) === R.BUILD_TIME[k]);
        R.stepWorks(p, R.BUILD_TIME[k] - 1);
        assert(R.stage(p, s.key) === k, 'not yet');
        R.stepWorks(p, 1.1);
        assert(R.stage(p, s.key) === k + 1 && !R.working(p, s.key));
      }
      assert(R.finished(p, s.key) && heartsOf(p) === 4 && !R.build(p, s) && p.events.includes('restored'));
      if (s.perk) assert(p.perks.includes(s.key));
      if (s.key === 'hut') {
        assert(p.room.things.some((t) => t.kind === 'bed'));
        p.health = 5;
        R.rest(p);
        boons(p, 1);
        assert(p.health === p.max && p.thrift < 1);
      }
      if (s.key === 'garden') {
        for (let i = 0; i < 6; i++) {
          const b = R.bedAt(i);
          assert.equal(R.bedNear({ ...p, x: b.x, z: b.z }), i);
        }
        for (const kind of Object.keys(R.CROPS)) {
          p.pack = makePack();
          add(p.pack, kind, 1);
          assert(R.plant(p, 0, kind) && !R.pick(p, 0) && !R.plant(p, 0, kind));
          R.growBeds(p, R.CROPS[kind].secs + 1);
          assert(R.pick(p, 0) && count(p.pack, kind) === R.CROPS[kind].n && !p.beds[0]);
        }
      }
      if (s.key === 'hall') {
        add(p.pack, 'axe');
        p.pack[0].wear = 0;
        assert(R.mendAll(p) === 1 && p.pack[0].wear === ITEMS.axe.uses && !R.mendAll(p));
      }
      out.push(s.key);
    }
    return out.join(', ');
  },
  'saving brings everything back, and survives rubbish'() {
    const box = () => {
        const m = new Map();
        return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m };
      },
      clean = () => {
        for (const f of [...finds, ...fruit]) f.gone = 0;
        for (const t of trees) t.rest = 0;
        rocks.forEach((b) => {
          b.on = true;
        });
        loose.length = 0;
      };
    clean();
    const a = spot(3, 25);
    Object.assign(a, { health: 65, max: 140, stones: 11 });
    a.pack = makePack();
    add(a.pack, 'stick', 15);
    add(a.pack, 'mango', 2);
    add(a.pack, 'axe');
    a.pack.find((o) => o?.kind === 'axe').wear = 33;
    a.hand = 2;
    a.deepest = 6;
    a.built = [
      { kind: 'bench', x: 6, z: 25, y: 0, turn: 1 },
      { kind: 'furnace', x: 9, z: 25, y: 0, turn: 1, job: { make: 'copperbar', n: 3, left: 4, done: 1 } },
      { kind: 'chest', x: 12, z: 25, y: 0, turn: 1, store: makePack() },
    ];
    add(a.built[2].store, 'pearl', 5);
    Object.assign(a, {
      boat: 1,
      buff: { kind: 'curry', left: 50 },
      hearth: { job: { make: 'stew', n: 1, left: 30, done: 0 } },
      others: { ring: { x: 10, z: 40, opened: [0] } },
    });
    finds[3].gone = 100;
    finds[5].gone = 20;
    fruit[2].gone = 90;
    trees[7].rest = 200;
    rocks[1].on = false;
    loose.push({ kind: 'clay', x: 5, z: 24, y: 0, vx: 0, vy: 0, vz: 0, age: 1 });
    a.off[0] = { kind: 'torch', n: 1 };
    a.sites = { hut: 3, garden: 3, gate: 1 };
    a.perks = ['shack'];
    a.room = H.newRoom();
    add(a.room.things[1].store, 'clay', 9);
    a.room.wall = 2;
    a.room.things.push({ kind: 'furnace', x: 6, z: 5, turn: 1, job: { make: 'ironbar', n: 2, left: 5, done: 0 } });
    a.beds = [{ kind: 'yam', left: 80 }, null, { kind: 'fibre', left: 20 }, null, null, null];
    Object.assign(a, {
      time: 0.8,
      days: 3,
      bank: 4,
      extra: 20,
      seen: { axe: 1, 'at:summit': 1 },
      guide: 2,
      tips: ['pick'],
      bags: [
        { isle: 'ring', x: 5, z: 6, depth: 0, things: { wood: 4 } },
        { isle: 'home', x: 0, z: 0, depth: 9, things: { coal: 2 } },
      ],
    });
    const s = box(),
      text = saveText(a, 1000000);
    s.setItem(KEY, text);
    clean();
    const b = spot(34, 36);
    b.pack = makePack();
    assert(unpack(text, b, 1000000 + 50000));
    assert(
      Math.abs(b.x - 3) < 0.02 &&
        Math.abs(b.z - 25) < 0.02 &&
        b.health === 65 &&
        b.max === 100 && // three, and two finished ruins
        b.stones === 11 &&
        count(b.pack, 'stick') === 15 &&
        count(b.pack, 'mango') === 2 &&
        JSON.stringify(b.pack) === JSON.stringify(a.pack) &&
        b.hand === 2 &&
        b.deepest === 6 &&
        b.built.length === 3 &&
        b.built[0].y === W.height(6, 25),
    );
    assert(
      b.off[0].kind === 'torch' &&
        b.sites.hut === 3 &&
        b.sites.gate === 1 &&
        b.perks[0] === 'shack' &&
        count(b.room.things[1].store, 'clay') === 9 &&
        b.room.wall === 2 &&
        b.room.things[2].turn === 1 &&
        b.room.things[2].job.done === 2 &&
        b.beds[0].left === 30 &&
        b.beds[2].left === 0 &&
        !b.beds[1],
      'the ruins, the garden and the off-hand come back',
    );
    assert(b.built[1].job.done === 4 && !b.built[1].job.n, 'the furnace went on working: ' + JSON.stringify(b.built[1].job));
    assert(
      count(b.built[2].store, 'pearl') === 5 &&
        b.boat === 1 &&
        b.buff.left === 50 &&
        b.hearth.job.done === 1 &&
        b.others.ring.opened[0] === 0,
    );
    assert(
      b.time === 0.8 &&
        b.days === 3 &&
        b.bank === 4 &&
        b.extra === 20 &&
        b.seen.axe &&
        b.seen['at:summit'] &&
        b.guide === 2 &&
        b.tips.join() === 'pick' &&
        b.bags.length === 2 &&
        b.bags[0].things.wood === 4 &&
        b.bags[1].depth === 9,
      'time, journal, guide and bags come back',
    );
    assert.equal(isleOf(text), 'home');
    a.sailing = 'ring';
    assert.equal(isleOf(saveText(a)), 'ring');
    a.sailing = null;
    for (const bad of ['', '{', 'null', '{"isle":"constructor"}', '{"isle":7}']) assert.equal(isleOf(bad), 'home');
    {
      const v9 = JSON.stringify({
          v: 1,
          at: 1000000,
          x: 3,
          z: 25,
          inside: false,
          health: 65,
          max: 100,
          stones: 2,
          pack: [
            ['stick', 4],
            ['axe', 1, 20],
          ],
          hand: 1,
          deepest: 3,
          built: [['bench', 6, 25, 1]],
          gone: [[3, 100]],
          fruit: [],
          trees: [],
          rocks: '1'.repeat(rocks.length),
          loose: [],
        }),
        o = spot(34, 36);
      assert(
        unpack(v9, o, 1000000) &&
          o.built.length === 1 &&
          count(o.pack, 'stick') === 4 &&
          o.pack[1].wear === 20 &&
          finds[3].gone === 100 &&
          o.boat === 0 &&
          o.guide === G.TASKS.length &&
          !o.bags.length &&
          o.time > 0,
        'saves from before the islands still work',
      );
      assert(unpack(text, b, 1000000 + 50000));
    }
    assert(
      finds[3].gone === 50 &&
        finds[5].gone === 0 &&
        fruit[2].gone === 40 &&
        trees[7].rest === 150 &&
        !rocks[1].on &&
        rocks[0].on &&
        loose.length === 1,
      'the island is as you left it, and grew while you were away',
    );
    // Saved while climbing, gliding, swimming or in the cave
    const c = spot(-14, -7);
    c.y = W.CAVE.floor;
    assert.equal(saveText(c, 5), saveText(c, 5));
    const d = spot(0, 0);
    d.pack = makePack();
    unpack(saveText(c), d);
    assert(W.inCave(d.x, d.y, d.z), 'wakes in the cave, not on its roof');
    const g = spot(20, 30);
    play(g, none, 0.2);
    g.mode = 'glide';
    g.y += 9;
    g.x = 60;
    unpack(saveText(g), d);
    assert(dry(d) && Math.hypot(d.x - 20, d.z - 30) < 1, 'wakes at the last safe spot');
    const m = spot(0, 0);
    m.shelter = { x: W.SHAFT.x + 1.1, z: W.SHAFT.z + 1.1 };
    m.x = 5;
    m.z = 5;
    unpack(saveText(m), d);
    assert(W.inCave(d.x, d.y, d.z) && Math.hypot(d.x - W.SHAFT.x, d.z - W.SHAFT.z) < 2, 'saved down the mine: wakes by the shaft');
    // Rubbish must never crash, and never give a broken game
    const r = W.rng(8),
      junk = [
        null,
        -1,
        1e99,
        NaN,
        'x',
        '__proto__',
        [],
        {},
        [[]],
        [['stick', 1e9]],
        [['constructor', 3]],
        [['axe', 1, -5]],
        [['bench', 1e9, 'x']],
        [['axe', 5]],
        [[1e9, 5]],
        true,
        '1'.repeat(23),
      ];
    let good = 0;
    for (let n = 0; n < 3000; n++) {
      let bad;
      if (n % 3) {
        const whole = JSON.parse(text),
          o = whole;
        for (let k = 0; k < 1 + r() * 4; k++) {
          const o = r() < 0.6 ? (whole.isles?.home && typeof whole.isles.home === 'object' ? whole.isles.home : whole) : whole,
            keys = Object.keys(o);
          o[keys[Math.floor(r() * keys.length)]] = junk[Math.floor(r() * junk.length)];
        }
        bad = JSON.stringify(o);
      } else {
        const i = Math.floor(r() * text.length);
        bad = text.slice(0, i) + (r() < 0.5 ? '' : String.fromCharCode(32 + r() * 90)) + text.slice(i + 1 + r() * 9);
      }
      const p = spot(34, 36);
      p.pack = makePack();
      if (unpack(bad, p, 2000000)) good++;
      assert(
        Number.isFinite(p.x + p.y + p.z + p.health + p.max + p.stones) &&
          p.health >= 20 &&
          p.health <= p.max &&
          p.max <= 300 &&
          p.max >= 60 &&
          (p.pack.length === SLOTS || p.pack.length === MORE) &&
          p.pack.every(
            (o) => !o || (Object.hasOwn(ITEMS, o.kind) && o.n > 0 && o.n <= stackOf(o.kind) && (!ITEMS[o.kind].uses || o.wear >= 0)),
          ) &&
          p.off.length === 1 &&
          (!p.room ||
            (p.room.wall in H.WALLS &&
              p.room.floor in H.FLOORS &&
              p.room.things.every(
                (t) =>
                  ITEMS[t.kind].place &&
                  H.fits(p.room, t.kind, t.x, t.z, t.turn, t) &&
                  (t.kind !== 'chest' || t.store.length === SLOTS) &&
                  (t.kind !== 'stash' || t.store.length === SLOTS * (t.level || 1)) &&
                  (t.level || 1) <= 3,
              ))) &&
          (!p.beds || (p.beds.length === 6 && p.beds.every((b) => !b || (R.CROPS[b.kind] && b.left >= 0)))) &&
          Object.values(p.sites).every((v) => v >= 0 && v <= 3 && v % 1 === 0) &&
          p.perks.every((k) => R.KEYS.includes(k)) &&
          p.time >= 0 &&
          p.time < 1 &&
          p.bank >= 0 &&
          p.extra >= 0 &&
          p.extra <= 40 &&
          p.guide >= 0 &&
          p.guide <= G.TASKS.length &&
          p.bags.length <= 3 &&
          p.bags.every(
            (b) =>
              ISLES[b.isle] && Number.isFinite(b.x + b.z + b.depth) && Object.entries(b.things).every(([k, v]) => BAG.material(k) && v > 0),
          ) &&
          J.goals(p).length > 0 &&
          p.hand >= 0 &&
          p.hand < HOT &&
          p.built.every(
            (b) =>
              ITEMS[b.kind].place &&
              Number.isFinite(b.x + b.y + b.z + b.turn) &&
              (!b.job || (b.job.n + b.job.done > 0 && b.job.left > 0)) &&
              (b.kind !== 'chest' || b.store.length === SLOTS),
          ),
        'broke on ' + bad.slice(0, 200),
      );
      if (n % 40 === 0) play(p, { x: 1, z: 0 }, 0.3);
    }
    const x = box();
    x.setItem(KEY, '{oops');
    const e = spot(34, 36);
    assert.equal(restore(x, e), 'broken');
    assert.equal(x.getItem(SPARE), '{oops', 'the unreadable save is kept');
    assert.equal(restore(box(), e), 'none');
    e.pack = makePack();
    assert(store(x, e) && restore(x, e) === 'back' && forget(x) && restore(x, e) === 'none' && x.getItem(SPARE));
    assert.equal(
      store(
        {
          setItem() {
            throw new Error('full');
          },
        },
        e,
      ),
      false,
    );
    assert.equal(
      restore(
        {
          getItem() {
            throw new Error('no');
          },
        },
        e,
      ),
      'none',
    );
    clean();
    return `${text.length} letters long; ${good} of 3000 damaged saves were still usable`;
  },
  'the camera keeps you in view, softly'() {
    // Films someone as they walk, and counts: time hidden, time hidden with no window open, fastest turn, changes of turning direction.
    const film1 = (c, p, r) => {
      const was = c.yaw,
        w0 = c.turn;
      film(c, p, DT);
      r.n++;
      const seen = W.inCave(p.x, p.y + 0.5, p.z) || sees(p.x, p.y, p.z, c.yaw, c.pitch);
      if (!seen) {
        r.hid++;
        r.run++;
        if (c.open < 0.5) r.blind++;
        r.worst = Math.max(r.worst, r.run);
      } else r.run = 0;
      const v = Math.abs(c.yaw - was) / DT;
      r.fast = Math.max(r.fast, v);
      r.jerk = Math.max(r.jerk, Math.abs(c.turn - w0) / DT);
      if (Math.abs(c.turn) > 0.1 && Math.sign(c.turn) !== r.way) {
        if (r.way) r.flips++;
        r.way = Math.sign(c.turn);
      }
    };
    const fresh = () => ({ n: 0, hid: 0, run: 0, worst: 0, blind: 0, fast: 0, jerk: 0, way: 0, flips: 0 }),
      out = [];
    for (const way of [1, -1]) {
      const ring = way > 0 ? feet : [...feet].reverse(),
        p = spot(ring[0].x, ring[0].z),
        c = makeCam(),
        r = fresh();
      for (let i = 0; i < 300; i++) film(c, p, DT);
      let fixed = 0;
      for (const f of ring.slice(1)) {
        const x = f.x - f.ux * 1.5,
          z = f.z - f.uz * 1.5;
        play(
          p,
          (q) => {
            film1(c, q, r);
            if (!sees(q.x, q.y, q.z, Math.PI / 4, 0.56)) fixed++;
            return toward(q, x, z);
          },
          12,
          (q) => Math.hypot(q.x - x, q.z - z) < 1,
        );
      }
      out.push(
        `round the mountain: hidden ${((r.hid / r.n) * 100).toFixed(1)}% (v3: ${((fixed / r.n) * 100).toFixed(0)}%), longest ${(r.worst * DT).toFixed(1)} s, never shown ${((r.blind / r.n) * 100).toFixed(1)}%, fastest ${(r.fast * 57.3).toFixed(0)} deg/s, jerk ${r.jerk.toFixed(1)}, ${r.flips} changes of direction in ${(r.n * DT).toFixed(0)} s`,
      );
      assert(r.fast <= TOP_SPEED + 1e-6, 'turned too fast');
    }
    const all = fresh();
    for (let n = 0; n < 12; n++) {
      const g = W.rng(n * 31 + 5),
        p = spot((g() - 0.5) * 80, (g() - 0.5) * 80),
        c = makeCam();
      for (let i = 0; i < 300; i++) film(c, p, DT);
      let f = 1,
        s = 0,
        until = 0;
      all.way = all.run = 0;
      play(
        p,
        (q, t) => {
          film1(c, q, all);
          if (t > until) {
            until = t + 0.5 + g() * 3;
            f = Math.floor(g() * 3) - 1;
            s = Math.floor(g() * 3) - 1;
          }
          return { ...heading(c, f, s), run: g() < 0.5, jumpHeld: false };
        },
        90,
      );
    }
    out.push(
      `wandering: hidden ${((all.hid / all.n) * 100).toFixed(1)}%, longest ${(all.worst * DT).toFixed(1)} s, never shown ${((all.blind / all.n) * 100).toFixed(1)}%, fastest ${(all.fast * 57.3).toFixed(0)}, ${((all.flips / (all.n * DT)) * 60).toFixed(1)} changes a minute`,
    );
    // Up and down by hand: it answers in the same frame, reaches both ends, and comes straight back off them.
    for (const inside of [false, true]) {
      const c = makeCam(),
        p = spot(0, 25),
        run = (n) => {
          for (let i = 0; i < n; i++) inside ? indoors(c, DT) : film(c, p, DT);
        };
      run(200);
      const was = c.pitch;
      steer(c, 0, 0.1);
      assert(Math.abs(c.pitch - was - 0.1) < 1e-6, 'the tilt lagged behind the hand');
      run(100);
      assert(Math.abs(c.pitch - was - 0.1) < 0.02, 'the tilt slid away again');
      for (const way of [1, -1]) {
        for (let i = 0; i < 40; i++) steer(c, 0, way * 0.1);
        run(60);
        const end = c.pitch;
        assert(Math.abs(end - (way > 0 ? c.top : c.low)) < 0.01, 'could not tilt all the way');
        steer(c, 0, way * -0.1);
        run(60);
        assert(Math.abs(end - c.pitch - way * 0.1) < 0.02, 'the tilt stuck at its end');
      }
    }
    return out.join('\n      ');
  },
  'the village: roofs to climb, a lion to catch, and Gran to convince'() {
    if (!V.HERE) return 'no village here';
    const { rumble: L, TALE, people } = V,
      fresh = (tale, x, z, y) => {
        const p = spot(x, z, y);
        Object.assign(p, { tale, time: 0.2, days: 1, gifts: {}, events: [] });
        V.resetVillage(p);
        return p;
      },
      out = [];
    for (const f of finds) assert(!W.onHouse(f.x, f.z), f.kind + ' lies on a house');
    for (const b of rocks) assert(!W.onHouse(b.x, b.z), 'a glow rock stands on a house');
    // Every roof can be climbed from every side, and stood on. The lion gets up in one bound.
    for (const [i, [x, z]] of W.HOUSES.entries()) {
      assert(Math.abs(W.bare(x, z) - 2.7) < 0.25, 'house ' + i + ' is not on level ground');
      for (const mount of [null, L])
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * TAU + 0.2,
            X = x + Math.sin(a) * 5,
            Z = z + Math.cos(a) * 5;
          if (W.height(X, Z) - W.bare(X, Z) > 0.1 || W.solids.some((s) => Math.hypot(s.x - X, s.z - Z) < s.r + 1)) continue;
          const p = fresh(TALE.FRIEND, X, Z);
          if (mount) p.mount = mount;
          assert(
            play(
              p,
              (q) => ({ ...toward(q, x, z), run: false }),
              9,
              (q) => q.mode === 'ground' && q.y > W.bare(x, z) + 2.4,
            ),
            `could not get on roof ${i} from side ${k}${mount ? ' on the lion' : ''}: ${p.mode} ${p.x.toFixed(1)} ${p.y.toFixed(1)} ${p.z.toFixed(1)}`,
          );
          assert(!mount || p.mount === mount, 'fell off the lion');
          p.mount = null;
        }
    }
    // It creeps up only while his back is turned, and three times is enough.
    {
      const p = fresh(TALE.STATUE, W.PLINTHS[0][0] + 1.6, W.PLINTHS[0][1] + 1.4),
        go = (n) => {
          for (let i = 0; i < n; i++) V.stepVillage(DT, p);
        };
      go(60);
      assert(V.lionNear(p));
      V.lookCloser(p);
      p.face = Math.atan2(L.x - p.x, L.z - p.z);
      const was = L.x;
      go(300);
      assert.equal(L.x, was, 'it moved while he watched');
      let turns = 0;
      for (; turns < 8 && p.tale === TALE.STIRS; turns++) {
        [p.x, p.z] = [
          [36.4, 6],
          [30.5, 17.5],
        ][turns % 2];
        p.y = W.height(p.x, p.z);
        p.face = Math.atan2(p.x - L.x, p.z - L.z); // away from it
        go(300);
        assert(Math.hypot(p.x - L.x, p.z - L.z) < 5, 'it did not come');
        p.face += Math.PI;
        const x = L.x;
        go(30);
        assert.equal(L.x, x, 'it moved while he looked');
      }
      assert.equal(p.tale, TALE.AWAKE);
      out.push(`caught after ${turns} turns`);
    }
    // The chase, played with real climbing, by someone who only walks straight at him.
    {
      const p = fresh(TALE.AWAKE, W.PLINTHS[0][0] + 1.6, W.PLINTHS[0][1] + 1.4);
      V.startChase(p);
      let secs = 0;
      const done = play(
        p,
        (q, t) => {
          V.stepVillage(DT, q);
          secs = t;
          const a = Math.atan2(L.x - q.x, L.z - q.z) + (q.pace < 0.3 && q.mode === 'ground' ? (Math.floor(t / 2) % 2 ? 1.2 : -1.2) : 0);
          return { x: Math.sin(a), z: Math.cos(a), run: true, jump: false };
        },
        170,
        (q) => q.tale === TALE.FRIEND,
      );
      assert(done, `never caught him: at spot ${L.spot}, he is ${p.mode} at ${p.x.toFixed(1)} ${p.y.toFixed(1)} ${p.z.toFixed(1)}`);
      out.push(`chase won in ${secs.toFixed(0)} s`);
    }
    // Gran: comes up the path, turns him to stone when she looks, and only believes the water.
    {
      const p = fresh(TALE.FRIEND, W.VILLAGE.x, W.VILLAGE.z + 1.5),
        go = (n, each) => {
          for (let i = 0; i < n; i++) {
            each?.();
            V.stepVillage(DT, p);
          }
        };
      go(60 * 20);
      const g = V.person('gran');
      assert(g && p.tale === TALE.GRAN);
      go(60 * 50, () => assert(p.tale === TALE.GRAN, 'she believed it by herself'));
      Object.assign(p, { x: 30, z: 20 });
      let stone = 0,
        well = 0;
      p.mount = L;
      L.ridden = true;
      for (let i = 0; i < 60 * 90 && p.tale === TALE.GRAN; i++) {
        const look = V.atWell(g);
        well += look;
        // Out of sight until she bends over the well, then round it.
        const a = i * 0.03,
          spot = look
            ? { x: W.WELL.x + Math.cos(a) * 3.4, z: W.WELL.z + Math.sin(a) * 3.4 }
            : { x: g.x + Math.sin(g.face) * 5, z: g.z + Math.cos(g.face) * 5 };
        if (!look) {
          L.v = 5;
          Object.assign(L, spot);
          V.stepVillage(DT, p);
          stone += L.stone;
          continue;
        }
        L.v = 5;
        Object.assign(L, spot);
        V.stepVillage(DT, p);
      }
      assert(stone > 30, 'he never turned to stone');
      assert.equal(p.tale, TALE.HOME, `she looked into the well for ${(well * DT).toFixed(0)} s and saw nothing`);
      p.mount = null;
      L.ridden = false;
      go(60 * 55);
      assert.equal(p.tale, TALE.MARKET);
      assert.equal(people.length, 3);
      // A whole day of village life: nobody walks through a wall, everybody works, meets in the square and goes to bed.
      let far = 0;
      const inBed = new Set(),
        met = new Set(),
        moved = {};
      for (let i = 0; i < 60 * 1200; i += 3) {
        p.time = (0.2 + (i / 60 / 1200) * 1) % 1;
        L.wait = 99; // the thief can wait
        const was = people.map((q) => [q.x, q.z]);
        V.stepVillage(3 * DT, p);
        people.forEach((q, k) => {
          moved[q.id] = (moved[q.id] || 0) + Math.hypot(q.x - was[k][0], q.z - was[k][1]);
          if (q.inside) inBed.add(q.id);
          if (p.time > 0.72 && p.time < 0.76 && Math.hypot(q.x - W.VILLAGE.x, q.z - W.VILLAGE.z) < 4) met.add(q.id);
          assert(q.inside || W.height(q.x, q.z) - W.bare(q.x, q.z) < 0.6, `${q.id} is in a wall at ${q.x.toFixed(1)}, ${q.z.toFixed(1)}`);
          assert(
            !W.solids.some((s) => Math.hypot(s.x - q.x, s.z - q.z) < s.r - 0.1),
            `${q.id} is in something solid at ${q.x.toFixed(1)}, ${q.z.toFixed(1)}`,
          );
        });
        far = Math.max(far, ...people.map((q) => Math.hypot(q.x - W.VILLAGE.x, q.z - W.VILLAGE.z)));
      }
      assert.equal(inBed.size, 3, 'somebody never went to bed');
      assert.equal(met.size, 3, 'somebody missed the evening');
      for (const k in moved) assert(moved[k] > 60, k + ' hardly moved');
      // Presents once a day, and something new to say each time.
      const c = V.person('cook');
      p.pack = makePack();
      V.talkTo(p, c);
      V.talkTo(p, c);
      assert.equal(p.pack.filter((o) => o?.kind === 'stew').length, 1);
      // Saved and put back.
      const q = spot(W.VILLAGE.x, W.VILLAGE.z);
      assert(unpack(saveText(p), q));
      assert.equal(q.tale, TALE.MARKET);
      assert.deepEqual(q.gifts, p.gifts);
      V.resetVillage(q);
      assert.equal(people.length, 3);
      out.push(`walked ${Object.values(moved).map((v) => v.toFixed(0))} in a day, never further than ${far.toFixed(0)} from the well`);
    }
    return out.join(', ');
  },
  'the village, part two: a thief, a cub and a song'() {
    if (!V.HERE) return 'no village here';
    const { TALE, rumble: L, cub } = V,
      out = [],
      fresh = (tale, x = W.VILLAGE.x, z = W.VILLAGE.z + 1) => {
        const p = spot(x, z);
        Object.assign(p, { tale, time: 0.2, days: 1, gifts: {}, events: [], heard: 0, asked: 0 });
        V.resetVillage(p);
        return p;
      },
      go = (p, secs, each) => {
        for (let t = 0; t < secs; t += DT) {
          each?.(t);
          V.stepVillage(DT, p);
        }
      };
    // Held back for now: the story stops when the market is open.
    const held = fresh(TALE.MARKET);
    go(held, 90);
    assert(held.tale === TALE.MARKET && !V.taleGoal(TALE.MARKET, held));
    V.STORY.to = TALE.WAIT;
    const p = fresh(TALE.MARKET);
    go(p, 25);
    assert.equal(p.tale, TALE.THEFT);
    p.time = 0.8;
    go(p, 30);
    assert(!V.person('cook').inside, 'nobody to talk to');
    // Followed by somebody who stops when it looks, and by somebody who does not.
    for (const careful of [true, false]) {
      p.tale = TALE.THEFT;
      V.keepWatch(p);
      const k = V.person('kid');
      assert(k.path.length && V.bedtime(p.time));
      Object.assign(p, { x: k.x + 6, z: k.z, events: [] });
      let heard = 0,
        t = 0;
      const trail = [];
      for (; t < 200 && p.tale === TALE.WATCH; t += DT) {
        trail.push([k.x, k.z]);
        const d = Math.hypot(k.x - p.x, k.z - p.z),
          stop = careful && (k.sneak !== 'go' || d < 7),
          q = trail.find(([x, z]) => Math.hypot(x - k.x, z - k.z) < 7) || trail[0];
        while (trail[0] !== q) trail.shift();
        const e = Math.hypot(q[0] - p.x, q[1] - p.z);
        const v = stop || e < 0.2 ? 0 : Math.min(4.6, e / DT);
        p.vx = v ? ((q[0] - p.x) / e) * v : 0;
        p.vz = v ? ((q[1] - p.z) / e) * v : 0;
        p.x += p.vx * DT;
        p.z += p.vz * DT;
        p.y = W.height(p.x, p.z);
        V.stepVillage(DT, p);
        assert(W.height(k.x, k.z) - W.bare(k.x, k.z) < 0.6, 'the thief went through a wall');
        heard += p.events.filter((e) => e === 'thiefheard').length;
        p.events.length = 0;
        if (!careful && t > 60) break;
      }
      if (careful) {
        assert.equal(heard, 0, 'heard, though he kept still');
        assert.equal(p.tale, TALE.DEN, `never got to the den: ${k.x.toFixed(1)}, ${k.z.toFixed(1)}`);
        out.push(`followed for ${t.toFixed(0)} s`);
      } else assert(heard > 0, 'never heard him blundering about');
    }
    // Daylight ends it, and it can be tried again.
    p.time = 0.99;
    go(p, 0.1);
    assert.equal(p.tale, TALE.THEFT);
    // The kid comes home, with the cub, and meets Rumble.
    Object.assign(p, { x: V.DEN_AT.x + 1, z: V.DEN_AT.z + 1, y: W.height(V.DEN_AT.x, V.DEN_AT.z), tale: TALE.DEN, time: 0.2 });
    V.resetVillage(p);
    V.talkTo(p, V.person('kid'));
    go(p, 40);
    assert.equal(p.tale, TALE.CUB);
    Object.assign(p, { x: W.VILLAGE.x, z: W.VILLAGE.z, y: 2.7 });
    go(p, 100);
    assert(cub.on && Math.hypot(cub.x - W.VILLAGE.x, cub.z - W.VILLAGE.z) < 18, 'the cub got lost');
    assert.equal(p.tale, TALE.SONG);
    // The song: three places, only when he stands still, and only after he has been asked.
    go(p, 60);
    p.x = W.WELL.x + 2;
    p.z = W.WELL.z + 1;
    go(p, 5);
    assert.equal(p.heard, 0);
    V.talkTo(p, V.person('musician'));
    p.vx = 4;
    go(p, 5);
    assert.equal(p.heard, 0);
    p.vx = 0;
    go(p, 4);
    assert.equal(p.heard, 1);
    Object.assign(p, { x: W.MOUNTAIN.x + 3, z: W.MOUNTAIN.z + 2 });
    p.y = W.height(p.x, p.z);
    go(p, 4);
    assert.equal(p.heard, 3, 'the castle top is silent');
    let sea = 0;
    for (let a = 0; a < 6.28; a += 0.1)
      for (let r = 40; r < 70; r += 0.5) {
        const y = W.height(Math.cos(a) * r, Math.sin(a) * r);
        if (y > 0.2 && y < 0.7) {
          sea++;
          Object.assign(p, { x: Math.cos(a) * r, z: Math.sin(a) * r, y });
        }
      }
    assert(sea > 50);
    go(p, 4);
    assert(V.heardAll(p), 'the sea is silent');
    V.songDone(p);
    const q = spot(W.VILLAGE.x, W.VILLAGE.z);
    Object.assign(p, { x: W.VILLAGE.x, z: W.VILLAGE.z, y: 2.7 });
    assert(unpack(saveText(p), q));
    assert.deepEqual([q.tale, q.heard, q.asked], [TALE.BELL, 7, 1]);
    // Music in the evening, and all five at home.
    V.resetVillage(q);
    q.time = 0.7;
    q.events = [];
    go(q, 60);
    assert(q.events.filter((e) => e === 'song').length >= 2, 'no music');
    assert.equal(V.people.length, 5);
    q.tale = TALE.TOLD;
    V.talkTo(q, V.person('gran'));
    assert.equal(q.tale, TALE.WAIT);
    for (let n = 0; n < 16; n++) {
      const g = V.taleGoal(n, q);
      assert(n === 15 ? !g : g.length === 2, 'no goal for step ' + n);
    }
    void L;
    return out.join(', ');
  },
  'under the sea: three lanterns, and who sits at the bottom'() {
    if (!D.DEEP) return 'not here';
    const { TALE } = V,
      p = spot(W.REEF.x - 1, W.REEF.z + 12, -0.6);
    Object.assign(p, { perks: ['shack'], tale: TALE.BELL, breath: 100, mode: 'swim', y: -1.05, vx: 0, vz: 0, vy: 0 });
    // A real dive, holding down where it is too high and Space where it is too low.
    const swim = (o, near, secs) =>
      play(
        p,
        (q, t) => {
          D.stepHush(DT, q);
          const e = Math.hypot(o.x - q.x, o.z - q.z);
          return {
            ...(e > 0.8 ? toward(q, o.x, o.z) : { x: 0, z: 0 }),
            run: false,
            drop: q.mode === 'swim' && t < 0.1,
            dropHeld: q.y > o.y + 0.7,
            jumpHeld: q.y < o.y + 0.2,
          };
        },
        secs,
        () => near(p),
      );
    const left = [];
    for (const [i, o] of D.LANTERNS.entries()) {
      assert(
        swim(o, (q) => D.lanternNear(q) === i, 18),
        `could not reach lantern ${i} (${o.y.toFixed(1)} deep): ${p.mode} ${p.x.toFixed(1)} ${p.y.toFixed(1)} ${p.z.toFixed(1)}`,
      );
      left.push(Math.round(p.breath));
      D.lightUp(p, i);
    }
    assert(swim(D.HUSH, D.hushNear, 18), `could not reach her: ${p.x.toFixed(1)} ${p.y.toFixed(1)} ${p.z.toFixed(1)}`);
    left.push(Math.round(p.breath));
    D.meetHush(p);
    play(
      p,
      (q) => (D.stepHush(DT, q), { dropHeld: true }),
      25,
      (q) => q.tale === TALE.TOLD,
    );
    assert.equal(p.tale, TALE.TOLD);
    assert(Math.min(...left) > 12, 'hardly any breath left: ' + left);
    for (const o of [...D.LANTERNS, D.HUSH]) assert(!W.CHESTS.some((c) => Math.hypot(c.x - o.x, c.z - o.z) < 1.6), 'on top of a chest');
    return `breath left at each: ${left.join(', ')}`;
  },
  'the water of Blossom Isle: gates, pools and a long ride'() {
    if (!WET) return 'no flumes here';
    const { POOLS } = W,
      p = spot(W.MOUNTAIN.x, W.MOUNTAIN.z);
    Object.assign(p, { flow: 0, events: [] });
    FL.resetFlow(p);
    for (const [i, q] of POOLS.entries()) {
      assert(q.y > 1.5 && W.inland(q.x, q.z) > 6, `pool ${i} is too near the sea`);
      for (const [j, o] of POOLS.entries())
        assert(i === j || Math.hypot(q.x - o.x, q.z - o.z) > q.r + o.r + 3, `pools ${i} and ${j} touch`);
    }
    const out = [];
    for (const u of RUNS) {
      const e = u.pts.at(-1),
        to = POOLS[u.to],
        name = `flume ${u.from} to ${u.to}`;
      u.pts.forEach((q, i) => {
        assert(!i || q.y < u.pts[i - 1].y + 1e-6, name + ' runs uphill');
        assert(q.y > W.height(q.x, q.z) - 0.02, `${name} goes into the ground at ${q.x.toFixed(1)}, ${q.z.toFixed(1)}`);
        if (W.pathDist(q.x, q.z) < 1 && i > 6) assert(q.y - W.height(q.x, q.z) > 2, name + ' blocks the path');
      });
      assert(Math.hypot(e.x - to.x, e.z - to.z) < to.r, name + ' misses its pool');
      for (const o of RUNS)
        if (o !== u && o.from !== u.from && o.from !== u.to && o.to !== u.from)
          for (const a of u.pts)
            assert(
              !o.pts.some((b) => Math.hypot(a.x - b.x, a.z - b.z) < 1.3 && Math.abs(a.y - b.y) < 1.8),
              `${name} runs through ${o.from} to ${o.to}`,
            );
    }
    // On foot, from the beach to the spring.
    const w = spot(W.SPAWN.x, W.SPAWN.z);
    for (const [x, z] of [
      [29, 30],
      [28, 18],
      [20, 9],
      [10, 4],
      [2, -2],
      [-4, -6],
    ])
      assert(
        play(
          w,
          (q) => ({ ...toward(q, x, z), run: true }),
          14,
          (q) => Math.hypot(q.x - x, q.z - z) < 1,
        ),
        `the path is blocked before ${x}, ${z}: ${w.mode} at ${w.x.toFixed(1)}, ${w.y.toFixed(1)}, ${w.z.toFixed(1)}`,
      );
    assert(!w.log.includes('grab'), 'he had to climb');
    // Nothing opens without water above it, and broken ones want mending.
    p.pack = makePack();
    assert(!FL.openGate(p, RUNS[2]) && !FL.openGate(p, RUNS[3]));
    add(p.pack, 'wood', 8);
    add(p.pack, 'fibre', 4);
    const go = (secs) => {
      for (let t = 0; t < secs; t += DT) FL.stepFlow(DT, p);
    };
    for (const u of RUNS) {
      const g = u.pts[0],
        q = spot(g.x + 0.6, g.z + 0.6);
      assert(FL.gateNear(q) === u || RUNS.some((v) => v !== u && v.from === u.from), 'cannot reach the gate from ' + u.from);
      assert(FL.openGate(p, u), `gate ${u.from} to ${u.to} would not open`);
      assert(!FL.hopIn(p, u), 'rode a dry flume');
      go(16);
      assert(POOLS[u.to].fill === 1 && POOLS[u.to].bloom === FL.BLOOM);
    }
    assert(p.flow === ALL && p.events.includes('allbloom'));
    assert.equal(count(p.pack, 'wood') + count(p.pack, 'fibre'), 0);
    // Rides: from the top, leaning each way, and hardly steering at all. All of them end wet and unhurt.
    for (const lean of [-1, 0, 1])
      for (const first of [0, 1]) {
        const q = spot(RUNS[first].pts[0].x, RUNS[first].pts[0].z);
        q.events = [];
        assert(FL.hopIn(q, RUNS[first]));
        let fast = 0,
          secs = 0;
        play(
          q,
          (o, t) => {
            secs = t;
            fast = Math.max(fast, Math.hypot(o.vx, o.vz));
            const f = o.face;
            return { x: -Math.cos(f) * -lean * 1, z: -Math.sin(f) * lean * 1 };
          },
          40,
          (o) => o.mode === 'ground' || o.mode === 'swim',
        );
        assert(q.mode === 'ground' && q.health === 100, `the ride ended badly: ${q.mode}, ${q.health}`);
        const i = POOLS.findIndex((o) => Math.hypot(o.x - q.x, o.z - q.z) < o.r + 2.5);
        assert(i >= 6, `the ride stopped short, by pool ${i}`);
        out.push(`${q.rode.toFixed(0)} m in ${secs.toFixed(1)} s to pool ${i}, up to ${fast.toFixed(0)}`);
      }
    // Jumping out, and dropping in from above.
    {
      const u = RUNS[0],
        m = u.pts[12],
        q = spot(m.x, m.z, m.y + 2.5);
      assert(
        play(q, {}, 2, (o) => o.mode === 'chute'),
        'fell through the flume',
      );
      play(q, {}, 0.4);
      play(q, { jump: true, jumpHeld: true }, 0.05);
      assert.equal(q.mode, 'air');
    }
    // Saved and put back.
    const q = spot(0, 0);
    assert(unpack(saveText(p), q) && q.flow === ALL);
    FL.resetFlow(q);
    assert(RUNS.every((u) => u.open && u.front === 1));
    q.flow = 0b100100;
    FL.resetFlow(q);
    assert.equal(q.flow, 0, 'water without a spring');
    return out.join('; ');
  },
  'every trial can be won, and pays once'() {
    const run = (t, p, speed = 1) => {
      assert(Q.startTrial(p, t));
      for (let s = 0; s < 60 * 90 && p.trial; s++) {
        const g = t.gates[p.trial.next],
          go = p.trial.ready <= 0,
          lead = t.kind === 'slide' ? 0.75 : t.kind === 'ride' ? 0.22 : 0,
          dx = g.x - p.x - p.vx * lead,
          dz = g.z - p.z - p.vz * lead,
          l = Math.hypot(dx, dz) || 1,
          sec = Math.floor(p.trial.t * 1.5),
          blocked = p.pace < 0.3 && p.mode === 'ground' && ['run', 'roof'].includes(t.kind),
          a = Math.atan2(dx, dz) + (blocked ? (sec % 2 ? 1.1 : -1.1) : 0),
          under = t.kind === 'dive',
          jump = go && t.kind === 'glide' && ((p.mode === 'ground' && p.trial.t > 0.1 && p.trial.t < 4) || (p.mode === 'air' && p.vy < 2));
        step(
          p,
          {
            x: go && l ? Math.sin(a) * speed : 0,
            z: go ? Math.cos(a) * speed : 0,
            run: t.kind !== 'slide' && !(t.kind === 'swim' && p.stamina < 45),
            jump,
            jumpHeld: under ? p.y < g.y - 1.2 : true,
            drop: under && p.mode === 'swim' && s % 20 === 0,
            dropHeld: under && p.y > g.y - 0.6,
          },
          DT,
        );
        Q.stepTrial(p, DT);
      }
      return p.won;
    };
    if (!Q.TRIALS.length) return 'none here';
    const note = [];
    for (const t of Q.TRIALS) {
      for (const g of t.gates)
        assert(
          ![...trees, ...W.boulders, ...W.solids].some(
            (o) =>
              !['swim', 'dive', 'roof'].includes(t.kind) && g.y < W.height(o.x, o.z) + 3 && Math.hypot(o.x - g.x, o.z - g.z) < o.r + 0.9,
          ),
          `something stands in a gate of ${t.name}`,
        );
      const p = spot(t.x + Math.sin(t.face), t.z + Math.cos(t.face));
      if (t.kind === 'dive') {
        assert(!Q.startTrial(p, t), 'you need to know how to dive');
        p.perks = ['shack'];
      }
      assert(Math.abs(W.height(t.x, t.z) - W.bare(t.x, t.z)) < 0.2 && W.height(t.x, t.z) > 0.4, t.name + ' has a badly placed stone');
      if (t.kind === 'ride') {
        assert(!Q.startTrial(p, t) && p.events.includes('needmount'), 'you need a reindeer');
        const o = T.wild.deer.find((d) => !T.isCalf(d));
        Object.assign(o, { x: p.x, z: p.z, trust: 2 });
        assert(T.steed(p) === o && mountUp(p, o) && p.mount === o);
      }
      const w = run(t, p);
      assert(w?.first && Q.bestOf(p, t) === w.time, `${t.name} was not won: ${p.events.join()}`);
      assert(w.time < t.secs * 0.66, `${t.name} is too tight: ${w.time} of ${t.secs}`);
      // Again, slower: no second heart, and the best time stands.
      Object.assign(p, { x: t.x + Math.sin(t.face), z: t.z + Math.cos(t.face), mode: 'ground', vx: 0, vz: 0, stamina: 100, won: null });
      p.y = W.height(p.x, p.z);
      run(t, p, 0.9);
      assert(Q.bestOf(p, t) === w.time);
      note.push(`${t.name} ${w.time} of ${t.secs} s`);
      if (p.mount) dismount(p);
    }
    return note.join(', ');
  },
  'spare copies are made, thinned out, and used when a save is damaged'() {
    const kept = {},
      box = {
        getItem: (k) => kept[k] ?? null,
        setItem(k, v) {
          if (v.length > 3100) throw new Error('full');
          kept[k] = v;
        },
      },
      day = 86400000,
      start = new Date(2026, 5, 1, 9).getTime();
    assert.deepEqual(backups(box), []);
    for (let d = 0; d < 9; d++) for (let m = 0; m < 200; m += 4) backUp(box, 'save ' + d + '.' + m, start + d * day + m * 60000);
    const l = backups(box);
    assert(l.length === 6 && l[0].text === 'save 8.192', JSON.stringify(l.map((o) => o.text)));
    assert(l[0].at - l[1].at >= 600000 && new Set(l.slice(2).map((o) => new Date(o.at).toDateString())).size === 4);
    assert(!backUp(box, 'too soon', l[0].at + 1000) && !backUp(box, l[0].text, l[0].at + day), 'made one for nothing');
    assert.deepEqual(thin([]), []);
    // Too big for the space there is: it keeps fewer.
    assert(backUp(box, 'x'.repeat(3000), l[0].at + day) && backups(box).length < 6);
    kept[SPARES] = 'rubbish';
    assert.deepEqual(backups(box), []);
    // A damaged save falls back on the newest copy that can be read.
    const p = spot(W.SPAWN.x - 2, W.SPAWN.z - 2);
    p.stones = 7;
    kept[SPARES] = JSON.stringify([
      { at: 2, text: '{oops' },
      { at: 1, text: saveText(p) },
    ]);
    kept[KEY] = '{"v":1,"isle":';
    const q = spot(0, 0);
    assert(restore(box, q) === 'spare' && q.stones === 7);
    kept[SPARES] = '[]';
    assert.equal(restore(box, spot(0, 0)), 'broken');
  },
  'sorting loses nothing'() {
    const r = W.rng(9);
    for (let n = 0; n < 400; n++) {
      const pack = Array.from({ length: 30 }, () => {
          if (r() < 0.4) return null;
          const kind = KINDS[Math.floor(r() * KINDS.length)];
          return { kind, n: 1 + Math.floor(r() * stackOf(kind)), ...(ITEMS[kind].uses ? { wear: 1 + Math.floor(r() * 9) } : {}) };
        }),
        sum = (l) => JSON.stringify(Object.entries(l.reduce((s, o) => (o && (s[o.kind] = (s[o.kind] || 0) + o.n), s), {})).sort()),
        worn = (l) => l.reduce((s, o) => s + (o?.wear || 0), 0),
        was = [sum(pack), worn(pack)],
        bar = JSON.stringify(pack.slice(0, 10));
      tidyUp(pack, 10);
      assert.deepEqual([sum(pack), worn(pack)], was);
      assert(JSON.stringify(pack.slice(0, 10)) === bar && pack.length === 30, 'the bottom row stays as it is');
      const rest = pack.slice(10),
        gap = rest.indexOf(null);
      assert(gap < 0 || rest.slice(gap).every((o) => !o), 'no holes');
      assert(rest.every((o) => !o || o.n <= stackOf(o.kind)));
      const again = JSON.stringify(pack);
      tidyUp(pack, 10);
      assert.equal(JSON.stringify(pack), again, 'sorted already');
    }
  },
  'every island has fish of its own'() {
    const all = new Set();
    for (const [isle, l] of Object.entries(LOCAL)) {
      assert(ISLES[isle] && l.length);
      for (const [k] of l) {
        assert(ITEMS[k].fish && J.HINTS[k] && !all.has(k), k);
        all.add(k);
      }
    }
    assert(Object.keys(ISLES).every((k) => LOCAL[k]));
    const day = biting(false, false, false).map((q) => q[0]),
      night = biting(false, true, true).map((q) => q[0]);
    assert(
      day.includes('bream') &&
        night.length >= day.length &&
        biting(true, true, false).some((q) => q[0] === 'eel') &&
        !biting(true, false, false).some((q) => q[0] === 'eel'),
    );
    return J.FISH.length + ' kinds; here by day: ' + day;
  },
  'music and controller'() {
    for (const n of Object.values(MU.TUNES).flat())
      assert(existsSync(new URL('../sounds/music/' + n + '.mp3', import.meta.url)), n + ' is missing');
    assert(Object.keys(ISLES).every((k) => MU.TUNES[k]?.length > 1));
    // Hours of it, on a pretend player: gaps between tunes, never the same twice, never two at once.
    const made = [],
      m = MU.makeMusic((src) => {
        const el = {
          src,
          volume: 1,
          ended: false,
          left: 80,
          play: () => Promise.resolve(),
          pause() {
            this.off = true;
          },
        };
        made.push(el);
        return el;
      });
    m.volume(60);
    let quiet = 0;
    for (let s = 0; s < 9000; s += 0.1) {
      m.step(0.1, {});
      const live = made.filter((e) => !e.off);
      assert(live.length < 2);
      for (const e of live) {
        if ((e.left -= 0.1) < 0) e.ended = true;
        assert(e.volume >= 0 && e.volume <= 0.7);
      }
      quiet += !live.length;
    }
    assert(made.length > 25 && quiet > 30000 && made.every((e, i) => !i || e.src !== made[i - 1].src));
    // The pad: a press is one press, and nothing sticks when a window opens.
    const log = [];
    let open = false;
    const pad = makePad({
        key: (c, d) => log.push(c + (d ? '+' : '-')),
        use: (d) => log.push('use' + d),
        off: () => log.push('off'),
        turn: () => log.push('turn'),
        hold: (b) => log.push('hold' + b),
        ahead: () => log.push('ahead'),
        windowOpen: () => open,
        inWindow: (...a) => log.push('w:' + a.join()),
      }),
      state = (on = [], axes = [0, 0, 0, 0]) => ({
        connected: true,
        axes,
        buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: on.includes(i), value: +on.includes(i) })),
      });
    pad.step(null, DT);
    pad.step(state([], [0.1, 0.1, 0, 0]), DT);
    assert(!pad.used && pad.move[0] === 0, 'a worn stick should not wander');
    pad.step(state([0], [1, 0, 0, 0]), DT);
    pad.step(state([0], [1, 0, 0, 0]), DT);
    assert(pad.used && Math.abs(pad.move[0] - 1) < 1e-9);
    pad.step(state([10], [1, 0, 0, 0]), DT);
    assert(pad.run);
    pad.step(state([3, 7]), DT);
    open = true;
    pad.step(state([], []), DT);
    pad.step(state([0]), DT);
    pad.step(state([1]), DT);
    open = false;
    pad.step(state([1]), DT);
    pad.step(state(), DT);
    assert.equal(log.join(' '), 'Space+ Space- KeyR+ usetrue KeyR- usefalse w:press w:back Space- KeyC-');
    const box = (x, y) => ({ left: x, right: x + 10, top: y, bottom: y + 10 });
    assert.equal(nextThing(box(0, 0), [box(0, 0), box(20, 0), box(20, 40), box(60, 0)], 1, 0), 1);
    assert.equal(nextThing(box(0, 0), [box(0, 0), box(20, 0)], -1, 0), null);
    return made.length + ' tunes in two and a half hours';
  },
  'the secrets can all be found'() {
    const p = spot(0, 0);
    Object.assign(p, { days: 3, time: 0.2, rain: 0, events: [], cries: [], secrets: [], stamina: 100 });
    X.resetSecrets(p);
    assert.equal(X.moss.length, 4, 'only ' + X.moss.map((m) => m.kind));
    assert.equal(X.ALL_MOSS.length, 24);
    const tick = (secs, night = 0) => {
        for (let t = 0; t < secs; t += DT) X.stepSecrets(DT, p, night, r);
      },
      stand = (x, z) => Object.assign(p, { x, z, y: W.height(x, z), mode: 'ground' }),
      r = W.rng(3),
      by = Object.fromEntries(X.moss.map((m) => [m.kind, m]));
    // Each can be walked to, or swum to, from the camp side of it.
    stand(by.rock.x + 0.8, by.rock.z);
    assert(X.mossNear(p) === by.rock && X.find(p, by.rock) && !X.find(p, by.rock));
    for (const h of by.flower.hops) {
      assert(by.flower.hops[by.flower.at] === h && !X.has(p, by.flower.id));
      stand(h.x + 0.5, h.z);
      tick(0.05);
    }
    assert(X.has(p, by.flower.id), 'the flower never stopped');
    stand(by.ring.x + 1, by.ring.z);
    p.pack = makePack();
    assert(X.mossNear(p) === by.ring && !X.fillGap(p, by.ring), 'filled it with nothing');
    add(p.pack, 'stone', 2);
    assert(X.fillGap(p, by.ring) && count(p.pack, 'stone') === 1);
    assert(W.waterAt(by.lily.x, by.lily.z) - W.height(by.lily.x, by.lily.z) > 1.1);
    Object.assign(p, { x: by.lily.x + 0.3, z: by.lily.z, mode: 'swim' });
    tick(0.05);
    assert.equal(X.mossCount(p), 4);
    // The presents, even with a full bag.
    p.secrets = X.ALL_MOSS.filter((k) => k !== by.rock.id);
    p.pack = makePack()
      .fill(null)
      .map(() => ({ kind: 'axe', n: 1, wear: 5 }));
    loose.length = 0;
    X.find(p, by.rock);
    assert(
      loose.some((o) => o.kind === 'goldacorn'),
      'the last present was lost',
    );
    loose.length = 0;
    // One letter a day, and it is on the beach.
    p.pack = makePack();
    p.secrets = [];
    assert(X.bottle.out && W.height(X.bottle.x, X.bottle.z) < 0.5);
    stand(X.bottle.x + 0.5, X.bottle.z);
    assert(X.bottleNear(p) && X.readBottle(p).n === 1);
    tick(1);
    assert(!X.bottle.out);
    p.days = 4;
    tick(1);
    assert(X.bottle.out && X.readBottle(p).text === X.LETTERS[1]);
    // A star: one a night, only at night, close enough to run to.
    stand(...(HOME ? [15, 24] : [by.ring.x, by.ring.z]));
    tick(40, 0);
    assert(!X.star.on);
    tick(200, 1);
    assert(
      p.events.includes('starfalls') &&
        p.events.includes('starlands') &&
        p.events.includes('stargone') &&
        p.events.filter((e) => e === 'starfalls').length === 1,
    );
    p.days = 5;
    p.events.length = 0;
    for (let k = 0; k < 60 * 200 && !p.events.includes('starlands'); k++) X.stepSecrets(DT, p, 1, r);
    const far = Math.hypot(X.star.x - p.x, X.star.z - p.z);
    assert(far < 36 && far / 4.6 < X.STAYS * 0.5);
    stand(X.star.x + 1, X.star.z);
    assert(X.starNear(p));
    X.catchStar(p);
    assert(!X.star.on && p.extra === 20);
    // The gulls put up with four, and it never kills him.
    p.health = 60;
    p.max = 60;
    for (let n = 0; n < X.PATIENCE; n++) {
      p.clock = 100 + n * 4;
      assert(X.mob.left <= 0, 'too touchy');
      p.cries = [{ x: 0, z: 0, kind: 'gull' }];
      X.stepSecrets(DT, p, 0, r);
      p.cries = [];
    }
    assert(X.mob.left > 0 && p.events.includes('gullmob'));
    p.health = 24;
    for (let k = 0; k < 60 * 14; k++) {
      p.clock += DT;
      X.stepSecrets(DT, p, 0, r);
    }
    assert(X.mob.left <= 0 && p.health > 0 && p.events.includes('gullsdone') && gulls.every((g) => g.state === 'up'));
    // The old code, and saving.
    const keys = ['ArrowUp', 'KeyW', 'KeyS', 'ArrowDown', 'KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'];
    assert(keys.map((k) => X.typed(k)).join() === 'false,false,false,false,false,false,false,true' && !X.typed('KeyD'));
    p.secrets = ['home:rock', 'pine:lily'];
    Object.assign(p, { x: W.SPAWN.x - 2, z: W.SPAWN.z - 2 });
    p.y = W.height(p.x, p.z);
    const q = spot(0, 0);
    assert(unpack(saveText(p), q));
    assert.deepEqual([q.secrets, q.letters, q.lastBottle], [p.secrets, 2, 4]);
    assert(unpack(JSON.stringify({ v: 1, secrets: [5, '<b>', 'home:rock', 'home:rock'] }), q) && q.secrets.length === 1);
    p.events.length = p.gains.length = 0;
  },
  'the sea: every island can be sailed to, and nothing is run through'() {
    // The copies seen from the raft must match the real islands. If this fails, run: node tools/bake-sea.mjs
    const high = Buffer.from(FAR_ISLES[ID].high, 'base64');
    let off = 0;
    for (let j = 0; j < POINTS; j += 3)
      for (let i = 0; i < POINTS; i += 3) {
        const x = (i / (POINTS - 1) - 0.5) * BAKED,
          z = (j / (POINTS - 1) - 0.5) * BAKED,
          w = W.waterAt(x, z),
          b = W.bare(x, z),
          h = b < w - 0.05 && w > 0.5 ? w : b;
        off += Math.abs(high[j * POINTS + i] / 7 - 6 - Math.max(-6, Math.min(30.4, h))) > 0.4;
      }
    assert(off < 12, off + ' points differ: run tools/bake-sea.mjs');
    const p = spot(W.SPAWN.x - 2, W.SPAWN.z - 2),
      { boat, sea, CHART } = SEA,
      ids = Object.keys(CHART),
      r = W.rng(8),
      gap = (a, b) => Math.hypot(CHART[a][0] - CHART[b][0], CHART[a][1] - CHART[b][1]);
    assert(
      ids.join() ===
        Object.keys(ISLES)
          .filter((k) => CHART[k])
          .sort((a, b) => ids.indexOf(a) - ids.indexOf(b))
          .join() && Object.keys(ISLES).length === ids.length,
    );
    for (const a of ids) for (const b of ids) assert(a === b || gap(a, b) > 400, a + ' is too near ' + b);
    for (const o of SEA.ISLETS) assert(SEA.nearestIsle(o.x, o.z).d > 180, o.id + ' is too near an island');
    Object.assign(p, { boat: 2, others: {}, secrets: [], events: [], stamina: 100 });
    // Steer at each island in turn, and land.
    const legs = [];
    for (const to of ids) {
      if (to === ID) continue;
      SEA.castOff(p);
      assert(SEA.nearestIsle().id === ID && !SEA.seaOffer(p)?.islet);
      let t = 0,
        landed = false;
      for (; t < 150 && !landed; t += DT) {
        const [x, z] = CHART[to],
          bank = SEA.ISLETS.find((o) => Math.hypot(o.x - boat.x, o.z - boat.z) < 26),
          mid = SEA.nearestIsle(),
          block = mid.id !== to && mid.d < 130 ? mid : bank,
          want = Math.atan2(x - boat.x, z - boat.z);
        let turn = Math.atan2(Math.sin(boat.face - want), Math.cos(boat.face - want)) * 2;
        if (block) {
          const a = Math.atan2(block.x - boat.x, block.z - boat.z),
            e = Math.atan2(Math.sin(a - boat.face), Math.cos(a - boat.face));
          if (Math.abs(e) < 1) turn = e > 0 ? 1 : -1;
        }
        SEA.stepSea(p, { ahead: 1, turn: Math.max(-1, Math.min(1, turn)), run: false }, DT, r);
        for (const id of ids) assert(Math.hypot(CHART[id][0] - boat.x, CHART[id][1] - boat.z) > SEA.SHORE - 0.5, 'sailed on to dry land');
        assert(Number.isFinite(boat.x + boat.z + boat.v + p.x + p.y) && boat.v < 20);
        landed = SEA.seaOffer(p)?.land === to;
      }
      assert(landed, `never reached ${to}: ${boat.x.toFixed(0)}, ${boat.z.toFixed(0)}`);
      legs.push(to + ' ' + t.toFixed(0));
    }
    // A raft with no hull is turned back from the rough water, but not from the calm.
    p.boat = 1;
    const rough = ids.filter((k) => ISLES[k].boat > 1 && k !== ID)[0];
    Object.assign(boat, { x: CHART[rough][0] + 200, z: CHART[rough][1], face: -Math.PI / 2, v: 10 });
    p.events.length = 0;
    for (let t = 0; t < 40; t += DT) SEA.stepSea(p, { ahead: 1, turn: 0, run: true }, DT, r);
    assert(
      Math.hypot(CHART[rough][0] - boat.x, CHART[rough][1] - boat.z) > SEA.LAND + 10 && p.events.includes('roughsea') && !SEA.seaOffer(p),
    );
    p.boat = 2;
    // The end of the world, the things that float, and the whale.
    Object.assign(boat, { x: 700, z: 400, face: 1.05, v: 10 });
    for (let t = 0; t < 40; t += DT) SEA.stepSea(p, { ahead: 1, turn: 0, run: false }, DT, r);
    assert(Math.hypot(boat.x, boat.z) <= SEA.EDGE + 1 && p.events.includes('seaend'));
    p.pack = makePack();
    p.events.length = 0;
    Object.assign(boat, { x: 200, z: -120, face: 1, v: 8 });
    let most = 0;
    for (let t = 0; t < 400; t += DT) {
      const c = sea.crates[0],
        want = c ? Math.atan2(c.x - boat.x, c.z - boat.z) : boat.face - 0.3;
      SEA.stepSea(
        p,
        { ahead: 1, turn: Math.max(-1, Math.min(1, Math.atan2(Math.sin(boat.face - want), Math.cos(boat.face - want)) * 2)), run: false },
        DT,
        r,
      );
      most = Math.max(most, sea.crates.length);
    }
    const hauled = p.events.filter((e) => e === 'hauled').length;
    assert(
      hauled > 5 && most <= 8 && p.pack.some(Boolean) && p.events.includes('whale') && p.events.includes('dolphins'),
      JSON.stringify([hauled, most, p.events.includes('whale')]),
    );
    // Each sandbank pays once.
    const o = SEA.ISLETS[0];
    assert(SEA.search(p, o) && !SEA.search(p, o));
    // A game saved at sea wakes up in camp.
    const q = spot(0, 0);
    p.events.length = p.gains.length = 0;
    assert(unpack(saveText(p), q) && Math.hypot(q.x - W.SPAWN.x, q.z - W.SPAWN.z) < 1 && q.secrets.includes(o.id));
    p.gains.length = 0;
    // A full bag loses nothing: the sandbank and the crate wait, and each is taken exactly once when there is room.
    const all = () => p.pack.reduce((s, b) => s + (b?.n || 0), 0),
      bank = SEA.ISLETS[1], // copper bars and wood
      float = (loot) => (sea.crates = [{ x: boat.x, z: boat.z, loot, kind: 'crate', turn: 0 }]),
      still = (secs = DT) => {
        for (let t = 0; t < secs; t += DT) SEA.stepSea(p, { ahead: 0, turn: 0, run: false }, DT, r);
      };
    p.pack = makePack().map(() => ({ kind: 'stone', n: 12 }));
    p.pack[4] = null; // room for the bars, but not for the wood as well
    let had = all();
    p.events.length = 0;
    assert(
      !SEA.search(p, bank) && all() === had && !p.secrets.includes(bank.id) && p.events.join() === 'full',
      'the sandbank gave part of it',
    );
    Object.assign(boat, { x: 260, z: -60, v: 0 });
    p.pack[4] = { kind: 'stone', n: 12 };
    had = all();
    float({ wood: 4 });
    p.events.length = 0;
    still(2);
    assert(sea.crates.length === 1 && all() === had && p.events.filter((e) => e === 'full').length === 1, 'a crate was lost, or nagged');
    p.pack[4] = p.pack[5] = null;
    still(1);
    assert(!sea.crates.length && count(p.pack, 'wood') === 4 && p.gains.length === 4, 'a crate is taken once');
    assert(SEA.search(p, bank) && !SEA.search(p, bank) && count(p.pack, 'wood') === 10 && count(p.pack, 'copperbar') === 3);
    // Landing saves first: what floats past in the fade stays in the water.
    float({ fibre: 5 });
    p.sailing = ids[1];
    still(1);
    assert(sea.crates.length === 1 && !count(p.pack, 'fibre'));
    p.sailing = null;
    // Nothing out here can hurt him, and nothing can be put down in the water, wherever he is.
    p.health = 20;
    still(30);
    assert(p.health === 20 && !p.woke);
    p.pack[7] = { kind: 'chest', n: 1 };
    p.hand = 7;
    for (const id of ids)
      for (let a = 0; a < 6.28; a += 0.1)
        for (const d of [SEA.SHORE, SEA.SHORE + 6, SEA.LAND]) {
          Object.assign(boat, { x: CHART[id][0] + Math.sin(a) * d, z: CHART[id][1] + Math.cos(a) * d, face: a + Math.PI, v: 0 });
          still();
          assert(!build(p) && p.pack[7]?.kind === 'chest', 'a chest went overboard');
        }
    // Wherever he is, a save keeps all he has, on this island and the others. So does a save with no boat, or with fields nobody knows.
    p.others = { [ids.find((k) => k !== ID)]: { at: 5, x: 1, z: 2, built: [['chest', 3, 4, 0, 0, [['pearl', 5]]]] } };
    p.tips = ['sail'];
    p.seen = { 'at:whale': 1 };
    const s = JSON.parse(saveText(p, 9)),
      back = spot(0, 0);
    assert(unpack(JSON.stringify({ ...s, sea: { x: 1e9 }, raft: null }), back, 9));
    assert(
      JSON.stringify(back.pack) === JSON.stringify(p.pack) &&
        back.secrets.join() === p.secrets.join() &&
        JSON.stringify(back.others) === JSON.stringify(p.others) &&
        back.boat === 2 &&
        back.health === 20 &&
        back.tips.includes('sail') &&
        back.seen['at:whale'] &&
        dry(back),
      'something was lost at sea',
    );
    delete s.boat;
    assert(unpack(JSON.stringify(s), back, 9) && back.boat === 0 && back.pack[7].kind === 'chest');
    // The bag shutting out here with something on the pointer: back where it came from, never overboard.
    const full = () => makePack().map(() => ({ kind: 'stone', n: 12 })),
      hand2 = [null],
      torch = { kind: 'torch', n: 1 };
    assert(!putBack(torch, full(), hand2) && hand2[0].kind === 'torch', 'the off-hand item was lost');
    assert(putBack(torch, full(), hand2)?.kind === 'torch', 'what will not fit must be handed back');
    sea.crates = [];
    p.gains.length = p.events.length = 0;
    return 'seconds from here: ' + legs.join(', ') + '; ' + hauled + ' things fished out in 400 s';
  },
  'the floating port: up the steps, into the water, out again, and saved'() {
    PT.harbour.open = true;
    const p = spot(W.SPAWN.x, W.SPAWN.z);
    Object.assign(p, { events: [], stamina: 100 });
    PT.enterPort(p);
    const none = { x: 0, z: 0, run: false, jump: false },
      check = () => {
        const f = PT.floorAt(p.x, p.z);
        if (p.mode === 'ground') assert(f !== null && Math.abs(p.y - f) < 1e-9, `off the boards at ${p.x}, ${p.z}`);
        assert(p.y >= -1.06 && (p.mode !== 'swim' || f === null), `through something: ${p.mode} ${p.x}, ${p.y}, ${p.z}`);
      },
      walk = (x, z, secs = 8, more = {}) => {
        for (let t = 0; t < secs && Math.hypot(x - p.x, z - p.z) > 0.2; t += DT) {
          const l = Math.hypot(x - p.x, z - p.z);
          PT.stepPort(p, { ...none, ...more, x: (x - p.x) / l, z: (z - p.z) / l }, DT);
          check();
        }
        return Math.hypot(x - p.x, z - p.z) < 0.3;
      };
    assert(PT.byRaft(p) && walk(-2, 4) && walk(-2, -1.5) && Math.abs(p.y - 2.2) < 0.01, 'could not climb the steps');
    assert(walk(-2, 4) && Math.abs(p.y - 0.6) < 0.01, 'could not come down again');
    // Straight off the quay into the gap, and straight back out.
    assert(walk(4, 4), 'lost his way');
    walk(4, 1.5, 2);
    for (let i = 0; i < 40; i++) PT.stepPort(p, none, DT);
    assert(p.mode === 'swim' && p.events.includes('splash'), 'no splash');
    walk(4, 6, 3);
    assert(p.mode === 'ground' && Math.abs(p.y - 0.6) < 0.01, 'could not climb out');
    // The high end of the steps is a wall from the quay side, jumping or not.
    PT.enterPort(p, { x: 1, z: 4 });
    walk(1, 1, 2);
    assert(p.mode === 'swim');
    walk(-2, 0.5, 3);
    assert(p.y < 1, 'got through the side of the steps');
    // Off the far side of the upper deck: too high to climb back, but the quay is a swim away.
    PT.enterPort(p, { x: 6, z: -8 });
    walk(14, -8, 3);
    assert(p.mode === 'swim', 'no fall from the upper deck');
    walk(8, -8, 3);
    assert(p.mode === 'swim', 'climbed a wall that is too high');
    walk(12, -8);
    walk(12, 6);
    walk(5, 6, 4);
    assert(p.mode === 'ground', 'could not get round to the quay');
    // Wandering about at random never leaves him inside anything.
    let seed = 7;
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let go = none;
    for (let i = 0; i < 20000; i++) {
      if (i % 40 === 0) go = { x: r() * 2 - 1, z: r() * 2 - 1, run: r() < 0.3, jump: false };
      PT.stepPort(p, { ...go, jump: r() < 0.02 }, DT);
      check();
      assert(Math.hypot(p.x, p.z) <= PT.BOUND + 0.5, 'drifted away');
    }
    // A save made on the boards comes back there; old or odd saves do not.
    PT.enterPort(p, { x: 1, z: -3 });
    const q = spot(0, 0);
    p.shelter = { x: W.SPAWN.x, z: W.SPAWN.z };
    assert(unpack(saveText(p), q) && q.port.x === 1 && q.port.z === -3 && Math.hypot(q.x - W.SPAWN.x, q.z - W.SPAWN.z) < 1);
    for (const port of [undefined, 0, [99, 99], ['a', 1], {}]) {
      const t = { ...JSON.parse(saveText(p)), port };
      assert(unpack(JSON.stringify(t), q) && q.port === null, 'took ' + JSON.stringify(port));
    }
    // The raft: stops short of the port, is offered a mooring, and casts off clear of it.
    const { boat, sea, PORT } = { ...SEA, PORT: PT.PORT };
    SEA.castOff(p);
    Object.assign(boat, { x: PORT.x, z: PORT.z + 60, face: Math.PI, v: 8 });
    for (let t = 0; t < 12; t += DT) SEA.stepSea(p, { ahead: 1, turn: 0, run: false }, DT, () => 0.5);
    assert(Math.abs(Math.hypot(boat.x - PORT.x, boat.z - PORT.z) - PT.SOLID) < 1 && SEA.seaOffer(p).port, 'no mooring');
    SEA.castOffPort(p);
    assert(!SEA.seaOffer(p) && sea.crates.length === 0);
    p.port = null;
    PT.harbour.open = false;
    p.events.length = p.gains.length = 0;
  },
  'the sea says things once, and never loses what will not fit'() {
    const p = spot(W.SPAWN.x - 2, W.SPAWN.z - 2),
      { boat, sea, CHART } = SEA,
      wrong = [];
    Object.assign(p, { boat: 2, others: {}, secrets: [], events: [], stamina: 100 });
    // The straight way from Home to Castle passes a place that is near to both.
    SEA.castOff(p);
    Object.assign(boat, { x: 150, z: 42, face: Math.atan2(430, 120), v: 13 });
    for (let t = 0; t < 12; t += DT) SEA.stepSea(p, { ahead: 1, turn: 0, run: false }, DT, () => 0.5);
    const seen = p.events.filter((e) => e.startsWith('sighted:'));
    if (seen.length !== new Set(seen).size || !seen.length) wrong.push('sighted ' + seen.length + ' times');
    // With a full backpack a sandbank keeps its chest, and a crate stays in the water.
    const o = SEA.ISLETS[0],
      full = () => makePack().map(() => ({ kind: 'stone', n: 999 }));
    Object.assign(p, { pack: full(), events: [] });
    if (SEA.search(p, o) || p.secrets.includes(o.id) || !p.events.includes('full')) wrong.push('a full backpack loses a sandbank');
    Object.assign(boat, { x: 200, z: -120, face: 1, v: 0 });
    Object.assign(sea, { crates: [{ x: 200, z: -119, loot: { wood: 4 }, kind: 'crate', turn: 0 }], whale: null });
    p.events.length = 0;
    for (let k = 0; k < 60; k++) SEA.stepSea(p, { ahead: 0, turn: 0, run: false }, DT, () => 0.5);
    if (sea.crates.length !== 1 || p.events.filter((e) => e === 'full').length !== 1) wrong.push('a full backpack loses a crate, or nags');
    p.pack = makePack();
    SEA.stepSea(p, { ahead: 0, turn: 0, run: false }, DT, () => 0.5);
    if (sea.crates.length || !SEA.search(p, o) || !p.secrets.includes(o.id)) wrong.push('cannot take them with room again');
    // No island's name hangs over a different island in front of it.
    Object.assign(boat, { x: 150, z: -100 });
    const names = SEA.bearings?.(Math.atan2(150 + 380, -100 - 260)) || [];
    if (!names.find((q) => q.id === 'ring')?.covered || names.find((q) => q.id === 'home').covered)
      wrong.push('Ring is named on top of Home');
    // The sailing hint is remembered.
    const q = spot(0, 0);
    p.tips = ['pick', 'sail'];
    if (!unpack(saveText(p), q) || q.tips.join() !== 'pick,sail') wrong.push('the sailing hint is forgotten');
    boat.out = false;
    p.gains.length = 0;
    assert.deepEqual(wrong, []);
  },
  'the ground knows what it is made of'() {
    const at = (x, z, y = W.ground(x, 9, z)) => W.surface(x, y, z),
      count = {};
    assert.equal(at(W.SPAWN.x, W.SPAWN.z), 'sand');
    assert.equal(at(3, 25), 'path');
    assert.equal(at(W.CAVE.x, W.CAVE.z, W.CAVE.floor), 'stone');
    assert.equal(at(W.POND.x, W.POND.z, W.POND.level - 1), 'water');
    const b = W.boulders[0];
    assert.equal(at(b.x, b.z, W.height(b.x, b.z)), 'stone');
    for (let x = -90; x <= 90; x += 3)
      for (let z = -90; z <= 90; z += 3) {
        const s = W.surface(x, W.height(x, z), z);
        count[s] = (count[s] || 0) + 1;
      }
    assert.deepEqual(Object.keys(count).sort(), ['grass', 'path', 'sand', 'stone', 'water']);
    return JSON.stringify(count);
  },
  'half an hour of wandering without flicker'() {
    let flickers = 0;
    for (let n = 0; n < 10; n++) {
      const r = W.rng(n * 77 + 1),
        p = spot((r() - 0.5) * 90, (r() - 0.5) * 90),
        when = [];
      let k = none,
        i = 0,
        until = 0,
        mode = p.mode;
      play(
        p,
        (q) => {
          if (q.mode !== mode) {
            mode = q.mode;
            when.push(i);
            if (when.length > 3 && i - when.at(-4) < 30) flickers++;
          }
          if (i++ > until) {
            until = i + 10 + r() * 150;
            const a = (Math.floor(r() * 8) / 8) * TAU + 0.785;
            k = { x: Math.cos(a), z: Math.sin(a), run: r() < 0.5 };
          }
          return k;
        },
        180,
      );
    }
    assert(flickers <= 1, `${flickers} flickers`);
    return `${flickers} flickers`;
  },
  'ten minutes of random keys'() {
    const r = W.rng(5),
      modes = {};
    let k = {},
      washed = 0;
    for (const [x, z] of [
      [-7, 14],
      [34, 36],
      [-18, -20],
      [21, -10],
      [-14, -7],
      [-9, 8],
    ]) {
      const p = spot(x, z);
      let n = 0;
      play(
        p,
        (q) => {
          if (n++ % 40 === 0) {
            const a = r() * TAU;
            k = { x: Math.cos(a), z: Math.sin(a), run: r() > 0.5, jumpHeld: r() > 0.5 };
            if (r() < 0.15) k.x = k.z = 0;
          }
          modes[q.mode] = (modes[q.mode] || 0) + 1;
          return { ...k, jump: r() < 0.02, drop: r() < 0.003 };
        },
        120,
      );
      washed += p.log.filter((e) => e === 'wash').length;
    }
    return JSON.stringify(modes) + ` washed ashore ${washed}`;
  },
};
if (COLD)
  Object.assign(tests, {
    'you can ride, and get off, anywhere'() {
      const o = T.wild.deer.find((d) => !T.isCalf(d)),
        p = spot(20, 22);
      Object.assign(o, { x: 20, z: 22, trust: 2, wind: 100, puffed: false });
      mountUp(p, o);
      const from = p.x;
      for (let s = 0; s < 60; s++) step(p, { x: -1, z: 0, run: true }, DT);
      assert(from - p.x > 7 && p.stamina === 100, `a gallop is fast: ${from - p.x}`);
      assert(Math.hypot(o.x - p.x, o.z - p.z) < 0.01, 'it goes where he goes');
      const at = p.x;
      T.stepWild(DT, p, 0, () => 0.5);
      assert(o.x === at, 'and does not wander off with him');
      dismount(p);
      assert(!p.mount && !o.ridden);
      // Into deep water: it will not swim.
      mountUp(p, o);
      Object.assign(p, { x: 72, z: 0 });
      p.y = 0;
      for (let s = 0; s < 120; s++) step(p, { x: 1, z: 0, run: true }, DT);
      assert(!p.mount, 'he gets off to swim');
      // Ten minutes of anything at all on its back.
      const r = W.rng(4);
      let k = { x: 0, z: 0 };
      const q = spot(-10, 22);
      Object.assign(o, { x: -10, z: 22 });
      play(
        q,
        (h) => {
          if (!h.mount && h.mode === 'ground' && r() < 0.02) mountUp(h, Object.assign(o, { x: h.x, z: h.z }));
          if (r() < 0.03) k = { x: Math.cos(r() * TAU), z: Math.sin(r() * TAU), run: r() < 0.7 };
          return { ...k, jump: r() < 0.02, jumpHeld: r() < 0.5 };
        },
        300,
      );
      if (q.mount) dismount(q);
      Object.assign(o, { x: -10, z: 22 });
    },
    'the lichen, the reindeer and the wolves look after themselves'() {
      const w = T.wild,
        r = W.rng(3),
        p = spot(34, 34),
        fields = new Set();
      let close = 99,
        joined = 0,
        herds = 1,
        least = 99,
        most = 0,
        thin = 1,
        near = 99;
      for (let s = 0; s < 12000 * 14; s++) {
        const day = (s / 12000) % 1;
        T.stepWild(0.1, p, day > 0.7 && day < 0.95 ? 1 : 0, r);
        if (w.wool.length > 5) w.wool.length = 2;
        if (herds > 1 && w.herds.length === 1) joined++;
        herds = w.herds.length;
        if (w.pack.mode === 'home')
          for (const a of w.wolves) for (const o of w.deer) if (!o.leave) close = Math.min(close, Math.hypot(a.x - o.x, a.z - o.z));
        if (s % 50) continue;
        fields.add(w.herds[0].goal);
        least = Math.min(least, w.deer.length);
        most = Math.max(most, w.deer.length);
        thin = Math.min(thin, w.food);
        for (const o of [...w.deer, ...w.wolves])
          assert(!W.boulders.some((b) => Math.hypot(b.x - o.x, b.z - o.z) < b.r * 0.8), 'one is standing on a boulder');
        for (const o of [...w.deer, ...w.wolves])
          assert(W.height(o.x, o.z) > 0.5 && Number.isFinite(o.x + o.z + o.face), `out of place at ${o.x}, ${o.z}`);
        if (w.pack.mode === 'chase')
          for (const a of w.wolves) for (const o of w.deer) near = Math.min(near, Math.hypot(a.x - o.x, a.z - o.z));
      }
      const n = (e) => p.events.filter((q) => q === e).length;
      assert(least >= T.FEWEST && most <= T.MOST_DEER && most > least, `herd ${least} to ${most}`);
      assert(thin > 0.08, 'the lichen always comes back');
      assert(fields.size > 12, 'the herd moves about');
      assert(n('howl') >= 3 && n('howl') <= 12 && n('chased') >= 2, `${n('howl')} hunts`);
      assert(near > 0.3 && close > 0.6, `no wolf ever touches one: ${near}, going home ${close}`);
      assert(joined > 1, `split herds find each other again: ${joined}`);
      return `${least} to ${most} reindeer, ${fields.size} places grazed, ${n('howl')} hunts, nearest wolf ${near.toFixed(1)}, going home ${close.toFixed(1)}, rejoined ${joined}`;
    },
    'you can help Pine Isle along'() {
      const w = T.wild,
        q = w.patches[0],
        p = spot(q.x + 0.5, q.z);
      Object.assign(q, { l: 0.02, s: 0.1, a: 0, b: 0 });
      assert(!T.plantLichen(p, q), 'you need some to plant');
      add(p.pack, 'lichen', 3);
      assert(T.plantLichen(p, q) && q.l === 0.3 && count(p.pack, 'lichen') === 2);
      q.l = 0.9;
      assert(T.gather(p, q) && count(p.pack, 'lichen') === 4 && q.l < 0.65);
      Object.assign(q, { s: 0.9, b: 0 });
      assert(T.gather(p, q) && count(p.pack, 'berry') === 3 && !T.berries(q), 'berries take time');
      const o = w.deer[0];
      o.trust = 0;
      T.feed(p, o);
      T.feed(p, o);
      assert(o.trust === 2 && p.events.includes('befriended'));
      // A friend keeps up with him when he walks off with lichen in his hand.
      Object.assign(o, { x: 0, z: 22, trust: 5, v: 0 });
      const him = Object.assign(spot(1.5, 22), { handKind: 'lichen', vx: 4.6, vz: 0 });
      for (let s = 0; s < 240; s++) {
        him.x += 4.6 * DT;
        T.stepWild(DT, him, 0, () => 0.5);
      }
      assert(Math.hypot(o.x - him.x, o.z - him.z) < 6, `the friend is left ${Math.hypot(o.x - him.x, o.z - him.z).toFixed(1)} behind`);
      w.wool = [{ x: p.x, z: p.z }];
      assert(T.pickWool(p, T.woolNear(p)) && count(p.pack, 'wool') === 1 && !w.wool.length);
      const full = makePack();
      add(full, 'stick', 9999);
      p.pack = full;
      q.l = 0.9;
      assert(!T.gather(p, q) && q.l === 0.9 && !q.b === false, 'nothing is lost when the bag is full');
      // A torch sends the wolves home.
      Object.assign(w.pack, { mode: 'stalk', t: 60 });
      Object.assign(p, { x: w.wolves[0].x + 2, z: w.wolves[0].z, torch: true });
      T.stepWild(0.1, p, 1, () => 0.5);
      assert(w.pack.mode !== 'stalk' && p.events.includes('scared'));
    },
    'Pine Isle is saved, and goes on while you are away'() {
      const w = T.wild,
        p0 = w.patches[0];
      w.deer[0].trust = 7;
      w.patches[3].s = 0.42;
      const text = JSON.stringify(T.packWild());
      T.unpackWild(JSON.parse(text), 0);
      assert(w.patches[3].s === 0.42 && w.deer.some((o) => o.trust === 7), 'it comes back as it was');
      const before = JSON.stringify(T.packWild());
      T.unpackWild(JSON.parse(text), SKY.DAY * 3);
      assert(JSON.stringify(T.packWild()) !== before && w.deer.some((o) => o.trust === 7), 'three days change things, and friends stay');
      // Calves grow up while he is gone, and each friend is still the same animal.
      const kept = {
        ...JSON.parse(text),
        d: [
          [0.1, 0],
          [9, 5],
          [9, 0],
          [9, 0],
          [9, 0],
          [9, 0],
        ],
        w: [
          [p0.x, p0.z],
          ['x', 2],
        ],
      };
      T.unpackWild(kept, 60);
      assert(w.wool.length === 1, 'wool on the ground is still there');
      T.unpackWild(kept, SKY.DAY * 1.7);
      assert(w.deer.find((o) => o.trust === 5).age >= 9, 'a grown friend does not come back as a calf');
      assert(
        w.deer.some((o) => o.age > 1.6 && o.age < 2) && w.wool.length === 7,
        `calves grow up: ${w.deer.map((o) => o.age.toFixed(1))}, wool ${w.wool.length}`,
      );
      T.unpackWild(JSON.parse(text), 1e9);
      assert(w.deer.length >= T.FEWEST && w.deer.length <= T.MOST_DEER);
      for (const bad of [null, 5, 'x', [], { p: 3, d: 'no' }, { p: [[NaN, 'a', {}]], d: [[1], [2], [null, 1e99]], t: 'soon' }]) {
        T.unpackWild(bad, 100);
        assert(
          w.patches.every((o) => o.l >= 0 && o.l <= 1 && o.s >= 0 && o.s <= 1) &&
            w.deer.every((o) => Number.isFinite(o.x + o.trust + o.age)),
          'a broken save does no harm',
        );
      }
    },
    'the frozen lake is slippery and the cold bites'() {
      const glide = (x, z) => {
        const p = spot(x, z);
        play(p, { x: 1, z: 0 }, 1);
        const from = p.x;
        play(p, none, 1.5);
        return p.x - from;
      };
      const ice = glide(W.ICE.x - 5, W.ICE.z),
        snow = glide(30, 24);
      assert(ice > snow * 3 && ice > 1, `ice ${ice}, snow ${snow}`);
      const rest = (o) => {
        const p = spot(30, 24);
        Object.assign(p, o, { stamina: 10 });
        play(p, none, 1);
        return p.stamina;
      };
      const cold = rest({});
      for (const o of [{ warm: true }, { torch: true }, { gentle: true }]) assert(rest(o) > cold * 1.5, JSON.stringify(o));
      return `slides ${ice.toFixed(1)} on ice, ${snow.toFixed(1)} on snow`;
    },
  });
Object.assign(tests, {
  'crabs, seagulls and parrots go about their day'() {
    const spots = [
        { x: W.SPAWN.x + 5, y: 4, z: W.SPAWN.z + 3, order: 0 },
        ...W.boulders
          .filter((b) => b.r > 1.2)
          .map((b) => ({ x: b.x, y: b.y + b.h, z: b.z, order: Math.hypot(b.x - W.SPAWN.x, b.z - W.SPAWN.z) })),
      ],
      r = W.rng(8),
      far = Object.assign(spot(0, 0), { x: 0, z: 0 }),
      seenStates = new Set(),
      run = (p, secs, each) => {
        for (let s = 0; s < secs * 60; s++) {
          C.stepCritters(DT, p, r);
          each?.(s);
          p.cries.length = 0;
        }
      };
    loose.length = 0;
    C.settle(spots);
    assert(C.gulls.length === 7 && (COLD ? !C.crabs.length : C.crabs.length > 6), `${C.crabs.length} crabs, ${C.gulls.length} gulls`);
    // Ten minutes with him walking up and down the beach.
    const p = spot(W.SPAWN.x, W.SPAWN.z);
    run(p, 600, (s) => {
      p.x = W.SPAWN.x + Math.sin(s / 900) * 14;
      p.z = W.SPAWN.z + Math.cos(s / 700) * 8;
      p.y = W.height(p.x, p.z);
      p.vx = Math.sin(s / 2000) > 0.6 ? 7 : 2;
      p.health = p.max;
      for (const c of C.crabs) {
        seenStates.add('crab ' + c.state);
        const h = W.height(c.x, c.z);
        assert(h > 0.1 && h < 1.8, `a crab at height ${h}`);
      }
      for (const g of C.gulls) {
        seenStates.add('gull ' + g.state);
        assert(
          Number.isFinite(g.x + g.y + g.z) && g.y > -0.1 && Math.abs(g.x) < 90 && Math.abs(g.z) < 90,
          `a gull at ${g.x}, ${g.y}, ${g.z}`,
        );
        assert(g.state !== 'stand' || W.height(g.x, g.z) > 0.1, 'a gull standing in the sea');
      }
      for (const q of C.parrots) {
        seenStates.add('parrot ' + q.state);
        assert(Number.isFinite(q.x + q.y + q.z + q.face), 'a lost parrot');
      }
    });
    for (const k of [
      'gull stand',
      'gull fly',
      'gull up',
      'gull land',
      ...(COLD ? [] : ['crab idle', 'crab walk', 'crab dig', 'crab flee']),
    ])
      assert(seenStates.has(k), 'never saw: ' + k);
    assert(new Set(C.parrots.map((q) => q.perch)).size === C.parrots.length, 'one perch each');
    // Lunch left on the beach is stolen, and nothing else is.
    const g = C.gulls[0];
    Object.assign(g, { state: 'stand', x: g.cx, z: g.cz, t: 90, walk: null, want: null });
    const put = (kind, x, z) => loose.push({ kind, x, z, y: W.height(x, z), vx: 0, vy: 0, vz: 0, age: 9, still: true, turn: 0 });
    put('mango', g.x + 0.8, g.z);
    put('copperaxe', g.x - 0.8, g.z);
    put('stone', g.x, g.z + 0.8);
    const away = Object.assign(spot(0, 0), { x: g.x + 30, z: g.z });
    run(away, 60);
    assert(
      !loose.some((o) => o.kind === 'mango') && away.events.includes('gullstole') && loose.length === 2,
      'the gull takes only the food',
    );
    if (COLD) return void (loose.length = 0);
    // A crab makes off with a thing, never a tool, and never loses it.
    loose.length = 0;
    const c = C.crabs[0];
    Object.assign(c, { x: c.home.x, z: c.home.z, state: 'idle', t: 0, loot: null });
    let carried = false;
    const near = Object.assign(spot(0, 0), { x: c.x + 20, z: c.z });
    for (let a = 0; a < 6.28 && loose.length < 2; a += 0.3) {
      const x = c.home.x + Math.cos(a) * 2.4,
        z = c.home.z + Math.sin(a) * 2.4;
      if (W.height(x, z) > 0.4 && W.height(x, z) < 1.4) put(loose.length ? 'copperaxe' : 'shell', x, z);
    }
    run(near, 120, () => {
      if (C.crabs.some((o) => o.loot)) carried = true;
      assert(!C.crabs.some((o) => o.loot?.kind === 'copperaxe'), 'tools are safe');
    });
    assert(carried && loose.length === 2, 'it carried it, and it is still there');
    // Too close for too long, and it pinches: half a heart, never the last one.
    Object.assign(c, { state: 'idle', t: 9, loot: null, pinch: 0, x: c.home.x, z: c.home.z });
    const q = spot(c.x + 0.7, c.z);
    q.max = q.health = 60;
    run(q, 3, () => Object.assign(q, { x: c.x + 0.7, z: c.z, y: W.height(c.x + 0.7, c.z), vx: 0, vz: 0 }));
    assert(q.events.includes('pinch') && q.health >= 20 && q.health < 60, `pinched to ${q.health}`);
    // Fruit in his hand brings a parrot down, and it rides along.
    const o = C.parrots[0];
    if (!o) return;
    const him = spot(W.SPAWN.x - 2, W.SPAWN.z - 1);
    for (const k of C.parrots) if (k !== o) Object.assign(k, { x: 80, z: 80, state: 'sit', t: 99 });
    Object.assign(o, { x: him.x + 4, z: him.z, y: him.y + 3, state: 'sit' });
    add(him.pack, 'mango', 2);
    him.handKind = 'mango';
    run(him, 4);
    assert(o.state === 'beg' && C.beggar(him) === o, `the parrot is ${o.state}`);
    assert(C.treat(him, o) && count(him.pack, 'mango') === 1 && o.state === 'shoulder');
    him.handKind = null;
    run(him, 200);
    assert(o.state === 'shoulder', 'it stays');
    him.mode = 'swim';
    run(him, 1);
    assert(o.state !== 'shoulder' && him.events.includes('parrotoff'), 'until he gets wet');
    loose.length = 0;
    return [...seenStates].sort().join(', ');
  },
  'hearts are earned: three to begin with, sixteen for everything'() {
    const p = makePlayer();
    assert(p.max === 60 && p.health === 60 && heartsOf({ ...p, sites: {}, others: {} }) === 3);
    const q = {
      ...p,
      sites: { hut: 3, garden: 2 },
      others: { ring: { sites: { shack: 3 } }, fire: 'x', pine: null },
      best: { herd: 30, ice: 30 },
      health: 5,
    };
    assert.equal(heartsOf(q), 5, 'finished ruins count, half-built ones do not, nor two trials of three');
    assert(growHearts(q) && q.max === 100 && q.health === 100 && !growHearts(q), 'a new one fills them all, once');
    q.best.peak = 9;
    assert(growHearts(q) && q.max === 120);
    // A save from before, with far too many.
    const b = spot(W.SPAWN.x - 2, W.SPAWN.z - 2);
    assert(unpack(JSON.stringify({ v: 1, max: 300, health: 290, isles: {} }), b));
    assert(b.max === 60 && b.health === 60);
  },
  'building goes on while you are away, and trials are remembered'() {
    const fresh = () => {
        const p = spot(W.SPAWN.x - 2, W.SPAWN.z - 2);
        assert(unpack(JSON.stringify({ v: 1 }), p));
        return p;
      },
      load = (text, later) => {
        const q = fresh();
        assert(unpack(text, q, Date.now() + later * 1000));
        return q;
      },
      p = fresh();
    p.best = { herd: 24.9 };
    let site = null;
    if (HOME) {
      p.sites.hut = R.DONE;
      p.room = H.newRoom();
      B.startRaise(p, p.room.things[1]);
      assert(p.room.things[1].work === 120 && B.levelOf(p.room.things[1]) === 1, 'an upgrade takes time');
    }
    if (W.SITES.length) {
      site = W.SITES.at(-1).key;
      p.works = { [site]: 90 };
    }
    const text = saveText(p),
      soon = load(text, 30),
      late = load(text, 4000);
    assert(soon.best.herd === 24.9);
    if (HOME) {
      B.stepUpgrades(soon, 1);
      assert(B.levelOf(soon.room.things[1]) === 1 && Math.abs(soon.room.things[1].work - 89) < 2);
      B.stepUpgrades(late, 0.1);
      assert(B.levelOf(late.room.things[1]) === 2 && late.room.things[1].store.length === 60 && late.events.includes('upgraded:stash'));
    }
    if (site) {
      R.stepWorks(soon, 1);
      assert(R.stage(soon, site) === 0 && Math.abs(R.working(soon, site) - 59) < 2);
      R.stepWorks(late, 0.1);
      assert(R.stage(late, site) === 1 && !R.working(late, site), 'finished while he was away');
    }
    // Things dropped in a cave are still in it afterwards.
    if (HOME) {
      loose.push({ kind: 'pearl', x: 4, y: 3.02, z: -19, vx: 0, vy: 0, vz: 0, age: 9, still: true, turn: 0 });
      load(saveText(p), 5);
      assert(Math.abs(loose.at(-1).y - 3.02) < 0.1, `a pearl on the cave floor came back at ${loose.at(-1).y}`);
      loose.length = 0;
    }
    for (const bad of [{ best: 5 }, { best: { herd: 'x', '<b>': 3 } }]) load(JSON.stringify({ v: 1, ...bad }), 0);
  },
});
const only = process.argv[2];
let failed = 0;
for (const [name, test] of Object.entries(tests)) {
  if ((only && !name.includes(only)) || (!HOME && AT_HOME.has(name))) continue;
  const t = performance.now();
  try {
    const note = test();
    console.log(`ok    ${name} (${Math.round(performance.now() - t)} ms)${note ? ': ' + note : ''}`);
  } catch (e) {
    failed++;
    console.log(`FAIL  ${name}: ${e.message}`);
  }
}
console.log(`trees ${trees.length}, fruit ${fruit.length}, events seen: ${[...seen].sort().join(' ')}`);
console.log(failed ? `${failed} FAILED on ${ISLES[ID].name}` : `all checks passed on ${ISLES[ID].name}`);
process.exitCode = failed ? 1 : 0;
