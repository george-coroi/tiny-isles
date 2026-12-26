// Steps, water, wind and everything he touches are real recordings (sounds/, see sounds/CREDITS.txt). Birds, insects, drips and chimes are made
// from simple tones as the game runs. Nothing plays until the first key or click.
const rand = (a, b) => a + Math.random() * (b - a),
  clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// The kit works on any audio context, so tests can render it without speakers.
export const CLIPS = {
  sand: 6,
  grass: 6,
  path: 6,
  stone: 6,
  water: 4,
  splash: 2,
  swish: 4,
  cloth: 4,
  grip: 2,
  hit: 2,
  rubble: 2,
  bite: 3,
  thump: 0,
  wave: 4,
  rain: 0,
  falls: 0,
  wind: 0,
}; // how many of each; 0 = just one, with no number
const LONG = new Set(['wave', 'falls', 'wind', 'rain']);
export const fetchClips = () =>
  Promise.all(
    Object.entries(CLIPS).flatMap(([k, n]) =>
      Array.from({ length: n || 1 }, (_, i) =>
        fetch(`sounds/${k}${n ? i + 1 : ''}.${LONG.has(k) ? 'mp3' : 'wav'}`)
          .then((r) => (r.ok ? r.arrayBuffer() : null))
          .then((b) => [k, b])
          .catch(() => [k, null]),
      ),
    ),
  );
export async function openClips(ctx, raw) {
  const out = {};
  await Promise.all(
    raw.map(async ([k, b]) => {
      if (b)
        try {
          (out[k] ||= []).push(await ctx.decodeAudioData(b.slice(0)));
        } catch {}
    }),
  );
  return out;
}

