// Draws the fishing line, the float and its ripples.
import * as THREE from 'three';
import { material, col } from './look.js';
import { Shape, ball, M } from './life.js';
import { clamp } from './world.js';

export function buildTackle(scene, bits) {
  const float = new THREE.Mesh(
    new Shape()
      .add(ball(9, 7), M(0, 0, 0, 0, 0, 0, 0.13, 0.13, 0.13), (l, n) => (l.y > 0.05 ? col('#e2533a') : col('#fff6e0')))
      .add(ball(6, 5), M(0, 0.17, 0, 0, 0, 0, 0.03, 0.08, 0.03), col('#e2533a'))
      .geometry(),
    material({ vertexColors: true }),
  );
  const STEPS = 14,
    line = new THREE.Line(
      new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(STEPS * 3), 3)),
      new THREE.LineBasicMaterial({ color: '#fffaf0', depthTest: false, transparent: true }),
    );
  line.frustumCulled = float.frustumCulled = false;
  line.renderOrder = 20;
  float.visible = line.visible = false;
  scene.add(float, line);
  let ring = 0;
  return (dt, time, p) => {
    const f = p.fish;
    float.visible = line.visible = !!f;
    if (!f) return;
    const s = Math.sin(p.face),
      c = Math.cos(p.face),
      tip = [p.x + s * 1.25 - c * 0.12, p.y + 1.75 - (f.state === 'bite' ? 0.3 : 0), p.z + c * 1.25 + s * 0.12];
    const t = f.state === 'fly' ? clamp(f.t / 0.55, 0, 1) : 1,
      under =
        f.state === 'bite'
          ? -0.2 + Math.sin(time * 26) * 0.05
          : f.dip > 0
            ? -0.1 * Math.sin((f.dip / 0.3) * Math.PI)
            : Math.sin(time * 2.4) * 0.025;
    float.position.set(
      tip[0] + (f.x - tip[0]) * t,
      tip[1] + (f.y - tip[1]) * t + Math.sin(t * Math.PI) * 1.1 + under * (t === 1),
      tip[2] + (f.z - tip[2]) * t,
    );
    float.rotation.z = Math.sin(time * 1.9) * 0.15;
    const a = line.geometry.attributes.position,
      tight = f.state === 'bite' ? 0.05 : 0.55;
    for (let i = 0; i < STEPS; i++) {
      const k = i / (STEPS - 1),
        q = float.position;
      a.setXYZ(
        i,
        tip[0] + (q.x - tip[0]) * k,
        tip[1] + (q.y + 0.2 - tip[1]) * k - Math.sin(k * Math.PI) * tight * t,
        tip[2] + (q.z - tip[2]) * k,
      );
    }
    a.needsUpdate = true;
    if (f.state === 'bite' && (ring -= dt) < 0) {
      ring = 0.07;
      bits.add(f.x + (Math.random() - 0.5) * 0.4, f.y + 0.05, f.z + (Math.random() - 0.5) * 0.4, {
        hues: ['#f3fbef', '#b9e6d0'],
        out: 0.9,
        up: 1.9,
        pull: 9,
        life: 0.4,
        size: 2.6,
      });
    }
  };
}
