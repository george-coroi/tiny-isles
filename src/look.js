// Everything about how it looks: colours, light, ground, water, leaves, and the final pixel-art pass.
// Steady-picture rule: every texture and dot pattern is tied to the world, never to the screen, and things sway by whole pixels.
import * as THREE from 'three';
import { MOUNTAIN, SPAWN, ICE, GN, HALF, RES, at, hollow, caveCeil, splat, CAVE, POND, stream } from './world.js';
import { ID, LAVA, COLD, TINTS, LEAF_TINTS } from './isles.js';
import { HILL } from './flume.js';

THREE.ColorManagement.enabled = false; // before any colour is made: the hex codes here are exactly what reaches the screen
export const col = (hex) => new THREE.Color(hex);

// Ground and water, dark to light, six tones each. Shade leans teal and light leans yellow.
const PLAIN = {
  sand: ['#7f5c44', '#a87e55', '#c49b65', '#d5b179', '#e0c28d', '#ebd3a3'],
  grass: ['#174a3c', '#1f5a41', '#35793f', '#5b983e', '#86b043', '#b4c952'],
  jungle: ['#0f3531', '#164338', '#22603f', '#387a3f', '#578f3f', '#82a744'],
  path: ['#4a2f28', '#63402e', '#825839', '#a07146', '#ba8c59', '#d0a871'],
  rock: ['#444a5a', '#5f6470', '#7d807f', '#9a988b', '#b7b09a', '#d6ccac'],
  cave: ['#1d2036', '#2a2d45', '#3c405a', '#535a74', '#727c90', '#97a5ac'],
  sea: ['#123f5a', '#155a74', '#18788c', '#249fa6', '#45c5b6', '#92e8cf'],
  lake: ['#14474f', '#19585e', '#1f6c6f', '#2b8984', '#45a999', '#7ed0b8'],
};
export const groundOf = (id) => ({ ...PLAIN, ...TINTS[id] }),
  GROUND = groundOf(ID);
// Leaves, eight tones each.
const PLAIN_LEAVES = {
  broad: ['#0d2a2c', '#12382f', '#1a4f3a', '#2a6a40', '#45853f', '#6f9f40', '#9dba48', '#cdd15c'],
  palm: ['#10302e', '#174438', '#1f5a41', '#35793f', '#5a983e', '#86b043', '#b3c64e', '#dfdf7a'],
  gold: ['#43281f', '#643a22', '#8a5226', '#b3712b', '#d79634', '#efb94a', '#fbd76e', '#fff0a8'],
  bush: ['#0d2a2c', '#123a33', '#1c5540', '#2f7043', '#4a8842', '#6d9c40', '#93b145', '#bcc752'],
  grass: ['#123c35', '#1c5540', '#2b6d40', '#45863f', '#68a03f', '#8fb745', '#b9cc55', '#e3e083'],
  wild: ['#0d2f2f', '#14433a', '#1f593e', '#306f3f', '#4a853f', '#6b993f', '#90ad45', '#bac353'],
  banana: ['#123c35', '#1f5f41', '#31803f', '#52a03f', '#7dbb45', '#a8cf52', '#d1e06c', '#f0f0a4'],
  dry: ['#3a2a2a', '#5a3a2c', '#7c5237', '#9c6d45', '#b98a58', '#cfa56f', '#e0c088', '#efd9a5'],
  red: ['#4a1c2c', '#7a2433', '#a8303a', '#cf4540', '#e8654a', '#f58a5e', '#ffb485', '#ffe0b8'],
  pink: ['#4f1d42', '#7f2c56', '#b03f6a', '#d65a80', '#ee7f9a', '#f8a6b4', '#ffcdd0', '#fff0ea'],
  white: ['#46507a', '#6d7cae', '#93a5cc', '#b9cbe0', '#d9e6ea', '#f3fbef', '#fffdf0', '#ffffff'],
  glow: ['#0f4a52', '#157a7c', '#1fa89c', '#3fd0b4', '#7deccb', '#b4f8dc', '#e0fff0', '#ffffff'],
};
export const leavesOf = (id) => ({ ...PLAIN_LEAVES, ...LEAF_TINTS[id] });
const LEAVES = leavesOf(ID);
export const ROW = Object.fromEntries(Object.keys(LEAVES).map((k, i) => [k, i]));
// Everything the finished picture may use.
const PALETTE = [
  ...new Set([
    ...Object.values(GROUND).flat(),
    ...Object.values(LEAVES).flat(),
    '#0b1a24',
    '#10252f',
    '#123540',
    '#17474e',
    '#1f6167',
    '#2d8285',
    '#48a6a0',
    '#7cc9b8',
    '#b9e6d0',
    '#f3fbef',
    '#0b1220',
    '#141a2e',
    '#47454c',
    '#5c5a5c',
    '#746c66',
    '#8b7f70',
    '#a08f78',
    '#0f2d2e',
    '#2a4a35',
    '#45613a',
    '#7d9440',
    '#241d2b',
    '#2c3350',
    '#3f4a70',
    '#5a6a94',
    '#3b2f45',
    '#5a4658',
    '#fff3cf',
    '#f7e2ae',
    '#ecd095',
    '#d9b67c',
    '#f0b98c',
    '#d99468',
    '#b06f50',
    '#7f4d42',
    '#e2533a',
    '#b8322e',
    '#7d2430',
    '#f6eed8',
    '#cfc6b4',
    '#8f8a94',
    '#3a9a96',
    '#22676f',
    '#17444f',
    '#6a4230',
    '#4a2c26',
    '#8f5e3c',
    '#6fe0d8',
    '#847a63',
    '#6e5a4c',
    '#8d7257',
    '#ab8c64',
    '#c4a878',
    '#dcc08a',
    '#2f66c4',
    '#4f9ae0',
    '#f3bb35',
    '#cfd3a4',
    '#abd8b0',
    '#1b2444',
    '#283a68',
    '#3a5a98',
    '#5a8acc',
    '#96c0ec',
  ]),
];

export const tex = (data, w, h) => {
  const t = new THREE.DataTexture(data, w, h);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
};
export const bytes = (list) =>
  new Uint8Array(
    list.flatMap((h) => {
      const c = col(h);
      return [c.r * 255 + 0.5, c.g * 255 + 0.5, c.b * 255 + 0.5, 255];
    }),
  );

const field = new Uint16Array(GN * GN * 4),
  half = THREE.DataUtils.toHalfFloat; // r height, g distance into the cave, b cave roof
for (let j = 0; j < GN; j++)
  for (let i = 0; i < GN; i++) {
    const k = (j * GN + i) * 4,
      x = i / RES - HALF,
      z = j / RES - HALF,
      near = x > -30 && x < 14.5 && z > -25 && z < 24,
      s = near ? hollow(x, z) : 9;
    field[k] = half(at(i, j));
    field[k + 1] = half(Math.min(9, s));
    field[k + 2] = half(near && s < 0 ? caveCeil(x, z) : near ? Math.max(0, CAVE.floor + 2.1 - s * 1.2) : 0);
    field[k + 3] = half(1);
  }
