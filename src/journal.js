// The journal: what to do next, and everything he has found. Pure rules, no graphics.
import { ITEMS, KINDS, count, called } from './items.js';
import { ID } from './isles.js';
import { MOUNTAIN, POND, CAVE, WRECK, REEF, ICE, TUNDRA, GROTTO } from './world.js';
import { KEYS, plan, DONE } from './sites.js';
import { whereIs } from './bags.js';
import { ALL_TRIALS } from './trials.js';
import { taleGoal } from './village.js';
import { STATIONS, stationIn, upgradeNeed, levelOf } from './base.js';
export { whereIs };

export const WHERE = { hut: 'home', garden: 'home', gate: 'home', lift: 'home', hall: 'castle', shack: 'ring', forge: 'fire' };
const ISLE = { home: 'Home Isle', castle: 'Castle Isle', ring: 'Ring Isle', fire: 'Fire Isle', pine: 'Pine Isle', blossom: 'Blossom Isle' };
export const PLACES = {
  summit: { name: 'The summit', hint: 'The highest point of Home Isle.', isle: 'home', x: MOUNTAIN.x, z: MOUNTAIN.z, r: 6, high: true },
  lake: { name: 'The jungle lake', hint: 'Follow the water on Home Isle.', isle: 'home', x: POND.x, z: POND.z, r: 15 },
  cave: {
    name: 'The crystal cave',
    hint: 'There is a way into the mountain on Home Isle.',
    isle: 'home',
    x: CAVE.x,
    z: CAVE.z,
    r: 6,
    low: true,
  },
  wreck: { name: 'The wreck', hint: 'Half a boat, on a beach on Home Isle.', isle: 'home', x: WRECK.x, z: WRECK.z, r: 5 },
  behind: {
    name: 'The secret room',
    hint: 'Some waterfalls hide things. On Home Isle.',
    isle: 'home',
    x: GROTTO.x,
    z: GROTTO.z,
    r: 4,
    low: true,
  },
  castle: { name: 'The castle top', hint: 'Up through three walls on Castle Isle.', isle: 'castle', x: MOUNTAIN.x, z: MOUNTAIN.z, r: 7 },
  village: { name: 'The red village', hint: 'Red roofs on Castle Isle.', isle: 'castle', x: 37, z: 3, r: 9 },
  stones: { name: 'The standing stones', hint: 'In the middle of Ring Isle.', isle: 'ring', x: 0, z: 0, r: 7 },
  reef: {
    name: 'The coral reef',
    hint: 'Under the lagoon at Ring Isle. You have to dive.',
    isle: 'ring',
    x: REEF.x,
    z: REEF.z,
    r: REEF.r,
    dive: -1.5,
  },
  hole: { name: 'The blue hole', hint: 'In the middle of the reef. Straight down.', isle: 'ring', x: REEF.x, z: REEF.z, r: 6, dive: -7.5 },
  crater: { name: 'The crater', hint: 'It glows. On Fire Isle.', isle: 'fire', x: MOUNTAIN.x, z: MOUNTAIN.z, r: 13 },
  lichen: {
    name: 'The lichen fields',
    hint: 'Open ground on Pine Isle, where the herd is.',
    isle: 'pine',
    x: TUNDRA.x,
    z: TUNDRA.z,
    r: 13,
  },
  ice: { name: 'The frozen lake', hint: 'On Pine Isle. Mind your feet.', isle: 'pine', x: ICE.x, z: ICE.z, r: 8 },
  whale: { name: 'The whale', hint: 'Far out at sea. Keep sailing.', isle: 'sea', x: 0, z: 0, r: 0 },
  spring: {
    name: 'The warm spring',
    hint: 'At the top of the steps on Blossom Isle.',
    isle: 'blossom',
    x: MOUNTAIN.x,
    z: MOUNTAIN.z,
    r: 6,
  },
  peak: {
    name: 'The white peak',
    hint: 'The top of Pine Isle. Take something warm.',
    isle: 'pine',
    x: MOUNTAIN.x,
    z: MOUNTAIN.z,
    r: 7,
    high: true,
  },
};
export const HINTS = {
  bream: 'In the sea.',
  parrotfish: 'In the sea.',
  carp: 'In the jungle lake.',
  catfish: 'In the jungle lake.',
  goldcarp: 'In the jungle lake, if you are very patient.',
  squid: 'In the sea at Home Isle, at night.',
  eel: 'In the jungle lake, at night.',
  snapper: 'In the sea at Castle Isle.',
  lanternfish: 'In the sea at Castle Isle, at night.',
  flyingfish: 'In the sea at Ring Isle.',
  ray: 'In the sea at Ring Isle, when it rains.',
  emberperch: 'In the sea at Fire Isle.',
  grouper: 'In the sea at Fire Isle, at night.',
  char: 'In the sea at Pine Isle.',
  petalfish: 'In the sea at Blossom Isle.',
};
export const FISH = KINDS.filter((k) => ITEMS[k].fish),
  DISHES = ['grilled', 'bakedyam', 'salad', 'skewer', 'soup', 'glowsoup', 'moonsoup', 'curry', 'stew', 'berrytea'],
  THINGS = KINDS.filter((k) => !FISH.includes(k) && !DISHES.includes(k));
