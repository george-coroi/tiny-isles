// The islands: names, how to reach them, and their colours. Plain facts, no imports, so anything may read this.
// Which island this is. The page is loaded afresh for each one, so every other file can treat it as the only island there is.
const asked = globalThis.ISLE ?? globalThis.process?.env?.ISLE;
export const ISLES = {
  home: { name: 'Home Isle', text: 'Beach, jungle, a lake, and the mine.', boat: 1 },
  castle: { name: 'Castle Isle', text: 'Stone terraces and a village nobody lives in.', boat: 1 },
  ring: { name: 'Ring Isle', text: 'A thin ring of sand round a bright lagoon.', boat: 1 },
  fire: { name: 'Fire Isle', text: 'Black sand and a mountain that glows. Needs a stronger hull.', boat: 2 },
  blossom: { name: 'Blossom Isle', text: 'Pink woods, a stepped hill, and dry flumes waiting for water. Needs a stronger hull.', boat: 2 },
  pine: { name: 'Pine Isle', text: 'Snow, tall pines, and a herd that never stays put. Needs a stronger hull.', boat: 2 },
};
export const ID = Object.hasOwn(ISLES, asked ?? '') ? asked : 'home',
  HOME = ID === 'home',
  LAVA = ID === 'fire',
  COLD = ID === 'pine';
// Leaf and grass colours that differ from Home, eight tones each.
export const LEAF_TINTS = {
  blossom: {
    // Close together, light on light: strong steps between them would sparkle when the view turns.
    broad: ['#8c4468', '#a4587a', '#c06f8e', '#d886a0', '#e89cb2', '#f3b2c2', '#facad4', '#ffe2e4'],
    gold: ['#a06c84', '#b48298', '#c89aac', '#dab2be', '#e8c6ce', '#f2d8dc', '#f9e6e6', '#fff4f2'],
    grass: ['#2c6a4a', '#387a4c', '#4a8e4e', '#62a452', '#7eb85a', '#9aca64', '#b4da74', '#cce88a'],
    wild: ['#2c6a4a', '#38784c', '#468a4e', '#5a9e54', '#74b25c', '#8ec466', '#a8d476', '#c2e28a'],
    bud: ['#4e5a44', '#606c4a', '#727e52', '#84905c', '#98a26a', '#acb47c', '#c0c492', '#d6d2ac'], // before the water comes
  },
  pine: {
    broad: ['#0e2026', '#153238', '#1e4644', '#2c5d50', '#4b7d6a', '#a3c4cc', '#e2eff5', '#ffffff'], // pine needles, with snow on the bright side
    grass: ['#5c6a6a', '#728078', '#8a9684', '#a1aa92', '#b7bda4', '#cbcfb8', '#dcdfcd', '#ebede0'],
    wild: ['#4c5e5e', '#5e726c', '#738878', '#8a9c88', '#a2b09a', '#b9c3ae', '#cfd6c4', '#e2e7da'],
  },
};
// Ground colours that differ from Home, dark to light.
export const TINTS = {
  blossom: {
    grass: ['#205a48', '#30784c', '#4e9a50', '#78ba56', '#a4d468', '#cce888'],
    jungle: ['#205040', '#2f6c48', '#48884c', '#6ca654', '#94c262', '#bcda80'],
    sand: ['#a08478', '#c8a894', '#e0c4ac', '#f0d8c4', '#fae8d8', '#fff6ec'],
    rock: ['#5a5866', '#787684', '#98949c', '#b8b2b4', '#d4ccca', '#eee6e0'],
    path: ['#7a6460', '#9a8078', '#b89c90', '#d0b8a8', '#e2d0c0', '#f2e4d8'],
  },
  pine: {
    sand: ['#565c6e', '#788294', '#9ca8b8', '#c0ccd8', '#dce6ee', '#f4f9fc'],
    grass: ['#6a84a8', '#8fa9c6', '#b4cadd', '#d2e2ec', '#e8f2f6', '#fbfeff'],
    jungle: ['#485a62', '#62757a', '#869898', '#aebcbc', '#d0dcdc', '#eef5f5'],
    path: ['#4a4048', '#665a5c', '#867872', '#a5988e', '#c4bab0', '#dfd9d2'],
    rock: ['#3a4050', '#525a6a', '#717a88', '#949ca6', '#b8bfc6', '#dde3e8'],
    sea: ['#10304a', '#17466a', '#1f6288', '#3a86a8', '#6cb0c8', '#b8e0ea'],
  },
  home: {},
  castle: {
    sand: ['#8a7458', '#b39a74', '#cfb88e', '#e2cfa6', '#eedfbd', '#f8efd6'],
    rock: ['#5f5a56', '#857c70', '#a89c88', '#c6b99e', '#ddd0b2', '#f0e6c9'],
    grass: ['#1d5040', '#2a6a42', '#458a40', '#6fa843', '#9cc34c', '#c9da62'],
    path: ['#6b5f50', '#857762', '#a29278', '#bbaa8c', '#d0c0a0', '#e2d4b6'],
  },
  ring: {
    sand: ['#a08a72', '#c9b190', '#e2cdaa', '#f0e0c0', '#f9eed4', '#fffaea'],
    sea: ['#0f4a6a', '#12708a', '#1595a0', '#2ebfb8', '#66dccb', '#b4f6e2'],
    grass: ['#1f5a41', '#35793f', '#5b983e', '#86b043', '#b0cc4e', '#d6e06a'],
  },
  fire: {
    sand: ['#15141a', '#211f27', '#2e2b34', '#3d3943', '#504b54', '#6a646a'],
    rock: ['#1c181e', '#2b2328', '#3f3236', '#564448', '#6f5a5a', '#8f7872'],
    path: ['#241a1c', '#38272a', '#50383a', '#694b4a', '#83625c', '#9f7d72'],
    grass: ['#0f3a34', '#165040', '#24693f', '#3f8a3c', '#6ba83e', '#9cc648'],
    lake: ['#5a160e', '#8f2712', '#cf4a1a', '#ff7f2a', '#ffb94a', '#fff0a4'],
  },
};
