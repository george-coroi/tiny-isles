// What the player likes: sound, controls and picture. Kept apart from the saved game, so starting again does not lose it.
const KEY = 'isles-settings',
  START = {
    volume: 80,
    nature: 100,
    music: 60,
    wheel: 'items',
    turn: 100,
    auto: true,
    shadows: true,
    effects: true,
    chunky: false,
    deep: false,
    blur: true,
    gentle: false,
  };
export function readSettings(box) {
  const s = { ...START };
  try {
    const got = JSON.parse(box.getItem(KEY)) || {};
    for (const k in START)
      if (typeof got[k] === typeof START[k]) s[k] = typeof got[k] === 'number' ? Math.min(200, Math.max(0, got[k] || 0)) : got[k];
    if (s.wheel !== 'zoom') s.wheel = 'items';
  } catch {}
  return s;
}
export function keepSettings(box, s) {
  try {
    box.setItem(KEY, JSON.stringify(s));
  } catch {}
}
