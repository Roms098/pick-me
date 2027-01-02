// Hunger, thirst, eating, drinking, boarded doors, nights and dawn in the real game. Run: node test/survival.js
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 500, height: 300 } }), errs = [];
  p.on('pageerror', e => errs.push(e.stack)); await p.goto('file://' + path.resolve(__dirname, '../www/index.html')); await p.waitForFunction(() => window.Rotward && Rotward.G);
  const r = await p.evaluate(() => { Rotward.solo = true;
    const R = Rotward, L = Logic, o = {}, step = n => { for (let i = 0; i < n && R.mode === 'play'; i++) R.update(1 / 40); }; R.flat = true;
    const fresh = k => { R.setLevel(k || 'town'); R.newGame(5); const G = R.G; G.zs.length = 0; G.surv.length = 0; G.camp.length = 0; return G; };
    let G = fresh(); step(40 * 60); o.needsFall = G.p.fed < 90 && G.p.wet < G.p.fed && G.p.fed > 60;
    G.p.fed = 20; G.p.wet = 20; G.p.food = G.p.water = 1; R.fire('eat'); step(90); R.fire('drink'); step(90); o.eats = G.p.fed > 60 && !G.p.food; o.drinks = G.p.wet > 65 && !G.p.water;
    R.fire('eat'); o.noFoodNoEat = !G.p.busy; G.p.hp = 60; G.p.fed = G.p.wet = 90; step(400); o.mends = G.p.hp > 64;
    G = fresh(); G.p.x = G.m.fire.x * 24 + 400; G.p.fed = 0; G.p.wet = 50; G.p.hp = 5; step(300); o.starves = G.over === 'dead' && G.why === 'Out of power';
    // A zombie outside a boarded front door, the player inside.
    const siege = kind => { const G = fresh(), h = G.m.houses[0], d = G.m.doors.find(q => q.x === h.doorAt.x && q.y === h.doorAt.y); G.p.x = d.x * 24 + 12; G.p.y = (d.y - 1) * 24 + 12; G.p.inv = 9999; G.p.wood = 1; R.fire('board'); step(90); return [G, d, h, kind && (() => { const z = R.spawn(kind, 7); z.x = d.x * 24 + 12; z.y = (d.y + 2) * 24 + 12; z.st = 'chase'; z.last = { x: G.p.x, y: G.p.y }; z.sus = 99; return z; })()]; };
    let [g, d, h, z] = siege('walker'); o.boards = d.board === 100 && g.p.wood === 0; for (let i = 0; i < 160; i++) { z.st = 'chase'; z.lost = 0; z.last = { x: g.p.x, y: g.p.y }; R.update(1 / 40); } o.holds = d.board > 0 && d.board < 100 && z.y > d.y * 24 + 20;
    let n = 0; while (d.board > 0 && n++ < 1600) { z.st = 'chase'; z.lost = 0; z.last = { x: g.p.x, y: g.p.y }; R.update(1 / 40); } o.breaks = d.board === 0; o.heldSeconds = Math.round(n / 40) + 4; for (let i = 0; i < 120; i++) { z.st = 'chase'; z.lost = 0; R.update(1 / 40); } o.getsIn = z.y < (d.y + 1) * 24;
    [g, d] = siege(); const y0 = g.p.y; R.yaw = 0; R.keys.KeyS = true; step(80); R.keys.KeyS = false; o.stopsYouToo = g.p.y < d.y * 24 + 2; R.fire('act'); step(80); o.canRemove = d.board === 0 && g.p.wood === 1;
    G = fresh(); G.p.wood = 1; const q = G.m.doors[0]; G.p.x = q.x * 24 + 12; G.p.y = q.y * 24 + 12; R.fire('board'); step(90); o.notOnYourself = !(q.board > 0) && G.p.wood === 1;
    // A whole day and night, kept alive by hand.
    for (const k of Object.keys(L.MAPS)) { G = R.setLevel(k) || (R.newGame(8), R.G); G.m.props.forEach(q => { if (q.search) q.done = true; }); let most = 0, items = 0, dark = false; for (let i = 0; i < 40 * 285; i++) { G.p.hp = 100; G.p.inv = 1; G.p.fed = G.p.wet = 99; if (G.t > 184 && !items) items = G.items.length; if (G.night) { dark = true; most = Math.max(most, G.zs.length); } R.update(1 / 40); } o['night_' + k] = dark && G.nights === 1 && !G.night && G.day > 0.9 && most > G.base && G.zs.length < most && G.items.length > items && G.m.props.some(q => q.search && !q.done); }
    G = fresh('woods'); { const w = G.m.pond, c = [[w.x + 3, w.y + 4, 0, -8], [w.x + 3, w.y - 1, 0, 8], [w.x - 1, w.y + 2, 8, 0], [w.x + 7, w.y + 2, -8, 0]].find(a => L.walk(G.m, a[0], a[1])); G.p.x = c[0] * 24 + 12 + c[2] * 0.5; G.p.y = c[1] * 24 + 12 + c[3] * 0.5; G.p.wet = 30; R.fire('act'); step(100); o.pondDrink = G.p.wet > 60; }
    return o;
  });
  console.log(JSON.stringify(r)); const bad = Object.keys(r).filter(k => !r[k]); if (r.heldSeconds < 8 || r.heldSeconds > 40) bad.push('boards hold for a wrong time'); console.log(bad.length || errs.length ? 'FAIL ' + bad + ' ' + errs.join() : 'PASS'); await b.close(); process.exit(bad.length || errs.length ? 1 : 0);
})();
