// node tools/corin-card.js [out.png] [sheet] : Corin's 3D model as one clean picture, 2048 by 2731, with a see-through background; or, with `sheet`, from four sides with the arms out.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 400, height: 300 } }); p.on('pageerror', e => { console.error(e.stack); process.exitCode = 1; }); await p.goto('file://' + path.join(__dirname, '../www/index.html')); await p.waitForFunction(() => window.Rotward && Rotward.G);
  const u = await p.evaluate(sheet => {
    window.requestAnimationFrame = () => 0; const w = sheet ? 3600 : 2048, h = sheet ? 1160 : 2731, views = sheet ? [0, 0.7, 1.571, 3.142] : null, el = document.querySelector('#world'), c = document.createElement('canvas'); c.width = w; c.height = h; const q = c.getContext('2d', { willReadFrequently: true }), take = back => { World.card3(w, h, back, views); q.drawImage(el, 0, 0); return q.getImageData(0, 0, w, h); }, bg = sheet && take('#e6ebf5'), A = take('#000000'), B = take('#ffffff'), a = A.data, z = B.data;
    if (bg) { q.putImageData(bg, 0, 0); return c.toDataURL(); }
    for (let i = 0; i < a.length; i += 4) { const t = 255 - Math.min(z[i] - a[i], z[i + 1] - a[i + 1], z[i + 2] - a[i + 2]), k = Math.max(0, Math.min(255, t)); if (k) for (let j = 0; j < 3; j++) a[i + j] = Math.min(255, a[i + j] * 255 / k); a[i + 3] = k; } q.putImageData(A, 0, 0); return c.toDataURL();
  }, process.argv[3] === 'sheet'); fs.writeFileSync(process.argv[2] || 'corin-3d.png', Buffer.from(u.split(',')[1], 'base64')); await b.close();
})();
