// All graphics are drawn here in code, pixel by pixel. No image files.
(function () {
  'use strict';
  const T = Logic.T, R = Logic.rng(1313);
  const rnd = (a, b) => a + R() * (b - a), ri = (a, b) => Math.floor(rnd(a, b + 1));
  function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false; return [c, g]; }
  const box = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(v * k)));
    return '#' + ((f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).padStart(6, '0');
  }
  // Dark outline plus fine grain: what makes flat blocks read as pixel art.
  function finish(c, outline) {
    const g = c.getContext('2d'), w = c.width, h = c.height, im = g.getImageData(0, 0, w, h), d = im.data, src = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) src[i] = d[i * 4 + 3] > 100 ? 1 : 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (src[i]) { const k = 0.9 + R() * 0.2; d[i * 4] *= k; d[i * 4 + 1] *= k; d[i * 4 + 2] *= k; }
      else if (outline && ((x && src[i - 1]) || (x < w - 1 && src[i + 1]) || (y && src[i - w]) || (y < h - 1 && src[i + w]))) { d[i * 4] = 9; d[i * 4 + 1] = 8; d[i * 4 + 2] = 11; d[i * 4 + 3] = 255; }
    }
    g.putImageData(im, 0, 0); return c;
  }

  const BLOOD = '#8e1018', BLOOD2 = '#5d0a10', BRIGHT = '#c31826';
  /* ---------- characters: frames baked from the skeleton rig (tools/rig.js) ---------- */
  const pics = {}, px = {}, loadPics = Object.keys(window.Surfaces || {}).map(k => new Promise((ok, no) => { const im = new Image(); im.onload = () => { pics[k] = im; if (k.startsWith('g_')) { const [c, g] = cv(im.width, im.height); g.drawImage(im, 0, 0); px[k] = new Uint32Array(g.getImageData(0, 0, c.width, c.height).data.buffer); } ok(); }; im.onerror = no; im.src = Surfaces[k]; }));
  const fine = window.drawIcons(128), smooth = fine.icons;
  const rigs = {}, ready = Promise.all(loadPics.concat(new Promise(ok => { const im = new Image(); im.onload = () => { Object.keys(window.Robot.PART).forEach((id, n) => { const [c, g] = cv(32, 32); g.drawImage(im, -(n % 10) * 32, -Math.floor(n / 10) * 32); icons[id] = c; }); ok(); }; im.onerror = ok; im.src = window.PARTSHEET || 'data:,'; }), new Promise(ok => { const im = new Image(); im.onload = () => { Object.keys(window.Robot.PART).forEach((id, n) => { const c = fine.cv(), g = c.getContext('2d'); g.drawImage(im, n % 10 * 96, Math.floor(n / 10) * 96, 96, 96, 4, 4, 120, 120); smooth[id] = fine.rim(c, 0.6); }); ok(); }; im.onerror = ok; im.src = window.PARTSMOOTH || 'data:,'; }), Object.keys(Sprites.sheets).map(k => new Promise((ok, no) => {
    const im = new Image(), M = Sprites.meta[k];
    im.onload = () => {
      const [c, g] = cv(im.width, im.height), [f, fg] = cv(im.width, im.height); g.drawImage(im, 0, 0);
      fg.drawImage(im, 0, 0); fg.globalCompositeOperation = 'source-in'; fg.fillStyle = '#ffe9e0'; fg.fillRect(0, 0, f.width, f.height);
      const [d, dg] = cv(im.width, im.height); dg.drawImage(im, 0, 0); dg.globalCompositeOperation = 'source-in'; dg.fillStyle = '#0a0d24'; dg.fillRect(0, 0, d.width, d.height);
      rigs[k] = { c, white: f, dark: d, w: M.w, h: M.h, foot: M.foot, a: M.a }; ok();
    };
    im.onerror = no; im.src = Sprites.sheets[k];
  }))).concat([['props', Sprites.props], ['icons', Sprites.icons]].flatMap(([to, set]) => Object.keys(set).map(k => new Promise((ok, no) => {
    const im = new Image(), q = set[k];
    im.onload = () => { const a = []; for (let i = 0; i < q.n; i++) { const [c, g] = cv(q.w, q.h); g.drawImage(im, -i * q.w, 0); a.push(c); } if (to === 'props') props[k] = a; else icons[k] = a[0]; ok(); };
    im.onerror = no; im.src = q.src;
  })))));
  // dir: 0 down, 1 up, 2 right, 3 left (the right view mirrored).
  function frame(g, who, anim, i, dir, x, y, white, sun) {
    const r = rigs[who], A = r.a[anim], n = A.at + (anim === 'die' ? 0 : Math.min(dir, 2) * A.n) + Math.max(0, Math.min(A.n - 1, i)), X = (n % 16) * r.w, Y = Math.floor(n / 16) * r.h, src = sun ? r.dark : white ? r.white : r.c;
    // A standing figure's shadow is its own outline laid down along the light.
    if (sun) { g.save(); g.transform(dir === 3 ? -1 : 1, 0, -1.25, -0.6, Math.round(x), Math.round(y)); g.drawImage(src, X, Y, r.w, r.h, -r.w / 2, -r.foot, r.w, r.h); g.restore(); return; }
    x = Math.round(x); y = Math.round(y) - r.foot;
    if (dir === 3) { g.save(); g.translate(x, y); g.scale(-1, 1); g.drawImage(src, X, Y, r.w, r.h, -r.w / 2, 0, r.w, r.h); g.restore(); }
    else g.drawImage(src, X, Y, r.w, r.h, x - r.w / 2, y, r.w, r.h);
  }

  /* ---------- furniture ---------- */
  const STEEL = '#737c80', SDK = '#474f54', SLT = '#9ba5a6', WOOD = '#6a4a30', WDK = '#432d1e', WLT = '#8a6542', SHEET = '#a9a891', SHD = '#7d7c6a';
  const MAKE = {
    cabinet(g, w, h) { box(g, '#8b938a', 2, 3, 20, h - 5); box(g, '#b0b7aa', 2, 3, 20, 2); box(g, '#5f6862', 18, 5, 4, h - 7); box(g, '#2c3b40', 4, 7, 13, 11); box(g, '#48636a', 5, 8, 4, 9); for (let i = 0; i < 4; i++) box(g, ['#a84334', '#c9b458', '#4f8a5e', '#c8c8ba'][i], 5 + i * 3, 13, 2, 4); box(g, '#5f6862', 4, 21, 13, 1); box(g, '#b32a2a', 9, 24, 3, 7); box(g, '#b32a2a', 7, 26, 7, 3); box(g, '#2b2e2c', 2, h - 3, 20, 2); },
    shelf(g, w, h) { box(g, WDK, 1, 2, 46, h - 3); box(g, WLT, 1, 2, 46, 2); for (let r = 0; r < 3; r++) { const y = 6 + r * 9; box(g, '#1d130d', 3, y, 42, 7); let x = 4; while (x < 42) { const ww = ri(2, 6), hh = ri(3, 6); if (R() < 0.8) box(g, ['#6d3a30', '#5e6b52', '#8c7a4a', '#4b5a68', '#83847a'][ri(0, 4)], x, y + 7 - hh, Math.min(ww, 44 - x), hh); x += ww + 1; } box(g, WOOD, 2, y + 7, 44, 1); } },
    sink(g, w, h) { box(g, '#a5ada8', 2, h - 20, 20, 9); box(g, '#d2d7cf', 2, h - 20, 20, 2); box(g, '#39474a', 5, h - 17, 14, 4); box(g, '#6f7a78', 4, h - 11, 16, 3); box(g, SDK, 10, h - 8, 4, 7); box(g, SLT, 11, h - 24, 2, 6); box(g, '#53605e', 4, 2, 16, 11); box(g, '#8aa0a0', 5, 3, 14, 9); box(g, '#b9cccb', 7, 4, 3, 7); box(g, '#2b3638', 12, 3, 1, 9); box(g, BLOOD, 8, h - 16, 5, 3); },
    pond(g, w, h) { for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const d = Math.hypot((x - w / 2) / (w / 2), (y - h / 2) / (h / 2)); if (d < 1) box(g, d > 0.9 ? '#6b6044' : ['#3d6f86', '#447a90', '#396a80'][ri(0, 2)], x, y, 2, 2); } for (let i = 0; i < 7; i++) box(g, '#7fb0c0', ri(30, w - 50), ri(16, h - 18), ri(8, 18), 1); },
  };
  const UP = { cabinet: 12, shelf: 12, sink: 14, pond: 0 };
  const props = {};
  for (const k in MAKE) { props[k] = []; for (let v = 0; v < 3; v++) { const p = Logic.PROPS[k], [c, g] = cv(p.w * T, p.h * T + UP[k]); MAKE[k](g, c.width, c.height); props[k].push(finish(c, true)); } }

  /* ---------- items and hotbar icons (16x16, scaled) ---------- */
  function icon(fn) { const [c, g] = cv(16, 16); fn(g); return finish(c, true); }
  const icons = {
    chip: icon(g => { box(g, '#1c5a48', 2, 3, 12, 10); box(g, '#2f8a6c', 2, 3, 12, 1); box(g, '#15201e', 5, 5, 6, 6); box(g, '#46e8f0', 7, 7, 2, 2); box(g, '#d9aa4c', 3, 1, 2, 2); box(g, '#d9aa4c', 7, 1, 2, 2); box(g, '#d9aa4c', 11, 1, 2, 2); box(g, '#d9aa4c', 3, 13, 2, 2); box(g, '#d9aa4c', 7, 13, 2, 2); box(g, '#d9aa4c', 11, 13, 2, 2); }),
    core: icon(g => { box(g, '#3a464e', 3, 1, 10, 3); box(g, '#3a464e', 3, 12, 10, 3); box(g, '#5c6c76', 3, 1, 10, 1); box(g, '#b02c96', 4, 4, 8, 8); box(g, '#ff58d8', 5, 4, 6, 8); box(g, '#ffd0f4', 7, 5, 2, 6); }),
    credit: icon(g => { box(g, '#8a6a1c', 2, 4, 12, 9); box(g, '#d9aa4c', 2, 3, 12, 8); box(g, '#f6d88a', 2, 3, 12, 1); box(g, '#5a4410', 5, 5, 6, 1); box(g, '#5a4410', 5, 5, 1, 4); box(g, '#5a4410', 5, 8, 6, 1); }),
    surge: icon(g => { box(g, '#2f9fd8', 9, 0, 4, 5); box(g, '#46e8f0', 6, 4, 5, 4); box(g, '#c8fbff', 4, 7, 8, 2); box(g, '#46e8f0', 7, 9, 4, 3); box(g, '#2f9fd8', 4, 11, 4, 5); }),
    up: icon(g => { box(g, '#46e8f0', 7, 1, 2, 2); box(g, '#46e8f0', 5, 3, 6, 2); box(g, '#46e8f0', 3, 5, 10, 2); box(g, '#46e8f0', 6, 7, 4, 3); box(g, '#2f9fd8', 3, 11, 10, 2); box(g, '#2f9fd8', 3, 14, 10, 1); }),
    shock: icon(g => { box(g, '#2a3236', 2, 11, 3, 3); box(g, '#2a3236', 4, 9, 3, 3); box(g, '#5d6a72', 6, 7, 3, 3); box(g, '#5d6a72', 8, 5, 3, 3); box(g, '#46e8f0', 10, 3, 3, 3); box(g, '#c8fbff', 12, 1, 3, 3); box(g, '#46e8f0', 14, 5, 1, 2); }),
    edge: icon(g => { box(g, '#2a3236', 0, 13, 3, 3); box(g, '#ffb02e', 2, 11, 3, 3); box(g, '#6a7686', 4, 8, 4, 4); box(g, '#8b98a8', 7, 5, 4, 4); box(g, '#b9c6d4', 10, 2, 4, 4); box(g, '#e8f4ff', 13, 0, 3, 3); box(g, '#6af2ff', 6, 8, 2, 1); box(g, '#6af2ff', 9, 5, 2, 1); box(g, '#6af2ff', 12, 2, 2, 1); }),
    arc: icon(g => { box(g, '#2a3236', 1, 12, 3, 3); box(g, '#d9aa4c', 3, 10, 3, 3); box(g, '#ff58d8', 5, 8, 3, 3); box(g, '#ff58d8', 7, 6, 3, 3); box(g, '#ffb0ee', 9, 4, 3, 3); box(g, '#ffb0ee', 11, 2, 3, 3); box(g, '#ffffff', 13, 1, 2, 2); }),
    tape: icon(g => { box(g, '#2b2f38', 1, 3, 14, 10); box(g, '#c9ced0', 3, 4, 10, 4); box(g, '#b8322c', 3, 5, 10, 1); box(g, '#0e1014', 4, 9, 3, 3); box(g, '#0e1014', 9, 9, 3, 3); box(g, '#c9ced0', 5, 10, 1, 1); box(g, '#c9ced0', 10, 10, 1, 1); }),
    book: icon(g => { box(g, '#6a2a30', 3, 1, 10, 14); box(g, '#8f3f46', 3, 1, 10, 2); box(g, '#e8dfc4', 4, 13, 9, 1); box(g, '#d9aa4c', 5, 5, 6, 1); box(g, '#d9aa4c', 6, 7, 4, 1); box(g, '#4a1c20', 3, 1, 1, 14); }),
    camera: icon(g => { box(g, '#2b2f38', 1, 5, 14, 9); box(g, '#8b9599', 1, 4, 14, 2); box(g, '#8b9599', 5, 2, 6, 2); box(g, '#0e1014', 5, 6, 6, 6); box(g, '#4f86a0', 6, 7, 4, 4); box(g, '#d8f0ff', 6, 7, 2, 1); box(g, '#ffc04a', 12, 6, 2, 1); }),
    toy: icon(g => { box(g, '#c9ced0', 3, 1, 10, 14); box(g, '#e8ecee', 3, 1, 10, 1); box(g, '#3a5a3a', 4, 3, 8, 5); box(g, '#8fc46a', 5, 4, 2, 2); box(g, '#2b2f38', 4, 10, 3, 1); box(g, '#2b2f38', 5, 9, 1, 3); box(g, '#b8322c', 9, 9, 2, 2); box(g, '#b8322c', 11, 11, 1, 1); }),
    disc: icon(g => { box(g, '#a87c1c', 3, 1, 10, 14); box(g, '#a87c1c', 1, 3, 14, 10); box(g, '#e8b83c', 4, 2, 8, 12); box(g, '#e8b83c', 2, 4, 12, 8); box(g, '#fff0b0', 4, 3, 3, 2); box(g, '#2b2f38', 6, 6, 4, 4); box(g, '#e8b83c', 7, 7, 2, 2); }),
    brain: icon(g => { box(g, '#1c2428', 2, 2, 12, 12); box(g, '#5c6c76', 2, 2, 12, 1); box(g, '#6a3ad0', 4, 4, 8, 7); box(g, '#b08aff', 5, 5, 3, 2); box(g, '#b08aff', 9, 7, 2, 2); box(g, '#e8dcff', 6, 8, 2, 1); box(g, '#d9aa4c', 4, 12, 8, 1); }),
    potato: icon(g => { box(g, '#9a7344', 3, 5, 10, 7); box(g, '#9a7344', 5, 4, 7, 9); box(g, '#c09a62', 5, 5, 5, 3); box(g, '#6e4f2c', 10, 8, 1, 1); box(g, '#6e4f2c', 6, 10, 1, 1); box(g, '#6e4f2c', 8, 7, 1, 1); }),
    onion: icon(g => { box(g, '#b5703a', 4, 6, 8, 7); box(g, '#b5703a', 5, 5, 6, 9); box(g, '#dba262', 6, 6, 2, 6); box(g, '#8a4f26', 10, 7, 1, 5); box(g, '#8fa24a', 7, 1, 2, 4); box(g, '#b0c060', 9, 2, 1, 3); }),
    fish: icon(g => { box(g, '#6f8a94', 3, 6, 9, 5); box(g, '#a8c0c4', 4, 8, 7, 3); box(g, '#56707a', 5, 5, 5, 1); box(g, '#6f8a94', 12, 5, 2, 7); box(g, '#56707a', 14, 4, 1, 3); box(g, '#56707a', 14, 10, 1, 3); box(g, '#14181a', 4, 7, 1, 1); }),
    baked: icon(g => { box(g, '#7a4f26', 3, 5, 10, 8); box(g, '#9c6a36', 4, 5, 8, 3); box(g, '#f0d890', 5, 6, 6, 3); box(g, '#fff0b8', 7, 6, 2, 2); box(g, '#d8d4cc', 2, 12, 12, 2); }),
    grill: icon(g => { box(g, '#9a5a2a', 3, 6, 9, 5); box(g, '#c98444', 4, 7, 7, 2); box(g, '#5c3218', 5, 6, 1, 5); box(g, '#5c3218', 8, 6, 1, 5); box(g, '#9a5a2a', 12, 5, 2, 7); box(g, '#d8d4cc', 1, 12, 14, 2); }),
    stew: icon(g => { box(g, '#4a5054', 2, 7, 12, 7); box(g, '#6c757a', 2, 7, 12, 1); box(g, '#b0642e', 3, 5, 10, 2); box(g, '#e0b060', 5, 5, 2, 1); box(g, '#8fa24a', 9, 5, 2, 1); box(g, '#363b3e', 0, 8, 2, 2); box(g, '#363b3e', 14, 8, 2, 2); box(g, '#cfd6d4', 6, 1, 1, 2); box(g, '#cfd6d4', 9, 2, 1, 2); }),
    pondw: icon(g => { box(g, '#4a4a34', 6, 1, 4, 2); box(g, '#9cae8c', 6, 3, 4, 2); box(g, '#7c8a4e', 4, 5, 8, 10); box(g, '#a8b070', 5, 6, 1, 8); box(g, '#5a6636', 8, 9, 2, 1); box(g, '#5a6636', 7, 12, 2, 1); }),
    rod: icon(g => { for (let i = 0; i < 11; i++) box(g, i < 3 ? '#4a3422' : '#b08850', 2 + i, 13 - i, 2, 2); box(g, '#dfe6e8', 13, 3, 1, 8); box(g, '#e0483a', 12, 11, 3, 2); box(g, '#dfe6e8', 13, 13, 1, 2); }),
    wall: icon(g => { for (let i = 0; i < 4; i++) { box(g, i % 2 ? '#8a6238' : '#a97f49', 1 + i * 4, i % 2 ? 1 : 2, 3, 13); box(g, '#c49a60', 1 + i * 4, i % 2 ? 1 : 2, 1, 13); } box(g, '#6a4a2a', 0, 5, 16, 2); box(g, '#6a4a2a', 0, 11, 16, 2); }),
    gate: icon(g => { box(g, '#5e4028', 1, 1, 2, 14); box(g, '#5e4028', 13, 1, 2, 14); for (let i = 0; i < 3; i++) box(g, '#a97f49', 4 + i * 3, 3, 2, 11); box(g, '#7a5632', 3, 4, 10, 2); box(g, '#7a5632', 3, 11, 10, 2); box(g, '#d8c060', 11, 8, 1, 2); }),
    box: icon(g => { box(g, '#8a6238', 1, 4, 14, 10); box(g, '#b08850', 1, 4, 14, 3); box(g, '#5e4028', 1, 7, 14, 1); box(g, '#5e4028', 3, 4, 2, 10); box(g, '#5e4028', 11, 4, 2, 10); box(g, '#d8c060', 7, 7, 2, 3); }),
    camp: icon(g => { box(g, '#c8481e', 4, 5, 8, 7); box(g, '#f08a2c', 5, 3, 5, 8); box(g, '#ffd060', 6, 6, 4, 5); box(g, '#f08a2c', 7, 1, 2, 3); box(g, '#6a4a2a', 1, 12, 14, 2); box(g, '#4a3422', 3, 14, 10, 1); }),
    plot: icon(g => { box(g, '#8a6238', 0, 8, 16, 7); box(g, '#4a3424', 2, 8, 12, 4); box(g, '#b08850', 0, 12, 16, 1); for (const x of [3, 7, 11]) { box(g, '#7fa04a', x, 4, 2, 5); box(g, '#a8c860', x - 1, 3, 2, 2); box(g, '#5e7c34', x + 1, 5, 2, 2); } }),
    gen: icon(g => { box(g, '#8f2f26', 2, 4, 12, 9); box(g, '#c04a38', 2, 4, 12, 2); box(g, '#2a2c2e', 3, 7, 5, 5); box(g, '#5c6468', 4, 8, 3, 3); box(g, '#d8a94a', 10, 7, 3, 2); box(g, '#1c1a18', 10, 10, 3, 2); box(g, '#1c1a18', 1, 13, 14, 1); box(g, '#3a3c3e', 5, 2, 6, 2); }),
    barrel: icon(g => { box(g, '#4f6f80', 3, 2, 10, 13); box(g, '#7fa4b4', 4, 2, 2, 13); box(g, '#35505e', 3, 5, 10, 1); box(g, '#35505e', 3, 11, 10, 1); box(g, '#9cd0e4', 4, 2, 8, 2); }),
    roll: icon(g => { box(g, '#5d7a50', 1, 6, 14, 7); box(g, '#7d9c6c', 1, 6, 14, 2); box(g, '#efe9d8', 1, 6, 4, 6); box(g, '#40563a', 6, 11, 9, 2); }),
    undo: icon(g => { for (let i = 0; i < 8; i++) box(g, '#a97f49', 3 + i, 12 - i, 2, 2); box(g, '#9aa4a8', 9, 2, 5, 3); box(g, '#dfe6e8', 9, 2, 5, 1); box(g, '#9aa4a8', 13, 4, 2, 3); }),
    food: icon(g => { box(g, '#3a464e', 4, 3, 8, 12); box(g, '#5c6c76', 4, 3, 2, 12); box(g, '#c9ced0', 6, 1, 4, 2); box(g, '#46e8a0', 6, 6, 5, 7); box(g, '#b8ffd8', 6, 6, 5, 1); box(g, '#1c2428', 6, 9, 5, 1); }),
    water: icon(g => { box(g, '#3a6a86', 6, 1, 4, 2); box(g, '#9cc8dc', 6, 3, 4, 2); box(g, '#6ea6c2', 4, 5, 8, 10); box(g, '#e8f2f4', 4, 8, 8, 3); box(g, '#c4e2ee', 5, 5, 1, 9); }),
    wood: icon(g => { box(g, '#8a6238', 1, 3, 14, 4); box(g, '#b08850', 1, 3, 14, 1); box(g, '#8a6238', 2, 9, 13, 4); box(g, '#a97f49', 2, 9, 13, 1); box(g, '#4a3420', 3, 5, 1, 1); box(g, '#4a3420', 12, 11, 1, 1); }),
    bottle: icon(g => { box(g, '#4f7d55', 6, 1, 3, 5); box(g, '#3f6848', 4, 6, 7, 9); box(g, '#7fb083', 5, 7, 1, 6); box(g, '#cdbf8f', 5, 9, 5, 3); box(g, '#8a5a34', 6, 1, 3, 1); }),
    bandage: icon(g => { box(g, '#3a464e', 1, 5, 14, 10); box(g, '#566670', 1, 5, 14, 2); box(g, '#1c2428', 5, 2, 6, 3); box(g, '#3a464e', 6, 3, 4, 2); box(g, '#46e8f0', 7, 8, 2, 5); box(g, '#46e8f0', 5, 9, 6, 2); }),
    ammo: icon(g => { for (let i = 0; i < 3; i++) { box(g, '#c58a3a', 2 + i * 4, 6, 3, 8); box(g, '#8d9294', 2 + i * 4, 3, 3, 3); box(g, '#e4b56a', 2 + i * 4, 6, 1, 8); } }),
    rag: icon(g => { box(g, '#b8322c', 2, 3, 11, 10); box(g, '#1a1416', 5, 6, 5, 4); box(g, '#e0605a', 2, 3, 11, 1); box(g, '#7c1c1c', 2, 8, 11, 1); box(g, '#c9a13a', 11, 11, 4, 2); box(g, '#c9a13a', 13, 9, 2, 3); }),
    nails: icon(g => { for (const [x, y] of [[3, 3], [7, 2], [11, 4]]) { box(g, '#dfe6e8', x - 1, y, 4, 2); box(g, '#9aa4a8', x, y + 2, 2, 8); box(g, '#62696d', x, y + 10, 1, 2); } }),
    scrap: icon(g => { box(g, '#7d878b', 2, 6, 10, 7); box(g, '#a9b2b6', 2, 6, 10, 2); box(g, '#8a5a3a', 5, 9, 4, 3); box(g, '#62696d', 9, 2, 4, 6); box(g, '#c3ccd0', 9, 2, 4, 1); box(g, '#3c4044', 4, 8, 1, 1); box(g, '#3c4044', 10, 11, 1, 1); }),
    pills: icon(g => { box(g, '#3a464e', 3, 2, 10, 12); box(g, '#566670', 3, 2, 10, 1); box(g, '#46f08a', 5, 4, 6, 6); box(g, '#0e1a14', 6, 5, 1, 4); box(g, '#0e1a14', 9, 5, 1, 4); box(g, '#0e1a14', 7, 6, 2, 2); box(g, '#c9a13a', 5, 14, 6, 1); }),
    gas: icon(g => { box(g, '#b3262b', 2, 4, 11, 11); box(g, '#d8484a', 2, 4, 11, 2); box(g, '#7c161a', 4, 8, 7, 1); box(g, '#7c161a', 7, 7, 1, 6); box(g, '#7c161a', 4, 1, 6, 1); box(g, '#7c161a', 4, 1, 1, 3); box(g, '#7c161a', 9, 1, 1, 3); box(g, '#d8b45e', 11, 1, 3, 4); }),
    molo: icon(g => { box(g, '#4d8a5a', 5, 8, 6, 7); box(g, '#7fb083', 6, 9, 1, 5); box(g, '#4d8a5a', 7, 5, 2, 3); box(g, '#efe9d8', 7, 4, 3, 2); box(g, '#ff8a2c', 8, 1, 3, 3); box(g, '#ffe08a', 9, 2, 1, 2); }),
    spear: icon(g => { for (let i = 0; i < 12; i++) box(g, '#a8824a', 1 + i, 13 - i, 2, 2); box(g, '#c3ccd0', 11, 2, 3, 3); box(g, '#eef2f2', 13, 1, 2, 2); box(g, '#cfc8b4', 9, 4, 3, 2); }),
    spike: icon(g => { for (let i = 0; i < 11; i++) box(g, i < 3 ? '#3a2a1e' : '#a8824a', 2 + i, 12 - i, i < 6 ? 2 : 3, i < 6 ? 2 : 3); for (const [x, y] of [[7, 5], [10, 2], [11, 8], [14, 5], [12, 1]]) box(g, '#dfe6e8', x, y, 2, 1); }),
    fists: icon(g => { box(g, '#5d6a72', 4, 5, 9, 7); box(g, '#8b9599', 4, 3, 2, 4); box(g, '#8b9599', 6, 3, 2, 4); box(g, '#8b9599', 8, 3, 2, 4); box(g, '#8b9599', 10, 3, 2, 4); box(g, '#2a3236', 5, 4, 1, 3); box(g, '#2a3236', 7, 4, 1, 3); box(g, '#2a3236', 9, 4, 1, 3); box(g, '#4a565e', 2, 7, 4, 3); box(g, '#46e8f0', 6, 13, 5, 1); box(g, '#3a464e', 5, 12, 7, 1); }),
    bag: icon(g => { box(g, '#39434a', 2, 4, 12, 11); box(g, '#55636c', 2, 4, 12, 3); box(g, '#20282c', 5, 1, 6, 3); box(g, '#39434a', 6, 2, 4, 2); box(g, '#46e8f0', 4, 9, 8, 1); box(g, '#20282c', 5, 11, 6, 3); }),
    bat: icon(g => { for (let i = 0; i < 11; i++) box(g, i < 3 ? '#3a2a1e' : i < 6 ? '#a8824a' : '#c99b58', 2 + i, 12 - i, i < 6 ? 2 : 3, i < 6 ? 2 : 3); }),
    machete: icon(g => { for (let i = 0; i < 11; i++) { box(g, i < 3 ? '#3a2418' : '#a9b2b6', 2 + i, 12 - i, 3, 3); if (i > 2) box(g, '#dfe6e8', 2 + i, 12 - i, 1, 2); } }),
    cap: icon(g => { box(g, '#3f5f86', 3, 4, 10, 6); box(g, '#5579a6', 4, 3, 8, 2); box(g, '#2c4564', 2, 9, 12, 4); box(g, '#dfe6e8', 7, 1, 3, 2); }),
    helmet: icon(g => { box(g, '#e0b030', 3, 5, 10, 6); box(g, '#f4d468', 4, 3, 8, 3); box(g, '#b0841c', 1, 11, 14, 2); box(g, '#f4d468', 7, 2, 2, 8); }),
    leather: icon(g => { box(g, '#5a3a26', 4, 2, 8, 12); box(g, '#4a2e1e', 1, 3, 3, 9); box(g, '#4a2e1e', 12, 3, 3, 9); box(g, '#7a5236', 4, 2, 2, 5); box(g, '#7a5236', 10, 2, 2, 5); box(g, '#c9b458', 8, 4, 1, 10); }),
    camo: icon(g => { box(g, '#5f6f3c', 4, 2, 8, 13); box(g, '#55643a', 1, 3, 3, 9); box(g, '#55643a', 12, 3, 3, 9); for (const [x, y] of [[5, 4], [9, 7], [5, 10], [2, 6], [12, 9]]) box(g, '#3a4526', x, y, 2, 2); box(g, '#8a8452', 8, 3, 2, 2); box(g, '#8a8452', 7, 11, 2, 2); }),
    hiker: icon(g => { box(g, '#a8442c', 3, 3, 10, 12); box(g, '#c9603c', 3, 3, 10, 4); box(g, '#a8976a', 2, 0, 12, 3); box(g, '#7c3020', 5, 9, 6, 5); box(g, '#d8b45e', 7, 8, 2, 2); }),
    soft: icon(g => { box(g, '#4d8a86', 3, 4, 5, 7); box(g, '#4d8a86', 3, 8, 10, 4); box(g, '#dfe6e0', 2, 12, 12, 2); box(g, '#dfe6e0', 8, 8, 1, 2); box(g, '#dfe6e0', 10, 9, 1, 2); }),
    pipe: icon(g => { for (let i = 0; i < 11; i++) box(g, i < 3 ? '#54402c' : '#8b9497', 2 + i, 12 - i, 3, 3); box(g, '#b32a2a', 11, 1, 4, 4); box(g, '#8b9497', 10, 2, 3, 4); }),
    pistol: icon(g => { box(g, '#5d6468', 1, 4, 13, 4); box(g, '#8d979b', 1, 4, 13, 1); box(g, '#3a2a1e', 9, 8, 4, 6); box(g, '#2c3033', 6, 8, 3, 2); box(g, '#1a1c1e', 1, 6, 2, 1); }),
    crouch: icon(g => { box(g, '#c99b78', 9, 2, 4, 4); box(g, '#b0702c', 5, 5, 6, 5); box(g, '#39404f', 4, 9, 8, 3); box(g, '#39404f', 9, 11, 3, 3); box(g, '#39404f', 3, 11, 3, 3); box(g, '#1c1a1e', 2, 13, 5, 2); box(g, '#1c1a1e', 9, 13, 5, 2); }),
    torch: icon(g => { box(g, '#3c4044', 1, 6, 7, 4); box(g, '#62696d', 1, 6, 7, 1); box(g, '#54595d', 8, 4, 3, 8); box(g, '#ffe9a0', 11, 4, 1, 8); box(g, '#f2cf62', 13, 3, 2, 2); box(g, '#f2cf62', 13, 7, 3, 2); box(g, '#f2cf62', 13, 11, 2, 2); }),
    hide: icon(g => { box(g, '#4f6460', 3, 1, 10, 14); box(g, '#6c857f', 3, 1, 10, 1); box(g, '#0d1111', 5, 3, 6, 6); box(g, '#e8e4cf', 5, 5, 2, 2); box(g, '#e8e4cf', 9, 5, 2, 2); box(g, '#2b3837', 5, 11, 6, 1); }),
    search: icon(g => { box(g, '#a7b0ae', 3, 2, 7, 7); box(g, '#2e454a', 4, 3, 5, 5); box(g, '#7fa3a8', 5, 4, 2, 2); for (let i = 0; i < 5; i++) box(g, '#8a6542', 9 + i, 8 + i, 2, 2); }),
    power: icon(g => { box(g, '#f2cf62', 8, 1, 4, 4); box(g, '#f2cf62', 6, 4, 4, 4); box(g, '#ffe9a0', 4, 7, 8, 2); box(g, '#f2cf62', 7, 9, 3, 3); box(g, '#f2cf62', 5, 11, 3, 4); }),
    exit: icon(g => { box(g, '#2f7a4d', 1, 3, 14, 10); box(g, '#d9ecd9', 3, 7, 7, 2); box(g, '#d9ecd9', 8, 5, 2, 6); box(g, '#d9ecd9', 10, 6, 2, 4); box(g, '#d9ecd9', 12, 7, 1, 2); }),
    talk: icon(g => { box(g, '#e6dcc0', 1, 2, 14, 9); box(g, '#e6dcc0', 3, 11, 4, 3); box(g, '#5f5340', 4, 5, 8, 1); box(g, '#5f5340', 4, 8, 6, 1); }),
    breath: icon(g => { box(g, '#9fb9c4', 1, 4, 10, 2); box(g, '#9fb9c4', 10, 2, 3, 3); box(g, '#9fb9c4', 1, 8, 13, 2); box(g, '#9fb9c4', 3, 12, 8, 2); box(g, '#9fb9c4', 10, 10, 2, 3); }),
  };

  /* ---------- the town ---------- */
  const SIDING = [['#8a4434', '#5e2c24'], ['#a9a795', '#77766a'], ['#5d7684', '#3f5360'], ['#8a8254', '#5f5a38']], ROOFS = ['#5a2b26', '#3c4452', '#4a3a30', '#2f4340'];
  const CH = 16, hash = (a, b, s) => { const k = Math.sin(a * 127.1 + b * 311.7 + s) * 43758.5; return k - Math.floor(k); };
  /* Paints one square of ground, a row of tiles per step. Each tile has its own dice, so squares painted apart still meet
     without a seam, and a square thrown away comes back the same. */
  const FINE = { g_road: 0, g_road2: 0, g_walk: 1, g_dirt: 2, g_mud: 2, g_grass: 2, g_wild: 2, g_dry: 2, g_soil: 2 };
  function* paintTown(g, m, flat, snowAt, tx, ty, made) {
    const x0 = Math.max(0, tx - 2), y0 = Math.max(0, ty - 2), x1 = Math.min(m.W, tx + CH + 2), y1 = Math.min(m.H, ty + CH + 2), I = (x, y) => y * m.W + x; let rr = Logic.rng(m.seed + 5); const dice = (x, y, k) => { rr = Logic.rng(m.seed + 5 + I(x, y) * 8 + k); }, q = (a, b) => a + Math.floor(rr() * (b - a + 1)), { GRASS, ROAD, WALK, DIRT, INDOOR } = Logic.GROUND;
    const vn = (x, y, s) => { const k = s * 17.3 + m.seed % 9973, X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, e = u * u * (3 - 2 * u), f = v * v * (3 - 2 * v); return (hash(X, Y, k) * (1 - e) + hash(X + 1, Y, k) * e) * (1 - f) + (hash(X, Y + 1, k) * (1 - e) + hash(X + 1, Y + 1, k) * e) * f; };
    const at = (x, y) => m.gt[I(x, y)], LEAF = ['#8a5a24', '#a8742c', '#6e4420', '#b98a3a'], GR = ['#3b4a26', '#46572b', '#536331', '#617038', '#77733a', '#8a7236'], K = T * 8, ONE = [1, 1, 1], tint = (c, k, w) => { w = w || ONE; return 0xff000000 | Math.min(255, (c >> 16 & 255) * k * w[2]) << 16 | Math.min(255, (c >> 8 & 255) * k * w[1]) << 8 | Math.min(255, (c & 255) * k * w[0]); };
    const X0 = tx * T, CW = CH * T, [sc, sg] = cv(CW, T), strip = sg.createImageData(CW, T), out = new Uint32Array(strip.data.buffer), put = y => { sg.putImageData(strip, 0, 0); g.drawImage(sc, X0, y * T); };
    const neon = m.zones && m.zones.find(z => z.kind === 'city'), slushy = (x, y) => !!neon && x >= neon.x && x < neon.x + neon.w && y >= neon.y && y < neon.y + neon.h;
    const HUE = new Map(), dye = (x, y) => { const k = I(x, y); let c = HUE.get(k); if (!c) { c = m.zones ? Logic.hue(m, x + 0.5, y + 0.5) : ONE; HUE.set(k, c); } return c; }, by = (c, h) => [c[0] * h[0], c[1] * h[1], c[2] * h[2]], pave = (x, y) => m.zones ? Logic.THEME[Logic.zoneAt(m, x, y)].pave : 0.64;
    // What lies where, for the fine grain of the smooth look: asphalt, paving, earth; anything else stays plain.
    const stuff = (i, j, k) => { const e = (j * CH * 12 + i) * 4, n = FINE[k]; made[e] = made[e + 1] = made[e + 2] = 0; if (n !== undefined) made[e + n] = 255; };
    // First the ground itself, from photographs, one texel to a game pixel. Grass, road and earth trade a few pixels at their edges; floors and walls do not.
    for (let y = ty; y < Math.min(m.H, ty + CH); y++) {
      yield; out.fill(0);
      for (let b = 0; b < T; b += 2) for (let a = 0; a < CW; a += 2) {
        const X = X0 + a, Y = y * T + b, cx = Math.min(m.W - 1, Math.floor(X / T)), cy = y; let t = at(cx, cy), tex; const wall = m.g[I(cx, cy)] === 0;
        if (t !== INDOOR) { const jx = X + (vn(X / 7, Y / 7, 51) - 0.5) * 17, jy = Y + (vn(X / 7, Y / 7, 52) - 0.5) * 17, nx = Math.max(0, Math.min(m.W - 1, Math.floor(jx / T))), ny = Math.max(0, Math.min(m.H - 1, Math.floor(jy / T))), n = at(nx, ny); if (n !== INDOOR && (n === GRASS || t === GRASS && n === DIRT || t === DIRT)) t = n; }
        let lot = 0, k = 0.76 + vn(X / 110, Y / 110, 41) * 0.32, s2 = 1;
        if (t === INDOOR) { const r = m.rooms.find(r => cx >= r.x && cx < r.x + r.w && cy >= r.y && cy < r.y + r.h), id = r ? r.id % 4 : 0; tex = wall ? 'g_dirt' : ['g_wood', 'g_tiles', 'g_lam', 'g_lino'][id]; if (id % 2) s2 = 2; if (!wall && cy && m.g[I(cx, cy - 1)] === 0 && b < 6) k *= 0.72; }
        else if (t === ROAD) { tex = vn(X / 70, Y / 70, 42) > 0.6 ? 'g_road2' : 'g_road'; }
        else if (t === WALK) tex = 'g_walk'; else if (t === DIRT) tex = vn(X / 50, Y / 50, 43) > 0.5 ? 'g_mud' : 'g_dirt';
        else { const v = vn(X / 60, Y / 60, 1) * 0.6 + vn(X / 15, Y / 15, 2) * 0.4; if (m.rail && v <= pave(cx, cy)) { tex = 'g_walk'; lot = 1; } else tex = v > 0.6 ? 'g_dry' : v > 0.5 ? 'g_grass' : v > 0.3 ? 'g_walk' : 'g_dirt'; if (!lot) lot = v <= 0.5; if (v > 0.485 && v <= 0.5 && !m.rail) k *= 0.6; }
        const TN = t === INDOOR ? [0.8, 0.86, 1] : by(t === ROAD ? [0.6, 0.66, 0.84] : t === WALK ? [0.66, 0.72, 0.9] : t === DIRT ? [0.6, 0.58, 0.72]   : lot ? [0.5, 0.56, 0.74] : [0.46, 0.7, 0.74], dye(cx, cy)), pud = (t === ROAD || t === WALK) && vn(X / 26, Y / 18, 61) > 0.72; const gl = pud ? vn(X / 9, Y / 40, 62) : 0, PC = [0.5, 1.1, 1.5], PM = [1.0, 0.6, 1.35]; if (pud) k *= 0.55; stuff(a >> 1, (y - ty) * 12 + (b >> 1), tex); const P = px[tex]; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) out[(b + j) * CW + a + i] = tint(P[((Y + j) * s2 % K) * K + (X + i) * s2 % K], k, pud ? gl > 0.66 ? PC : gl < 0.3 ? PM : TN : TN);
      } put(y);
    }
    // Road markings and cracks.
    const isR = (x, y) => x >= 0 && y >= 0 && x < m.W && y < m.H && at(x, y) === ROAD;
    for (let y = Math.max(2, y0); y < Math.min(m.H - 2, y1); y++) for (let x = Math.max(2, x0); x < Math.min(m.W - 2, x1); x++) {
      dice(x, y, 1); const X = x * T, Y = y * T, t = at(x, y);
      // City floor: steel plates two tiles wide, with grates, painted arrows and small lights set into them.
      if (m.rail && (t === WALK || t === GRASS && !m.tall[I(x, y)] && hash(x >> 2, y >> 2, 77) < pave(x, y) * 1.5) && m.g[I(x, y)] === 1 && !snowAt(x, y)) {
        const e = x % 2 === 0, f = y % 2 === 0, c = (x >> 1) * 7 + (y >> 1) * 13 + m.seed % 50, k = c % 9; g.globalAlpha = 0.5; box(g, k < 3 ? '#1d2836' : k < 5 ? '#4a5c74' : '#2c3a4c', X, Y, T, T); g.globalAlpha = 1;
        if (e) { box(g, '#0e141d', X, Y, 1, T); box(g, '#5b6c84', X + 1, Y, 1, T); } if (f) { box(g, '#0e141d', X, Y, T, 1); box(g, '#5b6c84', X, Y + 1, T, 1); } if (e && f) box(g, '#8294ac', X + 3, Y + 3, 2, 2); if (!e && !f) box(g, '#131a25', X + 19, Y + 19, 2, 2);
        if (k === 4 && !e) for (let i = 0; i < 5; i++) box(g, '#0b1018', X + 3, Y + 4 + i * 4, 17, 2); if (c % 23 === 5 && e && f) { box(g, '#123c46', X + 9, Y + 9, 10, 6); box(g, '#6af2ff', X + 11, Y + 11, 6, 2); } if (c % 31 === 8 && e && !f) for (let i = 0; i < 4; i++) box(g, '#c9a13a', X + 3 + i * 5, Y + 4, 2, 14); if (rr() < 0.06) { let a = X + q(0, 20), b = Y + q(0, 10); for (let i = 0; i < 12; i++) { box(g, '#10161f', a, b, 1, 1); a += q(-1, 1); b++; } }
      }
      if (t === ROAD) {
        const vert = !isR(x - 3, y) || !isR(x + 3, y), hor = !isR(x, y - 3) || !isR(x, y + 3);
        if (vert && !hor && isR(x - 2, y) && isR(x + 2, y) && !isR(x - 3, y)) { if (rr() < 0.9) { box(g, '#b0923c', X + 9, Y, 2, q(14, 24)); box(g, '#b0923c', X + 13, Y, 2, q(14, 24)); } }
        if (hor && !vert && isR(x, y - 2) && isR(x, y + 2) && !isR(x, y - 3) && rr() < 0.9) { box(g, '#b0923c', X, Y + 9, q(14, 24), 2); box(g, '#b0923c', X, Y + 13, q(14, 24), 2); }
        if (rr() < 0.16) { let a = X + q(0, 23), b = Y; for (let i = 0; i < 26; i++) { box(g, '#26272c', a, b, 1, 1); a += q(-1, 1); b += rr() < 0.8 ? 1 : 0; } }
      }
    }
    zebra(g, m, () => rr(), dice, x0, y0, x1, y1);
    // Then years of neglect: earth and weeds break through, leaves drift, snow settles.
    for (let y = ty; y < Math.min(m.H, ty + CH); y++) {
      yield; out.fill(0);
      for (let cx = tx; cx < Math.min(m.W, tx + CH); cx++) {
        const t = at(cx, y); if (t === INDOOR || m.g[I(cx, y)] === 0 && !flat) continue; let snow = snowAt(cx, y); const mixed = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(k => snowAt(cx + k[0], y + k[1]) !== snow);
        for (let b = 0; b < T; b += 2) for (let a = 0; a < T; a += 2) {
          const X = cx * T + a, Y = y * T + b; if (mixed) snow = snowAt(X / T, Y / T); let tex = null, k = 1, rim = 0, leaf = 0;
          const w = vn(X / 46, Y / 46, 21) * 0.55 + vn(X / 17, Y / 17, 22) * 0.3 + vn(X / 6, Y / 6, 23) * 0.15, lim = (t === ROAD ? 0.6 : t === WALK ? 0.58 : 0.68) + (m.rail ? 0.13 : 0);
          if (snow) { const s = vn(X / 40, Y / 40, 31) * 0.6 + vn(X / 9, Y / 9, 32) * 0.4, l = t === ROAD ? 0.3 : 0.24; if (s > l) { tex = 'g_snow'; k = 0.9 + s * 0.14; } else if (s > l - 0.04) { tex = 'g_snow'; k = 0.72; } }
          else {
            if (w > lim) { rim = w - lim < 0.012; tex = vn(X / 13, Y / 13, 24) > 0.56 && w - lim > 0.03 ? 'g_wild' : 'g_dirt'; if (rim) k = 0.5; }
            const l = vn(X / 92, Y / 92, 8) * 0.65 + vn(X / 11, Y / 11, 9) * 0.35; leaf = m.rail ? l > 0.68 ? 0.16 : 0 : l > 0.6 ? Math.min(0.5, (l - 0.6) * 5 + 0.12) : l > 0.5 ? 0.04 : 0;
          }
          // The Neon District: old snow trodden and driven to slush, with the tyre tracks still in it.
          let sl = null; if (slushy(cx, y)) { const s = vn(X / 34, Y / 34, 31) * 0.55 + vn(X / 7, Y / 7, 32) * 0.45, row = m.gt[I(cx - 3, y)] === ROAD && m.gt[I(cx + 3, y)] === ROAD, col = m.gt[I(cx, y - 3)] === ROAD && m.gt[I(cx, y + 3)] === ROAD, c = (row ? Y : X) + vn(X / 50, Y / 50, 33) * 16, cut = t === ROAD ? row !== col && (c % 21 < 8) ? 0.72 : 0.57 : t === WALK ? 0.55 : 0.46; if (s > cut) { tex = 'g_snow'; k = s > cut + 0.05 ? 0.5 + s * 0.24 : 0.38; rim = 0; leaf = 0; sl = [0.94, 0.84, 1.08]; } }
          if (!tex && !leaf) continue; if (tex) stuff((cx - tx) * 12 + (a >> 1), (y - ty) * 12 + (b >> 1), tex); const P = tex && px[tex], L = px.g_leaves;
          for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const e = ((Y + j) % K) * K + (X + i) % K; let c = P ? tint(P[e], k, sl || (snow ? ONE : by([0.55, 0.64, 0.74], dye(cx, y)))) : 0; if (leaf) { const q = L[e]; if ((q & 255) / 255 > 1.02 - leaf * 0.48) c = tint(q, 0.6, [0.5, 0.62, 0.85]); } out[(b + j) * CW + (cx - tx) * T + a + i] = c; }
        }
      } put(y);
    }
    const old = () => { dice(tx, ty, 2); for (let i = 0; i < 2; i++) { const x = tx + q(3, CH - 4), y = ty + q(3, CH - 4); if (x < m.W && y < m.H && rr() < 0.6 && m.g[I(x, y)] === 1) splat(g, x * T + 12, y * T + 12, 0.5 + rr(), 0.7, m); } };
    if (flat) { old(); return; }
    // House walls. Windows are see-through, so they also let you look in and out.
    for (const h of m.houses) {
      if (h.x > x1 || h.y > y1 || h.x + h.w < x0 || h.y + h.h < y0) continue; const P = SIDING[h.style];
      for (let y = h.y; y < h.y + h.h; y++) for (let x = h.x; x < h.x + h.w; x++) {
        if (m.g[I(x, y)] !== 0) continue; dice(x, y, 3); const X = x * T, Y = y * T, below = m.g[I(x, y + 1)] !== 0, front = y === h.y + h.h - 1;
        box(g, '#2c2724', X, Y, T, T); box(g, '#3f3832', X + 2, Y + 2, T - 4, T - 4);
        if (front) { box(g, P[1], X, Y, T, T); if (h.style === 0) for (let j = 0; j < 6; j++) for (let i = -1; i < 4; i++) box(g, shade(P[0], 0.82 + rr() * 0.34), X + Math.max(0, i * 8 + (j % 2) * 4), Y + j * 4, 7 - Math.max(0, -(i * 8 + (j % 2) * 4)), 3); else for (let j = 0; j < 5; j++) box(g, shade(P[0], 0.92 + rr() * 0.14), X, Y + j * 5, T, 4); box(g, '#2a2622', X, Y + 22, T, 2); if (x === h.x) box(g, shade(P[0], 1.25), X, Y, 2, 22); if (x === h.x + h.w - 1) box(g, P[1], X + 21, Y, 3, 22); if (m.win[I(x, y)]) { box(g, '#d8d2bc', X + 3, Y + 2, 18, 16); box(g, '#16202c', X + 5, Y + 4, 14, 12); box(g, '#41586c', X + 6, Y + 5, 4, 5); box(g, '#d8d2bc', X + 11, Y + 4, 2, 12); if (rr() < 0.4) { box(g, '#6a4a30', X + 2, Y + 6, 20, 3); box(g, '#5a3e28', X + 2, Y + 12, 20, 3); } } else if (rr() < 0.25) for (let i = 0; i < 9; i++) box(g, GR[q(1, 3)], X + q(0, 21), Y + q(8, 20), 2, 2); }
        else if (below) { const wp = ['#8a8164', '#6d7f7a', '#84685a', '#75785e'][h.style]; box(g, wp, X, Y + 4, T, 18); for (let i = 3; i < T; i += 6) box(g, shade(wp, 0.86), X + i, Y + 4, 2, 13); box(g, '#4a3626', X, Y + 17, T, 5); box(g, '#191613', X, Y + 22, T, 2); if (rr() < 0.18) { box(g, '#3a2a1c', X + 6, Y + 6, 11, 8); box(g, '#a39a78', X + 7, Y + 7, 9, 6); } }
        else if (m.win[I(x, y)]) box(g, '#57738a', X + 8, Y + 2, 8, 20);
      }
    }
    old();
    // The treeline around the edge of the map.
    for (let y = y0; y < Math.min(m.H, y1 + 3); y++) for (let x = x0; x < x1; x++) if (m.g[I(x, y)] === 0 && at(x, y) !== INDOOR && (dice(x, y, 4), 1) && (x < 2 || x > m.W - 3 || y < 2 ? rr() < 0.55 : rr() < 0.5)) { const s = props.tree[q(0, 2)]; g.drawImage(s, x * T + 12 - s.width / 2 + q(-6, 6), y * T + 20 - s.height + q(-4, 8)); }
  }
  // Crossings where a pavement meets the junction.
  function zebra(g, m, rr, dice, x0, y0, x1, y1) {
    const { ROAD, WALK } = Logic.GROUND, at = (x, y) => m.gt[y * m.W + x], isR = (x, y) => at(x, y) === ROAD;
    for (let y = Math.max(2, y0); y < Math.min(m.H - 2, y1); y++) for (let x = Math.max(2, x0); x < Math.min(m.W - 2, x1); x++) {
      if (!isR(x, y)) continue; dice(x, y, 5); const hor = !isR(x, y - 5 < 0 ? 0 : y - 5) && !isR(x, Math.min(m.H - 1, y + 5)), ver = !isR(Math.max(0, x - 5), y) && !isR(Math.min(m.W - 1, x + 5), y); 
      const J = (a, b) => isR(a, b) && isR(a, Math.max(0, b - 6)) && isR(a, Math.min(m.H - 1, b + 6)) && isR(Math.max(0, a - 6), b) && isR(Math.min(m.W - 1, a + 6), b);
      if (!J(x, y) && (J(x + 2, y) || J(x - 2, y))) for (let i = 0; i < 2; i++) if (rr() < 0.9) box(g, '#a9a695', x * T + 1, y * T + i * 12 + 2, 23, 6); if (!J(x, y) && (J(x, y + 2) || J(x, y - 2))) for (let i = 0; i < 2; i++) if (rr() < 0.9) box(g, '#a9a695', x * T + i * 12 + 2, y * T + 1, 6, 23);
    }
  }
  // Long evening shadows, drawn solid once and faded in and out with the sun.
  function paintShadows(m, tx, ty) {
    const [c, g] = cv(CH * T, CH * T), near = (x, y, w, h) => x < tx + CH && y < ty + CH && x + w + 5 > tx && y + h + 4 > ty, I = (x, y) => y * m.W + x; g.fillStyle = '#0a0d24'; g.translate(-tx * T, -ty * T);
    const ext = (x, y, w, h, n) => { for (let i = 0; i <= n; i++) g.fillRect(Math.round(x + i), Math.round(y + i * 0.5), w, h); };
    for (const h of m.houses) if (near(h.x, h.y, h.w, h.h)) ext(h.x * T, h.y * T + 6, h.w * T, h.h * T - 8, 54);
    for (const o of m.props) {
      if (m.gt[I(o.x, o.y)] === 4 || !near(o.x - 1, o.y - 1, o.w + 2, o.h + 1)) continue; const X = o.x * T + o.w * 12, Y = (o.y + o.h) * T - 4;
      if (o.type === 'tree') { ext(X - 3, Y - 4, 6, 4, 40); for (let i = 0; i < 40; i++) { const a = i * 2.4, r = Math.sqrt(i / 40); g.beginPath(); g.ellipse(Math.round(X + 62 + Math.cos(a) * 32 * r), Math.round(Y + 29 + Math.sin(a) * 17 * r), 8, 5, 0.4, 0, 7); g.fill(); } }
      else if (o.type === 'lamp') ext(X - 2, Y - 3, 3, 2, 70); else if (o.type !== 'fire') ext(o.x * T + 2, Y - 12, o.w * T - 4, 10, o.type === 'tent' ? 34 : 18);
    }
    for (const h of m.houses) g.clearRect(h.x * T, h.y * T, h.w * T, h.h * T);
    return c;
  }
  /* The ground, kept as squares around the player. Anything can draw on it in map pixels (blood, footprints); only squares
     that exist take the paint. */
  class Ground {
    constructor(m, flat, snowAt) { this.m = m; this.flat = flat; this.snowAt = snowAt; this.map = new Map(); this.todo = []; this.fillStyle = '#000'; this.globalAlpha = 1; this.keep = []; }
    at(tx, ty, now) { const k = tx + ty * 4096; let c = this.map.get(k); if (!c) { const [e, g] = cv(CH * T, CH * T); g.fillStyle = this.snowAt(tx, ty) ? '#dfe5f0' : '#56652f'; g.fillRect(0, 0, CH * T, CH * T); g.translate(-tx * T, -ty * T); const made = new Uint8Array(CH * CH * 576); c = { k, tx, ty, c: e, g, made, job: paintTown(g, this.m, this.flat, this.snowAt, tx, ty, made), ready: false, dirty: true, used: false }; this.map.set(k, c); this.todo.push(c); } if (now && !c.ready) { while (!c.job.next().done); this.done(c); } return c; }
    done(c) { c.ready = true; c.job = null; c.dirty = true; this.todo.splice(this.todo.indexOf(c), 1); if (!this.flat) c.shade = paintShadows(this.m, c.tx, c.ty); }
    // Ask for the squares round a point, nearest first; `first` paints the closest ones at once.
    near(x, y, r, first) { const X = x / T, Y = y / T, a = []; for (let ty = Math.max(0, Math.floor((Y - r) / CH) * CH); ty < Math.min(this.m.H, Y + r); ty += CH) for (let tx = Math.max(0, Math.floor((X - r) / CH) * CH); tx < Math.min(this.m.W, X + r); tx += CH) { const d = Math.hypot(Math.max(tx - X, 0, X - tx - CH), Math.max(ty - Y, 0, Y - ty - CH)); if (d < r) a.push([d, tx, ty]); } for (const [d, tx, ty] of a) this.at(tx, ty, d < (first || 0)); this.todo.sort((p, q) => Math.hypot(p.tx + 8 - X, p.ty + 8 - Y) - Math.hypot(q.tx + 8 - X, q.ty + 8 - Y));
      if (this.map.size > 48) for (const c of this.map.values()) { const d = Math.hypot(c.tx + 8 - X, c.ty + 8 - Y); if (d > r + 26 && (!c.used || this.map.size > 90 && d > r + 60)) { this.map.delete(c.k); const i = this.todo.indexOf(c); if (i >= 0) this.todo.splice(i, 1); if (c.free) c.free(); if (this.map.size <= 48) break; } } }
    work(ms) { const t = performance.now(); while (this.todo.length) { const c = this.todo[0]; if (c.job.next().done) this.done(c); if (performance.now() - t > ms) break; } }
    each(x, y, w, h, fn) { const S = CH * T; for (let ty = Math.floor(y / S) * CH; ty * T < y + h; ty += CH) for (let tx = Math.floor(x / S) * CH; tx * T < x + w; tx += CH) { const c = this.map.get(tx + ty * 4096); if (c && c.ready) { fn(c.g); c.dirty = c.used = true; } } }
    fillRect(x, y, w, h) { this.each(x, y, w, h, g => { g.globalAlpha = this.globalAlpha; g.fillStyle = this.fillStyle; g.fillRect(x, y, w, h); g.globalAlpha = 1; }); }
    save() { this.keep.push(this.globalAlpha); } restore() { this.globalAlpha = this.keep.pop(); }
    blit(g, cx, cy, w, h, shade) { for (const c of this.map.values()) { const x = c.tx * T - cx, y = c.ty * T - cy; if (x < w && y < h && x > -CH * T && y > -CH * T && (c.ready || (this.at(c.tx, c.ty, 1), 1))) g.drawImage(shade ? c.shade : c.c, x, y); } }
  }
  function paintRoof(h) {
    const w = h.w * T + 16, H = (h.h - 1) * T + 24, [c, g] = cv(w, H), base = ROOFS[h.style], rr = Logic.rng(h.id * 77 + 3), mid = Math.round(H * 0.42);
    for (let y = 0; y < H; y += 5) for (let x = -((y / 5 | 0) % 2) * 5; x < w; x += 10) { const k = (y < mid ? 0.82 : 1.16 - (y - mid) / H * 0.35) * (0.9 + rr() * 0.2); box(g, shade(base, k), x, y, 10, 5); box(g, shade(base, k * 0.72), x, y + 4, 10, 1); box(g, shade(base, k * 0.8), x + 9, y, 1, 4); }
    box(g, shade(base, 1.5), 0, mid - 2, w, 3); box(g, shade(base, 0.5), 0, mid + 1, w, 1); box(g, '#0f0d10', 0, H - 2, w, 2); box(g, shade(base, 1.35), 0, H - 4, w, 2); box(g, '#0f0d10', 0, 0, w, 1); box(g, '#0f0d10', 0, 0, 1, H); box(g, '#0f0d10', w - 1, 0, 1, H);
    for (let i = 0; i < 26; i++) { const x = rr() * w, y = mid + rr() * (H - mid - 8); box(g, ['#5d6a38', '#4c5a30', '#7a6a34'][i % 3], x | 0, y | 0, 2 + rr() * 5 | 0, 2); }
    const hx = 30 + rr() * (w - 90) | 0, hy = mid + 14; for (let i = 0; i < 40; i++) box(g, i < 26 ? '#120e10' : '#3a2a20', hx + rr() * 20 | 0, hy + rr() * 12 | 0, 5, 3);
    box(g, '#3a211c', w - 46, mid - 24, 16, 26); box(g, '#7a4234', w - 46, mid - 24, 12, 24); box(g, '#a0604a', w - 46, mid - 24, 16, 3); box(g, '#141012', w - 43, mid - 23, 9, 3);
    return c;
  }
  // Blood only lands on floor tiles, and dries darker than it falls.
  function splat(g, x, y, size, alpha, m) {
    g.save(); g.globalAlpha = alpha;
    const n = 16 * size + 8, on = (a, b) => !m || m.g[Math.floor(b / T) * m.W + Math.floor(a / T)];
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = Math.random() * Math.random() * 20 * size, px = Math.round(x + Math.cos(a) * r), py = Math.round(y + Math.sin(a) * r * 0.75), s = Math.max(1, Math.round((1 - r / (22 * size)) * 6 * Math.random() + 1)); if (on(px, py) && on(px + s, py + s)) box(g, Math.random() < 0.6 ? '#7c0d16' : Math.random() < 0.5 ? '#a5131f' : '#4d070d', px, py, s + 1, s); }
    for (let k = 0; k < 5 * size; k++) { const a = Math.random() * 6.28, l = (8 + Math.random() * 20) * size; for (let t = 5; t < l; t += 2) { const px = Math.round(x + Math.cos(a) * t), py = Math.round(y + Math.sin(a) * t * 0.75); if (on(px, py)) box(g, '#8e1018', px, py, t > l * 0.7 ? 2 : 1, 1); } }
    g.restore();
  }
  window.Art = { smooth, cv, box, pics, rigs, ready, frame, props, icons, Ground, CH, paintRoof, splat, UP };
})();
