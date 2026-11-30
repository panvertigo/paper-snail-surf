// Beam-search bot (after healeycodes.com/the-math-behind-counter-strike-surfing): from saved sim states, try every input for the next 0.1 s,
// score each copy, keep the best copy per grid cell, keep the best few, repeat. Finds lines a scripted bot cannot, so "the beam can't clear it" means a stage is broken,
// and "the beam needs a wide beam / its line breaks under small input noise" means a stage is hard.
// usage: node verifier/beam.js levels/x.json [--stage N] [--beam 60] [--noise 40]
//   score = -dist_to_go + 0.5 * hspeed (the article uses 2; our uncapped speeds make a greedy beam overshoot)  + 0.2 * (y + v^2 / 1600)   (dist_to_go: along the stage's route ramps, in index order)
const fs = require('fs'), path = require('path');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
function setup(file) {
  globalThis.SURF_STAGE = JSON.parse(fs.readFileSync(file, 'utf8')); globalThis.SURF_LEVEL = 'custom';
  return require('./harness.js').load(path.join(__dirname, '..', 'index.html'));
}
let W_HS = +(process.env.WHS || 0.5);
const COARSE = !!process.env.COARSE; // human proxy: decisions every 0.3 s, three turn sizes, a 0.15 s reaction delay
const TURNS = COARSE ? [-0.6, 0, 0.6] : process.env.FINE ? [-0.4, -0.2, -0.08, -0.03, 0, 0.03, 0.08, 0.2, 0.4] : [-0.4, -0.2, -0.08, 0, 0.08, 0.2, 0.4], STRAFE = [-1, 0, 1], STEP = COARSE ? 30 : 10, DELAY = COARSE ? 15 : 0;
const ACTIONS = []; for (const t of TURNS) for (const s of STRAFE) ACTIONS.push([t, s]);
function stageStarts(G) { return [0, ...G.checkpoints.filter(c => G.ramps[c].stage)]; }
// remaining route length from ramp i's far end to the stage's last ramp's far end
function routeTable(G, s0, s1) { const R = G.ramps, cum = new Array(R.length).fill(0); for (let i = s1 - 1; i >= s0; i--) { const a = R[i], b = R[i + 1]; cum[i] = cum[i + 1] + (b.aux ? 0 : Math.hypot(b.ex - a.ex, b.ey - a.ey, b.ez - a.ez)); } return cum; }
function score(G, cum, s1, st) {
  const R = G.ramps, lt = Math.min(st.lastTouched, s1), r = R[lt], p = G.pos, v = G.vel;
  if (st.lastTouched > s1 || st.state === 'done') return 1e9;
  const d = cum[lt] + Math.hypot(p.x - r.ex, p.y - r.ey, p.z - r.ez), hs = Math.hypot(v.x, v.z), sp2 = v.x * v.x + v.y * v.y + v.z * v.z;
  return -d + (W_HS) * hs + 0.2 * (p.y + sp2 / 1600);
}
function runStage(H, stage, o = {}) {
  const G = H(), B = o.beam || 60, cell = o.cell || 250, tmax = o.tmax || 90, starts = stageStarts(G), s0 = starts[stage], s1 = stage + 1 < starts.length ? starts[stage + 1] - 1 : G.ramps.length - 1;
  G.P.airaccel = 400; G.spawnOn(s0); G.setState('run');
  const cum = routeTable(G, s0, s1);
  let beam = [{ S: G.snap(), sc: 0, acts: [] }], tries = 0, died = 0;
  for (let k = 0; k * STEP * G.P.dt < tmax; k++) {
    const next = new Map();
    for (const nd of beam) for (let a = 0; a < ACTIONS.length; a++) {
      G.restore(nd.S); const [tr, sf] = ACTIONS[a]; tries++;
      let ok = true, won = false;
      for (let t = 0; t < STEP; t++) {
        G.cmd.turn += tr / STEP; G.setStrafe(sf); G.step(); const st = G.g();
        if (st.state === 'fail') { ok = false; break; }
        if (st.state === 'done' || st.lastTouched > s1) { won = true; break; }
      }
      if (!ok) { died++; continue; }
      const acts = nd.acts.concat([a]);
      if (won) return { ok: true, t: +(acts.length * STEP * G.P.dt).toFixed(2), tries, died, acts, s0, s1 };
      const st = G.g(), sc = score(G, cum, s1, st), p = G.pos;
      const key = st.lastTouched + ':' + Math.round(Math.hypot(G.vel.x, G.vel.z) / 400) + ':' + Math.round(p.x / cell) + ':' + Math.round(p.y / cell) + ':' + Math.round(p.z / cell);
      const old = next.get(key); if (!old || old.sc < sc) next.set(key, { S: G.snap(), sc, acts });
    }
    beam = [...next.values()].sort((a, b) => b.sc - a.sc).slice(0, B);
    if (!beam.length) return { ok: false, t: k * STEP * G.P.dt, tries, died, why: 'all died', s0, s1 };
  }
  return { ok: false, t: tmax, tries, died, why: 'timeout', best: beam[0] && G.ramps.length && (G.restore(beam[0].S), G.g().lastTouched), s0, s1 };
}
// replay a found line with human-like noise: a reaction delay (ticks) and turn scaling; returns the share of runs that still clear the stage
function robustness(H, stage, acts, o = {}) {
  const runs = o.runs || 30, delayMax = o.delay || 8, jit = o.jit || 0.15; let ok = 0;
  for (let n = 0; n < runs; n++) {
    let rnd = 1 + n * 7919; const rand = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
    const G = H(), starts = stageStarts(G), s0 = starts[stage], s1 = stage + 1 < starts.length ? starts[stage + 1] - 1 : G.ramps.length - 1;
    G.P.airaccel = 400; G.spawnOn(s0); G.setState('run');
    const delay = Math.floor(rand() * (delayMax + 1)), q = [];
    let res = false;
    for (let k = 0; k < acts.length + 40; k++) {
      const [tr, sf] = ACTIONS[acts[Math.min(k, acts.length - 1)]], sc = 1 + (rand() * 2 - 1) * jit;
      for (let t = 0; t < STEP; t++) { q.push([tr * sc / STEP, sf]); const c = q.length > delay ? q[q.length - 1 - delay] : [0, 0]; G.cmd.turn += c[0]; G.setStrafe(c[1]); G.step(); const st = G.g(); if (st.state === 'fail') { k = 1e9; break; } if (st.state === 'done' || st.lastTouched > s1) { res = true; k = 1e9; break; } }
    }
    if (res) ok++;
  }
  return ok / runs;
}
module.exports = { setup, runStage, robustness, stageStarts };

