// Draws the sea and what is on it: a scene of its own, like the mine. The water bends away from the raft, so that islands rise over the horizon, peaks first.
import * as THREE from 'three';
import { U, COMMON } from './look.js';
import { farIsle, bankPlants, heights } from './farisle.js';
import { noise } from './world.js';
import { Shape, ball, tube, tones, M } from './life.js';
import { box } from './itemlook.js';
import { PORT, harbour } from './port.js';
import { boxes } from './portlook.js';

import { POINTS, WIDE, FAR_ISLES } from './seadata.js';
import { BEND, CHART, ISLETS, PITCH, boat, drawnAt, far as shapes, sea, swell } from './sea.js';

shapes.isles = FAR_ISLES; // for the chart

const TAU = Math.PI * 2,
  IDS = Object.keys(CHART),
  col = (h) => new THREE.Color(h);
const S = {
  ...U,
  uBoat: { value: new THREE.Vector4() },
  uAhead: { value: new THREE.Vector2(0, 1) },
  uWake: { value: Array.from({ length: 14 }, () => new THREE.Vector4(0, 0, 0, 0)) },
  uWind: { value: new THREE.Vector2(0, 1) },
  uChart: { value: IDS.map((k) => new THREE.Vector2(...CHART[k])) },
  uMap: { value: null },
  uShown: { value: 1 },
};
// What everything out here shares: the bend, the haze, and the light of the hour.
const HEAD = `${COMMON}
uniform vec4 uBoat; uniform vec2 uAhead, uWind;
vec3 skyLow(){ vec3 c = mix(vec3(.72, .89, .93), vec3(1., .72, .5), uWarm); return mix(c, vec3(.13, .19, .36), uNight); }
vec3 skyHigh(){ vec3 c = mix(vec3(.3, .62, .82), vec3(.42, .42, .68), uWarm); return mix(c, vec3(.03, .06, .16), uNight); }
vec3 hour(vec3 c, float own){ c = mix(c, c * vec3(1.1, .9, .8), uWarm * (1. - uNight)); float l = dot(c, vec3(.3, .59, .11)); vec3 dim = mix(vec3(l), c, .6) * vec3(.42, .54, .84) + vec3(.012, .026, .06); c = mix(c, dim, uNight * (1. - own)); return mix(c, vec3(l * 1.02), uRain * .35); }
vec3 hazy(vec3 c, float far){ return mix(c, skyLow(), clamp(smoothstep(110., 340., far) * .88 + uRain * smoothstep(30., 160., far) * .5, 0., .92)); }`;
// Only the first half of each shader may move things.
const BENT = `${HEAD}
vec4 seen(vec3 w){ float d = max(0., dot(w.xz - uBoat.xz, uAhead)), s = dot(w.xz - uBoat.xz, vec2(uAhead.y, -uAhead.x)); w.y -= (d * d + s * s * .35) * ${BEND}; vec4 p = projectionMatrix * viewMatrix * vec4(w, 1.); p.z *= .42; return p; }`;
// An island moves on to the pixel grid as one piece. It travels with the raft, so it would otherwise lie a different fraction of
// a pixel across the grid in every frame, and its sand, rocks and leaves would shimmer.
const ISLE = `${BENT.replace('vec4 seen(', 'vec4 bentAt(')}
vec4 seen(vec3 w){ vec4 p = bentAt(w); vec2 o = bentAt(modelMatrix[3].xyz).xy * uSize * .5; p.xy += (floor(o + .5) - o) / (uSize * .5); return p; }`;
const solid = (bent = BENT) =>
  new THREE.ShaderMaterial({
    uniforms: S,
    vertexShader: `${bent} attribute vec3 color; varying vec3 vC, vN; varying float vFar; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vC = color; vN = normalize(mat3(modelMatrix) * normal); vFar = distance(w.xz, uBoat.xz) / length(modelMatrix[0].xyz); gl_Position = seen(w.xyz); }`,
    fragmentShader: `${HEAD} varying vec3 vC, vN; varying float vFar; void main(){ vec3 n = normalize(vN); float l = clamp(.62 + dot(n, normalize(vec3(-.5, .75, .45))) * .5, 0., 1.3); l = floor(l * 7. + .5) / 7.; vec3 c = vC * mix(vec3(.62, .68, .84), vec3(1.08, 1.05, .98), l); gl_FragColor = vec4(hazy(hour(c, 0.), vFar), 1.); }`,
  });
