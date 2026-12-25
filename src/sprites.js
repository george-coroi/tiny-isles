// Every leaf, blade and flower is painted here, dot by dot, into one sheet. Red = tone 0-7, green = use the plant's second colour.
import * as THREE from 'three';
import { rng } from './world.js';
import { COLD } from './isles.js';

const SIZE = 512,
  data = new Uint8Array(SIZE * SIZE * 4),
  r = rng(77);
export const ART = {}; // name -> list of { w, h (dots), uv: [u0, v0, u1, v1] }
let X = 1,
  Y = 1,
  tall = 0;
function paint(name, w, h, draw) {
  if (X + w + 1 > SIZE) {
    X = 1;
    Y += tall + 1;
    tall = 0;
  }
  const ox = X,
    oy = Y;
  X += w + 1;
  tall = Math.max(tall, h);
  draw(
    (x, y, tone, alt = 0) => {
      x = Math.round(x);
      y = Math.round(y);
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const k = ((oy + y) * SIZE + ox + x) * 4;
      data[k] = (Math.max(0, Math.min(7, tone)) / 7) * 255;
      data[k + 1] = alt ? 255 : 0;
      data[k + 3] = 255;
    },
    w,
    h,
  );
  (ART[name] ||= []).push({ w, h, uv: [ox / SIZE, oy / SIZE, (ox + w) / SIZE, (oy + h) / SIZE] });
}
const times = (n, f) => {
  for (let i = 0; i < n; i++) f(i);
};

// One leaf: pointed oval, lit along its upper edge, with a dark line under it.
function leaf(d, cx, cy, angle, L, W, tone, alt = 0) {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  for (const [dy, dark] of [
    [1, 1],
    [0, 0],
  ])
    for (let y = -L - 1; y <= L + 1; y++)
      for (let x = -L - 1; x <= L + 1; x++) {
        const u = (x * c + y * s) / L,
          v = -x * s + y * c;
        if (Math.abs(u) > 1 || Math.abs(v) > W * (1 - u * u) + 0.2) continue;
        const up = v * (c >= 0 ? 1 : -1);
        d(cx + x, cy + y + dy, dark ? tone - 2.2 : tone + (up < -W * 0.3 ? 1 : up > W * 0.45 ? -0.8 : 0) + (u > 0.5 ? 0.5 : 0), alt);
      }
}
// A clump of leaves: dark underneath, brighter ones laid on top.
function clump(n, L, W, spread, bottom, top) {
  return (d, w, h) => {
    const list = [];
    times(n, () => {
      const a = r() * 6.283,
        k = Math.sqrt(r()) * spread;
      list.push([w / 2 + Math.cos(a) * k, h / 2 + Math.sin(a) * k * 0.9]);
    });
    list.sort((a, b) => b[1] - a[1]);
    for (const [x, y] of list) {
      const f = 1 - y / h,
        side = x < w / 2 ? -1 : 1;
      leaf(
        d,
        x,
        y,
        side > 0 ? 0.5 + (r() - 0.5) : 2.64 + (r() - 0.5),
        L * (0.8 + r() * 0.4),
        W,
        bottom + (top - bottom) * f + (r() - 0.5) * 1.3,
      );
    }
  };
}
times(5, () => paint('broad', 38, 38, clump(30, 5.6, 2.3, 13, 1.4, 5.2)));
times(5, () => paint('small', 34, 34, clump(58, 3.1, 1.4, 13.2, 1.3, 5.4)));

