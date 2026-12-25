// The map of this island: drawn once from the real shape of the land, with what he knows of it marked on top.
import { ID, ISLES } from './isles.js';
import { height, bare, inland, pathDist, waterAt, HALF, SPAWN, SITES, HOUSES, onHouse } from './world.js';
import { GROUND } from './look.js';
import { trees } from './trees.js';
import { PLACES } from './journal.js';
import { TRIALS } from './trials.js';
import { plan, DONE } from './sites.js';
import { HERE, TALE, rumble, people } from './village.js';
import { bagsHere } from './bags.js';
import { RUNS } from './flume.js';

const make = (tag, props = {}, ...kids) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...kids);
    return e;
  },
  EDGE = HALF - 6,
  DOT = 2, // dots of the picture to one step on the ground
  WIDE = EDGE * 2 * DOT;
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
function chart() {
  const c = make('canvas', { width: WIDE, height: WIDE }),
    g = c.getContext('2d'),
    img = g.createImageData(WIDE, WIDE),
    pal = Object.fromEntries(Object.entries(GROUND).map(([k, l]) => [k, l.map(rgb)])),
    roof = rgb('#c8583a');
  for (let j = 0; j < WIDE; j++)
    for (let i = 0; i < WIDE; i++) {
      const x = i / DOT - EDGE,
        z = j / DOT - EDGE,
        h = height(x, z),
        w = waterAt(x, z),
        light = Math.max(-2, Math.min(2, Math.round((h - height(x + 1, z + 1)) * -1.6)));
      let c_;
      if (h < w - 0.05) c_ = w > 0.5 ? (pal.lake || pal.sea)[3] : pal.sea[h < -3 ? 1 : h < -1 ? 2 : h < -0.35 ? 3 : 4];
      else if (HOUSES.length && onHouse(x, z)) c_ = roof;
      else if (pathDist(x, z) < 1.2) c_ = pal.path[4];
      else {
        const row = inland(x, z) < 11 ? 'sand' : h > 8 && Math.abs(h - bare(x + 1.2, z)) > 1.6 ? 'rock' : 'grass';
        c_ = pal[row][Math.max(0, Math.min(5, 3 + light))];
      }
      img.data.set([...c_, 255], (j * WIDE + i) * 4);
    }
  g.putImageData(img, 0, 0);
  for (const t of trees) {
    const x = Math.round((t.x + EDGE) * DOT),
      y = Math.round((t.z + EDGE) * DOT),
      s = t.kind === 'giant' ? 4 : t.kind === 'fern' || t.kind === 'dwarf' ? 1 : 3;
    g.fillStyle = ID === 'blossom' && t.kind !== 'palm' && t.kind !== 'fern' ? '#e08ca8' : ID === 'pine' ? '#2c5d50' : '#1f5a41';
    g.fillRect(x - 1, y - 1, s, s);
  }
  for (const u of RUNS) {
    g.fillStyle = u.open ? '#3fb4c0' : '#8a5a3c';
    for (const q of u.pts) g.fillRect(Math.round((q.x + EDGE) * DOT) - 1, Math.round((q.z + EDGE) * DOT) - 1, 2, 2);
  }
  return c;
}

export function buildMap() {
  let picture = null,
    flow = 0;
  const marks = make('div', { className: 'marks' }),
    frame = make('div', { className: 'chart' }, marks),
    line = make('p', { className: 'tell' }),
    key = make('p', { className: 'key' }),
    el = make(
      'div',
      { className: 'pane map' },
      make('div', { className: 'spread' }, frame, make('div', {}, make('h3', { textContent: ISLES[ID].name }), line, key)),
    );
  const rest = 'Point at a mark to see what it is.';
  return {
    el,
    draw(p) {
      if (!picture || flow !== p.flow) {
        picture?.remove(); // Blossom Isle looks different once its water runs
        flow = p.flow;
        frame.prepend((picture = chart()));
      }
      line.textContent = rest;
      const list = [],
        add = (x, z, cls, name, text, inner = '') => list.push({ x, z, cls, name, text, inner });
      add(SPAWN.x, SPAWN.z, 'camp', 'Your camp', 'The raft, and a fire that never quite goes out.');
      for (const s of SITES) {
        const k = p.sites[s.key] || 0;
        add(
          s.x,
          s.z,
          k >= DONE ? 'ruin done' : 'ruin',
          k ? plan(s.key).name : 'Something old',
          k >= DONE ? plan(s.key).gives : k ? `Part ${k} of 3 is built.` : 'It looks as if it could be mended.',
        );
      }
      for (const [k, q] of Object.entries(PLACES))
        if (q.isle === ID && p.seen['at:' + k]) add(q.x, q.z, 'place', q.name, 'You have been here.');
      for (const t of TRIALS) {
        const b = p.best?.[t.id];
        add(
          t.x,
          t.z,
          b ? 'stone done' : 'stone',
          b ? t.name : 'A trial stone',
          b ? `Your best is ${b.toFixed(1)} s.` : 'Touch it to start a challenge.',
        );
      }
      for (const b of bagsHere(p)) add(b.x, b.z, 'lost', 'Your bag', 'Half your materials are in it.');
      if (HERE) {
        if (p.tale !== TALE.WATCH)
          add(
            rumble.x,
            rumble.z,
            'lion',
            p.tale >= TALE.AWAKE ? 'Rumble' : 'A stone lion',
            p.tale >= TALE.AWAKE ? 'He is always pleased to see you.' : 'It sits where the path comes into the village.',
          );
        for (const q of people) if (!q.inside && !q.sneak) add(q.x, q.z, 'folk', q.name, 'Out and about.');
      }
      const at = p.shelter || p,
        under = !!p.shelter || !!p.depth;
      add(at.x, at.z, 'you', 'You', under ? 'You are under a roof here, or under the ground.' : 'You are here.', '▲');
      marks.replaceChildren(
        ...list
          .filter((o) => Math.abs(o.x) < EDGE && Math.abs(o.z) < EDGE)
          .map((o) => {
            const b = make('button', { type: 'button', className: 'mark ' + o.cls, ariaLabel: o.name });
            b.style.left = ((o.x + EDGE) / (EDGE * 2)) * 100 + '%';
            b.style.top = ((o.z + EDGE) / (EDGE * 2)) * 100 + '%';
            if (o.cls === 'you') {
              b.append(make('i', { textContent: o.inner }));
              b.firstChild.style.transform = `rotate(${Math.PI - p.face}rad)`;
            }
            const on = () => line.replaceChildren(make('b', { textContent: o.name + '. ' }), o.text);
            b.addEventListener('pointerenter', on);
            b.addEventListener('focus', on);
            return b;
          }),
      );
      key.replaceChildren(
        ...[
          ['you', 'You'],
          ['camp', 'Camp'],
          ...(SITES.length ? [['ruin', 'Ruin']] : []),
          ['place', 'Place you found'],
          ...(TRIALS.length ? [['stone', 'Trial stone']] : []),
          ...(bagsHere(p).length ? [['lost', 'Your bag']] : []),
          ...(HERE
            ? [
                ['lion', 'Lion'],
                ['folk', 'People'],
              ]
            : []),
        ].map(([c, t]) =>
          make('span', {}, make('em', { className: 'mark ' + c }, ...(c === 'you' ? [make('i', { textContent: '▲' })] : [])), t),
        ),
      );
    },
  };
}