const smoothTex = (data, type) => {
  const t = new THREE.DataTexture(data, GN, GN, THREE.RGBAFormat, type);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
};
// The random numbers behind every pattern in the game, one for each crossing of a grid: hash() below, worked out once
// instead of for every dot of every picture. It repeats every 512 squares.
const NOISE = 512,
  blotches = new Uint16Array(NOISE * NOISE);
{
  const F = Math.fround,
    fract = (v) => F(v - Math.floor(v)),
    part = Float32Array.from({ length: NOISE }, (_, i) => fract(F((i < NOISE / 2 ? i : i - NOISE) * F(0.1031))));
  for (let j = 0; j < NOISE; j++)
    for (let i = 0; i < NOISE; i++) {
      const x = part[i],
        y = part[j],
        d = x * (y + 33.33) + y * (x + 33.33) + x * (x + 33.33);
      blotches[j * NOISE + i] = half(fract((x + d + y + d) * (x + d)));
    }
}
const noiseTex = new THREE.DataTexture(blotches, NOISE, NOISE, THREE.RedFormat, THREE.HalfFloatType);
noiseTex.magFilter = noiseTex.minFilter = THREE.LinearFilter;
noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping;
noiseTex.needsUpdate = true;
const pool = stream[stream.length - 1];
export const U = {
  // shared by every material
  uTime: { value: 0 },
  uRight: { value: new THREE.Vector3(1, 0, 0) },
  uUp: { value: new THREE.Vector3(0, 1, 0) },
  uPpu: { value: 24 },
  uPlayer: { value: new THREE.Vector3() },
  uSize: { value: new THREE.Vector2(4, 4) },
  uShake: { value: new THREE.Vector4() }, // uShake: x, z and strength of a tree that was just hit
  uDive: { value: 0 },
  uSurf: { value: 0 }, // how far he is into a dive, and where the top of the water is
  uRain: { value: 0 },
  uNight: { value: 0 },
  uWarm: { value: 0 },
  uLamps: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, -99, 0, 0)) }, // uLamps: where light falls at night, and how far
  uPools: { value: Array.from({ length: 9 }, () => new THREE.Vector4(0, 0, 0, 0)) }, // Blossom Isle: x, z, and how far round it the trees are in flower
  uCut: { value: 99 },
  uFx: { value: 1 }, // the extra light and shade, on or off
  uCave: { value: 0 },
  uOpen: { value: 0 },
  uWet: { value: 0 },
  uNoise: { value: noiseTex },
  uField: { value: smoothTex(field, THREE.HalfFloatType) },
  uSplat: { value: smoothTex(splat, THREE.UnsignedByteType) },
  uFall: { value: new THREE.Vector2(pool.x, pool.z) },
  uDragon: { value: new THREE.Vector4(0, 0, 0, 0) },
  uGlow: { value: new THREE.Vector4(0, -99, 0, 0) },
  uTrail: { value: Array.from({ length: 5 }, () => new THREE.Vector4(0, -99, 0, 0)) }, // where the hero just was, and how much the plants there still lean
  uRamps: { value: tex(bytes(Object.values(GROUND).flat()), 6, Object.keys(GROUND).length) },
  uLeaves: { value: tex(bytes(Object.values(LEAVES).flat()), 8, Object.keys(LEAVES).length) },
};
export const COMMON = `
uniform float uFx, uDive, uSurf, uRain, uNight, uWarm; uniform vec4 uLamps[6]; uniform float uTime, uCut, uCave, uOpen, uWet, uPpu; uniform vec3 uRight, uUp, uPlayer; uniform vec2 uSize; uniform vec4 uShake; uniform vec4 uDragon, uGlow; uniform vec4 uTrail[5]; uniform vec4 uPools[9]; uniform vec2 uFall; uniform sampler2D uNoise, uField, uSplat, uRamps, uLeaves;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return textureLod(uNoise, (i + f + .5) / 512., 0.).r; }
vec2 mapUv(vec2 p){ return ((p + ${HALF}.) * ${RES}. + .5) / ${GN}.; }
vec4 fieldAt(vec2 p){ return textureLod(uField, mapUv(p), 0.); }
vec3 shade(float row, float t){ return texelFetch(uRamps, ivec2(int(clamp(t, 0., .999) * 6.), int(row + .5)), 0).rgb; }
// Big slow cloud shadows with one clean edge.
float cloud(vec2 p){ return step(.6, vn(p * .028 + uTime * vec2(.011, .006)) * .8 + vn(p * .09 + uTime * vec2(.035, .019)) * .2); }
// A round window in whatever land stands between the camera and the hero. The ground he stands on stays.
bool windowed(vec3 w){ vec3 off = w - uPlayer - vec3(0., .8, 0.); float r = length(vec2(dot(off, uRight), dot(off, uUp)));
  return off.y > -.35 && dot(off, cross(uRight, uUp)) > 1.1 && r < uOpen * 2.7 + (vn(w.xz * 2.2 + w.y * 1.7) - .5) * .5; }
// How far a plant here is pushed over, and which way: hard beside the hero, then springing back where he has been.
vec3 brushed(vec3 w, float reach){ vec3 push = vec3(0.); for (int i = 0; i < 5; i++) { vec3 a = w - uTrail[i].xyz; float d = length(a.xz), s = clamp((reach - d) / reach * 1.25, 0., 1.) * step(abs(a.y), 1.4) * uTrail[i].w; if (abs(s) > abs(push.z)) push = vec3(a.xz / max(d, .05), s); } return push; }
float modelPhase(vec3 w){ return dot(floor(w.xz * .2), vec2(3., 7.)); }
vec3 weather(vec3 c, vec3 w){
  c = mix(c, c * vec3(.70,.74,.85), max(cloud(w.xz), uRain * .55) * (1. - uCave)); c = mix(c, vec3(dot(c, vec3(.3, .59, .11))) * vec3(.92, .98, 1.06), uRain * .28 * (1. - uCave));
  c = mix(c, vec3(.42, 1., .86) * (dot(c, vec3(.3, .59, .11)) * 1.15 + .04), uGlow.w * smoothstep(11., 3., distance(w, uGlow.xyz)) * .5);   // the dragon lights what it passes
  return c * mix(1., .06 + .94 * smoothstep(2.4, .1, fieldAt(w.xz).g), uCave);
}
// Under the water: blue-green with depth, moving light on the bottom, and the dry land above it fading away.
vec3 undersea(vec3 c, vec3 w){
  if (uDive < .01) return c; float d = uSurf - w.y, l = dot(c, vec3(.3, .59, .11));
  vec2 q = w.xz + w.y * .4; float web = abs(vn(q * .8 + vec2(uTime * .22, uTime * .13)) - vn(q * .8 + vec2(-uTime * .14, uTime * .2) + 31.)), net = step(web, .05) * smoothstep(8., .5, d);
  float f = 1. - exp(-max(d, 0.) * .11); vec3 sea = c * (1.06 + net * .42) * mix(vec3(1.), vec3(.74, .95, 1.03), .2 + f * .8); sea = mix(sea, vec3(.03, .25, .38), f * .5);
  return mix(c, d > .03 ? sea : mix(c, l * vec3(.3, .62, .72), .8) * .55, uDive); }
// Night: blue and dim, but light enough to see by, with warm pools round every lamp. own: how much a thing glows by itself.
vec3 nightly(vec3 c, vec3 w, float own){
  float n = uNight * (1. - uCave), e = uWarm * (1. - uCave); if (n + e < .004) return c; float lit = 0.;
  for (int i = 0; i < 6; i++) if (uLamps[i].w > .1) lit = max(lit, 1. - distance(w, uLamps[i].xyz) / uLamps[i].w);
  lit = clamp(floor(max(0., lit + (vn(w.xz * 3.1) - .5) * .1) * 6.) / 4., 0., 1.);
  c = mix(c, c * vec3(1.07, .93, .85), e * (1. - n)); float l = dot(c, vec3(.3, .59, .11)); vec3 dim = mix(vec3(l), c, .6) * vec3(.44, .57, .88) + vec3(.012, .026, .06);
  return mix(c, mix(dim, c * vec3(1.06, .9, .68), lit), n * (1. - clamp(own, 0., 1.))); }`;
