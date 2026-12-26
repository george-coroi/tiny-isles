import * as THREE from 'three';
import { U, pixelPass, calmPass, glowPass, HERO, FEET } from './look.js';
import { ID, ISLES, HOME, LAVA, COLD } from './isles.js';
import {
  MOUNTAIN,
  POND,
  HALF,
  CHESTS,
  chestY,
  inCave,
  waterAt,
  inFalls,
  surface,
  wildness,
  inland,
  clamp,
  smooth,
  height,
  stream,
  SPAWN,
  CAVE,
  SHAFT,
} from './world.js';
import { makePlayer, step, canDive, mountUp, dismount } from './player.js';
import { buildTerrain } from './terrain.js';
import { buildPlants, SUN } from './plants.js';
import { buildLife } from './life.js';
import { stepCritters, beggar, treat, heard } from './critters.js';
import { buildPrints } from './prints.js';
import { makeSound } from './sound.js';
import { buildRuins } from './ruins.js';
import { buildIsleRuins } from './isleruins.js';
import { buildHero } from './hero.js';
import { stepGlow, rocks, PER_HEART } from './glow.js';
import { growHearts, trialsWon, trialsOn } from './hearts.js';
import { Bits, buildGlow } from './glowlook.js';
import { buildHud } from './hud.js';
import {
  count,
  add,
  gain,
  finds,
  hours,
  ITEMS,
  EXTRA,
  HOT,
  makePack,
  throwDown,
  nearest,
  held,
  stepPick,
  stepStrike,
  grow,
  eat,
  drop,
  boons,
  toss,
} from './items.js';
import { make, mend, putDown, packUp, stepBuilt, station, stepJobs, collect, PLACES, buy } from './craft.js';
import { cast, pull, stepFish } from './fish.js';
import {
  makeLevel,
  stepMine,
  stepDanger,
  stepDig,
  ladder,
  arrive,
  facing,
  shroom,
  pickShroom,
  tally,
  ORES,
  N as CELLS,
  C as CELL,
} from './mine.js';
import { buildMine } from './minelook.js';
import { buildTackle } from './tackle.js';
import { buildCraftUi } from './craftui.js';
import { pictures as drawPictures } from './icons.js';
import { stepRoom, spotIn, putIn, shiftTo, takeUp, moveIn, reachIn, WAY, POT, WALLS, FLOORS } from './room.js';
import { buildRoom } from './roomlook.js';
import { wakeUp, bagsHere, openBag, material } from './bags.js';
import { stationIn, UPGRADE_TIME, startRaise, stepUpgrades, STATIONS, TOP, levelOf, upgradeNeed, raise, toStash, oneOnly } from './base.js';
import { light, partOfDay, passTime, rain } from './sky.js';
import { buildRain } from './rainlook.js';
import { buildReef, REEF_LIFE } from './reeflook.js';
import { buildTaiga } from './taigalook.js';
import { buildTrials } from './trialook.js';
import { buildVillage } from './villageshow.js';
import { buildHush } from './hushlook.js';
import { buildFlow } from './flowlook.js';
import { makeMusic } from './music.js';
import {
  PITCH as SEA_PITCH,
  BEND,
  CHART,
  bearings,
  boat,
  sea,
  castOff,
  castOffPort,
  stepSea,
  seaOffer,
  search,
  nearestIsle,
  known,
  LAND,
} from './sea.js';
import { enterPort, stepPort, byRaft, RAFT, PORT, REACH, harbour as PORT_OPEN } from './port.js';
import { buildPort } from './portlook.js';
import { buildSecrets } from './secretlook.js';
import {
  resetSecrets,
  stepSecrets,
  mossNear,
  fillGap,
  find,
  bottleNear,
  readBottle,
  bottle,
  starNear,
  catchStar,
  star,
  buoyNear,
  BUOY,
  typed as code,
  moss,
  mob,
} from './secrets.js';
import { makePad, nextThing, NAMES } from './pad.js';
import { WET } from './flume.js';
import { resetFlow, stepFlow, gateNear, openGate, hopIn, lacks } from './flow.js';
import { DEEP, LINES, lanternNear, hushNear, lightUp, meetHush, stepHush, LANTERNS, HUSH, deep } from './hush.js';
import {
  HERE,
  TALE,
  rumble,
  people,
  person,
  words,
  resetVillage,
  stepVillage,
  lookCloser,
  startChase,
  lionNear,
  personNear,
  talkTo,
  friend,
  HUSHED,
  keepWatch,
  heardAll,
  songDone,
  VERSES,
  WATCHED,
} from './village.js';
import { trialNear, startTrial, stepTrial, stopTrial, bestOf, timeText, TRIALS } from './trials.js';
import {
  steed,
  stepWild,
  patchNear,
  bare_,
  thick,
  berries,
  plantLichen,
  gather,
  deerNear,
  feed,
  woolNear,
  pickWool,
  wild,
} from './wild.js';
import { note, lookThrough, lookRound, goals, stageOf } from './journal.js';
import { stepGuide, nextTip } from './guide.js';
import { readSettings, keepSettings } from './settings.js';
import {
  howLong,
  working,
  stepWorks,
  SITES,
  siteNear,
  needs,
  stage,
  finished,
  build,
  rest,
  mendAll,
  bedNear,
  bedAt,
  plant,
  pick as pickBed,
  growBeds,
  CROPS,
  DONE,
} from './sites.js';
import { buildSites } from './sitelook.js';
import { buildItems } from './itemlook.js';
import { buildPackUi, buildBar } from './packui.js';
import { store, restore, forget, unpack, pack as saveText, KEY, SPARE, backUp, backups } from './save.js';
import { deepView } from './deepview.js';
import { makeCam, steer, swing, heading, follow, indoors } from './camera.js';

// Some browsers refuse storage altogether: then the game simply is not saved.
function localStorageOr() {
  try {
    return window.localStorage;
  } catch {
    return {
      getItem: () => null,
      setItem() {
        throw 0;
      },
      removeItem() {},
    };
  }
}
const $ = (id) => document.getElementById(id),
  canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.BasicShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.setClearColor('#000000', 0);

const scene = new THREE.Scene();
const SKY = 1.85,
  FILL = 0.8,
  sky = new THREE.HemisphereLight('#98a9d6', '#6c7a78', SKY),
  sun = new THREE.DirectionalLight('#ffe4ad', 3.3),
  fill = new THREE.DirectionalLight('#6fa0c0', FILL);
fill.position.set(1, 0.25, 0.7); // cool light, so shaded cliffs are not black
sun.castShadow = true;
sun.shadow.normalBias = 0.06;
sun.shadow.bias = -0.0008;
scene.add(sky, sun, sun.target, fill);
const SHADOW = 2048;
sun.shadow.mapSize.set(SHADOW, SHADOW);

buildTerrain(scene);
buildRuins(scene);
buildIsleRuins(scene);
const plants = buildPlants(scene),
  life = buildLife(scene),
  hero = buildHero(scene),
  player = makePlayer();
Object.assign(player, {
  pack: makePack(),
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
  hand: 0,
  built: [],
  deepest: 0,
  boat: 0,
  buff: null,
  hearth: { job: null },
  opened: [],
  others: {},
  gains: [],
  swing: 9,
  stones: 0,
  max: 100,
});
const returned = restore(localStorageOr(), player);
const bits = new Bits(scene),
  glow = buildGlow(scene, bits),
  prints = buildPrints(scene),
  sound = makeSound(),
  items = buildItems(scene, bits),
  pictures = drawPictures(),
  tackle = buildTackle(scene, bits),
  pit = buildMine(),
  rebuilt = buildSites(scene, bits);
// What he carries for light, in either hand, also lights the island's cave.
const glim = HOME ? new THREE.PointLight('#ffd9a0', 0, 11, 0.9) : null;
if (glim) scene.add(glim);
const lit = () => Math.max(ITEMS[held(player)?.kind]?.light || 0, ITEMS[player.off[0]?.kind]?.light || 0, player.shine || 0);
// Down the mine: the level he is on, the ones he has seen on this trip, and which trip it is. Null on the island.
let mine = null,
  trip = { seed: 1, levels: new Map() };
// In the hut: whether he is inside, what he is carrying about, and how far round he has turned it.
let sheets = 0; // how hard it is raining
let launching = false;
let atSea = false, // on the raft, between the islands
  water_ = null; // the sea's own scene, made the first time he sails
let atPort = false; // walking about on the floating port
let indoor = false,
  carry = null,
  about = 0,
  want = null;
const cabin = buildRoom(items.model),
  harbour = buildPort(),
  under = () => !!mine || indoor || atSea || atPort,
  likes = readSettings(localStorageOr());
sun.castShadow = likes.shadows;
sound.levels(likes.volume, likes.nature);
const music = makeMusic();
music.volume((likes.music * likes.volume) / 100);
player.gentle = likes.gentle;
lookThrough(player);
for (const k of ['hall', 'shack', 'forge']) if (stageOf(player, k) >= DONE && !player.perks.includes(k)) player.perks.push(k); // rewards added since he finished them
const drizzle = buildRain(scene, bits),
  reef = buildReef(scene, bits),
  taiga = buildTaiga(scene),
  gates = buildTrials(scene, bits),
  village = buildVillage(scene, bits),
  waters = buildFlow(scene, bits),
  hidden = buildSecrets(scene, bits),
  below_ = buildHush(scene, bits);
resetVillage(player);
resetFlow(player);
resetSecrets(player);

// ---- Camera: tilted view with no perspective, drawn small and enlarged so pixels stay crisp ----
const RANGE = 220,
  camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, RANGE);
const calm = calmPass(),
  halo = glowPass(),
  plain = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
let effects = likes.effects;
const lowView = deepView(U);
let deepNow = 0; // how steeply the new look is looking down, or 0 when it is not in use
let turn = 0,
  grain = [1, 1],
  most = [2, 2]; // samples across and down one pixel: more only while the view turns, fewer on a slow computer
const post = pixelPass(),
  postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
  EDGE = 2;
const target = new THREE.WebGLRenderTarget(4, 4, {
  minFilter: THREE.NearestFilter,
  magFilter: THREE.NearestFilter,
  depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType),
});
// The hero gets his own small picture, seen from a little lower down, so his face shows and his pixels never crawl over the world's.
const LOWER = 0.72,
  TALL = 1.12,
  heroCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 100),
  portrait = new THREE.WebGLRenderTarget(HERO, HERO, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
heroCam.layers.set(1);
for (const l of [sky, sun, fill]) l.layers.enable(1);
scene.traverse((o) => {
  if (o.isPointLight) o.layers.enable(1);
});
hero.root.traverse((o) => o.layers.enable(1));
const hearts = buildHud(PER_HEART);
let taught = false;
let W = 0,
  H = 0,
  scale = 1,
  coarse = 0,
  fine3 = null;
coarse = likes.chunky ? 1 : 0;
function resize() {
  const dpr = window.devicePixelRatio || 1,
    w = Math.max(2, Math.round(innerWidth * dpr)),
    h = Math.max(2, Math.round(innerHeight * dpr));
  scale = Math.max(h < 640 ? 1 : 2, Math.floor(h / 400)) + coarse;
  W = Math.ceil(w / scale) + EDGE * 2;
  H = Math.ceil(h / scale) + EDGE * 2;
  renderer.setPixelRatio(1);
  renderer.setSize(w, h, false);
  target.setSize(W, H);
  fine3?.dispose();
  fine3 = null;
  grain = [1, 1];
  plain.setSize(W, H);
  halo.size(W, H);
  calm.uniforms.size.value.set(W, H);
  U.uSize.value.set(W, H);
  turn = 0;
  post.uniforms.size.value.set(W, H);
  $('ring').style.width = $('ring').style.height = (13 * Math.max(2, scale)) / dpr + 'px';
  hearts.size(Math.max(2, scale) / dpr);
}
addEventListener('resize', resize);
resize();

const ZOOMS = [10, 13, 17, 24, 32, 44],
  zoomBy = (n) => {
    cam.zoom = Math.min(ZOOMS.length - 1, Math.max(0, cam.zoom + n));
  },
  still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const cam = { ...makeCam(), sail: 0, zoom: 3, ppu: 24, focus: new THREE.Vector3(player.x, player.y + 1, player.z) };

// ---- Input ----
const keys = new Set(),
  pressed = new Set();
const GAME_KEYS = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
  'ShiftLeft',
  'ShiftRight',
  'KeyC',
  'KeyQ',
  'KeyE',
  'KeyF',
  'KeyR',
  'KeyX',
  'KeyV',
]);
let turnedAt = 0;
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (bench.open) {
    if (e.code === 'Escape' || e.code === 'KeyR' || (e.code === 'KeyF' && !e.repeat)) {
      e.preventDefault();
      shutBench();
    }
    return;
  }
  if (e.code === 'KeyJ' && !e.repeat) {
    e.preventDefault();
    if (!ui.open) bag(true, null, 'journal');
    else if (ui.page === 'journal') bag(false);
    else ui.turnTo('journal');
    return;
  }
  if (e.code === 'KeyT' && !e.repeat) {
    e.preventDefault();
    if (!ui.open) bag(true, null, 'map');
    else if (ui.page === 'map') bag(false);
    else ui.turnTo('map');
    return;
  }
  if ((e.code === 'KeyR' && !e.repeat) || (e.code === 'Escape' && !e.repeat)) {
    e.preventDefault();
    if (carry) {
      carry = null;
      return;
    }
    if (e.code === 'Escape' && !ui.open) {
      bag(true, null, 'settings');
      return;
    }
    bag(!ui.open);
    return;
  }
  if (ui.open) {
    if (ui.key(e)) e.preventDefault();
    return;
  }
  if (GAME_KEYS.has(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  pressed.add(e.code);
  if (code(e.code)) {
    player.bighead = !player.bighead;
    say(player.bighead ? 'You feel very clever.' : 'You feel normal again.', 2600);
    sound.play('goldheart');
  }
  if (/^Digit\d$/.test(e.code)) choose((+e.code[5] + 9) % 10);
  if (e.code === 'KeyX') swapOff();
  if (e.code === 'KeyC' && indoor) {
    about = (about + 1) % 4;
    pressed.delete('KeyC');
  }
  if (e.code === 'KeyV') cam.zoom = (cam.zoom + 1) % ZOOMS.length;
  if (e.code === 'Equal' || e.code === 'NumpadAdd') zoomBy(1);
  if (e.code === 'Minus' || e.code === 'NumpadSubtract') zoomBy(-1);
  if (e.code === 'KeyQ' || e.code === 'KeyE') turnedAt = performance.now();
  if (e.code === 'KeyM') say(sound.toggle() ? 'Sound on' : 'Sound off');
  if (e.code === 'KeyH') $('help').hidden = !$('help').hidden;
});
addEventListener('keyup', (e) => {
  if (keys.delete(e.code) && (e.code === 'KeyQ' || e.code === 'KeyE') && performance.now() - turnedAt < 220) {
    cam.spin = 0;
    swing(cam, e.code === 'KeyE' ? 1 : -1);
  }
}); // a tap goes round one eighth; holding turns freely
addEventListener('blur', () => {
  keys.clear();
  pressed.clear();
  mouse.down = false;
});
let wheel = 0;
addEventListener(
  'wheel',
  (e) => {
    if (e.ctrlKey) e.preventDefault();
    if (busy()) return;
    wheel += e.deltaY;
    if (Math.abs(wheel) < 60) return;
    const by = Math.sign(wheel);
    wheel = 0;
    if (e.buttons & 2) mouse.pulled = 99;
    const zoom = e.ctrlKey || e.buttons & 2;
    if (zoom ? likes.wheel === 'items' : likes.wheel === 'zoom') zoomBy(-by);
    else choose((player.hand + by + HOT) % HOT);
  },
  { passive: false },
);
// The left button uses what is in his hand, towards the pointer. The right button opens, eats or places on a click, and turns the view on a drag.
const mouse = { x: 0, y: 0, down: false, pulled: 99, dx: 0, dy: 0 };
canvas.addEventListener('pointerdown', (e) => {
  if (ui.open || bench.open) {
    if (!ui.open) shutBench();
    else if (!ui.outside(e.button === 2)) bag(false);
    return;
  }
  canvas.setPointerCapture(e.pointerId);
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  if (e.button === 0) {
    mouse.down = true;
    pressed.add('Use');
  }
  if (e.button === 2) mouse.pulled = 0;
  if (e.button === 1) {
    e.preventDefault();
    swing(cam, 0, player.face + Math.PI);
  } // look the way he is looking
});
canvas.addEventListener('pointermove', (e) => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  if (e.buttons & 2 && !busy()) {
    mouse.pulled += Math.abs(e.movementX) + Math.abs(e.movementY);
    if (mouse.pulled > 5) {
      mouse.dx -= e.movementX * 0.00007 * likes.turn;
      mouse.dy += e.movementY * 0.00007 * likes.turn;
    }
  }
});
canvas.addEventListener('pointerup', (e) => {
  if (e.button === 2) {
    if (mouse.pulled <= 5 && !busy()) pressed.add('Off');
    mouse.pulled = 99;
  }
});
for (const k of ['pointerup', 'pointercancel'])
  addEventListener(k, (e) => {
    if (k === 'pointercancel' || e.button === 0) mouse.down = false;
  });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
const down = (...k) => (k.some((c) => keys.has(c)) ? 1 : 0);

// ---- A controller, if there is one. It presses the same keys. ----
const typed = (code, on) => dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true }));
const windowNow = () => (bench.open ? $('craft') : $('pack')),
  things = () => [...windowNow().querySelectorAll('button, input')].filter((e) => !e.disabled && e.offsetParent);
