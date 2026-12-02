// Checks the round gate collider: through the hole, into the disc, on the rim, round a solid disc, and a moving disc. usage: node tools/test-gates.js
const path = require('path'), fs = require('fs');
globalThis.SURF_STAGE = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'levels', 'ink.json'), 'utf8')); globalThis.SURF_LEVEL = 'custom';
const H = require('../verifier/harness.js').load(path.join(__dirname, '..', 'index.html'));
let bad = 0;
function run(name, gate, p0, want) {
  const G = H(); G.spawnOn(0); G.gates.length = 0; G.gates.push(Object.assign({ x: 0, y: 50000, z: 0, dx: 0, dz: -1, rx: 1, rz: 0, R: 1000, r: 0, hu: 0, hv: 0, T: 300, ma: 0, mw: 0, mph: 0, my: 0 }, gate));
  G.pos.set(p0[0], 50000 + p0[1], 600); G.vel.set(0, 0, -3000); // straight at the disc along -z, gravity off by lifting y each tick
  let minVz = -3000;
  for (let k = 0; k < 60; k++) { G.vel.y = 0; G.step(); minVz = Math.max(minVz, G.vel.z); }
  const passed = G.pos.z < -300, ok = passed === want;
  if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', name, passed ? 'passed' : 'stopped', 'z', Math.round(G.pos.z), 'x', Math.round(G.pos.x), 'y', Math.round(G.pos.y - 50000));
}
run('hole centre', { r: 400 }, [0, 0], true);
run('solid part', { r: 400 }, [700, 0], false);
run('just inside the rim', { r: 400 }, [340, 0], true);
run('grazing the rim (nudged in)', { r: 400 }, [390, 0], true);
run('half over the rim', { r: 400 }, [430, 0], false);
run('offset hole, old centre', { r: 300, hu: 500, hv: 0 }, [0, 0], false);
run('offset hole, its centre', { r: 300, hu: 500, hv: 200 }, [500, 200], true);
run('solid disc, beside', { r: 0 }, [1100, 0], true);
run('solid disc, centre', { r: 0 }, [0, 0], false);
run('moving disc, swung away', { r: 0, ma: 1500, mw: 2 * Math.PI / 4, mph: Math.PI / 2 }, [0, 0], true); // at t=0 the disc is 1500 to the right
run('moving disc, swung onto the line', { r: 0, x: -1500, ma: 1500, mw: 2 * Math.PI / 4, mph: Math.PI / 2 }, [0, 0], false);
console.log(bad ? bad + ' failed' : 'all ok'); process.exit(bad ? 1 : 0);