// Rock split into tall, broken pillars. Gives: x = distance to the nearest upright crack, y = to the nearest level break, z and w = random numbers for this block.
export const SLABS = `vec4 pillars(vec2 p){
  float x = p.x + (vn(p * vec2(.9, .7)) - .5) * .9 + (vn(p * 3.1 + 5.) - .5) * .16, i = floor(x), best = 9., next = 9., id = i;
  for (int k = -1; k <= 1; k++) { float c = i + float(k), d = abs(x - c - .15 - .7 * hash(vec2(c, 3.))); if (d < best) { next = best; best = d; id = c; } else if (d < next) next = d; }
  float y = p.y * (.7 + .6 * hash(vec2(id, 8.))) + hash(vec2(id, 5.)) * 9. + (vn(p * 2.3 + 30.) - .5) * .35, j = floor(y), f = y - j;
  return vec4(next - best, min(f, 1. - f), hash(vec2(id, j)), hash(vec2(id + 9., j + 4.))); }`;

// Crown leaves between the camera and the hero shrink away, so a window opens in the canopy.
const PART = `if (size.w < 1.5) { vec3 off = spot - uPlayer - vec3(0., .9, 0.); vec2 across = vec2(dot(off, uRight), dot(off, uUp)); float near = dot(off, cross(uRight, uUp));
        float keep = mix(1., smoothstep(1.3, 2.5, length(across)), step(1., near)); transformed = mix(spot, transformed, keep); if (keep < .02) transformed.y -= 500.; }`;

// Normal mapping for wood, stone and cloth: small dents that catch the light. Fixed to the world, so only for things that stay put.
const GRAINY = `if (uFx > .5) { vec3 g = floor(vW * 20.) / 20.; vec2 a = vec2(g.x * 5. + g.y * 3.4, g.z * 5. - g.y * 2.6); float h = vn(a); normal = normalize(normal + (viewMatrix * vec4(vec3(h - vn(a + vec2(.7, 0.)), (vn(a * 1.7 + 9.) - .5) * .5, h - vn(a + vec2(0., .7))) * .75, 0.)).xyz); }`;
// Adds our extras to a standard three.js Lambert material (which supplies light and shadow).
export function material(
  opts,
  {
    vertexHead = '',
    vertex = '',
    world = '',
    after = '',
    head = '',
    cut = '',
    colour = '',
    bump = '',
    plain = false,
    glows = !plain,
    smooth = false,
  } = {},
) {
  const m = new THREE.MeshLambertMaterial(opts);
  const patch = (s, depth) => {
    Object.assign(s.uniforms, U, m.userData.uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${COMMON}\nvarying vec3 vW;\n${vertexHead}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${depth ? vertex : vertex.replace('/*part*/', PART)}`)
      .replace(
        '#include <project_vertex>',
        `${depth ? '' : world}\nvW = (modelMatrix * vec4(transformed, 1.)).xyz;\n#include <project_vertex>`,
      )
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>\n${after}`);
    s.fragmentShader = s.fragmentShader.replace(
      '#include <common>',
      `#include <common>\n${COMMON}\nvarying vec3 vW;\n${depth && !cut ? '' : head}`,
    );
    if (depth) {
      if (cut) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', cut);
    } else
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>\n${plain ? '' : 'if (vW.y > uCut + .02) discard; if (uOpen > 0. && windowed(vW)) discard;'}\n${cut}\n${colour}`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>\n${bump || (opts.vertexColors && !plain && !smooth ? GRAINY : '')}`,
        )
        .replace(
          '#include <opaque_fragment>',
          `${plain ? '' : 'outgoingLight = nightly(undersea(weather(outgoingLight, vW), vW), vW, max(totalEmissiveRadiance.r, max(totalEmissiveRadiance.g, totalEmissiveRadiance.b)) * 2.5);'}\n#include <opaque_fragment>${glows && !opts.transparent ? '\ngl_FragColor.a = 1. - clamp(max(totalEmissiveRadiance.r, max(totalEmissiveRadiance.g, totalEmissiveRadiance.b)) * 1.3 - .25, 0., 1.);' : ''}`,
        );
  };
  m.onBeforeCompile = (s) => patch(s, false);
  m.customProgramCacheKey = () => vertexHead + vertex + world + after + cut + colour + bump + plain + glows + smooth;
  if (vertex || cut) {
    m.userData.depth = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: opts.map || null,
      alphaTest: opts.alphaTest || 0,
      side: THREE.DoubleSide,
    });
    m.userData.depth.onBeforeCompile = (s) => patch(s, true);
    m.userData.depth.customProgramCacheKey = () => 'd' + vertexHead + vertex + cut;
  }
  return m;
}

const v3 = (hex) => {
  const c = col(hex);
  return `vec3(${c.r.toFixed(3)},${c.g.toFixed(3)},${c.b.toFixed(3)})`;
};
const GRAIN = 20; // ground texture dots per unit

// Rock: each block has its own tilt and tone, cracks fade in and out. Expects N and along (distance along the wall); gives rt (tone) and tilt.
export const ROCK = `
    vec2 w = floor(vec2(along, vW.y) * ${GRAIN}.) / ${GRAIN}.;
    vec4 pl = pillars(w * vec2(.95, .42)), ps = pillars(w * vec2(2.3, 1.15) + 40.);
    float rough = vn(w * vec2(1.3, 4.)), grainy = hash(w * ${GRAIN}.);
    float crack = step(pl.x, .10 + .06 * rough) * step(.24, vn(w * .9 + 70.)), shelf = step(pl.y, .035) * step(.5, vn(w * 1.1 + 90.)), nick = step(ps.x, .09) * step(.62, vn(w * 1.6 + 20.));
    float rt = .5 + (pl.z - .5) * .26 + (ps.z - .5) * .16 + (rough - .5) * .22 + (grainy - .5) * .12 - crack * .36 - shelf * .26 - nick * .15;
    vec2 tilt = vec2(pl.z - .5, pl.w - .35) * 1.5 + vec2(ps.z - .5, ps.w - .5) * .5;`;

