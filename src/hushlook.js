// Draws the three sea lanterns and Hush, the lion who never opens her mouth.
import * as THREE from 'three';
import { material, col, alight } from './look.js';
import { Shape, ball, tube, tones, M } from './life.js';
import { box } from './itemlook.js';
import { stoneLion } from './stonelion.js';
import { DEEP, LANTERNS, HUSH, deep } from './hush.js';
import { TALE } from './village.js';

const TAU = Math.PI * 2;
export function buildHush(scene, bits) {
  if (!DEEP) return null;
  const first = scene.children.length,
    mat = material({ vertexColors: true }, { smooth: true }),
    blank = material({ color: col('#9aa6a8') }, { smooth: true }),
    lit = alight(new THREE.MeshBasicMaterial({ color: col('#ffdf94') })),
    warm = () => material({ vertexColors: true, emissive: col('#a87838'), emissiveIntensity: 0 }, { smooth: true }), // the light of the lanterns on the stone round them
    hers = warm(),
    dark = material({ color: col('#41606a') }, { smooth: true }),
    S = tones('#4c5e66', '#7e9296', '#b2c0b8', '#e2e8d8'),
    stone = (l, n) => S(0.42 + n.y * 0.32 + n.z * 0.14 - n.x * 0.08),
    add = (s, m, into = scene) => {
      const o = new THREE.Mesh(s.geometry(), m);
      o.castShadow = o.receiveShadow = true;
      into.add(o);
      return o;
    };
  const glass = LANTERNS.map((o) => {
    const s = new Shape(),
      g = new Shape(),
      at = (x, y, z, ...r) => M(o.x + x, o.y + y, o.z + z, ...r);
    // A stone lantern: a foot, a post, a box of light, and a roof with turned-up corners.
    s.add(box(0.95, 0.24, 0.95), at(0, 0.1, 0), stone)
      .add(
        tube(
          [
            [0, 0.2, 0],
            [0, 1, 0],
          ],
          [0.2, 0.17],
          8,
        ),
        at(0, 0, 0),
        stone,
      )
      .add(box(0.8, 0.14, 0.8), at(0, 1.06, 0), stone);
    // Four claws round a glass ball, open to the top so that it can be seen from above.
    for (const q of [0.78, 2.36, 3.93, 5.5]) {
      const c = Math.cos(q),
        d = Math.sin(q);
      s.add(
        tube(
          [
            [c * 0.3, 1.08, d * 0.3],
            [c * 0.5, 1.42, d * 0.5],
            [c * 0.36, 1.82, d * 0.36],
          ],
          [0.1, 0.09, 0.05],
          6,
        ),
        at(0, 0, 0),
        stone,
      );
    }
    g.add(ball(14, 10), at(0, 1.5, 0, 0, 0, 0, 0.38), () => col('#ffffff'));
    const near = warm();
    add(s, near);
    return { ball: add(g, dark), near };
  });
  // Hush: head down, holding the ring of the lid.
  const L = stoneLion('guardian', { pose: 'walk', open: false }),
    all = new THREE.Group(),
    head = new THREE.Group(),
    eyes = new THREE.Mesh(L.eyes.geometry(), blank),
    face = new THREE.Mesh(L.head.geometry(), hers);
  for (const s of [L.body, L.tail, ...L.legs]) add(s, hers, all);
  for (const m of [face, eyes]) {
    m.position.set(-L.neck[0], -L.neck[1], -L.neck[2]);
    m.castShadow = m.receiveShadow = true;
    head.add(m);
  }
  head.position.set(...L.neck);
  head.rotation.x = 0.62;
  all.add(head);
  all.scale.setScalar(0.8);
  all.position.set(HUSH.x, HUSH.y, HUSH.z);
  all.rotation.y = HUSH.face;
  scene.add(all);
  const lid = new THREE.Group(),
    slab = new Shape();
  slab.add(
    tube(
      [
        [0, 0, 0],
        [0, 0.22, 0],
      ],
      [1.35, 1.25],
      18,
      0,
    ),
    M(0, 0, 0),
    stone,
  );
  slab.add(ball(18, 4), M(0, 0.22, 0, 0, 0, 0, 1.24, 0.05, 1.24), stone);
  for (let i = 0; i < 10; i++)
    slab.add(ball(7, 5), M(Math.cos((i / 10) * TAU) * 1.02, 0.27, Math.sin((i / 10) * TAU) * 1.02, 0, 0, 0, 0.1, 0.06, 0.1), stone);
  slab.add(
    tube(
      Array.from({ length: 17 }, (_, i) => [Math.cos((i / 16) * TAU) * 0.36, 0.5 + Math.sin((i / 16) * TAU) * 0.36, 0]),
      Array(17).fill(0.07),
      7,
    ),
    M(0, 0.1, -0.55),
    (l, n) => tones('#7a5a1c', '#d8a838', '#ffe690')(0.45 + n.y * 0.4),
  );
  add(slab, hers, lid);
  const lx = HUSH.x + Math.sin(HUSH.face) * 1.95,
    lz = HUSH.z + Math.cos(HUSH.face) * 1.95;
  lid.position.set(lx, HUSH.y, lz);
  lid.rotation.y = HUSH.face;
  scene.add(lid);
  let puff = 0,
    rise = 0,
    lift = 0;
  // Nothing of this is to be seen until the song has told him where to look.
  const all_ = [...scene.children].slice(first);
  return (dt, time, p) => {
    for (const o of all_) o.visible = p.tale >= TALE.BELL;
    if (p.tale < TALE.BELL) return;
    const after = p.tale > TALE.BELL;
    glass.forEach((g, i) => {
      const on = deep.lit[i] || after;
      g.ball.material = on ? lit : dark;
      g.near.emissiveIntensity += ((on ? 0.5 : 0) - g.near.emissiveIntensity) * (1 - Math.exp(-dt * 2));
    });
    hers.emissiveIntensity += ((deep.lit.every(Boolean) || after ? 0.42 : 0) - hers.emissiveIntensity) * (1 - Math.exp(-dt * 1.5));
    // Bubbles rise from the next lantern, to swim towards.
    const next = p.tale === TALE.BELL && p.mode === 'dive' ? LANTERNS[deep.lit.indexOf(false)] : null;
    if (next && (rise -= dt) < 0) {
      rise = 0.16;
      bits.add(next.x + (Math.random() - 0.5) * 0.5, next.y + 1.8, next.z + (Math.random() - 0.5) * 0.5, {
        hues: ['#ffe690', '#e8fbff'],
        out: 0.08,
        up: 2,
        pull: 0,
        life: 2.6,
        size: 3.4,
      });
    }
    const awake = deep.scene > 0 || after;
    eyes.material = awake ? hers : blank;
    lift += ((deep.line === 3 && deep.scene ? 0.12 : 0.62) - lift) * (1 - Math.exp(-dt * 2));
    const pull = deep.knock > 0 ? Math.sin(time * 40) * 0.5 : 0;
    head.rotation.set(lift + Math.sin(time * 1.1) * 0.02 + pull * 0.04, 0, 0);
    lid.position.y = HUSH.y + Math.max(0, pull) * 0.12;
    if (Math.hypot(p.x - HUSH.x, p.z - HUSH.z) < 24 && (puff -= dt) < 0) {
      // A string of bubbles from under the lid.
      puff = deep.knock > 0 ? 0.05 : 0.5 + Math.random() * 0.7;
      const a = Math.random() * TAU;
      bits.add(lx + Math.cos(a) * 1.3, HUSH.y + 0.2, lz + Math.sin(a) * 1.3, {
        hues: ['#e8fbff', '#a8e8f0'],
        out: 0.1,
        up: 1.8,
        pull: 0,
        life: 2.4,
        size: 3,
      });
    }
  };
}
