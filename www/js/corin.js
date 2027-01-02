// The painted Corin. FACE holds the head and shoulders in pieces, WALK the whole figure in small pictures. Both were cut from one painting, so this is for a partner who still looks like it.
(() => {
  const load = o => { const i = new Image(); i.src = o.src; return i; }, face = load(FACE), walk = load(WALK), LIKE = { body: 1, cut: 2, skin: 0, hair: 0, coat: 2 };
  const like = me => !!(me && me.look) && Object.keys(LIKE).every(k => me.look[k] === LIKE[k]), ready = i => i.complete && i.naturalWidth > 0, { sin: S, PI, max, min, floor } = Math, clear = (c, q) => { q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, c.width, c.height); };
  // 1 = wide open, 0 = shut. Now and then she blinks twice.
  const lid = t => { const n = floor(t / 3.1), u = t - n * 3.1 - 1.2 - S(n * 7.3) * 0.8, a = q => max(0, 1 - Math.abs(q) / 0.11); return 1 - max(a(u), n % 3 === 0 ? a(u - 0.3) : 0); };
  // Head and shoulders, alive: she breathes, looks about, blinks, and moves her mouth while she talks. mood: 1 glad, -1 worried.
  function bust(c, t, talk, mood) {
    if (!ready(face)) return false; const q = c.getContext('2d'), k = min(c.width / FACE.w, c.height / FACE.h); clear(c, q); q.imageSmoothingQuality = 'high'; const X = (c.width - FACE.w * k) / 2, Y = c.height - FACE.h * k, nx = 245, ny = 360, br = S(t * 1.7), roll = S(t * 0.83) * 0.016 + S(t * 0.37) * 0.014 + (talk ? S(t * 3.1) * 0.014 : 0), lag = S((t - 0.22) * 0.83) * 0.016 + S((t - 0.22) * 0.37) * 0.014, look = (v => Math.sign(v) * min(1, max(0, Math.abs(v) - 0.5) * 6))(S(t * 0.61) * S(t * 0.23 + 1)) * 3.2, turn = S(t * 0.37) * 3;
    const put = (n, dx, dy, r, sy, cy) => { const [sx, sY, w, h, x, y] = FACE.at[n]; q.setTransform(k, 0, 0, k, X, Y); q.translate(nx, ny); q.rotate(r); q.translate(-nx + dx, -ny + dy); if (sy !== undefined) { q.translate(0, cy); q.scale(1, sy); q.translate(0, -cy); } q.drawImage(face, sx, sY, w, h, x, y, w, h); }, up = br * 1.1, e = lid(t), EY = 247;
    put('rear', -turn * 0.5, up, lag); put('body', 0, br * 0.9 + 1, 0); put('head', turn * 0.3, up, roll);
    if (mood > 0 && talk) put('glad', turn, up, roll); else if (e < 0.3) put('shut', turn, up, roll); else { put('white', turn, up, roll, e, EY); put('iris', turn + look, up, roll, e, EY); put('open', turn, up, roll, e, EY); }
    put('brow', turn, up + (mood < 0 ? 3 : mood > 0 ? -5 : 0) - (talk ? 1.5 * S(t * 2.3) : 0), roll); const m = talk ? max(0, 0.45 + 0.35 * S(t * 15) + 0.3 * S(t * 9.3 + 1)) : 0; if (m > 0.16) put('talk', turn, up, roll, m, 318); else put('lips', turn, up, roll);
    put('lock', turn * 0.5, up, roll + (roll - lag) * -0.8); put('hair', turn * 0.55, up, roll); q.setTransform(1, 0, 0, 1, 0, 0); return true;
  }
  // Which picture: view 0 front, 1 side (facing right), 2 back.
  const cell = (view, n) => [n % 8, view * 2 + (n >> 3)], rest = t => lid(t) < 0.4 ? 3 : [0, 1, 2, 1][floor(t * 1.5) % 4];
  // The whole figure, walking round for the first screen.
  function stroll(c, t) {
    if (!ready(walk)) return false; if (c.width !== 330) { c.width = 330; c.height = 600; } const q = c.getContext('2d'), u = t / 2.6 % 5, view = [0, 0, 1, 2, 1][floor(u)], n = u < 1 ? rest(t) : 4 + floor(t * 9) % 8, [x, y] = cell(view, n), W = WALK.w, H = WALK.h, h = 560, w = h * W / H; clear(c, q); q.fillStyle = '#39444e'; q.fillRect(0, 0, c.width, c.height); q.fillStyle = 'rgba(0,0,0,.28)'; q.beginPath(); q.ellipse(165, 20 + h * (1 - WALK.foot), 86, 15, 0, 0, 7); q.fill(); q.imageSmoothingQuality = 'high'; if (floor(u) === 4) { q.translate(c.width, 0); q.scale(-1, 1); } q.drawImage(walk, x * W, y * H, W, H, (c.width - w) / 2, 20, w, h); q.setTransform(1, 0, 0, 1, 0, 0); return true;
  }
  window.Corin = { like, bust, stroll, cell, rest, walk, get ok() { return ready(face) && ready(walk); } };
})();
