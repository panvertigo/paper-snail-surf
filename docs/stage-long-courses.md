# Undertow and Lantern Rise (2026-12-01)

Two start-to-finish courses of about two minutes. Rendered headless only; not yet played on a device.

| | Undertow | Lantern Rise |
|---|---|---|
| File | levels/undertow.json | levels/lanterns.json |
| Generator | tools/gen-undertow.js | tools/gen-lanterns.js |
| Blocks | 35 | 36 |
| Steady bot (0.1 s) | 124.5 s | 124.4 s |
| Sloppy field finishing clean (80 riders) | 88% | 81% |
| Top speed | about 6,000 u/s | about 6,500 u/s |
| Song | stairwell (about 2:10) | countryroads (about 2:00) |

For scale, same field: Transit 100%, Level 5 about 50% (40 riders).

## Transformation
- **Undertow**: sunlit cloud shelf and sea stacks, then a dive through the eye of a whirlpool (about 0:43). The world flips as the camera crosses the surface. Kelp thickets, coral arches, jellyfish rising out of the dark, fish schools, one whale, marine snow, and the Pearl ahead for the last third.
- **Lantern Rise**: dusk over paper houses on crags; windows go dark as lanterns lift off in uneven waves; a wide high release in the second half; the moon swells and climbs; stars; dawn in the last fifth. Vermilion gates lean over the route.

## Sections (set pieces from docs/surf-map-notes.md)
- Undertow: cloud shelf, switchbacks, the plunge, kelp rails, stepping stones (booster), the trench (3 windows), twin giants, the Pearl.
- Lantern Rise: rooftops, the long fall (quarter pipe), the swirl, spokes, paper bridges, lantern stones (booster), moon gates (4 windows), the chute, first light.

## Rules
- The first four blocks are wide and gentle: they are replayed on every attempt.
- Window frames are the only solid obstacle and the only flat yellow thing.
- Landing lights run along the base of the face you are meant to ride.
- Props are placed with a clearance test against the whole route (courseLine in worlds.js).

## Difficulty dial
`HARD='0.8,1.75,0.85' node tools/gen-undertow.js` (ramp width, air time between ramps, window size), applied after the opening (Lantern Rise: from the paper bridges). Regenerating overwrites editor edits.

## Draw cost (headless count, phone speed unmeasured)
Undertow 25 calls / 349k triangles, Lantern Rise 22 / 530k (`?lite=1`: 111k / 229k). For comparison the Transit is 66 / 128k.

## Open
- Phone: frame rate (thousands of instanced props; `?lite=1` halves most), speckle (the sea is one translucent sheet).
- Humans will find the thin rails (about 240 to 260 half-width) much harder than the bots do. First suspects if unfair: Lantern Rise spokes and windows, Undertow trench windows.
- The slow bot (0.3 s reactions) dies in both (Undertow block 17, Lantern Rise block 10).
- The rocket changes speeds enough to miss later transfers: a risk the player chooses, not tuned for.
- Songs were picked by length, not by ear. The song loops if attempts outlast it.
