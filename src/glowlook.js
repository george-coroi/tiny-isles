// Draws the glow rocks, the glowstones that fall out, and loose bits: chips, splashes, sparkles.
import * as THREE from 'three';
import { material, col, U, COMMON, alight } from './look.js';
import { rocks, shards, HITS } from './glow.js';
import { Shape, crystal, M, V, tones } from './life.js';
import { gradient, height, noise, rng, CAVE } from './world.js';

const TAU = Math.PI * 2,
  r = rng(3),
  UP = V(0, 1, 0);

// ---- Bits: little squares, each a few art pixels wide, all in one draw ----
const MAX = 260;
export class Bits {
  constructor(scene) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
    g.setAttribute('spot', this.at);
    g.setAttribute('tint', this.tint);
    g.instanceCount = 0;
    this.g = g;
    this.list = [];
    const m = (this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: U,
        vertexShader: `${COMMON} attribute vec4 spot; attribute vec3 tint; varying vec3 vC; void main(){ vC = tint; vec3 p = spot.xyz + (uRight * position.x + uUp * position.y) * spot.w / uPpu; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); if (spot.y > uCut) gl_Position = vec4(2., 2., 2., 1.); }`,
        fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.); }',
      }),
    ));
    m.frustumCulled = false;
    scene.add(m);
  }
  add(x, y, z, { hues, out = 1, up = 2, pull = 10, life = 0.7, size = 2, way = r() * TAU }) {
    if (this.list.length >= MAX) this.list.shift();
    this.list.push({
      x,
      y,
      z,
      vx: Math.cos(way) * out,
      vy: up,
      vz: Math.sin(way) * out,
      pull,
      life,
      age: 0,
      size,
      c: col(hues[Math.floor(r() * hues.length)]),
    });
  }
  spray(n, x, y, z, o) {
    for (let k = 0; k < n; k++)
      this.add(x + (r() - 0.5) * (o.wide || 0.5), y + (r() - 0.5) * 0.3, z + (r() - 0.5) * (o.wide || 0.5), {
        ...o,
        out: (o.out ?? 1) * (0.4 + r()),
        up: (o.up ?? 2) * (0.5 + r() * 0.8),
        life: (o.life ?? 0.7) * (0.6 + r() * 0.7),
        size: (o.size ?? 2) * (0.6 + r() * 0.8),
      });
  }
  update(dt) {
    const L = (this.list = this.list.filter((b) => (b.age += dt) < b.life));
    L.forEach((b, i) => {
      b.vy -= b.pull * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      this.at.setXYZW(i, b.x, b.y, b.z, Math.max(1, Math.round(b.size * (1 - (b.age / b.life) ** 2))));
      this.tint.setXYZ(i, b.c.r, b.c.g, b.c.b);
    });
    this.g.instanceCount = L.length;
    this.at.needsUpdate = this.tint.needsUpdate = true;
  }
}

