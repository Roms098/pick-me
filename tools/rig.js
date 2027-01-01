// Bakes every character from a jointed skeleton into www/js/sprites.js, using Codixel (MIT) for colour and pixels.
// Each pose sets joints (hip, chest, head, hands, feet); knees and elbows are solved with P.ik, so planted feet stay planted.
const P = require('./vendor/codixel.js'), fs = require('fs'), path = require('path');
const ramp = (hue, sat, lo, hi, shift) => P.hueRamp(5, { hue, sat, light: [lo, hi], shift: shift === undefined ? 26 : shift });
const BLOOD = ramp(354, 0.8, 0.13, 0.42, 12), INK = P.col([9, 8, 12]), BONE = P.col([205, 192, 160]), c = (r, g, b) => P.col([r, g, b]);
const WHO = {
  player:  { skin: ramp(22, 0.42, 0.26, 0.72), top: ramp(30, 0.62, 0.17, 0.52), leg: ramp(222, 0.2, 0.13, 0.36), hair: ramp(20, 0.35, 0.09, 0.28), shoe: ramp(30, 0.2, 0.07, 0.24), pack: ramp(36, 0.4, 0.15, 0.4) },
  patient: { z: 1, skin: ramp(82, 0.2, 0.19, 0.6), top: ramp(165, 0.1, 0.3, 0.74), leg: ramp(85, 0.17, 0.18, 0.52), hair: ramp(50, 0.15, 0.09, 0.28), shoe: ramp(85, 0.17, 0.17, 0.46), gown: 1, limp: 1 },
  nurse:   { z: 1, skin: ramp(110, 0.14, 0.2, 0.6), top: ramp(176, 0.28, 0.17, 0.5), leg: ramp(178, 0.25, 0.13, 0.4), hair: ramp(16, 0.45, 0.11, 0.34), shoe: ramp(200, 0.08, 0.14, 0.5), cap: 1 },
  doctor:  { z: 1, skin: ramp(64, 0.22, 0.2, 0.6), top: ramp(48, 0.14, 0.34, 0.82), leg: ramp(240, 0.12, 0.11, 0.32), hair: ramp(50, 0.06, 0.22, 0.56), shoe: ramp(20, 0.2, 0.06, 0.2), gown: 1, tie: 1, limp: 1 },
  runner:  { z: 1, skin: ramp(8, 0.26, 0.24, 0.66), top: ramp(2, 0.5, 0.13, 0.4), leg: ramp(215, 0.18, 0.1, 0.3), hair: ramp(10, 0.2, 0.07, 0.2), shoe: ramp(8, 0.3, 0.16, 0.46), fast: 1, bare: 1 },
  listener:{ z: 1, skin: ramp(30, 0.18, 0.27, 0.74), top: ramp(268, 0.14, 0.15, 0.42), leg: ramp(262, 0.12, 0.11, 0.3), hair: ramp(30, 0.18, 0.27, 0.74), shoe: ramp(260, 0.1, 0.1, 0.28), blind: 1 },
  butcher: { z: 1, big: 1, skin: ramp(24, 0.2, 0.18, 0.58), top: ramp(24, 0.2, 0.18, 0.58), leg: ramp(256, 0.12, 0.09, 0.27), hair: ramp(24, 0.2, 0.18, 0.58), shoe: ramp(250, 0.08, 0.05, 0.2), apron: ramp(42, 0.22, 0.24, 0.72) },
};
const TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t, wave = a => Math.sin(a * TAU);

// One limb or body part: a tapered capsule lit from the top left in flat bands.
function cap(b, x0, y0, x1, y1, r0, r1, cols, dim) {
  const R = Math.max(r0, r1) + 1, dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1e-6;
  for (let y = Math.floor(Math.min(y0, y1) - R); y <= Math.max(y0, y1) + R; y++) for (let x = Math.floor(Math.min(x0, x1) - R); x <= Math.max(x0, x1) + R; x++) {
    const t = P.clamp(((x - x0) * dx + (y - y0) * dy) / l2), ex = x - x0 - dx * t, ey = y - y0 - dy * t, r = r0 + (r1 - r0) * t;
    if (ex * ex + ey * ey > r * r) continue;
    b.pset(x, y, cols[P.band(0.56 - (ex * 0.5 + ey * 0.42) / Math.max(1.2, r) - (dim || 0), cols.length, x, y, 0.12)]);
  }
}

