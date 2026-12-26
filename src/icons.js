// The item pictures: 16 by 16 dots each, drawn with a few warm flat tones and a dark outline in each thing's own colour. Pure drawing, no 3D.
export const DOTS = 16;
// Five tones each: outline, dark, middle, light, shine.
const R = Object.fromEntries(
  Object.entries({
    wood: '3d1c10 80431f b56a30 dd9a4a f8cd80',
    pale: '5a3a1c a8783c d8ac60 f0d08c fff0c0',
    cut: '6b3a1c c08848 e8bc78 f8dca4 fff2cc',
    stone: '2e2b42 5f6280 8f94a8 bcc2c8 eef0e4',
    straw: '5c3d0c b8861c e8bc34 fbe26c fff8b8',
    red: '4a0c1c a81f2c e23f36 ff7a50 ffc890',
    clay: '4c1c18 a04a30 d2734a f0a070 ffd0a4',
    rust: '34181c 7a4030 b06c48 dc9c68 f8d09c',
    coal: '0e0c1a 262338 403d58 6c6a88 b0b2c8',
    copper: '501a10 b04a20 ec7c34 ffb060 ffe4b0',
    iron: '20283c 54647c 8ca0b4 c4d4dc ffffff',
    rose: '3c1c1c 9c4c40 d08878 f4c0a8 fff0e4',
    violet: '32185c 7038b0 a868e8 d8a8ff ffffff',
    yam: '34103c 742c7c a84cb0 d880d4 f8c0f0',
    brown: '2e1410 663418 945428 c08044 e8b478',
    yellow: '5c3408 cc8410 fcc420 ffe858 fffcc0',
    orange: '5c1c08 d04c14 fc8c20 ffbc48 ffeea0',
    green: '0c3024 1f6c38 44a83c 90d844 d8f888',
    leaf: '10301c 2c6c2c 5c9c30 9ccc4c dcf09c',
    teal: '0c3444 187880 30b4a8 78e4c4 e0fff0',
    blue: '182450 345ca0 5c94d8 9cccf4 f0fcff',
    cream: '583828 b88c6c e8c8a0 fcecc8 fffef0',
    white: '383c5c 9498bc d0d4e4 f0f4f8 ffffff',
    olive: '2c2410 6c5c24 a08c3c d0bc64 f4e8a4',
    slate: '14182c 38445c 5c6c80 8c9ca8 c8d4d4',
    black: '0c0818 2c2444 4c4070 8070ac dcd0ff',
    pink: '581c34 c04870 f080a0 ffb4c0 ffe8e4',
    fire: '781c08 e8480c ff9018 ffd43c fffcc8',
  }).map(([k, v]) => [k, v.split(' ').map((h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)))]),
);

function sheet() {
  let g = new Array(DOTS * DOTS).fill(null);
  const T = [0.2, 0.52, 0.8],
    put = (x, y, ramp, tone) => {
      if (x >= 0 && y >= 0 && x < DOTS && y < DOTS) g[y * DOTS + x] = { ramp, tone };
    },
    step = (v) => (v < T[0] ? 1 : v < T[1] ? 2 : v < T[2] ? 3 : 4),
    each = (f) => {
      for (let y = 0; y < DOTS; y++) for (let x = 0; x < DOTS; x++) f(x, y);
    };
  const rim = (a, x, y, d) => {
      for (const [i, j] of d) {
        const X = x + i,
          Y = y + j;
        if (X >= 0 && Y >= 0 && X < DOTS && Y < DOTS && a[Y * DOTS + X]) return a[Y * DOTS + X];
      }
      return null;
    },
    NEXT = [
      [0, 1],
      [1, 0],
      [-1, 0],
      [0, -1],
    ];
  const s = {
    // A rounded blob lit from the top left. a: tilt.
    e(cx, cy, rx, ry, ramp, a = 0, lift = 0) {
      const c = Math.cos(a),
        n = Math.sin(a);
      each((x, y) => {
        const X = x - cx,
          Y = y - cy,
          u = (X * c + Y * n) / rx,
          v = (Y * c - X * n) / ry,
          r = u * u + v * v;
        if (r <= 1) {
          const z = Math.sqrt(1 - r),
            wx = u * c - v * n,
            wy = u * n + v * c;
          put(x, y, ramp, step(0.36 - wx * 0.42 - wy * 0.55 + z * 0.22 + lift));
        }
      });
      return s;
    },
    // A line of some thickness through points, lit along its upper left edge. w may be a list, one for each point.
    l(pts, w, ramp, lift = 0) {
      const W = Array.isArray(w) ? w : pts.map(() => w),
        best = new Map();
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, ay] = pts[i],
          [bx, by] = pts[i + 1],
          dx = bx - ax,
          dy = by - ay,
          L = dx * dx + dy * dy;
        each((x, y) => {
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)),
            ox = x - ax - dx * t,
            oy = y - ay - dy * t,
            d = Math.hypot(ox, oy),
            h = (W[i] + (W[i + 1] - W[i]) * t) / 2;
          if (d <= h + 0.02 && (!best.has(x + y * DOTS) || best.get(x + y * DOTS)[0] > d))
            best.set(x + y * DOTS, [d, h < 0.9 ? 0.5 + lift : 0.48 + lift - ((ox + oy * 1.2) / Math.max(1, h)) * 0.38]);
        });
      }
      for (const [k, [, v]] of best) put(k % DOTS, (k / DOTS) | 0, ramp, step(v));
      return s;
    },
    // A flat face. tone 1 dark to 4 shine.
    p(pts, ramp, tone = 2) {
      each((x, y) => {
        let inn = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const [a, b] = pts[i],
            [c, d] = pts[j];
          if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) inn = !inn;
        }
        if (inn) put(x, y, ramp, tone);
      });
      return s;
    },
    b(x0, y0, w, h, ramp, tone = 2) {
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) put(x, y, ramp, tone);
      return s;
    },
    d(ramp, tone, ...at) {
      for (const [x, y] of at) put(x, y, ramp, tone);
      return s;
    },
    x(cx, cy, rx, ry) {
      each((x, y) => {
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) g[y * DOTS + x] = null;
      });
      return s;
    },
    cut(f) {
      each((x, y) => {
        if (f(x, y)) g[y * DOTS + x] = null;
      });
      return s;
    },
    // Draws something on top with its own outline round it.
    on(f) {
      const under = g;
      g = new Array(DOTS * DOTS).fill(null);
      f(s);
      const top = g;
      g = under;
      each((x, y) => {
        const k = y * DOTS + x,
          n = top[k] || (under[k] && rim(top, x, y, NEXT));
        if (n) g[k] = top[k] || { ramp: n.ramp, tone: 0 };
      });
      return s;
    },
    done() {
      const px = new Uint8ClampedArray(DOTS * DOTS * 4);
      each((x, y) => {
        const k = y * DOTS + x,
          q = g[k],
          n = q ? null : rim(g, x, y, NEXT),
          c = q ? R[q.ramp][q.tone] : n && R[n.ramp][0];
        if (c) px.set([...c, 255], k * 4);
      });
      return px;
    },
  };
  return s;
}
const fish = (back, belly, fin, more) => (s) => {
  s.p(
    [
      [4.5, 8],
      [0.8, 4],
      [2.4, 8.4],
      [0.8, 12.6],
    ],
    fin,
    2,
  )
    .d(fin, 3, [2, 6], [2, 7])
    .p(
      [
        [6, 5.5],
        [8, 2.6],
        [11, 5.5],
      ],
      fin,
      2,
    )
    .e(8.6, 8.4, 5.4, 3.5, back, 0, 0.06)
    .cut((x, y) => false);
  for (let x = 5; x < 13; x++) s.d(belly, x < 8 ? 2 : 3, [x, 11]);
  s.d(belly, 3, [6, 10], [7, 10], [8, 10], [9, 10])
    .d(fin, 2, [8, 9], [9, 10], [8, 10])
    .d('white', 4, [11, 7], [12, 7])
    .d('coal', 1, [12, 7], [12, 8]);
  more?.(s);
};
const bowl = (soup, more) => (s) => {
  s.e(7.5, 8, 6.4, 5.8, 'wood', 0, -0.05)
    .cut((x, y) => y < 7)
    .on((q) => q.e(7.5, 6.6, 6.4, 2.5, 'pale'))
    .e(7.5, 6.6, 5.2, 1.7, soup, 0, 0.1);
  more(s);
  s.d('wood', 1, [5, 13], [6, 13], [7, 13], [8, 13], [9, 13], [10, 13]);
};
const haft = (s, x = 11, y = 4) =>
    s.l(
      [
        [2.6, 13],
        [x, y],
      ],
      1.7,
      'wood',
      0.05,
    ),
  axe = (T) => (s) => {
    haft(s, 11.4, 3.2);
    s.on((q) =>
      q
        .p(
          [
            [7.4, 2.2],
            [10, 1.4],
            [12.5, 4.2],
            [13.6, 6.8],
            [11.4, 9.6],
            [9.2, 9.8],
            [9.8, 6.8],
          ],
          T,
          2,
        )
        .d(T, 3, [8, 3], [9, 2], [10, 2], [9, 3], [10, 3], [10, 4], [11, 4])
        .d(T, 4, [13, 6], [12, 8], [11, 9], [12, 7], [10, 9]),
    );
    s.d('red', 2, [8, 6], [9, 6], [9, 5]).d('red', 1, [8, 7]);
  };
