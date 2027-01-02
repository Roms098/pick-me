// The Neon District as a safe trading city: no dead inside, guards on the gates, stalls that trade in anything. Run: node test/city.js
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(), bad = []; p.on('pageerror', e => bad.push(e.message));
  await p.addInitScript(() => { window.requestAnimationFrame = () => 0; }); await p.goto('file://' + require('path').resolve(__dirname, '../www/index.html')); await p.waitForFunction(() => window.Rotward && Rotward.G);
  const o = await p.evaluate(() => {
    const R = Rotward, o = {}, T = 24; R.newGame(7); let G = R.G; R.flat = true; G.surv.length = 0; const m = G.m, z = m.zones.find(q => q.kind === 'city'), step = (s, f) => { for (let t = 0; t < s; t += 1 / 20) { G.p.hunger = G.p.thirst = 90; R.update(1 / 20); if (f) f(); } };
    const far = Logic.flood(m, Math.floor(G.p.x / T), Math.floor(G.p.y / T)), st = m.stalls.filter(s => s.sign !== undefined), gates = m.gates.filter(g => g.zone === 'city'), sen = G.camp.filter(n => n.gate);
    o.stalls = st.length >= 6; o.reach = st.every(s => [0, 1, 2].some(i => far[(s.y + 1) * m.W + s.x + i] > 0)); o.keepers = G.camp.filter(n => n.keeper).length === st.length;
    o.guarded = gates.length > 0 && gates.every(g => sen.some(n => { const k = g.v ? [n.x / T - g.at, n.y / T] : [n.y / T - g.at, n.x / T]; return Math.abs(k[0]) < 3 && k[1] > g.a - 2 && k[1] < g.b + 2; }));
    const s = st[0]; G.p.x = (s.x + 1.5) * T; G.p.y = (s.y + 1.6) * T; let inside = 0; step(20, () => { inside = Math.max(inside, G.zs.filter(R.inCity).length); });
    o.noDead = inside === 0; o.people = G.folk.length > 4; o.walkOnFloor = G.folk.every(f => Logic.walk(m, Math.floor(f.x / T), Math.floor(f.y / T)) && R.inCity(f)); o.offers = (R.target() || {}).kind === 'trade';
    const P = G.p; P.credits = 1000; P.rag = 3; P.seed = 2; let c = P.credits; R.sell('rag', true); o.sellsAny = P.credits > c && P.rag === 0; P.gear.push('machete'); c = P.credits; const got = R.sellGear(P.gear.indexOf('machete')); o.sellsGear = got > 0 && P.credits === c + got && !P.gear.includes('machete');
    c = P.credits; o.buysGear = R.buyGear('helmet') === '' && P.credits === c - 90 && (P.gear.includes('helmet') || P.wear.head === 'helmet'); o.once = R.buyGear('helmet') !== '';
    { const a = P.credits; R.buy('rag'); o.buysMore = P.rag === 1 && P.credits < a; }
    // the dead come to a gate: the guards bring them down and nothing gets through
    const g = gates.find(q => q.v && q.at === z.x) || gates[0], d = g.v ? g.at === z.x ? -1 : 1 : 1, mid = (g.a + g.b) / 2; P.x = (g.v ? g.at - d * 4 : mid) * T; P.y = (g.v ? mid : g.at - d * 4) * T; G.zs.length = 0; step(1);
    const k = R.KIND.walker; for (let i = 0; i < 4; i++) G.zs.push({ kind: 'walker', k, skin: k.skins[0], x: (g.v ? g.at + d * (6 + i) : mid) * T, y: (g.v ? mid : g.at + d * (6 + i)) * T, a: 0, hp: k.hp, max: k.hp, st: 'chase', see: 1, path: null, pi: 0, think: 0, wait: 0, step: 0, cd: 0, wind: 0, stun: 0, last: { x: P.x, y: P.y }, lost: 0, groan: 9, ph: 0, dir: 0, sawHide: false, sus: 0, flash: 0, mark: 0 });
    const mine = G.zs.slice(), hp = P.hp; let leak = 0; step(16, () => { leak = Math.max(leak, G.zs.filter(R.inCity).length); }); o.held = leak === 0 && P.hp >= hp - 1; o.shot = mine.filter(q => q.hp <= 0).length >= 2;
    P.x = (z.x + z.w + 20) * T; P.y = 74 * T; step(10); o.outside = !R.inCity() && G.zs.length > 0; o.onlyInCity = R.buyGear('cap') !== '' && R.sellGear(0) === 0;
    R.save(); const sv = R.saved(); R.newGame(sv.seed, false, sv); G = R.G; G.p.x = (s.x + 1.5) * T; G.p.y = (s.y + 1.6) * T; step(3); o.again = G.zs.filter(R.inCity).length === 0 && G.m.stalls.length === m.stalls.length;
    return o;
  }); console.log(JSON.stringify(o), bad.join('|')); const ok = !bad.length && Object.values(o).every(Boolean); console.log(ok ? 'PASS' : 'FAIL'); await b.close(); process.exit(ok ? 0 : 1);
})();
