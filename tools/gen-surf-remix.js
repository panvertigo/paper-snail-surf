// Generates four remix stages of classic CS surf maps (levels/remix-*.json). Layouts come from the public map data (see tools/import-surf.js and docs/surf-map-notes.md);
// they are remixes, not copies: the ramp sequence, widths, steepness, grades, gaps and drops are read from the maps, then rescaled to this game
// (Source maps are tight: a 1300 u ramp lasts under a second at 2000 u/s, so lengths x3, widths x1.3, gaps x2; 10x_final is already big: lengths x1.4, widths x0.8).
// usage: node tools/gen-surf-remix.js   then: node tools/check-stage.js levels/remix-river.json
const fs = require('fs');
const g = (L, s0, s1, o) => Object.assign({ L: Math.round(L), s0, s1 }, o);                                  // ramp with start and end grade (tan of the downhill angle)
const t = (deg, R, s0, s1, o) => Object.assign({ turn: deg, R, s0, s1 }, o);                                 // banked arc toward the face you ride
const zg = (L, s0, s1, o) => g(L, s0, s1, Object.assign({ zig: true, gap: 700, drop: 450 }, o));            // transfer to the other face
const ring = (d, y, boost) => ({ d, y, kind: 'hoop', boost });                                                // booster hoop in the flight before a piece
const out = (file, name, src, pieces, extra) => fs.writeFileSync('levels/' + file + '.json', JSON.stringify(Object.assign({ name, author: 'Remix of ' + src, scenery: 'plain', theme0: 0, pull: 0.3, fall: 0, pieces }, extra || {}), null, 1) + '\n');
let V = 1;                                                                                                    // scale of the skill-check gaps, set per map below (env GAP overrides, for tuning)
const gapScale = v => +process.env.GAP || v;

V = gapScale(1.0);
// ---- River Steps (surf_greatriver, Ace Of Spades13): a descending staircase of short steep V-pairs; boosters and drops link them; narrow and flat in the middle, one very steep chute ----
out('remix-river', 'River Steps', 'surf_greatriver (Ace Of Spades13)', [
  g(4500, 0.45, 0.30, { W: 380, hr: 1.65, cp: true, label: '1 Top pair' }), zg(3600, 0.30, 0.30, { hr: 1.65 }), zg(3600, 0.30, 0.25, { hr: 1.65 }),
  zg(3600, 0.25, 0.20, { hr: 1.65, gap: 1500 * V, drop: 1700, rings: [ring(400, 250, 300)] }),                                               // the first step down
  zg(3600, 0.12, 0.10, { W: 300, hr: 1.45, gap: 900, drop: 500, cp: true, label: '2 Narrow reach' }), zg(3600, 0.10, 0.10, { hr: 1.45 }), zg(3600, 0.10, 0.10, { hr: 1.45 }), zg(3600, 0.10, 0.10, { hr: 1.45 }),
  g(4400, 0.62, 0.40, { W: 470, hr: 2.0, gap: 1600 * V, drop: 2800, cp: true, label: '3 The chute', rings: [ring(400, 250, 300)] }), zg(3600, 0.40, 0.20, { W: 420, hr: 1.9 }), zg(3600, 0.20, 0.12, { hr: 1.7 }),
  t(170, 16000, 0.12, 0.10, { zig: true, gap: 900, drop: 600, W: 340, hr: 1.55, cp: true, label: '4 Switchback' }), zg(3800, 0.10, 0.10, { hr: 1.55 }), zg(3800, 0.10, 0.10, { hr: 1.55 }),
  zg(3000, 0.17, 0.15, { W: 310, hr: 1.6, gap: 1200 * V, drop: 1500, cp: true, label: '5 The stair', rings: [ring(300, 250, 300)] }), zg(3000, 0.17, 0.15, { hr: 1.6, gap: 1200 * V, drop: 1500 }),
  zg(3000, 0.17, 0.15, { hr: 1.6, gap: 1200 * V, drop: 1500 }), zg(4500, 0.12, 0.06, { hr: 1.6 }),
]);