export function makeKit(ctx, out, clips = {}) {
  const len = ctx.sampleRate * 2,
    hiss = ctx.createBuffer(1, len, ctx.sampleRate),
    d = hiss.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  // Everything goes through a gentle limiter; "echo" is the cave.
  const bus = ctx.createDynamicsCompressor(),
    echo = ctx.createConvolver(),
    send = ctx.createGain(),
    tail = ctx.createBuffer(2, ctx.sampleRate * 1.6, ctx.sampleRate);
  bus.threshold.value = -5;
  bus.knee.value = 4;
  bus.ratio.value = 12;
  bus.attack.value = 0.001; // set high: a low threshold makes the browser turn quiet sounds up
  for (let c = 0; c < 2; c++) {
    const t = tail.getChannelData(c);
    for (let i = 0; i < t.length; i++) t[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / t.length, 3);
  }
  echo.buffer = tail;
  send.gain.value = 0;
  bus.connect(out);
  send.connect(echo);
  echo.connect(bus);
  const place = (node, pan) => {
    const p = ctx.createStereoPanner();
    p.pan.value = clamp(pan, -0.8, 0.8);
    node.connect(p);
    p.connect(bus);
    p.connect(send);
  };
  const shape = (g, at, gain, attack, dur) => {
    g.gain.value = 0;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  };

  const PUFF = 4,
    NOTE = 2; // filtering takes most of the noise away, so puffs need a bigger push. Measured against the sea, so a footstep is heard over it
  // A puff of filtered noise.
  function puff({ f, to = f, q = 0.7, type = 'bandpass', dur = 0.1, gain = 0.1, attack = 0.004, wait = 0, pan = 0 }) {
    const at = ctx.currentTime + wait,
      s = ctx.createBufferSource(),
      b = ctx.createBiquadFilter(),
      g = ctx.createGain();
    s.buffer = hiss;
    b.type = type;
    b.Q.value = q;
    b.frequency.setValueAtTime(f, at);
    b.frequency.exponentialRampToValueAtTime(to, at + dur);
    shape(g, at, gain * PUFF, attack, dur);
    s.connect(b);
    b.connect(g);
    place(g, pan);
    s.start(at, rand(0, 1.5), dur + 0.05);
  }
  // A note that may slide.
  function note({ f, to = f, wave = 'sine', dur = 0.1, gain = 0.1, attack = 0.005, wait = 0, pan = 0, soft = 0 }) {
    const at = ctx.currentTime + wait,
      o = ctx.createOscillator(),
      g = ctx.createGain();
    o.type = wave;
    o.frequency.setValueAtTime(f, at);
    o.frequency.exponentialRampToValueAtTime(to, at + dur);
    shape(g, at, gain * NOTE, attack, dur);
    if (soft) {
      const b = ctx.createBiquadFilter();
      b.type = 'lowpass';
      b.frequency.value = soft;
      o.connect(b);
      b.connect(g);
    } else o.connect(g);
    place(g, pan);
    o.start(at);
    o.stop(at + dur + 0.05);
  }
  // A recording: never the same one twice running, and each time a little higher or lower, louder or softer, brighter or duller.
  const lastOne = {};
  function shot(name, { gain = 0.5, rate = 1, vary = 0.09, low = 0, pan = 0, wait = 0, from = 0, long = 0, soft = 0.004 } = {}) {
    // soft: how gently it starts
    const all = clips[name];
    if (!all?.length) return;
    let i = (Math.random() * all.length) | 0;
    if (all.length > 1 && i === lastOne[name]) i = (i + 1) % all.length;
    lastOne[name] = i;
    const at = ctx.currentTime + wait,
      s = ctx.createBufferSource(),
      g = ctx.createGain(),
      b = ctx.createBiquadFilter();
    s.buffer = all[i];
    s.playbackRate.value = rate * rand(1 - vary, 1 + vary);
    b.type = 'lowpass';
    b.frequency.value = (low || 9000) * rand(0.75, 1.2);
    const v = gain * rand(0.72, 1.1);
    g.gain.value = 0;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(v, at + soft);
    if (long) {
      g.gain.setValueAtTime(v, at + long * 0.6);
      g.gain.linearRampToValueAtTime(0, at + long);
    }
    s.connect(b);
    b.connect(g);
    place(g, pan + rand(-0.06, 0.06));
    s.start(at, from);
    if (long) s.stop(at + long + 0.02);
  }
  // A recording that never stops. Two copies at slightly different speeds, so you never hear it come round.
  function river(name) {
    const g = ctx.createGain(),
      b = ctx.createBiquadFilter(),
      p = ctx.createStereoPanner();
    g.gain.value = 0;
    b.type = 'lowpass';
    b.frequency.value = 3000;
    b.connect(g);
    g.connect(p);
    p.connect(bus);
    const buf = clips[name]?.[0];
    if (buf)
      [
        [0.93, 0],
        [1.04, 0.47],
      ].forEach(([r, o]) => {
        const s = ctx.createBufferSource();
        s.buffer = buf;
        s.loop = true;
        s.loopStart = 0.08;
        s.loopEnd = buf.duration - 0.08;
        s.playbackRate.value = r;
        s.connect(b);
        s.start(0, buf.duration * o);
      });
    return (gain, freq, pan = 0, slow = 0.25) => {
      const t = ctx.currentTime;
      g.gain.setTargetAtTime(gain, t, slow);
      b.frequency.setTargetAtTime(freq, t, slow);
      p.pan.setTargetAtTime(clamp(pan, -0.7, 0.7), t, slow);
    };
  }
  // A sound that never stops, only gets louder and softer.
  function loop(type, f, q = 0.5) {
    const s = ctx.createBufferSource(),
      b = ctx.createBiquadFilter(),
      g = ctx.createGain(),
      p = ctx.createStereoPanner();
    s.buffer = hiss;
    s.loop = true;
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    g.gain.value = 0;
    s.connect(b);
    b.connect(g);
    g.connect(p);
    p.connect(bus);
    s.start(0, rand(0, 1.9));
    return (gain, freq, pan = 0, slow = 0.25) => {
      const t = ctx.currentTime;
      g.gain.setTargetAtTime(gain, t, slow);
      if (freq) b.frequency.setTargetAtTime(freq, t, slow);
      p.pan.setTargetAtTime(clamp(pan, -0.7, 0.7), t, slow);
    };
  }

  // ---- Bare feet: by ground. k = how hard ----
  const FEET = {
    sand: (k) => shot('sand', { gain: 0.15 * k, rate: 0.95, low: 1500, soft: 0.03 }),
    grass: (k) => {
      shot('grass', { gain: 0.13 * k, rate: 0.8, low: 1900, soft: 0.02 });
      shot('path', { gain: 0.05 * k, rate: 0.7, low: 400, soft: 0.012 });
    },
    path: (k) => {
      shot('path', { gain: 0.14 * k, rate: 0.75, low: 550, soft: 0.012 });
      shot('sand', { gain: 0.06 * k, rate: 1.1, low: 1600, soft: 0.03 });
    },
    snow: (k) => {
      shot('sand', { gain: 0.15 * k, rate: 0.72, low: 2600, soft: 0.02 });
      shot('grass', { gain: 0.06 * k, rate: 0.6, low: 1500, soft: 0.03 });
    },
    ice: (k) => shot('stone', { gain: 0.09 * k, rate: 1.25, low: 2200, soft: 0.01 }),
    stone: (k) => shot('stone', { gain: 0.14 * k, rate: 0.75, low: 1000, soft: 0.01 }),
    water: (k) => shot('water', { gain: 0.2 * k, rate: 0.8, low: 2600, soft: 0.02 }),
  };
  const FIVE = [523, 587, 659, 784, 880, 1047, 1175, 1319],
    chime = (f, wait = 0, gain = 0.09, dur = 0.7, pan = 0) => {
      note({ f, dur, gain, wait, pan });
      note({ f: f * 2.76, dur: dur * 0.4, gain: gain * 0.25, wait, pan });
    };
  let gem = 0;
  const SCALE = [262, 330, 349, 392, 494, 523],
    SONG = [2, 3, 5, 4, 3, 0, 1, 2, 4, 5, 5, 4, 2, 1, 0, 2, 4, 2, 4, 1, 0],
    pluck = (list, step, gain) =>
      list.forEach((n, i) => {
        note({ f: SCALE[n], wave: 'triangle', dur: step * 2.6, gain, attack: 0.006, soft: 1800, wait: i * step });
        note({ f: SCALE[n] * 2, dur: step * 0.7, gain: gain * 0.35, attack: 0.004, wait: i * step });
      });
  // The lion's purr: slow, low beats that swell and fade.
  const purr = (wait) => {
    for (let i = 0; i < 14; i++)
      note({
        f: 74 - i * 0.6,
        to: 58,
        wave: 'triangle',
        dur: 0.075,
        gain: 0.11 * Math.sin(((i + 1) / 15) * Math.PI),
        attack: 0.02,
        wait: wait + i * 0.075,
      });
  };
  // ---- Everything else ----
  const play = {
    jump: () => {
      shot('cloth', { gain: 0.3, rate: 1.25, low: 3000, long: 0.3 });
    },
    leap: () => {
      shot('cloth', { gain: 0.45, rate: 1.15, low: 3500, long: 0.35 });
      shot('grip', { gain: 0.25 });
    },
    grab: () => {
      shot('grip', { gain: 0.45, rate: 0.9 });
      shot('path', { gain: 0.35, low: 1200 });
    },
    grip: () => {
      shot('grip', { gain: 0.3 });
      if (Math.random() < 0.4) shot('stone', { gain: 0.08, rate: 1.3 });
    },
    mantle: () => {
      shot('cloth', { gain: 0.45, rate: 0.95, low: 3000 });
      shot('path', { gain: 0.35, rate: 0.85, low: 800, wait: 0.16 });
    },
    splash: () => {
      shot('splash', { gain: 0.75, rate: 0.95 });
      shot('water', { gain: 0.45, rate: 0.7, low: 2500 });
    },
    stroke: () => shot('water', { gain: 0.24, rate: 0.62, low: 1700, vary: 0.14 }),
    swish: () => shot('swish', { gain: 0.3, rate: 0.85, low: 3500 }),
    crack: () => {
      shot('hit', { gain: 0.6, rate: 0.95 });
      chime(FIVE[2] * 2, 0, 0.03, 0.35);
    },
    burst: () => {
      shot('rubble', { gain: 0.8, rate: 0.95 });
      shot('hit', { gain: 0.5, rate: 0.7 });
      [0, 2, 4, 7].forEach((n, i) => chime(FIVE[n] * 2, 0.06 + i * 0.05, 0.035, 0.5));
    },
    stone: () => {
      chime(FIVE[gem++ % FIVE.length], 0, 0.1, 0.6);
    },
    goldheart: () => [0, 2, 4].forEach((n, i) => chime(FIVE[n], i * 0.1, 0.09, 0.8)),
    heart: () => [0, 2, 3, 5, 7].forEach((n, i) => chime(FIVE[n], i * 0.1, 0.1, 0.9)),
    hurt: () => {
      shot('thump', { gain: 0.6, rate: 1.05 });
      shot('cloth', { gain: 0.35, long: 0.3 });
    },
    ate: () => {
      for (const w of [0, 0.17, 0.33]) shot('bite', { gain: 0.4, rate: 1.5, wait: w, vary: 0.15 });
      chime(FIVE[3], 0.45, 0.04, 0.4);
    },
    got: () => {
      shot('grip', { gain: 0.32, rate: 0.95 });
      note({ f: 392, to: 523, dur: 0.12, gain: 0.05, attack: 0.012, wait: 0.05 });
    },
    raised: () => {
      for (const w of [0, 0.2, 0.36]) shot('hit', { gain: 0.4, rate: 0.75, low: 2200, wait: w });
      shot('thump', { gain: 0.6, rate: 0.8, wait: 0.5 });
      shot('rubble', { gain: 0.25, rate: 0.9, low: 2500, wait: 0.5 });
    },
    restored: () => [0, 2, 4, 5, 7].forEach((n, i) => chime(FIVE[n], 0.5 + i * 0.13, 0.08, 1.1)),
    rested: () => [4, 2, 0].forEach((n, i) => chime(FIVE[n], i * 0.22, 0.06, 1)),
    planted: () => {
      shot('grass', { gain: 0.3, rate: 0.9 });
      shot('thump', { gain: 0.2, rate: 1.3 });
    },
    ripe: () => [0, 3].forEach((n, i) => chime(FIVE[n], i * 0.12, 0.05, 0.5)),
    nothingworn: () => chime(FIVE[1], 0, 0.05, 0.5),
    died: () => [4, 2, 1, 0].forEach((n, i) => chime(FIVE[n] / 2, 0.1 + i * 0.2, 0.07, 0.9)),
    bagback: () => {
      shot('cloth', { gain: 0.5, rate: 0.9 });
      [0, 2, 4].forEach((n, i) => chime(FIVE[n], 0.1 + i * 0.09, 0.06, 0.6));
    },
    // The old song, in five plucked notes of an island scale, and the three bits of it that the island kept.
    humwell: () => pluck([5, 4, 2, 1, 0], 0.34, 0.08),
    humwind: () => pluck([0, 1, 2, 4, 5], 0.3, 0.08),
    humwaves: () => pluck([2, 4, 2, 4, 1, 2], 0.4, 0.08),
    songwhole: () => pluck(SONG, 0.3, 0.1),
    song: () => pluck(SONG, 0.42, 0.07),
    theft: () => shot('hit', { gain: 0.3, rate: 0.8 }),
    watch: () => chime(SCALE[0] / 1, 0.3, 0.05, 1.2),
    thieflook: () => [0, 0.12].forEach((w, i) => note({ f: 520 + i * 160, dur: 0.09, gain: 0.05, attack: 0.01, wait: w })),
    thiefheard: () => note({ f: 700, to: 420, dur: 0.22, gain: 0.07, attack: 0.01 }),
    denfound: () => pluck([0, 2, 4, 5], 0.16, 0.08),
    cubhome: () => pluck([0, 2, 4, 5, 4, 5], 0.18, 0.09),
    cubmeets: () => purr(0),
    musiccomes: () => pluck([2, 4, 5], 0.24, 0.07),
    sealamp: () => {
      shot('water', { gain: 0.35, rate: 0.7, low: 1600 });
      pluck([0, 2, 4, 5], 0.12, 0.08);
    },
    seabell: () => {
      note({ f: 392, dur: 1.6, gain: 0.07 });
      note({ f: 392 * 2.4, dur: 0.7, gain: 0.02 });
    },
    seaknock: () => shot('thump', { gain: 0.9, rate: 0.5 }),
    hushline: () => note({ f: 196, dur: 1.4, gain: 0.07, attack: 0.1 }),
    hushmet: () => pluck([5, 4, 2, 1, 0], 0.4, 0.09),
    lionstep: () => shot('rubble', { gain: 0.3, rate: 0.6, low: 900, long: 0.3 }),
    gateopen: () => {
      shot('hit', { gain: 0.4, rate: 0.6, low: 1800 });
      shot('water', { gain: 0.5, rate: 0.8, wait: 0.25 });
      shot('splash', { gain: 0.4, rate: 0.8, wait: 0.35 });
    },
    flumebroken: () => play.full(),
    poolfills: () => shot('splash', { gain: 0.5, rate: 0.75 }),
    poolfull: () => pluck([0, 2, 4, 5], 0.16, 0.08),
    allbloom: () => pluck([0, 1, 2, 4, 5, 4, 5], 0.2, 0.1),
    hopin: () => shot('splash', { gain: 0.5, rate: 1.1 }),
    skim: () => shot('splash', { gain: 0.6, rate: 1.2 }),
    flungout: () => shot('splash', { gain: 0.6, rate: 0.9 }),
    mossling: () =>
      [0, 2, 1, 3, 5].forEach((n, i) =>
        note({ f: SCALE[n] * 4, to: SCALE[n] * 4.2, dur: 0.09, gain: 0.05, attack: 0.008, wait: i * 0.085 }),
      ),
    flowerhops: () => note({ f: 700, to: 1300, dur: 0.12, gain: 0.05, attack: 0.01 }),
    gapstone: () => play.full(),
    starfalls: () => [7, 6, 5, 4, 3, 2, 1, 0].forEach((n, i) => chime(FIVE[n] * 1.5, i * 0.11, 0.035, 0.6)),
    starlands: () => chime(FIVE[0], 0, 0.08, 1.4),
    starcaught: () => pluck([0, 2, 4, 5, 4, 5], 0.12, 0.09),
    letter: () => shot('cloth', { gain: 0.4, rate: 1.2 }),
    gullmob: () => [0, 0.2, 0.35, 0.6].forEach((w) => setTimeout(() => play.gull((Math.random() - 0.5) * 1.4, 1.2), w * 1000)),
    hauled: () => {
      shot('thump', { gain: 0.4, rate: 1.1 });
      shot('splash', { gain: 0.25, rate: 1.3 });
    },
    whale: () => [0, 1.1, 2.4].forEach((w, i) => note({ f: 170 + i * 40, to: 90 + i * 60, dur: 1.3, gain: 0.07, attack: 0.3, wait: w })),
    dolphins: () => [0, 0.12, 0.2, 0.5, 0.6].forEach((w, i) => note({ f: 1800 + i * 220, to: 2600, dur: 0.07, gain: 0.03, wait: w })),
    roughsea: () => shot('wave', { gain: 0.7, rate: 0.8 }),
    lionlook: () => chime(FIVE[0], 0.1, 0.05, 0.9),
    lionwake: () => {
      shot('rubble', { gain: 0.6, rate: 0.8, low: 3000 });
      purr(0.5);
      [0, 2, 4, 7].forEach((n, i) => chime(FIVE[n], 0.7 + i * 0.1, 0.07, 0.9));
    },
    lionplay: () => purr(0),
    lionhop: () => shot('swish', { gain: 0.35, rate: 0.6, low: 2500 }),
    lionland: () => shot('thump', { gain: 0.5, rate: 0.7 }),
    lionfriend: () => {
      purr(0);
      [0, 2, 4, 5, 7].forEach((n, i) => chime(FIVE[n], 0.3 + i * 0.11, 0.08, 1));
    },
    lionstone: () => shot('rubble', { gain: 0.6, rate: 0.7, low: 2500 }),
    lionfroze: () => shot('rubble', { gain: 0.35, rate: 0.7, low: 2500 }),
    granhome: () => [0, 2, 4, 5, 7].forEach((n, i) => chime(FIVE[n], 0.3 + i * 0.13, 0.08, 1.1)),
    grancomes: () => [2, 4].forEach((n, i) => chime(FIVE[n], i * 0.14, 0.06, 0.8)),
    marketcomes: () => [2, 4, 5].forEach((n, i) => chime(FIVE[n], i * 0.14, 0.06, 0.8)),
    talk: () =>
      [0, 0.09, 0.17].forEach((w, i) => note({ f: 300 + i * 40, to: 340 + i * 30, dur: 0.07, gain: 0.05, attack: 0.012, wait: w })),
    task: () => [2, 4].forEach((n, i) => chime(FIVE[n], i * 0.1, 0.06, 0.6)),
    guided: () => [0, 2, 4, 7].forEach((n, i) => chime(FIVE[n], i * 0.1, 0.07, 0.9)),
    dive: () => {
      shot('splash', { gain: 0.6, rate: 0.8 });
      shot('water', { gain: 0.5, rate: 0.5, low: 900 });
    },
    surfaced: () => {
      shot('splash', { gain: 0.45, rate: 1.1 });
      shot('water', { gain: 0.3, rate: 0.9 });
    },
    gasp: () => {
      note({ f: 420, to: 260, dur: 0.25, gain: 0.07, attack: 0.03 });
      shot('water', { gain: 0.5, rate: 0.6, low: 1200 });
    },
    updraught: () => {
      shot('swish', { gain: 0.4, rate: 0.55, low: 1800 });
      shot('cloth', { gain: 0.4, rate: 0.8 });
    },
    rumble: () => {
      shot('rubble', { gain: 0.22, rate: 0.55, low: 700, long: 1 });
    },
    crash: () => {
      shot('thump', { gain: 0.7, rate: 0.75 });
      shot('rubble', { gain: 0.6, rate: 0.85, low: 3000 });
    },
    creak: () => {
      note({ f: 190, to: 150, wave: 'sawtooth', soft: 700, dur: 0.28, gain: 0.05, attack: 0.05 });
      note({ f: 240, to: 170, wave: 'sawtooth', soft: 800, dur: 0.2, gain: 0.04, attack: 0.04, wait: 0.3 });
    },
    hiss: () => shot('water', { gain: 0.22, rate: 2.2, low: 8000, long: 1 }),
    put: () => shot('thump', { gain: 0.3, rate: 1.4 }),
    full: () => {
      note({ f: 220, to: 185, dur: 0.14, gain: 0.07, attack: 0.02 });
      note({ f: 185, to: 165, dur: 0.16, gain: 0.06, attack: 0.02, wait: 0.13 });
    },
    whack: () => {
      shot('hit', { gain: 0.42, rate: 0.7, low: 2200 });
      shot('grass', { gain: 0.35, rate: 0.7, low: 4000, wait: 0.03 });
      shot('grass', { gain: 0.25, rate: 0.6, low: 3500, wait: 0.12 });
    },
    dropped: () => shot('thump', { gain: 0.3, rate: 1.1, wait: 0.55 }),
    clink: () => {
      shot('hit', { gain: 0.3, rate: 1.7 });
      note({ f: 1900, to: 1750, dur: 0.12, gain: 0.03 });
    },
    chop: () => {
      shot('hit', { gain: 0.5, rate: 0.62, low: 1800 });
      shot('grass', { gain: 0.25, rate: 0.7, low: 3500, wait: 0.04 });
    },
    dig: () => {
      shot('hit', { gain: 0.42, rate: 0.95, low: 5000 });
      shot('rubble', { gain: 0.16, rate: 1.3, low: 2500, long: 0.25 });
    },
    broke: () => shot('rubble', { gain: 0.6, rate: 0.95, low: 4000 }),
    made: () => {
      shot('thump', { gain: 0.35, rate: 1.2 });
      [0, 2, 4].forEach((n, i) => chime(FIVE[n], 0.05 + i * 0.09, 0.05, 0.5));
    },
    mended: () => {
      for (const w of [0, 0.16]) shot('hit', { gain: 0.28, rate: 1.4, wait: w });
      chime(FIVE[3], 0.32, 0.05, 0.5);
    },
    built: () => {
      shot('thump', { gain: 0.6, rate: 0.85 });
      shot('hit', { gain: 0.25, rate: 0.7, low: 1500, wait: 0.05 });
    },
    blunt: () => {
      note({ f: 300, to: 210, wave: 'triangle', dur: 0.22, gain: 0.08 });
    },
    cooking: () => {
      shot('water', { gain: 0.14, rate: 2, low: 6000, long: 0.5 });
      shot('thump', { gain: 0.25, rate: 1.3 });
    },
    done: () => {
      [0, 3].forEach((n, i) => chime(FIVE[n], i * 0.12, 0.05, 0.5));
    },
    buff: () => {
      [0, 2, 4, 6].forEach((n, i) => chime(FIVE[n], i * 0.07, 0.045, 0.5));
    },
    faded: () => chime(FIVE[0], 0, 0.04, 0.5),
    sizzle: () => {
      shot('water', { gain: 0.5, rate: 1.7, low: 7000 });
      shot('splash', { gain: 0.3, rate: 1.4 });
    },
    treasure: () => {
      shot('thump', { gain: 0.5, rate: 0.7 });
      [0, 2, 3, 5, 7].forEach((n, i) => chime(FIVE[n], 0.15 + i * 0.1, 0.07, 0.9));
    },
    sail: () => {
      shot('cloth', { gain: 0.7, rate: 0.7 });
      shot('wave', { gain: 0.6, rate: 0.9, wait: 0.2 });
    },
    ladder: () => {
      for (const w of [0, 0.19, 0.38]) {
        shot('path', { gain: 0.35, rate: 1.15, low: 1500, wait: w });
        shot('grip', { gain: 0.2, wait: w + 0.05 });
      }
    },
    cast: () => shot('swish', { gain: 0.3, rate: 0.7, low: 3000 }),
    reel: () => {
      for (const w of [0, 0.07, 0.14, 0.21]) shot('grip', { gain: 0.16, rate: 1.7, wait: w, long: 0.05 });
    },
    plop: () => shot('water', { gain: 0.3, rate: 1.25, long: 0.3 }),
    nibble: () => {
      note({ f: 620, to: 900, dur: 0.07, gain: 0.05 });
    },
    early: () => shot('water', { gain: 0.3, rate: 1.1 }),
    gone: () => shot('water', { gain: 0.2, rate: 0.9 }),
    bite: () => {
      shot('splash', { gain: 0.35, rate: 1.3, long: 0.5 });
      note({ f: 880, to: 1175, dur: 0.14, gain: 0.08 });
      note({ f: 880, to: 1175, dur: 0.14, gain: 0.08, wait: 0.16 });
    },
    caught: () => {
      shot('splash', { gain: 0.5, rate: 1.1 });
      [0, 2, 3, 5].forEach((n, i) => chime(FIVE[n], 0.1 + i * 0.08, 0.06, 0.6));
    },
    bag: () => shot('cloth', { gain: 0.35, rate: 1.1, low: 3500 }),
    thud: () => {
      shot('thump', { gain: 0.8, rate: 0.75 });
      shot('rubble', { gain: 0.35, rate: 0.8, low: 1500 });
    },
    wash: () => {
      shot('wave', { gain: 0.8, rate: 0.95 });
      shot('splash', { gain: 0.3, wait: 0.5 });
    },
    open: () => {
      shot('cloth', { gain: 0.7, rate: 0.8 });
      shot('swish', { gain: 0.3, rate: 0.5, low: 1500 });
      shot('thump', { gain: 0.25, rate: 1.3, wait: 0.1 });
    },
    skid: () => {
      shot('sand', { gain: 0.3, rate: 0.8, low: 2500 });
      shot('grass', { gain: 0.15, rate: 0.7 });
    },
    drip: (pan = 0) => {
      note({ f: rand(900, 1300), to: rand(1500, 2200), dur: 0.06, gain: 0.06, pan });
    },
    crackle: (pan = 0, k = 1) =>
      puff({ f: rand(1500, 4200), q: 3, dur: rand(0.012, 0.04), gain: rand(0.05, 0.16) * k, attack: 0.001, pan }),
    // Birds and insects
    whistle: (pan = 0, k = 1) => {
      const f = rand(2100, 2900);
      for (let i = 0, n = 3 + ((Math.random() * 3) | 0); i < n; i++)
        note({ f: f * (1 - i * 0.07), to: f * (0.86 - i * 0.07), dur: 0.12, gain: 0.035 * k, attack: 0.02, wait: i * 0.17, pan });
    },
    trill: (pan = 0, k = 1) => {
      const f = rand(3000, 3800);
      for (let i = 0; i < 9; i++)
        note({ f, to: f * 1.12, dur: 0.045, gain: 0.02 * k * (1 - i * 0.06), attack: 0.01, wait: i * 0.062, pan });
    },
    dove: (pan = 0, k = 1) => {
      for (const [w, f, l] of [
        [0, 430, 0.22],
        [0.32, 520, 0.34],
        [0.8, 430, 0.26],
        [1.12, 425, 0.26],
      ])
        note({ f, to: f * 0.93, dur: l, gain: 0.05 * k, attack: 0.07, wait: w, pan });
    },
    gull: (pan = 0, k = 1) => {
      for (let i = 0, n = 2 + ((Math.random() * 3) | 0); i < n; i++)
        note({
          f: 1250 - i * 40,
          to: 800 - i * 30,
          wave: 'sawtooth',
          soft: 2000,
          dur: 0.26,
          gain: 0.022 * k,
          attack: 0.05,
          wait: i * 0.34,
          pan,
        });
    },
    squawk: (pan = 0, k = 1) => {
      for (const w of [0, 0.2]) {
        note({ f: rand(620, 760), to: 480, wave: 'sawtooth', soft: 2600, dur: 0.16, gain: 0.05 * k, attack: 0.02, wait: w, pan });
        puff({ f: 2100, to: 1500, q: 1.5, dur: 0.15, gain: 0.05 * k, attack: 0.02, wait: w, pan });
      }
      for (let i = 0; i < 5; i++) puff({ f: 700, q: 0.7, dur: 0.07, gain: 0.05 * k, attack: 0.02, wait: 0.1 + i * 0.13, pan });
    },
    cricket: (pan = 0, k = 1) => {
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 3; j++) note({ f: 4100, dur: 0.03, gain: 0.02 * k, attack: 0.008, wait: i * 0.32 + j * 0.045, pan });
    },
  };
  return {
    ctx,
    play,
    loop,
    river,
    shot,
    quiet: () => bus.disconnect(),
    step: (ground, k = 1) => (FEET[ground] || FEET.grass)(k),
    land: (ground, k) => {
      (FEET[ground] || FEET.grass)(1.1 + k * 0.6);
      shot('thump', { gain: 0.12 + 0.6 * k, rate: 1.1, low: 1200 });
    },
    cave: (v) => send.gain.setTargetAtTime(v * 0.35, ctx.currentTime, 0.4),
  };
}

