// The new look: a low camera with real depth, soft blur near and far, sunbeams, glow and warmer colours. A choice in the settings.
// It draws the same island as the usual view, with the hero in it, and finishes the picture by itself.
import * as THREE from 'three';
import { SUN } from './plants.js';
import { sees } from './camera.js';
import { inCave } from './world.js';

const FOV = 30,
  NEAR = 1,
  FAR = 420,
  FLAT = 0.62, // how much lower it looks from than the usual view
  HALF = Math.tan((FOV * Math.PI) / 360);
const DEPTH = `uniform sampler2D tD; uniform ivec2 fine;
  float far(ivec2 p){ float d = texelFetch(tD, p * fine + fine / 2, 0).r; return d >= .99999 ? 400. : 2. * ${FAR}. * ${NEAR}. / (${FAR + NEAR}. - (d * 2. - 1.) * ${FAR - NEAR}.); }`;
export function deepView(U) {
  const camera = new THREE.PerspectiveCamera(FOV, 1, NEAR, FAR),
    flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    target = (filter, depthBuffer = false) =>
      new THREE.WebGLRenderTarget(4, 4, { minFilter: filter, magFilter: filter, depthBuffer, type: THREE.HalfFloatType }),
    clean = target(THREE.NearestFilter), // the picture at one dot a pixel, with how far off each dot is
    soft = target(THREE.LinearFilter), // the same, out of focus
    glow = target(THREE.LinearFilter),
    spare = target(THREE.LinearFilter);
  let raw = null; // the picture as first drawn, with several samples in every dot
  camera.layers.enable(1); // the hero
  // Where he is well behind something, every other sample shows him as a flat shape, so that he is never lost.
  const ghost = new THREE.ShaderMaterial({
    depthFunc: THREE.GreaterDepth,
    depthWrite: false,
    vertexShader: 'void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); p.z += 2.2; gl_Position = projectionMatrix * p; }',
    fragmentShader:
      'void main(){ if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.) > .5) discard; gl_FragColor = vec4(.95, .82, .52, 1.); }',
  });
  const V = {
    focus: { value: 20 },
    ray: { value: new THREE.Vector2() },
    beams: { value: 0 },
    blur: { value: 1 },
    wide: { value: 1 },
    turn: { value: 0 },
    look: { value: new THREE.Vector2() }, // how far above level the middle of the picture is, and half its height
    hurt: { value: 0 },
    size: { value: new THREE.Vector2() },
  };
  const pass = (body, uniforms) => {
    const m = new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: { uTime: U.uTime, uNight: U.uNight, uWarm: U.uWarm, uRain: U.uRain, uCave: U.uCave, uDive: U.uDive, ...V, ...uniforms },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
        fragmentShader: `uniform float uTime, uNight, uWarm, uRain, uCave, uDive, focus, beams, blur, wide, turn, hurt; uniform vec2 ray, look, size; varying vec2 vUv;\n${body}`,
      }),
      scene = new THREE.Scene();
    scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m));
    scene.children[0].frustumCulled = false;
    return { scene, u: m.uniforms };
  };
  const image = () => ({ value: null });
  // One dot a pixel: the samples are averaged, so that nothing crawls, and far things fade into the sky.
  const tidy = pass(
    `${DEPTH} uniform sampler2D tC;
    vec3 sky(float y){ float up = look.x + (y - .5) * 2. * look.y;
      vec3 low = mix(mix(vec3(.62, .86, .98), vec3(1., .72, .50), uWarm), vec3(.12, .18, .36), uNight), high = mix(mix(vec3(.26, .60, .92), vec3(.45, .42, .70), uWarm), vec3(.03, .05, .15), uNight);
      vec3 c = mix(low, high, smoothstep(-.06, .34, up)); return mix(c, vec3(dot(c, vec3(.3, .59, .11))) * vec3(.86, .92, .98), uRain * .7); }
    void main(){ ivec2 p = ivec2(gl_FragCoord.xy); vec3 k = sky(vUv.y), all = vec3(0.); float z = far(p);
      for (int x = 0; x < fine.x; x++) for (int y = 0; y < fine.y; y++) { vec4 c = texelFetch(tC, p * fine + ivec2(x, y), 0); float d = texelFetch(tD, p * fine + ivec2(x, y), 0).r; all += d >= .99999 ? k : min(c.rgb, vec3(4.)); }
      all /= float(fine.x * fine.y); float haze = smoothstep(focus * 1.25, focus * 4.2 + 10., z) * .78 * (1. - uCave) * (1. - uDive); gl_FragColor = vec4(z > 399. ? all : mix(all, k, haze), z); }`,
    { tC: image(), tD: image(), fine: { value: [1, 1] } },
  );
  // What gives light, and whatever is brightest.
  const bright = pass(
    `${DEPTH} uniform sampler2D tC, tP;
    void main(){ ivec2 p = ivec2(gl_FragCoord.xy) * 4; vec3 s = vec3(0.); for (int x = 0; x < 4; x += 2) for (int y = 0; y < 4; y += 2) { ivec2 q = min(p + ivec2(x, y), ivec2(size) - 1); vec4 c = texelFetch(tC, q * fine, 0), t = texelFetch(tP, q, 0); float l = max(t.r, max(t.g, t.b)); s += t.rgb * (smoothstep(.72, 1.05, l) * .5 + (t.a < 399. ? (1. - clamp(c.a, 0., 1.)) * 1.6 : 0.)); } gl_FragColor = vec4(s / 4., 1.); }`,
    { tC: image(), tP: image(), tD: image(), fine: { value: [1, 1] } },
  );
  const smear = pass(
    'uniform sampler2D t; uniform vec2 way; void main(){ vec3 s = vec3(0.); float n = 0.; for (int i = -6; i <= 6; i++) { float w = exp(-float(i * i) / 14.); s += texture2D(t, vUv + way * float(i)).rgb * w; n += w; } gl_FragColor = vec4(s / n, 1.); }',
    { t: image(), way: { value: new THREE.Vector2() } },
  );
  const ROUND = 'float round_(float z){ z = min(z, 200.); return clamp(abs(1. / z - 1. / focus) * focus * 1.05 - .2, 0., 1.) * blur; }';
  // Out of focus: each dot is spread over a disc, wider the further it is from the hero. What is sharp does not leak into it.
  const lens = pass(
    `uniform sampler2D t; ${ROUND}
    void main(){ vec4 o = texture2D(t, vUv); float own = round_(o.a), widest = own; vec3 all = vec3(0.); float n = 0.;
      for (int i = 0; i < 30; i++) { float r = sqrt((float(i) + .5) / 30.), a = float(i) * 2.39996; vec4 c = texture2D(t, vUv + vec2(cos(a), sin(a) * wide) * r * .0062); float b = round_(c.a);
        float w = c.a > o.a - 1. ? step(r, own + .12) * smoothstep(0., .3, b) + .02 : step(r, b) * smoothstep(0., .3, b); if (c.a < o.a - 1. && b > r) widest = max(widest, b * .9); w *= 1. + dot(c.rgb, vec3(.33)); all += c.rgb * w; n += w; }
      gl_FragColor = vec4(n > .7 ? all / n : o.rgb, widest); }`,
    { t: image() },
  );
  const last = pass(
    `uniform sampler2D tP, tS, tG;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    float wave(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(hash(vec2(i, 3.)), hash(vec2(i + 1., 3.)), f); }
    void main(){ vec4 p = texture2D(tP, vUv), s = texture2D(tS, vUv); vec3 c = mix(p.rgb, s.rgb, blur * smoothstep(.08, .34, s.a));
      c += texture2D(tG, vUv).rgb * mix(.5, 1.05, max(uNight, uCave));
      vec2 d = vec2(vUv.x - ray.x, (vUv.y - ray.y) / wide); float a = atan(d.x, -d.y) + turn, shaft = wave(a * 26. + uTime * .03) * .6 + wave(a * 61. - uTime * .05 + 7.) * .4;
      shaft = smoothstep(.52, .95, shaft) * smoothstep(1.35, .1, length(d)) * smoothstep(focus * .55, focus * 1.5, min(p.a, 90.));
      c += shaft * beams * mix(mix(vec3(1., .93, .72), vec3(1., .62, .32), uWarm), vec3(.16, .22, .4), uNight);
      float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, 1.1); c *= mix(mix(vec3(.93, .99, 1.06), vec3(1.05, 1.01, .94), smoothstep(.15, .75, l)), vec3(1.), uNight * .6); c /= 1. + max(vec3(0.), c - .82) * .7;
      vec2 q = vUv - .5; float edge = dot(q, q); c *= 1. - edge * .62; c = mix(c, c * vec3(1.05, .42, .4), hurt * smoothstep(.1, .5, edge)); gl_FragColor = vec4(clamp(c, 0., 1.), 1.); }`,
    { tP: image(), tS: image(), tG: image() },
  );
  let flat = 1,
    clear = true,
    due = 0;
  const way = new THREE.Vector3();
  return {
    camera,
    // Puts the camera in its place: as low as it can be with the hero still in sight. ppu: pixels per unit where he stands.
    aim(at, p, yaw, pitch, ppu, W, H, dt) {
      if ((due -= dt) <= 0) {
        due = 0.1;
        clear = !inCave(p.x, p.y + 0.5, p.z) && p.mode !== 'dive' && sees(p.x, p.y, p.z, yaw, pitch * FLAT);
      }
      flat += ((clear ? FLAT : 1) - flat) * (1 - Math.exp(-dt * (clear ? 1.4 : 3.2)));
      const low = pitch * flat,
        away = H / (2 * HALF * ppu);
      way.set(Math.sin(yaw) * Math.cos(low), Math.sin(low), Math.cos(yaw) * Math.cos(low));
      camera.aspect = W / H;
      camera.position.copy(at).addScaledVector(way, away);
      camera.lookAt(at);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      U.uRight.value.setFromMatrixColumn(camera.matrixWorld, 0);
      U.uUp.value.setFromMatrixColumn(camera.matrixWorld, 1);
      V.focus.value = away;
      V.wide.value = W / H;
      V.look.value.set(-low, (FOV * Math.PI) / 360);
      // The beams fall from wherever the sun is, and are gone when it is behind you.
      const side = SUN.x * Math.cos(yaw) - SUN.z * Math.sin(yaw),
        ahead = -SUN.x * Math.sin(yaw) - SUN.z * Math.cos(yaw);
      V.ray.value.set(0.5 + side * 1.1, 1.25);
      V.beams.value = 0.22 * Math.min(1, Math.max(0, ahead + 0.75)) * (1 - U.uRain.value) * (1 - U.uCave.value) * (1 - U.uDive.value);
      V.turn.value = yaw * 0.5;
      return low;
    },
    size(W, H, fine) {
      const w = W * fine[0],
        h = H * fine[1];
      if (raw?.width === w && raw.height === h) return;
      raw?.dispose();
      raw = new THREE.WebGLRenderTarget(w, h, {
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType),
      });
      for (const t of [clean, soft]) t.setSize(W, H);
      for (const t of [glow, spare]) t.setSize(Math.ceil(W / 4), Math.ceil(H / 4));
      V.size.value.set(W, H);
    },
    draw(renderer, scene, { fine, blur, hurt }) {
      const go = (p, to) => {
        renderer.setRenderTarget(to);
        renderer.render(p.scene, flatCam);
      };
      V.blur.value = blur ? 1 : 0;
      V.hurt.value = hurt;
      renderer.setRenderTarget(raw);
      renderer.render(scene, camera);
      camera.layers.set(1);
      scene.overrideMaterial = ghost;
      renderer.autoClear = scene.matrixWorldAutoUpdate = false;
      renderer.render(scene, camera);
      renderer.autoClear = scene.matrixWorldAutoUpdate = true;
      scene.overrideMaterial = null;
      camera.layers.enable(0);
      for (const p of [tidy, bright]) {
        p.u.tC.value = raw.texture;
        p.u.tD.value = raw.depthTexture;
        p.u.fine.value = fine;
      }
      go(tidy, clean);
      bright.u.tP.value = clean.texture;
      go(bright, glow);
      for (const [from, to, x, y] of [
        [glow, spare, 1, 0],
        [spare, glow, 0, 1],
        [glow, spare, 2.5, 0],
        [spare, glow, 0, 2.5],
      ]) {
        smear.u.t.value = from.texture;
        smear.u.way.value.set(x / glow.width, y / glow.height);
        go(smear, to);
      }
      lens.u.t.value = clean.texture;
      if (blur) go(lens, soft);
      last.u.tP.value = clean.texture;
      last.u.tS.value = blur ? soft.texture : clean.texture;
      last.u.tG.value = glow.texture;
      go(last, null);
    },
  };
}
