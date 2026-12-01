// Does every editor set piece land? Inserts each one after a run-up at several speeds, fits the transfers the way the editor does, and rides it. usage: node tools/test-sets.js
const path = require('path'), H = require('../verifier/harness.js'), S = require('../solver.js');
function fly(stage) {
  globalThis.SURF_LEVEL = 'custom'; globalThis.SURF_STAGE = JSON.parse(JSON.stringify(stage)); let sim = null; const mk = H.load(path.join(__dirname, '..', 'index.html')), trial = require('../verifier/bot.js')(() => (sim = mk())), exit = [], trace = [];
  const r = trial(400, { hold: 10, tmax: 400, onTick: (G, t) => { const s = G.g(), q = { i: s.lastTouched, x: G.pos.x, y: G.pos.y, z: G.pos.z, vx: G.vel.x, vy: G.vel.y, vz: G.vel.z }; if (s.contactN) exit[q.i] = q; trace.push(q); } });
  return { r, exit, trace, ramps: sim.ramps };
}
// run-ups that leave you at roughly 3000, 4500 and 5800 u/s
const BASES = {
  slow: [{ L: 4000, W: 800 }, { L: 9000, W: 700, s0: 0.2, s1: 0.1, gap: 400, drop: 400 }, { L: 8000, zig: true, gap: 500, drop: 350 }],
  mid: [{ L: 4000, W: 800 }, { L: 12000, W: 800, s0: 0.5, s1: 0.1, gap: 400, drop: 400 }, { L: 9000, zig: true, gap: 600, drop: 350 }],
  fast: [{ L: 4000, W: 900 }, { L: 18000, W: 900, s0: 0.65, s1: 0.1, gap: 400, drop: 400 }, { L: 10000, W: 800, zig: true, gap: 800, drop: 400 }],
};
let ok = 0, all = 0;
for (const [name, base] of Object.entries(BASES)) {
  for (const key of Object.keys(S.SETS)) {
    const stage = { pull: 0.3, pieces: JSON.parse(JSON.stringify(base)) }; stage.pieces.push({ L: 9000, W: 700, gap: 500, drop: 400 });
    let F = fly(stage); const at = base.length, q = F.exit[at - 1], v = Math.max(1500, Math.hypot(q.vx, q.vz));
    const { made } = S.insert(stage.pieces, F.ramps, at, key, v);
    for (let n = 0; n < 30; n++) { F = fly(stage); let moved = 0; for (let i = at; i <= at + made.length; i++) moved += S.fitOne(stage.pieces, F, i, 0.6, 0); if (!moved) break; }
    F = fly(stage); all++; const done = F.r.res === 'done'; if (done) ok++;
    console.log(name.padEnd(5), String(Math.round(v)).padStart(5), key.padEnd(8), done ? 'lands' : 'dies on block ' + (F.r.lt + 1) + ' (set is ' + (at + 1) + '-' + (at + made.length) + ')');
  }
}
console.log(ok + '/' + all + ' set pieces ride through');
