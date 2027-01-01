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

A separate practice trading terminal for Solana memecoins: Pulse, Discover, Trade, Agent and Portfolio, on desktop and phone.
Trades are play money unless you turn on real trading. Every coin, price, chart, trade and holder figure comes from DexScreener, GeckoTerminal, RugCheck, PumpPortal, Binance or Solana. Where they publish nothing, PYDEX says so.

- **Live prices** read DexScreener, GeckoTerminal, Binance and a public Solana server. Dev, sniper, insider, bundler and burned-liquidity figures are mostly missing from free feeds, so they show "no data" and are never guessed. The agent buys only once holders, top 10, mint and freeze are known, and never on a price older than 20 seconds.
- **Phantom:** `phantom.js` reads the public address and SOL balance, and hands a prepared swap to Phantom to sign. Keys never reach the page. A pasted public address is look-only.
- **Real swaps (`real.js`)** are off on every page load. Once on, each one is quoted by Jupiter (`/swap/v2/order`), read, rehearsed with `simulateTransaction`, shown for review, signed in Phantom and sent once (`/swap/v2/execute`). It stops if the transaction needs another signer, asks for control of coins, touches another coin, costs more or gives less than shown, or breaks your limits. A lost answer is looked up on the chain, never re-sent. The agent only suggests; nothing sells by itself.
- **On a phone with Termux:**
  ```
  pkg install -y git nodejs
  git clone --depth 1 --filter=blob:none --sparse -b claude/blissful-lamport-xo9w5a https://github.com/Roms098/pick-me pydex
  cd pydex && git sparse-checkout set dex
  node dex/server.js
  ```
  Then open `http://127.0.0.1:8791` in Chrome, or in Phantom's own browser to connect the wallet.
- **Start with Termux:** `bash dex/autostart.sh` adds one line to `~/.bashrc`; `bash dex/autostart.sh off` removes it.
- **Web address:** `bash dex/start.sh` starts PYDEX with a temporary https address from Cloudflare, prints it, and asks again if Cloudflare refuses. `bash dex/autostart.sh site` does the same when Termux opens. It prints two links: a private one ending in `#k=…` that opens your own account from any device, and a plain one that gives other people their own. The key is new at each start and is never saved to a file by the server.
- **Phantom's browser:** it does not load `127.0.0.1`, so *Open in Phantom app* asks Cloudflare for a temporary https address (`pkg install cloudflared`). The account API answers there only with the private link's key. The address changes each time, and the browser data of the old one, such as the list of real coins bought and the 24-hour spending count, does not carry over.
- **From the ptesting project:** order flow (`flow.js`: dollars sold and bought at each price, from finished trades), RugCheck safety reports (holders, creator, locked liquidity, danger flags that stop the agent) and PumpPortal's feed of new Pump.fun coins.
- **Trading while the page is closed:** `server.js` keeps the practice agent running at live prices. An open page takes the account over and hands it back when closed or hidden, so only one side trades. The account is saved in `~/.pydex/live.json`. The server listens on this device only, holds no keys and cannot make real swaps.

- Run: `node dex/server.js`, or any static server (then it trades only while the page is open). Opened as a plain file or inside a blocked preview it falls back to a made-up market, labelled SIMULATED, which also has the scripted Chat and copy trading. A served page never does.
- `live.js` is the live price feed. `sim.js` is the market, agent and practice account (no page code). `globe.js` draws the canvases. `app.js` is the page.
- Test: `node --test test/dex.test.js`
- One-file build for sharing: `node tools/dex-bundle.js out.html`