// The sounds of the place itself: sea, falls, fire, wind and birds. at: what is near, worked out by the game each frame.
export function makePlace(kit) {
  const sea = kit.loop('lowpass', 500),
    falls = kit.river('falls'),
    air = kit.river('wind'),
    wet = kit.river('rain'),
    hush = kit.loop('lowpass', 240);
  let t = rand(0, 9),
    bird = 1.5,
    wave = 0,
    next = 0,
    drip = 2,
    wing = false;
  return (at, dt) => {
    t += dt;
    next -= dt;
    const open = 1 - at.cave;
    if (wing !== at.glide) {
      wing = at.glide;
      if (wing) kit.play.open();
    }
    if (next <= 0) {
      next = 0.1;
      sea(0.022 * at.sea * (1 - at.cave * 0.8), 420, 0, 0.6); // a low bed under the waves
      falls(0.62 * at.falls * (1 - at.cave * 0.7), 700 + 5000 * at.falls * at.falls, at.fallsPan);
      air(
        (0.05 + 0.3 * at.high) * open + (at.glide ? 0.25 + 0.5 * at.speed : 0),
        500 + 700 * at.high + (at.glide ? 1500 * at.speed : 0),
        0,
        0.4,
      );
      wet(0.5 * (at.rain || 0) * (1 - at.cave * 0.85), at.indoors ? 650 : 5200, 0, 0.8);
      hush(at.cave * 0.05, 200);
      kit.cave(at.cave);
    }
    // One real wave after another, each its own size and speed, from its own side.
    if (at.sea > 0.04 && (wave -= dt) < 0) {
      wave = rand(1.5, 3.4);
      kit.shot('wave', {
        gain: rand(0.16, 0.42) * at.sea * (1 - at.cave * 0.8),
        rate: rand(0.72, 0.98),
        vary: 0,
        low: 700 + 5000 * at.sea * at.sea,
        pan: rand(-0.5, 0.5),
      });
    }
    if (at.fire > 0 && Math.random() < dt * 14 * at.fire) kit.play.crackle(at.firePan, at.fire);
    if (at.cave > 0.6 && (drip -= dt) < 0) {
      drip = rand(1.2, 4.5);
      kit.play.drip(rand(-0.7, 0.7));
    }
    if (open > 0.6 && !(at.rain > 0.4) && (bird -= dt) < 0) {
      bird = rand(2.2, 6.5);
      const pan = rand(-0.8, 0.8),
        far = rand(1, 2.2),
        roll = Math.random();
      if (at.night > 0.5) {
        bird *= 0.55;
        if (roll < 0.9) kit.play.cricket(pan, far * 0.9);
        else kit.play.dove(pan, far * 0.6);
      } else if (at.sea > 0.5 && roll < 0.5) kit.play.gull(pan, far);
      else if (at.wild > 0.5 && roll < 0.35) kit.play.cricket(pan, far);
      else kit.play[['whistle', 'trill', 'dove'][(Math.random() * 3) | 0]](pan, far * (1 - at.sea * 0.5));
    }
  };
}

