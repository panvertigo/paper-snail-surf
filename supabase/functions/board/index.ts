// @ts-nocheck
// Leaderboard server. POST JSON { op, ... }:
//   claim  { key, tag }  -> { tag }   ties a typed name to a phone's secret code, forever (the code is the recovery code: typing it on another phone brings the name back)
//   whoami { key }       -> { tag }   (null when the code has no name yet)
//   submit { key, course, ch, ph, aa, yaw, t, f } -> { ms, rank, total, best }
//   migrate { key, from } -> { moved, kept, bad }   after a physics change: replays every run of physics `from` with the new physics onto the new boards
//     The run is replayed here with the game's own physics (physics.js, copied from index.html by tools/board-build.js) and the time comes from that replay, never from the phone.
//     course: a levels/<name>.json file name, or 'L5' (built in). ch: hash of the course file, ph: physics hash; both must match what is live, else the phone is out of date.
//     yaw: heading at the first tick (you may turn before the start). t: turn per tick (radians x 1e5, integers), f: per tick (touch+1) + 3*(key+1) + 9*boost; both run-length coded: v, or [v, n] for n repeats.
// Deploy: npx supabase functions deploy board --no-verify-jwt --project-ref pgudahghhjjccijfeldy
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { makeSim, PHYS, sectLinesOf, sectPassed } from './physics.js';