/* ---- poses: everything is relative to the ground point between the feet; up is negative ---- */
const base = z => ({ hip: [0, -14.3], ch: [0, -23.3], hd: [0, -29.3], roll: [0, 0], ft: [[-3, 0], [3, 0]], hnd: [[-6, -13], [6, -13]], lean: 0, item: 0 });
function pose(w, view, anim, i, n) {
  const k = WHO[w], t = i / n, side = view === 2, p = base(), s = side ? 1 : 0;
  const hunch = k.z && !k.big ? (k.fast ? 4 : 2.2) : 0;
  const reach = (up, out) => { // zombie arms, held out in front of the chest
    const o = out === undefined ? 1 : out;
    if (side) return [[p.ch[0] + 9 * o, p.ch[1] + 3 - up], [p.ch[0] + 10 * o, p.ch[1] + 1 - up]];
    return view === 0 ? [[-5.5, p.ch[1] + 8 * o - up], [5.5, p.ch[1] + 8 * o - up]] : [[-6, p.ch[1] + 1 - up], [6, p.ch[1] + 1 - up]];
  };
  const body = (bob, lean) => { p.hip[1] += bob; p.ch = [p.hip[0] + (side ? lean : 0), p.hip[1] - 9 + (side ? 0 : lean * 0.25)]; p.hd = [p.ch[0] + (side ? lean * 0.5 : 0), p.ch[1] - 6.4 + (k.z ? 0.8 : 0) + (side ? 0 : lean * 0.25)]; };
  if (side) p.ft = [[-1.5, 0], [1.5, 0]];
  const stride = (S, lift, bounce, lean, swing) => {
    // Each foot is on the ground for 60% of the cycle and slides back at one speed while planted.
    for (const f of [0, 1]) {
      const a = (t + f * 0.5) % 1, limp = k.limp && f ? 0.55 : 1;
      let x, h; if (a < 0.6) { x = lerp(S, -S, a / 0.6); h = 0; p.roll[f] = a < 0.08 ? -0.45 : a > 0.45 ? (a - 0.45) * 4.5 : 0; } else { const q = (a - 0.6) / 0.4; x = lerp(-S, S, P.ease ? q * q * (3 - 2 * q) : q); h = Math.sin(q * Math.PI) * lift * limp; p.roll[f] = lerp(0.8, -0.5, q) * limp; }
      if (side) p.ft[f] = [x * limp, -h]; else p.ft[f] = [(f ? 3 : -3), x * 0.32 - h];
    }
    body(Math.abs(wave(t)) * -bounce + bounce * 0.5, lean);
    if (!side) { p.hip[0] = -wave(t) * 0.8; p.ch[0] = -wave(t) * (k.limp ? 1.5 : 0.4); p.hd[0] = p.ch[0] * 1.2; }
    if (k.z) { const o = wave(t) * 1.3; p.hnd = reach(0); p.hnd[0][1] += o; p.hnd[1][1] -= o; if (!side) { p.hnd[0][0] += p.ch[0]; p.hnd[1][0] += p.ch[0]; } }
    else { const sw = Math.cos((t - 0.04) * TAU) * swing; p.hnd = side ? [[p.ch[0] - sw, p.ch[1] + 9.6 - Math.abs(sw) * 0.35 - (anim === 'run' ? 3 : 0)], [p.ch[0] + sw + (anim === 'run' ? 2 : 0), p.ch[1] + 9.6 - Math.abs(sw) * 0.35 - (anim === 'run' ? 3 : 0)]] : [[-6, p.ch[1] + 9.6 - sw * 0.3 - (anim === 'run' ? 2.5 : 0)], [6, p.ch[1] + 9.6 + sw * 0.3 - (anim === 'run' ? 2.5 : 0)]]; }
  };
  if (anim === 'idle') { const b = wave(t) * 0.5; body(0.2 + b * 0.5, hunch); p.ch[1] += b * 0.5; p.hd[1] += b; p.hnd = k.z ? (side ? [[p.ch[0] + 3, p.ch[1] + 9], [p.ch[0] + 5, p.ch[1] + 8 + b]] : [[-6, p.ch[1] + 10 + b], [6, p.ch[1] + 9.4 - b]]) : side ? [[p.ch[0] - 1, p.ch[1] + 9], [p.ch[0] + 2, p.ch[1] + 8.5]] : [[-6, p.ch[1] + 9.8], [6, p.ch[1] + 9.8]]; }
  else if (anim === 'walk') stride(k.fast ? 7 : 5, k.fast ? 4 : 3, k.fast ? 1.4 : 1, hunch + (k.z ? 0 : 0.6), 4);
  else if (anim === 'run') stride(8, 5.5, 2, 3.2, 7);
  else if (anim === 'sneak') { stride(4.5, 2.2, 0.4, 5, 1.5); const d = 4.5; p.hip[1] += d; p.ch[1] += d + 1; p.hd[1] += d + 1.5; p.hnd.forEach(h => { h[1] += d - 1; if (side) h[0] += 3; }); }
  else if (anim === 'swing') { // wind up, strike, follow through, recover
    const a = [-2.3, 0.1, 1.1, 0.5][i], ln = [-1.5, 3, 3.4, 1.5][i]; body([0, 1, 1, 0.3][i], ln); p.ft = side ? [[-4, 0], [4, 0]] : [[-3.6, 0], [3.6, 1]];
    if (side) { p.hnd = [[p.ch[0] + 2 - ln * 0.4, p.ch[1] + 7], [p.ch[0] + Math.cos(a) * 9, p.ch[1] + 1 + Math.sin(a) * 9]]; p.item = a; }
    else { const g = view === 0 ? 1 : -1, q = [[9, -7], [5, 6 * g], [-4, 8 * g], [0, 8 * g]][i]; p.hnd = [[-6, p.ch[1] + 7], [q[0], p.ch[1] + 2 + q[1]]]; p.item = Math.atan2(q[1] + (i ? g * 3 : 0), i > 1 ? -5 : q[0] * 0.6); }
  }
  else if (anim === 'shoot') { const kick = i === 0 ? 1.4 : 0; body(0.5, side ? -kick * 0.6 : 0); p.ft = side ? [[-3.5, 0], [3.5, 0]] : p.ft; p.hnd = side ? [[p.ch[0] + 8 - kick, p.ch[1] + 2], [p.ch[0] + 9.5 - kick, p.ch[1] + 1 - kick]] : view === 0 ? [[-1.5, p.ch[1] + 6 - kick], [1.5, p.ch[1] + 6 - kick]] : [[-1.5, p.ch[1] - 1], [1.5, p.ch[1] - 1]]; p.gun = kick ? 2 : 1; }
  else if (anim === 'use') { const o = wave(t) * 1.6; body(1.4, 2.5); p.hnd = side ? [[p.ch[0] + 7 + o, p.ch[1] + 4], [p.ch[0] + 7 - o, p.ch[1] + 5]] : [[-3 + o, p.ch[1] + (view ? 1 : 7)], [3 + o, p.ch[1] + (view ? 1 : 7) - o * 0.5]]; }
  else if (anim === 'bite') { // arms go up, then the whole body throws itself forward
    const up = [3, 9, 11, -3, 0][i], out = [1, 0.6, 0.5, 1.25, 1][i], ln = hunch + [0, -2.5, -3.2, 4.5, 2][i]; body([0, -0.6, -1, 1.6, 0.6][i], ln); p.ft = side ? [[-4, 0], [i > 2 ? 5 : 2, 0]] : [[-3.5, 0], [3.5, i > 2 ? 1.5 : 0]]; p.hnd = reach(up, out); if (view === 0 && i === 3) p.hnd.forEach(h => { h[0] *= 0.6; h[1] += 3; }); p.jaw = i > 0 && i < 4 ? 1 : 0;
  }
  else if (anim === 'hurt') { const q = [1, 0.5][i]; body(0.6 * q, -4 * q + hunch * (1 - q)); p.hd[0] -= side ? 1.5 * q : 1.5 * q; if (!side) p.ch[0] = -1.5 * q; p.hnd = side ? [[p.ch[0] + 4, p.ch[1] - 2 * q + 2], [p.ch[0] - 5, p.ch[1] + 3]] : [[-9 * q - 1, p.ch[1] + 2], [8 * q + 1, p.ch[1] + 5]]; p.ft = side ? [[-4, 0], [3, -1.5 * q]] : p.ft; p.jaw = 1; }
  else if (anim === 'die') { // knees give way, then it goes over backwards and lies still
    const q = [0.12, 0.34, 0.62, 0.86, 1, 1][i], fall = P.clamp((q - 0.3) / 0.7), a = -Math.PI / 2 - fall * 1.5, hy = lerp(-12, -2.2, Math.min(1, q * 1.25)), hx = -q * 2;
    p.hip = [hx, hy]; p.ch = [hx + Math.cos(a) * 9, hy + Math.sin(a) * 9]; p.hd = [p.ch[0] + Math.cos(a - 0.12) * 6.4, p.ch[1] + Math.sin(a - 0.12) * 6.4 + (i === 5 ? 0.4 : 0)];
    p.ft = [[lerp(-2, 9, fall), 0], [lerp(3, 11, fall), fall * 1.5]]; p.hnd = [[p.ch[0] + lerp(6, -1, fall), p.ch[1] + lerp(4, 4.5, fall)], [p.ch[0] + lerp(4, 7, fall), p.ch[1] + lerp(-5, 3, fall)]]; p.down = fall; p.jaw = 1;
  }
  if (k.z && !side && anim === 'walk') p.hd[0] += k.limp ? 1 : 0.4;
  return p;
}

