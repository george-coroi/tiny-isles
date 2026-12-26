// The inventory: what is in his hands and bag, a chest's contents beside it, and things to make by hand. Also the pop-ups and the label over things in reach.
// It works like Minecraft's: click to pick a pile up and put it down, right-click for half or one, shift-click to send it across.
import { ITEMS, MORE, HOT, count, called, clickSlot, sendSlot, putBack, swap, tidyUp } from './items.js';
import { RECIPES, ready, has } from './craft.js';
import { buildJournal } from './journalui.js';
import { buildMap } from './mapui.js';

const make = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};
export function fill(b, o, pictures) {
  // shows a pile in a slot button: picture, how many, how worn
  const [img, n, wear] = b.children,
    it = o && ITEMS[o.kind];
  img.style.visibility = o ? 'visible' : 'hidden';
  if (o && img.dataset.kind !== o.kind) {
    img.dataset.kind = o.kind;
    img.src = pictures[o.kind];
  }
  n.textContent = o && o.n > 1 ? o.n : '';
  wear.style.width = it?.uses && o.wear < it.uses ? Math.max(6, Math.round((o.wear / it.uses) * 84)) + '%' : 0;
  wear.style.background = o?.wear / it?.uses < 0.25 ? '#e2533a' : '#b6e04f';
  b.classList.toggle('blunt', o?.wear === 0);
}
export const blank = (cls = '', props = {}) =>
  make(
    'button',
    { type: 'button', className: 'slot ' + cls, ...props },
    make('img', { alt: '', draggable: false }),
    make('span'),
    make('i'),
  );

