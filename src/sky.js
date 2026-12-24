// The time of day and the light that goes with it. Only colour and brightness change: the sun never moves, as creeping shadows make every edge crawl. Pure rules, no graphics.
const smooth = (a, b, v) => {
    v = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return v * v * (3 - 2 * v);
  },
  hump = (a, m, b, v) => smooth(a, m, v) * (1 - smooth(m, b, v));
export const DAY = 1200,
  MORNING = 0.02; // seconds in a day; when he wakes up
// t: 0 is early morning, 1 is the next. night: 0 to 1. warm: how orange it is.
export const light = (t) => ({
  night: smooth(0.66, 0.76, t) * (1 - smooth(0.93, 1, t)),
  warm: hump(0.58, 0.69, 0.78, t) + 0.7 * hump(0.91, 0.96, 1, t),
});
export const partOfDay = (t) => (t < 0.62 ? 'Day' : t < 0.74 ? 'Evening' : t < 0.94 ? 'Night' : 'Dawn');
export function passTime(p, dt) {
  const was = partOfDay(p.time);
  p.time += dt / DAY;
  if (p.time >= 1) {
    p.time -= 1;
    p.days++;
  }
  const now = partOfDay(p.time);
  if (now !== was && (now === 'Night' || now === 'Dawn')) p.events.push(now === 'Night' ? 'nightfall' : 'daybreak');
}
export function sleep(p) {
  if (p.time > MORNING) p.days++;
  p.time = MORNING;
}
