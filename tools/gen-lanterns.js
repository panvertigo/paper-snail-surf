// Generates levels/lanterns.json: "Lantern Rise". Over a sleeping paper town at dusk; the lanterns lift off as you ride, until the sky is full of them and the dawn comes up.
// Set pieces borrowed from the CS surf map study (docs/surf-map-notes.md): a quarter-pipe drop, a swirl, a fan of steep spokes, thin rails, stepping stones,
// framed windows and a chute. usage: node tools/gen-lanterns.js [--rows]   (see tools/course-kit.js)
const K = require('./course-kit.js');
const spec = [
  // 1 ROOFTOPS: wide and kind
  { L: 7500, W: 900, v: 1500, hue: 0.62, label: '1 Rooftops' },
  { turn: 48, R: 15000, W: 880, v: 2250, air: 0.1 },
  { L: 8200, W: 800, zig: true, v: 2800, air: 0.1 },
  { turn: 44, R: 21000, W: 720, v: 3200, air: 0.12 },
  // 2 THE LONG FALL: a quarter pipe, steep easing to flat
  { L: 14000, W: 950, v: 4400, fix: { g: 0.2, gap: 2600, drop: 1500 }, shape: [0.46, -0.17], hue: 0.07, label: '2 The long fall' },
  { L: 10000, W: 700, zig: true, v: 4500, air: 0.16 },
  // 3 THE SWIRL
  { loop: { R: 1700, phi: 0.45, bank: 66, turns: 2, W: 750 }, label: '3 The swirl' },
  { L: 11000, W: 950, v: 4550, fix: { gap: 800 } },
  // 4 THE SPOKES: steep and short, each skewed against the one before, like crossing the spokes of a wheel
  { L: 7000, W: 460, hr: 1.85, zig: true, v: 4600, air: 0.17, skew: 5, hue: 0.92, label: '4 The spokes' },
  { L: 5200, W: 430, hr: 1.9, zig: true, v: 4650, air: 0.18, skew: 7 },
  { L: 6400, W: 420, hr: 1.9, zig: true, v: 4700, air: 0.17, skew: 4 },
  { L: 4800, W: 400, hr: 1.9, zig: true, v: 4720, air: 0.19, skew: 8 },
  { L: 7800, W: 420, hr: 1.85, zig: true, v: 4780, air: 0.17, skew: 6 },
  // 5 PAPER BRIDGES: thin rails
  { L: 15000, W: 310, hr: 1.65, zig: true, v: 4850, air: 0.22, hue: 0.12, label: '5 Paper bridges' },
  { turn: 30, R: 36000, W: 340, hr: 1.6, v: 4900, air: 0.18 },
  { L: 12500, W: 280, hr: 1.75, zig: true, v: 4950, air: 0.24 },
  { L: 8500, W: 260, hr: 1.85, zig: true, v: 5000, air: 0.22 },
  { turn: 26, R: 38000, W: 300, hr: 1.7, v: 5000, air: 0.2 },
  { L: 14500, W: 270, hr: 1.8, zig: true, v: 5030, air: 0.26 },
  // 6 LANTERN STONES
  { L: 8800, W: 520, zig: true, v: 5050, air: 0.2, boost: { at: 0.5, min: 4900 }, hue: 0.99, label: '6 Lantern stones' },
  { L: 5800, W: 440, zig: true, v: 5100, air: 0.26 },
  { L: 7000, W: 420, zig: true, v: 5150, air: 0.24 },
  { L: 5400, W: 400, zig: true, v: 5200, air: 0.3 },
  { L: 8200, W: 420, zig: true, v: 5250, air: 0.22 },
  // 7 MOON GATES: great sweeps, gates to thread
  { turn: 44, R: 40000, W: 520, v: 5300, air: 0.18, hue: 0.7, label: '7 Moon gates' },
  { L: 13000, W: 430, zig: true, v: 5350, air: 0.3, window: { at: 0.55, w: 760, h: 700 } },
  { turn: 32, R: 44000, W: 440, v: 5400, air: 0.2 },
  { L: 10500, W: 400, zig: true, v: 5450, air: 0.32, window: { at: 0.5, w: 620, h: 580 } },
  { L: 12000, W: 420, zig: true, v: 5500, air: 0.28, window: { at: 0.55, w: 600, h: 560 } },
  { turn: 38, R: 46000, W: 430, v: 5550, air: 0.2 },
  { L: 8000, W: 380, zig: true, v: 5600, air: 0.36, window: { at: 0.6, w: 540, h: 520 } },
  // 8 THE CHUTE
  { L: 18000, W: 330, hr: 2.0, zig: true, v: 5900, air: 0.22, hue: 0.04, label: '8 The chute', gmax: 0.2 },
  // 9 FIRST LIGHT: one last dip and rise, then the runway into the dawn
  { L: 21000, W: 560, zig: true, v: 5900, air: 0.2, fix: { g: 0.035 }, shape: [0.13, -0.07], hue: 0.1, label: '9 First light' },
  { turn: 56, R: 44000, W: 520, v: 5950, air: 0.18 },
  { L: 13000, W: 360, hr: 1.5, zig: true, v: 6000, air: 0.28, hoop: { at: 0.5, boost: 180 } },
  { L: 15000, W: 700, v: 6000, air: 0.12, gmax: 0.04 },
];
const meta = {
  name: 'Lantern Rise', author: 'Paper Snail Surf', scenery: 'lanterns', theme0: 0, music: 'countryroads', pull: 0.3, fall: 0, guide: 0xbff6ff, frameColor: 0xfff27a,
  // last light, indigo, deep night full of lanterns, then rose and gold dawn
  palette: [
    { t: 0, top: 0x2a2a6e, mid: 0x8a5a9c, bot: 0xffa070, gnd: 0x2a1c40 },
    { t: 0.16, top: 0x181a56, mid: 0x4a3a86, bot: 0xb8628a, gnd: 0x1a1436 },
    { t: 0.42, top: 0x080c30, mid: 0x14205c, bot: 0x2f3f7e, gnd: 0x070a1e },
    { t: 0.7, top: 0x060a28, mid: 0x182660, bot: 0x3a5290, gnd: 0x060818 },
    { t: 0.86, top: 0x1e2064, mid: 0x6a4688, bot: 0xd07a86, gnd: 0x241a44 },
    { t: 1, top: 0x36509c, mid: 0xb87898, bot: 0xe8a884, gnd: 0x3a2c50 },
  ],
};
// the spokes keep their own widths (the skew is the difficulty there); the dial starts at the paper bridges
K.dial(spec, 13, process.env.HARD || '0.8,1.75,0.85');
if (require.main === module) K.make('lanterns', meta, spec, { log: true, rows: process.argv.includes('--rows') });
module.exports = { meta, spec };
