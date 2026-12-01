// Generates levels/undertow.json: "Undertow". A cloud shelf over a sunlit sea, a plunge through the surface, then deeper and darker until the Pearl.
// Set pieces borrowed from the CS surf map study (docs/surf-map-notes.md): V-pair switchbacks, narrow steep rails, a row of stepping stones, windows as skill checks,
// twin giants that dip and rise, a booster to reset speed before the hard half. usage: node tools/gen-undertow.js [--rows]   (see tools/course-kit.js)
const K = require('./course-kit.js');
const spec = [
  // 1 CLOUD SHELF: wide and kind, one shape at a time (you will replay this the most)
  { L: 7000, W: 900, v: 1500, hue: 0.54, label: '1 Cloud shelf' },
  { turn: 40, R: 14000, W: 900, v: 2200, air: 0.1 },
  { L: 9500, W: 820, zig: true, v: 2750, air: 0.1 },
  { turn: 55, R: 19000, W: 700, v: 3200, air: 0.12 },
  // 2 SWITCHBACKS: V pairs, uneven lengths, each a little narrower
  { L: 12500, W: 540, zig: true, v: 3300, air: 0.2, hue: 0.5, label: '2 Switchbacks' },
  { L: 8200, W: 500, zig: true, v: 3400, air: 0.22 },
  { L: 14500, W: 460, zig: true, v: 3550, air: 0.2 },
  { L: 7600, W: 430, zig: true, v: 3500, air: 0.24 },
  { L: 10500, W: 470, zig: true, v: 3400, air: 0.18 },
  // 3 THE PLUNGE: off the lip, through the surface, land steep
  { L: 6500, W: 700, v: 3500, hue: 0.47, label: '3 The plunge' },
  { L: 13000, W: 1200, v: 4700, fix: { gap: 9000, drop: 4700, g: 0.3 }, shape: [0.4, -0.2], surface: true, hue: 0.07 },
  { L: 11000, W: 760, v: 4750, air: 0.1 },
  // 4 KELP RAILS: thin and steep
  { L: 17500, W: 330, hr: 1.6, zig: true, v: 4800, air: 0.2, hue: 0.05, label: '4 Kelp rails' },
  { turn: 34, R: 36000, W: 430, v: 4850, air: 0.16 },
  { L: 15500, W: 280, hr: 1.75, zig: true, v: 4900, air: 0.24 },
  { L: 9800, W: 265, hr: 1.85, zig: true, v: 4950, air: 0.22 },
  { turn: 28, R: 38000, W: 300, hr: 1.7, v: 4950, air: 0.2 },
  { L: 12000, W: 270, hr: 1.8, zig: true, v: 4980, air: 0.26 },
  // 5 STEPPING STONES: short pieces, quick transfers; the booster guarantees the entry speed
  { L: 9000, W: 560, zig: true, v: 5000, air: 0.2, boost: { at: 0.5, min: 4800 }, hue: 0.9, label: '5 Stepping stones' },
  { L: 6600, W: 500, zig: true, v: 5050, air: 0.2 },
  { L: 8200, W: 470, zig: true, v: 5100, air: 0.2 },
  { L: 6000, W: 460, zig: true, v: 5150, air: 0.22 },
  { L: 8800, W: 400, zig: true, v: 5200, air: 0.22 },
  { L: 5600, W: 380, zig: true, v: 5220, air: 0.3 },
  // 6 THE TRENCH: great banked sweeps with windows to thread
  { turn: 42, R: 36000, W: 520, v: 5250, air: 0.18, hue: 0.12, label: '6 The trench' },
  { L: 15000, W: 440, zig: true, v: 5300, air: 0.28, window: { at: 0.55, w: 760, h: 680 } },
  { turn: 34, R: 42000, W: 460, v: 5350, air: 0.18 },
  { L: 13000, W: 410, zig: true, v: 5400, air: 0.3, window: { at: 0.5, w: 620, h: 560 } },
  { L: 9000, W: 380, zig: true, v: 5420, air: 0.34, window: { at: 0.6, w: 560, h: 520 } },
  // 7 TWIN GIANTS: they dip and rise
  { L: 22000, W: 600, zig: true, v: 5450, air: 0.18, fix: { g: 0.035 }, shape: [0.13, -0.07], hue: 0.97, label: '7 Twin giants' },
  { L: 19000, W: 480, zig: true, v: 5500, air: 0.2, fix: { g: 0.03 }, shape: [0.1, -0.06] },
  // 8 THE PEARL: one last sweep and a thin runway into the light
  { turn: 60, R: 40000, W: 560, v: 5600, air: 0.16, hue: 0.82, label: '8 The Pearl' },
  { L: 14000, W: 340, hr: 1.5, zig: true, v: 5700, air: 0.28, hoop: { at: 0.5, boost: 180 } },
  { L: 10000, W: 310, hr: 1.6, zig: true, v: 5700, air: 0.26 },
  { L: 16000, W: 560, v: 5700, air: 0.12 },
];
const meta = {
  name: 'Undertow', author: 'Paper Snail Surf', scenery: 'undertow', theme0: 0, music: 'stairwell', pull: 0.3, fall: 0, guide: 0xfff2c4, frameColor: 0xfff27a,
  // sky above the surface, then teal, deep blue, violet black. t = share of the pieces; the dive lands on piece 11 of 35 and the world flips (worlds.js) as the camera goes under
  palette: [
    { t: 0, top: 0x2f5fb8, mid: 0x7fb4e8, bot: 0xffe6c2, gnd: 0x4a8ab0 },
    { t: 0.17, top: 0x2b52a8, mid: 0x86a8e0, bot: 0xffd0b0, gnd: 0x3a78a0 },
    { t: 0.276, top: 0x3f4f9c, mid: 0xc094c0, bot: 0xffae94, gnd: 0x2f6890 },
    { t: 0.292, top: 0x2c9498, mid: 0x105a74, bot: 0x0b4660, gnd: 0x041c2e },
    { t: 0.62, top: 0x185c88, mid: 0x0c365e, bot: 0x09264a, gnd: 0x031022 },
    { t: 0.84, top: 0x24307a, mid: 0x181c50, bot: 0x221a50, gnd: 0x050820 },
    { t: 1, top: 0x4a3a94, mid: 0x3a2870, bot: 0x7a4a90, gnd: 0x0c0a28 },
  ],
};
// difficulty dial, applied from section 4 on (the opening stays kind): ramp width, flight time between ramps, window size. HARD='0.8,1.6,0.85' node tools/gen-undertow.js
K.dial(spec, 12, process.env.HARD || '0.8,1.75,0.85');
if (require.main === module) K.make('undertow', meta, spec, { log: true, rows: process.argv.includes('--rows') });
module.exports = { meta, spec };