// generic beam: init(G) places the rider, goal(G, st) says when it has arrived, sc(G, st) scores a copy (higher = better)
function search(H, o) { const { init, goal, sc, beam = 60, cell = 250, tmax = 90 } = o; // o.tick(G, st, aux) -> aux: per-copy progress the sim does not track (waypoints)
  const G = H(); G.P.airaccel = 400; init(G); G.setState('run');
  let nodes = [{ S: G.snap(), sc: 0, acts: [], aux: 0 }], tries = 0, died = 0, bestSc = -Infinity;
  for (let k = 0; k * STEP * G.P.dt < tmax; k++) {
    const next = new Map();
    for (const nd of nodes) for (let a = 0; a < ACTIONS.length; a++) {
      G.restore(nd.S); const [tr, sf] = ACTIONS[a]; tries++; let ok = true, won = false, aux = nd.aux;
      const pa = nd.acts.length ? ACTIONS[nd.acts[nd.acts.length - 1]] : [0, 0];
      for (let t = 0; t < STEP; t++) { const [u, v] = t < DELAY ? pa : [tr, sf], n = t < DELAY ? DELAY : STEP - DELAY; G.cmd.turn += u / n; G.setStrafe(v); G.step(); const st = G.g(); if (goal(G, st)) { won = true; break; } if (st.state !== 'run') { ok = false; break; } if (o.tick) aux = o.tick(G, st, aux); }
      const acts = nd.acts.concat([a]);
      if (won) return { ok: true, t: +(acts.length * STEP * G.P.dt).toFixed(2), tries, died, acts };
      if (!ok) { died++; continue; }
      const st = G.g(), s2 = sc(G, st, aux), p = G.pos; bestSc = Math.max(bestSc, s2);
      const key = aux + ':' + Math.round(Math.hypot(G.vel.x, G.vel.z) / 400) + ':' + Math.round(p.x / cell) + ':' + Math.round(p.y / cell) + ':' + Math.round(p.z / cell);
      const old = next.get(key); if (!old || old.sc < s2) next.set(key, { S: G.snap(), sc: s2, acts, aux });
    }
    nodes = [...next.values()].sort((a, b) => b.sc - a.sc).slice(0, beam);
    if (process.env.DBG && k % (+process.env.DBGK || 50) === 0 && nodes.length) { G.restore(nodes[0].S); const st = G.g(); console.log('t', (k * STEP * G.P.dt).toFixed(1), 'nodes', nodes.length, 'best', Math.round(nodes[0].sc), 'pos', [G.pos.x, G.pos.y, G.pos.z].map(v => Math.round(v / 1.5)).join(','), 'v', Math.round(Math.hypot(G.vel.x, G.vel.y, G.vel.z)), 'dst', st.curDst, 'gate', st.gateN); }
    if (!nodes.length) return { ok: false, why: 'all died', t: +(k * STEP * G.P.dt).toFixed(1), tries, died, bestSc };
  }
  return { ok: false, why: 'timeout', t: tmax, tries, died, bestSc };
}
module.exports.search = search; module.exports.ACTIONS = ACTIONS; module.exports.STEP = STEP;