// The frozen lake on Pine Isle: pale plates, dark cracks, and snow blown over it in drifts.
const ICY = `
    float rim = length(vW.xz - vec2(${ICE.x.toFixed(1)}, ${ICE.z.toFixed(1)})) + (big - .5) * 1.6 + (small - .5) * .5;
    if (rim < ${ICE.r.toFixed(1)}) {
      float a1 = abs(vn(q * .42 + 11.) - vn(q * .42 + vec2(47., 5.))), a2 = abs(vn(q * 1.3 + 71.) - vn(q * 1.3 + 90.));
      vec3 ice = mix(${v3('#6fa8c8')}, ${v3('#a4d2e2')}, step(.42, big * .6 + mid * .4)); ice = mix(ice, ${v3('#4f8bb2')}, smoothstep(3., 0., rim) * .35);
      ice = mix(ice, ${v3('#d6f0f6')}, step(a1, .022)); ice = mix(ice, ${v3('#c2e4ee')}, step(a2, .014) * step(.5, mid));
      ice = mix(ice, ${v3('#f2f8fb')}, step(.66, vn(q * vec2(.34, .8) + 33.) * .7 + small * .3 + smoothstep(${(ICE.r - 2).toFixed(1)}, ${ICE.r.toFixed(1)}, rim) * .3));
      if (uFx > .5) ice = mix(ice, vec3(1.), step(.7, vn(q * vec2(.5, 1.6) + 60.)) * .22 + step(.8, vn(q * vec2(.5, 1.6) + 60.)) * .25);
      c = ice;
    }
`;
export const terrainMaterial = () =>
  material(
    {},
    {
      vertexHead: 'attribute vec2 info; varying vec2 vInfo; varying vec3 vN; varying float vCap;', // info: height of the cliff top above this point, how open to the sky it is
      // In the cave the world is sliced at uCut: anything higher is pressed flat into a dark cap.
      world: 'vN = normal; vInfo = info; vCap = step(uCut, position.y); if (vCap > .5) transformed.y = uCut;',
      head: `varying vec2 vInfo; varying vec3 vN; varying float vCap; ${SLABS}`,
      colour: `
    vec4 f = fieldAt(vW.xz);
    if (vCap < .01 && f.g < 0. && vW.y > 3.08 && vW.y < f.b) discard;   // the cave mouth and the hole in its roof
    if (vCap > .01 && f.g < .24) discard;
    vec3 N = normalize(vN);
    vec2 q = floor(vW.xz * ${GRAIN}.) / ${GRAIN}.;
    float fine = hash(q * ${GRAIN}.), big = vn(q * .2 + 3.), mid = vn(q * 1.05), small = vn(q * 3.1 + 20.);
    vec2 j = vec2(vn(q * 2.3 + 9.), vn(q * 2.3 + 51.)) - .5 + (vec2(fine, hash(q * ${GRAIN}. + 7.)) - .5) * ${COLD ? '.1' : '.45'};   // ragged borders
    vec4 s = textureLod(uSplat, mapUv(vW.xz + j * 1.1), 0.);
    float isSand = step(.5, s.r), isPath = step(.5, s.b) * (1. - isSand), isTop = step(.55, s.a);
    float row = mix(mix(mix(mix(1., 2., step(.5, s.g)), 3., isPath), 4., isTop), 0., isSand);
    float t = big * .46 + mid * .34 + small * ${COLD ? '.1' : '.2'} + (fine - .5) * ${COLD ? '.04' : '.2'}${COLD ? ' + .05' : ''};
    // sand: wind ripples and scattered grit. path: pebbles. grass: blades catch the light in little dashes
    float drift = q.x * .55 + q.y * .35 + big * 5.;
    float ripple = smoothstep(.72, .98, sin(drift * 3.1)) * smoothstep(.35, .6, mid);
    float grit = step(.985, fine);
    float topT = mix(t * .92 + .02, .47 + t * .36 - ripple * .15 - grit * .2, isSand);
    topT += isPath * (step(.8, vn(q * 4.7)) * .22 - .02) + (1. - isSand) * (1. - isPath) * step(.76, small) * .13;
    // walls: the dearest pattern in the game, so it is worked out only where there is one
    float steep = step(N.y + (mid - .5) * .16 + (fine - .5) * .08, .76), hard = 0.; vec2 lean = vec2(0.); vec3 c;
    if (steep < .5) c = shade(row, topT);
    else {
    float along = mix(vW.x, vW.z, step(abs(N.z), abs(N.x)));
    ${ROCK}
    lean = tilt;
    float below = vInfo.x - vW.y;
    float fringe = (.18 + .75 * vn(vec2(w.x * 2.2, 4.)) * vn(vec2(w.x * .5, 8.)) + .16 * hash(vec2(floor(w.x * ${GRAIN}.), 2.))) * step(.5, vInfo.x);
    float turf = step(below, fringe), lip = step(below, fringe + .16) * (1. - turf);
    float moss = step(.69, vn(vec2(w.x * .75, w.y * .28 + 60.)) + (vn(w * 2.4) - .5) * .3 - below * .016) * step(1.2, vInfo.x)${LAVA ? ' * 0.' : ''};
    float wallRow = mix(mix(4., 2., moss), 2., turf);
    float wallT = mix(mix(rt - lip * .3, rt * .7 + .12, moss), .3 + (1. - below / max(.05, fringe)) * .45 + (fine - .5) * .3, turf);
    c = shade(wallRow, wallT);
    hard = 1. - turf;
    }
    c *= mix(vec3(.50, .57, .68), vec3(1.), clamp(vInfo.y + (fine - .5) * .06, 0., 1.));   // tucked-in corners are darker
    c = mix(c, c * vec3(.76, .71, .68), isSand * (1. - steep) * step(vW.y + (small - .5) * .12, .24) * step(-.4, vW.y));     // wet sand
    float lake = step(length(vW.xz - vec2(${POND.x}., ${POND.z}.)), ${(POND.r + 2.5).toFixed(1)});   // beds are tinted here, so shallow water stays clear
    // Wet sand shines in patches: the only ground that does, with the ice.
    if (uFx > .5) { float wet = smoothstep(.42, .1, vW.y + (small - .5) * .1) * step(.02, vW.y) * isSand * (1. - steep) * (1. - lake), pool = vn(q * vec2(.9, .9) + 14.) * .7 + small * .3; c = mix(c, vec3(.80, .88, .88), wet * (step(.5, pool) * .1 + step(.6, pool) * .12)); }
    c = mix(c, shade(6., .72 + t * .25), step(vW.y, -.02) * (1. - lake) * .72);
    c = mix(c, shade(7., .5 + t * .3), step(vW.y, ${(POND.level - 0.08).toFixed(2)}) * lake * .75);
${COLD ? ICY : ''}    diffuseColor.rgb = mix(c, ${v3('#0d1120')}, step(.5, vCap));`,
      bump: `{ vec3 side = normalize(vec3(-N.z, 0., N.x) + 1e-4); normal = normalize(normal + (viewMatrix * vec4(side * lean.x + vec3(0., lean.y, 0.), 0.)).xyz * hard); }
    if (uFx > .5 && steep < .5) { vec2 g = q * 1.9 + vec2(0., vn(q * .7) * 1.6), k = vec2(vn(g + vec2(.35, 0.)) - vn(g - vec2(.35, 0.)), vn(g + vec2(0., .35)) - vn(g - vec2(0., .35))); normal = normalize(normal - (viewMatrix * vec4(k.x, 0., k.y, 0.)).xyz * (1. - steep) * ${COLD ? '.22 * step(' + (ICE.r + 0.6).toFixed(1) + ', length(vW.xz - vec2(' + ICE.x.toFixed(1) + ', ' + ICE.z.toFixed(1) + ')))' : 'mix(.3, .62, max(isPath, isTop)) * mix(1., .75, isSand) * smoothstep(3., 10., length(vW.xz - vec2(' + (SPAWN.x + 3).toFixed(1) + ', ' + (SPAWN.z - 2).toFixed(1) + ')))'}); }   // low firelight would turn every dent into a stripe
    if (vCap > .5) normal = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);`,
    },
  );

// Loose rock and carved stone. aStone: 0 = natural boulder, 1 = cut stone.
export const stoneMaterial = (opts = {}) =>
  material(opts, {
    vertexHead: 'attribute vec2 stone; varying vec2 vStone; varying vec3 vN;',
    world: 'vN = normalize(mat3(modelMatrix) * normal); vStone = stone;', // stone: 1 = carved, glow
    head: `varying vec2 vStone; varying vec3 vN; ${SLABS}`,
    colour: `
    vec3 N = normalize(vN); float along = mix(vW.x, vW.z, step(abs(N.z), abs(N.x)));
    if (abs(N.y) > .75) along = vW.x + vW.z * .3;
    ${ROCK.replace('vW.y) *', 'mix(vW.y, vW.z, step(.75, abs(N.y)))) *')}
    rt = mix(rt + .08, .56 + (pl.z - .5) * .14 + (grainy - .5) * .12 - nick * .2, vStone.x);
    vec2 q = floor(vW.xz * ${GRAIN}.) / ${GRAIN}.;
    float moss = step(.98, N.y * .8 + vn(q * 1.3 + 5.) * .55 + (hash(q * ${GRAIN}.) - .5) * .2);
    float drip = step(.72, vn(vec2(w.x * 1.4, w.y * .35 + 7.)) + (vn(w * 3.) - .5) * .25) * step(.1, N.y + .4);
    float green = max(moss, drip * .999);
    vec3 c = shade(mix(4., 2., step(.5, green)), mix(rt, .3 + vn(q * 3.) * .4 + moss * .12, step(.5, green)));
    diffuseColor.rgb = c;
    #ifdef USE_COLOR
      diffuseColor.rgb = mix(c, vColor, step(.5, vStone.y));
    #endif`,
    bump: `{ vec3 side = normalize(vec3(-N.z, 0., N.x) + 1e-4); normal = normalize(normal + (viewMatrix * vec4(side * tilt.x + vec3(0., tilt.y, 0.), 0.)).xyz * .55 * (1. - vStone.x) * (1. - step(.5, green))); }`,
  });

