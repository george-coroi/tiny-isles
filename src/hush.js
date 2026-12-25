// Under the sea at Ring Isle: three old lanterns, each deeper than the last, and who sits at the bottom. Pure rules, no graphics.
import { ID } from './isles.js';
import { REEF, height } from './world.js';
import { TALE } from './village.js';

export const DEEP = ID === 'ring';
const spot = (x, z, up = 0) => ({ x, z, y: DEEP ? height(x, z) + up : 0 });
export const LANTERNS = [spot(REEF.x - 9.5, REEF.z + 2), spot(REEF.x - 5.4, REEF.z - 1.4), spot(REEF.x - 1.6, REEF.z - 5.4)];
export const HUSH = { ...spot(REEF.x + 3.2, REEF.z - 4.2), face: -0.3 };
export const deep = { lit: [false, false, false], scene: 0, line: -1, knock: 0, ring: 0 };
export const LINES = [
  'She opens her eyes. She does not open her mouth.',
  'She is holding a great stone lid shut, with her teeth.',
  'Something underneath it knocks. Three times.',
  'She looks up, towards the village. She never ran away.',
];
const EACH = 4.2;
const reach = (p, o, far) => Math.hypot(o.x - p.x, o.z - p.z) < far && Math.abs(o.y + 0.6 - p.y) < 2.4;
export const lanternNear = (p) =>
  DEEP && p.tale === TALE.BELL && p.mode === 'dive' ? LANTERNS.findIndex((o, i) => !deep.lit[i] && reach(p, o, 2.2)) : -1;
export const allLit = () => deep.lit.every(Boolean);
export const hushNear = (p) => DEEP && p.tale === TALE.BELL && p.mode === 'dive' && !deep.scene && reach(p, HUSH, 3.2);
export function lightUp(p, i) {
  deep.lit[i] = true;
  p.breath = 100; // a great bubble of air comes out as it wakes
  p.gasped = false;
  p.events.push('sealamp:' + i);
}
export function meetHush(p) {
  if (!allLit()) {
    p.events.push('toodark');
    return;
  }
  deep.scene = 0.001;
  deep.line = -1;
}
export function stepHush(dt, p) {
  if (!DEEP) return;
  // The way down sounds like a bell, quicker the nearer you are to the next light.
  if (p.tale === TALE.BELL && p.mode === 'dive' && !deep.scene) {
    const n = deep.lit.indexOf(false),
      o = n < 0 ? HUSH : LANTERNS[n],
      d = Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z);
    if ((deep.ring -= dt) < 0) {
      deep.ring = Math.min(3.6, 0.9 + d * 0.13);
      p.events.push('seabell');
    }
  }
  if (!deep.scene) return;
  if (p.mode !== 'dive') return void (deep.scene = 0); // swam off half-way: she is still there
  p.breath = 100;
  deep.scene += dt;
  const n = Math.floor(deep.scene / EACH);
  if (n !== deep.line) {
    deep.line = n;
    if (n === 2) deep.knock = 2.4;
    if (n < LINES.length) p.events.push('hushline:' + n);
    else {
      deep.scene = 0;
      p.tale = TALE.TOLD;
      p.events.push('hushmet');
    }
  }
  if (deep.knock > 0) {
    const was = Math.ceil(deep.knock / 0.6);
    deep.knock -= dt;
    if (Math.ceil(deep.knock / 0.6) !== was && was > 1) p.events.push('seaknock');
  }
}
