// Getting better by yourself, on the island, in the hut and down the mine. Light danger: only up to three hearts. Gentle mode: all the way.
import { COLD } from './isles.js';
export const FLOOR = 60;
// Out in the cold on Pine Isle: slower to get his breath back, and no healing, unless something keeps him warm.
export const chilled = (p, byFire) => COLD && !p.gentle && !p.warm && !p.torch && !byFire;
export function mendSlowly(p, dt, byFire = false) {
  if (p.chilly) return;
  const top = p.gentle ? p.max : byFire ? Math.max(FLOOR, p.max / 2) : Math.min(FLOOR, p.max),
    wait = p.gentle ? 8 : byFire ? 3 : 15;
  if (p.calm > wait && p.health < top) p.health = Math.min(top, p.health + (byFire ? 4 : 2) * dt);
}
