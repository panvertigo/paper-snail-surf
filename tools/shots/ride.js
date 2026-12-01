// Screenshots along the steady bot's real line (server.js running). usage: node ride.js <course> <outPrefix> <times,comma> [?query]
const fs = require('fs'), path = require('path'), root = path.resolve(__dirname, '../..'), puppeteer = require('puppeteer-core');
const [, , name, prefix, times, query] = process.argv;
globalThis.SURF_STAGE = JSON.parse(fs.readFileSync(path.join(root, 'levels', name + '.json'))); globalThis.SURF_LEVEL = 'custom';
const mk = require(path.join(root, 'verifier/harness.js')).load(path.join(root, 'index.html')), trial = require(path.join(root, 'verifier/bot.js'))(() => mk());
const want = times.split(',').map(Number), got = [];
trial(400, { hold: 10, tmax: 400, onTick: (G, t) => { if (got.length < want.length && t >= want[got.length]) got.push({ t: want[got.length], p: [G.pos.x, G.pos.y, G.pos.z], v: [G.vel.x, G.vel.y, G.vel.z], yaw: G.g().yaw, lt: G.g().lastTouched }); } });
(async () => {
  const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--no-sandbox', '--window-size=390,844'] });
  const page = await browser.newPage(); await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const logs = []; page.on('console', m => { const t = m.text(); if (/error|warn|GLSL|shader|fail/i.test(t) && !/404/.test(t)) logs.push(m.type() + ': ' + t.slice(0, 900)); }); page.on('pageerror', e => logs.push('PAGEERROR: ' + String(e).slice(0, 400)));
  await page.goto('http://127.0.0.1:8124/index.html' + (query || '') + '#file-' + name, { waitUntil: 'load', timeout: 90000 }); await new Promise(r => setTimeout(r, 5000));
  for (const s of got) {
    await page.evaluate(s => { intro.on = false; showMsg(''); state = 'ready'; mat.wait = false; mat.t = -1; pos.set(...s.p); prevPos.copy(pos); vel.set(...s.v); yaw = s.yaw; lastTouched = s.lt; tRun = s.t; dayP = dayTarget = dayProgress(); camOff.set(Math.sin(s.yaw) * CAM_BACK * zoomD, CAM_UP * zoomD, Math.cos(s.yaw) * CAM_BACK * zoomD); }, s);
    await new Promise(r => setTimeout(r, 3500)); await page.screenshot({ path: `${prefix}${s.t}.png` }); console.log('t', s.t, 'block', s.lt + 1);
  }
  console.log('logs:', logs.slice(0, 8).join('\n') || '(none)'); await browser.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
