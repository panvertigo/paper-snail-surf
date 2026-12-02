# The Ink, remade (2026-12-02): the well

A dark well. The course winds down and inward in one great spiral (about 3 laps, 22,000 u deep), every lap lying under the last. At the bottom a thin pillar of light stands in a lake of ink, in view as soon as the first long curve opens toward the middle. Rendered headless only; not yet played on a device. The first version (pearl ramps, water mirrors, orrery; builds 158 to 182) is in git history, its renderer code (scenery 'ink') is still in index.html but unused.

| | |
|---|---|
| File | levels/ink.json from tools/gen-ink.js (`NAME`, `N`, `SEED`, `HARD` env) |
| Pieces | 15: the rim (3 gentle ones), then 10 banked arcs of 76 to 118 degrees (radius 15,500 shrinking to 10,300) and 2 short closing arcs |
| Steady bot | 119.9 s; sloppy field 66/80 clean (83%), median 122.8 s; top speed about 3,260 u/s; slow bot dies on piece 7 |
| Song | salt (88 s linear, then its peak loops) |
| Sectors | named in the file (`sectors: [4, 8]`): 38 / 39 / 43 s |
| Draw cost | 18 calls, 101k triangles (`?lite=1`: 28k), headless count |

## How it is built
- **Staircase laps**: banked arc, then a leap of 1.4 to 2.2 s (about 1,300 to 2,200 u down) onto the next arc. The long drops land on faces that take the fall's energy, so speed holds near 3,000 u/s with grades near zero; the descent is nearly all leaps. Speed is held down because a banked turn holds only up to about sqrt(1000 R): 3,000 u/s needs R of about 10,000.
- **Layout search** (gen-ink.js): 2,000 random turn/radius sets are scored by how well every arc centre sits on one axis and the finish on the innermost circle; the best is kept (seed 256).
- **Obstacles**: five gates, each a window with a huge frame (f 2,400 to 3,000): a yellow wall about 6,000 wide with a hole 720 to 1,300 wide on the flown line, narrowing. They also close the shaft beside the route. No gate frame touches another lap (tools: wall check in the scratchpad, rerun after edits).
- **No plunging**: stage key `look: 2` (default 12) limits fall forgiveness to the next 2 pieces. With 12 the steady bot dived straight to the pad at 44 s. With 2, 576 launches of the bot off every piece (turned up to 55 degrees, vertical nudges) skipped 0 pieces. A human could still try to land a long ballistic shot on the pad itself (the pad column is never a fall): unlikely, untested.
- **Scenery** (worlds.js `vortex`): palette near black to deep violet; ink lake with rings running out from the pillar; the pillar (unfogged, visible over the first lap); 420 hanging ink strokes; 70 brush circles; 700 motes as a speed cue. Frames stay flat yellow.

## Open
- The spawn camera looks along the first ramp, so the pillar is not in view at second 0; it swings into view in the first curve (about 8 s). Could aim the intro flyover at it.
- Humans will find the late gates (pieces 11 to 12, where the bots die) and thin ramps (about 490 half-width at the end) much harder than the bots do.
- The cannon can fire from the pad's side and shoot you 22,000 u back up the well: untested here.
- Songs and scenery unseen on a phone (speckle: strokes, lake and pillar are opaque, the halo is one additive sprite).

## Round gates, difficulty, performance (2026-12-02, build #225)
- Gates are round (opal discs, physics collider in index.html, `p.windows` entries with `R`). In order: 5 an off-centre hole, 7 a solid disc to go round, 8 a disc that swings across the lazy line (+-620, 4.7 s; the threading line is always clear), 10 a hole that rises and falls (+-240, 3.9 s; the threading line always fits), 11 the tightest hole.
- tools/regate.js places each gate from two flights of the steady bot (lazy mid-face line vs a chosen face line) and stores `line` so bots know which line threads it. Bots ride that line perfectly, so the field rates gates easier than humans will.
- Presets (PRESET env in gen-ink.js): Normal / Hard / Brutal = field 73 / 57 / 38 % (was 83 % before the gates), steady bot 121 to 124 s. Hard and Brutal shrink holes (x0.86 / x0.74), gaps and swing further, and the second half's ramps end 20 / 28 % thinner (Normal 10 %).
- Found while regenerating: on a stacked spiral, falling off piece 5 dropped straight into the finish-pad column (a 30 s finish). The pad now only counts from the last three ramps.
- Performance on a desktop GPU: 130 fps, max frame gap 9 ms, 1.1 ms CPU per frame during a run. Each visible ghost snail costs about 28 draw calls (22 -> 79 with two in view): the main phone risk. Fixed for load: ghost data fetched in the background (was a blocking request), unused Reflector script removed, snail shaders compiled at load instead of at the first sector line.

