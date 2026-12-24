// Draws the rain: thin streaks that belong to the world, so they slide past properly as he walks. The splashes are bits.
import * as THREE from 'three';
import { U, COMMON } from './look.js';
import { height, waterAt } from './world.js';

const N = 520;
export function buildRain(scene, bits) {
  const g = new THREE.InstancedBufferGeometry(),
    seed = new Float32Array(N * 4);
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const m = new THREE.ShaderMaterial({
    uniforms: U,
    transparent: true,
    depthWrite: false,
    vertexShader: `${COMMON} attribute vec4 seed; varying float vA; void main(){
      vec2 at = (fract(seed.xy - uPlayer.xz / 36.) - .5) * 36. + uPlayer.xz; float y = uPlayer.y - 5. + 20. * fract(seed.z - uTime * (1.05 + seed.w * .25));
      vec3 p = vec3(at.x, y, at.y) + (uRight * (position.x * 1.2 + position.y * 1.6) + vec3(0., 1., 0.) * position.y * (8. + seed.w * 5.)) / uPpu;
      vA = .34 + seed.w * .3; gl_Position = seed.w * .999 < uRain ? projectionMatrix * viewMatrix * vec4(p, 1.) : vec4(2., 2., 2., 1.); }`,
    fragmentShader: `${COMMON} varying float vA; void main(){ gl_FragColor = vec4(mix(vec3(.84, .93, .97), vec3(.5, .62, .86), uNight), vA); }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  scene.add(mesh);
  let owed = 0;
  return (dt, p, much, covered) => {
    mesh.visible = much > 0.01 && !covered;
    if (!mesh.visible) return;
    owed += dt * 95 * much;
    while (owed > 1) {
      owed--;
      const a = Math.random() * 6.283,
        d = Math.sqrt(Math.random()) * 15,
        x = p.x + Math.cos(a) * d,
        z = p.z + Math.sin(a) * d,
        h = height(x, z);
      if (h > waterAt(x, z)) bits.add(x, h + 0.08, z, { hues: ['#dff0f4', '#b4d4e0'], out: 0.5, up: 1.3, pull: 9, life: 0.24, size: 1.8 });
    }
  };
}
