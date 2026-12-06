// Would a bigger finish zone change any recorded time? Downloads every board's top runs (inputs, public board_replay_of), replays them with the game's
// physics, and reports the first tick each run enters a candidate pillar (over the whole pad plus a margin, up to 60,000 high) against its real finish tick.
// usage: node tools/finish-check.js [margin=500] [height=60000]
const fs = require('fs'), path = require('path'), H = require('../verifier/harness.js');
const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), KEY = src.match(/sb_publishable_[A-Za-z0-9_-]+/)[0], PH = process.env.PH || src.match(/const PHYS_HASH = '([^']*)'/)[1], URL = 'https://pgudahghhjjccijfeldy.supabase.co';
const M = +(process.argv[2] || 500), HT = +(process.argv[3] || 60000), START_DROP = 1600;
const rpc = async (fn, args) => { const r = await fetch(URL + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' }, body: JSON.stringify(args) }); return r.ok ? r.json() : []; };
function fnv(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); }
const unrle = a => { const o = []; for (const x of a) { if (Array.isArray(x)) for (let i = 0; i < x[1]; i++) o.push(x[0]); else o.push(x); } return o; };
(async () => {
  const courses = [['L5', null]].concat(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'levels', 'index.json'), 'utf8')).map(l => [l.file, JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'levels', l.file + '.json'), 'utf8'))]));
  let n = 0, changed = 0;
  for (const [c, stage] of courses) {
    if (stage && stage.free) continue;
    const b = c + '|' + (stage ? fnv(JSON.stringify(stage)) : '-') + '|' + PH + '|400', top = await rpc('board_top', { b, n: 100 });
    for (const row of top) {
      const g = (await rpc('board_replay_of', { b, t: row.tag }))[0]; if (!g || !g.replay) { console.log(c, row.tag, 'no replay (imported)'); continue; }
      globalThis.SURF_LEVEL = stage ? 'custom' : 5; globalThis.SURF_STAGE = stage || undefined;
      const G = H.load(path.join(__dirname, '..', 'index.html'))(); G.P.airaccel = 400; G.spawnOn(0); if (!(stage && stage.dsts)) G.pos.y += START_DROP; G.setYaw(g.replay.yaw);
      const T = unrle(g.replay.t), F = unrle(g.replay.f), fin = G.fin; let enter = -1, done = -1;
      for (let i = 0; i < T.length; i++) { const f = F[i]; G.cmd.turn = T[i] / 1e5; G.cmd.touch = f % 3 - 1; G.cmd.key = Math.floor(f / 3) % 3 - 1; G.cmd.boost = f >= 9 ? 1 : 0; G.step();
        const p = G.pos, dx = p.x - fin.x, dz = p.z - fin.z, u = dx * fin.dir[0] + dz * fin.dir[2], v = dx * fin.right[0] + dz * fin.right[2];
        if (enter < 0 && G.g().lastTouched >= G.ramps.length - 3 && u > fin.u0 - M && u < fin.u1 + M && Math.abs(v) < fin.half + M && p.y > fin.y - 150 && p.y < fin.y + HT) enter = i;
        if (G.g().state === 'done') { done = i; break; } if (G.g().state !== 'run') break; }
      n++; const ok = done * 10 === row.ms, d = enter >= 0 && enter < done ? (done - enter) * 10 : 0; if (d) changed++;
      console.log(c.padEnd(9), row.tag.padEnd(10), 'board', (row.ms / 1000).toFixed(2), 'replay', ok ? 'same' : 'DIFF ' + done * 10, '| pillar entry', enter < 0 ? '-' : (enter * 10 / 1000).toFixed(2), d ? '-> ' + (d / 1000).toFixed(2) + ' s faster' : 'no change');
    }
  }
  console.log(n, 'runs checked,', changed, 'would change');
})();
