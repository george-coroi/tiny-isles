// An island as it looks from the raft: the same trees, ground patterns and houses as ashore, put together from the baked copies in seadata.js.
import * as THREE from 'three';
import { SLABS, ROCK, bytes, tex, groundOf, leavesOf } from './look.js';
import { Shape, ball, tube, tones, M } from './life.js';
import { Cards, Mesh, FROND, TRUNK, painter } from './plants.js';
import { sheet } from './sprites.js';
import { house } from './villagelook.js';
import { box } from './itemlook.js';
import { rng, noise } from './world.js';
import { POINTS, WIDE, FAR_ISLES } from './seadata.js';

const TAU = Math.PI * 2,
  ALL = Infinity, // one piece for a whole island: out here an island is drawn whole or not at all
  open = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
  col = (h) => new THREE.Color(h);
export const heights = Object.fromEntries(Object.entries(FAR_ISLES).map(([k, d]) => [k, open(d.high)]));
const HIGH = 1.12; // a little taller than life, as everything is seen from low down
// Each tree, bush or clump of grass is moved on to the pixel grid as one piece, by the spot it grows from. Left to themselves
// its leaves would each cross from one pixel to the next at a moment of their own, and the whole island would shimmer.
const ROOTED = `attribute vec3 root; vec2 pixels(vec4 p){ return p.xy * uSize * .5; }
vec2 rootAt(){ return pixels(seen((modelMatrix * vec4(root, 1.)).xyz)); }`;
// Calls draw(), and notes that everything it added grows from (x, y, z).
function rooted(groups, x, y, z, draw) {
  draw();
  for (const g of groups)
    for (const c of g.c.m.values()) {
      const roots = (c.roots ||= []),
        n = c.position ? c.position.length / 3 : c.length / 18;
      while (roots.length < n * 3) roots.push(x, y, z);
    }
}
function planted(g, mat) {
  const built = g.build(mat);
  [...g.c.m.values()].forEach((c, k) => {
    const A = c.position ? THREE.BufferAttribute : THREE.InstancedBufferAttribute;
    built.children[k].geometry.setAttribute('root', new A(new Float32Array(c.roots), 3));
  });
  return built;
}
// The bent-sea versions of the leaf, frond and bark materials.
function leafMats(id, { shared, head, bent }) {
  const uFarLeaves = { value: tex(bytes(Object.values(leavesOf(id)).flat()), 8, Object.keys(leavesOf(id)).length) },
    leafy = { ...shared, uFarLeaves, uArt: { value: sheet } },
    LEAF = `${head} uniform sampler2D uArt, uFarLeaves; varying vec4 vTint; varying vec2 vArt; varying float vFar; void main(){ vec4 art = texture2D(uArt, vArt); if (art.a < .5) discard; vec3 c = texelFetch(uFarLeaves, ivec2(int(clamp(floor(art.r * 7. + vTint.z + .5), 0., 7.)), int((art.g > .5 ? vTint.y : vTint.x) + .5)), 0).rgb; gl_FragColor = vec4(hazy(hour(c, 0.), vFar), 1.); }`,
    cardMat = new THREE.ShaderMaterial({
      uniforms: leafy,
      side: THREE.DoubleSide,
      // Flat pictures that face the camera, a whole number of pixels wide and high.
      vertexShader: `${bent} ${ROOTED} attribute vec3 spot, lean; attribute vec4 size, where, tint; varying vec4 vTint; varying vec2 vArt; varying float vFar; void main(){ vec4 w = modelMatrix * vec4(spot, 1.); float k = length(modelMatrix[0].xyz); vFar = distance(w.xz, uBoat.xz) / k; vec4 p = seen(w.xyz); vec2 from = rootAt(); p.xy = (floor(from + .5) + floor(pixels(p) - from + .5)) / (uSize * .5);
        float move = floor(sin(uTime * .8 + lean.x) * min(size.w, 1.) * .7 + .5); vec2 wh = floor(size.xy * k * uPpu + .5), off = floor(position.xy * wh - vec2(0., floor(size.z * wh.y + .5)) + .5); off.x += move * step(.5, position.y + step(size.w, 1.5)); p.xy += off / (uSize * .5); p.z -= lean.z * .002; vTint = tint; vArt = mix(where.xy, where.zw, vec2(position.x + .5, 1. - position.y)); gl_Position = p; }`,
      fragmentShader: LEAF,
    }),
    frondMat = new THREE.ShaderMaterial({
      uniforms: leafy,
      side: THREE.DoubleSide,
      vertexShader: `${bent} ${ROOTED} attribute vec2 arts; attribute vec4 tint; varying vec4 vTint; varying vec2 vArt; varying float vFar; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vFar = distance(w.xz, uBoat.xz) / length(modelMatrix[0].xyz); vTint = tint; vArt = arts; vec4 p = seen(w.xyz); vec2 from = rootAt(); p.xy += (floor(from + .5) - from) / (uSize * .5); gl_Position = p; }`,
      fragmentShader: LEAF,
    }),
    woodMat = new THREE.ShaderMaterial({
      uniforms: shared,
      vertexShader: `${bent} ${ROOTED} attribute vec3 color; attribute vec2 bark; varying vec3 vC; varying vec2 vB; varying float vFar; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vFar = distance(w.xz, uBoat.xz) / length(modelMatrix[0].xyz); vC = color; vB = bark; vec4 p = seen(w.xyz); vec2 from = rootAt(); p.xy += (floor(from + .5) - from) / (uSize * .5); gl_Position = p; }`,
      fragmentShader: `${head} varying vec3 vC; varying vec2 vB; varying float vFar; void main(){ vec3 c = vC * mix(1., .78, step(.5, vB.x) * step(.72, fract(vB.y * 2.6))); gl_FragColor = vec4(hazy(hour(c, 0.), vFar), 1.); }`,
    });
  return { cardMat, frondMat, woodMat };
}
// Puts the plants in, without what only the shaders ashore read.
function plant(root, ...sets) {
  for (const set of sets) {
    for (const m of set.children) for (const k of ['normal', 'rock']) m.geometry.deleteAttribute(k);
    root.add(set);
  }
}
// The palms, rocks and grass of the sandbanks. top: height of the sand there.
export function bankPlants(banks, top, kit) {
  const { cardMat, frondMat, woodMat } = leafMats('ring', kit),
    root = new THREE.Group(),
    r = rng(77),
    crown = new Cards(ALL),
    low = new Cards(ALL),
    frond = new Mesh(FROND, ALL),
    wood = new Mesh(TRUNK, ALL),
    { draw } = painter({ crown, low, frond, wood, r, ground: () => 0.6 });
  for (const q of banks) {
    for (let k = 0; k < 2; k++) {
      const a = q.turn + k * 2.2,
        x = q.x + Math.cos(a) * 2,
        z = q.z + Math.sin(a) * 1.6;
      const y = top(q, x, z) - 0.1;
      rooted([crown, low, frond, wood], x, y, z, () => draw.palm({ x, z, y, h: 5 + k * 1.1, s: 0.9, lean: a, bend: 1.6 }, 0, r() * TAU));
    }
    for (let k = 0; k < 26; k++) {
      const a = r() * TAU,
        d = 0.6 + r() * 2.2,
        x = q.x + Math.cos(a) * d,
        z = q.z + Math.sin(a) * d * 0.8;
      if (Math.hypot(x - q.x - 0.4, z - q.z - 0.6) < 1.3) continue; // the chest
      const y = top(q, x, z) - 0.05;
      rooted([low], x, y, z, () =>
        low.add('tuft', r, x, y, z, { sway: 2, row: 'grass', tone: 0.2 + r(), phase: x, scale: 0.8 + r() * 0.4 }),
      );
    }
  }
  plant(root, planted(crown, cardMat), planted(low, cardMat), planted(frond, frondMat), planted(wood, woodMat));
  root.traverse((o) => (o.frustumCulled = false));
  return root;
}
// shared: the uniforms of the sea. head, bent: what sealook.js puts in front of every shader.
export function farIsle(id, { shared, head, bent, solid, lamps }) {
  const D = FAR_ISLES[id],
    high = heights[id],
    kind = open(D.kind),
    light = open(D.light),
    root = new THREE.Group(),
    r = rng(id.length * 31 + 7),
    step = WIDE / (POINTS - 1),
    lift = (y) => y * HIGH,
    spotAt = (x, z) => [Math.round((x + WIDE / 2) / step), Math.round((z + WIDE / 2) / step)],
    at = (i, j) => lift(high[Math.min(POINTS - 1, Math.max(0, j)) * POINTS + Math.min(POINTS - 1, Math.max(0, i))] / 7 - 6),
    ground = (x, z) => at(...spotAt(x, z)),
    kindAt = (x, z) => {
      const [i, j] = spotAt(x, z);
      return i < 0 || j < 0 || i >= POINTS || j >= POINTS ? 0 : kind[j * POINTS + i];
    },
    litAt = (x, z) => {
      const [i, j] = spotAt(x, z);
      return (light[Math.min(POINTS - 1, Math.max(0, j)) * POINTS + Math.min(POINTS - 1, Math.max(0, i))] || 0) / 255;
    };
  // ---- The land ----
  const pos = [],
    nor = [],
    idx = [],
    n = new THREE.Vector3();
  let wide = 0,
    tall = 0;
  for (let j = 0; j < POINTS; j++)
    for (let i = 0; i < POINTS; i++) {
      pos.push(i * step - WIDE / 2, at(i, j), j * step - WIDE / 2);
      n.set(at(i - 1, j) - at(i + 1, j), step * 2, at(i, j - 1) - at(i, j + 1)).normalize();
      nor.push(n.x, n.y, n.z);
      if (i < POINTS - 1 && j < POINTS - 1 && Math.max(at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)) > -0.3) {
        wide = Math.max(wide, Math.hypot(i * step - WIDE / 2, j * step - WIDE / 2));
        tall = Math.max(tall, at(i, j));
        const a = j * POINTS + i;
        idx.push(a, a + POINTS, a + 1, a + 1, a + POINTS, a + POINTS + 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  const G = groundOf(id),
    ramp = tex(
      bytes(
        ['sand', 'grass', 'jungle', 'path', 'rock', 'lake']
          .flatMap((k) => G[k])
          .concat(
            ['#5a160e', '#8f2712', '#cf4a1a', '#ff7f2a', '#ffb94a', '#fff0a4'],
            ['#4f8bb2', '#6fa8c8', '#a4d2e2', '#c2e4ee', '#d6f0f6', '#f2f8fb'],
          ),
      ),
      6,
      8,
    ),
    map = new Uint8Array(POINTS * POINTS * 4);
  for (let k = 0; k < POINTS * POINTS; k++) map.set([kind[k], light[k], 0, 255], k * 4);
  const what = tex(map, POINTS, POINTS),
    cold = id === 'pine' ? 1 : 0;
  const GROUND_ = new THREE.ShaderMaterial({
    uniforms: { ...shared, uRamp: { value: ramp }, uWhat: { value: what } },
    vertexShader: `${bent} varying vec3 vL, vN; varying float vFar; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vL = position; vN = normal; vFar = distance(w.xz, uBoat.xz) / length(modelMatrix[0].xyz); gl_Position = seen(w.xyz); }`,
    fragmentShader: `${head} ${SLABS.replace(/`$/, '')} uniform sampler2D uRamp, uWhat; varying vec3 vL, vN; varying float vFar;
      vec3 shadeOf(float row, float t){ return texelFetch(uRamp, ivec2(int(clamp(t, 0., .999) * 6.), int(row + .5)), 0).rgb; }
      vec4 whatAt(vec2 p){ return texelFetch(uWhat, clamp(ivec2((p / ${WIDE}. + .5) * ${POINTS - 1}. + .5), ivec2(0), ivec2(${POINTS - 1})), 0); }
      void main(){ vec3 vW = vL, N = normalize(vN); vec2 q = floor(vL.xz * 12.) / 12.; float fine = hash(q * 12.), big = vn(q * .2 + 3.), mid = vn(q * 1.05), small = vn(q * 3.1 + 20.);
        vec2 j = vec2(vn(q * 2.3 + 9.), vn(q * 2.3 + 51.)) - .5 + (vec2(fine, hash(q * 12. + 7.)) - .5) * .4; float row = floor(whatAt(vL.xz + j * 1.5).r * 255. + .5);
        float t = big * .46 + mid * .34 + small * ${cold ? '.1' : '.2'} + (fine - .5) * ${cold ? '.04' : '.16'}, isSand = step(row, .5), isGrass = step(.5, row) * step(row, 2.5);
        float ripple = smoothstep(.72, .98, sin((q.x * .55 + q.y * .35 + big * 5.) * 3.1)) * smoothstep(.35, .6, mid); float topT = mix(t * .92 + .02, .47 + t * .36 - ripple * .15, isSand) + isGrass * step(.72, small) * .13;
        float steep = step(N.y + (mid - .5) * .14, .74); vec2 lean = vec2(0.); vec3 c = shadeOf(row, topT);
        // The rock is dear to work out, so only where it shows
        if (steep > .5) {
        float along = mix(vW.x, vW.z, step(abs(N.z), abs(N.x)));
        ${ROCK}
        lean = tilt; float moss = step(.7, vn(vec2(w.x * .75, w.y * .28 + 60.)) + (vn(w * 2.4) - .5) * .3) * (1. - ${id === 'fire' ? '1.' : '0.'});
        if (row < 4.5) c = mix(shadeOf(4., rt), shadeOf(2., rt * .7 + .12), moss);
        }
        vec3 bumped = normalize(N + vec3(-N.z, 0., N.x) * lean.x * .5 + vec3(0., lean.y * .5, 0.));
        // The light: the sun's side, and the shadows that were worked out ashore, with ragged edges
        float sunny = step(.5, texture2D(uWhat, ((vL.xz + j * .9) / ${WIDE}. * ${POINTS - 1}. + ${POINTS / 2}.) / ${POINTS}.).g), face = clamp(dot(bumped, vec3(-.4857, .6539, .5791)), 0., 1.); float lit = mix(.0, face, sunny);
        c *= mix(vec3(.46, .53, .68), vec3(1.12, 1.08, .98), smoothstep(.0, .8, lit)); c = mix(c, c * vec3(.76, .71, .68), isSand * step(vL.y + (small - .5) * .16, .3));
        float hot = step(5.5, row) * step(row, 6.5); gl_FragColor = vec4(hazy(hour(c, hot), vFar), 1. - hot * .8); }`,
  });
  const land = new THREE.Mesh(g, GROUND_);
  land.renderOrder = 1; // after what stands on it
  root.add(land);
  // ---- Everything that grows, from the same pictures as ashore ----
  const { cardMat, frondMat, woodMat } = leafMats(id, { shared, head, bent }),
    crown = new Cards(ALL),
    low = new Cards(ALL),
    frond = new Mesh(FROND, ALL),
    wood = new Mesh(TRUNK, ALL),
    { draw } = painter({ crown, low, frond, wood, r, ground });
  const all = [crown, low, frond, wood];
  for (const [k, x, z, y, h, s, lean, bend, dim] of D.trees)
    rooted(all, x, lift(y), z, () => draw[k]({ x, z, y: lift(y) - 0.05, h, s, lean, bend }, dim ? -1 : 0, r() * TAU));
  // Undergrowth: thinner than ashore, and thickest where it is seen.
  const BLOOM = ['red', 'pink', 'white', 'gold'];
  for (let k = 0, made = 0; k < 30000 && made < 4200; k++) {
    const x = (r() - 0.5) * 128,
      z = (r() - 0.5) * 128,
      row = kindAt(x, z),
      y = ground(x, z);
    if (row < 1 || row > 2 || y < 0.6) continue;
    const [i, j] = spotAt(x, z);
    if (Math.abs(at(i + 1, j) - at(i - 1, j)) + Math.abs(at(i, j + 1) - at(i, j - 1)) > 3) continue;
    if (D.houses.some((q) => Math.hypot(q[0] - x, q[1] - z) < 4)) continue;
    made++;
    const T = (noise(x * 0.16 + 5, z * 0.16) - 0.5) * 1.4 + (r() - 0.5) * 0.8 - (litAt(x, z) < 0.5 ? 2 : 0),
      roll = r();
    // Grass and flowers move in clumps, four paces across.
    const cx = Math.round(x / 4) * 4,
      cz = Math.round(z / 4) * 4,
      grow = (draw) => rooted([low], cx, ground(cx, cz), cz, draw);
    if (cold) {
      if (roll < 0.12) grow(() => low.add('tuft', r, x, y - 0.03, z, { row: 'grass', tone: 0.3 + T, scale: 0.9 }));
    } else if (roll < 0.62)
      grow(() =>
        low.add('tuft', r, x, y - 0.04, z, { sway: 2, row: row === 2 ? 'wild' : 'grass', tone: 0.35 + T, phase: x, scale: 1 + r() * 0.5 }),
      );
    else if (roll < 0.94)
      grow(() => low.add('short', r, x, y - 0.03, z, { row: row === 2 ? 'wild' : 'grass', tone: 0.1 + T, scale: 1.2 + r() * 0.4 }));
    else {
      const hue = BLOOM[Math.floor(noise(x * 0.09 + 20, z * 0.09) * 7.9) % 4];
      for (let q = 0; q < 12; q++)
        low.add('small', r, x + (r() - 0.5) * 1.5, y + 0.25 + r() * 0.6, z + (r() - 0.5) * 1.5, {
          base: 0.5,
          row: 'bush',
          tone: T + 0.2,
          scale: 0.9,
        });
      for (let q = 0; q < 5; q++)
        low.add('bloom', r, x + (r() - 0.5) * 1.4, y + 0.7 + r() * 0.5, z + (r() - 0.5) * 1.4, {
          base: 0.5,
          row: 'bush',
          alt: hue,
          tone: 0.3 + T * 0.5,
          near: 0.4,
        });
      rooted([low], x, y, z, () => {}); // the bush just made
    }
  }
  plant(root, planted(crown, cardMat), planted(low, cardMat), planted(frond, frondMat), planted(wood, woodMat));
  // ---- Rocks, houses and what people left ----
  const s = new Shape(),
    glass = new Shape(),
    STONE = tones(...G.rock),
    THATCH = tones('#8a6a3a', '#c9a25a', '#efd590'),
    TIMBER = tones('#4a3024', '#85583a', '#bd8a58'),
    lit =
      (T, k = 0) =>
      (l, q, p) =>
        T(0.4 + k + q.y * 0.3 + q.z * 0.12 - q.x * 0.12 + (noise(p.x * 2.6, p.z * 2.6 + p.y * 2) - 0.5) * 0.26);
  for (const [x, z, y, w, h] of D.rocks) s.add(ball(10, 7), M(x, lift(y), z, 0, x, 0, w * 0.98, h, w * 0.94), lit(STONE));
  for (const [x, z, y, a, w] of D.houses) {
    const m = M(x, lift(y), z, 0, a);
    house(s, (X, Y, Z, rx = 0, ry = 0, rz = 0) => m.clone().multiply(M(X, Y, Z, rx, ry, rz)), glass, { w });
  }
  for (const [x, z] of D.huts) {
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ])
      s.add(
        tube(
          [
            [x + a * 1.2, -1.5, z + b * 1.2],
            [x + a * 1.1, 1.6, z + b * 1.1],
          ],
          [0.13, 0.11],
          6,
        ),
        M(0, 0, 0),
        lit(TIMBER),
      );
    s.add(box(3.4, 0.16, 3.2), M(x, 1.4, z, 0, 0.4), lit(TIMBER, 0.15))
      .add(box(2.4, 1.2, 2.2), M(x, 2.1, z, 0, 0.4), lit(TIMBER))
      .add(
        tube(
          [
            [x, 2.6, z],
            [x, 3.5, z],
            [x, 4.7, z],
          ],
          [2.4, 1.5, 0.15],
          9,
          0,
        ),
        M(0, 0, 0),
        lit(THATCH),
      );
  }
  for (const [x, z, y, h] of D.stones)
    s.add(
      tube(
        [
          [x, lift(y) - 0.3, z],
          [x, lift(y) + h * 0.6, z],
          [x + 0.08, lift(y) + h, z],
        ],
        [0.52, 0.46, 0.3],
        7,
      ),
      M(0, 0, 0),
      lit(tones('#5f5a56', '#a89c88', '#ddd0b2')),
    );
  for (const u of D.flumes)
    if (u.length > 1)
      s.add(
        tube(
          u.map(([x, y, z]) => [x, lift(y) + 0.1, z]),
          Array(u.length).fill(0.5),
          6,
        ),
        M(0, 0, 0),
        lit(tones('#4a2c26', '#7c4e38', '#ac7850', '#d8aa78'), 0.1),
      );
  // His camp: a fire, to steer by at night.
  {
    const [x, z, y] = D.camp;
    for (let k = 0; k < 7; k++)
      s.add(
        ball(6, 5),
        M(x + 3 + Math.cos(k * 0.9) * 0.8, lift(y) + 0.12, z - 2 + Math.sin(k * 0.9) * 0.8, 0, 0, 0, 0.24, 0.18, 0.2),
        lit(STONE),
      );
    glass.add(
      tube(
        [
          [x + 3, lift(y) + 0.1, z - 2],
          [x + 3, lift(y) + 0.6, z - 2],
          [x + 3, lift(y) + 1.3, z - 2],
        ],
        [0.35, 0.3, 0.05],
        6,
      ),
      M(0, 0, 0),
      () => col('#ff9a3c'),
    );
  }
  const things = new THREE.Mesh(s.geometry(), solid);
  root.add(things);
  root.add(new THREE.Mesh(glass.geometry(), lamps));
  root.traverse((o) => (o.frustumCulled = false));
  return { root, wide: wide + 6, tall: tall + 18 }; // with room for the trees
}
