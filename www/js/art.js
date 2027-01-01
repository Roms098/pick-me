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
  const rigs = {}, ready = Promise.all(Object.keys(Sprites.sheets).map(k => new Promise((ok, no) => {
    const im = new Image(), M = Sprites.meta[k];
    im.onload = () => {
      const [c, g] = cv(im.width, im.height), [f, fg] = cv(im.width, im.height); g.drawImage(im, 0, 0);
      fg.drawImage(im, 0, 0); fg.globalCompositeOperation = 'source-in'; fg.fillStyle = '#ffe9e0'; fg.fillRect(0, 0, f.width, f.height);
      const [d, dg] = cv(im.width, im.height); dg.drawImage(im, 0, 0); dg.globalCompositeOperation = 'source-in'; dg.fillStyle = '#0a0d24'; dg.fillRect(0, 0, d.width, d.height);
      rigs[k] = { c, white: f, dark: d, w: M.w, h: M.h, foot: M.foot, a: M.a }; ok();
    };
    im.onerror = no; im.src = Sprites.sheets[k];
  })).concat([['props', Sprites.props], ['icons', Sprites.icons]].flatMap(([to, set]) => Object.keys(set).map(k => new Promise((ok, no) => {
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
    locker(g, w, h) { box(g, '#4f6460', 2, 2, 20, h - 4); box(g, '#6c857f', 2, 2, 20, 2); box(g, '#3a4b49', 18, 4, 4, h - 6); box(g, '#2b3837', 11, 4, 1, h - 7); for (let i = 0; i < 4; i++) { box(g, '#233030', 5, 8 + i * 3, 5, 1); box(g, '#233030', 13, 8 + i * 3, 4, 1); } box(g, '#c0c7bd', 9, 24, 1, 4); box(g, '#c0c7bd', 13, 24, 1, 4); box(g, '#7a4a2c', 4, h - 9, 3, 4); box(g, '#1c2323', 2, h - 3, 20, 2); },
    bed(g, w, h) { box(g, '#15161a', 3, 14, 18, h - 15); box(g, SLT, 2, 4, 20, 2); box(g, STEEL, 2, 4, 2, 14); box(g, STEEL, 20, 4, 2, 14); box(g, STEEL, 7, 6, 1, 6); box(g, STEEL, 12, 6, 1, 6); box(g, STEEL, 16, 6, 1, 6); box(g, SHEET, 3, 12, 18, h - 21); box(g, '#cfcdb8', 5, 13, 14, 7); box(g, SHD, 5, 19, 14, 1); box(g, '#56706c', 3, 24, 18, h - 33); box(g, '#6c8a84', 3, 24, 18, 2); box(g, '#435a57', 17, 26, 4, h - 35); box(g, STEEL, 2, h - 9, 20, 2); box(g, SDK, 3, h - 7, 2, 6); box(g, SDK, 19, h - 7, 2, 6); if (R() < 0.7) { box(g, BLOOD, 7, 28, 8, 6); box(g, BLOOD2, 9, 32, 5, 6); box(g, BLOOD, 8, 15, 4, 3); } },
    gurney(g, w, h) { box(g, '#131418', 4, h - 12, 40, 10); box(g, SLT, 1, h - 18, 2, 9); box(g, STEEL, 2, h - 12, 44, 3); box(g, SHEET, 3, h - 21, 42, 9); box(g, '#cfcdb8', 4, h - 21, 11, 6); box(g, SHD, 3, h - 13, 42, 2); box(g, BLOOD, 20, h - 20, 10, 5); box(g, BLOOD2, 24, h - 16, 9, 4); box(g, BLOOD, 28, h - 12, 2, 6); box(g, SDK, 6, h - 9, 2, 6); box(g, SDK, 40, h - 9, 2, 6); box(g, '#0f0f12', 5, h - 4, 4, 3); box(g, '#0f0f12', 39, h - 4, 4, 3); },
    cabinet(g, w, h) { box(g, '#8b938a', 2, 3, 20, h - 5); box(g, '#b0b7aa', 2, 3, 20, 2); box(g, '#5f6862', 18, 5, 4, h - 7); box(g, '#2c3b40', 4, 7, 13, 11); box(g, '#48636a', 5, 8, 4, 9); for (let i = 0; i < 4; i++) box(g, ['#a84334', '#c9b458', '#4f8a5e', '#c8c8ba'][i], 5 + i * 3, 13, 2, 4); box(g, '#5f6862', 4, 21, 13, 1); box(g, '#b32a2a', 9, 24, 3, 7); box(g, '#b32a2a', 7, 26, 7, 3); box(g, '#2b2e2c', 2, h - 3, 20, 2); },
    shelf(g, w, h) { box(g, WDK, 1, 2, 46, h - 3); box(g, WLT, 1, 2, 46, 2); for (let r = 0; r < 3; r++) { const y = 6 + r * 9; box(g, '#1d130d', 3, y, 42, 7); let x = 4; while (x < 42) { const ww = ri(2, 6), hh = ri(3, 6); if (R() < 0.8) box(g, ['#6d3a30', '#5e6b52', '#8c7a4a', '#4b5a68', '#83847a'][ri(0, 4)], x, y + 7 - hh, Math.min(ww, 44 - x), hh); x += ww + 1; } box(g, WOOD, 2, y + 7, 44, 1); } },
    sink(g, w, h) { box(g, '#a5ada8', 2, h - 20, 20, 9); box(g, '#d2d7cf', 2, h - 20, 20, 2); box(g, '#39474a', 5, h - 17, 14, 4); box(g, '#6f7a78', 4, h - 11, 16, 3); box(g, SDK, 10, h - 8, 4, 7); box(g, SLT, 11, h - 24, 2, 6); box(g, '#53605e', 4, 2, 16, 11); box(g, '#8aa0a0', 5, 3, 14, 9); box(g, '#b9cccb', 7, 4, 3, 7); box(g, '#2b3638', 12, 3, 1, 9); box(g, BLOOD, 8, h - 16, 5, 3); },
    desk(g, w, h) { box(g, WDK, 2, h - 18, 44, 17); box(g, WOOD, 1, h - 24, 46, 11); box(g, WLT, 1, h - 24, 46, 1); box(g, '#2f1f14', 1, h - 13, 46, 1); box(g, '#2a1b12', 5, h - 10, 12, 4); box(g, '#2a1b12', 31, h - 10, 12, 4); box(g, '#b79a5c', 10, h - 9, 2, 1); box(g, '#b79a5c', 36, h - 9, 2, 1); box(g, '#26282c', 27, h - 34, 14, 11); box(g, '#3d5556', 29, h - 32, 10, 7); box(g, '#26282c', 32, h - 23, 4, 2); box(g, '#cdc8b0', 7, h - 22, 8, 6); box(g, '#a8a38c', 12, h - 20, 7, 5); },
    slab(g, w, h) { box(g, SDK, 4, h - 16, 16, 15); box(g, STEEL, 2, 6, 20, h - 18); box(g, SLT, 2, 6, 20, 2); box(g, '#59636a', 18, 8, 4, h - 20); box(g, '#383f44', 2, h - 13, 20, 2); box(g, SHEET, 5, 9, 13, h - 24); box(g, '#c4c2ae', 7, 10, 7, 7); box(g, SHD, 14, 17, 4, h - 33); box(g, BLOOD, 7, 20, 7, 8); box(g, BLOOD2, 9, 26, 7, 4); },
    optable(g, w, h) { box(g, '#14151a', 4, h - 16, 16, 14); box(g, SDK, 9, h - 14, 6, 12); box(g, '#3d6a68', 3, 10, 18, h - 23); box(g, '#55898a', 3, 10, 18, 2); box(g, '#2c4e4e', 17, 12, 4, h - 25); box(g, SLT, 2, h - 14, 20, 2); box(g, BRIGHT, 6, 18, 9, 9); box(g, BLOOD, 8, 25, 9, 9); box(g, BLOOD, 11, 32, 3, h - 34); box(g, SLT, 4, 1, 16, 4); box(g, '#dcdcae', 6, 4, 12, 2); box(g, SDK, 11, 0, 2, 2); },
    drawers(g, w, h) { box(g, '#69747a', 1, 2, 46, h - 3); box(g, '#929ea1', 1, 2, 46, 2); for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) { const x = 3 + k * 15, y = 6 + r * 14; box(g, '#4c565c', x, y, 13, 12); box(g, '#7d898d', x + 1, y + 1, 11, 9); box(g, '#2d3438', x + 4, y + 6, 5, 2); box(g, '#d6d1b6', x + 5, y + 2, 3, 2); } if (R() < 0.6) { box(g, '#0d0d10', 18, 20, 13, 12); box(g, BLOOD, 22, 28, 4, 8); } },
    iv(g, w, h) { box(g, SLT, 11, 4, 1, h - 7); box(g, SLT, 7, 4, 9, 1); box(g, '#b94a40', 6, 6, 4, 7); box(g, '#d98d80', 6, 6, 1, 5); box(g, '#9a2b28', 8, 13, 1, 10); box(g, SDK, 7, h - 4, 10, 2); },
    chair(g, w, h) { box(g, '#0f0f12', 4, h - 12, 8, 9); box(g, STEEL, 5, h - 11, 6, 7); box(g, '#0f0f12', 7, h - 9, 2, 3); box(g, '#4a5d74', 6, h - 24, 11, 9); box(g, '#364557', 7, h - 15, 12, 4); box(g, STEEL, 17, h - 12, 2, 8); box(g, SLT, 4, h - 25, 2, 3); },
    generator(g, w, h) { box(g, '#54585a', 1, 2, 46, h - 3); box(g, '#7b8182', 1, 2, 46, 2); box(g, '#34383b', 3, 6, 25, 18); for (let i = 0; i < 5; i++) { box(g, '#0f1113', 5 + i * 5, 9, 3, 11); } box(g, '#b8952e', 31, 6, 13, 10); box(g, '#1a1a1a', 37, 7, 2, 5); box(g, '#1a1a1a', 37, 13, 2, 2); box(g, '#22262a', 31, 19, 13, 12); box(g, '#8d3026', 36, 21, 3, 8); for (let i = 0; i < 6; i++) box(g, i % 2 ? '#1a1a1a' : '#b8952e', 3 + i * 4, 27, 4, 3); },
    shutter(g, w, h) { box(g, '#8a7a2c', 0, 0, 48, h); for (let i = 0; i < 8; i++) box(g, '#1a1a1a', i * 7, 0, 3, 3); box(g, '#5b6063', 3, 3, 42, h - 3); for (let y = 4; y < h; y += 4) { box(g, '#3d4245', 3, y + 2, 42, 2); box(g, '#7d8486', 3, y, 42, 1); } box(g, '#2a2d30', 19, h - 7, 10, 3); },
  };
  const UP = { locker: 16, bed: 6, gurney: 4, cabinet: 12, shelf: 12, sink: 14, desk: 12, slab: 0, optable: 0, drawers: 12, iv: 14, chair: 6, generator: 14, shutter: 18 };
  const props = {};
  for (const k in MAKE) { props[k] = []; for (let v = 0; v < 3; v++) { const p = Logic.PROPS[k], [c, g] = cv(p.w * T, p.h * T + UP[k]); MAKE[k](g, c.width, c.height); props[k].push(finish(c, k !== 'shutter')); } }

  /* ---------- items and hotbar icons (16x16, scaled) ---------- */
  function icon(fn) { const [c, g] = cv(16, 16); fn(g); return finish(c, true); }
  const icons = {
    fuse: icon(g => { box(g, '#caa24a', 5, 1, 6, 3); box(g, '#e8dca6', 5, 4, 6, 8); box(g, '#ffef9a', 6, 4, 2, 8); box(g, '#d0552d', 7, 5, 1, 6); box(g, '#caa24a', 5, 12, 6, 3); box(g, '#8a6a2a', 9, 1, 2, 3); box(g, '#8a6a2a', 9, 12, 2, 3); }),
    bottle: icon(g => { box(g, '#4f7d55', 6, 1, 3, 5); box(g, '#3f6848', 4, 6, 7, 9); box(g, '#7fb083', 5, 7, 1, 6); box(g, '#cdbf8f', 5, 9, 5, 3); box(g, '#8a5a34', 6, 1, 3, 1); }),
    bandage: icon(g => { box(g, '#cfcab2', 2, 4, 12, 9); box(g, '#eeead4', 2, 4, 12, 2); box(g, '#9a957f', 11, 6, 3, 7); box(g, '#b8262b', 7, 5, 2, 7); box(g, '#b8262b', 5, 7, 6, 3); }),
    ammo: icon(g => { for (let i = 0; i < 3; i++) { box(g, '#c58a3a', 2 + i * 4, 6, 3, 8); box(g, '#8d9294', 2 + i * 4, 3, 3, 3); box(g, '#e4b56a', 2 + i * 4, 6, 1, 8); } }),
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

  /* ---------- floors and walls, painted once per map ---------- */
  const FLOORS = { hall: ['#3c413d', '#353a37'], ward: ['#41483f', '#394037'], surgery: ['#3b4a4a', '#334141'], morgue: ['#3c4248', '#33393f'], office: ['#463c31', '#3d342a'], storage: ['#403e3a', '#383632'], power: ['#3b3a38', '#323130'], exit: ['#3d3e3f', '#343536'], start: ['#434a42', '#3a4139'] };
  const WALLS = { hall: ['#6f7560', '#43523f'], ward: ['#737a6b', '#465a52'], surgery: ['#73837f', '#3f5f5e'], morgue: ['#6b747b', '#454f58'], office: ['#7a6b52', '#54402c'], storage: ['#6c675a', '#4a463b'], power: ['#615c53', '#45403a'], exit: ['#696a68', '#494b4c'], start: ['#757c6c', '#4a5d50'] };
  function paintMap(m) {
    const [c, g] = cv(m.W * T, m.H * T), type = new Array(m.W * m.H).fill('hall'), I = (x, y) => y * m.W + x, rr = Logic.rng(m.seed + 5);
    const q = (a, b) => a + Math.floor(rr() * (b - a + 1));
    for (const r of m.rooms) for (let j = r.y - 1; j <= r.y + r.h; j++) for (let i = r.x - 1; i <= r.x + r.w; i++) if (m.g[I(i, j)] === 1 || j === r.y - 1) type[I(i, j)] = r.type;
    box(g, '#0c0c0f', 0, 0, c.width, c.height);
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
      const k = m.g[I(x, y)], X = x * T, Y = y * T;
      if (k) {
        const ty = type[I(x, y)], F = FLOORS[ty] || FLOORS.hall;
        if (ty === 'office') { for (let j = 0; j < 4; j++) { box(g, shade(F[(j + y) % 2], 0.92 + rr() * 0.16), X, Y + j * 6, T, 6); box(g, '#2a231b', X, Y + j * 6 + 5, T, 1); box(g, '#2a231b', X + q(2, 20), Y + j * 6, 1, 6); } }
        else for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { box(g, shade(F[(i + j) % 2], 0.92 + rr() * 0.16), X + i * 12, Y + j * 12, 12, 12); box(g, shade(F[1], 0.72), X + i * 12 + 11, Y + j * 12, 1, 12); box(g, shade(F[1], 0.72), X + i * 12, Y + j * 12 + 11, 12, 1); }
        for (let i = 0; i < 9; i++) box(g, rr() < 0.6 ? 'rgba(8,8,8,.28)' : 'rgba(160,160,130,.08)', X + q(0, 22), Y + q(0, 22), q(1, 3), q(1, 2));
        if (rr() < 0.1) { let px = X + q(4, 18), py = Y + q(2, 8); for (let i = 0; i < 12; i++) { box(g, '#191b1a', px, py, 1, 1); px += q(-1, 1); py += 1; } }
        if (rr() < 0.05) for (let i = 0; i < 7; i++) box(g, ['#8f8d7a', '#6e6c5c', '#4f5048'][q(0, 2)], X + q(2, 20), Y + q(2, 20), q(1, 4), q(1, 3));
        if (m.g[I(x, y - 1)] === 0) { box(g, 'rgba(0,0,0,.42)', X, Y, T, 4); box(g, 'rgba(0,0,0,.2)', X, Y + 4, T, 4); }
        if (m.g[I(x - 1, y)] === 0) box(g, 'rgba(0,0,0,.28)', X, Y, 3, T);
      } else {
        const face = y + 1 < m.H && m.g[I(x, y + 1)] !== 0;
        box(g, '#1d1f20', X, Y, T, T); for (let i = 0; i < 6; i++) box(g, '#25282a', X + q(0, 21), Y + q(0, 21), q(1, 3), 1);
        if (!face) { if (x + 1 < m.W && m.g[I(x + 1, y)]) box(g, '#33383a', X + 22, Y, 2, T); if (x && m.g[I(x - 1, y)]) box(g, '#33383a', X, Y, 2, T); }
        if (y && m.g[I(x, y - 1)]) box(g, '#33383a', X, Y, T, 2);
        if (face) {
          const P = WALLS[type[I(x, y)]] || WALLS.hall;
          box(g, '#3a4042', X, Y + 2, T, 2); box(g, P[0], X, Y + 4, T, 10); box(g, shade(P[0], 1.15), X, Y + 4, T, 1); box(g, '#23211d', X, Y + 13, T, 1); box(g, P[1], X, Y + 14, T, 8); box(g, '#191817', X, Y + 22, T, 2);
          for (let i = 0; i < 8; i++) box(g, 'rgba(15,12,8,.3)', X + q(0, 22), Y + q(4, 20), q(1, 2), q(1, 5));
          if (rr() < 0.14) { box(g, '#8f8a70', X + 6, Y + 5, 9, 7); for (let i = 0; i < 3; i++) box(g, '#55513f', X + 7, Y + 6 + i * 2, q(4, 7), 1); }
          else if (rr() < 0.1) for (let i = 0; i < 6; i++) { const hx = X + q(2, 20); box(g, i % 2 ? BLOOD2 : BLOOD, hx, Y + q(5, 9), q(1, 3), q(4, 12)); }
        }
      }
    }
    for (let i = 0; i < 70; i++) { const x = q(1, m.W - 2), y = q(1, m.H - 2); if (m.g[I(x, y)] === 1) splat(g, x * T + 12, y * T + 12, 0.5 + rr() * 0.8, 0.6, m); }
    return c;
  }
  /* ---------- the town ---------- */
  const SIDING = [['#8a4434', '#5e2c24'], ['#a9a795', '#77766a'], ['#5d7684', '#3f5360'], ['#8a8254', '#5f5a38']], ROOFS = ['#5a2b26', '#3c4452', '#4a3a30', '#2f4340'];
  function paintTown(m, flat, sky) {
    const [c, g] = cv(m.W * T, m.H * T), I = (x, y) => y * m.W + x, rr = Logic.rng(m.seed + 5), q = (a, b) => a + Math.floor(rr() * (b - a + 1)), { GRASS, ROAD, WALK, DIRT, INDOOR } = Logic.GROUND;
    const vn = (x, y, s) => { const h = (a, b) => { const k = Math.sin(a * 127.1 + b * 311.7 + s * 17.3 + m.seed) * 43758.5; return k - Math.floor(k); }, X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, e = u * u * (3 - 2 * u), f = v * v * (3 - 2 * v); return (h(X, Y) * (1 - e) + h(X + 1, Y) * e) * (1 - f) + (h(X, Y + 1) * (1 - e) + h(X + 1, Y + 1) * e) * f; };
    const GR = ['#3b4a26', '#46572b', '#536331', '#617038', '#77733a', '#8a7236'], LEAF = ['#8a5a24', '#a8742c', '#6e4420', '#b98a3a'];
    const at = (x, y) => m.gt[I(x, y)];
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
      const X = x * T, Y = y * T, t = at(x, y), k = m.g[I(x, y)];
      if (t === GRASS || k === 0 && t !== INDOOR) { for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) { const px = X + i * 2, py = Y + j * 2, v = vn(px / 60, py / 60, 1) * 3.2 + vn(px / 17, py / 17, 2) * 2 + rr() * 0.9; box(g, GR[Math.max(0, Math.min(5, Math.floor(v)))], px, py, 2, 2); } for (let i = 0; i < 6; i++) box(g, GR[q(1, 4)], X + q(0, 22), Y + q(0, 20), 1, q(2, 4)); }
      else if (t === DIRT) for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) { const px = X + i * 2, py = Y + j * 2; box(g, ['#4e3c2a', '#5b4630', '#675037', '#735a3e'][Math.min(3, Math.floor(vn(px / 20, py / 20, 3) * 3.4 + rr() * 0.7))], px, py, 2, 2); }
      else if (t === ROAD) { for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) { const px = X + i * 2, py = Y + j * 2; box(g, ['#35363c', '#3b3c42', '#424349', '#494a4f'][Math.min(3, Math.floor(vn(px / 40, py / 40, 4) * 3 + rr() * 1))], px, py, 2, 2); } }
      else if (t === WALK) { box(g, '#6b675c', X, Y, T, T); for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const a = q(0, 9); box(g, a ? shade('#98917f', 0.86 + rr() * 0.22) : '#5d6a38', X + i * 12 + 1, Y + j * 12 + 1, 11, 11); if (a < 4) { box(g, '#5f5b50', X + i * 12 + q(1, 9), Y + j * 12 + 1, 1, q(4, 10)); box(g, '#5f5b50', X + i * 12 + 2, Y + j * 12 + q(3, 9), q(3, 8), 1); } } }
      else if (k) { const kit = m.rooms.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h), tile = kit && kit.id % 2; if (tile) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) box(g, shade((i + j) % 2 ? '#7c8788' : '#56636a', 0.92 + rr() * 0.14), X + i * 12, Y + j * 12, 12, 12); else for (let j = 0; j < 4; j++) { box(g, shade(['#6b4a30', '#75533a'][(j + y) % 2], 0.9 + rr() * 0.18), X, Y + j * 6, T, 6); box(g, '#3d2a1c', X, Y + j * 6 + 5, T, 1); box(g, '#3d2a1c', X + q(2, 20), Y + j * 6, 1, 6); } if (m.g[I(x, y - 1)] === 0) box(g, 'rgba(0,0,0,.35)', X, Y, T, 5); }
    }
    // Road markings, cracks, leaves, and grass creeping over the edges.
    const isR = (x, y) => x >= 0 && y >= 0 && x < m.W && y < m.H && at(x, y) === ROAD;
    for (let y = 2; y < m.H - 2; y++) for (let x = 2; x < m.W - 2; x++) {
      const X = x * T, Y = y * T, t = at(x, y);
      if (t === ROAD) {
        const vert = !isR(x - 3, y) || !isR(x + 3, y), hor = !isR(x, y - 3) || !isR(x, y + 3);
        if (vert && !hor && isR(x - 2, y) && isR(x + 2, y) && !isR(x - 3, y)) { if (rr() < 0.9) { box(g, '#b2913f', X + 9, Y, 2, q(14, 24)); box(g, '#b2913f', X + 13, Y, 2, q(14, 24)); } }
        if (hor && !vert && isR(x, y - 2) && isR(x, y + 2) && !isR(x, y - 3) && rr() < 0.9) { box(g, '#b2913f', X, Y + 9, q(14, 24), 2); box(g, '#b2913f', X, Y + 13, q(14, 24), 2); }
        if (rr() < 0.22) { let a = X + q(0, 23), b = Y; for (let i = 0; i < 26; i++) { box(g, '#232429', a, b, 1, 1); a += q(-1, 1); b += rr() < 0.8 ? 1 : 0; } if (rr() < 0.5) box(g, '#55653a', a, b - 6, 2, 3); }
      }
      if (t !== GRASS && t !== INDOOR) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (at(x + a, y + b) === GRASS) for (let i = 0; i < 12; i++) { const d = q(0, 7), o = q(0, 22); box(g, GR[q(0, 4)], a > 0 ? X + 23 - d : a < 0 ? X + d : X + o, b > 0 ? Y + 23 - d : b < 0 ? Y + d : Y + o, 2, 2); }
      if (t !== INDOOR && vn(x / 4, y / 4, 8) > 0.55) for (let i = 0; i < 13; i++) box(g, LEAF[q(0, 3)], X + q(0, 22), Y + q(0, 22), q(1, 2), q(1, 2));
    }
    if (flat) { wear(g, m, sky, vn, rr, q); for (let i = 0; i < 46; i++) { const x = q(3, m.W - 4), y = q(3, m.H - 4); if (m.g[I(x, y)] === 1) splat(g, x * T + 12, y * T + 12, 0.5 + rr(), 0.7, m); } return c; }
    // House walls. Windows are see-through, so they also let you look in and out.
    for (const h of m.houses) {
      const P = SIDING[h.style];
      for (let y = h.y; y < h.y + h.h; y++) for (let x = h.x; x < h.x + h.w; x++) {
        if (m.g[I(x, y)] !== 0) continue; const X = x * T, Y = y * T, below = m.g[I(x, y + 1)] !== 0, front = y === h.y + h.h - 1;
        box(g, '#2c2724', X, Y, T, T); box(g, '#3f3832', X + 2, Y + 2, T - 4, T - 4);
        if (front) { box(g, P[1], X, Y, T, T); if (h.style === 0) for (let j = 0; j < 6; j++) for (let i = -1; i < 4; i++) box(g, shade(P[0], 0.82 + rr() * 0.34), X + Math.max(0, i * 8 + (j % 2) * 4), Y + j * 4, 7 - Math.max(0, -(i * 8 + (j % 2) * 4)), 3); else for (let j = 0; j < 5; j++) box(g, shade(P[0], 0.92 + rr() * 0.14), X, Y + j * 5, T, 4); box(g, '#2a2622', X, Y + 22, T, 2); if (x === h.x) box(g, shade(P[0], 1.25), X, Y, 2, 22); if (x === h.x + h.w - 1) box(g, P[1], X + 21, Y, 3, 22); if (m.win[I(x, y)]) { box(g, '#d8d2bc', X + 3, Y + 2, 18, 16); box(g, '#16202c', X + 5, Y + 4, 14, 12); box(g, '#41586c', X + 6, Y + 5, 4, 5); box(g, '#d8d2bc', X + 11, Y + 4, 2, 12); if (rr() < 0.4) { box(g, '#6a4a30', X + 2, Y + 6, 20, 3); box(g, '#5a3e28', X + 2, Y + 12, 20, 3); } } else if (rr() < 0.25) for (let i = 0; i < 9; i++) box(g, GR[q(1, 3)], X + q(0, 21), Y + q(8, 20), 2, 2); }
        else if (below) { const wp = ['#8a8164', '#6d7f7a', '#84685a', '#75785e'][h.style]; box(g, wp, X, Y + 4, T, 18); for (let i = 3; i < T; i += 6) box(g, shade(wp, 0.86), X + i, Y + 4, 2, 13); box(g, '#4a3626', X, Y + 17, T, 5); box(g, '#191613', X, Y + 22, T, 2); if (rr() < 0.18) { box(g, '#3a2a1c', X + 6, Y + 6, 11, 8); box(g, '#a39a78', X + 7, Y + 7, 9, 6); } }
        else if (m.win[I(x, y)]) box(g, '#57738a', X + 8, Y + 2, 8, 20);
      }
    }
    for (let i = 0; i < 46; i++) { const x = q(3, m.W - 4), y = q(3, m.H - 4); if (m.g[I(x, y)] === 1) splat(g, x * T + 12, y * T + 12, 0.5 + rr(), 0.7, m); }
    // The treeline around the edge of the map.
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) if (m.g[I(x, y)] === 0 && at(x, y) !== INDOOR && (x < 2 || x > m.W - 3 || y < 2 ? rr() < 0.55 : rr() < 0.5)) { const s = props.tree[q(0, 2)]; g.drawImage(s, x * T + 12 - s.width / 2 + q(-6, 6), y * T + 20 - s.height + q(-4, 8)); }
    return c;
  }
  // Years of neglect for the 3D town: earth and weeds break through the road, slabs go missing, zebra crossings fade, snow settles.
  function wear(g, m, sky, vn, rr, q) {
    const { GRASS, ROAD, WALK, DIRT, INDOOR } = Logic.GROUND, at = (x, y) => m.gt[y * m.W + x], isR = (x, y) => at(x, y) === ROAD, snow = sky === 'snow';
    for (let y = 2; y < m.H - 2; y++) for (let x = 2; x < m.W - 2; x++) { // crossings where a pavement meets the junction
      if (!isR(x, y)) continue; const hor = !isR(x, y - 5 < 0 ? 0 : y - 5) && !isR(x, Math.min(m.H - 1, y + 5)), ver = !isR(Math.max(0, x - 5), y) && !isR(Math.min(m.W - 1, x + 5), y); let near = 0; if (hor && !ver) for (const d of [-2, 2]) if (at(x + d * 1, y - 5) === WALK || false) near++;
      const J = (a, b) => isR(a, b) && isR(a, Math.max(0, b - 6)) && isR(a, Math.min(m.H - 1, b + 6)) && isR(Math.max(0, a - 6), b) && isR(Math.min(m.W - 1, a + 6), b);
      if (!J(x, y) && (J(x + 2, y) || J(x - 2, y))) for (let i = 0; i < 2; i++) if (rr() < 0.9) box(g, '#a9a695', x * T + 1, y * T + i * 12 + 2, 23, 6); if (!J(x, y) && (J(x, y + 2) || J(x, y - 2))) for (let i = 0; i < 2; i++) if (rr() < 0.9) box(g, '#a9a695', x * T + i * 12 + 2, y * T + 1, 6, 23);
    }
    const EARTH = ['#5b4128', '#6a4b2c', '#7a5a33', '#8a6a3a'], WEED = ['#4f5f2c', '#63702f', '#7c7f38'];
    for (let y = 4; y < m.H * T - 4; y += 2) for (let x = 4; x < m.W * T - 4; x += 2) {
      const t = at(Math.floor(x / T), Math.floor(y / T)); if (t === INDOOR || m.g[Math.floor(y / T) * m.W + Math.floor(x / T)] === 0) continue;
      const a = vn(x / 46, y / 46, 21) * 0.55 + vn(x / 17, y / 17, 22) * 0.3 + vn(x / 6, y / 6, 23) * 0.15, lim = t === ROAD ? 0.6 : t === WALK ? 0.58 : 0.66;
      if (snow) { const s = vn(x / 40, y / 40, 31) * 0.6 + vn(x / 9, y / 9, 32) * 0.4; if (s > (t === ROAD ? 0.3 : 0.24)) box(g, ['#dfe5f2', '#e8edf7', '#f1f4fa'][Math.min(2, Math.floor(s * 3.4 + rr() * 0.5) % 3)], x, y, 2, 2); else if (s > (t === ROAD ? 0.26 : 0.2)) box(g, '#b9bfcc', x, y, 2, 2); continue; }
      if (a > lim) { const d = a - lim, w = vn(x / 13, y / 13, 24); box(g, d < 0.012 ? '#3a2c1e' : w > 0.56 && d > 0.03 ? WEED[q(0, 2)] : EARTH[Math.min(3, Math.floor(w * 3.4 + rr() * 0.8))], x, y, 2, 2); }
      else if (t === DIRT && rr() < 0.05) box(g, '#8c6c42', x, y, 2, 1);
    }
  }
  // Long evening shadows, drawn solid once and faded in and out with the sun.
  function paintShadows(m) {
    const [c, g] = cv(m.W * T, m.H * T), I = (x, y) => y * m.W + x; g.fillStyle = '#0a0d24';
    const ext = (x, y, w, h, n) => { for (let i = 0; i <= n; i++) g.fillRect(Math.round(x + i), Math.round(y + i * 0.5), w, h); };
    for (const h of m.houses) ext(h.x * T, h.y * T + 6, h.w * T, h.h * T - 8, 54);
    for (const o of m.props) {
      if (m.gt[I(o.x, o.y)] === 4) continue; const X = o.x * T + o.w * 12, Y = (o.y + o.h) * T - 4;
      if (o.type === 'tree') { ext(X - 3, Y - 4, 6, 4, 40); for (let i = 0; i < 40; i++) { const a = i * 2.4, r = Math.sqrt(i / 40); g.beginPath(); g.ellipse(Math.round(X + 62 + Math.cos(a) * 32 * r), Math.round(Y + 29 + Math.sin(a) * 17 * r), 8, 5, 0.4, 0, 7); g.fill(); } }
      else if (o.type === 'lamp') ext(X - 2, Y - 3, 3, 2, 70); else if (o.type !== 'fire') ext(o.x * T + 2, Y - 12, o.w * T - 4, 10, o.type === 'tent' ? 34 : 18);
    }
    for (const h of m.houses) g.clearRect(h.x * T, h.y * T, h.w * T, h.h * T);
    return c;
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
  window.Art = { cv, box, rigs, ready, frame, props, icons, paintMap, paintTown, paintShadows, paintRoof, splat, UP };
})();
