// Jobs and traits, body wounds, the power cut, the generator, and cars you can repair. Run: node test/deep.js
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 500, height: 300 } }), errs = [];
  p.on('pageerror', e => errs.push(e.stack)); await p.goto('file://' + path.resolve(__dirname, '../www/index.html')); await p.waitForFunction(() => window.Rotward && Rotward.G);
  const r = await p.evaluate(() => {
    const R = Rotward, T = 24, o = {}, $ = s => document.querySelector(s); R.flat = true; R.yaw = 0; let G;
    const step = n => { for (let i = 0; i < n && R.mode === 'play'; i++) R.update(1 / 40); };
    const fresh = seed => { R.setLevel('town'); R.newGame(seed || 7); G = R.G; G.zs.length = G.surv.length = G.camp.length = 0; for (const k in G.left) G.left[k] = 0; return G; };
    const be = (job, ...traits) => { R.who.job = job; R.who.traits = traits; };
    const field = () => { const m = G.m; for (let y = 30; y < m.H - 20; y++) for (let x = 8; x < m.W - 20; x++) { let ok = true; for (let j = -2; j < 11 && ok; j++) for (let i = -2; i < 11; i++) { const k = (y + j) * m.W + x + i; if (m.gt[k] !== 0 || m.block[k] || m.g[k] !== 1) { ok = false; break; } } if (ok && !G.snowAt(x, y)) return [x, y]; } throw new Error('no field'); };
    const stand = (x, y) => { G.p.x = x * T + 12; G.p.y = y * T + 12; };

    o.overallsByDefault = R.who.look.cut === 2 && R.who.look.body === 1 && R.who.look.hair === 0;
    // The screen: points can never go below zero.
    $('#bPlay').click(); o.screenOpens = !$('#who').hidden; const card = n => [...document.querySelectorAll('.cards button')].find(q => q.querySelector('strong').textContent === n);
    card('Courier').click(); o.noPointsNoStrengths = card('Hard shell').disabled; card('Bad knee').click(); card('Hard shell').click(); o.tradeWorks = R.who.traits.join() === 'knee,tough'; o.cannotTakeBack = card('Bad knee').disabled; o.oppositesClash = card('Thin shell').disabled; o.kept = JSON.parse(localStorage.getItem('rotward.who')).job === 'post';
    be('none'); fresh(); const w0 = G.p.wood; be('wood'); fresh(); o.joiner = G.p.wood === w0 + 3 && G.p.nails === 8 && G.p.xp.build > 40; be('boat'); fresh(); o.angler = G.p.gear.includes('rod'); be('post'); fresh(); o.courier = G.p.wear.feet === 'soft';

    // Strengths and weaknesses change the numbers.
    const blow = (...t) => { be('none', ...t); fresh(); G.p.wear = { hand: 'fists' }; R.hurtP(40, 0, 'Test'); return 100 - G.p.hp; }; const mid = blow(); o.tough = blow('tough') < mid; o.frail = blow('frail') > mid;
    const dash = (leg, ...t) => { be('none', ...t); fresh(); const [x, y] = field(); stand(x, y); if (leg) G.p.hurt.leg = { v: leg, wrap: false }; const x0 = G.p.x; R.keys.KeyD = R.keys.ShiftLeft = true; step(60); R.keys.KeyD = R.keys.ShiftLeft = false; return G.p.x - x0; };
    const fast = dash(0); o.kneeSlows = dash(0, 'knee') < fast * 0.93; o.legSlows = dash(90) < fast * 0.75;

    // Wounds land somewhere, a bandage binds the worst one, and it heals.
    be('none'); fresh(); G.p.inv = 0; R.hurtP(30, 0, 'Test'); const k = Object.keys(G.p.hurt)[0]; o.woundLands = !!k && G.p.hurt[k].v > 15; G.p.bleed = 0; G.p.hp = 100; G.p.bandage = 1; R.heal(); step(80); o.bound = G.p.hurt[k].wrap === true && G.p.bandage === 0; G.p.fed = G.p.wet = 100; const v0 = G.p.hurt[k].v; step(400); o.heals = G.p.hurt[k].v < v0 - 3; G.p.hurt[k].v = 0.1; step(20); o.healsFully = !G.p.hurt[k];

    // The grid fails on the night the land decides, and a generator brings light, heat and cold back.
    fresh(); G.p.inv = 1e9; G.nights = G.off - 1; G.t = G.nights * 270 + 198; step(120); o.powerFails = G.dark && !G.m.houses.some(h => h.lit); const [X, Y] = field(); stand(X + 2, Y + 3); G.zs.length = 0; G.p.fish = 4; R.spoil(); o.foodSpoils = G.p.fish === 2;
    const g = R.setUp({ kind: 'gen', x: X + 3, y: Y + 3, v: 0, board: 80, max: 80, fuel: 0 }); o.genWantsPetrol = R.target().kind === 'fuelup' && R.target().off; G.p.gas = 1; R.fire('act'); step(80); o.genRuns = g.fuel > 45 && G.p.gas === 0; G.p.fish = 4; R.spoil(); o.genKeepsFood = G.p.fish === 4; o.genCooks = R.target().kind === 'cook'; const f0 = g.fuel; step(400); o.genBurns = g.fuel < f0 - 1; R.takeDown(g); o.lampGone = !G.m.lamps.some(l => l.gen);

    // The same seed is the same land however long the page has been open.
    { const h = () => JSON.stringify(['woods', 'lake', 'city'].map(k => Logic.generateTown(3, k).props)), first = h(); o.sameLand = true; for (let i = 0; i < 14; i++) if (h() !== first) o.sameLand = false; }
    // Cars: same places for the same land, repaired with scrap, driven, loaded, kept in the save, but no way out.
    fresh(3); const at = G.lot.map(c => c.x + ',' + c.y).join(); fresh(3); o.sameCars = at === G.lot.map(c => c.x + ',' + c.y).join() && G.lot.length > 3; o.cars = G.lot.length;
    const c = G.lot[0], K = Math.cos(c.a); G.p.inv = 1e9; G.p.x = c.x + K * 10; G.p.y = c.y + 30; G.items = G.items.filter(i => i.type === 'part'); G.p.scrap = G.p.gas = 0; o.needsScrap = R.target().kind === 'wire' && R.target().off; G.p.scrap = 3; R.fire('act'); step(230); o.repaired = c.runs && G.p.scrap === 0 && c.hp >= 55; G.zs.length = 0; R.fire('act'); o.getsIn = G.p.drive && G.cur === c; const x0 = c.x; R.keys[K > 0 ? 'KeyD' : 'KeyA'] = true; step(60); R.keys.KeyD = R.keys.KeyA = false; o.drives = Math.abs(c.x - x0) > 40; 
    R.save(); let s = R.saved(); R.newGame(s.seed, false, s); G = R.G; o.savedDriving = G.p.drive && G.cur === G.lot[0] && Math.abs(G.cur.x - c.x) < 1 && G.cur.runs; G.zs.length = 0; for (const k in G.left) G.left[k] = 0; G.p.inv = 1e9;
    { const e = G.m.exits[0], q = G.cur; q.x = e.x * T + 12; q.y = e.y * T + 12; step(2); o.onlyTruckLeaves = !G.over; q.x = c.x; q.y = c.y; } R.getOut(); const d = G.lot[0]; G.p.x = d.x - Math.cos(d.a) * 30; G.p.y = d.y - Math.sin(d.a) * 30 + 26; o.bootOffered = R.target().kind === 'open'; G.p.food = 2; G.p.wood = 1; R.fire('act'); const had = d.store.food || 0; $('#bagGo').click(); o.bootHolds = d.store.food === had + 2 && G.p.food === 0; R.shutBag(); R.save(); s = R.saved(); R.newGame(s.seed, false, s); G = R.G; o.bootSaved = G.lot[0].store.food === had + 2;

    // A car parked against the red truck must not hide it.
    { fresh(5); const t = G.m.truck, c = G.lot[0]; G.p.x = (t.x + 1.5) * T; G.p.y = (t.y + t.h) * T + 10; c.x = G.p.x + 20; c.y = G.p.y + 30; o.truckFirst = R.target().kind === 'power'; R.save(); }
    // An older save, from before any of this, still loads.
    s = R.saved(); delete s.lot; delete s.cur; delete s.p.who; delete s.p.hurt; R.newGame(s.seed, false, s); step(5); o.oldSave = R.G.p.who.job === 'none' && R.mode === 'play'; be('none'); return o;
  });
  let bad = 0; for (const k in r) { const ok = r[k] !== false && r[k] !== undefined; if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', k, r[k] === true ? '' : r[k]); } if (errs.length) { bad++; console.log(errs.join('\n')); }
  console.log(bad ? 'FAILED' : 'PASS'); await b.close(); process.exit(bad ? 1 : 0);
})();
