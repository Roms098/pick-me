# Rotward

A pixel-art zombie hide-and-survive game for the browser. Two chapters: **The Town** and **The Ward**. The Town is pixelated 3D, The Ward is 2D. No build step, no network. If 3D is not available the Town falls back to 2D.

**Play:** open `www/index.html`.

| | Touch | Keyboard |
|---|---|---|
| Move / run | drag the left side, push past the ring to run | WASD or arrows, Shift to run |
| Act, crouch | on-screen buttons | E, C |

**Test**

```
node --test test/logic.test.js test/town.test.js   # maps, sight, paths
node test/play.js                                  # bots play both chapters (needs Playwright)
node test/survivors.js                             # scavengers: joining, fighting, dying, being saved
node test/touch.js [screenshot folder] [land|port] # touch input, both orientations
```

**Regenerate the sprites** (run both, in this order; each takes an optional preview folder):

```
node tools/rig.js
node tools/props.js
```

**Credits:** the 3D town uses [three.js](https://threejs.org) (MIT, `www/js/three-LICENSE.txt`), bundled in `www/js/three.js`. Its models and textures are made in code in `www/js/world.js`. Sprites are drawn with [Codixel](https://github.com/mankidev/codixel) (MIT, `tools/vendor/`). Fonts are Jacquard 12 and Jersey 10 (SIL Open Font License, `www/fonts/OFL.txt`).
