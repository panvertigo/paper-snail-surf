// Scenery that moves with the run, and the set-piece visuals (window frames, landing lights). Loaded before the game script; everything here is
// called from buildScene() / frame() and uses the game's globals (scene, camera, ramps, stageMeta, addObj ...). Cosmetic only: never touches the sim.
// Rules (CLAUDE.md): no stacks of faint translucent layers (phones speckle), no canvas-gradient sprites, nothing evenly spaced.
function isWorld(name) { return !!WORLDS[name]; }
const WORLDS = {};
let world = null;
function clearWorld() { world = null; }
function buildWorld(name) { world = WORLDS[name](); }
function updateWorld(dt, now) { if (world && world.update) world.update(dt, now); }

// ---------- window frames (solid: they are walls in the sim). One look everywhere, flat bright with an ink outline, so nothing solid is ever mistaken for scenery ----------
function buildWalls() {
  const frameCol = new THREE.Color(stageMeta.frameColor ?? 0xfff27a), wallCol = new THREE.Color(0x7a6aa8);
  const box = new THREE.BoxGeometry(1, 1, 1), im = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), walls.length);
  const edge = new THREE.EdgesGeometry(box).attributes.position, lines = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  walls.forEach((b, i) => { q.setFromAxisAngle(up, b.r || 0); m.compose(p.set(b.x, b.y, b.z), q, s.set(2 * b.hx, 2 * b.hy, 2 * b.hz)); im.setMatrixAt(i, m); im.setColorAt(i, b.col !== undefined ? new THREE.Color(b.col) : b.frame ? frameCol : wallCol); for (let k = 0; k < edge.count; k++) { p.fromBufferAttribute(edge, k).applyMatrix4(m); lines.push(p.x, p.y, p.z); } });
  im.frustumCulled = false; addObj(im);
  const ink = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)), new THREE.LineBasicMaterial({ color: 0x1b1740, fog: false })); ink.frustumCulled = false; addObj(ink);
}
// ---------- round gates (solid: discs in the sim, maybe with a hole, maybe swinging). Opal: an opaque mother-of-pearl whose colours roll with the view angle and slowly over time, with an ink rim.
// Nothing in the scenery uses this look, so a solid thing always reads as solid. Swinging gates follow the sim clock (simTick), so what you see is what you hit.
let gateObjs = [], gateMat = null;
function buildGates() {
  gateObjs = [];
  gateMat = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 } }, fog: false,
    vertexShader: 'varying vec3 vW; varying vec3 vN; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform float time; varying vec3 vW; varying vec3 vN; void main() { vec3 V = normalize(cameraPosition - vW); float f = 1.0 - abs(dot(normalize(vN), V));' +
      ' float t = dot(vW, vec3(0.00031, 0.00043, 0.00023)) + 0.09 * sin(dot(vW, vec3(0.0021, 0.0013, 0.0017)) + time * 0.7) + f * 0.6 + time * 0.04;' +
      ' vec3 c = 0.76 + 0.22 * cos(6.2832 * (t + vec3(0.0, 0.31, 0.62)));' + /* pearl: cyan, rose, violet, gold, never one flat hue */
      ' c = mix(c, vec3(1.0, 0.97, 1.0), 0.18 * pow(1.0 - f, 4.0)) * (0.82 + 0.18 * (1.0 - f));' +
      ' gl_FragColor = vec4(c, 1.0); }' });
  const lineMat = new THREE.LineBasicMaterial({ color: 0x1b1740, fog: false }), m = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3();
  for (const b of gates) {
    const sh = new THREE.Shape(); sh.absarc(0, 0, b.R, 0, Math.PI * 2, false);
    if (b.r) { const h = new THREE.Path(); h.absarc(b.hu, b.hv, b.r, 0, Math.PI * 2, true); sh.holes.push(h); }
    const geo = new THREE.ExtrudeGeometry(sh, { depth: b.T, bevelEnabled: false, curveSegments: b.R > 1500 ? 56 : 40 }); geo.translate(0, 0, -b.T / 2);
    const mesh = new THREE.Mesh(geo, gateMat); mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), lineMat));
    X.set(b.rx, 0, b.rz); Z.set(-b.dx, 0, -b.dz); m.makeBasis(X, Y, Z); mesh.quaternion.setFromRotationMatrix(m); mesh.position.set(b.x, b.y, b.z);
    mesh.frustumCulled = false; addObj(mesh); gateObjs.push({ mesh, b });
  }
}
function updateGates() {
  if (!gateObjs.length) return;
  gateMat.uniforms.time.value = performance.now() / 1000;
  const t = (simTick + (typeof acc === 'number' ? acc / P.dt : 0)) * P.dt; // the sim clock, between ticks
  for (const { mesh, b } of gateObjs) { if (!b.ma) continue; const o = b.ma * Math.sin(b.mw * t + b.mph); mesh.position.set(b.x + (b.my ? 0 : o * b.rx), b.y + (b.my ? o : 0), b.z + (b.my ? 0 : o * b.rz)); }
}
// ---------- landing lights (stage meta `guide`: a colour): lamps along the base of the face you are meant to ride, packed where you touch down, sparse and uneven after that ----------
function buildGuide() {
  const pos = []; let sd = 8123; const rn = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
  ramps.forEach((r, i) => {
    if (r.tube || i === 0) return;
    const land = Math.min(r.L * 0.35, 5200);
    for (let u = 60; u < r.L; u += u < land ? 260 + rn() * 340 : 1100 + rn() * rn() * 4200) {
      const c = ridgeAt(r, u), rt = rightOf(r.h0 + r.k * u), v = r.side * (r.W + 25);
      pos.push(c[0] + rt[0] * v, r.oy + zOf(r, u) + 20, c[1] + rt[2] * v);
    }
    const c = ridgeAt(r, 40), rt = rightOf(r.h0); // a short bright lip on the riding face where the piece begins
    for (let k = 1; k <= 4; k++) { const v = r.side * r.W * (k / 4.6); pos.push(c[0] + rt[0] * v, r.oy + zOf(r, 40) + r.H * (1 - Math.abs(v) / r.W) + 26, c[1] + rt[2] * v); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 170, map: glowTexA(), color: stageMeta.guide, transparent: true, opacity: 0.95, depthWrite: false, sizeAttenuation: true, fog: true }));
  pts.frustumCulled = false; pts.renderOrder = 2; addObj(pts);
}

// ---------- shared tools for the transforming worlds ----------
// Placement is seeded (same world every load) and deliberately uneven: clusters, gaps, mixed sizes.
function seeded(seed) { let s = seed >>> 0; const f = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; f.in = (a, b) => a + f() * (b - a); f.pick = a => a[(f() * a.length) | 0]; return f; }
// Points along the whole route (ramps and the flights between them), with a quick test for "is this spot in the way?".
function courseLine(step = 700) {
  const pts = [], grid = new Map(), C = 4000, key = (x, z) => Math.floor(x / C) + ',' + Math.floor(z / C);
  const add = q => { pts.push(q); const k = key(q.x, q.z); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(q); };
  ramps.forEach((r, i) => {
    if (r.tube) { const T = r.tube; for (let t = 0; t <= T.sweep; t += 0.25) { const a = T.th0 + t, c = Math.cos(a), s = Math.sin(a), q = T.shift(t); add({ i, x: T.ox + T.R * (c * T.e1[0] + s * T.e2[0]) + T.ax[0] * q, y: T.oy + T.R * (c * T.e1[1] + s * T.e2[1]) + T.ax[1] * q, z: T.oz + T.R * (c * T.e1[2] + s * T.e2[2]) + T.ax[2] * q, h: r.h0, W: r.W }); } return; }
    for (let u = 0; ; u += step) { const v = Math.min(u, r.L), c = ridgeAt(r, v); add({ i, x: c[0], y: r.oy + zOf(r, v), z: c[1], h: r.h0 + r.k * v, W: r.W }); if (v >= r.L) break; }
    const n = ramps[i + 1]; if (!n) return; const d = Math.hypot(n.sx - r.ex, n.sz - r.ez);
    for (let u = step; u < d; u += step) { const f = u / d; add({ i, x: r.ex + (n.sx - r.ex) * f, y: r.ey + (n.oy - r.ey) * f + Math.sin(f * Math.PI) * 0.12 * d, z: r.ez + (n.sz - r.ez) * f, h: r.h1, W: r.W }); }
  });
  // clear(x, y, z, side, below, above): true if no part of the route is within `side` horizontally at a height inside (y - above, y + below)
  const clear = (x, y, z, side, below = 2200, above = 2600) => { const n = Math.ceil(side / C); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const l = grid.get((Math.floor(x / C) + i) + ',' + (Math.floor(z / C) + j)); if (l) for (const q of l) { const dx = q.x - x, dz = q.z - z; if (dx * dx + dz * dz < side * side && q.y - y < below && y - q.y < above) return false; } } return true; };
  return { pts, clear, at: f => pts[Math.max(0, Math.min(pts.length - 1, (f * (pts.length - 1)) | 0))], beside: (q, s) => { const rt = rightOf(q.h); return [q.x + rt[0] * s, q.z + rt[2] * s]; } };
}
// Many copies of one shape, animated entirely in the vertex shader. items: [{ p: [x, y, z], a: [4 numbers], c: colour }].
// body: GLSL that may move `v` (the local vertex), set `w` (its world anchor), tint `vc` and set `al` (alpha).
function swarm(geo, items, body, opt = {}) {
  const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; g.setAttribute('position', geo.attributes.position); if (geo.attributes.color) g.setAttribute('color', geo.attributes.color);
  const P = new Float32Array(items.length * 3), A = new Float32Array(items.length * 4), C = new Float32Array(items.length * 3), c = new THREE.Color();
  items.forEach((it, i) => { P.set(it.p, i * 3); A.set(it.a, i * 4); c.set(it.c); C.set([c.r, c.g, c.b], i * 3); });
  g.setAttribute('aPos', new THREE.InstancedBufferAttribute(P, 3)); g.setAttribute('aArg', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('aCol', new THREE.InstancedBufferAttribute(C, 3)); g.instanceCount = items.length;
  const U = Object.assign({ t: { value: 0 }, prog: { value: 0 }, fogC: { value: new THREE.Color() }, fogN: { value: 6000 }, fogF: { value: 70000 } }, opt.uniforms || {});
  const extra = Object.keys(opt.uniforms || {}).map(k => 'uniform float ' + k + '; ').join('');
  const m = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, transparent: !!opt.transparent, depthWrite: !opt.transparent,
    vertexShader: 'attribute vec3 aPos; attribute vec4 aArg; attribute vec3 aCol; ' + (geo.attributes.color ? 'attribute vec3 color; ' : '') + extra + 'uniform float t; uniform float prog; uniform float fogN; uniform float fogF; varying vec3 vC; varying float vF; varying float vA;\n' +
      'void main(){ vec3 v = position; vec3 w = aPos; vec3 vc = aCol; float al = 1.0;\n' + (geo.attributes.color ? 'vc *= color;\n' : '') + body + '\n vec4 mv = viewMatrix * vec4(w + v, 1.0); vC = vc; vA = al; vF = smoothstep(fogN, fogF * ' + (opt.fogReach || 1).toFixed(2) + ', -mv.z); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 fogC; varying vec3 vC; varying float vF; varying float vA; void main(){ if (vA < 0.02) discard; gl_FragColor = vec4(mix(vC, fogC, vF), vA); }' });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; if (opt.order !== undefined) mesh.renderOrder = opt.order; addObj(mesh); return U;
}
// a shape with baked shading: a brightness per vertex from a function of its position
function shaded(geo, f) { const p = geo.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = f(p.getX(i), p.getY(i), p.getZ(i)); c.set([k, k, k], i * 3); } geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo; }
function feed(list, dt) { for (const U of list) { U.t.value += dt; U.prog.value = dayP; U.fogC.value.copy(scene.fog.color); U.fogN.value = scene.fog.near; U.fogF.value = scene.fog.far; } }
const editing = () => /^#edit/.test(location.hash);
function glowSprite(color, size, opacity) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexA(), color, transparent: true, opacity, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); s.scale.set(size, size, 1); return addObj(s); }
function discSprite(color, size) { const N = 128, d = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const r = Math.hypot((x + 0.5) / N * 2 - 1, (y + 0.5) / N * 2 - 1), o = (y * N + x) * 4; d[o] = d[o + 1] = d[o + 2] = 255; d[o + 3] = r < 0.94 ? 255 : r > 1 ? 0 : Math.round(255 * (1 - r) / 0.06); }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color, transparent: true, depthWrite: false, fog: false })); s.scale.set(size, size, 1); return addObj(s); }

