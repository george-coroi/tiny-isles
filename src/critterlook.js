// Puts the crabs, seagulls and parrots on screen: flat pictures that face the camera and sit on the pixel grid, so they never shimmer.
import * as THREE from 'three';
import { COLD } from './isles.js';
import { U, material } from './look.js';
import { height } from './world.js';
import { DOTS } from './sprites.js';
import { drawBeasts, WAYS } from './beasts.js';
import { crabs, gulls, parrots } from './critters.js';
import { people, words, HERE } from './village.js';
import { drawFolk } from './folk.js';

const WIDE = 1024,
  TALL = 1024,
  TAU = Math.PI * 2;
// Packs every picture, trimmed, into one sheet. x0 and y0: where its middle and its feet are, in dots from the corner that was kept.
function sheet() {
  const pics = Object.entries({ ...drawBeasts({ crabs: !COLD, parrots: !COLD }), ...(HERE ? drawFolk() : {}) }).map(([name, p]) => {
    let a = p.w,
      b = p.h,
      c = 0,
      d = 0;
    p.each((x, y) => {
      if (!p.get(x, y)) return;
      a = Math.min(a, x);
      b = Math.min(b, y);
      c = Math.max(c, x);
      d = Math.max(d, y);
    });
    return { name, p, a, b, w: c - a + 1, h: d - b + 1 };
  });
  const data = new Uint8Array(WIDE * TALL * 4),
    at = {};
  let X = 1,
    Y = 1,
    row = 0;
  for (const { name, p, a, b, w, h } of pics.sort((q, s) => s.h - q.h)) {
    if (X + w + 1 > WIDE) [X, Y, row] = [1, Y + row + 1, 0];
    row = Math.max(row, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const c = p.get(a + x, b + y);
        if (!c) continue;
        const k = ((Y + y) * WIDE + X + x) * 4,
          n = parseInt(c.slice(1), 16);
        data.set([n >> 16, (n >> 8) & 255, n & 255, 255], k);
      }
    const flying = name.includes('fly');
    at[name] = {
      u: X / WIDE,
      v: Y / TALL,
      uw: w / WIDE,
      vh: h / TALL,
      w: w / DOTS,
      h: h / DOTS,
      x: (p.w / 2 - a) / DOTS,
      y: (flying ? b + h - p.h / 2 : 0) / DOTS,
    };
    X += w + 1;
  }
  if (Y + row > TALL) throw new Error('the animal sheet is full');
  const t = new THREE.DataTexture(data, WIDE, TALL);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return { t, at };
}
export function buildCritters(scene) {
  const { t, at } = sheet(),
    MOST = crabs.length + gulls.length + parrots.length + 8,
    g = new THREE.InstancedBufferGeometry(),
    buf = new THREE.InstancedInterleavedBuffer(new Float32Array(MOST * 12), 12);
  buf.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute('spot', new THREE.InterleavedBufferAttribute(buf, 4, 0)); // where, and how far it is pulled towards the camera
  g.setAttribute('frame', new THREE.InterleavedBufferAttribute(buf, 4, 4)); // size, and where its middle and feet are
  g.setAttribute('where', new THREE.InterleavedBufferAttribute(buf, 4, 8));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.instanceCount = 0;
  const mat = material(
    { side: THREE.DoubleSide },
    {
      vertexHead: 'attribute vec4 spot, frame, where; varying vec2 vArt;',
      vertex: `{ vec4 mid = projectionMatrix * viewMatrix * vec4(spot.xyz, 1.); vec2 dots = (mid.xy / mid.w) * uSize * .5, shift = floor(dots + .5) - dots; float px = 1. / uPpu;
        transformed = spot.xyz + (uRight * shift.x + uUp * shift.y) * px * step(.5, uSize.x) + uRight * (position.x * frame.x - frame.z) + uUp * (position.y * frame.y - frame.w) + cross(uRight, uUp) * spot.w;
        vArt = where.xy + vec2(position.x, 1. - position.y) * where.zw; }`,
      // Shade is looked up a step towards the sun, so a tree darkens them but their own shadow, or his, does not.
      after:
        '#if defined(USE_SHADOWMAP) || defined(DISTANCE)\nworldPosition = vec4(spot.xyz + vec3(-.75, 1.3, .9) * (1. + spot.w * 5.), 1.);\n#endif',
      head: 'varying vec2 vArt; uniform sampler2D uArt;',
      cut: 'vec4 art = texture2D(uArt, vArt); if (art.a < .5) discard;',
      colour: 'diffuseColor.rgb = art.rgb;',
    },
  );
  mat.userData.uniforms = { uArt: { value: t } };
  const mesh = new THREE.Mesh(g, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.customDepthMaterial = mat.userData.depth;
  scene.add(mesh);

  const R = U.uRight.value,
    T = U.uUp.value;
  let n = 0;
  const put = (name, x, y, z, flip = false, near = 0.25) => {
    const q = at[name],
      a = buf.array,
      k = n++ * 12;
    a[k] = x;
    a[k + 1] = y;
    a[k + 2] = z;
    a[k + 3] = near;
    a[k + 4] = q.w;
    a[k + 5] = q.h;
    a[k + 6] = flip ? q.w - q.x : q.x;
    a[k + 7] = q.y;
    a[k + 8] = flip ? q.u + q.uw : q.u;
    a[k + 9] = q.v;
    a[k + 10] = flip ? -q.uw : q.uw;
    a[k + 11] = q.vh;
  };
  // Which way something is going on screen: across, and as one of the eight pictures.
  const across = (dx, dz) => dx * R.x + dz * R.z,
    way = (dx, dz) =>
      ((Math.round((Math.atan2(across(dx, dz), (dx * T.x + dz * T.z) / Math.max(0.2, Math.hypot(T.x, T.z))) / TAU) * WAYS) % WAYS) + WAYS) %
      WAYS,
    beat = (time, fast) => [0, 1, 2, 1][Math.floor(time * fast) % 4],
    seen = (o, p) => Math.abs(o.x - p.x) < 34 && Math.abs(o.z - p.z) < 34;
  // rider: where he is drawn, for the one on his shoulder
  return (time, p, rider) => {
    n = 0;
    crabs.forEach((c, i) => {
      if (!seen(c, p)) return;
      const y = height(c.x, c.z),
        name = `crab${c.coat}`,
        step = Math.floor(c.step * 5) % 2 ? 'walk1' : 'walk2',
        tick = Math.floor(time * 4 + i);
      if (c.dug > 0.5) put(name + 'dug', c.x, y - 0.03, c.z, false, 0.1);
      else if (c.loot) put(name + (Math.floor(c.step * 5) % 2 ? 'carry1' : 'carry2'), c.x, y, c.z);
      else if (c.state === 'guard') put(name + (tick % 2 ? 'guard1' : 'guard2'), c.x, y, c.z);
      else if (c.state === 'wave') put(name + (tick % 2 ? 'wave1' : 'wave2'), c.x, y, c.z, i % 2 === 0);
      else if (c.v > 0.15) put(name + step, c.x, y, c.z);
      else put(name + ((time * 0.31 + i * 0.37) % 1 < 0.04 ? 'blink' : 'stand'), c.x, y, c.z);
    });
    gulls.forEach((g, i) => {
      if (!seen(g, p)) return;
      if (g.state !== 'stand') {
        const flapping = g.rising || g.state === 'up' || (g.flap * 0.31) % 1 < 0.3;
        put(`gullfly${way(g.vx || 0.01, g.vz || 0)}${flapping ? beat(g.flap, 9) : 1}`, g.x, g.y + 0.2, g.z, false, 0);
        return;
      }
      const flip = across(g.dx ?? 1, g.dz ?? 0) > 0,
        walk = g.walk && !g.peck;
      put(
        'gull' +
          (g.peck > 0
            ? g.peck > 0.34 || g.peck < 0.14
              ? 'peck1'
              : 'peck2'
            : walk
              ? Math.floor(g.step * 6) % 2
                ? 'walk1'
                : 'walk2'
              : (time * 0.27 + i * 0.41) % 1 < 0.04
                ? 'blink'
                : 'stand'),
        g.x,
        g.y,
        g.z,
        flip,
      );
    });
    parrots.forEach((q, i) => {
      const name = `parrot${q.coat}`,
        nod = q.bob > 0 && Math.floor(q.bob * 6) % 2;
      if (q.state === 'shoulder') {
        // On the shoulder nearest the right of the screen, looking the way he goes.
        const side = across(Math.sin(p.face), Math.cos(p.face)) > 0 ? -1 : 1;
        put(
          name + (nod ? 'smallbob' : 'small'),
          rider.x + R.x * 0.4 * side,
          rider.y + (p.mount ? 1.75 : 1.02),
          rider.z + R.z * 0.4 * side,
          side < 0,
          0.5,
        );
        return;
      }
      if (!seen(q, p)) return;
      if (q.state === 'fly' || q.state === 'come') {
        put(
          `${name}fly${way(Math.sin(q.face), Math.cos(q.face))}${q.k > 0.35 && q.k < 0.7 ? 1 : beat(q.flap, 11)}`,
          q.x,
          q.y + 0.4,
          q.z,
          false,
          0,
        );
        return;
      }
      const flip = q.state === 'beg' ? across(Math.sin(q.face), Math.cos(q.face)) > 0 : i % 2 === 1;
      put(
        name + (q.say > 1 ? 'say' : nod ? 'bob' : (time * 0.23 + i * 0.31) % 1 < 0.04 ? 'blink' : q.look ? 'look' : 'sit'),
        q.x,
        q.y - 0.12,
        q.z,
        flip,
      );
    });
    for (const q of people) {
      if (q.inside || !seen(q, p)) continue;
      // Towards the camera, away from it, or side on.
      const dx = Math.sin(q.face),
        dz = Math.cos(q.face),
        up = dx * T.x + dz * T.z,
        side = across(dx, dz),
        view = up > Math.abs(side) * 0.9 ? 'back' : Math.abs(side) > 0.45 ? 'turn' : 'front',
        talks = words[0]?.who === q.id && words[0].text.length > 5 && Math.floor(time * 7) % 2,
        blink = (time * 0.23 + q.home * 0.37) % 1 < 0.035;
      put(
        `folk${q.id}${view}${q.v > 0.1 ? [1, 0, 2, 0][Math.floor(q.step * 3.4) % 4] : view === 'back' ? 0 : talks ? 'talk' : blink ? 'blink' : 0}`,
        q.x,
        q.y + (q.v > 0.1 ? 0 : Math.max(0, Math.sin(time * 2 + q.home * 2)) * 0.03),
        q.z,
        side > 0,
      );
    }
    g.instanceCount = n;
    buf.needsUpdate = true;
  };
}
