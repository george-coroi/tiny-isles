// Getting better by yourself, on the island, in the hut and down the mine. Light danger: only up to three hearts. Gentle mode: all the way.
export const FLOOR = 60;
export function mendSlowly(p, dt, byFire = false) {
  const top = p.gentle ? p.max : byFire ? Math.max(FLOOR, p.max / 2) : Math.min(FLOOR, p.max),
    wait = p.gentle ? 8 : byFire ? 3 : 15;
  if (p.calm > wait && p.health < top) p.health = Math.min(top, p.health + (byFire ? 4 : 2) * dt);
}