export function buildPackUi(pictures, act) {
  // act: { make(recipe), throwOut(pile), canDrop(), portrait(), settings, wipe(), toFile(), fromFile(), quit, extra(chest), packUp(chest), close(), changed() }
  const box = document.getElementById('pack'),
    pops = document.getElementById('got'),
    tag = document.getElementById('tag'),
    button = document.getElementById('open'),
    carried = document.getElementById('carried');
  const cursor = { o: null };
  let open = false,
    player = null,
    chest = null,
    sure = false,
    page = 'bag',
    saved = null,
    over = null,
    from = null; // saved: when; null = not yet, 0 = refused
  const face = make('img', { className: 'face', alt: '' }),
    note = make('span', { className: 'dim' }),
    name = make('b'),
    text = make('span');
  // Every slot knows its bag and its place in it.
  const slot = (bag, i, cls) => {
    const b = blank(cls);
    b.bag = bag;
    b.i = i;
    b.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.button !== 2) return;
      e.preventDefault();
      b.focus();
      if (e.shiftKey) {
        send(b);
        return;
      }
      const had = !!cursor.o;
      clickSlot(cursor, bag(), i, e.button === 2);
      from = !had && cursor.o ? b : null;
      done(e);
    });
    b.addEventListener('pointerup', (e) => {
      if (from && from !== b && cursor.o) {
        clickSlot(cursor, bag(), i, false);
        done(e);
      }
      from = null;
    }); // dragging works too
    b.addEventListener('pointerenter', () => {
      over = b;
      tell();
    });
    b.addEventListener('pointerleave', () => {
      if (over === b) {
        over = null;
        tell();
      }
    });
    b.addEventListener('focus', () => {
      over = b;
      tell();
    });
    b.addEventListener('keydown', (e) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        if (e.shiftKey) send(b);
        else {
          clickSlot(cursor, bag(), i, false);
          const r = b.getBoundingClientRect();
          done({ clientX: r.right, clientY: r.bottom });
        }
      }
    });
    return b;
  };
  const done = (e) => {
    if (e) move(e);
    draw();
    act.changed();
  };
  // Shift-click: to the chest if one is open, else between the bar and the bag.
  const send = (b) => {
    const mine = b.bag() === player.pack;
    if (chest) sendSlot(b.bag(), b.i, mine ? [[chest.store, 0, chest.store.length]] : [[player.pack, 0, player.pack.length]]);
    else if (mine) sendSlot(player.pack, b.i, b.i < HOT ? [[player.pack, HOT, player.pack.length]] : [[player.pack, 0, HOT]]);
    else sendSlot(b.bag(), b.i, [[player.pack, 0, player.pack.length]]);
    done();
  };
  const bag = () => player.pack,
    hot = Array.from({ length: HOT }, (_, i) => {
      const b = slot(bag, i, 'hot');
      b.append(make('em', { textContent: (i + 1) % 10 }));
      return b;
    }),
    rest = Array.from({ length: MORE - HOT }, (_, i) => slot(bag, i + HOT)),
    off = slot(() => player.off, 0, 'off'),
    store = Array.from({ length: 90 }, (_, i) => slot(() => chest.store, i));
  const tiles = RECIPES.filter((r) => r.at === 'hand').map((r) => {
    const b = make('button', { type: 'button', className: 'tile' }, make('img', { alt: '', src: pictures[r.make] }));
    b.r = r;
    b.addEventListener('click', () => {
      act.make(r);
      done();
    });
    for (const k of ['pointerenter', 'focus'])
      b.addEventListener(k, () => {
        over = b;
        tell();
      });
    b.addEventListener('pointerleave', () => {
      over = null;
      tell();
    });
    return b;
  });
  // The settings page. Each row is a slider, a switch or a choice.
  const redo = [],
    line = (o) => {
      if (o.title) return make('h3', { textContent: o.title });
      const name = make('span', { textContent: o.label }),
        row = make('label', { className: 'set' }, name);
      if (o.choices) {
        const all = o.choices.map(([v, t]) => {
            const b = make('button', { type: 'button', textContent: t });
            b.addEventListener('click', () => {
              o.set(v);
              draw();
            });
            redo.push(() => {
              b.classList.toggle('on', o.get() === v);
              b.setAttribute('aria-pressed', o.get() === v);
            });
            return b;
          }),
          note = make('small'),
          el = make('div', { className: 'set' }, name, make('div', { className: 'pickone' }, ...all), note);
        redo.push(() => {
          note.textContent = o.note?.() || '';
        });
        return el;
      }
      if (o.max) {
        const i = make('input', { type: 'range', min: o.min, max: o.max, step: o.step }),
          v = make('output');
        i.addEventListener('input', () => {
          o.set(+i.value);
          v.textContent = o.show(+i.value);
        });
        redo.push(() => {
          i.value = o.get();
          v.textContent = o.show(o.get());
        });
        row.append(i, v);
        return row;
      }
      const i = make('input', { type: 'checkbox' });
      i.addEventListener('change', () => {
        o.set(i.checked);
        setTimeout(draw, 60);
      });
      redo.push(() => {
        i.checked = o.get();
      });
      row.append(i);
      return row;
    };
  const again = make('button', { type: 'button' }),
    files = make(
      'div',
      { className: 'row' },
      ...[
        ['Save to a file', act.toFile],
        ['Load from a file', act.fromFile],
        ['Go back to an earlier save', act.goBack],
      ].map(([textContent, f]) => {
        const b = make('button', { type: 'button', textContent });
        b.addEventListener('click', () => f());
        return b;
      }),
      again,
    );
  again.addEventListener('click', () => {
    if (!sure) {
      sure = true;
      draw();
      return;
    }
    act.wipe();
  });
  if (act.quit) {
    const b = make('button', { type: 'button', textContent: 'Leave the game' });
    b.addEventListener('click', () => act.quit());
    files.append(b);
  }
  const KEYS = [
    ['W A S D', 'Move. On the raft: W sails, A and D steer, S slows down'],
    ['Shift', 'Sprint, or sail faster'],
    ['Space', 'Jump. Press again in the air to glide'],
    ['Left click', 'Use what is in your hand'],
    ['F or right click', 'Pick up, open, use, land the raft'],
    ['1 to 0, or mouse wheel', 'Change what you are holding'],
    ['X', 'Swap it with your off-hand'],
    ['Q and E, or right-drag', 'Turn the view'],
    ['Ctrl and scroll', 'Zoom. Also + and -, or V'],
    ['Middle click', 'Look the way you are facing'],
    ['C', 'Let go of a cliff. Dive, when you know how. In your hut, turn furniture'],
    ['R', 'Inventory'],
    ['J', 'Journal: what to do next'],
    ['T', 'Map. On the raft, the map of the sea'],
    ['Esc', 'Settings'],
    ['H', 'Show or hide the help'],
    ['M', 'Sound on or off'],
    ...(act.quit ? [['F11', 'Full screen']] : []),
  ];
  const PAD = [
    ['Left stick', 'Move, or sail and steer the raft. Press it to sprint'],
    ['Right stick', 'Look round. Press it to look ahead'],
    ['A', 'Jump, and again in the air to glide. In a window, choose'],
    ['B', 'Let go of a cliff, or dive. In a window, close it'],
    ['X', 'Pick up, open, talk, land the raft. In a window, send across'],
    ['Y', 'Inventory'],
    ['Right trigger', 'Use what is in your hand'],
    ['Left trigger', 'Use your other hand'],
    ['Shoulder buttons', 'Change what you are holding. In a window, change page'],
    ['Up, down', 'Journal, and swap hands'],
    ['Left, right', 'Turn the view an eighth'],
    ['View, menu', 'Map, and settings'],
  ];
  const book = buildJournal(pictures),
    map = buildMap(),
    panes = {
      journal: book.el,
      map: map.el,
      settings: make('div', { className: 'pane' }, ...act.settings.map(line), make('h3', { textContent: 'Your game' }), files),
      controls: make(
        'div',
        { className: 'pane' },
        make('h3', { textContent: 'Keyboard and mouse' }),
        make('dl', {}, ...KEYS.flatMap(([k, t]) => [make('dt', { textContent: k }), make('dd', { textContent: t })])),
        make('h3', { textContent: 'Controller' }),
        make('dl', {}, ...PAD.flatMap(([k, t]) => [make('dt', { textContent: k }), make('dd', { textContent: t })])),
      ),
    };
  const tabs = [
      ['bag', 'Inventory'],
      ['journal', 'Journal'],
      ['map', 'Map'],
      ['settings', 'Settings'],
      ['controls', 'Controls'],
    ].map(([k, textContent]) => {
      const b = make('button', { type: 'button', textContent, role: 'tab' });
      b.k = k;
      b.addEventListener('click', () => {
        page = k;
        sure = false;
        draw();
      });
      return b;
    }),
    tabRow = make('div', { className: 'tabs', role: 'tablist' }, ...tabs);
  const extra = make('div', { className: 'more' }),
    shut = make('button', { type: 'button', textContent: 'Close', title: 'R or Esc' }),
    title = make('h2', { id: 'packname' }),
    makes = make(
      'div',
      { className: 'makes' },
      make('h3', { textContent: 'Make by hand' }),
      make('div', { className: 'tiles' }, ...tiles),
      make('small', { textContent: 'More at a workbench, furnace or fire.' }),
    );
  const who = make(
      'div',
      { className: 'who' },
      face,
      make('div', { className: 'offbox' }, off, make('small', { textContent: 'Off-hand' })),
    ),
    top = make('div', { className: 'top' }, who, makes),
    hold = make('div', { className: 'slots store' }, ...store),
    away = make('button', { type: 'button', textContent: 'Pack up the chest' }),
    sort = make('button', { type: 'button', textContent: 'Sort', title: 'Tidies everything but the bottom row' }),
    rows = make('div', { className: 'slots' }, ...rest),
    barRow = make('div', { className: 'slots bar' }, ...hot),
    tellRow = make('p', { className: 'tell' }, name, text);
  // What can be done with this chest besides filling it.
  const offers = () =>
    extra.replaceChildren(
      ...(chest ? act.extra(chest) : []).map((x) => {
        const b = make('button', { type: 'button', textContent: x.label });
        b.addEventListener('click', () => {
          if (x.stay) {
            x.act();
            done();
            return;
          }
          act.close();
          x.act();
        });
        return b;
      }),
    );
  sort.addEventListener('click', () => {
    if (chest) tidyUp(chest.store);
    tidyUp(player.pack, HOT);
    done();
  });
  away.addEventListener('click', () => {
    act.packUp(chest);
    act.close();
  });
  box.append(
    tabRow,
    title,
    top,
    hold,
    rows,
    barRow,
    tellRow,
    panes.journal,
    panes.map,
    panes.settings,
    panes.controls,
    make('div', { className: 'row foot' }, note, extra, away, sort, shut),
  );
  shut.addEventListener('click', () => act.close());
  button.addEventListener('click', () => {
    button.blur();
    act.close();
  });
  box.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('pointerup', () => {
    from = null;
  });
  const move = (e) => {
    carried.style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
  };
  addEventListener('pointermove', (e) => {
    if (open) move(e);
  });

  // The line at the bottom: what the pointer is on, or how this works.
  function tell() {
    if (!open) return;
    const b = over;
    let o = null;
    if (b?.r) {
      const it = ITEMS[b.r.make];
      name.textContent = it.name + '. ';
      text.textContent = `${it.text} Needs ${Object.entries(b.r.from)
        .map(([k, n]) => `${called(k, n)} (you have ${has(player.pack, k)})`)
        .join(', ')}.`;
      return;
    }
    if (b?.bag) o = b.bag()[b.i];
    const it = o && ITEMS[o.kind];
    name.textContent = it ? it.name + '. ' : '';
    text.textContent = it
      ? it.text +
        (it.food ? ` Gives back ${it.food < 20 ? 'a little health' : it.food === 20 ? '1 heart' : `${it.food / 20} hearts`}.` : '') +
        (it.uses ? (o.wear ? ` ${o.wear} ${o.wear === 1 ? 'use' : 'uses'} left.` : ' It is blunt: mend it at a workbench.') : '')
      : b === off
        ? 'Anything here stays in your other hand. A torch or lantern lights the way while you use something else.'
        : cursor.o
          ? 'Click a slot to put it down. Right-click puts down one. Click outside to drop it.'
          : 'Click to pick up, right-click for half, Shift-click to send it across.';
  }
  function draw() {
    if (!open) return;
    const mine = page === 'bag';
    title.textContent = chest
      ? act.nameOf(chest)
      : { bag: 'Inventory', journal: 'Journal', map: 'Map', settings: 'Settings', controls: 'Controls' }[page];
    title.className = chest ? '' : 'quiet';
    tabRow.hidden = !!chest;
    for (const b of tabs) {
      b.classList.toggle('on', b.k === page);
      b.setAttribute('aria-selected', b.k === page);
    }
    for (const k in panes) panes[k].hidden = page !== k;
    rows.hidden = barRow.hidden = tellRow.hidden = !mine;
    for (const f of redo) f();
    if (page === 'journal') book.draw(player);
    if (page === 'map') map.draw(player);
    again.textContent = sure ? 'Yes, wipe everything' : 'Start again';
    again.classList.toggle('danger', sure);
    top.hidden = !!chest || !mine;
    hold.hidden = !chest;
    away.hidden = !chest || !act.canPack(chest);
    extra.hidden = !chest;
    sort.hidden = !mine;
    if (chest) away.disabled = chest.store.some(Boolean);
    for (const b of [...hot, ...rest, off, ...store]) {
      const all = b.bag === bag || b === off || chest ? b.bag() : null;
      b.hidden = !all || b.i >= all.length;
      if (b.hidden) continue;
      const o = all[b.i];
      fill(b, o, pictures);
      b.setAttribute('aria-label', (b === off ? 'Off-hand: ' : '') + (o ? `${ITEMS[o.kind].name}, ${o.n}` : 'empty'));
      if (b.bag === bag && b.i < HOT) b.classList.toggle('on', b.i === player.hand);
    }
    for (const b of tiles) {
      const can = ready(player, b.r);
      b.classList.toggle('can', can);
      b.setAttribute('aria-label', `Make ${ITEMS[b.r.make].name}`);
      b.setAttribute('aria-disabled', !can);
    }
    carried.hidden = !cursor.o;
    if (cursor.o) {
      carried.firstElementChild.src = pictures[cursor.o.kind];
      carried.lastElementChild.textContent = cursor.o.n > 1 ? cursor.o.n : '';
    }
    const ago = (Date.now() - saved) / 1000;
    note.textContent = sure
      ? 'This clears every island.'
      : saved === null
        ? 'Not saved yet'
        : !saved
          ? 'Not saved: storage is switched off here'
          : ago < 20
            ? 'Saved just now'
            : `Saved ${Math.round(ago / 60) || 1} min ago`;
    tell();
  }
  // Whatever is on the pointer goes back in the bag, or on the ground if there is no room.
  function letGo() {
    if (!cursor.o) return;
    const o = cursor.o;
    cursor.o = null;
    const rest_ = putBack(o, player.pack, player.off);
    if (rest_) act.throwOut(rest_);
  }
  return {
    get open() {
      return open;
    },
    get page() {
      return page;
    },
    turnTo(k) {
      if (chest) return;
      page = k;
      sure = false;
      draw();
    },
    // For a controller: the next page along.
    turnBy(by) {
      if (chest) return;
      const i = tabs.findIndex((b) => b.k === page);
      this.turnTo(tabs[(i + by + tabs.length) % tabs.length].k);
      tabs.find((b) => b.k === page).focus();
    },
    cursor,
    show(on, p, box_ = null, tab_ = 'bag') {
      player = p;
      if (on === open) return;
      if (!on) {
        letGo();
        act.changed();
      }
      open = on;
      sure = false;
      page = tab_;
      chest = on ? box_ : null;
      offers();
      over = from = null;
      box.hidden = !on;
      carried.hidden = true;
      if (on) {
        face.src = act.portrait();
        draw();
        (page === 'bag' ? hot[p.hand] : tabs.find((b) => b.k === page)).focus();
        over = null;
        tell();
      } else document.activeElement?.blur?.();
    },
    // A click outside the window: drop what is on the pointer, or close.
    outside(right) {
      if (!cursor.o) return false;
      if (!act.canDrop()) return true;
      const o = cursor.o;
      if (right && o.n > 1) {
        o.n--;
        act.throwOut({ ...o, n: 1 });
      } else {
        cursor.o = null;
        act.throwOut(o);
      }
      draw();
      act.changed();
      return true;
    },
    key(e) {
      if (page !== 'bag') return false;
      const b = over?.bag ? over : null,
        n = /^Digit\d$/.test(e.code) ? (+e.code[5] + 9) % 10 : -1;
      if (n >= 0) {
        if (b) {
          const all = b.bag();
          if (all === player.pack) swap(player.pack, b.i, n, true);
          else {
            const o = all[b.i];
            all[b.i] = player.pack[n];
            player.pack[n] = o;
          }
          done();
        }
        return true;
      }
      if (e.code === 'KeyX') {
        if (b && b !== off) {
          const all = b.bag(),
            o = all[b.i];
          all[b.i] = player.off[0];
          player.off[0] = o;
          done();
        }
        return true;
      }
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -10, ArrowDown: 10 }[e.code];
      if (!step) return false;
      const line = [...(chest ? store.filter((s) => !s.hidden) : []), ...rest.filter((s) => !s.hidden), ...hot],
        at = line.indexOf(document.activeElement);
      if (at < 0) return false;
      line[Math.max(0, Math.min(line.length - 1, at + step))].focus();
      return true;
    },
    draw,
    saved(ok) {
      saved = ok ? Date.now() : 0;
      draw();
    },
    got(kind, p) {
      let el = pops.querySelector(`[data-kind=${kind}]`);
      if (!el) {
        el = make('div', { className: 'pop' }, make('img', { alt: '', src: pictures[kind] }), make('b'), make('span'));
        el.dataset.kind = kind;
        el.n = 0;
        pops.append(el);
        while (pops.children.length > 4) pops.firstChild.remove();
      }
      el.n++;
      el.children[1].textContent = `+${el.n} ${ITEMS[kind].name}`;
      el.children[2].textContent = count(p.pack, kind);
      clearTimeout(el.timer);
      el.classList.remove('gone');
      el.timer = setTimeout(() => {
        el.classList.add('gone');
        el.timer = setTimeout(() => el.remove(), 350);
      }, 2400);
    },
    tag(word, x, y, key = 'F') {
      if (tag.firstChild.textContent !== key) tag.firstChild.textContent = key;
      tag.style.opacity = word ? 1 : 0;
      if (word) {
        if (tag.lastChild.textContent !== word) tag.lastChild.textContent = word;
        tag.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-100%)`;
      }
    },
  };
}

// The ten things in reach of his hand along the bottom of the screen, with the off-hand beside them.
export function buildBar(pictures, pickSlot, pickOff) {
  const bar = document.getElementById('bar'),
    slots = Array.from({ length: HOT }, (_, i) => {
      const b = blank('', { tabIndex: -1 });
      b.append(make('em', { textContent: (i + 1) % 10 }));
      b.addEventListener('click', () => {
        pickSlot(i);
        b.blur();
      });
      return b;
    }),
    off = blank('off', { tabIndex: -1, title: 'Off-hand. X swaps it with what you are holding.' }),
    word = document.getElementById('holding');
  off.append(make('em', { textContent: 'X' }));
  off.addEventListener('click', () => {
    pickOff();
    off.blur();
  });
  bar.append(off, ...slots);
  let was = '',
    heldWas = '',
    timer = 0;
  return (p) => {
    const now = [...p.off, ...p.pack.slice(0, HOT)].map((o) => (o ? o.kind + o.n + ',' + (o.wear ?? '') : '-')).join() + p.hand;
    if (now === was) return;
    was = now;
    slots.forEach((b, i) => {
      const o = p.pack[i];
      fill(b, o, pictures);
      b.classList.toggle('on', i === p.hand);
      b.setAttribute('aria-label', `${(i + 1) % 10}: ${o ? ITEMS[o.kind].name : 'your stick'}`);
    });
    fill(off, p.off[0], pictures);
    off.setAttribute('aria-label', 'Off-hand: ' + (p.off[0] ? ITEMS[p.off[0].kind].name : 'empty'));
    const o = p.pack[p.hand],
      h = p.hand + (o?.kind ?? '');
    if (h !== heldWas) {
      if (heldWas) {
        word.textContent = o ? ITEMS[o.kind].name : '';
        word.style.opacity = 1;
        clearTimeout(timer);
        timer = setTimeout(() => {
          word.style.opacity = 0;
        }, 1300);
      }
      heldWas = h;
    } // says what you just switched to
  };
}
