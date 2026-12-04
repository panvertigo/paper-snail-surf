# Paper Snail Surf

iPhone game capturing the joy of CS:GO surfing. Owner: Jeffry (knows CS surf well; don't over-explain basics). Jeffry develops on Windows (no Mac): test on iPhone via a hosted HTTPS build in Safari; native iOS builds need a cloud Mac build service or a Mac.

## How to work
- Extremely concise and direct. No em dashes. Quantify (hours, probabilities, tradeoffs).
- Ask before assuming intent. Simplest solution first; no unrequested abstractions.
- Don't touch unrelated code. Flag uncertainty explicitly.
- Point out second-order effects and long-term risks. Challenge assumptions.
- Commit after each completed step.
- Design taste (Jeffry): strongly prefers ASYMMETRY. No perfect distributions, regular spacing or repeating patterns in visuals, level layout or timing (no even spacing, no mirrored halves, no uniform grids, no lockstep cycles). Aim for uneven, organic, semi-random placement that still feels intentional. Golden-ratio or other low-discrepancy sequences are still too regular if they read as a pattern; add real irregularity (uneven clusters, gaps, varied scale).

- Visual rule: never stack many overlapping low-alpha translucent layers (haze, mist, cloud sprites, glow discs). Phone GPUs round each 8-bit blend, so they show colored speckle/splotches that headless renders do NOT show (seen 3 times: Transit clouds, Transit mist, Ink fog). Use few, large, higher-alpha shapes, fade layers out near the camera, keep one tint per overlapping group. Also never build soft sprite textures with a 2D canvas gradient (iOS un-premultiplies canvas alpha on upload: coloured noise); use DataTexture (see glowTexA). Exception: where the speckled look is deliberate (e.g. Level 5).

## Files
- index.html: the whole game (three.js r128 from cdnjs). Physics lives between `// ==PHYSICS START==` and `// ==PHYSICS END==` and is shared verbatim with the verifier. Stages are the STAGES list inside buildCourse().
- verifier/: headless Node course checker (no deps). harness.js loads the physics block; input goes through `cmd {turn, touch, key}` once per tick. README.md logs every version's results; append a line for each physics or stage change.
  - `node verifier/sim.js index.html` and `node verifier/extra.js index.html`
  - Pick a level: `LVL=2 node -r ./verifier/lvl.js verifier/sim.js index.html` (default level 1)
- verifier/golden.js: golden replay regression (`check` must pass before committing refactors, input or stage changes. For an INTENTIONAL physics change, `check` will fail by design: re-run `record`, regenerate racers, and log it in verifier/README.md. A playtest build may be pushed with goldens stale if README says so; re-record before the next normal commit).
- tools/: one-off analysis scripts (air-strafe-gain.js, fall-map.js = where bots fall + no-air-control test, checkpoint-splits.js). Same usage as the verifier.
- docs/surf-map-notes.md: what makes surf maps interesting, from real map data. The three direct ports were tried and dropped on 2026-12-01 (unreadable, not fun); only their ideas live on (solver.js set pieces). The port pipeline is in git history (commit 101c470).
- solver.js: shared by the editor and Node: transfer fitting, set pieces, course doctor. tools/test-sets.js checks every set piece lands.
- worlds.js: transforming scenery ('undertow', 'lanterns') and the Ink well ('vortex'), window frames, landing lights.
- tools/course-kit.js + gen-undertow.js / gen-lanterns.js: describe pieces by speed, the kit solves slopes and drops. verifier/riders.js + tools/check-stage.js: judge a course start to finish.
- docs/stage-transit.md, docs/stage-ink.md: the Transit, and the Ink well (look decisions, rules learned, open items). tools/shots/: render checks.
- Leaderboard (docs/leaderboard.md): Supabase project paper-snail-surf; the Edge Function supabase/functions/board replays every submitted run with a copy of the physics block (tools/board-build.js, run by stamp.js). After ANY physics change, redeploy it (command in the doc) or every submit fails as "old version".
- docs/roadmap.md: current state, next steps, open questions. Read it first.
- docs/decisions.md: decisions, measurements, feature plan, art direction. Read it before proposing design changes.
- docs/courses.md: where levels live (built-in vs your courses vs files vs links) and the editor's New / Copy / Save flow.
- docs/music-notes.md: the music system (engine, linear/hybrid policy, Jeffry's splicing rules, how to add a song). docs/performance-notes.md: measurements and the ?perf / ?lite switches.
- music.js (engine; the five level songs play whole from music/full/, see docs/music-notes.md 'Full songs'), music/*.json (manifests), tools/cut-music.py (cuts loops, tames harsh bands: `python tools/cut-music.py <song>`), tools/music-sim.py (policy simulation with guessed player groups), editor.js (level editor at #edit).

## Levels (2026-12-01)
Menu: Intro (the Transit, levels/intro.json), Undertow (levels/undertow.json, scenery 'undertow'), Lantern Rise (levels/lanterns.json, scenery 'lanterns'), Ink (levels/ink.json, ink-hard.json, ink-brutal.json: Normal / Hard / Brutal row in settings; PRESET=hard node tools/gen-ink.js then node tools/regate.js ink-hard; remade 2026-12-02 as a spiral well, scenery 'vortex', docs/stage-ink.md) and Level 5 (Grand descent, built in). docs/stage-long-courses.md covers Undertow and Lantern Rise. Generators (gen-intro / gen-ink / gen-undertow / gen-lanterns) overwrite editor edits: after Jeffry's first hand edit of a course, the editor is the source of truth and its generator is retired.
Design taste (Jeffry): the game's value is vibes and the sensation of speed. Courses may run long (1 to 2 minutes, average finish about 2:00), scenic, themed, difficult, with scenery that transforms during the run. Few LONG ramps and big sweeping curves, not many similar short ramps; Level 5 is a favourite; an intro should be easy and downhill. Palette: one dominant plus one or two complements (not a monochrome wash, not oppressive darks). Transfers happen at ramp ends (auto-push forbids switching ramps mid-ramp).
- Chrome on Jeffry's computer (real GPU, real window): when a check needs it (headless SwiftShader misses it, or Jeffry reports something headless cannot reproduce), use the claude-in-chrome tools: load them with ToolSearch, call tabs_context_mcp first, open a NEW tab (never reuse his tabs), test the hosted build (https://panvertigo.github.io/paper-snail-surf/#file-intro, add ?perf=1 for stats), close the tab after. If the tools are not connected, tell Jeffry to open Chrome with the extension and ask again; do not loop on failures.
- You must SEE a render before tuning visuals: tools/shots/ (headless Chrome, README inside). It does not show phone-only artefacts (speckle); ask Jeffry to check those on the phone.

## Locked decisions (change only with Jeffry's OK)
- Controls: one finger. Auto-push into the ramp face is always on during ramp contact. Swipe left/right = turn (0.011 rad/px). Settings: swipe acceleration slider 0-300 percent (extra turn per pixel at full flick speed; default 150 = fast flicks turn 2.5x; 0 = off). The joystick mode was removed from the menu (code left dormant). Double tap (two short still taps within 350 ms) or B/space = rocket (4.5 s burn, one use per 20 s, flame behind the snail, no sound). In the air, finger down = strafe toward last swipe direction; lift = fly straight. The lean (pitch) control is retired; the snail's nose follows its flight path by itself.
- Physics: Source-style air accel (sv_airaccelerate fixed at 400 for everyone since 2026-12-03, no setting: one leaderboard per course), gravity 800, air wishspeed cap 30, fixed 100 Hz tick, deterministic. Frictionless; speed comes from altitude lost plus strafe gains.
- Ramps: ~51 deg faces (H = 1.25 W). Base half-width 460, finales narrow to 310 (Level 1 uses 700, landing 1000).
- NO CHECKPOINTS (2026-12-01): every run goes start to finish. A fall returns you to the start (one touch), the song keeps playing. Stage key `look` (default 12) = how many pieces ahead you may still land on before a fall counts; a stacked spiral uses 2, else you can plunge down the middle. HUD shows percent of course and your furthest reach; times set with a flying start never count.
- Sector times (toggle in settings, on by default): two timing lines at ramp ends split a course in three of roughly similar time (timing only, never a respawn). Purple = your fastest ever for that sector (any attempt), green = faster than your best run's (the ghost's) sector, yellow = other, including the first time. Saved per course in surf_sect_L*, dropped if the course changes shape. (Revised 2026-12-04: purple = faster than the fastest anyone has ever done that sector on the leaderboard (offline or no board: your own best ever); green = your own best ever for that sector; yellow = slower. The server times every checked finish's sectors with the shared ==SECTORS== block in index.html and keeps each player's best per sector, table sector_best.) Other snails: tools/make-field.js <name> records finishing bots to levels/<name>.field.json; each run deals 1 to 3 of them to every sector at random, they fade in at that sector's line and play in step with you (cosmetic; the ghost toggle hides them).
- Course rules: turns are analytic arcs, always banked toward the face being ridden. Zigzag transfers shift 0.75 W so you land on the face that faces you. The opening 15 s stays kind (it is replayed most). Anything solid is a round gate (2026-12-02, replaced the yellow box frames): opal / mother-of-pearl, opaque, colours rolling with the view angle, ink edge; scenery never looks like that. Gate kinds: hole off the lazy line, solid disc to go round, swinging disc, rising and falling hole (tools/regate.js places them from real bot flights; tools/test-gates.js checks the collider). The finish pad only counts from the last three ramps (a stacked course cannot be won by dropping down the middle). Falling must always end the run quickly and the landing must be readable (the ported maps failed on both).
- Camera: third person, high and far (back 700, up 850, scaled by the camera-distance setting, default 50%). Avatar: cute paper snail. Speed FX: slime trail, wind streaks, FOV kick, eye stalks blow back.
- Art scale: start inside an apartment, courses through its rooms, everything huge; outside views are rare. Level 5 (sky descent) is a later level. See docs/roadmap.md (Art direction).
- Business: Trackmania model (timed stages, medals, ghosts, user maps, seasons). Cosmetics only, never pay-to-win.

## Hard-won learnings
- Inside the PHYSICS block never use Math.sin/cos/atan2/hypot/pow/exp (engines differ in the last bit, so replays diverge across devices). Use dsin/dcos/datan2/dhypot (+ - * / sqrt only). Open determinism.html on the iPhone after physics changes.
- "Strafe follows swipe" on ramps was mathematically broken (couldn't correct oversteer). Fixed by auto-push.
- Chained straight segments as curves made seams that pushed riders over the ridge. Use true arcs.
- Banked turns hold only up to v ~ sqrt(1000 R) at this bank. Long downhill runs need climbs to bleed speed.
- Transfers that require drifting outward (away from the ridge you're on) are impossible at speed.
- Third person needs a contact shadow, anticipatory lean, and render interpolation (120 Hz) or landings feel snappy.
- Falls are detected 900 below the lower of the last-touched and next ramp bases (so big drops aren't falls).
- You only land on a ramp flatter than your flight (about 800 t / v after t seconds of air). A climbing exit above 3000 u/s is a ski jump over the next piece.
- The bots barely feel ramp width; they feel long transfers, windows and skewed ramps. Judge difficulty by riding.
- Never build a per-piece texture or geometry inside a loop that runs for every ramp piece: one paper texture per piece caused slow loads and probable crashes on phones. Share them.
- three.js draws opaque objects before transparent ones whatever the renderOrder: the sky layers (stars, moon, hills) must all be opaque or they draw in front of each other. Mountains are opaque with an alpha cutout so ramps draw over them.
- A `//` comment in the middle of a one-line statement swallows the rest of the line (this broke the build three times). Put comments on their own line or use /* */ in generated code.
- A desktop GPU is 10-20x faster than an iPhone: desktop timings only show proportions. Use `?perf=1` on the phone.
- Music: every change of section lands on a phrase line, never immediately; see docs/music-notes.md before touching music.js.

## v1 scope
3 stages, friend ghosts, friend leaderboards (Game Center). User-made maps in v2.
- Snail voice (2026-12-03): Jeffry's recordings in voice/raw/ (not in git: private takes with talk and giggles), cut into voice/<kind><n>.m4a + voice/voice.json by `python tools/voice-seg.py voice/raw segs.json` then `python tools/voice-cut.py segs.json voice/raw voice` (needs `pip install imageio-ffmpeg numpy`). Kinds: start, land, air, speed, gate, rocket, fall, finish. Voice.play(kind) in music.js; hooks in index.html (voiceTick / voiceFrame, fail, finish, landing squash). Played as a small squeaky snail (pitch up about 5 semitones, thin, -11 dB, in Voice.play). Jeffry's cutting tool: tools/voice-cutter.html (open it on the desktop, drop voice/raw/wav/*.wav, draw takes, Save cuts JSON -> voice/raw/voice-cuts.json, then voice-cut.py with that file). TESTING mode: every event speaks; release needs a cooldown (~3 s) and a chance per event. Bump music.js?v= when music.js changes (Safari caches it).
