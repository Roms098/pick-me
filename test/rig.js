// The skeletons, measured: bone lengths, feet that hold the ground, knees and elbows that bend the right way, no jumps, sound skin. Run: node test/rig.js
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 500, height: 300 } }), errs = [];
  p.on('pageerror', e => errs.push(e.stack)); await p.goto('file://' + path.resolve(__dirname, '../www/index.html')); await p.waitForFunction(() => window.Rotward && Rotward.G && World.ok);
  const r = await p.evaluate(() => {
    const d = (a, c) => Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]), rows = [], BONES = [['tL', 'kL'], ['kL', 'fL'], ['tR', 'kR'], ['kR', 'fR'], ['aL', 'eL'], ['aR', 'eR'], ['spine', 'head']];
    const test = (name, who, v, a, sec, o) => {
      const F = World.gauge(who, v, a, sec, o).slice(40), n = F.length, m = { stretch: 0, sink: 0, float: 0, slip: 0, knee: 9, elbow: -9, jump: 0, left: 0, both: 0 }; let bad = 0;
      for (const [x, y] of BONES) { const L = F.map(f => d(f[x], f[y])); m.stretch = Math.max(m.stretch, Math.max(...L) - Math.min(...L)); }
      // The handle stays in the closed hand, 9 cm past the wrist, whatever the arm does.
      if (F[0].tool) for (const f of F) m.hold = Math.max(m.hold || 0, Math.abs(d(f.tool, f.wR) - 0.0984));
      // A shambling corpse drags its right foot on purpose, so only the left one has to hold.
      const slips = []; F.forEach((f, i) => {
        const low = Math.min(f.heelL[1], f.ballL[1], f.heelR[1], f.ballR[1]); m.sink = Math.min(m.sink, low); m.float = Math.max(m.float, low); m.knee = Math.min(m.knee, f.kneeL, f.kneeR); m.elbow = Math.max(m.elbow, f.elbowL, f.elbowR);
        if (!i) return; const g = F[i - 1], go = v / 60; for (const k of ['hips', 'head', 'eL', 'eR', 'kL', 'kR']) m.jump = Math.max(m.jump, Math.hypot(f[k][0] - g[k][0], f[k][1] - g[k][1], f[k][2] - g[k][2] - go));
        for (const s of (o && o.ph && who !== 'runner' && who !== 'butcher' ? ['L'] : ['L', 'R'])) for (const e of ['heel', 'ball']) if (f[e + s][1] < 0.012 && g[e + s][1] < 0.012) slips.push(Math.abs(f[e + s][2] - g[e + s][2]) * 60);
      }); slips.sort((x, y) => x - y); m.slip = slips.length ? slips[Math.floor(slips.length * 0.9)] : 0;
      // left and right legs should do the same work
      const reach = s => { const q = F.map(f => f['f' + s][2] - f.hips[2]); return Math.max(...q) - Math.min(...q); }; m.left = Math.abs(reach('L') - reach('R')); for (const k in m) if (!isFinite(m[k])) bad++; m.bent = F.reduce((t, f) => t + f.head[2] - f.hips[2] - 0, 0) / n; m.name = name; m.v = v; m.bad = bad; rows.push(m);
    };
    for (const woman of [0, 1]) { const w = woman ? ' woman' : ' man'; test('walk' + w, 'player', 2, 'walk', 4, { woman }); test('run' + w, 'player', 4.4, 'run', 4, { woman }); test('sneak' + w, 'player', 1, 'sneak', 4, { woman }); test('stand' + w, 'player', 0, 'idle', 4, { woman }); }
    const LIVING = /^(guard|folk|sentry|ferro)/; for (const g of World.kinds().filter(k => LIVING.test(k))) test(g + ' walks', g, 1.8, 'walk', 3);
    for (const k of World.kinds().filter(k => k !== 'player' && k !== 'mate' && !LIVING.test(k) && !k.startsWith('mate'))) test(k + ' shambles', k, 1.1, 'walk', 4, { ph: 2 });
    for (const [a, q] of [['swing', t => (t * 2) % 1], ['build', null], ['fish', null], ['shoot', null]]) test('hand: ' + a, 'player', 0, a, 2, { q: q || undefined });
    const skin = World.kinds().map(k => [k, World.skinCheck(k)]); for (const body of [0, 1]) for (const cut of [0, 1, 2]) skin.push(['you ' + body + cut, World.skinCheck('player', { look: { body, cut, skin: 0, hair: 0, coat: 0 } })]); return { rows, skin };
  });
  let bad = 0; const f = v => v.toFixed(3).padStart(7); console.log('name'.padEnd(20), ' stretch    sink   float    slip    knee   elbow    jump  uneven');
  for (const m of r.rows) {
    const you = /man$|guard|folk|sentry|ferro/.test(m.name), run = /^run/.test(m.name), why = []; if (/^hand/.test(m.name)) { if (m.stretch > 0.001) why.push('bones stretch'); if (!(m.hold < 0.002)) why.push('handle leaves the hand'); if (m.bad) why.push('not a number'); if (why.length) bad++; console.log(m.name.padEnd(20), 'handle off by', f(m.hold || 9), why.length ? 'FAIL ' + why.join(', ') : 'ok'); continue; } if (m.hold > 0.002) why.push('handle leaves the hand'); if (/ walks$/.test(m.name) && m.bent > 0.035) why.push('stoops like the dead: ' + m.bent.toFixed(3)); if (m.knee > 5 || m.elbow < -5) why.push('nothing was measured'); if (m.bad) why.push('not a number'); if (m.stretch > 0.001) why.push('bones stretch'); if (m.sink < -0.03) why.push('feet in the ground'); if (!run && m.float > 0.035) why.push('floats'); if (m.slip > (run ? 0.9 : you ? 0.3 : 0.45)) why.push('feet slide'); if (m.knee < -0.02) why.push('knee bends back'); if (m.elbow > 0.05) why.push('elbow bends back'); if (m.jump > (run ? 0.14 : 0.09)) why.push('jumps'); if (you && m.left > 0.06) why.push('uneven legs');
    if (why.length) bad++; console.log(m.name.padEnd(20), f(m.stretch), f(m.sink), f(m.float), f(m.slip), f(m.knee), f(m.elbow), f(m.jump), f(m.left), why.length ? 'FAIL ' + why.join(', ') : 'ok');
  }
  for (const [k, s] of r.skin) if (s.bad || s.unused.length || Math.abs(s.foot - 0.09) > 0.02) { // the last one: feet sit on their own ankle bones, not astride
    bad++; console.log('FAIL skin', k, JSON.stringify(s)); } console.log('skin:', r.skin.length, 'bodies,', r.skin.reduce((n, q) => n + q[1].points, 0), 'points'); if (errs.length) { bad++; console.log(errs.join('\n')); }
  console.log(bad ? 'FAILED' : 'PASS'); await b.close(); process.exit(bad ? 1 : 0);
})();