export const caveMaterial = () =>
  material(
    { side: THREE.DoubleSide },
    {
      vertexHead: 'varying vec3 vN;',
      world: 'vN = normal;',
      head: `varying vec3 vN; ${SLABS}`,
      colour: `
    if (fieldAt(vW.xz).r < max(3.03, vW.y)) discard;   // only where there is mountain above
    vec3 N = normalize(vN); float along = mix(vW.x, vW.z, step(abs(N.z), abs(N.x)));
    ${ROCK}
    vec2 q = floor(vW.xz * ${GRAIN}.) / ${GRAIN}.; float wall = step(N.y, .72);
    float ft = .3 + vn(q * .5) * .3 + (vn(q * 1.7) - .5) * .24 + (hash(q * ${GRAIN}.) - .5) * .12 - step(abs(vn(q * .8 + 60.) - .5), .018) * .2;
    diffuseColor.rgb = shade(5., mix(ft, rt + .1, wall));`,
      bump: `{ vec3 side = normalize(vec3(-N.z, 0., N.x) + 1e-4); normal = normalize(normal + (viewMatrix * vec4(side * tilt.x + vec3(0., tilt.y, 0.), 0.)).xyz * .8 * wall); }`,
    },
  );

// The mine: the same broken rock, a gravel floor, and dark tops so the caves read clearly from above.
export const mineMaterial = () => {
  const m = material(
    { side: THREE.DoubleSide },
    {
      plain: true,
      vertexHead: 'varying vec3 vN;',
      world: 'vN = normal;',
      head: `varying vec3 vN; uniform vec3 uTint; ${SLABS}`,
      colour: `
      vec3 N = normalize(vN); float along = mix(vW.x, vW.z, step(abs(N.z), abs(N.x)));
      ${ROCK}
      vec2 q = floor(vW.xz * ${GRAIN}.) / ${GRAIN}.; float wall = step(N.y, .74);
      float ft = .42 + vn(q * .5) * .3 + (vn(q * 1.7) - .5) * .28 + (hash(q * ${GRAIN}.) - .5) * .14 - step(abs(vn(q * .8 + 60.) - .5), .018) * .22 + step(.9, vn(q * 3.7)) * .2;
      vec3 c = shade(5., mix(ft, rt + .22, wall)) * uTint;
      float top = smoothstep(1.45, 1.75, vW.y) * (1. - wall * .6); c = mix(c, vec3(.075, .085, .15) + shade(5., rt) * .13, top);
      diffuseColor.rgb = c;`,
      bump: `{ vec3 side = normalize(vec3(-N.z, 0., N.x) + 1e-4); normal = normalize(normal + (viewMatrix * vec4(side * tilt.x + vec3(0., tilt.y, 0.), 0.)).xyz * .7 * wall); }`,
    },
  );
  m.userData.uniforms = { uTint: { value: new THREE.Color('#ffffff') } };
  return m;
};

// ---- Leaves ----
// Sprites hold a tone (red) and whether to use the plant's second colour (green). The colours come from LEAVES.
const LEAF_HEAD = 'varying vec4 vTint; varying vec2 vArt; uniform sampler2D uArt;';
const LEAF_CUT = 'vec4 art = texture2D(uArt, vArt); if (art.a < .5 || vTint.w < .5) discard;';
const LEAF_COLOUR =
  'diffuseColor.rgb = texelFetch(uLeaves, ivec2(int(clamp(floor(art.r * 7. + vTint.z + .5), 0., 7.)), int((art.g > .5 ? vTint.y : vTint.x) + .5)), 0).rgb;';
// Flat pictures that always face the camera. One quad, drawn once per plant part.
// Blossom Isle: up on the hill the trees are only in bud until the water has come near them.
const BUDS =
  ID === 'blossom'
    ? `if (abs(tint.x - ${ROW.broad}.) < .5 || abs(tint.x - ${ROW.gold}.) < .5) { float out_ = step(${HILL}., distance(spot.xz, vec2(${MOUNTAIN.x}., ${MOUNTAIN.z}.))), jag = (vn(spot.xz * .9 + spot.y) - .5) * 3.;
        for (int i = 0; i < 9; i++) out_ = max(out_, step(distance(spot.xz, uPools[i].xy) + jag, uPools[i].z)); vTint.x = mix(${ROW.bud}., vTint.x, out_); }`
    : '';
export const cardMaterial = (art) => {
  const m = material(
    { side: THREE.DoubleSide },
    {
      vertexHead: 'attribute vec3 spot; attribute vec4 size, where, tint; attribute vec3 lean; varying vec4 vTint; varying vec2 vArt;', // size: w, h, base, sway; lean: phase, bends near the player, how far it is pulled towards the camera
      vertex: `{
      float px = 1. / uPpu, k = size.w > 1.5 ? position.y : 1.;   // grass bends from the root, crowns shift as one
      float gust = smoothstep(.52, .8, vn(spot.xz * .06 - uTime * vec2(.16, .1)));
      float move = size.w > 1.5 ? gust * 2.6 + sin(uTime * .9 + lean.x) * .3 : sin(uTime * .8 + lean.x) * size.w;
      if (size.w <= 1.5 && uShake.z > 0. && distance(spot.xz, uShake.xy) < uShake.w) move += sin(uTime * 34. + spot.y * 2.) * uShake.z * 3.;
      vec4 mid = projectionMatrix * viewMatrix * vec4(spot, 1.); vec2 dots = (mid.xy / mid.w) * uSize * .5; vec2 shift = floor(dots + .5) - dots;   // onto the pixel grid as one piece, so it never shimmers inside while the view turns
      transformed = spot + (uRight * shift.x + uUp * shift.y) * px * step(.5, uSize.x) + uRight * (position.x * size.x + floor(move + .5) * px * k) + uUp * ((position.y - size.z) * size.y) + cross(uRight, uUp) * lean.z;
      if (lean.y > .5) { vec3 b = brushed(spot, 1.25); float r = b.x * uRight.x + b.y * uRight.z;
        transformed += uRight * floor((r < 0. ? -1. : 1.) * b.z * 8. + .5) * px * position.y - uUp * floor(max(0., b.z) * 5. + .5) * px * position.y; }
      /*part*/ vTint = vec4(tint.xyz, step(spot.y, uCut + .3)); ${BUDS} vArt = mix(where.xy, where.zw, vec2(position.x + .5, 1. - position.y)); }`,
      after: '#if defined(USE_SHADOWMAP) || defined(DISTANCE)\nworldPosition = vec4(spot + vec3(0., .25, 0.), 1.);\n#endif',
      head: LEAF_HEAD,
      cut: LEAF_CUT,
      colour: LEAF_COLOUR,
    },
  );
  m.userData.uniforms = { uArt: { value: art } };
  return m;
};
// Fronds and big leaves: real strips that droop, wearing the same sprites.
export const frondMaterial = (art) => {
  const m = material(
    { side: THREE.DoubleSide },
    {
      vertexHead: 'attribute vec2 arts; attribute vec4 tint; attribute vec2 rock; varying vec4 vTint; varying vec2 vArt;', // rock: phase, sway in pixels
      vertex:
        'transformed += uRight * floor(sin(uTime * .8 + rock.x) * rock.y + .5) / uPpu; if (uShake.z > 0. && distance(position.xz, uShake.xy) < uShake.w) transformed += uRight * floor(sin(uTime * 34. + rock.x) * uShake.z * 3. + .5) / uPpu; { vec3 b = brushed(position - vec3(0., .5, 0.), 1.5); transformed += vec3(b.x, -.45 * abs(b.z), b.y) * floor(b.z * 9. + .5) / uPpu; } vTint = vec4(tint.xyz, 1.); vArt = arts;',
      head: LEAF_HEAD,
      cut: LEAF_CUT,
      colour:
        LEAF_COLOUR +
        `{ vec3 off = vW - uPlayer - vec3(0., .9, 0.); if (dot(off, cross(uRight, uUp)) > .8 && length(vec2(dot(off, uRight), dot(off, uUp))) + art.r * .5 < 1.45) discard; }`, // a window round the hero, ragged along the leaflets
    },
  );
  m.userData.uniforms = { uArt: { value: art } };
  return m;
};
// Bark: colours per vertex, broken up by grain. bark: 0 = rough, 1 = palm rings
export const woodMaterial = () =>
  material(
    { vertexColors: true, side: THREE.DoubleSide },
    {
      vertexHead: 'attribute vec2 bark; varying vec2 vBark; attribute vec2 rock;',
      head: 'varying vec2 vBark;',
      vertex: 'transformed += uRight * floor(sin(uTime * .8 + rock.x) * rock.y + .5) / uPpu; vBark = bark;',
      colour: `{ float g = vBark.y * ${GRAIN}., line = mix(step(.62, vn(vec2(dot(vW, uRight) * 9., vW.y * 1.6))), step(.7, fract(vBark.y * 3.2)), vBark.x);
    diffuseColor.rgb *= 1.04 - line * .3 + (hash(floor(vec2(dot(vW, uRight), vW.y) * ${GRAIN}.)) - .5) * .12; }`,
    },
  );

