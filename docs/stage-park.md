# Skate Park (levels/park.json, 2026-12-05)

Free roam: no start, no finish, no timer. Ride the lines in any order, forever. A fall puts you back at the start of the line you were on, in a flash, still running.

## Fun analysis (what makes a skate park fun, translated to surf)
1. Lines, not a route: one space ridden many ways. Here: four lines joined into loops.
2. The big feature is visible from everywhere: two painted towers, the crowns carve round their tops.
3. Instant reset near where you bailed: respawn at the line's entry, no tap.
4. Risk next to safety: the Drops (6-8k, 70% chutes) next to Flow (3-4.5k, wide) and The Yard (thin rails, gates).
5. Rhythm loops: every line ends where another starts (by landing or by portal). No dead ends, no menus.

## Layout
Two towers about 90,000 apart. Each crown is a straight landing deck plus a 180 degree U-turn round its tower (W 1300, 62 degree faces: holds about 3,700 u/s; deck and U are one continuous face, no transfer).

| Line | Colour | What | Speed | Return |
|---|---|---|---|---|
| The Plunge | pink | crown A, 3.5 s cliff dive onto a 70% chute, booster near the bottom, loop-the-loop, launch climb | to about 7,700 | flies up onto deck B (climb only) |
| The Canyon | orange | crown B, dive onto a 70% chute, booster, kicker, canyon leap (about 2 s air at 7k), landing that curls into the launch | to about 8,000 | flies up onto deck A (climb only) |
| Flow | mint | wide V-pairs and carves down the infield, a dip-and-rise giant, a kicker | 3,000-4,300 | portal to deck B |
| The Yard | lilac | thin rails, two round gates, stepping stones with a booster, spokes, a thin steep chute, kicker | 3,800-4,900 | portal to deck A |

The Plunge and the Canyon form one physical loop (about 60 s a lap). Branches: ride up and over the outer lip at a crown's U apex into the portal floating there (crown A: Flow, crown B: The Yard). Mid-face riders never touch it.

Boosters on the chutes are rings standing on the ridge (both faces pass through) and set a minimum speed. Portals keep your speed, capped at what the next U-turn holds (dsts vmax).

## Rules (code)
- Free roam lives OUTSIDE the physics block (index.html ==FREE START== / ==FREE END==): the leaderboard hashes the physics block, and any edit there starts every board fresh. Free roam never submits.
- Course keys: free, back/ahead 999 (collide with every ramp), dsts (one respawn per line, floor -1e9), lines [{ name, a, b, next, dst }], portals [{ b, to, ring, lip }].
- The respawn points copy the lab bot's real arrival (0.12 s before it touches the line's first ramp), so a respawn rides like a natural arrival.
- Look: worlds.js WORLDS.park (towers, coping rails, cloud sea, palm islands, string lights, portals, sun and moon, stars). Sky: stage palette cycled by a 7 minute clock (freeDay), sunset -> night -> sunset. Fog 22,000-210,000, camera far 220,000 (index.html, scenery 'park').

## Tools
- `node tools/gen-park.js --all` builds and bot-tunes everything and writes levels/park.json (prints a clearance check between lines). `--flow` / `--tech` tune one branch, no flag = the main loop lab.
- `node tools/park-ride.js levels/park.json 600 d,b,b,d` rides free roam with the steady bot (physics + FREE block): d = stay for the drop at a crown, b = pop over the lip into the branch portal.
- Results (2026-12-05): steady bot 0 falls in 10 min mixed (19 portals). Slower bot (0.2 s): 1 fall in 400 s (The Yard's first rail). Top speed 8,021.

## Open
- Song: uses chicago (Level 5's) for now; a skate-park track would suit better (Jeffry to pick).
- Phone: frame rate and speckle unmeasured (cloud sea about 1,900 low-poly puffs, `?lite` halves it).
- The lip portals need a readable cue from the deck (they glow in the branch colour; maybe a dotted guide line up the face).