// ================= UNDERTOW: a sunlit cloud shelf, a whirlpool you dive into, then kelp, jellyfish, coral arches and the Pearl =================
WORLDS.undertow = function () {
  const rn = seeded(7411), L = courseLine(), thin = LITE ? 0.5 : 1, uni = [];
  // the piece flagged `surface` is the dive landing: the sea lies between the lip before it and that piece
  const si = Math.max(1, (stageMeta.pieces || []).findIndex(p => p.surface)), a = ramps[si - 1], b = ramps[si];
  const seaY = a.ey * 0.4 + (b.oy + b.H) * 0.6, eye = new THREE.Vector2((a.ex + b.sx) / 2 + (b.ex - b.sx) * 0.12, (a.ez + b.sz) / 2 + (b.ez - b.sz) * 0.12);
  const above = L.pts.filter(q => q.i < si), below = L.pts.filter(q => q.i >= si), floorY = Math.min(...below.map(q => q.y)) - 9000;
  // the sea: one sheet. From above it is water with an open eye (a whirlpool) where you go in, so the landing ramp is always visible; from below it is a rippling bright ceiling.
  const seaU = { t: { value: 0 }, eye: { value: eye }, under: { value: 0 }, sky: { value: new THREE.Color() }, deep: { value: new THREE.Color() } };
  const sea = new THREE.Mesh(new THREE.CircleGeometry(88000, 72), new THREE.ShaderMaterial({ uniforms: seaU, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 w; void main(){ vec4 q = modelMatrix * vec4(position, 1.0); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }',
    fragmentShader: 'uniform float t; uniform vec2 eye; uniform float under; uniform vec3 sky; uniform vec3 deep; varying vec3 w;\n' +
      'float ln(vec2 p){ float a = sin(p.x * 1.0 + sin(p.y * 0.7 + t * 0.6) * 1.9) + sin(p.y * 1.3 - t * 0.5 + sin(p.x * 0.9) * 1.6) + sin((p.x + p.y) * 0.6 + t * 0.35); return smoothstep(1.55, 2.5, a); }\n' +
      'void main(){ float d = length(w.xz - cameraPosition.xz); float far = smoothstep(30000.0, 86000.0, d);\n' +
      ' vec2 e = w.xz - eye; float r = length(e), an = atan(e.y, e.x);\n' +
      ' float sw = smoothstep(0.55, 1.0, sin(an * 5.0 + r * 0.0011 - t * 2.4)) * (1.0 - smoothstep(9000.0, 21000.0, r)) * smoothstep(5200.0, 7600.0, r);\n' +
      ' float rim = 1.0 - smoothstep(0.0, 700.0, abs(r - 6400.0 - 500.0 * sin(an * 3.0 + t) - 260.0 * sin(an * 7.0 - t * 1.7)));\n' +
      ' float hole = smoothstep(5600.0, 6700.0, r);\n' +
      ' float c = ln(w.xz * 0.00105) * 0.8 + ln(w.zx * 0.0027 + 3.0) * 0.45 * (1.0 - smoothstep(6000.0, 20000.0, d));\n' +
      ' vec3 top = mix(vec3(0.09, 0.42, 0.58), sky, far * 0.9) + vec3(0.9, 0.95, 0.85) * (c * 0.3 + sw * 0.6 + rim * 0.85) * (1.0 - far);\n' +
      ' vec3 bot = mix(vec3(0.28, 0.78, 0.76), deep, smoothstep(5000.0, 40000.0, d)) + vec3(0.75, 1.0, 0.92) * (c * 0.45 + rim * 0.4) * (1.0 - smoothstep(8000.0, 36000.0, d));\n' +
      ' vec3 col = mix(top, bot, under); float al = mix(0.9 * hole + rim * 0.8, 0.82 - 0.5 * far, under);\n' +
      ' gl_FragColor = vec4(col, clamp(al, 0.0, 1.0)); }' }));
  sea.rotation.x = -Math.PI / 2; sea.position.y = seaY; sea.frustumCulled = false; sea.renderOrder = -5; addObj(sea);
  // under the eye there is deep water, not sky: a dark bowl hanging from sea level, seen only from above
  const abyss = new THREE.Mesh(new THREE.SphereGeometry(80000, 32, 12, 0, 6.2832, Math.PI / 2, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0a3450, side: THREE.BackSide, fog: false })); abyss.frustumCulled = false; addObj(abyss);
  const sun = discSprite(0xfff0c8, 7000), sunDir = new THREE.Vector3(-Math.sin(ramps[0].h0 + 0.7), 0.16, -Math.cos(ramps[0].h0 + 0.7)).normalize();
  { // clouds: lumpy opaque puffs, heaped beside and under the first third
    const geo = shaded(new THREE.IcosahedronGeometry(1, LITE ? 1 : 2), (x, y) => 0.8 + 0.2 * Math.max(0, y + 0.35)), items = [];
    for (let k = 0; k < 130 * thin && above.length; k++) { const q = rn.pick(above), s = (rn() < 0.5 ? -1 : 1) * rn.in(3600, 30000), c = L.beside(q, s), big = rn.in(700, 2600) * (rn() < 0.12 ? 2.2 : 1), cy = Math.max(seaY + big, q.y + rn.in(-5200, 2600));
      if (!L.clear(c[0], cy, c[1], big * 2.6 + 1400, big + 1600, big + 1800)) continue; const col = rn.pick([0xfff3e4, 0xffe2d0, 0xf3ecff]);
      for (let j = 0, n = 3 + (rn() * 6 | 0); j < n; j++) items.push({ p: [c[0] + rn.in(-1.4, 1.4) * big, cy + rn.in(-0.15, 0.35) * big, c[1] + rn.in(-1.4, 1.4) * big], a: [big * rn.in(0.45, 1), rn.in(0.45, 0.72), rn.in(0, 6.28), rn.in(20, 90)], c: col }); }
    uni.push(swarm(geo, items, 'v *= vec3(aArg.x, aArg.x * aArg.y, aArg.x); w.x += sin(t * 0.07 + aArg.z) * aArg.w;'));
  }
  { // sea stacks standing out of the water: they sweep past and give the height away
    const geo = shaded(new THREE.CylinderGeometry(0.28, 1, 1, 7, 1), (x, y) => 0.55 + 0.45 * (y + 0.5)), items = [];
    for (let k = 0; k < 110 && above.length; k++) { const q = rn.pick(above), s = (rn() < 0.62 ? -1 : 1) * rn.in(4200, 22000), c = L.beside(q, s), hgt = Math.max(900, (q.y - seaY) * rn.in(0.15, 0.8)), wide = rn.in(300, 1100);
      if (!L.clear(c[0], seaY + hgt / 2, c[1], wide + 2400, hgt / 2 + 1600, hgt / 2 + 1600)) continue; items.push({ p: [c[0], seaY + hgt / 2, c[1]], a: [wide, hgt, 0, 0], c: rn.pick([0x7a5c8c, 0x5c6c96, 0x9a6c78]) }); }
    uni.push(swarm(geo, items, 'v *= vec3(aArg.x, aArg.y, aArg.x);'));
  }
  { // kelp forest: long ribbons rooted far below, swaying, in thickets
    const seg = 10, pg = new THREE.PlaneGeometry(1, 1, 1, seg), p = pg.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 0.5; p.setXYZ(i, p.getX(i) * (1 - y * 0.82) * (1 + 0.35 * Math.sin(y * 23)), y, 0); }
    const geo = shaded(pg, (x, y) => 0.35 + 0.75 * y), items = [];
    let q = null, side = 1, left = 0;
    for (let k = 0; k < 1700 * thin; k++) { if (left <= 0) { q = rn.pick(below); side = rn() < 0.5 ? -1 : 1; left = 2 + (rn() * rn() * 26 | 0); } left--; const c = L.beside(q, side * rn.in(1500, 9000)), x = c[0] + rn.in(-1200, 1200), z = c[1] + rn.in(-1200, 1200), top = Math.min(seaY - rn.in(500, 2400), q.y + rn.in(-2600, 5200)); /* kelp never breaks the surface */
      if (!L.clear(x, (top + floorY) / 2, z, 1150, (top - floorY) / 2 + 700, (top - floorY) / 2 + 700)) continue; items.push({ p: [x, floorY, z], a: [rn.in(150, 620), top - floorY, rn.in(0, 6.28), rn.in(0, 6.28)], c: rn.pick([0x2f9a78, 0x1f7a72, 0x59a866, 0x246a86, 0x8a9a4a]) }); }
    uni.push(swarm(geo, items, 'float h = v.y; float ca = cos(aArg.w), sa = sin(aArg.w); float wx = v.x * aArg.x; v = vec3(wx * ca, h * aArg.y, wx * sa); v.x += sin(t * 0.7 + aArg.z + h * 5.0) * 520.0 * h * h; v.z += cos(t * 0.52 + aArg.z * 1.7 + h * 3.5) * 430.0 * h * h;'));
  }
  { // coral arches over the route: dark, uneven, rolled at their own angles
    const geo = shaded(new THREE.TorusGeometry(1, 0.075, 5, 40, Math.PI * 1.35), (x, y) => 0.7 + 0.3 * y), items = [];
    for (let i = si + 1; i < ramps.length; i++) { const r = ramps[i]; if (r.tube) continue; for (let u = rn.in(1500, 9000); u < r.L; u += rn() < 0.3 ? rn.in(1800, 3800) : rn.in(8000, 21000)) { const c = ridgeAt(r, u), rad = rn.in(2600, 5200); items.push({ p: [c[0], r.oy + zOf(r, u) + rn.in(-200, 900), c[1]], a: [rad, r.h0 + r.k * u, rn.in(-1.25, 0.55), rn.in(0.6, 1.5)], c: rn.pick([0x5a2a6e, 0x7a3a7a, 0xa8486a, 0x2a3a7a, 0xd0605a]) }); } }
    uni.push(swarm(geo, items, 'v *= vec3(aArg.x, aArg.x, aArg.x * aArg.w); float cr = cos(aArg.z), sr = sin(aArg.z); v.xy = vec2(v.x * cr - v.y * sr, v.x * sr + v.y * cr); float ch = cos(aArg.y), sh = sin(aArg.y); v = vec3(v.x * ch + v.z * sh, v.y, -v.x * sh + v.z * ch);'));
  }
  { // jellyfish: pulsing bells that rise out of the dark as you go deeper
    const bg = shaded(new THREE.SphereGeometry(1, 11, 5, 0, 6.2832, 0, Math.PI * 0.56), (x, y) => 0.62 + 0.55 * Math.max(0, y)), tp = [];
    for (let k = 0; k < 11; k++) { const an = k * 0.571 + 0.3 * Math.sin(k * 4.1), rr = 0.35 + 0.55 * ((k * 0.37) % 1), x = Math.cos(an) * rr, z = Math.sin(an) * rr, len = 1.5 + 2.4 * ((k * 0.73) % 1), wd = 0.045; for (let j = 0; j < 8; j++) { const y0 = -j / 8 * len, y1 = -(j + 1) / 8 * len; tp.push(x - wd, y0, z, x + wd, y0, z, x + wd, y1, z, x - wd, y0, z, x + wd, y1, z, x - wd, y1, z); } }
    const tg = shaded(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(tp, 3)), (x, y) => 1.1 + y * 0.12), items = [], deep = below.slice((below.length * 0.16) | 0);
    for (let k = 0; k < 190 * thin; k++) { const q = rn.pick(deep), s = (rn() < 0.55 ? 1 : -1) * rn.in(1900, 14000), c = L.beside(q, s), y = q.y + rn.in(-3500, 4200), size = rn.in(130, 520) * (rn() < 0.07 ? 3.4 : 1);
      if (!L.clear(c[0], y, c[1], size * 2 + 1000, size + 2600, size * 4 + 1200)) continue; items.push({ p: [c[0], y, c[1]], a: [size, rn.in(0, 6.28), rn.in(0.9, 2.2), (q.i - si) / Math.max(1, ramps.length - si)], c: rn.pick([0xff9ec4, 0xc79cff, 0x8ce8e0, 0xffc2a0, 0xf6e6ff]) }); }
    const move = 'float beat = sin(t * aArg.z + aArg.y); float rise = clamp((prog - (0.3 + 0.62 * aArg.w) + 0.22) * 6.0, 0.0, 1.0); w.y += -7000.0 * (1.0 - rise * rise * (3.0 - 2.0 * rise)) + sin(t * 0.21 + aArg.y) * 380.0; ';
    uni.push(swarm(bg, items, move + 'v *= aArg.x * vec3(1.0 + 0.13 * beat, 0.82 - 0.16 * beat, 1.0 + 0.13 * beat);'));
    uni.push(swarm(tg, items, move + 'float d = -v.y; v.x += sin(t * aArg.z - d * 2.4 + aArg.y) * 0.16 * d; v.z += cos(t * aArg.z * 0.8 - d * 2.0 + aArg.y) * 0.13 * d; v *= aArg.x;'));
  }
  { // fish schools wheeling in loose clouds
    const fg = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -1, 0, 0.32, 0.35, 0, -0.32, 0.35, 0, 0, 0.3, 0, 0.3, 0.85, 0, -0.3, 0.85], 3)), items = [];
    for (let k = 0; k < 34; k++) { const q = rn.pick(below), c = L.beside(q, (rn() < 0.5 ? 1 : -1) * rn.in(2600, 9000)), y = q.y + rn.in(-1500, 3000), R = rn.in(600, 1700), sp = rn.in(0.25, 0.7) * (rn() < 0.5 ? -1 : 1), col = rn.pick([0xbff0ff, 0xffd8a0, 0xd0c0ff]);
      if (!L.clear(c[0], y, c[1], R + 1200, 2000, 2000)) continue; for (let j = 0, n = (14 + rn() * 40) * thin | 0; j < n; j++) items.push({ p: [c[0], y + rn.in(-420, 420), c[1]], a: [R * rn.in(0.35, 1.25), rn.in(0, 6.28) * (rn() < 0.75 ? 0.28 : 1), sp, rn.in(45, 120)], c: col }); }
    uni.push(swarm(fg, items, 'float an = aArg.y + t * aArg.z; v *= aArg.w; float s = sign(aArg.z), ca = cos(an), sa = sin(an); v = vec3(v.z * s * -sa + v.x * ca, v.y + sin(t * 2.0 + aArg.y * 9.0) * 14.0, v.z * s * ca + v.x * sa); w += vec3(ca * aArg.x, 0.0, sa * aArg.x);'));
  }
  { // a single huge whale, crossing slowly under the trench
    const body = new THREE.SphereGeometry(1, 20, 12), pos = body.attributes.position; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), k = z > 0 ? 1 - 0.82 * z * z : 1; pos.setXYZ(i, x * k, y * k * (y > 0 ? 1 : 0.72), z); }
    const fl = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.9, 0.95, 0.05, 1.32, 0.12, 0, 1.12, 0, 0, 0.9, -0.8, 0.05, 1.36, -0.12, 0, 1.12, 0.8, -0.25, -0.3, 1.9, -0.55, 0.2, 0.8, -0.2, 0.1, -0.8, -0.25, -0.3, -1.9, -0.55, 0.2, -0.8, -0.2, 0.1], 3));
    const q = L.at(0.74), c = L.beside(q, -19000), item = [{ p: [c[0], q.y - 5200, c[1]], a: [q.h, 0, 0, 0], c: 0x16204e }];
    const move = 'v.y += sin(t * 0.55 - position.z * 2.2) * 0.34 * position.z * position.z; v *= vec3(1500.0, 1250.0, 6200.0); float ch = cos(aArg.x + 0.5), sh = sin(aArg.x + 0.5); v = vec3(v.x * ch + v.z * sh, v.y, -v.x * sh + v.z * ch); w += vec3(-sh, 0.04, -ch) * (clamp((prog - 0.55) / 0.45, 0.0, 1.0) * 34000.0 - 12000.0);';
    uni.push(swarm(body, item, move, { fogReach: 1.5 })); uni.push(swarm(fl, item, move, { fogReach: 1.5 }));
  }
  // marine snow around you: a box of motes that wraps with the camera, the strongest speed cue down here
  const motes = []; for (let k = 0, n = 900 * thin | 0; k < n; k++) motes.push({ p: [rn.in(0, 9000), rn.in(0, 6000), rn.in(0, 9000)], a: [rn.in(5, 16), 0, 0, 0], c: 0xd8fff4 });
  const snowU = swarm(new THREE.OctahedronGeometry(1, 0), motes, 'vec3 box = vec3(9000.0, 6000.0, 9000.0); w = cameraPosition + mod(aPos - cameraPosition + vec3(0.0, t * 55.0, 0.0), box) - box * 0.5 + vec3(0.0, -700.0, 0.0); v *= aArg.x; al = under * 0.85;', { uniforms: { under: { value: 0 } }, transparent: true }); uni.push(snowU);
  const pearlAt = new THREE.Vector3(fin.x + fin.dir[0] * (fin.u1 + 15000), fin.y + 5200, fin.z + fin.dir[2] * (fin.u1 + 15000));
  const pearl = new THREE.Mesh(new THREE.SphereGeometry(4200, 40, 28), new THREE.ShaderMaterial({ uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec3 n, v; void main(){ n = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); v = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float t; varying vec3 n, v; void main(){ float f = 1.0 - abs(dot(normalize(n), normalize(v))); vec3 c = mix(vec3(1.0, 0.93, 0.86), vec3(0.72, 0.62, 1.0) + 0.25 * vec3(sin(f * 9.0 + t * 0.6), sin(f * 9.0 + t * 0.6 + 2.1), 0.0), smoothstep(0.1, 0.95, f)); gl_FragColor = vec4(c, 1.0); }' }));
  pearl.position.copy(pearlAt); addObj(pearl);
  const halo = glowSprite(0xffd8ee, 26000, 0.6); halo.position.copy(pearlAt);
  let under = 0;
  return { update(dt) {
    feed(uni, dt); seaU.t.value += dt; const u = camera.position.y < seaY ? 1 : 0; under += (u - under) * Math.min(1, dt * 9);
    if (!editing()) { // crossing the surface flips the light at once: sky above, water below
      const edge = (si - 0.35) / Math.max(1, ramps.length - 1); if (u && dayP < edge + 0.012) dayP = edge + 0.012; if (!u && dayP > edge - 0.008) dayP = edge - 0.008;
      scene.fog.near = 6000 - 4200 * under; scene.fog.far = 70000 - 25000 * under; }
    seaU.under.value = under; seaU.sky.value.copy(dayNow.bot); seaU.deep.value.copy(dayNow.mid); sea.position.x = camera.position.x; sea.position.z = camera.position.z; sea.visible = !editing();
    sun.position.copy(camera.position).addScaledVector(sunDir, 70000); sun.visible = under < 0.5; abyss.visible = under < 0.5; abyss.position.set(camera.position.x, seaY - 30, camera.position.z);
    snowU.under.value = under; const pk = Math.max(0, Math.min(1, (dayP - 0.55) / 0.4)); pearl.visible = halo.visible = dayP > 0.5; halo.material.opacity = 0.25 + 0.45 * pk; pearl.material.uniforms.t.value += dt;
  } };
};

// ================= LANTERN RISE: a paper town at dusk; the lanterns lift off as you ride until the sky is full of them, then the dawn =================
WORLDS.lanterns = function () {
  const rn = seeded(20261), L = courseLine(), thin = LITE ? 0.5 : 1, uni = [];
  const floorAt = q => q.y - 7200;
  { // the lanterns: released in uneven waves tied to how far you are; each rises from far below to its own height around the route and keeps drifting
    const prof = [[0.01, -1], [0.66, -0.86], [1, -0.12], [0.86, 0.66], [0.5, 1]], lg = shaded(new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1] * 1.25)), 6), (x, y) => 1.12 - 0.34 * (y + 1.25) / 2.5);
    const cap = shaded(new THREE.CylinderGeometry(0.56, 0.56, 0.2, 6, 1).translate(0, 1.3, 0), () => 1), items = [], caps = [];
    const COL = [0xffb35c, 0xff8a52, 0xffd27a, 0xff6a5a, 0xffc890, 0xff9ac0];
    let q = null, side = 1, left = 0, wave = 0;
    for (let k = 0; k < 3800 * thin; k++) {
      if (left <= 0) { const f = Math.pow(rn(), 0.72); q = L.at(f); side = rn() < 0.5 ? -1 : 1; left = 1 + (rn() * rn() * 34 | 0); wave = Math.max(0, f - rn.in(0.03, 0.2)); if (rn() < 0.1) wave = rn.in(0.45, 0.8); }
      left--; const near = rn() < 0.42, s = side * (near ? rn.in(900, 3000) : rn.in(3000, 17000)), c = L.beside(q, s), x = c[0] + rn.in(-1300, 1300), z = c[1] + rn.in(-1300, 1300), y = q.y + (near ? rn.in(-1500, 2400) : rn.in(-3200, 7000)), size = rn.in(75, 200) * (rn() < 0.05 ? 3.6 : 1);
      if (!L.clear(x, y, z, size * 1.6 + 640, size + 1100, size + 1700)) continue;
      const it = { p: [x, y, z], a: [size, wave, Math.max(2600, y - floorAt(q)), rn.in(0, 6.28)], c: rn.pick(COL) }; items.push(it); caps.push({ p: it.p, a: it.a, c: 0x6a1f2a });
    }
    // the great release: a high, wide drift of lanterns that fills the sky in the second half
    for (let k = 0; k < 1500 * thin; k++) { const f = rn.in(0.42, 1), p = L.at(Math.min(1, f + rn.in(0, 0.18))), an = rn() * 6.2832, d = rn.in(7000, 34000), x = p.x + Math.cos(an) * d, z = p.z + Math.sin(an) * d, y = p.y + rn.in(1200, 15000) * (0.35 + 0.65 * rn()), size = rn.in(130, 290);
      if (!L.clear(x, y, z, 2600, 2600, 3400)) continue; const it = { p: [x, y, z], a: [size, f - rn.in(0.04, 0.12), y - floorAt(p), rn.in(0, 6.28)], c: rn.pick(COL) }; items.push(it); caps.push({ p: it.p, a: it.a, c: 0x6a1f2a }); }
    const move = 'float k = clamp((prog - aArg.y) / 0.11 + 0.02, 0.0, 1.0); float e = 1.0 - (1.0 - k) * (1.0 - k); al = step(aArg.y - 0.003, prog); v.x += sin(t * 0.9 + aArg.w) * v.y * 0.07; v *= aArg.x; w.y += -aArg.z * (1.0 - e) + k * (mod(t * (14.0 + aArg.x * 0.12) + aArg.w * 90.0, 700.0) - 350.0) * 0.5 + sin(t * 0.5 + aArg.w) * 60.0; w.x += sin(t * 0.17 + aArg.w * 2.0) * 130.0; w.z += cos(t * 0.13 + aArg.w) * 130.0;';
    uni.push(swarm(lg, items, move + ' vc *= 0.92 + 0.14 * sin(t * (2.0 + fract(aArg.w * 7.0) * 3.0) + aArg.w * 11.0);', { fogReach: 1.25 })); uni.push(swarm(cap, caps, move, { fogReach: 1.25 }));
  }
  { // the sleeping town: paper houses in crooked clusters far below, their windows going dark one by one as the night goes on
    const walls_ = shaded(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), (x, y) => 0.7 + 0.2 * y + (x > 0.4 ? 0.15 : 0)), roof = shaded(new THREE.ConeGeometry(0.86, 0.62, 4).rotateY(Math.PI / 4).translate(0, 1.31, 0), x => 0.75 + (x > 0 ? 0.25 : 0)), pane = new THREE.PlaneGeometry(0.34, 0.36).translate(0.12, 0.55, 0.506);
    const H = [], R = [], W = [], P = []; let q = null, left = 0, cx = 0, cz = 0;
    for (let k = 0; k < 1600 * thin; k++) {
      if (left <= 0) { const f = rn() * rn() * 0.75 + (rn() < 0.25 ? rn() * 0.25 : 0); q = L.at(f); const c = L.beside(q, (rn() < 0.5 ? -1 : 1) * rn.in(1500, 13000)); cx = c[0]; cz = c[1]; left = 6 + (rn() * rn() * 46 | 0);
        if (L.clear(cx, floorAt(q) - 1500, cz, 3800, 3600, 20000)) P.push({ p: [cx, floorAt(q) - 700, cz], a: [rn.in(2200, 3300), rn.in(0, 6.28), 0, 0], c: rn.pick([0x241c46, 0x1c2248, 0x2e1e40]) }); }
      left--; const x = cx + rn.in(-1600, 1600), z = cz + rn.in(-1600, 1600), y = floorAt(q) - rn.in(500, 800), s = rn.in(220, 620), tall = rn.in(0.7, 1.9), turn = rn.in(-0.5, 0.5) + q.h;
      if (!L.clear(x, y + s, z, s + 500, s * tall + 2400, 600)) continue; const it = { p: [x, y, z], a: [s, tall, turn, rn()], c: rn.pick([0x4a3a70, 0x5a4a7a, 0x3a406a, 0x6a4a66]) };
      H.push(it); R.push({ p: it.p, a: it.a, c: rn.pick([0xc0525a, 0x4a62a8, 0xd0805a, 0x74508c]) }); if (rn() < 0.75) W.push({ p: it.p, a: it.a, c: rn.pick([0xffc46a, 0xffa24a, 0xffe0a0]) });
    }
    const spin = 'float c = cos(aArg.z), s = sin(aArg.z); v *= aArg.x; v = vec3(v.x * c + v.z * s, v.y, -v.x * s + v.z * c);';
    // each cluster stands on its own crag, which drops away into the haze (houses without ground read as floating litter)
    uni.push(swarm(shaded(new THREE.CylinderGeometry(1, 0.24, 1, 7, 1).translate(0, -0.5, 0), (x, y) => 0.55 + 0.6 * (y + 1) + 0.12 * x), P, 'float c = cos(aArg.y), s = sin(aArg.y); v *= vec3(aArg.x, 15000.0, aArg.x * 0.82); v = vec3(v.x * c + v.z * s, v.y, -v.x * s + v.z * c);', { fogReach: 1.2 }));
    uni.push(swarm(walls_, H, 'v.y *= aArg.y; ' + spin, { fogReach: 1.2 })); uni.push(swarm(roof, R, 'v.y += (aArg.y - 1.0); ' + spin, { fogReach: 1.2 })); uni.push(swarm(pane, W, 'v.y *= aArg.y; al = step(prog, 0.12 + aArg.w * 0.72); ' + spin, { fogReach: 1.2 }));
  }
  { // vermilion paper gates astride the route, leaning a little, bunched in some places and absent in others
    const parts = [[-1, 0.5, 0.09, 1.15], [1.04, 0.47, 0.08, 1.1], [0.02, 1.12, 2.62, 0.11], [-0.04, 0.9, 2.2, 0.065]], pos = [];
    for (const [x, y, w, h] of parts) { const bx = new THREE.BoxGeometry(w, h, 0.09).translate(x, y, 0).toNonIndexed(); pos.push(...bx.attributes.position.array); }
    const geo = shaded(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), (x, y) => 0.75 + 0.25 * y), items = [];
    for (let i = 1; i < ramps.length; i++) { const r = ramps[i]; if (r.tube || rn() < 0.32) continue; for (let u = rn.in(1800, 7000); u < r.L; u += rn() < 0.35 ? rn.in(1100, 2200) : rn.in(9000, 26000)) { const c = ridgeAt(r, u), s = rn.in(1.55, 2.3) * Math.max(1100, r.W * 2.1); items.push({ p: [c[0], r.oy + zOf(r, u) - s * 0.34, c[1]], a: [s, r.h0 + r.k * u, rn.in(-0.16, 0.16), rn.in(0.9, 1.35)], c: rn.pick([0xe8553f, 0xc8404a, 0xf07a48]) }); } }
    uni.push(swarm(geo, items, 'v *= aArg.x * vec3(1.0, aArg.w, 1.0); float cr = cos(aArg.z), sr = sin(aArg.z); v.xy = vec2(v.x * cr - v.y * sr, v.x * sr + v.y * cr); float c = cos(aArg.y), s = sin(aArg.y); v = vec3(v.x * c + v.z * s, v.y, -v.x * s + v.z * c);'));
  }
  { // stars that come out as the town goes dark and fade into the dawn
    const items = []; for (let k = 0; k < 520; k++) { const an = rn() * 6.2832, el = Math.pow(rn(), 0.8) * 1.45 + 0.02, D = 72000; items.push({ p: [Math.cos(an) * Math.cos(el) * D, Math.sin(el) * D, Math.sin(an) * Math.cos(el) * D], a: [rn.in(45, 110) * (rn() < 0.05 ? 2.4 : 1), rn.in(0, 6.28), 0, 0], c: rn.pick([0xfff4e0, 0xd8e8ff, 0xffe0d0]) }); }
    uni.push(swarm(new THREE.OctahedronGeometry(1, 0), items, 'w = cameraPosition + aPos; v *= aArg.x; al = smoothstep(0.12, 0.36, prog) * (1.0 - smoothstep(0.8, 0.93, prog)) * (0.65 + 0.35 * sin(t * 1.3 + aArg.y * 5.0));', { transparent: true, fogReach: 40, order: -20 }));
  }
  const moon = discSprite(0xfff2d8, 5200), moonRing = glowSprite(0xffe6c0, 17000, 0.28), dawn = discSprite(0xffe2a8, 12000), dawnGlow = glowSprite(0xffa878, 56000, 0);
  const v = new THREE.Vector3(), h0 = ramps[0].h0, mid = ramps[(ramps.length * 0.55) | 0].h0;
  return { update(dt) {
    feed(uni, dt);
    const mp = Math.max(0, Math.min(1, dayP / 0.8)), az = h0 + 0.55 + (mid - h0) * mp; // the moon swells and climbs all night
    v.set(-Math.sin(az), 0.08 + 0.34 * mp, -Math.cos(az)).normalize(); moon.position.copy(camera.position).addScaledVector(v, 66000); moonRing.position.copy(moon.position); const ms = 3600 + 6400 * mp * mp; moon.scale.set(ms, ms, 1); moonRing.scale.set(ms * 3.2, ms * 3.2, 1);
    const set = Math.max(0, Math.min(1, (dayP - 0.82) / 0.1)); moon.material.opacity = 1 - set; moonRing.material.opacity = 0.28 * (1 - set);
    const up = Math.max(0, Math.min(1, (dayP - 0.8) / 0.2)); v.set(fin.dir[0], -0.12 + 0.24 * up, fin.dir[2]).normalize(); dawn.position.copy(camera.position).addScaledVector(v, 68000); dawnGlow.position.copy(dawn.position); dawn.visible = up > 0; dawn.material.opacity = Math.min(1, up * 2); dawnGlow.material.opacity = 0.5 * up;
  } };
};