const db = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'));
const SITE = 'https://panvertigo.github.io/paper-snail-surf/';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type, apikey, authorization, x-client-info', 'access-control-allow-methods': 'POST, OPTIONS' };
const out = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json' } });
const MAX_TICKS = 60000, START_DROP = 1600; // 10 minutes; START_DROP as in index.html toStart()
// Names: 2 to 12 letters, digits, space, _ or -; a short blocklist (substring, case and leet folded).
const BAD = ['fuck', 'shit', 'cunt', 'nigg', 'fag', 'rape', 'nazi', 'hitler', 'whore', 'slut', 'dick', 'cock', 'pussy', 'bitch', 'retard', 'kike', 'spic', 'chink', 'tranny', 'porn', 'anal', 'penis', 'vagina', 'cum', 'jizz', 'twat', 'wank'];
function okTag(t) {
  if (typeof t !== 'string' || !/^[A-Za-z0-9_\- ]{2,12}$/.test(t) || t.trim() !== t || /  /.test(t)) return false;
  const s = t.toLowerCase().replace(/[0]/g, 'o').replace(/[1!]/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's').replace(/7/g, 't').replace(/[^a-z]/g, '');
  return !BAD.some(w => s.includes(w));
}
async function sha(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('surf:' + s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
function fnv(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); }
function rle(a) { const o = []; for (let i = 0; i < a.length;) { let j = i; while (j < a.length && a[j] === a[i]) j++; o.push(j - i > 1 ? [a[i], j - i] : a[i]); i = j; } return o; }
function unrle(a) { const o = []; if (!Array.isArray(a)) return null; for (const x of a) { if (Array.isArray(x)) { const [v, n] = x; if (!Number.isInteger(v) || !Number.isInteger(n) || n < 1 || o.length + n > MAX_TICKS) return null; for (let i = 0; i < n; i++) o.push(v); } else if (Number.isInteger(x)) { o.push(x); if (o.length > MAX_TICKS) return null; } else return null; } return o; }

const courseCache = new Map(); // name -> { at, text }
async function course(name) {
  const c = courseCache.get(name); if (c && Date.now() - c.at < 60000) return c.text;
  const r = await fetch(SITE + 'levels/' + name + '.json?b=' + Math.floor(Date.now() / 60000)); if (!r.ok) return null;
  const text = await r.text(); courseCache.set(name, { at: Date.now(), text }); return text;
}
async function limited(who, max, mins) { // true when `who` made more than max requests in the last mins minutes
  const since = new Date(Date.now() - mins * 60000).toISOString();
  const { count } = await db.from('hits').select('*', { count: 'exact', head: true }).eq('who', who).gte('at', since);
  await db.from('hits').insert({ who });
  if (Math.random() < 0.02) await db.from('hits').delete().lt('at', new Date(Date.now() - 86400000).toISOString());
  return (count || 0) >= max;
}

async function saveSectors(board, kh, sect, src) { // your best of each sector on this board (the game shows purple when you beat the fastest of everyone's)
  const { data: old } = await db.from('sector_best').select('s, cs').eq('board', board).eq('key_hash', kh);
  const have = {}; for (const o of old || []) have[o.s] = o.cs;
  const rows = sect.map((cs, s) => ({ board, s, key_hash: kh, cs, src, created_at: new Date().toISOString() })).filter(o => o.cs > 0 && (have[o.s] === undefined || o.cs < have[o.s]));
  if (rows.length) await db.from('sector_best').upsert(rows);
}
function replay(stage, level, aa, yaw, T, F, early = false) { // early (migrate only): a run may finish before its last input (a bigger finish); it is cut there // -> { ms, ticks, ghost, sect } or { err }. sect: the three sector times in hundredths, timed exactly as the game's sectTick does
  globalThis.SURF_LEVEL = level; globalThis.SURF_STAGE = stage;
  const G = makeSim(); G.P.airaccel = aa; G.spawnOn(0);
  if (!G.stageMeta().dsts) G.pos.y += START_DROP; // same start as toStart() in the game
  G.setYaw(yaw);
  const ghost = []; let n = 0; const SL = sectLinesOf(G.ramps, G.stageMeta()), cross = [];
  for (let i = 0; i < T.length; i++) {
    const f = F[i]; G.cmd.turn = T[i] / 1e5; G.cmd.touch = f % 3 - 1; G.cmd.key = Math.floor(f / 3) % 3 - 1; G.cmd.boost = f >= 9 ? 1 : 0;
    G.step(); const s = G.state();
    if (s === 'done') { if (i !== T.length - 1 && !early) return { err: 'finished early' }; const sect = SL.length === 2 && cross.length === 2 ? [cross[0], cross[1] - cross[0], i - cross[1]] : null; return { ms: i * 10, ticks: i + 1, cut: i + 1, ghost, sect }; }
    if (s !== 'run') return { err: 'fell at tick ' + i };
    if (cross.length < SL.length && sectPassed(G.ramps, SL[cross.length], G.lastTouched(), G.pos)) cross.push(i + 1); /* the game's clock reads (i + 1) ticks here */
    if (++n % 10 === 0) { const c = G.contact() || [0, 1, 0]; ghost.push(Math.round(G.pos.x), Math.round(G.pos.y), Math.round(G.pos.z), Math.round(c[0] * 100), Math.round(c[1] * 100), Math.round(c[2] * 100)); }
  }
  return { err: 'did not finish' };
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return out({ error: 'POST only' }, 405);
  let q; try { q = await req.json(); } catch { return out({ error: 'bad json' }, 400); }
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
  if (await limited('ip:' + (await sha(ip)).slice(0, 16), 120, 10)) return out({ error: 'slow down' }, 429);
  if (typeof q.key !== 'string' || !/^[A-Z2-9]{12}$/.test(q.key)) return out({ error: 'bad key' }, 400);
  const kh = await sha(q.key);
  if (q.op === 'whoami') { const { data } = await db.from('players').select('tag, trusted').eq('key_hash', kh).maybeSingle(); return out({ tag: data ? data.tag : null, trusted: !!(data && data.trusted) }); }
  if (q.op === 'import') { // a trusted player's best saved before the leaderboard: time and ghost track as the phone has them (unchecked)
    const { data: me } = await db.from('players').select('tag, trusted').eq('key_hash', kh).maybeSingle(); if (!me || !me.trusted) return out({ error: 'not allowed' }, 403);
    const g = q.ghost; if (!Number.isInteger(q.ms) || q.ms < 1000 || q.ms > 3600000 || ![150, 400, 800].includes(q.aa) || !Array.isArray(g) || g.length % 6 || g.length > 36000 || !g.every(Number.isInteger)) return out({ error: 'bad import' }, 400);
    if (typeof q.course !== 'string' || !/^([a-z0-9-]{1,40}|L5)$/.test(q.course) || typeof q.ch !== 'string' || q.ch.length > 12) return out({ error: 'bad course' }, 400);
    const board = q.course + '|' + q.ch + '|' + PHYS + '|' + q.aa;
    const { data: old } = await db.from('runs').select('ms').eq('board', board).eq('key_hash', kh).maybeSingle();
    if (!old || q.ms < old.ms) { const { error } = await db.from('runs').upsert({ board, key_hash: kh, ms: q.ms, ticks: Math.round(q.ms / 10) + 1, replay: null, ghost: g, src: 'import', created_at: new Date().toISOString() }); if (error) return out({ error: 'could not save' }, 500); }
    const { data: rk } = await db.rpc('board_rank_of', { b: board, t: me.tag }); const row = rk && rk[0] || {};
    return out({ ms: row.ms, rank: row.rank, total: row.total, board });
  }
  if (q.op === 'migrate') { // after a physics change: every run on the old physics' boards is replayed with the new physics and carried over with the time that replay gives (idempotent, nothing typed is trusted). Imported runs (no inputs) carry over unchanged.
    if (typeof q.from !== 'string' || !/^[a-z0-9]{3,12}$/.test(q.from) || q.from === PHYS) return out({ error: 'bad from' }, 400);
    if (await limited('migrate', 20, 60)) return out({ error: 'slow down' }, 429);
    const { data: rows } = await db.from('runs').select('board, key_hash, ms, ticks, replay, ghost, src').like('board', '%|' + q.from + '|%').limit(5000);
    let moved = 0, kept = 0, bad = 0; const errs = [];
    for (const r0 of rows || []) {
      const [c, ch, , aa] = r0.board.split('|'), board = c + '|' + ch + '|' + PHYS + '|' + aa;
      let row = null;
      if (r0.replay) {
        let stage, level; if (c === 'L5') { level = 5; stage = undefined; } else { const text = await course(c); if (!text) { bad++; continue; } stage = JSON.parse(text); level = 'custom'; if (fnv(JSON.stringify(stage)) !== ch) { bad++; continue; } }
        const T = unrle(r0.replay.t), F = unrle(r0.replay.f); if (!T || !F) { bad++; continue; }
        const r = replay(stage, level, +aa, r0.replay.yaw, T, F, true); if (r.err) { bad++; errs.push(r.err); continue; }
        row = { board, key_hash: r0.key_hash, ms: r.ms, ticks: r.ticks, replay: { yaw: r0.replay.yaw, t: rle(T.slice(0, r.cut)), f: rle(F.slice(0, r.cut)) }, ghost: r.ghost, src: 'replay' }; if (r.sect) await saveSectors(board, r0.key_hash, r.sect, 'replay');
      } else row = { board, key_hash: r0.key_hash, ms: r0.ms, ticks: r0.ticks, replay: null, ghost: r0.ghost, src: r0.src };
      const { data: old } = await db.from('runs').select('ms').eq('board', board).eq('key_hash', r0.key_hash).maybeSingle();
      if (!old || row.ms < old.ms) { const { error } = await db.from('runs').upsert(Object.assign(row, { created_at: new Date().toISOString() })); if (error) { bad++; continue; } moved++; } else kept++;
    }
    return out({ moved, kept, bad, of: (rows || []).length, errs: errs.slice(0, 5) });
  }
  if (q.op === 'claim') {
    const { data: me } = await db.from('players').select('tag').eq('key_hash', kh).maybeSingle(); if (me) return out({ tag: me.tag }); // already named: names are forever
    if (!okTag(q.tag)) return out({ error: 'name not allowed' }, 400);
    const { error } = await db.from('players').insert({ key_hash: kh, tag: q.tag });
    if (error) return out({ error: error.code === '23505' ? 'name taken' : 'could not save' }, error.code === '23505' ? 409 : 500);
    return out({ tag: q.tag });
  }
  if (q.op === 'submit') {
    if (await limited('k:' + kh.slice(0, 16), 30, 10)) return out({ error: 'slow down' }, 429);
    const { data: me } = await db.from('players').select('tag').eq('key_hash', kh).maybeSingle(); if (!me) return out({ error: 'no name' }, 400);
    if (q.ph !== PHYS) return out({ error: 'old version: reload the game' }, 409);
    if (![150, 400, 800].includes(q.aa) || typeof q.yaw !== 'number' || !isFinite(q.yaw)) return out({ error: 'bad run' }, 400);
    let stage, level;
    if (q.course === 'L5') { level = 5; stage = undefined; if (q.ch !== '-') return out({ error: 'bad course' }, 400); }
    else { if (typeof q.course !== 'string' || !/^[a-z0-9-]{1,40}$/.test(q.course)) return out({ error: 'bad course' }, 400);
      const text = await course(q.course); if (!text) return out({ error: 'unknown course' }, 404);
      stage = JSON.parse(text); level = 'custom'; if (fnv(JSON.stringify(stage)) !== q.ch) return out({ error: 'course changed: reload the game' }, 409); }
    const T = unrle(q.t), F = unrle(q.f); if (!T || !F || T.length !== F.length || !T.length || F.some(x => x < 0 || x > 17)) return out({ error: 'bad run' }, 400);
    const r = replay(stage, level, q.aa, q.yaw, T, F); if (r.err) return out({ error: 'run did not check out (' + r.err + ')' }, 422);
    const board = q.course + '|' + q.ch + '|' + PHYS + '|' + q.aa;
    if (r.sect) await saveSectors(board, kh, r.sect, 'replay'); /* every checked finish counts for the sector bests, PB or not */
    const { data: old } = await db.from('runs').select('ms').eq('board', board).eq('key_hash', kh).maybeSingle();
    if (!old || r.ms < old.ms) { const { error } = await db.from('runs').upsert({ board, key_hash: kh, ms: r.ms, ticks: r.ticks, replay: { yaw: q.yaw, t: q.t, f: q.f }, ghost: r.ghost, src: 'replay', created_at: new Date().toISOString() }); if (error) return out({ error: 'could not save' }, 500); }
    const { data: rk } = await db.rpc('board_rank_of', { b: board, t: me.tag });
    const row = rk && rk[0] || {};
    return out({ ms: r.ms, best: row.ms, rank: row.rank, total: row.total, board, sect: r.sect });
  }
  return out({ error: 'unknown op' }, 400);
});
