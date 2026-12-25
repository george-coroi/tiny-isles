// The people of the village, drawn dot by dot like the animals.
import { Pic } from './beasts.js';
const INK = '#1c1420',
  SK = [
    ['#6a3c28', '#d99468', '#f0b98c', '#ffd8b0', '#ffecd4'],
    ['#5a3020', '#b87c50', '#d9a070', '#f0c090', '#ffdcb4'],
    ['#4a2818', '#8f5e3c', '#b57a50', '#d09a6c', '#ecc094'],
  ],
  C = {
    red: ['#5c0f1c', '#b0202a', '#e2392f', '#ff6a48', '#ffa67c'],
    blue: ['#142a5c', '#2450a8', '#3478d4', '#5aa6ee', '#a6d8ff'],
    yel: ['#7a4a10', '#d8941c', '#f8c436', '#ffe06a', '#fff4b4'],
    grn: ['#143c1e', '#2a7a34', '#46a83e', '#86d04c', '#ccf08a'],
    wht: ['#5a6078', '#b4bccc', '#e4eaee', '#ffffff', '#ffffff'],
    pnk: ['#6a2040', '#c04878', '#f080a4', '#ffb0c4', '#ffe4ec'],
    teal: ['#0c3444', '#187880', '#30b4a8', '#78e4c4', '#e0fff0'],
    vio: ['#2c1a5c', '#5a3aa8', '#8a62d8', '#b894f4', '#e4d4ff'],
    navy: ['#0e1838', '#1c2c5c', '#30467e', '#5068a4', '#8098c8'],
    wood: ['#3d1c10', '#80431f', '#b56a30', '#dd9a4a', '#f8cd80'],
    crm: ['#7a5a34', '#c9a86c', '#ecd49c', '#fff0c8', '#fffbe8'],
    org: ['#5a2c0c', '#b0601c', '#ee9030', '#ffbe58', '#ffe4a0'],
    hair: ['#120e18', '#221a2a', '#382e40', '#544858', '#746878'],
    grey: ['#50566a', '#8c94a4', '#bcc4cc', '#e4e8ea', '#ffffff'],
    brown: ['#2a1410', '#4c2818', '#744024', '#9c6038', '#c48c58'],
  };
