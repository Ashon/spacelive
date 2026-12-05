// Writes audio/jupiter.loopromeda.json: a Loopromeda project that approximates
// the "Jupiter sounds" ambience made from Voyager's plasma-wave recordings.
// It is an ordinary Loopromeda project file and can be opened there too.
//
// The numbers come from measuring the reference: almost all energy below
// 1.2 kHz; steady low tones at about 26.4, 31.5, 42.5 and 57 Hz; a 20-250 Hz
// rumble that swells at 0.03-0.27 Hz; narrow noisy bands near 350, 465, 660
// and 790 Hz that flicker independently; and a very wide stereo image.
//
//   node scripts/audio/jupiter.mjs
import { writeFileSync } from 'node:fs'

const STEPS = 4096 // the longest loop: 34 minutes at 30 BPM before anything retriggers
const hold = (keys) => keys.map((key) => ({ step: 0, key, length: STEPS, velocity: 0.8 }))
const smooth = (id, rate) => ({ id, kind: 'lfo', values: { shape: 5, sync: 0, rate, trigger: 1 } }) // Smooth, free-running
const route = (id, source, target, key, amount) => ({ id, source, via: null, target, key, amount })
const slowAmp = { attack: 8, decay: 1, sustain: 1, release: 10, velocity: 0 }

// A0 (27.5 Hz) is the played key; each sine is tuned from it to a measured tone.
const sub = {
  inputs: [
    { id: 'i1', kind: 'osc', values: { wave: 0, fine: -71, phase: 1 }, refs: {} }, // 26.4 Hz
    { id: 'i2', kind: 'osc', values: { wave: 0, semi: 2, fine: 35, phase: 1 }, refs: {} }, // 31.5 Hz
    { id: 'i3', kind: 'osc', values: { wave: 0, semi: 7, fine: 54, phase: 1 }, refs: {} }, // 42.5 Hz
    { id: 'i4', kind: 'osc', values: { wave: 0, semi: 13, fine: -38, phase: 1 }, refs: {} }, // 57 Hz
  ],
  chains: [
    {
      id: 'c1',
      values: { level: 0.8 },
      sends: { i1: 0.9, i2: 0.5, i3: 0.7, i4: 0.3 },
      items: [{ id: 'x1', kind: 'filter', values: { type: 0, cutoff: 140, resonance: 0 } }],
    },
  ],
  modulators: [smooth('m1', 0.07), smooth('m2', 0.11), smooth('m3', 0.05)],
  routes: [
    route('r1', 'm1', 'c1', 'send.i2', 0.3),
    route('r2', 'm2', 'c1', 'send.i3', 0.3),
    route('r3', 'm3', 'c1', 'send.i4', 0.25),
  ],
  amp: slowAmp,
  voice: {},
  effects: [],
  sends: { a: 1, c: 0.25 },
}

// One channel delayed by a few hundredths of a second, then the side signal
// raised: noise that is identical left and right turns into a wide wash.
const wide = [
  { id: 'f1', kind: 'haas', values: { time: 0.031, mix: 1 } },
  { id: 'f2', kind: 'width', values: { width: 2, mono: 20 } },
]