// route distance field over the ramps: sample points mid-face every ~400 u, flyable edges (not much higher, horizontally within reach of the height you can lose),
// shortest path to the target. dist(p) = nearest sample's path length + the straight distance to it. Lets the beam follow winding routes (U-turns, stacked stages).
function distField(G, target, o = {}) {
  const R = G.ramps, N = [];
  for (let i = 0; i < R.length; i++) { const r = R[i]; if (r.tube) continue; const n = Math.max(2, Math.ceil(r.L / 400));
    for (let k = 0; k <= n; k++) { const u = r.L * k / n, c = G.ridgeAt(r, u), rt = G.rightOf(r.h0 + r.k * u), sides = r.half ? [r.half] : [1, -1];
      for (const sd of sides) N.push({ x: c[0] + rt[0] * sd * 0.5 * r.W, y: r.oy + G.zOf(r, u) + 0.5 * r.H, z: c[1] + rt[2] * sd * 0.5 * r.W, i, k }); } }
  const T = { x: target[0], y: target[1], z: target[2] }, d = new Float64Array(N.length).fill(Infinity), done = new Uint8Array(N.length);
  const climb = o.climb ?? 250, reach0 = o.reach ?? 1600, reachK = o.reachK ?? 2.2;
  const edge = (a, b) => { const dy = a.y - b.y; if (dy < -climb) return Infinity; const hd = Math.hypot(a.x - b.x, a.z - b.z); if (a.i === b.i && Math.abs(a.k - b.k) <= 1) return Math.hypot(hd, dy); return hd <= reach0 + reachK * Math.max(0, dy) ? Math.hypot(hd, dy) : Infinity; };
  for (let j = 0; j < N.length; j++) { const a = N[j], dy = a.y - T.y, hd = Math.hypot(a.x - T.x, a.z - T.z); if (dy > -climb && hd <= reach0 + reachK * Math.max(0, dy)) d[j] = Math.hypot(hd, dy); }
  for (;;) { let m = -1; for (let j = 0; j < N.length; j++) if (!done[j] && d[j] < Infinity && (m < 0 || d[j] < d[m])) m = j; if (m < 0) break; done[m] = 1;
    for (let j = 0; j < N.length; j++) if (!done[j]) { const e = edge(N[j], N[m]); if (e < Infinity && d[m] + e < d[j]) d[j] = d[m] + e; } }
  const dist = (x, y, z) => { let best = Infinity; const dT = Math.hypot(x - T.x, y - T.y, z - T.z); if (dT < 1500) best = dT;
    for (let j = 0; j < N.length; j++) { if (d[j] === Infinity) continue; const a = N[j]; if (a.y > y + climb) continue; const v = d[j] + Math.hypot(a.x - x, a.y - y, a.z - z); if (v < best) best = v; } return best; };
  return { dist, nodes: N.length, reachable: [...d].filter(x => x < Infinity).length };
}
module.exports.distField = distField;

