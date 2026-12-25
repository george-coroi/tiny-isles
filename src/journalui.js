// The journal page in the inventory window: one goal in big letters, two more to choose from, and a tick-list of everything there is.
import { ITEMS, called } from './items.js';
import { goals, stageOf, whereIs, FISH, DISHES, THINGS, PLACES, HINTS, WHERE } from './journal.js';
import { plan, DONE } from './sites.js';
import { REEF_LIFE } from './reeflook.js';
import { COLD } from './isles.js';
import { ALL_TRIALS, timeText } from './trials.js';
import { mossCount, ALL_MOSS } from './secrets.js';
import { summary } from './wild.js';

// How the living part of Pine Isle is getting on, in words.
function herdWords() {
  const s = summary(),
    many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
  return [
    `The herd: ${s.deer} reindeer${s.calves ? ` (${many(s.calves, 'is a calf', 'are calves')})` : ''}, in ${many(s.herds, 'group', 'groups')}. ${s.friends ? `${s.friends} of them ${s.friends === 1 ? 'trusts' : 'trust'} you.` : 'None of them trust you yet. Try lichen.'}`,
    `Lichen: ${s.food < 24 ? 'very thin. Some of the herd will leave.' : s.food < 36 ? 'thin, but holding on.' : s.food < 55 ? 'growing well.' : 'thick everywhere. The herd will grow.'} ${many(s.bushes, 'patch has', 'patches have')} turned into berry bushes, and ${s.bare ? many(s.bare, 'patch is', 'patches are') : 'no patches are'} still bare rock.`,
    `Wolves: ${{ rest: 'asleep by the west shore.', stalk: 'awake, and looking for the herd.', chase: 'chasing the herd!', home: 'on their way home.' }[s.wolves]}`,
  ];
}

const make = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};
export function buildJournal(pictures) {
  const now = make('div', { className: 'now' }),
    lists = make('div'),
    line = make('p', { className: 'tell' }),
    el = make('div', { className: 'pane journal' }, now, line, lists),
    rest = 'Point at anything to see what it is.';
  const tell = (b, name, text) => {
    const on = () => line.replaceChildren(make('b', { textContent: name + '. ' }), text);
    b.addEventListener('pointerenter', on);
    b.addEventListener('focus', on);
    b.addEventListener('pointerleave', () => {
      line.textContent = rest;
    });
    return b;
  };
  const tile = (kind, known, hint) =>
    tell(
      make(
        'button',
        { type: 'button', className: 'find' + (known ? '' : ' no'), ariaLabel: known ? ITEMS[kind].name : 'Not found yet' },
        make('img', { alt: '', src: pictures[kind] }),
      ),
      known ? ITEMS[kind].name : 'Not found yet',
      known ? ITEMS[kind].text : hint,
    );
  const group = (title, have, all, ...kids) =>
    make('section', {}, make('h3', { textContent: `${title}: ${have} of ${all}` }), make('div', { className: 'finds' }, ...kids));
  return {
    el,
    draw(p) {
      const g = goals(p),
        card = (o, big) =>
          make(
            'div',
            { className: big ? 'goal big' : 'goal' },
            make('img', { alt: '', src: pictures[o.pic] }),
            make('div', {}, make(big ? 'h2' : 'b', { textContent: o.title }), make('small', { textContent: o.how })),
          );
      now.replaceChildren(
        card(g[0], true),
        ...(g.length > 1 ? [make('p', { className: 'or', textContent: 'Or, if you would rather:' })] : []),
        ...g.slice(1, 3).map((o) => card(o)),
      );
      line.textContent = rest;
      const some = (list, hint) => list.map((k) => tile(k, !!p.seen[k], hint(k))),
        n = (list) => list.filter((k) => p.seen[k]).length,
        places = Object.entries(PLACES),
        ruins = Object.keys(WHERE),
        up = ruins.filter((k) => stageOf(p, k) >= DONE).length;
      const word = (known, name, text) =>
        tell(
          make('button', { type: 'button', className: 'word' + (known ? '' : ' no'), textContent: known ? name : '?' }),
          known ? name : 'Not found yet',
          text,
        );
      const today = COLD
        ? [make('section', {}, make('h3', { textContent: 'Pine Isle today' }), ...herdWords().map((t) => make('p', { textContent: t })))]
        : [];
      lists.replaceChildren(
        ...today,
        group(
          'Ruins rebuilt',
          up,
          ruins.length,
          ...ruins.map((k) => {
            const s = stageOf(p, k);
            return tell(
              make('button', { type: 'button', className: 'word' + (s < DONE ? ' no' : ''), textContent: `${plan(k).name} ${s}/3` }),
              plan(k).name,
              plan(k).gives,
            );
          }),
        ),
        group(
          'Places',
          places.filter(([k]) => p.seen['at:' + k]).length,
          places.length,
          ...places.map(([k, q]) => word(!!p.seen['at:' + k], q.name, q.hint)),
        ),
        group('Fish', n(FISH), FISH.length, ...some(FISH, (k) => HINTS[k])),
        group(
          'Dishes',
          n(DISHES),
          DISHES.length,
          ...some(DISHES, (k) => (k === 'salad' ? 'Made by hand from fruit.' : 'Made at a campfire.')),
        ),
        group(
          'Reef life',
          Object.keys(REEF_LIFE).filter((k) => p.seen['reef:' + k]).length,
          Object.keys(REEF_LIFE).length,
          ...Object.entries(REEF_LIFE).map(([k, q]) => {
            const known = !!p.seen['reef:' + k];
            return tell(
              make(
                'button',
                { type: 'button', className: 'find' + (known ? '' : ' no'), ariaLabel: known ? q.name : 'Not found yet' },
                make('img', { alt: '', src: pictures['reef:' + k] }),
              ),
              known ? q.name : 'Not found yet',
              q.hint,
            );
          }),
        ),
        group(
          'Trial stones',
          ALL_TRIALS.filter((t) => p.best?.[t.id]).length,
          ALL_TRIALS.length,
          ...ALL_TRIALS.map((t) => {
            const b = p.best?.[t.id];
            return tell(
              make('button', {
                type: 'button',
                className: 'word' + (b ? '' : ' no'),
                textContent: b ? `${t.name} ${timeText(b)}` : t.name,
              }),
              t.name,
              b ? `Your best is ${timeText(b)}. Go back and beat it.` : t.how,
            );
          }),
        ),
        ...(mossCount(p)
          ? [
              make(
                'section',
                {},
                make('h3', { textContent: `Somebody small: ${mossCount(p)} of ${ALL_MOSS.length}` }),
                make('p', { textContent: 'They hide where something looks a little odd. Nobody knows what they want.' }),
              ),
            ]
          : []),
        group('Things', n(THINGS), THINGS.length, ...some(THINGS, () => 'Keep exploring.')),
        ...(p.bags.length
          ? [
              make(
                'section',
                {},
                make('h3', { textContent: 'Your bags' }),
                ...p.bags.map((b) =>
                  make('p', {
                    textContent: `${whereIs(b)}: ${Object.entries(b.things)
                      .map(([k, v]) => called(k, v))
                      .join(', ')}.`,
                  }),
                ),
              ),
            ]
          : []),
      );
    },
  };
}
