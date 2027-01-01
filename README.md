# Rotward

A pixel-art zombie hide-and-survive game for the browser. Two chapters: **The Town** and **The Ward**. No dependencies, no build step, no network.

**Play:** open `www/index.html`.

| | Touch | Keyboard |
|---|---|---|
| Move / run | drag the left side, push to the edge to run | WASD or arrows, Shift to run |
| Act, crouch | on-screen buttons | E, C |

**Test**

```
node --test test/logic.test.js test/town.test.js   # maps, sight, paths
node test/play.js                                  # bots play both chapters (needs Playwright)
node test/touch.js [screenshot folder]             # touch input, both orientations
```

**Regenerate the sprites** (run both, in this order; each takes an optional preview folder):

```
node tools/rig.js
node tools/props.js
```

**Credits:** sprites are drawn with [Codixel](https://github.com/mankidev/codixel) (MIT, `tools/vendor/`). Fonts are Jacquard 12 and Jersey 10 (SIL Open Font License, `www/fonts/OFL.txt`).
