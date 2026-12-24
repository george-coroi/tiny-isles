import { heartCost } from './glow.js';
// Hearts, glowstones and the key hint, drawn pixel by pixel on small canvases. One dot here = one dot of the world.
const HEART = [
  '..oooo.....oooo..',
  '.orrrro...orrrro.',
  'orllrrro.orrrrrdo',
  'olwwlrrrorrrrrrdo',
  'olwwlrrrrrrrrrrdo',
  'orllrrrrrrrrrrrdo',
  'orrrrrrrrrrrrrrdo',
  '.orrrrrrrrrrrrdo.',
  '..orrrrrrrrrrdo..',
  '...orrrrrrrrdo...',
  '....orrrrrrdo....',
  '.....orrrrdo.....',
  '......orrdo......',
  '.......odo.......',
  '........o........',
];
const GEM = [
  '....o....',
  '...owo...',
  '..owllo..',
  '.owwlggo.',
  'owwllgggo',
  'olllgggdo',
  'ollgggddo',
  '.ollgddo.',
  '..olgdo..',
  '...ogo...',
  '....o....',
];
const KEY = [
  '.ooooooooooooo.',
  'owwwwwwwwwwwwwo',
  'owpppppppppppwo',
  'owpkkkkkkppppwo',
  'owpkkppppppppwo',
  'owpkkppppppppwo',
  'owpkkkkkpppppwo',
  'owpkkppppppppwo',
  'owpkkppppppppwo',
  'owpkkppppppppwo',
  'owpppppppppppwo',
  'owwwwwwwwwwwwwo',
  'osssssssssssss0',
  'osssssssssssss0',
  '.ooooooooooooo.',
];
const RED = { o: '#241d2b', r: '#e2533a', d: '#b8322e', l: '#f58a5e', w: '#ffe0b8' },
  GONE = { o: '#241d2b', r: '#3b2f45', d: '#2c3350', l: '#5a4658', w: '#5a4658' },
  FLASH = { o: '#241d2b', r: '#fff3cf', d: '#f7e2ae', l: '#ffffff', w: '#ffffff' };
const LIT = { o: '#0f2d2e', g: '#3fd0b4', d: '#1fa89c', l: '#7deccb', w: '#e0fff0' },
  DARK = { o: '#0f2d2e', g: '#1c5540', d: '#164338', l: '#22603f', w: '#2f7043' },
  CAP = { o: '#241d2b', 0: '#241d2b', w: '#fff3cf', p: '#f6eed8', k: '#3b2f45', s: '#a08f78' };
const stamp = (g, art, x0, y0, look) =>
  art.forEach((row, y) =>
    [...row].forEach((c, x) => {
      const f = typeof look === 'function' ? look(x, y) : look;
      if (c !== '.' && f) {
        g.fillStyle = f[c];
        g.fillRect(x0 + x, y0 + y, 1, 1);
      }
    }),
  );
const GOLD = { o: '#241d2b', r: '#f2b63a', d: '#c8821e', l: '#ffdf7a', w: '#fff8d8' };
export const HEALTH = 20,
  QUARTER = 5; // health in one heart, and in a quarter of one

export function buildHud() {
  const el = document.getElementById('hearts'),
    g = el.getContext('2d'),
    gems = document.getElementById('stones'),
    sg = gems.getContext('2d'),
    key = document.getElementById('key');
  stamp(key.getContext('2d'), KEY, 0, 0, CAP);
  let drawn = '',
    stoneKey = '',
    lost = 100,
    hold = 0,
    was = 100,
    pop = 0,
    size = 0;
  return {
    size(px) {
      size = px;
      el.style.height = 17 * px + 'px';
      gems.style.height = 11 * px + 'px';
      key.style.width = 15 * px + 'px';
      drawn = stoneKey = '';
    },
    update(p, dt) {
      const gold = Math.ceil((p.extra || 0) / HEALTH),
        n = Math.round(p.max / HEALTH),
        full = Math.ceil(p.health / QUARTER - 1e-6);
      if (p.health < was - 0.5) hold = 0.55;
      if (p.health > lost) lost = p.health;
      hold -= dt;
      if (hold <= 0) lost = Math.max(p.health, lost - 45 * dt);
      was = p.health;
      const pale = Math.ceil(lost / QUARTER - 1e-6),
        beat = p.health <= HEALTH && Math.sin(performance.now() / 260) > 0.4 ? 1 : 0,
        k = [n, full, pale, beat, p.extra || 0].join();
      if (k !== drawn) {
        drawn = k;
        el.width = (n + gold) * 18;
        el.height = 17;
        el.style.height = 17 * size + 'px';
        el.setAttribute('aria-valuemax', p.max);
        el.setAttribute('aria-valuenow', Math.round(p.health));
        for (let i = 0; i < n; i++)
          stamp(g, HEART, i * 18, i === Math.max(0, Math.ceil(full / 4) - 1) ? 1 - beat : 1, (x, y) => {
            const q = i * 4 + (x <= 8 ? (y < 7 ? 0 : 1) : y < 7 ? 3 : 2);
            return q < full ? RED : q < pale ? FLASH : GONE;
          }); // quarters go anticlockwise from the top left
        for (let i = 0; i < gold; i++)
          stamp(g, HEART, (n + i) * 18, 1, (x, y) =>
            i * 4 + (x <= 8 ? (y < 7 ? 0 : 1) : y < 7 ? 3 : 2) < p.extra / QUARTER ? GOLD : GONE,
          );
      }
      const PER = heartCost(p),
        bank = p.bank ?? p.stones % PER,
        s = p.stones + ',' + p.max + ',' + bank;
      if (s !== stoneKey) {
        stoneKey = s;
        gems.style.opacity = p.stones ? 1 : 0;
        gems.width = PER * 10;
        gems.height = 11;
        gems.style.height = 11 * size + 'px';
        for (let i = 0; i < PER; i++) stamp(sg, GEM, i * 10, 0, i < bank ? LIT : DARK);
        gems.setAttribute('aria-label', `Glowstones: ${bank} of ${PER} for a new heart`);
      }
    },
    hint(x, y, show) {
      key.style.opacity = show ? 1 : 0;
      if (show) key.style.transform = `translate(${Math.round(x - key.offsetWidth / 2)}px,${Math.round(y)}px)`;
    },
  };
}