const lampy = (bent) => {
  const m = solid(bent);
  m.fragmentShader = `${HEAD} varying vec3 vC, vN; varying float vFar; void main(){ gl_FragColor = vec4(hazy(vC, vFar * .6), .1); }`;
  return m;
};
// All six islands' heights side by side in one picture, for the shallows and the surf.
function chartMap() {
  const data = new Uint8Array(POINTS * POINTS * IDS.length * 4);
  IDS.forEach((id, k) => {
    const h = heights[id];
    for (let j = 0; j < POINTS; j++)
      for (let i = 0; i < POINTS; i++) data[(j * POINTS * IDS.length + k * POINTS + i) * 4] = h[j * POINTS + i];
  });
  const t = new THREE.DataTexture(data, POINTS * IDS.length, POINTS);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
function raft(hull) {
  const s = new Shape(),
    BARK = tones('#4a3024', '#7c5237', '#ac7c50', '#d8ac78'),
    PALE = tones('#8a6a48', '#c09a6c', '#ecd0a0'),
    COPPER = tones('#7a3a1c', '#c8703c', '#f4b078'),
    lit =
      (T, k = 0) =>
      (l, n) =>
        T(0.42 + k + n.y * 0.32 + n.z * 0.12);
  for (let k = 0; k < 7; k++) {
    const x = (k - 3) * 0.5,
      e = 0.12 * ((k * 5) % 3);
    s.add(
      tube(
        [
          [x, 0.2, -2.3 + e],
          [x, 0.2, 2.1 + (3 - Math.abs(k - 3)) * 0.28 - e],
        ],
        [0.27, 0.25],
        8,
      ),
      M(0, 0, 0),
      lit(BARK, ((k * 7) % 3) * 0.06),
    );
  }
  for (const z of [-1.5, 0.2, 1.7])
    s.add(
      tube(
        [
          [-1.75, 0.46, z],
          [1.75, 0.46, z],
        ],
        [0.1, 0.1],
        6,
      ),
      M(0, 0, 0),
      lit(PALE),
    );
  if (hull)
    for (const e of [-1, 1])
      for (const z of [-1.4, -0.2, 1]) s.add(box(0.1, 0.42, 1.05), M(e * 1.82, 0.2, z, 0, 0, e * 0.12), lit(COPPER, z * 0.06));
  s.add(
    tube(
      [
        [0, 0.4, 0.55],
        [0, 2.4, 0.5],
        [0, 5, 0.42],
      ],
      [0.14, 0.12, 0.07],
      7,
    ),
    M(0, 0, 0),
    lit(BARK),
  )
    .add(
      tube(
        [
          [-1.75, 4.35, 0.5],
          [0, 4.45, 0.5],
          [1.75, 4.35, 0.5],
        ],
        [0.07, 0.09, 0.07],
        6,
      ),
      M(0, 0, 0),
      lit(PALE),
    )
    .add(
      tube(
        [
          [-1.6, 1.3, 0.62],
          [1.6, 1.3, 0.62],
        ],
        [0.06, 0.06],
        6,
      ),
      M(0, 0, 0),
      lit(PALE),
    );
  s.add(box(0.7, 0.5, 0.6), M(-1.05, 0.72, 1.15, 0, 0.2), lit(PALE, -0.1)).add(
    tube(
      [
        [1.1, 0.46, 1.2],
        [1.1, 1, 1.2],
      ],
      [0.3, 0.3],
      9,
      0,
    ),
    M(0, 0, 0),
    lit(BARK, 0.1),
  );
  s.add(
    tube(
      [
        [0.55, 1.35, -1.7],
        [0.7, 0.2, -2.9],
      ],
      [0.055, 0.05],
      5,
    ),
    M(0, 0, 0),
    lit(PALE),
  ).add(box(0.1, 0.7, 0.42), M(0.74, -0.05, -3.05, -0.4), lit(PALE)); // the steering oar
  return s;
}
function sailCloth() {
  const W = 10,
    H = 8,
    g = new THREE.BufferGeometry(),
    pos = [],
    c = [],
    idx = [],
    CLOTH = tones('#d9caa4', '#fbf2d8', '#ffffff'),
    RED = col('#d8503c');
  for (let j = 0; j <= H; j++)
    for (let i = 0; i <= W; i++) {
      pos.push((i / W - 0.5) * 3.3, 4.35 - (j / H) * 3.05, 0.55);
      const q = j === 3 || j === 4 ? RED : CLOTH(0.5 + (i % 3) * 0.1);
      c.push(q.r, q.g, q.b);
      if (i < W && j < H) {
        const a = j * (W + 1) + i;
        idx.push(a, a + W + 1, a + 1, a + 1, a + W + 1, a + W + 2);
      }
    }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      pos.map((_, i) => (i % 3 === 2 ? -1 : i % 3 === 1 ? 0.4 : 0)),
      3,
    ),
  );
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setIndex(idx);
  return { g, W, H };
}
function whaleShape() {
  const s = new Shape(),
    B = tones('#2c3a54', '#566a8c', '#93a6bf', '#f2f4ee');
  s.add(ball(18, 12), M(0, 0, 0, 0, 0, 0, 2.1, 1.7, 6), (l, n) => B(n.y < -0.25 ? 0.95 : 0.25 + n.y * 0.25)).add(
    tube(
      [
        [0, 0, -5],
        [0, 0.3, -8],
        [0, 0.2, -9.4],
      ],
      [1.1, 0.5, 0.3],
      9,
    ),
    M(0, 0, 0),
    (l, n) => B(0.3 + n.y * 0.25),
  );
  for (const e of [-1, 1])
    s.add(ball(9, 5), M(e * 1.3, 0.25, -9.9, 0, e * 0.6, 0, 1.5, 0.16, 0.75), (l, n) => B(0.35 + n.y * 0.2))
      .add(ball(9, 5), M(e * 2.3, -0.6, 1.8, 0, e * 0.5, e * -0.5, 1.5, 0.16, 0.7), (l, n) => B(0.4 + n.y * 0.2))
      .add(ball(6, 5), M(e * 1.5, 0.35, 4.1, 0, 0, 0, 0.16), () => col('#f4f0e0'))
      .add(ball(5, 4), M(e * 1.62, 0.37, 4.15, 0, 0, 0, 0.09), () => col('#141820'));
  s.add(ball(7, 5), M(0, 1.6, -2.6, -0.5, 0, 0, 0.16, 0.6, 0.75), () => B(0.3)); // a small fin, and barnacles
  for (let k = 0; k < 22; k++) {
    const a = k * 2.4,
      z = 4.6 - ((k * 7) % 11) * 0.42,
      q = 0.35 + ((k * 5) % 7) * 0.14,
      r = Math.sqrt(Math.max(0, 1 - (z / 6) ** 2));
    s.add(ball(5, 4), M(Math.sin(a) * q * 2.1 * r, Math.cos(q * 1.2) * 1.7 * r, z, 0, 0, 0, 0.1 + (k % 3) * 0.05), () => B(0.85));
  }
  return s;
}
function dolphinShape() {
  const s = new Shape(),
    B = tones('#2f5a74', '#5c94ac', '#a8d0d8', '#f0fcfa');
  s.add(ball(12, 9), M(0, 0, 0, 0, 0, 0, 0.42, 0.4, 1.35), (l, n) => B(n.y < -0.2 ? 0.95 : 0.3 + n.y * 0.3))
    .add(
      tube(
        [
          [0, 0, 1.2],
          [0, -0.05, 1.7],
        ],
        [0.16, 0.08],
        6,
      ),
      M(0, 0, 0),
      (l, n) => B(0.45 + n.y * 0.2),
    )
    .add(ball(6, 4), M(0, 0.5, -0.15, -0.6, 0, 0, 0.06, 0.32, 0.22), () => B(0.25))
    .add(ball(7, 4), M(0, 0.02, -1.5, 0, 0, 0, 0.55, 0.06, 0.24), () => B(0.3));
  return s;
}
export function buildSea() {
  const scene = new THREE.Scene(),
    mat = solid(),
    lamps = lampy(),
    put = (s, m = mat) => {
      const o = new THREE.Mesh(s.geometry ? s.geometry() : s, m);
      o.frustumCulled = false;
      scene.add(o);
      return o;
    };
  S.uMap.value = chartMap();
  mat.side = lamps.side = THREE.DoubleSide;
  // The sky: a gradient that starts at the horizon, with clouds, stars, a sun and a moon.
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: { ...S, uLine: { value: 0 }, uTurn: { value: 0 } },
      depthWrite: false,
      depthTest: false,
      vertexShader: 'varying vec2 vQ; void main(){ vQ = position.xy; gl_Position = vec4(position.xy, .9999, 1.); }',
      fragmentShader: `${HEAD} uniform float uLine, uTurn; varying vec2 vQ; void main(){ vec2 px = floor(vQ * uSize * .5), q = vec2(px.x / uSize.y * 2. + uTurn * 1.9, (px.y / uSize.y * 2. - uLine)); float up = clamp(q.y * 2.4, 0., 1.);
        vec3 c = mix(skyLow(), skyHigh(), floor(up * 9. + (hash(px) - .5) * .5) / 9.);
        float n = vn(q * vec2(2.3, 9.) + vec2(uTime * .01, 0.)) * .65 + vn(q * vec2(6., 20.) + 9.) * .35, cl = step(.56, n) * smoothstep(.0, .06, q.y), lit = step(.63, n);
        c = mix(c, mix(mix(vec3(.84, .92, .95), vec3(1.), lit), mix(vec3(.9, .55, .5), vec3(1., .84, .66), lit), uWarm) * mix(1., .28, uNight) + vec3(0., .02, .07) * uNight, cl * mix(.85, .35, uNight)); c = mix(c, vec3(dot(c, vec3(.33))) * .82, uRain * .6);
        vec2 st = floor(q * 95.); c += step(.9965, hash(st + 3.)) * uNight * (.5 + .5 * sin(uTime * 1.3 + hash(st) * 40.)) * (1. - cl) * vec3(.9, .95, 1.);
        vec2 s = vec2(mod(q.x + 3., 11.94) - 5.97, q.y - mix(.34, .09, uWarm)); float r = length(s); c = mix(c, vec3(1., .95, .75), step(r, .085) * (1. - uNight)); c += vec3(.35, .28, .14) * smoothstep(.34, .08, r) * (1. - uNight) * .6;
        vec2 m = vec2(mod(q.x, 11.94) - 5.97, q.y - .3); c = mix(c, vec3(.93, .95, .86), step(length(m), .075) * step(.06, length(m - vec2(.035, .02))) * uNight);
        gl_FragColor = vec4(c, 1.); }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);
  // The water.
  const g = new THREE.PlaneGeometry(420, 420, 140, 140);
  g.rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: S,
      vertexShader: `${BENT} varying vec3 vP; varying float vFar; void main(){ vec3 w = (modelMatrix * vec4(position, 1.)).xyz; vP = w; vFar = distance(w.xz, uBoat.xz); w.y += (sin(w.x * .11 + uTime * 1.1) * .13 + sin(w.z * .09 - uTime * .8 + w.x * .03) * .11); gl_Position = seen(w); }`,
      fragmentShader: `${HEAD} uniform vec2 uChart[${IDS.length}]; uniform sampler2D uMap; uniform vec4 uWake[14]; varying vec3 vP; varying float vFar;
      void main(){ vec2 q = floor(vP.xz * 7.) / 7., big = floor(vP.xz * 3.) / 3.; float h = -6.;
        for (int i = 0; i < ${IDS.length}; i++) { vec2 o = (vP.xz - uChart[i]) / ${WIDE}. + .5; if (o.x > 0. && o.x < 1. && o.y > 0. && o.y < 1.) h = texture2D(uMap, vec2((float(i) + clamp(o.x, .008, .992)) / ${IDS.length}., o.y)).r * 255. / 7. - 6.; }
        float n = vn(q * .35 + vec2(uTime * .1, -uTime * .07)), n2 = vn(q * 1.1 - uTime * .12), slow = vn(big * .045 + uTime * .02);
        vec3 deep = mix(vec3(.05, .27, .42), vec3(.075, .36, .52), step(.5, slow * .6 + n * .4)), c = deep;
        float d = h + (n - .5) * .7; c = mix(c, vec3(.09, .5, .6), step(-4.4, d)); c = mix(c, vec3(.16, .64, .67), step(-2.6, d)); c = mix(c, vec3(.36, .8, .74), step(-1.15, d)); c = mix(c, vec3(.62, .92, .82), step(-.42, d));
        // Long swells that roll with the wind, and a net of light on top
        vec2 wd = normalize(uWind); float roll = dot(q, wd) * .16 - uTime * .55 + (vn(q * .09) - .5) * 5., crest = step(fract(roll), .055) * step(.5, vn(q * vec2(.16) + floor(roll) * 5.));
        float web = step(abs(vn(q * .5 + vec2(uTime * .16, uTime * .1)) - vn(q * .5 + vec2(-uTime * .1, uTime * .14) + 31.)), .022) * smoothstep(80., 25., vFar);
        c = mix(c, c * 1.22 + .05, web * .6); c = mix(c, vec3(.9, .98, .97), crest * smoothstep(95., 35., vFar) * .8);
        float surf = step(abs(h + .18 - sin(uTime * .8 + n * 5.) * .16), .13 + n2 * .1); c = mix(c, vec3(.96, 1., .98), surf);
        // The wake: two spreading lines of foam, and churned water between them
        float foam = 0.; for (int i = 0; i < 14; i++) { vec4 w = uWake[i]; if (w.w <= 0.) continue; float r = distance(q, w.xy), wide = .8 + w.z * 1.15; foam = max(foam, w.w * (step(abs(r - wide), .32) * step(.35, n2) + step(r, wide * .7) * step(.66, n2 * .7 + n * .3 + (1. - w.z * .16) * .12))); }
        vec3 white = mix(vec3(.93, 1., .98), vec3(.45, .95, .95), uNight); c = hour(c, 0.); c = mix(c, white, clamp(foam, 0., 1.) * .9);
        vec2 rq = q * .8, ri = floor(rq); float rh = hash(ri + 3.), rl = fract(uTime * .8 + rh); if (uRain > .01) c = mix(c, vec3(.8, .92, .95), step(hash(ri + floor(uTime * .8 + rh) * 7.), uRain * .6) * step(abs(length(fract(rq) - .5) - rl * .42), .05) * step(rl, .8) * smoothstep(60., 20., vFar));
        // Sun or moon on the water, straight ahead
        c += mix(vec3(.28, .22, .12) * (.4 + uWarm), vec3(.16, .2, .26), uNight) * step(.86, vn(q * vec2(1.4) + uTime * .6)) * smoothstep(40., 200., vFar) * .5;
        gl_FragColor = vec4(hazy(c, vFar), 1. - clamp(foam, 0., 1.) * uNight * .35); }`,
    }),
  );
  water.frustumCulled = false;
  scene.add(water);
  // The islands, each put together the first time it comes near enough to matter: see hurry().
  const isles = IDS.map((id) => ({ id, root: null })),
    both = (m) => ((m.side = THREE.DoubleSide), m),
    kit = { shared: S, head: HEAD, bent: BENT },
    islesKit = { shared: S, head: HEAD, bent: ISLE, solid: both(solid(ISLE)), lamps: both(lampy(ISLE)) },
    raise = (q) => {
      Object.assign(q, farIsle(q.id, islesKit));
      scene.add(q.root);
    },
    far = (q) => Math.hypot(CHART[q.id][0] - boat.x, CHART[q.id][1] - boat.z);
  // Sandbanks
  const SAND = tones('#c49b65', '#e8cc98', '#fbeccc'),
    banks = new Shape(),
    chests = [];
  for (const q of ISLETS) {
    const rot = q.turn;
    banks.add(ball(40, 16), M(q.x, -0.5, q.z, 0, rot, 0, 5.6, 1.35, 4.4), (l, n, p) =>
      SAND(0.35 + n.y * 0.45 + (noise(p.x * 1.1, p.z * 1.1) - 0.5) * 0.35),
    );
    for (let k = 0; k < 3; k++)
      banks.add(
        ball(10, 7),
        M(
          q.x + Math.cos(rot + 4.4 + k * 0.5) * (2.4 + k * 0.7),
          0.45,
          q.z + Math.sin(rot + 4.4 + k * 0.5) * 2,
          0,
          k,
          0,
          1 - k * 0.28,
          0.8 - k * 0.22,
          0.9 - k * 0.25,
        ),
        (l, n, p) => tones('#5f6470', '#9a988b', '#d6ccac')(0.4 + n.y * 0.4 + (noise(p.x * 2.6, p.z * 2.6) - 0.5) * 0.3),
      );
    const c = new Shape();
    c.add(box(1.1, 0.7, 0.8), M(0, 0.35, 0), (l, n) => tones('#4a2c1c', '#8a5a34', '#c8945c')(0.45 + n.y * 0.3))
      .add(box(1.16, 0.12, 0.86), M(0, 0.72, 0), () => col('#e0a83c'))
      .add(box(0.2, 0.24, 0.1), M(0, 0.55, 0.42), () => col('#ffd860'));
    const o = put(c);
    o.position.set(q.x + 0.4, 0.8, q.z + 0.6);
    o.rotation.y = rot;
    chests.push({ q, o });
  }
  put(banks);
  // The floating port, from the same boxes as when he walks on it.
  const quay = new Shape();
  for (const [x, y, z, w, h, d, c] of boxes()) quay.add(box(w, h, d), M(x, y, z), (l, n) => col(c).multiplyScalar(0.8 + n.y * 0.2));
  const port = put(quay);
  port.visible = harbour.open;
  const onBank = (q, x, z) => {
    const c = Math.cos(q.turn),
      s = Math.sin(q.turn),
      u = ((x - q.x) * c - (z - q.z) * s) / 5.6,
      v = ((x - q.x) * s + (z - q.z) * c) / 4.4;
    return -0.5 + 1.35 * Math.sqrt(Math.max(0, 1 - u * u - v * v));
  };
  scene.add(bankPlants(ISLETS, onBank, kit));
  // The raft
  const craft = new THREE.Group(),
    hulls = [false, true].map((h) => {
      const m = new THREE.Mesh(raft(h).geometry(), mat);
      m.frustumCulled = false;
      craft.add(m);
      return m;
    }),
    cloth = sailCloth(),
    sheet = new THREE.Mesh(cloth.g, mat),
    lamp = new THREE.Mesh(new Shape().add(ball(8, 6), M(0, 3.1, 0.42, 0, 0, 0, 0.17, 0.22, 0.17), () => col('#ffe08c')).geometry(), lamps),
    flag = new THREE.Mesh(new Shape().add(box(0.03, 0.26, 1.1), M(0, 0, 0.55), () => col('#e85a3c')).geometry(), mat);
  sheet.frustumCulled = lamp.frustumCulled = flag.frustumCulled = false;
  flag.position.set(0, 4.95, 0.42);
  craft.add(sheet, lamp, flag);
  scene.add(craft);
  const floats = Array.from({ length: 16 }, (_, k) => {
      const s = new Shape(),
        W = tones('#5a3a28', '#a87848', '#e0b880');
      if (k % 2)
        s.add(
          tube(
            [
              [-0.6, 0, 0],
              [0, 0, 0],
              [0.6, 0, 0],
            ],
            [0.42, 0.52, 0.42],
            10,
            0,
          ),
          M(0, 0.12, 0),
          (l, n) => (Math.abs(Math.abs(l.x) - 0.34) < 0.1 ? col('#6a6c74') : W(0.4 + n.y * 0.35)),
        );
      else {
        s.add(box(1.1, 0.9, 1.1), M(0, 0.2, 0, 0.15, 0, 0.1), (l, n) => W(0.45 + n.y * 0.3));
        for (const e of [-1, 1]) s.add(box(1.18, 0.14, 0.14), M(0, 0.2 + e * 0.36, 0.52, 0.15, 0, 0.1), (l, n) => W(0.8 + n.y * 0.2));
      }
      const o = put(s);
      o.visible = false;
      return { o, kind: k % 2 ? 'barrel' : 'crate' };
    }),
    whale = put(whaleShape()),
    pod = [0, 1, 2].map(() => put(dolphinShape()));
  let since = 0,
    puff = 0;
  return {
    scene,
    // Builds the islands nearest the raft, so that nothing has to wait for them later.
    ready(n = 1) {
      for (const q of isles
        .filter((o) => !o.root)
        .sort((a, b) => far(a) - far(b))
        .slice(0, n))
        raise(q);
    },
    // ahead: the way the camera looks. line: where the horizon is on the screen, -1 to 1.
    update(dt, time, p, yaw, ppu, high, bits) {
      const y = swell(boat.x, boat.z, sea.time);
      S.uBoat.value.set(boat.x, y, boat.z, boat.v);
      S.uAhead.value.set(-Math.sin(yaw), -Math.cos(yaw));
      S.uWind.value.set(Math.sin(sea.wind), Math.cos(sea.wind));
      sky.material.uniforms.uTurn.value = -yaw;
      // Where the bent water stops, seen along the slope of the camera.
      const [across, down] = [U.uSize.value.x / 2 / ppu, U.uSize.value.y / 2 / ppu],
        reach = Math.tan(PITCH) / (2 * BEND);
      sky.material.uniforms.uLine.value = ((reach * Math.sin(PITCH)) / 2 - high) / down;
      water.position.set(Math.round(boat.x / 3) * 3 - Math.sin(yaw) * 120, 0, Math.round(boat.z / 3) * 3 - Math.cos(yaw) * 120);
      water.rotation.y = yaw;
      for (const q of isles) {
        const d = far(q);
        if (!q.root) {
          if (d < 330) raise(q);
          else continue;
        }
        // Beyond the bend an island is drawn nearer and smaller, so that its peaks always stand on the horizon, faint at first.
        const k = drawnAt(d) / d;
        q.root.position.set(boat.x + (CHART[q.id][0] - boat.x) * k, 0, boat.z + (CHART[q.id][1] - boat.z) * k);
        q.root.scale.setScalar(k);
        // Only what the picture can show: not off to the side, and not below its lower edge, even at its highest and nearest.
        const x = q.root.position.x - boat.x,
          z = q.root.position.z - boat.z,
          side = Math.abs(x * Math.cos(yaw) - z * Math.sin(yaw)) - q.wide * k,
          near = -x * Math.sin(yaw) - z * Math.cos(yaw) + q.wide * k;
        q.root.visible = side < across && near * Math.sin(PITCH) + q.tall * k * Math.cos(PITCH) > high - down;
      }
      {
        // Far off, drawn nearer and smaller like the islands, so that it stands on the horizon.
        const d = Math.hypot(PORT.x - boat.x, PORT.z - boat.z) || 1,
          k = d < 95 ? 1 : (95 + (1 - 95 / d) * 20) / d;
        port.position.set(boat.x + (PORT.x - boat.x) * k, 0, boat.z + (PORT.z - boat.z) * k);
        port.scale.setScalar(k);
      }
      for (const { q, o } of chests) o.visible = !p.secrets?.includes(q.id) && Math.hypot(q.x - boat.x, q.z - boat.z) < 150; // further off they are under the horizon
      craft.position.set(boat.x, y, boat.z);
      craft.rotation.set(
        Math.sin(time * 0.9) * 0.025 - Math.min(0.05, boat.v * 0.004),
        boat.face,
        boat.lean * 0.13 + Math.sin(time * 0.7) * 0.03,
        'YXZ',
      );
      hulls[0].visible = p.boat < 2;
      hulls[1].visible = p.boat >= 2;
      flag.rotation.y = sea.wind - boat.face + Math.sin(time * 5) * 0.14;
      const a = cloth.g.attributes.position,
        full = 0.25 + boat.sail * 0.75;
      for (let j = 0; j <= cloth.H; j++)
        for (let i = 0; i <= cloth.W; i++) {
          const u = i / cloth.W,
            v = j / cloth.H,
            k = j * (cloth.W + 1) + i;
          a.setY(k, 4.35 - v * 3.05 * (0.4 + 0.6 * full));
          a.setZ(k, 0.55 + Math.sin(u * Math.PI) * Math.sin(v * 2.7) * 0.95 * full + Math.sin(time * 3 + u * 5 - v * 4) * 0.05);
        }
      a.needsUpdate = true;
      // Wake
      if ((since -= dt * Math.max(0, boat.v)) < 0) {
        since = 2.3;
        sea.wake.unshift({
          x: boat.x - Math.sin(boat.face) * 2.6,
          z: boat.z - Math.cos(boat.face) * 2.6,
          age: 0,
          k: Math.min(1, boat.v / 7),
        });
        sea.wake.length = Math.min(sea.wake.length, 14);
      }
      S.uWake.value.forEach((w, i) => {
        const o = sea.wake[i];
        if (!o) return w.set(0, 0, 0, 0);
        o.age += dt;
        w.set(o.x, o.z, o.age * 1.1, o.k * Math.max(0, 1 - o.age / 3.4));
      });
      const drops = (x, z, n, up, h = 0.3) => {
        for (let k = 0; k < n; k++)
          bits.add(x + (Math.random() - 0.5), h, z + (Math.random() - 0.5), {
            hues: ['#f3fffb', '#b9ecea', '#7ed0c8'],
            out: 1.4,
            up,
            pull: 9,
            life: 0.7,
            size: 3,
          });
      };
      if (boat.v > 6 && Math.random() < dt * boat.v)
        for (const e of [-1, 1])
          drops(
            boat.x + Math.sin(boat.face) * 2.6 + Math.cos(boat.face) * e,
            boat.z + Math.cos(boat.face) * 2.6 - Math.sin(boat.face) * e,
            1,
            2.2,
            y + 0.3,
          );
      floats.forEach((f) => (f.o.visible = false));
      for (const c of sea.crates) {
        const f = floats.find((q) => !q.o.visible && q.kind === c.kind);
        if (!f) continue;
        f.o.visible = true;
        f.o.position.set(c.x, swell(c.x, c.z, sea.time) - 0.05, c.z);
        f.o.rotation.set(Math.sin(time + c.turn) * 0.2, c.turn + time * 0.1, Math.cos(time * 0.8 + c.turn) * 0.18);
      }
      const w = sea.whale;
      whale.visible = !!w;
      if (w) {
        // Up, a long roll along the top, a tail, and down.
        const rise = Math.sin(Math.min(1, w.t / 19) * Math.PI),
          roll = Math.sin(w.t * 0.75);
        whale.position.set(w.x, -2.6 + rise * 3.1 + roll * 0.7, w.z);
        whale.rotation.set(-Math.cos(w.t * 0.75) * 0.16 * rise + (w.t > 16 ? (w.t - 16) * 0.16 : 0), w.face, 0, 'YXZ');
        // White water along its sides, where the sea closes over it
        if (rise > 0.35 && Math.random() < dt * 40) {
          const q = (Math.random() - 0.5) * 9,
            e = Math.random() < 0.5 ? 1 : -1;
          drops(
            w.x + Math.sin(w.face) * q + Math.cos(w.face) * e * 1.9,
            w.z + Math.cos(w.face) * q - Math.sin(w.face) * e * 1.9,
            1,
            1.4,
            0.2,
          );
        }
        if (rise > 0.5 && roll > 0.6 && (puff -= dt) < 0) {
          puff = 0.05;
          drops(w.x + Math.sin(w.face) * 3, w.z + Math.cos(w.face) * 3, 3, 9, 1.6);
        }
      }
      pod.forEach((o, i) => {
        o.visible = sea.pod > 0;
        if (!o.visible) return;
        const t = (time * 0.62 + i * 0.37) % 1,
          side = [-5, 5.5, -7.5][i],
          up = Math.sin(t * TAU),
          x = boat.x + Math.cos(boat.face) * side + Math.sin(boat.face) * (2 - i * 2),
          z = boat.z - Math.sin(boat.face) * side + Math.cos(boat.face) * (2 - i * 2),
          ends = Math.min(1, sea.pod, 13 - sea.pod);
        o.position.set(x, up * 1.7 * ends - 0.9, z);
        o.rotation.set(-Math.cos(t * TAU) * 0.8, boat.face, 0, 'YXZ');
        if (Math.abs(o.position.y) < 0.15) drops(x, z, 2, 3);
      });
    },
  };
}
