// Scenery that moves with the run, and the set-piece visuals (window frames, landing lights). Loaded before the game script; everything here is
// called from buildScene() / frame() and uses the game's globals (scene, camera, ramps, stageMeta, addObj ...). Cosmetic only: never touches the sim.
function isWorld(name) { return !!WORLDS[name]; }
const WORLDS = {};
let world = null;
function clearWorld() { world = null; }
function buildWorld(name) { world = WORLDS[name](); }
function updateWorld(dt, now) { if (world && world.update) world.update(dt, now); }

// ---------- window frames (solid: they are walls in the sim) ----------
function buildWalls() {
  const frameCol = new THREE.Color(stageMeta.frameColor ?? 0xffd9a0), wallCol = new THREE.Color(0x7a6aa8);
  const box = new THREE.BoxGeometry(1, 1, 1), im = new THREE.InstancedMesh(box, new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: TOON }), walls.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  walls.forEach((b, i) => { q.setFromAxisAngle(up, b.r || 0); m.compose(p.set(b.x, b.y, b.z), q, s.set(2 * b.hx, 2 * b.hy, 2 * b.hz)); im.setMatrixAt(i, m); im.setColorAt(i, b.col !== undefined ? new THREE.Color(b.col) : b.frame ? frameCol : wallCol); });
  im.frustumCulled = false; addObj(im);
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
