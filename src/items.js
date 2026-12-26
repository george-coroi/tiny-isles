// Things you can carry, where they lie, the backpack, and what trees and boulders give when hit. Pure rules, no graphics.
import { ID, HOME } from './isles.js';
import {
  ground,
  onIce,
  SITES,
  HOUSES,
  onHouse,
  CHESTS,
  STONES,
  MOUNTAIN,
  rng,
  height,
  gradient,
  slope,
  inland,
  bare,
  pathDist,
  caveS,
  waterAt,
  inFalls,
  boulders,
  solids,
  SPAWN,
  POND,
  CAVE,
  REEF,
  WRECKS,
} from './world.js';
import { trees, fruit, solidAt } from './trees.js';
import { rocks, REACH } from './glow.js';

const hyp = Math.hypot;
// food: health it gives back (20 = one heart). tool: what it does, how hard it hits, how many uses, what mends it. place: can be put down. light: how far it shines.
// effect: what a dish does for you, and for how long. charm: works just by carrying it. See boons().
export const ITEMS = {
  stick: { name: 'Stick', text: 'Dry driftwood. Good for a handle, a torch or a workbench.' },
  stone: { name: 'Stone', text: 'A smooth stone that fits your hand.' },
  fibre: { name: 'Fibre', text: 'Tough leaves. Twist them and they turn into string.' },
  clay: { name: 'Clay', text: 'Soft red clay from the lake bank. Fire makes it hard.' },
  metal: { name: 'Old metal', text: 'A scrap of something bigger. Somebody made this.' },
  wood: { name: 'Wood', text: 'A solid log. You need an axe to get one.' },
  coal: { name: 'Coal', text: 'Burns far hotter than wood.' },
  copper: { name: 'Copper ore', text: 'Green on the outside, orange inside. Melt it in a furnace.' },
  iron: { name: 'Iron ore', text: 'Heavy and red-brown. Only a copper pick will shift it.' },
  crystal: { name: 'Crystal', text: 'It hums very quietly when you hold it to your ear.' },
  copperbar: { name: 'Copper bar', text: 'Warm, bright and easy to shape.' },
  ironbar: { name: 'Iron bar', text: 'The strongest thing on the island.' },
  coconut: { name: 'Coconut', text: 'Heavy, sweet and full of water.', food: 30 },
  banana: { name: 'Bananas', text: 'A small, very yellow bunch.', food: 20 },
  mango: { name: 'Mango', text: 'Warm from the sun. Drips down your arm.', food: 25 },
  bream: { name: 'Sea bream', text: 'Silver and quick. Nicer cooked.', food: 10, fish: true },
  parrotfish: { name: 'Parrotfish', text: 'Brighter than the parrots. Nicer cooked.', food: 10, fish: true },
  carp: { name: 'Lake carp', text: 'Slow, round and a little grumpy. Nicer cooked.', food: 10, fish: true },
  catfish: { name: 'Catfish', text: 'All whiskers. Nicer cooked.', food: 10, fish: true },
  squid: { name: 'Squid', text: 'It comes up at night, and it is not pleased. Nicer cooked.', food: 10, fish: true },
  eel: { name: 'Moon eel', text: 'It glows a little, as if it had swallowed the moon. Nicer cooked.', food: 10, fish: true },
  snapper: { name: 'Red snapper', text: 'As red as the roofs. Nicer cooked.', food: 10, fish: true },
  lanternfish: { name: 'Lantern fish', text: 'It brought its own light. Nicer cooked.', food: 10, fish: true },
  flyingfish: { name: 'Flying fish', text: 'It nearly got away over your head. Nicer cooked.', food: 10, fish: true },
  ray: { name: 'Little ray', text: 'Flat, spotted and surprised. It likes the rain. Nicer cooked.', food: 10, fish: true },
  emberperch: { name: 'Ember perch', text: 'Still warm. Nicer cooked, or cooked more.', food: 10, fish: true },
  grouper: { name: 'Black grouper', text: 'It looks as if you owe it money. Nicer cooked.', food: 10, fish: true },
  char: { name: 'Snow char', text: 'Cold hands, cold fish. Nicer cooked.', food: 10, fish: true },
  petalfish: { name: 'Petal bream', text: 'Pink all through. Nicer cooked, if you have the heart.', food: 10, fish: true },
  goldcarp: { name: 'Golden carp', text: 'Hardly anybody has ever seen one of these.', food: 15, fish: true },
  grilled: { name: 'Grilled fish', text: 'Crisp on the outside, and it smells wonderful.', food: 60 },
  shell: { name: 'Shell', text: 'You can hear the sea in it. Or your own ear.' },
  pearl: { name: 'Pearl', text: 'Round, heavy and quietly expensive.' },
  seagrass: { name: 'Sea grass', text: 'Salty and slippery. Good in soup.', food: 5 },
  mushroom: { name: 'Glow mushroom', text: 'From the mine. Your fingers glow after picking it.', food: 5 },
  pepper: { name: 'Hot pepper', text: 'Small, red and angry.', food: 5 },
  yam: { name: 'Purple yam', text: 'Bright purple all the way through. Better baked.', food: 10 },
  pineapple: { name: 'Pineapple', text: 'Prickly outside, sunshine inside.', food: 40 },
  obsidian: { name: 'Obsidian', text: 'Black glass from the volcano. Sharper than any metal.' },
  bakedyam: { name: 'Baked yam', text: 'Soft, sweet and still very purple.', food: 50 },
  skewer: {
    name: 'Fire skewer',
    text: 'Hot enough to make you run. You move faster for two minutes.',
    food: 50,
    effect: { quick: 1.32 },
    lasts: 120,
    does: 'Faster',
  },
  curry: {
    name: 'Coconut curry',
    text: 'Everything costs half the stamina for three minutes.',
    food: 80,
    effect: { thrift: 0.5 },
    lasts: 180,
    does: 'Tireless',
  },
  soup: {
    name: 'Sea soup',
    text: 'Swim without getting tired for two minutes.',
    food: 40,
    effect: { buoyant: 0 },
    lasts: 120,
    does: 'Swim for ever',
  },
  glowsoup: {
    name: 'Glow soup',
    text: 'You shine in the dark for four minutes.',
    food: 40,
    effect: { shine: 17 },
    lasts: 240,
    does: 'Glowing',
  },
  moonflower: { name: 'Moonflower', text: 'It opens at night and shuts at dawn. Pick it while it glows.' },
  moonsoup: {
    name: 'Moon broth',
    text: 'You glow brighter than any lantern, and tire less, for six minutes.',
    food: 40,
    effect: { shine: 26, thrift: 0.8 },
    lasts: 360,
    does: 'Moonlit',
  },
  salad: {
    name: 'Fruit salad',
    text: 'Climbing takes a third less out of you for two minutes.',
    food: 90,
    effect: { grip: 0.67 },
    lasts: 120,
    does: 'Strong grip',
  },
  stew: { name: 'Island stew', text: 'Two gold hearts on top of your own, until you lose them.', food: 140, extra: 40 },
  axe: { name: 'Stone axe', text: 'Hit trees with it to get wood.', tool: 'axe', power: 1, uses: 60, mend: 'stone' },
  pick: {
    name: 'Stone pick',
    text: 'Digs rock, coal and copper. Try it on boulders too.',
    tool: 'pick',
    power: 1,
    uses: 60,
    mend: 'stone',
  },
  copperaxe: { name: 'Copper axe', text: 'Bites twice as deep.', tool: 'axe', power: 2, uses: 200, mend: 'copperbar' },
  copperpick: {
    name: 'Copper pick',
    text: 'Digs twice as fast, and can break iron.',
    tool: 'pick',
    power: 2,
    uses: 200,
    mend: 'copperbar',
  },
  ironpick: { name: 'Iron pick', text: 'Goes through anything, even crystal.', tool: 'pick', power: 3, uses: 400, mend: 'ironbar' },
  blackaxe: { name: 'Black axe', text: 'One good swing is usually enough.', tool: 'axe', power: 4, uses: 500, mend: 'obsidian' },
  emberpick: {
    name: 'Ember pick',
    text: 'The edge never quite cools down. Digs through anything in a blink.',
    tool: 'pick',
    power: 5,
    uses: 700,
    mend: 'obsidian',
  },
  rod: {
    name: 'Fishing rod',
    text: 'Face some water and click. Click again when the float goes under.',
    tool: 'rod',
    power: 1,
    uses: 80,
    mend: 'fibre',
  },
  torch: { name: 'Torch', text: 'Hold it to see further underground.', light: 13 },
  lantern: { name: 'Crystal lantern', text: 'A steady blue light that reaches a long way.', light: 19 },
  bench: { name: 'Workbench', text: 'Put it down on level ground, then press F to use it.', place: true, size: [1.4, 0.75] },
  furnace: { name: 'Furnace', text: 'Put it down on level ground. Turns ore into bars.', place: true, size: [1.35, 1.25] },
  chest: { name: 'Chest', text: 'Put it down and fill it. Thirty more slots, anywhere you like.', place: true, size: [1.1, 0.75] },
  lichen: { name: 'Lichen', text: 'Lives on bare rock and eats light. Reindeer love it. Plant it where the ground is empty.' },
  berry: { name: 'Lingonberries', text: 'Small, red and very sharp.', food: 8 },
  wool: { name: 'Reindeer wool', text: 'Shed by a happy reindeer. Nobody had to be chased.' },
  coat: { name: 'Warm coat', text: 'Carry it and the cold cannot slow you down.', charm: { warm: true } },
  berrytea: {
    name: 'Berry tea',
    text: 'Keeps you warm, and climbing is easier, for five minutes.',
    food: 40,
    effect: { grip: 0.75 },
    lasts: 300,
    does: 'Warm inside',
  },
  fountain: { name: 'Little waterfall', text: 'For your hut. The only one of its kind.', place: true, home: true, size: [1.1, 1] },
  mosspot: {
    name: 'Somebody small, in a pot',
    text: 'For your hut. It moved in by itself. It waves when nobody is looking.',
    place: true,
    home: true,
    size: [0.7, 0.7],
  },
  goldacorn: {
    name: 'Golden acorn',
    text: 'For your hut. A gift from all of them. It does nothing at all, and it is very heavy.',
    place: true,
    home: true,
    size: [0.8, 0.8],
  },
  armchair: { name: 'Woolly armchair', text: 'For your hut. You may never get up again.', place: true, home: true, size: [1.2, 1.1] },
  coral: { name: 'Coral', text: 'A broken branch from the reef floor. Still the colour of a sunset.' },
  wheel: {
    name: "Ship's wheel",
    text: 'For your hut. It still turns. Nowhere to go, but it turns.',
    place: true,
    home: true,
    size: [1.3, 0.6],
  },
  flippers: { name: 'Flippers', text: 'Carry them and you swim and dive nearly half as fast again.', charm: { swift: 1.4 } },
  stash: {
    name: 'Stash',
    text: 'One big store for your hut. Every station in there can use what is in it.',
    place: true,
    home: true,
    size: [1.8, 0.8],
  },
  stove: { name: 'Kitchen', text: 'For your hut. Cooks everything a campfire can.', place: true, home: true, size: [1.6, 0.95] },
  bed: { name: 'Bed', text: 'For your hut. Sleep to get all your hearts back.', place: true, home: true, size: [1.4, 2.3] },
  table: { name: 'Table', text: 'For your hut. It even has a vase.', place: true, home: true, size: [1.3, 1.3] },
  chair: { name: 'Chair', text: 'For your hut. More comfortable than it looks.', place: true, home: true, size: [0.7, 0.7] },
  rug: { name: 'Rug', text: 'For your hut. Other things can stand on it.', place: true, home: true, size: [2.5, 1.7] },
  shelf: { name: 'Bookshelf', text: 'For your hut. Mostly shells, if you are honest.', place: true, home: true, size: [1.5, 0.5] },
  plant: { name: 'Potted plant', text: 'For your hut. It never needs watering.', place: true, home: true, size: [0.7, 0.7] },
  lamp: { name: 'Lamp', text: 'For your hut. A warm crystal glow.', place: true, home: true, size: [0.6, 0.6] },
  tank: { name: 'Fish tank', text: 'For your hut. They seem happy in there.', place: true, home: true, size: [1.6, 0.7] },
  pearlcharm: { name: 'Pearl charm', text: 'Carry it and everything you do is a quarter less tiring.', charm: { thrift: 0.75 } },
  tidecharm: { name: 'Tide charm', text: 'Carry it and swimming takes half the effort.', charm: { buoyant: 0.5 } },
  windcharm: { name: 'Wind charm', text: 'Carry it and you can glide nearly three times as far.', charm: { windborne: 0.35 } },
  embercharm: { name: 'Ember charm', text: 'Carry it and neither fire nor lava can hurt you.', charm: { fireproof: true } },
};
export const KINDS = Object.keys(ITEMS),
  SLOTS = 30,
  MORE = 40,
  HOT = 10,
  STACK = 12,
  GRAB = 1.35;
