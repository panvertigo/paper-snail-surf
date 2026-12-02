// Course design kit. You describe each piece by its shape and the speed you want at its END; the kit solves the slope of every piece and the height of every
// transfer from the steady bot's real flights, places windows and boosters on the flown line, and writes the course file. Used by tools/gen-undertow.js and
// tools/gen-lanterns.js. The output is an ordinary course: once you hand-edit it in the editor, the editor is the source of truth (do not re-run the generator).
// Spec piece: { v (target speed at the end), L | turn+R, W, hr, zig, air (flight time before this piece, s), shape: [a0, a1] (extra grade at start / end on top of the solved one),
//   fix: { gap, drop, g } (not solved), window: { at (fraction of the gap), w, h, f (frame bar thickness: big = a wall with a hole) } or a round gate { at, R, r, hx, hy, cx, cy, T, mv } (index.html buildCourse), boost: { at, min, R }, hoop: { at, boost, R }, ...any other course key (label, hue, half, surface) }
const fs = require('fs'), path = require('path');
const H = require('../verifier/harness.js'), R = require('../verifier/riders.js'), Solver = require('../solver.js'); // the transfer rule and flown-line placement are shared with the editor
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), r2 = v => Math.round(v * 10000) / 10000;
const KEEP = ['label', 'hue', 'half', 'surface', 'rot', 'away', 'loop', 'side', 'lat'];
function sim(stage) { globalThis.SURF_STAGE = stage; globalThis.SURF_LEVEL = 'custom'; const mk = H.load(path.join(__dirname, '..', 'index.html')); const trial = require('../verifier/bot.js')(() => mk()); return { trial, mk }; }

