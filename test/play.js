// Drives the real game in a browser: full escapes across the joined land from all six places, death, hiding, sight, sound and blind rules. Run: node test/play.js
const { chromium } = require('playwright'), path = require('path');
async function part(b, name, seeds) {
  const p = await b.newPage({ viewport: { width: 915, height: 412 } }), errs = [];
  p.on('pageerror', e => errs.push(e.stack));
  if (!/townC/.test(name)) await p.addInitScript(() => { const q = HTMLCanvasElement.prototype, get = q.getContext; q.getContext = function (k, ...a) { return /webgl/.test(k) ? null : get.call(this, k, ...a); }; }); // rules only: no 3D to slow things down
  await p.goto('file://' + path.resolve(__dirname, '../www/index.html')); await p.waitForFunction(() => window.Rotward && Rotward.G);
  const r = await p.evaluate(([name, seeds]) => {
    Rotward.setLevel(name.replace(/[A-Z]$/, '') in Logic.MAPS ? name.replace(/[A-Z]$/, '') : 'town'); const d3 = name === 'townC'; Rotward.flat = !d3; const R = Rotward, L = Logic; R.solo = name === 'rules'; const out = {}, step = n => { for (let i = 0; i < n && R.mode === 'play'; i++) R.update(1 / 40); };
    const clear = () => { for (const k in R.keys) R.keys[k] = false; };
    // Walk to a tile with real key presses, along the real map.
    function walkTo(x, y, god, run, lim) {
      const G = R.G, T = 24; let trail = null, seen = ''; for (let i = 0; i < (lim || 16000) && R.mode === 'play' && !G.over; i++) {
        if (god) { G.p.hp = 100; G.p.inv = 1; }
        const px = Math.floor(G.p.x / T), py = Math.floor(G.p.y / T), at = px + ',' + py; if (at !== seen) { const k = trail ? trail.findIndex(c => c[0] === px && c[1] === py) : -1; trail = k >= 0 ? trail.slice(k + 1) : L.findPath(G.m, px, py, x, y); seen = at; } const q = trail; if (!q || !q.length) { const dx = x * T + 12 - G.p.x, dy = y * T + 12 - G.p.y; if (!L.walk(G.m, x, y) ? Math.hypot(px * T + 12 - G.p.x, py * T + 12 - G.p.y) < 4 : Math.hypot(dx, dy) < 14) break; if (!L.walk(G.m, x, y)) { const c = [px * T + 12 - G.p.x, py * T + 12 - G.p.y]; R.keys.KeyD = c[0] > 2; R.keys.KeyA = c[0] < -2; R.keys.KeyS = c[1] > 2; R.keys.KeyW = c[1] < -2; R.update(1 / 40); continue; } R.keys.KeyD = dx > 3; R.keys.KeyA = dx < -3; R.keys.KeyS = dy > 3; R.keys.KeyW = dy < -3; }
        else { const dx = q[0][0] * T + 12 - G.p.x, dy = q[0][1] * T + 12 - G.p.y, c = [px * T + 12 - G.p.x, py * T + 12 - G.p.y], sl = q[0][0] === px ? c[0] : dx, sv = q[0][1] === py ? c[1] : dy; R.keys.KeyD = sl > 2; R.keys.KeyA = sl < -2; R.keys.KeyS = sv > 2; R.keys.KeyW = sv < -2; }
        R.keys.ShiftLeft = !!run; if (!G.p.busy) { if (G.p.wet < 45 && G.p.water) R.fire('drink'); else if (G.p.fed < 45 && G.p.food) R.fire('eat'); } R.update(1 / 40);
      } clear();
    }
    const play = (seed, god, run) => {
      R.newGame(seed); R.yaw = 0; const G = R.G; if (d3) { R.draw(); if (!World.ok) throw new Error('no 3D'); }
      while (G.items.some(i => i.type === 'part') && R.mode === 'play' && !G.over) { const f = G.items.filter(i => i.type === 'part').sort((a, c) => Math.hypot(a.x - G.p.x, a.y - G.p.y) - Math.hypot(c.x - G.p.x, c.y - G.p.y))[0], n = G.found; walkTo(Math.floor(f.x / 24), Math.floor(f.y / 24), god, run); if (G.found === n) break; if (d3) R.draw(); }
      // Mend the truck, hold out, then drive: follow the widest way to the nearest end of the main road.
      for (const o of [G.m.truck]) { if (G.over || G.found < G.L.need) break; walkTo(o.x, o.y, god, run); R.fire('act'); for (let i = 0; i < 1500 && R.mode === 'play'; i++) { if (god) { G.p.hp = 100; G.p.inv = 1; } R.update(1 / 40); if (G.power && G.warm <= 0) { R.fire('act'); break; } } for (let i = 0; i < 80; i++) R.update(1 / 40); }
      if (G.p.drive) { const w = L.roomy(G.m), c = G.car; let stuck = 0, rev = 0, ex = null; const end = G.m.exits.map(e => [e, L.findPath(w, Math.floor(c.x / 24), Math.floor(c.y / 24), e.x, e.y)]).filter(q => q[1]).sort((a, c) => a[1].length - c[1].length)[0][0]; for (let i = 0; i < 6000 && R.mode === 'play' && !G.over; i++) { if (god) c.hp = 100; const x = Math.floor(c.x / 24), y = Math.floor(c.y / 24) ; if (i % 12 === 0) ex = L.findPath(w, x, y, end.x, end.y) || L.findPath(G.m, x, y, end.x, end.y); const q = ex && (ex[Math.min(3, ex.length - 1)]); if (!q) break; let a = Math.atan2(q[1] * 24 + 12 - c.y, q[0] * 24 + 12 - c.x); stuck = Math.abs(c.v) < 12 ? stuck + 1 : 0; if (stuck > 30) { rev = 40; stuck = 0; } if (rev-- > 0) a = c.a + Math.PI; R.keys.KeyD = Math.cos(a) > 0.38; R.keys.KeyA = Math.cos(a) < -0.38; R.keys.KeyS = Math.sin(a) > 0.38; R.keys.KeyW = Math.sin(a) < -0.38; R.update(1 / 40); } clear(); }
      step(200); return { over: G.over, found: G.found, power: G.power, t: Math.round(G.t), kills: G.kills, hp: G.p.hp, why: G.why };
    };
    if (name !== 'rules') return seeds.map(s => play(s, !/careless|calm/.test(name), name === 'careless'));
    // Bench: one zombie in a lit room.
    const scene = (kind, dx, face, opt) => { R.newGame(42); const G = R.G, m = G.m; G.zs.length = 0; G.surv.length = 0; G.camp.length = 0; G.p.a = 0; for (let y = 3, ok = 0; y < m.H - 3 && !ok; y++) for (let x = 6; x < m.W - 12 && !ok; x++) { ok = 1; for (let i = -6; i < 7; i++) for (let j = -1; j < 2; j++) if (!L.walk(m, x + i, y + j) || m.tall[(y + j) * m.W + x + i] || m.gt[(y + j) * m.W + x + i] === 4) ok = 0; if (ok) { G.p.x = x * 24 + 12; G.p.y = y * 24 + 12; } } const z = R.spawn(kind, 7); z.x = G.p.x + dx; z.y = G.p.y; z.a = face; z.wait = 99; Object.assign(G.p, opt || {}); return [G, z]; };
    let [G, z] = scene('walker', 60, Math.PI); step(60); out.seesFront = z.st;
    [G, z] = scene('walker', 60, 0, { crouch: true }); step(60); out.missesBehind = z.st;
    [G, z] = scene('listener', 60, Math.PI, { crouch: true }); step(60); out.listenerIgnoresStill = z.st;
    [G, z] = scene('walker', 26, 0, { crouch: true }); G.p.a = 0; R.keys.KeyD = false; R.fire('melee'); out.sneakKill = G.zs.length === 0;
    [G, z] = scene('walker', 60, 0); G.p.a = Math.PI; const kinds = []; z.wait = 99; R.fire('throw'); step(40); out.bottleLures = z.st;
    const hide = (chasing) => { R.newGame(42); const G = R.G; G.zs.length = 0; G.surv.length = 0; G.camp.length = 0; const o = G.m.props.find(q => q.type === 'wardrobe'), rm = G.m.rooms.find(q => q.id === o.room); const c = []; for (let j = -1; j <= o.h; j++) for (let i = -1; i <= o.w; i++) if ((i < 0 || i >= o.w) !== (j < 0 || j >= o.h) && L.walk(G.m, o.x + i, o.y + j)) c.push([o.x + i, o.y + j]); G.p.x = c[0][0] * 24 + 12; G.p.y = c[0][1] * 24 + 12; const z = R.spawn('walker', 7); z.x = rm.cx * 24 + 12; z.y = rm.cy * 24 + 12; if (Math.hypot(z.x - G.p.x, z.y - G.p.y) < 40) z.y += 40; z.a = Math.atan2(G.p.y - z.y, G.p.x - z.x); if (chasing) { z.st = 'chase'; z.last = { x: G.p.x, y: G.p.y }; } else { z.a += Math.PI; z.wait = 2; } R.fire('act'); const was = !!G.p.hide; step(400); return { was, still: !!G.p.hide, hp: G.p.hp }; };
    out.hideSeen = hide(true); out.hideUnseen = hide(false);
    clear(); return out;
  }, [name, seeds]);
  await p.close(); if (errs.length) throw new Error(name + ': ' + errs.join()); return r;
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const P = { townA: [3], townC: [90], woodsA: [11], farmA: [42, 7], passA: [77], cityA: [31], lakeA: [5], careless: [1, 2, 3], calm: [1, 2, 3], rules: [] }, o = {};
  const todo = Object.keys(P).filter(k => !process.argv[2] || process.argv[2].split(',').includes(k)); for (const k of Object.keys(P)) if (!todo.includes(k)) delete P[k];
  await Promise.all([0, 1, 2].map(async () => { while (todo.length) { const k = todo.shift(); o[k] = await part(b, k, P[k]); } }));
  const row = e => [e.over || 'stuck', e.found + ' found', e.t + 's', e.kills + ' down', e.why || ''].join(' ');
  for (const k in P) console.log(k, k === 'rules' ? JSON.stringify(o[k]) : o[k].map(row).join(' | '));
  const r = o.rules || {}, ok = Object.keys(P).filter(k => !/careless|calm|rules/.test(k)).flatMap(k => o[k]).every(e => e.over === 'won') && (!o.rules || r.seesFront === 'chase' && r.missesBehind === 'patrol' && r.listenerIgnoresStill === 'patrol' && r.sneakKill && r.bottleLures === 'look' && r.hideSeen.was && !r.hideSeen.still && r.hideUnseen.was && r.hideUnseen.still);
  console.log(ok ? 'PASS' : 'FAIL'); await b.close(); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
