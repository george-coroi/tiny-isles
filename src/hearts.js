// How many hearts he has. Always worked out from what he has done, never added up as he goes: three to begin with, one for every ruin he
// finishes, and one for every island whose trials he has all won, and one for bringing all of Blossom Isle into flower. Sixteen is everything there is.
import { ALL_TRIALS } from './trials.js';
export const HEART = 20,
  START = 3,
  BUILT = 3; // a ruin with all three parts done
const isles = [...new Set(ALL_TRIALS.map((t) => t.isle))];
export const trialsWon = (p, isle) => ALL_TRIALS.filter((t) => t.isle === isle && p.best?.[t.id]).length,
  trialsOn = (isle) => ALL_TRIALS.filter((t) => t.isle === isle).length;
export function heartsOf(p) {
  const ruins = [p.sites, ...Object.values(p.others || {}).map((o) => o?.sites)].reduce(
    (n, s) => n + (s && typeof s === 'object' ? Object.values(s).filter((k) => k === BUILT).length : 0),
    0,
  );
  return Math.min(16, START + (p.flow === 255 ? 1 : 0) + ruins + isles.filter((i) => trialsWon(p, i) === trialsOn(i)).length);
}
// Brings his hearts up to date. Says whether there is a new one, and fills them all if so.
export function growHearts(p) {
  const max = heartsOf(p) * HEART;
  if (max <= p.max) return false;
  p.max = max;
  p.health = max;
  p.events.push('heart');
  return true;
}
