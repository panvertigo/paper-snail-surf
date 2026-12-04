// End-to-end leaderboard check: the steady bot rides a course exactly as the game records it (drop start, turn rounded to 1e-5 rad), then claims a name and submits.
// usage: node tools/board-test.js <course> [tag]   (course = levels/<name>.json name). Prints the server's answer. Test rows: delete them after (see docs/leaderboard.md).
const fs = require('fs'), path = require('path');
const B = require('./board-client-node.js');
const name = process.argv[2] || 'intro', tag = process.argv[3] || 'test-bot';
const text = fs.readFileSync(path.join(__dirname, '..', 'levels', name + '.json'), 'utf8');
globalThis.SURF_STAGE = JSON.parse(text); globalThis.SURF_LEVEL = 'custom';
const H = require('../verifier/harness.js').load(path.join(__dirname, '..', 'index.html')), trial = require('../verifier/bot.js')(() => H());
let yaw0 = null; const T = [], F = [];
const r = trial(400, { hold: 10, tmax: 400, init: G => { if (!G.stageMeta().dsts) G.pos.y += 1600; yaw0 = G.g().yaw; },
  onTick: G => { const q = Math.round(G.cmd.turn * 1e5); G.cmd.turn = q / 1e5; T.push(q); F.push((G.cmd.touch + 1) + 3 * (G.cmd.key + 1)); } });
console.log('bot', r.res, r.t && r.t.toFixed(2), 'ticks', T.length);
if (r.res !== 'done') process.exit(1);
(async () => {
  const key = B.newKey(); console.log('key', key);
  console.log('claim', await B.call({ op: 'claim', key, tag }));
  const t0 = Date.now();
  console.log('submit', await B.call({ op: 'submit', key, course: name, ch: B.fnv(JSON.stringify(JSON.parse(text))), ph: require('./board-build.js').hash, aa: 400, yaw: yaw0, t: B.rle(T), f: B.rle(F) }), Date.now() - t0, 'ms');
})();
