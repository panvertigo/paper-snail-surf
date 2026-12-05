// Park lab: run the steady bot over a linear test course and print each piece (entry / exit speed, height, where it died). usage: node tools/park-lab.js <spec.js>
// spec.js exports { meta, pieces } (an ordinary course). Used while designing levels/park.json (tools/gen-park.js).
const path = require('path'), fs = require('fs');
const H = require('../verifier/harness.js'), R = require('../verifier/riders.js');
function lab(stage, { riders = 0, hold = 10, rows = true, tmax = 200, quiet = false, face = null } = {}) {
  globalThis.SURF_STAGE = stage; globalThis.SURF_LEVEL = 'custom';
  const mk = H.load(path.join(__dirname, '..', 'index.html')), trial = require('../verifier/bot.js')(() => mk());
  const entry = [], exit = [], trace = []; let vmax = 0, lastHits = [];
  const r = trial(400, { hold, tmax, face, onTick: (G, t) => { const st = G.g(), i = st.lastTouched, v = Math.hypot(G.vel.x, G.vel.y, G.vel.z), s = { x: G.pos.x, y: G.pos.y, z: G.pos.z, vx: G.vel.x, vy: G.vel.y, vz: G.vel.z, v, t, i, c: !!st.contactN }; vmax = Math.max(vmax, v); if (st.contactN && !entry[i]) entry[i] = s; if (st.contactN) exit[i] = s; trace.push(s); lastHits = G.ringHits.map(h => h[0] + ' ' + h[1].toFixed(2)); } });
  const G = mk();
  if (!quiet) {
    console.log('steady:', r.res, r.t + 's', 'piece', r.lt + 1, '/', r.of, 'vmax', Math.round(vmax), 'rings', G.rings.length, 'hit', JSON.stringify(lastHits));
    if (rows) G.ramps.forEach((rp, i) => { const e = entry[i], x = exit[i]; console.log(String(i).padStart(3), (e ? e.t.toFixed(1) : '-').padStart(6), 'in', String(e ? Math.round(e.v) : '-').padStart(5), 'out', String(x ? Math.round(x.v) : '-').padStart(5), 'y', String(Math.round(rp.oy)).padStart(7), '->', String(Math.round(rp.ey)).padStart(7), 'xz', Math.round(rp.sx), Math.round(rp.sz), '->', Math.round(rp.ex), Math.round(rp.ez), 'h', Math.round(rp.h0 * 57.3), '->', Math.round(rp.h1 * 57.3), stage.pieces[i].label || ''); });
    if (r.res !== 'done') { const f = trace[trace.length - 1]; console.log('died at', Math.round(f.x), Math.round(f.y), Math.round(f.z), 'v', Math.round(f.v)); }
  }
  let S = null;
  if (riders) { const res = R.riders(riders).map(j => ({ n: j.n, r: trial(400, { ...j.o, tmax }) })); S = R.summarize(res); console.log('field', S.finished + '/' + S.n, 'slow', S.slow.res, 'deaths', JSON.stringify(S.deaths)); }
  return { r, entry, exit, trace, G, S, vmax };
}
module.exports = { lab };
if (require.main === module) { const spec = require(path.resolve(process.argv[2])); lab(spec.stage || spec, { riders: +(process.argv[3] || 0) }); }
