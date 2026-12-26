// Makes src/seadata.js: a small copy of every island's shape and trees, to be seen from the raft. Run it again whenever an island changes shape.
//   node tools/bake-sea.mjs
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  N = 168, // points across
  WIDE = 168, // how much of the island that covers
  SUN = [-0.4857, 0.6539, 0.5791]; // as in plants.js
if (process.env.ISLE) {
  const W = await import('../src/world.js'),
    { trees } = await import('../src/trees.js'),
    { LAVA, COLD } = await import('../src/isles.js'),
    { RUNS } = await import('../src/flume.js');
  const high = [],
    kind = [],
    light = [];
  // How much sun gets to a spot: land and the heads of trees stand in the way.
  const heads = trees
      .filter((t) => !['fern', 'banana', 'dwarf'].includes(t.kind))
      .map((t) => ({
        x: t.x + Math.cos(t.lean) * t.bend,
        z: t.z + Math.sin(t.lean) * t.bend,
        y: t.y + t.h + (t.kind === 'palm' ? 0 : 0.9),
        r: { palm: 1.9, giant: 3.6, pine: 1.3 }[t.kind] || 2.2 * t.s,
      })),
    cells = new Map();
  for (const h of heads)
    for (let i = -1; i < 2; i++)
      for (let j = -1; j < 2; j++) {
        const k = Math.floor(h.x / 6) + i + ',' + (Math.floor(h.z / 6) + j);
        (cells.get(k) || cells.set(k, []).get(k)).push(h);
      }
  const sunny = (x, y, z) => {
    for (let d = 0.8; d < 34; d += d < 8 ? 0.8 : 1.6) {
      const X = x + SUN[0] * d,
        Y = y + 0.2 + SUN[1] * d,
        Z = z + SUN[2] * d;
      if (W.height(X, Z) > Y) return 0;
      for (const h of cells.get(Math.floor(X / 6) + ',' + Math.floor(Z / 6)) || [])
        if ((X - h.x) ** 2 + ((Y - h.y) * 1.3) ** 2 + (Z - h.z) ** 2 < h.r * h.r * 0.8) return 0.25;
    }
    return 1;
  };
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const x = (i / (N - 1) - 0.5) * WIDE,
        z = (j / (N - 1) - 0.5) * WIDE,
        h = W.bare(x, z),
        w = W.waterAt(x, z),
        wet = h < w - 0.05 && w > 0.5;
      high.push(Math.max(0, Math.min(255, Math.round(((wet ? w : h) + 6) * 7))));
      const k =
          (Math.round((Math.max(-W.HALF, Math.min(W.HALF, z)) + W.HALF) * W.RES) * W.GN +
            Math.round((Math.max(-W.HALF, Math.min(W.HALF, x)) + W.HALF) * W.RES)) *
          4,
        q = W.splat;
      // The rows of the ground colours: 0 sand, 1 grass, 2 jungle, 3 path, 4 rock. Then 5 lake, 6 lava, 7 ice.
      kind.push(
        wet
          ? LAVA
            ? 6
            : 5
          : COLD && W.onIce(x, z)
            ? 7
            : q[k] > 127
              ? 0
              : q[k + 2] > 127
                ? 3
                : q[k + 3] > 140
                  ? 4
                  : q[k + 1] > 127
                    ? 2
                    : 1,
      );
      light.push(h < -1 ? 255 : Math.round(sunny(x, Math.max(h, w), z) * 255));
    }
  const two = (v) => Math.round(v * 100) / 100,
    b64 = (l) => Buffer.from(l).toString('base64');
  process.stdout.write(
    JSON.stringify({
      high: b64(high),
      kind: b64(kind),
      light: b64(light),
      trees: trees.map((t) => [
        t.kind,
        two(t.x),
        two(t.z),
        two(t.y),
        two(t.h),
        two(t.s),
        two(t.lean),
        two(t.bend),
        sunny(t.x, t.y + t.h + 0.6, t.z) ? 0 : 1,
      ]),
      rocks: W.boulders.map((o) => [two(o.x), two(o.z), two(o.y), two(o.r), two(o.h)]),
      houses: W.HOUSES.map(([x, z, a, w]) => [x, z, two(W.bare(x, z)), a, w]),
      huts: W.HUTS.map(([x, z]) => [x, z]),
      stones: [
        ...W.STONES.map(([x, z]) => [two(x), two(z), two(W.bare(x, z)), 2.6]),
        ...W.pillars.map(([x, z, h]) => [x, z, two(W.bare(x, z)), h]),
      ],
      camp: [W.SPAWN.x, W.SPAWN.z, two(W.bare(W.SPAWN.x, W.SPAWN.z))],
      flumes: RUNS.map((u) => u.pts.filter((_, i) => i % 3 === 0).map((q) => [two(q.x), two(q.y), two(q.z)])),
    }),
  );
} else {
  const { ISLES } = await import('../src/isles.js'),
    out = {};
  for (const id of Object.keys(ISLES)) {
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], {
      env: { ...process.env, ISLE: id },
      encoding: 'utf8',
      maxBuffer: 1e8,
    });
    if (r.status) throw new Error(id + ': ' + r.stderr);
    out[id] = JSON.parse(r.stdout);
  }
  fs.writeFileSync(
    path.join(here, '../src/seadata.js'),
    `// Made by tools/bake-sea.mjs. Do not edit by hand.\nexport const POINTS = ${N},\n  WIDE = ${WIDE};\nexport const FAR_ISLES = ${JSON.stringify(out)};\n`,
  );
  console.log('baked', Object.keys(out).join(', '), fs.statSync(path.join(here, '../src/seadata.js')).size, 'bytes');
}