const pad = makePad({
  key: typed,
  use(on) {
    mouse.down = on;
    if (on) pressed.add('Use');
  },
  off: () => pressed.add('Off'),
  turn: (x, y) => steer(cam, (-x * likes.turn) / 100, (y * likes.turn) / 100),
  hold: (by) => choose((player.hand + by + HOT) % HOT),
  ahead: () => swing(cam, 0, player.face + Math.PI),
  windowOpen: () => busy(),
  inWindow(what, x, y) {
    const all = things(),
      at = document.activeElement,
      e = all.includes(at) ? at : null;
    if (what === 'move') {
      if (!e) return all[0]?.focus();
      if (e.type === 'range' && x) {
        e.value = +e.value + x * +e.step;
        e.dispatchEvent(new Event('input'));
        return;
      }
      const i = nextThing(
        e.getBoundingClientRect(),
        all.map((q) => q.getBoundingClientRect()),
        x,
        y,
      );
      if (i !== null) {
        all[i].focus();
        all[i].scrollIntoView({ block: 'nearest' });
      }
    } else if (what === 'press' || what === 'send') {
      if (!e) return;
      if (e.bag)
        e.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', shiftKey: what === 'send', bubbles: true, cancelable: true }));
      else if (what === 'press') e.click();
    } else if (what === 'scroll') windowNow().scrollTop += x;
    else if (what === 'tab') {
      if (ui.open) ui.turnBy(x);
    } else if (bench.open) shutBench();
    else bag(false);
  },
});
addEventListener('keydown', (e) => e.isTrusted && pad.forget());
addEventListener('pointerdown', () => pad.forget());
function readInput() {
  const f = down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown'),
    s = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft');
  const [px, py] = pad.move,
    pushed = Math.hypot(px, py),
    way = pushed ? heading(cam, -py, px) : heading(cam, f, s);
  const input = {
    ...(pushed ? { x: way.x * pushed, z: way.z * pushed } : way),
    run: down('ShiftLeft', 'ShiftRight') > 0 || (pushed > 0 && pad.run),
    jumpHeld: down('Space') > 0,
    jump: pressed.has('Space'),
    drop: pressed.has('KeyC'),
    dropHeld: down('KeyC') > 0,
    use: pressed.has('Use'),
    off: pressed.has('Off'),
    useHeld: mouse.down,
    act: pressed.has('KeyF'),
    pickHeld: down('KeyF') > 0,
    hit: false,
    pick: false,
  };
  pressed.clear();
  return input;
}

