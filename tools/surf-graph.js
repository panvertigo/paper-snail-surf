// Which teleport can you reach from each destination of a ported surf map? Beam-searches from every destination toward every teleport box that leads elsewhere.
// usage: node tools/surf-graph.js levels/remix-japan.json [--beam 40] [--dst k]
const { setup, search, distField, distFieldMesh } = require('../verifier/beam.js');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const file = process.argv[2], H = setup(file), G0 = H(), M = G0.stageMeta(), B = +arg('beam', 40), only = arg('dst', null);
for (let k = 0; k < M.dsts.length; k++) {
  if (only !== null && +only !== k) continue;
  const out = [];
  for (const z of M.zones) {
    if (z.to === k || z.go === 'fail') continue;
    const c = [(z.b[0] + z.b[3]) / 2, (z.b[1] + z.b[4]) / 2, (z.b[2] + z.b[5]) / 2];
    const F = M.mesh ? distFieldMesh(G0, c) : distField(G0, c);
    const r = search(H, { beam: B, tmax: 70, init: G => { G.spawnOn(0); G.spawnAtDst(k); },
      goal: (G, st) => (z.to === 'finish' ? st.state === 'done' : st.curDst === z.to && st.curDst !== k),
      sc: G => -F.dist(G.pos.x, G.pos.y, G.pos.z) + 0.1 * Math.hypot(G.vel.x, G.vel.z) });
    out.push(`zone ${z.src}->${z.to}: ${r.ok ? 'REACHED ' + r.t + 's' : 'no (' + r.why + ')'} tries ${r.tries} died ${r.died}`);
  }
  console.log('from D' + k + ' ' + JSON.stringify([M.dsts[k].x, M.dsts[k].y, M.dsts[k].z]) + '\n  ' + out.join('\n  '));
}
