// Spawn aim for ported surf maps: the maps' spawn points sit in rooms or on platforms you would walk off; the snail can't walk, so each destination gets a launch
// heading and speed. Tries every 15 deg at a few speeds with no input and keeps the launch that reaches a surf face soonest and is still alive 3 s later.
// Writes dstH / dstV into tools/surf-port-config.json. usage: node tools/surf-aim.js <map key>   (then rerun tools/gen-surf-port.js)
const fs = require('fs'), path = require('path');
const key = process.argv[2], cfgFile = 'tools/surf-port-config.json', CFG = JSON.parse(fs.readFileSync(cfgFile, 'utf8')), C = CFG[key];
globalThis.SURF_STAGE = JSON.parse(fs.readFileSync('levels/remix-' + key + '.json', 'utf8')); globalThis.SURF_LEVEL = 'custom';
const H = require('../verifier/harness.js').load(path.join(__dirname, '..', 'index.html'));
const M = globalThis.SURF_STAGE; C.dstH = C.dstH || {}; C.dstV = C.dstV || {}; delete C.dstAt; for (const d of M.dsts) delete d.lift;
for (let k = 0; k < M.dsts.length; k++) {
  let best = null;
  for (let h = 0; h < 360; h += 15) for (const v of [0, 250, 500, 800, 1200]) for (const lift of [0, 150]) {
    if (v === 0 && (h > 0 || lift)) continue;
    M.dsts[k].h = h; M.dsts[k].v = v; const G = H(); G.spawnOn(0); G.spawnAtDst(k); G.pos.y += lift; G.vel.y = lift ? 450 : 0; G.setState('run');
    let first = -1, alive = true, hist = [], at = null, vmax = 0;
    for (let t = 0; t < 600; t++) { G.step(); hist.push([G.pos.x, G.pos.y, G.pos.z, G.vel.x, G.vel.y, G.vel.z]); if (first < 0) vmax = Math.max(vmax, Math.hypot(G.vel.x, G.vel.z)); const st = G.g(); if (st.state !== 'run' || st.curDst !== k) { alive = st.state === 'done' ? true : false; break; } if (first < 0 && st.contactN && st.contactN[1] < 0.7) { first = t; at = hist[Math.max(0, t - 25)]; } if (first >= 0 && t > first + 300) break; }
    if (first < 0 || !alive) continue;
    // a plain drop that lands is best: keep the map's own spawn
    const boosted = vmax > v + 800; // the start drops you through a booster: take it
    const c = (v === 0 && first < 250 ? -1 : first + v / 50 + lift / 3) - (boosted ? 1000 : 0); if (!best || c < best.c) best = { c, h, v, first, lift, at };
  }
  console.log('D' + k, best ? `heading ${best.h} speed ${best.v} lift ${best.lift}: surf contact after ${(best.first / 100).toFixed(2)} s` : 'no launch reaches a surf face');
  if (best && best.v === 0) { C.dstH[k] = 0; C.dstV[k] = 0; } else if (best) { const a = best.at, hs = Math.hypot(a[3], a[5]); C.dstAt = C.dstAt || {}; C.dstAt[k] = { x: Math.round(a[0]), y: Math.round(a[1]), z: Math.round(a[2]), h: +(Math.atan2(-a[3], -a[5]) * 180 / Math.PI).toFixed(1), v: Math.round(hs) }; } // spawn 0.25 s before the first ramp, as a player arrives after walking off the spawn
}
fs.writeFileSync(cfgFile, JSON.stringify(CFG, null, 1));
