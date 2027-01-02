# Rotward

A pixelated 3D cyberpunk zombie survival game for the browser. You are a robot built from scrap. Search a ruined metropolis for old-world things, sell them for credits at the markets, swap in better parts (58 of them) and upgrade, with a technomancer partner, a medic robot and a guard robot beside you. Ruined high-rises can be entered and searched upstairs. Last as many nights as you can, or repair the red hauler and drive out. One city of six districts, laid out afresh every run. No build step, no network. If 3D is not available it falls back to 2D.

**Play:** open `www/index.html`.

| | Touch | Keyboard |
|---|---|---|
| Move / run | drag the left side, push past the ring to run | WASD or arrows, Shift to run |
| Act, crouch | on-screen buttons | E, C |
| Eat, drink | on-screen buttons | 4, 5 |
| Board up a door, or build when no door is near | plank button | B, or V to build |
| Place a piece, stop placing | yellow button, plank button | E or click, B or right click |
| Bag, making things, skills | bag button, top right | I |
| Surge | on-screen button | R |
| Market | stand at the stall by a fire | E |
| Throw a fire bottle | in the bag | 6 |
| Drive | the left stick | WASD or arrows |

**Test**

```
node --test test/*.test.js                         # maps, sight, paths
node test/play.js [parts, e.g. townA,rules]        # bots cross the land and drive out from all six districts (needs Playwright)
node test/world.js                                 # wounds, fever, sleep, skills, making, fire, the truck, saving
node test/deep.js                                  # jobs and traits, body wounds, power cut, generator, cars to repair
node test/rig.js                                   # the skeletons, measured: feet hold the ground, joints bend right, handles stay in the hand
node test/survival.js                              # hunger, thirst, boarded doors, nights and dawn
node test/home.js                                  # building, storage, garden, fishing, cooking
node test/bag.js [screenshot folder]                # carrying, wearing and what gear does
node test/survivors.js                             # scavengers: joining, fighting, dying, being saved
node test/city.js                                  # the safe city: gates, guards, people, trading in anything
node test/ferro.js                                 # Ferro's ranks, the rail blade, Overdrive, the bending shot
node test/robot.js                                 # markets, parts, the medic robot, the torch in the hand, the city
node test/touch.js [screenshot folder] [land|port] # touch input, phone held either way
```

**Regenerate the sprites** (run both, in this order; each takes an optional preview folder):

```
node tools/rig.js
node tools/props.js
```

**Regenerate the part pictures** after changing a part in `www/js/robot.js`: `node tools/parts.js`

**Regenerate the 3D models and textures** (Blender 4, Python with numpy and Pillow, and a copy of MakeHuman's data; `W` is an empty work folder): run `fetch.py` and `plants.py` in `W`, then `people.py`, `car.py`, `props.py` and `pack.py` from `tools/assets/`. Each file says how at the top. The results are `www/js/models.js` and `www/js/surfaces.js`.

**The Neon District** is a safe trading city: walled, two guards on every gate, no dead inside. Its stalls sell more than the other markets and buy anything you carry, worn gear included.

**Advanced sets:** the android looks like a person, the duelist is a faceless fighter whose burning eyes leave light behind it. Each is four parts (head, body, arms, legs). The Neon District sells one advanced part a day; now and then one turns up in the ruins. Wear all four of a set and it gives more.

**Companions:** Corin, your partner, is yours to dress (the start is work overalls; long coat and parka are there too). Patch-7, the medic robot, sits switched off by the fire of your own district. Rook, the guard robot, waits by the fire of a neighbouring one; it goes for whatever hunts you.

**Light:** the districts are ruins without power. Only the Neon District, the camp fires, the market stalls and what you run yourself give light.

**Always wide:** the game is played on its side. Held upright, a phone shows it turned; on Play it goes full screen and locks sideways where the browser allows it.

**Small map:** the round map shows streets, stalls (gold), people (green), fires (orange), the hauler (red square) and your next goal. The dead appear on it only while you can see them or they are after you. Tap it for the whole map. Hold the big attack button to keep swinging.

**Ferro and Overdrive:** Ferro stands beside the first market and gives five ranks. The first brings the rail blade and Overdrive (`X`), later ones bending shots and a longer, faster Overdrive.

**Graphics:** the full look (`www/js/looks.js`) adds neon glow, wet ground that mirrors the street, and mist. The lite look leaves them out. The button is on the menu and the pause screen; a slow device goes to lite by itself. `node test/looks.js` checks both.

**Smooth or pixel:** the *Look* button in the menu and on the pause screen. Smooth (the start) draws the city as sharp as the screen, up to 1080 lines, with soft edges, soft textures and scanned asphalt, paving and earth under the painted ground. Pixel is the old chunky look. A slow device gives up sharpness first, then the glow.

**Icons and letters:** the smooth look draws every icon as shapes (`www/js/icons.js`) and uses smooth letters; the pixel look keeps the pixel ones.

**The robot's surface** (`robot.js`, `armour()` in `world.js`): every piece is made of something (steel, porcelain, carbon, cable, brass, skin, hair, cloth, rust, paint, glass), painted once in code and laid on from three sides, and seams are shaded when the robot is built. The Android and the Duelist are sculpted with `form()`.

**Credits:** the 3D view uses [three.js](https://threejs.org) (MIT, `www/js/three-LICENSE.txt`), bundled in `www/js/three.js`. Furniture, tools, rocks, ground, walls and plants are scans from [Poly Haven](https://polyhaven.com) (CC0), reduced for this game. Bodies start from [MakeHuman](http://www.makehumancommunity.org) base data (CC0). Cars, clothes, houses and trees are our own. Sprites are drawn with [Codixel](https://github.com/mankidev/codixel) (MIT, `tools/vendor/`). The smooth letters are Saira Condensed (SIL Open Font License, `www/fonts/OFL-Saira.txt`). The font is Jersey 10 (SIL Open Font License, `www/fonts/OFL.txt`).

**Corin in 3D** (`sculpt.js`, `drawn()` in `world.js`): modelled in code after the painting, with the painted face laid on the head (`Corin.mask`). Pictures of the model: `node tools/corin-card.js out.png` (front, see-through background) or `node tools/corin-card.js out.png sheet` (four sides). The fringe, side locks and face are cut from the painting and bent round the head (`Sculpt.shells`), and the hair swings on springs (`strands.js`): `node tools/corin-card.js folder film` shows it.
