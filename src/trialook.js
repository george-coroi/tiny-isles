// Draws the trial stones, and the gates of the trial he is running: the next one gold, the one after it blue.
import * as THREE from 'three';
import { Shape, ball, tube, tones, crystal, M } from './life.js';
import { material, col } from './look.js';
import { height } from './world.js';
import { TRIALS, WIDE, trialNow, bestOf } from './trials.js';

const TAU = Math.PI * 2;
function slab() {
  const R = tones('#3a4050', '#5d6676', '#8a929e', '#b8bfc6'),
    s = new Shape(),
    lit = (l, n) => R(0.42 + n.y * 0.3 + n.z * 0.2 - n.x * 0.16);
  // A leaning standing stone on a ring of smaller ones.
  s.add(
    tube(
      [
        [0, -0.3, 0],
        [0.02, 0.7, 0],
        [0.05, 1.5, -0.03],
        [0.1, 2.05, -0.08],
      ],
      [0.52, 0.5, 0.4, 0.16],
      6,
    ),
    M(0, 0, 0, 0, 0.5, 0, 1, 1, 0.62),
    lit,
  );
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU + 0.3;
    s.add(ball(7, 5), M(Math.cos(a) * 1.05, 0.04, Math.sin(a) * 1.05, 0, k, 0, 0.2, 0.15, 0.18), lit);
  }
  return s;
}
function carving() {
  const s = new Shape(),
    W = col('#ffffff');
  // A spiral on both faces.
  for (const f of [1, -1])
    s.add(
      tube(
        Array.from({ length: 16 }, (_, i) => {
          const a = (i / 15) * TAU * 1.7,
            q = 0.05 + i * 0.0155;
          return [Math.cos(a) * q * f, 1.05 + Math.sin(a) * q, 0.345 * f];
        }),
        Array(16).fill(0.034),
        5,
      ),
      M(0, 0, 0, 0, 0.5, 0),
      () => W,
    );
  return s;
}
function gate(kind) {
  const s = new Shape(),
    W = col('#ffffff'),
    n = 22,
    air = kind === 'glide' || kind === 'dive',
    r = kind === 'dive' ? 1.7 : air ? 2.1 : kind === 'run' ? 1.45 : WIDE[kind] * 0.66,
    arc = Array.from({ length: n + 1 }, (_, i) => {
      const a = air ? (i / n) * TAU : (i / n) * Math.PI;
      return [Math.cos(a) * r, Math.sin(a) * r * (air ? 1 : 1.35), 0];
    });
  s.add(tube(arc, Array(n + 1).fill(0.07), 6), M(0, 0, 0), () => W);
  for (let i = 0; i <= n; i += air ? 2 : 3)
    s.add(crystal(0.16, 0.08, 0.14), M(arc[i][0], arc[i][1], 0, 0, 0, Math.atan2(arc[i][1], arc[i][0]) - Math.PI / 2), () => W);
  return s;
}
export function buildTrials(scene, bits) {
  if (!TRIALS.length) return null;
  const rock = material({ vertexColors: true }),
    glow = (hex, power) => material({ color: col(hex).multiplyScalar(0.35), emissive: col(hex), emissiveIntensity: power }),
    base = slab().geometry(),
    lines = carving().geometry(),
    stones = TRIALS.map((t) => {
      const g = new THREE.Group(),
        m = new THREE.Mesh(base, rock),
        c = new THREE.Mesh(lines, glow('#3fd0b4', 0.7));
      m.castShadow = m.receiveShadow = true;
      g.add(m, c);
      g.position.set(t.x, height(t.x, t.z), t.z);
      g.rotation.y = 0.3;
      scene.add(g);
      return { t, c, won: false };
    }),
    GOLD = glow('#ffc83c', 1),
    BLUE = glow('#4fc4e6', 0.5),
    DONE = glow('#ffc83c', 0.85),
    arches = Object.fromEntries(
      [...new Set(TRIALS.map((t) => t.kind))].map((k) => {
        const geo = gate(k).geometry();
        return [
          k,
          [GOLD, BLUE].map((mat) => {
            const m = new THREE.Mesh(geo, mat);
            m.visible = false;
            m.frustumCulled = false;
            scene.add(m);
            return m;
          }),
        ];
      }),
    );
  let owed = 0;
  return (dt, time, p) => {
    for (const s of stones)
      if (!s.won && bestOf(p, s.t)) {
        s.won = true;
        s.c.material = DONE;
      }
    const t = trialNow(p);
    for (const k in arches) for (const m of arches[k]) m.visible = false;
    if (!t) return;
    arches[t.kind].forEach((m, i) => {
      const n = p.trial.next + i,
        g = t.gates[n];
      if (!g) return;
      const from = t.gates[n - 1] || t,
        to = t.gates[n + 1] || g;
      m.visible = true;
      m.position.set(g.x, t.kind === 'glide' || t.kind === 'dive' ? g.y : t.kind === 'swim' ? g.y - 0.1 : height(g.x, g.z) - 0.05, g.z);
      m.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
      m.scale.setScalar(i ? 0.82 : 1 + Math.sin(time * 4) * 0.025);
    });
    // Sparks that lead from him towards the next gate.
    const g = t.gates[p.trial.next],
      dx = g.x - p.x,
      dy = g.y - p.y - 0.9,
      dz = g.z - p.z,
      l = Math.hypot(dx, dy, dz) || 1;
    if ((owed += dt * 9) > 1) {
      owed = 0;
      const d = Math.min(l, 1.6 + ((time * 5) % 4));
      bits.add(p.x + (dx / l) * d, p.y + 1 + (dy / l) * d, p.z + (dz / l) * d, {
        hues: ['#ffe07a', '#ffc83c'],
        out: 0,
        up: 0,
        pull: 0,
        life: 0.55,
        size: 3,
      });
    }
  };
}
