// Draws the village: houses whose windows light up when somebody lives there, the square, the stalls, and Rumble the lion.
import * as THREE from 'three';
import { material, col } from './look.js';
import { Shape, ball, tube, M, tones } from './life.js';
import { box } from './itemlook.js';
import { HOUSES, VILLAGE, WELL, STALLS, PLINTHS, YARD, bare, noise } from './world.js';
import { house, square, well, stall, washing, wall, pot, jar, basket, crate, bench, logs, rack, plinth, cloth } from './villagelook.js';
import { stoneLion } from './stonelion.js';
import { HERE, TALE, rumble, cub, people, bedtime, DEN_AT } from './village.js';

const FRUIT = [
    ['#8f1f22', '#f0503c', '#ffb09a'],
    ['#a8641c', '#ffb43c', '#ffe6a0'],
    ['#2f7a34', '#7cc84c', '#d8f49c'],
    ['#8a2f6a', '#e874b0', '#ffd0e4'],
  ],
  SIZE = 0.8,
  ease = (rate, dt) => 1 - Math.exp(-rate * dt),
  wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const placed = (x, y, z, a) => {
  const at = M(x, y, z, 0, a);
  return (X, Y, Z, rx = 0, ry = 0, rz = 0) => at.clone().multiply(M(X, Y, Z, rx, ry, rz));
};
// A place within a place: for something small that stands on something bigger.
const inside =
  (on) =>
  (...q) => {
    const m = on(...q);
    return (X, Y, Z, rx = 0, ry = 0, rz = 0) => m.clone().multiply(M(X, Y, Z, rx, ry, rz));
  };
