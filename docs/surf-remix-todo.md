# Surf map ports: status, how they work, todos (2026-11-30)

Three real ports of classic CS:S surf maps, built from the maps' own geometry (the public viewer data of healeycodes.com/the-math-behind-counter-strike-surfing; kept outside the repo):
`levels/remix-machine.json` (surf_machine, Z-machine), `levels/remix-japan.json` (surf_japan_v2, Monkey Die), `levels/remix-10x.json` (surf_10x_final, Wof-). Credits are in each file's `author`. No decoration, no music.
surf_greatriver was dropped: 62% of it is walkable floor and its "river" is a ground channel with conveyor pushes; this game has no walking. The earlier "lite" remixes are gone.

## What a port is
- The exact triangle mesh (every face). Surf-angle triangles ride as ramps (auto-push, strafing); floors, walls and ceilings are solid. Rendered one-sided, so walls and ceilings between the far camera and the snail vanish.
- The maps' teleports: destinations (stage starts) and trigger boxes. A box that sends you to your own stage's start is a fall; one to another destination starts that stage; config can mark one as the finish.
- Boosters are the maps' push boxes (inside one, your speed along the push is raised to its speed).
- Route gates (green outlines): the maps block skips with invisible player clips that the viewer data does not contain, so each stage has gates you must pass in order before its exit counts.
- Scale: Machine and 10x x1.5, Japan x1.0 (uniform scale keeps every trajectory similar; speeds and times grow by sqrt(k)).

## Bot results (verifier/beam.js, tools/surf-run.js)
| Map | Precise beam (TAS-like, 0.1 s decisions) | Human proxy (0.3 s decisions, 3 turn sizes, 0.15 s reaction), beam 30 / 150 |
|---|---|---|
| Machine | clears, 13.9 s | fails / fails |
| Japan (x1.0) | clears at beam 150 in some runs (30.3 s with the human proxy) | fails / clears 30.3 s |
| 10x | clears, 37.7 s | fails / fails |
So none is trivial; Machine and 10x may be too hard. Your playtest decides; scale (config `k`) is the main dial (bigger = more time to react).

## Port-specific changes (honest list)
- Machine: the three short-loop end lanes and the floor are restarts; the finish is the long loop's end teleport (after the curved chain). Gates: funnel, south cluster, face 38, face 58.
- Japan: stage 1 east descent to the cliff, stage 2 the west tower; finish = the tower's end teleports. Gates on the main pairs, the cliff and three tower levels.
- 10x: three stages (south row, middle row, north row). Stage 1's own exit sits in a near-zero gap under the last floating prism, so reaching that prism counts instead. Three huge fail boxes that cover whole rows were removed (the map gates them with logic the data does not carry); per-stage floors replace them.
- Spawns: the maps' spawn rooms need walking, so each spawn is moved to 0.25 s before the first ramp contact of an aimed launch (tools/surf-aim.js), or kept when a plain drop works.

## Todos for your playtest
1. Play Japan first (easiest), then Machine, then 10x. Per stage: too easy / right / too hard; any skip you find; any wall or ceiling that blocks the view.
2. If a map is too hard: raise its `k` in tools/surf-port-config.json and rerun the pipeline below (1.5 -> 2.0 gives about 15% more time everywhere).
3. Fruits / vegetables: about 28 / 32 stages with a stage-select room and logic-driven teleports. Possible with the same pipeline, about a session each for the first 8 stages.

## Pipeline (needs the map data folder)
`node tools/gen-surf-port.js <dir> <map>` then `node tools/surf-aim.js <map>` then `node tools/gen-surf-port.js <dir> <map>` again; check with `node tools/surf-run.js <map> --beam 150` and `COARSE=1 node tools/surf-run.js <map> --beam 30,150`; explore teleports with `node tools/surf-graph.js levels/remix-<map>.json`.
