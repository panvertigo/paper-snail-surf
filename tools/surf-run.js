// Beam-search a whole ported surf map: start at dst0, follow the route stages from tools/surf-port-config.json ("route": [[dst, [zone indexes that lead on]], ...]).
// Each stage's score is the route distance (verifier/beam.js distField) to its exit zones; reaching a later stage is worth more than anything inside one.
// usage: node tools/surf-run.js <map key> [--beam 60] [--tmax 240] [--ghost out.json]
const fs = require('fs'), { setup, search, distField, distFieldMesh, ACTIONS, STEP } = require('../verifier/beam.js');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const key = process.argv[2], CFG = JSON.parse(fs.readFileSync('tools/surf-port-config.json', 'utf8'))[key], file = 'levels/remix-' + key + '.json';
const W_H = +(process.env.WH || 0.1), W_E = +(process.env.WE || 0.2);
function runMap(B, tmax) {
  const H = setup(file), G0 = H(), M = G0.stageMeta(), route = CFG.route;
  // targets per stage: its gates in order, then its exit zones
  const centre = b => [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], mk = c => M.mesh ? distFieldMesh(G0, c) : distField(G0, c);
  const gateF = route.map(([d]) => (M.gates || []).filter(q => (q.st ?? M.dst0 ?? 0) === d).map(q => M.mesh ? distFieldMesh(G0, q.b) : mk(centre(q.b))));
  // thin exit plates (doorways) get a waypoint 900 u in front of them, on the side facing the stage start, so the beam lines up before it flies through
  const pre = process.env.PRE ? route.map(([d, zs]) => { const D = M.dsts[d]; for (const i of zs) { const z = M.zones.find(q => q.src === i); if (!z) continue; const e = [z.b[3] - z.b[0], z.b[4] - z.b[1], z.b[5] - z.b[2]], ax = e.indexOf(Math.min(...e));
      if (Math.min(...e) > 0.35 * Math.max(...e)) continue; const c = centre(z.b), p1 = c.slice(), p2 = c.slice(); p1[ax] += 900; p2[ax] -= 900; const P = Math.hypot(p1[0] - D.x, p1[1] - D.y, p1[2] - D.z) < Math.hypot(p2[0] - D.x, p2[1] - D.y, p2[2] - D.z) ? p1 : p2; return { p: P, f: mk(P) }; } return null; }) : route.map(() => null);
  const fields = route.map(([d, zs]) => { const F = zs.map(i => { const z = M.zones.find(q => q.src === i || String(q.src) === String(i)); if (!z) return null; const c = [(z.b[0] + z.b[3]) / 2, (z.b[1] + z.b[4]) / 2, (z.b[2] + z.b[5]) / 2]; const f = M.mesh ? distFieldMesh(G0, z.b) : distField(G0, c); if (process.env.DBG) console.log('field to zone', i, 'nodes', f.nodes, 'reachable', f.reachable); return f; }).filter(Boolean); return { d, dist: (x, y, z) => Math.min(...F.map(f => f.dist(x, y, z))) }; });
  const order = d => route.findIndex(r => r[0] === d);
  return search(H, { beam: B, tmax, cell: +(process.env.CELL || 250), init: G => G.spawnOn(0), goal: (G, st) => st.state === 'done',
    tick: (G, st, aux) => { const k = order(st.curDst), w = aux >> 8 === k ? aux & 255 : 0, gN = st.gateN || 0, gf = gateF[k] || []; if (gN >= gf.length && pre[k] && !w && Math.hypot(G.pos.x - pre[k].p[0], G.pos.y - pre[k].p[1], G.pos.z - pre[k].p[2]) < 450) return (k << 8) | 1; return aux >> 8 === k ? aux : (k << 8); },
    sc: (G, st, aux) => { const k = order(st.curDst); if (k < 0) return -1e9; const gN = st.gateN || 0, gf = gateF[k], w = aux >> 8 === k ? aux & 255 : 0, usePre = gN >= gf.length && pre[k] && !w, f = gN < gf.length ? gf[gN] : usePre ? pre[k].f : fields[k], d = f.dist(G.pos.x, G.pos.y, G.pos.z); return k * 1e6 + gN * 1e5 + w * 5e4 - (d === Infinity ? 5e4 : d) + (W_H) * Math.hypot(G.vel.x, G.vel.z) + (W_E) * (G.pos.y + (G.vel.x * G.vel.x + G.vel.y * G.vel.y + G.vel.z * G.vel.z) / 1600); } }); // energy term as in the article: 0.2 * (height + v^2 / 1600)
}
module.exports = { runMap };
if (require.main === module) {
  for (const B of String(arg('beam', '30,100')).split(',').map(Number)) {
    const t0 = Date.now(), r = runMap(B, +arg('tmax', 240));
    console.log(`${key} beam ${B}: ${r.ok ? 'CLEAR ' + r.t + ' s' : 'no (' + r.why + ' at ' + r.t + ' s)'}  tries ${r.tries}  died ${r.died} (${(100 * r.died / r.tries).toFixed(1)}%)  ${((Date.now() - t0) / 1000).toFixed(0)} s cpu`);
    if (r.ok && arg('ghost', null)) fs.writeFileSync(arg('ghost', null), JSON.stringify(r.acts));
  }
}