export const stackOf = (kind) => (ITEMS[kind].tool || ITEMS[kind].place || ITEMS[kind].light || ITEMS[kind].charm ? 1 : STACK);
const BACK = {
    stick: 240,
    stone: 300,
    fibre: 200,
    clay: 300,
    metal: 900,
    fruit: 200,
    shell: 260,
    pearl: 700,
    seagrass: 220,
    pepper: 260,
    yam: 260,
    pineapple: 300,
    moonflower: 600,
    mushroom: 600,
    crystal: 900,
    coral: 400,
    obsidian: 300,
  },
  TREE = 240,
  AWAY = 16,
  LOOSE = 40;
const DROPS = {
  palm: ['coconut', 'fibre'],
  banana: ['banana', 'fibre'],
  broad: ['mango', 'stick'],
  gold: ['stick'],
  giant: ['stick', 'stick'],
  pine: ['stick', 'stick'],
  dwarf: ['stick'],
  fern: ['fibre'],
};
const LOGS = { palm: 2, broad: 3, gold: 2, giant: 5, pine: 3, dwarf: 2 };

// '6 sticks', '1 banana', '3 clay'
const MANY = new Set([
  'stick',
  'stone',
  'shell',
  'pearl',
  'crystal',
  'copperbar',
  'ironbar',
  'coconut',
  'mango',
  'pineapple',
  'yam',
  'pepper',
  'moonflower',
  'mushroom',
]);
export const called = (k, n) => {
  const name = ITEMS[k].name.toLowerCase();
  return `${n} ${k === 'banana' ? (n === 1 ? 'banana' : 'bananas') : k === 'mango' && n > 1 ? 'mangoes' : n > 1 && MANY.has(k) ? name + 's' : name}`;
};
// ---- The backpack: a list of slots, each { kind, n, wear } or null. The first ten are the row on screen. wear: uses left, tools only ----
export const makePack = (n = SLOTS) => Array(n).fill(null);
export const count = (pack, kind) => pack.reduce((s, o) => s + (o?.kind === kind ? o.n : 0), 0);
// Puts in as many as will fit and says how many did.
export function add(pack, kind, n = 1, wear) {
  const most = stackOf(kind);
  let left = n;
  for (const o of pack)
    if (o?.kind === kind && left && o.n < most) {
      const k = Math.min(left, most - o.n);
      o.n += k;
      left -= k;
    }
  const order =
    ITEMS[kind].tool || ITEMS[kind].place || ITEMS[kind].food || ITEMS[kind].light
      ? pack.map((_, i) => i)
      : [...pack.keys()].slice(HOT).concat([...pack.keys()].slice(0, HOT)); // things you use go to hand first, materials to the back
  for (const i of order)
    if (left && !pack[i]) {
      const k = Math.min(left, most);
      pack[i] = { kind, n: k };
      if (ITEMS[kind].uses) pack[i].wear = wear ?? ITEMS[kind].uses;
      left -= k;
    }
  return n - left;
}
export const room = (pack, kind) => pack.reduce((s, o) => s + (!o ? stackOf(kind) : o.kind === kind ? stackOf(kind) - o.n : 0), 0);
export function take(pack, slot, n = 1) {
  const o = pack[slot];
  if (!o) return null;
  const k = Math.min(n, o.n);
  o.n -= k;
  if (!o.n) pack[slot] = null;
  return { kind: o.kind, n: k, wear: o.wear };
}
// Tidies slots from..to: piles of the same thing join up, then tools, lights and charms, things to place, food, and materials, each by name.
const SHELF_ = (k) => {
  const i = ITEMS[k];
  return i.tool ? 0 : i.light ? 1 : i.charm ? 2 : i.place ? 3 : i.food ? (i.fish ? 5 : 4) : 6;
};
export function tidyUp(pack, from = 0, to = pack.length) {
  const all = pack.slice(from, to).filter(Boolean),
    out = [];
  for (const o of all) {
    const most = stackOf(o.kind);
    let n = o.n;
    if (most > 1)
      for (const q of out)
        if (q.kind === o.kind && q.n < most && n) {
          const k = Math.min(n, most - q.n);
          q.n += k;
          n -= k;
        }
    if (n) out.push({ ...o, n });
  }
  out.sort(
    (a, b) =>
      SHELF_(a.kind) - SHELF_(b.kind) ||
      (ITEMS[a.kind].name < ITEMS[b.kind].name ? -1 : ITEMS[a.kind].name > ITEMS[b.kind].name ? 1 : b.n - a.n),
  );
  for (let i = from; i < to; i++) pack[i] = out[i - from] || null;
}
// Takes n of a kind from wherever they are, last slots first. All or nothing.
export function spend(pack, kind, n) {
  if (count(pack, kind) < n) return false;
  for (let i = pack.length - 1; i >= 0 && n; i--)
    if (pack[i]?.kind === kind) {
      const k = Math.min(n, pack[i].n);
      take(pack, i, k);
      n -= k;
    }
  return true;
}
// Swaps two slots, or tops one up from the other.
export function swap(pack, a, b, always = false) {
  // always: never tops up
  if (a === b || !(a in pack) || !(b in pack)) return;
  const A = pack[a],
    B = pack[b],
    most = A && stackOf(A.kind);
  if (!always && A && B && A.kind === B.kind && most > 1 && B.n < most) {
    const k = Math.min(A.n, most - B.n);
    B.n += k;
    A.n -= k;
    if (!A.n) pack[a] = null;
  } else {
    pack[a] = B;
    pack[b] = A;
  }
}
// One click on a slot with the pointer, c.o being the pile it carries. half: a right-click, which takes half or puts down one.
export function clickSlot(c, bag, i, half) {
  const o = bag[i],
    h = c.o;
  if (!h) {
    if (!o) return;
    const n = half ? Math.ceil(o.n / 2) : o.n;
    c.o = { ...o, n };
    if (n === o.n) bag[i] = null;
    else o.n -= n;
    return;
  }
  const n = half ? 1 : h.n;
  if (!o) {
    const k = Math.min(n, stackOf(h.kind));
    bag[i] = { ...h, n: k };
    h.n -= k;
  } else if (o.kind === h.kind && stackOf(o.kind) > 1) {
    const k = Math.min(n, stackOf(o.kind) - o.n);
    o.n += k;
    h.n -= k;
  } else {
    bag[i] = h;
    c.o = o;
    return;
  }
  if (!h.n) c.o = null;
}
// Sends a pile to other places: each [bag, from, to]. Tops up piles of the same thing first, then fills gaps. What will not fit stays.
// Whatever was on the pointer when the bag shut goes back in the pack, or the off-hand it may have come from. Gives back what would not fit.
export function putBack(o, pack, off) {
  const bags = [o];
  sendSlot(bags, 0, [
    [pack, 0, pack.length],
    [off, 0, 1],
  ]);
  return bags[0];
}
export function sendSlot(bag, i, places) {
  const o = bag[i];
  if (!o) return 0;
  const most = stackOf(o.kind);
  let left = o.n;
  const at = places.flatMap(([b, lo, hi]) => Array.from({ length: hi - lo }, (_, k) => [b, lo + k]));
  for (const [b, k] of at) {
    const q = b[k];
    if (left && q && q !== o && q.kind === o.kind && q.n < most) {
      const n = Math.min(left, most - q.n);
      q.n += n;
      left -= n;
    }
  }
  for (const [b, k] of at)
    if (left && !b[k]) {
      const n = Math.min(left, most);
      b[k] = { ...o, n };
      left -= n;
    }
  const gone = o.n - left;
  if (left) o.n = left;
  else bag[i] = null;
  return gone;
}
export const held = (p) => p.pack?.[p.hand || 0] || null;
// One use of the tool in hand. A worn-out tool goes blunt; it never breaks.
export function wearOut(p) {
  const o = held(p);
  if (o?.wear > 0 && --o.wear === 0) p.events.push('blunt');
}
export const force = (o, tool) => {
  const it = o && ITEMS[o.kind];
  return it?.tool === tool ? it.power * (o.wear > 0 ? 1 : 0.5) : 0;
};

