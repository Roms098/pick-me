// Real touch input on a phone-sized screen, both ways up, and every menu screen. Run: node test/touch.js [screenshot folder] [land|port]
const { chromium } = require('playwright'), path = require('path'), dir = process.argv[2];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), fail = [];
  const check = (n, v) => { console.log(v ? 'ok  ' : 'FAIL', n); if (!v) fail.push(n); };
  await Promise.all([['land', 915, 412], ['port', 393, 852]].filter(q => !process.argv[3] || q[0] === process.argv[3]).map(async ([n, w, h]) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }), p = await c.newPage(), cdp = await c.newCDPSession(p), shot = k => dir && p.screenshot({ path: path.join(dir, n + '-' + k + '.png') });
    p.on('pageerror', e => fail.push(n + ' ' + e.stack)); const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
    await p.goto('file://' + path.resolve(__dirname, '../www/index.html')); await p.waitForFunction(() => window.Rotward && Rotward.G); await p.waitForTimeout(400); await shot('menu');
    await p.tap('#bHow'); await shot('how'); await p.tap('#bHowBack'); await p.tap('#bPlay'); await p.waitForFunction(() => Rotward.mode === 'play', null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(300);
    const G = f => p.evaluate(f); check(n + ' starts', await G(() => Rotward.mode === 'play'));
    await G(() => { Rotward.G.zs.length = 0; }); const y0 = await G(() => Rotward.G.p.y), x = w * 0.2, y = h * 0.7;
    await T('touchStart', [{ x, y, id: 1 }]); await T('touchMove', [{ x, y: y - 50, id: 1 }]); await p.waitForTimeout(700); check(n + ' stick at the edge walks', await G(() => Rotward.G.p.loud === 1));
    await T('touchMove', [{ x, y: y - 90, id: 1 }]); await p.waitForTimeout(700); check(n + ' a longer push runs', await G(() => Rotward.G.p.loud === 2)); const bx = await p.locator('[data-a=melee]').boundingBox();
    await T('touchStart', [{ x, y: y - 90, id: 1 }, { x: bx.x + 20, y: bx.y + 20, id: 2 }]); await p.waitForTimeout(60); check(n + ' second finger attacks while moving', await G(() => Rotward.G.p.swing > 0)); await shot('play');
    await T('touchEnd', []); await p.waitForTimeout(60); check(n + ' moved up', await G(() => Rotward.G.p.y) < y0 - 20); check(n + ' stops on release', await G(() => !Rotward.G.p.moving));
    await p.tap('[data-a=crouch]'); check(n + ' crouch', await G(() => Rotward.G.p.crouch));
    await G(() => { const g = Rotward.G, o = g.m.props.find(q => q.hide === 'car'), m = g.m; for (let i = 0; i < 3; i++) if (Logic.walk(m, o.x + i, o.y + 2)) { g.p.x = (o.x + i) * 24 + 12; g.p.y = (o.y + 2) * 24 + 10; break; } }); await p.waitForTimeout(200);
    await p.tap('#bAct'); check(n + ' hides under a car', await G(() => !!Rotward.G.p.hide)); const m2 = await p.locator('[data-a=melee]').boundingBox();
    await T('touchStart', [{ x: m2.x + 20, y: m2.y + 20, id: 3 }]); await p.waitForTimeout(150); check(n + ' holds breath', await G(() => Rotward.G.p.held)); await T('touchEnd', []); await p.waitForTimeout(100); check(n + ' breathes again', await G(() => !Rotward.G.p.held)); await p.tap('#bAct'); check(n + ' gets out', await G(() => !Rotward.G.p.hide));
    await p.tap('#bPause'); check(n + ' pauses', await G(() => Rotward.mode === 'pause')); await shot('pause'); await p.tap('#bResume');
    await G(() => { const g = Rotward.G; g.found = 4; g.have = ['battery', 'fuel', 'keys', 'wheel']; g.items = []; g.p.x = g.m.truck.x * 24 + 30; g.p.y = (g.m.truck.y + 2) * 24 + 10; g.p.crouch = false; g.t = 220; }); await p.waitForTimeout(150); await p.tap('#bAct'); await p.waitForFunction(() => Rotward.G.power, null, { timeout: 40000 }).catch(() => {}); check(n + ' car repaired', await G(() => Rotward.G.power)); await shot('siege');
    await G(() => { Rotward.G.warm = 0.01; Rotward.G.p.inv = 99; }); await p.waitForFunction(() => Rotward.G.warm <= 0); await p.waitForTimeout(150); await p.tap('#bAct'); await p.waitForFunction(() => Rotward.G.p.drive, null, { timeout: 20000 }).catch(() => {}); check(n + ' gets in the truck', await G(() => Rotward.G.p.drive)); await shot('drive'); await p.tap('#bBag'); await p.tap('#tabMake'); await shot('make'); await p.tap('#tabYou'); await shot('you'); await p.tap('#bagShut'); await G(() => { const g = Rotward.G, e = g.m.exits[0]; g.zs.length = 0; g.car.x = 9 * 24; g.car.y = e.y * 24 + 12; g.car.a = Math.PI; g.t = 30; }); await T('touchStart', [{ x, y, id: 5 }]); await T('touchMove', [{ x: x - 42, y: y + 28, id: 5 }]); await p.waitForFunction(() => Rotward.mode === 'end', null, { timeout: 40000 }).catch(() => {}); check(n + ' drives away', await G(() => Rotward.mode === 'end' && Rotward.G.over === 'won')); await shot('end');
    const fits = await G(() => document.documentElement.scrollWidth <= innerWidth); check(n + ' no sideways overflow', fits); await c.close();
  }));
  console.log(fail.length ? 'FAIL ' + fail.join('\n') : 'PASS'); await b.close(); process.exit(fail.length ? 1 : 0);
})();
