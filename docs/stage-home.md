# Home: living room and kitchen (block-out, 2026-12-04)

A mockup for judging scale and composition before any real art. Course: levels/home.json from tools/gen-home.js (23 pieces, steady bot 92 s, field 98% clean, top speed about 5,400 u/s, song countryroads for now). Scenery: WORLDS.home in worlds.js. Not in the menu yet: open `#file-home` (add `?blockout` to see only the boxes).

## Why the old loft looked bad (renders, 2026-12-04)
1. Ramps floated in a room with nothing holding them. In the sky (Transit, Grand descent) floating reads fine; indoors it reads broken.
2. Wrong scale: the furniture was smaller than the ramps, so the snail never felt tiny.
3. No room: a floor, an outdoor sky and fog, no walls or ceiling.
4. Flat camera-facing cards for furniture, scattered at random.

## Rules
- One scale: M = 24,000 game units per metre (snail about 6 mm). The course drops 1.1 m and spans about 9 x 6.5 m. Furniture is built at real size, never shrunk to fit.
- Ramps rest on furniture (bookcase, sofa back with pillows, sideboard) or hang from the ceiling on two threads (a paper mobile). Never floating.
- A closed room: floor, walls with skirting, ceiling, a doorway wall between living room and kitchen, windows (golden hour, evening blue), a floor lamp.
- Light: the game's own sky and sun lights only (an extra light blew the toon ramps out to white). Models use plain Lambert material; light is meant to be baked into their colour maps in Blender.

## Slots (stand-ins an artist's model replaces)
room, doorway, kitchen_floor, window_living, window_kitchen, bookcase, sofa, floor_lamp, coffee_table, sideboard, counter, stools, fridge, plate, threads. `homeSlots()` lists them in the page.
A model goes in by name through `homeModels({ name: 'path.gltf' }, M)` in WORLDS.home. Model convention: metres, +Y up, width along X, front facing +Z (Blender's glTF export with +Y up). The slot's `userData.fit` says where it sits (point, along, front, back offset); the stand-in's body boxes hide once the model is in, the rest of the slot (the sofa's pillows) stays. So far only the sofa slot has a `fit`.

## Pipeline test
Poly Haven's Sofa 02 (CC0, Kirill Sannikov, 1k textures, 0.43 MB) in art/models/sofa_02/, loaded with three.js r128's GLTFLoader from jsdelivr (fetched only when a model is used). Result: loads at true size (1.8 m), in place, facing right. glTF's PBR material rendered black (no environment light), so models are switched to Lambert with their colour map.

## Open
- Jeffry rides it on the phone and judges the shapes. Frame rate unmeasured (about 150 meshes, could be merged).
- Kitchen heights: the counter ramps run along the cabinet fronts, below the worktop (the course is lower there than a worktop).
- The pillows sit 3 cm above the real sofa (stand-in back is 0.85 m, the model 0.82 m).
- Next for the artist: export the course and the player's camera path as a .glb she opens in Blender.
