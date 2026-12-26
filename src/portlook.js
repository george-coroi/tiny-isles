// Draws the floating port: a scene of its own, like the hut. Plain boxes for now, built from the data in port.js.
import * as THREE from 'three';
import { DECKS, RAMPS, RAFT } from './port.js';

// Every box of the port: [x, y, z, width, height, depth, colour]. The sea uses the same list, so the two always match.
export const boxes = () => {
  const out = [];
  for (const q of DECKS) {
    out.push([q.x, q.y - 0.2, q.z, q.w, 0.4, q.d, '#b08456']);
    for (const i of [-1, 1])
      for (const j of [-1, 1])
        out.push([q.x + i * (q.w / 2 - 0.5), (q.y - 1.9) / 2, q.z + j * (q.d / 2 - 0.5), 0.7, q.y + 1.1, 0.7, '#5a4030']);
  }
  for (const q of RAMPS) {
    const d = q.d / q.steps;
    for (let i = 0; i < q.steps; i++) {
      const y = q.from + (q.to - q.from) * ((i + 0.5) / q.steps);
      out.push([q.x, y - 0.25, q.z - q.d / 2 + d * (i + 0.5), q.w, 0.5, d, i % 2 ? '#c29666' : '#a87c50']);
    }
  }
  return out;
};
export function buildPort() {
  const scene = new THREE.Scene(),
    sky = new THREE.HemisphereLight('#dff2ff', '#5a6a70', 1.7),
    sun = new THREE.DirectionalLight('#ffe4ad', 2),
    mats = new Map(),
    mat = (c) => mats.get(c) ?? mats.set(c, new THREE.MeshLambertMaterial({ color: c })).get(c),
    put = ([x, y, z, w, h, d, c]) => {
      const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c));
      o.position.set(x, y, z);
      scene.add(o);
    };
  sun.position.set(6, 12, 9);
  scene.background = new THREE.Color('#2a7d96');
  scene.add(sky, sun);
  // Flat, still water: nothing to shimmer. It hides the legs of anybody swimming.
  const water = new THREE.Mesh(new THREE.PlaneGeometry(300, 300).rotateX(-Math.PI / 2), mat('#2a7d96'));
  scene.add(water);
  boxes().forEach(put);
  // The raft, tied up.
  put([RAFT.x, 0.1, RAFT.z, 3, 0.4, 4.4, '#8a5a34']);
  put([RAFT.x, 2, RAFT.z + 0.4, 0.18, 3.6, 0.18, '#5a3a28']);
  put([RAFT.x, 2.6, RAFT.z + 0.55, 1.8, 2, 0.08, '#ead9b0']);
  return {
    scene,
    update(night) {
      sky.intensity = 1.7 - night * 1.1;
      sun.intensity = 2 - night * 1.4;
    },
  };
}