// ---- On-screen display ----
const ring = $('ring').getContext('2d');
let ringKey = '';
const spot = new THREE.Vector3();
const place = (x, y, z) => {
  spot.set(x, y, z).project(deepNow ? lowView.camera : camera);
  return [(spot.x * 0.5 + 0.5) * innerWidth, (0.5 - spot.y * 0.5) * innerHeight];
};
function hud(dt) {
  hearts.update(player, dt);
  bar(player);
  bench.tick();
  below();
  clock();
  clockUp();
  signs();
  if (HERE) speech();
  teach(dt);
  // What F would do here, or when to pull.
  const f = busy()
    ? null
    : player.fish
      ? player.fish.state === 'bite'
        ? { word: 'Pull!', key: 'Click', x: player.fish.x, y: player.fish.y + 0.7, z: player.fish.z }
        : null
      : offer();
  const spot = f ? place(f.x, f.y, f.z) : [0, 0];
  if (f) {
    // Never across his face: a label that would cover him goes just above his head.
    const [hx, hy] = place(view.x, view.y + 2.1, view.z),
      [, fy] = place(view.x, view.y, view.z);
    if (Math.abs(spot[0] - hx) < 30 + f.word.length * 4.5 && spot[1] > hy - 6 && spot[1] < fy + 6) spot[1] = hy - 16;
  }
  ui.tag(f ? f.word : '', ...spot, pad.used ? NAMES[f?.key || 'F'] : f?.key);
  if (!taught && !f && !under()) {
    const b = rocks.find((b) => b.on && b.fall <= 0 && Math.hypot(b.x - player.x, b.z - player.z) < 2.6 && Math.abs(b.y - player.y) < 2);
    if (b) ui.tag('Hit it', ...place(b.x, b.y + 1.9, b.z), 'Click');
  }
  const air = player.mode === 'dive' || player.breath < 99,
    s = air ? player.breath : player.mount ? (player.mount.wind ?? 100) : player.stamina,
    key = Math.round(s / 3) + '' + player.tired + air,
    el = $('ring');
  el.style.opacity = s < 99.9 ? 1 : 0;
  const [sx, sy] = place(view.x, view.y + 1.9, view.z),
    size = el.offsetWidth;
  el.style.transform = `translate(${Math.round(sx + size * 0.9)}px,${Math.round(sy - size * 0.5)}px)`;
  if (key === ringKey) return;
  ringKey = key;
  ring.clearRect(0, 0, 13, 13);
  for (let y = 0; y < 13; y++)
    for (let x = 0; x < 13; x++) {
      const d = Math.hypot(x - 6, y - 6);
      if (d > 6.3 || d < 2.4) continue;
      const a = (Math.atan2(x - 6, 6 - y) / 6.2832 + 1) % 1;
      ring.fillStyle =
        d > 5.4 || d < 3.2
          ? '#17323f'
          : a * 100 < s
            ? player.tired || (air && s < 25)
              ? '#e0553f'
              : air
                ? '#6fd8f0'
                : s < 30
                  ? '#ffb45e'
                  : '#b6e04f'
            : '#2f5a4c';
      ring.fillRect(x, y, 1, 1);
    }
}
// ---- Backpack and saving ----
const ui = buildPackUi(pictures, {
  make: (r) => {
    if (!make(player, r)) sound.play('full');
  },
  throwOut: (o) => {
    if (under()) {
      // Only when the bag shuts on something with nowhere to go: it waits for him at camp, not overboard or lost in the dark.
      const { x, z } = player.shelter || SPAWN;
      for (let i = 0; i < o.n; i++) toss(o.kind, x, height(x, z) + 1, z, 0, 2, 0, o.wear);
      return;
    }
    throwDown(player, o);
  },
  canDrop: () => !under(),
  packUp: (c) => packAway(c),
  extra: (c) => shiftOffer(c),
  canPack: (c) => canPack(c),
  nameOf: (c) => (c.kind === 'stash' ? `Stash, level ${levelOf(c)} of ${TOP}` : 'Chest'),
  portrait: likeness,
  changed() {
    due = Math.min(due, 1);
    if (ui.open) sound.play('grip');
  },
  close: () => bag(!ui.open),
  wipe() {
    wiped = true;
    forget(localStorageOr());
    location.reload();
  },
  toFile,
  fromFile,
  goBack,
  settings: settingsList(),
  quit:
    location.protocol === 'isles:'
      ? () => {
          bag(false);
          keep();
          window.close();
        }
      : null,
});
const packAway = (b) => (indoor ? takeUp(player.room, player, b) : packUp(player, b));
// Benches, furnaces and chests can go into the hut with everything still in them, and be moved about once they are there.
function shiftOffer(b) {
  const soon = () => {
      due = Math.min(due, 0.5);
    },
    list = [];
  if (indoor && b.kind === 'stash')
    list.push({ label: 'Put materials away', stay: true, act: () => (toStash(player, player.pack, material), soon()) });
  if (b.kind === 'chest' && player.room)
    list.push({ label: 'Send it all to my stash', stay: true, act: () => (toStash(player, b.store), soon()) });
  if (indoor) {
    if (b.work > 0) list.push({ label: `Upgrading, ${howLong(b.work)} to go`, stay: true, act: () => {} });
    else if (upgradeNeed(b)) list.push({ label: `Upgrade to level ${levelOf(b) + 1}`, act: () => improve(b) });
    list.push({
      label: 'Move it',
      act: () => {
        carry = b;
        about = b.turn;
      },
    });
  } else if (player.room && player.built.includes(b) && !oneOnly(player.room, b.kind))
    list.push({
      label: 'Move it into my hut',
      act: () => {
        if (moveIn(player.room, player, b)) say('It is in your hut now.');
        soon();
      },
    });
  return list;
}
// A station in the hut gets better: the same window as for the ruins.
function improve(t) {
  const s = STATIONS[t.kind],
    level = levelOf(t);
  keys.clear();
  pressed.clear();
  mouse.down = false;
  bench.site(
    {
      key: t.kind,
      name: `${s.name}: level ${level + 1}`,
      text: s.text,
      steps: s.steps,
      level,
      need: upgradeNeed(t),
      secs: UPGRADE_TIME[level],
    },
    player,
    () => {
      if (!buy(player, upgradeNeed(t))) return;
      startRaise(player, t);
      say(`The upgrade takes ${howLong(t.work)}. You can use it as it is until then.`, 2600);
      bits.spray(40, t.x, 1, t.z, { hues: ['#fff3cf', '#ffd96a', '#c4a878'], out: 2, up: 3, pull: 4, life: 1, size: 3.4 });
      due = Math.min(due, 0.5);
    },
  );
  sound.play('bag');
}
const canPack = (b) => b.kind !== 'stash' && levelOf(b) < 2 && !b.work;
function settingsList() {
  const set = (k, after) => (v) => {
      likes[k] = v;
      keepSettings(localStorageOr(), likes);
      after?.(v);
    },
    loud = () => {
      sound.levels(likes.volume, likes.nature);
      music.volume((likes.music * likes.volume) / 100);
    },
    pct = (v) => v + '%';
  return [
    { title: 'Sound' },
    { label: 'Everything', min: 0, max: 100, step: 5, get: () => likes.volume, set: set('volume', loud), show: pct },
    { label: 'Sea, wind and animals', min: 0, max: 100, step: 5, get: () => likes.nature, set: set('nature', loud), show: pct },
    { label: 'Music', min: 0, max: 100, step: 5, get: () => likes.music, set: set('music', loud), show: pct },
    { label: 'Mute (M)', get: () => !sound.on, set: () => sound.toggle() },
    { title: 'Controls' },
    {
      label: 'Mouse wheel',
      choices: [
        ['items', 'Changes item'],
        ['zoom', 'Zooms'],
      ],
      get: () => likes.wheel,
      set: set('wheel'),
      note: () => (likes.wheel === 'items' ? 'Hold Ctrl and scroll to zoom.' : 'Hold Ctrl and scroll to change item.'),
    },
    { label: 'Turning speed', min: 40, max: 200, step: 10, get: () => likes.turn, set: set('turn'), show: pct },
    { label: 'Turn the view when land hides you', get: () => likes.auto, set: set('auto') },
    { title: 'Danger' },
    {
      label: 'Gentle mode: hearts refill, falling costs nothing',
      get: () => likes.gentle,
      set: set('gentle', (v) => {
        player.gentle = v;
      }),
    },
    { title: 'Picture' },
    {
      label: 'Zoom',
      min: 1,
      max: ZOOMS.length,
      step: 1,
      get: () => cam.zoom + 1,
      set: (v) => {
        cam.zoom = v - 1;
      },
      show: (v) => `${v} of ${ZOOMS.length}`,
    },
    {
      label: 'Full screen',
      get: () => !!document.fullscreenElement,
      set: (v) => {
        (v ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => {});
      },
    },
    {
      label: 'Shadows',
      get: () => likes.shadows,
      set: set('shadows', (v) => {
        sun.castShadow = v;
      }),
    },
    {
      label: 'New look: low camera, sunbeams and glow',
      note: () => 'Outdoors on the islands. The sea, the mine and indoors stay as they are.',
      get: () => likes.deep,
      set: set('deep', () => {}),
    },
    {
      label: 'Blur near and far, in the new look',
      get: () => likes.blur,
      set: set('blur', () => {}),
    },
    {
      label: 'Extra light and shade',
      note: () => 'Glow, dark corners, bright edges, dents and ripples. Turn it off on a slow computer.',
      get: () => likes.effects,
      set: set('effects', (v) => {
        effects = v;
      }),
    },
    {
      label: 'Bigger pixels, for slow computers',
      get: () => likes.chunky,
      set: set('chunky', (v) => {
        coarse = v ? 1 : 0;
        resize();
      }),
    },
    { title: 'With thanks to Okinawa, whose shisa inspired Rumble' },
  ];
}
// The game in a file, to carry to another computer or from the browser to the app.
function toFile() {
  const a = document.createElement('a'),
    url = URL.createObjectURL(new Blob([saveText(player)], { type: 'application/json' }));
  a.href = url;
  a.download = 'tiny-isles-save.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
// Back to one of the spare copies. What he has now is put aside.
function goBack() {
  const list = backups(localStorageOr()),
    today = new Date().toDateString();
  bag(false);
  if (!list.length) return say('There are no spare copies yet. One is made every ten minutes.', 2600);
  const about = (text) => {
    try {
      const s = JSON.parse(text);
      return `${ISLES[s.isle]?.name || 'Home Isle'}, day ${(s.days || 0) + 1}, ${Math.round((s.max || 60) / 20)} hearts`;
    } catch {
      return '';
    }
  };
  ask(
    'Go back to which copy? What you have now is put aside, not deleted.',
    list.map((o) => {
      const d = new Date(o.at),
        clock_ = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
      return {
        label:
          d.toDateString() === today
            ? `Today, ${clock_}`
            : `${d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}, ${clock_}`,
        text: about(o.text),
        act: () => {
          const box = localStorageOr(),
            now = saveText(player);
          try {
            box.setItem(SPARE, now);
            box.setItem(KEY, o.text);
            wiped = true;
            location.reload();
          } catch {
            say('This browser will not let me save.', 3000);
          }
        },
      };
    }),
  );
}
function fromFile() {
  const f = document.createElement('input');
  f.type = 'file';
  f.accept = '.json,application/json';
  f.onchange = async () => {
    const text = await f.files[0]?.text();
    if (!text) return;
    const box = localStorageOr(),
      was = saveText(player);
    if (!unpack(text, player)) {
      say('That file is not a Tiny Isles save. Nothing has changed.', 3000);
      return;
    }
    try {
      box.setItem(SPARE, was);
      box.setItem(KEY, text);
      wiped = true;
      location.reload();
    } catch {
      say('This browser will not let me save.', 3000);
    }
  };
  f.click();
}
// Him, from the front, for the inventory.
function likeness() {
  const S = 74,
    a = player.face - 0.45,
    up_ = 0.16;
  feet.copy(hero.root.position);
  hero.show(true);
  heroCam.left = -HERO / 2 / S;
  heroCam.right = HERO / 2 / S;
  heroCam.bottom = -0.08;
  heroCam.top = HERO / S - 0.08;
  heroCam.position.set(feet.x + Math.sin(a) * Math.cos(up_) * 50, feet.y + Math.sin(up_) * 50, feet.z + Math.cos(a) * Math.cos(up_) * 50);
  heroCam.lookAt(feet);
  heroCam.updateProjectionMatrix();
  heroCam.updateMatrixWorld();
  const px = new Uint8Array(HERO * HERO * 4),
    c = document.createElement('canvas');
  c.width = c.height = HERO;
  const g = c.getContext('2d'),
    im = g.createImageData(HERO, HERO);
  renderer.setRenderTarget(portrait);
  renderer.clear();
  renderer.render(scene, heroCam);
  renderer.readRenderTargetPixels(portrait, 0, 0, HERO, HERO, px);
  renderer.setRenderTarget(null);
  for (let y = 0; y < HERO; y++) im.data.set(px.subarray(y * HERO * 4, (y + 1) * HERO * 4), (HERO - 1 - y) * HERO * 4);
  for (let i = 3; i < im.data.length; i += 4) im.data[i] = im.data[i] > 0 ? 255 : 0;
  g.putImageData(im, 0, 0);
  return c.toDataURL();
}
{
  const c = document.createElement('canvas');
  c.width = c.height = 13;
  const g = c.getContext('2d');
  [
    '..ddddddd....',
    '.dlllllllld..',
    '.dlllllllld..',
    '..dGGGGGGd...',
    '.dGGggggGGd..',
    '.dGgGGGGgGd..',
    '.dGGGGGGGGd..',
    '.dGbGGGGbGd..',
    '.dgbggggbgd..',
    '.dgggGGgggd..',
    '.dgggggggggd.',
    '..ddddddddd..',
    '.............',
  ].forEach((r, y) =>
    [...r].forEach((k, x) => {
      if (k !== '.') {
        g.fillStyle = { d: '#241d2b', l: '#f0d9a0', G: '#5f8f4a', g: '#3f6b3a', b: '#5a3b28' }[k];
        g.fillRect(x + 1, y, 1, 1);
      }
    }),
  );
  $('open').append(c);
}
let wiped = false,
  due = 8;
const bench = buildCraftUi(pictures, {
    make: (x, st) => make(player, x, st),
    take: (st) => collect(player, st, player.x, player.y + 1, player.z),
    mend: (i, st) => mend(player, i, st),
    canPack: (b) => canPack(b),
    pack: (b) => packAway(b),
    extra: (b) => shiftOffer(b),
    close: () => shutBench(),
  }),
  bar = buildBar(
    pictures,
    (i) => choose(i),
    () => swapOff(),
  );
const busy = () => ui.open || bench.open;
function openBench(at, b) {
  if (at === 'chest' || at === 'stash') {
    bag(true, b);
    return;
  }
  keys.clear();
  pressed.clear();
  mouse.down = false;
  bench.show(at === 'stove' ? 'fire' : at, player, b);
  sound.play('bag');
}
function shutBench() {
  keys.clear();
  pressed.clear();
  bench.hide();
  sound.play('bag');
}
function choose(i) {
  if (i === player.hand) return;
  player.hand = i;
  if (player.fish) pull(player);
  sound.play('grip');
}
function swapOff() {
  if (busy()) return;
  if (player.fish) pull(player);
  const o = player.pack[player.hand];
  player.pack[player.hand] = player.off[0];
  player.off[0] = o;
  sound.play('grip');
  due = Math.min(due, 1);
}

// The time of day: a little sun or moon crossing a strip of sky.
const dial = $('clock').getContext('2d');
let dialKey = '';
function clock() {
  const t = player.time,
    k = Math.floor(t * 40) + partOfDay(t);
  if (k === dialKey) return;
  dialKey = k;
  const l = light(t),
    night = t > 0.7 && t < 0.955,
    u = night ? (t - 0.7) / 0.255 : t >= 0.955 ? (t - 0.955) / 0.745 : (t + 0.045) / 0.745,
    x = 3 + Math.round(u * 26),
    y = 8 - Math.round(Math.sin(u * Math.PI) * 5);
  dial.fillStyle = l.night > 0.5 ? '#16224a' : l.warm > 0.4 ? '#d8784a' : '#5cb8d8';
  dial.fillRect(0, 0, 35, 13);
  dial.fillStyle = l.night > 0.5 ? '#d8e4ff' : '#a8e4ec';
  if (l.night > 0.5)
    for (const [a, b] of [
      [4, 3],
      [11, 6],
      [18, 2],
      [27, 5],
      [31, 2],
    ])
      dial.fillRect(a, b, 1, 1);
  dial.fillStyle = l.night > 0.5 ? '#1c3a34' : '#4f9c3e';
  dial.fillRect(0, 11, 35, 2);
  dial.fillStyle = night ? '#f4f0d8' : '#ffe070';
  dial.fillRect(x, y - 1, 3, 5);
  dial.fillRect(x - 1, y, 5, 3);
  if (night) {
    dial.fillStyle = '#16224a';
    dial.fillRect(x + 1, y - 1, 3, 3);
  }
  $('clock').setAttribute('aria-label', partOfDay(t));
  $('clock').title = `Day ${player.days + 1}, ${partOfDay(t).toLowerCase()}`;
}
// The first minutes: a small job at the top left, and each control when it is first needed.
let taskKey = '',
  tip = null,
  tipFor = 0,
  look = 0,
  age = 0;
function teach(dt) {
  if (busy()) {
    $('tip').style.opacity = 0;
    return;
  }
  age += dt;
  const t = stepGuide(player),
    parts = t?.parts?.(player) || [],
    words = typeof t?.text === 'function' ? t.text(player) : t?.text,
    k = t ? words + parts.join() : '';
  if (k !== taskKey) {
    taskKey = k;
    $('task').hidden = !t;
    if (t)
      $('task').replaceChildren(
        Object.assign(new Image(), { alt: '', src: pictures[t.pic] }),
        Object.assign(document.createElement('b'), { textContent: words }),
        ...parts.map(([kind, n, all]) => {
          const e = document.createElement('span');
          e.className = n >= all ? 'ok' : '';
          e.append(Object.assign(new Image(), { alt: ITEMS[kind].name, src: pictures[kind] }), `${n}/${all}`);
          return e;
        }),
      );
  }
  if ((look -= dt) > 0) return;
  look = 0.25;
  if (!under()) {
    const q = lookRound(player);
    if (q) {
      say(`You found ${q.name[0].toLowerCase()}${q.name.slice(1)}`, 2200);
      sound.play('got');
    }
  }
  if (performance.now() < bannered) return;
  if (tip) {
    tipFor += 0.25;
    if (tipFor < (tip.id === 'move' ? 9 : 5)) return;
    tip = null;
    $('tip').style.opacity = 0;
    look = 1.5;
    return;
  }
  const s = Math.sin(player.face),
    c = Math.cos(player.face),
    out = !under() && player.mode === 'ground' && !inCave(player.x, player.y + 0.5, player.z),
    ahead = (d) => height(player.x + s * d, player.z + c * d) - player.y;
  tip = nextTip(player, {
    age,
    moved: player.moved,
    found: out && !!nearest(player),
    cliff: out && ahead(1.2) > 1.6,
    tired: player.tired,
    ledge: out && ahead(2.5) < -5,
    torch: !player.off[0] && player.pack.some((o) => o && ITEMS[o.kind].light),
    weak: player.health < player.max * 0.5,
    food: player.pack.some((o) => o && ITEMS[o.kind].food),
    guided: player.guide > 4,
    divable: player.mode === 'swim' && canDive(player),
  });
  if (tip) {
    player.tips.push(tip.id);
    tipFor = 0;
    $('tip').textContent = (pad.used && tip.pad) || tip.text;
    $('tip').style.opacity = 1;
  }
}

// Top left, under the hearts: which level, what is left to dig, and what the last dish is doing for him.
let belowKey = '',
  oreKey = '';
const buffPic = new Image();
buffPic.alt = '';
$('buff').prepend(buffPic);
function below() {
  const b = player.buff,
    key = (mine ? mine.depth : 0) + ',' + (b ? b.kind + Math.ceil(b.left) : '');
  if (key !== belowKey) {
    belowKey = key;
    $('depth').textContent = mine ? `Level ${mine.depth}` : '';
    $('buff').hidden = !b;
    if (b) {
      buffPic.src = pictures[b.kind] || restPic;
      const s = Math.ceil(b.left);
      $('buff').lastElementChild.textContent =
        `${(ITEMS[b.kind] || EXTRA[b.kind]).does} ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    }
  }
  const ok = mine ? mine.seed + ',' + mine.depth + ',' + mine.version : '';
  if (ok !== oreKey) {
    oreKey = ok;
    $('ore').replaceChildren(
      ...(mine
        ? Object.entries(tally(mine)).map(([k, n]) => {
            const e = document.createElement('span'),
              i = document.createElement('img');
            i.src = k === 'glow' ? glowPic : pictures[k];
            i.alt = k === 'glow' ? 'Glowstone' : ITEMS[k].name;
            e.title = i.alt;
            e.append(i, String(n));
            return e;
          })
        : []),
    );
  }
}
const glowPic = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 13;
  const g = c.getContext('2d');
  [
    '......o......',
    '.....owo.....',
    '....owllo....',
    '...owwllgo...',
    '..owwllgggo..',
    '.owwllggggdo.',
    '..olllgggdo..',
    '...olgggdo...',
    '....olgdo....',
    '.....ogo.....',
    '......o......',
  ].forEach((q, y) =>
    [...q].forEach((k, x) => {
      if (k !== '.') {
        g.fillStyle = { o: '#0f2d2e', w: '#e0fff0', l: '#7deccb', g: '#3fd0b4', d: '#1fa89c' }[k];
        g.fillRect(x, y + 1, 1, 1);
      }
    }),
  );
  return c.toDataURL();
})();

const restPic = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 13;
  const g = c.getContext('2d');
  [
    '....ooooo....',
    '..oowwwo.....',
    '.owwwwo......',
    '.owwwo.......',
    'owwwo...oooo.',
    'owwwo.....o..',
    'owwwo....o...',
    'owwwwo..oooo.',
    '.owwwwoo..oo.',
    '.owwwwwwwwwo.',
    '..oowwwwwoo..',
    '....ooooo....',
  ].forEach((q, y) =>
    [...q].forEach((k, x) => {
      if (k !== '.') {
        g.fillStyle = k === 'o' ? '#3a4a7a' : '#fff0b0';
        g.fillRect(x, y, 1, 1);
      }
    }),
  );
  return c.toDataURL();
})();

// ---- Sailing ----
let left = false;
let bannered = 0; // when the big words in the middle will have gone
function banner(text, ms = 2600) {
  bannered = performance.now() + ms + 900;
  $('tip').style.opacity = 0;
  if (tip) {
    player.tips.splice(player.tips.indexOf(tip.id), 1); // it was not read: say it again afterwards
    tip = null;
  }
  const b = $('banner');
  b.textContent = text;
  b.style.opacity = 1;
  setTimeout(() => {
    b.style.opacity = 0;
  }, ms);
}
// Each island is a page of its own: save, fade, and load the page again for the new one.
function sail(to, how = 'Sailing to') {
  if (left) return;
  player.sailing = to;
  const there = player.others[to];
  if (there) Object.assign(there, { x: SPAWN.x, z: SPAWN.z, inside: false });
  if (!store(localStorageOr(), player)) {
    player.sailing = null;
    say('This browser will not let me save, so I cannot take you there safely.', 3000);
    return;
  }
  left = true;
  sound.play('sail');
  const f = $('fade').style;
  if (how === 'Landing on') f.background = hours.night > 0.5 ? '#26344a' : '#cfe0e6';
  f.transition = 'opacity .35s'; // as quick as putting out to sea
  f.opacity = 1;
  banner(`${how} ${ISLES[to].name}`, 9000);
  $('banner').style.zIndex = 5;
  setTimeout(() => location.reload(), 380);
}
// ---- Out to sea ----
const SEA_ZOOM = [6, 8, 9, 11, 14, 18],
  AHEAD = 14; // how far in front of the raft the middle of the picture is
function setSail() {
  const been = Object.keys(ISLES).filter((k) => k !== ID && known(player, k));
  if (launching) return;
  // With no hull the menu is still the way to get one.
  if (!been.length && player.boat > 1) return putOut();
  ask('Where to?', [
    { label: 'Out to sea', text: 'Steer the raft yourself. There is more out there than islands.', act: putOut },
    ...(been.length
      ? [
          {
            label: 'Straight to an island you know',
            text: 'The raft remembers the way.',
            act: () => setTimeout(() => charts('Sailing to', 'Straight to'), 0),
          },
        ]
      : []),
    ...(player.boat === 1
      ? [
          {
            label: 'Make the raft stronger',
            text: 'A copper hull, to reach Fire, Pine and Blossom Isle.',
            act: () => setTimeout(() => openBench('raft'), 0),
          },
        ]
      : []),
  ]);
}
async function putOut(from) {
  if (atSea || launching) return;
  launching = true;
  sound.play('sail');
  $('fade').style.transition = 'opacity .35s';
  $('fade').style.opacity = 1;
  await new Promise((done) => setTimeout(done, 380));
  try {
    water_ ||= (await import('./sealook.js')).buildSea();
    if (from === 'port') castOffPort(player);
    else castOff(player);
    atPort = false;
    player.port = null;
    water_.ready(6);
  } catch (e) {
    console.error(e);
    $('fade').style.opacity = 0;
    say('The sea would not load. Nothing is lost. Close the game and try again.', 4000);
    return;
  } finally {
    launching = false;
  }
  if (player.mount) dismount(player);
  keys.clear();
  pressed.clear();
  mouse.down = false;
  player.fish = null;
  blackout();
  sweep();
  atSea = true;
  water_.scene.add(bits.mesh, items.root);
  items.sacks([]); // the bags ashore are not out here
  cam.goal = cam.aim = null;
  cam.yaw = cam.base = voyage.was = boat.face + Math.PI;
  glance = 0;
  cam.ppu = SEA_ZOOM[cam.zoom];
  before = { x: player.x, y: player.y, z: player.z };
  banner('Out to sea', 2200);
  if (!player.tips.includes('sail')) {
    player.tips.push('sail');
    setTimeout(
      () =>
        atSea &&
        say(
          pad.used
            ? 'Left stick up to sail, sideways to steer, down to slow down. Press it to go faster.'
            : 'W to sail, A and D to steer, S to slow down. Shift is faster.',
          5200,
        ),
      2600,
    );
  }
  due = Math.min(due, 0.5);
}
function comeAshore(to) {
  if (to !== ID) {
    // The mist closes in, and the real island is behind it.
    sail(to, 'Landing on');
    return;
  }
  atSea = boat.out = false;
  player.shelter = null;
  scene.add(bits.mesh, items.root);
  sacks();
  blackout();
  sweep();
  sound.play('sail');
  stand(SPAWN.x, SPAWN.z, height(SPAWN.x, SPAWN.z));
  player.safe = { x: SPAWN.x, z: SPAWN.z };
  cam.yaw = cam.base = Math.PI / 4;
  cam.pitch = 0.733;
  cam.goal = cam.aim = null;
  due = Math.min(due, 0.5);
  banner(ISLES[ID].name);
}
function seaWord() {
  const o = seaOffer(player);
  if (!o) return null;
  const at = { x: boat.x, y: 5.6, z: boat.z };
  if (o.port) return { ...at, word: 'Moor at the port', act: moor };
  return o.land
    ? { ...at, word: `Land on ${ISLES[o.land].name}`, act: () => comeAshore(o.land) }
    : { ...at, word: 'Search the sandbank', act: () => search(player, o.islet) };
}
// ---- The floating port ----
// From the raft, or (with a spot) straight from a save.
function moor(spot) {
  keys.clear();
  pressed.clear();
  mouse.down = false;
  player.fish = null;
  if (player.mount) dismount(player);
  sound.play('sail');
  blackout();
  sweep();
  atSea = boat.out = false;
  atPort = true;
  player.shelter = { x: SPAWN.x, z: SPAWN.z }; // the island's part of the save keeps him in camp
  harbour.scene.add(bits.mesh, items.root);
  enterPort(player, spot);
  player.face = Math.PI; // inland, towards the steps
  before = { x: player.x, y: player.y, z: player.z };
  cam.focus.set(player.x, player.y + 1, player.z);
  cam.aim = cam.goal = null;
  cam.yaw = cam.base = Math.PI / 4;
  due = Math.min(due, 0.5);
  banner('The floating port', 2200);
}
const portWord = () => (byRaft(player) ? { word: 'Cast off', x: RAFT.x, y: 2.6, z: RAFT.z, act: () => putOut('port') } : null);
// The view stays behind the raft, and swings back there after he has looked about.
// It eases, but arrives: a turn that creeps on for seconds keeps every leaf on the far islands shimmering.
const settle = (v, rate, dt) => Math.sign(v) * Math.max(0, Math.abs(v) - Math.max(Math.abs(v) * (1 - Math.exp(-rate)), dt * 0.06));
let glance = 0;
function voyage(dt) {
  cam.hands += dt;
  glance += (cam.yaw - (voyage.was ?? cam.yaw)) * 1;
  if (cam.aim !== null) {
    // An eighth of a turn, or look ahead.
    glance = Math.atan2(Math.sin(cam.aim - boat.face - Math.PI), Math.cos(cam.aim - boat.face - Math.PI));
    cam.hands = 0;
  }
  if (cam.hands > 1.2) glance = settle(glance, dt * 1.6, dt);
  glance = clamp(glance, -2.6, 2.6);
  const want = boat.face + Math.PI + glance,
    off = Math.atan2(Math.sin(want - cam.yaw), Math.cos(want - cam.yaw));
  cam.yaw += off - settle(off, dt * 3.2, dt);
  cam.base = cam.yaw;
  voyage.was = cam.yaw;
  cam.pitch = SEA_PITCH;
  cam.tilt = cam.turn = cam.tip = cam.open = cam.high = 0;
  cam.goal = cam.aim = null;
}
// Which way an island lies from the raft, in words.
function whereabouts(id) {
  const a = Math.atan2(CHART[id][0] - boat.x, CHART[id][1] - boat.z) - boat.face,
    off = Math.atan2(Math.sin(a), Math.cos(a));
  return Math.abs(off) < 0.4 ? 'dead ahead' : Math.abs(off) > 2.4 ? 'behind you' : off > 0 ? 'on your left' : 'on your right';
}
// Names on the water, just under the horizon, so that they never cover a peak.
const boards = [...Object.keys(CHART), 'port'].map((id) => {
  const e = Object.assign(document.createElement('div'), { className: 'sign', hidden: true });
  e.append(document.createElement('b'), document.createElement('small'));
  document.body.append(e);
  return { id, e };
});
function signs() {
  const views = atSea && !busy() ? bearings(cam.yaw) : [];
  const px = (cam.ppu * scale) / (devicePixelRatio || 1),
    sin = Math.sin(SEA_PITCH),
    cos = Math.cos(SEA_PITCH),
    line = (sin * sin) / cos / (4 * BEND) - AHEAD * sin - 1.2 * cos; // the horizon, above the middle of the screen
  for (const { id, e } of boards) {
    const q = views.find((v) => v.id === id);
    if (!q) {
      e.hidden = true;
      continue;
    }
    const { d } = q,
      x = innerWidth / 2 + q.side * px,
      y = Math.max(14, Math.round(innerHeight / 2 - (line - q.side ** 2 * 0.35 * BEND * cos) * px) + 10),
      side = y > 150 ? 60 : 250; // clear of the hearts and the clock
    e.hidden = q.covered || q.on < 0.15 || d < (id === 'port' ? 45 : LAND * 1.7) || x < side || x > innerWidth - side;
    if (e.hidden) continue;
    const name = id === 'port' ? 'Port' : known(player, id) ? ISLES[id].name : '?',
      far = `${Math.max(1, Math.round((d - (id === 'port' ? REACH : LAND)) / 10)) * 10} m`;
    if (e.firstChild.textContent !== name) e.firstChild.textContent = name;
    if (e.lastChild.textContent !== far) e.lastChild.textContent = far;
    e.style.transform = `translate(${Math.round(x)}px,${y}px) translate(-50%,0)`;
  }
}
function charts(how, title) {
  keys.clear();
  pressed.clear();
  mouse.down = false;
  bench.choose(
    title,
    Object.entries(ISLES)
      .filter(([k]) => k !== ID && (how !== 'Sailing to' || known(player, k)))
      .map(([k, i]) => ({
        label: i.name,
        text: i.text,
        off: how === 'Sailing to' ? i.boat > player.boat : i.boat > 1,
        act: () => sail(k, how),
      }))
      .concat(
        how === 'Sailing to' && player.boat === 1
          ? [
              {
                label: 'Make the raft stronger',
                text: 'A copper hull, to reach Fire, Pine and Blossom Isle.',
                act: () => openBench('raft'),
              },
            ]
          : [],
      ),
  );
  sound.play('bag');
}
// Old chests in the ruins: once each.
function openChest(i) {
  player.opened.push(i);
  const c = CHESTS[i];
  let k = 0;
  // Under water it goes straight into his bag. What will not fit waits on the shore.
  if (c.deep)
    for (const [kind, n] of Object.entries(c.loot)) {
      const got = add(player.pack, kind, n);
      for (let j = 0; j < n; j++)
        if (j < got) gain(player, kind, c.x, height(c.x, c.z) + 0.6, c.z);
        else toss(kind, player.safe.x, height(player.safe.x, player.safe.z) + 1, player.safe.z, 0, 2, 0);
    }
  else
    for (const [kind, n] of Object.entries(c.loot))
      for (let j = 0; j < n; j++, k++) {
        const a = Math.atan2(player.x - c.x, player.z - c.z) + (k - 2) * 0.45;
        toss(kind, c.x + Math.sin(a) * 0.7, chestY(c) + 0.9, c.z + Math.cos(a) * 0.7, Math.sin(a) * 1.6, 4.5, Math.cos(a) * 1.6);
      }
  sound.play('treasure');
  bits.spray(26, c.x, chestY(c) + 1, c.z, {
    hues: ['#fff3cf', '#ffd96a', '#7deccb'],
    out: 1.6,
    up: 3.4,
    pull: 4,
    life: 1.1,
    size: 3.4,
  });
  due = Math.min(due, 0.5);
}

// ---- Going down the mine and back ----
// ---- Falling, and the bags it leaves ----
function wakeAtHome() {
  // out of hearts: the rules have already put him home
  const was = !!mine;
  if (mine) {
    mine = null;
    player.depth = 0;
    player.shelter = null;
    scene.add(bits.mesh, items.root);
  }
  if (indoor) {
    indoor = false;
    carry = want = null;
    player.shelter = null;
    scene.add(bits.mesh, items.root);
  }
  const b = wakeUp(player);
  blackout();
  sweep();
  keys.clear();
  pressed.clear();
  mouse.down = false;
  player.fish = null;
  before = { x: player.x, y: player.y, z: player.z };
  cam.focus.set(player.x, player.y + 1, player.z);
  sacks();
  due = 0;
  say(b ? 'You fell. Some of your materials are in a bag where it happened. J shows where.' : 'You fell, and woke up safe.', 3600);
  return was;
}
function sacks() {
  items.sacks(bagsHere(player, mine ? mine.depth : 0).map((b) => sackAt(b)));
}
const sackAt = (b) => (mine ? { b, x: mine.up.x + 1.3, y: 0, z: mine.up.z + 0.2 } : { b, x: b.x, y: height(b.x, b.z), z: b.z });
function sackOffer() {
  for (const o of bagsHere(player, mine ? mine.depth : 0).map(sackAt)) {
    const d = Math.hypot(o.x - player.x, o.z - player.z);
    if (d < 1.5 && Math.abs(o.y - player.y) < 2)
      return {
        d: d - 1,
        word: 'Your bag',
        x: o.x,
        y: o.y + 1.2,
        z: o.z,
        act: () => {
          openBag(player, o.b);
          sacks();
          due = Math.min(due, 0.5);
        },
      };
  }
  return null;
}

// ---- In and out of the hut ----
function goIn() {
  const s = SITES.find((q) => q.key === 'hut');
  keys.clear();
  pressed.clear();
  mouse.down = false;
  player.fish = null;
  sound.play('ladder');
  blackout();
  sweep();
  player.shelter = { x: s.x + s.sign[0] * 1.15, z: s.z + s.sign[1] * 1.15 };
  indoor = true;
  cabin.scene.add(bits.mesh, items.root);
  stand(WAY.x, 0.8, 0);
  player.face = 0;
  cam.aim = cam.goal = null;
  cam.yaw = cam.base = Math.PI / 4;
  due = Math.min(due, 0.5);
}
function goOut() {
  const { x, z } = player.shelter;
  keys.clear();
  pressed.clear();
  mouse.down = false;
  carry = want = null;
  sound.play('ladder');
  blackout();
  sweep();
  indoor = false;
  player.shelter = null;
  scene.add(bits.mesh, items.root);
  stand(x, z, height(x, z));
  player.safe = { x, z };
  player.face = Math.PI / 4;
  due = Math.min(due, 0.5);
}
function stand(x, z, y) {
  Object.assign(player, { x, z, y, vx: 0, vy: 0, vz: 0, mode: 'ground' });
  before = { x, y, z };
  cam.focus.set(x, y + 1, z);
}
function roomOffer() {
  if (carry)
    return {
      word: want?.ok ? 'Put it here (C turns it)' : 'No room here (C turns it)',
      key: 'Click',
      x: want.x,
      y: 1.9,
      z: want.z,
      act: () => setDown(),
    };
  if (Math.hypot(player.x - WAY.x, player.z - WAY.z) < 1.25) return { word: 'Go outside', x: WAY.x, y: 2.3, z: 0.2, act: goOut };
  if (Math.hypot(player.x - POT.x, player.z - POT.z) < 1.3)
    return { word: 'Change the walls and floor', x: POT.x, y: 1.1, z: POT.z, act: paint };
  const t = reachIn(player.room, player);
  if (!t)
    return want
      ? { word: want.ok ? 'Put it here (C turns it)' : 'No room here (C turns it)', key: 'Click', x: want.x, y: 1.9, z: want.z }
      : null;
  const it = ITEMS[t.kind],
    j = t.job,
    at = { x: t.x, y: { stove: 1.9, stash: 1.6, bed: 1.2, rug: 0.5, chair: 1.4, shelf: 2.2 }[t.kind] || 1.6, z: t.z };
  if (!it.home || STATIONS[t.kind])
    return {
      ...at,
      word: j?.done ? `Take ${ITEMS[j.make].name.toLowerCase()}` : j?.n ? `${it.name}, ${Math.ceil(j.left)} s` : it.name,
      act: () => {
        if (j?.done) {
          collect(player, t, t.x, 1, t.z);
          due = Math.min(due, 1);
        } else openBench(t.kind, t);
      },
    };
  return {
    ...at,
    word: it.name,
    act: () =>
      ask(it.name, [
        ...(t.kind === 'bed'
          ? [
              {
                label: 'Sleep',
                text: 'Until morning. All your hearts back, and less tiring for six minutes.',
                act: () => {
                  blackout();
                  rest(player);
                },
              },
            ]
          : []),
        {
          label: 'Move it',
          act: () => {
            carry = t;
            about = t.turn;
          },
        },
        { label: 'Put it in your bag', act: () => takeUp(player.room, player, t) },
      ]),
  };
}
function paint() {
  const r = player.room,
    next = (k, n) => () => {
      r[k] = (r[k] + 1) % n;
      r.version++;
      sound.play('planted');
      due = Math.min(due, 1);
      paint();
    };
  ask('Walls and floor', [
    { label: `Walls: ${WALLS[r.wall]}`, text: 'Click to try the next one.', act: next('wall', WALLS.length) },
    { label: `Floor: ${FLOORS[r.floor]}`, text: 'Click to try the next one.', act: next('floor', FLOORS.length) },
  ]);
}
// Where the thing he is carrying, or holding, would go.
function plan() {
  const o = held(player);
  want =
    !indoor || busy()
      ? null
      : carry
        ? { kind: carry.kind, ...spotIn(player.room, player, carry.kind, about, carry) }
        : o && ITEMS[o.kind].place
          ? { kind: o.kind, ...spotIn(player.room, player, o.kind, about) }
          : null;
}
function setDown() {
  if (!want) return;
  if (carry) {
    if (shiftTo(player.room, player, carry, want)) carry = null;
  } else putIn(player.room, player, player.pack, player.hand, want);
  due = Math.min(due, 1);
}
function goTo(depth, by) {
  // by: 'down' or 'up' a ladder. Level 0 is the island.
  keys.clear();
  pressed.clear();
  mouse.down = false;
  player.fish = null;
  sound.play('ladder');
  blackout();
  sweep();
  if (depth === 0) {
    mine = null;
    player.depth = 0;
    player.shelter = null;
    Object.assign(player, {
      x: SHAFT.x + 1.1,
      z: SHAFT.z + 1.1,
      y: CAVE.floor,
      vx: 0,
      vy: 0,
      vz: 0,
      mode: 'ground',
      safe: { x: SHAFT.x + 1.1, z: SHAFT.z + 1.1 },
    });
    scene.add(bits.mesh, items.root);
  } else {
    if (!mine) {
      trip = { seed: 1 + Math.floor(Math.random() * 1e6), levels: new Map() };
      player.shelter = { x: SHAFT.x + 1.1, z: SHAFT.z + 1.1 };
      pit.scene.add(bits.mesh, items.root);
    }
    if (!trip.levels.has(depth)) trip.levels.set(depth, makeLevel(depth, trip.seed));
    mine = trip.levels.get(depth);
    arrive(mine, player, by);
    pit.show(mine);
    player.depth = depth;
    sacks();
    if (depth > player.deepest) {
      player.deepest = depth;
      say(depth === 1 ? 'Level 1. Hold a pick and click on the rock to dig.' : `Level ${depth}: the deepest you have been`);
    } else say(`Level ${depth}`);
  }
  before = { x: player.x, y: player.y, z: player.z };
  cam.focus.set(player.x, player.y + 1, player.z);
  due = Math.min(due, 0.5);
}
const sweep = () => {
  bits.list.length = 0;
};
function enter() {
  // every fifth level you have reached is a way in
  const lift = finished(player, 'lift');
  if (player.deepest < (lift ? 2 : 5)) {
    goTo(1, 'down');
    return;
  }
  const list = [1];
  for (let d = 5; d <= player.deepest; d += 5) list.push(d);
  if (lift) {
    list.length = 0;
    for (let d = 1; d <= player.deepest; d++) list.push(d);
  }
  keys.clear();
  pressed.clear();
  bench.choose(
    'How deep?',
    (lift ? list.reverse() : list.slice(-8)).map((d) => ({ label: `Level ${d}`, act: () => goTo(d, 'down') })),
  );
  sound.play('bag');
}
// ---- The ruins he rebuilds ----
const ask = (title, list) => {
  keys.clear();
  pressed.clear();
  mouse.down = false;
  bench.choose(title, list);
  sound.play('bag');
};
function travel(x, z, y = height(x, z)) {
  blackout();
  sweep();
  sound.play('restored');
  Object.assign(player, { x, z, y, vx: 0, vy: 0, vz: 0, mode: 'ground', safe: { x, z } });
  before = { x, y, z };
  cam.focus.set(x, y + 1, z);
}
function siteOffer(s) {
  const k = stage(player, s.key),
    at = { d: s.d - 1.4, x: s.x, y: s.y + 2, z: s.z },
    beside = (q) => [q.x + q.sign[0] * 1.25, q.z + q.sign[1] * 1.25];
  if (k < DONE)
    return {
      ...at,
      x: s.x + s.sign[0],
      y: s.y + 1.9,
      z: s.z + s.sign[1],
      word: working(player, s.key)
        ? `Building, ${howLong(working(player, s.key))} to go`
        : k
          ? `Keep building: ${s.name.toLowerCase()}`
          : `Rebuild the ${s.name.toLowerCase()}`,
      act: () => {
        if (working(player, s.key)) {
          say('It carries on by itself, even while you are away.', 2200);
          return;
        }
        keys.clear();
        pressed.clear();
        mouse.down = false;
        bench.site(s, player, () => {
          build(player, s);
          due = Math.min(due, 0.5);
        });
        sound.play('bag');
      },
    };
  if (s.key === 'hut') return { ...at, word: 'Go in', act: goIn };
  if (s.key === 'hall') return { ...at, word: 'Mend all your tools', act: () => mendAll(player) };
  if (s.key === 'lift') return { ...at, word: 'Ride the lift', act: enter };
  if (s.key === 'gate')
    return {
      ...at,
      y: s.y + 3,
      word: 'Step through',
      act: () =>
        ask('Where to?', [
          { label: 'Camp', act: () => travel(SPAWN.x, SPAWN.z) },
          ...['hut', 'garden'].map((q) => SITES.find((o) => o.key === q)).map((q) => ({ label: q.name, act: () => travel(...beside(q)) })),
          { label: 'The mine', act: () => travel(SHAFT.x + 1.6, SHAFT.z + 1.6, CAVE.floor) },
          { label: 'The top of the mountain', act: () => travel(MOUNTAIN.x, MOUNTAIN.z) },
        ]),
    };
  return null;
}
function bedOffer(i) {
  const b = player.beds[i],
    q = bedAt(i),
    at = { d: Math.hypot(q.x - player.x, q.z - player.z) - 0.8, x: q.x, y: height(q.x, q.z) + 1.3, z: q.z };
  if (b) {
    const name = ITEMS[b.kind].name.toLowerCase();
    return b.left > 0
      ? { ...at, word: `Growing ${name}, ${b.left > 90 ? Math.ceil(b.left / 60) + ' min' : Math.ceil(b.left) + ' s'}`, act() {} }
      : {
          ...at,
          word: `Pick ${name}`,
          act: () => {
            pickBed(player, i);
          },
        };
  }
  const sow = (kind) => {
      plant(player, i, kind);
    },
    h = held(player)?.kind;
  if (CROPS[h]) return { ...at, word: `Plant ${ITEMS[h].name.toLowerCase()}`, act: () => sow(h) };
  return {
    ...at,
    word: 'Plant something',
    act: () => {
      const own = Object.keys(CROPS).filter((k) => player.pack.some((o) => o?.kind === k));
      if (!own.length) {
        say('You need something to plant: a yam, pepper, banana, pineapple, mushroom or fibre.', 2600);
        return;
      }
      ask(
        'Plant what?',
        own.map((k) => ({
          label: ITEMS[k].name,
          text: `Ready in ${Math.round(CROPS[k].secs / 6) / 10} minutes. Gives ${CROPS[k].n}.`,
          act: () => sow(k),
        })),
      );
    },
  };
}
let frozen = 0; // seconds until he may be told again
function shiver(dt) {
  frozen -= dt;
  if (!player.chilly || frozen > 0 || (player.stamina > 60 && player.calm > 5)) return;
  frozen = 150;
  say('You are freezing! A torch or hot food helps.', 3200);
}
function stoneOffer(t) {
  const at = { x: t.x, y: height(t.x, t.z) + 2.5, z: t.z };
  if (player.trial) return { ...at, word: 'Give up', act: () => stopTrial(player, 'gaveup') };
  const best = bestOf(player, t);
  return {
    ...at,
    word: t.name,
    act: () =>
      ask(best ? `${t.name}. Your best: ${timeText(best)}` : t.name, [
        {
          label: best ? 'Beat your best' : 'Start',
          text: `${t.how} You have ${t.secs} seconds.${best ? '' : ` Win all ${trialsOn(ID)} on this island for a new heart.`}`,
          act: () => begin(t),
        },
      ]),
  };
}
function begin(t) {
  if (!startTrial(player, t)) return;
  const g = t.gates[0],
    a = Math.atan2(g.x - t.x, g.z - t.z),
    x = t.x + Math.sin(a) * 1.5,
    z = t.z + Math.cos(a) * 1.5;
  Object.assign(player, { x, z, y: height(x, z), vx: 0, vz: 0, vy: 0, face: a, mode: 'ground', stamina: 100, tired: false });
  if (player.mount) Object.assign(player.mount, { wind: 100, puffed: false });
}
// What the arrow at the edge of the screen points to in the story: the lion he chases, or the thief he follows.
function trailOf() {
  if (!HERE || under()) return null;
  const o = player.tale === TALE.CHASE ? rumble : player.tale === TALE.WATCH ? person('kid') : null;
  return o && { x: o.x, y: o.y + 1.4, z: o.z };
}
// The view comes round to her face, so that she can be seen from under the edge of the drop.
function greetHush() {
  meetHush(player);
  if (!deep.scene) return;
  swing(cam, 0, HUSH.face + 0.55);
  cam.tilt += 0.16;
  if (Math.hypot(player.x - HUSH.x, player.z - HUSH.z) < 3.4)
    Object.assign(player, { vx: 0, vz: 0, vy: 0, face: Math.atan2(HUSH.x - player.x, HUSH.z - player.z) });
}
let lastTrack = 0;
function tracks() {
  const k = HERE && player.tale === TALE.WATCH && person('kid'),
    n = k ? Math.floor(k.walked / 0.55) : 0;
  if (k && n !== lastTrack && k.v)
    prints.add(k.x + Math.cos(k.face) * 0.12 * (n % 2 ? 1 : -1), k.z - Math.sin(k.face) * 0.12 * (n % 2 ? 1 : -1), k.face, n % 2 ? 1 : -1);
  lastTrack = n;
}
let hoof = 0;
function hooves(dt) {
  const v = Math.hypot(player.vx, player.vz);
  if (!player.mount || player.mode !== 'ground' || v < 1) return;
  if ((hoof += v * dt) < (v > 7 ? 1.9 : 1.1)) return;
  hoof = 0;
  const ground = surface(player.x, player.y, player.z);
  sound.step(ground, v > 7 ? 1.4 : 0.9);
  if (v > 7) dust(ground, 4, player.x - player.vx * 0.08, player.y, player.z - player.vz * 0.08, 1.3);
}
function clockUp() {
  const r = player.trial,
    n = $('trial'),
    t = r && TRIALS.find((q) => q.id === r.id),
    text = !r ? '' : r.ready > 0 ? String(Math.ceil(r.ready)) : r.t < 0.7 ? 'Go!' : `${r.t.toFixed(1)} s   ${r.next}/${t.gates.length}`;
  if (n.textContent !== text) n.textContent = text;
  n.className = r && (r.ready > 0 || r.t < 0.7) ? 'big' : '';
  // An arrow at the edge of the screen when the next gate is out of sight.
  const g = t?.gates[r.next] || trailOf(),
    w = $('way');
  if (g) {
    const [x, y] = place(g.x, g.y, g.z),
      X = clamp(x, 60, innerWidth - 60),
      Y = clamp(y, 110, innerHeight - 110);
    w.hidden = Math.hypot(X - x, Y - y) < 24;
    w.style.transform = `translate(${Math.round(X)}px,${Math.round(Y)}px) rotate(${Math.atan2(x - innerWidth / 2, innerHeight / 2 - y)}rad)`;
  } else w.hidden = true;
}
// Pine Isle: lichen to gather or plant, berries, wool, and reindeer to feed.
function wildOffers() {
  const list = [],
    push = (o, word, act, up = 0.9, first = 0) =>
      list.push({ d: Math.hypot(o.x - player.x, o.z - player.z) - first, word, x: o.x, y: height(o.x, o.z) + up, z: o.z, act });
  const q = patchNear(player),
    w = woolNear(player),
    o = player.handKind === 'lichen' && deerNear(player);
  if (w) push(w, ITEMS.wool.name, () => pickWool(player, w), 0.9, 0.5);
  const ride = player.handKind !== 'lichen' && steed(player);
  if (ride) push(ride, 'Ride', () => mountUp(player, ride), 1.9, 1);
  if (o) push(o, 'Give it lichen', () => feed(player, o), 1.9, 1);
  if (q && berries(q)) push(q, 'Pick lingonberries', () => gather(player, q), 1.1, 0.3);
  else if (q && bare_(q) && count(player.pack, 'lichen')) push(q, 'Plant lichen', () => plantLichen(player, q));
  else if (q && thick(q)) push(q, 'Gather lichen', () => gather(player, q));
  return list;
}
// Most people just talk. The cook will wait up with you, and the musician needs help with a song.
function chat(who) {
  if (who.id === 'cook' && player.tale === TALE.THEFT)
    ask('Cook: "Every night something goes missing, and there are little footprints. Wait here with me until dark?"', [
      {
        label: 'Wait until dark',
        text: 'Then follow whoever it is. When they look back, stand still. Do not get too close.',
        act: () => {
          if (player.mount) dismount(player);
          blackout();
          keepWatch(player);
        },
      },
    ]);
  else if (who.id === 'musician' && player.tale === TALE.SONG && heardAll(player)) mendSong(0);
  else talkTo(player, who);
}
function mendSong(k, wrong = false) {
  const v = VERSES[k];
  ask(
    `${wrong ? 'Musician: "Ow. No, not that bit." ' : k ? 'Musician: "Yes!" ' : 'Musician: "You found them! Which goes where?" '}"${v.line}"`,
    [
      ...[
        ['The sound of the well', 'It falls.', 0],
        ['The sound of the wind', 'It climbs.', 1],
        ['The sound of the waves', 'It rocks to and fro.', 2],
      ].map(([label, text, n]) => ({
        label,
        text,
        act: () => {
          sound.play(n === v.want ? ['humwell', 'humwind', 'humwaves'][n] : 'full');
          if (n !== v.want) mendSong(k, true);
          else if (k + 1 < VERSES.length) mendSong(k + 1);
          else {
            songDone(player);
            player.events.push('songwhole');
          }
        },
      })),
    ],
  );
}
// Odd things. See secrets.js, if you must.
function oddOffers() {
  const list = [],
    m = mossNear(player),
    near = (o, word, up, act) => list.push({ d: Math.hypot(o.x - player.x, o.z - player.z) - 3, word, x: o.x, y: o.y + up, z: o.z, act });
  if (starNear(player)) near(star, 'Catch the star', 1.6, () => catchStar(player));
  if (bottleNear(player))
    near(bottle, 'A bottle, with a letter in it', 0.8, () => {
      const l = readBottle(player);
      ask(`"${l.text}"`, [{ label: 'Put it back in the bottle', text: `Letter ${l.n} of 12`, act: () => {} }]);
    });
  if (m?.kind === 'rock') near(m, 'Lift the odd rock', 1.1, () => find(player, m));
  if (m?.kind === 'ring') near(m, 'Put a stone in the gap', 0.9, () => fillGap(player, m));
  return list;
}
// Blossom Isle: a gate to open, or water to ride.
function flowOffer() {
  const u = gateNear(player);
  if (!u || (u.open && u.front < 1)) return null;
  const q = u.pts[0],
    short = lacks(player, u);
  return {
    word: u.open
      ? 'Ride the water'
      : short.length
        ? `Broken: needs ${Object.entries(u.mend)
            .map(([k, n]) => `${n} ${ITEMS[k].name.toLowerCase()}`)
            .join(' and ')}`
        : u.mend
          ? 'Mend it, and open the gate'
          : 'Open the gate',
    x: q.x,
    y: q.y + 2.2,
    z: q.z,
    act: () => (u.open ? hopIn(player, u) : openGate(player, u)),
  };
}
// Castle Isle: the stone lion, and the people to talk to.
function villageOffers() {
  const list = [],
    who = personNear(player);
  if (who)
    list.push({
      d: Math.hypot(who.x - player.x, who.z - player.z) - 5, // somebody who might answer comes before anything lying about
      word: `Talk to ${who.name === 'Gran' ? '' : 'the '}${who.name === 'Gran' ? 'Gran' : who.name.toLowerCase()}`,
      x: who.x,
      y: who.y + 2.1,
      z: who.z,
      act: () => chat(who),
    });
  const does =
    {
      [TALE.STATUE]: ['Look closer', () => lookCloser(player)],
      [TALE.AWAKE]: ['Play with Rumble', () => startChase(player)],
    }[player.tale] ||
    (friend(player) && !rumble.stone && ['Ride Rumble', () => mountUp(player, rumble)]);
  if (does && lionNear(player))
    list.push({
      d: Math.hypot(rumble.x - player.x, rumble.z - player.z) - 4,
      word: does[0],
      x: rumble.x,
      y: rumble.y + 3,
      z: rumble.z,
      act: does[1],
    });
  return list;
}
// What somebody is saying, in a bubble over their head.
let spoken = null;
function speech() {
  const w = words[0],
    q = w && person(w.who),
    b = $('say');
  if (spoken !== w) {
    spoken = w;
    if (w) {
      b.firstElementChild.textContent = q?.sneak && player.tale === TALE.WATCH ? '' : q?.name || '';
      b.lastElementChild.textContent = w.text;
    }
  }
  b.style.opacity = q && !busy() && !atSea ? 1 : 0;
  if (!q) return;
  const [x, y] = place(q.x, q.y + 2.25, q.z),
    half = b.offsetWidth / 2 + 14;
  b.style.transform = `translate(${Math.round(clamp(x, half, innerWidth - half))}px,${Math.round(Math.max(b.offsetHeight + 90, y))}px) translate(-50%,-100%)`;
}
// The nearest thing F would do something with: { word, x, y, z, act }. Things to pick up have no act of their own.
function offer() {
  // Swimming off the edge of the chart, with something in his belly that keeps him going.
  if (atSea) return seaWord();
  if (atPort) return portWord();
  if (indoor) return player.mode === 'ground' ? roomOffer() : null;
  if (!mine && buoyNear(player))
    return {
      word: 'Knock on the buoy',
      x: BUOY.x,
      y: 2,
      z: BUOY.z,
      act: () => {
        const first = !player.secrets.includes('home:buoy');
        if (first) {
          player.secrets.push('home:buoy');
          add(player.pack, 'stew', 1);
          ui.got('stew', player);
        }
        say(
          first ? 'You swam all this way. There is nothing here. The buoy feels bad about it, and gives you some soup.' : 'Nobody is in.',
          5200,
        );
        sound.play('clink');
      },
    };
  if (!mine && player.mode === 'swim' && player.buoyant === 0 && Math.max(Math.abs(player.x), Math.abs(player.z)) > HALF - 7)
    return { word: 'Swim on to another island', x: player.x, y: 1.6, z: player.z, act: () => charts('Swimming to', 'Swim to where?') };
  if (player.mode === 'dive') {
    const lamp = lanternNear(player);
    if (lamp >= 0)
      return { word: 'Light it', x: LANTERNS[lamp].x, y: LANTERNS[lamp].y + 2.4, z: LANTERNS[lamp].z, act: () => lightUp(player, lamp) };
    if (hushNear(player)) return { word: 'Touch her nose', x: HUSH.x, y: HUSH.y + 2.8, z: HUSH.z, act: greetHush };
    const n = nearest(player),
      i = CHESTS.findIndex(
        (c, k) =>
          c.deep && !player.opened.includes(k) && Math.hypot(c.x - player.x, c.z - player.z) < 2.2 && player.y - height(c.x, c.z) < 2.2,
      );
    if (i >= 0)
      return {
        word: 'Open the sunken chest',
        x: CHESTS[i].x,
        y: chestY(CHESTS[i]) + 1.4,
        z: CHESTS[i].z,
        act: () => openChest(i),
      };
    return n ? { word: ITEMS[n.thing.kind].name, x: n.thing.x, y: n.thing.y + 0.75, z: n.thing.z } : null;
  }
  if (player.mode !== 'ground') return null;
  const flood = WET && flowOffer();
  if (flood) return flood;
  const stone = !mine && trialNear(player);
  if (stone) return stoneOffer(stone);
  if (player.trial) return null;
  if (player.mount) return { word: 'Get off', x: player.x, y: player.y + 2.6, z: player.z, act: () => dismount(player) };
  if (mine) {
    const sack = sackOffer();
    if (sack) return sack;
    const l = ladder(mine, player),
      q = shroom(mine, player);
    if (q && !(l && Math.hypot(mine[l].x - player.x, mine[l].z - player.z) < 1))
      return { word: 'Glow mushroom', x: q.x, y: 0.9, z: q.z, act: () => pickShroom(mine, player, q) };
    if (l === 'down')
      return { word: `Down to level ${mine.depth + 1}`, x: mine.down.x, y: 1.5, z: mine.down.z, act: () => goTo(mine.depth + 1, 'down') };
    if (l === 'up')
      return {
        word: mine.depth > 1 ? 'Go up' : 'Up to the cave',
        x: mine.up.x,
        y: 2.4,
        z: mine.up.z,
        act: () => {
          if (mine.depth === 1) {
            goTo(0, 'up');
            return;
          }
          keys.clear();
          pressed.clear();
          mouse.down = false;
          bench.choose('Go up', [
            { label: `Up one, to level ${mine.depth - 1}`, act: () => goTo(mine.depth - 1, 'up') },
            { label: 'All the way back to the start', text: 'Out of the mine and into the cave.', act: () => goTo(0, 'up') },
          ]);
          sound.play('bag');
        },
      };
    // Rock worth digging, when he has something to dig with.
    if (held(player) && ITEMS[held(player).kind].tool === 'pick') {
      const k = facing(mine, player),
        kind = k >= 0 && mine.cell[k];
      if (ORES[kind])
        return {
          word: `Dig ${kind === 6 ? 'glowstone' : ITEMS[ORES[kind]].name.toLowerCase()}`,
          key: 'Click',
          x: ((k % CELLS) + 0.5) * CELL,
          y: 2.3,
          z: (Math.floor(k / CELLS) + 0.5) * CELL,
          dig: true,
        };
    }
    return null;
  }
  const list = [],
    n = nearest(player),
    s = station(player),
    d = Math.hypot(SHAFT.x - player.x, SHAFT.z - player.z);
  if (n) list.push({ d: n.d, word: ITEMS[n.thing.kind].name, x: n.thing.x, y: n.thing.y + 0.75, z: n.thing.z });
  if (s?.at === 'raft') {
    const go = player.boat > 0;
    list.push({
      d: s.d - 0.4,
      word: go ? 'Set sail' : 'Mend the raft',
      x: s.x,
      y: s.y + 1.7,
      z: s.z,
      act: () => {
        if (!go) {
          openBench('raft');
          return;
        }
        setSail();
      },
    });
  } else if (s) {
    const j = s.b?.job;
    list.push({
      d: s.d - 0.5,
      word: j?.done
        ? `Take ${ITEMS[j.make].name.toLowerCase()}`
        : s.at === 'fire'
          ? j?.n
            ? `Cooking, ${Math.ceil(j.left)} s`
            : 'Cook'
          : j?.n
            ? `Furnace, ${Math.ceil(j.left)} s`
            : PLACES[s.at],
      x: s.x,
      y: s.y + (s.at === 'furnace' ? 1.7 : s.at === 'fire' && j ? 1.8 : 1.3),
      z: s.z,
      act: () => {
        if (j?.done) {
          collect(player, s.b, s.x, s.y + 1, s.z);
          due = Math.min(due, 1);
        } else openBench(s.at, s.b);
      },
    });
  }
  CHESTS.forEach((c, i) => {
    const e = Math.hypot(c.x - player.x, c.z - player.z);
    if (e < 1.9 && !player.opened.includes(i) && Math.abs(chestY(c) - player.y) < 1.4)
      list.push({ d: e - 0.5, word: 'Open the old chest', x: c.x, y: chestY(c) + 1.4, z: c.z, act: () => openChest(i) });
  });
  if (d < 1.7 && inCave(player.x, player.y + 0.5, player.z))
    list.push({ d, word: 'Down the mine', x: SHAFT.x, y: CAVE.floor + 1.5, z: SHAFT.z, act: enter });
  const sack = sackOffer();
  if (sack) list.push(sack);
  const site = siteNear(player),
    o = site && siteOffer(site),
    plot = bedNear(player);
  if (o) list.push(o);
  if (plot >= 0) list.push(bedOffer(plot));
  if (COLD) list.push(...wildOffers());
  if (HERE) list.push(...villageOffers());
  list.push(...oddOffers());
  const bird = beggar(player);
  if (bird)
    list.push({
      d: 0,
      word: `Give it the ${ITEMS[player.handKind].name.toLowerCase()}`,
      x: bird.x,
      y: bird.y + 1.7,
      z: bird.z,
      act: () => treat(player, bird),
    });
  return list.sort((a, b) => a.d - b.d)[0] || null;
}
// Turns him towards the pointer before he swings or casts.
function aim() {
  const [x, y] = place(player.x, player.y + 0.8, player.z),
    dx = mouse.x - x,
    dy = (mouse.y - y) / Math.sin(deepNow || cam.pitch);
  if (Math.hypot(dx, dy) > 14) player.face = Math.atan2(right.x * dx + Math.sin(cam.yaw) * dy, right.z * dx + Math.cos(cam.yaw) * dy);
}
// A right click does what F does here; otherwise it uses what is in his off-hand, or eats or places what he is holding.
function useOff() {
  const t = offer();
  if (t?.act) {
    t.act();
    return;
  }
  if (t && !t.dig) {
    pressed.add('KeyF');
    return;
  }
  for (const [bag, i] of [
    [player.off, 0],
    [player.pack, player.hand],
  ]) {
    const it = ITEMS[bag[i]?.kind];
    if (it?.food) {
      eat(player, i, bag);
      return;
    }
    if (it?.place) {
      if (indoor) {
        if (want && bag === player.pack) setDown();
      } else if (mine || atPort) player.events.push('noroom');
      else {
        aim();
        putDown(player, bag, i);
      }
      return;
    }
  }
}
// The left button: eat it, put it down, cast with it, or swing it.
function useHand(input) {
  if (carry) {
    if (input.use) setDown();
    return;
  }
  const o = held(player),
    it = o && ITEMS[o.kind],
    again = input.useHeld && player.swing > 0.46;
  if ((!input.use && !again) || (player.mount && !it?.food)) return;
  if (it?.tool === 'rod') {
    if (!input.use) return;
    if (player.fish) pull(player);
    else if (under()) player.events.push('nowater');
    else {
      aim();
      cast(player);
    }
    return;
  }
  if (it?.food) {
    if (input.use) eat(player, player.hand);
    return;
  }
  if (it?.place) {
    if (input.use) {
      if (indoor) setDown();
      else if (mine || atPort) player.events.push('noroom');
      else {
        aim();
        putDown(player);
      }
    }
    return;
  }
  if (player.swing > 0.42) {
    aim();
    input.hit = true;
  }
}
let echo = null;
const ECHOES = new Set(['chop', 'whack', 'clink', 'crack', 'splash', 'jump', 'heart', 'stone', 'made']);
const LOUD = new Set([
  'pinch',
  'gullstole',
  'parroton',
  'goldheart',
  'gone',
  'mounted',
  'roughsea',
  'seaend',
  'whale',
  'dolphins',
  'flowerhops',
  'gapstone',
  'starfalls',
  'stargone',
  'starcaught',
  'gullmob',
  'gullsdone',
  'gateopen',
  'poolfull',
  'allbloom',
  'flumebroken',
  'hopin',
  'lionlook',
  'lionwake',
  'lionplay',
  'lionfriend',
  'lionstone',
  'grancomes',
  'granhome',
  'marketcomes',
  'needmount',
  'needdive',
  'trialfell',
  'triallanded',
  'triallate',
  'befriended',
  'scared',
  'chased',
  'newcalf',
]); // said even when something else has just been said
const SAY = {
  rested: 'Good morning. You slept well.',
  nightfall: 'It is getting dark. A torch would help.',
  bagback: 'You have your things back.',
  restored: 'It stands again!',
  creak: 'That floor does not sound safe.',
  nothingworn: 'Your tools are all as good as new.',
  ripe: 'Something in the garden is ready.',
  full: 'Your backpack is full. Press R to make room.',
  hearty: 'Your hearts are full. Save it for later.',
  blunt: 'Your tool has gone blunt. Mend it at a workbench.',
  noroom: 'It will not fit there. Try some flat, open ground.',
  nowater: 'Stand near some water and face it.',
  gone: 'It got away!',
  early: 'Too soon! Wait for it to go right under.',
  needpick: 'You need a pick to dig.',
  needcopper: 'Too hard. You need a copper pick for iron.',
  neediron: 'Too hard. You need an iron pick for crystal.',
  edge: 'Solid rock. It goes on for ever.',
  bare: 'Nothing left for now. Come back later.',
  stashfull: 'Your stash is full. Upgrade it for more room.',
  stashnone: 'There is nothing to put away.',
  gasp: 'Out of breath!',
  oneonly: 'There is already one of those in your hut.',
  forhome: 'That belongs indoors. Rebuild the beach hut and put it in there.',
  built: '',
  busy: 'Take what is there first.',
  notempty: 'Empty it first.',
  sizzle: 'Lava! Very hot.',
  goldheart: 'A gold heart! It sits on top of your own until you lose it.',
  pinch: 'Ow! Crabs like their space.',
  gullstole: 'A seagull made off with your food!',
  parroton: 'It likes you! It will ride along for a while.',
  parrotoff: 'Off it goes. Thanks for the lift!',
  started: 'Work has started. It carries on while you do other things.',
  soak: 'Lovely and warm. Your hearts fill up in here.',
  faded: 'The dish has worn off.',
  howl: 'Wolves are howling, somewhere in the west.',
  chased: 'The wolves are chasing the herd! They hate torches.',
  scared: 'The wolves run from your light. The herd will remember that.',
  newcalf: 'There is a new calf in the herd!',
  newdeer: 'Another reindeer has come down from the hills.',
  leftdeer: 'A reindeer has gone off to the hills. There is not enough lichen here.',
  planted: 'Lichen, on bare rock. In a few days this will be soil.',
  fed: 'It likes that. Give it some more another time.',
  befriended: 'It trusts you now! Hold lichen to lead it, or put the lichen away and ride it.',
  mounted: 'Shift to gallop, Space to jump, F to get off.',
  needdive: 'You do not know how to dive yet. Rebuild the fishing shack on Ring Isle first.',
  needmount: 'You need to be riding a reindeer. Feed one lichen, twice, until it trusts you.',
  trialfell: 'You came off! Touch the stone to try again.',
  triallanded: 'You landed too soon. Touch the stone to try again.',
  triallate: 'Out of time! Touch the stone to try again.',
  gaveup: 'Another time, then.',
  roughsea: 'The waves are too rough for this raft. It needs a copper hull.',
  seaend: 'There is nothing out here but mist. Better turn round.',
  hauled: 'You fish it out of the water.',
  whale: 'A whale! It has come up to look at you.',
  dolphins: 'Dolphins! They like how fast you are going.',
  flowerhops: 'It was here a moment ago...',
  gapstone: 'There is a gap in the ring, about as big as a stone.',
  starfalls: 'Something bright is falling out of the sky!',
  stargone: 'The light has gone out. Perhaps another night.',
  starcaught: 'You caught a star! It is warm, and it hums.',
  gullmob: 'The seagulls have had ENOUGH of you!',
  gullsdone: 'They have made their point.',
  gateopen: 'Here it comes!',
  poolfull: 'The pool is full, and the trees wake up. Look for its gates.',
  allbloom: 'Every pool is full. The whole hill is in flower!',
  flumebroken: 'Part of it has fallen down. It needs 4 wood and 2 fibre.',
  hopin: 'Lean left and right. Space jumps out.',
  lionlook: 'Its nose is rubbed smooth, as if somebody stroked it every day. It seems to be waiting for you to turn round.',
  lionwake: 'Caught you! The stone cracks a grin.',
  lionplay: 'He wants to play. Catch him if you can!',
  lionfriend: 'You caught Rumble! He will let you ride him now, and he can jump on to a roof.',
  lionstone: 'Rumble turned to stone! Gran was looking.',
  lionfroze: 'Gran looked round, and Rumble turned to stone.',
  grancomes: 'Somebody is walking up the path to the village.',
  granhome: 'She saw him, in the water! Gran is home.',
  marketcomes: 'Two more people are coming up the path.',
  cooking: '',
};
function bag(on, chest = null, page = 'bag') {
  keys.clear();
  pressed.clear();
  mouse.down = false;
  ui.show(on, player, chest, page);
  sound.play('bag');
}
let quiet = 0;
function keep() {
  if (wiped || left) return;
  ui.saved(store(localStorageOr(), player));
  if ((copied -= 1) < 0) {
    copied = 7; // about once a minute: backUp itself keeps them ten minutes apart
    backUp(localStorageOr(), saveText(player));
  }
}
// Closing with something on the pointer: shut the bag first, or the save would not have it.
addEventListener('pagehide', () => {
  if (ui.open) bag(false);
  keep();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) keep();
});
let copied = 0;
let hush = 0;
function say(text, ms = 1600) {
  const n = $('note');
  n.textContent = text;
  n.style.opacity = 1;
  clearTimeout(hush);
  hush = setTimeout(
    () => {
      n.style.opacity = 0;
    },
    ms + text.length * 22,
  );
}

// ---- Small answers to everything he does: sound, dust, splashes, prints ----
const DUST = {
  sand: ['#e8cf9a', '#dcc08a', '#c4a878'],
  snow: ['#ffffff', '#e8f2f6', '#c4d8e8'],
  ice: ['#ffffff', '#d6f0f6', '#a4d2e2'],
  path: ['#b98a5e', '#9a6f4a', '#c49a6c'],
  grass: ['#8fb745', '#5a983e', '#b6d45c'],
  stone: ['#8d8f98', '#a7a49a', '#6d7080'],
  water: ['#f3fbef', '#b9e6d0', '#7ed0b8'],
};
const underfoot = () => (mine ? 'stone' : indoor || atSea || atPort ? 'path' : surface(player.x, player.y, player.z)),
  wetAt = (x, z) => (under() ? -99 : waterAt(x, z, player.y));
function dust(ground, n, x, y, z, k = 1) {
  const wet = ground === 'water';
  bits.spray(n, x, (wet ? waterAt(x, z) : y) + 0.06, z, {
    hues: DUST[ground],
    out: (wet ? 1.1 : 0.7) * k,
    up: (wet ? 2.4 : 1) * k,
    pull: wet ? 11 : 4,
    life: wet ? 0.45 : 0.4,
    size: ground === 'sand' || wet ? 2.4 : 2,
    wide: 0.16,
  });
}
function footfalls() {
  for (const s of hero.steps) {
    if (s.kind !== 'foot') {
      sound.play(s.kind);
      if (s.kind === 'skid') dust(underfoot(), 9, player.x + player.vx * 0.06, player.y, player.z + player.vz * 0.06, 1.5);
      continue;
    }
    const ground = mine ? 'stone' : indoor || atSea || atPort ? 'path' : surface(s.x, player.y, s.z),
      fast = s.speed > 5.5;
    sound.step(ground, fast ? 1.3 : clamp(s.speed / 4.6, 0.5, 1));
    if ((ground === 'sand' || ground === 'snow') && !under()) prints.add(s.x, s.z, s.face, s.side);
    if (fast || ground === 'water') dust(ground, ground === 'water' ? 5 : 3, s.x, player.y, s.z);
  }
  hero.steps.length = 0;
}
// The plants he brushes past lean away, then swing back and settle.
const trail = U.uTrail.value,
  wake = trail.slice(1).map(() => ({ age: 9 }));
let laid = { x: 1e9, z: 0 },
  slot = 0;
function brush(dt) {
  trail[0].set(view.x, view.y, view.z, 1);
  if (Math.hypot(player.x - laid.x, player.z - laid.z) > 0.8) {
    laid = { x: player.x, z: player.z };
    wake[slot].age = 0;
    trail[slot + 1].set(player.x, player.y, player.z, 1);
    slot = (slot + 1) % wake.length;
  }
  wake.forEach((w, i) => {
    w.age += dt;
    trail[i + 1].w = w.age > 1.6 ? 0 : Math.cos(w.age * 7) * Math.exp(-w.age * 3.2);
  });
}
// What the place sounds like from here.
const side = (x, z) => ((x - player.x) * right.x + (z - player.z) * right.z) / 9,
  near = (x, y, z, far) => Math.pow(Math.max(0, 1 - Math.hypot(x - player.x, y - player.y, z - player.z) / far), 1.6);
const lip = stream.reduce((a, p, i) => (i && stream[i - 1].y - p.y > a.d ? { d: stream[i - 1].y - p.y, ...p } : a), {
    d: 0,
    x: -900,
    y: 0,
    z: -900,
  }),
  pool = stream[stream.length - 1],
  landings = stream.reduce(
    (a, p, i) => {
      const d = i ? stream[i - 1].y - p.y : 0;
      if (d > 0.3) a.h += d;
      else if (a.h) {
        if (a.h > 1.5) a.list.push({ x: stream[i - 1].x, y: stream[i - 1].y, z: stream[i - 1].z, h: a.h, owed: 0 });
        a.h = 0;
      }
      if (i === stream.length - 1 && a.h > 1.5) a.list.push({ x: p.x, y: p.y, z: p.z, h: a.h, owed: 0 });
      return a;
    },
    { h: 0, list: [] },
  ).list,
  FIRE = { x: SPAWN.x + 3, z: SPAWN.z - 2 };
function surroundings(dt, cave) {
  if (atSea) {
    sound.place(
      {
        cave: 0,
        sea: 1,
        falls: 0,
        fallsPan: 0,
        high: clamp(boat.v / 14, 0.1, 0.8),
        wild: 0,
        night: 0,
        rain: sheets,
        fire: 0,
        firePan: 0,
        glide: boat.v > 9,
        speed: boat.v / 20,
      },
      dt,
    );
    player.cries.length = 0;
    return;
  }
  if (atPort) {
    sound.place(
      { cave: 0, sea: 0.8, falls: 0, fallsPan: 0, high: 0, wild: 0, night: 0, rain: sheets, fire: 0, firePan: 0, glide: false, speed: 0 },
      dt,
    );
    player.cries.length = 0;
    return;
  }
  if (indoor) {
    sound.place(
      {
        cave: 0,
        sea: 0.22,
        rain: COLD ? 0 : sheets * 0.7,
        indoors: true,
        falls: 0,
        fallsPan: 0,
        high: 0,
        wild: 0,
        fire: player.room.things.some((t) => t.job?.n) ? 0.7 : 0,
        firePan: 0,
        glide: false,
        speed: 0,
      },
      dt,
    );
    player.cries.length = 0;
    return;
  }
  if (mine) {
    sound.place({ cave: 1, sea: 0, falls: 0, fallsPan: 0, high: 0, wild: 0, fire: 0, firePan: 0, glide: false, speed: 0 }, dt);
    player.cries.length = 0;
    return;
  }
  const over = player.y - Math.max(0, waterAt(player.x, player.z));
  sound.place(
    {
      cave: Math.max(cave, U.uDive.value * 0.58), // everything goes dull and echoey under water
      sea: smooth(24, -2, inland(player.x, player.z)) * (1 - 0.6 * clamp(player.y / 25, 0, 1)) * (1 - U.uDive.value * 0.75),
      falls: LAVA ? 0 : Math.max(near(pool.x, pool.y, pool.z, 24), near(lip.x, lip.y, lip.z, 24)),
      fallsPan: side(pool.x, pool.z),
      high: clamp((over - 6) / 18, 0, 1),
      wild: wildness(player.x, player.z),
      night: U.uNight.value,
      rain: COLD ? 0 : sheets,
      fire: Math.max(near(FIRE.x, height(FIRE.x, FIRE.z), FIRE.z, 9), LAVA ? near(POND.x, POND.level, POND.z, 20) * 0.8 : 0),
      firePan: side(FIRE.x, FIRE.z),
      glide: player.mode === 'glide',
      speed: clamp(Math.hypot(player.vx, player.vy, player.vz) / 10, 0, 1),
    },
    dt,
  );
  // Spray where falling water lands, and off his shoulders when he stands under it.
  for (const f of landings)
    if (Math.hypot(f.x - player.x, f.z - player.z) < 24) {
      f.owed += dt * 20 * Math.min(1.5, f.h / 4);
      while (f.owed > 1) {
        f.owed--;
        const s = (Math.random() - 0.5) * 2.6;
        bits.add(f.x + 0.5 + Math.random() * 0.5, f.y + 0.15, f.z + s, {
          hues: ['#f3fbef', '#dff3ea', '#b9e6d0'],
          out: 0.5 + Math.random() * 0.9,
          up: 1 + Math.random() * 2.2,
          pull: 6,
          life: 0.5 + Math.random() * 0.4,
          size: 2 + Math.random() * 2.4,
          way: Math.random() * 3 - 1.5,
        });
      }
    }
  if (inFalls(player.x, player.z) && Math.random() < dt * 40)
    bits.add(player.x + (Math.random() - 0.5) * 0.5, player.y + 1.35, player.z + (Math.random() - 0.5) * 0.5, {
      hues: ['#f3fbef', '#b9e6d0'],
      out: 1.6,
      up: 1.6,
      pull: 9,
      life: 0.5,
      size: 3,
    });
  // Fire Isle breathes: steam and sparks over the crater, and smoke from cracks in the slope.
  if (LAVA) {
    const near = Math.hypot(POND.x - player.x, POND.z - player.z);
    if (near < 34 && Math.random() < dt * 14) {
      const a = Math.random() * 6.28,
        d = Math.sqrt(Math.random()) * POND.r,
        hot = Math.random() < 0.6;
      bits.add(POND.x + Math.cos(a) * d, POND.level + 0.2, POND.z + Math.sin(a) * d, {
        hues: hot ? ['#ffb94a', '#ff7f2a', '#fff0a4'] : ['#6a646c', '#8f8a94'],
        out: 0.3,
        up: hot ? 2.6 : 1.4,
        pull: hot ? 1.2 : -0.3,
        life: 1.6,
        size: hot ? 2.6 : 4.4,
      });
    }
  }
  if (U.uNight.value > 0.5 && Math.random() < dt * 9) {
    const a = Math.random() * 6.28,
      d = 3 + Math.random() * 11,
      x = player.x + Math.cos(a) * d,
      z = player.z + Math.sin(a) * d,
      y = height(x, z);
    if (y > 1.2 && y > waterAt(x, z))
      bits.add(x, y + 0.5 + Math.random() * 1.6, z, { hues: ['#f4ffa8', '#d8ff8a'], out: 0.5, up: 0.25, pull: 0, life: 2.6, size: 4 });
  } // fireflies
  for (const c of player.cries) {
    const d = Math.hypot(c.x - player.x, c.z - player.z);
    if (d < 26) sound.play(c.kind, side(c.x, c.z), 1 - d / 30);
  }
  player.cries.length = 0;
  // A parrot says back what it heard, a moment later.
  if (echo && (echo.t -= dt) < 0) {
    if (echo.kind) sound.play(echo.kind);
    sound.play('squawk', side(echo.q.x, echo.q.z), 0.5);
    echo = null;
  }
}
function blackout() {
  const f = $('fade').style;
  f.transition = 'none';
  f.opacity = 1;
  setTimeout(() => {
    f.transition = '';
    f.opacity = 0;
  }, 250);
}

// ---- Frame ----
const ease = (o, k, v, dt, rate) => {
  o[k] += (v - o[k]) * (1 - Math.exp(-dt * rate));
};
const right = U.uRight.value,
  up = U.uUp.value,
  dir = new THREE.Vector3(),
  eye = new THREE.Vector3(),
  zero = new THREE.Vector3(),
  upright = new THREE.Vector3(0, 1, 0);
const slid = new THREE.Vector3(),
  wasAt = new THREE.Vector3(),
  scroll = { x: 0, y: 0 },
  seenAt = { yaw: 0, pitch: 0, ppu: 0 };
const lightCam = new THREE.Matrix4(),
  inverse = new THREE.Matrix4(),
  snap = new THREE.Vector3();
const view = Object.create(player); // the player as drawn: glides between the 60-a-second steps on faster screens
let before = { x: player.x, y: player.y, z: player.z },
  last = 0,
  spare = 0,
  time = 0,
  fell = 0,
  queued = null,
  lag = 0;
function update(dt) {
  pad.step(
    [...(navigator.getGamepads?.() || [])].find((g) => g?.connected && g.buttons.length > 9),
    dt,
  );
  music.step(dt, {
    deep: !!mine,
    sea: atSea || atPort,
    night: hours.night > 0.5,
    heard: sound.on && navigator.userActivation?.hasBeenActive !== false && !document.hidden,
    hush: !!player.trial,
  });
  time += dt;
  spare += dt;
  const input = readInput();
  if (
    input.drop &&
    player.mode === 'swim' &&
    !under() &&
    !canDive(player) &&
    waterAt(player.x, player.z) - height(player.x, player.z) > 1.9 &&
    !player.perks.includes('shack')
  )
    say('Rebuild the fishing shack on Ring Isle to learn how to dive.', 2600);
  if (queued) {
    input.jump ||= queued.jump;
    input.drop ||= queued.drop;
    input.use ||= queued.use;
    input.off ||= queued.off;
    input.act ||= queued.act;
  } // a press may land on a frame with no step
  queued = input;
  if (busy()) {
    Object.assign(input, {
      x: 0,
      z: 0,
      run: false,
      jump: false,
      jumpHeld: false,
      drop: false,
      dropHeld: false,
      use: false,
      useHeld: false,
      off: false,
      act: false,
      pickHeld: false,
    });
    queued = null;
  }
  if (input.off && !player.fish) {
    useOff();
    if (busy()) queued = null;
  }
  input.off = false;
  if (input.act && !player.fish) {
    const t = offer();
    if (t?.dig) input.use = true;
    else if (t?.act) {
      t.act();
      Object.assign(input, { act: false, pickHeld: false });
    } else input.pick = true;
    input.act = false;
  }
  player.tool =
    (held(player) && ITEMS[held(player).kind].tool) || (held(player) && ITEMS[held(player).kind].light) ? held(player).kind : null;
  player.offTool = player.off[0]?.kind || null;
  if ((due -= dt) < 0) {
    due = 8;
    keep();
  }
  boons(player, busy() ? 0 : dt);
  if (!busy()) passTime(player, dt);
  stepJobs(player, dt);
  stepWorks(player, dt);
  stepUpgrades(player, dt);
  player.inside = indoor || atSea || atPort;
  player.torch = [player.tool, player.offTool].some((k) => ITEMS[k]?.light);
  player.handKind = held(player)?.kind;
  const wetter = rain(player.days, player.time);
  if (wetter > 0.5 && !(sheets > 0.5) && !under())
    say(COLD ? 'The snow is getting heavier.' : player.beds ? 'Rain. Your garden will love it.' : 'Here comes the rain.', 2400);
  sheets = wetter;
  player.rain = COLD || under() || inCave(player.x, player.y + 0.5, player.z) ? 0 : wetter;
  hours.night = light(player.time).night;
  growBeds(player, busy() ? 0 : dt * (1 + sheets));
  if (atSea && !busy()) {
    // The whole view rides on the raft, so it moves with every picture, not in steps of its own.
    const s = Math.sin(cam.base),
      c = Math.cos(cam.base);
    stepSea(player, { ahead: -(input.x * s + input.z * c), turn: input.x * c - input.z * s, run: input.run }, dt);
    before = { x: player.x, y: player.y, z: player.z };
  }
  while (spare >= 1 / 60) {
    before = { x: player.x, y: player.y, z: player.z };
    if (atSea) {
      player.picked = (player.picked ?? 9) + 1 / 60;
      grow(player, 1 / 60, true);
    } else if (atPort) {
      stepPort(player, input, 1 / 60);
      useHand(input);
      player.picked = (player.picked ?? 9) + 1 / 60;
      grow(player, 1 / 60, true);
    } else if (mine) {
      stepMine(mine, player, input, 1 / 60);
      useHand(input);
      stepDig(mine, player, input, 1 / 60);
      if (!busy() && stepDanger(mine, player, 1 / 60) === 'fall') {
        say('The floor gave way!');
        goTo(mine.depth + 1, 'down');
      }
      player.picked = (player.picked ?? 9) + 1 / 60;
      grow(player, 1 / 60, true);
    } else if (indoor) {
      plan();
      const out = stepRoom(player.room, player, input, 1 / 60, carry) === 'out';
      useHand(input);
      player.picked = (player.picked ?? 9) + 1 / 60;
      grow(player, 1 / 60, true);
      if (out) goOut();
    } else {
      if (player.trial?.ready > 0) input.x = input.z = input.jump = 0; // on your marks
      step(player, input, 1 / 60);
      if (!busy()) stepTrial(player, 1 / 60);
      if (WET && !busy()) stepFlow(1 / 60, player);
      if (!busy()) stepSecrets(1 / 60, player, hours.night);
      if (!busy()) stepVillage(1 / 60, player);
      if (DEEP && !busy()) stepHush(1 / 60, player);
      hooves(1 / 60);
      if (!busy()) stepCritters(1 / 60, player);
      stepBuilt(player);
      useHand(input);
      stepPick(player, input, 1 / 60);
      stepGlow(player, input, 1 / 60);
      stepStrike(player);
      stepFish(player, 1 / 60, held(player)?.kind === 'rod');
      if (!busy()) stepWild(1 / 60, player, hours.night);
      if (COLD) shiver(1 / 60);
    }
    if (player.woke) wakeAtHome();
    spare -= 1 / 60;
    input.jump = input.drop = input.hit = input.use = input.act = input.pick = false;
    queued = null;
    // Small bumps are smoothed out of the view, not out of the rules.
    const jumped = Math.hypot(player.x - before.x, player.z - before.z) > 3;
    if (jumped) {
      before = { x: player.x, y: player.y, z: player.z };
      cam.focus.set(player.x, player.y + 1, player.z);
    }
  }
  for (const l of player.gains.splice(0)) {
    items.fly(l.kind, l.x, l.y, l.z);
    ui.got(l.kind, player);
    due = Math.min(due, 1);
  }
  if (quiet > 0) quiet -= dt;
  for (const e of player.events) {
    if (e.startsWith('got:')) {
      sound.play('got');
      note(player, e.slice(4));
      continue;
    }
    if (e === 'allbloom') {
      banner('In full flower', 3600);
      growHearts(player);
    }
    if (/^(gateopen|poolfull|allbloom)$/.test(e)) due = Math.min(due, 0.5);
    if (e === 'poolfull' || e === 'allbloom')
      for (let k = 0; k < 60; k++)
        bits.add(player.x + (Math.random() - 0.5) * 18, player.y + 2 + Math.random() * 5, player.z + (Math.random() - 0.5) * 18, {
          hues: ['#ffd0dc', '#ffffff', '#f8a6b4'],
          out: 0.8,
          up: -0.4,
          pull: 0.1,
          life: 5,
          size: 3.4,
        });
    if (e === 'lionmoved') {
      say(HUSHED[Math.min(HUSHED.length, rumble.catches) - 1], 2400);
      sound.play('stone');
      continue;
    }
    if (e.startsWith('sighted:')) {
      const id = e.slice(8);
      say(
        known(player, id) ? `${ISLES[id].name}, ${whereabouts(id)}.` : `Land, ${whereabouts(id)}! You have never been here before.`,
        2600,
      );
      sound.play('got');
      continue;
    }
    if (e === 'whale' && note(player, 'at:whale')) due = Math.min(due, 0.5);
    if (e.startsWith('moss:')) {
      const n = +e.slice(5);
      sound.play('mossling');
      due = Math.min(due, 0.5);
      say(
        n === 1
          ? 'Somebody small jumps out, dances, and gives you something! There may be more of them.'
          : {
              6: 'That is six. They have left you a bigger present.',
              12: 'That is twelve. One of them wants to live with you! Put it in your hut.',
              24: 'That is ALL of them. They give you their greatest treasure...',
            }[n] || `You found another one! That makes ${n}.`,
        3600,
      );
      quiet = 4;
      continue;
    }
    if (WATCHED[e]) say(WATCHED[e], 2600);
    if (/^(hum|heard|sealamp|hushline):/.test(e)) {
      const n = +e.at(-1);
      if (e.startsWith('hum:') || e.startsWith('heard:')) {
        sound.play(['humwell', 'humwind', 'humwaves'][n]);
        for (let k = 0; k < 12; k++)
          bits.add(player.x + Math.cos(k * 0.52) * 1.3, player.y + 0.4 + (k % 4) * 0.4, player.z + Math.sin(k * 0.52) * 1.3, {
            hues: [
              ['#7ed0f0', '#d6f4ff'],
              ['#d8f49c', '#ffffff'],
              ['#8ce0c8', '#f0fff8'],
            ][n],
            out: 0.2,
            up: 1.1,
            pull: 0,
            life: 1.6,
            size: 3,
          });
        if (e.startsWith('heard:')) {
          say(
            heardAll(player)
              ? 'You have all three. Back to the musician!'
              : `You will remember that. ${['The well', 'The wind', 'The sea'][n]} knows a bit of the song.`,
            2800,
          );
          due = Math.min(due, 0.5);
        } else say('Shh. Stand still. There is a tune in it...', 1800);
      } else if (e.startsWith('sealamp:')) {
        sound.play('sealamp');
        const left = deep.lit.filter((v) => !v).length;
        say(
          left
            ? `It wakes up, and gives you your breath back. ${left} to go: listen for the bell.`
            : 'All three are lit. Something down here has a face.',
          2800,
        );
        bits.spray(40, LANTERNS[n].x, LANTERNS[n].y + 1.4, LANTERNS[n].z, {
          hues: ['#e8fbff', '#ffe690', '#a8e8f0'],
          out: 1.6,
          up: 2.6,
          pull: -0.4,
          life: 1.8,
          size: 3.6,
        });
      } else {
        say(LINES[n], 3000);
        sound.play('hushline');
      }
      continue;
    }
    if (e === 'hushmet') banner('Hush');
    if (e === 'cubhome') banner('Welcome home');
    if (/^(theft|watch|denfound|cubhome|songdone|hushmet|toldgran)$/.test(e)) due = Math.min(due, 0.5);
    if (e.startsWith('gift:')) {
      note(player, e.slice(5));
      ui.got(e.slice(5), player);
      sound.play('got');
      due = Math.min(due, 1);
      continue;
    }
    if (e === 'lionstone') dismount(player);
    if (e === 'lionwake' || e === 'granhome') banner(e === 'lionwake' ? 'Rumble is awake!' : 'Gran is home');
    if (/^(lionwake|lionfriend|lionstone|lionland|lionfroze)$/.test(e))
      bits.spray(e === 'lionland' ? 10 : 26, rumble.x, rumble.y + (e === 'lionland' ? 0.2 : 1.4), rumble.z, {
        hues: ['#d2d5d0', '#a6acb2', '#f6f4e8'],
        out: 2.4,
        up: 2.2,
        pull: 7,
        life: 0.8,
        size: 3.4,
        wide: 0.8,
      });
    if (/^(lionwake|lionfriend|granhome|marketcomes|grancomes)$/.test(e)) due = Math.min(due, 0.5);
    if (e === 'gate' || e === 'count' || e === 'go') {
      sound.play(e === 'gate' ? 'stone' : 'task');
      if (e === 'gate')
        bits.spray(16, player.x, player.y + 1.2, player.z, {
          hues: ['#ffe07a', '#ffc83c', '#fff6cf'],
          out: 2.6,
          up: 2.4,
          pull: 5,
          life: 0.7,
          size: 3.4,
        });
      continue;
    }
    if (e === 'trialwon') {
      const w = player.won;
      banner(`${w.name}: ${timeText(w.time)}`, 3600);
      say(
        w.first
          ? growHearts(player)
            ? 'That is every stone on this island. A new heart!'
            : `You won! ${trialsWon(player, ID)} of ${trialsOn(ID)}. Win them all for a new heart.`
          : w.record
            ? `A new best! It was ${timeText(w.old)}.`
            : `Your best is still ${timeText(w.old)}.`,
        3400,
      );
      sound.play('restored');
      due = Math.min(due, 0.5);
      continue;
    }
    if (e.startsWith('upgraded:')) {
      const kind = e.slice(9),
        s = STATIONS[kind],
        lv = levelOf(stationIn(player, kind));
      say(`${s.name}, level ${lv}: ${s.steps[lv - 1].toLowerCase()}.`, 2800);
      sound.play('restored');
      due = Math.min(due, 1);
      continue;
    }
    if (e.startsWith('made:')) {
      const kind = e.slice(5);
      note(player, kind);
      sound.play('made');
      if (ITEMS[kind]) ui.got(kind, player);
      bits.spray(12, player.x, player.y + 1.3, player.z, {
        hues: ['#fff3cf', '#f2c65a', '#7deccb'],
        out: 1.4,
        up: 2,
        pull: 3,
        life: 0.8,
        size: 2.6,
      });
      due = Math.min(due, 1);
      continue;
    }
    if (e.startsWith('caught:')) {
      sound.play('caught');
      say(
        e === 'caught:goldcarp' ? 'A golden carp! Hardly anybody ever sees one.' : `You caught a ${ITEMS[e.slice(7)].name.toLowerCase()}`,
      );
      bits.spray(16, player.x + Math.sin(player.face) * 3, player.y + 0.4, player.z + Math.cos(player.face) * 3, {
        hues: DUST.water,
        out: 1.6,
        up: 3.6,
        pull: 11,
        life: 0.7,
        size: 3,
      });
      continue;
    }
    if (e === 'sizzle')
      bits.spray(20, player.x, player.y + 0.3, player.z, {
        hues: ['#ff7f2a', '#ffb94a', '#fff0a4', '#5a160e'],
        out: 2,
        up: 4,
        pull: 9,
        life: 0.8,
        size: 3.4,
      });
    if (e === 'done') {
      const f = station(player);
      if (!f?.b?.job?.done) say('Something is ready', 1400);
    }
    if (e === 'buff') say(ITEMS[player.buff.kind].text, 2600);
    if (SAY[e] && !(quiet > 0 && !LOUD.has(e))) {
      say(SAY[e], 2200);
      quiet = e === 'gone' || e === 'early' ? 0 : 2.5;
    }
    if (e === 'dig' || e === 'broke' || (mine && e === 'clink')) {
      const c = player.chip || { x: player.x, z: player.z, kind: 1 },
        y = mine ? 0.9 : player.y + 0.7,
        X = mine ? c.x : player.x + Math.sin(player.face) * 1.1,
        Z = mine ? c.z : player.z + Math.cos(player.face) * 1.1;
      bits.spray(e === 'broke' ? 24 : e === 'dig' ? 8 : 4, X, y, Z, {
        hues:
          e === 'clink'
            ? ['#fff3cf', '#ffc23a']
            : [
                ['#5f6470', '#8d8f98', '#b7b09a'],
                ['#14121c', '#4a4860', '#8d8f98'],
                ['#e08a4c', '#ffd2a0', '#7d807f'],
                ['#a8604a', '#e8b8a0', '#7d807f'],
                ['#c79aff', '#ffffff', '#7a4fc0'],
                ['#7deccb', '#e0fff0', '#1f9c8c'],
              ][Math.max(0, Math.min(5, (mine ? c.kind : 1) - 1))],
        out: e === 'broke' ? 2.6 : 1.8,
        up: 3,
        pull: 12,
        life: 0.6,
        size: e === 'broke' ? 3.6 : 2.6,
        wide: 0.7,
      });
    }
    if (e === 'whack' || e === 'chop') {
      const t = player.struck;
      U.uShake.value.set(t.x, t.z, 1, 1.6 + (t.s || 1) * 1.6);
      for (let k = 0; k < 9; k++)
        bits.add(t.x + (Math.random() - 0.5) * 2.4, t.y + t.h + 0.3 + Math.random() * 0.6, t.z + (Math.random() - 0.5) * 2.4, {
          hues: t.kind === 'gold' ? ['#e8a83a', '#c97a2a'] : ['#8fc84a', '#5a983e', '#3f7a3a'],
          out: 0.5,
          up: 0.3,
          pull: 1.6,
          life: 1.5 + Math.random(),
          size: 3.2,
        });
    }
    if (
      e === 'put' ||
      e === 'ate' ||
      e === 'heart' ||
      e === 'goldheart' ||
      e === 'dropped' ||
      e === 'built' ||
      e === 'mended' ||
      e === 'broke' ||
      e === 'raised' ||
      e === 'started' ||
      e === 'planted' ||
      e === 'rested'
    ) {
      due = Math.min(due, 1);
      ui.draw();
    }
    if (e === 'land') sound.land(underfoot(), clamp(fell / 20, 0, 1));
    else sound.play(e);
    if (!echo && ECHOES.has(e) && !under()) {
      echo = heard(e, player);
      if (echo) echo.t = 1.1;
    }
    if (e === 'wash') blackout();
    if (e === 'dive' || e === 'surfaced')
      bits.spray(20, player.x, waterAt(player.x, player.z) + 0.1, player.z, {
        hues: ['#f3fbef', '#b9e6d0', '#7ed0b8'],
        out: 2.2,
        up: 3.6,
        pull: 13,
        life: 0.8,
        size: 3,
      });
    if (e === 'updraught')
      bits.spray(16, player.x, player.y + 0.4, player.z, {
        hues: ['#ffb94a', '#ff7f2a', '#fff0a4'],
        out: 1.2,
        up: 5,
        pull: 1,
        life: 0.9,
        size: 3,
      });
    if (e === 'jump') dust(underfoot(), 5, player.x, player.y, player.z, 1.2);
    if (e === 'ate')
      bits.spray(9, player.x, player.y + 1, player.z, {
        hues: ['#ffd96a', '#ff9f5a', '#fff3cf'],
        out: 1,
        up: 1.6,
        pull: 7,
        life: 0.5,
        size: 2.4,
      });
    if (e === 'burst') taught = true;
    if (e === 'heart' || e === 'goldheart')
      bits.spray(26, player.x, player.y + 1.2, player.z, {
        hues: ['#e2533a', '#ff9f8a', '#fff3cf', '#7deccb'],
        out: 2.2,
        up: 4,
        pull: 6,
        life: 1.1,
        size: 4,
      });
    if (e === 'stone')
      bits.spray(6, player.x, player.y + 0.9, player.z, { hues: ['#e0fff0', '#7deccb'], out: 1, up: 1.6, pull: 2, life: 0.6, size: 3 });
    if (e === 'splash')
      bits.spray(18, player.x, waterAt(player.x, player.z) + 0.1, player.z, {
        hues: ['#f3fbef', '#b9e6d0', '#7ed0b8'],
        out: 2.4,
        up: 4.5,
        pull: 13,
        life: 0.9,
        size: 3,
      });
    if (e === 'land') dust(underfoot(), 8 + Math.round(clamp(fell / 2, 0, 9)), player.x, player.y, player.z, 1.8);
  }
  player.events.length = 0;
  fell = Math.max(0, -player.vy);
  const k = spare * 60;
  for (const a of ['x', 'y', 'z']) view[a] = before[a] + (player[a] - before[a]) * k;
  hero.update(view, dt, time);
  footfalls();
  if (!under()) {
    brush(dt);
    prints.update(dt);
  }
  items.update(dt, player, under());
  tackle(dt, time, player);
  if (U.uShake.value.z) U.uShake.value.z = Math.max(0, U.uShake.value.z - dt * 2.6);
}
function draw(dt) {
  const cave = !under() && inCave(player.x, player.y + 0.5, player.z);
  if (under()) U.uCave.value = 0;
  ease(U.uCave, 'value', cave ? 1 : 0, dt, 4);
  if (!cave && U.uCave.value < 0.02) U.uCave.value = 0;
  const dark = U.uCave.value;
  U.uCut.value = dark === 0 ? 99 : CAVE.floor + 2.4 + (1 - dark) * 22;
  U.uTime.value = time;
  U.uPlayer.value.set(view.x, view.y, view.z);
  ease(U.uWet, 'value', player.y < wetAt(player.x, player.z) - 0.05 ? 1 : 0, dt, 4);
  if (atSea) {
    /* drawn once the camera has moved: see below */
  } else if (mine) {
    const k = ITEMS[held(player)?.kind]?.tool === 'pick' ? facing(mine, player) : -1;
    pit.update(
      dt,
      time,
      player,
      view,
      lit() || 11,
      bits,
      k >= 0 ? { x: ((k % CELLS) + 0.5) * CELL, z: (Math.floor(k / CELLS) + 0.5) * CELL } : null,
    );
  } else if (atPort) harbour.update(light(player.time).night);
  else if (indoor) cabin.update(dt, time, player, view, player.room, cam.yaw, want, carry, lit(), bits, light(player.time));
  else {
    if (taiga) taiga(dt, time, player, sheets, player.mode === 'dive', hero.root.position);
    else drizzle(dt, player, sheets, dark > 0.3 || player.mode === 'dive');
    const met = reef?.update(dt, time, player, U.uNight.value);
    if (met && note(player, 'reef:' + met)) {
      say(`You met a ${REEF_LIFE[met].name.toLowerCase()}!`.replace('a octopus', 'an octopus'), 2400);
      sound.play('treasure');
      due = Math.min(due, 1);
    }
    gates?.(dt, time, player);
    below_?.(dt, time, player);
    tracks();
    hidden.update(dt, time, player);
    waters?.(dt, time, player);
    village?.update(dt, time, player, hero.root.position, U.uNight.value);
    plants(time, player);
    life(time, dt, player, dark, hero.root.position);
    glow(time, dt, player);
    rebuilt(dt, time, player, false);
    if (glim) {
      const l = lit();
      glim.intensity = l ? dark * (4.5 + Math.sin(time * 11) * 0.18 + Math.sin(time * 7.3) * 0.14) : 0;
      glim.distance = l * 1.1 || 1;
      glim.position.set(view.x + Math.sin(view.face) * 0.4, view.y + 1.7, view.z + Math.cos(view.face) * 0.4);
    }
  }
  bits.update(dt);
  surroundings(dt, dark);
  {
    const l = light(player.time),
      n = l.night;
    U.uNight.value = n;
    U.uRain.value = COLD ? 0 : sheets;
    const deep = !under() && player.mode === 'dive';
    ease(U.uDive, 'value', deep ? 1 : 0, dt, deep ? 5 : 7);
    if (U.uDive.value < 0.01) U.uDive.value = 0;
    if (deep) U.uSurf.value = waterAt(player.x, player.z);
    U.uWarm.value = l.warm;
    sun.color
      .set('#ffe4ad')
      .lerp(DUSK, l.warm * 0.3)
      .lerp(MOON, n * 0.7);
    sun.intensity = (3.3 - n * 0.9) * (1 - sheets * 0.4);
    lamps();
  }
  sky.intensity = SKY - dark * 0.7;
  fill.intensity = FILL * (1 - dark);

  ease(cam, 'spin', (down('KeyE') - down('KeyQ')) * 0.025 * likes.turn, dt, 13);
  if (Math.abs(cam.spin) < 0.01) cam.spin = 0;
  steer(cam, cam.spin * dt, 0);
  if (mouse.dx || mouse.dy) {
    const k = 1 - Math.exp(-dt * 24),
      x = Math.abs(mouse.dx) < 0.0005 ? mouse.dx : mouse.dx * k,
      y = Math.abs(mouse.dy) < 0.0005 ? mouse.dy : mouse.dy * k;
    mouse.dx -= x;
    mouse.dy -= y;
    steer(cam, x, y);
  } // a little give, so a drag is smooth
  ease(cam, 'sail', player.mode === 'glide' ? 1 : 0, dt, 5); // seen from lower still while gliding, so the wing never hides him
  if (atSea) voyage(dt);
  else if (under()) indoors(cam, dt);
  else follow(cam, player, dt, still || !likes.auto);
  const pitch = cam.pitch;
  U.uOpen.value = cam.open;
  const close = atSea ? SEA_ZOOM[cam.zoom] : Math.round(ZOOMS[cam.zoom] * (1 - 0.22 * cam.high));
  ease(cam, 'ppu', close, dt, 7);
  if (Math.abs(cam.ppu - close) < 0.02) cam.ppu = close;
  const f = cam.focus,
    lead = still ? 0 : 0.18;
  ease(f, 'x', view.x + player.vx * lead, dt, 8);
  ease(f, 'z', view.z + player.vz * lead, dt, 8);
  ease(f, 'y', view.y + 1, dt, 11);
  if (atSea) f.set(boat.x - Math.sin(cam.yaw) * AHEAD, 1.2, boat.z - Math.cos(cam.yaw) * AHEAD);

  dir.set(Math.sin(cam.yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(cam.yaw) * Math.cos(pitch));
  right.set(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw));
  up.crossVectors(dir, right);
  // Move the camera only in whole pixels, then slide the finished picture by the remainder: no crawling.
  const u = cam.ppu;
  U.uPpu.value = u;
  // How far the view has slid, added up step by step: measured from the middle of the world it would leap about whenever the view turns.
  slid.subVectors(f, wasAt);
  wasAt.copy(f);
  if (slid.length() > 3) slid.set(0, 0, 0);
  scroll.x += slid.dot(right) * u;
  scroll.y += slid.dot(up) * u;
  // At sea the islands travel with the raft, so sliding the finished picture by the remainder would make them judder.
  if (atSea) scroll.x = scroll.y = 0;
  const a = scroll.x,
    b = scroll.y,
    sa = Math.round(a),
    sb = Math.round(b);
  eye
    .copy(f)
    .addScaledVector(right, (sa - a) / u)
    .addScaledVector(up, (sb - b) / u)
    .addScaledVector(dir, RANGE / 2);
  camera.position.copy(eye);
  camera.lookAt(eye.x - dir.x, eye.y - dir.y, eye.z - dir.z);
  camera.right = W / 2 / u;
  camera.left = -camera.right;
  camera.top = H / 2 / u;
  camera.bottom = -camera.top;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();

  if (atSea) water_.update(dt, time, player, cam.yaw, u, AHEAD * Math.sin(pitch) + 1.2 * Math.cos(pitch), bits);
  // Shadows cover what is on screen; the light also moves in whole shadow-pixels.
  const reach = Math.ceil((Math.max((W / close) * 0.62, (H / close) * 1.05) * (likes.deep && !under() ? 1.6 : 1)) / 6) * 6,
    sc = sun.shadow.camera;
  if (sc.right !== reach) {
    sc.left = sc.bottom = -reach;
    sc.right = sc.top = reach;
    sc.near = 1;
    sc.far = 190;
    sc.updateProjectionMatrix();
  }
  lightCam.lookAt(SUN, zero, upright);
  inverse.copy(lightCam).invert();
  const texel = (reach * 2) / SHADOW;
  snap.copy(f).applyMatrix4(inverse);
  for (const k of ['x', 'y', 'z']) snap[k] = Math.round(snap[k] / texel) * texel;
  snap.applyMatrix4(lightCam);
  sun.target.position.copy(snap);
  sun.position.copy(snap).addScaledVector(SUN, 90);

  renderer.info.autoReset = false;
  renderer.info.reset();
  renderer.shadowMap.needsUpdate = !mine && !atSea && !atPort;
  deepNow = likes.deep && !under() ? lowView.aim(f, player, cam.yaw, pitch, u, W, H, dt) : 0;
  if (deepNow) {
    const fine = coarse ? [1, 1] : most;
    lowView.size(W, H, fine);
    U.uFx.value = effects ? 1 : 0;
    sun.intensity *= 1.25;
    hero.show(true);
    lowView.draw(renderer, scene, { fine, blur: likes.blur, hurt: Math.min(1, player.hurt || 0) });
    hud(dt);
    return;
  }
  hero.show(false);
  const moved =
    (Math.abs(cam.yaw - seenAt.yaw) + Math.abs(cam.pitch - seenAt.pitch) + Math.abs(cam.ppu - seenAt.ppu) * 0.02) / Math.max(dt, 0.004);
  seenAt.yaw = cam.yaw;
  seenAt.pitch = cam.pitch;
  seenAt.ppu = cam.ppu;
  turn += (smooth(0.008, 0.09, moved) - turn) * (1 - Math.exp(-dt * (moved > 0.03 ? 24 : 9)));
  if (turn < 0.01) turn = 0;
  grain = turn && !coarse ? most : [1, 1];
  if (grain[0] > 1 && (!fine3 || fine3.width !== W * grain[0] || fine3.height !== H * grain[1])) {
    fine3?.dispose();
    fine3 = new THREE.WebGLRenderTarget(W * grain[0], H * grain[1], {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthTexture: new THREE.DepthTexture(W * grain[0], H * grain[1], THREE.UnsignedIntType),
    });
  }
  const shot = grain[0] > 1 ? fine3 : target;
  renderer.setRenderTarget(shot);
  renderer.render(atSea ? water_.scene : atPort ? harbour.scene : mine ? pit.scene : indoor ? cabin.scene : scene, camera);
  const c = calm.uniforms;
  c.tC.value = shot.texture;
  c.tD.value = shot.depthTexture;
  c.range.value = RANGE;
  c.calm.value = turn;
  c.fine.value = grain;
  U.uFx.value = c.fx.value = effects ? 1 : 0;
  c.ppu.value = U.uPpu.value;
  // Gentle by day, a little more after dark and underground.
  c.glow.value = 6 + 14 * Math.max(U.uNight.value, U.uCave.value, mine ? 1 : 0);
  if (effects) c.tG.value = halo.draw(renderer, postCam, shot.texture, grain);
  renderer.setRenderTarget(plain);
  renderer.render(calm.scene, postCam);
  post.uniforms.calm.value = turn;
  post.uniforms.grain.value = grain;
  drawHero(u, sa, sb, a, b);
  post.uniforms.tC.value = plain.texture;
  post.uniforms.tD.value = shot.depthTexture;
  post.uniforms.range.value = RANGE;
  post.uniforms.hurt.value = Math.min(1, player.hurt || 0);
  post.uniforms.view.value.set(EDGE + a - sa, EDGE + b - sb, canvas.width / scale, canvas.height / scale);
  post.uniforms.off.value.set(sa, sb);
  renderer.setRenderTarget(null);
  renderer.render(post.scene, postCam);
  hud(dt);
}
const low = new THREE.Vector3(),
  feet = new THREE.Vector3();
// Everything that gives light at night, nearest first.
const DUSK = new THREE.Color('#ff9a58'),
  MOON = new THREE.Color('#a8c0ff'),
  seenBy = { x: 1, y: 1, z: 1 };
function lamps() {
  const out = [],
    l = lit(),
    put = (x, y, z, r) => out.push([x, y, z, r, Math.hypot(x - player.x, z - player.z)]);
  if (l) put(view.x, view.y + 1, view.z, l * 0.85);
  else put(view.x, view.y + 1, view.z, 2.2);
  put(FIRE.x, height(FIRE.x, FIRE.z) + 0.6, FIRE.z, 9);
  for (const o of reef?.lights || []) put(...o);
  for (const o of village?.lamps || []) put(...o);
  for (const o of hidden.lamps) put(...o);
  for (const t of TRIALS) put(t.x, height(t.x, t.z) + 1.2, t.z, 4);
  for (const s of SITES)
    if (finished(player, s.key) && s.key !== 'lift')
      put(s.x + s.sign[0] * 0.8, height(s.x, s.z) + 1.4, s.z + s.sign[1] * 0.8, s.key === 'forge' ? 8 : 7);
  for (const b of player.built) if (b.kind === 'furnace' && b.job?.n) put(b.x, b.y + 0.6, b.z, 4.5);
  for (const f of finds) if (f.night && !(f.gone > 0) && Math.hypot(f.x - player.x, f.z - player.z) < 24) put(f.x, f.y + 0.5, f.z, 2.4);
  for (const b of rocks) if (b.on && b.fall <= 0) put(b.x, b.y + 0.6, b.z, 2.6);
  const all = [out[0], ...out.slice(1).sort((a, b) => a[4] - b[4])];
  U.uLamps.value.forEach((v, i) => {
    const o = all[i];
    if (o) v.set(o[0], o[1], o[2], o[3]);
    else v.set(0, -99, 0, 0);
  });
  const n = under() ? 0 : U.uNight.value * (1 - U.uCave.value),
    near = Math.max(0, ...all.slice(0, 6).map((o, i) => (i || l ? 1 - Math.hypot(o[4], o[1] - view.y - 0.8) / o[3] : 0.25))),
    k = n * (1 - Math.min(1, near * 1.6));
  seenBy.x = 1 - k * 0.55;
  seenBy.y = 1 - k * 0.45;
  seenBy.z = 1 - k * 0.2;
}
function drawHero(u, sa, sb, a, b) {
  const hu = u * TALL,
    o = post.uniforms,
    tilt = cam.pitch,
    HPITCH = tilt * (LOWER - 0.3 * cam.sail);
  feet.copy(hero.root.position);
  hero.show(true);
  low.set(Math.sin(cam.yaw) * Math.cos(HPITCH), Math.sin(HPITCH), Math.cos(cam.yaw) * Math.cos(HPITCH));
  heroCam.left = -HERO / 2 / hu;
  heroCam.right = HERO / 2 / hu;
  heroCam.bottom = -FEET / hu;
  heroCam.top = (HERO - FEET) / hu;
  heroCam.position.copy(feet).addScaledVector(low, 50);
  heroCam.lookAt(feet);
  heroCam.updateProjectionMatrix();
  heroCam.updateMatrixWorld();
  renderer.setRenderTarget(portrait);
  renderer.clear();
  scene.matrixWorldAutoUpdate = under(); // ashore everything was put in its place a moment ago, for the main picture
  renderer.render(scene, heroCam);
  scene.matrixWorldAutoUpdate = true;
  // Feet on screen, in steps of one real screen pixel.
  const x = (feet.dot(right) - cam.focus.dot(right)) * u + a - sa + W / 2,
    y = (feet.dot(up) - cam.focus.dot(up)) * u + b - sb + H / 2,
    vx = EDGE + a - sa,
    vy = EDGE + b - sb;
  o.tH.value = portrait.texture;
  o.hero.value.set(
    vx + Math.round((x - vx) * scale) / scale,
    vy + Math.round((y - vy) * scale) / scale,
    eye.sub(feet).dot(dir),
    1 / (u * Math.cos(tilt)),
  );
  o.shade.value.set(...(mine ? [0.86, 0.82, 0.9] : indoor ? [1, 1, 1] : [seenBy.x, seenBy.y, seenBy.z]));
  if (player.mode === 'dive') {
    const f = 1 - Math.exp(-(U.uSurf.value - feet.y) * 0.09);
    o.shade.value.set(seenBy.x * (1 - f * 0.45), seenBy.y * (1 - f * 0.12), seenBy.z * (1 - f * 0.02));
  }
  o.line.value.set(player.mode === 'dive' ? -999 : (wetAt(player.x, player.z) - feet.y) * hu * Math.cos(HPITCH), Math.sin(tilt), 1);
}

// Slow computers give things up one at a time, the least missed first: half the samples while the view turns, the extra effects,
// small pixels, shadows. Kept until the game is closed, so that it is not learned again on every island.
const LAST = 4;
let pace = 0,
  began = 0, // how slow it was before anything was given up
  turned = 0,
  turnLag = 0.016,
  settledPace = false;
function setPace(n) {
  pace = n;
  most = n > 0 ? [2, 1] : [2, 2];
  effects = likes.effects && n < 2;
  const c = likes.chunky || n > 2 ? 1 : 0;
  if (c !== coarse) {
    coarse = c;
    resize();
  }
  sun.castShadow = n < LAST;
  try {
    sessionStorage.setItem('isles-pace', n);
  } catch {
    /* then it is learned again */
  }
}
try {
  const n = Number(sessionStorage.getItem('isles-pace'));
  if (n > 0 && n <= LAST) setPace(n);
} catch {
  /* nothing kept */
}
let measured = 0,
  manual = false;
function frame(now) {
  requestAnimationFrame(frame);
  if (manual) return;
  const raw = (now - last) / 1000,
    dt = Math.min(0.1, raw || 0);
  last = now;
  if (raw < 0.5 && !under() && !busy() && (measured += raw) > 1.5) {
    lag = lag * 0.98 + raw * 0.02;
    // Turning is the dearest thing to draw, and too short to show up in the rest.
    if (grain[0] > 1 && pace === 0 && !settledPace) {
      turnLag = turnLag * 0.95 + raw * 0.05;
      if (++turned > 50 && turnLag > 0.0205) setPace(1);
    }
    if (measured > 5 && lag > 0.0225 && !settledPace) {
      began ||= lag;
      measured = 0;
      if (pace < LAST) setPace(pace + 1);
      else {
        // Nothing helped, as on a screen that only shows 30 pictures a second: then he may as well have it all back.
        if (lag > began * 0.93) setPace(0);
        settledPace = true;
      }
      lag = 0.016;
    }
  }
  update(dt);
  draw(dt);
}
renderer.compile(scene, camera); // start every shader at once: the graphics card then builds them side by side, not one after another
update(1 / 60);
// Everything is drawn once, all round and as finely as when the view turns, while the fade still hides it. Left until it is
// first seen, it makes the first turn stop for a moment.
{
  const unseen = [];
  scene.traverse((o) => o.frustumCulled && unseen.push(o));
  for (const o of unseen) o.frustumCulled = false;
  turn = 1;
  draw(1 / 60);
  for (const o of unseen) o.frustumCulled = true;
  turn = 0;
}
draw(1 / 60);
$('fade').style.opacity = 0;
sacks();
requestAnimationFrame((t) => {
  last = t;
  frame(t);
});
if (player.port && PORT_OPEN.open) moor(player.port);
if (returned === 'back' && HOME) say('Welcome back');
if (!HOME || Object.keys(player.others).length) banner(ISLES[ID].name);
// Once after an update, for anyone who has played before.
{
  const NEWS = '1.25',
    box = localStorageOr();
  let read = null;
  try {
    read = box.getItem('isles-news');
    box.setItem('isles-news', NEWS);
  } catch {
    read = NEWS;
  }
  if (read !== NEWS && returned === 'back')
    setTimeout(
      () =>
        !busy() &&
        ask('New in version 1.25', [
          {
            label: 'Try the new look',
            text: 'A low camera, sunbeams and glow. Turn it off again in Settings.',
            act: () => {
              likes.deep = true;
              keepSettings(localStorageOr(), likes);
            },
          },
          {
            label: 'Carry on as before',
            text: 'Also new: go to your raft and choose Out to sea to sail it yourself. And it all runs smoother.',
            act() {},
          },
        ]),
      1400,
    );
}
if (returned === 'spare') say('Your last save was damaged, so this is your newest spare copy.', 5000);
if (returned === 'broken') say('I could not read your last save, so this is a fresh start.');
// Handle for tests: tick(n) runs n frames by hand at exactly 60 a second.
window.__isles = {
  set effects(v) {
    effects = v;
  },
  halo,
  get effects() {
    return effects;
  },
  player,
  music,
  moss,
  star,
  bottle,
  mob,
  pad,
  rumble,
  people,
  words,
  deep,
  view,
  cam,
  bits,
  rocks,
  keys,
  pressed,
  U,
  renderer,
  sun,
  hero,
  sound,
  prints,
  ui,
  bench,
  items,
  bag,
  keep,
  goTo,
  choose,
  sail,
  offer,
  mouse,
  sacks,
  goals: () => goals(player),
  swapOff,
  likeness,
  life,
  goIn,
  goOut,
  likes,
  setSail,
  putOut,
  comeAshore,
  boat,
  sea,
  get atPort() {
    return atPort;
  },
  get atSea() {
    return atSea;
  },
  get indoor() {
    return indoor;
  },
  get want() {
    return want;
  },
  get carry() {
    return carry;
  },
  get mine() {
    return mine;
  },
  pit,
  tick(n = 1) {
    manual = true;
    for (let i = 0; i < n; i++) {
      update(1 / 60);
      draw(1 / 60);
    }
  },
  resume() {
    manual = false;
  },
  quality(c, shadows) {
    coarse = c;
    sun.castShadow = shadows;
    resize();
  },
  stats: () => ({
    calls: renderer.info.render.calls,
    tris: renderer.info.render.triangles,
    slow: +lag.toFixed(4),
    pace,
    scale,
    H,
    shadows: sun.castShadow,
  }),
};
