# Rotward

A pixelated 3D zombie survival game for the browser. Find food and water, board up before dark, and last as many nights as you can, or repair the red truck and drive out. One joined land holds six places (Town, Woods, Farm, Snow, City and Lake), laid out afresh every run. Wounds, fever, sleep, skills, crafting, weapons that wear out, a truck to drive, and a game that saves itself. No build step, no network. If 3D is not available it falls back to 2D.

**Play:** open `www/index.html`.

| | Touch | Keyboard |
|---|---|---|
| Move / run | drag the left side, push past the ring to run | WASD or arrows, Shift to run |
| Act, crouch | on-screen buttons | E, C |
| Eat, drink, board up a door | on-screen buttons | 4, 5, B |
| Bag, making things, skills | bag button, top right | I |
| Throw a fire bottle | in the bag | 6 |
| Drive | the left stick | WASD or arrows |

**Test**

```
node --test test/*.test.js                         # maps, sight, paths
node test/play.js [parts, e.g. townA,rules]        # bots cross the land and drive out from all six places (needs Playwright)
node test/world.js                                 # wounds, fever, sleep, skills, making, fire, the truck, saving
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

# PYDEX (dex/)

A separate practice trading terminal for simulated memecoins: Pulse, Discover, Trade, Agent, Portfolio and Chat, on desktop and phone.
Play money only. There is no wallet, no key entry and no network access, and results say nothing about real trading.

- Run: open `dex/index.html`, or serve the folder with any static server.
- `sim.js` is the market, agent and practice account (no page code). `globe.js` draws the canvases. `app.js` is the page.
- Test: `node --test test/dex.test.js`
- One-file build for sharing: `node tools/dex-bundle.js out.html`
