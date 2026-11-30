// Loads the shared physics block from index.html and returns a fresh sim. Used by sim.js, extra.js and tools/*.
// Input goes through G.cmd (turn radians since last tick, touch/key strafe signs), exactly as in the game.
const fs = require('fs');
class V { constructor() { this.x = this.y = this.z = 0; } set(a, b, c) { this.x = a; this.y = b; this.z = c; return this; } }
function load(file) {
  const src = fs.readFileSync(file || process.argv[2] || 'index.html', 'utf8');
  const phys = src.slice(src.indexOf('// ==PHYSICS START=='), src.indexOf('// ==PHYSICS END=='));
  return (hooks = {}) => new Function('V', 'hooks', `
let state = 'run', falls = 0, failInfo = null; const ringHits = [];
function onCheckpoint() {} function onRing(g, off) { ringHits.push([g.kind, off]); } function finish() { state = 'done'; } function fail() { falls++; state = 'fail'; failInfo = { x: pos.x, y: pos.y, z: pos.z, lt: lastTouched }; }
` + phys + `
return { zOf, P, rocket, ramps, checkpoints, fin, pos, vel, cmd, step, rings, ringHits, inTube, spawnOn, SLOPE, local, ridgeAt, rightOf,
  g: () => ({ yaw, touchStrafe, state, contactN, lastTouched, cpRamp, falls, failInfo, curDst, gateN }),
  snap: () => ({ p: [pos.x, pos.y, pos.z], v: [vel.x, vel.y, vel.z], yaw, touchStrafe, keyStrafe, stuckTicks, contactN, contactTube, contactTicks, lastTouched, nextCp, cpRamp, squash, parkTicks, curDst, gateN, state, falls, rk: [rocket.t, rocket.cd], rg: rings.map(g => [g.hit, g.cool]), cm: [cmd.turn, cmd.touch, cmd.key, cmd.pitch, cmd.boost] }),
  restore: S => { pos.set(S.p[0], S.p[1], S.p[2]); vel.set(S.v[0], S.v[1], S.v[2]); yaw = S.yaw; touchStrafe = S.touchStrafe; keyStrafe = S.keyStrafe; stuckTicks = S.stuckTicks; contactN = S.contactN; contactTube = S.contactTube; contactTicks = S.contactTicks; lastTouched = S.lastTouched; nextCp = S.nextCp; cpRamp = S.cpRamp; squash = S.squash; parkTicks = S.parkTicks; curDst = S.curDst; gateN = S.gateN; state = S.state; falls = S.falls; rocket.t = S.rk[0]; rocket.cd = S.rk[1]; S.rg.forEach((x, i) => { rings[i].hit = x[0]; rings[i].cool = x[1]; }); cmd.turn = S.cm[0]; cmd.touch = S.cm[1]; cmd.key = S.cm[2]; cmd.pitch = S.cm[3]; cmd.boost = S.cm[4]; },
  walls, zones, spawnAtDst: k => spawnAtDst(k), stageMeta: () => stageMeta,
  setYaw: v => yaw = v, setStrafe: v => cmd.touch = v, setState: v => state = v };`)(V, hooks);
}
module.exports = { load, V };
