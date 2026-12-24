// Draws the inside of the hut. It is a scene of its own, like the mine. Walls between you and the room are left out, whichever way the view is turned.
import * as THREE from 'three';
import { col } from './look.js';
import { Shape, ball, tube, M, tones } from './life.js';
import { box, itemMaterial, textured } from './itemlook.js';
import { W, D, WAY, POT } from './room.js';
import { rng } from './world.js';

const H = 2.9,
  TAU = Math.PI * 2,
  BEAM = tones('#4a2c1e', '#7a4e30', '#b98050');
const WALL = [
  ['#8a5a38', '#c08a56', '#e2b47c'],
  ['#b8a890', '#ece0c8', '#fffaf0'],
  ['#3a6a8a', '#6aa8c4', '#a8dce4'],
  ['#4a6a3a', '#86a85a', '#c0d48a'],
  ['#a8503c', '#e08a68', '#ffc0a0'],
  ['#8a7030', '#d0b45a', '#f4e09a'],
].map((t) => tones(...t));
const FLOOR = [
  ['#6b4226', '#a87444', '#d6a468'],
  ['#2e1d18', '#54382a', '#7e5a40'],
  ['#9a7a3c', '#d0ae66', '#f0d898'],
  ['#54586a', '#8a8d9a', '#bcbcb8'],
  ['#1f5a72', '#4a9aac', '#b4e4dc'],
].map((t) => tones(...t));

