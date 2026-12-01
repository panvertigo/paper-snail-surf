// The simulated field used to judge a course (CLI: tools/check-stage.js; editor: "Test runs"). There are no checkpoints, so the numbers that matter are
// how many riders get from the start to the finish in one go, how long that takes, and where the others die.
// Two reference riders (steady: reacts every 0.1 s; slow: every 0.3 s) plus a deterministic spread of sloppy ones (random finger lifts, slower reactions, and a random sideways start offset so no two fly the same line).
const HOLD = [10, 10, 15, 10, 20, 15, 10, 25], LIFT = [0.04, 0.11, 0.07, 0.19, 0.05, 0.15, 0.24, 0.09];
function riders(n = 40) {
  const out = [{ n: 'steady', o: { hold: 10 } }, { n: 'slow', o: { hold: 30 } }];
  for (let k = 0; k < n; k++) {
    const side = ((k * 37) % 21) * 6; // 0..120 further down the face you ride (never over the ridge: that is a different course)
    out.push({ n: 'sloppy', o: { hold: HOLD[k % HOLD.length], lift: LIFT[(k * 3) % LIFT.length], seed: k * 7 + 3, init: G => { const r = G.ramps[0], rt = G.rightOf(r.h0), d = r.side * side; G.pos.x += rt[0] * d; G.pos.z += rt[2] * d; } } });
  }
  return out;
}
function summarize(results) { // results: [{ n, r }] in rider order
  const field = results.filter(x => x.n === 'sloppy').map(x => x.r), done = field.filter(r => r.res === 'done').map(r => r.t).sort((a, b) => a - b), deaths = {};
  for (const r of field) if (r.res !== 'done') deaths[r.lt] = (deaths[r.lt] || 0) + 1;
  const of = (results[0] && results[0].r.of) || 1, reach = field.map(r => r.res === 'done' ? of : r.lt + 1).sort((a, b) => a - b);
  // per-piece survival: of the riders who got onto a piece, the share that got off it alive
  let alive = field.length; const pass = []; for (let i = 0; i < of; i++) { const d = deaths[i] || 0; pass.push(alive ? (alive - d) / alive : null); alive -= d; }
  const get = n => (results.find(x => x.n === n) || {}).r;
  return { n: field.length, finished: done.length, rate: field.length ? done.length / field.length : 0, median: done.length ? done[done.length >> 1] : 0, best: done[0] || 0, worst: done[done.length - 1] || 0,
    deaths, pass, medianReach: reach.length ? reach[reach.length >> 1] : 0, of, steady: get('steady'), slow: get('slow'), vmax: Math.max(0, ...results.map(x => x.r.vmax || 0)) };
}
module.exports = { riders, summarize };