// Palm frond: a pale rib with leaflets sweeping towards the tip.
times(2, () =>
  paint('frond', 100, 34, (d, w, h) => {
    const m = h / 2;
    for (const s of [-1, 1])
      for (let x = 3; x < w - 2; x += 2.6) {
        const f = x / w,
          len = Math.sin(Math.min(1, (f + 0.08) * 3.2) * 1.57) * (1 - f ** 4 * 0.75) * 16.5,
          sweep = 0.75 + f * 0.7,
          j = r() * 1.6;
        for (let k = 0; k < len - j; k += 0.5) {
          const px = x + k * sweep,
            py = m + s * k * (1 - k * 0.006),
            t = (s < 0 ? 4.6 : 3.4) + (Math.floor(x / 2.6) % 2 ? 0.9 : -0.7) + (k / len) * 0.9 - (k < 2 ? 1.6 : 0);
          d(px, py, t);
          if (k < len * 0.72) d(px + 1, py, t - 1.1);
        }
      }
    for (let x = 0; x < w - 4; x++) {
      d(x, m, 6 - x / w);
      d(x, m + 1, 3);
    }
  }),
);
// Banana leaf: broad, glossy, torn at the edge.
times(2, () =>
  paint('banana', 84, 32, (d, w, h) => {
    const m = h / 2,
      tears = Array.from({ length: 7 }, () => [10 + r() * 66, r() < 0.5 ? -1 : 1]);
    for (let x = 0; x < w; x++) {
      const f = x / w,
        W = Math.sin(Math.pow(f, 0.62) * 3.1416) ** 0.75 * 14.5;
      for (let y = -16; y <= 16; y++) {
        const a = Math.abs(y);
        if (a > W) continue;
        const lean = x - a * 0.5;
        if (tears.some(([t, s]) => s === Math.sign(y) && Math.abs(lean - t) < 1 && a > W * 0.35)) continue;
        d(x, m + y, (y < 0 ? 4.7 : 3.3) + (Math.floor(lean / 2) % 3 === 0 ? 0.9 : 0) - (a > W - 1.3 ? 1 : 0) + (a < 3 ? -0.7 : 0));
      }
      d(x, m, 6.6);
      if (x < w * 0.7) d(x, m + 1, 4);
    }
  }),
);
times(2, () =>
  paint('fern', 58, 26, (d, w, h) => {
    const m = h / 2;
    for (const s of [-1, 1])
      for (let x = 2; x < w - 1; x += 2) {
        const f = x / w,
          len = Math.sin(Math.min(1, (f + 0.12) * 2.6) * 1.57) * (1 - f ** 1.6) * 13.5;
        for (let k = 0; k < len; k += 0.6)
          d(x + k * 0.55, m + s * k, (s < 0 ? 4.8 : 3.2) + (Math.floor(x / 2) % 2 ? 0.7 : -0.6) - (k < 1.5 ? 1 : 0) + k / len);
      }
    for (let x = 0; x < w - 2; x++) d(x, m, 5.6);
  }),
);
// Big jungle leaves with deep cuts, one for each way they can lean. The stem starts at the bottom middle.
times(5, (i) =>
  paint('monstera', 66, 38, (d, w, h) => {
    const turn = (i - 2) * 0.56,
      c = Math.cos(turn),
      s = Math.sin(turn),
      at = (u, v) => [w / 2 + s * v + c * u, h - 1 - c * v + s * u]; // v runs up the leaf, u across it
    for (let v = 0; v < 12; v += 0.5) {
      const [x, y] = at(0, v);
      d(x, y, 2.6);
    }
    for (let v = 8; v < 33; v += 0.45)
      for (let u = -13; u <= 13; u += 0.45) {
        const f = (v - 8) / 25,
          W = Math.sin(Math.pow(f, 0.62) * 3.1416) * 11.5,
          a = Math.abs(u);
        if (a > W || (f < 0.1 && a < 1.2)) continue;
        const slot = (v - a * 0.75 + 60) % 5.4;
        if (slot < 1.7 && a > 3.4) continue;
        const [x, y] = at(u, v);
        d(
          x,
          y,
          (u * c < 0 ? 5.2 : 3.4) +
            f * 0.8 +
            (slot > 4.2 ? 0.8 : slot < 2.5 && a > 2 ? -1.4 : 0) +
            (a < 0.7 ? 1.2 : 0) -
            (a > W - 1 ? 1.3 : 0),
        );
      }
  }),
);
// Grass: curved blades, dark at the root and light at the tip.
const blades = (n, low, high, top) => (d, w, h) =>
  times(n, (i) => {
    let x = w * (0.22 + (0.56 * (i + r())) / n);
    const L = h * (low + r() * (high - low)),
      bend = (x / w - 0.5) * 1.5 + (r() - 0.5) * 0.9,
      t0 = 1.6 + r() * 1.2;
    for (let y = 0; y < L; y++) {
      const f = y / L;
      d(x, h - 1 - y, t0 + f * (top - t0) + (f > 0.86 ? 0.8 : 0));
      if (f < 0.55) d(x + 1, h - 1 - y, t0 - 0.7 + f * (top - t0));
      x += bend * f * 0.75;
    }
  });
