/* Canvas drawings: the agent's globe, the candle chart and the equity line. They only read state. */
(function (root) {
  'use strict';
  const C = { teal: '#27e8cf', green: '#2fe39a', red: '#ff5d78', gold: '#f2c14b', purple: '#8f82ff', mut: '#7b8897', text: '#e9f0f6' };
  const MONO = '"JetBrains Mono", ui-monospace, monospace', SANS = 'Inter, system-ui, sans-serif';
  const VEN = { 'PumpSwap': '#33d08a', 'Pump.fun': '#33d08a', Raydium: '#7a6cff', LetsBonk: '#f0a13a', Moonshot: '#d8f23a', Meteora: '#ff6a3d', Believe: '#8fd3ff', Orca: '#ffd15c' };
  function fit(cv) {
    const d = Math.min(2, root.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
    const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); return { g, w, h };
  }
  const hash = n => { const x = Math.sin(n * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
  const mix = (a, b, k) => a + (b - a) * k;

  /* ---------- venue glyphs, drawn rather than copied ---------- */
  function glyph(g, id, x, y, r) {
    const c = VEN[id] || '#9ab'; g.save(); g.translate(x, y); g.lineWidth = r * .16; g.strokeStyle = g.fillStyle = c; g.lineCap = g.lineJoin = 'round'; g.beginPath();
    if (id === 'PumpSwap' || id === 'Pump.fun') { g.rotate(-.8); g.fillStyle = '#eefaf4'; g.beginPath(); g.roundRect(-r * .62, -r * .28, r * 1.24, r * .56, r * .28); g.fill(); g.fillStyle = c; g.beginPath(); g.roundRect(id === 'PumpSwap' ? -r * .62 : 0, -r * .28, r * .62, r * .56, r * .28); g.fill(); }
    else if (id === 'Raydium') { for (let i = 0; i < 6; i++) g.lineTo(Math.cos(i * 1.047 + .52) * r * .58, Math.sin(i * 1.047 + .52) * r * .58); g.closePath(); g.stroke(); g.beginPath(); g.arc(0, 0, r * .18, 0, 7); g.fill(); }
    else if (id === 'LetsBonk') { g.moveTo(-r * .3, -r * .5); g.lineTo(-r * .3, r * .5); g.lineTo(r * .1, r * .5); g.arc(r * .1, r * .24, r * .26, 1.57, -1.57, true); g.arc(r * .05, -r * .26, r * .24, 1.57, -1.57, true); g.closePath(); g.stroke(); }
    else if (id === 'Moonshot') { g.moveTo(r * .55, -r * .55); g.lineTo(-r * .6, -r * .05); g.lineTo(-r * .05, r * .08); g.lineTo(r * .1, r * .6); g.closePath(); g.fill(); }
    else if (id === 'Meteora') { g.arc(r * .12, r * .12, r * .34, 0, 7); g.fill(); g.beginPath(); g.moveTo(-r * .6, -r * .6); g.lineTo(-r * .18, -r * .18); g.moveTo(-r * .1, -r * .62); g.lineTo(r * .08, -r * .36); g.moveTo(-r * .62, -r * .1); g.lineTo(-r * .36, r * .08); g.stroke(); }
    else if (id === 'Believe') { g.moveTo(0, r * .55); g.bezierCurveTo(-r, -r * .1, -r * .4, -r * .8, 0, -r * .22); g.bezierCurveTo(r * .4, -r * .8, r, -r * .1, 0, r * .55); g.stroke(); }
    else { g.moveTo(-r * .6, r * .2); g.quadraticCurveTo(-r * .1, -r * .7, r * .6, -r * .1); g.quadraticCurveTo(r * .1, r * .5, -r * .6, r * .2); g.fill(); }
    g.restore();
  }
  const urls = {};
  function venueUrl(id) { // the same glyph as a tiny picture for lists
    if (urls[id]) return urls[id];
    const c = document.createElement('canvas'); c.width = c.height = 42; glyph(c.getContext('2d'), id, 21, 21, 24); return urls[id] = c.toDataURL();
  }
  const faces = new Map();
  function face(t) {
    const key = t.img || t.sym; let c = faces.get(key); if (c) return c;
    c = document.createElement('canvas'); c.width = c.height = 72; const g = c.getContext('2d');
    g.beginPath(); g.arc(36, 36, 36, 0, 7); g.clip(); g.fillStyle = t.bg; g.fillRect(0, 0, 72, 72); g.font = '42px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(t.pic, 36, 39); if (t.img) { const m = new Image(); m.referrerPolicy = 'no-referrer'; m.onload = () => g.drawImage(m, 0, 0, 72, 72); m.src = t.img; }
    if (faces.size > 300) faces.clear(); faces.set(key, c); return c;
  }

  /* ---------- agent vision ---------- */
  const orbit = new Map(); let focus = null, focusAt = 0, forced = 0, spots = [], shown = 0;
  const stars = Array.from({ length: 70 }, (_, i) => [hash(i), hash(i + 99), hash(i + 300)]);
  const nodes = Array.from({ length: 26 }, (_, i) => { const y = 1 - 2 * (i + .5) / 26, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
  function pickOrbit(Sim) { // once a tick: who is on screen, and on which ring
    const S = Sim.S, live = S.tokens.filter(t => !t.off && !t.rugged), held = new Set(S.w.pos.map(p => p.tid));
    const by = (f, n) => live.filter(t => !held.has(t.id) && f(t)).sort((a, b) => (orbit.has(b.id) - orbit.has(a.id)) || b.score - a.score).slice(0, n);
    const want = [...by(t => !t.fails.length, 5).map(t => [t, 0]), ...by(t => t.fails.length > 0 && t.fails.length < 3, 7).map(t => [t, 1]), ...by(t => t.fails.length > 2, 6).map(t => [t, 2])];
    const ids = new Set(want.map(w => w[0].id));
    for (const id of orbit.keys()) if (!ids.has(id)) orbit.delete(id);
    for (const [t, ring] of want) { const o = orbit.get(t.id); if (o) o.ring = ring; else orbit.set(t.id, { a: hash(t.id) * 6.283, ring, r: 2.9 }); }
    shown++;
  }
  function vision(cv, Sim, now, still) {
    const { g, w, h } = fit(cv); if (w < 50 || h < 50) return; const S = Sim.S, cfg = S.w.cfg, E = S.eng, small = w < 520, T = still ? 0 : now / 1000;
    if (!shown) pickOrbit(Sim);
    const rows = small ? 2 : 1, foot = small ? 142 : 90, cx = w / 2, cy = (h - foot - 26) * .52, R = Math.min(w * .15, (h - foot) * .2);
    const bg = g.createRadialGradient(cx, cy, 10, cx, cy, R * 3.6); bg.addColorStop(0, '#0d3a36'); bg.addColorStop(.5, '#081a1d'); bg.addColorStop(1, '#070c1200'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    for (const s of stars) { g.globalAlpha = .15 + .4 * s[2]; g.fillStyle = '#a8d8d6'; g.fillRect(s[0] * w, s[1] * (h - foot), 1.3, 1.3); } g.globalAlpha = 1;

    // venues and their streams
    const V = Sim.VENUES, per = Math.ceil(V.length / rows), at = V.map((v, i) => { const r = Math.floor(i / per), n = r === rows - 1 ? V.length - per * r : per; return { id: v.id, x: w * ((i % per) + .5) / n, y: h - foot - 6 + r * 64 }; });
    const src = [{ n: 'DexScreener', x: small ? 42 : 58, y: 46, c: C.teal }, { n: 'GeckoTerminal', x: w - (small ? 46 : 62), y: 46, c: C.purple }];
    const birth = {}; for (const b of S.births) birth[b[0]] = (birth[b[0]] || 0) + 1;
    g.lineWidth = 1;
    for (const [i, v] of [...at, ...src].entries()) {
      g.strokeStyle = '#27e8cf1c'; g.beginPath(); g.moveTo(v.x, v.y - (v.id ? 20 : 0)); g.lineTo(cx, cy); g.stroke();
      const n = v.id ? Math.min(9, birth[v.id] || 1) : 4; g.fillStyle = v.id ? VEN[v.id] : v.c;
      for (let k = 0; k < n; k++) { const p = (T * .16 + k / n + hash(i * 7 + k) * .3) % 1, q = p * .82; g.globalAlpha = .75 * (1 - p); g.beginPath(); g.arc(mix(v.x, cx, q) + Math.sin(k * 5) * 3, mix(v.y - 18, cy, q), 1.4, 0, 7); g.fill(); } g.globalAlpha = 1;
    }
    // orbits
    for (let i = 0; i < 3; i++) { const k = 1.5 + i * .42; g.strokeStyle = ['#27e8cf33', '#f2c14b22', '#ff5d7820'][i]; g.beginPath(); g.ellipse(cx, cy, Math.min(R * k * 1.45, w / 2 - 20), R * k * .66, -.06, 0, 7); g.stroke(); }
    // wire globe
    const rot = T * .25, P = nodes.map(([x, y, z]) => { const a = x * Math.cos(rot) - z * Math.sin(rot), b = x * Math.sin(rot) + z * Math.cos(rot); return [cx + a * R * .92, cy + y * R * .92, b]; });
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const d = nodes[i][0] * nodes[j][0] + nodes[i][1] * nodes[j][1] + nodes[i][2] * nodes[j][2]; if (d > .72) { g.globalAlpha = .12 + .22 * (P[i][2] + P[j][2] + 2) / 4; g.strokeStyle = C.teal; g.beginPath(); g.moveTo(P[i][0], P[i][1]); g.lineTo(P[j][0], P[j][1]); g.stroke(); } }
    for (const p of P) { g.globalAlpha = .3 + .5 * (p[2] + 1) / 2; g.fillStyle = C.teal; g.beginPath(); g.arc(p[0], p[1], 1.6, 0, 7); g.fill(); } g.globalAlpha = 1;
    // score and budget arcs
    const best = S.tokens.reduce((m, t) => !t.off && !t.fails.length && t.score > m ? t.score : m, 0), used = Sim.spent(S.w);
    const arc = (r, f, c, lw) => { g.lineCap = 'round'; g.lineWidth = lw; g.strokeStyle = c + '30'; g.beginPath(); g.arc(cx, cy, r, 2.6, 2.6 + 4.2); g.stroke(); if (f > .01) { g.strokeStyle = c; g.beginPath(); g.arc(cx, cy, r, 2.6, 2.6 + 4.2 * Math.min(1, f)); g.stroke(); } g.lineCap = 'butt'; g.lineWidth = 1; };
    arc(R * 1.17, best / 100, C.teal, 3); arc(R * 1.07, used / cfg.budget, C.purple, 2.5);
    { const a = 2.6 + 4.2 * cfg.minScore / 100; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * R * 1.11, cy + Math.sin(a) * R * 1.11); g.lineTo(cx + Math.cos(a) * R * 1.24, cy + Math.sin(a) * R * 1.24); g.stroke(); g.lineWidth = 1; }

    // tokens
    const list = []; spots = [];
    for (const [id, o] of orbit) {
      const t = Sim.tok(id); if (!t) continue; const k = 1.5 + o.ring * .42; o.r = mix(o.r, k, still ? 1 : .05); const a = o.a + T * (.1 - o.ring * .025);
      list.push({ t, o, x: cx + Math.cos(a) * Math.min(R * o.r * 1.45, w / 2 - 20), y: cy + Math.sin(a) * R * o.r * .66, z: Math.sin(a), s: small ? 12 : 15 });
    }
    list.sort((a, b) => a.z - b.z);
    if (now > forced && now - focusAt > 3600 || !orbit.has(focus)) { const c = list.filter(l => l.o.ring < 2); const l = (c.length ? c : list)[Math.floor(now / 977) % Math.max(1, (c.length || list.length))]; focus = l ? l.t.id : null; focusAt = now; }
    g.textAlign = 'center'; let F = null;
    for (const l of list) {
      const col = [C.teal, C.gold, C.red][l.o.ring], s = l.s * (.85 + .2 * (l.z + 1) / 2); g.globalAlpha = l.o.ring === 2 ? .7 : 1; g.drawImage(face(l.t), l.x - s, l.y - s, s * 2, s * 2); g.strokeStyle = col; g.lineWidth = 1.8; g.beginPath(); g.arc(l.x, l.y, s + 1, 0, 7); g.stroke(); g.globalAlpha = 1;
      if (l.o.ring < 2 && !small) { g.font = `600 9.5px ${SANS}`; g.fillStyle = C.text; g.fillText(l.t.sym, l.x, l.y + s + 11); } spots.push([l.x, l.y, l.t.id]); if (l.t.id === focus) F = { ...l, s };
    }
    // open positions sit by the globe
    S.w.pos.slice(0, 8).forEach((p, i, A) => { const t = Sim.tok(p.tid); if (!t) return; const a = i / A.length * 6.283 + T * .12, x = cx + Math.cos(a) * R * .6, y = cy + Math.sin(a) * R * .46, gp = (t.mc / p.mc - 1) * 100, s = small ? 10 : 13; g.drawImage(face(t), x - s, y - s, s * 2, s * 2); g.strokeStyle = gp >= 0 ? C.green : C.red; g.lineWidth = 2; g.beginPath(); g.arc(x, y, s + 1, 0, 7); g.stroke(); g.font = `700 9.5px ${MONO}`; g.lineWidth = 3; g.strokeStyle = '#04100f'; g.strokeText(Sim.pct(gp), x, y - s - 5); g.fillStyle = gp >= 0 ? C.green : C.red; g.fillText(Sim.pct(gp), x, y - s - 5); spots.push([x, y, t.id]); });
    g.lineWidth = 1;
    // venues, sources
    for (const v of at) { g.fillStyle = '#0a1218'; g.strokeStyle = VEN[v.id]; g.lineWidth = 1.5; g.beginPath(); g.arc(v.x, v.y, 17, 0, 7); g.fill(); g.stroke(); glyph(g, v.id, v.x, v.y, 16); g.font = `600 10px ${SANS}`; g.fillStyle = C.text; g.fillText(v.id, v.x, v.y + 30); g.font = `600 9.5px ${MONO}`; g.fillStyle = VEN[v.id]; const n = S.tokens.filter(t => t.venue === v.id).length; g.fillText(birth[v.id] ? `+${birth[v.id]}/min` : String(n), v.x, v.y + 41); }
    for (const v of src) { g.fillStyle = '#0a1218'; g.strokeStyle = v.c; g.lineWidth = 1.5; g.beginPath(); g.arc(v.x, v.y, 17, 0, 7); g.fill(); g.stroke(); g.fillStyle = v.c; g.beginPath(); if (v.c === C.teal) { for (const [x, k] of [[-7, 7], [-2, 12], [3, 9]]) g.rect(v.x + x, v.y + 6 - k, 4, k); } else { g.moveTo(v.x, v.y - 9); g.lineTo(v.x + 8, v.y); g.lineTo(v.x, v.y + 9); g.lineTo(v.x - 8, v.y); } g.fill(); g.font = `600 10px ${SANS}`; g.fillStyle = C.text; g.fillText(v.n, v.x, v.y - 24); }
    // counters
    g.font = `700 11px ${MONO}`; const ty = h - foot - 36; g.textAlign = 'left'; g.fillStyle = C.teal; g.fillText('PASS ' + E.pass, 12, ty - 14); g.fillStyle = C.gold; g.fillText('NEAR ' + E.near, 12, ty); g.textAlign = 'right'; g.fillStyle = C.red; g.fillText('REJECTED ' + E.rej, w - 12, ty);
    g.textAlign = 'center'; const b1 = `SCORE ${best} / MIN ${cfg.minScore}`, b2 = `BUDGET ${+used.toFixed(2)}/${cfg.budget} SOL`; const by = Math.min(cy + R * 1.5 + 8, ty - 14); g.fillStyle = '#050c10d0'; g.beginPath(); g.roundRect(cx - 78, by - 12, 156, 32, 7); g.fill(); g.fillStyle = C.teal; g.fillText(b1, cx, by + 1); g.fillStyle = '#aaa0ff'; g.fillText(b2, cx, by + 14);
    // focused token
    if (F) {
      const t = F.t, col = t.fails.length ? C.gold : C.teal, q = F.s + 7; g.strokeStyle = col; g.lineWidth = 1.6; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.beginPath(); g.moveTo(F.x + a * q, F.y + b * (q - 6)); g.lineTo(F.x + a * q, F.y + b * q); g.lineTo(F.x + a * (q - 6), F.y + b * q); g.stroke(); }
      const show = [...t.fails.slice(0, 2).map(i => [0, i]), ...[0, 5, 3, 4].filter(i => !t.fails.includes(i)).map(i => [1, i])].slice(0, 4);
      const bw = 186, bh = 112, right = F.x < w / 2 ? F.x - q - 8 - bw < 4 : F.x + q + 8 + bw < w - 4, bx = Math.max(4, Math.min(w - bw - 4, right ? F.x + q + 8 : F.x - q - 8 - bw)), bt = Math.max(70, Math.min(h - foot - bh - 62, F.y - bh / 2));
      g.globalAlpha = .96; g.fillStyle = '#070d12'; g.strokeStyle = col + '99'; g.beginPath(); g.roundRect(bx, bt, bw, bh, 8); g.fill(); g.stroke(); g.globalAlpha = 1; g.textAlign = 'left'; g.font = `700 11px ${MONO}`; g.fillStyle = C.text; g.fillText(`$${t.sym.slice(0, 11)}  score ${t.score}`, bx + 9, bt + 16); g.font = `500 10.5px ${MONO}`; g.fillStyle = C.mut; g.fillText(`MC ${Sim.usd(t.mc)}  liq ${Sim.usd(t.liq)}`, bx + 9, bt + 31);
      show.forEach(([ok, i], k) => { g.fillStyle = ok ? C.green : C.red; g.fillText(`${ok ? '✓' : '✗'} ${Sim.CHECKS[i][0]} ${Sim.shown(t, i)}`, bx + 9, bt + 47 + k * 14); });
      g.font = `700 10px ${MONO}`; g.fillStyle = col; g.fillText(t.fails.length ? ('FAILS ' + Sim.CHECKS[t.fails[0]][0]).toUpperCase() + (t.fails.length > 1 ? ` +${t.fails.length - 1}` : '') : t.score >= cfg.minScore ? 'ENTRY CANDIDATE' : 'PASSES, SCORE TOO LOW', bx + 9, bt + bh - 7);
    }
  }
  const beats = [];
  function pulse(cv, now, still) { // one blip per trade, sliding left
    const { g, w, h } = fit(cv), m = h / 2 + 2; g.strokeStyle = C.teal; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, m);
    const sp = w / 40000; while (beats.length && now - beats[0] > 41000) beats.shift();
    for (const b of beats) { const x = w - (now - b) * sp; for (const [dx, dy] of [[-7, 0], [-4, -4], [-1, 10], [2, -12], [5, 5], [8, 0]]) g.lineTo(x + dx, m - dy * .8); } g.lineTo(w, m); g.stroke(); if (!still) { g.fillStyle = C.teal; g.beginPath(); g.arc(w - 3, m, 2.4, 0, 7); g.fill(); }
  }
  const beat = () => { beats.push(performance.now()); };
  function tap(cv, e) { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let b = null, d = 26; for (const s of spots) { const k = Math.hypot(s[0] - x, s[1] - y); if (k < d) { d = k; b = s[2]; } } if (b != null && orbit.has(b)) { focus = b; forced = performance.now() + 9000; focusAt = performance.now(); } return b; }

  /* ---------- candles ---------- */
  const TF = { '1s': 1, '15s': 15, '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400 };
  function past(t, s) { // old tokens: a fixed, repeatable path through their known 1h / 6h / 24h levels
    const A = [[0, Math.log(t.start)], [3600, Math.log(t.p1)], [21600, Math.log(t.p6)], [86400, Math.log(t.p24)]]; let b, near;
    const i = A.findIndex(a => a[0] >= s); if (s <= 0) return t.start;
    if (i < 0) { b = A[3][1]; near = (s - 86400) / 86400; } else { const [a0, v0] = A[i - 1], [a1, v1] = A[i]; b = mix(v0, v1, (s - a0) / (a1 - a0)); near = Math.min(s - a0, a1 - s) / 3600; }
    let n = 0; for (let k = 0; k < 9; k++) n += Math.sin(s / (170 * 2.3 ** k) + hash(t.id * 9 + k) * 6.28) * .012 * 1.5 ** k; return Math.exp(b + n * Math.min(1, near));
  }
  function candles(t, tf) {
    const sec = TF[tf], ms = sec * 1000, out = []; let c = null;
    for (const x of t.cs) { const k = Math.floor(x.t / ms) * ms; if (!c || c.t !== k) { c = { t: k, o: x.o, h: x.h, l: x.l, c: x.c, v: 0 }; out.push(c); } if (x.h > c.h) c.h = x.h; if (x.l < c.l) c.l = x.l; c.c = x.c; c.v += x.v; }
    if (t.p24 && out.length && sec >= 60 && t.cs.length < 8900) {
      const t0 = t.cs[0].t, n = Math.min(160, Math.floor(t.age / sec)), pre = []; const k0 = out[0].t; out[0].o = past(t, (t0 - k0) / 1000);
      for (let i = n; i > 0; i--) { const a = (t0 - k0) / 1000 + i * sec, o = past(t, a), z = past(t, a - sec), w = Math.abs(o - z) * .4 + o * .0015 * Math.sqrt(sec / 60); pre.push({ t: k0 - i * ms, o, c: z, h: Math.max(o, z) + w * hash(a), l: Math.min(o, z) - w * hash(a + 1), v: t.v60 / 1500 * sec * (.5 + hash(a + 2)) }); }
      return pre.concat(out);
    }
    return out;
  }
  function join(past, now) { // real history, then what this page has seen since
    const l = past.map(c => ({ ...c })), e = l[l.length - 1]; for (const c of now) if (c.t === e.t) { e.h = Math.max(e.h, c.h); e.l = Math.min(e.l, c.l); e.c = c.c; } else if (c.t > e.t) l.push({ ...c, o: l[l.length - 1].c }); return l;
  }
  function chart(cv, t, o) { // o: { tf, price, ma, hover, fmt, entry }
    const { g, w, h } = fit(cv), all = o.past && o.past.length ? join(o.past, candles(t, o.tf)) : candles(t, o.tf); if (!all.length) return null; const pad = 66, cw = w - pad, vh = 58, ph = h - vh - 26;
    const bw = Math.max(5, Math.min(13, cw / 70)), n = Math.min(all.length, Math.floor(cw / bw)), cs = all.slice(-n), x0 = cw - n * bw - 4;
    let hi = Math.max(...cs.map(c => c.h)), lo = Math.min(...cs.map(c => c.l)); const d = (hi - lo) * .1 || hi * .05; hi += d; lo = Math.max(0, lo - d); const Y = v => 8 + (hi - v) / (hi - lo) * (ph - 8), X = i => x0 + (i + .5) * bw, k = o.unit;
    g.font = `500 10.5px ${MONO}`; g.textAlign = 'left'; for (let i = 0; i < 5; i++) { const v = lo + (hi - lo) * (i + .5) / 5, y = Y(v); g.strokeStyle = '#141e29'; g.beginPath(); g.moveTo(0, y); g.lineTo(cw, y); g.stroke(); g.fillStyle = C.mut; g.fillText(o.fmt(v * k), cw + 6, y + 3.5); }
    const vm = Math.max(...cs.map(c => c.v), 1), base = h - 20;
    cs.forEach((c, i) => { const up = c.c >= c.o, col = up ? C.green : C.red, x = X(i); g.fillStyle = col + '55'; g.fillRect(x - bw * .36, base - c.v / vm * (vh - 8), bw * .72, c.v / vm * (vh - 8)); g.strokeStyle = g.fillStyle = col; g.beginPath(); g.moveTo(x, Y(c.h)); g.lineTo(x, Y(c.l)); g.stroke(); const a = Y(Math.max(c.o, c.c)), b = Y(Math.min(c.o, c.c)); g.fillRect(x - bw * .36, a, bw * .72, Math.max(1.5, b - a)); });
    g.fillStyle = C.mut; g.textAlign = 'center'; const every = Math.ceil(86 / bw); cs.forEach((c, i) => { if (X(i) > 30 && X(i) < cw - 20 && (n - 1 - i) % every === Math.floor(every / 2)) { const D = new Date(c.t); g.fillText(TF[o.tf] >= 14400 ? D.toLocaleDateString([], { month: 'short', day: 'numeric' }) : D.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', ...(TF[o.tf] < 60 ? { second: '2-digit' } : {}), hour12: false }), X(i), h - 5); } });
    if (o.ma && all.length > 6) { g.strokeStyle = C.gold; g.lineWidth = 1.4; g.beginPath(); let on = false; const off = all.length - n; let sum = 0; all.forEach((c, i) => { sum += c.c; if (i >= 7) sum -= all[i - 7].c; if (i >= 6 && i >= off) { const y = Y(sum / 7); on ? g.lineTo(X(i - off), y) : g.moveTo(X(i - off), y); on = true; } }); g.stroke(); g.lineWidth = 1; }
    const line = (v, col, dash, txt) => { if (v < lo || v > hi) return; const y = Y(v); g.setLineDash(dash); g.strokeStyle = col; g.beginPath(); g.moveTo(0, y); g.lineTo(cw, y); g.stroke(); g.setLineDash([]); g.fillStyle = col; g.fillRect(cw, y - 9, pad, 18); g.fillStyle = '#04130f'; g.textAlign = 'left'; g.font = `700 10.5px ${MONO}`; g.fillText(txt, cw + 6, y + 4); };
    if (o.big) for (const b of o.big) { const i = cs.findIndex((c, i) => b.at >= c.t && b.at < c.t + TF[o.tf] * 1000); if (i < 0 || b.mc < lo || b.mc > hi) continue; g.globalAlpha = .45; g.fillStyle = b.buy ? C.green : C.red; g.beginPath(); g.arc(X(i), Y(b.mc), 4 + 7 * Math.sqrt(b.usd / o.big[0].usd), 0, 7); g.fill(); g.globalAlpha = 1; g.strokeStyle = b.buy ? C.green : C.red; g.stroke(); }
    if (o.entry) line(o.entry, C.gold, [6, 4], 'entry'); line(t.mc, C.teal, [2, 3], o.fmt(t.mc * k));
    let hit = cs[n - 1];
    if (o.hover && o.hover.x < cw) { const i = Math.max(0, Math.min(n - 1, Math.floor((o.hover.x - x0) / bw))); hit = cs[i]; g.strokeStyle = '#8fa2b577'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(X(i), 0); g.lineTo(X(i), base); if (o.hover.y < ph) { g.moveTo(0, o.hover.y); g.lineTo(cw, o.hover.y); } g.stroke(); g.setLineDash([]); if (o.hover.y < ph) { g.fillStyle = '#243243'; g.fillRect(cw, o.hover.y - 9, pad, 18); g.fillStyle = C.text; g.textAlign = 'left'; g.font = `600 10.5px ${MONO}`; g.fillText(o.fmt((hi - (o.hover.y - 8) / (ph - 8) * (hi - lo)) * k), cw + 6, o.hover.y + 4); } }
    return hit;
  }
  const short = v => v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1e4 ? (v / 1e3).toFixed(0) + 'k' : v >= 1e3 ? (v / 1e3).toFixed(1) + 'k' : v.toFixed(0);
  const wide = cv => Math.max(1, Math.min(12, Math.floor((cv.clientWidth - 66) / 96)));
  function flow(cv, F, o) { // sold on the left, bought on the right, for each price in each candle
    const { g, w, h } = fit(cv), pad = 66, cw = w - pad, n = F.bars.length, top = 24, foot = 40, lo = Math.floor(F.lo / F.step + 1e-9), hi = Math.floor(F.hi / F.step + 1e-9), rows = hi - lo + 1, rh = Math.min(26, (h - top - foot) / rows), y0 = top + (h - top - foot - rh * rows) / 2, bw = Math.min(150, cw / n), x0 = cw - bw * n, Y = mc => y0 + (hi + 1 - mc / F.step) * rh, max = Math.max(...F.bars.flatMap(b => b.levels.map(l => l.buy + l.sell)), 1), fs = Math.min(11, rh - 2);
    g.textAlign = 'left'; g.font = `500 10.5px ${MONO}`; const ev = Math.ceil(18 / rh); for (let i = lo; i <= hi; i++) if ((i - lo) % ev === 0) { const y = y0 + (hi - i + .5) * rh; g.strokeStyle = '#111a24'; g.beginPath(); g.moveTo(0, y + rh / 2); g.lineTo(cw, y + rh / 2); g.stroke(); g.fillStyle = C.mut; g.fillText(o.fmt((i + .5) * F.step * o.unit), cw + 6, y + 3.5); }
    F.bars.forEach((b, j) => {
      const x = x0 + j * bw, D = new Date(b.t); g.textAlign = 'center'; g.fillStyle = C.mut; g.font = `500 10.5px ${MONO}`; g.fillText(D.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false, ...(o.sec < 60 ? { second: '2-digit' } : {}) }), x + bw / 2, h - 7); if (!b.n) { g.fillText('no trades', x + bw / 2, h / 2); return; }
      g.fillText('$' + short(b.total), x + bw / 2, h - 23); g.fillStyle = b.delta >= 0 ? C.green : C.red; g.font = `700 11px ${MONO}`; g.fillText((b.delta >= 0 ? '+' : '-') + short(Math.abs(b.delta)), x + bw / 2, 15);
      g.strokeStyle = g.fillStyle = b.c >= b.o ? C.green : C.red; g.beginPath(); g.moveTo(x + 4, Y(b.h)); g.lineTo(x + 4, Y(b.l)); g.stroke(); const a = Y(Math.max(b.o, b.c)); g.fillRect(x + 2, a, 4, Math.max(2, Y(Math.min(b.o, b.c)) - a));
      const cx = x + 9, W = bw - 12, mid = cx + W / 2; for (const l of b.levels) { const y = y0 + (hi - l.i) * rh, v = l.buy + l.sell; if (!v) continue; g.globalAlpha = .1 + .45 * Math.sqrt(v / max); g.fillStyle = l.buy >= l.sell ? C.green : C.red; g.fillRect(cx, y + .5, W, rh - 1); g.globalAlpha = 1; if (l.i === b.poc) { g.strokeStyle = C.gold; g.strokeRect(cx + .5, y + 1, W - 1, rh - 2); }
        if (fs >= 7) { for (const [s, k, al, px, col] of [[l.sell, l.S, 'right', mid - 5, '#ffb3bd'], [l.buy, l.B, 'left', mid + 5, '#8dffc9']]) { g.textAlign = al; g.font = `${k ? 800 : 500} ${fs + (k ? .5 : 0)}px ${MONO}`; g.fillStyle = k ? col : s ? C.text : C.mut; g.fillText(short(s), px, y + rh / 2 + fs * .36); } } }
    });
    const yp = Y(o.mc); if (yp > top && yp < h - foot) { g.setLineDash([2, 3]); g.strokeStyle = C.teal; g.beginPath(); g.moveTo(0, yp); g.lineTo(cw, yp); g.stroke(); g.setLineDash([]); g.fillStyle = C.teal; g.fillRect(cw, yp - 9, pad, 18); g.fillStyle = '#04130f'; g.textAlign = 'left'; g.font = `700 10.5px ${MONO}`; g.fillText(o.fmt(o.mc * o.unit), cw + 6, yp + 4); }
  }
  function equity(cv, pts, hover, fmt) {
    const { g, w, h } = fit(cv); if (pts.length < 2) return; const v = pts.map(p => p[1]); let hi = Math.max(...v), lo = Math.min(...v); const d = (hi - lo) * .15 || hi * .02 || 1; hi += d; lo = Math.max(0, lo - d);
    const cw = w - 52, X = i => i / (pts.length - 1) * cw, Y = q => 10 + (hi - q) / (hi - lo) * (h - 34); g.font = `500 10.5px ${MONO}`; for (let i = 0; i < 4; i++) { const q = lo + (hi - lo) * (i + .5) / 4; g.strokeStyle = '#141e29'; g.beginPath(); g.moveTo(0, Y(q)); g.lineTo(cw, Y(q)); g.stroke(); g.fillStyle = C.mut; g.fillText(q.toFixed(hi < 20 ? 3 : 1), cw + 7, Y(q) + 4); }
    g.beginPath(); v.forEach((q, i) => i ? g.lineTo(X(i), Y(q)) : g.moveTo(0, Y(q))); g.strokeStyle = C.teal; g.lineWidth = 2; g.stroke(); g.lineTo(cw, h - 22); g.lineTo(0, h - 22); const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#27e8cf44'); f.addColorStop(1, '#27e8cf00'); g.fillStyle = f; g.fill(); g.lineWidth = 1;
    g.fillStyle = C.mut; const tm = i => new Date(pts[i][0]).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }); g.textAlign = 'left'; g.fillText(tm(0), 0, h - 5); g.textAlign = 'right'; g.fillText(tm(pts.length - 1), cw, h - 5); g.textAlign = 'left';
    if (hover && hover.x < cw) { const i = Math.round(hover.x / cw * (pts.length - 1)), x = X(i); g.strokeStyle = '#8fa2b577'; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h - 22); g.stroke(); g.fillStyle = C.teal; g.beginPath(); g.arc(x, Y(v[i]), 4, 0, 7); g.fill(); g.fillStyle = C.text; g.textAlign = x > cw / 2 ? 'right' : 'left'; g.fillText(`${fmt(v[i])} SOL at ${tm(i)}`, x + (x > cw / 2 ? -9 : 9), 14); g.textAlign = 'left'; }
  }
  root.Draw = { reset() { orbit.clear(); faces.clear(); beats.length = 0; focus = null; shown = 0; }, vision, pulse, beat, tap, pickOrbit, chart, flow, wide, equity, venueUrl, TF, hash };
})(window);
