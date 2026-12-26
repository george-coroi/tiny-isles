// The map of this island: drawn once from the real shape of the land, with what he knows of it marked on top.
import { ID, ISLES } from './isles.js';
import { clamp, height, bare, inland, pathDist, waterAt, HALF, SPAWN, SITES, HOUSES, onHouse } from './world.js';
import { GROUND, groundOf } from './look.js';
import { trees } from './trees.js';
import { PLACES } from './journal.js';
import { TRIALS } from './trials.js';
import { plan, DONE } from './sites.js';
import { HERE, TALE, rumble, people } from './village.js';
import { bagsHere } from './bags.js';
import { RUNS } from './flume.js';
import { CHART, EDGE as WORLD, ISLETS, boat, far, known } from './sea.js';

const ISLE_WIDE = 168;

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

// The chart of the sea: the islands he knows, and a question mark for the others.
const FAR = WORLD + 20,
  SEA_DOTS = 300;
function seaChart(p) {
  const c = make('canvas', { width: SEA_DOTS, height: SEA_DOTS }),
    g = c.getContext('2d'),
    k = SEA_DOTS / (FAR * 2);
  g.fillStyle = '#155a74';
  g.fillRect(0, 0, SEA_DOTS, SEA_DOTS);
  g.fillStyle = '#18687f';
  for (let i = 0; i < 160; i++) g.fillRect((i * 97) % SEA_DOTS, (i * 61 + ((i * i) % 37)) % SEA_DOTS, 5, 1);
  for (const [id, [x, z]] of Object.entries(CHART)) {
    const D = far.isles[id],
      POINTS = Math.round(Math.sqrt((D.high.length * 3) / 4)),
      kind = Uint8Array.from(atob(D.kind), (q) => q.charCodeAt(0)),
      high = Uint8Array.from(atob(D.high), (q) => q.charCodeAt(0)),
      pal = groundOf(id),
      hue = [pal.sand[4], pal.grass[3], pal.jungle[3], pal.path[4], pal.rock[3], '#45a999', '#ff7f2a', '#c2e4ee'];
    if (id === 'blossom') hue[1] = hue[2] = '#e89cb2';
    for (let j = 0; j < POINTS; j += 2)
      for (let i = 0; i < POINTS; i += 2) {
        if (high[j * POINTS + i] / 7 - 6 < 0) continue;
        g.fillStyle = known(p, id) ? hue[kind[j * POINTS + i]] : '#2f7f94';
        g.fillRect(
          Math.floor((x + (i / POINTS - 0.5) * ISLE_WIDE + FAR) * k),
          Math.floor((z + (j / POINTS - 0.5) * ISLE_WIDE + FAR) * k),
          1,
          1,
        );
      }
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
  const rest = 'Point at a mark to see what it is.',
    title = el.querySelector('h3');
  let chart_ = null;
  // Out at sea: where the raft is, and which way to go.
  function drawSea(p) {
    picture?.remove();
    chart_?.remove();
    picture = null;
    frame.prepend((chart_ = seaChart(p)));
    title.textContent = 'The sea';
    line.textContent = rest;
    const list = [
      ...Object.entries(CHART).map(([id, [x, z]]) => ({
        x,
        z,
        cls: 'isle',
        label: known(p, id) ? ISLES[id].name.replace(' Isle', '') : '?',
        name: known(p, id) ? ISLES[id].name : 'An island',
        text: known(p, id) ? ISLES[id].text : 'You have not been there yet.',
      })),
      ...ISLETS.filter((o) => p.secrets?.includes(o.id)).map((o) => ({
        x: o.x,
        z: o.z,
        cls: 'folk',
        name: 'A sandbank',
        text: 'You have searched it.',
      })),
      { x: clamp(boat.x, 40 - FAR, FAR - 40), z: clamp(boat.z, 40 - FAR, FAR - 40), cls: 'you', name: 'You', text: 'On the raft.' },
    ];
    marks.replaceChildren(...list.map((o) => mark(o, FAR, Math.PI - boat.face)));
    key.replaceChildren(...[['you', 'You'], ...(p.secrets?.some((k) => k.startsWith('sea:')) ? [['folk', 'Sandbank']] : [])].map(entry));
  }
  const entry = ([c, t]) =>
      make('span', {}, make('em', { className: 'mark ' + c }, ...(c === 'you' ? [make('i', { textContent: '▲' })] : [])), t),
    mark = (o, half, turn) => {
      const b = make('button', { type: 'button', className: 'mark ' + o.cls, ariaLabel: o.name });
      b.style.left = ((o.x + half) / (half * 2)) * 100 + '%';
      b.style.top = ((o.z + half) / (half * 2)) * 100 + '%';
      if (o.label) b.append(make('span', { textContent: o.label }));
      if (o.cls === 'you') {
        b.append(make('i', { textContent: '▲' }));
        b.firstChild.style.transform = `rotate(${turn}rad)`;
      }
      const on = () => line.replaceChildren(make('b', { textContent: o.name + '. ' }), o.text);
      b.addEventListener('pointerenter', on);
      b.addEventListener('focus', on);
      return b;
    };
  return {
    el,
    draw(p) {
      if (boat.out) return drawSea(p);
      chart_?.remove();
      chart_ = null;
      title.textContent = ISLES[ID].name;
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
        ...list.filter((o) => Math.abs(o.x) < EDGE && Math.abs(o.z) < EDGE).map((o) => mark(o, EDGE, Math.PI - p.face)),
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