times(6, () => paint('tuft', 24, 24, blades(11, 0.45, 0.98, 5.6)));
times(6, () => paint('short', 16, 11, blades(7, 0.4, 1, 5.4)));
times(3, () =>
  paint('reed', 20, 46, (d, w, h) => {
    blades(8, 0.5, 0.92, 5)(d, w, h);
    times(2, (i) => {
      const x = 6 + i * 7 + r() * 3,
        t = 5 + r() * 10;
      for (let y = t; y < h; y++) d(x, y, 3.4);
      for (let y = t - 1; y < t + 9; y++) {
        d(x - 1, y, 3, 1);
        d(x, y, 2, 1);
        d(x + 1, y, 1, 1);
      }
    });
  }),
);
times(4, (i) =>
  paint('flower', 16, 20, (d, w, h) => {
    blades(5, 0.2, 0.45, 4)(d, w, h);
    times(2 + (i & 1), (k) => {
      const x = 3.5 + k * 4.5 + r() * 2,
        y = 4 + r() * 6;
      for (let q = y; q < h; q++) d(x, q, 3);
      for (const [a, b, t] of [
        [-1, 0, 4.5],
        [1, 0, 4],
        [0, -1, 5.5],
        [0, 1, 3],
        [-2, 0, 3.4],
        [2, 0, 3.2],
        [0, -2, 4.6],
        [-1, -1, 5],
        [1, -1, 4.6],
      ])
        d(x + a, y + b, t, 1);
      d(x, y, 7, 1);
    });
  }),
);
times(2, () =>
  paint('bloom', 13, 13, (d) => {
    times(5, (k) => {
      const a = k * 1.257 - 1.57;
      leaf((x, y, t) => d(x, y, t, 1), 6 + Math.cos(a) * 3, 6 + Math.sin(a) * 3, a, 3.2, 1.9, 4 + (k === 0 || k > 3 ? 1 : 0), 1);
    });
    d(6, 6, 2, 1);
    d(6, 5, 7);
    d(7, 4, 7);
  }),
);
// Hanging creepers.
times(4, () =>
  paint('vine', 22, 76, (d, w, h) =>
    times(4, (i) => {
      let x = 3 + i * 5 + r() * 2;
      const L = h * (0.4 + r() * 0.6);
      for (let y = 0; y < L; y++) {
        x += Math.sin(y * 0.16 + i * 2) * 0.22;
        d(x, y, 1.4);
        if (y % 5 < 1) {
          const s = ((y / 5) | 0) % 2 ? 1 : -1;
          leaf(d, x + s * 2.4, y + 1.5, s > 0 ? 0.7 : 2.44, 3, 1.5, 4.6 - (y / h) * 1.8 + (r() - 0.5) * 1.4);
        }
      }
    }),
  ),
);
times(3, (i) =>
  paint('lily', 30, 18, (d, w, h) => {
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const u = (x - w / 2 + 0.5) / (w / 2 - 1),
          v = (y - h / 2 + 0.5) / (h / 2 - 1),
          k = Math.hypot(u, v),
          a = Math.atan2(v, u);
        if (k > 1 || (Math.abs(a - 0.9 - i) < 0.2 && k > 0.15)) continue;
        d(x, y, 4.3 - v * 0.9 + (k > 0.84 ? (v < 0 ? 1.3 : -1.8) : 0) + (Math.abs((a * 2.6) % 1) < 0.16 ? -0.9 : 0));
      }
    if (i === 1)
      times(9, (k) => {
        const a = -0.2 - k * 0.33;
        leaf((x, y, t) => d(x, y, t, 1), 15 + Math.cos(a) * 3.4, 7 + Math.sin(a) * 3, a, 3.4, 1.3, 4.5 + (k % 2), 1);
      });
  }),
);
times(2, () =>
  paint('shroom', 18, 16, (d, w, h) =>
    [
      [5, 7, 4],
      [12, 4, 5],
      [15, 10, 2.6],
    ].forEach(([x, y, R]) => {
      for (let q = y; q < h; q++) {
        d(x, q, 5, 1);
        d(x - 1, q, 4, 1);
      }
      for (let b = 0; b <= R * 0.8; b++)
        for (let a = -R; a <= R; a++)
          if ((a / R) ** 2 + (1 - b / (R * 0.8)) ** 2 * 0.9 <= 1.02)
            d(x + a, y - R * 0.6 + b, 5.6 - b * 0.7 - (a > 0 ? 0.7 : 0) + (a === -1 && b === 1 ? 2 : 0), 1);
    }),
  ),
);
// Fruit to pick up.
const round = (R, ry) => (d, w, h) => {
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = (x - w / 2 + 0.5) / R,
        v = (y - h / 2 + 0.5) / ry;
      if (u * u + v * v <= 1) d(x, y, 4 - v * 2 - u * 0.9 + (u < -0.2 && u > -0.65 && v < -0.2 && v > -0.7 ? 1.6 : 0));
    }
};
paint('coconut', 12, 12, (d, w, h) => {
  round(5.4, 5.2)(d, w, h);
  d(5, 3, 1);
  d(8, 3, 1);
  d(6, 5, 1);
});
paint('mango', 12, 12, (d, w, h) => {
  round(4.8, 5.4)(d, w, h);
  d(6, 0, 2);
  leaf((x, y, t) => d(x, y, t, 1), 9, 1, 0.3, 3, 1.3, 5, 1);
});
paint('bananas', 14, 13, (d) =>
  times(4, (i) => {
    for (let k = 0; k < 9; k++) {
      const x = 2 + i * 2.6 + Math.sin((k / 8) * 2.6) * 2.2,
        y = 2 + k;
      d(x, y, 5.6 - i * 0.7);
      d(x + 1, y, 4.4 - i * 0.7);
    }
    d(2 + i * 2.6, 1, 1);
    d(3 + i * 2.6, 11, 1.4);
  }),
);
times(4, () => paint('litter', 12, 7, (d) => times(3, () => leaf(d, 2 + r() * 8, 2 + r() * 3, r() * 3, 2.2, 1, 3 + r() * 2))));

