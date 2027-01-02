// Takes a small picture of every robot part from its real model and writes www/js/partsheet.js. Run after changing a part: node tools/parts.js [contact sheet.png]
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 600, height: 300 } }), errs = [];
  p.on('pageerror', e => errs.push(e.stack)); await p.addInitScript(() => { window.requestAnimationFrame = () => 0; }); await p.goto('file://' + path.resolve(__dirname, '../www/index.html')); await p.waitForFunction(() => window.Rotward && Rotward.G);
  const r = await p.evaluate(big => {
    World.smooth = false; Rotward.draw(); const gl = document.querySelector('#world'), ids = Object.keys(Robot.PART), N = 32, K = 6, cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
    const [sheet, sg] = cv(N * 10, N * Math.ceil(ids.length / 10)), [t, tg] = cv(N * K, N * K), [all, ag] = cv(big ? 1700 : 1, big ? 1500 : 1); ag.fillStyle = '#2a3040'; ag.fillRect(0, 0, 1700, 1500); ag.imageSmoothingEnabled = false;
    ids.forEach((id, n) => {
      const q = Robot.PART[id], turn = q.slot === 'mArms' ? /coil|shield/.test(id) ? 0.9 : -0.45 : 0.55; World.shoot({ [q.slot]: id }, q.slot, N * K, turn); tg.drawImage(gl, 0, 0); const d = tg.getImageData(0, 0, N * K, N * K).data, o = sg.createImageData(N, N), on = new Uint8Array(N * N);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let R = 0, G = 0, B = 0, c = 0; for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const k = ((y * K + j) * N * K + x * K + i) * 4; if (d[k] > 240 && d[k + 1] < 20 && d[k + 2] > 240) continue; R += d[k]; G += d[k + 1]; B += d[k + 2]; c++; } if (c > K * K * 0.4) { const k = (y * N + x) * 4, u = v => Math.min(255, Math.round(v / c * 1.15 / 12) * 12); o.data[k] = u(R); o.data[k + 1] = u(G); o.data[k + 2] = u(B); o.data[k + 3] = 255; on[y * N + x] = 1; } }
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!on[y * N + x] && (x && on[y * N + x - 1] || x < N - 1 && on[y * N + x + 1] || y && on[(y - 1) * N + x] || y < N - 1 && on[(y + 1) * N + x])) { const k = (y * N + x) * 4; o.data[k] = 10; o.data[k + 1] = 12; o.data[k + 2] = 20; o.data[k + 3] = 255; }
      sg.putImageData(o, n % 10 * N, Math.floor(n / 10) * N);
      if (big) { World.shoot({ [q.slot]: id }, q.slot, 192, turn, true); const X = n % 10 * 170, Y = Math.floor(n / 10) * 250; tg.drawImage(gl, 0, 0); const e = tg.getImageData(0, 0, 192, 192), m = e.data; for (let i = 0; i < m.length; i += 4) if (m[i] > 240 && m[i + 1] < 20 && m[i + 2] > 240) m[i + 3] = 0; const [w, wg] = cv(192, 192); wg.putImageData(e, 0, 0); ag.drawImage(w, X - 11, Y + 8); ag.drawImage(sheet, n % 10 * N, Math.floor(n / 10) * N, N, N, X + 4, Y + 4, 48, 48); ag.fillStyle = ['', '#c9ced0', '#6af2ff', '#ffc04a', '#ff58d8'][q.tier]; ag.font = '17px sans-serif'; ag.textAlign = 'center'; ag.fillText(q.name, X + 85, Y + 222); }
    });
    // The smooth look: larger, with soft edges, and the part alone. Two shots, on black and on white, tell how much of each point is part.
    World.smooth = true; const M = 96, Z = 1100, [fine, fg] = cv(M * 10, M * Math.ceil(ids.length / 10)), [u, ug] = cv(Z, Z); fg.imageSmoothingQuality = 'high';
    ids.forEach((id, n) => {
      const slot = Robot.PART[id].slot, turn = slot === 'mArms' ? /coil|shield/.test(id) ? 0.9 : -0.45 : 0.55, take = back => { World.shoot({ [slot]: id }, slot, Z, turn, true, back); ug.drawImage(gl, 0, 0); return ug.getImageData(0, 0, Z, Z).data; }, a = take('#000000'), b = take('#ffffff'), o = ug.createImageData(Z, Z), d = o.data; let x0 = Z, y0 = Z, x1 = 0, y1 = 0;
      for (let k = 0; k < a.length; k += 4) { const c = 1 - Math.max(0, b[k + 1] - a[k + 1]) / 255; if (c < 0.05) continue; for (let e = 0; e < 3; e++) d[k + e] = Math.min(255, a[k + e] / c * 1.15); d[k + 3] = c * 255; const x = k / 4 % Z, y = k / 4 / Z | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      ug.putImageData(o, 0, 0); const f = (M - 4) / Math.max(x1 - x0, y1 - y0), w = (x1 - x0) * f, h = (y1 - y0) * f; fg.drawImage(u, x0, y0, x1 - x0, y1 - y0, n % 10 * M + (M - w) / 2, Math.floor(n / 10) * M + (M - h) / 2, w, h);
    });
    return { f: fine.toDataURL('image/webp', 0.9), s: sheet.toDataURL(), all: big ? all.toDataURL() : '' };
  }, !!process.argv[2]);
  if (errs.length) throw new Error(errs.join()); fs.writeFileSync(path.resolve(__dirname, '../www/js/partsheet.js'), '// Made by tools/parts.js. Small pictures of the robot parts, in the order of Robot.PART, 32 pixels each, ten to a row.\nwindow.PARTSHEET = \'' + r.s + '\';\n// The same for the smooth look, 96 pixels each.\nwindow.PARTSMOOTH = \'' + r.f + '\';\n');
  if (process.argv[2]) fs.writeFileSync(process.argv[2], Buffer.from(r.all.split(',')[1], 'base64')); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
