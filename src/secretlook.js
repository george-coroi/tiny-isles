// Draws what secrets.js hides. SPOILERS.
import * as THREE from 'three';
import { material, col, alight, U } from './look.js';
import { Shape, ball, tube, tones, crystal, M } from './life.js';
import { box } from './itemlook.js';
import { height, waterAt } from './world.js';
import { moss, has, bottle, star, STAYS, BUOY } from './secrets.js';

const TAU = Math.PI * 2;
const shade =
  (T, k = 0) =>
  (l, n) =>
    T(0.42 + k + n.y * 0.3 + n.z * 0.18 - n.x * 0.1);
// A mossling: a round tuft of moss with two eyes, stubby arms, and one leaf that stands up when it is pleased.
export function mossling(s = new Shape(), at = M(0, 0, 0)) {
  const G = tones('#2c5a2c', '#4f8f3a', '#8cc850', '#d4f08c'),
    on = (...q) => at.clone().multiply(M(...q));
  s.add(ball(14, 10), on(0, 0.3, 0, 0, 0, 0, 0.3, 0.29, 0.27), (l, n) =>
    G(0.4 + n.y * 0.34 + n.z * 0.14 + Math.sin(l.x * 21) * Math.sin(l.y * 17 + l.z * 13) * 0.09),
  );
  for (const e of [-1, 1]) {
    s.add(ball(8, 6), on(e * 0.1, 0.36, 0.24, 0, 0, 0, 0.05, 0.07, 0.03), () => col('#241c28')).add(
      ball(5, 4),
      on(e * 0.085, 0.385, 0.268, 0, 0, 0, 0.017),
      () => col('#ffffff'),
    );
    s.add(ball(6, 5), on(e * 0.18, 0.28, 0.22, 0, 0, 0, 0.045, 0.028, 0.02), () => col('#f0a08c'));
    s.add(
      tube(
        [
          [e * 0.24, 0.3, 0.05],
          [e * 0.38, 0.46, 0.1],
        ],
        [0.05, 0.045],
        6,
      ),
      at,
      shade(G, 0.05),
    ).add(ball(8, 5), on(e * 0.12, 0.05, 0.07, 0, 0, 0, 0.1, 0.06, 0.13), shade(G, -0.08));
  }
  s.add(
    tube(
      [
        [0, 0.56, 0],
        [0.02, 0.74, 0],
      ],
      [0.022, 0.016],
      5,
    ),
    at,
    shade(G),
  ).add(ball(9, 6), on(0.09, 0.8, 0, 0, 0, 0.6, 0.15, 0.03, 0.08), shade(G, 0.25));
  return s;
}
export function buildSecrets(scene, bits) {
  const mat = material({ vertexColors: true }, { smooth: true }),
    mesh = (s, m = mat) => {
      const o = new THREE.Mesh(s.geometry(), m);
      o.castShadow = o.receiveShadow = true;
      scene.add(o);
      return o;
    },
    STONE = tones('#565a6a', '#868a94', '#b4b4b0', '#dcd8c8'),
    MOSS = tones('#3a6a34', '#74a848', '#bcdc74');
  const props = moss.map((m) => {
    const s = new Shape();
    if (m.kind === 'rock') {
      s.add(ball(12, 9), M(0, 0.24, 0, 0, 0.4, 0, 0.44, 0.34, 0.38), shade(STONE));
      s.add(
        tube(
          Array.from({ length: 13 }, (_, i) => {
            const a = (i / 12) * TAU * 1.5,
              d = 0.03 + i * 0.012;
            return [Math.cos(a) * d, 0.585 - d * 0.35, Math.sin(a) * d];
          }),
          Array(13).fill(0.026),
          5,
        ),
        M(0, 0, 0),
        shade(MOSS, 0.1),
      );
    } else if (m.kind === 'flower') {
      s.add(
        tube(
          [
            [0, 0, 0],
            [0.03, 0.3, 0],
            [0, 0.56, 0.02],
          ],
          [0.032, 0.026, 0.024],
          6,
        ),
        M(0, 0, 0),
        shade(MOSS),
      );
      for (let k = 0; k < 7; k++)
        s.add(
          ball(9, 5),
          M(0, 0.6, 0.03, 0.5, (k / 7) * TAU, 0).multiply(M(0, 0, 0.17, 0, 0, 0, 0.085, 0.03, 0.15)),
          shade(tones('#e8b8d8', '#fff0fa', '#ffffff'), 0.1),
        );
      s.add(ball(8, 6), M(0, 0.62, 0.05, 0, 0, 0, 0.09, 0.07, 0.09), shade(tones('#d88c1c', '#ffd048', '#fff4b0')));
    } else if (m.kind === 'ring') {
      for (let k = 1; k < 8; k++) {
        const a = m.gap + (k / 8) * TAU;
        s.add(
          ball(8, 6),
          M(Math.cos(a) * 1.05, 0.12, Math.sin(a) * 1.05, 0, k * 1.7, 0, 0.24, 0.2 + (k % 3) * 0.02, 0.21),
          shade(STONE, (k % 3) * 0.05),
        );
      }
    } else
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * TAU;
        s.add(
          tube(
            [
              [0, 0, 0],
              [0, 0.03, 0],
            ],
            [0.3, 0.31],
            11,
            0,
          ),
          M(Math.cos(a) * 1.25, 0.03, Math.sin(a) * 1.25, 0, a),
          shade(tones('#1f5a41', '#3f8a4c', '#86c058'), k % 2 ? 0.08 : 0),
        );
        if (k % 3 === 0)
          for (let q = 0; q < 6; q++)
            s.add(
              ball(7, 5),
              M(Math.cos(a) * 1.25, 0.1, Math.sin(a) * 1.25, 0.6, q * 1.05, 0).multiply(M(0, 0, 0.09, 0, 0, 0, 0.05, 0.03, 0.09)),
              shade(tones('#d8789c', '#ffc0d4', '#ffffff')),
            );
      }
    return { m, o: mesh(s), grow: 1 };
  });
  // The stone that goes in the gap
  const plugs = props
    .filter((q) => q.m.kind === 'ring')
    .map(({ m }) => {
      const s = new Shape();
      s.add(ball(8, 6), M(Math.cos(m.gap) * 1.05, 0.12, Math.sin(m.gap) * 1.05, 0, 0, 0, 0.24, 0.21, 0.21), shade(STONE, 0.05));
      const o = mesh(s);
      o.position.set(m.x, m.y, m.z);
      return { m, o };
    });
  const folk = moss.map((m) => ({ m, o: mesh(mossling()) }));
  // A bottle, half in the sand, with paper in it.
  const glass = new Shape(),
    GL = tones('#2c7a5c', '#5cb890', '#c8f4dc');
  glass
    .add(
      tube(
        [
          [-0.3, 0, 0],
          [-0.26, 0, 0],
          [0.12, 0, 0],
          [0.2, 0, 0],
          [0.36, 0, 0],
        ],
        [0.1, 0.13, 0.13, 0.055, 0.055],
        10,
      ),
      M(0, 0.12, 0, 0, 0.7, 0.24),
      shade(GL),
    )
    .add(
      tube(
        [
          [0.36, 0, 0],
          [0.43, 0, 0],
        ],
        [0.05, 0.055],
        8,
      ),
      M(0, 0.12, 0, 0, 0.7, 0.24),
      () => col('#b08050'),
    )
    .add(box(0.2, 0.05, 0.1), M(-0.05, 0.25, 0, 0, 0.7, 0.24), () => col('#fff4d8'));
  const flask = mesh(glass);
  // The star, and the light that stands over it.
  const gem = new Shape();
  for (let k = 0; k < 5; k++) gem.add(crystal(0.42, 0.1, 0.13), M(0, 0.5, 0, 0, 0, (k / 5) * TAU), () => col('#fff2b0'));
  const shine = alight(new THREE.MeshBasicMaterial({ color: col('#fff0a4') })),
    stone = mesh(gem, shine),
    beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.5, 16, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: col('#ffe88c'),
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      }),
    );
  stone.castShadow = beam.castShadow = false;
  beam.renderOrder = 6;
  scene.add(beam);
  let buoy = null;
  if (BUOY) {
    const s = new Shape(),
      RED = tones('#8a1c24', '#d8403c', '#ff8a70'),
      WHITE = tones('#b8b4b0', '#f4f0e8', '#ffffff');
    s.add(
      tube(
        [
          [0, -0.3, 0],
          [0, 0.1, 0],
          [0, 0.5, 0],
          [0, 1.2, 0],
          [0, 1.6, 0],
        ],
        [0.5, 0.62, 0.55, 0.26, 0.12],
        12,
      ),
      M(0, 0, 0),
      (l, n) => (Math.floor(l.y * 2.6 + 9) % 2 ? RED : WHITE)(0.4 + n.y * 0.3 + n.z * 0.2),
    ).add(ball(8, 6), M(0, 1.7, 0, 0, 0, 0, 0.13), shade(tones('#d88c1c', '#ffd048', '#fff4b0')));
    buoy = mesh(s);
  }
  let trail = 0;
  // lamps: what gives light at night
  const lamps = [];
  const spark = (x, y, z, hues, up = 0.7) =>
    bits.add(x + (Math.random() - 0.5) * 0.7, y + Math.random() * 0.6, z + (Math.random() - 0.5) * 0.7, {
      hues,
      out: 0.12,
      up,
      pull: 0,
      life: 1.1,
      size: 2.2,
    });
  const update = (dt, time, p) => {
    const near = (o, d) => Math.abs(o.x - p.x) < d && Math.abs(o.z - p.z) < d;
    lamps.length = 0;
    for (const q of props) {
      const { m, o } = q,
        found = has(p, m.id);
      if (m.kind === 'flower') {
        const h = m.hops[m.at];
        if (q.at !== m.at) [q.at, q.grow] = [m.at, 0]; // it pops up somewhere else
        q.grow = Math.min(1, q.grow + dt * 2.4);
        o.position.set(h.x, height(h.x, h.z), h.z);
        o.rotation.y = 0.785 + Math.sin(time * 1.3) * 0.15;
        o.scale.setScalar(1.6 * q.grow * (2 - q.grow));
        o.visible = !found && near(h, 34);
        if (o.visible && near(h, 16) && Math.random() < dt * 1.6) spark(h.x, o.position.y + 0.5, h.z, ['#ffe8f4', '#fff4b0']);
        continue;
      }
      o.visible = near(m, 40) && !(m.kind === 'rock' && found);
      o.position.set(m.x, m.kind === 'lily' ? waterAt(m.x, m.z) + 0.14 + Math.sin(time * 1.1) * 0.02 : m.y, m.z);
      if (m.kind === 'lily') o.rotation.y = time * 0.12;
    }
    for (const q of plugs) q.o.visible = has(p, q.m.id) && near(q.m, 40);
    for (const { m, o } of folk) {
      o.visible = m.show > 0;
      if (!o.visible) continue;
      // Up it pops, dances about, and is gone again.
      const t = 4.5 - m.show,
        up = Math.min(1, t * 4) * Math.min(1, m.show * 4),
        hop = Math.abs(Math.sin(t * 6)) * 0.22,
        by = m.kind === 'lily' ? waterAt(m.x, m.z) : m.y;
      o.position.set(m.x, by + hop - (1 - up) * 0.6, m.z);
      o.scale.set(1.5 * up, 1.5 * up * (1 - hop * 0.5 + 0.08), 1.5 * up);
      o.rotation.set(0, Math.atan2(U.uRight.value.z * -1, U.uRight.value.x) + Math.sin(t * 3) * 0.5, Math.sin(t * 6) * 0.16);
      if (Math.random() < dt * 16) spark(m.x, by + 0.4, m.z, ['#d4f08c', '#8cc850', '#ffffff'], 1.4);
    }
    flask.visible = bottle.out && near(bottle, 40);
    flask.position.set(bottle.x, bottle.y - 0.03, bottle.z);
    if (flask.visible && Math.random() < dt * 0.8) spark(bottle.x, bottle.y + 0.2, bottle.z, ['#ffffff', '#c8f4dc'], 0.4);
    stone.visible = star.on;
    beam.visible = star.on && star.fall >= 1;
    if (star.on) {
      const k = star.fall,
        q = 1 - k;
      stone.position.set(star.x - q * 15, star.y + q * 24 + (k >= 1 ? Math.sin(time * 2) * 0.08 : 0), star.z - q * 11);
      stone.rotation.y = time * 1.6;
      beam.position.set(star.x, star.y + 8, star.z);
      beam.material.opacity =
        0.2 * Math.min(1, star.left / 12) * (0.8 + Math.sin(time * 2.4) * 0.2) * Math.min(1, (STAYS - star.left) * 1.5);
      lamps.push([stone.position.x, stone.position.y + 0.6, stone.position.z, 7]);
      if ((trail += dt * (k < 1 ? 70 : 6)) > 1) {
        trail = 0;
        spark(stone.position.x, stone.position.y + 0.3, stone.position.z, ['#fff8d0', '#ffe07a', '#ffffff'], k < 1 ? 0.2 : 1.2);
      }
    }
    if (buoy) {
      buoy.visible = near(BUOY, 40);
      buoy.position.set(BUOY.x, Math.sin(time * 1.2) * 0.12 - 0.05, BUOY.z);
      buoy.rotation.set(Math.sin(time * 0.9) * 0.12, 0, Math.cos(time * 1.1) * 0.14);
    }
  };
  return { update, lamps };
}