// Each held note is its own voice with its own noise and a random pan, which
// is what makes the image wide rather than a mono hiss in the middle.
const rumble = {
  inputs: [{ id: 'i1', kind: 'noise', values: {}, refs: {} }],
  chains: [
    {
      id: 'c1',
      values: { level: 1 },
      sends: { i1: 0.5 },
      items: [
        { id: 'x1', kind: 'filter', values: { type: 0, cutoff: 210, resonance: 0.15 } },
        { id: 'x2', kind: 'filter', values: { type: 0, cutoff: 420, resonance: 0 } },
      ],
    },
    // The reference is strongest between 80 and 200 Hz: a broad hump there.
    {
      id: 'c2',
      values: { level: 1 },
      sends: { i1: 0.5 },
      items: [
        { id: 'x3', kind: 'filter', values: { type: 2, cutoff: 112, resonance: 0.45 } },
        { id: 'x4', kind: 'filter', values: { type: 0, cutoff: 500, resonance: 0 } },
      ],
    },
  ],
  modulators: [smooth('m1', 0.06), smooth('m2', 0.19), smooth('m3', 0.27)],
  routes: [
    route('r1', 'm1', 'x1', 'cutoff', 0.08),
    route('r2', 'm2', 'c1', 'send.i1', 0.7),
    route('r3', 'm3', 'c2', 'send.i1', 0.6),
    route('r5', 'm1', 'c2', 'send.i1', 0.5),
    route('r4', 'random', 'amp', 'pan', 1),
  ],
  amp: slowAmp,
  voice: {},
  effects: wide,
  sends: { a: 1, c: 0.4 },
}

const band = (n, cutoff, level) => ({
  id: `c${n}`,
  values: { level },
  sends: { i1: 0.5 },
  items: [
    { id: `x${n}a`, kind: 'filter', values: { type: 2, cutoff, resonance: 0.9 } },
    { id: `x${n}b`, kind: 'filter', values: { type: 2, cutoff: cutoff * 1.012, resonance: 0.85 } },
  ],
})
const bands = {
  inputs: [{ id: 'i1', kind: 'noise', values: {}, refs: {} }],
  chains: [band(1, 350, 1), band(2, 465, 0.7), band(3, 660, 0.55), band(4, 790, 0.6)],
  modulators: [smooth('m1', 0.05), smooth('m2', 0.08), smooth('m3', 0.13), smooth('m4', 0.21)],
  routes: [
    route('r1', 'm1', 'c1', 'send.i1', 0.7),
    route('r2', 'm2', 'c2', 'send.i1', 0.7),
    route('r3', 'm3', 'c3', 'send.i1', 0.7),
    route('r4', 'm4', 'c4', 'send.i1', 0.7),
    route('r5', 'random', 'amp', 'pan', 1),
  ],
  amp: slowAmp,
  voice: {},
  effects: wide,
  sends: { a: 0.7, c: 0.9 },
}

const strip = (level) => ({ values: { level, pan: 0 } })
const project = {
  format: 'loopromeda-project',
  version: 1,
  name: 'Jupiter (Voyager) ambience',
  tracks: [
    { id: 't1', kind: 'synth', name: 'Sub tones', sound: sub },
    { id: 't2', kind: 'synth', name: 'Rumble', sound: rumble },
    { id: 't3', kind: 'synth', name: 'Bands', sound: bands },
  ],
  mix: {
    strips: [strip(0.2), strip(1), strip(0.06)],
    buses: [
      { id: 'a', effects: [], values: { level: 1, pan: 0 } },
      { id: 'b', effects: [], values: { level: 0, pan: 0 } }, // unused; buses are positional (a, b, c)
      { id: 'c', effects: [{ id: 'e1', kind: 'reverb', values: { size: 1, decay: 10, damp: 0.7, mix: 1 } }], values: { level: 0.8, pan: 0 } },
    ],
    master: { effects: [], values: { level: 0.4 } },
  },
  song: {
    tempo: 30,
    swing: 0.5,
    meter: { count: 4, unit: 4 },
    loops: {
      t1: [{ steps: STEPS, notes: hold([21]), lanes: [] }],
      t2: [{ steps: STEPS, notes: hold([36, 38, 41, 43, 45, 48, 50, 53]), lanes: [] }],
      t3: [{ steps: STEPS, notes: hold([48, 52, 55, 59]), lanes: [] }],
    },
    off: {},
    scenes: [{ name: 'Jupiter', loops: { t1: 0, t2: 0, t3: 0 } }],
    scene: 0,
  },
}

const out = new URL('../../audio/jupiter.loopromeda.json', import.meta.url)
writeFileSync(out, JSON.stringify(project, null, 2) + '\n')
console.log('wrote', out.pathname)