V = gapScale(1.6);
// ---- Japan Remix (surf_japan_v2, Monkey Die): long fast pairs carried by a huge booster, then hair-thin steep rails, stepping stones over gaps, a funnel and the way home ----
out('remix-japan', 'Japan Remix', 'surf_japan_v2 (Monkey Die)', [
  g(7000, 0.45, 0.15, { W: 540, hr: 1.6, cp: true, label: '1 Long pair', rings: [] }), t(19, 40000, 0.10, 0.07, { zig: true, hr: 1.6 }), zg(9000, 0.07, 0.07, { W: 540, hr: 1.6 }),
  zg(8000, 0.03, 0.03, { W: 300, hr: 2.0, gap: 900, drop: 300, cp: true, label: '2 Rails', rings: [ring(300, 200, 400)] }), zg(8000, 0.03, 0.03, { hr: 2.0 }), zg(8000, 0.03, 0.03, { hr: 2.0 }),
  zg(2600, 0.02, 0.02, { W: 300, hr: 1.2, gap: 1000 * V, drop: 150, cp: true, label: '3 Stepping stones' }), zg(2600, 0.02, 0.02, { hr: 1.2, gap: 1000 * V, drop: 150 }), zg(2600, 0.02, 0.02, { hr: 1.2, gap: 1000 * V, drop: 150 }),
  zg(2600, 0.02, 0.02, { hr: 1.2, gap: 1000 * V, drop: 150 }), zg(2600, 0.02, 0.02, { hr: 1.2, gap: 1000 * V, drop: 150 }), zg(2600, 0.02, 0.02, { hr: 1.2, gap: 1000 * V, drop: 150 }),
  zg(4500, 0.10, 0.10, { W: 340, hr: 1.75, cp: true, label: '4 Funnel' }), zg(4500, 0.10, 0.10, { hr: 1.75 }), zg(4500, 0.10, 0.10, { hr: 1.75 }), zg(4500, 0.10, 0.10, { hr: 1.75 }),
  t(180, 22000, 0.05, 0.05, { zig: true, gap: 900, drop: 600, W: 380, hr: 1.5, cp: true, label: '5 The way home' }), zg(9000, 0.04, 0.04, { hr: 1.5 }), zg(9000, 0.04, 0.04, { hr: 1.5 }), zg(9000, 0.04, 0.02, { hr: 1.5 }),
]);

V = gapScale(1.0);
// ---- Machine Remix (surf_machine, Z-machine): one enormous curved descent, a narrowing funnel, a wheel of steep spokes, parallel rails ----
out('remix-machine', 'Machine Remix', 'surf_machine (Z-machine)', [
  g(9000, 0.70, 0.10, { W: 560, hr: 1.6, cp: true, label: '1 Great descent' }), zg(5000, 0.10, 0.08, { W: 560, hr: 1.6 }),
  zg(8000, 0.16, 0.10, { W: 480, hr: 1.25, gap: 700, drop: 450, cp: true, label: "2 Funnel" }), zg(7000, 0.12, 0.10, { W: 420, hr: 1.25, rot: -12 }), zg(6000, 0.10, 0.10, { W: 360, hr: 1.25, rot: 12 }),
  zg(4000, 0.40, 0.30, { W: 380, hr: 1.8, rot: 15, gap: 900 * V, drop: 600, cp: true, label: '3 Spokes' }), zg(4000, 0.40, 0.30, { hr: 1.8, rot: -25, gap: 900 * V, drop: 600 }),
  zg(4000, 0.40, 0.30, { hr: 1.8, rot: 25, gap: 900 * V, drop: 600 }), zg(4000, 0.40, 0.30, { hr: 1.8, rot: -15, gap: 900 * V, drop: 600 }),
  zg(7000, 0.10, 0.10, { W: 380, hr: 1.6, cp: true, label: '4 Rails' }), zg(7000, 0.10, 0.10, { hr: 1.6 }), zg(7000, 0.10, 0.10, { hr: 1.6 }),
  zg(6000, 0.12, 0.05, { W: 420, hr: 1.5, cp: true, label: '5 Exit' }), zg(6000, 0.05, 0.05, { hr: 1.5 }),
]);

V = gapScale(1.45);
// ---- 10x Remix (surf_10x_final, Wof-): big wide ramps; twin giants that dip and rise, wide flat pairs that starve you of speed, a steep slide, two U-turns, a ladder ----
out('remix-10x', '10x Remix', 'surf_10x_final (Wof-)', [
  g(5000, 0.60, 0.12, { W: 560, hr: 1.65, cp: true, label: '1 Twin giants' }), zg(8000, 0.30, 0.02, { W: 560, hr: 1.65 }), zg(8000, 0.02, 0.25, { W: 520, hr: 1.65 }), zg(4000, 0.12, 0.12, { W: 520, hr: 1.65 }),
  zg(2600, 0.04, 0.04, { W: 700, hr: 1.3, gap: 500 * V, drop: 400, cp: true, label: '2 Wide stairs' }), zg(2600, 0.04, 0.04, { W: 700, hr: 1.3, gap: 500 * V, drop: 400 }), zg(2600, 0.04, 0.04, { W: 700, hr: 1.3, gap: 500 * V, drop: 400 }), zg(2600, 0.04, 0.04, { W: 700, hr: 1.3, gap: 500 * V, drop: 400 }),
  g(3300, 0.60, 0.55, { W: 640, hr: 1.7, gap: 1800 * V, drop: 2500, cp: true, label: '3 The slide' }), zg(3300, 0.55, 0.40, { W: 600, hr: 1.7 }),
  t(90, 12000, 0.10, 0.10, { zig: true, W: 760, hr: 1.7, cp: true, label: '4 The square' }), t(90, 12000, 0.10, 0.10, { zig: true, hr: 1.7 }), t(90, 12000, 0.10, 0.10, { zig: true, hr: 1.7 }),
  zg(3000, 0.30, 0.30, { W: 520, hr: 1.7, gap: 1000, drop: 800, cp: true, label: '5 The ladder' }), zg(3000, 0.30, 0.30, { hr: 1.7 }), zg(3000, 0.30, 0.25, { hr: 1.7 }), zg(4500, 0.2, 0.08, { hr: 1.6 }),
]);