/* ---- drawing the skeleton ---- */
function render(w, view, anim, i, n) {
  const k = WHO[w], side = view === 2 || anim === 'die', S = k.big ? 1.5 : 1, W = k.big ? 72 : 48, b = new P.Buf(W, W); b.ox = -W / 2; b.oy = -Math.round(W * 0.84);
  const p = pose(w, view, anim, i, n), q = ([x, y]) => [x * S, y * S], hip = q(p.hip), ch = q(p.ch), hd = q(p.hd), ft = p.ft.map(q), hnd = p.hnd.map(q), g = k.big ? 1.35 : 1;
  const px = (x, y, col) => b.pset(Math.round(x), Math.round(y), col);
  const leg = (f, dim) => { const hx = hip[0] + (side ? (f ? 0.6 : -0.6) : (f ? 2.6 : -2.6)) * S, L = 6.9 * S, kn = side ? P.ik(hx, hip[1], ft[f][0], ft[f][1] - 1.5, L, L, 1) : [(hx + ft[f][0]) / 2 + (f ? 0.5 : -0.5), (hip[1] + ft[f][1]) / 2 - 0.5];
    cap(b, hx, hip[1], kn[0], kn[1], 2.3 * g, 2 * g, k.leg, dim); cap(b, kn[0], kn[1], ft[f][0], ft[f][1] - 1.5, 1.9 * g, 1.5 * g, k.bare ? k.skin : k.leg, dim); const ro = side && !p.down ? p.roll[f] : 0; cap(b, ft[f][0] - 0.8 * S, ft[f][1] - 0.6 - Math.max(0, ro) * 1.6, ft[f][0] + (side ? 2.4 : 0), ft[f][1] - 0.5 + Math.min(0, ro) * 2.2, 1.4 * g, 1.3 * g, k.shoe, dim); };
  const arm = (f, dim) => { const g = k.big ? 1.9 : 1; const sx = ch[0] + (side ? 0 : (f ? 4.9 : -4.9)) * (k.big ? 1.85 : 1), sy = ch[1] + 1.2, L = 5.1 * S, el = side ? P.ik(sx, sy, hnd[f][0], hnd[f][1], L, L, -1) : [(sx + hnd[f][0]) / 2 + (f ? 1 : -1) * (hnd[f][1] < sy ? 2.6 : 0.9) * S, (sy + hnd[f][1]) / 2]; // elbows point outward
    cap(b, sx, sy, el[0], el[1], 2 * g, 1.7 * g, k.gown || !k.z || k.cap || k.blind ? k.top : k.skin, dim); cap(b, el[0], el[1], hnd[f][0], hnd[f][1], 1.6 * g, 1.3 * g, k.z ? k.skin : k.top, dim); cap(b, hnd[f][0], hnd[f][1], hnd[f][0], hnd[f][1], 1.5 * g, 1.5 * g, k.skin, (dim || 0) - 0.05);
    if (k.z && !dim) { px(hnd[f][0] + (side ? 2 : -1), hnd[f][1] + (side ? 0 : 2), BLOOD[3]); px(hnd[f][0] + (side ? 1 : 1), hnd[f][1] + 2, BLOOD[2]); } };
  const held = f => { const h = hnd[f];
    if (w === 'player' && p.gun) { const d = side ? [1, 0] : view === 0 ? [0, 1] : [0, -1]; for (let j = 0; j < 6; j++) { px(h[0] + d[0] * j, h[1] - 1 + d[1] * j, c(122, 132, 138)); px(h[0] + d[0] * j + d[1], h[1] + d[1] * j, c(58, 64, 70)); } if (p.gun > 1) for (let j = 6; j < 11; j++) for (let u = -1; u < 2; u++) if (Math.abs(u) < (11 - j) / 2) px(h[0] + d[0] * j + d[1] * u, h[1] - 1 + d[1] * j + d[0] * u, j < 9 ? c(255, 244, 200) : c(244, 176, 64)); return; }
    if (w === 'player' || k.big) { const a = p.item || (anim === 'run' ? -0.9 : anim === 'bite' ? [-1.2, -2, -2.2, 0.5, 0.6][i] : side ? 0.9 : 1.35), L = k.big ? 13 : 11, st = k.big ? c(168, 176, 180) : c(146, 154, 160);
      for (let j = -2; j < L; j += 0.5) for (let u = 0; u < (k.big && j > 4 ? 7 : 2); u += k.big ? 0.5 : 1) px(h[0] + Math.cos(a) * j - Math.sin(a) * u, h[1] + Math.sin(a) * j + Math.cos(a) * u, j < 2 ? c(92, 66, 42) : j > L - 4 ? BLOOD[u ? 3 : 4] : u ? st : c(208, 214, 214)); } };
  const torso = () => { const wd = (side ? (k.big ? 4.6 : 3.1) : (k.big ? 5.6 : 4.4)) * g;
    cap(b, ch[0], ch[1] + 1.5, hip[0], hip[1] - 0.5, wd, wd * 0.86, k.top);
    if (!side) cap(b, ch[0] - 3.2 * g, ch[1] + 0.8, ch[0] + 3.2 * g, ch[1] + 0.8, 2.3 * g, 2.3 * g, k.top);
    if (k.gown) cap(b, hip[0], hip[1] - 1, hip[0] + (side ? -0.5 : 0), hip[1] + 4.5, wd * 0.9, wd * 0.98, k.top, 0.1);
    const mid = f => [lerp(ch[0], hip[0], f), lerp(ch[1], hip[1], f)];
    if (!k.z) { // jacket, collar, straps and pack
      if (side && !p.down) cap(b, ch[0] - 4.2, ch[1] + 1.5, ch[0] - 4, ch[1] + 7, 2.1, 2.3, k.pack); else if (view === 1) { cap(b, ch[0], ch[1] + 2, ch[0], ch[1] + 7, 3.6, 3.6, k.pack); for (let x = -2; x < 3; x++) px(ch[0] + x, ch[1] + 4, k.pack[0]); px(ch[0], ch[1] + 5, k.pack[4]); } else { for (let y = 0; y < 8; y++) { px(ch[0] - 3, ch[1] + y, k.pack[1]); px(ch[0] + 3, ch[1] + y, k.pack[0]); } for (let y = 1; y < 10; y++) px(ch[0], ch[1] + y, k.top[0]); px(ch[0] - 1, ch[1] - 1, k.top[4]); px(ch[0] + 1, ch[1] - 1, k.top[3]); }
      for (let x = -4; x < 5; x++) if (b.get(hip[0] + x, hip[1])) px(hip[0] + x, hip[1], k.pack[0]);
    } else {
      const r = P.rng(w.length * 97 + view * 7); // the wounds stay put from frame to frame
      if (k.apron && view !== 1) { const m = mid(0.5); cap(b, m[0] + (side ? 2.5 : 0), ch[1] + 5, hip[0] + (side ? 2.5 : 0), hip[1] + 7, side ? 5 : 6.4, side ? 5.6 : 7.4, k.apron); }
      for (let j = 0; j < (k.big ? 15 : 7); j++) { const m = mid(r() * 1.15), x = m[0] + (r() - 0.5) * wd * 1.7, y = m[1]; if (b.get(x, y)) { px(x, y, BLOOD[1 + Math.floor(r() * 3)]); if (b.get(x + 1, y)) px(x + 1, y, BLOOD[2]); if (r() < 0.5 && b.get(x, y + 1)) px(x, y + 1, BLOOD[1]); } }
      if (view === 0 && !p.down && !k.apron && !k.blind) { const m = mid(0.35); for (let y = 0; y < 5; y++) for (let x = 0; x < 4; x++) px(m[0] - 4 + x, m[1] + y, y % 2 ? BONE : BLOOD[0]); }
      if (k.tie && view === 0) for (let y = 1; y < 7; y++) px(ch[0] + 1, ch[1] + y, BLOOD[y < 5 ? 3 : 2]);
    } };
  const head = () => { const r = 3.75 * (k.big ? 1.45 : 1), x = hd[0], y = hd[1], lying = p.down > 0.6;
    cap(b, ch[0], ch[1], x, y + 2, 1.7 * g, 1.7 * g, k.skin, 0.2); cap(b, x, y - 0.4, x + (side && !lying ? 0.4 : 0), y + 0.8, r, r * 0.9, k.skin);
    if (k.big) { // sewn leather mask
      const m = [c(74, 60, 50), c(118, 98, 78), c(160, 138, 108), c(196, 174, 138)];
      if (view === 1 && !lying) { for (let j = -5; j < 6; j++) px(x + j, y + 1, m[0]); for (let j = -3; j < 5; j++) px(x, y + j, m[0]); }
      else { cap(b, x + (side ? 2 : 0), y + 1, x + (side ? 2 : 0), y + 2.5, 4.6, 4, m); const e = side ? [3] : [-3, 2]; for (const q of e) { for (let u = 0; u < 3; u++) for (let v = 0; v < 2; v++) px(x + q + u, y + v, INK); px(x + q + 1, y, c(255, 96, 40)); } for (let j = -3; j < 4; j++) { px(x + j + (side ? 2 : 0), y + 5, INK); if (j & 1) { px(x + j + (side ? 2 : 0), y + 4, INK); px(x + j + (side ? 2 : 0), y + 6, INK); } } }
      return; }
    if (k.blind) { // bandaged eyes, swollen ears
      for (let j = -5; j < 6; j++) for (let v = -1; v < 2; v++) if (b.get(x + j, y + v)) px(x + j, y + v, v < 1 ? c(222, 212, 188) : c(160, 146, 120));
      if (view !== 1) { px(x + (side ? 3 : -2), y, BLOOD[2]); px(x + (side ? 3 : -2), y + 1, BLOOD[3]); px(x + (side ? 4 : 2), y, BLOOD[3]); px(x + (side ? 3 : 2), y + 2, BLOOD[2]); }
      if (side) cap(b, x - 1, y - 2, x - 1, y + 2, 1.5, 1.2, k.skin, 0.2); else { cap(b, x - 4.6, y - 2.4, x - 4.4, y + 1.6, 1.5, 1, k.skin); cap(b, x + 4.6, y - 2.4, x + 4.4, y + 1.6, 1.5, 1, k.skin, 0.2); }
    } else { // hair
      const back = view === 1 && !lying; for (let v = -5; v < (back ? 4 : 1); v++) for (let j = -5; j < 6; j++) { if (!b.get(x + j, y + v)) continue; const front = side ? j > 1 - v * 0.2 && v > -3 : v > -2 && Math.abs(j) < 4; if (back || v < -2 || (!front && v < (side ? 3 : 1))) px(x + j, y + v, k.hair[P.clamp(Math.round(2.2 - j * 0.35 - v * 0.3), 0, 4)]); }
      if (side && !lying) for (let v = 0; v < 3; v++) px(x - 3, y + v, k.hair[1]);
      if (k.cap) for (let j = -2; j < 3; j++) { px(x + j, y - 5, c(226, 226, 212)); px(x + j, y - 4, j === 0 ? BLOOD[3] : c(184, 186, 176)); }
    }
    if (view === 1 && !lying) return;
    const ex = side ? [2] : [-2, 2];
    if (!k.blind) for (const e of ex) { if (k.z) { px(x + e, y, INK); px(x + e, y + 1, INK); px(x + e + (side ? 1 : e > 0 ? -1 : 1), y, INK); px(x + e, y, p.down >= 1 ? INK : c(238, 212, 96)); } else { px(x + e, y, INK); px(x + e, y + 1, INK); } }
    if (k.z) { const m = side ? 3 : 0; for (let v = 0; v < (p.jaw ? 3 : 1); v++) for (let j = -1; j < 2; j++) px(x + m + j, y + 3 + v, v === 1 ? BLOOD[0] : INK); px(x + m - 1, y + 3, BONE); px(x + m + 1, y + 3, BONE); px(x + m, y + 4 + (p.jaw ? 2 : 0), BLOOD[3]); }
    else px(x + (side ? 3 : 0), y + 3, k.skin[1]);
  };
  if (side) { arm(0, 0.26); leg(0, 0.22); leg(1); torso(); head(); if (w === 'player' || k.big) { if (!p.down) held(1); } arm(1); }
  else if (view === 0) { leg(0); leg(1, 0.1); torso(); head(); arm(0); arm(1, 0.1); if (!p.down) held(1); }
  else { leg(0); leg(1, 0.1); if (k.z || p.gun || anim === 'use') { arm(0); arm(1, 0.1); held(1); torso(); head(); } else { torso(); arm(0); arm(1, 0.1); held(1); head(); } }
  return P.selout(P.rimLight(b, k.top), k.top[0], INK);
}