// the same field for mesh maps: nodes on surf and floor triangles (one per 400 u voxel), spatial hash for lookups
function distFieldMesh(G, target, o = {}) {
  const M = G.stageMeta().mesh, V = M.v, T = M.t, vox = o.vox || 400, nodes = new Map();
  for (let i = 0; i < T.length; i += 3) {
    const A = [V[T[i] * 3], V[T[i] * 3 + 1], V[T[i] * 3 + 2]], B = [V[T[i + 1] * 3], V[T[i + 1] * 3 + 1], V[T[i + 1] * 3 + 2]], C = [V[T[i + 2] * 3], V[T[i + 2] * 3 + 1], V[T[i + 2] * 3 + 2]];
    const e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], ln = Math.hypot(...n);
    if (ln < 1e-6) continue; const ny = Math.abs(n[1]) / ln; if (ny < 0.0262) continue; // walls carry no route
    const L = Math.max(Math.hypot(...e1), Math.hypot(...e2)), m = Math.max(1, Math.ceil(L / vox));
    for (let a = 0; a <= m; a++) for (let b = 0; a + b <= m; b++) { const u = (a + 0.33) / (m + 1), w = (b + 0.33) / (m + 1); if (u + w > 1) continue;
      const P = [A[0] + e1[0] * u + e2[0] * w, A[1] + e1[1] * u + e2[1] * w + 60, A[2] + e1[2] * u + e2[2] * w], k = Math.round(P[0] / vox) + ',' + Math.round(P[1] / vox) + ',' + Math.round(P[2] / vox);
      if (!nodes.has(k)) nodes.set(k, { x: P[0], y: P[1], z: P[2] }); }
  }
  const box = target.length === 6 ? target : [target[0], target[1], target[2], target[0], target[1], target[2]], dBox = (x, y, z) => Math.hypot(Math.max(box[0] - x, 0, x - box[3]), Math.max(box[1] - y, 0, y - box[4]), Math.max(box[2] - z, 0, z - box[5])); // a point or a box [x0, y0, z0, x1, y1, z1]
  const N = [...nodes.values()], Tg = { x: (box[0] + box[3]) / 2, y: Math.max(box[1], Math.min(box[4], box[1])), z: (box[2] + box[5]) / 2 }, d = new Float64Array(N.length).fill(Infinity), done = new Uint8Array(N.length);
  const climb = o.climb ?? 250, reach0 = o.reach ?? 1600, reachK = o.reachK ?? 2.2, ok = (a, b) => { const dy = a.y - b.y; if (dy < -climb) return Infinity; const hd = Math.hypot(a.x - b.x, a.z - b.z); return hd <= Math.max(vox * 1.5, reach0 * (dy > -climb ? 1 : 0)) + reachK * Math.max(0, dy) ? Math.hypot(hd, dy) : Infinity; };
  // coarse bins so Dijkstra only looks at nodes within reach
  const cb = 3000, bins = new Map(); N.forEach((a, j) => { const k = Math.floor(a.x / cb) + ',' + Math.floor(a.z / cb); let l = bins.get(k); if (!l) bins.set(k, l = []); l.push(j); });
  const near = (a, R) => { const out = [], r = Math.ceil(R / cb), bx = Math.floor(a.x / cb), bz = Math.floor(a.z / cb); for (let x = bx - r; x <= bx + r; x++) for (let z = bz - r; z <= bz + r; z++) { const l = bins.get(x + ',' + z); if (l) for (const j of l) out.push(j); } return out; };
  for (let j = 0; j < N.length; j++) { const a = N[j], db = dBox(a.x, a.y, a.z), e = a.y >= box[1] - climb ? (db < 700 ? db : ok(a, { x: Math.max(box[0], Math.min(box[3], a.x)), y: box[1], z: Math.max(box[2], Math.min(box[5], a.z)) })) : Infinity; if (e < Infinity) d[j] = e; }
  const heap = []; const push = (j) => { heap.push(j); let i = heap.length - 1; while (i > 0) { const pI = (i - 1) >> 1; if (d[heap[pI]] <= d[heap[i]]) break; [heap[pI], heap[i]] = [heap[i], heap[pI]]; i = pI; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && d[heap[l]] < d[heap[m]]) m = l; if (r < heap.length && d[heap[r]] < d[heap[m]]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  for (let j = 0; j < N.length; j++) if (d[j] < Infinity) push(j);
  while (heap.length) { const m = pop(); if (done[m]) continue; done[m] = 1; const a = N[m];
    for (const j of near(a, reach0 + reachK * 12000)) { if (done[j]) continue; const e = ok(N[j], a); if (e < Infinity && d[m] + e < d[j]) { d[j] = d[m] + e; push(j); } } }
  const qb = 1200, qbins = new Map(); N.forEach((a, j) => { if (d[j] === Infinity) return; const k = Math.floor(a.x / qb) + ',' + Math.floor(a.y / qb) + ',' + Math.floor(a.z / qb); let l = qbins.get(k); if (!l) qbins.set(k, l = []); l.push(j); });
  const dist = (x, y, z) => { let best = Infinity; const dT = dBox(x, y, z); if (dT < 1500) best = dT; const bx = Math.floor(x / qb), by = Math.floor(y / qb), bz = Math.floor(z / qb);
    for (let r = 1; r <= 3 && best === Infinity; r++) for (let X = bx - r; X <= bx + r; X++) for (let Y = by - r; Y <= by + 1; Y++) for (let Z = bz - r; Z <= bz + r; Z++) { const l = qbins.get(X + ',' + Y + ',' + Z); if (!l) continue; for (const j of l) { const a = N[j]; if (a.y > y + climb) continue; const v = d[j] + Math.hypot(a.x - x, a.y - y, a.z - z); if (v < best) best = v; } }
    return best; };
  return { dist, nodes: N.length, reachable: [...d].filter(x => x < Infinity).length };
}
module.exports.distFieldMesh = distFieldMesh;
if (require.main === module) {
  const file = process.argv[2], H = setup(file), G = H(), starts = stageStarts(G), only = arg('stage', null), B = +arg('beam', 60);
  let total = 0, allOk = true;
  for (let s = 0; s < starts.length; s++) {
    if (only !== null && +only !== s) continue;
    const t0 = Date.now(), r = runStage(H, s, { beam: B });
    total += r.t; allOk = allOk && r.ok;
    console.log(`stage ${s + 1} (ramps ${r.s0}-${r.s1}): ${r.ok ? 'clear' : 'FAIL (' + r.why + ', reached ramp ' + r.best + ')'} ${r.t}s  tries ${r.tries} died ${r.died}  death rate ${(100 * r.died / r.tries).toFixed(1)}%  (${((Date.now() - t0) / 1000).toFixed(1)}s cpu)`);
  }
  console.log(allOk ? `all stages clear, sum ${total.toFixed(1)} s` : 'some stages not cleared');
}
