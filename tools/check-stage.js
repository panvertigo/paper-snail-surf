// Judge a course with the simulated field (verifier/riders.js). usage: node tools/check-stage.js levels/<file>.json [--riders 40] [--pieces]
// Built-in level instead of a file: node tools/check-stage.js 5
const fs = require('fs'), path = require('path');
const arg = process.argv[2], n = +(process.argv[process.argv.indexOf('--riders') + 1] || 0) || 40;
if (/^\d$/.test(arg)) globalThis.SURF_LEVEL = +arg; else { globalThis.SURF_STAGE = JSON.parse(fs.readFileSync(arg, 'utf8')); globalThis.SURF_LEVEL = 'custom'; }
const H = require('../verifier/harness.js').load(path.join(__dirname, '..', 'index.html')), trial = require('../verifier/bot.js')(() => H()), R = require('../verifier/riders.js');
const speeds = {}, first = {};
const results = R.riders(n).map((j, k) => ({ n: j.n, r: trial(400, { ...j.o, tmax: 400, onTick: k ? null : (G, t) => { const lt = G.g().lastTouched; if (!(lt in first)) { first[lt] = t; speeds[lt] = Math.round(Math.hypot(G.vel.x, G.vel.y, G.vel.z)); } } }) }));
const S = R.summarize(results), f = r => r.res === 'done' ? r.t + ' s' : 'died on piece ' + (r.lt + 1) + ' at ' + r.t + ' s';
console.log('pieces', S.of, ' top speed', S.vmax);
console.log('steady rider (0.1 s):', f(S.steady));
console.log('slow rider (0.3 s):  ', f(S.slow));
console.log('sloppy field:', S.finished + '/' + S.n, 'finish clean (' + Math.round(100 * S.rate) + '%), median', S.median, 's, range', S.best, '-', S.worst, 's; median reach piece', S.medianReach);
console.log('deaths by piece:', Object.entries(S.deaths).sort((a, b) => b[1] - a[1]).map(([i, c]) => (+i + 1) + 'x' + c).join('  ') || 'none');
if (process.argv.includes('--pieces')) { const G = H(); console.log('piece  t(s)  entry speed  length  pass'); G.ramps.forEach((r, i) => console.log(String(i + 1).padStart(5), String(first[i] === undefined ? '-' : first[i].toFixed(1)).padStart(6), String(speeds[i] ?? '-').padStart(8), String(Math.round(r.L)).padStart(10), '  ', S.pass[i] === null ? '-' : Math.round(100 * S.pass[i]) + '%')); }
