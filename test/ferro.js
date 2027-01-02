// Ferro's ranks, the rail blade, Overdrive and the bending shot, in the real game.
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 960, height: 540 } }), bad = []; p.on('pageerror', e => bad.push(e.stack));
  await p.addInitScript(() => { window.requestAnimationFrame = () => 0; }); await p.goto('file://' + path.join(__dirname, '../www/index.html')); await p.waitForFunction(() => window.Rotward && Rotward.G);
  const r = await p.evaluate(() => {
    const R = Rotward, o = {}; R.newGame(7); let G = R.G; const P = G.p, T = 24, clear = () => { G.zs.length = 0; }, dead = (dx, dy, hp) => { const z = { kind: 'walker', k: R.KIND.walker, skin: 'patient', look: 0, x: P.x + dx, y: P.y + dy, hp: hp || 60, st: 'patrol', a: Math.PI, stun: 0, see: 0, sus: 0, wait: 0, cd: 0, wind: 0, flash: 0, hurt: 0, path: null, step: 0, hit: 0 }; G.zs.push(z); return z; };
    const f = G.camp.find(n => n.who === 'ferro'); o.stands = !!f; P.x = f.x + 20; P.y = f.y + 6; clear(); o.offered = R.target() && R.target().kind === 'ferro';
    R.overdrive(); o.lockedFirst = !(P.over > 0) && document.querySelector('#bOver').hidden; o.notYet = !R.rankUp();
    G.kills = 10; R.openBag('ferro'); const btn = [...document.querySelectorAll('#sheet button')].filter(q => !q.disabled); o.oneOpen = btn.length === 1; btn[0].click(); R.shutBag(); o.ranked = P.rank === 1 && (P.wear.hand === 'edge' || P.gear.includes('edge')) && P.heat === 100; P.wear.hand = 'edge'; P.cond.edge = 100;
    // An open piece of ground to fight on.
    const m = G.m; let at = null; for (let y = 10; y < m.H - 10 && !at; y++) for (let x = 10; x < m.W - 14; x++) { let ok = true; for (let j = -3; j < 4 && ok; j++) for (let i = -3; i < 9; i++) if (!Logic.walk(m, x + i, y + j)) { ok = false; break; } if (ok) { at = [x, y]; break; } } P.x = at[0] * T + 12; P.y = at[1] * T + 12; G.cam.x = P.x; G.cam.y = P.y;
    const hit = () => { P.cd = 0; P.st = 100; P.a = 0; R.fire('melee'); }; clear(); let side = dead(6, 34, 500), front = dead(30, 0, 500); front.st = side.st = 'chase'; hit(); o.cutsWide = side.hp < 500 && front.hp < 500; clear(); let far = dead(100, 0, 500); far.st = 'chase'; hit(); o.noReach = far.hp === 500;
    R.overdrive(); o.goes = P.over > 7 && P.heat === 0; hit(); o.wave = far.hp < 500; clear(); const hp = P.hp; for (let i = 0; i < 200; i++) { clear(); R.update(0.05); } o.ends = P.over === 0; o.heatLow = P.heat < 100;
    P.been = ['a', 'b', 'c']; R.rankUp(); o.rank2 = P.rank === 2; clear(); P.ammo = 5; P.a = 0; const a = dead(60, 0, 500), c = dead(110, 40, 500); P.cd = 0; R.fire('shoot'); o.bends = a.hp < 500 && c.hp < 500; clear();
    P.credits = 0; const k = Object.keys(Robot.RELIC)[0]; P[k] = 8; R.sell(k, true); o.counts = P.sold === 8; R.rankUp(); o.rank3 = P.rank === 3; P.heat = 40; R.save(); { const s = R.saved(); R.newGame(s.seed, false, s); }; G = R.G; o.kept = G.p.rank === 3 && G.p.heat === 40 && G.p.sold === 8 && G.p.been.length >= 3; return o;
  });
  console.log(JSON.stringify(r)); const ok = !bad.length && Object.values(r).every(Boolean); bad.forEach(e => console.log(e)); console.log(ok ? 'PASS' : 'FAIL'); await b.close(); process.exit(ok ? 0 : 1);
})();