// ---- Where things lie ----
// kind, x, z, y, turn; gone: seconds until it grows back, 0 = there now. Fruit keeps its own list in trees.js.
export const finds = [],
  loose = []; // loose: dropped or knocked down. { kind, x, z, y, vx, vy, vz, age }
(function scatter() {
  const r = rng(977),
    free = (x, z, d, justRoom) =>
      !solidAt(x, z, d) &&
      boulders.every((b) => hyp(b.x - x, b.z - z) > b.r + d) &&
      solids.every((b) => hyp(b.x - x, b.z - z) > b.r + d) &&
      SITES.every((s) => hyp(s.x - x, s.z - z) > 3.9 || (s.key === 'gate' && hyp(s.x - x, s.z - z) > 2.6)) &&
      (justRoom ||
        (rocks.every((b) => hyp(b.x - x, b.z - z) > REACH + 1.2) &&
          fruit.every((f) => hyp(f.x - x, f.z - z) > 1.5) &&
          finds.every((f) => hyp(f.x - x, f.z - z) > 2.2) &&
          !inFalls(x, z)));
  const put = (kind, x, z, y = height(x, z)) => finds.push({ kind, x, z, y, turn: r() * 6.28, gone: 0 });
  const dry = (x, z) => height(x, z) > Math.max(0.35, waterAt(x, z) + 0.12) && slope(x, z) < 0.42 && !(caveS(x, z) < 1.2 && bare(x, z) < 8);
  // Level, dry room to stand on at least three sides.
  const roomy = (x, z) => {
    let ok = 0;
    for (let a = 0; a < 8; a++) {
      const X = x + Math.cos(a * 0.785) * 1.05,
        Z = z + Math.sin(a * 0.785) * 1.05,
        h = height(X, Z);
      if (Math.abs(h - height(x, z)) < 0.55 && h > waterAt(X, Z) - 0.5 && free(X, Z, 0.35, true)) ok++;
    }
    return ok > 2;
  };
  const near = (kind, cx, cz, from, to, n, ok = () => true) => {
    for (let k = 0, made = 0; k < 6000 && made < n; k++) {
      const a = r() * 6.283,
        d = from + r() * (to - from),
        x = cx + Math.cos(a) * d,
        z = cz + Math.sin(a) * d;
      if (!onIce(x, z) && !onHouse(x, z) && dry(x, z) && ok(x, z) && free(x, z, 0.45) && roomy(x, z)) {
        put(kind, x, z);
        made++;
      }
    }
  };
  // In the shallows, where you can still stand.
  const wade = (kind, n, least = 0.3) => {
    for (let k = 0, made = 0; k < 6000 && made < n; k++) {
      const x = (r() - 0.5) * 150,
        z = (r() - 0.5) * 150,
        d = -height(x, z);
      if (
        d > least &&
        d < 0.85 &&
        waterAt(x, z) <= 0 &&
        slope(x, z) < 0.3 &&
        free(x, z, 0.4) &&
        [0, 1, 2, 3].filter((a) => {
          const q = -height(x + Math.cos(a * 1.57), z + Math.sin(a * 1.57));
          return q > -0.6 && q < 1;
        }).length > 2
      ) {
        put(kind, x, z);
        made++;
      }
    }
  };
  const inn = (least) => (x, z) => inland(x, z) > least;
  const moon = (n, least) => {
    const from = finds.length;
    // In clearings, where you can see them shine.
    near(
      'moonflower',
      0,
      0,
      6,
      58,
      n,
      (x, z) => inland(x, z) > least && trees.every((t) => hyp(t.x - x, t.z - z) > t.r + (ID === 'ring' ? 1.6 : 2.6)),
    );
    for (const f of finds.slice(from)) f.night = true;
  };
  if (!HOME) {
    near('stick', 0, 0, 0, 64, 16, inn(3));
    near('fibre', 0, 0, 0, 60, ID === 'ring' ? 10 : 16, inn(4));
    near('stone', 0, 0, 0, 60, ID === 'ring' ? 8 : 18, inn(6));
    wade('seagrass', ID === 'ring' ? 16 : 6);
    if (ID === 'castle') {
      for (const [x, z] of HOUSES) {
        near('yam', x, z, 3.6, 7, 2);
      }
      near('yam', 30, 6, 0, 22, 5);
      near('pineapple', 10, 30, 0, 34, 9, inn(9));
      near('pepper', MOUNTAIN.x, MOUNTAIN.z, 10, 26, 6);
      near('metal', MOUNTAIN.x, MOUNTAIN.z, 2, 9, 3);
      near('shell', 0, 0, 0, 64, 6, (x, z) => inland(x, z) < 8);
    }
    if (ID === 'ring') {
      near('shell', 0, 0, 0, 66, 20, (x, z) => inland(x, z) < 8);
      wade('pearl', 7, 0.55);
      near('pineapple', 0, 0, 20, 60, 4, inn(7));
    }
    if (ID === 'pine') {
      near('metal', MOUNTAIN.x, MOUNTAIN.z, 8, 22, 5);
      near('crystal', MOUNTAIN.x, MOUNTAIN.z, 0, 13, 4, (x, z) => height(x, z) > 8);
    }
    if (ID === 'blossom') {
      near('yam', 0, 0, 20, 56, 8, inn(9));
      near('clay', 0, 0, 10, 50, 6, inn(9));
      near('metal', 0, 0, 20, 56, 4, inn(8));
      near('shell', 0, 0, 0, 64, 6, (x, z) => inland(x, z) < 8);
    }
    if (ID === 'fire') {
      near('obsidian', MOUNTAIN.x, MOUNTAIN.z, 10, 40, 16, (x, z) => height(x, z) > 5);
      near('pepper', 0, 0, 0, 58, 12, inn(9));
      near('metal', -10, 32, 2, 7, 3);
      near('shell', 0, 0, 0, 64, 5, (x, z) => inland(x, z) < 8);
    }
    // On the reef, for divers.
    if (ID === 'ring')
      for (const [kind, n, low, high] of [
        ['pearl', 6, -6.5, -3],
        ['coral', 16, -7, -2],
      ])
        for (let k = 0, made = 0; k < 4000 && made < n; k++) {
          const a = r() * 6.283,
            d = Math.sqrt(r()) * REEF.r,
            x = REEF.x + Math.cos(a) * d,
            z = REEF.z + Math.sin(a) * d,
            y = height(x, z);
          if (
            y < low ||
            y > high ||
            slope(x, z) > 0.7 ||
            [...WRECKS, ...CHESTS].some((o) => hyp(o.x - x, o.z - z) < 3) ||
            finds.some((f) => hyp(f.x - x, f.z - z) < 2.2)
          )
            continue;
          put(kind, x, z, y);
          finds.at(-1).deep = true;
          made++;
        }
    moon(ID === 'ring' ? 6 : 9, ID === 'ring' ? 5 : 9);
    return;
  }
  // Plenty by the camp, so the first minute teaches itself.
  near('stick', SPAWN.x, SPAWN.z, 3, 10, 5);
  near('stone', SPAWN.x, SPAWN.z, 4, 11, 4);
  near('fibre', SPAWN.x, SPAWN.z, 6, 14, 4, (x, z) => inland(x, z) > 9);
  near('stick', 0, 0, 0, 64, 9, (x, z) => {
    const c = inland(x, z);
    return c > 3.5 && c < 9;
  }); // washed up on the sand
  const wood = trees.filter((t) => t.kind !== 'fern' && t.kind !== 'palm');
  for (let k = 0, made = 0; k < 400 && made < 16; k++) {
    const t = wood[(r() * wood.length) | 0],
      a = r() * 6.283,
      d = t.r + 0.9 + r() * 1.3,
      x = t.x + Math.cos(a) * d,
      z = t.z + Math.sin(a) * d;
    if (dry(x, z) && free(x, z, 0.35) && roomy(x, z)) {
      put('stick', x, z);
      made++;
    }
  }
  near('stone', 0, 0, 0, 62, 18, (x, z) => {
    const [a, b] = gradient(x, z, bare, 3);
    return hyp(a, b) > 0.35 || r() < 0.06;
  }); // at the foot of cliffs, mostly
  near('fibre', 0, 0, 0, 58, 18, (x, z) => inland(x, z) > 11 && pathDist(x, z) > 1.4);
  near('clay', POND.x, POND.z, POND.r - 0.4, POND.r + 2.4, 9, (x, z) => height(x, z) < POND.level + 0.9);
  near('metal', 55.4, 19.6, 1.8, 6, 3);
  near('metal', SPAWN.x + 7.6, SPAWN.z + 0.6, 0.9, 3, 1);
  for (const [x, z] of [
    [-17.6, -9.4],
    [-10.4, -5.6],
  ])
    put('metal', x, z, CAVE.floor);
  wade('seagrass', 8);
  near('shell', 0, 0, 0, 64, 8, (x, z) => inland(x, z) < 8);
  moon(12, 10);
  // In the secret room.
  for (const [kind, x, z] of [
    ['mushroom', 3.3, -17.9],
    ['mushroom', 6, -18],
    ['crystal', 7, -20.9],
    ['crystal', 3, -21.3],
  ])
    put(kind, x, z, CAVE.floor);
})();

