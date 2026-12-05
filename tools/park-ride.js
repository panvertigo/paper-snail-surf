// Free-roam rider for the skate park: the physics block plus the FREE block of index.html, ridden by a steady bot (verifier/bot.js steering) that follows the park's lines.
// usage: node tools/park-ride.js [levels/park.json] [seconds] [route]   route: at each crown, d = stay for the drop, b = pop over the lip into the branch portal, e.g. "d,b,b" (cycles); default d
const fs = require('fs'), path = require('path');
class V { constructor() { this.x = this.y = this.z = 0; } set(a, b, c) { this.x = a; this.y = b; this.z = c; return this; } }
function load(stage) {
  const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const phys = src.slice(src.indexOf('// ==PHYSICS START=='), src.indexOf('// ==PHYSICS END=='));
  const free = src.slice(src.indexOf('// ==FREE START=='), src.indexOf('// ==FREE END=='));
  globalThis.SURF_STAGE = stage; globalThis.SURF_LEVEL = 'custom';
  return new Function('V', `let state = 'run', falls = 0; const ringHits = []; function onRing(g, off) { ringHits.push([g.kind, off, simTick]); } function finish() { state = 'done'; } function fail() { falls++; state = 'fail'; }
` + phys + free + `
freeSetup();
return { P, ramps, rings, ringHits, gates, simT: () => simTick, pos, vel, cmd, step, local, ridgeAt, rightOf, inTube, spawnOn, freeTick, freeAt, stageMeta,
  g: () => ({ yaw, touchStrafe, state, contactN, lastTouched, freeLine, curDst }), setState: v => state = v, setStrafe: v => cmd.touch = v };`)(V);
}
const wrap = a => ((a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
// ride: steady bot (reacts every `hold` ticks). route: next-line choices, cycled at each line end. Returns per-line stats.
function ride(stage, { secs = 300, hold = 10, route = ['d'], log = false, maxTurn = 3, onTick = null, start = 0, lipAt = 0.32, lipF = -0.4 } = {}) {
  const G = load(stage), { P, ramps, pos, vel, local, ridgeAt, rightOf } = G, L = stage.lines;
  G.spawnOn(0); G.freeAt(L[start].dst, false);
  let t = 0, plan = { s: 0 }, ri = 0, choice = route[0], vmax = 0, lastLine = -1, falls = 0, portals = 0;
  const stats = L.map(() => ({ visits: 0, falls: 0, vmax: 0, t: 0 })), events = [];
  const want = () => { const l = L[G.g().freeLine]; return l.next.length ? l.next[0] : -1; }; // the line this lap is heading for
  const nextOf = lt => { const l = L[G.g().freeLine], k = want(), f = L[k] && L[k].fork; if (f && f.i === lt) return L[k].a; if (lt < l.b || k < 0) return Math.min(lt + 1, l.b); return L[k].a; };
  while (t < secs) {
    const st = G.g();
    if (st.freeLine !== lastLine) { stats[st.freeLine].visits++; if (lastLine >= 0 && log) events.push(t.toFixed(1) + ' line ' + st.freeLine); lastLine = st.freeLine; choice = route[ri++ % route.length]; }
    const tick = Math.round(t / P.dt);
    if (tick % hold === 0) {
      const lt = st.lastTouched, nx = nextOf(lt);
      let cur = -1, Lc = null;
      const l0 = L[st.freeLine]; for (const i of [lt - 1, lt, lt + 1, lt + 2, nx]) { if (i < l0.a - (i === nx ? 1e9 : 0) || (i > l0.b && i !== nx)) continue; const r = ramps[i]; if (!r) continue; const Lo = local(r, pos.x, pos.z); if (Lo.u >= 0 && Lo.u <= r.L && Math.abs(Lo.v) < r.W + 40) { cur = i; Lc = { u: Lo.u, v: Lo.v, h: Lo.h }; break; } } // as verifier/bot.js: over a ramp counts, in the air too (only this line's ramps, plus the one you are heading for)
      const yv = Math.atan2(-vel.x, -vel.z);
      if (G.inTube()) plan = { on: null, s: 0 };
      else if (cur >= 0) { const r = ramps[cur], sd = Math.sign(Lc.v) || 1, sv = Math.abs(Lc.v), lp = choice === 'b' && (stage.portals || []).find(q => q.lip === cur), tv = (lp && Lc.u > r.L * lipAt ? lipF : 0.5) * r.W; /* lip: heading for a branch, ride up and over the crown lip at its apex into the portal */ plan = { on: true, yd: Lc.h + sd * Math.max(-0.15, Math.min(0.15, 0.6 * (sv - tv) / r.W)) }; }
      else {
        const nr = ramps[nx]; let tgt;
        if (nr.tube) { const T = nr.tube; tgt = [T.ox, T.oz]; }
        else { const v = (pos.x - nr.sx) * nr.r0[0] + (pos.z - nr.sz) * nr.r0[2], sd = Math.sign(v) || 1, c = ridgeAt(nr, 200), rt = rightOf(nr.h0 + nr.k * 200); tgt = [c[0] + rt[0] * sd * 0.5 * nr.W, c[1] + rt[2] * sd * 0.5 * nr.W]; }
        const gates = G.gates || []; // round gates in the next 2 s of flight: aim for the hole, or round a solid disc (as verifier/bot.js)
        for (const q of gates) { const ax = pos.x - q.x, az = pos.z - q.z, n = ax * q.dx + az * q.dz, va = vel.x * q.dx + vel.z * q.dz; if (n >= 0 || va < 300) continue; const ta = -n / va; if (ta > 2) continue;
          const tt = (G.simT() * P.dt + ta), o = q.ma ? q.ma * Math.sin(q.mw * tt + q.mph) : 0, ox = q.my ? 0 : o, u = ax * q.rx + az * q.rz + vel.x * q.rx * ta + vel.z * q.rz * ta - ox, vy = pos.y + vel.y * ta - 400 * ta * ta - q.y - (q.my ? o : 0);
          let tu = null; if (q.r) tu = q.hu + ox; else if (Math.abs(u) < q.R + 90 && Math.abs(vy) < q.R + 90) tu = ox + (u >= 0 ? 1 : -1) * (q.R + 160); if (tu === null) continue; tgt = [q.x + q.rx * tu, q.z + q.rz * tu]; break; }
        const rx = Math.cos(yv), rz = -Math.sin(yv), latE = (tgt[0] - pos.x) * rx + (tgt[1] - pos.z) * rz;
        plan = { on: false, s: Math.abs(latE) < 12 ? 0 : Math.sign(latE), yd: yv };
      }
    }
    const cap = maxTurn * P.dt / P.sens;
    if (plan.on) { let dx = -wrap(plan.yd - G.g().yaw) / P.sens; dx = Math.max(-cap, Math.min(cap, dx)); G.cmd.turn -= dx * P.sens; if (Math.abs(dx) > 0.5) G.setStrafe(Math.sign(dx)); }
    else if (plan.on === false && plan.s !== 0) { const s = plan.s, stf = G.g().touchStrafe; let dx = -wrap(plan.yd - G.g().yaw) / P.sens; dx = Math.max(-cap, Math.min(cap, dx)); if (stf !== s) dx = s; else if (Math.sign(dx) !== s) dx = 0; G.cmd.turn -= dx * P.sens; if (Math.abs(dx) > 0.5) G.setStrafe(Math.sign(dx)); }
    G.step(); t += P.dt;
    let ev = G.g().state === 'fail' ? 'fall' : G.freeTick();
    if (ev === 'fall') { falls++; stats[G.g().freeLine].falls++; if (log) events.push(t.toFixed(1) + ' FALL line ' + G.g().freeLine + ' piece ' + G.g().lastTouched + ' at ' + [pos.x, pos.y, pos.z].map(Math.round) + ' v ' + Math.round(Math.hypot(vel.x, vel.y, vel.z))); G.setState('run'); G.freeAt(L[G.g().freeLine].dst, false); }
    else if (ev === 'portal') { portals++; if (log) events.push(t.toFixed(1) + ' portal'); }
    const sp = Math.hypot(vel.x, vel.y, vel.z); vmax = Math.max(vmax, sp); const s = stats[G.g().freeLine]; s.vmax = Math.max(s.vmax, sp); s.t += P.dt;
    if (onTick) onTick(G, t);
  }
  return { falls, portals, vmax: Math.round(vmax), stats, events };
}
module.exports = { load, ride };
if (require.main === module) {
  const stage = JSON.parse(fs.readFileSync(process.argv[2] || path.join(__dirname, '..', 'levels', 'park.json'), 'utf8'));
  const R = ride(stage, { secs: +(process.argv[3] || 300), route: (process.argv[4] || 'd').split(','), log: true });
  console.log(R.events.join('\n')); console.log('falls', R.falls, 'portals', R.portals, 'vmax', R.vmax); R.stats.forEach((s, k) => console.log('line', k, 'visits', s.visits, 'falls', s.falls, 'vmax', Math.round(s.vmax), 'time', s.t.toFixed(0) + 's'));
}