export const waterMaterial = () =>
  new THREE.ShaderMaterial({
    uniforms: U,
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
    vertexShader: `${COMMON} attribute vec2 flow; attribute float bank; varying float vBank; varying vec2 vFlow; varying vec3 vW; void main(){ vFlow = flow; vBank = bank; vW = position; if (flow.y < -1.5) vW.y += .05 * sin(uTime * .8) + .02 * sin(uTime * 1.9); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
    fragmentShader: `${COMMON} varying vec3 vW; varying vec2 vFlow; varying float vBank;   // flow: distance downstream, steepness (-1 = lake, -2 = sea). bank: -1 to 1 across the stream
  void main(){
    vec2 q = vW.xz; vec3 c; float a, t = uTime;
    if (vFlow.y >= 0.) {
      if (vW.y > uCut) discard;   // the stream over the roof, when he is in the room behind the falls
      float side = dot(q, vec2(.8, 1.)), run = floor((vFlow.x * 1.6 - t * mix(1.1, 3.4, vFlow.y)) * 10.) / 10.;
      float strand = vn(vec2(side * 5.5, run * .16)) * .55 + vn(vec2(side * 13., run * .34 + 7.)) * .45;   // long thin strands
      // Falling water: loose ropes with gaps between them, torn edges that shift as it falls, and white where it breaks up.
      float fall = smoothstep(.25, .8, vFlow.y), down = vFlow.x * 1.1 - t * 5.2, rope = vn(vec2(side * 3.2, floor(down * 8.) / 8. * .5)), torn = vn(vec2(side * 6.5 + 40., down * .9));
      float edge = abs(vBank) + (vn(vec2(sign(vBank) * 7. + 9., mix(vFlow.x * 1.3, down * .7, fall))) - .5) * .55 + (torn - .5) * mix(.12, .3, fall);
      if (edge > mix(.94, .84, fall)) discard;
      c = shade(7., mix(.55, .5, fall) + (strand - .35) * mix(.8, 1.1, fall)); a = mix(.72, .3 + .2 * step(.3, rope) + .3 * step(.5, rope), fall);
      float white = max(step(mix(.74, .63, fall), strand * .55 + torn * .45), step(.7, edge) * step(.5, torn) * fall); c = mix(c, ${v3('#f3fbef')}, white); a = max(a, white * mix(.9, .95, fall));
      float lipf = step(.55, smoothstep(.02, .2, vFlow.y) * smoothstep(.75, .3, vFlow.y) * (.35 + torn) + (vn(vec2(side * 9., t * 3.)) - .5) * .5); c = mix(c, ${v3('#f3fbef')}, lipf); a = max(a, lipf);   // froth where it goes over and where it lands
      // It splits round anyone standing in it.
      vec3 off = vW - uPlayer; float ax = dot(off.xz, uRight.xz), ay = off.y, part = length(vec2(ax / .62, max(0., ay - 1.1) / .55)) + (torn - .5) * .7;
      if (fall < .3) part = 9.;
      if (dot(off, cross(uRight, uUp)) > -.4 && ay > -.3 && length(off) < 3.2 && part < 1.) { if (torn < .74) discard; c = ${v3('#f3fbef')}; a = .75; } else if (dot(off, cross(uRight, uUp)) > -.4 && length(off) < 3.2 && ay > .9 && part < 1.35) { c = ${v3('#f3fbef')}; a = .9; }
    } else {
      float lake = step(-1.5, vFlow.y), d = vW.y - fieldAt(q).r;
      float n = vn(q * .33 + vec2(t * .035, -t * .024)), n2 = vn(q * 1.9 - vec2(t * .09, t * .06)), e = d + (n - .5) * min(1., d) + (n2 - .5) * min(.3, d * .4);
      float tone = 5. - step(.3, e) - step(.75, e) - step(1.35, e) - step(mix(2.7, 2., lake), e) - step(mix(4.6, 2.75, lake), e);
      c = shade(6. + lake, (tone + .5) / 6.);
      a = mix(mix(.9, .55, smoothstep(.0, .3, d)), 1., smoothstep(.3, 2.6, d));
      // light webbing over the shallows
      float web = abs(vn(q * .95 + vec2(t * .10, t * .06)) - vn(q * .95 + vec2(-t * .06, t * .09) + 31.));
      float net = step(web, .035) * step(d, 1.7) * step(.12, d);
      c = mix(c, shade(6. + lake, min(.99, (tone + 1.5) / 6.)), net);
      if (uFx > .5) { vec2 w = q * 1.7 + (n2 - .5) * .5; float a1 = abs(vn(w + vec2(t * .13, -t * .08)) - vn(w + vec2(-t * .09, t * .11) + 17.)), a2 = abs(vn(w * 1.9 + vec2(-t * .15, t * .1) + 40.) - vn(w * 1.9 + vec2(t * .1, t * .13) + 71.)), lit = smoothstep(2.4, .5, d) * step(.1, d); c = mix(c, min(c * 1.22 + .07, vec3(1.)), lit * max(step(a1, .05) * .85, step(a2, .035) * .5)); }
      // glints: short level dashes that come and go
      vec2 g = vec2(dot(q, uRight.xz) * 1.3, dot(q, vec2(-uRight.z, uRight.x)) * 2.4), id = floor(g), r = vec2(hash(id), hash(id + 9.));
      float life = fract(r.x * 9. + t * .16), open = sin(min(life / .22, 1.) * 3.1416) * .36;
      float dash = step(abs(fract(g.x) - .5), open) * step(abs(fract(g.y) - .2 - r.y * .6) , 1.3 * 2.4 / uPpu) * step(.62, r.y) * step(.35, d);
      c = mix(c, shade(6. + lake, .99), dash); a = max(a, dash);
      // foam: the wash on the sand, and lines rolling in
      float wash = .05 + (n2 - .5) * .08 + (vn(q * 4.5 + t * .1) - .5) * .05, foam = step(d, wash);
      float lace = step(abs(d - .15 - (n - .5) * .16 - (n2 - .5) * .06), .012) * step(.45, vn(q * 1.3 + 5.)) * (1. - lake);
      float roll = d * 2.1 + t * .17 + (n - .5) * .7, crest = step(fract(roll), .045) * step(.56, vn(q * .5 + floor(roll) * 7.)) * step(.26, d) * step(d, 1.15) * (1. - lake);
      float rf = length(q - uFall), splash = step(rf + (vn(q * 2.6 + t * vec2(.5, .4)) - .5) * 2.6 + (vn(q * 7. - t * .9) - .5) * 1.6, 1.7) * lake;
      float rings = step(abs(fract(rf * .62 - t * .3 + n * .5) - .5), .045) * step(rf, 6.5) * step(.52, vn(q * 1.1 + 50.)) * lake;
      float r2 = length(q - uPlayer.xz), wake = uWet * step(abs(vW.y - uPlayer.y), 2.) * step(r2, 1.9) * step(.4, r2) * step(abs(fract(r2 * .8 - t * .6) - .5), .07);
      // the dragon stirs the lake: rings and a glow from below
      float rd = length(q - uDragon.xz), stir = uDragon.w * lake;
      c = mix(c, shade(7., .99) * vec3(.8, 1.12, 1.05), stir * step(rd + (n - .5) * 3., 4.6) * .55);
      float churn = step(abs(fract(rd * .42 - t * .8 + n2 * .3) - .5), .05) * step(rd, 8.) * step(.42, vn(q * .9 + 20.)) * step(.25, stir) + step(rd + (n2 - .5) * 1.6, 2.2) * step(.55, stir);
      if (uRain > .01) { vec2 rq = q * .85, ri = floor(rq); float rh = hash(ri + 3.), rl = fract(t * .8 + rh), on = step(hash(ri + floor(t * .8 + rh) * 7.), uRain * .6); rings = max(rings, on * step(abs(length(fract(rq) - .5) - rl * .42), .03) * step(rl, .8)); }   // rain on the water
      float pale = clamp(lace + crest + rings + wake, 0., 1.); c = mix(c, shade(6. + lake, .99), pale); a = max(a, pale);
      foam = clamp(foam + splash + churn, 0., 1.); c = mix(c, ${v3('#f3fbef')}, foam); a = max(a, foam);
      if (lake > .5 && ${LAVA ? 'true' : 'false'}) { float crust = vn(q * 1.4 + vec2(t * .05, -t * .03)) * .6 + vn(q * 3.7 - t * .04) * .4, vein = abs(vn(q * .9 + t * .03) - .5); c = shade(7., clamp(.95 - crust * 1.05 + smoothstep(.09, .0, vein) * .5 + sin(t * .9 + q.x) * .03, .05, .99)); a = 1.; gl_FragColor = vec4(c, 1.); return; }   // lava
      if (d < -1.) { c = ${v3('#2a3040')}; a = 1.; }   // never shows through cracks in the rock
    }
    gl_FragColor = vec4(nightly(weather(c, vW), vW, 0.), a * mix(1., .13, uDive));
  }`,
  });

// While the view turns, every pixel lands on a new bit of ground each frame, and fine texture boils like TV static.
// So a turning frame is drawn with FINE x FINE samples in every pixel, and they are averaged here. Nothing is kept from the last frame: that left smears.
// calm: 0 = the middle sample alone, exactly the still picture. 1 = the average.
// For plain bright things such as flames: marks them as giving light.
export const alight = (m) => {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.;');
  };
  return m;
};
// Glow: whatever marked itself as giving light (see material) is shrunk to a quarter, blurred, and laid back over the picture by the pass below.
export function glowPass() {
  const make = (body, uniforms) => {
      const m = new THREE.ShaderMaterial({
          depthTest: false,
          depthWrite: false,
          uniforms,
          vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }',
          fragmentShader: body,
        }),
        s = new THREE.Scene();
      s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m));
      s.children[0].frustumCulled = false;
      return { s, u: uniforms };
    },
    small = () => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, type: THREE.HalfFloatType }),
    a = small(),
    b = small(),
    pick = make(
      `uniform sampler2D t; uniform ivec2 fine; void main(){ ivec2 p = ivec2(gl_FragCoord.xy) * 4 * fine; vec3 s = vec3(0.); for (int x = 0; x < 4; x++) for (int y = 0; y < 4; y++) { vec4 c = texelFetch(t, p + ivec2(x, y) * fine, 0); float g = 1. - c.a;${LAVA ? ' g = max(g, smoothstep(.45, .8, c.r - c.b) * step(.62, c.r) * .5);' : ''} s += c.rgb * g; } gl_FragColor = vec4(s / 16., 1.); }`,
      { t: { value: null }, fine: { value: [1, 1] } },
    ),
    blur = make(
      'uniform sampler2D t; uniform vec2 way; void main(){ vec3 s = vec3(0.); float n = 0.; for (int i = -9; i <= 9; i++) { float w = exp(-float(i * i) / 26.); s += texelFetch(t, clamp(ivec2(gl_FragCoord.xy + way * float(i)), ivec2(0), textureSize(t, 0) - 1), 0).rgb * w; n += w; } gl_FragColor = vec4(s / n, 1.); }',
      { t: { value: null }, way: { value: new THREE.Vector2() } },
    );
  return {
    size: (w, h) => [a, b].forEach((r) => r.setSize(Math.ceil(w / 4), Math.ceil(h / 4))),
    draw(renderer, cam, picture, fine) {
      pick.u.t.value = picture;
      pick.u.fine.value = fine;
      renderer.setRenderTarget(a);
      renderer.render(pick.s, cam);
      for (const [from, to, x, y] of [
        [a, b, 1, 0],
        [b, a, 0, 1],
        [a, b, 2, 0],
        [b, a, 0, 2],
      ]) {
        blur.u.t.value = from.texture;
        blur.u.way.value.set(x, y);
        renderer.setRenderTarget(to);
        renderer.render(blur.s, cam);
      }
      return a.texture;
    },
    a,
  };
}
export function calmPass() {
  const m = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tC: { value: null },
      tD: { value: null },
      size: { value: new THREE.Vector2() },
      range: { value: 1 },
      calm: { value: 0 },
      fine: { value: [1, 1] }, // samples across and down one pixel
      tG: { value: null },
      ppu: { value: 24 },
      fx: { value: 0 }, // the extra light and shade, on or off
      glow: { value: 0 },
    },
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D tC, tD, tG; uniform vec2 size; uniform float range, calm, ppu, fx, glow; uniform ivec2 fine;
    ivec2 mid(ivec2 p){ return clamp(p, ivec2(0), ivec2(size) - 1) * fine + fine / 2; }
    float D(ivec2 p){ return texelFetch(tD, mid(p), 0).r * range; }
    vec3 at(ivec2 p){ return vec3(vec2(p) / ppu, -D(p)); }
    // How shut in a spot is by what stands round it: darker where things meet. Always the same sixteen places, so it never crawls.
    float creases(ivec2 p){
      vec3 o = at(p), l = o - at(p - ivec2(1,0)), r = at(p + ivec2(1,0)) - o, b = o - at(p - ivec2(0,1)), t = at(p + ivec2(0,1)) - o;
      vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(b.z) < abs(t.z) ? b : t)); float shut = 0.;
      for (int i = 0; i < 16; i++) { float a = float(i) * 2.4, far = (.08 + .042 * float(i)) * ppu; vec3 v = at(p + ivec2(floor(vec2(cos(a), sin(a)) * far + .5))) - o; float d = length(v), up = dot(v, n) / max(d, .001); shut += step(.2, up) * up * max(0., 1. - d / 1.05); }
      return 1. - min(shut / 16. * 2.1, .42); }
    void main(){
      ivec2 p = ivec2(gl_FragCoord.xy); vec3 c = texelFetch(tC, mid(p), 0).rgb;
      if (calm > .01 && fine.x > 1) { vec3 all = vec3(0.); for (int x = 0; x < fine.x; x++) for (int y = 0; y < fine.y; y++) all += texelFetch(tC, p * fine + ivec2(x, y), 0).rgb; c = mix(c, all / float(fine.x * fine.y), calm); }
      float d = D(p), h = D(p + ivec2(1,0)) + D(p - ivec2(1,0)) - 2.*d, v = D(p + ivec2(0,1)) + D(p - ivec2(0,1)) - 2.*d, e = max(h, v);
      c = e > .7 ? c * mix(vec3(.46,.53,.64), vec3(.62,.68,.76), calm) : e > .13 && e < .55 ? c * (1.12 - .06 * calm) + .015 : c;
      if (fx > .5) {
        float shut = creases(p); c *= mix(vec3(shut), vec3(1.), vec3(0., .06, .14));
        // A bright edge on the side the light comes from. Leaves get less of it, or every blade would have one.
        float edge = max(step(.45, D(p + ivec2(0,1)) - d), .8 * step(.45, D(p - ivec2(1,0)) - d)), leafy = step(max(c.r, c.b * 1.1), c.g) * step(.05, c.g);
        c = mix(c, min(c * 1.3 + vec3(.24, .21, .15) * (.3 + dot(c, vec3(.5))), vec3(1.)), edge * mix(.8, .22, leafy) * (1. - calm * .5));
        vec3 g = .36 * (1. - exp(-texture2D(tG, gl_FragCoord.xy / size).rgb * glow)); c = 1. - (1. - min(c, vec3(1.))) * (1. - g);   // it levels off, so nothing is ever washed out
      }
      gl_FragColor = vec4(c, 1.);
    }`,
  });
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m));
  scene.children[0].frustumCulled = false;
  return { scene, uniforms: m.uniforms };
}

