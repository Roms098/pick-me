// The painted Corin. She is painted where you talk to her and sculpted in 3D where she walks (sculpt.js). FACE holds the head and shoulders in pieces, cut from one painting, so this is for a partner who still looks like it.
(() => {
  const load = o => { const i = new Image(); i.src = o.src; return i; }, face = load(FACE), LIKE = { body: 1, cut: 2, skin: 0, hair: 0, coat: 2 };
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
  // The face for the 3D head, in three pictures side by side: eyes open, half shut, shut; mouth closed, half open, open. Any eyes go with any mouth. What is plain skin is left out, so the head keeps its own colour there.
  const mask = document.createElement('canvas'); mask.width = FACE.w * 3; mask.height = FACE.h;
  const painted = face.decode().then(() => {
    const q = mask.getContext('2d', { willReadFrequently: true }); q.imageSmoothingQuality = 'high'; for (let n = 0; n < 3; n++) { const o = n * FACE.w, put = (k, sy, cy) => { const [x, y, w, h, X, Y] = FACE.at[k]; q.setTransform(1, 0, 0, 1, o, 0); if (sy) { q.translate(0, cy); q.scale(1, sy); q.translate(0, -cy); } q.drawImage(face, x, y, w, h, X, Y, w, h); q.setTransform(1, 0, 0, 1, 0, 0); };
      put('head'); const d = q.getImageData(o, 0, FACE.w, FACE.h), a = d.data, at = (235 * FACE.w + 245) * 4, K = [a[at], a[at + 1], a[at + 2]]; for (let i = 0; i < a.length; i += 4) { const x = i / 4 % FACE.w, y = floor(i / 4 / FACE.w), here = x > 226 && x < 264 && y > 286 && y < 312 || x > 284 && x < 338 && y > 276 && y < 330 && (x - 245) / 92 + max(0, y - 300) / 90 < 1 || x > 232 && x < 262 && y > 334 && y < 350, e = Math.abs(a[i] - K[0]) + Math.abs(a[i + 1] - K[1]) + Math.abs(a[i + 2] - K[2]); a[i + 3] = here ? max(0, min(255, (e - 16) * 7)) : 0; } q.putImageData(d, o, 0);
      if (n < 2) for (const k of ['white', 'iris', 'open']) put(k, n ? 0.5 : 0, 247); else put('shut'); put('brow'); if (n) put('talk', n === 1 ? 0.45 : 0.85, 318); else put('lips'); }
  }).catch(() => {});
  // Which picture of the eyes and of the mouth to show now.
  const looks = (t, talk) => { const e = lid(t), m = talk ? 0.45 + 0.35 * S(t * 15) + 0.3 * S(t * 9.3 + 1) : 0; return [e > 0.7 ? 0 : e > 0.3 ? 1 : 2, m > 0.6 ? 2 : m > 0.25 ? 1 : 0]; };
  window.Corin = { like, bust, mask, painted, face, looks, get ok() { return ready(face); } };
})();
