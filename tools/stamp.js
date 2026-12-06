// Writes the current local time into the on-screen build label in index.html (bottom right). Run before each commit: node tools/stamp.js
// Also refreshes the leaderboard's physics copy and hash (tools/board-build.js): if the physics changed, it says so, and the board function must be redeployed.
const fs = require('fs'), f = process.argv[2] || 'index.html', d = new Date(), p = n => String(n).padStart(2, '0');
{ // syntax check first (build #249 shipped a stray 'else' and the game would not load): every inline script of the page, music.js and editor.js. Stops before stamping.
  const vm = require('vm'), src = fs.readFileSync(f, 'utf8'), bad = [];
  [...src.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/g)].forEach((m, i) => { try { new vm.Script(m[1], { filename: f + ' script ' + i }); } catch (e) { bad.push(f + ' script ' + i + ': ' + e.message); } });
  for (const j of ['music.js', 'editor.js']) if (fs.existsSync(j)) try { new vm.Script(fs.readFileSync(j, 'utf8'), { filename: j }); } catch (e) { bad.push(j + ': ' + e.message); }
  if (bad.length) { console.error('SYNTAX ERROR, not stamped:\n' + bad.join('\n')); process.exit(1); }
}
const t = `${p(d.getMonth() + 1)}/${p(d.getDate())}/${String(d.getFullYear()).slice(2)} ${p(d.getHours())}:${p(d.getMinutes())}`; // short (Jeffry 2026-12-05): v.291 12/05/26 18:40
let n = ''; try { n = 'v.' + (+require('child_process').execSync('git rev-list --count HEAD').toString().trim() + 1) + ' '; } catch (e) {}
const s = fs.readFileSync(f, 'utf8');
let o = s.replace(/(<div id="build">)[^<]*(<\/div>)/, `$1${n}${t}$2`);
if (f === 'index.html') { const { hash } = require('./board-build.js'); o = o.replace(/const PHYS_HASH = '[^']*'/, `const PHYS_HASH = '${hash}'`); if (!s.includes(`const PHYS_HASH = '${hash}'`)) console.log('physics changed: hash', hash, '- redeploy: npx supabase functions deploy board --no-verify-jwt --project-ref pgudahghhjjccijfeldy --use-api'); }
if (o !== s) fs.writeFileSync(f, o);
console.log('build stamp', n + t);