// Turns it all on at the first key or click. M switches it off and on, and the choice is remembered.
export function makeSound() {
  const raw = fetchClips();
  let kit = null,
    wild = null,
    place = null,
    master = null,
    nature = null,
    loud = 0.8,
    calls = 1,
    off = false;
  try {
    off = localStorage.getItem('isles-sound') === 'off';
  } catch {}
  const wake = () => {
    if (!kit) {
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A) return;
      const ctx = new A();
      master = ctx.createGain();
      master.gain.value = off ? 0 : loud;
      master.connect(ctx.destination);
      nature = ctx.createGain();
      nature.gain.value = calls;
      nature.connect(master);
      kit = makeKit(ctx, master);
      wild = makeKit(ctx, nature);
      place = makePlace(wild);
      raw
        .then((r) => openClips(ctx, r))
        .then((clips) => {
          const old = [kit, wild];
          kit = makeKit(ctx, master, clips);
          wild = makeKit(ctx, nature, clips);
          place = makePlace(wild);
          old.forEach((k) => k.quiet());
        });
    }
    if (kit.ctx.state === 'suspended' && !document.hidden) kit.ctx.resume();
  };
  addEventListener('keydown', wake);
  addEventListener('pointerdown', wake);
  document.addEventListener('visibilitychange', () => {
    if (kit) document.hidden ? kit.ctx.suspend() : kit.ctx.resume();
  });
  const live =
    (f) =>
    (...a) => {
      if (kit && !off && kit.ctx.state === 'running') f(...a);
    };
  return {
    play: live((name, ...a) => kit.play[name]?.(...a)),
    step: live((g, k) => kit.step(g, k)),
    land: live((g, k) => kit.land(g, k)),
    place: live((at, dt) => {
      place(at, dt);
      kit.cave(at.cave);
    }),
    // Both from 0 to 100: everything, and just the sea, wind, birds and insects.
    levels(all, outside) {
      loud = all / 100;
      calls = outside / 100;
      if (!kit) return;
      const t = kit.ctx.currentTime;
      master.gain.setTargetAtTime(off ? 0 : loud, t, 0.05);
      nature.gain.setTargetAtTime(calls, t, 0.05);
    },
    toggle() {
      off = !off;
      try {
        localStorage.setItem('isles-sound', off ? 'off' : 'on');
      } catch {}
      if (kit) master.gain.setTargetAtTime(off ? 0 : loud, kit.ctx.currentTime, 0.05);
      return !off;
    },
    get on() {
      return !off;
    },
    get state() {
      return kit ? kit.ctx.state : 'asleep';
    },
  };
}
