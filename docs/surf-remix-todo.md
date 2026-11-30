# Surf remixes: status, todos and proposals (2026-11-30)

Built: `levels/remix-river.json` (River Steps), `remix-japan.json` (Japan Remix), `remix-machine.json` (Machine Remix), `remix-10x.json` (10x Remix). Source: `tools/gen-surf-remix.js` (rerun to regenerate). Check: `node tools/check-stage.js levels/remix-<x>.json`, `node tools/map-report.js ...`. Open with `#file-remix-river` etc. or from the menu. No decoration (plain scenery) and no music yet. Credits are in each file's `author`.

## Bot results (100 ms / 300 ms good bot, 30 sloppy bots)
| Map | Time 100 ms | 300 ms | Sloppy finish / clean | Top speed |
|---|---|---|---|---|
| River Steps | 33.7 s, 0 falls | 67.7 s, 1 fall | 2/30, 0 clean | 5067 |
| Japan Remix | clears (gap scale 1.6) | clears | about 30/30 | 4650 |
| Machine Remix | 30.6 s, 0 falls | 50.5 s, 1 fall | 30/30, 28 clean | 4022 |
| 10x Remix | 37.5 s, 0 falls | 41 s, 0 falls | 30/30, 7 clean | 4677 |
Gap scale (`gapScale` in the generator) is tuned per map: Japan breaks at 1.9, 10x needs 1.45 for the 300 ms bot.

## Known weak spots (tune after you play)
- River is very fast (5000+) and hard for sloppy bots; the steep chute and leaps may feel too hard or too fast.
- Japan and Machine are probably too easy for a human: the bots clear them cleanly. The real skill checks (Japan rails W 300 at 63 degrees, stepping stones) need your verdict.
- Lengths, widths and gaps are rescaled by guess (x3, x1.3, x2). They are a first pass, not measured against a human.
- The stages are one continuous course with checkpoints, not separate resets (the maps had teleports). U-turns are banked arcs.
- Machine's 20-spoke wheel is reduced to 4 spokes; 10x has about 80 ramps in the source and the remix uses 17.

## Todos for tomorrow
1. Play the four on the phone, in this order: Machine, 10x, Japan, River. For each stage say: too easy, right, too hard, too fast. I retune from that (the per-stage gap, width, grade and boost knobs are one line each).
2. Phone checks still pending from earlier today: build #207 to #214 (steering at spawn, soft-mist arrival and speckle, bird flock performance with `?perf=1`, music loudness, camera clipping at corners).
3. Re-record the golden replays and racers (stale since the `airTrack` physics change) before the next normal physics or stage commit.

## Proposals (pick any)
A. **Speed cap per stage** (physics change, needs your OK): the real maps cap at 3500 per axis. It would keep River and Machine at designed speeds and make leaps predictable. Alternative without physics: lower the grades (cheap, a few minutes per map).
B. **Booster pad piece** (physics change): a box that adds speed every tick, as in the maps. Today the remixes use boost hoops. Costs about 1 session, makes stage starts feel like the originals.
C. **Stage select and per-stage timer**: the maps are stage-based and your original goal is Trackmania-style. About 1 session.
D. **Decoration and palettes**: one palette per map (Machine: brass and amber; Japan: dusk and red; River: teal; 10x: white and indigo), scenery from existing sets. About 1 session for all four.
E. **More ramps per stage / more stages**: Machine's full wheel, more of 10x's 8 stages. Needs a better importer (`tools/import-surf.js` finds ramps but merges some; chain ordering is by hand). 1-2 sessions per map.
F. **Fruits and vegetables**: about 28 and 32 stages each, one idea per stage. Only worth it after C (stage select), with 8 stages each as the first cut.
G. **Human-like bot** to tune difficulty: the 100 ms bot is better than almost any human. Add a bot with 200 ms reaction, swipe noise and finger-length limits, so "clean 30/30" means something.
H. **Mapper credits in the menu** (author line already in files): decide the format before any public share.

My recommendation: 1, then A as a no-physics grade trim, then D and C.