// ================= HOME (block-out, 2026-12-04): a true-scale living room and kitchen around levels/home.json =================
// A mockup for judging scale and composition before any real art: plain warm boxes at real furniture sizes. Rules (docs/stage-home.md): one scale (M units per metre),
// ramps rest on furniture or hang from the ceiling on threads (never float), a closed room with walls, ceiling, windows and lamps.
// Every stand-in is a group with a name (bookcase, sofa, lamp, ...): an artist's model with the same name replaces it (see homeSlots()).
WORLDS.home = function () {
  const M = 24000; // game units per metre: the snail is about 6 mm, the course drops 1.1 m and spans about 9 x 6.5 m
  const rn = seeded(5150), L = courseLine(500), P = stageMeta.pieces || [];
  const idx = n => P.findIndex(p => p.label && p.label.startsWith(n + ' '));
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, yLo = 1e9; for (const q of L.pts) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z); yLo = Math.min(yLo, q.y); }
  const FY = yLo - 0.08 * M, CY = FY + 2.6 * M; // floor just under the finish, ceiling 2.6 m above it
  const RX0 = x0 - 0.8 * M, RX1 = x1 + 0.8 * M, RZ0 = z0 - 0.8 * M, RZ1 = z1 + 0.8 * M;
  const mats = {}, mat = (c, e) => mats[c + '|' + (e || 0)] || (mats[c + '|' + (e || 0)] = e ? new THREE.MeshBasicMaterial({ color: c }) : new THREE.MeshLambertMaterial({ color: c }));
  const C = { wood: 0x8a5838, woodDk: 0x5e3c2a, floor: 0x8a5a34, wall: 0xc9ad8c, trim: 0xe0d2bc, ceil: 0xb89a7a, sofa: 0x7d9270, pillow: 0xe0a060, rug: 0xb5563c, tile: 0xd6cbb8, cab: 0x5d7f78, top: 0xe8e0d0, fridge: 0xe9e5dc, metal: 0x8a8580, plate: 0xf4efe6, roll: 0xc98a4a, thread: 0x5a4030 };
  const slots = []; globalThis.HOME_SLOTS = slots;
  const group = name => { const g = new THREE.Group(); g.name = name; slots.push(g); addObj(g); return g; };
  // a box with its bottom at y, turned to heading angle th (its d side runs along the heading)
  const box = (g, w, h, d, x, y, z, th, col, e) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(col, e)); m.position.set(x, y + h / 2, z); m.rotation.y = th || 0; g.add(m); return m; };
  const cyl = (g, r0, r1, h, x, y, z, col, e, seg) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg || 20), mat(col, e)); m.position.set(x, y + h / 2, z); g.add(m); return m; };
  const frame = (r, u) => { const c = ridgeAt(r, u), h = r.h0 + (r.k || 0) * u, d = dirOf(h), rt = rightOf(h); return { x: c[0], z: c[1], y: r.oy + zOf(r, u), d, rt, th: Math.atan2(d[0], d[2]) }; };
  const at = (f, along, across) => [f.x + f.d[0] * along + f.rt[0] * across, f.z + f.d[2] * along + f.rt[2] * across];
  // is a footprint (circle of radius rad at x, z) free of the route below height top? `skip` = ramp indices allowed inside (the ramp it holds up)
  const free = (x, z, rad, top, skip = []) => { for (const q of L.pts) { if (skip.includes(q.i) && q.y >= top - 50) continue; const dx = q.x - x, dz = q.z - z; if (dx * dx + dz * dz < rad * rad && q.y < top + 1500) return false; } return true; };
  const held = new Set(); // ramps resting on something (the rest hang on threads)

  { // the room: wooden floor, cream walls with a skirting board, ceiling
    const g = group('room'), W = RX1 - RX0, D = RZ1 - RZ0, cx = (RX0 + RX1) / 2, cz = (RZ0 + RZ1) / 2, H = CY - FY;
    box(g, W, 0.02 * M, D, cx, FY - 0.02 * M, cz, 0, C.floor); box(g, W, 0.02 * M, D, cx, CY, cz, 0, C.ceil);
    for (const [w, d, x, z] of [[W, 0.1 * M, cx, RZ0], [W, 0.1 * M, cx, RZ1], [0.1 * M, D, RX0, cz], [0.1 * M, D, RX1, cz]]) { box(g, w, H, d, x, FY, z, 0, C.wall); box(g, w + 0.03 * M, 0.1 * M, d + 0.03 * M, x, FY, z, 0, C.trim); }
  }
  const iDoor = idx(6); let dn = [0, 1], dP = [0, 0]; // the doorway wall splits the living room from the kitchen
  if (iDoor > 0) {
    const e = ramps[iDoor - 1], s = ramps[iDoor], l = Math.hypot(s.sx - e.ex, s.sz - e.ez) || 1; dn = [(s.sx - e.ex) / l, (s.sz - e.ez) / l]; dP = [(s.sx + e.ex) / 2, (s.sz + e.ez) / 2];
    const g = group('doorway'), t = [-dn[1], dn[0]], th = Math.atan2(t[0], t[1]) + Math.PI / 2, H = CY - FY, half = 0.45 * M, far = 3.2e5, dh = 2.1 * M;
    const seg = (a, b, y, h, col, th2 = 0.12 * M) => { const m = (a + b) / 2; box(g, b - a, h, th2, dP[0] + t[0] * m, y, dP[1] + t[1] * m, th, col); };
    seg(-far, -half, FY, H, C.wall); seg(half, far, FY, H, C.wall); seg(-half, half, FY + dh, H - dh, C.wall);
    seg(-half - 0.08 * M, -half, FY, dh + 0.08 * M, C.trim, 0.16 * M); seg(half, half + 0.08 * M, FY, dh + 0.08 * M, C.trim, 0.16 * M); seg(-half - 0.08 * M, half + 0.08 * M, FY + dh, 0.08 * M, C.trim, 0.16 * M);
    const k = group('kitchen_floor'), Q = [[-far, 0], [far, 0], [far, far], [-far, far]].map(([a, b]) => [dP[0] + t[0] * a + dn[0] * b, FY + 2, dP[1] + t[1] * a + dn[1] * b]), fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap(j => Q[j]), 3)); fg.computeVertexNormals(); k.add(new THREE.Mesh(fg, new THREE.MeshLambertMaterial({ color: C.tile, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
  }
  { // windows: golden hour in the living room, evening blue over the kitchen. Each pane is flat and opaque (no glow layers: phones speckle)
    const win = (name, x, z, th, col, w, h, y) => { const g = group(name); box(g, w + 0.12 * M, h + 0.12 * M, 0.06 * M, x, y - 0.06 * M, z, th, C.trim); box(g, w, h, 0.07 * M, x, y, z, th, col, 1); box(g, 0.04 * M, h, 0.08 * M, x, y, z, th, C.trim); };
    win('window_living', RX0 + (x1 - x0) * 0.12 + 0.9 * M, RZ0 + 0.06 * M, 0, 0xffd49a, 1.6 * M, 1.3 * M, FY + 0.85 * M);
    win('window_kitchen', RX1 - 0.06 * M, RZ1 - (z1 - z0) * 0.3, Math.PI / 2, 0x8a9ac8, 1.3 * M, 1.0 * M, FY + 1.1 * M);
  }
  const iShelf = idx(1);
  if (iShelf >= 0) { // the bookcase the run starts on
    const r = ramps[iShelf], f = frame(r, r.L / 2), g = group('bookcase'), h = Math.min(r.oy + zOf(r, 0), r.ey) - FY, w = 1.3 * M, d = r.L * 0.97; /* no longer than its ramp: the next ramp starts lower, just past it */
    box(g, w, h, d, f.x, FY, f.z, f.th, C.wood); held.add(iShelf);
    const back = at(f, -d / 2 - 0.01 * M, 0); let y = FY + 0.12 * M;
    while (y < FY + h - 0.3 * M) { let s = -w / 2 + 0.04 * M; while (s < w / 2 - 0.1 * M) { const bw = rn.in(0.02, 0.07) * M, bh = rn.in(0.18, 0.3) * M, p = [back[0] + f.rt[0] * (s + bw / 2), back[1] + f.rt[2] * (s + bw / 2)]; if (rn() > 0.12) box(g, bw, bh, 0.05 * M, p[0], y, p[1], f.th, rn.pick([0x8c3b2e, 0x2f5a6a, 0xc79a4a, 0x5a6e3a, 0x7a4a6a, 0xd8c8a8])); s += bw + (rn() < 0.1 ? rn.in(0.05, 0.15) * M : 0.004 * M); } y += rn.in(0.3, 0.36) * M; }
  }
  const iSofa = idx(2);
  if (iSofa >= 0) { // the sofa: its back runs under the sofa ramp; a pillow props the ramp up where it sits above the back
    const r = ramps[iSofa], f = frame(r, r.L / 2), g = group('sofa'), side = -(r.side || 1), len = Math.max(2.2 * M, r.L * 1.2), backTop = FY + 0.85 * M;
    const p = (al, ac) => at(f, al, ac * side);
    let q = p(0, 0); box(g, 0.22 * M, 0.85 * M, len, q[0], FY, q[1], f.th, C.sofa);
    q = p(0, 0.5 * M); box(g, 0.8 * M, 0.42 * M, len, q[0], FY, q[1], f.th, C.sofa);
    q = p(0, 0.45 * M); box(g, 0.62 * M, 0.12 * M, len - 0.4 * M, q[0], FY + 0.42 * M, q[1], f.th, 0x8fa480);
    for (const s of [-1, 1]) { q = p(s * (len / 2 - 0.1 * M), 0.4 * M); box(g, 1.0 * M, 0.62 * M, 0.2 * M, q[0], FY, q[1], f.th, C.sofa); }
    g.children.forEach(m => m.userData.body = true); g.userData.fit = { x: f.x, z: f.z, y: FY, along: [f.d[0], f.d[2]], front: [f.rt[0] * side, f.rt[2] * side], back: 0.11 * M }; // a model named sofa takes the body's place; the pillows stay
    for (const u of [r.L * rn.in(0.2, 0.3), r.L * rn.in(0.62, 0.8)]) { const ff = frame(r, u), gap = ff.y - backTop; if (gap > 0 && gap < 0.4 * M) box(g, 0.42 * M, gap, 0.36 * M, ff.x, backTop, ff.z, ff.th + rn.in(-0.2, 0.2), C.pillow); }
    held.add(iSofa);
  }
  const iLamp = idx(3);
  if (iLamp >= 0 && ramps[iLamp].k) { // the floor lamp at the centre of the great sweep; its light comes on as the day goes
    const r = ramps[iLamp], x = r.cx, z = r.cz, g = group('floor_lamp'), top = FY + 1.65 * M;
    if (free(x, z, 0.3 * M, top + 0.3 * M)) {
      cyl(g, 0.16 * M, 0.17 * M, 0.03 * M, x, FY, z, C.metal); cyl(g, 0.016 * M, 0.016 * M, 1.45 * M, x, FY, z, C.metal, 0, 8);
      cyl(g, 0.13 * M, 0.24 * M, 0.3 * M, x, top - 0.25 * M, z, 0xf6d9a0, 1);
      const pl = new THREE.PointLight(0xffb060, 0, 5 * M, 1); pl.position.set(x, top - 0.3 * M, z); g.add(pl); g.userData.light = pl;
    }
  }
  const iTable = idx(4);
  if (iTable >= 0) { // the coffee table on a rug, under the two long transfers
    const a = ramps[iTable], b = ramps[iTable + 1] || a, f = frame(a, a.L), g = group('coffee_table'), x = (a.sx + b.ex) / 2, z = (a.sz + b.ez) / 2, top = FY + 0.45 * M;
    box(g, 1.8 * M, 0.012 * M, 2.5 * M, x + 0.2 * M, FY, z - 0.1 * M, f.th + 0.12, C.rug);
    if (free(x, z, 0.7 * M, top)) { box(g, 0.62 * M, 0.04 * M, 1.15 * M, x, top - 0.04 * M, z, f.th + 0.05, C.wood); for (const [s, t] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const c = [x + f.rt[0] * s * 0.26 * M + f.d[0] * t * 0.52 * M, z + f.rt[2] * s * 0.26 * M + f.d[2] * t * 0.52 * M]; box(g, 0.04 * M, 0.41 * M, 0.04 * M, c[0], FY, c[1], f.th, C.woodDk); } }
  }
  const iRec = idx(5);
  if (iRec >= 0) { // a low sideboard the record-player ramp rests on, the record player beside the ramp
    const r = ramps[iRec], f = frame(r, r.L / 2), g = group('sideboard'), top = Math.min(r.oy + zOf(r, 0), r.ey), len = Math.min(1.6 * M, r.L * 0.92);
    box(g, 1.0 * M, top - FY, len, f.x, FY, f.z, f.th, C.woodDk); held.add(iRec);
    const side = r.side || 1, q = at(f, -len * 0.15, side * (r.W + 0.26 * M)); box(g, 0.42 * M, 0.11 * M, 0.35 * M, q[0], top, q[1], f.th + 0.08, 0x3a2a24);
    cyl(g, 0.15 * M, 0.15 * M, 0.008 * M, q[0], top + 0.11 * M, q[1], 0x141010);
  }
  const iCounter = idx(7), iStool = idx(8), iFridge = idx(9);
  if (iCounter >= 0) { // kitchen cabinets and worktop beside the counter ramps (the ramps run along the cabinet fronts, below the worktop)
    const g = group('counter'), end = iStool > iCounter ? iStool : iCounter + 3;
    for (let i = iCounter; i < end && i < ramps.length; i++) { const r = ramps[i], side = -(r.side || 1), step = 0.6 * M;
      for (let u = step / 2; u < r.L; u += step) { const f = frame(r, u), off = side * (r.W + 0.05 * M + 0.3 * M), q = at(f, 0, off); if (!free(q[0], q[1], 0.42 * M, FY + 0.92 * M)) continue;
        box(g, 0.6 * M, 0.86 * M, step * 0.985, q[0], FY, q[1], f.th, C.cab); const t = at(f, 0, off - side * 0.03 * M); box(g, 0.66 * M, 0.04 * M, step, t[0], FY + 0.86 * M, t[1], f.th, C.top); } }
  }
  if (iStool >= 0) { // bar stools straddling the stool ramps: you ride between their legs
    const g = group('stools'), end = iFridge > iStool ? iFridge : iStool + 3; let n = 0;
    for (let i = iStool; i < end && i < ramps.length; i++) { const r = ramps[i]; for (const u of [r.L * rn.in(0.25, 0.45), r.L * rn.in(0.6, 0.9)]) { if (rn() < 0.3 || n >= 4) continue; const f = frame(r, u), seat = FY + 0.76 * M, legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => at(f, a * 0.17 * M, b * 0.19 * M));
      if (!legs.every(c => free(c[0], c[1], 0.03 * M + 600, seat, []))) continue; for (const c of legs) cyl(g, 0.012 * M, 0.016 * M, 0.74 * M, c[0], FY, c[1], C.metal, 0, 8);
      if (free(f.x, f.z, 0.22 * M, seat + 0.05 * M + 2000, [])) cyl(g, 0.2 * M, 0.19 * M, 0.05 * M, f.x, seat, f.z, C.wood); n++; } }
  }
  if (iFridge >= 0) { // the fridge, beside the top of the plunge, a few magnets on the side you pass
    const r = ramps[Math.min(ramps.length - 1, iFridge + 1)], f = frame(r, Math.min(r.L * 0.12, 0.3 * M)), side = -(r.side || 1), off = side * (r.W + 0.12 * M + 0.375 * M), q = at(f, 0, off), g = group('fridge');
    if (free(q[0], q[1], 0.5 * M, FY + 1.85 * M)) { box(g, 0.75 * M, 1.82 * M, 0.72 * M, q[0], FY, q[1], f.th, C.fridge); box(g, 0.77 * M, 0.01 * M, 0.74 * M, q[0], FY + 1.18 * M, q[1], f.th, C.metal);
      for (let k = 0; k < 6; k++) { const m = at(f, rn.in(-0.28, 0.28) * M, off - side * 0.38 * M); box(g, rn.in(0.04, 0.09) * M, rn.in(0.04, 0.08) * M, 0.012 * M, m[0], FY + rn.in(1.25, 1.7) * M, m[1], f.th + Math.PI / 2, rn.pick([0xd8483a, 0x3a7ad8, 0xf0c040, 0x48a860])); } }
  }
  { // the finish: a plate with a cinnamon roll, on the floor past the end of the last ramp
    const g = group('plate'), x = fin.x + fin.dir[0] * 0.12 * M, z = fin.z + fin.dir[2] * 0.12 * M;
    cyl(g, 0.15 * M, 0.12 * M, 0.018 * M, x, FY, z, C.plate, 0, 32); const tr = new THREE.Mesh(new THREE.TorusGeometry(0.045 * M, 0.022 * M, 10, 28), mat(C.roll)); tr.rotation.x = -Math.PI / 2; tr.position.set(x, FY + 0.04 * M, z); g.add(tr); cyl(g, 0.03 * M, 0.03 * M, 0.045 * M, x, FY + 0.018 * M, z, 0xb07438);
  }
  { // every ramp not resting on furniture hangs from the ceiling on two threads (a paper mobile), unless the route passes over the thread
    const g = group('threads'), tm = mat(C.thread);
    ramps.forEach((r, i) => { if (held.has(i) || r.tube) return; for (const u of [r.L * rn.in(0.15, 0.35), r.L * rn.in(0.6, 0.85)]) { const f = frame(r, u), y = f.y + r.H;
      if (!L.pts.every(q => q.i === i || (q.x - f.x) ** 2 + (q.z - f.z) ** 2 > 900 * 900 || q.y < y)) continue; const m = new THREE.Mesh(new THREE.CylinderGeometry(40, 40, CY - y, 4), tm); m.position.set(f.x, (y + CY) / 2, f.z); g.add(m); } });
  }
  // real models in place of their stand-ins (pipeline test 2026-12-04: Poly Haven's Sofa 02, CC0). ?blockout shows only the boxes.
  if (!/[?&]blockout/.test(location.search)) homeModels({ sofa: 'art/models/sofa_02/sofa_02_1k.gltf' }, M);
  // light: the game's own sky and sun lights only (an extra warm light blew the toon ramps out to white); the lamp adds a little as the day goes
  const lamp = slots.find(s => s.name === 'floor_lamp');
  return { update() {
    const p = Math.max(0, Math.min(1, (dayP - 0.2) / 0.3)); if (lamp && lamp.userData.light) lamp.userData.light.intensity = 0.7 * p;
  } };
};
// Loads glTF models (Blender's export format) into the Home stand-in slots of the same name. A model is in metres, +Y up, its width along X and its front facing +Z (Blender's
// glTF export with +Y up gives this). It is scaled to game units (M per metre), turned so its width runs along the slot's `along` and its front faces `front`, set on the floor,
// with its back edge `back` behind the slot's point (a sofa back under its ramp). The stand-in's body boxes are hidden once the model is in; anything else in the slot stays.
function gltfLoader(cb) { if (THREE.GLTFLoader) return cb(new THREE.GLTFLoader()); const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js'; s.onload = () => cb(new THREE.GLTFLoader()); s.onerror = () => console.warn('GLTFLoader failed to load'); document.head.appendChild(s); }
function homeModels(list, M) {
  gltfLoader(loader => { for (const name in list) { const g = (globalThis.HOME_SLOTS || []).find(s => s.name === name), fit = g && g.userData.fit; if (!fit) continue;
    loader.load(list[name], gl => { if (!g.parent) return; /* the level was rebuilt meanwhile */
      const model = gl.scene; model.traverse(o => { if (!o.isMesh) return; const m = o.material, map = m.map; if (map) map.encoding = THREE.LinearEncoding; /* like the game's other textures */ o.material = new THREE.MeshLambertMaterial({ map, color: map ? 0xffffff : m.color }); }); /* glTF's PBR material rendered black here (no environment light) and costs more on a phone; light is meant to be baked into the colour map in Blender */
      model.scale.setScalar(M); model.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(model), c = b.getCenter(new THREE.Vector3()); model.position.set(-c.x, -b.min.y, -c.z);
      const holder = new THREE.Group(); holder.name = name + '_model'; holder.add(model); let a = Math.atan2(-fit.along[1], fit.along[0]); if (Math.sin(a) * fit.front[0] + Math.cos(a) * fit.front[1] < 0) a += Math.PI; /* local +Z (the front) turns to (sin a, cos a) */ holder.rotation.y = a;
      const k = (b.max.z - b.min.z) / 2 - (fit.back || 0); holder.position.set(fit.x + fit.front[0] * k, fit.y, fit.z + fit.front[1] * k); g.add(holder);
      for (const m of g.children) if (m.userData.body) m.visible = false;
    }, undefined, e => console.warn('model', name, e)); } });
}
// Each named stand-in of the Home block-out, for swapping in an artist's models (same name = same slot) and for exporting the scene.
function homeSlots() { return (globalThis.HOME_SLOTS || []).map(g => g.name); }

// ================= THE INK: a dark well. The course winds down it in a great spiral; at the bottom a pillar of light stands in a lake of ink, in view from the first second =================
WORLDS.vortex = function () {
  const rn = seeded(31337), L = courseLine(), thin = LITE ? 0.5 : 1, uni = [];
  const pad = new THREE.Vector3(fin.x + fin.dir[0] * fin.cu + fin.right[0] * fin.cv, fin.y, fin.z + fin.dir[2] * fin.cu + fin.right[2] * fin.cv), top = Math.max(...L.pts.map(q => q.y)), lakeY = fin.y - 2600;
  const far = (x, z) => Math.hypot(x - pad.x, z - pad.z) < 5200; // keep the beacon's shaft open
  // the lake: one opaque disc far below. Rings run out from the pillar (wobbling, never true circles) and it fades into the haze with distance.
  const lakeU = { t: { value: 0 }, c: { value: new THREE.Vector2(pad.x, pad.z) }, fog: { value: new THREE.Color() } };
  const lake = new THREE.Mesh(new THREE.CircleGeometry(100000, 72), new THREE.ShaderMaterial({ uniforms: lakeU, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 w; void main(){ vec4 q = modelMatrix * vec4(position, 1.0); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }',
    fragmentShader: 'uniform float t; uniform vec2 c; uniform vec3 fog; varying vec3 w;\n' +
      'void main(){ vec2 e = w.xz - c; float d = length(e), an = atan(e.y, e.x); float dd = d + 700.0 * sin(an * 3.0 + t * 0.25) + 380.0 * sin(an * 7.0 - t * 0.4 + d * 0.0004);\n' +
      ' float ring = smoothstep(0.62, 1.0, sin(dd * 0.0009 - t * 0.8)) * (1.0 - smoothstep(3000.0, 46000.0, d)); float core = exp(-d / 5200.0);\n' +
      ' vec3 col = vec3(0.012, 0.016, 0.05) + vec3(0.22, 0.24, 0.5) * ring * 0.42 + vec3(0.55, 0.58, 0.85) * core * 0.55;\n' +
      ' float f = smoothstep(26000.0, 84000.0, length(w - cameraPosition)); gl_FragColor = vec4(mix(col, fog, f), 1.0); }' }));
  lake.rotation.x = -Math.PI / 2; lake.position.set(pad.x, lakeY, pad.z); lake.frustumCulled = false; lake.renderOrder = -5; addObj(lake);
  { // the pillar: thin, bright, from the lake to above the rim, so it shows over the edge of the first lap
    const hgt = top + 9000 - lakeY, pg = new THREE.CylinderGeometry(70, 330, hgt, 12, 1, true).translate(0, hgt / 2, 0), pc = new Float32Array(pg.attributes.position.count * 3);
    for (let i = 0; i < pg.attributes.position.count; i++) { const k = 0.62 + 0.38 * (1 - pg.attributes.position.getY(i) / hgt); pc.set([0.86 * k, 0.9 * k, 1 * k], i * 3); }
    pg.setAttribute('color', new THREE.BufferAttribute(pc, 3));
    const pil = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide })); pil.position.set(pad.x, lakeY, pad.z); pil.frustumCulled = false; addObj(pil);
    const halo = glowSprite(0xaab4ff, 15000, 0.55); halo.position.set(pad.x, fin.y + 700, pad.z);
    const ring = new THREE.Mesh(new THREE.RingGeometry(3400, 3650, 64), new THREE.MeshBasicMaterial({ color: 0xdfe6ff, fog: false, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.set(pad.x, fin.y - 450, pad.z); addObj(ring);
  }
  { // ink hanging out of the dark above: brush strokes, wide at the root and tapering to a pale tip, swaying; most are deep indigo, a few catch the light
    const seg = 12, pg = new THREE.PlaneGeometry(1, 1, 1, seg), p = pg.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 0.5; p.setXYZ(i, p.getX(i) * (1 - y * 0.86) * (1 + 0.4 * Math.sin(y * 19)), y, 0); }
    const geo = shaded(pg, (x, y) => 0.5 + 0.95 * y * y), items = []; let q = null, side = 1, left = 0;
    for (let k = 0; k < 420 * thin; k++) {
      if (left <= 0) { q = rn.pick(L.pts); side = rn() < 0.5 ? -1 : 1; left = 1 + (rn() * rn() * 14 | 0); } left--;
      const c = L.beside(q, side * rn.in(2800, 16000)), x = c[0] + rn.in(-1500, 1500), z = c[1] + rn.in(-1500, 1500), len = rn.in(4000, 26000), y0 = q.y + rn.in(1500, 9000);
      if (far(x, z) || !L.clear(x, y0 - len / 2, z, 1400, len / 2 + 600, len / 2 + 600)) continue;
      items.push({ p: [x, y0, z], a: [rn.in(120, 560) * (rn() < 0.1 ? 2.2 : 1), len, rn.in(0, 6.28), rn.in(0, 6.28)], c: rn() < 0.1 ? rn.pick([0x8c9aff, 0xb7a6ff, 0x7ec8f0]) : rn.pick([0x1c2456, 0x2a1f5e, 0x16365c, 0x241a4e, 0x12204a]) });
    }
    uni.push(swarm(geo, items, 'float h = v.y; float ca = cos(aArg.w), sa = sin(aArg.w); float wx = v.x * aArg.x; v = vec3(wx * ca, -h * aArg.y, wx * sa); v.x += sin(t * 0.45 + aArg.z + h * 4.0) * 420.0 * h * h; v.z += cos(t * 0.37 + aArg.z * 1.7 + h * 3.0) * 360.0 * h * h;', { fogReach: 1.35 }));
  }
  { // brush circles (enso): open rings of pale ink, each tilted its own way, bunched in places and absent in others
    const geo = shaded(new THREE.TorusGeometry(1, 0.045, 4, 36, Math.PI * 1.7), (x, y) => 0.75 + 0.25 * y), items = [];
    for (let k = 0, tries = 0; k < 70 * thin && tries < 900; tries++) { const q = rn.pick(L.pts), s = (rn() < 0.5 ? -1 : 1) * rn.in(2600, 13000), c = L.beside(q, s), rad = rn.in(1300, 6200) * (rn() < 0.08 ? 1.5 : 1), y = q.y + rn.in(-4500, 6500);
      if (far(c[0], c[1]) || !L.clear(c[0], y, c[1], rad * 1.25 + 1200, rad + 1700, rad + 1700)) continue; k++;
      items.push({ p: [c[0], y, c[1]], a: [rad, rn.in(0, 6.28), rn.in(-1.3, 1.3), rn.in(0.6, 1.4)], c: rn.pick([0xdfe6ff, 0xc9b8ff, 0x9fd0ff, 0xeadcff, 0xb0c4ff]) }); }
    uni.push(swarm(geo, items, 'v *= vec3(aArg.x, aArg.x, aArg.x * aArg.w); float cr = cos(aArg.z), sr = sin(aArg.z); v.xy = vec2(v.x * cr - v.y * sr, v.x * sr + v.y * cr); float ch = cos(aArg.y), sh = sin(aArg.y); v = vec3(v.x * ch + v.z * sh, v.y, -v.x * sh + v.z * ch);', { fogReach: 1.5 }));
  }
  // motes around you: a box of pale specks that wraps with the camera and drifts up past you (the strongest speed cue in the dark)
  const motes = []; for (let k = 0, n = 700 * thin | 0; k < n; k++) motes.push({ p: [rn.in(0, 9000), rn.in(0, 6000), rn.in(0, 9000)], a: [rn.in(5, 15), 0, 0, 0], c: rn.pick([0xd0d8ff, 0xe8ddff, 0xbfe0ff]) });
  uni.push(swarm(new THREE.OctahedronGeometry(1, 0), motes, 'vec3 box = vec3(9000.0, 6000.0, 9000.0); w = cameraPosition + mod(aPos - cameraPosition + vec3(0.0, t * 60.0, 0.0), box) - box * 0.5 + vec3(0.0, -500.0, 0.0); v *= aArg.x; al = 0.85;', { transparent: true }));
  return { update(dt) { feed(uni, dt); lakeU.t.value += dt; lakeU.fog.value.copy(scene.fog.color); } };
};

// ================= SKATE PARK (levels/park.json, free roam): two painted towers in a sunset cloud sea; each crown's U-turn carves round a tower top =================
// Every ramp has a steel coping rail on its lip. Lines are colour coded (ramps, portals): Plunge pink, Canyon orange, Flow teal, The Yard lilac. The sky cycles sunset -> night -> sunset (freeDay in index.html).
const PARK_LINE_COL = [0xff6fb5, 0xffa24a, 0x4fe3d0, 0xb48cff];
function mergeGeos(list) { // non-indexed geometries with a 'color' attribute -> one
  const P = [], C = []; for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position.array, c = g.attributes.color ? g.attributes.color.array : null; for (let i = 0; i < p.length; i++) { P.push(p[i]); C.push(c ? c[i] : 1); } }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(P, 3)).setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
}
function tint(geo, hex) { const c = new THREE.Color(hex), p = geo.attributes.position, a = new Float32Array(p.count * 3), sh = geo.attributes.color; for (let i = 0; i < p.count; i++) { const k = sh ? sh.getX(i) : 1; a.set([c.r * k, c.g * k, c.b * k], i * 3); } geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo; }
WORLDS.park = function () {
  const rn = seeded(9061), L = courseLine(), thin = LITE ? 0.5 : 1, uni = [], lines = stageMeta.lines || [];
  let lo = 1e9; for (const q of L.pts) lo = Math.min(lo, q.y);
  const seaY = lo - 7000;
  { // coping: a round steel rail along every ramp's lip (its ridge), one mesh
    const P = [], N = [], seg = 6, rad = 42;
    ramps.forEach(r => { if (r.tube) return; const n = Math.max(2, Math.ceil(r.L / 450)), ring = [];
      for (let j = 0; j <= n; j++) { const u = r.L * j / n, c = ridgeAt(r, u), h = r.h0 + r.k * u, rt = rightOf(h), y = r.oy + zOf(r, u) + r.H + 12, R = [];
        for (let k = 0; k < seg; k++) { const a = k / seg * 6.2832, ox = Math.cos(a) * rad, oy = Math.sin(a) * rad; R.push([c[0] + rt[0] * ox, y + oy, c[1] + rt[2] * ox, rt[0] * Math.cos(a), Math.sin(a), rt[2] * Math.cos(a)]); } ring.push(R); }
      for (let j = 0; j < n; j++) for (let k = 0; k < seg; k++) { const a = ring[j][k], b = ring[j][(k + 1) % seg], c = ring[j + 1][(k + 1) % seg], d = ring[j + 1][k]; for (const q of [a, b, c, a, c, d]) { P.push(q[0], q[1], q[2]); N.push(q[3], q[4], q[5]); } } });
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(P, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0xe9eef7, emissive: 0x4a4060 })); m.frustumCulled = false; addObj(m);
  }
  const towers = [];
  { // the two towers: the crown U-turns (arcs of 180 degrees) wrap round them. Painted concrete with uneven spray bands that drip, a neon rim and a beacon on top
    const BAND = [0xff6fb5, 0x4fe3d0, 0xffd36a, 0xb48cff, 0xff8a52];
    ramps.forEach((r, i) => { if (!r.k || Math.abs(r.k * r.L) < 2.8) return; // a U-turn
      const top = Math.min(r.oy, r.ey) - 500, rT = r.Rc - r.W - 3200, rB = rT * 1.32, Hh = top - (seaY - 9000), geo = new THREE.CylinderGeometry(rT, rB, Hh, 48, 40, true).translate(0, -Hh / 2, 0);
      const p = geo.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color(), base = new THREE.Color(0xf4e6e0), bands = [];
      for (let y = -rn.in(1500, 4000); y > -Hh; y -= rn() < 0.3 ? rn.in(900, 2200) : rn.in(4000, 13000)) bands.push({ y, h: rn.in(500, 2600), c: new THREE.Color(rn.pick(BAND)), d: rn.in(200, 1400), f: 3 + (rn() * 9 | 0) });
      for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), a = Math.atan2(z, x); c.copy(base).multiplyScalar(0.82 + 0.18 * Math.max(0, Math.cos(a - 0.6)));
        for (const b of bands) { const drip = b.d * Math.max(0, Math.sin(a * b.f + b.y)) ** 6; if (y < b.y && y > b.y - b.h - drip) { c.lerp(b.c, 0.85); break; } } col.set([c.r, c.g, c.b], k * 3); }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const t = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true })); t.position.set(r.cx, top, r.cz); addObj(t);
      const cap = new THREE.Mesh(new THREE.CircleGeometry(rT, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xb8a4b4 })); cap.position.set(r.cx, top + 2, r.cz); addObj(cap);
      const neon = new THREE.Mesh(new THREE.TorusGeometry(rT, 110, 8, 72).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: PARK_LINE_COL[i < 5 ? 0 : 1], fog: false })); neon.position.set(r.cx, top + 60, r.cz); addObj(neon);
      const beacon = glowSprite(PARK_LINE_COL[i < 5 ? 0 : 1], 16000, 0.7); beacon.position.set(r.cx, top + 1800, r.cz);
      towers.push({ x: r.cx, y: top, z: r.cz, r: rT, beacon, neon });
    });
  }
  { // the cloud sea far below: lumpy opaque puffs, heaped unevenly, coloured by the sunset
    const geo = shaded(new THREE.IcosahedronGeometry(1, LITE ? 0 : 1), (x, y, z) => 0.6 + 0.3 * Math.max(0, y + 0.3) + 0.1 * Math.max(0, -x)), items = [];
    let cx = 0, cz = 0; for (const q of L.pts) { cx += q.x; cz += q.z; } cx /= L.pts.length; cz /= L.pts.length;
    for (let k = 0; k < 420 * thin; k++) { const an = rn() * 6.2832, d = Math.sqrt(rn()) * 150000, x = cx + Math.cos(an) * d * 1.25, z = cz + Math.sin(an) * d, big = rn.in(5000, 14000) * (rn() < 0.1 ? 1.7 : 1);
      for (let j = 0, n = 2 + (rn() * 5 | 0); j < n; j++) items.push({ p: [x + rn.in(-1.5, 1.5) * big, seaY - big * 0.15 + rn.in(-0.25, 0.12) * big, z + rn.in(-1.5, 1.5) * big], a: [big * rn.in(0.5, 1), rn.in(0.32, 0.55), rn.in(0, 6.28), rn.in(30, 120)], c: rn() < 0.6 ? 0xffdccf : rn.pick([0xffcfdc, 0xf0d6ff, 0xffe6c4]) }); }
    uni.push(swarm(geo, items, 'v *= vec3(aArg.x, aArg.x * aArg.y * 0.62, aArg.x); w.x += sin(t * 0.05 + aArg.z) * aArg.w; vc *= mix(vec3(1.0), vec3(0.42, 0.36, 0.62), smoothstep(0.45, 0.95, prog));', { fogReach: 1.6 }));
  }
  { // floating palm islands: rock cones with a lawn and one to four palms, in loose clusters (some close to the lines, most far)
    const rock = tint(shaded(new THREE.ConeGeometry(1, 1.6, 7, 2).rotateX(Math.PI).translate(0, -0.8, 0), (x, y) => 0.55 + 0.45 * (y + 1.6) / 1.6), 0x8a5a7a);
    const lawn = tint(shaded(new THREE.CylinderGeometry(1.02, 1, 0.12, 7, 1).translate(0, 0.02, 0), () => 1), 0x6fbf8a);
    const isle = mergeGeos([rock, lawn]);
    const trunk = tint(shaded(new THREE.CylinderGeometry(0.035, 0.06, 1, 5, 6).translate(0, 0.5, 0), (x, y) => 0.7 + 0.3 * y), 0x7a5040), fr = [];
    for (let k = 0; k < 7; k++) { const pl = new THREE.PlaneGeometry(0.62, 0.13, 4, 1).translate(0.31, 0, 0), pp = pl.attributes.position; for (let j = 0; j < pp.count; j++) { const x = pp.getX(j); pp.setY(j, pp.getY(j) * (1 - x * 0.9) - x * x * 0.55); } pl.rotateX(Math.PI / 2).rotateY(k / 7 * 6.2832 + rn.in(-0.2, 0.2)).translate(0, 1, 0); fr.push(tint(shaded(pl, () => 1), rn.pick([0x2f8a6a, 0x3aa070, 0x2a7a6a]))); }
    const palm = mergeGeos([trunk].concat(fr)), I = [], Pm = [];
    for (let k = 0; k < 34 * thin; k++) { const q = L.at(rn()), s = (rn() < 0.5 ? -1 : 1) * (rn() < 0.18 ? rn.in(7000, 15000) : rn.in(22000, 75000)), c = L.beside(q, s), y = q.y + rn.in(-9000, 4000), R = rn.in(1400, 4200) * (rn() < 0.12 ? 2 : 1);
      if (!L.clear(c[0], y, c[1], R + 3500, R * 1.7 + 2500, 9000)) continue; I.push({ p: [c[0], y, c[1]], a: [R, rn.in(0, 6.28), 0, 0], c: 0xffffff });
      for (let j = 0, n = 1 + (rn() * rn() * 4 | 0); j < n; j++) { const an = rn() * 6.2832, d = rn() * R * 0.6; Pm.push({ p: [c[0] + Math.cos(an) * d, y + R * 0.08, c[1] + Math.sin(an) * d], a: [R * rn.in(0.9, 1.6), rn.in(0, 6.28), rn.in(-0.35, 0.35), rn.in(0, 6.28)], c: 0xffffff }); } }
    const spin = 'float c = cos(aArg.y), s = sin(aArg.y); v = vec3(v.x * c + v.z * s, v.y, -v.x * s + v.z * c);';
    const dusk = ' vc *= mix(vec3(1.0), vec3(0.4, 0.36, 0.6), smoothstep(0.45, 0.95, prog));';
    uni.push(swarm(isle, I, 'v *= aArg.x; ' + spin + dusk, { fogReach: 1.3 }));
    uni.push(swarm(palm, Pm, 'v.x += v.y * v.y * aArg.z + sin(t * 0.8 + aArg.w) * 0.02 * v.y * v.y; v *= aArg.x; ' + spin + dusk, { fogReach: 1.3 }));
  }
  { // string lights: bulbs on sagging wires from each tower rim out to a few islands and round the tower tops
    const P = [], C = [], col = new THREE.Color(), BUL = [0xffc46a, 0xff8ab8, 0x8af0e0, 0xffe6a0];
    const wire = (a, b, sag, gap) => { const d = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(2, Math.floor(d / gap)); for (let j = 0; j <= n; j++) { const f = j / n; col.set(rn.pick(BUL)); P.push(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - sag * 4 * f * (1 - f), a[2] + (b[2] - a[2]) * f); C.push(col.r, col.g, col.b); } };
    for (const T of towers) { for (let k = 0; k < 140; k++) { const an = k / 140 * 6.2832; col.set(rn.pick(BUL)); P.push(T.x + Math.cos(an) * (T.r + 40), T.y + 220 + 60 * Math.sin(an * 7), T.z + Math.sin(an) * (T.r + 40)); C.push(col.r, col.g, col.b); }
      for (let k = 0, n = 4 + (rn() * 3 | 0); k < n; k++) { const an = rn() * 6.2832, d = rn.in(26000, 52000), b = [T.x + Math.cos(an) * d, T.y - rn.in(4000, 16000), T.z + Math.sin(an) * d]; if (!L.clear(b[0], b[1], b[2], 3000, 3000, 3000)) continue; wire([T.x + Math.cos(an) * T.r, T.y - 300, T.z + Math.sin(an) * T.r], b, rn.in(3000, 9000), rn.in(420, 700)); } }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(P, 3)).setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 230, map: glowTexA(), vertexColors: true, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false })); pts.frustumCulled = false; addObj(pts);
  }
  const portalFx = [];
  { // portals: a fat neon ring in the colour of the line it leads to, a swirl inside, sparks circling
    const swirl = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, col: { value: new THREE.Color() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      vertexShader: 'varying vec2 vU; void main(){ vU = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float t; uniform vec3 col; varying vec2 vU; void main(){ float r = length(vU); if (r > 1.0) discard; float a = atan(vU.y, vU.x); float s = 0.5 + 0.5 * sin(a * 3.0 + r * 9.0 - t * 4.0); float k = smoothstep(1.0, 0.55, r) * (0.35 + 0.65 * s) * (0.55 + 0.45 * r); gl_FragColor = vec4(col * k, 1.0); }' });
    for (const q of stageMeta.portals || []) { const R = q.ring; if (!R) continue; const c = PARK_LINE_COL[q.to] ?? 0xffffff, grp = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.TorusGeometry(R.R, R.R * 0.12, 12, 64), new THREE.MeshBasicMaterial({ color: c, fog: false }));
      const inner = new THREE.Mesh(new THREE.CircleGeometry(R.R * 0.95, 48), swirl.clone()); inner.material.uniforms.col.value.set(c);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexA(), color: c, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); glow.scale.setScalar(R.R * 4.2);
      grp.add(ring, inner, glow); grp.position.set(R.x, R.y, R.z); grp.lookAt(R.x + R.nx, R.y + R.ny, R.z + R.nz); addObj(grp); portalFx.push({ grp, inner, ring }); }
  }
  { // a dotted trail up the crown face to each lip portal, in the colour of the line it leads to (no words: follow the dots over the lip)
    const P = [], C = [], col = new THREE.Color();
    for (const q of stageMeta.portals || []) { if (q.lip === undefined || !ramps[q.lip]) continue; const r = ramps[q.lip]; col.set(PARK_LINE_COL[q.to] ?? 0xffffff);
      for (let f = 0; f <= 1; f += 0.045 + 0.02 * rn()) { const u = r.L * (0.3 + 0.2 * f), v = r.side * r.W * (0.55 - 0.55 * f * f), c = ridgeAt(r, u), rt = rightOf(r.h0 + r.k * u); P.push(c[0] + rt[0] * v, r.oy + zOf(r, u) + r.H * (1 - Math.abs(v) / r.W) + 30, c[1] + rt[2] * v); C.push(col.r, col.g, col.b); } }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(P, 3)).setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 150, map: glowTexA(), vertexColors: true, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false })); pts.frustumCulled = false; pts.renderOrder = 3; addObj(pts);
  }
  { // stars for the night half of the cycle
    const items = []; for (let k = 0; k < 600; k++) { const an = rn() * 6.2832, el = Math.pow(rn(), 0.8) * 1.45 + 0.03, D = 150000; items.push({ p: [Math.cos(an) * Math.cos(el) * D, Math.sin(el) * D, Math.sin(an) * Math.cos(el) * D], a: [rn.in(90, 220) * (rn() < 0.05 ? 2.4 : 1), rn.in(0, 6.28), 0, 0], c: rn.pick([0xfff4e0, 0xd8e8ff, 0xffe0f0]) }); }
    uni.push(swarm(new THREE.OctahedronGeometry(1, 0), items, 'w = cameraPosition + aPos; v *= aArg.x; al = smoothstep(0.55, 0.8, prog) * (0.65 + 0.35 * sin(t * 1.3 + aArg.y * 5.0));', { transparent: true, fogReach: 40, order: -20 }));
  }
  const sun = discSprite(0xffe6b8, 16000), sunGlow = glowSprite(0xffa070, 70000, 0.5), moon = discSprite(0xfff2d8, 7000), moonGlow = glowSprite(0xd8d0ff, 26000, 0.3), v = new THREE.Vector3();
  return { update(dt, now) {
    feed(uni, dt); const tt = now / 1000;
    for (const P of portalFx) { P.inner.material.uniforms.t.value = tt; P.ring.rotation.z = tt * 0.6; }
    for (const T of towers) T.beacon.material.opacity = 0.45 + 0.25 * Math.sin(tt * 1.7 + T.x);
    const sk = Math.max(0, Math.min(1, (dayP - 0.5) / 0.25)); // the sun sinks and goes, the moon rises
    v.set(-0.82, 0.07 - 0.12 * dayP, 0.35).normalize(); sun.position.copy(camera.position).addScaledVector(v, 130000); sunGlow.position.copy(sun.position); sun.material.opacity = 1 - sk; sunGlow.material.opacity = 0.5 * (1 - sk); sun.visible = sk < 0.99;
    v.set(0.6, 0.18 + 0.2 * sk, -0.5).normalize(); moon.position.copy(camera.position).addScaledVector(v, 120000); moonGlow.position.copy(moon.position); moon.material.opacity = sk; moonGlow.material.opacity = 0.3 * sk; moon.visible = sk > 0.01;
  } };
};