// Some flowers only open after dark. The game keeps this up to date.
export const hours = { night: 0 };
export const here = (f) => !(f.gone > 0) && (!f.night || hours.night > 0.5);
// The nearest thing within reach, or null: { from: 'finds' | 'fruit' | 'loose', thing, d }
export function nearest(p, reach = GRAB) {
  let best = null,
    near = reach;
  for (const [from, list] of [
    ['finds', finds],
    ['fruit', fruit],
    ['loose', loose],
  ])
    for (const thing of list)
      if ((from === 'loose' ? thing.age > 0.4 : here(thing)) && Math.abs(thing.x - p.x) < near && Math.abs(thing.y - p.y) < 1.3) {
        const d = hyp(thing.x - p.x, thing.z - p.z);
        if (d < near) {
          near = d;
          best = { from, thing, d };
        }
      }
  return best;
}
export function pickUp(p, found) {
  const { from, thing } = found;
  if (!add(p.pack, thing.kind, 1, thing.wear)) {
    p.events.push('full');
    return false;
  }
  if (from === 'loose') loose.splice(loose.indexOf(thing), 1);
  else if (from === 'fruit') {
    thing.gone = BACK.fruit;
    p.eaten.push(thing);
    p.eaten.sort((a, b) => a.gone - b.gone);
  } else thing.gone = BACK[thing.kind];
  p.picked = 0;
  p.face = Math.atan2(thing.x - p.x, thing.z - p.z);
  gain(p, thing.kind, thing.x, thing.y, thing.z);
  return true;
}
export function gain(p, kind, x, y, z) {
  p.events.push('got:' + kind);
  (p.gains ||= []).push({ kind, x, y, z });
}
export function toss(kind, x, y, z, vx, vy, vz, wear) {
  loose.push({ kind, x, y, z, vx, vy, vz, wear, age: 0, turn: x * 7 });
  if (loose.length > LOOSE)
    loose.splice(
      Math.max(
        0,
        loose.findIndex((o) => !ITEMS[o.kind].uses && !ITEMS[o.kind].place && !ITEMS[o.kind].charm && !ITEMS[o.kind].light),
      ),
      1,
    );
} // when there is too much about, the oldest bit of clutter goes, never a tool
// Puts a pile down in front of you.
export function throwDown(p, got) {
  const s = Math.sin(p.face),
    c = Math.cos(p.face);
  for (let k = 0; k < got.n; k++) {
    const side = ((k % 5) - 2) * 0.35 * (got.n > 1);
    toss(
      got.kind,
      p.x + s * 0.4,
      p.y + 0.8,
      p.z + c * 0.4,
      s * (1.6 + ((k / 5) | 0) * 0.6) + c * side,
      2,
      c * (1.6 + ((k / 5) | 0) * 0.6) - s * side,
      got.wear,
    );
  }
  p.events.push('put');
  return true;
}
export function drop(p, slot, n = 1) {
  const got = take(p.pack, slot, n);
  return got ? throwDown(p, got) : false;
}
// Eats one. Never wastes food on a full set of hearts.
export function eat(p, slot, bag = p.pack) {
  const food = ITEMS[bag[slot]?.kind]?.food;
  if (!food) return false;
  if (p.health >= p.max && !ITEMS[bag[slot].kind].effect && !(ITEMS[bag[slot].kind].extra > (p.extra || 0))) {
    p.events.push('hearty');
    return false;
  }
  const it = ITEMS[bag[slot].kind];
  take(bag, slot);
  p.health = Math.min(p.max, p.health + food);
  if (it.extra) p.extra = it.extra;
  p.events.push('ate');
  if (it.effect) {
    p.buff = { kind: KINDS.find((k) => ITEMS[k] === it), left: it.lasts * (p.perks?.includes('kitchen') ? 2 : 1) };
    p.events.push('buff');
  }
  return true;
}

