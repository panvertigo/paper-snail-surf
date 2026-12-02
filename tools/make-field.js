// Records the other snails for a file course: finishing bots of different skill, saved as 10 Hz position tracks in levels/<name>.field.json (cosmetic only, never touches the sim).
// The game deals a few of them to each sector of every run and plays them in step with you from that sector's line. usage: node tools/make-field.js <name> [count 6]
const fs = require('fs'), path = require('path');
const name = process.argv[2], want = +(process.argv[3] || 6);
globalThis.SURF_STAGE = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'levels', name + '.json'), 'utf8')); globalThis.SURF_LEVEL = 'custom';
const H = require('../verifier/harness.js').load(path.join(__dirname, '..', 'index.html')), trial = require('../verifier/bot.js')(() => H()), R = require('../verifier/riders.js');
const COL = [0xff9ec4, 0x7fd0ff, 0xc3a3ff, 0xffd37a, 0x8fe3b4, 0xff9a7a, 0xa8b8ff, 0xf2f27a];
const out = [];
for (const j of R.riders(60)) {
  if (out.length >= want) break;
  const s = [];
  const res = trial(400, { ...j.o, tmax: 400, onTick: (G, t) => { if (Math.round(t / 0.01) % 10 === 0) { const c = G.g().contactN || [0, 1, 0]; s.push(Math.round(G.pos.x), Math.round(G.pos.y), Math.round(G.pos.z), Math.round(c[0] * 100), Math.round(c[1] * 100), Math.round(c[2] * 100)); } } });
  if (res.res !== 'done') continue;
  if (out.some(o => Math.abs(o.t - res.t) < 1.2)) continue; // a spread of paces, not clones
  out.push({ c: COL[out.length % COL.length], t: res.t, s });
  console.log(j.n, res.t + ' s', s.length / 6, 'samples');
}
fs.writeFileSync(path.join(__dirname, '..', 'levels', name + '.field.json'), JSON.stringify(out));
console.log(name + '.field.json', (fs.statSync(path.join(__dirname, '..', 'levels', name + '.field.json')).size / 1024) | 0, 'KB', out.length, 'snails');