// Outlines are a deep shade of the colour inside them, not black, so that people sit in the picture like everything else.
const blend = (a, b, t) =>
  '#' +
  [1, 3, 5]
    .map((i) =>
      Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
for (const r of [...SK, ...Object.values(C)]) r[0] = blend(r[0], r[1], 0.42);
// h: how tall he stands (dots added to the legs). o.front / o.back: extra drawing over and under him. step: 0, 1, 2
function body({
  skin = 0,
  hair = C.hair,
  robe = C.blue,
  trim = C.wht,
  sash = C.red,
  legs = C.navy,
  tall = 0,
  wide = 0,
  long = 0,
  step = 0,
  eyes = 1,
  back,
  hairdo,
  front,
  arm = [0, 0],
  small = 0.84,
  view = 'front', // 'front', 'turn' (three-quarters, to the left) or 'back'
  mood = '', // 'blink' or 'talk'
}) {
  const p = new Pic(Math.ceil(46 * small), Math.ceil(56 * small), null, small),
    c = 23,
    S = SK[skin],
    foot = 52,
    hip = foot - 10 - tall,
    y0 = hip - 14, // shoulders
    hy = y0 - 8,
    l = step === 1 ? 1.4 : step === 2 ? -1.4 : 0;
  const away = view === 'back',
    dx = view === 'turn' ? -1.9 : 0;
  if (away)
    front?.(p, c, hy, y0, hip); // what he carries in front is hidden behind him
  else back?.(p, c, hy, y0, hip);
  for (const s of [-1, 1]) {
    const up = l * s > 0 ? 1.6 : 0;
    p.on(
      (q) =>
        q.line(
          [
            [c + s * 3, hip - 1],
            [c + s * 3.4, foot - 3 - up],
          ],
          [4.6, 3.6],
          legs,
        ),
      legs[0],
    ).on((q) => q.ell(c + s * 3.8, foot - 1.4 - up, 2.8, 1.7, C.brown), C.brown[0]);
  }
  // Robe: broad sleeves, a collar that crosses over, and a sash.
  p.on(
    (q) =>
      q.poly(
        [
          [c - 6.6 - wide, y0],
          [c + 6.6 + wide, y0],
          [c + 8 + wide, hip + 1 + long],
          [c - 8 - wide, hip + 1 + long],
        ],
        robe,
        (x, y) => (x < c - 3 ? 3 : x > c + 4.4 ? 1 : 2),
      ),
    robe[0],
  );
  p.on((q) =>
    q.line(
      [
        [c - 6, y0],
        [c + 6, y0],
      ],
      4,
      robe,
      0.12,
    ),
  );
  if (!away)
    p.line(
      [
        [c - 3.4 + dx, y0 - 0.6],
        [c + 1.6 + dx, y0 + 7],
      ],
      2,
      trim,
    ).line(
      [
        [c + 3.4 + dx, y0 - 0.6],
        [c - 0.4 + dx, y0 + 5],
      ],
      2,
      trim,
    );
  p.on(
    (q) =>
      q.poly(
        [
          [c - 7.2 - wide, y0 + 7.6],
          [c + 7.2 + wide, y0 + 7.6],
          [c + 7.4 + wide, y0 + 11],
          [c - 7.4 - wide, y0 + 11],
        ],
        sash,
        (x) => (x < c - 2 ? 3 : 2),
      ),
    sash[0],
  );
  p.poly(
    [
      [c - 8 - wide, hip - 0.6 + long],
      [c + 8 + wide, hip - 0.6 + long],
      [c + 8.2 + wide, hip + 1.2 + long],
      [c - 8.2 - wide, hip + 1.2 + long],
    ],
    trim,
    2,
  );
  // arm: 0 hanging, 1 bent forward, 2 up in the air
  [-1, 1].forEach((s, i) => {
    const a = arm[i],
      hand =
        a === 2 ? [c + s * (13 + wide), y0 - 8] : a === 1 ? [c + s * (8 + wide), y0 + 8] : [c + s * (11 + wide), y0 + 11 + l * s * 0.6],
      elbow = a === 2 ? [c + s * (12.4 + wide), y0 + 1] : [c + s * (10.4 + wide), y0 + 6];
    p.on(
      (q) =>
        q.line(
          [[c + s * (6 + wide), y0 + 1.4], elbow, [(elbow[0] + hand[0]) / 2, (elbow[1] + hand[1]) / 2]],
          [4.6, 5.4, 6],
          robe,
          s < 0 ? 0.08 : -0.1,
        ),
      robe[0],
    ).on((q) => q.ell(hand[0], hand[1], 2, 2, S), S[0]);
  });
  // Head
  p.on((q) => q.ell(c, hy + 1, 7.2, 7, S, 0, 0.06), S[0]);
  for (const s of [-1, 1]) if (!dx || s > 0) p.on((q) => q.ell(c + s * 7.2 + dx * 0.8, hy + 2, 1.4, 1.8, S), S[0]);
  hairdo?.(p, c, hy);
  if (away) {
    p.on((q) => q.ell(c, hy + 1.6, 7.3, 6.2, hair, 0, -0.04), hair[0]);
    hairdo?.(p, c, hy);
    p.ell(c, hy + 2.4, 6.4, 5, hair, 0, -0.06);
    back?.(p, c, hy, y0, hip);
    return p;
  }
  p.ell(c + dx * 0.7, hy + 2.6, 5.9, 5, S, 0, 0.2); // the face, clear of the hair
  const f = c + dx;
  if (mood === 'blink') for (const s of [-1, 1]) p.dots(INK, [f + s * 3.4, hy + 3], [f + s * 2.4, hy + 3]);
  else if (eyes)
    for (const s of [-1, 1])
      p.dots(INK, [f + s * 2.7, hy + 1.4], [f + s * 2.7, hy + 2.6], [f + s * 2.7, hy + 3.4]).dots('#fff8ec', [f + s * 2.7 - 0.2, hy + 1.2]);
  else for (const s of [-1, 1]) p.dots(INK, [f + s * 3.9, hy + 3], [f + s * 2.8, hy + 2], [f + s * 1.8, hy + 3]);
  p.dots('#f09078', [f - 4.6, hy + 4.4], [f - 3.8, hy + 4.4], [f + 4.6, hy + 4.4], [f + 3.8, hy + 4.4]).dots(
    '#a8483c',
    [f - 0.6, hy + 5.6],
    [f + 0.6, hy + 5.6],
  );
  if (mood === 'talk') p.dots('#7c2430', [f - 0.6, hy + 5.6], [f + 0.6, hy + 5.6], [f - 0.6, hy + 6.8], [f + 0.6, hy + 6.8]);
  front?.(p, c, hy, y0, hip);
  return p;
}
const cap =
    (H, low = 0) =>
    (p, c, hy) =>
      p.on((q) => {
        q.ell(c, hy - 3, 7.8, 5, H);
        q.poly(
          [
            [c - 7.8, hy - 2],
            [c - 5.2, hy - 1.4],
            [c - 6, hy + 3 + low],
            [c - 8, hy + 2 + low],
          ],
          H,
          2,
        );
        q.poly(
          [
            [c + 7.8, hy - 2],
            [c + 5.2, hy - 1.4],
            [c + 6, hy + 3 + low],
            [c + 8, hy + 2 + low],
          ],
          H,
          1,
        );
      }, H[0]),
  staff =
    (x, a, b, w = 1.8) =>
    (p, c) =>
      p.on(
        (q) =>
          q.line(
            [
              [c + x, a],
              [c + x + 0.6, b],
            ],
            w,
            C.wood,
          ),
        C.wood[0],
      );
export const FOLK = {
  kid: (o = {}) =>
    body({
      skin: 1,
      robe: C.yel,
      trim: C.org,
      sash: C.teal,
      legs: C.red,
      small: 0.68,
      tall: -2,
      arm: [2, 0],
      hairdo: (p, c, hy) => {
        cap(C.hair)(p, c, hy);
        for (const [x, y] of [
          [-3, -8.6],
          [0, -9.8],
          [3.4, -8.8],
        ])
          p.on(
            (q) =>
              q.line(
                [
                  [c + x, hy - 5],
                  [c + x * 1.5, hy + y],
                ],
                [3, 1],
                C.hair,
              ),
            C.hair[0],
          );
      },
      front: (p, c, hy, y0) => {
        p.on((q) =>
          q.line(
            [
              [c - 13, y0 - 8],
              [c - 14, y0 - 17],
            ],
            1.2,
            C.wood,
          ),
        );
        for (let i = 0; i < 4; i++)
          p.on(
            (q) => q.ell(c - 14 + Math.cos(i * 1.57 + 0.4) * 3.4, y0 - 18 + Math.sin(i * 1.57 + 0.4) * 3.4, 2.4, 2, i % 2 ? C.red : C.wht),
            INK,
          );
      },
      ...o,
    }),
  musician: (o = {}) =>
    body({
      skin: 0,
      robe: C.red,
      trim: C.yel,
      sash: C.navy,
      legs: C.navy,
      long: 3,
      arm: [1, 1],
      eyes: 0,
      hairdo: (p, c, hy) => {
        p.on((q) => q.ell(c + 1, hy - 8.4, 3.2, 2.8, C.hair), C.hair[0]);
        cap(C.hair)(p, c, hy);
      },
      front: (p, c, hy, y0) => {
        p.on(
          (q) =>
            q.line(
              [
                [c - 15, y0 - 5],
                [c + 4, y0 + 8],
              ],
              2,
              C.brown,
            ),
          C.brown[0],
        )
          .on((q) => q.ell(c + 6, y0 + 9, 5, 4.6, C.crm, 0, 0.05), C.brown[0])
          .dots(C.brown[1], [c + 4, y0 + 7], [c + 7, y0 + 10], [c + 8, y0 + 7], [c + 5, y0 + 11]);
        p.line(
          [
            [c - 13, y0 - 4],
            [c + 7, y0 + 9.4],
          ],
          0.7,
          C.wht,
        );
        for (const [x, y] of [
          [c - 8, y0 + 1],
          [c + 8.4, y0 + 8],
        ])
          p.on((q) => q.ell(x, y, 2, 2, SK[0]), SK[0][0]);
      },
      ...o,
    }),
  gran: (o = {}) =>
    body({
      hair: C.grey,
      robe: C.vio,
      trim: C.crm,
      sash: C.yel,
      legs: C.navy,
      long: 6,
      tall: -3,
      eyes: 0,
      arm: [0, 1],
      hairdo: (p, c, hy) => {
        p.on((q) => q.ell(c, hy - 9, 3.8, 3.4, C.grey, 0, 0.05), C.grey[0]);
        cap(C.grey)(p, c, hy);
        p.on(
          (q) =>
            q.line(
              [
                [c - 5, hy - 11],
                [c + 5, hy - 7.6],
              ],
              1.2,
              C.red,
            ),
          C.red[0],
        );
      },
      front: (p, c, hy, y0) => {
        staff(10, y0 + 4, 52, 2.2)(p, c);
        p.on((q) => q.ell(c + 8.6, y0 + 8, 2, 2, SK[0]), SK[0][0]);
      },
      ...o,
    }),
  builder: (o = {}) =>
    body({
      skin: 2,
      robe: C.teal,
      trim: C.crm,
      sash: C.wood,
      legs: C.brown,
      wide: 2.4,
      tall: 2,
      arm: [0, 1],
      hairdo: (p, c, hy) => {
        cap(C.hair)(p, c, hy);
        p.on(
          (q) =>
            q.line(
              [
                [c - 7.6, hy - 2.4],
                [c + 7.6, hy - 2.4],
              ],
              2.4,
              C.wht,
            ),
          C.wht[0],
        ).on(
          (q) =>
            q.line(
              [
                [c + 7, hy - 2.4],
                [c + 11, hy + 1],
              ],
              [2, 1.2],
              C.wht,
            ),
          C.wht[0],
        );
      },
      front: (p, c, hy, y0) => {
        p.on((q) => q.ell(c, hy + 7.4, 4, 2, C.hair), C.hair[0]);
        staff(11.4, y0 - 5, y0 + 10, 2)(p, c);
        p.on(
          (q) =>
            q.poly(
              [
                [c + 7, y0 - 9],
                [c + 17, y0 - 9],
                [c + 17, y0 - 3.6],
                [c + 7, y0 - 3.6],
              ],
              C.wood,
              (x) => (x < c + 10 ? 3 : 2),
            ),
          C.wood[0],
        );
      },
      ...o,
    }),
  cook: (o = {}) =>
    body({
      hair: C.brown,
      skin: 0,
      robe: C.grn,
      trim: C.crm,
      sash: C.wht,
      legs: C.brown,
      wide: 3,
      tall: -1,
      arm: [1, 2],
      hairdo: (p, c, hy) => {
        cap(C.brown)(p, c, hy);
        p.on((q) => {
          q.ell(c, hy - 4.6, 8, 4.6, C.yel);
          q.ell(c + 7, hy - 4, 2.4, 2, C.yel);
        }, C.yel[0]).dots(C.wht[3], [c - 4, hy - 6], [c, hy - 7], [c + 4, hy - 5]);
      },
      front: (p, c, hy, y0, hip) => {
        p.on(
          (q) =>
            q.poly(
              [
                [c - 6, y0 + 3],
                [c + 6, y0 + 3],
                [c + 7, hip],
                [c - 7, hip],
              ],
              C.wht,
              (x) => (x < c + 2 ? 3 : 2),
            ),
          C.wht[0],
        );
        p.dots(C.red[2], [c - 2, y0 + 7], [c, y0 + 8], [c + 2, y0 + 7]);
        p.on(
          (q) =>
            q.line(
              [
                [c + 16, y0 - 8],
                [c + 17, y0 - 17],
              ],
              1.6,
              C.wood,
            ),
          C.wood[0],
        ).on((q) => q.ell(c + 17.4, y0 - 19, 2.8, 2.2, C.grey), C.grey[0]);
      },
      ...o,
    }),
};
export function drawFolk() {
  const all = {};
  for (const k in FOLK) {
    for (const view of ['front', 'turn', 'back']) {
      all[`folk${k}${view}0`] = FOLK[k]({ view });
      all[`folk${k}${view}1`] = FOLK[k]({ view, step: 1 });
      all[`folk${k}${view}2`] = FOLK[k]({ view, step: 2 });
      if (view !== 'back') for (const mood of ['blink', 'talk']) all[`folk${k}${view}${mood}`] = FOLK[k]({ view, mood });
    }
  }
  return all;
}