const pick = (T) => (s) => {
  haft(s, 11, 4.4);
  s.on((q) =>
    q.l(
      [
        [3.2, 3.8],
        [6.4, 2],
        [10.6, 2.8],
        [13, 5.6],
        [13.4, 10.8],
      ],
      [0.8, 2.2, 3, 2.2, 0.8],
      T,
      0.1,
    ),
  );
  s.d('red', 2, [10, 5], [9, 5]).d('red', 3, [10, 4]);
};
const ore = (T) => (s) => {
  s.e(7.4, 8.6, 6, 5.2, 'stone', 0, -0.2).d('stone', 1, [4, 11], [5, 12], [9, 6], [10, 6], [3, 8]);
  for (const [x, y, r] of [
    [5, 6.6, 2],
    [10.2, 8.6, 2.2],
    [6.2, 11.2, 1.5],
  ])
    s.on((q) => q.e(x, y, r, r, T, 0, -0.06));
};
const bar = (T) => (s) =>
  s
    .p(
      [
        [1, 9.5],
        [4.5, 5.5],
        [14.4, 5.5],
        [11.6, 9.5],
      ],
      T,
      3,
    )
    .p(
      [
        [1, 9],
        [11.4, 9],
        [11.4, 13.4],
        [1, 13.4],
      ],
      T,
      2,
    )
    .p(
      [
        [11, 9.6],
        [14.6, 5.4],
        [14.6, 9.4],
        [11, 13.6],
      ],
      T,
      1,
    )
    .d(T, 4, [2, 9], [3, 9], [4, 9], [5, 9], [6, 9], [6, 6], [7, 6], [8, 6])
    .d(T, 1, [3, 11], [4, 11], [5, 11], [6, 11], [7, 11], [8, 11]);
const charm = (T) => (s) => {
  s.l(
    [
      [7.5, 7],
      [3.6, 5.4],
      [4, 2.4],
      [7.5, 1.4],
      [11, 2.4],
      [11.4, 5.4],
      [7.5, 7],
    ],
    1,
    'wood',
  );
  s.on((q) => q.e(7.5, 10, 3.6, 4, T, 0, 0.05));
  s.d(T, 4, [6, 8], [6, 9], [7, 8]).d('yellow', 2, [7, 6], [8, 6]).d('yellow', 3, [7, 5]);
};