export function buildRoom(models) {
  const scene = new THREE.Scene(),
    sky = new THREE.HemisphereLight('#ffe8c8', '#7a6058', 1.75),
    sun = new THREE.DirectionalLight('#ffe0a8', 2.1),
    look = itemMaterial(true),
    shell = new THREE.Group(),
    stuff = new THREE.Group();
  scene.background = new THREE.Color('#120d14');
  sun.position.set(W / 2 + 5, 11, D / 2 + 7);
  sun.target.position.set(W / 2, 0, D / 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.05;
  sun.shadow.bias = -0.001;
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 });
  scene.add(sky, sun, sun.target, shell, stuff);
  const glows = Array.from({ length: 4 }, () => {
      const l = new THREE.PointLight('#ffb45e', 0, 5.5, 1.1);
      scene.add(l);
      return l;
    }),
    hand = new THREE.PointLight('#ffd9a0', 0, 7, 0.9);
  scene.add(hand);
  const spot = new THREE.Mesh(
    new THREE.CircleGeometry(0.3, 14).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#1a0f14', transparent: true, opacity: 0.4, depthWrite: false }),
  );
  scene.add(spot);
  const add = (shape, tex, parent = shell) => {
    const g = shape.geometry();
    textured(g, null, tex);
    const m = new THREE.Mesh(g, look);
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    parent.add(m);
    return m;
  };
  const glass = new THREE.MeshBasicMaterial({ vertexColors: true }),
    DARK = new THREE.Color('#7088d0'),
    BLUE = new THREE.Color('#2a3c78'),
    ORANGE = new THREE.Color('#ffb070');
  let sides = [],
    made = '',
    placed = null,
    version = -1,
    ghost = null,
    ghostKind = '',
    fishes = [];
  const yes = new THREE.MeshBasicMaterial({ color: '#8ff0a0', transparent: true, opacity: 0.55, depthWrite: false }),
    no = new THREE.MeshBasicMaterial({ color: '#ff6a50', transparent: true, opacity: 0.5, depthWrite: false });

  function build(room) {
    for (const m of [...shell.children]) {
      shell.remove(m);
      m.traverse((o) => o.geometry?.dispose());
    }
    sides = [];
    const r = rng(room.wall * 7 + room.floor * 31 + 3),
      F = FLOOR[room.floor],
      P = WALL[room.wall],
      f = new Shape(),
      flat = (t) => (l, n) => F(t + n.y * 0.16);
    if (room.floor < 2)
      for (let i = 0; i < 22; i++) {
        let x = -(r() * 2);
        while (x < W) {
          const w = Math.min(W, x + 2.2 + r() * 1.6),
            a = Math.max(0, x);
          if (w - a > 0.05)
            f.add(box(w - a - 0.03, 0.1, D / 22 - 0.03), M((a + w) / 2, -0.05, ((i + 0.5) * D) / 22), flat(0.3 + r() * 0.2));
          x = w;
        }
      }
    else {
      const s = room.floor === 2 ? 0.5 : 1,
        n = Math.round(W / s),
        m = Math.round(D / s);
      for (let i = 0; i < n; i++)
        for (let j = 0; j < m; j++) {
          const odd = (i + j) % 2;
          f.add(
            box(W / n - 0.035, 0.1, D / m - 0.035),
            M(((i + 0.5) * W) / n, -0.05 - (room.floor === 3 ? r() * 0.015 : 0), ((j + 0.5) * D) / m),
            flat(room.floor === 3 ? 0.28 + r() * 0.22 : room.floor === 4 ? (odd ? 0.62 : 0.24) : odd ? 0.44 : 0.3),
          );
        }
    }
    f.add(box(W + 0.3, 0.3, D + 0.3), M(W / 2, -0.26, D / 2), BEAM(0.1).clone());
    add(f, room.floor === 2 ? 8 : 0);
    // Four walls, each its own piece: at is a point along it, out points away from the room.
    const wall = (long, at, out, holes) => {
      const g = new THREE.Group();
      shell.add(g);
      sides.push({ g, out });
      const s = new Shape(),
        beams = new Shape(),
        bright = new Shape(),
        n = Math.round(long / (room.wall === 5 ? 0.22 : 0.42));
      for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) * long) / n,
          t = 0.32 + r() * 0.13,
          bits = holes.reduce(
            (all, h) =>
              all.flatMap(([a, b]) =>
                Math.abs(u - h.u) < h.w / 2
                  ? [
                      [a, Math.min(b, h.y0)],
                      [Math.max(a, h.y1), b],
                    ].filter(([p, q]) => q - p > 0.02)
                  : [[a, b]],
              ),
            [[0, H]],
          );
        for (const [a, b] of bits) {
          const paint = (l, k, p) => P(t + k.y * 0.2 + (p.y < 0.9 && room.wall ? -0.12 : 0));
          if (room.wall === 5)
            s.add(
              tube(
                [
                  [0, a, 0],
                  [0, b, 0],
                ],
                [0.115, 0.115],
                7,
              ),
              at(u, 0),
              paint,
            );
          else s.add(box(long / n - 0.02, b - a, 0.1), at(u, (a + b) / 2), paint);
        }
      }
      beams
        .add(box(long + 0.2, 0.2, 0.22), at(long / 2, H + 0.05), (l, k) => BEAM(0.45 + k.y * 0.3))
        .add(box(long, 0.16, 0.18), at(long / 2, 0.08), (l, k) => BEAM(0.35 + k.y * 0.3));
      for (const u of [0, long]) beams.add(box(0.24, H + 0.1, 0.24), at(u, H / 2), (l, k) => BEAM(0.4 + k.y * 0.3));
      if (room.wall && room.wall !== 5) beams.add(box(long, 0.09, 0.15), at(long / 2, 0.95), (l, k) => BEAM(0.5 + k.y * 0.3));
      for (const h of holes) {
        const y = (h.y0 + h.y1) / 2,
          t = h.y1 - h.y0;
        for (const e of [-1, 1]) beams.add(box(0.13, t + 0.14, 0.2), at(h.u + (e * h.w) / 2, y), BEAM(0.6).clone());
        beams.add(box(h.w + 0.3, 0.13, 0.22), at(h.u, h.y1 + 0.04), BEAM(0.65).clone());
        if (h.door) {
          for (let k = 0; k < 4; k++)
            s.add(
              box(h.w / 4 - 0.02, t, 0.07),
              at(h.u + ((k - 1.5) * h.w) / 4, y),
              tones('#2f7f86', '#58aaa6', '#a8e0d0')(0.4 + (k % 2) * 0.12).clone(),
            );
          beams.add(ball(7, 5), at(h.u + h.w * 0.32, y, 0.09).multiply(M(0, 0, 0, 0, 0, 0, 0.06, 0.06, 0.06)), col('#f2c65a'));
        } else {
          beams
            .add(box(h.w + 0.3, 0.1, 0.36), at(h.u, h.y0 - 0.03), BEAM(0.65).clone())
            .add(box(0.06, t, 0.08), at(h.u, y), BEAM(0.6).clone())
            .add(box(h.w, 0.06, 0.08), at(h.u, y), BEAM(0.6).clone());
          bright
            .add(box(h.w, t * 0.45, 0.02), at(h.u, h.y0 + t * 0.225, -0.05), col('#7fd8d0'))
            .add(box(h.w, t * 0.56, 0.02), at(h.u, h.y1 - t * 0.28, -0.05), col('#d8f4f4'));
        }
      }
      add(s, 0, g);
      add(beams, 0, g);
      if (bright.pos.length) {
        const m = new THREE.Mesh(bright.geometry(), glass);
        g.add(m);
      }
    };
    const window_ = (u) => ({ u, w: 1.5, y0: 1.25, y1: 2.3 }),
      door = { u: WAY.x, w: 1.15, y0: 0, y1: 2.15, door: true };
    wall(W, (u, y, o = 0) => M(u, y, -0.06 + o), [0, -1], [window_(3), door]);
    wall(D, (u, y, o = 0) => M(-0.06 + o, y, u, 0, Math.PI / 2), [-1, 0], [window_(4.2)]);
    wall(W, (u, y, o = 0) => M(u, y, D + 0.06 - o, 0, Math.PI), [0, 1], [window_(2.5), window_(8)]);
    wall(D, (u, y, o = 0) => M(W + 0.06 - o, y, u, 0, -Math.PI / 2), [1, 0], [window_(4)]);
    // The door mat, and the pots of paint.
    const s = new Shape(),
      straw = tones('#8a6a3a', '#c9a25a', '#efd590');
    s.add(box(1.2, 0.03, 0.65), M(WAY.x, 0.02, 0.5), (l, n) => straw(0.4 + n.y * 0.2));
    [
      ['#e2604a', 0, 0],
      ['#58aaa6', -0.36, 0.06],
      ['#f2c65a', -0.12, 0.34],
    ].forEach(([c, x, z]) =>
      s
        .add(
          tube(
            [
              [0, 0, 0],
              [0, 0.27, 0],
            ],
            [0.14, 0.15],
            9,
          ),
          M(POT.x + x, 0, POT.z + z),
          (l, n) => tones('#4a5468', '#8b98ac', '#e2ebf0')(0.4 + n.z * 0.3),
        )
        .add(ball(9, 4), M(POT.x + x, 0.27, POT.z + z, 0, 0, 0, 0.13, 0.03, 0.13), col(c)),
    );
    add(s, 0);
  }
  return {
    scene,
    sun,
    // want: something about to be put down { kind, x, z, turn, ok }, or null. carried: a thing being moved, which hides where it was.
    update(dt, time, p, view, room, yaw, want, carried, light, bits, day = { night: 0, warm: 0 }) {
      sky.intensity = 1.75 - day.night * 0.7;
      sky.color.set('#ffe8c8').lerp(DARK, day.night * 0.45);
      sun.intensity = 2.1 - day.night * 1.85;
      glass.color
        .set('#ffffff')
        .lerp(BLUE, day.night)
        .lerp(ORANGE, day.warm * 0.6);
      const key = room.wall + ',' + room.floor;
      if (key !== made) {
        made = key;
        build(room);
      }
      for (const { g, out } of sides) g.visible = out[0] * Math.sin(yaw) + out[1] * Math.cos(yaw) < 0.12;
      if (placed !== room || version !== room.version) {
        placed = room;
        version = room.version;
        for (const m of [...stuff.children]) stuff.remove(m);
        fishes = [];
        for (const t of room.things) {
          const m = models(t.kind, t.level);
          m.position.set(t.x, 0, t.z);
          m.rotation.y = (t.turn * Math.PI) / 2;
          m.thing = t;
          stuff.add(m);
          if (t.kind === 'tank')
            for (let k = 0; k < 3; k++) {
              const f = models(['goldcarp', 'parrotfish', 'bream'][k]);
              f.scale.setScalar(0.34);
              m.add(f);
              fishes.push({ f, k });
            }
        }
      }
      for (const m of stuff.children) m.visible = m.thing !== carried;
      for (const { f, k } of fishes) {
        const a = time * (0.5 + k * 0.13) + k * 2.1;
        f.position.set(Math.sin(a) * 0.45, 0.78 + k * 0.13 + Math.sin(time * 1.3 + k) * 0.03, Math.sin(a * 2) * 0.09);
        f.rotation.y = Math.cos(a) > 0 ? 0 : Math.PI;
      }
      if (ghostKind !== (want?.kind || '')) {
        if (ghost) scene.remove(ghost);
        ghost = null;
        ghostKind = want?.kind || '';
        if (want) {
          ghost = models(want.kind, carried?.level);
          ghost.castShadow = ghost.receiveShadow = false;
          scene.add(ghost);
        }
      }
      if (ghost) {
        ghost.position.set(want.x, 0.03 + Math.sin(time * 4) * 0.015, want.z);
        ghost.rotation.y = (want.turn * Math.PI) / 2;
        ghost.material = want.ok ? yes : no;
      }
      spot.position.set(view.x, 0.035, view.z);
      spot.material.opacity = 0.4 - Math.min(0.25, view.y * 0.2);
      const warm = room.things
        .filter(
          (t) => t !== carried && (t.kind === 'lamp' || t.kind === 'tank' || ((t.kind === 'furnace' || t.kind === 'stove') && t.job?.n)),
        )
        .slice(0, glows.length);
      glows.forEach((l, i) => {
        const t = warm[i];
        l.intensity = t ? (t.kind === 'furnace' || t.kind === 'stove' ? 2.4 + Math.sin(time * 9) * 0.3 : t.kind === 'tank' ? 1.1 : 2) : 0;
        if (t) {
          l.position.set(t.x, t.kind === 'lamp' ? 1.5 : 1, t.z + (t.kind === 'furnace' ? 0.5 : 0));
          l.color.set(t.kind === 'tank' ? '#8fe0e8' : t.kind === 'lamp' ? '#ffd08a' : '#ff8a3a');
        }
      });
      hand.intensity = light ? 1.6 : 0;
      hand.position.set(view.x, view.y + 1.7, view.z);
      for (const t of room.things)
        if ((t.kind === 'furnace' || t.kind === 'stove') && t.job?.n && Math.random() < dt * 7)
          bits.add(t.x, 1.45, t.z, { hues: ['#8f8a94', '#b7b0a8'], out: 0.12, up: 0.7, pull: -0.2, life: 1.1, size: 3 });
    },
  };
}
