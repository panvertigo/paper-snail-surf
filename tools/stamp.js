// Writes the current local time into the on-screen build label in index.html (bottom right). Run before each commit: node tools/stamp.js
// Also refreshes the leaderboard's physics copy and hash (tools/board-build.js): if the physics changed, it says so, and the board function must be redeployed.
const fs = require('fs'), f = process.argv[2] || 'index.html', d = new Date(), p = n => String(n).padStart(2, '0');
const t = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
let n = ''; try { n = '#' + (+require('child_process').execSync('git rev-list --count HEAD').toString().trim() + 1) + ' '; } catch (e) {}
const s = fs.readFileSync(f, 'utf8');
let o = s.replace(/(<div id="build">build )[^<]*(<\/div>)/, `$1${n}${t}$2`);
if (f === 'index.html') { const { hash } = require('./board-build.js'); o = o.replace(/const PHYS_HASH = '[^']*'/, `const PHYS_HASH = '${hash}'`); if (!s.includes(`const PHYS_HASH = '${hash}'`)) console.log('physics changed: hash', hash, '- redeploy: npx supabase functions deploy board --no-verify-jwt --project-ref pgudahghhjjccijfeldy --use-api'); }
if (o !== s) fs.writeFileSync(f, o);
console.log('build stamp', n + t);
