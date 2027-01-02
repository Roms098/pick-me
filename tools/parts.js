// Takes a small picture of every robot part from its real model and writes www/js/partsheet.js. Run after changing a part: node tools/parts.js [contact sheet.png]
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 600, height: 300 } }), errs = [];
  p.on('pageerror', e => errs.push(e.stack)); await p.addInitScript(() => { window.requestAnimationFrame = () => 0; }); await p.goto('file://' + path.resolve(__dirname, '../www/index.html')); await p.waitForFunction(() => window.Rotward && Rotward.G);
  const r = await p.evaluate(big => {
    Rotward.draw(); const gl = document.querySelector('#world'), ids = Object.keys(Robot.PART), N = 32, K = 6, cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
    const [sheet, sg] = cv(N * 10, N * Math.ceil(ids.length / 10)), [t, tg] = cv(N * K, N * K), [all, ag] = cv(big ? 1700 : 1, big ? 1500 : 1); ag.fillStyle = '#2a3040'; ag.fillRect(0, 0, 1700, 1500); ag.imageSmoothingEnabled = false;
    ids.forEach((id, n) => {
      const q = Robot.PART[id], turn = q.slot === 'mArms' ? /coil|shield/.test(id) ? 0.9 : -0.45 : 0.55; World.shoot({ [q.slot]: id }, q.slot, N * K, turn); tg.drawImage(gl, 0, 0); const d = tg.getImageData(0, 0, N * K, N * K).data, o = sg.createImageData(N, N), on = new Uint8Array(N * N);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let R = 0, G = 0, B = 0, c = 0; for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const k = ((y * K + j) * N * K + x * K + i) * 4; if (d[k] > 240 && d[k + 1] < 20 && d[k + 2] > 240) continue; R += d[k]; G += d[k + 1]; B += d[k + 2]; c++; } if (c > K * K * 0.4) { const k = (y * N + x) * 4, u = v => Math.min(255, Math.round(v / c * 1.15 / 12) * 12); o.data[k] = u(R); o.data[k + 1] = u(G); o.data[k + 2] = u(B); o.data[k + 3] = 255; on[y * N + x] = 1; } }
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!on[y * N + x] && (x && on[y * N + x - 1] || x < N - 1 && on[y * N + x + 1] || y && on[(y - 1) * N + x] || y < N - 1 && on[(y + 1) * N + x])) { const k = (y * N + x) * 4; o.data[k] = 10; o.data[k + 1] = 12; o.data[k + 2] = 20; o.data[k + 3] = 255; }
      sg.putImageData(o, n % 10 * N, Math.floor(n / 10) * N);
      if (big) { World.shoot({ [q.slot]: id }, q.slot, 192, turn, true); const X = n % 10 * 170, Y = Math.floor(n / 10) * 250; tg.drawImage(gl, 0, 0); const e = tg.getImageData(0, 0, 192, 192), m = e.data; for (let i = 0; i < m.length; i += 4) if (m[i] > 240 && m[i + 1] < 20 && m[i + 2] > 240) m[i + 3] = 0; const [w, wg] = cv(192, 192); wg.putImageData(e, 0, 0); ag.drawImage(w, X - 11, Y + 8); ag.drawImage(sheet, n % 10 * N, Math.floor(n / 10) * N, N, N, X + 4, Y + 4, 48, 48); ag.fillStyle = ['', '#c9ced0', '#6af2ff', '#ffc04a', '#ff58d8'][q.tier]; ag.font = '17px sans-serif'; ag.textAlign = 'center'; ag.fillText(q.name, X + 85, Y + 222); }
    });
    return { s: sheet.toDataURL(), all: big ? all.toDataURL() : '' };
  }, !!process.argv[2]);
  if (errs.length) throw new Error(errs.join()); fs.writeFileSync(path.resolve(__dirname, '../www/js/partsheet.js'), '// Made by tools/parts.js. Small pictures of the robot parts, in the order of Robot.PART, 32 pixels each, ten to a row.\nwindow.PARTSHEET = \'' + r.s + '\';\n');
  if (process.argv[2]) fs.writeFileSync(process.argv[2], Buffer.from(r.all.split(',')[1], 'base64')); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
