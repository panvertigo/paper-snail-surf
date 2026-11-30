// Reads a surf map mesh (the public viewer data of healeycodes.com/the-math-behind-counter-strike-surfing: <id>.json + <id>.bin, gzip) and prints its surf ramps:
// one row per connected surf cluster (45.6 to 88.5 deg tilt): rider-side, travel heading, start/end point, length, width, grade, face angle, turn.
// usage: node tools/import-surf.js <dir> <id> [--svg out.html] [--json out.json]   (data stays outside the repo: it is other people's maps)
// Source frame (x, y, z up) maps to the game as x = X, y = Z, z = -Y (a rotation, no mirror); heading h is the CCW angle from +Y, like the game's.
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const [dir, id] = [process.argv[2], process.argv[3]];
const arg = k => { const i = process.argv.indexOf('--' + k); return i < 0 ? null : process.argv[i + 1]; };
const j = JSON.parse(fs.readFileSync(path.join(dir, id + '.json'), 'utf8')), b = zlib.gunzipSync(fs.readFileSync(path.join(dir, id + '.bin')));
const nv = j.nverts, io = j.idxOffset, K = j.posScale;
const P = new Float64Array(nv * 3), A = new Float64Array(nv);
for (let i = 0; i < nv; i++) { for (let a = 0; a < 3; a++) P[i * 3 + a] = b.readInt16LE(i * 24 + a * 2) / K; A[i] = b[i * 24 + 20]; }
const idx = []; for (let i = 0; i < j.nidx; i++) idx.push(j.idx32 ? b.readUInt32LE(io + i * 4) : b.readUInt16LE(io + i * 2));
const tris = [];
for (let t = 0; t < idx.length; t += 3) {
  const v = [idx[t], idx[t + 1], idx[t + 2]], an = (A[v[0]] + A[v[1]] + A[v[2]]) / 3;
  if (!(an > 45.6 && an < 88.5)) continue;
  const p = v.map(q => [P[q * 3], P[q * 3 + 1], P[q * 3 + 2]]), u = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]], w = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]];
  let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const ar = 0.5 * Math.hypot(...n); if (ar < 1e-6) continue;
  if (n[2] < 0) n = n.map(x => -x); n = n.map(x => x / (2 * ar));
  tris.push({ v, p, n, ar, c: [(p[0][0] + p[1][0] + p[2][0]) / 3, (p[0][1] + p[1][1] + p[2][1]) / 3, (p[0][2] + p[1][2] + p[2][2]) / 3] });
}
// clusters: triangles that share a (4-unit rounded) vertex
const COSN = Math.cos(+(arg('norm') || 9) * Math.PI / 180);
const par = tris.map((_, i) => i), find = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; }, vk = new Map();
tris.forEach((T, t) => { for (const q of T.p) { const k = Math.round(q[0] / 4) + ',' + Math.round(q[1] / 4) + ',' + Math.round(q[2] / 4); let l = vk.get(k); if (!l) vk.set(k, l = []); for (const o of l) { const d = tris[o].n[0] * T.n[0] + tris[o].n[1] * T.n[1] + tris[o].n[2] * T.n[2]; if (d > COSN) { const a = find(o), c = find(t); if (a !== c) par[a] = c; } } l.push(t); } });
const groups = new Map(); tris.forEach((T, t) => { const r = find(t); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(T); });
const deg = r => r * 180 / Math.PI, hOf = (dx, dy) => Math.atan2(-dx, dy), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const ramps = [];
for (const G of groups.values()) {
  let ar = 0, mx = 0, my = 0, nx = 0, ny = 0, nz = 0; for (const T of G) { ar += T.ar; mx += T.c[0] * T.ar; my += T.c[1] * T.ar; nx += T.n[0] * T.ar; ny += T.n[1] * T.ar; nz += T.n[2] * T.ar; }
  mx /= ar; my /= ar; if (ar < 120000) continue;
  // principal horizontal axis
  let cxx = 0, cxy = 0, cyy = 0; for (const T of G) { const dx = T.c[0] - mx, dy = T.c[1] - my; cxx += dx * dx * T.ar; cxy += dx * dy * T.ar; cyy += dy * dy * T.ar; }
  const th = 0.5 * Math.atan2(2 * cxy, cxx - cyy); let ux = Math.cos(th), uy = Math.sin(th);
  const proj = T => (T.c[0] - mx) * ux + (T.c[1] - my) * uy;
  // travel direction: toward the lower end
  const ss = G.map(proj), smin = Math.min(...ss), smax = Math.max(...ss), mid = (smin + smax) / 2;
  let zl = 0, nl = 0, zh = 0, nh = 0; G.forEach((T, i) => { if (ss[i] < mid) { zl += T.c[2]; nl++; } else { zh += T.c[2]; nh++; } });
  if (zl / nl < zh / nh) { ux = -ux; uy = -uy; }
  const s = G.map(proj), s0 = Math.min(...s), s1 = Math.max(...s), len = s1 - s0; if (len < 700) continue;
  const nb = Math.max(3, Math.min(10, Math.round(len / 700))), bins = Array.from({ length: nb }, () => ({ ar: 0, x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, zmin: 1e9, zmax: -1e9, a0: 1e9, a1: -1e9 }));
  G.forEach((T, i) => { const k = Math.min(nb - 1, Math.floor((s[i] - s0) / len * nb)), B = bins[k]; B.ar += T.ar; B.x += T.c[0] * T.ar; B.y += T.c[1] * T.ar; B.z += T.c[2] * T.ar; B.nx += T.n[0] * T.ar; B.ny += T.n[1] * T.ar; B.nz += T.n[2] * T.ar; for (const q of T.p) { B.zmin = Math.min(B.zmin, q[2]); B.zmax = Math.max(B.zmax, q[2]); } });
  const pts = bins.filter(B => B.ar > 0).map(B => { const hn = Math.hypot(B.nx, B.ny) || 1; return { x: B.x / B.ar, y: B.y / B.ar, z: B.z / B.ar, hx: B.nx / hn, hy: B.ny / hn, tilt: deg(Math.acos(Math.min(1, B.nz / Math.hypot(B.nx, B.ny, B.nz)))), hgt: B.zmax - B.zmin }; });
  if (pts.length < 2) continue;
  // rider side: the horizontal face normal points to the rider. right of the travel direction = (cos h, sin h)
  const h0 = hOf(ux, uy), rx = Math.cos(h0), ry = Math.sin(h0), side = (pts.reduce((a, p) => a + p.hx * rx + p.hy * ry, 0)) >= 0 ? 1 : -1;
  // local heading per slice from its face normal (travel = normal rotated so the face is on the rider side)
  const hd = pts.map(p => hOf(-side * p.hy, side * p.hx));
  const seg = []; for (let i = 1; i < pts.length; i++) seg.push(Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  const arc = seg.reduce((a, c) => a + c, 0) + len / nb, turn = wrap(hd[hd.length - 1] - hd[0]);
    const tilt = pts.reduce((a, p) => a + p.tilt, 0) / pts.length, hgt = pts.reduce((a, p) => a + p.hgt, 0) / pts.length, run = hgt / Math.tan(tilt * Math.PI / 180);
  const first = pts[0], last = pts[pts.length - 1];
  ramps.push({ area: Math.round(ar), cx: Math.round(mx), cy: Math.round(my), side, h: hd[0], hEnd: hd[hd.length - 1], turn, len: Math.round(arc), W: Math.round(run), H: Math.round(hgt), tilt: +tilt.toFixed(1),
    drop: Math.round(first.z - last.z), start: [Math.round(first.x), Math.round(first.y), Math.round(first.z)], end: [Math.round(last.x), Math.round(last.y), Math.round(last.z)], zTop: Math.round(Math.max(...bins.map(B => B.zmax))), zBot: Math.round(Math.min(...bins.map(B => B.zmin))), pts });
}
for (let i = ramps.length - 1; i >= 0; i--) { const r = ramps[i]; if (r.tilt < 46 || r.tilt > 72 || r.W < 150 || r.W > 1800 || r.len < 800) ramps.splice(i, 1); }
ramps.sort((a, c) => c.area - a.area); ramps.forEach((r, i) => r.i = i);
const z = j.zones || {};
console.log(id, 'ramps', ramps.length, 'tp', (z.tp || []).length, 'dst', (z.dst || []).length, 'push', (z.push || []).length);
if (process.argv.includes('--list')) for (const r of ramps) console.log(String(r.i).padStart(3), 'side', r.side > 0 ? 'R' : 'L', 'h', deg(r.h).toFixed(0).padStart(5), 'turn', deg(r.turn).toFixed(0).padStart(4), 'len', String(r.len).padStart(5), 'W', String(r.W).padStart(4), 'tilt', r.tilt, 'drop', String(r.drop).padStart(5), 'start', r.start.join(','), 'end', r.end.join(','));
if (arg('json')) fs.writeFileSync(arg('json'), JSON.stringify({ id, ramps: ramps.map(r => { const { pts, ...o } = r; return o; }), tp: z.tp, dst: z.dst, push: z.push, zone: z.zone, size: j.size, center: j.center }));
module.exports = { ramps, zones: z };
