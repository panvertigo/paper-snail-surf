// What the surf map study and the two long courses taught, as code. Shared by the editor (browser) and tools/course-kit.js (Node). Pure functions on a bot's flight.
//  - Transfers are ballistic: the next ramp must sit where you actually are after the flight (gap about speed x time; the drop follows from how you left).
//  - Windows, boosters and hoops go on the line really flown.
//  - A ramp that falls away faster than you do is never touched; a climbing exit at speed is a ski jump over the next piece.
(function (root) {
  // exit: the rider's last contact state on the previous ramp { x, y, z, vx, vy, vz }. prev / next: built ramps. zig: next piece is a zigzag. Returns the drop that puts the next ramp under the flight.
  // frac: how high up the face you arrive (1 = on the ridge); by default the middle, higher on a zigzag
  function fitDrop(exit, prev, next, gap, zig, fall, margin, frac) {
    const v = Math.max(600, Math.hypot(exit.vx, exit.vz)), left = Math.hypot(prev.ex - exit.x, prev.ez - exit.z), t = (left + gap) / v;
    const y = exit.y + exit.vy * t - 400 * (1 + (fall || 0)) * t * t; // height when you arrive over the start of the next ramp
    return prev.ey - (y - (frac ?? (zig ? 0.7 : 0.5)) * next.H - (margin ?? 90));
  }
  // trace: bot states [{ x, y, z, i }]. The flown point `d` ahead of the end of ramp i (as piece i + 1's rings and windows are placed): { d, s, y } or null.
  function onLine(trace, ramp, i, d) {
    const fx = -Math.sin(ramp.h1), fz = -Math.cos(ramp.h1), rx = Math.cos(ramp.h1), rz = -Math.sin(ramp.h1);
    for (const q of trace) { if (q.i !== i) continue; const dd = (q.x - ramp.ex) * fx + (q.z - ramp.ez) * fz; if (dd >= d) return { d: Math.round(d), s: Math.round((q.x - ramp.ex) * rx + (q.z - ramp.ez) * rz), y: Math.round(q.y - ramp.ey) }; }
    return null;
  }
  // Course doctor: things the study says make a course unfair, unreadable or dull. pieces: course pieces; ramps: built; entry / exit: per piece bot states (may have holes); res: the bot result.
  function doctor(pieces, ramps, entry, exit, res, target) {
    const out = [], add = (i, level, text) => out.push({ i, level, text }), n = pieces.length;
    const reached = res ? (res.res === 'done' ? n - 1 : res.lt) : -1;
    if (res && res.res !== 'done') add(res.lt, 'bad', 'the steady rider dies after this block: fix the transfer to the next one first');
    if (res && res.res === 'done' && target && Math.abs(res.t - target) > target * 0.12) add(-1, 'note', 'steady rider ' + res.t.toFixed(0) + ' s, target about ' + target + ' s (' + (res.t < target ? 'add length' : 'trim length') + ')');
    for (let i = 0; i < n; i++) {
      const p = pieces[i], r = ramps[i]; if (!r || r.tube) continue; const e = entry[i], x = exit[i];
      if (i <= reached && !e) add(i, 'bad', 'flown over: never touched. Lower the grade, or press Fix transfers');
      if (!e) continue; const v = Math.hypot(e.vx, e.vz);
      if (p.turn && v > 0.95 * Math.sqrt(1000 * p.R)) add(i, 'bad', 'curve too tight for ' + Math.round(v) + ' u/s: radius at least ' + Math.ceil(v * v / 800 / 500) * 500);
      if ((p.hr || 1.25) > 2.01) add(i, 'bad', 'steeper than 63 degrees: the contact model fails there');
      if (r.W < 240) add(i, 'warn', 'half-width under 240 is unreadable on a phone at speed');
      if (x && v > 3000 && pieces[i + 1] && !(pieces[i + 1].gap > 4000) && x.vy > 250) add(i, 'warn', 'you leave this block climbing fast: a ski jump over the next one');
      if (x && Math.hypot(r.ex - x.x, r.ez - x.z) > Math.max(2200, 0.3 * r.L)) add(i, 'warn', 'the rider comes off well before the end: the grade falls away');
      const px = exit[i - 1]; if (px && pieces[i].gap > 0) { const t = pieces[i].gap / Math.max(600, Math.hypot(px.vx, px.vz)); if (t > 0.9 && !(pieces[i].gap > 5000)) add(i, 'warn', 'long transfer (' + t.toFixed(1) + ' s in the air): needs air control'); }
      for (const w of p.windows || []) { if (w.R) { if (w.r && w.r < 230) add(i, 'warn', 'gate hole under 230 radius: very hard to thread at speed'); } else if ((w.w || 700) < 480 || (w.h || 600) < 440) add(i, 'warn', 'window smaller than 480 x 440: very hard to thread at speed'); }
      if (e.t < 15 && (r.W < 520 || p.windows)) add(i, 'note', 'a hard block inside the first 15 s: with no checkpoints the opening is replayed most, keep it kind');
    }
    for (let i = 2; i < n; i++) { const L = k => pieces[k].L; if (L(i) && L(i - 1) && L(i - 2) && Math.max(L(i), L(i - 1), L(i - 2)) / Math.min(L(i), L(i - 1), L(i - 2)) < 1.08) { add(i, 'note', 'three ramps of nearly the same length in a row: vary them'); i += 2; } }
    return out;
  }
  // ---------- set pieces ----------
  // From the CS surf map study (docs/surf-map-notes.md) and the two long courses. Each is sized for the speed you arrive with (v, u/s); transfers are then fitted to the bot's flight.
  const len = v => Math.max(500, Math.min(40000, Math.round(v / 100) * 100)), round = v => Math.round(v * 1000) / 1000;
  // Z: a zigzag ramp ridden for `secs` seconds after `air` seconds of flight. _skew / _boost are consumed on insert.
  const Z = (v, secs, W, air, o) => Object.assign({ L: len(v * secs), W, zig: true, gap: Math.round(v * air) }, o);
  const SETS = {
    vpairs: { label: 'Switchbacks', tip: 'Three uneven V pairs, narrowing. The bread and butter.', make: v => [Z(v, 3.4, 520, 0.2), Z(v, 2.2, 490, 0.26), Z(v, 2.9, 450, 0.22)] },
    rails: { label: 'Thin rails', tip: 'Narrow and steep: the precision section (surf_japan).', make: v => [Z(v, 3.1, 270, 0.34, { hr: 1.75 }), Z(v, 1.9, 250, 0.3, { hr: 1.85 })] },
    stones: { label: 'Stepping stones', tip: 'Short ramps, quick transfers, a booster in front so everyone arrives fast enough.', make: v => [Z(v, 1.7, 470, 0.3, { _boost: true }), Z(v, 1.05, 420, 0.42), Z(v, 1.4, 400, 0.36), Z(v, 0.95, 400, 0.46)] },
    spokes: { label: 'Spokes', tip: 'Steep ramps, each skewed against the last, like crossing the spokes of a wheel (surf_machine).', make: v => [[1.6, 3], [1.3, 5], [1.45, 3], [1.25, 5], [1.7, 4]].map(([s, k]) => Z(v, s, 470, 0.17, { hr: 1.85, _skew: k })) },
    chute: { label: 'Chute', tip: 'Long, thin, very steep faces, downhill: a speed gift with no room (surf_greatriver).', make: v => [Z(v, 3.6, 320, 0.26, { hr: 1.96, s0: 0.07, s1: 0.06 })] },
    pipe: { label: 'Quarter pipe', tip: 'Starts steep and eases flat: a big, safe speed jump (surf_machine).', make: v => [{ L: len(v * 3.2), W: 950, s0: round(Math.min(0.62, 1900 / v)), s1: 0.03, gap: Math.round(v * 0.6) }] },
    // you only land on a ramp flatter than your flight: after t seconds of air you fall at about 800 t, so the landing starts a little under that grade
    dive: { label: 'Cliff dive', tip: 'Off a lip, over two seconds of air, a steep landing. The big moment of a course.', make: v => [{ L: len(v * 1.8), W: 700, s0: 0.05, s1: 0.03, gap: Math.round(v * 0.15) }, { L: len(v * 3), W: 1250, s0: round(Math.max(0.3, Math.min(0.75, 0.9 * 800 * 2.5 / v))), s1: 0.05, gap: Math.round(v * 2.5) }] },
    giant: { label: 'Twin giant', tip: 'A very long ramp that dips and rises (surf_10x). Use two in a row.', make: v => [Z(v, 4, 560, 0.2, { s0: round(Math.min(0.11, 420 / v)), s1: -0.015 })] },
    sweep: { label: 'Great sweep', tip: 'A banked curve with a radius that holds your speed. A breather with a view.', make: v => [{ turn: 40, R: Math.max(1500, Math.min(60000, Math.ceil(v * v / 700 / 500) * 500)), W: 600, gap: Math.round(v * 0.16) }] },
    swirl: { label: 'Swirl', tip: 'A wide lead-in, a banked two-turn corkscrew and its landing. Tubes take whatever height you arrive at only from a gentle lead-in.', make: v => [{ L: len(v * 1.4), W: 800, s0: 0.05, s1: 0.04, gap: Math.round(v * 0.16) }, { loop: { R: Math.max(1200, Math.min(3000, Math.round(v * v / 11000 / 100) * 100)), phi: 0.45, bank: 66, turns: 2, W: 750 }, gap: 600 }, { L: len(v * 2.4), W: 950, gap: 800 }] },
    loop: { label: 'Loop', tip: 'Wide lead-in, vertical loop and landing. Needs about 2050 u/s going in.', make: v => [{ L: len(v * 1.4), W: 800, s0: 0.05, s1: 0.04, gap: Math.round(v * 0.16) }, { loop: { R: 1000, phi: 0.45 }, gap: 600 }, { L: 6000, W: 900, gap: 800 }] },
  };
  // splice set `key` into pieces before index `at`, for arrival speed v. ramps: the built course before the insert. Returns the new blocks and which of them want a booster in front.
  function insert(pieces, ramps, at, key, v) {
    const made = SETS[key].make(v), after = pieces[at]; if (after && !after.loop && after.W === undefined && ramps[at]) after.W = ramps[at].W; // widths carry on: keep the block after the set as it was
    let side = ramps[at - 1] ? ramps[at - 1].side : 1; const boosts = [];
    made.forEach((p, k) => { if (p.zig) side = -side; if (p._skew) p.rot = -side * p._skew; if (p._boost) boosts.push(at + k); delete p._skew; delete p._boost; if (!p.loop && !(k && made[k - 1].loop)) p.drop = Math.round((p.gap || 400) * 0.25); });
    pieces.splice(at, 0, ...made); return { made, boosts };
  }
  const nearEnd = (r, q) => Math.hypot(r.ex - q.x, r.ez - q.z) < Math.max(2200, 0.25 * r.L);
  // move one transfer (block i) toward where the rider actually is after leaving block i - 1. F: { exit, ramps } of a bot run of these pieces. Returns how far the drop moved.
  function fitOne(pieces, F, i, damp, fall) {
    const p = pieces[i], before = pieces[i - 1]; if (!p || !before || p.at || p.loop || before.loop) return 0;
    const q = F.exit[i - 1], pr = F.ramps[i - 1], r = F.ramps[i]; if (!q || !r || !nearEnd(pr, q)) return 0;
    // where across the next ramp the flight really arrives (widths and zigzags change this)
    const t = (Math.hypot(pr.ex - q.x, pr.ez - q.z) + (p.gap ?? 480)) / Math.max(600, Math.hypot(q.vx, q.vz)), across = (q.x + q.vx * t - r.sx) * Math.cos(r.h0) - (q.z + q.vz * t - r.sz) * Math.sin(r.h0), frac = Math.max(0.2, Math.min(0.85, 1 - Math.abs(across) / r.W));
    const cur = p.drop ?? Math.round(pr.ey - r.oy), want = fitDrop(q, pr, r, p.gap ?? 480, p.zig, fall, 90, frac), next = Math.max(-1500, Math.min(9000, Math.round(cur + damp * (want - cur))));
    if (Math.abs(next - cur) < 8) return 0; p.drop = next; return Math.abs(next - cur);
  }
  const api = { fitDrop, onLine, doctor, SETS, insert, fitOne, nearEnd };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Solver = api;
})(this);
