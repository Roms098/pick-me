// Bakes outdoor scenery with Codixel (MIT) and adds it to www/js/sprites.js. Run after tools/rig.js.
const P = require('./vendor/codixel.js'), fs = require('fs'), path = require('path');
const ramp = (n, hue, sat, lo, hi, shift) => P.hueRamp(n, { hue, sat, light: [lo, hi], shift: shift === undefined ? 24 : shift });
const INK = P.col([10, 10, 14]), c = (r, g, b) => P.col([r, g, b]), out = {};
const fit = (b, w, h) => { const t = P.trim(b, 0), o = new P.Buf(w, h), dx = Math.floor((w - t.w) / 2), dy = h - t.h; for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h) o.px[Y * w + X] = t.px[y * t.w + x]; } return o; };
const edge = (b, r) => P.selout(b, r[0], INK);

out.tree = [[88, 0.42, 1], [64, 0.5, 2], [34, 0.62, 3], [96, 0.38, 4]].map(([hue, sat, seed]) => {
  const cols = ramp(7, hue, sat, 0.1, 0.5), b = new P.Buf(110, 120); b.ox = -55; b.oy = -112;
  P.branchTree(b, { x: 0, base: 0, trunk: 26, width: 6, depth: 4, spread: 0.6, up: 0.18, clumpR: [6, 9], tipClumps: seed === 3 ? 2 : 3, cols, bark: ramp(5, 26, 0.3, 0.08, 0.34), seed: seed * 7 });
  return fit(edge(b, cols), 92, 104);
});
out.bush = [[92, 0.4, 5], [58, 0.45, 6], [100, 0.34, 8]].map(([hue, sat, seed]) => {
  const cols = ramp(6, hue, sat, 0.1, 0.48), b = new P.Buf(40, 36); b.ox = -20; b.oy = -32; const r = P.rng(seed);
  for (let i = 0; i < 9; i++) { const x = (r() - 0.5) * 18, y = -5 - r() * 13, R = 5 + r() * 3; for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) if (u * u + v * v < R * R * (0.75 + P.noise((x + u) * 0.7, (y + v) * 0.7, seed) * 0.5) && y + v < 0) b.pset(x + u, y + v, cols[P.band(0.48 - (u * 0.5 + v * 0.75) / R * 0.5 + (P.noise((x + u) * 0.5, (y + v) * 0.5, seed + 9) - 0.5) * 0.5 + (y + 9) * -0.014, 6, x + u, y + v, 0.3)]); }
  return fit(edge(b, cols), 34, 32);
});
// Tall grass: 3 sway frames side by side per variant.
out.grass = [0, 1, 2, 3].map(v => {
  const cols = ramp(6, v % 2 ? 54 : 68, 0.42, 0.14, 0.58), b = new P.Buf(32 * 3, 30);
  for (let f = 0; f < 3; f++) { const r = P.rng(v * 31 + 7); for (let i = 0; i < 24; i++) { const x = 3 + r() * 26, y0 = 29 - r() * 9, h = 9 + r() * 11, l = (r() - 0.5) * 6 + (f - 1) * 1.8, k = Math.floor(r() * 2); for (let t = 0; t <= h; t++) { const q = t / h, X = Math.round(x + l * q * q), Y = Math.round(y0 - t); if (X >= 0 && X < 32 && Y >= 0) { b.pset(f * 32 + X, Y, cols[Math.min(5, Math.floor(q * 4.2) + k)]); if (t > h - 3 && r.seed !== 0 && i % 5 === 0) b.pset(f * 32 + X, Y, c(190, 160, 92)); } } } }
  return b;
});
function car(R, rust, seed, good) {
  const b = new P.Buf(74, 58), r = P.rng(seed), glass = ramp(4, 200, 0.25, 0.1, 0.42), poly = (pts, col) => b.poly(pts, col);
  const face = (x0, y0, x1, y1, lo, hi) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) b.pset(x, y, R[P.band(hi - (hi - lo) * (y - y0) / (y1 - y0) + (P.noise(x * 0.14, y * 0.3, seed) - 0.5) * 0.14, R.length, x, y, 0.25)]); };
  for (const x of [15, 57]) { b.blob(x, 48, 7.2, [17, 17, 20]); b.blob(x, 48, 3, [96, 100, 102]); b.pset(x - 1, 47, [170, 172, 170]); }
  face(3, 31, 71, 47, 0.12, 0.55); face(5, 22, 69, 31, 0.62, 0.92);                         // side, then bonnet and boot seen from above
  for (let x = 3; x < 71; x++) { b.pset(x, 31, R[4]); b.pset(x, 46, R[0]); }
  for (const x of [15, 57]) for (let y = -9; y < 1; y++) for (let u = -9; u < 10; u++) { const d = u * u + y * y; if (d < 82 && d > 52) b.pset(x + u, 48 + y, R[0]); }
  for (let y = 0; y < 13; y++) for (let x = 20 - (y >> 2) - 1; x < 52 + (y >> 2) + 1; x++) b.pset(x, 18 + y, glass[y < 3 ? 1 : (x + y * 2) % 19 < 4 ? 3 : 0]); // windows
  for (const x of [19, 35, 36, 53]) for (let y = 18; y < 31; y++) b.pset(x + (x < 30 ? -(y - 18 >> 2) : x > 50 ? (y - 18 >> 2) - 1 : 0), y, R[2]);
  face(20, 8, 52, 18, 0.72, 1); for (let x = 20; x < 52; x++) b.pset(x, 17, R[2]);
  for (let y = 32; y < 45; y++) { b.pset(36, y, R[0]); } b.rect(39, 35, 43, 36, R[5]); b.rect(22, 35, 26, 36, R[5]);
  b.rect(68, 34, 72, 39, good ? [255, 236, 170] : [120, 118, 104]); b.rect(2, 34, 5, 39, [140, 26, 28]); b.rect(2, 42, 72, 45, [66, 68, 72]); b.rect(2, 42, 72, 43, [128, 130, 130]);
  if (rust) { const K = ramp(4, 18, 0.5, 0.14, 0.36); for (let y = 8; y < 47; y++) for (let x = 3; x < 71; x++) if (b.get(x, y) && P.fbm(x * 0.11, y * 0.16, 3, seed + 4) > 0.58 && !(y > 17 && y < 31 && x > 16 && x < 56)) b.pset(x, y, K[P.band(P.noise(x * 0.4, y * 0.4, seed), 4, x, y, 0.4)]); for (let i = 0; i < 6; i++) b.line(26, 24, 26 + (r() - 0.5) * 16, 24 + (r() - 0.5) * 11, [190, 205, 208]); }
  return edge(b, R);
}
out.wreck = [car(ramp(6, 205, 0.2, 0.13, 0.5), 1, 3), car(ramp(6, 42, 0.28, 0.16, 0.62), 1, 9), car(ramp(6, 128, 0.18, 0.12, 0.42), 1, 14)];
out.mycar = [car(ramp(6, 8, 0.58, 0.14, 0.5), 0, 21, 1)];
{ const b = new P.Buf(52, 42), G = ramp(5, 152, 0.3, 0.1, 0.38); for (let y = 8; y < 17; y++) for (let x = 3; x < 49; x++) b.pset(x, y, G[y < 10 ? 4 : 3]); for (let y = 17; y < 39; y++) for (let x = 3 + ((y - 17) >> 3); x < 49 - ((y - 17) >> 3); x++) b.pset(x, y, G[P.band(0.6 - (y - 17) / 40 - (x % 9 === 0 ? 0.3 : 0), 5, x, y, 0.3)]); b.rect(3, 17, 49, 18, G[0]); b.rect(25, 8, 27, 17, G[1]); b.rect(30, 23, 40, 31, c(196, 190, 160)); b.rect(32, 25, 38, 26, G[0]); b.rect(7, 38, 12, 41, INK); b.rect(40, 38, 45, 41, INK); out.dumpster = [edge(b, G)]; }
{ const b = new P.Buf(30, 84), S = ramp(5, 215, 0.1, 0.12, 0.42); b.rect(13, 8, 16, 80, S[2]); b.rect(13, 8, 14, 80, S[4]); b.rect(11, 76, 18, 82, S[1]); b.rect(12, 74, 17, 76, S[3]); b.rect(4, 6, 25, 9, S[2]); b.rect(4, 6, 25, 7, S[4]); b.rect(2, 8, 11, 12, S[1]); b.rect(3, 12, 10, 14, c(255, 232, 168)); b.rect(18, 8, 27, 12, S[1]); b.rect(19, 12, 26, 14, c(255, 232, 168)); out.lamp = [edge(b, S)]; }
out.tent = [30, 205, 100].map((hue, v) => { const b = new P.Buf(50, 58), T = ramp(6, hue, 0.38, 0.13, 0.56); for (let y = 0; y < 42; y++) { const w = 2 + y * 0.52; for (let x = -w; x <= w; x++) b.pset(25 + x, 12 + y, T[P.band((x < 0 ? 0.78 : 0.42) - y * 0.007 + (P.noise(x * 0.2, y * 0.1, v) - 0.5) * 0.2, 6, 25 + x, 12 + y, 0.25)]); } for (let y = 12; y < 42; y++) { const w = (y - 10) * 0.24; for (let x = -w; x <= w; x++) b.pset(25 + x, 12 + y, c(16, 14, 18)); } b.line(25, 12, 25, 24, T[5]); return edge(b, T); });
out.fire = [0, 1, 2, 3].map(f => { const b = new P.Buf(34, 44); b.ox = -17; b.oy = -38; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; b.blob(Math.cos(a) * 11, -1 + Math.sin(a) * 4, 2.6, [92 + (i % 3) * 14, 90 + (i % 3) * 12, 88]); } b.line(-8, 0, 7, -5, [70, 44, 28]); b.line(-8, 1, 7, -4, [98, 62, 38]); b.line(8, 1, -6, -5, [58, 36, 24]); new P.Flame({ height: 27, width: 13, speed: 3, rough: 1.3, swayAmp: 3, bits: 0 }).draw(b, 0, -2, f * 7 + 20); return b; });
const wood = ramp(6, 26, 0.42, 0.1, 0.46);
{ const b = new P.Buf(24, 42); b.rect(2, 3, 22, 39, wood[2]); b.rect(2, 3, 22, 6, wood[5]); b.rect(18, 6, 22, 39, wood[1]); b.rect(11, 7, 12, 38, wood[0]); for (const x of [4, 13]) { b.rect(x, 9, x + 6, 21, wood[3]); b.rect(x, 24, x + 6, 36, wood[3]); b.rect(x, 9, x + 6, 10, wood[1]); b.rect(x, 24, x + 6, 25, wood[1]); } b.rect(9, 21, 10, 24, c(214, 180, 96)); b.rect(13, 21, 14, 24, c(214, 180, 96)); out.wardrobe = [edge(b, wood)]; }
{ const b = new P.Buf(24, 40), F = ramp(5, 190, 0.08, 0.3, 0.84); b.rect(2, 2, 22, 38, F[3]); b.rect(2, 2, 22, 4, F[4]); b.rect(18, 4, 22, 38, F[1]); b.rect(2, 15, 22, 16, F[0]); b.rect(5, 7, 6, 13, F[0]); b.rect(5, 19, 6, 27, F[0]); b.rect(10, 7, 14, 10, c(190, 70, 54)); b.rect(12, 20, 16, 24, c(214, 190, 96)); b.pset(10, 30, c(140, 20, 26)); b.rect(8, 31, 11, 33, c(140, 20, 26)); out.fridge = [edge(b, F)]; }
out.sofa = [[350, 0.35], [140, 0.25], [215, 0.25]].map(([h, s]) => { const b = new P.Buf(48, 34), S = ramp(5, h, s, 0.14, 0.46); b.rect(3, 4, 45, 17, S[2]); b.rect(3, 4, 45, 6, S[4]); b.rect(7, 16, 41, 25, S[3]); b.rect(7, 16, 41, 17, S[1]); b.rect(7, 25, 41, 30, S[1]); b.rect(24, 6, 25, 25, S[1]); b.rect(2, 12, 8, 31, S[2]); b.rect(2, 12, 8, 14, S[4]); b.rect(40, 12, 46, 31, S[2]); b.rect(40, 12, 46, 14, S[4]); return edge(b, S); });
{ const b = new P.Buf(48, 30); b.rect(1, 6, 47, 17, wood[4]); b.rect(1, 6, 47, 7, wood[5]); b.rect(1, 17, 47, 20, wood[1]); b.rect(4, 20, 7, 29, wood[1]); b.rect(41, 20, 44, 29, wood[1]); b.rect(10, 9, 19, 14, c(206, 200, 180)); b.rect(12, 10, 17, 13, c(150, 60, 40)); b.rect(30, 4, 34, 13, c(96, 130, 104)); b.rect(31, 2, 33, 4, c(96, 130, 104)); out.table = [edge(b, wood)]; }
out.homebed = [[215, 0.3], [350, 0.34], [120, 0.22]].map(([h, s]) => { const b = new P.Buf(24, 54), Q = ramp(5, h, s, 0.16, 0.5); b.rect(2, 2, 22, 16, wood[2]); b.rect(2, 2, 22, 4, wood[5]); b.rect(3, 12, 21, 48, c(190, 184, 164)); b.rect(5, 14, 19, 21, c(226, 222, 204)); b.rect(5, 21, 19, 22, c(140, 134, 118)); b.rect(2, 25, 22, 48, Q[3]); b.rect(2, 25, 22, 28, Q[4]); for (let y = 30; y < 47; y += 5) b.rect(2, y, 22, y + 1, Q[2]); b.rect(18, 28, 22, 48, Q[1]); b.rect(2, 48, 22, 52, wood[1]); b.rect(2, 48, 22, 49, wood[3]); return edge(b, Q); });
// Parts to find, and their icons.
const ic = fn => { const b = new P.Buf(16, 16); fn(b); return edge(b, [INK]); }, icons = {
  battery: ic(b => { b.rect(1, 5, 15, 14, c(44, 48, 56)); b.rect(1, 5, 15, 7, c(84, 90, 100)); b.rect(3, 2, 6, 5, c(206, 60, 48)); b.rect(10, 2, 13, 5, c(150, 156, 160)); b.rect(4, 9, 7, 10, c(238, 226, 200)); b.rect(9, 9, 12, 10, c(238, 226, 200)); b.rect(5, 8, 6, 11, c(238, 226, 200)); }),
  fuel: ic(b => { b.rect(2, 4, 14, 15, c(178, 44, 36)); b.rect(2, 4, 5, 15, c(218, 82, 62)); b.rect(11, 5, 14, 15, c(122, 26, 26)); b.rect(5, 1, 11, 4, c(122, 26, 26)); b.rect(7, 2, 10, 4, 0); b.rect(11, 1, 14, 4, c(226, 186, 76)); b.line(5, 7, 10, 12, c(122, 26, 26)); b.line(10, 7, 5, 12, c(122, 26, 26)); }),
  keys: ic(b => { b.blob(5, 5, 4.2, [226, 186, 76]); b.rect(4, 4, 6, 6, 0); for (let i = 0; i < 8; i++) b.rect(7 + i, 7 + i, 9 + i, 9 + i, c(200, 206, 208)); b.rect(13, 11, 15, 13, c(200, 206, 208)); b.rect(1, 9, 5, 14, c(150, 40, 38)); }),
  wheel: ic(b => { b.blob(8, 8, 7.2, [34, 35, 40]); b.blob(7, 7, 6, [58, 60, 66]); b.blob(8, 8, 3.8, [162, 168, 170]); b.blob(8, 8, 1.4, [40, 42, 46]); }),
};
const pack = v => { const s = P.pack(v, {}); return { n: v.length, w: v[0].w, h: v[0].h, src: 'data:image/png;base64,' + Buffer.from(P.png(s)).toString('base64') }; };
const file = path.join(__dirname, '../www/js/sprites.js'), S = new Function('window', fs.readFileSync(file, 'utf8') + 'return window.Sprites')({});
S.props = {}; for (const k in out) S.props[k] = pack(out[k]); S.icons = {}; for (const k in icons) S.icons[k] = pack([icons[k]]);
fs.writeFileSync(file, '// Generated by tools/rig.js and tools/props.js. Do not edit.\nwindow.Sprites = ' + JSON.stringify(S) + ';\n');
if (process.argv[2]) P.save(P.sheet([...Object.keys(out).flatMap(k => out[k].map((b, i) => ({ buf: b, label: k + ' ' + i }))), ...Object.keys(icons).map(k => ({ buf: icons[k], label: k }))], { cols: 9, scale: 2 }), path.join(process.argv[2], 'props.png'));
