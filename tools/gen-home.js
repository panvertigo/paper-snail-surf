// Generates levels/home.json: "Home", a warm run through a living room at golden hour and on into the kitchen at evening (Jeffry 2026-12-04: "surfing by a fridge and stuff").
// The snail is tiny, the furniture is mountains. Easy to mid: wide ramps, long sweeps, one big drop through the doorway, a plunge off the fridge top.
// Labels name the set piece each section rides past; WORLDS.home (worlds.js) places the furniture from them. usage: node tools/gen-home.js [--rows]   (see tools/course-kit.js)
const K = require('./course-kit.js');
const spec = [
  // 1 THE BOOKSHELF: start on top of it, wide and kind (replayed on every attempt)
  { L: 7600, W: 920, v: 1500, hue: 0.08, label: '1 The bookshelf' },
  { turn: 42, R: 16000, W: 880, v: 2200, air: 0.1 },
  { L: 8400, W: 820, zig: true, v: 2700, air: 0.1 },
  // 2 THE SOFA: one long ramp along the sofa back, sunlight raking across
  { L: 17000, W: 800, zig: true, v: 3200, air: 0.12, hue: 0.03, label: '2 The sofa' },
  { turn: 34, R: 24000, W: 760, v: 3450, air: 0.12 },
  // 3 THE LAMP: a big banked sweep round the floor lamp's pole
  { turn: 105, R: 15000, W: 820, v: 3600, air: 0.14, hue: 0.11, label: '3 The lamp' },
  // 4 THE COFFEE TABLE: two long transfers over the rug
  { L: 9500, W: 660, zig: true, v: 3800, air: 0.24, hue: 0.05, label: '4 The coffee table' },
  { L: 8500, W: 620, zig: true, v: 3900, air: 0.28, hoop: { at: 0.5, boost: 150 } },
  // 5 THE RECORD PLAYER
  { L: 11500, W: 640, zig: true, v: 4000, air: 0.2, hue: 0.95, label: '5 The record player' },
  { turn: 30, R: 30000, W: 620, v: 4100, air: 0.16 },
  // 6 THE DOORWAY: one big drop through the door frame, warm light to kitchen light
  { L: 14000, W: 950, v: 4400, fix: { g: 0.2, gap: 2600, drop: 1500 }, shape: [0.46, -0.17], hue: 0.13, label: '6 The doorway' },
  { L: 10000, W: 700, zig: true, v: 4450, air: 0.16 },
  // 7 THE COUNTER: long ramps along the counter edge under the cabinet lights
  { L: 15500, W: 540, hr: 1.5, zig: true, v: 4500, air: 0.2, hue: 0.55, label: '7 The counter' },
  { turn: 28, R: 38000, W: 540, v: 4550, air: 0.18 },
  { L: 12000, W: 500, hr: 1.55, zig: true, v: 4600, air: 0.22 },
  // 8 THE STOOLS: weaving between tall legs
  { L: 8000, W: 520, zig: true, v: 4650, air: 0.24, hue: 0.07, label: '8 The stools' },
  { L: 7200, W: 500, zig: true, v: 4680, air: 0.26 },
  { L: 8800, W: 520, zig: true, v: 4700, air: 0.24 },
  // 9 THE FRIDGE: up along its side, then the plunge off the top past the magnets
  { turn: 40, R: 36000, W: 600, v: 4720, air: 0.18, hue: 0.5, label: '9 The fridge' },
  { L: 15000, W: 950, v: 5000, fix: { g: 0.2, gap: 3600, drop: 600 }, shape: [0.46, -0.17] },
  { L: 12000, W: 640, zig: true, v: 5050, air: 0.2 },
  // 10 THE CINNAMON ROLL: the runway onto the plate
  { turn: 48, R: 40000, W: 640, v: 5100, air: 0.16, hue: 0.09, label: '10 The cinnamon roll' },
  { L: 14000, W: 760, v: 5100, air: 0.12, gmax: 0.04 },
];
const meta = {
  name: 'Home', author: 'Paper Snail Surf', scenery: 'home', theme0: 0, music: 'countryroads', pull: 0.3, fall: 0, guide: 0xfff0c8, frameColor: 0xfff27a,
  // the room's air: golden hour through the window, warm lamplight at dusk, then the kitchen's evening glow (still warm, never dark)
  palette: [
    { t: 0, top: 0x6a4a3a, mid: 0xc48a5a, bot: 0xffc488, gnd: 0x4a3024 },
    { t: 0.3, top: 0x5a3a36, mid: 0xb06a4c, bot: 0xf0a070, gnd: 0x3e2820 },
    { t: 0.5, top: 0x3a2a34, mid: 0x7a4a46, bot: 0xd08a62, gnd: 0x2e2020 },
    { t: 0.62, top: 0x34303a, mid: 0x6a5a5a, bot: 0xd8b48a, gnd: 0x2a2424 },
    { t: 1, top: 0x2e2a36, mid: 0x5e4e56, bot: 0xe0a878, gnd: 0x262024 },
  ],
};
if (require.main === module) K.make('home', meta, spec, { log: true, rows: process.argv.includes('--rows') });
module.exports = { meta, spec };