// A knobbly boulder with light in its cracks and a few crystals pushing through.
function lump() {
  const s = new Shape(),
    ico = new THREE.IcosahedronGeometry(1, 2),
    p = ico.attributes.position,
    lit = [],
    a = V(),
    b = V(),
    c = V(),
    n = V(),
    push = (v) => v.multiplyScalar(0.86 + noise(v.x * 1.7 + 9, v.y * 1.7 + v.z * 2.3) * 0.3).setY(Math.max(-0.72, v.y * 0.92));
  for (let i = 0; i < p.count; i += 3) {
    [a, b, c].forEach((v, k) => push(v.fromBufferAttribute(p, i + k)));
    n.copy(b).sub(a).cross(c.clone().sub(a)).normalize();
    for (const v of [a, b, c]) {
      s.pos.push(v.x, v.y, v.z);
      s.nor.push(n.x, n.y, n.z);
      s.col.push(1, 1, 1);
      s.idx.push(s.idx.length);
      lit.push(0);
    }
  }
  const ICE = tones('#157a7c', '#3fd0b4', '#b4f8dc', '#ffffff');
  for (const [x, z, lean, h] of [
    [0.12, 0.1, 0.12, 0.5],
    [-0.42, 0.25, -0.55, 0.36],
    [0.5, -0.12, 0.7, 0.34],
    [-0.1, -0.5, -0.1, 0.3],
    [0.3, 0.52, 0.4, 0.28],
    [-0.62, -0.28, -0.9, 0.26],
  ]) {
    const from = s.pos.length / 3;
    s.add(crystal(h, 0.13, 0.2), M(x, 0.62 - Math.hypot(x, z) * 0.42, z, z * 0.9, 0, -lean), (l, m) => ICE(0.2 + l.y * 0.9 + m.z * 0.2));
    for (let k = from; k < s.pos.length / 3; k++) lit.push(1);
  }
  const g = s.geometry();
  g.setAttribute('lit', new THREE.Float32BufferAttribute(lit, 1));
  return g;
}
const rockMaterial = (wide) => {
  const m = material(
    { vertexColors: true },
    {
      vertexHead: 'attribute float lit; varying float vLit; varying vec3 vL; varying vec3 vN;',
      world: 'vLit = lit; vL = position; vN = normal;',
      head: 'varying float vLit; varying vec3 vL; varying vec3 vN; uniform float uWide;',
      colour: `{ float t = .62 + (vn(vL.xz * 2.6 + vL.y * 2.) - .5) * .4, pulse = .5 + .5 * sin(uTime * 1.7 + modelPhase(vW));
      float net = min(abs(vn(vL.xy * 1.25 + vL.z * .9 + 3.) - .5), abs(vn(vL.zy * 1.3 - vL.x * .8 + 40.) - .5));
      vec3 c = shade(5., t); float glow = 0.;
      if (vLit > .5) { c = vColor; glow = .75; } else if (net < uWide) { c = texelFetch(uLeaves, ivec2(int(net < uWide * .5 ? 5. + pulse * 1.6 : 3. + pulse), 11), 0).rgb; glow = .95; } else if (net < uWide * 1.7) c = shade(5., .1);
      diffuseColor.rgb = c * (1. - glow * .75); totalEmissiveRadiance += c * glow; }`,
    },
  );
  m.userData.uniforms = { uWide: { value: wide } };
  return m;
};

