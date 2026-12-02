// Generates levels/ink.json: "The Ink", remade (2026-12-02). A dark well. The course winds down and inward in one great spiral, so every lap lies under the last and the
// finish (a lit pillar at the bottom) can be seen from the first second. Each lap is a staircase: a banked arc, then a leap of about two seconds into the dark, down to the
// next arc. Cutting across the well drops you into the void (a fall ends the run); window gates the size of walls close off the shaft. The only way down is round and round.
// usage: node tools/gen-ink.js [--rows]   (see tools/course-kit.js). Env: PRESET=normal|hard|brutal (writes ink / ink-hard / ink-brutal), N (arc pieces), SEED, HARD, NAME.
// Then: node tools/regate.js <name> turns its gates round (holes off the lazy line, a disc to go round, a swinging disc, a rising and falling hole). Re-running overwrites editor edits.
const PRESETS = { normal: { name: 'ink', title: 'The Ink', dial: '0.85,1.1,0.9', narrow: 0.9 }, hard: { name: 'ink-hard', title: 'The Ink (hard)', dial: '0.8,1.12,0.9', narrow: 0.8 }, brutal: { name: 'ink-brutal', title: 'The Ink (brutal)', dial: '0.74,1.15,0.9', narrow: 0.72 } };
const PR = PRESETS[process.env.PRESET || 'normal']; /* narrow: the second half's ramps end this much thinner (at 3000+ u/s that is where a clean line pays) */
const K = require('./course-kit.js');
const mkRnd = seed => { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; };
const lerp = (a, b, t) => a + (b - a) * t, D2R = Math.PI / 180;
const N = +(process.env.N || 10), OPEN = [{ L: 6500, W: 1000, v: 1500, hue: 0.64, label: '1 The rim' }, { turn: 52, R: 14000, W: 960, v: 2100, air: 0.1 }, { turn: 70, R: 14500, W: 900, v: 2600, air: 0.4 }];
// where the arcs go: only the flat layout (headings, radii, flight gaps) matters for the spiral, so many layouts are tried and the one that stacks best is kept
function layout(seed) {
  const r = mkRnd(seed), turns = [], radii = [];
  for (let k = 0; k < N; k++) { const f = k / (N - 1); turns.push(Math.round(lerp(76, 118, r()))); radii.push(Math.round(lerp(14800, 10300, f) * lerp(0.95, 1.05, r()) / 100) * 100); }
  return { turns, radii };
}
function walk(pieces) { // flat path of a piece list: arc centres and the end point
  let x = 0, z = 0, h = 0; const centres = [];
  pieces.forEach((s, i) => {
    if (i) { const gap = (s.air ?? 0.14) * (pieces[i - 1].v || 1500); x -= Math.sin(h) * gap; z -= Math.cos(h) * gap; }
    if (s.turn) { const a = s.turn * D2R, c = [x - Math.cos(h) * s.R, z + Math.sin(h) * s.R]; centres.push(c); h += a; x = c[0] + Math.cos(h) * s.R; z = c[1] - Math.sin(h) * s.R; }
    else { x -= Math.sin(h) * s.L; z -= Math.cos(h) * s.L; }
  });
  return { centres, x, z };
}
// gates: a wall with a hole in the middle of a leap (the frame is a slab, so it also shuts the shaft beside the route). Few, uneven, narrowing.
const GATES = { 2: { at: 0.5, w: 1300, h: 1150, f: 2600 }, 4: { at: 0.58, w: 1100, h: 1000, f: 2400 }, 5: { at: 0.45, w: 950, h: 880, f: 2800 }, 7: { at: 0.55, w: 820, h: 760, f: 2400 }, 8: { at: 0.4, w: 720, h: 680, f: 3000 } };
function build(seed) {
  const { turns, radii } = layout(seed), r = mkRnd(seed * 7 + 1), spec = OPEN.map(o => ({ ...o }));
  for (let k = 0; k < N; k++) {
    const f = k / (N - 1), R = radii[k], v = Math.min(lerp(2800, 3250, Math.min(1, f * 1.6)), 0.9 * Math.sqrt(1000 * R));
    spec.push({ ...(GATES[k] ? { window: { ...GATES[k] } } : {}), turn: turns[k], R, W: Math.round(lerp(880, 580, f) * lerp(0.9, 1.1, r()) * (f > 0.5 ? lerp(1, PR.narrow, (f - 0.5) / 0.5) : 1) / 10) * 10, hr: +lerp(1.0, 1.3, f).toFixed(2), v: Math.round(v / 10) * 10, air: +lerp(+(process.env.A0 || 1.4), +(process.env.A1 || 2), Math.min(1, f * lerp(0.7, 1.2, r()))).toFixed(2) });
  }
  spec.push({ turn: 52, R: 10000, W: 700, v: 2850, air: 0.45, hr: 1.3 }, { turn: 40, R: 10000, W: 980, v: 2700, air: 0.3 });
  return spec;
}
function score(spec) { // how well the laps stack: every arc centre near one axis, and the finish on the innermost circle round it
  const w = walk(spec), cs = w.centres.slice(2), ax = [cs.reduce((a, c) => a + c[0], 0) / cs.length, cs.reduce((a, c) => a + c[1], 0) / cs.length];
  const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]), turned = spec.reduce((a, s) => a + (s.turn || 0), 0), last = spec[spec.length - 1];
  return cs.reduce((a, c) => a + d(c, ax), 0) / cs.length * 2 + Math.abs(d([w.x, w.z], ax) - last.R) * 1.5 + Math.max(0, 1250 - turned) * 40;
}
let seed = +(process.env.SEED || 0);
if (!seed) { let best = 1e18; for (let s = 1; s <= 2000; s++) { const c = score(build(s)); if (c < best) { best = c; seed = s; } } }
const spec = build(seed);
const meta = {
  name: PR.title, author: 'Paper Snail Surf', scenery: 'vortex', theme0: 0, music: 'salt', pull: 0.3, fall: 0, look: 2, sectors: [4, 8], guide: 0xcfd8ff, /* timing lines at the ends of pieces 5 and 9: the steady bot enters 6 at 40 s and 10 at 79 s, so the sectors are 40 / 39 / 41 s */
  palette: [
    { t: 0, top: 0x04050e, mid: 0x0a0e24, bot: 0x141a3a, gnd: 0x04050e },
    { t: 1, top: 0x050610, mid: 0x0c0a22, bot: 0x2a1c44, gnd: 0x04040c },
  ],
};
// section names and tints (a violet that deepens), then the difficulty dial from the first gate on: ramp width, flight time, gate hole. HARD='0.8,1.2,0.85' fails to place gates: stay near the default
spec.forEach((s, i) => { if (s.window) s.hue = 0.7; });
[[3, '2 First lap', 0.66], [6, '3 The doors', 0.7], [9, '4 Narrowing', 0.74], [12, '5 The pit', 0.8]].forEach(([i, label, hue]) => { spec[i].label = label; spec[i].hue = hue; });
K.dial(spec, 6, process.env.HARD || PR.dial);
if (require.main === module) { console.log('layout seed', seed, 'turns', spec.filter(s => s.turn).map(s => s.turn).join(' ')); K.make(process.env.NAME || PR.name, meta, spec, { log: true, rows: process.argv.includes('--rows') }); }
module.exports = { meta, spec, walk };
