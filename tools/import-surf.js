// Imports a surf map mesh (the public viewer data of healeycodes.com/the-math-behind-counter-strike-surfing: <id>.json + <id>.bin, gzip) as free-placed ramps.
// Every surf face (45.6 to 88.5 deg tilt, upward) becomes one single-sided ramp (half) at its true position: ridge = top edge, W = horizontal run, H = rise,
// heading along the face, grade = the ridge's slope. Curved faces are cut into straight pieces of at most SEG deg each.
// Data stays outside the repo (other people's maps). Source frame (X, Y, Z up) maps to the game as x = kX, y = kZ, z = -kY (a rotation, no mirror);
// the heading h is the CCW angle from +Y, the same as the game's yaw.
// usage: node tools/import-surf.js <dir> <id> [--list] [--json out.json]
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const deg = r => r * 180 / Math.PI, hOf = (dx, dy) => Math.atan2(-dx, dy), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
function load(dir, id) {
  const j = JSON.parse(fs.readFileSync(path.join(dir, id + '.json'), 'utf8')), b = zlib.gunzipSync(fs.readFileSync(path.join(dir, id + '.bin')));
  const nv = j.nverts, io = j.idxOffset, K = j.posScale, P = new Float64Array(nv * 3), A = new Float64Array(nv);
  for (let i = 0; i < nv; i++) { for (let a = 0; a < 3; a++) P[i * 3 + a] = b.readInt16LE(i * 24 + a * 2) / K; A[i] = b[i * 24 + 20]; }
  const idx = []; for (let i = 0; i < j.nidx; i++) idx.push(j.idx32 ? b.readUInt32LE(io + i * 4) : b.readUInt16LE(io + i * 2));
  return { j, P, A, idx };
}
function triangles(P, A, idx, lo, hi) {
  const out = [];
  for (let t = 0; t < idx.length; t += 3) {
    const v = [idx[t], idx[t + 1], idx[t + 2]], an = (A[v[0]] + A[v[1]] + A[v[2]]) / 3;
    if (!(an > lo && an < hi)) continue;
    const p = v.map(q => [P[q * 3], P[q * 3 + 1], P[q * 3 + 2]]), u = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]], w = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]];
    let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const ar = 0.5 * Math.hypot(...n); if (ar < 1e-6) continue;
    if (n[2] < 0) n = n.map(x => -x); n = n.map(x => x / (2 * ar));
    out.push({ p, n, ar, th: Math.atan2(n[1], n[0]), c: [(p[0][0] + p[1][0] + p[2][0]) / 3, (p[0][1] + p[1][1] + p[2][1]) / 3, (p[0][2] + p[1][2] + p[2][2]) / 3] });
  }
  return out;
}
function clusters(tris, cosn) { // triangles sharing a vertex with normals within the threshold
  const par = tris.map((_, i) => i), find = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; }, vk = new Map();
  tris.forEach((T, t) => { for (const q of T.p) { const k = Math.round(q[0] / 4) + ',' + Math.round(q[1] / 4) + ',' + Math.round(q[2] / 4); let l = vk.get(k); if (!l) vk.set(k, l = []);
    for (const o of l) { const d = tris[o].n[0] * T.n[0] + tris[o].n[1] * T.n[1] + tris[o].n[2] * T.n[2]; if (d > cosn) { const a = find(o), c = find(t); if (a !== c) par[a] = c; } } l.push(t); } });
  const g = new Map(); tris.forEach((T, t) => { const r = find(t); if (!g.has(r)) g.set(r, []); g.get(r).push(T); });
  return [...g.values()];
}
function solve3(M, r) { const a = M.map((row, i) => [...row, r[i]]); for (let c = 0; c < 3; c++) { let p = c; for (let i = c + 1; i < 3; i++) if (Math.abs(a[i][c]) > Math.abs(a[p][c])) p = i; [a[c], a[p]] = [a[p], a[c]]; if (Math.abs(a[c][c]) < 1e-9) return null; for (let i = 0; i < 3; i++) if (i !== c) { const f = a[i][c] / a[c][c]; for (let k = c; k < 4; k++) a[i][k] -= f * a[c][k]; } } return a.map((row, i) => row[3] / row[i]); }
function fitPiece(G) { // one straight face: least-squares plane z = z0 + ga a + gb b, with a along the face and b down the face (toward the rider)
  let ar = 0, mx = 0, my = 0, nx = 0, ny = 0, nz = 0; for (const T of G) { ar += T.ar; mx += T.c[0] * T.ar; my += T.c[1] * T.ar; nx += T.n[0] * T.ar; ny += T.n[1] * T.ar; nz += T.n[2] * T.ar; }
  mx /= ar; my /= ar; const hn = Math.hypot(nx, ny), fx = nx / hn, fy = ny / hn, tilt = Math.atan2(hn, nz);
  let ux = -fy, uy = fx;
  const V = []; for (const T of G) for (const q of T.p) V.push(q);
  let A = V.map(q => (q[0] - mx) * ux + (q[1] - my) * uy); const B = V.map(q => (q[0] - mx) * fx + (q[1] - my) * fy);
  const sb = [...B].sort((x, y) => x - y), b0 = sb[Math.floor(sb.length * 0.03)], b1 = sb[Math.floor(sb.length * 0.97)];
  const S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], R = [0, 0, 0];
  V.forEach((q, i) => { const r = [1, A[i], B[i]]; for (let x = 0; x < 3; x++) { R[x] += r[x] * q[2]; for (let y = 0; y < 3; y++) S[x][y] += r[x] * r[y]; } });
  const sol = solve3(S, R); if (!sol) return null; let [z0, ga, gb] = sol;
  if (ga > 0) { ux = -ux; uy = -uy; ga = -ga; A = A.map(a => -a); } // travel downhill along the ridge by default
  const a0 = Math.min(...A), a1 = Math.max(...A), L = a1 - a0, run = b1 - b0, H = run * Math.tan(tilt);
  const sx = mx + ux * a0 + fx * b0, sy = my + uy * a0 + fy * b0, ztop = z0 + ga * a0 + gb * b0;
  const h = hOf(ux, uy), side = fx * Math.cos(h) + fy * Math.sin(h) >= 0 ? 1 : -1;
  return { area: ar, sx, sy, ztop, h, L, W: run, H, tilt: deg(tilt), grade: -ga, side, ex: sx + ux * L, ey: sy + uy * L, ezt: ztop + ga * L };
}
function analyze(dir, id, o = {}) {
  const { j, P, A, idx } = load(dir, id), SEG = (o.seg || 6) * Math.PI / 180;
  const tris = triangles(P, A, idx, 45.6, 88.5), out = [];
  for (const G of clusters(tris, Math.cos((o.norm || 9) * Math.PI / 180))) {
    let ar = 0; for (const T of G) ar += T.ar; if (ar < (o.minArea || 120000)) continue;
    const th0 = G[0].th, rel = G.map(T => wrap(T.th - th0)), lo = Math.min(...rel), hi = Math.max(...rel), nb = Math.max(1, Math.ceil((hi - lo) / SEG)); // curved: bins by normal heading
    const bins = Array.from({ length: nb }, () => []); G.forEach((T, i) => bins[Math.min(nb - 1, Math.floor((rel[i] - lo) / SEG))].push(T));
    for (const b of bins) { if (!b.length) continue; const q = fitPiece(b); if (q && q.L > 300 && q.W > 80 && q.tilt > 44 && q.tilt < 80) { q.curve = nb > 1; out.push(q); } }
  }
  out.sort((a, b) => b.ztop - a.ztop); out.forEach((q, i) => q.i = i);
  return { pieces: out, zones: j.zones || {}, meta: j };
}
// a game piece from an imported face, scaled by k about the map origin; flip = ride it the other way
function toPiece(q, k, o = {}) {
  const flip = !!o.flip, h = flip ? q.h + Math.PI : q.h, side = flip ? -q.side : q.side, g = flip ? -q.grade : q.grade;
  const sx = flip ? q.ex : q.sx, sy = flip ? q.ey : q.sy, zt = flip ? q.ezt : q.ztop;
  const W = Math.max(o.minW || 0, q.W * k), hr = Math.min(o.maxHr || 2.0, q.H * k / W);
  return Object.assign({ at: [Math.round(sx * k), Math.round(zt * k - W * hr), Math.round(-sy * k), +deg(h).toFixed(1)], L: Math.round(q.L * k), W: Math.round(W), hr: +hr.toFixed(3), s0: +g.toFixed(4), s1: +g.toFixed(4), side, half: true }, o.extra || {});
}
module.exports = { analyze, toPiece, load, hOf, deg };
if (require.main === module) {
  const [dir, id] = [process.argv[2], process.argv[3]], arg = k => { const i = process.argv.indexOf('--' + k); return i < 0 ? null : process.argv[i + 1]; };
  const R = analyze(dir, id), z = R.zones;
  console.log(id, 'faces', R.pieces.length, 'tp', (z.tp || []).length, 'dst', (z.dst || []).length, 'push', (z.push || []).length);
  if (process.argv.includes('--list')) for (const q of R.pieces) console.log(String(q.i).padStart(3), q.side > 0 ? 'R' : 'L', 'h', deg(q.h).toFixed(0).padStart(5), 'L', Math.round(q.L).toString().padStart(5), 'W', Math.round(q.W).toString().padStart(4), 'tilt', q.tilt.toFixed(1), 'grade', q.grade.toFixed(3).padStart(6), q.curve ? 'c' : ' ', 'start', [q.sx, q.sy, q.ztop].map(Math.round).join(','), 'end', [q.ex, q.ey, q.ezt].map(Math.round).join(','));
  if (arg('json')) fs.writeFileSync(arg('json'), JSON.stringify(R));
}
