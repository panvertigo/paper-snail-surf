// The skate park (levels/park.json): free roam on looped, interconnected lines. usage: node tools/gen-park.js [--lab]
// Lines (each a chain of pieces; the first piece of each is placed freely with `at`):
//   crown A / crown B: banked U-turns on top of the two towers (the decks you land on)
//   drop A / drop B: a cliff dive off the tower onto a 70% chute (6-8k u/s), a loop or corkscrew, then the launch: a climb that throws you up onto the other crown (the climb-only return)
// Built and checked with the steady bot one line at a time (tools/park-lab.js).
const fs = require('fs'), path = require('path');
const { lab } = require('./park-lab.js');
const Solver = require('../solver.js');
const H = require('../verifier/harness.js');

function build(stage) { globalThis.SURF_STAGE = stage; globalThis.SURF_LEVEL = 'custom'; return H.load(path.join(__dirname, '..', 'index.html'))(); }
// a ring standing on ramp i, u along it, on the face you ride, frac of the way down the face (0 = ridge), facing down the slope
function ringOn(G, i, u, frac, o) {
  const r = G.ramps[i], c = G.ridgeAt(r, u), h = r.h0 + r.k * u, rt = G.rightOf(h), v = r.side * frac * r.W;
  const y = r.oy + G.zOf(r, u) + r.H * (1 - frac) + (o.up ?? 160), sl = -(G.zOf(r, u + 50) - G.zOf(r, u - 50)) / 100;
  return Object.assign({ at: [Math.round(c[0] + rt[0] * v), Math.round(y), Math.round(c[1] + rt[2] * v)], h: Math.round(h * 180 / Math.PI * 10) / 10, dip: Math.round(Math.atan(sl) * 180 / Math.PI * 10) / 10 }, o.ring);
}
function fit(stage, rounds = 16) { // transfers: move each drop under the bot's real flight (Solver.fitOne, as the editor's Fix transfers)
  for (let it = 0; it < rounds; it++) {
    const F = lab(stage, { quiet: true }); let moved = 0;
    for (let i = 1; i < stage.pieces.length; i++) { const q = stage.pieces[i]; if (!q.high || !F.exit[i - 1]) continue; /* high: a landing far above the take-off (after a launch): Solver.fitOne clamps drops at -1500 */
      const want = Solver.fitDrop(F.exit[i - 1], F.G.ramps[i - 1], F.G.ramps[i], q.gap, false, stage.fall || 0, 90, 0.55), nd = Math.round(q.drop + 0.7 * (want - q.drop)); if (Math.abs(nd - q.drop) > 8) { moved += Math.abs(nd - q.drop); q.drop = nd; } }
    for (let i = 1; i < stage.pieces.length; i++) if (!stage.pieces[i].keep && !stage.pieces[i].high) moved += Solver.fitOne(stage.pieces, { exit: F.exit, ramps: F.G.ramps }, i, 0.7, stage.fall || 0);
    if (!moved) break;
  }
}
// on-ramp rings are written as { on: [i, u, frac], ...ring } and resolved against the built course
// u 'land': just after where the steady bot touches down on that ramp (its first contact), so a booster after a dive is never flown over
function resolveRings(stage) {
  const G = build(stage), F = stage.pieces.some(p => p.onRings && p.onRings.some(q => q.on[1] === 'land')) ? lab(stage, { quiet: true }) : null;
  const uOf = q => { if (q.on[1] === 'end') return G.ramps[q.on[0]].L - (q.before ?? 2500); if (q.on[1] !== 'land') return q.on[1]; const e = F.entry[q.on[0]], r = G.ramps[q.on[0]]; return e ? Math.min(r.L - 2000, G.local(r, e.x, e.z).u + (q.after ?? 2000)) : 3500; };
  stage.pieces.forEach(p => { if (p.onRings) { p.rings = (p.rings || []).filter(q => !q._on).concat(p.onRings.map(q => Object.assign(ringOn(G, q.on[0], uOf(q), q.on[2], { up: q.up, ring: { kind: q.kind, min: q.min, boost: q.boost, R: q.R } }), { _on: 1 }))); } });
}
const meta = { name: 'Skate Park', author: 'Paper Snail Surf', pull: 0.3, fall: 0 };
// the look (cosmetic; the lab ignores it): worlds.js WORLDS.park, a sunset -> night -> sunset sky on a 7 minute clock, pink landing lights
const LOOK = { scenery: 'park', music: 'chicago', guide: 0xffd6ec, frameColor: 0xfff27a, dayCycle: 420, palette: [
  { t: 0, top: 0x3a4fb0, mid: 0xff9a6a, bot: 0xffd27a, gnd: 0x7a4a6a },
  { t: 0.33, top: 0x4a2f8a, mid: 0xff5f8a, bot: 0xffa060, gnd: 0x5a2a5a },
  { t: 0.66, top: 0x241c5c, mid: 0x8a3a9a, bot: 0xff7a7a, gnd: 0x2a1a4a },
  { t: 1, top: 0x0e1236, mid: 0x2c2c70, bot: 0x6a4a9a, gnd: 0x161034 } ] };
