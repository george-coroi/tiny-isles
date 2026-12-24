// The crafting window, and a small one for choosing between a few things.
import { ITEMS, MORE, count } from './items.js';
import { howLong, BUILD_TIME, stage, needs, canBuild } from './sites.js';
import { cost, freeMending, levelOf, STATIONS, TOP } from './base.js';
import { RECIPES, PLACES, have, ready, worn, timeOf, LINE } from './craft.js';

const make = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};
export function buildCraftUi(pictures, act) {
  // act: { make(recipe, station), mend(slot), pack(b), take(station), close() }
  const box = document.getElementById('craft');
  let open = false,
    where = null,
    player = null,
    st = null,
    bench = null,
    options = null,
    live = null,
    site = null,
    raise = null;
  const pic = (kind) => make('img', { alt: '', src: pictures[kind === '@fish' ? 'bream' : kind] }),
    title = (kind) => (kind === '@fish' ? 'Any fish' : ITEMS[kind].name);
  function row(r) {
    const can = ready(player, r, st),
      it = r.make ? ITEMS[r.make] : r,
      b = make('button', { type: 'button', className: 'go', textContent: 'Make', disabled: !can });
    b.setAttribute('aria-label', `Make ${it.name}`);
    b.addEventListener('click', () => {
      const i = [...box.querySelectorAll('.go')].indexOf(b);
      act.make(r, st);
      draw();
      const all = [...box.querySelectorAll('.go')];
      (all[i]?.disabled ? all.find((x) => !x.disabled) || box.querySelector('.shut') : all[i])?.focus({ preventScroll: true });
    });
    const needs = make(
      'div',
      { className: 'needs' },
      ...Object.entries(cost(r, st)).map(([k, n]) => {
        const got = have(player, k),
          e = make('span', { className: got >= n ? 'ok' : 'short', title: title(k) }, pic(k), `${Math.min(got, 99)}/${n}`);
        e.setAttribute('aria-label', `${title(k)}: have ${got}, need ${n}`);
        return e;
      }),
    );
    return make(
      'li',
      { className: can ? 'can' : '' },
      pic(r.make || r.icon),
      make(
        'div',
        { className: 'what' },
        make('b', { textContent: it.name + (r.time ? ` (${r.time} s)` : '') }),
        make('small', { textContent: it.text + (it.food ? ` Gives back ${it.food / 20} hearts.` : '') }),
        needs,
      ),
      b,
    );
  }
  function draw() {
    if (!open) return;
    box.replaceChildren();
    const shut = make('button', { type: 'button', className: 'shut', textContent: 'Close', title: 'Esc' });
    shut.addEventListener('click', () => act.close());
    if (site) {
      const k = site.level ?? stage(player, site.key),
        n = site.level ? site.need : needs(player, site),
        foot = make('div', { className: 'row foot' }, shut);
      box.append(
        make('h2', { id: 'craftname', textContent: site.name }),
        make('p', { className: 'about', textContent: n ? site.text : site.gives }),
        make(
          'div',
          { className: 'steps' },
          ...site.steps.map((t, i) => make('span', { className: i < k ? 'done' : i === k ? 'now' : '', textContent: `${i + 1}. ${t}` })),
        ),
      );
      if (n) {
        const can = site.level ? Object.entries(n).every(([q, v]) => have(player, q) >= v) : canBuild(player, site),
          b = make('button', { type: 'button', className: 'go', textContent: site.level ? 'Upgrade' : 'Build', disabled: !can });
        b.addEventListener('click', () => {
          act.close();
          raise();
        });
        box.append(
          make(
            'div',
            { className: 'needs big' },
            ...Object.entries(n).map(([q, v]) => {
              const got = site.level ? have(player, q) : count(player.pack, q),
                e = make(
                  'span',
                  { className: got >= v ? 'ok' : 'short', title: title(q) },
                  pic(q),
                  `${title(q)} ${Math.min(got, 99)}/${v}`,
                );
              return e;
            }),
          ),
          make('p', {
            className: 'about',
            textContent: site.level
              ? 'Uses what is in your bag and your stash.'
              : 'When it is finished: ' + site.gives[0].toLowerCase() + site.gives.slice(1) + ' And one more heart.',
          }),
          make('p', { className: 'about', textContent: `Takes ${howLong(site.secs || BUILD_TIME[k])}. It carries on while you are away.` }),
        );
        foot.prepend(b);
      }
      box.append(foot);
      return;
    }
    if (options) {
      box.append(
        make('h2', { id: 'craftname', textContent: options.title }),
        make(
          'div',
          { className: 'row pick' },
          ...options.list.map((o) => {
            const b = make(
              'button',
              { type: 'button', disabled: !!o.off },
              make('strong', { textContent: o.label }),
              ...(o.text ? [make('small', { textContent: o.text })] : []),
            );
            b.addEventListener('click', () => {
              act.close();
              o.act();
            });
            return b;
          }),
        ),
        make('div', { className: 'row foot' }, shut),
      );
      return;
    }
    const list = RECIPES.filter((r) => r.at === where && !(r.special === 'pockets' && player.pack.length >= MORE));
    box.append(
      make('h2', {
        id: 'craftname',
        textContent:
          where === 'hand'
            ? 'Make by hand'
            : st && player.room?.things.includes(st)
              ? `${STATIONS[st.kind].name}, level ${levelOf(st)} of ${TOP}`
              : PLACES[where],
      }),
      ...progress(),
      make('ul', {}, ...list.filter((r) => !ITEMS[r.make]?.home).map(row)),
    );
    if (list.some((r) => ITEMS[r.make]?.home))
      box.append(make('h3', { textContent: 'For your hut' }), make('ul', {}, ...list.filter((r) => ITEMS[r.make]?.home).map(row)));
    if (where === 'bench') {
      const old = worn(player);
      if (old.length)
        box.append(
          make('h3', { textContent: 'Mend' }),
          make(
            'ul',
            {},
            ...old.map((i) => {
              const o = player.pack[i],
                it = ITEMS[o.kind],
                free = freeMending(st),
                can = free || have(player, it.mend) > 0,
                b = make('button', { type: 'button', className: 'go', textContent: 'Mend', disabled: !can });
              b.addEventListener('click', () => {
                act.mend(i, st);
                draw();
                box.querySelector('.shut').focus();
              });
              return make(
                'li',
                { className: can ? 'can' : '' },
                pic(o.kind),
                make(
                  'div',
                  { className: 'what' },
                  make('b', { textContent: it.name }),
                  make('small', { textContent: o.wear ? `${o.wear} of ${it.uses} uses left` : 'Blunt: works at half speed' }),
                  make(
                    'div',
                    { className: 'needs' },
                    make(
                      'span',
                      { className: can ? 'ok' : 'short', title: title(it.mend) },
                      pic(it.mend),
                      free ? 'free' : `${Math.min(99, have(player, it.mend))}/1`,
                    ),
                  ),
                ),
                b,
              );
            }),
          ),
        );
    }
    const foot = make('div', { className: 'row foot' }, shut);
    if (bench) {
      const b = make('button', { type: 'button', textContent: 'Pack it up' });
      b.addEventListener('click', () => {
        act.pack(bench);
        act.close();
      });
      if (act.canPack(bench)) foot.prepend(b);
      for (const x of act.extra(bench)) {
        const m = make('button', { type: 'button', textContent: x.label });
        m.addEventListener('click', () => {
          act.close();
          x.act();
        });
        foot.prepend(m);
      }
    }
    box.append(foot);
  }
  // What is on the fire: a bar that fills, and a button to take what is ready.
  function progress() {
    live = null;
    const j = st?.job;
    if (!j) return [];
    const name = ITEMS[j.make].name,
      bar = make('i'),
      words = make('b'),
      take = make('button', { type: 'button', className: 'go', textContent: 'Take', disabled: !j.done });
    take.addEventListener('click', () => {
      act.take(st);
      draw();
      box.querySelector('.shut').focus();
    });
    live = { j, was: j.done + ',' + j.n, bar, words, name };
    const el = make(
      'div',
      { className: 'cooking' },
      pic(j.make),
      make('div', { className: 'what' }, words, make('div', { className: 'track' }, bar)),
      take,
    );
    tick(true);
    return [el];
  }
  function tick(force) {
    if (!open || !live) return;
    const { j, bar, words, name } = live;
    if (!force && live.was !== j.done + ',' + j.n) {
      const on = document.activeElement?.getAttribute('aria-label');
      draw();
      if (on) [...box.querySelectorAll('.go')].find((b) => b.getAttribute('aria-label') === on && !b.disabled)?.focus();
      return;
    }
    const T = timeOf(j.make);
    bar.style.width = (j.n ? (1 - j.left / T) * 100 : 100) + '%';
    words.textContent =
      (j.done ? `${j.done} ${name} ready` : name) +
      (j.n ? `${j.done ? ', ' : ': '}${j.n > 1 ? j.n + ' to go, ' : ''}${Math.ceil(j.left)} s` : '');
  }
  const start = () => {
    open = true;
    box.hidden = false;
    draw();
    (box.querySelector('.go:not(:disabled)') || box.querySelector('.pick button') || box.querySelector('.shut')).focus({
      preventScroll: true,
    });
    box.scrollTop = 0;
  };
  return {
    get open() {
      return open;
    },
    draw,
    tick,
    show(at, p, b = null) {
      where = at;
      player = p;
      st = b || (at === 'fire' ? p.hearth : null);
      bench = p.built.includes(b) || p.room?.things.includes(b) ? b : null;
      options = site = null;
      start();
    },
    site(s, p, f) {
      player = p;
      site = s;
      raise = f;
      options = null;
      live = null;
      start();
    },
    choose(title, list) {
      site = null;
      options = { title, list };
      live = null;
      start();
    },
    hide() {
      if (!open) return;
      open = false;
      box.hidden = true;
      document.activeElement?.blur?.();
    },
  };
}
