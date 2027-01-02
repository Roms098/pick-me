// Building, storing, growing, fishing and cooking in the real game. Run: node test/home.js
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 500, height: 300 } }), errs = [];
  p.on('pageerror', e => errs.push(e.stack)); await p.goto('file://' + path.resolve(__dirname, '../www/index.html')); await p.waitForFunction(() => window.Rotward && Rotward.G);
  const r = await p.evaluate(() => {
    const R = Rotward, L = Logic, T = 24, o = {}; R.flat = true; R.yaw = 0; let G;
    const step = (n, f) => { for (let i = 0; i < n && R.mode === 'play'; i++) { if (f) f(); R.update(1 / 40); } };
    const fresh = () => { R.setLevel('town'); R.newGame(7); G = R.G; G.zs.length = G.surv.length = G.camp.length = 0; G.left = {}; G.p.inv = 1e9; return G; };
    // An open piece of grass, far from houses, 9 by 9.
    const field = () => { const m = G.m; for (let y = 30; y < m.H - 20; y++) for (let x = 8; x < m.W - 20; x++) { let ok = true; for (let j = -2; j < 11 && ok; j++) for (let i = -2; i < 11; i++) { const k = (y + j) * m.W + x + i; if (m.gt[k] !== 0 || m.block[k] || m.g[k] !== 1) { ok = false; break; } } if (ok && !G.snowAt(x, y)) return [x, y]; } throw new Error('no field'); };
    const rich = n => { for (const k of ['wood', 'nails', 'rag', 'scrap']) G.p[k] = n; }, stand = (x, y, a) => { G.p.x = x * T + 12; G.p.y = y * T + 12; G.p.a = a || 0; };
    const put = (k, x, y) => { stand(x - 1, y, 0); R.startPlan(k); step(2); R.fire('act'); step(75); G.plan = null; return G.built.find(q => q.x === x && q.y === y); };

    fresh(); let [X, Y] = field(); rich(40); const wood0 = G.p.wood;
    const w = put('wall', X + 3, Y + 3); o.wallBuilt = !!w && w.kind === 'wall' && G.p.wood === wood0 - 1 && G.p.nails === 39; stand(X + 2, Y + 3, 0); R.keys.KeyD = true; step(60); R.keys.KeyD = false; o.wallStops = G.p.x < (X + 3) * T; o.wallHides = !L.los(G.m, (X + 1) * T, (Y + 3) * T + 12, (X + 6) * T, (Y + 3) * T + 12);
    stand(X + 2, Y + 3, 0); R.startPlan('wall'); step(2); o.noDouble = !!R.target().off; G.plan = null; G.p.wood = 0; R.startPlan('wall'); step(2); o.needsPlanks = /Not enough/.test(R.target().label); G.plan = null; rich(40);
    const g = put('gate', X + 5, Y + 6); o.gateBuilt = g && g.kind === 'gate'; stand(X + 4, Y + 6, 0); R.keys.KeyD = true; step(70); R.keys.KeyD = false; o.gateLetsYouIn = G.p.x > (X + 6) * T;
    stand(X + 2, Y + 3, 0); rich(2); const pw = G.p.wood; R.startPlan('undo'); step(2); R.fire('act'); step(60); G.plan = null; o.takesApart = !G.built.includes(w) && G.p.wood === pw + 1 && !G.m.shut[(Y + 3) * G.m.W + X + 3];
    const inside = G.m.rooms[0]; stand(inside.cx, inside.cy, 0); rich(40); R.startPlan('plot'); step(2); o.bedsOutside = !!R.target().off; G.plan = null;

    // A closed yard: the dead must break in, and do.
    fresh(); [X, Y] = field(); rich(0); const ring = []; for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) if (i === 0 || j === 0 || i === 6 || j === 6) ring.push(R.setUp({ kind: 'wall', x: X + i, y: Y + j, v: 0, board: 150, max: 150 })); stand(X + 3, Y + 3);
    const z = R.spawn('walker', 7); z.x = (X + 3) * T + 12; z.y = (Y + 9) * T + 12; let n = 0; const drive = () => { z.st = 'look'; z.sus = 9; z.wait = 0; z.last = { x: G.p.x, y: G.p.y }; }; step(200, drive); o.yardHolds = G.built.length === 24 && ring.some(q => q.board < 150); while (G.built.length === 24 && n++ < 3000) step(1, drive); o.yardBreaks = G.built.length === 23; o.yardSeconds = Math.round(5 + n / 40); step(240, drive); o.comesIn = z.y < (Y + 6) * T;
    // With a gap it takes the gap.
    fresh(); [X, Y] = field(); for (let i = 0; i < 9; i++) if (i !== 8) R.setUp({ kind: 'wall', x: X + i, y: Y + 5, v: 0, board: 150, max: 150 }); stand(X + 4, Y + 2); const z2 = R.spawn('walker', 7); z2.x = (X + 4) * T + 12; z2.y = (Y + 8) * T + 12; for (let i = 0; i < 900 && z2.y > (Y + 4) * T; i++) step(1, () => { z2.st = 'look'; z2.sus = 9; z2.wait = 0; z2.last = { x: G.p.x, y: G.p.y }; }); o.goesRound = z2.y < (Y + 5) * T && G.built.every(q => q.board === 150);

    // The box, through its real buttons.
    fresh(); [X, Y] = field(); rich(9); G.p.scrap = 2; G.p.gear = ['cap']; const box = put('box', X + 3, Y + 3); stand(X + 2, Y + 3); R.fire('act'); o.boxOpens = R.mode === 'bag' && !document.querySelector('#store').hidden; document.querySelector('#bagGo').click(); o.storesAll = G.p.wood === 0 && G.p.nails === 0 && G.p.gear.length === 0 && box.store.wood === 6 && box.gear[0] === 'cap'; const all = [...document.querySelectorAll('#store button')]; all.find(q => /Plank/.test(q.textContent)).click(); o.takesOne = G.p.wood === 1 && box.store.wood === 5; document.querySelector('#bagShut').click();
    R.save(); const s = R.saved(); R.newGame(s.seed, false, s); G = R.G; const b2 = G.built[0]; o.boxSaved = G.built.length === 1 && b2.store.wood === 5 && b2.gear[0] === 'cap' && G.m.shut[b2.y * G.m.W + b2.x] === 1; const items = G.items.length; R.takeDown(b2, true); o.brokenSpills = G.items.length > items + 5;

    // The garden.
    fresh(); [X, Y] = field(); G.sky = G.wx = 'clear'; rich(9); G.p.potato = 1; G.p.onion = 0; G.p.pondw = 3; const plot = put('plot', X + 3, Y + 3); stand(X + 2, Y + 3); R.fire('act'); step(80); o.planted = plot.crop === 'potato' && G.p.potato === 0; plot.wet = 0; R.fire('act'); step(60); o.watered = plot.wet > 0.9 && G.p.pondw === 2 && G.p.bottle === 3; step(40 * 30); const fast = plot.g; plot.wet = 0; const a0 = plot.g; step(40 * 30, () => { plot.wet = 0; }); o.dryIsSlow = plot.g - a0 < fast * 0.3 && fast > 0.05; plot.g = 0.999; plot.wet = 1; rich(0); step(60); o.ready = /Harvest/.test(R.target().label); R.fire('act'); step(90); o.harvest = G.p.potato >= 3 && !plot.crop;

    // Fishing, then supper.
    fresh(); const pond = G.m.props.find(q => q.type === 'pond'); G.p.gear = []; G.p.wear.hand = 'rod'; G.p.cond.rod = 100; let px = 0; for (let x = pond.x; x < pond.x + 7 && !px; x++) if (L.walk(G.m, x, pond.y + 4)) { stand(x, pond.y + 4, -1.5); px = x; } G.p.y -= 8; o.canFish = R.target().label === 'Fish'; let got = 0, lost = 0; for (let k = 0; k < 4; k++) { R.fire('act'); if (!G.p.busy) break; step(600, () => { if (G.p.busy && G.p.busy.on) R.fire('act'); }); } got = G.p.fish + G.p.scrap; o.catches = got >= 4; const f0 = G.p.fish; R.fire('act'); step(20); R.fire('act'); o.tooEarly = G.p.fish === f0 && !G.p.busy; G.caught[pond.id] = 5; R.fire('act'); o.pondRunsOut = !G.p.busy;
    G.p.wear.hand = 'axe'; G.p.wet = 99; G.p.bottle = 1; G.p.pondw = 0; R.fire('act'); step(90); o.pondWater = G.p.pondw === 1 && G.p.bottle === 0;
    const keep = Object.assign({}, { fish: 2, potato: 2, onion: 1, water: 1, pondw: 1, bottle: 0 }); fresh(); [X, Y] = field(); rich(9); Object.assign(G.p, keep); const camp = put('camp', X + 3, Y + 3); o.campLit = camp.fuel > 0 && G.m.fires.some(f => f.b === camp); G.p.wood = 0; stand(X + 2, Y + 3); step(2); o.cookOffer = R.target().kind === 'cook'; const C = id => { const q = R.COOK.find(k => k.id === id); R.make(q); step(140); }; C('baked'); o.bakes = G.p.baked === 1 && G.p.potato === 1; C('stew'); o.stews = G.p.stew === 1 && G.p.fish === 1 && G.p.water === 0; C('grill'); C('water'); o.boils = G.p.grill === 1 && G.p.water === 1 && G.p.pondw === 0; G.p.fed = 10; G.p.wet = 50; R.eat('stew'); step(90); o.stewFills = G.p.fed > 85 && G.p.wet > 70; camp.fuel = 0.5; step(60); o.burnsOut = camp.fuel === 0 && !G.m.fires.some(f => f.b === camp); G.p.potato = 1; R.make(R.COOK[0]); o.noFireNoFood = !G.p.busy; G.p.wood = 1; R.fire('act'); step(50); o.relights = camp.fuel > 100 && G.m.fires.some(f => f.b === camp);
    // Rain fills the barrel, a tree gives planks, a bedroll gives sleep.
    rich(9); const bar = put('barrel', X + 5, Y + 5); G.wx = G.sky = 'rain'; step(40 * 60); o.barrelFills = bar.water > 2; G.p.wet = 40; stand(X + 4, Y + 5); R.fire('act'); step(70); o.barrelDrink = G.p.wet > 85;
    const tree = G.m.props.find(q => q.type === 'tree' && L.walk(G.m, q.x - 1, q.y) && !G.m.props.some(k => k !== q && k.type !== 'tree' && Math.hypot(k.x - q.x, k.y - q.y) < 5)); G.p.wood = 0; G.p.wear.hand = 'axe'; G.p.cond.axe = 90; stand(tree.x - 1, tree.y); R.fire('act'); step(150); o.branches = G.p.wood === 2 && G.cut.includes(tree.id); rich(9); const roll = put('roll', X + 7, Y + 7); G.p.rest = 40; G.zs.length = 0; G.danger = 0; stand(X + 6, Y + 7); R.fire('act'); step(2); o.bedroll = G.p.sleep;
    return o; });
  await b.close(); const bad = Object.keys(r).filter(k => r[k] === false); console.log(JSON.stringify(r)); if (errs.length || bad.length) { console.log('FAIL', bad, errs.slice(0, 3)); process.exit(1); } console.log('PASS');
})();