const LINE_HUE = [0.92, 0.07, 0.47, 0.75];

function oval(o = {}) {
  const p = Object.assign({ deck: 7000, R: 11000, RB: 10100, latB: 0, chA: 33000, lgA: 300, ldA: -350, g2A: 300, d2A: 0, minA: 7500, lA: 26000, sA: -1.0, gA: 15000, dBc: -5500, rB: 7000, chB: 18500, minB: 7600, roB: 6000, cyn: 14000, lB: 24000, sB: -1.3, gB: 13000, dAc: 0, d2A: 500 }, o);
  return [
    { L: 4000, W: 900, s0: 0.3, s1: 0.12, label: 'run-in (lab only)' },
    { L: p.deck, W: 1300, hr: 1.9, s0: 0.04, s1: 0.04, gap: 400, drop: 300, label: 'deck A' },
    { turn: 180, R: p.R, W: 1300, hr: 1.9, s0: 0.04, s1: 0.04, gap: 20, drop: 1, keep: 1, label: 'crown A' },
    { L: p.chA, W: 800, s0: 0.7, s1: 0.7, gap: 6000, drop: 2400, label: 'chute A', onRings: [{ on: [3, 'end', 0], up: -350, kind: 'boost', min: p.minA, R: 1000 }] },
    { loop: { R: 2600, phi: 0.61, phi2: 0.3, W: 900 }, gap: p.lgA, drop: p.ldA, label: 'loop A' },
    { L: p.lA, W: 900, s0: -0.31, s1: p.sA, gap: p.g2A, drop: p.d2A, label: 'launch A' },
    { L: p.deck, W: 1300, hr: 1.9, s0: 0.04, s1: 0.04, gap: p.gA, drop: p.dBc, high: 1, label: 'deck B' },
    { turn: 180, R: p.RB, W: 1300, hr: 1.9, s0: 0.04, s1: 0.04, gap: 20, drop: 1, keep: 1, label: 'crown B' },
    { L: p.chB, W: 1000, s0: 0.7, s1: 0.7, gap: 6000, drop: 2400, lat: p.latB, label: 'chute B', onRings: [{ on: [8, 'end', 0], up: -350, kind: 'boost', min: p.minB, R: 1000 }] },
    { L: p.roB, W: 1000, s0: 0.7, s1: -0.25, gap: 200, drop: 100, label: 'kicker B' },
    { L: p.lB, W: 1000, s0: 0.25, s1: p.sB, gap: p.cyn, drop: 0, label: 'canyon landing + launch B' },
  ];
}