const HUMAN = [['idle', 4], ['walk', 8], ['run', 8], ['sneak', 8], ['swing', 4], ['shoot', 2], ['use', 4], ['hurt', 2], ['die', 6]], DEAD = [['idle', 4], ['walk', 8], ['bite', 5], ['hurt', 2], ['die', 6]];
const meta = {}, sheets = {}, show = process.argv[2];
for (const w in WHO) {
  const list = w === 'player' ? HUMAN : DEAD, fr = []; meta[w] = { a: {} };
  for (const [a, n] of list) { meta[w].a[a] = { n, at: fr.length }; for (const v of a === 'die' ? [2] : [0, 1, 2]) for (let i = 0; i < n; i++) fr.push(render(w, v, a, i, n)); }
  const s = P.pack(fr, { cols: 16 }); meta[w].w = s.frame.w; meta[w].h = s.frame.h; meta[w].foot = Math.round((WHO[w].big ? 72 : 48) * 0.84) + 1; sheets[w] = 'data:image/png;base64,' + Buffer.from(P.png(s)).toString('base64');
  if (show) P.save(s, path.join(show, 'rig-' + w + '.png'));
}
if (show) {
  const pick = (w, a, v, n) => Array.from({ length: n }, (_, i) => ({ buf: render(w, v, a, i, n), label: w + ' ' + a + ' ' + i }));
  P.save(P.sheet([...pick('player', 'walk', 2, 8), ...pick('player', 'run', 0, 8), ...pick('player', 'swing', 2, 4), ...pick('player', 'run', 2, 8).slice(0, 2), ...pick('player', 'idle', 0, 4).slice(0, 1), ...pick('player', 'idle', 2, 4).slice(0, 1), ...pick('doctor', 'walk', 2, 8), ...pick('runner', 'walk', 0, 8), ...pick('patient', 'bite', 2, 5), ...pick('nurse', 'idle', 0, 4).slice(0, 2), { buf: render('listener', 0, 'idle', 0, 4), label: 'listener' }, ...pick('nurse', 'die', 2, 6), ...pick('listener', 'walk', 1, 8).slice(0, 2)], { cols: 8, scale: 4 }), path.join(show, 'rig.png'));
  P.save(P.sheet([...pick('butcher', 'walk', 0, 8).slice(0, 2), ...pick('butcher', 'walk', 2, 8).slice(0, 2), ...pick('butcher', 'bite', 0, 5), ...pick('butcher', 'bite', 2, 5), ...pick('butcher', 'die', 2, 6)], { cols: 5, scale: 4 }), path.join(show, 'rig-big.png'));
}
fs.writeFileSync(path.join(__dirname, '../www/js/sprites.js'), '// Generated by tools/rig.js. Do not edit.\nwindow.Sprites = ' + JSON.stringify({ meta, sheets }) + ';\n');
