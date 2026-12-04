// Shared helpers for the leaderboard tools (the game has its own copy in index.html, the Board block).
const URL = 'https://pgudahghhjjccijfeldy.supabase.co', KEY = 'sb_publishable_FfmPI9OmB0qHfCrtwLyHvg_Kus-hdk2'; // publishable: meant to be public, the tables are closed to it
function fnv(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); }
function rle(a) { const o = []; for (let i = 0; i < a.length;) { let j = i; while (j < a.length && a[j] === a[i]) j++; o.push(j - i > 1 ? [a[i], j - i] : a[i]); i = j; } return o; }
function newKey() { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', b = require('crypto').randomBytes(12); let s = ''; for (const x of b) s += A[x % A.length]; return s; }
async function call(body) { const r = await fetch(URL + '/functions/v1/board', { method: 'POST', headers: { 'content-type': 'application/json', apikey: KEY }, body: JSON.stringify(body) }); return [r.status, await r.json()]; }
async function rpc(fn, args) { const r = await fetch(URL + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { 'content-type': 'application/json', apikey: KEY }, body: JSON.stringify(args) }); return [r.status, await r.json()]; }
module.exports = { URL, KEY, fnv, rle, newKey, call, rpc };