// a branch line: tuned as a lab course [prefix of the oval up to its fork, branch pieces], then its first piece is placed absolutely
// a branch line, free-standing: its first piece is placed at `at` [x, base y, z, heading deg], you arrive by portal at its start (spawn) with speed v
function branch(spec, at, v, { rounds = 16, log = true } = {}) {
  spec = JSON.parse(JSON.stringify(spec)); spec[0].at = at;
  const G0 = build(Object.assign({}, meta, { pieces: spec })), r = G0.ramps[0], u = 500, c = G0.ridgeAt(r, u), h = r.h0 + r.k * u, rt = G0.rightOf(h), sv = r.side * 0.45 * r.W;
  const spawn = { x: Math.round(c[0] + rt[0] * sv), y: Math.round(r.oy + G0.zOf(r, u) + r.H * 0.55 + 60), z: Math.round(c[1] + rt[2] * sv), h: Math.round(h * 1000) / 1000, v };
  const stage = Object.assign({}, meta, { spawn, pieces: spec }), n0 = 0;
  for (let it = 0; it < rounds; it++) { const F = lab(stage, { quiet: true }); let moved = 0; for (let i = 1; i < stage.pieces.length; i++) moved += Solver.fitOne(stage.pieces, { exit: F.exit, ramps: F.G.ramps }, i, 0.7, 0); if (!moved) break; }
  resolveRings(stage);
  if (stage.pieces.some(p => p.gate || p.boostAir)) { for (let k = 0; k < 3; k++) { placeOnLine(stage, lab(stage, { quiet: true }), 1); for (let it = 0; it < 6; it++) { const F = lab(stage, { quiet: true }); let moved = 0; for (let i = 1; i < stage.pieces.length; i++) moved += Solver.fitOne(stage.pieces, { exit: F.exit, ramps: F.G.ramps }, i, 0.7, 0); if (!moved) break; } } }
  const F = lab(stage, { quiet: !log });
  const pcs = stage.pieces.map(p => { const q = JSON.parse(JSON.stringify(p)); delete q.onRings; delete q.keep; delete q.gate; delete q.boostAir; for (const g of q.rings || []) delete g._on; return q; });
  return { pcs, F, stage, n0, spawn: { x: spawn.x, y: spawn.y, z: spawn.z, h: Math.round(spawn.h * 180 / Math.PI * 10) / 10, v } };
}
function flow(o = {}) {
  const p = Object.assign({}, o);
  return [
    { L: 7000, W: 1200, s0: 0.1, s1: 0.1, side: 1, label: 'flow: entry deck' },
    { turn: 12, R: 16000, W: 900, gap: 400, drop: 300, label: 'flow: carve' },
    { L: 9500, W: 920, zig: true, gap: 600, drop: 300, label: 'flow: v1' },
    { L: 7000, W: 860, zig: true, gap: 700, drop: 300, label: 'flow: v2' },
    { L: 11000, W: 820, zig: true, gap: 600, drop: 300, label: 'flow: v3' },
    { turn: 18, R: 20000, W: 780, gap: 500, drop: 300, label: 'flow: carve 2' },
    { L: 8500, W: 740, zig: true, gap: 800, drop: 300, label: 'flow: v4' },
    { L: 6500, W: 720, zig: true, gap: 700, drop: 300, label: 'flow: v5' },
    { L: 14000, W: 840, zig: true, s0: 0.13, s1: -0.03, gap: 700, drop: 300, label: 'flow: giant' },
    { L: 6000, W: 950, s0: 0.04, s1: -0.5, gap: 500, drop: 300, label: 'flow: kicker' },
  ];
}
function tech(o = {}) {
  const p = Object.assign({}, o);
  return [
    { L: 7000, W: 1100, s0: 0.1, s1: 0.1, side: 1, label: 'tech: entry deck' },
    { L: 7000, W: 500, hr: 1.7, zig: true, s0: 0.1, s1: 0.1, gap: 700, drop: 300, label: 'tech: rail 1' },
    { L: 5500, W: 360, hr: 1.8, zig: true, s0: 0.1, s1: 0.1, gap: 800, drop: 300, gate: { at: 0.5, R: 1500, r: 460 }, label: 'tech: rail 2 (gate)' },
    { turn: 22, R: 15000, W: 600, away: true, gap: 600, drop: 300, label: 'tech: carve' },
    { L: 4200, W: 480, zig: true, gap: 900, drop: 300, onRings: [], boostAir: { min: 4200 }, label: 'tech: stone 1' },
    { L: 2600, W: 430, zig: true, gap: 1500, drop: 300, label: 'tech: stone 2' },
    { L: 3400, W: 420, zig: true, gap: 1300, drop: 300, label: 'tech: stone 3' },
    { L: 2400, W: 420, zig: true, gap: 1700, drop: 300, label: 'tech: stone 4' },
    { L: 6000, W: 470, hr: 1.85, zig: true, rot: 4, gap: 700, drop: 300, label: 'tech: spoke 1' },
    { L: 5000, W: 470, hr: 1.85, zig: true, rot: -5, gap: 700, drop: 300, gate: { at: 0.5, R: 1400, r: 430 }, label: 'tech: spoke 2 (gate)' },
    { L: 9000, W: 330, hr: 1.96, zig: true, s0: 0.12, s1: 0.1, gap: 800, drop: 300, label: 'tech: chute' },
    { L: 6000, W: 900, s0: 0.04, s1: -0.5, gap: 600, drop: 300, label: 'tech: kicker' },
  ];
}
// gates (round discs with a hole on the line really flown) and air boosters, placed from the steady bot's flight into piece i
function placeOnLine(stage, F, n0) {
  const rm = F.G.ramps;
  stage.pieces.forEach((p, i) => {
    if (i < n0 || !(p.gate || p.boostAir)) return;
    const at = f => Solver.onLine(F.trace, rm[i - 1], i - 1, f * (p.gap || 500));
    if (p.gate) { const q = at(p.gate.at); if (q) p.windows = [Object.assign({}, q, { R: p.gate.R, r: p.gate.r, T: 300 })]; else console.warn('gate not placed before', p.label); }
    if (p.boostAir) { const q = at(0.5); if (q) p.rings = [Object.assign({}, q, { kind: 'boost', min: p.boostAir.min, R: 600 })]; else console.warn('booster not placed before', p.label); }
  });
}
// portal: a box on the line flown `t` seconds after the last contact of a branch (its kicker), and a ring drawn there facing the flight
function portalAfter(F, t, to) {
  let last = null; for (const q of F.trace) if (q.c) last = q; const q = F.trace.find(x => x.t >= last.t + t) || F.trace[F.trace.length - 1];
  const sp = Math.hypot(q.vx, q.vy, q.vz) || 1, R = 1000;
  return { b: [q.x - R, q.y - R, q.z - R, q.x + R, q.y + R, q.z + R].map(Math.round), to, ring: { x: Math.round(q.x), y: Math.round(q.y), z: Math.round(q.z), nx: +(q.vx / sp).toFixed(3), ny: +(q.vy / sp).toFixed(3), nz: +(q.vz / sp).toFixed(3), R: 900 } };
}
// the lab course (with a run-in and a copy of deck A at the end) + branches -> the park: deck A placed absolutely as piece 0, lines, respawn points, portals
// arrival: the lab bot's state 0.12 s before it first touches ramp i (a respawn there repeats a natural arrival)
function arrival(F, i) { const k = F.trace.findIndex(q => q.i === i && q.c); if (k < 0) return null; const q = F.trace[Math.max(0, k - 12)]; return { x: Math.round(q.x), y: Math.round(q.y + 30), z: Math.round(q.z), h: Math.round(Math.atan2(-q.vx, -q.vz) * 180 / Math.PI * 10) / 10, v: Math.round(Math.hypot(q.vx, q.vz)) }; }
function park(stage, branches) {
  const G = build(stage), pcs = stage.pieces.slice(1).map(p => { const q = JSON.parse(JSON.stringify(p)); delete q.onRings; delete q.keep; delete q.high; for (const g of q.rings || []) delete g._on; return q; });
  const a = G.ramps[1]; pcs[0].at = [Math.round(a.sx), Math.round(a.oy), Math.round(a.sz), Math.round(a.h0 * 180 / Math.PI * 1000) / 1000]; delete pcs[0].gap; delete pcs[0].drop;
  const lines = [{ name: 'The Plunge', a: 0, b: 4, next: [1], v: 2700, vmax: 3300 }, { name: 'The Canyon', a: 5, b: 9, next: [0], v: 3300, vmax: 3600 }], portals = [];
  for (const B of branches) { const a0 = pcs.length; pcs.push(...B.pcs); lines.push({ name: B.name, a: a0, b: pcs.length - 1, next: [], v: B.spawn.v, spawn: B.spawn, lip: B.lip }); portals.push(portalAfter(B.F, B.portalT ?? 0.5, B.to)); }
  const out = Object.assign({}, meta, LOOK, { free: true, back: 999, ahead: 999, look: 12, pieces: pcs, lines, dsts: [], portals });
  lines.forEach((l, k) => { pcs[l.a].hue = LINE_HUE[k]; });
  const P = build(out), ML = lab(stage, { quiet: true }), arr = [arrival(ML, 1), arrival(ML, 6)].concat(branches.map(B => B.spawn));
  lines.forEach((l, k) => { if (!l.lip) return; const r = P.ramps[l.lip], u = r.L / 2, c = P.ridgeAt(r, u), hh = r.h0 + r.k * u, rt = P.rightOf(hh), o = -r.side, y = r.oy + P.zOf(r, u) + r.H + 600, x = c[0] + rt[0] * o * 900, z = c[1] + rt[2] * o * 900, d = P.rightOf(hh + Math.PI / 2);
    portals.push({ b: [x - 1100, y - 800, z - 1100, x + 1100, y + 900, z + 1100].map(Math.round), to: k, ring: { x: Math.round(x), y: Math.round(y), z: Math.round(z), nx: +(-Math.sin(hh)).toFixed(3), ny: 0, nz: +(-Math.cos(hh)).toFixed(3), R: 1000 }, lip: l.lip }); delete l.lip; });
  lines.forEach((l, k) => { const r = P.ramps[l.a], u = 400, c = P.ridgeAt(r, u), h = r.h0 + r.k * u, rt = P.rightOf(h), v = r.side * 0.45 * r.W;
    const A = arr[k] || { x: Math.round(c[0] + rt[0] * v), y: Math.round(r.oy + P.zOf(r, u) + r.H * 0.55 + 250), z: Math.round(c[1] + rt[2] * v), h: Math.round(h * 180 / Math.PI * 10) / 10, v: l.v };
    out.dsts.push(Object.assign(A, { vmax: l.vmax, floor: -1e9 })); if (!arr[k]) console.warn('no lab arrival for line', l.name); l.dst = k; delete l.v; delete l.vmax; delete l.spawn; });
  return out;
}
// every ramp of one line against every ramp of the others: where they come within `clear` of touching (same height band, footprints overlapping)
function clearance(out, clear = 600) {
  const P = build(out), L = out.lines, lineOf = i => L.findIndex(l => i >= l.a && i <= l.b), pts = P.ramps.map(r => { const a = []; if (r.tube) { const T = r.tube; a.push([T.ox, T.oy, T.oz, T.bound]); return a; } for (let u = 0; u <= r.L; u += 500) { const c = P.ridgeAt(r, u); a.push([c[0], r.oy + P.zOf(r, u) + r.H / 2, c[1], r.W]); } return a; }), bad = [];
  for (let i = 0; i < P.ramps.length; i++) for (let j = i + 1; j < P.ramps.length; j++) { if (lineOf(i) === lineOf(j)) continue; let m = Infinity, at = null;
    for (const p of pts[i]) for (const q of pts[j]) { const dh = Math.hypot(p[0] - q[0], p[2] - q[2]) - p[3] - q[3], dy = Math.abs(p[1] - q[1]) - 1500; const d = Math.max(dh, dy); if (d < m) { m = d; at = [p[0], p[1], p[2]].map(Math.round); } }
    if (m < clear) bad.push((out.pieces[i].label || i) + ' x ' + (out.pieces[j].label || j) + ': ' + Math.round(m) + ' at ' + at); }
  return bad;
}
function mainLoop(o) { const stage = Object.assign({}, meta, { pieces: oval(o) }); resolveRings(stage); fit(stage); resolveRings(stage); fit(stage, 4); resolveRings(stage); fit(stage, 4); resolveRings(stage); return stage; }
if (require.main === module && process.argv.includes('--all')) {
  const M = mainLoop(process.env.A ? JSON.parse(process.env.A) : {});
  const Fl = Object.assign(branch(flow(), [15000, -4200, -2000, -185], 3000), { name: 'Flow', to: 1, lip: 1 });
  const Te = Object.assign(branch(tech(), [-9000, -8800, 76000, -5], 3800), { name: 'The Yard', to: 0, lip: 6 });
  const out = park(M, [Fl, Te]); console.log('clearance:', clearance(out).join(' | ') || 'ok');
  fs.writeFileSync(path.join(__dirname, '..', 'levels', 'park.json'), JSON.stringify(out, null, 1) + String.fromCharCode(10)); console.log('wrote levels/park.json', out.pieces.length, 'pieces,', out.lines.length, 'lines');
}
else if (require.main === module && process.argv.includes('--tech')) { const M = mainLoop({}); const B = branch(M.pieces.slice(0, 8), tech(), { face: { i: 7, f: 0.95 } }); }
else if (require.main === module && process.argv.includes('--flow')) { const M = mainLoop(process.env.A ? JSON.parse(process.env.A) : {}); const B = branch(M.pieces.slice(0, 3), flow(), { face: { i: 2, f: 0.95 } }); if (process.argv.includes('--trace')) { const [t0, t1] = process.argv.slice(process.argv.indexOf('--trace') + 1).map(Number); for (const q of B.F.trace) if (q.t >= t0 && q.t <= t1 && Math.round(q.t * 100) % (+process.env.EV || 50) === 0) console.log(q.t.toFixed(2), 'lt', q.i, q.c ? 'C' : ' ', Math.round(q.x), Math.round(q.y), Math.round(q.z), 'v', Math.round(q.v), 'vy', Math.round(q.vy)); } }
else if (require.main === module) {
  const stage = Object.assign({}, meta, { pieces: oval(process.env.A ? JSON.parse(process.env.A) : {}) });
  resolveRings(stage); fit(stage); resolveRings(stage); fit(stage, 4); resolveRings(stage); fit(stage, 4); resolveRings(stage);
  const F = lab(stage);
  console.log(JSON.stringify(stage.pieces.map(p => [p.label, p.drop, p.gap])));
  { const rm = F.G.ramps, a = rm[1]; let apex = null; for (const q of F.trace) if (q.i === rm.length - 1 && !q.c && q.vy <= 0 && !apex && q.t > 30) apex = q;
    console.log('closure: deck A start', Math.round(a.sx), 'ridge', Math.round(a.oy + a.H), Math.round(a.sz), '| apex after launch B', apex && [Math.round(apex.x), Math.round(apex.y), Math.round(apex.z), Math.round(apex.v)]); }
  if (process.argv.includes('--trace')) { const [t0, t1] = process.argv.slice(process.argv.indexOf('--trace') + 1).map(Number); for (const s of F.trace) if (s.t >= t0 && s.t <= t1 && Math.round(s.t * 100) % (+process.env.EV || 50) === 0) console.log(s.t.toFixed(2), 'lt', s.i, s.c ? 'C' : ' ', Math.round(s.x), Math.round(s.y), Math.round(s.z), 'v', Math.round(s.v), 'vy', Math.round(s.vy)); }
  if (process.argv.includes('--save')) { const out = park(stage); fs.writeFileSync(path.join(__dirname, '..', 'levels', 'park.json'), JSON.stringify(out, null, 1) + String.fromCharCode(10)); console.log('wrote levels/park.json', out.pieces.length, 'pieces'); }
}
module.exports = { build, ringOn, fit, resolveRings, lab, branch, flow, oval, mainLoop: typeof mainLoop === 'function' ? mainLoop : null };