// Pine branches: one ring of the tree seen from above and in front. Drooping boughs with snow on their backs and dark needles at the tips.
export const TIERS = [14, 20, 28, 36, 46, 56, 68, 80];
if (COLD)
  for (const wide of TIERS)
    times(2, () =>
      paint('tier' + wide, wide, Math.round(wide * 0.62) + 5, (d, w, h) => {
        const n = Math.max(3, Math.round(w / 10)) | 1,
          mid = (n - 1) / 2,
          boughs = Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.abs(b - mid) - Math.abs(a - mid)); // the front ones last
        for (const i of boughs) {
          const f = (i - mid) / mid,
            tx = w / 2 + f * (w / 2 - 3),
            ty = h - 4 - Math.pow(Math.abs(f), 1.6) * h * 0.34 - r() * 2,
            fat = (w / n) * 0.86,
            snow = 0.5 + r() * 0.24,
            light = f < 0.1 ? 0.5 : -0.35;
          for (let k = 0; k <= h * 2; k++) {
            const t = k / (h * 2),
              x = w / 2 + (tx - w / 2) * t,
              y = 1 + (ty - 1) * Math.pow(t, 1.12),
              half = fat * (t < 0.74 ? 0.3 + t * 0.95 : (1 - t) * 3.85) + 0.4;
            for (let q = -Math.ceil(half); q <= half; q++) {
              const u = q / half,
                white = t > 0.04 && t < snow && u < 0.55;
              d(x + q, y + 1.4, 0.6);
              d(x + q, y, white ? 5.9 + (u < 0 ? 0.6 : 0) + light : u > 0.6 ? 1 : 2.6 + light + (u < -0.2 ? 0.8 : 0));
            }
          }
        }
      }),
    );

export const sheet = (() => {
  const t = new THREE.DataTexture(data, SIZE, SIZE);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();
export const DOTS = 24; // dots per unit: one sprite dot is one screen pixel at the normal zoom
