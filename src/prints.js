// Bare footprints in the sand. They fade after a while, and the sea washes them away sooner.
import * as THREE from 'three';
import { U, COMMON } from './look.js';
import { height, gradient } from './world.js';

const MAX = 140,
  STAY = 26,
  WET = 5;
export function buildPrints(scene) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3));
  g.setIndex([0, 2, 1, 0, 3, 2]);
  const spot = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4),
    way = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  g.setAttribute('spot', spot);
  g.setAttribute('way', way);
  g.instanceCount = MAX; // spot: x, y, z, strength. way: heading, slope x and z, left or right
  for (let i = 0; i < MAX; i++) spot.setW(i, 0);
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: U,
      transparent: true,
      blending: THREE.MultiplyBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      vertexShader: `${COMMON} attribute vec4 spot, way; varying vec2 vP; varying float vK; void main(){ vK = spot.w; vP = vec2(position.x * way.w, position.z); float s = sin(way.x), c = cos(way.x); vec2 p = vec2(position.x * .13, position.z * .22), q = vec2(c * p.x + s * p.y, -s * p.x + c * p.y);
      gl_Position = spot.w <= 0. ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(spot.x + q.x, spot.y + .02 + dot(q, way.yz), spot.z + q.y, 1.); }`,
      fragmentShader: `varying vec2 vP; varying float vK; void main(){ vec2 p = vP; float heel = length((p - vec2(.05, -.6)) / vec2(.5, .38)), mid = length((p - vec2(-.12, -.1)) / vec2(.4, .5)), ball = length((p - vec2(0., .38)) / vec2(.72, .36)), toes = length((p - vec2(.15, .82)) / vec2(.6, .16));
      if (min(min(heel, mid), min(ball, toes)) > 1.) discard; gl_FragColor = vec4(mix(vec3(1.), min(min(heel, mid), min(ball, toes)) > .72 ? vec3(.82, .78, .74) : vec3(.66, .58, .55), vK), 1.); }`,
    }),
  );
  m.frustumCulled = false;
  scene.add(m);
  const all = Array.from({ length: MAX }, () => ({ age: 1e9, stay: 1 }));
  let n = 0;
  return {
    add(x, z, face, side) {
      const i = n++ % MAX,
        y = height(x, z),
        [a, b] = gradient(x, z);
      all[i].age = 0;
      all[i].stay = y < 0.3 ? WET : STAY;
      spot.setXYZW(i, x, y, z, 1);
      way.setXYZW(i, face, a, b, side);
      way.needsUpdate = true;
    },
    update(dt) {
      for (let i = 0; i < MAX; i++) {
        const o = all[i];
        if (o.age > o.stay) {
          if (spot.getW(i)) spot.setW(i, 0);
          continue;
        }
        o.age += dt;
        spot.setW(i, Math.max(0, Math.ceil(Math.min(1, (o.stay - o.age) / (o.stay * 0.4)) * 4) / 4));
      }
      spot.needsUpdate = true;
    },
    count: () => all.filter((o) => o.age < o.stay).length,
  };
}
