// Scavengers in the real game: recruiting, following, fighting, dying, turning, being saved. Run: node test/survivors.js
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 500, height: 300 } }), errs = [];
  p.on('pageerror', e => errs.push(e.stack)); await p.goto('file://' + path.resolve(__dirname, '../www/index.html')); await p.waitForFunction(() => window.Rotward && Rotward.G);
  const r = await p.evaluate(() => { Rotward.solo = true;
    const R = Rotward, o = {}, step = n => { for (let i = 0; i < n && R.mode === 'play'; i++) R.update(1 / 40); }, fresh = () => { R.setLevel('town'); R.newGame(5); R.G.zs.length = 0; R.G.p.inv = 9999; return R.G; };
    let G = fresh(); o.three = G.surv.length === 3; const from = G.surv.map(s => [s.x, s.y]); step(1600); o.theyRoam = G.surv.filter((s, i) => Math.hypot(s.x - from[i][0], s.y - from[i][1]) > 30).length >= 2;
    G = fresh(); { const G = R.G, m = G.m; R.yaw = 0; G.p.x = m.start.cx * 24 + 12; G.p.y = (m.H - 5) * 24; const at = [[0, 0], [60, 0], [-60, 0], [0, -120], [0, -200]].map(d => [G.p.x + d[0], G.p.y + d[1]]); R.keys.KeyW = R.keys.ShiftLeft = true; let t = 0, k = 0; while (G.p.st > 1 && t < 40 * 30) { [G.p.x, G.p.y] = at[k]; R.update(1 / 40); if (!G.p.moving && k < 4) k++; t++; } R.keys.KeyW = R.keys.ShiftLeft = false; o.runSeconds = t / 40; let u = 0; while (G.p.st < 99 && u < 1200) { R.update(1 / 40); u++; } o.restSeconds = u / 40; }
    const join = (G, x, y) => { const s = G.surv[0]; s.goal = null; G.surv.length = 1; s.x = (x || G.p.x) + 20; s.y = y || G.p.y; R.fire('act'); return s; };
    G = fresh(); let s = join(G); o.joins = s.st === 'follow'; R.yaw = 0; R.keys.KeyW = true; step(160); R.keys.KeyW = false; step(40); o.follows = Math.hypot(s.x - G.p.x, s.y - G.p.y) < 75;
    let z = R.spawn('walker', 7); z.x = s.x + 50; z.y = s.y; step(400); o.fights = !G.zs.length || z.hp < 90;
    s.hp = 5; for (let i = 0; i < 4; i++) { z = R.spawn('runner', 7); z.x = s.x + 14; z.y = s.y + i * 3; } step(160); o.canDie = G.surv.length === 0; G.zs.length = 0; step(420); o.turns = G.zs.length >= 1;
    G = fresh(); s = join(G); const c = G.m.truck; G.p.x = c.x * 24 + 30; G.p.y = (c.y + 2) * 24 + 10; s.x = G.p.x - 25; s.y = G.p.y; G.found = 4; G.items = []; G.power = true; G.warm = 0; G.wave = 99; R.fire('act'); step(60); o.saved = G.saved === 1 && G.over === 'won'; R.draw(); return o;
  });
  console.log(JSON.stringify(r)); const bad = Object.keys(r).filter(k => !r[k]); if (r.runSeconds < 10) bad.push('runs too short'); if (r.restSeconds > 6) bad.push('rests too long'); console.log(bad.length || errs.length ? 'FAIL ' + bad + errs.join() : 'PASS'); await b.close(); process.exit(bad.length || errs.length ? 1 : 0);
})();
