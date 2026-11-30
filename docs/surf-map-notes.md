# What makes a surf map interesting (read from surf_greatriver, japan_v2, machine, 10x_final)

Data: the public mesh and trigger data of healeycodes.com/the-math-behind-counter-strike-surfing, parsed by `tools/import-surf.js` (kept outside the repo: other people's maps). The four remixes come from `tools/gen-surf-remix.js`.

## Patterns, with numbers
1. **Ramps come in V-pairs.** Almost every ramp has a mirrored twin (side R/L, heading +/- the same). You ride one face, then cross the valley to the other. Singles are rare. In this game: `zig` pieces.
2. **One set piece per stage.** Machine: a 7800 u curved descent (4200 u drop) and a wheel of about 20 steep spokes. Japan: 190 u wide, 63 degree rails 3700 u long, and a row of 800 u stepping stones. Greatriver: a 66 degree chute. 10x: twin giants, 5700 u long, that dip and rise. A map is remembered for its one odd shape per stage, not for the average ramp.
3. **Narrow plus steep is the difficulty dial, not length.** Japan rails: W 190, 63 degrees. Greatriver narrow pairs: W 230, 55 degrees. Easier maps: W 600-900, 50-57 degrees (10x). Older maps are narrower than ours (W 460 default).
4. **Grade along the path varies on purpose.** Flat rails (grade about 0) next to steep drops (0.6): speed is starved, then gifted. Machine's descent is a quarter-pipe: 55 degrees easing to flat.
5. **Boosters sit at stage starts and after hard sections** (5-10 per map; pushes 220 to 2600 u/s). They reset the player's speed so each stage can be tuned for a speed, not for what the last stage left you.
6. **Skill checks are gaps, not walls.** A transfer gap or a narrow flat ramp that needs entry speed. The same gap is easy at 3000 u/s and impossible at 1500: the stage before sets the difficulty.
7. **Switchbacks.** Greatriver and 10x stack V-pairs and reverse heading (about 170 degrees) between pairs, so a tall map fits in a small footprint and every stage looks different.
8. **Mostly empty.** Surf area is 5% (fruits, vegetables) to 57% (10x) of the surface; the rest is rooms and walls. The ramps float in space and the eye follows them.
9. **Tight stage count.** 6-8 stage destinations per map, each 1-3 ramp pairs (20-60 s at speed).

## Lessons from porting (bots)
- Source maps are tight: a 1300 u ramp lasts under a second at 2000 u/s. Remixes use lengths x3, widths x1.3, gaps x2 (10x_final is already big: lengths x1.4).
- **Speed decides everything.** Machine's first version (drop 6000, grade .95) arrived at 4000 u/s and flew over every later transfer. Source's per-axis cap of 3500 is what keeps those maps playable; we have none, so the first descent must be sized for about 3000.
- Flat wide ramps starve speed: a 190 u drop between flat ramps failed, 400 u worked. Gaps between flat ramps need a larger drop than between steep ones.
- Face angle: our ramps hold up to 63 degrees (`hr` 2.0) with the 100 ms bot; 65 degrees fails. Source maps reach 66-78 degrees, so the steepest are capped.
- Leaps must follow the ballistic rule: gap about v * sqrt(2 * drop / g). A too-short gap with a big drop is fine (you land farther along the ramp); a gap that is too long never lands.

## Lessons from the real ports (2026-11-30)
- Classic surf ramps have level ridges: all speed comes from sliding down the face, not from a sloped ramp.
- The maps are graphs, not courses: spawn rooms, destinations, trigger boxes that send you to a destination (your own = a fall), stage-select rooms, logic-enabled teleports. Port the graph, not a line.
- Invisible player clips stop most skips in the originals and are missing from render data: without gates a TAS bot falls straight from the start to the end teleport (Machine: 7 s).
- Real skill checks found: 10x ends a row in a hole low in a prism face (fly low, through a tunnel); Machine's lanes; Japan's thin rails and doorway teleports.
- Triggers touch a 72 u standing hull: a ball-shaped player needs trigger boxes padded downward, or it stands under an elevator push without entering it.
- A greedy beam needs the article's energy term (0.2 * (height + v^2/1600)), or it slides to the bottom of every face and runs out of height.
