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

function oval(o = {}) {
  const p = Object.assign({ deck: 7000, R: 11000, RB: 10100, latB: 0, chA: 33000, lgA: 300, ldA: -350, g2A: 300, d2A: 0, minA: 7500, lA: 26000, sA: -1.0, gA: 15000, dBc: -5500, rB: 7000, chB: 18500, minB: 7600, roB: 6000, cyn: 14000, lB: 24000, sB: -1.3, gB: 13000, dAc: 0, d2A: 500 }, o);
  return [
    { L: 4000, W: 900, s0: 0.3, s1: 0.12, label: 'run-in (lab only)' },
    { L: p.deck, W: 1100, s0: 0.05, s1: 0.05, gap: 400, drop: 300, label: 'deck A' },
    { turn: 180, R: p.R, W: 1300, hr: 1.9, s0: 0.03, s1: 0.03, gap: 250, drop: 150, label: 'crown A' },
    { L: p.chA, W: 800, s0: 0.7, s1: 0.7, gap: 6000, drop: 2400, label: 'chute A', onRings: [{ on: [3, 'end', 0.5], kind: 'boost', min: p.minA, R: 750 }] },
    { loop: { R: 2600, phi: 0.61, phi2: 0.3, W: 900 }, gap: p.lgA, drop: p.ldA, label: 'loop A' },
    { L: p.lA, W: 900, s0: -0.31, s1: p.sA, gap: p.g2A, drop: p.d2A, label: 'launch A' },
    { L: p.deck, W: 1200, s0: 0.05, s1: 0.05, gap: p.gA, drop: p.dBc, high: 1, label: 'deck B' },
    { turn: 180, R: p.RB, W: 1300, hr: 1.9, s0: 0.03, s1: 0.03, gap: 250, drop: 150, label: 'crown B' },
    { L: p.chB, W: 760, s0: 0.7, s1: 0.7, gap: 6000, drop: 2400, lat: p.latB, label: 'chute B', onRings: [{ on: [8, 'end', 0.5], kind: 'boost', min: p.minB, R: 750 }] },
    { L: p.roB, W: 800, s0: 0.7, s1: -0.25, gap: 200, drop: 100, label: 'kicker B' },
    { L: p.lB, W: 1000, s0: 0.25, s1: p.sB, gap: p.cyn, drop: 0, label: 'canyon landing + launch B' },
    { L: p.deck, W: 1100, s0: 0.05, s1: 0.05, gap: p.gB, drop: p.dAc, high: 1, label: 'deck A again (lab only)' },
  ];
}

// the lab course (with a run-in and a copy of crown A at the end) -> the park: crown A placed absolutely as piece 0, lines, respawn points
function park(stage) {
  const G = build(stage), pcs = stage.pieces.slice(1, -1).map(p => { const q = JSON.parse(JSON.stringify(p)); delete q.onRings; delete q.keep; for (const g of q.rings || []) delete g._on; return q; });
  const a = G.ramps[1]; pcs[0].at = [Math.round(a.sx), Math.round(a.oy), Math.round(a.sz), Math.round(a.h0 * 180 / Math.PI * 1000) / 1000]; delete pcs[0].gap; delete pcs[0].drop;
  const lines = [{ name: 'Drop A', a: 0, b: 4, next: [1], v: 2700 }, { name: 'Drop B', a: 5, b: 9, next: [0], v: 3300 }];
  const out = Object.assign({}, meta, { free: true, back: 999, ahead: 999, look: 12, pieces: pcs, lines, dsts: [] });
  const P = build(out);
  lines.forEach((l, k) => { const r = P.ramps[l.a], u = 400, c = P.ridgeAt(r, u), h = r.h0 + r.k * u, rt = P.rightOf(h), v = r.side * 0.45 * r.W;
    out.dsts.push({ x: Math.round(c[0] + rt[0] * v), y: Math.round(r.oy + P.zOf(r, u) + r.H * 0.55 + 250), z: Math.round(c[1] + rt[2] * v), h: Math.round(h * 180 / Math.PI * 10) / 10, v: l.v, floor: -1e9 }); l.dst = k; delete l.v; });
  return out;
}
if (require.main === module) {
  const stage = Object.assign({}, meta, { pieces: oval(process.env.A ? JSON.parse(process.env.A) : {}) });
  resolveRings(stage); fit(stage); resolveRings(stage); fit(stage, 4); resolveRings(stage); fit(stage, 4); resolveRings(stage);
  const F = lab(stage);
  console.log(JSON.stringify(stage.pieces.map(p => [p.label, p.drop, p.gap])));
  { const rm = F.G.ramps, a = rm[1], z = rm[rm.length - 1]; let apex = null; for (const q of F.trace) if (q.i === rm.length - 2 && !q.c && q.vy <= 0 && !apex && q.t > 30) apex = q;
    console.log('closure: crown A start', Math.round(a.sx), Math.round(a.oy + a.H), Math.round(a.sz), '| again start', Math.round(z.sx), Math.round(z.oy + z.H), Math.round(z.sz), '| apex after launch B', apex && [Math.round(apex.x), Math.round(apex.y), Math.round(apex.z), Math.round(apex.v)]); }
  if (process.argv.includes('--trace')) { const [t0, t1] = process.argv.slice(process.argv.indexOf('--trace') + 1).map(Number); for (const s of F.trace) if (s.t >= t0 && s.t <= t1 && Math.round(s.t * 100) % (+process.env.EV || 50) === 0) console.log(s.t.toFixed(2), 'lt', s.i, s.c ? 'C' : ' ', Math.round(s.x), Math.round(s.y), Math.round(s.z), 'v', Math.round(s.v), 'vy', Math.round(s.vy)); }
  if (process.argv.includes('--save')) { const out = park(stage); fs.writeFileSync(path.join(__dirname, '..', 'levels', 'park.json'), JSON.stringify(out, null, 1) + String.fromCharCode(10)); console.log('wrote levels/park.json', out.pieces.length, 'pieces'); }
}
module.exports = { build, ringOn, fit, resolveRings, lab };