export function note(p, id) {
  if (p.seen[id]) return false;
  p.seen[id] = 1;
  return true;
}
// Everything he can be shown to have had: in his bag, his chests, or put down.
export function lookThrough(p) {
  const all = [...p.pack, ...p.off];
  for (const b of [...p.built, ...(p.room?.things || [])]) {
    note(p, b.kind);
    all.push(...(b.store || []));
  }
  for (const o of all) if (o) note(p, o.kind);
}
export function lookRound(p) {
  for (const [k, q] of Object.entries(PLACES))
    if (
      q.isle === ID &&
      !p.seen['at:' + k] &&
      Math.hypot(p.x - q.x, p.z - q.z) < q.r &&
      (!q.low || p.y < CAVE.floor + 2.5) &&
      (!q.high || p.y > 18) &&
      (!q.dive || (p.mode === 'dive' && p.y < q.dive))
    ) {
      p.seen['at:' + k] = 1;
      return q;
    }
  return null;
}
export const stageOf = (p, key) => (WHERE[key] === ID ? p.sites : p.others[WHERE[key]]?.sites)?.[key] || 0;
const say = (list) => (list.length > 1 ? list.slice(0, -1).join(', ') + ' and ' + list.at(-1) : list[0]);
const lacking = (p, need) => {
  const l = Object.entries(need)
    .map(([k, n]) => [k, n - count(p.pack, k)])
    .filter(([, n]) => n > 0);
  return l.length ? `You still need ${say(l.map(([k, n]) => called(k, n)))}.` : 'You have everything you need.';
};
// What he could do now, best first. There is always at least one.
export function goals(p) {
  const g = [],
    seen = (k) => !!p.seen[k],
    add = (title, how, pic) => g.push({ title, how, pic }),
    ruin = (key) => {
      const k = stageOf(p, key);
      if (k < DONE)
        add(
          `${k ? 'Finish' : 'Rebuild'} the ${plan(key).name.toLowerCase()}`,
          `${ISLE[WHERE[key]]}, part ${k + 1} of 3: ${plan(key).steps[k].toLowerCase()}. ${lacking(p, plan(key).need[k])}`,
          Object.keys(plan(key).need[k])[0],
        );
    };
  if (!seen('bench')) add('Make a workbench', `By hand, in your inventory (R). ${lacking(p, { stick: 6, fibre: 2 })}`, 'bench');
  if (!seen('axe') && !seen('copperaxe') && !seen('blackaxe'))
    add('Make an axe', `At a workbench. An axe gets you wood. ${lacking(p, { stick: 3, stone: 2, fibre: 2 })}`, 'axe');
  ruin('hut');
  if (!seen('pick') && !seen('copperpick') && !seen('ironpick') && !seen('emberpick'))
    add('Make a pick', `At a workbench. Then look for the mine, in the cave. ${lacking(p, { stick: 3, stone: 2, fibre: 2 })}`, 'pick');
  if (!seen('furnace')) add('Make a furnace', `At a workbench. It turns ore into metal. ${lacking(p, { stone: 8, clay: 4 })}`, 'furnace');
  else if (!seen('copperbar')) add('Melt some copper', 'Dig copper and coal in the mine, and put them in a furnace.', 'copperbar');
  if (p.boat < 1)
    add('Mend the raft', `It is at your camp. There are other islands out there. ${lacking(p, { wood: 10, fibre: 8, metal: 2 })}`, 'wood');
  ruin('garden');
  ruin('gate');
  ruin('lift');
  const tale = p.boat >= 1 && (p.tale || seen('at:village')) && taleGoal(p.tale || 0, p);
  if (tale) add(...tale, 'stone');
  if (p.boat >= 1) {
    ruin('hall');
    ruin('shack');
  }
  if (p.boat === 1)
    add('Put a copper hull on the raft', `Then it can reach Fire Isle. ${lacking(p, { copperbar: 6, wood: 8, shell: 4 })}`, 'copperbar');
  if (p.boat > 1) ruin('forge');
  {
    // One he can get to: Home first, then wherever the raft goes.
    const far = { castle: 1, ring: 1, fire: 2, pine: 2 },
      t =
        p.guide > 4 &&
        ALL_TRIALS.find(
          (q) =>
            !p.best?.[q.id] &&
            p.boat >= (far[q.isle] || 0) &&
            (q.isle !== 'pine' || seen('at:lichen')) &&
            (q.kind !== 'dive' || p.perks?.includes('shack')),
        );
    if (t)
      add(
        'Win a trial stone',
        `${ISLE[t.isle]}: ${t.name.toLowerCase()}. ${t.kind === 'ride' ? 'First, feed a reindeer until it lets you ride. ' : ''}Look for a tall carved stone.`,
        t.isle === 'pine' ? 'lichen' : 'stone',
      );
  }
  if (p.boat > 1 && !p.flow)
    add('Sail to Blossom Isle', 'The hill there has gone dry. Climb to the spring at the top, and open a gate.', 'fibre');
  else if (p.flow && p.flow !== 255)
    add(
      'Bring Blossom Isle into flower',
      `Every pool needs its water back. ${[...p.flow.toString(2)].filter((k) => k === '1').length} of 8 gates are open. Two flumes need mending: 4 wood and 2 fibre each.`,
      'fibre',
    );
  if (p.boat > 1 && !seen('at:lichen'))
    add('Sail to Pine Isle', 'It is cold there. Take a torch, or berry tea. Look for the reindeer on the open ground.', 'lichen');
  else if (seen('at:lichen') && !seen('coat'))
    add(
      'Make a warm coat',
      `Reindeer drop wool when they are fed, together and left in peace. ${lacking(p, { wool: 8, fibre: 4 })}`,
      'wool',
    );
  if (stageOf(p, 'shack') >= DONE && !p.seen['at:reef'])
    add('Dive to the coral reef', 'Swim out into the lagoon at Ring Isle, where the water turns dark blue. C goes down.', 'coral');
  if (p.room) {
    if (!stationIn(p, 'bench')) add('Put a workbench in your hut', 'Open the one outside and choose Move it into my hut.', 'bench');
    if (!stationIn(p, 'furnace')) add('Put a furnace in your hut', 'Open the one outside and choose Move it into my hut.', 'furnace');
    if (!stationIn(p, 'stove'))
      add('Build a kitchen for your hut', `At a workbench. ${lacking(p, { stone: 10, clay: 6, copperbar: 1 })}`, 'stove');
    const next = p.room.things.filter((t) => upgradeNeed(t)).sort((a, b) => levelOf(a) - levelOf(b))[0];
    if (next)
      add(
        `Upgrade your ${STATIONS[next.kind].name.toLowerCase()}`,
        `To level ${levelOf(next) + 1}: ${STATIONS[next.kind].steps[levelOf(next)].toLowerCase()}. ${lacking(p, upgradeNeed(next))}`,
        next.kind,
      );
  }
  if (p.deepest < 20) {
    const next = Math.floor(p.deepest / 5) * 5 + 5;
    add(
      `Reach level ${next} of the mine`,
      `${p.deepest ? `You have been down to level ${p.deepest}` : 'You have not been down yet'}. Take food and a light.`,
      'coal',
    );
  }
  const dish = DISHES.find((k) => !seen(k)),
    fish = FISH.find((k) => !seen(k)),
    place = Object.entries(PLACES).find(
      ([k, q]) =>
        q.isle !== 'sea' && !seen('at:' + k) && (q.isle === 'home' || p.boat > (['fire', 'pine', 'blossom'].includes(q.isle) ? 1 : 0)),
    );
  if (dish) add('Try a new dish', 'Look at what a campfire can make. Food is how you heal.', dish);
  if (fish) add('Catch a new fish', HINTS[fish], 'rod');
  if (place) add('Find somewhere new', place[1].hint, 'stick');
  if (!g.length) add('Do whatever you like', 'You have done everything there is. Go fishing.', 'rod');
  if (p.bags.length)
    g.splice(1, 0, { title: 'Fetch your bag', how: whereIs(p.bags.at(-1)) + '. Half your materials are in it.', pic: 'fibre' });
  return g;
}