// Last pass: snap every pixel to the palette, then lay the hero on top.
// The dot pattern is counted from the world (off), not from the screen: tied to the screen it looked like TV static.
export const HERO = 128; // the hero is drawn in a square this many world pixels wide, feet at (HERO / 2, FEET). Each of those is split into fine x fine smaller ones
export const FEET = 38;
export function pixelPass() {
  const S = 28,
    lut = new Uint8Array(S * S * S * 4),
    pal = PALETTE.map((h) => col(h));
  for (let b = 0, i = 0; b < S; b++)
    for (let g = 0; g < S; g++)
      for (let r = 0; r < S; r++, i += 4) {
        let best = null,
          bd = 9;
        const R = r / (S - 1),
          G = g / (S - 1),
          B = b / (S - 1);
        for (const p of pal) {
          const dr = p.r - R,
            dg = p.g - G,
            db = p.b - B,
            l = dr * 0.3 + dg * 0.59 + db * 0.11,
            d = l * l * 1.6 + (dr - l) ** 2 + (db - l) ** 2 + (dg - l) ** 2; // hue matters more than brightness
          if (d < bd) {
            bd = d;
            best = p;
          }
        }
        lut.set([best.r * 255 + 0.5, best.g * 255 + 0.5, best.b * 255 + 0.5, 255], i);
      }
  const m = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tC: { value: null },
      tD: { value: null },
      tH: { value: null },
      lut: { value: tex(lut, S, S * S) },
      size: { value: new THREE.Vector2() },
      range: { value: 1 },
      view: { value: new THREE.Vector4() },
      off: { value: new THREE.Vector2() },
      hero: { value: new THREE.Vector4() },
      line: { value: new THREE.Vector3() },
      fine: { value: 1 },
      hurt: { value: 0 },
      calm: { value: 0 },
      grain: { value: [1, 1] },
      shade: { value: new THREE.Vector3(1, 1, 1) },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `#define LOOSE .35   // how far the palette is let go while turning
    uniform sampler2D tC, tD, tH, lut; uniform vec2 size, off; uniform float range, hurt, fine, calm; uniform ivec2 grain; uniform vec3 shade; uniform vec4 view, hero; uniform vec3 line; varying vec2 vUv;
    // hero: feet on screen (x, y), depth of the feet, 1 / (pixels per unit x cos pitch); line: water level above the feet in pixels, how far a pixel's height brings it nearer, 1 = shown
    float D(ivec2 p){ return texelFetch(tD, clamp(p, ivec2(0), ivec2(size) * grain - 1), 0).r * range; }
    vec3 snap(vec3 c){ ivec3 i = ivec3(clamp(c, 0., 1.) * ${S - 1}. + .5); return texelFetch(lut, ivec2(i.r, i.g + i.b * ${S}), 0).rgb; }
    vec4 H(ivec2 p){ return p.x < 0 || p.y < 0 || p.x >= ${HERO} * int(fine) || p.y >= ${HERO} * int(fine) ? vec4(0.) : texelFetch(tH, p, 0); }
    void main(){
      vec2 at = view.xy + vUv * view.zw; ivec2 p = ivec2(floor(at));
      vec3 c = texelFetch(tC, clamp(p, ivec2(0), ivec2(size) - 1), 0).rgb;
      float d = D(p * grain + grain / 2);
      vec2 k = vUv - .5; float far = dot(k, k); c *= 1. - far * .42;
      c = mix(vec3(dot(c, vec3(.3,.59,.11))), c, 1.1);
      ivec2 w = p + ivec2(off); float bayer = float((w.x & 1) * 2 + (w.y & 1) * 3 - (w.x & 1) * (w.y & 1) * 4) / 4. - .375;
      c = mix(snap(c + bayer * .016 * (1. - calm)), c, calm * float(LOOSE));
      ivec2 s = ivec2(floor((at - hero.xy) * fine + .01)) + ivec2(${HERO / 2}, ${FEET}) * int(fine), S = ivec2(${HERO} * int(fine)), rim = ivec2(fine > 1.5 ? 2 : 1, 0);
      if (line.z > .5 && s.x >= 0 && s.y >= 0 && s.x < S.x && s.y < S.y) {
        vec4 o = H(s); float up = float(s.y) / fine - ${FEET}.;
        float ring = o.a > .5 ? 0. : step(.5, max(max(max(H(s + rim.xy).a, H(s - rim.xy).a), max(H(s + rim.yx).a, H(s - rim.yx).a)), max(max(H(s + rim.xx / 2).a, H(s - rim.xx / 2).a), max(H(s + ivec2(rim.x, -rim.x) / 2).a, H(s - ivec2(rim.x, -rim.x) / 2).a))));
        if (o.a > .5 || ring > .5) {
          vec3 paint = ring > .5 ? vec3(.10,.08,.13) : o.rgb * shade;
          float mine = hero.z - max(0., up) * hero.w * line.y;
          if (up < line.x) paint = mix(c, paint, ring > .5 ? .12 : .34);          // under water
          if (d < mine - .75) paint = ring > .5 || d > mine - 2.2 ? c : mix(c, vec3(.95,.82,.52), .5);   // well behind something: a flat ghost
          c = paint;
        }
      }
      c = mix(c, c * vec3(1.05, .42, .4), hurt * smoothstep(.1, .5, far));
      gl_FragColor = vec4(c, 1.);
    }`,
  });
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m));
  scene.children[0].frustumCulled = false;
  return { scene, uniforms: m.uniforms };
}