const DRAW = {
  stick: (s) =>
    s
      .l(
        [
          [2.6, 12.6],
          [6, 9.4],
          [9, 7.4],
          [13, 3],
        ],
        [1.6, 2.2, 2, 1.4],
        'wood',
        0.12,
      )
      .l(
        [
          [8, 8],
          [11.6, 9.4],
        ],
        1.2,
        'wood',
        0.1,
      )
      .l(
        [
          [6, 9],
          [5.4, 5.6],
        ],
        1.1,
        'wood',
        0.1,
      )
      .d('leaf', 3, [5, 4], [6, 4])
      .d('leaf', 2, [4, 4])
      .d('wood', 1, [5, 11], [8, 9], [11, 6]),
  stone: (s) => {
    s.e(6.6, 8, 5.4, 4.8, 'stone', 0.2).d('stone', 1, [7, 9], [8, 10], [8, 9], [4, 9]);
    s.on((q) => q.e(11.4, 11.2, 2.8, 2.3, 'stone'));
    s.d('stone', 4, [4, 5], [5, 4], [10, 10]);
  },
  fibre: (s) => {
    for (const [x, y, m] of [
      [1.6, 5, 4],
      [4.2, 2, 6],
      [11, 1.6, 9],
      [13.6, 4.6, 11],
      [7.6, 1, 7.5],
    ])
      s.l(
        [
          [7.5, 13],
          [m, 8],
          [x, y],
        ],
        [1.8, 1.7, 0.9],
        'straw',
        x < 8 ? 0.1 : -0.05,
      );
    s.l(
      [
        [6, 13.2],
        [9, 13.2],
      ],
      1.6,
      'straw',
      -0.2,
    );
    s.on((q) => q.b(5, 9, 5, 2, 'red', 2).d('red', 3, [5, 9], [6, 9], [7, 9]));
  },
  clay: (s) => {
    s.e(7.4, 9.8, 6, 3.9, 'clay');
    s.on((q) => q.e(8.6, 6.4, 3.5, 2.7, 'clay', 0, 0.05));
    s.d('clay', 1, [4, 11], [5, 11], [10, 11], [11, 10]).d('clay', 4, [7, 5], [3, 8]);
  },
  metal: (s) => {
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4 + 0.39;
      s.l(
        [
          [7.5, 7.5],
          [7.5 + Math.cos(a) * 6.3, 7.5 + Math.sin(a) * 6.3],
        ],
        2.1,
        'rust',
      );
    }
    s.e(7.5, 7.5, 4.9, 4.9, 'rust', 0, 0.06).x(7.5, 7.5, 2, 2).d('teal', 2, [4, 9], [10, 5], [5, 10]);
  },
  wood: (s) => {
    s.l(
      [
        [4, 10.6],
        [10.6, 6.6],
      ],
      6.2,
      'wood',
    ).d('wood', 1, [4, 8], [5, 8], [6, 7], [5, 11], [6, 11], [7, 10], [8, 9], [9, 9], [3, 11]);
    s.on((q) => q.e(11.2, 6.4, 2.3, 3.3, 'cut', -0.45, 0.1));
    s.d('cut', 1, [11, 6], [12, 7], [11, 8], [10, 6]).d('cut', 2, [11, 7]);
  },
  lichen: (s) => {
    s.e(7.5, 10.6, 6.4, 3.8, 'stone', 0, -0.05);
    s.on((q) => q.e(4.6, 8.2, 3, 2.2, 'olive', 0, 0.25).e(10, 7.4, 3.4, 2.6, 'olive', 0, 0.3).e(7.4, 5.4, 2.8, 2.2, 'cream', 0, 0.05));
    s.d('orange', 3, [4, 7], [9, 6], [12, 8]).d('orange', 2, [5, 8], [10, 7]);
  },
  berry: (s) => {
    s.l(
      [
        [7.5, 1.6],
        [7.5, 6],
      ],
      1.4,
      'green',
    )
      .e(11.4, 3.4, 2.6, 1.7, 'leaf', -0.5, 0.1)
      .e(3.8, 3.6, 2.6, 1.7, 'leaf', 0.5, 0.1);
    for (const [x, y] of [
      [4.6, 8],
      [10.4, 8],
      [7.5, 11.4],
    ])
      s.on((q) => q.e(x, y, 3, 3, 'red', 0, 0.05));
    s.d('red', 4, [3, 7], [9, 7], [6, 10]);
  },
  wool: (s) => {
    for (const [x, y, w] of [
      [4.6, 9.6, 3.6],
      [10.8, 9.8, 3.6],
      [7.6, 6.2, 4],
      [7.6, 11, 3.6],
    ])
      s.e(x, y, w, w * 0.86, 'cream', 0, 0.04);
    s.d('cream', 2, [6, 8], [7, 9], [9, 8], [10, 7], [4, 11], [12, 11]).d('cream', 1, [8, 9], [5, 12]);
  },
  coat: (s) => {
    s.l(
      [
        [4, 4],
        [2, 11],
      ],
      3,
      'rust',
      -0.1,
    ).l(
      [
        [11, 4],
        [13, 11],
      ],
      3,
      'rust',
      -0.2,
    );
    s.on((q) =>
      q
        .p(
          [
            [4, 3],
            [11.4, 3],
            [12.4, 14.4],
            [3, 14.4],
          ],
          'rust',
          2,
        )
        .b(4, 4, 2, 9, 'rust', 3)
        .b(3, 13, 10, 2, 'cream', 3),
    );
    s.on((q) => q.e(7.5, 3.2, 4.4, 2.2, 'cream', 0, 0.15));
    s.d('yellow', 3, [8, 7], [8, 10])
      .d('rust', 1, [7, 6], [7, 7], [7, 8], [7, 9], [7, 10], [7, 11], [7, 12])
      .d('cream', 3, [1, 12], [2, 12], [13, 12], [14, 12]);
  },
  berrytea: bowl('red', (s) => s.d('leaf', 3, [5, 6], [6, 5]).d('red', 4, [9, 6]).d('red', 1, [10, 7], [7, 7])),
  armchair: (s) => {
    s.b(3, 12, 2, 3, 'wood', 1).b(11, 12, 2, 3, 'wood', 1).e(7.5, 5.6, 5, 5, 'cream', 0, 0.02).b(3, 6, 10, 6, 'cream', 2);
    s.on((q) => q.e(3, 8.8, 2.2, 2.6, 'cream', 0, 0.1).b(1, 9, 4, 4, 'cream', 2)).on((q) =>
      q.e(12.4, 8.8, 2.2, 2.6, 'cream', 0, 0.05).b(11, 9, 4, 4, 'cream', 2),
    );
    s.on((q) => q.b(5, 9, 6, 3, 'red', 3).b(5, 11, 6, 1, 'red', 2));
  },
  fountain: (s) => {
    s.e(7.5, 12, 6.8, 3, 'stone', 0, -0.05).e(7.5, 11.2, 5.2, 1.9, 'blue', 0, 0.3);
    s.on((q) => q.e(4.8, 7, 2.8, 2.6, 'stone', 0, 0.05).e(10.4, 7, 2.8, 2.6, 'stone', 0, -0.1).e(7.4, 3.6, 3.4, 2.6, 'stone', 0, 0.1));
    s.b(6, 3, 3, 8, 'teal', 3).b(6, 3, 1, 8, 'teal', 4).d('teal', 4, [5, 11], [9, 11], [7, 12]);
  },
  mosspot: (s) => {
    s.p(
      [
        [3.4, 9.4],
        [12, 9.4],
        [10.8, 14.6],
        [4.6, 14.6],
      ],
      'clay',
      (x) => (x < 8 ? 3 : 2),
    )
      .on((q) => q.e(7.6, 7, 4.4, 4.2, 'leaf', 0, 0.12))
      .d('coal', 1, [6, 7], [6, 8], [9, 7], [9, 8])
      .d('leaf', 4, [8, 2], [9, 1], [10, 1], [10, 2])
      .d('leaf', 2, [8, 3]);
  },
  goldacorn: (s) => {
    s.e(7.6, 9.4, 4.4, 5.6, 'yellow', 0, 0.05)
      .on((q) => q.e(7.6, 5.4, 5.6, 3.2, 'wood', 0, 0.05))
      .d('wood', 1, [7, 2], [8, 1])
      .d('wood', 4, [5, 5], [8, 4], [10, 6])
      .d('white', 4, [6, 9]);
  },
  coral: (s) => {
    for (const [a, b, l] of [
      [[2, 4], [5, 8], 0.1],
      [[13, 3], [10, 8], -0.05],
      [[7.4, 1.4], [7.6, 8], 0.05],
    ])
      s.l([[7.5, 14], b, a], [2.6, 2.2, 1.6], 'pink', l);
    s.l(
      [
        [4.6, 7.4],
        [2, 9],
      ],
      1.4,
      'pink',
      0.1,
    )
      .l(
        [
          [10.4, 7],
          [13.4, 8.4],
        ],
        1.4,
        'pink',
      )
      .l(
        [
          [7.5, 5],
          [10, 3],
        ],
        1.3,
        'pink',
      )
      .d('white', 4, [2, 4], [13, 3], [7, 1], [2, 9], [13, 8], [10, 3]);
  },
  wheel: (s) => {
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      s.l(
        [
          [7.5, 7.5],
          [7.5 + Math.cos(a) * 6.8, 7.5 + Math.sin(a) * 6.8],
        ],
        1.2,
        'wood',
        0.1,
      );
    }
    s.on((q) => q.e(7.5, 7.5, 5.2, 5.2, 'wood', 0, 0.1).x(7.5, 7.5, 3.2, 3.2));
    for (let k = 0; k < 4; k++)
      s.l(
        [
          [7.5 - Math.cos((k * Math.PI) / 4) * 3, 7.5 - Math.sin((k * Math.PI) / 4) * 3],
          [7.5 + Math.cos((k * Math.PI) / 4) * 3, 7.5 + Math.sin((k * Math.PI) / 4) * 3],
        ],
        1,
        'wood',
        0.1,
      );
    s.on((q) => q.e(7.5, 7.5, 1.6, 1.6, 'yellow', 0, 0.2));
  },
  flippers: (s) => {
    for (const [x, l] of [
      [4, 0.1],
      [10.6, -0.05],
    ])
      s.on((q) =>
        q
          .p(
            [
              [x - 1.4, 2],
              [x + 1.6, 2],
              [x + 3.4, 13],
              [x + 1, 14.4],
              [x - 1, 13],
              [x - 3, 14.2],
            ],
            'teal',
            2,
          )
          .l(
            [
              [x, 3],
              [x + 0.4, 12],
            ],
            1,
            'teal',
            0.4,
          ),
      );
    s.d('coal', 2, [3, 2], [4, 2], [5, 2], [10, 2], [11, 2], [9, 2]).d('teal', 1, [6, 12], [12, 12]);
  },
  coal: (s) => {
    s.p(
      [
        [1.5, 10],
        [3.6, 4.6],
        [8, 2.6],
        [12.4, 5.4],
        [13.8, 10.6],
        [10, 13.6],
        [4, 13.4],
      ],
      'coal',
      2,
    )
      .p(
        [
          [3.6, 4.6],
          [8, 2.6],
          [9, 6.6],
          [5.4, 8],
        ],
        'coal',
        3,
      )
      .p(
        [
          [9, 6.6],
          [12.6, 5.4],
          [13.8, 10.6],
          [10.4, 11],
        ],
        'coal',
        1,
      )
      .p(
        [
          [5, 9.4],
          [9.4, 10.6],
          [8, 13.6],
          [4, 13.4],
        ],
        'coal',
        1,
      )
      .d('coal', 4, [5, 5], [6, 4], [7, 4], [5, 6], [4, 10]);
  },
  copper: ore('copper'),
  iron: ore('rose'),
  copperbar: bar('copper'),
  ironbar: bar('iron'),
  crystal: (s) => {
    const c = (x, y, w, h, lean) =>
      s.on((q) =>
        q
          .p(
            [
              [x - w, y],
              [x - w + lean, y - h * 0.62],
              [x + lean * 1.6, y - h],
              [x + w + lean, y - h * 0.62],
              [x + w, y],
            ],
            'violet',
            2,
          )
          .p(
            [
              [x - w, y],
              [x - w + lean, y - h * 0.62],
              [x + lean * 1.6, y - h],
              [x + lean * 0.8, y],
            ],
            'violet',
            3,
          ),
      );
    c(3.6, 13.5, 1.7, 7, -1);
    c(12, 13.5, 1.7, 8, 1);
    c(7.6, 14, 2.5, 13, 0);
    s.d('violet', 4, [6, 5], [6, 6], [7, 3], [6, 7], [3, 9], [12, 8]);
  },
  coconut: (s) => {
    s.e(7.5, 8, 6, 6, 'brown')
      .d('brown', 0, [6, 5], [9, 5], [7, 7], [8, 7])
      .d('brown', 1, [4, 9], [5, 11], [8, 12], [10, 10], [11, 8], [3, 7], [7, 10])
      .d('brown', 4, [4, 4], [5, 3]);
  },
  banana: (s) => {
    s.on((q) =>
      q.l(
        [
          [7.6, 2.6],
          [9.4, 6.4],
          [13, 9],
        ],
        [1.6, 3.4, 1.4],
        'yellow',
        -0.12,
      ),
    );
    s.on((q) =>
      q.l(
        [
          [6.6, 2.6],
          [6.6, 8],
          [11.6, 12.2],
        ],
        [1.6, 3.6, 1.4],
        'yellow',
        0,
      ),
    );
    s.on((q) =>
      q.l(
        [
          [5.6, 2.6],
          [3, 8],
          [6, 13],
        ],
        [1.6, 3.6, 1.4],
        'yellow',
        0.12,
      ),
    );
    s.d('brown', 2, [6, 1], [7, 1], [7, 2], [6, 2]).d('brown', 1, [13, 9], [12, 13], [6, 14]);
  },
  mango: (s) => {
    s.e(7.4, 9.2, 5.8, 4.9, 'orange', -0.35, 0.06)
      .d('red', 2, [11, 9], [11, 10], [10, 11], [11, 8], [12, 8])
      .d('red', 3, [10, 9], [10, 10], [9, 11])
      .l(
        [
          [8, 4],
          [8.4, 2],
        ],
        1.1,
        'brown',
      );
    s.on((q) =>
      q.p(
        [
          [8.6, 3],
          [11, 0.6],
          [14.6, 1.4],
          [12, 4.2],
        ],
        'green',
        2,
      ),
    );
    s.d('green', 3, [10, 2], [11, 2], [12, 2]);
  },
  bream: fish('blue', 'white', 'blue'),
  parrotfish: fish('teal', 'pink', 'orange', (s) => s.d('pink', 2, [9, 6], [9, 7], [9, 8]).d('yellow', 3, [10, 6], [10, 8])),
  carp: fish('olive', 'cream', 'rust', (s) => s.d('olive', 1, [6, 7], [8, 7], [7, 8], [9, 8])),
  snapper: fish('red', 'cream', 'red'),
  flyingfish: fish('teal', 'white', 'blue', (s) =>
    s
      .p(
        [
          [7, 7],
          [11.5, 0.6],
          [12.6, 2.4],
          [10, 7.4],
        ],
        'blue',
        3,
      )
      .p(
        [
          [6, 7],
          [8, 0.8],
          [9.4, 1.6],
          [8.6, 7],
        ],
        'blue',
        2,
      ),
  ),
  emberperch: fish('orange', 'yellow', 'red', (s) => s.d('coal', 1, [6, 6], [6, 7], [8, 6], [8, 7], [10, 6], [10, 7])),
  grouper: fish('coal', 'slate', 'coal', (s) => s.d('slate', 3, [6, 7], [8, 8], [10, 9])),
  char: fish('slate', 'white', 'teal', (s) => s.d('white', 4, [6, 7], [8, 6], [9, 8], [7, 8])),
  petalfish: fish('pink', 'white', 'pink', (s) => s.d('white', 4, [7, 7], [9, 7])),
  lanternfish: fish('blue', 'coal', 'blue', (s) =>
    s.d('coal', 1, [12, 4], [13, 3], [14, 3]).d('yellow', 4, [15, 4], [14, 4], [15, 5], [14, 5]),
  ),
  eel: (s) => {
    s.l(
      [
        [1.5, 11.5],
        [4, 8.4],
        [7, 10.6],
        [10, 7.4],
        [13, 5.4],
      ],
      [1.2, 2, 2.6, 2.8, 2.6],
      'teal',
    )
      .d('white', 4, [13, 5], [5, 8], [9, 9])
      .d('coal', 1, [14, 5])
      .d('yellow', 4, [7, 11], [11, 7], [3, 9]);
  },
  squid: (s) => {
    s.p(
      [
        [8, 0.6],
        [12, 5],
        [11, 9],
        [5, 9],
        [4, 5],
      ],
      'pink',
      (x) => (x < 8 ? 3 : 2),
    )
      .p(
        [
          [2.4, 4.4],
          [5, 2.4],
          [5, 5.6],
        ],
        'pink',
        2,
      )
      .p(
        [
          [13.6, 4.4],
          [11, 2.4],
          [11, 5.6],
        ],
        'pink',
        1,
      );
    for (const [a, b] of [
      [5.4, 4],
      [7, 6.6],
      [9, 9.4],
      [10.6, 12],
    ])
      s.l(
        [
          [a, 9],
          [b, 14.4],
        ],
        [1.4, 0.9],
        'pink',
      );
    s.d('white', 4, [6, 7], [10, 7]).d('coal', 1, [6, 8], [10, 8]);
  },
  ray: (s) => {
    s.p(
      [
        [8, 2],
        [15, 8],
        [8, 12],
        [1, 8],
      ],
      'brown',
      (x, y) => (y < 7 ? 3 : 2),
    )
      .l(
        [
          [8, 11],
          [9, 15.4],
        ],
        [1.2, 0.6],
        'brown',
      )
      .d('cream', 3, [6, 7], [10, 7], [8, 9], [5, 9], [11, 9])
      .d('coal', 1, [7, 4], [9, 4]);
  },
  goldcarp: fish('yellow', 'cream', 'red', (s) => s.d('white', 4, [6, 6], [7, 6]).d('orange', 2, [6, 8], [8, 8], [7, 9])),
  catfish: (s) => {
    fish('slate', 'cream', 'slate')(s);
    s.l(
      [
        [13, 9],
        [14.4, 11.6],
      ],
      0.8,
      'slate',
    ).l(
      [
        [12, 11],
        [12, 13.4],
      ],
      0.8,
      'slate',
    );
  },
  grilled: (s) => {
    s.p(
      [
        [0.6, 10],
        [4, 5],
        [11, 4.6],
        [15, 10],
        [11, 14],
        [4, 14],
      ],
      'green',
      2,
    )
      .d('green', 1, [3, 12], [4, 12], [11, 12], [12, 11])
      .d('green', 3, [3, 8], [2, 9]);
    s.on((q) => {
      fish('rust', 'copper', 'rust')(q);
      q.d('brown', 0, [6, 6], [6, 7], [7, 8], [9, 5], [9, 6], [10, 7], [10, 8]);
    });
  },
  shell: (s) => {
    s.e(7.5, 8, 6.4, 6, 'cream', 0, 0.1).cut((x, y) => y > 12 || y - 4 > 15 - Math.abs(x - 7.5) * 1.5);
    for (const [x, y] of [
      [2.6, 6],
      [5.2, 3],
      [9.8, 3],
      [12.4, 6],
    ])
      s.l(
        [
          [7.5, 12.6],
          [x, y],
        ],
        0.9,
        'pink',
        -0.1,
      );
    s.on((q) => q.b(5, 12, 6, 2, 'pink', 2).d('pink', 3, [5, 12], [6, 12], [7, 12]));
  },
  pearl: (s) => {
    s.e(7.5, 5.6, 6.2, 4.2, 'slate', 0, 0.1).e(7.5, 6.6, 4.8, 3, 'pink', 0, -0.05);
    s.on((q) => q.e(7.5, 11, 6.2, 2.9, 'slate', 0, 0.12));
    s.on((q) => q.e(7.5, 8.4, 2.7, 2.7, 'white', 0, 0.3));
    s.d('pink', 4, [8, 10], [9, 9]);
  },
  seagrass: (s) => {
    for (const [a, b, c, l] of [
      [4, 2, 3.6, 0],
      [6.4, 7.6, 5.6, 0.15],
      [9, 7.6, 9.4, -0.05],
      [11, 13, 11.6, 0.1],
    ])
      s.on((q) =>
        q.l(
          [
            [7.5 + (a - 7.5) * 0.4, 14],
            [a, 10],
            [b, 6.4],
            [c, 1.8],
          ],
          [1.8, 2, 1.9, 0.9],
          'green',
          l,
        ),
      );
  },
  mushroom: (s) => {
    s.on((q) =>
      q.l(
        [
          [7.4, 8],
          [7.6, 13.4],
        ],
        3.4,
        'cream',
      ),
    );
    s.on((q) => q.e(7.5, 6.4, 6, 4.6, 'teal', 0, 0.06).cut((x, y) => y > 8));
    s.d('teal', 4, [5, 4], [6, 4], [9, 5], [10, 5], [4, 7], [8, 7]);
    s.on((q) =>
      q
        .e(12, 11, 2.2, 1.7, 'teal', 0, 0.1)
        .cut((x, y) => y > 11)
        .b(11, 12, 2, 2, 'cream', 2),
    );
  },
  pepper: (s) => {
    s.l(
      [
        [5, 4.6],
        [5.4, 9],
        [9, 12.4],
        [13.4, 12.6],
      ],
      [4.4, 4.2, 2.8, 0.7],
      'red',
      0.02,
    ).d('red', 4, [4, 5], [4, 6]);
    s.on((q) =>
      q
        .b(3, 3, 5, 1, 'green', 2)
        .d('green', 3, [3, 3], [4, 3])
        .l(
          [
            [5.4, 3],
            [7, 0.8],
          ],
          1.1,
          'green',
        ),
    );
  },
  yam: (s) => {
    s.e(7.4, 8.4, 6.6, 4, 'yam', -0.5)
      .d('yam', 1, [5, 10], [8, 9], [9, 6], [6, 8], [10, 8])
      .l(
        [
          [12.4, 4.6],
          [14, 2.6],
        ],
        1,
        'leaf',
      )
      .l(
        [
          [2, 12],
          [1, 13.6],
        ],
        0.8,
        'yam',
      );
  },
  pineapple: (s) => {
    s.l(
      [
        [7.5, 6],
        [3.4, 2],
      ],
      1.3,
      'green',
      0.1,
    )
      .l(
        [
          [7.5, 6],
          [11.6, 2],
        ],
        1.3,
        'green',
        -0.1,
      )
      .l(
        [
          [7.5, 6],
          [5.6, 0.8],
        ],
        1.3,
        'green',
        0.1,
      )
      .l(
        [
          [7.5, 6],
          [9.4, 0.8],
        ],
        1.3,
        'green',
      );
    s.on((q) => q.e(7.5, 10, 4.4, 4.7, 'yellow'));
    for (let y = 6; y < 15; y++)
      for (let x = 4; x < 12; x++)
        if ((x + y) % 4 === 0 || (x - y + 16) % 4 === 0)
          if (((x - 7.5) / 4.2) ** 2 + ((y - 10) / 4.5) ** 2 < 0.96) s.d('orange', (x + y) % 4 === 0 ? 1 : 2, [x, y]);
  },
  obsidian: (s) => {
    s.p(
      [
        [2, 13.6],
        [3.4, 6],
        [6.6, 1.4],
        [9.4, 5.6],
        [13, 7.4],
        [13.6, 13.6],
      ],
      'black',
      2,
    )
      .p(
        [
          [3.4, 6],
          [6.6, 1.4],
          [6.8, 9],
          [4, 13.6],
          [2, 13.6],
        ],
        'black',
        3,
      )
      .p(
        [
          [9.4, 5.6],
          [13, 7.4],
          [13.6, 13.6],
          [10, 13.6],
        ],
        'black',
        1,
      )
      .d('black', 4, [5, 4], [6, 3], [5, 5], [4, 7], [10, 7])
      .d('violet', 3, [7, 11], [8, 12]);
  },
  bakedyam: (s) => {
    s.e(7.4, 8.6, 6.6, 4.4, 'rust', -0.35).e(8, 7.6, 4.6, 2.2, 'yam', -0.35, 0.25);
    s.on((q) => q.b(7, 6, 3, 2, 'yellow', 3).d('yellow', 4, [7, 6]));
  },
  skewer: (s) => {
    s.l(
      [
        [1.6, 13.6],
        [13.8, 1.6],
      ],
      1,
      'pale',
    );
    for (const [x, y, T] of [
      [4.6, 10.6, 'rust'],
      [7, 8.2, 'red'],
      [9.2, 6, 'rust'],
      [11.4, 3.8, 'red'],
    ])
      s.on((q) => q.e(x, y, 2, 2, T, 0, 0.12));
  },
  curry: bowl('orange', (s) =>
    s.d('yam', 3, [4, 6], [5, 6]).d('yam', 2, [5, 7]).d('white', 4, [8, 6], [9, 6]).d('red', 2, [10, 7], [11, 6]).d('green', 2, [7, 5]),
  ),
  soup: bowl('teal', (s) => s.d('green', 1, [4, 6], [5, 7], [6, 6]).d('pink', 3, [9, 6], [10, 6]).d('pink', 2, [10, 7])),
  moonflower: (s) => {
    s.l(
      [
        [7.5, 8],
        [8, 14.4],
      ],
      1.4,
      'green',
    ).on((q) =>
      q.l(
        [
          [8, 12],
          [11.6, 10.4],
        ],
        [2, 1],
        'green',
        0.1,
      ),
    );
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3 + 0.5;
      s.on((q) => q.e(7.5 + Math.cos(a) * 3.5, 6 + Math.sin(a) * 3.2, 2.3, 2.1, 'blue', 0, 0.3));
    }
    s.on((q) => q.e(7.5, 6, 1.9, 1.8, 'yellow', 0, 0.3));
    s.d('white', 4, [4, 3], [10, 3], [3, 6]);
  },
  moonsoup: bowl('blue', (s) => s.d('yellow', 3, [6, 6], [7, 6], [7, 7]).d('white', 4, [10, 6], [4, 7]).d('blue', 4, [9, 7], [5, 5])),
  glowsoup: bowl('teal', (s) => s.d('white', 4, [5, 6], [9, 7], [10, 6]).d('teal', 4, [6, 6], [7, 7], [4, 7]).d('cream', 3, [8, 5])),
  salad: (s) => {
    bowl('cream', (q) => q)(s);
    for (const [x, y, T] of [
      [4, 6, 'red'],
      [7.5, 4.8, 'yellow'],
      [11, 6, 'green'],
      [6, 6.8, 'orange'],
      [9.4, 7, 'pink'],
    ])
      s.on((q) => q.e(x, y, 1.6, 1.6, T, 0, 0.15));
  },
  stew: bowl('rust', (s) => s.d('cream', 3, [4, 6], [5, 6], [10, 6]).d('orange', 3, [7, 7], [8, 7]).d('green', 3, [7, 5], [11, 7])),
  axe: axe('stone'),
  copperaxe: axe('copper'),
  blackaxe: axe('black'),
  pick: pick('stone'),
  copperpick: pick('copper'),
  ironpick: pick('iron'),
  emberpick: pick('fire'),
  rod: (s) => {
    s.l(
      [
        [2.6, 13.4],
        [6, 9],
      ],
      2,
      'wood',
      0.05,
    )
      .l(
        [
          [6, 9],
          [12.6, 1.6],
        ],
        1.1,
        'pale',
      )
      .l(
        [
          [13, 2],
          [13.4, 9.6],
        ],
        0.7,
        'white',
      );
    s.on((q) => q.e(6.6, 10.4, 1.6, 1.6, 'iron'));
    s.on((q) => q.e(13, 10.8, 1.3, 1.6, 'red'));
    s.d('white', 4, [13, 10]);
  },
  torch: (s) => {
    s.l(
      [
        [4, 14],
        [7.6, 7.6],
      ],
      2,
      'wood',
      0.05,
    );
    s.on((q) =>
      q.l(
        [
          [7, 8.4],
          [8.6, 6],
        ],
        3,
        'straw',
        -0.2,
      ),
    );
    s.on((q) =>
      q.p(
        [
          [5.6, 6.4],
          [6, 3],
          [8.4, 0.4],
          [9.4, 2.6],
          [11.8, 1.6],
          [12.6, 5.6],
          [10.4, 8],
          [7.4, 8],
        ],
        'fire',
        2,
      ),
    );
    s.d('fire', 3, [8, 3], [8, 4], [9, 4], [9, 5], [8, 6], [9, 6], [10, 5], [8, 5], [10, 6]).d('fire', 4, [9, 5], [9, 6], [8, 5]);
  },
  lantern: (s) => {
    s.l(
      [
        [5, 4],
        [5.4, 1.4],
        [9.6, 1.4],
        [10, 4],
      ],
      0.9,
      'copper',
    );
    s.p(
      [
        [3, 5.5],
        [5.4, 3],
        [9.8, 3],
        [12.2, 5.5],
      ],
      'copper',
      3,
    )
      .b(4, 6, 8, 6, 'yellow', 3)
      .b(3, 12, 10, 2, 'copper', 2)
      .d('copper', 3, [3, 12], [4, 12], [5, 12], [6, 12]);
    for (const x of [3, 12]) s.b(x, 6, 1, 6, 'copper', x < 5 ? 3 : 1);
    s.b(3, 5, 10, 1, 'copper', 1).e(7.5, 9, 2.6, 2.8, 'fire', 0, 0.5).d('white', 4, [7, 8], [7, 9], [8, 9], [8, 10]);
  },
  bench: (s) => {
    s.p(
      [
        [1, 7],
        [3.6, 3.6],
        [14.6, 3.6],
        [12.6, 7],
      ],
      'wood',
      3,
    )
      .b(1, 7, 12, 2, 'wood', 2)
      .d('wood', 4, [4, 4], [5, 4], [6, 4], [7, 4])
      .d('wood', 2, [5, 5], [6, 5], [8, 5], [10, 6], [11, 6])
      .b(2, 9, 2, 5, 'wood', 2)
      .b(10, 9, 2, 5, 'wood', 1)
      .b(13, 7, 1, 5, 'wood', 1)
      .b(4, 11, 6, 1, 'wood', 1);
    s.on((q) =>
      q.b(8, 2, 4, 2, 'iron', 3).l(
        [
          [8, 4],
          [6, 5.6],
        ],
        1,
        'pale',
      ),
    );
  },
  furnace: (s) => {
    s.b(6, 1, 4, 4, 'clay', 2)
      .b(6, 1, 1, 4, 'clay', 3)
      .b(9, 1, 1, 4, 'clay', 1)
      .e(7.5, 9, 6.2, 5.6, 'clay')
      .d('clay', 1, [4, 6], [5, 6], [10, 7], [11, 7], [3, 9], [12, 10], [6, 5])
      .cut((x, y) => y > 13);
    s.on((q) =>
      q
        .b(5, 8, 6, 5, 'coal', 1)
        .cut((x, y) => y === 8 && (x === 5 || x === 10))
        .p(
          [
            [4.8, 13],
            [6, 9.8],
            [7.4, 11.2],
            [8.6, 9],
            [10.6, 13],
          ],
          'fire',
          2,
        )
        .d('fire', 3, [7, 12], [8, 11], [8, 12], [9, 12])
        .d('fire', 4, [8, 12]),
    );
    s.on((q) => {
      for (const x of [1, 4, 7, 10, 13]) q.b(x, 13, 2, 1, 'stone', 3);
    });
  },
  chest: (s) => {
    s.b(1, 7, 14, 7, 'wood', 2)
      .e(7.5, 7, 7, 4.8, 'wood', 0, 0.1)
      .cut((x, y) => y > 13)
      .b(1, 8, 14, 6, 'wood', 2)
      .d(
        'wood',
        1,
        ...[1, 2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 14].flatMap((x) => [
          [x, 13],
          [x, 10],
        ]),
      )
      .b(1, 7, 14, 1, 'wood', 0);
    for (const x of [3, 11]) s.b(x, 3, 2, 11, 'yellow', 2).b(x, 3, 1, 11, 'yellow', 3);
    s.on((q) => q.b(6, 6, 4, 4, 'yellow', 3).d('coal', 1, [7, 8], [8, 8]).d('yellow', 4, [6, 6]));
  },
  pearlcharm: charm('white'),
  tidecharm: charm('teal'),
  windcharm: charm('green'),
  embercharm: charm('fire'),
  stash: (s) => {
    s.b(1, 3, 14, 11, 'wood', 2).b(1, 3, 14, 2, 'wood', 3).b(1, 13, 14, 1, 'wood', 1);
    for (const x of [2, 8]) s.on((q) => q.b(x, 6, 6, 6, 'wood', 3).b(x, 11, 6, 1, 'wood', 2));
    s.d('yellow', 3, [6, 8], [9, 8])
      .d('yellow', 2, [6, 9], [9, 9])
      .d('copper', 2, [1, 3], [14, 3], [1, 13], [14, 13])
      .d('copper', 3, [1, 4], [2, 3], [13, 3], [14, 4]);
  },
  stove: (s) => {
    s.b(11, 0, 2, 6, 'slate', 2).d('slate', 3, [11, 0], [11, 1], [11, 2], [11, 3]);
    s.b(1, 6, 14, 2, 'stone', 3)
      .b(1, 8, 14, 6, 'clay', 2)
      .d('clay', 1, [3, 9], [4, 9], [12, 9], [13, 9], [9, 11], [10, 11], [12, 13], [13, 13]);
    s.on((q) =>
      q
        .b(3, 9, 5, 5, 'coal', 1)
        .p(
          [
            [2.8, 14],
            [4, 11],
            [5.4, 12.4],
            [6.4, 10.6],
            [8, 14],
          ],
          'fire',
          2,
        )
        .d('fire', 3, [5, 13], [6, 12], [6, 13]),
    );
    s.on((q) => q.b(3, 2, 6, 4, 'copper', 2).b(3, 2, 6, 1, 'copper', 3).d('copper', 1, [8, 4], [8, 5], [7, 5]));
    s.d('white', 4, [5, 0], [7, 0], [6, 1]);
  },
  bed: (s) => {
    s.b(1, 3, 2, 11, 'wood', 2)
      .b(13, 7, 2, 7, 'wood', 1)
      .b(3, 7, 10, 5, 'red', 2)
      .b(3, 7, 10, 1, 'red', 3)
      .b(3, 12, 10, 1, 'wood', 1)
      .d('red', 1, [5, 11], [8, 11], [11, 11], [12, 9], [12, 10])
      .d('yellow', 3, [6, 9], [9, 9], [12, 8]);
    s.on((q) => q.b(3, 5, 4, 3, 'white', 3).d('white', 2, [6, 7], [5, 7]));
    s.d('wood', 3, [1, 3], [1, 4], [1, 5]);
  },
  table: (s) => {
    s.on((q) => q.e(7.5, 6, 6.8, 3, 'wood', 0, 0.25));
    s.b(6, 9, 3, 4, 'wood', 1).b(4, 13, 7, 1, 'wood', 1).d('wood', 2, [6, 10], [6, 11], [6, 12]);
    s.on((q) => q.b(6, 3, 3, 3, 'blue', 3))
      .d('pink', 3, [7, 1], [6, 2], [8, 2])
      .d('green', 2, [7, 2]);
  },
  chair: (s) => {
    s.b(4, 1, 2, 13, 'wood', 2)
      .b(10, 1, 2, 7, 'wood', 1)
      .b(4, 2, 8, 1, 'wood', 3)
      .b(6, 4, 4, 1, 'wood', 2)
      .p(
        [
          [3.4, 8.6],
          [5, 6.6],
          [13.4, 6.6],
          [12, 9.6],
          [3.4, 9.6],
        ],
        'wood',
        3,
      )
      .b(10, 10, 2, 4, 'wood', 1)
      .d('wood', 3, [4, 1], [4, 3], [4, 4]);
    s.on((q) => q.b(6, 7, 5, 1, 'red', 3));
  },
  rug: (s) => {
    s.p(
      [
        [3, 3.5],
        [15, 3.5],
        [12.6, 12.5],
        [0.6, 12.5],
      ],
      'red',
      2,
    )
      .p(
        [
          [4.6, 5.5],
          [12.6, 5.5],
          [11, 10.5],
          [3, 10.5],
        ],
        'yellow',
        2,
      )
      .p(
        [
          [6, 6.5],
          [10.8, 6.5],
          [9.8, 9.5],
          [5, 9.5],
        ],
        'blue',
        2,
      )
      .d('white', 4, [7, 8], [8, 8], [8, 7]);
    for (let y = 4; y < 13; y += 2) s.d('cream', 3, [Math.round(2.4 - (y - 4) * 0.27), y], [Math.round(14.4 - (y - 4) * 0.27), y]);
  },
  shelf: (s) => {
    s.b(1, 1, 14, 13, 'wood', 1).b(1, 1, 14, 1, 'wood', 3).b(1, 7, 14, 1, 'wood', 3).b(1, 13, 14, 1, 'wood', 2).b(1, 1, 1, 13, 'wood', 3);
    [
      ['red', 3, 5],
      ['blue', 4, 4],
      ['green', 5, 5],
      ['yellow', 6, 3],
    ].forEach(([T, x, h]) => s.b(x, 7 - h, 1, h, T, 2));
    s.e(11, 4.8, 2, 1.8, 'pink', 0, 0.2);
    s.e(4.6, 10.8, 1.9, 1.9, 'teal', 0, 0.2);
    [
      ['violet', 9, 4],
      ['orange', 10, 3],
      ['blue', 11, 5],
      ['red', 12, 4],
    ].forEach(([T, x, h]) => s.b(x, 13 - h, 1, h, T, 2));
  },
  plant: (s) => {
    for (const [x, y, l] of [
      [2, 5, 0.1],
      [4.6, 1.6, 0.15],
      [10.4, 1.6, 0],
      [13, 5, -0.1],
      [7.5, 1, 0.1],
    ])
      s.on((q) =>
        q.l(
          [
            [7.5, 9],
            [(x + 7.5) / 2, y + 1.6],
            [x, y],
          ],
          [1.4, 2.6, 1.2],
          'green',
          l,
        ),
      );
    s.on((q) =>
      q
        .p(
          [
            [3.6, 8.6],
            [11.6, 8.6],
            [10.4, 14.4],
            [4.8, 14.4],
          ],
          'clay',
          2,
        )
        .b(4, 9, 8, 1, 'clay', 3)
        .d('clay', 1, [9, 11], [9, 12], [9, 13], [10, 11]),
    );
  },
  lamp: (s) => {
    s.p(
      [
        [5.4, 1],
        [10, 1],
        [12.6, 7],
        [2.6, 7],
      ],
      'yellow',
      3,
    )
      .d('yellow', 4, [6, 2], [6, 3], [5, 4], [5, 5])
      .d('yellow', 2, [10, 5], [11, 6], [10, 6], [9, 3], [10, 4])
      .b(7, 7, 2, 6, 'wood', 2);
    s.on((q) => q.b(4, 13, 8, 1, 'wood', 3));
  },
  tank: (s) => {
    s.b(1, 3, 14, 9, 'blue', 3)
      .b(1, 3, 14, 1, 'white', 4)
      .b(1, 10, 14, 2, 'pale', 3)
      .b(1, 12, 14, 2, 'wood', 2)
      .l(
        [
          [3, 10],
          [3.6, 6],
        ],
        1.3,
        'green',
      )
      .l(
        [
          [12.4, 10],
          [12, 7],
        ],
        1.3,
        'green',
      );
    s.on((q) => q.e(8, 7, 2.2, 1.4, 'orange', 0, 0.2).d('orange', 2, [5, 6], [5, 8], [5, 7]));
    s.d('white', 4, [11, 5], [2, 5], [2, 6]);
  },
};
// Things to spot on the reef, for the journal.
const LIFE = {
  clown: (s) => {
    fish('orange', 'orange', 'orange')(s);
    for (const x of [5, 9]) for (let y = 5; y < 12; y++) s.d('white', y < 10 ? 4 : 3, [x, y]);
    s.d('coal', 1, [12, 7], [12, 8]);
  },
  seahorse: (s) =>
    s
      .l(
        [
          [9, 14],
          [6, 14],
          [5.6, 11.6],
          [8.4, 9],
          [8, 6],
          [6.6, 3.6],
        ],
        [1, 1.6, 2, 4, 3.4, 3],
        'yellow',
      )
      .on((q) =>
        q.l(
          [
            [6.6, 3.2],
            [2.6, 4.4],
          ],
          1.6,
          'yellow',
          0.1,
        ),
      )
      .d('coal', 1, [6, 3])
      .d('orange', 2, [9, 7], [8, 10], [6, 13], [10, 9]),
  octopus: (s) => {
    for (const [x, y, m] of [
      [1.6, 13, 3],
      [5, 14.4, 5],
      [10, 14.4, 10],
      [13.4, 13, 12],
    ])
      s.on((q) =>
        q.l(
          [
            [7.5, 8],
            [m, 11],
            [x, y],
          ],
          [3, 2.2, 1.2],
          'pink',
          -0.1,
        ),
      );
    s.on((q) => q.e(7.5, 6, 4.8, 4.8, 'pink'));
    s.d('white', 4, [5, 6], [9, 6], [6, 6], [10, 6]).d('coal', 1, [6, 7], [10, 7], [5, 7], [9, 7]);
  },
  manta: (s) =>
    s
      .p(
        [
          [7.5, 2],
          [15, 8],
          [9, 10.6],
          [6, 10.6],
          [0, 8],
        ],
        'slate',
        2,
      )
      .on((q) => q.e(7.5, 7, 2.6, 4.4, 'slate', 0, 0.15))
      .l(
        [
          [7.5, 11],
          [8.6, 15],
        ],
        0.8,
        'slate',
      )
      .d('white', 4, [3, 8], [12, 8])
      .d('slate', 4, [6, 5], [7, 4]),
  jelly: (s) => {
    for (const x of [4, 6.4, 8.8, 11])
      s.l(
        [
          [x, 8],
          [x + 1, 11],
          [x - 0.4, 14.4],
        ],
        0.9,
        'blue',
        0.3,
      );
    s.on((q) => q.e(7.5, 6, 5.6, 4.6, 'blue', 0, 0.2).cut((x, y) => y > 8));
    s.d('white', 4, [5, 4], [6, 3], [5, 5]);
  },
};
export const DRAWN = Object.keys(DRAW);
export const dots = (kind) => {
  const s = sheet();
  (DRAW[kind] || LIFE[kind.slice(5)])(s);
  return s.done();
};
export function pictures() {
  const out = {};
  for (const k of [...DRAWN, ...Object.keys(LIFE).map((q) => 'reef:' + q)]) {
    // Drawn when it is first asked for: an island opens with only a few on screen.
    let url;
    Object.defineProperty(out, k, {
      enumerable: true,
      get() {
        if (url) return url;
        const c = document.createElement('canvas');
        c.width = c.height = DOTS;
        c.getContext('2d').putImageData(new ImageData(dots(k), DOTS, DOTS), 0, 0);
        return (url = c.toDataURL());
      },
    });
  }
  return out;
}