function buildLion(scene, kind = 'guardian', size = SIZE) {
  const stone = material({ vertexColors: true }, { smooth: true }),
    blank = material({ color: col('#b4b9ba') }, { smooth: true }),
    make = (pose) => {
      const L = stoneLion(kind, { pose }),
        all = new THREE.Group(),
        part = (shape, at = [0, 0, 0], into = all) => {
          const g = new THREE.Group(),
            m = new THREE.Mesh(shape.geometry(), stone);
          m.position.set(-at[0], -at[1], -at[2]);
          m.castShadow = m.receiveShadow = true;
          g.position.set(...at);
          g.add(m);
          into.add(g);
          return g;
        };
      const body = part(L.body),
        head = part(L.head, L.neck),
        tail = part(L.tail, L.root),
        legs = L.legs.map((s, i) => part(s, L.pivots[i])),
        eyes = new THREE.Mesh(L.eyes.geometry(), stone);
      eyes.position.set(-L.neck[0], -L.neck[1], -L.neck[2]);
      head.add(eyes);
      all.scale.setScalar(size);
      scene.add(all);
      return { all, body, head, tail, legs, eyes, neck: L.neck };
    },
    sit = make('sit'),
    go = make('walk');
  let beat = 0,
    pace = 0,
    seated = 1,
    look = 0;
  return (dt, time, p, rider, r = rumble, show = true) => {
    const alive = p.tale >= TALE.AWAKE && !r.stone,
      moving = r.ridden || r.hop || r.v > 0.3 || (p.tale === TALE.STIRS && r.crept > 0) || r.stone || p.tale === TALE.CHASE;
    // He gets up at once, and takes a moment before he sits down.
    seated = moving ? 0 : Math.min(1, seated + dt * (seated ? 9 : 1.2));
    const down = seated > 0.9,
      L = down ? sit : go,
      still = p.tale < TALE.AWAKE ? r.v < 0.1 : r.stone;
    sit.all.visible = show && down;
    go.all.visible = show && !down;
    if (r.ridden && rider) L.all.position.copy(rider);
    else L.all.position.set(r.x, r.y, r.z);
    L.all.rotation.y = r.ridden ? r.face : L.all.rotation.y + wrap(r.face - L.all.rotation.y) * (still ? 1 : ease(16, dt));
    (down ? go : sit).all.rotation.y = L.all.rotation.y;
    for (const o of [sit, go]) o.eyes.material = p.tale < TALE.AWAKE || r.stone ? blank : stone;
    if (still && !r.shake) return; // stone does not breathe
    pace += (Math.min(1, r.v / 5) - pace) * ease(9, dt);
    beat += dt * (r.v > 7.5 ? 11 : 4 + r.v * 1.05);
    const fast = r.v > 7.5,
      up = r.hop ? 1 : r.ridden && p.mode === 'air' ? 1 : 0,
      shake = r.shake > 0 ? Math.sin(time * 34) * Math.min(1, r.shake) : 0;
    // Trot: opposite legs together. Gallop: front pair, then back pair.
    go.legs.forEach((l, i) => {
      const back = i % 2,
        side = i > 1;
      l.rotation.x = up
        ? back
          ? 0.75
          : -0.8
        : Math.sin(beat + (fast ? back * 2.5 + side * 0.4 : (back !== +side) * Math.PI)) * (fast ? 0.72 : 0.5) * pace;
    });
    L.all.position.y += up ? 0 : Math.abs(Math.sin(beat)) * (fast ? 0.14 : 0.06) * pace;
    L.all.rotation.x = up ? -0.12 : fast ? Math.sin(beat + 0.6) * 0.07 : 0;
    L.body.rotation.z = shake * 0.07;
    L.body.scale.y = 1 + (down ? Math.sin(time * 1.9) * 0.012 : 0);
    const want = down && alive ? Math.max(-0.8, Math.min(0.8, wrap(Math.atan2(p.x - r.x, p.z - r.z) - r.face))) : 0;
    look += (want - look) * ease(5, dt);
    L.head.rotation.set(
      (down ? Math.sin(time * 1.9 + 0.6) * 0.025 : Math.sin(beat * 2) * 0.05 * pace) - up * 0.12,
      look,
      shake * 0.3 + (down && alive ? Math.sin(time * 0.6) * 0.06 : 0),
    );
    L.tail.rotation.set(
      0,
      0,
      alive ? Math.sin(time * (p.tale === TALE.CHASE || r.shake ? 11 : 4.2)) * (p.tale === TALE.CHASE ? 0.5 : 0.26) : 0,
    );
  };
}
// The cub: the same bones, much smaller, and never still for long.
function buildCub(scene) {
  const draw = buildLion(scene, 'puppy', 0.3),
    as = { shake: 0, hop: null, ridden: false, stone: false, tale: TALE.WAIT };
  return (dt, time, p, show) => {
    Object.assign(as, { x: cub.x, y: cub.y, z: cub.z, face: cub.face, v: show ? cub.v * 1.5 : 0 });
    draw(dt, time, p, null, as, show);
  };
}
export function buildVillage(scene, bits) {
  if (!HERE) return null;
  const mat = material({ vertexColors: true }, { smooth: true }),
    mesh = (s, m = mat) => {
      const o = new THREE.Mesh(s.geometry(), m);
      o.castShadow = o.receiveShadow = true;
      scene.add(o);
      return o;
    },
    s = new Shape(),
    lit = material({ vertexColors: true, emissive: col('#ff9a3c'), emissiveIntensity: 0.3 }, { smooth: true }),
    dark = material({ color: col('#6d7680') }, { smooth: true });
  const windows = HOUSES.map(([x, z, a, w]) => {
    const glass = new Shape();
    house(s, placed(x, bare(x, z), z, a), glass, { w });
    return mesh(glass, dark);
  });
  square(s, VILLAGE.x, VILLAGE.z, VILLAGE.r, bare);
  well(s, placed(WELL.x, bare(WELL.x, WELL.z), WELL.z, 0.5));
  for (const [x, z, h] of PLINTHS) plinth(s, placed(x, bare(x, z), z, 0.75), h);
  // What stands on the step of each house, there once somebody lives in it.
  const PINK = ['#c8204c', '#ff6a80', '#ffd0c8'],
    GOLD = ['#c87a10', '#ffc83c', '#fff0a0'],
    WHITE = ['#c8c4d4', '#ffffff', '#ffffff'],
    VIOLET = ['#5a3aa8', '#9a78e8', '#dcccff'],
    F = 2.02,
    homely = [
      (t, on, e) =>
        [
          [-e, PINK, 0],
          [-e + 0.5, WHITE, 1],
          [e, GOLD, 0],
          [e - 0.48, VIOLET, 2],
        ].forEach(([x, bloom, clay], i) => pot(t, on(x, 0.45, F), { bloom, clay, size: 1 - (i % 2) * 0.22, seed: i * 2 })),
      (t, on, e) => {
        crate(t, on(-e + 0.1, 0.45, F, 0, 0.15), 0.8);
        pot(t, on(e, 0.45, F), { bloom: GOLD, clay: 1 });
        jar(t, on(-e - 0.35, 0.45, 0.4), 0.8);
      },
      (t, on, e) => {
        basket(t, on(-e, 0.45, F), FRUIT[1]);
        pot(t, on(e, 0.45, F), { bloom: VIOLET, clay: 2, size: 0.9 });
        pot(t, on(e - 0.5, 0.45, F), { bloom: PINK, clay: 0, size: 0.7, seed: 3 });
      },
      (t, on, e) => {
        pot(t, on(-e, 0.45, F), { bloom: WHITE, clay: 2, size: 1.1 });
        pot(t, on(e, 0.45, F), { bloom: PINK, clay: 2, size: 1.1, seed: 5 });
      },
      (t, on, e) => {
        jar(t, on(-e, 0.45, F), 0.9, 0);
        jar(t, on(-e + 0.62, 0.45, F), 0.66, 1);
        basket(t, on(e, 0.45, F), FRUIT[2]);
        basket(t, on(e - 0.62, 0.45, F), FRUIT[0]);
      },
    ].map((dress, i) => {
      const [x, z, a, w] = HOUSES[i],
        t = new Shape();
      dress(t, inside(placed(x, bare(x, z), z, a)), w / 2 - 0.15);
      return mesh(t);
    });
  const yard = new Shape(),
    DRAW = {
      rack,
      logs,
      bench,
      crates: (t, on) => {
        crate(t, on(0, 0, 0));
        crate(t, on(0.08, 0.46, 0, 0, 0.5), 0.74);
        basket(t, on(-0.62, 0, 0.3), FRUIT[3]);
      },
    };
  for (const [kind, x, z, a] of YARD) {
    const at = placed(x, bare(x, z), z, a);
    DRAW[kind](yard, kind === 'crates' ? inside(at) : at);
  }
  const things = mesh(yard);
  wall(s, 46.4, 8.6, 41.6, 12.6, bare);
  wall(s, 24.4, 11.2, 30.2, 14.4, bare);
  const wares = STALLS.map(([x, z, a], i) => {
    const goods = new Shape();
    stall(
      s,
      placed(x, bare(x, z), z, a),
      i ? ['#1c3f80', '#3478d4', '#9cd0ff'] : ['#8f1f22', '#e2392f', '#ff8a6a'],
      i ? [...FRUIT].reverse() : FRUIT,
      goods,
    );
    return mesh(goods);
  });
  const lanterns = new Shape(),
    line = new Shape(),
    pole = (x, z) => [x, bare(x, z) + 2.1, z, bare(x, z)];
  for (const e of [1, -1])
    lanterns.add(
      ball(9, 7),
      placed(WELL.x, bare(WELL.x, WELL.z), WELL.z, 0.5)(e * 1.05, 1.55, 0.75).multiply(M(0, 0, 0, 0, 0, 0, 0.19, 0.23, 0.19)),
      () => col('#ff7a4a'),
    );
  const pegs = washing(line, pole(38.8, 9.4), pole(43.2, 8.2)),
    hang = [
      ['shirt', ['#8a1c28', '#d8403c', '#ff8a6a']],
      ['sheet', ['#c88a18', '#f8cc4c', '#fff0a8']],
      ['shirt', ['#1e4494', '#4a8cd8', '#a8d4f8']],
      ['sheet', ['#a8b0c4', '#f4f6f4', '#ffffff']],
      ['shirt', ['#246a3c', '#58b068', '#b4e8a4']],
    ].map(([kind, hues], i) => {
      const m = mesh(cloth(kind, hues));
      m.position.set(...pegs[i].at);
      m.rotation.order = 'YXZ';
      m.rotation.y = pegs[i].turn;
      return m;
    });
  // Strings of lanterns over the square, put up when people come back.
  const string = new Shape(),
    bulbs = new Shape();
  for (const [x0, y0, z0, x1, y1, z1] of [[33.9, 3.4, 1.1, 42.2, 3.4, 5.4]]) {
    const n = 9,
      at = (t) => [x0 + (x1 - x0) * t, 2.7 + y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * 0.55, z0 + (z1 - z0) * t];
    string.add(
      tube(
        Array.from({ length: 19 }, (_, i) => at(i / 18)),
        Array(19).fill(0.016),
        4,
      ),
      M(0, 0, 0),
      () => col('#4a3a34'),
    );
    for (let i = 1; i < n; i++) {
      const [x, y, z] = at(i / n),
        T = tones(...(i % 2 ? ['#c8402c', '#ff7a4a', '#ffc08a'] : ['#d8a040', '#ffdc84', '#fff6d0']));
      bulbs.add(ball(9, 7), M(x, y - 0.24, z, 0, 0, 0, 0.15, 0.18, 0.15), (l, n2) => T(0.5 + l.y * 0.4 + n2.y * 0.1));
      string.add(ball(6, 4), M(x, y - 0.06, z, 0, 0, 0, 0.07, 0.035, 0.07), () => col('#3a2a24'));
    }
  }
  // The den in the clearing: a cloth over two sticks, a bed of leaves and a stolen plate.
  const den = new Shape(),
    on = placed(DEN_AT.x - 1.6, bare(DEN_AT.x - 1.6, DEN_AT.z - 1.6), DEN_AT.z - 1.6, 0.75),
    CLOTH = tones('#8a3a2a', '#d8703c', '#f8b060'),
    WOOD = tones('#40281e', '#7a5034', '#b0804e'),
    LEAF = tones('#5a7a2c', '#a8b848', '#e0dc80');
  for (const x of [-1.1, 1.1])
    den.add(
      tube(
        [
          [x, 0, 0.7],
          [x, 1.5, 0.5],
        ],
        [0.07, 0.06],
        6,
      ),
      on(0, 0, 0),
      (l, n) => WOOD(0.45 + n.y * 0.3),
    );
  den.add(box(2.6, 0.05, 2.1), on(0, 0.85, -0.3, -0.68), (l, n) => CLOTH(0.5 + n.y * 0.25 + (Math.floor(l.x * 3 + 9) % 2) * 0.14));
  den.add(ball(14, 5), on(0, 0.06, -0.1).multiply(M(0, 0, 0, 0, 0, 0, 1, 0.14, 0.7)), (l, n, p) =>
    LEAF(0.35 + n.y * 0.25 + noise(p.x * 6, p.z * 6) * 0.35),
  );
  den
    .add(
      tube(
        [
          [0, 0, 0],
          [0, 0.05, 0],
        ],
        [0.2, 0.28],
        10,
        0,
      ),
      on(1.3, 0.03, 1.1),
      () => col('#e8e4d4'),
    )
    .add(ball(8, 5), on(1.3, 0.12, 1.1).multiply(M(0, 0, 0, 0, 0, 0, 0.14, 0.07, 0.14)), () => col('#c8803c'));
  const tent = mesh(den);
  const clothes = mesh(line),
    hung = mesh(lanterns, lit),
    wires = mesh(string),
    beads = mesh(bulbs, lit);
  let puff = 0;
  mesh(s);
  const lion = buildLion(scene),
    puppy = buildCub(scene);
  // rider: where he is drawn. night: 0 to 1. Gives the lamps that are burning.
  const lamps = [];
  const update = (dt, time, p, rider, night) => {
    lion(dt, time, p, rider);
    puppy(dt, time, p, cub.on && !people.find((q) => q.id === 'kid')?.inside);
    const late = bedtime(p.time ?? 0) && p.time > 0.86; // lights out in the small hours, but for the lanterns
    lit.emissiveIntensity = 0.28 + night * (late ? 0.12 : 0.5);
    lamps.length = 0;
    windows.forEach((w, i) => {
      const home = people.some((q) => q.home === i);
      w.material = home ? lit : dark;
      if (home)
        lamps.push([
          HOUSES[i][0] + Math.sin(HOUSES[i][2]) * 2.6,
          bare(HOUSES[i][0], HOUSES[i][1]) + 1.5,
          HOUSES[i][1] + Math.cos(HOUSES[i][2]) * 2.6,
          6.5,
        ]);
    });
    clothes.visible = hung.visible = p.tale >= TALE.HOME;
    hang.forEach((m, i) => {
      m.visible = clothes.visible;
      m.rotation.x = 0.06 + Math.sin(time * 1.25 + i * 0.8) * 0.09 + Math.sin(time * 0.43 + i * 0.3) * 0.07; // a slow breeze, along the line
    });
    homely.forEach((m, i) => (m.visible = people.some((q) => q.home === i && !q.sneak)));
    things.visible = p.tale >= TALE.MARKET;
    wires.visible = beads.visible = p.tale >= TALE.MARKET;
    // Supper: a thin thread of smoke from the cook's roof.
    if (p.tale >= TALE.MARKET && !bedtime(p.time ?? 0) && Math.hypot(p.x - VILLAGE.x, p.z - VILLAGE.z) < 30 && (puff -= dt) < 0) {
      puff = 0.42;
      const [x, z] = HOUSES[4];
      bits?.add(x - 0.9, bare(x, z) + 3.9, z - 0.3, {
        hues: ['#f4f0ea', '#dcdad8', '#c8ccd0'],
        out: 0.1,
        up: 0.75,
        pull: -0.12,
        life: 3.2,
        size: 4,
      });
    }
    if (hung.visible) lamps.push([WELL.x + 0.6, bare(WELL.x, WELL.z) + 1.5, WELL.z + 1.6, 8]);
    tent.visible = p.tale >= TALE.THEFT;
    for (const w of wares) w.visible = p.tale >= TALE.MARKET;
  };
  return { update, lamps };
}
