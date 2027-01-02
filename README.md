# Rotward

A pixelated 3D zombie survival game for the browser. Find food and water, board up before dark, and last as many nights as you can, or repair the red truck and drive out. One joined land holds six places (Town, Woods, Farm, Snow, City and Lake), laid out afresh every run. Wounds, fever, sleep, skills, crafting, weapons that wear out, a truck to drive, a base to build, a garden, fishing, cooking, and a game that saves itself. No build step, no network. If 3D is not available it falls back to 2D.

**Play:** open `www/index.html`.

| | Touch | Keyboard |
|---|---|---|
| Move / run | drag the left side, push past the ring to run | WASD or arrows, Shift to run |
| Act, crouch | on-screen buttons | E, C |
| Eat, drink | on-screen buttons | 4, 5 |
| Board up a door, or build when no door is near | plank button | B, or V to build |
| Place a piece, stop placing | yellow button, plank button | E or click, B or right click |
| Bag, making things, skills | bag button, top right | I |
| Throw a fire bottle | in the bag | 6 |
| Drive | the left stick | WASD or arrows |

**Test**

```
node --test test/*.test.js                         # maps, sight, paths
node test/play.js [parts, e.g. townA,rules]        # bots cross the land and drive out from all six places (needs Playwright)
node test/world.js                                 # wounds, fever, sleep, skills, making, fire, the truck, saving
node test/deep.js                                  # jobs and traits, body wounds, power cut, generator, cars to repair
node test/rig.js                                   # the skeletons, measured: feet hold the ground, joints bend right, handles stay in the hand
node test/survival.js                              # hunger, thirst, boarded doors, nights and dawn
node test/home.js                                  # building, storage, garden, fishing, cooking
node test/bag.js [screenshot folder]                # carrying, wearing and what gear does
node test/survivors.js                             # scavengers: joining, fighting, dying, being saved
node test/touch.js [screenshot folder] [land|port] # touch input, both orientations
```

**Regenerate the sprites** (run both, in this order; each takes an optional preview folder):

```
node tools/rig.js
node tools/props.js
```

**Regenerate the 3D models and textures** (Blender 4, Python with numpy and Pillow, and a copy of MakeHuman's data; `W` is an empty work folder): run `fetch.py` and `plants.py` in `W`, then `people.py`, `car.py`, `props.py` and `pack.py` from `tools/assets/`. Each file says how at the top. The results are `www/js/models.js` and `www/js/surfaces.js`.

**Credits:** the 3D view uses [three.js](https://threejs.org) (MIT, `www/js/three-LICENSE.txt`), bundled in `www/js/three.js`. Furniture, tools, rocks, ground, walls and plants are scans from [Poly Haven](https://polyhaven.com) (CC0), reduced for this game. Bodies start from [MakeHuman](http://www.makehumancommunity.org) base data (CC0). Cars, clothes, houses and trees are our own. Sprites are drawn with [Codixel](https://github.com/mankidev/codixel) (MIT, `tools/vendor/`). Fonts are Jacquard 12 and Jersey 10 (SIL Open Font License, `www/fonts/OFL.txt`).
