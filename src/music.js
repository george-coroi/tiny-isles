// The music: one tune at a time, quietly, with long gaps for the waves and the birds. Each place has a few, and there are others for the night.
import { ID } from './isles.js';

export const TUNES = {
  home: ['home1', 'home2'],
  castle: ['castle1', 'castle2'],
  ring: ['ring1', 'ring2'],
  fire: ['fire1', 'fire2'],
  pine: ['pine1', 'pine2'],
  blossom: ['blossom1', 'blossom2'],
  mine: ['mine1', 'mine2'],
  sea: ['home2', 'ring1'],
  night: ['night1', 'night2'],
};
export const GAP = [70, 170]; // seconds of quiet between two tunes
export const listFor = (isle, deep, night, sea) => TUNES[deep ? 'mine' : night ? 'night' : sea ? 'sea' : isle] || TUNES.home;
export function makeMusic(open = (src) => new Audio(src)) {
  let now = null, // { el, name, set }
    quiet = 14, // the first comes soon after he arrives
    last = '',
    loud = 0.55,
    level = 0,
    on = true;
  const stop = () => {
    now?.el.pause();
    now = null;
    level = 0;
  };
  return {
    volume(v) {
      loud = v / 100;
    },
    // Called every frame. heard: whether sound is on, and he has pressed something, as browsers will not play before that.
    step(dt, { deep = false, night = false, sea = false, heard = true, hush = false }) {
      on = heard && loud > 0;
      const set = listFor(ID, deep, night, sea);
      if (now) {
        const wrong = now.set !== set && (deep || now.deep), // down the mine or up again: change. Nightfall lets a tune finish
          want = on && !wrong ? loud * (hush ? 0.35 : 1) : 0;
        level += Math.sign(want - level) * Math.min(Math.abs(want - level), dt * (want < level ? 0.35 : 0.12));
        now.el.volume = Math.min(1, level * level * 0.9 + level * 0.1);
        if (now.el.ended || (level < 0.01 && !want)) {
          const cut = !now.el.ended;
          stop();
          quiet = cut ? 6 : GAP[0] + Math.random() * (GAP[1] - GAP[0]);
        }
        return;
      }
      if (!on || (quiet -= dt) > 0) return;
      const pick = set.filter((n) => n !== last),
        name = pick[Math.floor(Math.random() * pick.length)] || set[0],
        el = open(`sounds/music/${name}.mp3`);
      last = name;
      level = 0;
      el.volume = 0;
      now = { el, name, set, deep };
      const no = () => {
        if (now?.el === el) stop();
        quiet = 8; // refused, or not there: try again in a while
      };
      el.addEventListener?.('error', no);
      el.play()?.catch?.(no);
    },
    get playing() {
      return now?.name || null;
    },
    stop,
  };
}