// Effects that do not come from food.
export const EXTRA = {
  rested: {
    name: 'Well rested',
    effect: { thrift: 0.6 },
    lasts: 360,
    does: 'Well rested',
    text: 'You slept well. Everything is less tiring for six minutes.',
  },
};
// Charms he carries and the last dish he ate, turned into the numbers player.js uses.
export function boons(p, dt) {
  if (p.buff && (p.buff.left -= dt) <= 0) {
    p.buff = null;
    p.events.push('faded');
  }
  let quick = 1,
    thrift = 1,
    buoyant = 1,
    windborne = 1,
    shine = 0,
    grip = 1,
    swift = 1,
    warm = false,
    fireproof = false;
  const use = (e) => {
    quick *= e.quick ?? 1;
    thrift *= e.thrift ?? 1;
    buoyant *= e.buoyant ?? 1;
    windborne *= e.windborne ?? 1;
    grip *= e.grip ?? 1;
    swift *= e.swift ?? 1;
    warm ||= !!e.warm;
    shine = Math.max(shine, e.shine ?? 0);
    fireproof ||= !!e.fireproof;
  };
  const seen = new Set();
  for (const o of [...p.pack, ...(p.off || [])]) {
    const c = o && ITEMS[o.kind].charm;
    if (c && !seen.has(o.kind)) {
      seen.add(o.kind);
      use(c);
    }
  }
  if (p.buff) use((ITEMS[p.buff.kind] || EXTRA[p.buff.kind]).effect);
  if (p.perks?.includes('hall')) grip *= 0.67;
  Object.assign(p, { quick, thrift, buoyant, windborne, shine, grip, swift, warm: warm || (!!p.buff && !!ITEMS[p.buff.kind]), fireproof });
}

