// The cyber side of the real game: markets, parts, the medic robot, the torch in the hand, one merged city, saving. Run: node test/robot.js
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 500, height: 300 } }), errs = [];
  p.on('pageerror', e => errs.push(e.stack)); await p.addInitScript(() => { window.requestAnimationFrame = () => 0; }); await p.goto('file://' + path.resolve(__dirname, '../www/index.html')); await p.waitForFunction(() => window.Rotward && Rotward.G);
  const r = await p.evaluate(() => {
    const R = Rotward, B = window.Robot, o = {}, step = n => { for (let i = 0; i < n && R.mode === 'play'; i++) { R.G.zs.length = 0; R.update(1 / 40); } }, ids = Object.keys(B.PART);
    R.newGame(7); let G = R.G, p = G.p, m = G.m; G.zs.length = 0; p.inv = 9999;
    o.fiftyParts = ids.length === 50; o.sixMarkets = m.zones.length === 6 && m.stalls.length === m.fires.length; o.train = !!m.rail;
    // No way to make money by buying and selling in the same place, but carrying parts between places pays.
    o.noLoop = Object.keys(B.MARKET).every(z => ids.every(id => B.bid(id, z) < B.ask(id, z))); o.placeMatters = ids.every(id => new Set(Object.keys(B.MARKET).map(z => B.bid(id, z))).size > 1);
    const near = q => { p.x = (q.x + 1.5) * 24; p.y = (q.y + 1) * 24 + 16; }; near(m.stalls[1]); step(3); o.stall = (R.target() || {}).kind === 'trade'; o.openGround = m.g[Math.floor(p.y / 24) * m.W + Math.floor(p.x / 24)] === 1;
    const on = R.offers(), id = on[0]; o.shelf = on.length > 2; p.credits = 0; o.poor = !!R.buyPart(id) && !p.gear.includes(id); p.credits = 5000; const c = p.credits, had = p.gear.length; o.buys = !R.buyPart(id) && p.credits === c - B.ask(id, G.zone) && (p.gear.length === had + 1 || Object.values(p.wear).includes(id)); o.gone = !R.offers().includes(id) && !!R.buyPart(id);
    for (const k in p.wear) if (p.wear[k] === id) { p.wear[k] = null; p.gear.push(id); } const i = p.gear.indexOf(id), c2 = p.credits, v = B.bid(id, G.zone); R.sellPart(i); o.sells = p.credits === c2 + v && !p.gear.includes(id);
    p.gear.push(id); R.openBag('trade'); const text = document.querySelector('#bag').textContent; o.page = /Market/.test(text) && /Buy parts/.test(text) && /Sell parts/.test(text); R.shutBag();
    // The medic robot: off, woken, mends, goes down, starts again.
    const s = G.surv.find(q => q.medic); o.medicOff = !!s && s.st === 'off'; p.x = s.x + 14; p.y = s.y; step(2); const t = R.target(); o.wakeOffered = !!t && t.kind === 'wake' && t.o === s; R.fire('act'); step(90); o.wakes = s.st === 'follow';
    p.hp = 40; p.x = s.x + 16; p.y = s.y; step(240); o.mends = p.hp > 48; p.sick = 60; s.dose = 0; p.x = s.x + 16; p.y = s.y; step(20); o.cures = p.sick < 30; s.st = 'down'; s.down = 2; s.hp = 0; step(120); o.restarts = s.st === 'follow';
    // The torch is in the hand and points where the robot looks.
    p.light = true; p.inv = 0; p.hp = 100; p.a = 0.5; G.day = 0.05; for (let k = 0; k < 30; k++) { p.a = 0.5; World.render(G, k / 40, 1 / 40); } const q = World.torch(); o.torchShown = q.shown; o.torchFront = Math.cos(0.5) * q.dir[0] + Math.sin(0.5) * q.dir[2] > 0.95; o.torchHeight = q.at[1] > 0.8 && q.at[1] < 1.5;
    p.credits = 777; R.save(); o.saved = R.saved() ? true : false; return o;
  });
  console.log(JSON.stringify(r)); const bad = Object.keys(r).filter(k => !r[k]); console.log(bad.length || errs.length ? 'FAIL ' + bad + errs.join() : 'PASS'); await b.close(); process.exit(bad.length || errs.length ? 1 : 0);
})();
