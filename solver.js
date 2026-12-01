// What the surf map study and the two long courses taught, as code. Shared by the editor (browser) and tools/course-kit.js (Node). Pure functions on a bot's flight.
//  - Transfers are ballistic: the next ramp must sit where you actually are after the flight (gap about speed x time; the drop follows from how you left).
//  - Windows, boosters and hoops go on the line really flown.
//  - A ramp that falls away faster than you do is never touched; a climbing exit at speed is a ski jump over the next piece.
(function (root) {
  // exit: the rider's last contact state on the previous ramp { x, y, z, vx, vy, vz }. prev / next: built ramps. zig: next piece is a zigzag. Returns the drop that puts the next ramp under the flight.
  function fitDrop(exit, prev, next, gap, zig, fall, margin) {
    const v = Math.max(600, Math.hypot(exit.vx, exit.vz)), left = Math.hypot(prev.ex - exit.x, prev.ez - exit.z), t = (left + gap) / v;
    const y = exit.y + exit.vy * t - 400 * (1 + (fall || 0)) * t * t; // height when you arrive over the start of the next ramp
    return prev.ey - (y - (zig ? 0.7 : 0.5) * next.H - (margin ?? 90)); // zigzags land higher on the face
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
      if (p.turn && v > 0.9 * Math.sqrt(1000 * p.R)) add(i, 'bad', 'curve too tight for ' + Math.round(v) + ' u/s: radius at least ' + Math.ceil(v * v / 800 / 500) * 500);
      if ((p.hr || 1.25) > 1.97) add(i, 'bad', 'steeper than 63 degrees: the contact model fails there');
      if (r.W < 240) add(i, 'warn', 'half-width under 240 is unreadable on a phone at speed');
      if (x && v > 3000 && pieces[i + 1] && !(pieces[i + 1].gap > 4000) && x.vy > 250) add(i, 'warn', 'you leave this block climbing fast: a ski jump over the next one');
      if (x && Math.hypot(r.ex - x.x, r.ez - x.z) > Math.max(2200, 0.3 * r.L)) add(i, 'warn', 'the rider comes off well before the end: the grade falls away');
      const px = exit[i - 1]; if (px && pieces[i].gap > 0) { const t = pieces[i].gap / Math.max(600, Math.hypot(px.vx, px.vz)); if (t > 0.75 && !(pieces[i].gap > 5000)) add(i, 'warn', 'long transfer (' + t.toFixed(1) + ' s in the air): needs air control'); }
      for (const w of p.windows || []) if ((w.w || 700) < 480 || (w.h || 600) < 440) add(i, 'warn', 'window smaller than 480 x 440: very hard to thread at speed');
      if (e.t < 15 && (r.W < 520 || p.windows)) add(i, 'note', 'a hard block inside the first 15 s: with no checkpoints the opening is replayed most, keep it kind');
    }
    for (let i = 2; i < n; i++) { const L = k => pieces[k].L; if (L(i) && L(i - 1) && L(i - 2) && Math.max(L(i), L(i - 1), L(i - 2)) / Math.min(L(i), L(i - 1), L(i - 2)) < 1.08) { add(i, 'note', 'three ramps of nearly the same length in a row: vary them'); i += 2; } }
    return out;
  }
  const api = { fitDrop, onLine, doctor };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Solver = api;
})(this);
