// Turns a course's window frames into round gates, placed from real flights. usage: node tools/regate.js <name>   (needs the box windows in place: it reads where they sit)
// For each gate the steady bot flies twice with the gate removed: its lazy line (mid-face) and a chosen line (f = fraction of the half-width out from the ridge: low f = ride
// high near the ridge, high f = ride low near the edge). Where each crosses the gate's plane decides the gate:
//   hole:  a hole of radius r centred on the chosen line, in a disc of radius R set off-centre (look: [angle deg, share of the spare rim]); the lazy line hits the disc
//   disc:  a solid disc whose edge stops `gap` short of the chosen line, on the lazy side: go round it on the open side
//   swing: a solid disc swinging sideways by +-a every p seconds; at its nearest it stops `gap` short of the chosen line, so that line is always safe and the lazy line is shut part of the time
//   bob:   a hole that rises and falls by +-a; r is at least a + 100, so the chosen line always threads it and the lazy line only sometimes
// The gate keeps line: f, so the bots know which line threads it. Why these lines: see the PLANS comments.
const fs = require('fs'), path = require('path');
const PLANS = {
  // Undertow, the trench (about 5,200 u/s, 0.3 s of air per gap): hole high by the ridge, then a disc that shuts the ridge side (ride the edge), then the tightest hole, low and out
  undertow: { 25: { k: 'hole', f: 0.3, r: 270, R: 760, look: [200, 0.6] }, 27: { k: 'disc', f: [0.82, 0.25, 0.72, 0.34], R: 540, gap: 45 }, 28: { k: 'hole', f: [0.7, 0.3, 0.62], r: 245, R: 680, look: [40, 0.5] } },
  // Lantern Rise: out low, then a disc covering the edge side (ride high), then high and tight, then the last one low again
  lanterns: { 25: { k: 'hole', f: [0.78, 0.7], r: 280, R: 780, look: [130, 0.55] }, 27: { k: 'disc', f: [0.18, 0.28, 0.8], R: 520, gap: 50 }, 28: { k: 'hole', f: [0.25, 0.32, 0.75], r: 260, R: 700, look: [300, 0.6] }, 30: { k: 'hole', f: [0.84, 0.75, 0.25], r: 240, R: 640, look: [20, 0.5] } },
};
// The Ink: long leaps (1.4 to 2.2 s of air), so lines spread further apart. In order: a generous off-centre hole; a solid disc to go round (the cutoff); a disc that swings
// across the lazy line; a hole that rises and falls; the tightest hole last. Hard and Brutal shrink holes and gaps and swing further.
function inkPlan(k) { const h = [1, 0.86, 0.74][k], g = [1, 0.7, 0.45][k], a = [1, 1.2, 1.4][k];
  return { 5: { k: 'hole', f: [0.36, 0.62, 0.42], r: Math.round(560 * h), R: 2800, look: [110, 0.7] }, 7: { k: 'disc', f: [0.64, 0.38, 0.6, 0.42], R: 950, gap: Math.round(140 * g) },
    8: { k: 'swing', f: [0.38, 0.62, 0.44], R: 760, a: Math.round(620 * a), p: 4.7, ph: 0.15, gap: Math.round(140 * g) }, 10: { k: 'bob', f: [0.62, 0.38, 0.56], r: Math.round(400 * h), a: Math.round(240 * a), p: 3.9, ph: 0.6, R: 2600 },
    11: { k: 'hole', f: [0.38, 0.62, 0.44], r: Math.round(430 * h), R: 3000, look: [250, 0.75] } }; }