function build(spec, state) { // spec + solved numbers -> course pieces
  let side = 1; // the face being ridden (flips on every zigzag), as buildCourse tracks it
  return spec.map((s, i) => {
    const p = {}, z = state[i]; if (i && s.zig) side = -side;
    if (s.loop) p.loop = s.loop; else if (s.turn) { p.turn = s.turn; p.R = s.R; } else p.L = s.L;
    if (s.W) p.W = s.W; if (s.hr) p.hr = s.hr; if (s.zig) p.zig = true;
    if (!s.loop) { const L = s.turn ? s.turn * Math.PI / 180 * s.R : s.L, a = s.shape || [0, 0]; p.s0 = r2(z.g + a[0]); p.s1 = r2(z.g + a[1]); p.C = Math.round(-(p.s0 + p.s1) / 2 * L); }
    if (s.loop) { if (i) p.gap = s.fix?.gap ?? 600; } else if (i) { p.gap = Math.round(z.gap); if (!spec[i - 1].loop || s.fix?.drop !== undefined) p.drop = Math.round(z.drop); } // into and out of a tube the builder picks the heights itself
    for (const k of KEEP) if (s[k] !== undefined) p[k] = s[k];
    if (s.skew) p.rot = -side * s.skew; // skew: turn this ramp so your momentum carries INTO its face (the other way throws you off its open edge)
    if (z.windows) p.windows = z.windows; if (z.rings) p.rings = z.rings;
    return p;
  });
}
function fly(stage) { // steady bot run: per piece entry state, last contact state, and the whole trace
  const { trial, mk } = sim(stage), exit = [], entry = [], trace = [];
  const r = trial(400, { hold: 10, tmax: 400, onTick: (G, t) => {
    const st = G.g(), i = st.lastTouched, s = { x: G.pos.x, y: G.pos.y, z: G.pos.z, vx: G.vel.x, vy: G.vel.y, vz: G.vel.z, v: Math.hypot(G.vel.x, G.vel.z), t, i };
    if (!entry[i]) entry[i] = s; if (st.contactN) exit[i] = s; trace.push(s);
  } });
  return { r, exit, entry, trace, G: mk() };
}
function tune(meta, spec, { rounds = 70, log = false } = {}) {
  const fall = meta.fall || 0;
  const state = spec.map((s, i) => ({ g: s.fix?.g ?? 0.04, gap: s.fix?.gap ?? Math.max(300, (s.air ?? 0.14) * (spec[i - 1]?.v || 1500)), drop: s.fix?.drop ?? 400 }));
  const stage = () => Object.assign({}, meta, { pieces: build(spec, state) });
  let best = null;
  for (let n = 0; n < rounds; n++) {
    const F = fly(stage()), rm = F.G.ramps, damp = n < rounds * 0.6 ? 0.55 : 0.3;
    const reached = F.r.res === 'done' ? spec.length - 1 : F.r.lt;
    for (let i = 0; i <= reached && i < spec.length; i++) {
      const s = spec[i], z = state[i], e = F.exit[i], r = rm[i];
      if (!e) { if (!s.fix?.g) z.g = 0.7 * z.g + 0.3 * 0.03; continue; } // flown over: a ramp that falls away faster than you do is never touched
      if (r.tube) continue;
      const left = Math.hypot(r.ex - e.x, r.ez - e.z), nearEnd = left < Math.max(1800, 0.2 * r.L);
      if (!s.fix?.g && s.v) z.g = clamp(nearEnd ? z.g + damp * (s.v * s.v - e.v * e.v) / (1600 * r.L) : z.g - 0.02, s.gmin ?? -0.025, s.gmax ?? 0.15); // left early: this ramp falls away faster than the rider does
      const nx = spec[i + 1], nz = state[i + 1], nr = rm[i + 1];
      if (!nx) continue;
      if (!nx.fix?.gap) nz.gap = Math.max(250, (nx.air ?? 0.14) * e.v);
      if (nx.fix?.drop !== undefined || !nearEnd || nr.tube) continue;
      const want = Solver.fitDrop(e, r, nr, nz.gap, nx.zig, fall, nx.margin);
      nz.drop = clamp(nz.drop + damp * (want - nz.drop), -1500, 9000);
    }
    if (F.r.res === 'done') { const err = spec.reduce((a, s, i) => a + (s.v && F.exit[i] ? Math.abs(F.exit[i].v - s.v) / s.v : 0), 0) / spec.length; if (n >= rounds * 0.5 && (!best || err < best.err)) best = { err, state: JSON.parse(JSON.stringify(state)), t: F.r.t }; } // a late round: early finishes still carry unsolved slopes
    if (log && (n % 10 === 0 || n === rounds - 1)) console.log('round', n, F.r.res, F.r.t + 's', 'piece', F.r.lt + 1, '/', spec.length);
  }
  if (best) best.state.forEach((z, i) => Object.assign(state[i], z));
  else console.warn('the steady bot never finished while tuning');
  return { state, stage, best };
}
// windows, boosters and hoops go on the line really flown into their piece
function place(meta, spec, T) {
  const F = fly(T.stage()), rm = F.G.ramps;
  spec.forEach((s, i) => {
    if (!(s.window || s.boost || s.hoop) || !i) return;
    const at = frac => Solver.onLine(F.trace, rm[i - 1], i - 1, frac * T.state[i].gap);
    const miss = k => console.warn('could not place the ' + k + ' before piece ' + (i + 1) + ' (the bot did not get there)');
    if (s.window) { const q = at(s.window.at ?? 0.5); if (!q) miss('window'); else if (s.window.R) { const { at: _a, ...g } = s.window; T.state[i].windows = [{ ...q, ...g }]; } /* round gate: R, r, hx, hy, cx, cy, T, mv (see buildCourse) */ else T.state[i].windows = [{ ...q, w: s.window.w, h: s.window.h, ...(s.window.f ? { f: s.window.f } : {}) }]; }
    const rings = [];
    if (s.boost) { const q = at(s.boost.at ?? 0.5); if (q) rings.push({ ...q, kind: 'boost', min: s.boost.min, R: s.boost.R || 520 }); else miss('booster'); }
    if (s.hoop) { const q = at(s.hoop.at ?? 0.5); if (q) rings.push({ ...q, s: q.s + (s.hoop.side || 0), y: q.y + (s.hoop.up || 0), kind: 'hoop', boost: s.hoop.boost || 160, R: s.hoop.R || 320 }); else miss('hoop'); }
    if (rings.length) T.state[i].rings = rings;
  });
}
function report(stage, n = 40, rows = false) {
  const F = fly(stage), { trial } = sim(stage);
  const res = R.riders(n).map(j => ({ n: j.n, r: trial(400, { ...j.o, tmax: 400 }) })), S = R.summarize(res), f = r => r.res === 'done' ? r.t + ' s' : 'died on piece ' + (r.lt + 1) + ' at ' + r.t + ' s';
  console.log('steady', f(S.steady), '| slow', f(S.slow), '| field', S.finished + '/' + S.n, 'clean (' + Math.round(100 * S.rate) + '%) median', S.median, 's | top speed', S.vmax);
  console.log('deaths by piece:', Object.entries(S.deaths).sort((a, b) => b[1] - a[1]).map(([i, c]) => (+i + 1) + 'x' + c).join('  ') || 'none');
  if (rows) F.G.ramps.forEach((r, i) => { const e = F.entry[i], x = F.exit[i], p = stage.pieces[i]; console.log(String(i + 1).padStart(3), (e ? e.t.toFixed(1) : '-').padStart(6), 'in', String(e ? Math.round(e.v) : '-').padStart(5), 'out', String(x ? Math.round(x.v) : '-').padStart(5), 'g', String(p.s0).padStart(7), 'gap', String(p.gap ?? '-').padStart(5), 'drop', String(p.drop ?? '-').padStart(5), p.label || ''); });
  return S;
}
function save(name, stage) { const f = path.join(__dirname, '..', 'levels', name + '.json'); fs.writeFileSync(f, JSON.stringify(stage, null, 1) + '\n'); console.log('wrote', f, stage.pieces.length, 'pieces'); }
function make(name, meta, spec, opt = {}) { const T = tune(meta, spec, opt); place(meta, spec, T); const stage = T.stage(); const S = report(stage, opt.riders || 40, opt.rows); save(name, stage); return { stage, S }; }
function dial(spec, from, str) { const [w, air, hole, off] = String(str).split(',').map(Number); /* off: round gates only, scales how far holes sit off the line and how far moving gates swing */ spec.forEach((s, i) => { if (i < from) return; if (s.W && !s.loop) s.W = Math.max(Math.min(s.W, 240), Math.round(s.W * w)); /* never thinner than 240: unreadable on a phone at speed */ if (s.air) s.air = Math.round(s.air * air * 1000) / 1000; if (s.window && s.window.R) { const g = s.window, k = Number.isFinite(off) ? off : 1; if (g.r) g.r = Math.round(g.r * hole); for (const key of ['hx', 'hy', 'cx']) if (g[key]) g[key] = Math.round(g[key] * k); if (g.mv) g.mv.a = Math.round(g.mv.a * k); } else if (s.window) { s.window.w = Math.round(s.window.w * hole); s.window.h = Math.round(s.window.h * hole); } }); }
module.exports = { make, tune, place, report, save, dial };
