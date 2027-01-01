# Rotward

A pixelated 3D zombie survival game for the browser. Find food and water, board up before dark, and last as many nights as you can, or repair the red truck and leave. Five maps: Town, Woods, Farm, Snow and City, each laid out afresh every run. No build step, no network. If 3D is not available it falls back to 2D.

**Play:** open `www/index.html`.

| | Touch | Keyboard |
|---|---|---|
| Move / run | drag the left side, push past the ring to run | WASD or arrows, Shift to run |
| Act, crouch | on-screen buttons | E, C |
| Eat, drink, board up a door | on-screen buttons | 4, 5, B |
| Bag: use, wear, drop | bag button, top right | I |

**Test**

```
node --test test/*.test.js                         # maps, sight, paths
node test/play.js [parts, e.g. townA,rules]        # bots escape from all five maps (needs Playwright)
node test/survival.js                              # hunger, thirst, boarded doors, nights and dawn
node test/bag.js [screenshot folder]                # carrying, wearing and what gear does
node test/survivors.js                             # scavengers: joining, fighting, dying, being saved
node test/touch.js [screenshot folder] [land|port] # touch input, both orientations
```

**Regenerate the sprites** (run both, in this order; each takes an optional preview folder):

```
node tools/rig.js
node tools/props.js
```

**Credits:** the 3D view uses [three.js](https://threejs.org) (MIT, `www/js/three-LICENSE.txt`), bundled in `www/js/three.js`. Its models and textures are made in code in `www/js/world.js`. Sprites are drawn with [Codixel](https://github.com/mankidev/codixel) (MIT, `tools/vendor/`). Fonts are Jacquard 12 and Jersey 10 (SIL Open Font License, `www/fonts/OFL.txt`).
