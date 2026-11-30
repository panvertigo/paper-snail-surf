// Generates the surf map ports (levels/remix-*.json) from the real map geometry (tools/import-surf.js): every surf face as a free-placed single-sided ramp,
// the maps' teleport destinations (stage starts), their teleport boxes (fail = back to your stage start, others = a new stage) and boosters, all scaled by K.
// Uniform scale keeps every trajectory similar (gaps stay as hard geometrically); speeds and times grow by sqrt(K).
// usage: node tools/gen-surf-port.js <map-data-dir> [only]
const fs = require('fs'), { analyze, toPiece, load } = require('./import-surf.js');
const DIR = process.argv[2], ONLY = process.argv[3];
let K = 1.5; const HULL = 90; // Source triggers touch the 72 u player hull standing on its feet; the snail is a 16 u ball, so trigger boxes reach this far down
const MAPS = {
  machine: { id: 'surf_machine', name: 'Machine', by: 'surf_machine (Z-machine)' },
  japan: { id: 'surf_japan_v2', name: 'Japan', by: 'surf_japan_v2 (Monkey Die)' },
  river: { id: 'surf_greatriver', name: 'Great River', by: 'surf_greatriver (Ace Of Spades13)' },
  '10x': { id: 'surf_10x_final', name: '10x', by: 'surf_10x_final (Wof-)' },
};
const cfgFile = 'tools/surf-port-config.json', CFG = fs.existsSync(cfgFile) ? JSON.parse(fs.readFileSync(cfgFile, 'utf8')) : {}; // per map: dst0 (start), zones { index: 'finish' | 'fail' | destination }, drop (zone indexes), flip (face ids), dstH / dstV overrides
const g = p => [p[0] * K, p[2] * K, -p[1] * K]; // Source point -> game
function build(key) {
  const M = MAPS[key], C = CFG[key] || {}, R = analyze(DIR, M.id), z = R.zones; K = +(process.env.K || C.k || 1.5); // per-map scale (config k)
  const pieces = R.pieces.map(q => toPiece(q, K, { flip: (C.flip || []).includes(q.i) }));
  // destinations: face toward the nearest ridge below, with the speed that lands you on it
  const dsts = z.dst.map((d, k) => {
    const D = g(d); let best = null;
    for (const p of pieces) { const top = p.at[1] + p.W * p.hr; if (top > D[1] - 40) continue; const h = p.at[3] * Math.PI / 180, dx = -Math.sin(h), dz = -Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
      for (let u = 0; u <= p.L; u += p.L / 8) { const x = p.at[0] + dx * u + rx * p.side * p.W * 0.3, zz = p.at[2] + dz * u + rz * p.side * p.W * 0.3, hd = Math.hypot(x - D[0], zz - D[2]), dy = D[1] - (top - p.W * p.hr * 0.3);
        const c = hd + dy * 0.5; if (!best || c < best.c) best = { c, x, z: zz, hd, dy }; } }
    const o = C.dstH && C.dstH[k] !== undefined ? { h: C.dstH[k], v: C.dstV ? C.dstV[k] : 300 } : best ? { h: Math.atan2(-(best.x - D[0]), -(best.z - D[2])) * 180 / Math.PI, v: Math.min(1400, best.hd / Math.sqrt(2 * Math.max(50, best.dy) / 800)) } : { h: 0, v: 0 };
    const fl = C.dstFloor && C.dstFloor[k] !== undefined ? { floor: Math.round(C.dstFloor[k] * K) } : {}; // stage floor (Source z): below it you have fallen out of the stage
    if (C.dstAt && C.dstAt[k]) return Object.assign({}, C.dstAt[k], fl); // the aimed spawn (tools/surf-aim.js): just before the first ramp
    const lift = C.dstLift && C.dstLift[k] ? C.dstLift[k] : 0;
    return Object.assign({ x: Math.round(D[0]), y: Math.round(D[1]), z: Math.round(D[2]), h: +o.h.toFixed(1), v: Math.round(o.v) }, lift ? { lift } : {}, fl);
  });
  const pad = 40;
  const zones = (z.tp || []).map((t, i) => ({ t, i })).filter(({ t, i }) => !t[7] && !(C.drop || []).includes(i)).map(({ t, i }) => {
    const a = g([t[0], t[1], t[2]]), b = g([t[3], t[4], t[5]]);
    const box = [Math.min(a[0], b[0]) - pad, Math.min(a[1], b[1]) - HULL, Math.min(a[2], b[2]) - pad, Math.max(a[0], b[0]) + pad, Math.max(a[1], b[1]) + pad, Math.max(a[2], b[2]) + pad].map(Math.round), ov = (C.zones || {})[i];
    const st = (C.route || []).findIndex(r => r[1].includes(i)), stage = st >= 0 ? { st: C.route[st][0] } : {}; // a route exit only works in its own stage
    return ov === 'fail' ? { b: box, go: 'fail', src: i } : Object.assign({ b: box, to: ov === undefined ? t[6] : ov, src: i }, stage); // overrides: 'finish', 'fail' or another destination
  });
  for (const A of (C.addZones || [])) { const a = g([A.box[0], A.box[1], A.box[2]]), b = g([A.box[3], A.box[4], A.box[5]]); // extra exits where the map's own cannot be reached in this port (the reason is in the config)
    zones.push({ b: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.min(a[2], b[2]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.max(a[2], b[2])].map(Math.round), to: A.to, st: A.st, src: A.src }); }
  // boosters: the push boxes themselves (padded so a fast rider cannot skip a thin plate between ticks); speeds scale by sqrt(K)
  const pushes = (z.push || []).map(q => { const a = g([q[0], q[1], q[2]]), b = g([q[3], q[4], q[5]]), d = [q[6], q[8], -q[7]], n = Math.hypot(...d) || 1;
    return { b: [Math.min(a[0], b[0]) - 40, Math.min(a[1], b[1]) - HULL, Math.min(a[2], b[2]) - 40, Math.max(a[0], b[0]) + 40, Math.max(a[1], b[1]) + 40, Math.max(a[2], b[2]) + 40].map(Math.round), d: d.map(x => +(x / n).toFixed(4)), v: Math.round(q[9] * Math.sqrt(K)) }; });
  // (old) boosters as minimum-speed rings, unused
  const rings = (z.push || []).map(q => { const a = g([q[0], q[1], q[2]]), b = g([q[3], q[4], q[5]]), c = a.map((x, i) => (x + b[i]) / 2), dx = q[6], dy = q[7], dz = q[8];
    const ext = [Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2])].sort((x, y) => x - y);
    return { at: c.map(Math.round), h: +(Math.atan2(-dx, dy) * 180 / Math.PI).toFixed(1), dip: Math.abs(dz) > 0.7 ? (dz > 0 ? -89 : 89) : 0, R: Math.round(Math.max(300, ext[1] / 2)), kind: 'boost', min: Math.round(q[9] * Math.sqrt(K)) }; });
  // the exact mesh: every triangle (surf faces ride as ramps, the rest are solid), vertices merged, in game units
  const { P: PV, idx } = load(DIR, M.id), vmap = new Map(), v = [], t = [];
  for (let i = 0; i < idx.length; i++) { const q = idx[i], X = Math.round(PV[q * 3] * K), Y = Math.round(PV[q * 3 + 2] * K), Z = Math.round(-PV[q * 3 + 1] * K), kk = X + ',' + Y + ',' + Z;
    let n = vmap.get(kk); if (n === undefined) { n = v.length / 3; vmap.set(kk, n); v.push(X, Y, Z); } t.push(n); }
  const tt = []; for (let i = 0; i < t.length; i += 3) if (t[i] !== t[i + 1] && t[i + 1] !== t[i + 2] && t[i] !== t[i + 2]) tt.push(t[i], t[i + 1], t[i + 2]);
  const out = [{ at: [0, -1000000, 0, 0], L: 500, W: 100, aux: true, half: true, side: 1 }]; // the builder needs one piece; the mesh is the course
  // route gates: boxes around the listed faces (the maps' invisible player clips are not in the data, so these stop the skips); 'st' = the stage (destination) they belong to
  const gates = (C.gates || []).map(G => { const pts = []; for (const id of G.faces) { const q = R.pieces.find(p => p.i === id); if (!q) continue; const fx = Math.cos(q.h) * q.side, fy = Math.sin(q.h) * q.side;
      for (const P of [[q.sx, q.sy, q.ztop], [q.ex, q.ey, q.ezt], [q.ex + fx * q.W, q.ey + fy * q.W, q.ezt - q.H], [q.sx + fx * q.W, q.sy + fy * q.W, q.ztop - q.H]]) pts.push(g(P)); }
    const lo = [0, 1, 2].map(k => Math.min(...pts.map(p => p[k]))), hi = [0, 1, 2].map(k => Math.max(...pts.map(p => p[k])));
    return { b: [lo[0] - 300, lo[1] - 200, lo[2] - 300, hi[0] + 300, hi[1] + 900, hi[2] + 300].map(Math.round), st: G.st }; });
  const stage = { name: M.name, author: 'Remix of ' + M.by, scenery: 'plain', theme0: 0, pull: 0, fall: 0, back: 9999, ahead: 9999, dst0: C.dst0 || 0, dsts, zones, gates, pushes, mesh: { v, t: tt }, pieces: out };
  fs.writeFileSync('levels/remix-' + key + '.json', JSON.stringify(stage) + '\n');
  console.log(key, 'tris', tt.length / 3, 'verts', v.length / 3, 'faces', pieces.length, 'dsts', dsts.length, 'zones', zones.length, 'boosters', pushes.length);
}
for (const k of Object.keys(MAPS)) if (!ONLY || ONLY === k) build(k);