export function buildGlow(scene, bits) {
  const geo = lump(),
    looks = [0.15, 0.105, 0.066].map(rockMaterial),
    CHIPS = ['#444a5a', '#5f6470', '#7d807f', '#3fd0b4', '#b4f8dc'],
    MOTES = ['#e0fff0', '#7deccb', '#3fd0b4'],
    DUST = ['#dcc08a', '#c4a878', '#8fb745', '#5a983e'];
  // Light on the ground round each one, in clean steps.
  const pool = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2),
    shine = new THREE.ShaderMaterial({
      uniforms: U,
      transparent: true,
      depthWrite: false,
      vertexShader: `${COMMON} varying vec3 vL; varying vec3 vW; void main(){ vL = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `${COMMON} varying vec3 vL; varying vec3 vW; void main(){ if (vW.y > uCut) discard; float d = length(vL.xz) + (vn(floor(vW.xz * 20.) / 20. * 3.) - .5) * .2; float k = step(d, .92) + step(d, .72) + step(d, .52); if (k < .5) discard; gl_FragColor = vec4(.40, .96, .80, k * (.19 + .02 * sin(uTime * 1.7 + modelPhase(vW)))); }`,
    });
  const all = rocks.map((b, i) => {
    const m = new THREE.Mesh(geo, looks[2]),
      l = new THREE.Mesh(pool, shine);
    m.castShadow = m.receiveShadow = true;
    m.rotation.y = i * 2.4;
    scene.add(m, l);
    const [gx, gz] = b.y === CAVE.floor ? [0, 0] : gradient(b.x, b.z, height, 0.8);
    l.position.set(b.x, b.y + 0.1, b.z);
    l.quaternion.setFromUnitVectors(UP, V(-gx, 1, -gz).normalize());
    l.scale.setScalar(2.1);
    return { b, m, l, was: { on: b.on, hits: b.hits, fall: b.fall }, size: 0 };
  });
  // The stones: cut gems that spin.
  const gemShape = new Shape(),
    GEM = tones('#1fa89c', '#7deccb', '#e0fff0', '#ffffff');
  {
    const ring = (k) => V(Math.cos((k / 6) * TAU) * 0.62, Math.sin(k * 2.1) * 0.06, -Math.sin((k / 6) * TAU) * 0.62);
    for (let k = 0; k < 6; k++)
      for (const [y, f] of [
        [1.05, 1],
        [-0.85, -1],
      ]) {
        const A = f > 0 ? ring(k) : ring(k + 1),
          B = f > 0 ? ring(k + 1) : ring(k),
          T = V(0, y, 0),
          n = B.clone().sub(A).cross(T.clone().sub(A)).normalize(),
          c = GEM(((k * 5) % 6) / 6 + f * 0.12);
        for (const v of [A, B, T]) {
          gemShape.pos.push(v.x, v.y, v.z);
          gemShape.nor.push(n.x, n.y, n.z);
          gemShape.col.push(c.r, c.g, c.b);
          gemShape.idx.push(gemShape.idx.length);
        }
      }
  }
  const gemGeo = gemShape.geometry(),
    gemLook = alight(new THREE.MeshBasicMaterial({ vertexColors: true })),
    gems = Array.from({ length: 18 }, () => {
      const m = new THREE.Mesh(gemGeo, gemLook);
      m.castShadow = true;
      m.visible = false;
      m.scale.setScalar(0.27);
      scene.add(m);
      return m;
    });

  return (time, dt, player) => {
    for (const o of all) {
      const { b, m, l, was } = o,
        y = b.y + 0.48 + b.fall;
      if (was.on && (b.hits < was.hits || !b.on)) {
        const end = !b.on;
        bits.spray(end ? 26 : 9, b.x, b.y + 0.7, b.z, {
          hues: CHIPS,
          out: end ? 3.4 : 2,
          up: end ? 5 : 3.4,
          pull: 15,
          life: 0.75,
          size: end ? 4 : 3,
        });
        if (end) bits.spray(14, b.x, b.y + 0.8, b.z, { hues: MOTES, out: 1.4, up: 1.8, pull: 1, life: 1.2, size: 3 });
      }
      if (was.fall > 0 && b.fall <= 0) {
        bits.spray(16, b.x, b.y + 0.2, b.z, { hues: DUST, out: 2.6, up: 2.2, pull: 7, life: 0.7, size: 4 });
        o.squash = 1;
      }
      if (b.on && b.fall > 0 && r() < dt * 40)
        bits.add(b.x + (r() - 0.5) * 0.6, y + 0.3, b.z + (r() - 0.5) * 0.6, {
          hues: MOTES,
          out: 0.3,
          up: 1,
          pull: 0.5,
          life: 0.8,
          size: 3,
        });
      if (b.on && b.fall <= 0 && Math.abs(b.x - player.x) + Math.abs(b.z - player.z) < 26 && r() < dt * 1.1)
        bits.add(b.x + (r() - 0.5), b.y + 0.8, b.z + (r() - 0.5), { hues: MOTES, out: 0.15, up: 0.7, pull: -0.1, life: 1.6, size: 2 });
      was.on = b.on;
      was.hits = b.hits;
      was.fall = b.fall;
      m.visible = b.on;
      l.visible = b.on && b.fall < 6;
      if (!b.on) {
        o.size = b.fall > 0 ? 1 : 0;
        continue;
      }
      o.squash = Math.max(0, (o.squash || 0) - dt * 4);
      m.material = looks[Math.max(0, Math.min(2, b.hits - 1))];
      const shake = Math.max(0, 0.3 - b.hurt) / 0.3,
        sq = o.squash * 0.25,
        k = b.r * 1.3;
      m.position.set(b.x + Math.sin(b.hurt * 60) * shake * 0.08, y - sq * 0.25, b.z + Math.cos(b.hurt * 47) * shake * 0.05);
      m.scale.set(k * (1 + sq), k * (1 - sq), k * (1 + sq));
      if (b.fall > 0) {
        m.rotation.x = b.fall * 0.7;
        m.rotation.z = b.fall * 0.4;
      } else m.rotation.x = m.rotation.z = 0;
    }
    gems.forEach((m, i) => {
      const s = shards[i];
      m.visible = !!s && s.y < U.uCut.value;
      if (s) {
        m.position.set(s.x, s.y + 0.12 + Math.sin(time * 3 + s.seed) * 0.05, s.z);
        m.rotation.y = time * 3.4 + s.seed;
        if (r() < dt * 7) bits.add(s.x, s.y + 0.2, s.z, { hues: MOTES, out: 0.2, up: 0.4, pull: 0.2, life: 0.6, size: 2 });
      }
    });
  };
}