// F picks up. Held down, it keeps picking up.
export function stepPick(p, input, dt) {
  p.pack ??= makePack();
  p.picked = (p.picked ?? 9) + dt;
  p.full = Math.max(0, (p.full || 0) - dt);
  grow(p, dt);
  for (const o of loose) {
    o.age += dt;
    if (o.still) continue;
    o.vy -= 20 * dt;
    o.x += o.vx * dt;
    o.y += o.vy * dt;
    o.z += o.vz * dt;
    const g = ground(o.x, o.y + 0.4, o.z) + 0.02; // the floor he is on, not the mountain above it
    if (o.y < g) {
      o.y = g;
      if (o.vy < -2.5) {
        o.vy *= -0.3;
        o.vx *= 0.5;
        o.vz *= 0.5;
      } else {
        o.still = true;
        const w = waterAt(o.x, o.z, o.y);
        if (g < w - 0.5) {
          o.x = p.safe.x;
          o.z = p.safe.z;
          o.y = height(o.x, o.z);
        }
      }
    } // things that roll into deep water wash back
  }
  if (
    (input.pick || (input.pickHeld && p.picked > 0.3)) &&
    (p.mode === 'ground' || p.mode === 'dive') &&
    p.picked > 0.18 &&
    !(p.full > 0)
  ) {
    const found = nearest(p);
    if (found && !pickUp(p, found)) p.full = 0.8;
  }
}
// Everything on the island grows back, even while you are down the mine.
export function grow(p, dt, away = false) {
  for (const f of finds) if (f.gone > 0 && (f.gone > dt || away || hyp(f.x - p.x, f.z - p.z) > AWAY)) f.gone = Math.max(0, f.gone - dt); // never pops up right beside you
  for (const list of [trees, boulders])
    for (const t of list) {
      if (t.rest > 0) t.rest = Math.max(0, t.rest - dt);
      if (t.logs > 0) t.logs = Math.max(0, t.logs - dt);
    }
}
// Runs after the swing: a swing that met nothing else may have met a tree or a boulder.
export function stepStrike(p) {
  const i = p.events.lastIndexOf('swish');
  if (i < 0) return;
  const tool = held(p),
    chop = force(tool, 'axe'),
    dig = force(tool, 'pick');
  let best = null,
    near = 1.9,
    stone = false;
  for (const [list, isStone] of [
    [trees, false],
    [boulders, true],
  ])
    for (const t of list) {
      const dx = t.x - p.x,
        dz = t.z - p.z,
        d = hyp(dx, dz) - t.r;
      if (d < near && Math.abs(t.y - p.y) < 1.6 && dx * Math.sin(p.face) + dz * Math.cos(p.face) > 0.35 * hyp(dx, dz)) {
        near = d;
        best = t;
        stone = isStone;
      }
    }
  if (!best) return;
  p.struck = best;
  const fall = (list) => {
    list.forEach((kind, k) => {
      const a = Math.atan2(p.z - best.z, p.x - best.x) + (k - (list.length - 1) / 2) * (list.length > 3 ? 0.55 : 0.9),
        d = best.r + 0.5;
      toss(
        kind,
        best.x + Math.cos(a) * d,
        best.y + (stone ? 0.8 : Math.min(best.h, 3.2)),
        best.z + Math.sin(a) * d,
        Math.cos(a) * 1.1,
        0.5,
        Math.sin(a) * 1.1,
      );
    });
    p.events.push('dropped');
  };
  if (stone) {
    p.events[i] = dig ? 'dig' : 'clink';
    if (!dig) return;
    best.cracks = (best.cracks || 0) + dig;
    if (best.cracks < 3) return;
    best.cracks = 0;
    if (best.rest > 0) {
      p.events.push('bare');
      return;
    }
    best.rest = 300;
    wearOut(p);
    fall(['stone', 'stone', 'stone']);
    return;
  }
  p.events[i] = chop ? 'chop' : 'whack';
  best.hits = (best.hits || 0) + 1;
  if (chop && LOGS[best.kind]) {
    best.cuts = (best.cuts || 0) + chop;
    if (best.cuts >= 4) {
      best.cuts = 0;
      if (best.logs > 0) p.events.push('bare');
      else {
        best.logs = TREE;
        wearOut(p);
        fall(Array(LOGS[best.kind]).fill('wood'));
      }
    }
  }
  if (best.hits % 3 || best.rest > 0) return;
  best.rest = TREE;
  fall(DROPS[best.kind] || ['stick']);
}