PLANS.ink = inkPlan(0); PLANS['ink-hard'] = inkPlan(1); PLANS['ink-brutal'] = inkPlan(2);
const name = process.argv[2], file = path.join(__dirname, '..', 'levels', name + '.json'), plan = (globalThis.REGATE_PLAN || PLANS)[name];
if (!plan) { console.log('no plan for', name); process.exit(1); }
const S = JSON.parse(fs.readFileSync(file, 'utf8'));
function cross(stage, i, w, face) { // where the steady bot crosses the plane of the gate before piece i: { u (sideways from the end of piece i-1), y (above its end) } or null
  globalThis.SURF_STAGE = stage; globalThis.SURF_LEVEL = 'custom';
  delete require.cache[require.resolve('../verifier/harness.js')];
  const H = require('../verifier/harness.js').load(path.join(__dirname, '..', 'index.html')), trial = require('../verifier/bot.js')(() => H());
  let hit = null, prev = null, res = null;
  res = trial(400, { hold: 10, tmax: 400, face, onTick: G => { if (hit) return; const r = G.ramps[i - 1], dir = [-Math.sin(r.h1), -Math.cos(r.h1)], rt = [Math.cos(r.h1), -Math.sin(r.h1)];
    const dx = G.pos.x - r.ex, dz = G.pos.z - r.ez, n = dx * dir[0] + dz * dir[1] - w.d;
    if (G.g().lastTouched === i - 1 && prev !== null && prev < 0 && n >= 0) hit = { u: dx * rt[0] + dz * rt[1], y: G.pos.y - r.ey }; prev = G.g().lastTouched === i - 1 ? n : null; } });
  if (hit) hit.res = res.res === "done" ? "done" : "died on piece " + (res.lt + 1); return hit;
}
let ang = 0;
for (let [key, g] of Object.entries(plan)) {
  const i = +key, p = S.pieces[i], w = p.windows && p.windows[0]; if (!w) { console.log('piece', i, 'has no window'); continue; }
  const bare = JSON.parse(JSON.stringify(S)); delete bare.pieces[i].windows;
  const P0 = cross(bare, i, w, null); let P1 = null; /* f may be a list: the first line the steady bot can ride to the finish wins */
  for (const f of [].concat(g.f)) { P1 = cross(bare, i, w, { i: i - 1, f }); if (P1 && P1.res === 'done') { g = { ...g, f }; break; } P1 = null; }
  if (P1 === null) { console.log('piece', i, 'no line in', JSON.stringify(g.f), 'lets the steady bot finish: gate left as it was'); continue; }
  if (!P0 || !P1) { console.log('piece', i, 'the bot did not reach the gate', !!P0, !!P1); continue; }
  const q = { d: w.d, s: w.s, y: w.y, T: g.T || 300, line: g.f }, rel = P => [P.u - w.s, P.y - w.y], a = rel(P0), b = rel(P1), dl = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, toLazy = [(a[0] - b[0]) / dl, (a[1] - b[1]) / dl];
  if (g.k === 'hole' || g.k === 'bob') {
    const r = g.k === 'bob' ? Math.max(g.r, g.a + 100) : g.r, sp = (g.R - r) * (g.look ? g.look[1] : 0.4), th = (g.look ? g.look[0] : ang += 137) * Math.PI / 180;
    Object.assign(q, { R: g.R, r, hx: Math.round(b[0]), hy: Math.round(b[1]), cx: Math.round(b[0] + Math.cos(th) * sp), cy: Math.round(b[1] + Math.sin(th) * sp) });
    if (g.k === 'bob') q.mv = { a: g.a, p: g.p, ph: g.ph || 0, ax: 'y' };
  } else {
    const reach = g.R + g.gap + (g.k === 'swing' ? g.a : 0), dir = g.k === 'swing' ? [Math.sign(toLazy[0]) || 1, 0] : toLazy;
    Object.assign(q, { R: g.R, r: 0, cx: Math.round(b[0] + dir[0] * reach), cy: Math.round(b[1] + dir[1] * reach) });
    if (g.k === 'swing') q.mv = { a: g.a, p: g.p, ph: g.ph || 0, ax: 'x' };
  }
  const lazyIn = q.r ? Math.hypot(a[0] - q.hx, a[1] - q.hy) < q.r - 16 : Math.hypot(a[0] - q.cx, a[1] - q.cy) > q.R + 16;
  p.windows = [q]; console.log('piece', i, g.k, 'lazy line', a.map(Math.round), 'chosen', b.map(Math.round), 'apart', Math.round(dl), 'chosen run', P1.res, lazyIn ? 'WARNING: the lazy line still passes' : '', JSON.stringify(q));
}
fs.writeFileSync(file, JSON.stringify(S, null, 1) + '\n');
module.exports = { PLANS };
