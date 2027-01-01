/* The Town in 3D: original low-poly models drawn small with three.js, then enlarged into pixels. Rules stay in game.js and logic.js. */
(function () {
  'use strict';
  const T = 24, YAW = 0.6, PITCH = 0.86, FOV = 26, TAU = Math.PI * 2, H3 = window.THREE;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  let gl = null, cam, scene, W = null, canvas, VW = 480, VH = 270, dead = false;
  const V = (x, y, z) => new H3.Vector3(x, y, z), uniform = { uP: { value: null }, uT: { value: 0 }, uHit: { value: null }, uLift: { value: 0 } };

  /* ---------- geometry builder ---------- */
  const tmpC = { c: null };
  class Geo {
    constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; this.b = []; this.m = null; this.bone = 0; this.jit = 0; this.seed = 1; }
    col(c, k) { const q = tmpC.c || (tmpC.c = new H3.Color()); q.set(c); const j = 1 + (this.jit ? (this.rand() - 0.5) * this.jit : 0); return [q.r * k * j, q.g * k * j, q.b * k * j]; }
    rand() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
    quad(a, b, c, d, col, uv, nm) {
      const P = [a, b, c, d].map(v => this.m ? v.clone().applyMatrix4(this.m) : v), n = nm || P[1].clone().sub(P[0]).cross(P[2].clone().sub(P[0])).normalize(), s = this.p.length / 3, k = this.col(col, 1);
      P.forEach((v, j) => { this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); this.c.push(...k); if (uv) this.u.push(uv[j][0], uv[j][1]); else if (Math.abs(n.y) > 0.7) this.u.push(v.x / 2, v.z / 2); else if (Math.abs(n.x) > Math.abs(n.z)) this.u.push(v.z / 2, v.y / 2); else this.u.push(v.x / 2, v.y / 2); this.b.push(this.bone); });
      this.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
    }
    box(x0, y0, z0, x1, y1, z1, col, top, skip) {
      const f = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]].map(v => V(...v)), q = (a, b, c, d, k) => this.quad(f[a], f[b], f[c], f[d], k || col); skip = skip || '';
      q(4, 5, 6, 7); q(1, 0, 3, 2); q(5, 1, 2, 6); q(0, 4, 7, 3); q(7, 6, 2, 3, top); if (!skip.includes('b')) q(0, 1, 5, 4);
      return this;
    }
    // Tapered prism along Y, the building block for limbs, trunks, posts and tyres.
    prism(x, z, y0, y1, r0, r1, n, col, o) {
      o = o || {}; const fx = o.fx || 1, fz = o.fz || 1, dx = o.dx || 0, dz = o.dz || 0, R = (y, r, t, i) => V(x + dx * t + Math.cos(i / n * TAU + 0.4) * r * fx, y, z + dz * t + Math.sin(i / n * TAU + 0.4) * r * fz);
      for (let i = 0; i < n; i++) this.quad(R(y0, r0, 0, i + 1), R(y0, r0, 0, i), R(y1, r1, 1, i), R(y1, r1, 1, i + 1), col);
      for (let i = 1; i < n - 1; i += 2) { this.quad(R(y1, r1, 1, 0), R(y1, r1, 1, Math.min(i + 2, n - 1)), R(y1, r1, 1, i + 1), R(y1, r1, 1, i), o.top || col); if (o.both) this.quad(R(y0, r0, 0, 0), R(y0, r0, 0, i), R(y0, r0, 0, i + 1), R(y0, r0, 0, Math.min(i + 2, n - 1)), col); }
      return this;
    }
    // Smooth rounded tube through a list of rings [along, rx, rz, cx, cz, bone, bone2, share, colour]. Shared normals and blended joints, so sleeves and trousers bend like cloth.
    loft(rings, n, col, o) {
      o = o || {}; const ax = o.ax || 'y', sq = o.sq || 1, pw = v => Math.sign(v) * Math.pow(Math.abs(v), sq), put = (u, a, w) => ax === 'y' ? [u, a, w] : ax === 'z' ? [u, -w, a] : [a, u, -w], R = []; let pc = null;
      for (const r of rings) { const c = r[8] || col; if (pc && c !== pc) { const q = R[R.length - 1].slice(0, 8); q[8] = c; R.push(q); } const q = r.slice(0, 8); q[8] = c; R.push(q); pc = c; }
      const s = this.p.length / 3, last = R.length - 1;
      R.forEach((r, j) => { const A = R[Math.max(0, j - 1)], B = R[Math.min(last, j + 1)], dy = B[0] - A[0] || 1e-3, sl = clamp(-((B[1] + B[2]) - (A[1] + A[2])) / 2 / dy, -6, 6), k = this.col(r[8], 1);
        for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * TAU, c = pw(Math.cos(a)), d = pw(Math.sin(a)), m = Math.max(r[1], r[2], 1e-3), nx = c * m / Math.max(r[1], 1e-3), nz = d * m / Math.max(r[2], 1e-3), l = Math.hypot(nx, nz) || 1, e = Math.hypot(1, sl); this.p.push(...put((r[3] || 0) + c * r[1], r[0], (r[4] || 0) + d * r[2])); this.n.push(...put(nx / l / e, sl / e, nz / l / e)); this.c.push(...k); this.u.push(0, 0); this.b.push(r[6] === undefined || r[6] === null ? this.bone : [r[5], r[6], r[7]]); } });
      for (let j = 0; j < last; j++) for (let i = 0; i < n; i++) { const a = s + j * n + i, b = s + j * n + (i + 1) % n; this.i.push(a, a + n, b, b, a + n, b + n); }
      return this;
    }
    at(x, y, z, ry, s, rx, rz) { this.m = new H3.Matrix4().compose(V(x, y, z), new H3.Quaternion().setFromEuler(new H3.Euler(rx || 0, ry || 0, rz || 0, 'YXZ')), V(s || 1, s || 1, s || 1)); return this; }
    done(skin) {
      const g = new H3.BufferGeometry(), A = (k, a, n) => g.setAttribute(k, new H3.BufferAttribute(new Float32Array(a), n)); A('position', this.p, 3); A('normal', this.n, 3); A('color', this.c, 3); A('uv', this.u, 2);
      if (skin) { const si = new Uint16Array(this.b.length * 4), sw = new Float32Array(this.b.length * 4); this.b.forEach((b, i) => { if (b.length) { si[i * 4] = b[0]; si[i * 4 + 1] = b[1]; sw[i * 4] = 1 - b[2]; sw[i * 4 + 1] = b[2]; } else { si[i * 4] = b; sw[i * 4] = 1; } }); g.setAttribute('skinIndex', new H3.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new H3.BufferAttribute(sw, 4)); }
      g.setIndex(this.p.length / 3 > 65000 ? new H3.BufferAttribute(new Uint32Array(this.i), 1) : new H3.BufferAttribute(new Uint16Array(this.i), 1)); return g;
    }
  }

  /* ---------- painted textures ---------- */
  const tex = {};
  function paint(name, w, h, fn) { const [c, g] = Art.cv(w, h), r = Logic.rng(name.length * 91 + w); fn(g, (a, b) => a + Math.floor(r() * (b - a + 1)), r); const t = new H3.CanvasTexture(c); t.magFilter = t.minFilter = H3.NearestFilter; t.generateMipmaps = false; t.wrapS = t.wrapT = H3.RepeatWrapping; t.colorSpace = H3.SRGBColorSpace; return tex[name] = t; }
  const gray = v => 'rgb(' + v + ',' + v + ',' + v + ')';
  function textures() {
    if (tex.brick) return; const B = Art.box;
    paint('brick', 64, 64, (g, q) => { B(g, '#b9a892', 0, 0, 64, 64); for (let y = 0; y < 16; y++) for (let x = -1; x < 8; x++) { const k = q(0, 9); B(g, ['#a8523a', '#b25c40', '#984834', '#bb6a4a', '#8a4030'][k % 5], x * 8 + (y % 2) * 4, y * 4, 7, 3); } for (let i = 0; i < 26; i++) B(g, '#7a3a2c', q(0, 60), q(0, 62), q(2, 5), 1); });
    paint('siding', 64, 64, (g, q) => { B(g, '#e4e2d8', 0, 0, 64, 64); for (let y = 0; y < 64; y += 5) { B(g, '#a9a89f', 0, y, 64, 1); B(g, '#f4f2e8', 0, y + 1, 64, 1); } for (let i = 0; i < 34; i++) { const x = q(0, 60), y = q(0, 60); B(g, '#8d7a66', x, y, q(2, 6), q(1, 3)); B(g, '#6e5d4d', x + 1, y + 1, q(1, 3), 1); } });
    paint('roof', 64, 64, (g, q) => { for (let y = 0; y < 64; y += 5) for (let x = -1; x < 9; x++) { const v = q(150, 225); B(g, gray(v), x * 8 + (y / 5 % 2) * 4, y, 7, 4); B(g, gray(v - 60), x * 8 + (y / 5 % 2) * 4, y + 4, 8, 1); } });
    paint('leaf', 32, 32, (g, q) => { for (let i = 0; i < 46; i++) { const a = q(0, 628) / 100, r = q(0, 13), x = 16 + Math.cos(a) * r, y = 16 + Math.sin(a) * r; B(g, gray(q(0, 3) ? q(190, 255) : 120), x | 0, y | 0, q(2, 4), q(1, 3)); } });
    paint('needle', 32, 32, (g, q) => { for (let i = 0; i < 60; i++) { const y = q(2, 30), w = (y / 30) * 15, x = 16 + q(-100, 100) / 100 * w; B(g, gray(q(0, 3) ? q(180, 250) : 110), x | 0, y, q(1, 3), 1); } });
    paint('grass', 64, 32, (g, q) => { for (let i = 0; i < 46; i++) { const x = q(2, 60), h = q(10, 30), l = q(-3, 3); for (let y = 0; y < h; y++) { const k = y / h; B(g, k > 0.82 && i % 3 === 0 ? '#ffe3a4' : gray(Math.floor(105 + k * 150)), x + Math.round(l * k * k), 31 - y, 1, 1); } } });
    paint('glass', 16, 16, (g) => { B(g, '#fff', 0, 0, 16, 16); });
  }

  /* ---------- materials ---------- */
  // "cut" materials dissolve where they would cover the player, so nobody is ever lost behind a roof or a tree.
  function mat(o, cut, sway) {
    const m = new H3.MeshLambertMaterial(Object.assign({ vertexColors: true }, o));
    const card = o && o.side === H3.DoubleSide;
    if (cut || sway) { m.onBeforeCompile = s => {
      if (card) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize(vNormal);');
      s.uniforms.uP = uniform.uP; s.uniforms.uT = uniform.uT; s.uniforms.uHit = uniform.uHit;
      if (cut) s.fragmentShader = 'uniform vec3 uP;\n' + s.fragmentShader.replace('void main() {', 'void main() {\n  { vec3 q = -vViewPosition; float ahead = q.z - uP.z; if (ahead > 0.9) { vec2 d = q.xy / -q.z - uP.xy / -uP.z; float r = length(d) * -uP.z; float b = mod(floor(gl_FragCoord.x) * 2.0 + floor(gl_FragCoord.y) * 3.0, 5.0) / 5.0; if (r < 1.7 + b * 0.8) discard; } }');
      if (sway) s.vertexShader = 'uniform float uT; uniform vec3 uHit;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  { vec3 o = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float k = position.y * position.y; transformed.x += sin(uT * 1.5 + o.x * 0.7 + o.z * 0.4) * 0.09 * k; vec2 d = o.xz - uHit.xz; float n = max(0.0, 1.0 - length(d) / 0.9) * uHit.y; transformed.y *= 1.0 - n * 0.55; }');
    }; m.customProgramCacheKey = () => (cut ? 'c' : '') + (sway ? 's' : '') + (card ? 'd' : ''); }
    return m;
  }
  let M = null;
  function materials() {
    if (M) return; const t = tex, ghost = () => { const m = new H3.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); return m; };
    M = { flat: mat({}), flatCut: mat({}, 1), brick: mat({ map: t.brick }, 1), siding: mat({ map: t.siding }, 1), roof: mat({ map: t.roof }, 1), leaf: mat({ map: t.leaf, alphaTest: 0.5, side: H3.DoubleSide }, 1), needle: mat({ map: t.needle, alphaTest: 0.5, side: H3.DoubleSide }, 1), grass: mat({ map: t.grass, alphaTest: 0.5, side: H3.DoubleSide }, 0, 1), glow: new H3.MeshBasicMaterial({ color: '#ffc765' }), ghost: ghost(), skin: (() => { const m = mat({}); m.onBeforeCompile = q => { q.uniforms.uLift = uniform.uLift; q.fragmentShader = 'uniform float uLift;\n' + q.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * vec3(1.0, 0.9, 0.8) * uLift;\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'skin'; return m; })(), line: (() => { const m = new H3.MeshLambertMaterial({ vertexColors: true, color: '#33282e', side: 1 }); m.onBeforeCompile = q => { q.vertexShader = q.vertexShader.replace('#include <skinning_vertex>', 'transformed += normalize(objectNormal) * 0.02;\n#include <skinning_vertex>'); }; m.customProgramCacheKey = () => 'line'; return m; })(), white: new H3.MeshBasicMaterial({ color: '#f6e8d8' }) };
  }

  /* ---------- people ---------- */
  // Thirteen joints, every limb its own bone, so knees, elbows, hips and spine all bend like a person's.
  const J = { hips: [null, 0, 0.84, 0], spine: ['hips', 0, 0.94, 0], head: ['spine', 0, 1.38, 0], aL: ['spine', 0.175, 1.31, 0], eL: ['aL', 0.195, 1.04, 0], aR: ['spine', -0.175, 1.31, 0], eR: ['aR', -0.195, 1.04, 0], tL: ['hips', 0.095, 0.82, 0], kL: ['tL', 0.1, 0.46, 0], fL: ['kL', 0.1, 0.09, 0], tR: ['hips', -0.095, 0.82, 0], kR: ['tR', -0.1, 0.46, 0], fR: ['kR', -0.1, 0.09, 0] };
  const JN = Object.keys(J), LOOK = {
    player: { skin: '#dba27a', hair: '#3a2417', top: '#e27a2c', sleeve: '#d8712a', leg: '#8f8256', shoe: '#4e3524', pack: '#66753a', hood: 1, jacket: 1 },
    guardA: { skin: '#b97f58', hair: '#1d1512', top: '#8c2f2a', sleeve: '#7d2925', leg: '#4a4438', shoe: '#2a211c', hat: '#4b5a34' },
    guardB: { skin: '#e0ad88', hair: '#a8662c', top: '#3f6a72', sleeve: '#38606a', leg: '#3a3f55', shoe: '#2a211c' },
    guardC: { skin: '#8a5a3c', hair: '#1a1412', top: '#c9b268', sleeve: '#b8a25c', leg: '#54432f', shoe: '#2a211c', hat: '#a3402e' },
    guardD: { skin: '#c98f68', hair: '#2a1a12', top: '#3c6e58', sleeve: '#36644f', leg: '#4b4236', shoe: '#2a211c', pack: '#8a5a34', hat: '#2f3b48' },
    guardE: { skin: '#8a5c40', hair: '#16110f', top: '#c8a03a', sleeve: '#b58f32', leg: '#39445c', shoe: '#2a211c', pack: '#54626e' },
    guardF: { skin: '#e3b592', hair: '#8c3f22', top: '#7a4a78', sleeve: '#6c416a', leg: '#3f3a34', shoe: '#2a211c', pack: '#66703c' },
    patient: { skin: '#8fa277', hair: '#3d3b2a', top: '#a9b5b0', sleeve: '#8fa277', leg: '#8fa277', shoe: '#8fa277', gown: '#a0ada8', gore: 1 },
    nurse: { skin: '#87a078', hair: '#4a3020', top: '#3f7f78', sleeve: '#3a756e', leg: '#356a66', shoe: '#9aa09a', gore: 1 },
    doctor: { skin: '#94a67a', hair: '#8a8a80', top: '#c9c6b4', sleeve: '#bdbaa8', leg: '#3a3c46', shoe: '#2b2422', gown: '#c4c1af', gore: 1 },
    worker: { skin: '#8aa070', hair: '#2a211a', top: '#9a5a2c', sleeve: '#8aa070', leg: '#3c4a62', shoe: '#33291f', gore: 1, hat: '#c9a13a' },
    student: { skin: '#9aaa80', hair: '#6a3a22', top: '#7a3040', sleeve: '#6e2a3a', leg: '#4a4a50', shoe: '#a8a69a', gore: 1 },
    runner: { skin: '#b98a78', hair: '#2a1a16', top: '#9a2a28', sleeve: '#b98a78', leg: '#2a3040', shoe: '#b98a78', gore: 1, bare: 1 },
    listener: { skin: '#cfc4a8', hair: '#d8ceb2', top: '#57456a', sleeve: '#4c3c5e', leg: '#3a3348', shoe: '#2a2430', gore: 1, wrap: 1 },
    butcher: { skin: '#b3a184', hair: '#b3a184', top: '#a89778', sleeve: '#b3a184', leg: '#33303e', shoe: '#1c1a20', gown: '#c7b88c', gore: 1, big: 1 },
  }, geoOf = {};
  function bodyGeo(who) {
    if (geoOf[who]) return geoOf[who]; const L = LOOK[who], g = new Geo(), f = L.big ? 1.45 : 1, N = who.startsWith('player') ? 12 : 9, id = k => JN.indexOf(k), on = k => { g.bone = id(k); return g; }, blood = '#7e1018', H = id('hips'), Sp = id('spine'), Hd = id('head');
    const shade = (c, k) => '#' + new H3.Color(c).multiplyScalar(k).getHexString(), live = !L.gore, dark = shade(L.top, 0.55), belt = shade(L.leg, 0.5);
    // Coat or shirt: one piece from hem to collar, loose at the waist, sloping into the neck.
    const hem = L.gown ? 0.5 : L.jacket ? 0.72 : 0.84, cl = L.gown || L.top, T0 = (y, x, z, w, c) => [y, x * f, z * f, 0, 0, H, Sp, w, c];
    g.loft([T0(hem, 0.02, 0.02, 0, dark), T0(hem, L.gown ? 0.205 : 0.172, L.gown ? 0.165 : 0.132, 0, L.jacket ? dark : cl), T0(hem + 0.035, L.gown ? 0.203 : 0.174, L.gown ? 0.163 : 0.134, 0, L.jacket ? dark : cl), T0(0.9, 0.158, 0.12, 0.15, cl), T0(1, 0.152, 0.114, 0.6, cl), T0(1.1, 0.163, 0.118, 1, L.top), T0(1.22, 0.182, 0.123, 1, L.top), T0(1.31, 0.178, 0.114, 1, L.top), T0(1.365, 0.132, 0.094, 1, L.top), T0(1.4, 0.075, 0.072, 1, L.top), T0(1.41, 0.052, 0.054, 1, L.skin), T0(1.47, 0.05, 0.052, 1, L.skin)], N, L.top);
    for (const s of ['L', 'R']) {
      const k = s === 'L' ? 1 : -1, x = k * 0.175 * (L.big ? 1.4 : 1), A = id('a' + s), E = id('e' + s), sl = L.sleeve, bare = sl === L.skin, hand = L.gore ? '#8c3a34' : L.skin, a = (y, r, dx, b1, b2, w, c) => [y, r * f, r * f * 1.05, x + k * dx, 0, b1, b2, w, c || sl];
      g.loft([a(0.655, 0.008, 0.02, E, E, 0, hand), a(0.675, 0.028, 0.02, E, E, 0, hand), a(0.73, 0.036, 0.02, E, E, 0, hand), a(0.78, 0.03, 0.02, E, E, 0, hand), a(0.785, bare ? 0.032 : 0.046, 0.02, E, E, 0, bare ? sl : shade(sl, 0.6)), a(0.82, bare ? 0.036 : 0.048, 0.02, E, E, 0, bare ? sl : shade(sl, 0.6)), a(0.9, bare ? 0.042 : 0.051, 0.02, E, E, 0), a(1, 0.052, 0.02, E, A, 0.25), a(1.08, 0.055, 0.016, E, A, 0.8), a(1.18, 0.06, 0.01, A, A, 0, L.top), a(1.28, 0.066, 0, A, Sp, 0.1, L.top), a(1.335, 0.056, -0.008, A, Sp, 0.35, L.top), a(1.365, 0.02, -0.025, A, Sp, 0.5, L.top)], N - 2, sl);
      const t = k * 0.092 * (L.big ? 1.35 : 1), Th = id('t' + s), K = id('k' + s), lc = L.bare ? L.skin : L.leg, l = (y, r, b1, b2, w, c) => [y, r * f, r * f * 1.08, t, 0, b1, b2, w, c || L.leg];
      g.loft([l(0.15, 0.02, K, K, 0, shade(lc, 0.7)), l(0.15, live ? 0.064 : 0.055, K, K, 0, shade(lc, 0.7)), l(0.18, live ? 0.067 : 0.057, K, K, 0, lc), l(0.28, 0.064, K, K, 0, lc), l(0.4, 0.07, K, Th, 0.15, lc), l(0.47, 0.073, K, Th, 0.5), l(0.55, 0.077, K, Th, 0.9), l(0.68, 0.087, Th, Th, 0), l(0.8, 0.095, Th, H, 0.25), l(0.88, 0.092, Th, H, 0.7), l(0.94, 0.07, H, H, 0, belt)], N - 2, L.leg);
      on('k' + s).loft([[0.06, 0.05 * f, 0.055 * f, t, 0], [0.19, 0.054 * f, 0.06 * f, t, 0]], N - 2, L.shoe);
      on('f' + s).loft([[-0.075, 0.01, 0.01, t, -0.045], [-0.065, 0.04 * f, 0.042, t, -0.045], [0.0, 0.052 * f, 0.055, t, -0.055], [0.08, 0.055 * f, 0.045, t, -0.045], [0.15, 0.048 * f, 0.034, t, -0.034], [0.18, 0.015, 0.012, t, -0.028]], 8, L.shoe, { ax: 'z', sq: 0.75 });
    }
    // Head, then hood or hair over it.
    const q = L.big ? 1.1 : 1, h = (y, x, z, cz, c) => [y, x * q, z * q, 0, cz || 0, 0, null, 0, c]; on('head').loft([h(1.425, 0.03, 0.035, 0.01), h(1.445, 0.062, 0.07, 0.018), h(1.49, 0.084, 0.095, 0.012), h(1.55, 0.095, 0.105, 0.005), h(1.61, 0.094, 0.105), h(1.66, 0.075, 0.085), h(1.69, 0.02, 0.02)], N, L.skin); g.loft([[0.1, 0.018, 0.022, 0, -1.535], [0.13, 0.014, 0.018, 0, -1.528], [0.137, 0.003, 0.003, 0, -1.525]], 6, shade(L.skin, 0.92), { ax: 'z' });
    if (L.hood) {
      on('spine').loft([h(1.33, 0.1, 0.08, -0.01), h(1.37, 0.12, 0.11, -0.012), h(1.42, 0.1, 0.105, -0.012)], N, L.sleeve);
      on('head').loft([h(1.4, 0.09, 0.1, -0.015), h(1.45, 0.108, 0.118, -0.02), h(1.53, 0.12, 0.128, -0.026), h(1.61, 0.122, 0.128, -0.026), h(1.675, 0.1, 0.108, -0.03), h(1.72, 0.055, 0.065, -0.045), h(1.735, 0.01, 0.01, -0.06)], N, L.top);
      g.loft([h(1.435, 0.02, 0.01, 0.07), h(1.45, 0.076, 0.045, 0.072), h(1.54, 0.096, 0.05, 0.074), h(1.63, 0.088, 0.045, 0.068), h(1.665, 0.02, 0.01, 0.06)], N, dark); g.loft([h(1.45, 0.02, 0.01, 0.088), h(1.465, 0.062, 0.05, 0.09), h(1.54, 0.081, 0.06, 0.09), h(1.6, 0.078, 0.057, 0.088), h(1.605, 0.079, 0.059, 0.088, L.hair), h(1.632, 0.055, 0.04, 0.08, L.hair), h(1.642, 0.01, 0.01, 0.075, L.hair)], N, L.skin);
    } else if (!L.big) {
      g.loft([h(1.49, 0.06, 0.05, -0.06), h(1.52, 0.092, 0.075, -0.046), h(1.58, 0.106, 0.1, -0.026), h(1.625, 0.108, 0.117, -0.006), h(1.67, 0.092, 0.102, -0.006), h(1.705, 0.05, 0.055, -0.008), h(1.715, 0.01, 0.01, -0.008)], N, L.hair);
      if (L.hat) g.loft([h(1.6, 0.1, 0.108, 0), h(1.605, 0.117, 0.125, 0), h(1.66, 0.112, 0.12, -0.004), h(1.71, 0.075, 0.08, -0.008), h(1.73, 0.01, 0.01, -0.008)], N, L.hat).loft([h(1.6, 0.07, 0.07, 0.09, shade(L.hat, 0.7)), h(1.618, 0.078, 0.08, 0.1, shade(L.hat, 0.7)), h(1.625, 0.02, 0.02, 0.09, shade(L.hat, 0.7))], N, L.hat);
    }
    const ez = L.hood ? 0.143 : 0.096 * q;
    if (L.wrap) g.loft([h(1.515, 0.09, 0.1, 0.006), h(1.525, 0.103, 0.114, 0.006), h(1.585, 0.103, 0.114, 0.004), h(1.595, 0.09, 0.1, 0.004)], N, '#e8dfc4').box(-0.06, 1.535, 0.1, 0.06, 1.57, 0.122, blood);
    else for (const k of [-1, 1]) g.box(k * 0.036 - 0.014, 1.548, ez - 0.02, k * 0.036 + 0.014, live ? 1.572 : 1.574, ez + 0.004, live ? '#1c1412' : '#ffd34a');
    if (L.gore && !L.wrap) g.box(-0.04, 1.465, 0.08, 0.04, 1.497, 0.108 * q, '#4a0a10');
    if (L.gore) on('spine').loft([[1.02, 0.02, 0.01, -0.02, 0.1 * f], [1.05, 0.085 * f, 0.03, -0.03, 0.1 * f], [1.14, 0.07 * f, 0.03, 0, 0.104 * f], [1.24, 0.05 * f, 0.025, 0.03, 0.106 * f], [1.27, 0.01, 0.01, 0.04, 0.1 * f]], 7, blood);
    if (L.jacket) on('spine').box(-0.008, 0.98, 0.1, 0.008, 1.34, 0.128, dark); // zip
    if (L.pack) {
      const pk = L.pack, d = shade(pk, 0.65), e = L.pk || 1, r = (y, x, z, cz, c) => [1.17 + (y - 1.17) * e, x * e, z * e, 0, cz * (e > 1 ? 1.1 : 1), 0, null, 0, c]; on('spine').loft([r(0.965, 0.09, 0.05, -0.19), r(0.985, 0.132, 0.082, -0.19), r(1.1, 0.138, 0.09, -0.195), r(1.25, 0.134, 0.086, -0.19), r(1.26, 0.14, 0.092, -0.19, shade(pk, 1.25)), r(1.34, 0.128, 0.084, -0.185, shade(pk, 1.25)), r(1.385, 0.08, 0.05, -0.18, shade(pk, 1.25))], 10, pk, { sq: 0.6 });
      g.loft([r(1.0, 0.07, 0.02, -0.28), r(1.02, 0.09, 0.034, -0.285), r(1.12, 0.09, 0.034, -0.285), r(1.14, 0.07, 0.02, -0.28)], 8, d, { sq: 0.6 }).loft([[-0.17, 0.02, 0.02, 0.93, 0.2], [-0.165, 0.052, 0.052, 0.93, 0.2], [0.165, 0.052, 0.052, 0.93, 0.2], [0.17, 0.02, 0.02, 0.93, 0.2]], 8, '#a8976a', { ax: 'x' });
      for (const k of [-1, 1]) g.box(k * 0.095 - 0.017, 1.03, 0.09, k * 0.095 + 0.017, 1.34, 0.126, d).box(k * 0.095 - 0.017, 1.33, -0.12, k * 0.095 + 0.017, 1.385, 0.11, d);
    }
    const m = g.done(true); m.boundingSphere = new H3.Sphere(V(0, 0.9, 0), 2.4); return geoOf[who] = m;
  }
  // What you wear is what you see: the same body, rebuilt in other clothes. Rigs share bones, so only the surface changes.
  function dressed(w) {
    const k = ['player', w.head, w.body, w.back, w.feet].join('|'); if (!LOOK[k]) { const L = LOOK[k] = Object.assign({}, LOOK.player); if (w.body === 'leather') { L.top = '#5a3a26'; L.sleeve = '#4f3221'; } if (w.body === 'camo') { L.top = '#65743f'; L.sleeve = '#556337'; L.gown = '#59683a'; } if (w.head) { L.hood = 0; L.hat = w.head === 'helmet' ? '#e0b030' : '#3f5f86'; } if (w.back === 'hiker') { L.pack = '#a8442c'; L.pk = 1.28; } if (w.feet === 'soft') L.shoe = '#4d8a86'; } return bodyGeo(k);
  }
  const toolGeo = {};
  function tools() {
    if (toolGeo.pipe) return; let g = new Geo(); g.prism(0, 0, -0.08, 0.62, 0.022, 0.026, 6, '#a87a4c', { both: 1 }).box(-0.02, 0.48, -0.03, 0.02, 0.62, 0.17, '#9aa2a6').box(-0.014, 0.46, 0.13, 0.014, 0.64, 0.2, '#b82a2e'); toolGeo.pipe = g.done();
    g = new Geo(); g.prism(0, 0, -0.08, 0.3, 0.018, 0.024, 7, '#3a2a1e', { both: 1 }).prism(0, 0, 0.1, 0.74, 0.024, 0.048, 8, '#c99b58', { both: 1 }); toolGeo.bat = g.done();
    g = new Geo(); g.box(-0.02, -0.08, -0.025, 0.02, 0.1, 0.03, '#3a2418').box(-0.01, 0.1, -0.03, 0.01, 0.66, 0.06, '#c3ccd0'); toolGeo.machete = g.done();
    g = new Geo(); g.prism(0, 0, -0.45, 1.05, 0.02, 0.018, 6, '#9a7446', { both: 1 }).prism(0, 0, 1.05, 1.32, 0.045, 0.004, 5, '#c3ccd0').prism(0, 0, 0.98, 1.08, 0.034, 0.034, 6, '#cfc8b4', { both: 1 }); toolGeo.spear = g.done();
    g = new Geo(); g.prism(0, 0, -0.08, 0.3, 0.018, 0.024, 7, '#3a2a1e', { both: 1 }).prism(0, 0, 0.1, 0.74, 0.024, 0.048, 8, '#b08850', { both: 1 }); for (let i = 0; i < 10; i++) { const a = i * 2.4, y = 0.45 + i * 0.027; g.box(Math.cos(a) * 0.07 - 0.008, y, Math.sin(a) * 0.07 - 0.008, Math.cos(a) * 0.07 + 0.008, y + 0.016, Math.sin(a) * 0.07 + 0.008, '#dfe6e8'); } toolGeo.spike = g.done();
    g = new Geo(); g.box(-0.022, 0, -0.03, 0.022, 0.05, 0.2, '#2b2e34').box(-0.02, -0.1, -0.03, 0.02, 0.01, 0.03, '#4a3324'); toolGeo.gun = g.done();
    g = new Geo(); g.prism(0, 0, -0.1, 0.55, 0.04, 0.03, 6, '#6a4a30').box(-0.03, 0.4, -0.24, 0.03, 0.66, 0.06, '#aab0b0').box(-0.032, 0.4, -0.26, 0.032, 0.66, -0.2, '#8a1a20'); toolGeo.cleaver = g.done();
  }
  class Rig {
    constructor(who, big) {
      tools(); this.who = who; this.big = big || LOOK[who].big; this.o = new H3.Group(); this.B = {}; const list = [];
      for (const k of JN) { const b = new H3.Bone(), [par, x, y, z] = J[k], P = par && J[par]; b.position.set(x - (P ? P[1] : 0), y - (P ? P[2] : 0), z - (P ? P[3] : 0)); b.rotation.order = 'YXZ'; if (par) this.B[par].add(b); this.B[k] = b; list.push(b); }
      this.mesh = new H3.SkinnedMesh(bodyGeo(who), M.skin); this.mesh.add(this.B.hips); this.mesh.updateMatrixWorld(true); this.mesh.bind(new H3.Skeleton(list)); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.o.add(this.mesh); this.line = new H3.SkinnedMesh(bodyGeo(who), M.line); this.line.bind(this.mesh.skeleton, this.mesh.bindMatrix); this.line.frustumCulled = false; this.o.add(this.line); this.o.scale.setScalar(this.big ? 1.42 : 1.04);
      const hold = (geo, v) => { const m = new H3.Mesh(geo, M.skin); m.castShadow = true; m.position.set(-0.03, -0.29, 0.04); m.rotation.x = 1.45; m.visible = v; this.B.eR.add(m); return m; };
      if (/^guard[DEF]/.test(who)) this.tool = hold(toolGeo.pipe, true); else if (who === 'player') { this.tool = hold(toolGeo.pipe, true); this.gun = hold(toolGeo.gun, false); this.gun.rotation.x = 1.5; } if (who === 'butcher') this.tool = hold(toolGeo.cleaver, true); if (who.startsWith('guard')) { this.gun = hold(toolGeo.gun, who === 'guardA'); this.gun.rotation.x = 1.5; }
      this.now = {}; this.age = 0;
    }
    // Ease every joint toward the wanted pose; fast for attacks, soft for walking.
    pose(P, rate, legs) { const rt = k => legs !== undefined && (/^[tkfyx]/.test(k) || k[0] === 'p') ? legs : k[0] === 'h' ? rate * 0.6 : rate; for (const k in P) this.now[k] = this.now[k] === undefined ? P[k] : lerp(this.now[k], P[k], rt(k)); for (const k in this.now) if (!(k in P)) this.now[k] = lerp(this.now[k], 0, rt(k)); const n = this.now, B = this.B, v = k => n[k] || 0;
      B.hips.position.x = v('x'); B.hips.position.y = 0.84 + v('y'); B.hips.position.z = v('pz'); B.hips.rotation.set(v('px'), v('py'), v('pr')); B.spine.rotation.set(v('sx'), v('sy'), v('sz')); B.head.rotation.set(v('hx'), v('hy'), v('hz'));
      if (this.tool) this.tool.rotation.x = 1.45 + v('wr'); for (const s of ['L', 'R']) { B['a' + s].rotation.set(v('a' + s), v('ay' + s), v('az' + s)); B['e' + s].rotation.set(v('e' + s), 0, 0); B['t' + s].rotation.set(v('t' + s), 0, v('tz' + s)); B['k' + s].rotation.set(v('k' + s), 0, 0); B['f' + s].rotation.set(v('f' + s), 0, 0); } }
  }
  const S = Math.sin, C = Math.cos;
  const ss = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, frac = v => v - Math.floor(v);
  const THIGH = 0.36, SHIN = 0.37, HIP = 0.82, ANKLE = 0.09;
  // Put a foot at z ahead of the hips and y off the ground: the hip and knee angles follow from the leg's real length.
  function reach(P, s, z, y, toe) {
    const dz = z - (P.pz || 0), dy = HIP + (P.y || 0) - y, D = Math.min(Math.hypot(dz, dy), THIGH + SHIN - 0.004), cl = v => Math.acos(clamp(v, -1, 1));
    const k = Math.PI - cl((THIGH * THIGH + SHIN * SHIN - D * D) / (2 * THIGH * SHIN)), th = Math.atan2(dz, dy) + cl((THIGH * THIGH + D * D - SHIN * SHIN) / (2 * THIGH * D));
    P['t' + s] = -th - (P.px || 0); P['k' + s] = k; P['f' + s] = th - k + (toe || 0);
  }
  /* One full stride, u from 0 to 1, starting as the left heel lands. While a foot is down it moves back exactly as fast
     as the body moves on, so it stays where it was put. o: step length, lift, low (crouch), sway, drag (a lame right leg). */
  function stride(P, u, o) {
    const duty = Math.min(0.64, 0.84 / (2 * o.step)), L = duty * 2 * o.step, air = ss(0.46, 0.34, duty), mid = TAU * (u - duty / 2);
    P.y = (P.y || 0) - 0.05 - (o.low || 0) - lerp(0.02, 0.045, air) * C(2 * TAU * u - air * TAU * duty); P.x = (o.sway || 0.02) * C(mid); P.pr = (o.sway || 0.02) * 2.1 * C(mid);
    for (const s of ['L', 'R']) {
      const v = frac(u + (s === 'R' ? 0.5 : 0)), lame = s === 'R' && o.drag || 0, lift = o.lift * (1 - lame * 0.85); let z, y = ANKLE, toe;
      if (v < duty) { const w = v / duty, e = ss(0.58, 1, w); z = L * (0.46 - w); y += e * 0.085; toe = e * 0.75 - (1 - ss(0, 0.16, w)) * 0.3 * (1 - air); }
      else { const w = (v - duty) / (1 - duty), e = w * w * (3 - 2 * w); z = L * (-0.54 + e); y += 0.085 * (1 - w) * (1 - w) + lift * S(Math.PI * Math.pow(w, 0.8)); toe = lerp(0.75, -0.3 * (1 - air), ss(0, 0.8, w)) + lame * 0.5 * S(Math.PI * w); }
      reach(P, s, z, y, toe); P['tz' + s] = -P.pr;
    }
    const tw = o.twist || 0.13; P.py = -tw * C(TAU * u); P.sy = -P.py * 1.9; P.sz = -P.pr * 1.4;
  }
  // Arms hang and swing against the legs, a beat late, the elbow closing as the hand comes forward.
  function arms(P, u, amp, bend, fold) { const a = C(TAU * u - 0.35); P.aL = a * amp - 0.06; P.aR = -a * amp - 0.06; P.eL = -bend - fold * Math.max(0, -a); P.eR = -bend - fold * Math.max(0, a); P.azL = 0.1 + Math.abs(a) * 0.03; P.azR = -P.azL; }
  function stand(P, l, r) { reach(P, 'L', l, ANKLE, 0); reach(P, 'R', r, ANKLE, 0); P.tzL = -(P.pr || 0) + 0.05; P.tzR = -(P.pr || 0) - 0.05; }
  const level = P => { P.hx = (P.hx || 0) - ((P.sx || 0) + (P.px || 0)) * 0.72; P.hy = (P.hy || 0) - ((P.sy || 0) + (P.py || 0)) * 0.9; P.hz = (P.hz || 0) - ((P.sz || 0) + (P.pr || 0)) * 0.8; };
  // kind, action, how far through the action, time, a number that makes each person differ, 2 = hunting, stride phase, speed
  function poseOf(kind, a, q, t, ph, mv, u, sp) {
    const P = {}, zed = kind !== 'player' && !kind.startsWith('guard'), br = S(t * 1.7 + ph); u = u || 0; sp = sp || 0;
    if (!zed) {
      if (a === 'idle') { // weight rests on one leg, then the other; the eyes wander
        const w = S(t * 0.42 + ph) * 1.6, k = clamp(w, -1, 1), lk = S(t * 0.31 + ph * 3) * S(t * 0.83 + ph); P.y = -0.025 + br * 0.004; P.x = 0.03 * k; P.pr = 0.045 * k; P.sz = -0.07 * k; P.py = 0.06 * k; P.sx = 0.03 + br * 0.018; P.hy = lk * 0.55; P.hx = -0.02 - br * 0.01; P.aL = 0.03 + br * 0.02; P.aR = -0.05 + br * 0.02; P.azL = 0.13 + br * 0.015; P.azR = -0.13 - br * 0.015; P.eL = -0.22; P.eR = -0.34; stand(P, 0.03 - 0.05 * k, -0.03 + 0.05 * k); return P;
      }
      if (a === 'walk' || a === 'run') {
        const r = ss(3, 4.2, sp); P.px = 0.1 * r; P.sx = lerp(0.07, 0.17, r) + br * 0.01; stride(P, u, { step: stepOf(sp), lift: lerp(0.05, 0.2, r), twist: lerp(0.13, 0.2, r) }); arms(P, u, lerp(0.48, 0.85, r), lerp(0.28, 1.3, r), lerp(0.35, 0.45, r)); level(P); return P;
      }
      if (a === 'sneak') { P.px = 0.12; P.sx = 0.5; P.hx = 0.02; if (mv) stride(P, u, { step: stepOf(sp), lift: 0.09, low: 0.17, twist: 0.1 }); else { P.y = -0.3 + br * 0.006; stand(P, 0.2, -0.2); P.fR += 0.35; } const c = mv ? C(TAU * u - 0.35) : 0; P.aL = -0.55 + c * 0.22; P.aR = -0.4 - c * 0.22; P.eL = -1.05; P.eR = -0.9; P.azL = 0.2; P.azR = -0.16; level(P); return P; }
      if (a === 'swing') { // load the back foot, drive off it, let the hips lead the shoulders and the arm come last
        const hp = ss(0, 0.5, q), sh = ss(0.1, 0.65, q), ar = ss(0.18, 0.75, q); P.px = lerp(-0.04, 0.12, hp); P.pz = lerp(-0.07, 0.1, hp); P.y = -0.06 - 0.05 * S(q * Math.PI); P.py = lerp(-0.45, 0.35, hp); P.sy = lerp(-0.75, 0.8, sh); P.sx = lerp(-0.08, 0.3, sh); P.aR = lerp(-2.5, -0.75, ar); P.azR = lerp(-0.75, 0.65, ar); P.eR = lerp(-1.5, -0.12, ar); P.wr = lerp(-0.5, 0.95, ar); P.aL = lerp(-0.9, 0.55, sh); P.eL = lerp(-0.6, -1.1, sh); P.azL = 0.25; stand(P, 0.24, -0.26); P.fR += 0.5 * hp; level(P); return P; }
      if (a === 'shoot') { P.y = -0.05; P.py = -0.25; P.sy = 0.2; P.sx = 0.08 - q * 0.14; P.aR = -1.5 - q * 0.3; P.azR = 0.18; P.eR = -0.05 - q * 0.2; P.aL = -1.35 - q * 0.25; P.ayL = -0.3; P.azL = -0.35; P.eL = -0.45; stand(P, 0.17, -0.19); level(P); P.hx -= 0.04; return P; }
      if (a === 'hurt') { P.y = -0.08; P.pz = -0.07; P.px = -0.08; P.sx = -0.28; P.sy = 0.3; P.hx = 0.35; P.hz = 0.2; P.aL = -0.95; P.aR = -0.6; P.eL = -1.5; P.eR = -1; P.azL = 0.55; P.azR = -0.5; stand(P, 0.12, -0.3); return P; }
      if (a === 'sit') { P.y = -0.52; P.tL = -1.75; P.tR = -1.6; P.kL = 1.95; P.kR = 1.75; P.fL = -0.15; P.fR = -0.1; P.sx = 0.28 + br * 0.02; P.hx = -0.12 + S(t * 0.5 + ph) * 0.06; P.hy = S(t * 0.37 + ph) * 0.35; P.aL = -0.9; P.aR = -0.85; P.eL = -0.8; P.eR = -0.9; return P; }
      if (a === 'eat' || a === 'drink') { const d = a === 'drink', h = d ? ss(0.1, 0.35, q) * (1 - ss(0.85, 1, q)) : 0.5 - 0.5 * C(t * 7); P.y = -0.03; P.aR = -0.55 - h * 0.4; P.eR = -1.3 - h * 0.85; P.azR = 0.12 + h * 0.18; P.aL = -0.5; P.eL = -1.15; P.azL = -0.1; P.sx = d ? 0.02 : 0.14; P.hx = d ? -0.45 * h : 0.2; stand(P, 0.05, -0.05); return P; }
      if (a === 'heal') { const w = t * 6; P.y = -0.04; P.sx = 0.16; P.hx = 0.32; P.hy = 0.25; P.aL = -0.75; P.eL = -1.25; P.azL = -0.12; P.aR = -0.8 + S(w) * 0.13; P.eR = -1.35 + C(w) * 0.2; P.azR = 0.3; stand(P, 0.06, -0.06); return P; }
      if (a === 'build') { const w = frac(t * 2.1), h = w < 0.6 ? ss(0, 0.6, w) : 1 - ss(0.6, 0.78, w); P.y = -0.05; P.sx = 0.16 - h * 0.14; P.sy = -0.25 * h; P.aL = -1.35; P.eL = -0.35; P.azL = -0.15; P.aR = -1.05 - h * 1.1; P.eR = -0.45 - h * 1.05; P.wr = 0.5 - h * 0.7; stand(P, 0.14, -0.16); level(P); return P; }
      // searching or repairing: bent over it, both hands busy
      P.y = -0.12; P.pz = -0.06; P.px = 0.14; P.sx = 0.45; P.hx = 0.05; P.sy = S(t * 2.3) * 0.12; P.aL = -1.05 + S(t * 8) * 0.24; P.aR = -1.05 - S(t * 8 + 1) * 0.24; P.eL = -0.65 - C(t * 8) * 0.2; P.eR = -0.65 + C(t * 8 + 1) * 0.2; stand(P, 0.14, -0.1); return P;
    }
    const run = kind === 'runner', big = kind === 'butcher', o1 = S(ph * 7), o2 = C(ph * 5), hunt = mv === 2; P.sx = (run ? 0.34 : big ? 0.14 : 0.2) + br * 0.03; P.hz = 0.24 * o1; P.hy = S(t * 0.7 + ph) * 0.22;
    P.aL = -0.28 - 0.18 * o1; P.aR = -0.12 + 0.12 * o2; P.eL = -0.5; P.eR = -0.3; P.azL = 0.14; P.azR = -0.14;
    const grab = () => { P.aL = -1.4 + S(t * 3 + ph) * 0.16; P.aR = -1.22 + S(t * 2.6 + ph * 2) * 0.16; P.eL = -0.3 + S(t * 4.1 + ph) * 0.15; P.eR = -0.4; };
    if (a === 'idle') { const k = S(t * 0.55 + ph); P.y = -0.04; P.x = 0.03 * k; P.pr = 0.05 * k; P.sz = 0.08 * k; P.hz += 0.06 * k; if (hunt && !big) grab(); stand(P, 0.07 * o2, -0.07 * o2); return P; }
    if (a === 'walk') {
      if (run) { P.px = 0.14; const hz = P.hz; stride(P, u, { step: stepOf(sp), lift: 0.2, sway: 0.03, twist: 0.24 }); const c = C(TAU * u); P.aL = -0.95 + c * 0.55; P.aR = -0.95 - c * 0.55; P.eL = P.eR = -0.55; P.azL = 0.35; P.azR = -0.35; P.hz = hz; level(P); P.hz = hz; return P; }
      // The dead lurch: one leg drags, the trunk falls over the good one and the head follows late.
      const lame = big ? 0.25 : 0.55 + 0.4 * Math.abs(o1), hz = P.hz, hy = P.hy; stride(P, u, { step: stepOf(sp), lift: big ? 0.07 : 0.06, sway: big ? 0.055 : 0.04, twist: 0.12, drag: lame }); const c = C(TAU * u - 0.6); P.sz += 0.1 * c * (0.5 + lame); P.sx += 0.06 * S(2 * TAU * u); if (hunt && !big) grab(); else { P.aL += c * 0.22; P.aR -= c * 0.14; }
      P.hz = hz + 0.13 * C(TAU * u - 1.3); P.hy = hunt ? 0 : hy; P.hx = -P.sx * 0.5 + 0.06 * S(2 * TAU * u - 0.8); return P;
    }
    if (a === 'wind') { P.y = -0.07; P.pz = -0.06; P.sx = -0.2; P.hx = -0.15; P.aL = P.aR = lerp(-1.4, big ? -2.95 : -2.5, ss(0, 0.7, q)); P.eL = P.eR = -0.6; P.sy = 0.12 * S(t * 24); stand(P, 0.14, -0.2); return P; }
    if (a === 'bite') { P.y = -0.1; P.pz = 0.1; P.px = 0.14; P.sx = 0.52; P.hx = -0.35; P.aL = -1.3; P.aR = -1.2; P.eL = P.eR = -0.2; P.azL = -0.12; P.azR = 0.12; stand(P, 0.3, -0.24); P.fR += 0.45; return P; }
    P.y = -0.07; P.pz = -0.07; P.sx = -0.35; P.hx = -0.35; P.sy = 0.45; P.sz = 0.15; P.aL = -0.4; P.aR = 0.55; P.azL = 0.8; P.azR = -0.7; P.eL = -0.7; P.eR = -0.5; stand(P, 0.14, -0.32); return P;
  }
  const stepOf = v => clamp(0.28 + 0.215 * v + 0.25 * Math.max(0, v - 3.2), 0.24, 1.7);
  /* The body between poses: how far it really moved sets the stride, legs turn to where it is going while the chest keeps
     facing its target, and it leans into starts, stops and corners. */
  function act(r, kind, a, q, t, ph, mv, dt, rate) {
    const o = r.o, k = o.scale.x, x = o.position.x, z = o.position.z, yw = o.rotation.y, L = r.live || (r.live = { x, z, yw, v: 0, lean: 0, bank: 0, rel: 0, u: ph % 1, a, since: 1 }); if (dt <= 0) { if (!r.age) r.pose(poseOf(kind, a, q, t, ph, mv, L.u, 0), 1); r.age = 1; return; } r.age = 1;
    let dx = x - L.x, dz = z - L.z, d = Math.hypot(dx, dz); if (d > 1.5) { d = dx = dz = 0; } L.x = x; L.z = z;
    const moving = a === 'walk' || a === 'run' || a === 'sneak' && mv, v0 = L.v, e = Math.min(1, dt * 9); L.v = lerp(L.v, d / dt / k, e); let rel = 0, back = 1;
    if (moving && d > 0.002) { rel = (Math.atan2(dx, dz) - yw) % TAU; if (rel > Math.PI) rel -= TAU; if (rel < -Math.PI) rel += TAU; if (Math.abs(rel) > 1.9) { back = -1; rel -= Math.sign(rel) * Math.PI; } } L.rel = lerp(L.rel, kind === 'player' || kind.startsWith('guard') ? clamp(rel, -1.2, 1.2) : 0, Math.min(1, dt * 10));
    const sp = Math.max(0.5, L.v); if (moving) L.u = frac(L.u + back * d / k / (2 * stepOf(sp)) + 1);
    let w = (yw - L.yw) % TAU; if (w > Math.PI) w -= TAU; if (w < -Math.PI) w += TAU; L.yw = yw; L.lean = lerp(L.lean, clamp((L.v - v0) / dt * 0.022 * back, -0.16, 0.16), e); L.bank = lerp(L.bank, clamp(-w / dt * L.v * 0.011, -0.16, 0.16), e);
    const P = poseOf(kind, a, q, t, ph, mv, L.u, sp); P.sx = (P.sx || 0) + L.lean; P.sz = (P.sz || 0) + L.bank; if (moving) { P.py = (P.py || 0) + L.rel; P.sy = (P.sy || 0) - L.rel * 0.85; P.hy = (P.hy || 0) - L.rel * 0.15; }
    if (L.a !== a) { L.a = a; L.since = 0; } L.since += dt; r.pose(P, rate, moving ? Math.max(rate, ss(0, 0.22, L.since)) : rate);
  }
  // Knees go first, then the body tips over them, lands, and settles.
  function fallPose(k, side) { const b = ss(0, 0.42, k), e = ss(0.28, 0.86, k), bump = S(clamp((k - 0.84) / 0.16, 0, 1) * Math.PI) * 0.05, P = { y: lerp(-0.34 * b, -0.73, e) + bump, pz: -0.05 * b * (1 - e), px: side * 1.48 * e, sx: lerp(0.3 * b * side, -0.05, e), sy: 0.25 * b, aL: lerp(-0.7 * b, side > 0 ? -2.3 : 0.3, e), aR: lerp(0.2 * b, side > 0 ? -0.5 : -0.2, e), azL: lerp(0.3 * b, 0.9, e), azR: lerp(-0.35 * b, -1, e), eL: -0.5 * b, eR: -0.9 * b, hx: lerp(0.4 * b, side * -0.2, e), hz: 0.5 * e }; const c = b * (1 - e); P.tL = lerp(-0.85 * c, side > 0 ? 0.1 : -0.25, e); P.tR = lerp(-0.55 * c, 0.12, e); P.kL = 1.6 * c + 0.25 * e; P.kR = 1.45 * c + 0.1 * e; P.fL = P.fR = -0.5 * c + 0.5 * e; P.tzL = 0.22 * e; P.tzR = -0.18 * e; return P; }

  /* ---------- furniture and street models: x,z is the footprint corner, sizes in tiles ---------- */
  const MODEL = {
    homebed(g, v) { const q = ['#5d7ea6', '#a05a68', '#6f8f62'][v]; g.box(0.06, 0, 0.02, 0.94, 0.75, 0.1, '#6b4a30').box(0.06, 0.12, 0.1, 0.94, 0.4, 1.95, '#cfc8b4').box(0.05, 0.3, 0.7, 0.95, 0.47, 1.96, q).box(0.16, 0.4, 0.16, 0.84, 0.52, 0.55, '#efe9d8').box(0.06, 0, 1.9, 0.94, 0.5, 1.98, '#6b4a30'); },
    wardrobe(g) { g.box(0.06, 0, 0.05, 0.94, 1.85, 0.7, '#7a5232', '#94683f').box(0.1, 0.12, 0.7, 0.48, 1.75, 0.74, '#8d6340').box(0.52, 0.12, 0.7, 0.9, 1.75, 0.74, '#8d6340').box(0.43, 0.85, 0.74, 0.46, 1.02, 0.78, '#d8b45e'); },
    shelf(g) { g.box(0.05, 0, 0.05, 1.95, 1.7, 0.15, '#5f4329').box(0.05, 0, 0.15, 0.12, 1.7, 0.6, '#6f5033').box(1.88, 0, 0.15, 1.95, 1.7, 0.6, '#6f5033'); for (let i = 0; i < 4; i++) { g.box(0.1, 0.1 + i * 0.5, 0.15, 1.9, 0.15 + i * 0.5, 0.6, '#7d5c3c'); for (let k = 0; k < 9; k++) if (i < 3) g.box(0.2 + k * 0.18, 0.15 + i * 0.5, 0.25, 0.33 + k * 0.18, 0.4 + i * 0.5 + (k % 3) * 0.04, 0.5, ['#8a3a34', '#3f6070', '#b39a58', '#56704a'][(k + i) % 4]); } },
    table(g) { g.box(0.1, 0.66, 0.1, 1.9, 0.75, 0.9, '#8a6238', '#a3774a'); for (const x of [0.15, 1.75]) for (const z of [0.15, 0.78]) g.box(x, 0, z, x + 0.1, 0.66, z + 0.1, '#6b4a2c'); g.prism(0.7, 0.5, 0.75, 0.98, 0.05, 0.03, 6, '#5f8f74').box(1.1, 0.75, 0.3, 1.4, 0.77, 0.6, '#d8d0b8'); },
    sofa(g, v) { const q = ['#8a4450', '#56764e', '#4c6480'][v], k = ['#a05a64', '#6b8c60', '#607a98'][v]; g.box(0.05, 0.08, 0.05, 1.95, 0.4, 0.9, q).box(0.05, 0.4, 0.05, 1.95, 0.85, 0.32, q, k).box(0.05, 0.4, 0.3, 0.3, 0.62, 0.92, q, k).box(1.7, 0.4, 0.3, 1.95, 0.62, 0.92, q, k).box(0.32, 0.4, 0.3, 0.99, 0.52, 0.9, k).box(1.01, 0.4, 0.3, 1.68, 0.52, 0.9, k); },
    fridge(g) { g.box(0.1, 0, 0.06, 0.9, 1.75, 0.78, '#d4dad8', '#eef2ee').box(0.1, 1.15, 0.78, 0.9, 1.72, 0.83, '#e6ebe8').box(0.1, 0.06, 0.78, 0.9, 1.1, 0.83, '#e6ebe8').box(0.17, 0.8, 0.83, 0.21, 1.02, 0.88, '#8a9290').box(0.45, 1.3, 0.83, 0.62, 1.5, 0.845, '#c05040'); },
    sink(g) { g.box(0.05, 0, 0.05, 0.95, 0.85, 0.75, '#b8b09a', '#dcdcd2').box(0.25, 0.86, 0.2, 0.75, 0.87, 0.6, '#6f7a7c').box(0.47, 0.86, 0.1, 0.53, 1.1, 0.16, '#a8b0b0'); },
    cabinet(g) { g.box(0.05, 0, 0.05, 0.95, 1.3, 0.6, '#c6cfc8', '#dfe5de').box(0.1, 0.08, 0.6, 0.48, 1.22, 0.64, '#d6ded6').box(0.52, 0.08, 0.6, 0.9, 1.22, 0.64, '#d6ded6').box(0.24, 0.7, 0.64, 0.34, 0.98, 0.655, '#b4333a').box(0.15, 0.79, 0.64, 0.43, 0.89, 0.655, '#b4333a'); },
    dumpster(g, v) { const q = ['#2f6f9a', '#2f7a56', '#2f6f9a'][v]; g.box(0.08, 0.1, 0.1, 1.92, 0.95, 0.95, q).box(0.04, 0.95, 0.05, 0.98, 1.05, 1, '#26323a').box(1.02, 0.95, 0.05, 1.96, 1.05, 1, '#26323a').box(0.04, 0.55, 0.02, 1.96, 0.65, 1, q); },
    lamp(g) { g.prism(0.5, 0.5, 0, 0.3, 0.13, 0.09, 6, '#33383e').prism(0.5, 0.5, 0.3, 4.3, 0.055, 0.04, 6, '#454b52').box(0.46, 4.25, 0.46, 1.5, 4.33, 0.54, '#454b52').box(1.1, 4.16, 0.36, 1.65, 4.3, 0.64, '#383d44'); },
    grave(g, v) { const q = ['#8f958e', '#7e857f', '#9a9a8c'][v]; if (v === 1) g.box(0.44, 0, 0.4, 0.56, 1.05, 0.52, q).box(0.24, 0.66, 0.4, 0.76, 0.78, 0.52, q); else g.box(0.2, 0, 0.36, 0.8, 0.12, 0.64, '#6f756e').box(0.25, 0.12, 0.42, 0.75, 0.72, 0.56, q).prism(0.5, 0.49, 0.72, 0.84, 0.25, 0.14, 8, q, { fz: 0.28 }); },
    tent(g, v) { const q = ['#c98a3e', '#4d7fa0', '#6f8f44'][v], d = ['#a06a2c', '#3b6580', '#566f34'][v], P = (x, y, z) => V(x, y, z); g.quad(P(0.05, 0, 1.95), P(1, 1.5, 1.95), P(1, 1.5, 0.05), P(0.05, 0, 0.05), q); g.quad(P(1.95, 0, 0.05), P(1, 1.5, 0.05), P(1, 1.5, 1.95), P(1.95, 0, 1.95), d); g.quad(P(0.05, 0, 0.05), P(1, 1.5, 0.05), P(1, 1.5, 0.05), P(1.95, 0, 0.05), d); g.quad(P(0.05, 0, 1.95), P(0.6, 0, 1.95), P(1, 1.5, 1.95), P(1, 1.5, 1.95), q); g.quad(P(1.4, 0, 1.95), P(1.95, 0, 1.95), P(1, 1.5, 1.95), P(1, 1.5, 1.95), q); g.quad(P(0.6, 0, 1.8), P(1.4, 0, 1.8), P(1, 1.4, 1.8), P(1, 1.4, 1.8), '#14120f'); },
    pond(g) { const N = 22, P = (a, k, y) => V(3.5 + C(a) * 3.35 * k, y, 2 + S(a) * 1.85 * k); for (let i = 0; i < N; i++) { const a = i / N * TAU, b = (i + 1) / N * TAU, w = 0.97 + 0.03 * S(i * 2.7), c = V(3.5, 0.045, 2); g.quad(c, P(b, 0.94, 0.045), P(a, 0.94, 0.045), c, '#3f7289'); if (i % 4 === 1) g.box(3.5 + C(a) * 1.9 - 0.25, 0.046, 2 + S(a) * 1.05, 3.5 + C(a) * 1.9 + 0.3, 0.05, 2.05 + S(a) * 1.05, '#7fb0c0'); g.quad(P(b, 1.04, 0.02), P(b, 0.9, 0.05), P(a, 0.9, 0.05), P(a, 1.04, 0.02), '#6b6044'); if (i % 3) g.prism(3.5 + C(a) * 3.3 * w, 2 + S(a) * 1.82 * w, 0, 0.1 + (i % 4) * 0.05, 0.17, 0.1, 6, ['#7d7f78', '#8f918a', '#6c6e68'][i % 3]); else for (let k = 0; k < 4; k++) g.box(3.5 + C(a) * 3.1 + k * 0.07, 0, 2 + S(a) * 1.7 + (k % 2) * 0.09, 3.52 + C(a) * 3.1 + k * 0.07, 0.55 + k * 0.1, 2.02 + S(a) * 1.7 + (k % 2) * 0.09, '#6f8a3c'); } },
    fire(g) { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; g.prism(0.5 + C(a) * 0.36, 0.5 + S(a) * 0.36, 0, 0.17, 0.11, 0.07, 5, '#77736b'); } g.box(0.2, 0.05, 0.45, 0.8, 0.14, 0.55, '#3a2418').box(0.45, 0.1, 0.2, 0.55, 0.19, 0.8, '#4a2e1c'); },
  };
  function car(g, paint, type, rust) {
    const dark = '#1b2026', P = (x, y, z) => V(x, y, z), glass = '#2c3a46'; g.jit = rust ? 0.35 : 0.06;
    for (const x of [0.62, 2.38]) for (const z of [0.3, 1.7]) { const k = g.m; g.m = new H3.Matrix4().multiplyMatrices(k, new H3.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, 0.27, z)); g.prism(0, 0, -0.12, 0.12, 0.27, 0.27, 10, '#17181c', { both: 1, top: '#60646a' }); g.m = k; }
    g.box(0.08, 0.26, 0.26, 2.92, 0.62, 1.74, paint).box(0.02, 0.28, 0.24, 0.12, 0.46, 1.76, '#8a8c8c').box(2.88, 0.28, 0.24, 2.98, 0.46, 1.76, '#8a8c8c').box(2.9, 0.46, 0.36, 2.95, 0.58, 0.64, rust ? '#8c8c80' : '#fff0b8').box(2.9, 0.46, 1.36, 2.95, 0.58, 1.64, rust ? '#8c8c80' : '#fff0b8').box(0.05, 0.46, 0.34, 0.1, 0.56, 0.6, '#a02024').box(0.05, 0.46, 1.4, 0.1, 0.56, 1.66, '#a02024');
    const cab = (x0, x1, y1, s) => { const a = 0.34, b = 1.66, i = 0.1, A = [P(x0, 0.62, a), P(x1, 0.62, a), P(x1, 0.62, b), P(x0, 0.62, b)], U = [P(x0 + s * 0.7, y1, a + i), P(x1 - s, y1, a + i), P(x1 - s, y1, b - i), P(x0 + s * 0.7, y1, b - i)]; g.quad(A[3], A[2], U[2], U[3], glass); g.quad(A[1], A[0], U[0], U[1], glass); g.quad(A[2], A[1], U[1], U[2], '#3a4c5a'); g.quad(A[0], A[3], U[3], U[0], glass); g.quad(U[3], U[2], U[1], U[0], paint); const m = (x0 + x1) / 2; g.box(m - 0.04, 0.62, b - 0.06, m + 0.04, y1, b - 0.02, paint).box(m - 0.04, 0.62, a + 0.02, m + 0.04, y1, a + 0.06, paint); };
    if (type === 1) { cab(1.05, 2.2, 1.2, 0.3); g.box(0.12, 0.62, 0.3, 1.0, 0.84, 0.38, paint).box(0.12, 0.62, 1.62, 1.0, 0.84, 1.7, paint).box(0.1, 0.62, 0.3, 0.18, 0.84, 1.7, paint).box(0.2, 0.62, 0.4, 1.0, 0.64, 1.6, dark); }
    else if (type === 2) { cab(0.2, 2.5, 1.5, 0.28); } else cab(0.55, 2.25, 1.12, 0.38); g.jit = 0;
  }
  const WRECKS = ['#8c9a9e', '#c2ac78', '#5f7458', '#8a4a3a', '#4d5f78'];

  /* ---------- the world ---------- */
  function build(G) {
    textures(); materials(); if (W) drop(); const m = G.m, I = (x, y) => y * m.W + x, rnd = Logic.rng(m.seed + 11), sn = G.snowAt, R = (a, b) => a + rnd() * (b - a), GR = Logic.GROUND;
    scene = new H3.Scene(); W = { G, root: scene, houses: [], doors: [], rigs: new Map(), bodies: [], own: [], dirtyT: 0, items: new Map(), npc: [], icons: new Map() };
    const add = (geo, mt, cast, recv, par) => { const o = new H3.Mesh(geo, mt); o.castShadow = !!cast; o.receiveShadow = recv !== false; (par || scene).add(o); W.own.push(geo); return o; };
    // Ground: the painted squares near the player, so blood lands on them exactly as drawn. Under it, plain earth out to the horizon.
    W.tiles = new Map(); { const g = new Geo(); g.quad(V(0, 0, Art.CH), V(Art.CH, 0, Art.CH), V(Art.CH, 0, 0), V(0, 0, 0), '#fff', [[0, 0], [1, 0], [1, 1], [0, 1]]); W.tileGeo = g.done(); W.own.push(W.tileGeo); }
    const og = new Geo(), plain = (x0, y0, x1, y1, h, snow) => og.quad(V(x0, h, y1), V(x1, h, y1), V(x1, h, y0), V(x0, h, y0), snow ? '#dfe5f0' : '#56652f'); plain(-40, -40, m.W + 40, m.H + 40, -0.03, sn(2, 2)); for (const z of m.zones || []) if (sn(z.x + 4, z.y + 4) !== sn(2, 2)) plain(z.x - 4, z.y ? z.y : -40, z.x + z.w > m.W - 5 ? m.W + 40 : z.x + z.w + 4, z.y ? m.H + 40 : z.h + 4, -0.02, sn(z.x + 4, z.y + 4)); add(og.done(), M.flat);

    /* houses */
    const ROOF = ['#4a4f58', '#7a3b33', '#5a4636', '#8c4a34'], WALLC = ['#ffffff', '#a9bfe0', '#f2ecd8', '#e8d49a'], CUT = 1.3;
    for (const h of m.houses) {
      const brick = h.style === 0 || h.style === 3 && h.id % 2 === 0, tall = h.style === 0, top = tall ? 4.5 : 2.7, lowO = new Geo(), lowI = new Geo(), hiO = new Geo(), hiI = new Geo(), roof = new Geo(), lit = h.lit, oc = brick ? '#ffffff' : WALLC[h.style], ic = ['#8a8a70', '#6f8690', '#94787a', '#8a8258'][h.id % 4], cap = '#8d8a88', glow = new Geo(), caps = new Geo(), g0 = { x: h.x, y: h.y, w: h.w, h: h.h }, snow = sn(h.x, h.y);
      const seg = (x0, z0, x1, z1, y0, y1, hi, out) => { // out: which side is the weather side (n,s,w,e or '')
        const A = hi ? hiO : lowO, B = hi ? hiI : lowI, f = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], q = (a, b, side) => (out.includes(side) ? A : B).quad(V(f[a][0], y0, f[a][1]), V(f[b][0], y0, f[b][1]), V(f[b][0], y1, f[b][1]), V(f[a][0], y1, f[a][1]), out.includes(side) ? oc : ic);
        q(3, 2, 's'); q(1, 0, 'n'); q(2, 1, 'e'); q(0, 3, 'w'); (y1 === CUT ? caps : B).quad(V(x0, y1, z1), V(x1, y1, z1), V(x1, y1, z0), V(x0, y1, z0), cap);
      };
      for (let y = h.y; y < h.y + h.h; y++) for (let x = h.x; x < h.x + h.w; x++) {
        const c = m.g[I(x, y)]; if (c === 1) continue; const E = (x === h.x ? 'w' : '') + (x === h.x + h.w - 1 ? 'e' : '') + (y === h.y ? 'n' : '') + (y === h.y + h.h - 1 ? 's' : ''), vert = E ? /[we]/.test(E) && E.length === 1 : true, t = 0.62; let x0 = x, x1 = x + 1, z0 = y, z1 = y + 1;
        if (!E) { x0 = x + 0.32; x1 = x + 0.68; } else if (E.length === 1) { if (E === 'w') x1 = x + t; if (E === 'e') x0 = x + 1 - t; if (E === 'n') z1 = y + t; if (E === 's') z0 = y + 1 - t; }
        const cutY = (a, b) => { if (a < CUT) seg(x0, z0, x1, z1, a, Math.min(b, CUT), 0, E); if (b > CUT) seg(x0, z0, x1, z1, Math.max(a, CUT), b, 1, E); }, H = E ? top : 2.6;
        const trim = (a, b, w, hi, col) => { const G0 = hi ? hiI : lowI, o = 0.05; if (E === 's') G0.box(x + w, a, z1 - 0.1, x + 1 - w, b, z1 + o, col); else if (E === 'n') G0.box(x + w, a, z0 - o, x + 1 - w, b, z0 + 0.1, col); else if (E === 'e') G0.box(x1 - 0.1, a, y + w, x1 + o, b, y + 1 - w, col); else if (E === 'w') G0.box(x0 - o, a, y + w, x0 + 0.1, b, y + 1 - w, col); };
        if (c === 2) { if (H > 2.05) cutY(2.05, H); const d = m.doorAt[I(x, y)], fr = '#e8e2d0'; if (E) { trim(2.0, 2.16, -0.06, 1, fr); } W.doors.push({ d: m.doors[d], x, y, vert, mid: (vert ? (x0 + x1) / 2 : (z0 + z1) / 2), out: !!E, house: h }); continue; }
        if (m.win[I(x, y)]) {
          cutY(0, 0.75); cutY(1.75, H); const fr = '#eee8d6', s = 0.1; const post = (a, b, c0, d0) => { lowI.box(a, 0.75, b, c0, CUT, d0, fr); hiI.box(a, CUT, b, c0, 1.75, d0, fr); };
          if (vert) { post(x0, y, x1, y + s); post(x0, y + 1 - s, x1, y + 1); post((x0 + x1) / 2 - 0.04, y + 0.46, (x0 + x1) / 2 + 0.04, y + 0.54); } else { post(x, z0, x + s, z1); post(x + 1 - s, z0, x + 1, z1); post(x + 0.46, (z0 + z1) / 2 - 0.04, x + 0.54, (z0 + z1) / 2 + 0.04); }
          trim(0.68, 0.78, -0.05, 0, fr); trim(1.72, 1.82, -0.05, 1, fr); if (lit) { if (vert) glow.box((x0 + x1) / 2 - 0.01, 0.78, y + 0.1, (x0 + x1) / 2 + 0.01, 1.74, y + 0.9, '#fff'); else glow.box(x + 0.1, 0.78, (z0 + z1) / 2 - 0.01, x + 0.9, 1.74, (z0 + z1) / 2 + 0.01, '#fff'); }
        } else cutY(0, H);
        if (E.length === 1 && tall && (vert ? y : x) % 2 === 0 || E.length === 1 && !tall && m.win[I(x, y)] && false) { trim(2.95, 3.95, 0.12, 1, '#eee8d6'); trim(3.03, 3.87, 0.2, 1, '#26323e'); const G0 = hiI, o = 0.075, k = '#eee8d6'; if (E === 's') G0.box(x + 0.47, 3.03, z1, x + 0.53, 3.87, z1 + o, k).box(x + 0.2, 3.42, z1, x + 0.8, 3.48, z1 + o, k); if (E === 'e') G0.box(x1, 3.03, y + 0.47, x1 + o, 3.87, y + 0.53, k).box(x1, 3.42, y + 0.2, x1 + o, 3.48, y + 0.8, k); }
      }
      const X0 = h.x - 0.35, X1 = h.x + h.w + 0.35, Z0 = h.y - 0.35, Z1 = h.y + h.h + 0.35, rc = snow ? '#eef2fb' : ROOF[h.style];
      if (tall) { roof.box(h.x + 0.3, top - 0.35, h.y + 0.3, h.x + h.w - 0.3, top - 0.2, h.y + h.h - 0.3, snow ? '#e6ebf6' : '#5b6270'); const p = '#cfc8b8'; roof.box(X0 + 0.2, top, Z0 + 0.2, X1 - 0.2, top + 0.25, h.y + 0.4, p).box(X0 + 0.2, top, h.y + h.h - 0.4, X1 - 0.2, top + 0.25, Z1 - 0.2, p).box(X0 + 0.2, top, h.y + 0.4, h.x + 0.4, top + 0.25, h.y + h.h - 0.4, p).box(h.x + h.w - 0.4, top, h.y + 0.4, X1 - 0.2, top + 0.25, h.y + h.h - 0.4, p).box(h.x + 2, top - 0.2, h.y + 2, h.x + 3.6, top + 0.7, h.y + 3.2, '#8b9092').box(h.x + h.w - 4, top - 0.2, h.y + 2, h.x + h.w - 3, top + 0.35, h.y + 3, '#747a7c'); }
      else { const mid = (Z0 + Z1) / 2, pk = top + (Z1 - Z0) * 0.27, L = Math.hypot(mid - Z0, pk - top) / 2, w = (X1 - X0) / 2, e = top - 0.12; roof.quad(V(X0, e, Z1), V(X1, e, Z1), V(X1, pk, mid), V(X0, pk, mid), rc, [[0, 0], [w, 0], [w, L], [0, L]]); roof.quad(V(X1, e, Z0), V(X0, e, Z0), V(X0, pk, mid), V(X1, pk, mid), rc, [[0, 0], [w, 0], [w, L], [0, L]]);
        hiI.quad(V(X0, e - 0.14, Z1), V(X1, e - 0.14, Z1), V(X1, e + 0.02, Z1), V(X0, e + 0.02, Z1), '#d9d3c2'); for (const [x, s] of [[h.x + 0.02, -1], [h.x + h.w - 0.02, 1]]) { const a = V(x, top - 0.05, h.y), b = V(x, top - 0.05, h.y + h.h), p = V(x, pk - 0.12, mid); if (s > 0) hiO.quad(b, a, p, p, oc); else hiO.quad(a, b, p, p, oc); const d = x + s * 0.35; for (const [z, k] of [[Z0, 1], [Z1, -1]]) { const q = [V(d, e - 0.12, z), V(d, pk - 0.12, mid), V(d, pk + 0.02, mid), V(d, e + 0.02, z)]; if (s * k < 0) q.reverse(); hiI.quad(...q, '#d9d3c2'); } }
        const cx = h.x + h.w * 0.72; hiI.box(cx, top, mid - 1.4, cx + 0.7, pk + 0.7, mid - 0.7, '#8a4a3a', '#5e332a'); }
      const wm = brick ? M.brick : M.siding, hi = new H3.Group(); scene.add(hi); add(lowO.done(), wm, 1); add(lowI.done(), M.flatCut, 1); add(caps.done(), M.flatCut, 0, false); const parts = [add(hiO.done(), wm, 1, 1, hi), add(hiI.done(), M.flatCut, 1, 1, hi), add(roof.done(), tall ? M.flatCut : M.roof, 1, 1, hi)]; if (glow.p.length) add(glow.done(), M.glow, 0, false);
      W.houses.push({ h: g0, parts, mats: parts.map(p => p.material), open: false });
    }
    for (const q of W.doors) { const g = new Geo(), c = q.out ? ['#4f8f86', '#b04a3c', '#e0dac8', '#5b6f9a'][q.house.id % 4] : '#a9825a'; g.box(0, 0.02, -0.05, 0.92, 2.02, 0.05, c).box(0.14, 1.15, -0.065, 0.78, 1.8, 0.065, q.out ? '#3a4c56' : '#8d6a46').box(0.78, 0.9, -0.1, 0.84, 1, 0.1, '#d8b45e'); q.o = add(g.done(), M.flatCut, 1); q.bar = [0.45, 1.05, 1.6].map((y, i) => { const b = new Geo(), z = 0.07; b.box(-0.08, y, -z - 0.05, 1, y + 0.17, -z, i % 2 ? '#9a7446' : '#b08850').box(-0.08, y + 0.03, z, 1, y + 0.2, z + 0.05, i % 2 ? '#b08850' : '#9a7446'); const o = add(b.done(), M.flatCut, 1, 1, q.o); o.rotation.z = (i - 1) * 0.05; o.visible = false; return o; }); if (q.vert) { q.o.position.set(q.mid, 0, q.y + 0.96); q.base = Math.PI / 2; } else { q.o.position.set(q.x + 0.04, 0, q.mid); q.base = 0; } }

    /* props, trees, grass */
    const Q = 15, chunk = {}, pen = (kind, x, z) => { const k = kind + Math.floor(x / Q) + '_' + Math.floor(z / Q); if (!chunk[k]) { chunk[k] = new Geo(); chunk[k].kind = kind; if (kind === 'solid') chunk[k].jit = 0.05; } return chunk[k]; };
    let solid, bark, leaf, needle; const use = (x, z) => { solid = pen('solid', x, z); solid.m = null; bark = pen('bark', x, z); leaf = pen('leaf', x, z); needle = pen('needle', x, z); };
    const card = (g, x, y, z, s, col, cx, cy, cz) => { const a = R(0, TAU), b = R(-0.7, 0.7), u = V(C(a) * s, 0, S(a) * s), v = V(S(b) * -S(a) * s, C(b) * s, S(b) * C(a) * s), p = V(x, y, z), n = V(x - cx, (y - cy) * 1.1 + 0.35, z - cz).normalize(); g.quad(p.clone().sub(u).sub(v), p.clone().add(u).sub(v), p.clone().add(u).add(v), p.clone().sub(u).add(v), col, [[0, 0], [1, 0], [1, 1], [0, 1]], n); };
    const GREEN = [['#4f7a2c', '#6b9434', '#86a83c'], ['#5c7d2a', '#7c9a34', '#a3b044'], ['#a8571c', '#cf7a24', '#e0a03a'], ['#8a3a1c', '#b8521f', '#d47a2c']];
    function tree(x, z, big, full) {
      const snow = sn(x, z); use(x, z);      const k = rnd(), s = R(0.85, 1.2) * (big ? 1.15 : 1), n = full ? 1 : 0.6; bark.m = null;
      if (k < 0.24) { const hh = 4.6 * s; bark.prism(x, z, 0, hh * 0.5, 0.15, 0.08, 6, '#4b3526'); for (let i = 0; i < 46 * n; i++) { const t = i / (46 * n), y = 0.7 + t * (hh - 0.7), r = (1 - t) * 1.25 * s + 0.08, a = i * 2.4; card(needle, x + C(a) * r * 0.7, y, z + S(a) * r * 0.7, 0.55 * s * (1.1 - t * 0.5), snow && i % 3 === 0 ? '#e8eefa' : ['#2f5a34', '#3d6c3a', '#4d7a3e'][i % 3], x, y - 0.3, z); } return; }
      if (k < 0.34 || snow && k < 0.7) { for (let i = 0; i < 7; i++) { const a = i * 2.4; if (!i) bark.prism(x, z, 0, 2.6 * s, 0.13, 0.06, 6, '#8d8678'); else bark.prism(x, z, 1 + i * 0.24, 2.2 + i * 0.35, 0.05, 0.02, 4, '#8d8678', { dx: C(a) * 0.95, dz: S(a) * 0.95 }); } return; }
      const th = 1.5 * s, pal = GREEN[k < 0.66 ? 0 : k < 0.8 ? 1 : k < 0.92 ? 2 : 3], cy = th + 1.15 * s; bark.prism(x, z, 0, th + 0.3, 0.19 * s, 0.11, 7, '#5a4030'); for (let i = 0; i < 5; i++) { const a = i * 1.26 + k * 9; bark.prism(x, z, th * 0.75, th + 0.9 * s, 0.07, 0.03, 5, '#5a4030', { dx: C(a) * 0.8 * s, dz: S(a) * 0.8 * s }); }
      for (let i = 0; i < 74 * n; i++) { const a = i * 2.39996, v = 1 - 2 * (i + 0.5) / (74 * n), r = Math.sqrt(Math.max(0, 1 - v * v)), q = 1.15 * s * (0.72 + rnd() * 0.42), px = x + C(a) * r * q * 1.15, py = cy + v * q * 0.85, pz = z + S(a) * r * q * 1.15; card(leaf, px, py, pz, R(0.34, 0.52) * s, snow && v > 0.3 && i % 2 ? '#eef2fb' : pal[v > 0.35 ? 2 : v > -0.25 ? 1 : 0], x, cy - 0.5, z); }
    }
    let wi = 0;
    for (const o of m.props) {
      const v = o.id % 3, snow = sn(o.x, o.y); use(o.x, o.y); solid.at(o.x, 0, o.y);
      if (o.type === 'tree') tree(o.x + 0.5 + R(-0.2, 0.2), o.y + 0.5, 0, 1);
      else if (o.type === 'bush') { for (let i = 0; i < 34; i++) { const a = i * 2.4, r = R(0.1, 0.5), y = R(0.15, 0.85); card(leaf, o.x + 0.5 + C(a) * r, y, o.y + 0.5 + S(a) * r, 0.28, snow && y > 0.6 ? '#eef2fb' : GREEN[v === 2 ? 2 : v][y > 0.6 ? 2 : y > 0.35 ? 1 : 0], o.x + 0.5, 0.1, o.y + 0.5); } }
      else if (o.type === 'wreck') car(solid, WRECKS[wi++ % 5], wi % 3, 1);
      else if (o.type === 'mycar') { W.car = new H3.Group(); const g = new Geo(); g.at(0, 0, 0); car(g, '#c2452f', 1); W.car.position.set(o.x, 0, o.y); add(g.done(), M.flat, 1, 1, W.car); scene.add(W.car); }
      else if (MODEL[o.type]) { if (o.type === 'lamp' && o.x % 2) solid.at(o.x + 1, 0, o.y + 1, Math.PI); MODEL[o.type](solid, v); }
    }
    // Loose things people left behind. Only to look at: nothing here blocks the way.
    const grass = (x, y) => m.gt[I(x, y)] === GR.GRASS && m.g[I(x, y)] === 1;
    for (let k = 0; k < m.W * m.H / 60; k++) { const x = 2 + Math.floor(rnd() * (m.W - 4)), y = 2 + Math.floor(rnd() * (m.H - 4)); if (m.block[I(x, y)] || m.g[I(x, y)] !== 1 || m.gt[I(x, y)] === GR.INDOOR) continue; const t = k % 4; use(x, y); solid.at(x + R(0.3, 0.7), 0, y + R(0.3, 0.7), R(0, 6)); if (t === 0) { solid.at(x + 0.5, 0.03, y + 0.5, R(0, 6)); solid.prism(0, 0, 0, 0.16, 0.24, 0.24, 9, '#1f2024', { top: '#101114' }); } else if (t === 1) solid.box(-0.2, 0, -0.15, 0.2, 0.28, 0.15, '#96703f', '#b08a54').box(-0.21, 0.1, -0.16, 0.21, 0.14, 0.16, '#6f5230'); else if (t === 2) solid.box(-0.35, 0, -0.06, 0.35, 0.04, 0.06, '#8a6a44').box(-0.3, 0.02, 0.06, 0.4, 0.06, 0.16, '#77593a'); else solid.box(-0.08, 0, -0.05, 0.08, 0.02, 0.06, '#d8d2c0'); }
    for (const b of m.blocks) { if (!b.grave) continue; for (let x = b.x; x < b.x + b.w; x++) for (const y of [b.y, b.y + b.h - 0.1]) { use(x, y); solid.at(0, 0, 0).box(x + 0.1, 0, y, x + 0.16, 0.8, y + 0.06, '#2b2e33').box(x + 0.55, 0, y, x + 0.61, 0.8, y + 0.06, '#2b2e33').box(x, 0.6, y, x + 1, 0.65, y + 0.06, '#2b2e33'); } }
    for (const h of m.houses) { const z = h.y - 1.9; for (let x = h.x - 1; x < h.x + h.w + 1; x++) if (x > 2 && x < m.W - 3 && z > 2.5 && rnd() < 0.8 && grass(x, Math.floor(z))) { use(x, z); solid.at(0, 0, 0).box(x + 0.08, 0, z, x + 0.4, 0.85, z + 0.05, '#dcd6c6').box(x + 0.56, 0, z, x + 0.9, 0.85, z + 0.05, '#dcd6c6').box(x, 0.5, z + 0.05, x + 1, 0.58, z + 0.09, '#c4bda9'); } }
    // Woods all around the map edge.
    const way = y => (m.exits || []).some(e => Math.abs(e.y + 0.5 - y) < 4.5); for (let x = -3; x < m.W + 3; x += 1.9) for (const y of [-4.6, -2.2, 0.4, m.H - 0.6, m.H + 2, m.H + 4.6]) if (rnd() < 0.85) tree(x + R(-0.5, 0.5), y + R(-0.5, 0.5), 1); for (let y = 2; y < m.H; y += 1.9) for (const x of [-4.6, -2.2, 0.4, m.W - 0.6, m.W + 2, m.W + 4.6]) if (rnd() < 0.85 && !way(y)) tree(x + R(-0.5, 0.5), y + R(-0.5, 0.5), 1);
    for (const k in chunk) { const c = chunk[k]; if (c.p.length) add(c.done(), { solid: M.flat, bark: M.flatCut, leaf: M.leaf, needle: M.needle }[c.kind], 1); }
    { const g = new Geo(), up = V(0, 1, 0), e = 0.62, q = (a, b) => g.quad(V(-a, 0, -b), V(a, 0, b), V(a, 1, b), V(-a, 1, -b), '#fff', [[0, 0], [1, 0], [1, 1], [0, 1]], up); q(e, 0.1); q(0.12, e); const list = []; for (let y = 2; y < m.H - 2; y++) for (let x = 2; x < m.W - 2; x++) { if (!grass(x, y) || m.block[I(x, y)]) continue; const t = m.tall[I(x, y)]; if (t) for (let k = 0; k < 4; k++) list.push([x + R(0, 1), y + R(0, 1), R(0.85, 1.25), 1]); else if (rnd() < 0.5) list.push([x + R(0, 1), y + R(0, 1), R(0.2, 0.42), 0]); }
      const geo = g.done(), mx = new H3.Matrix4(), qt = new H3.Quaternion(), cl = new H3.Color(), by = {}; W.own.push(geo); W.grass = []; for (const q of list) { const k = Math.floor(q[0] / Q) + '_' + Math.floor(q[1] / Q); (by[k] || (by[k] = [])).push(q); }
      for (const k in by) { const im = new H3.InstancedMesh(geo, M.grass, by[k].length); by[k].forEach(([x, y, s, t], i) => { const snow = sn(x, y); mx.compose(V(x, 0, y), qt.setFromAxisAngle(up, R(0, 6)), V(t ? 1 : 0.8, s, t ? 1 : 0.8)); im.setMatrixAt(i, mx); cl.set(t ? snow ? ['#d8c68c', '#e4d49a', '#c2b474'][i % 3] : ['#d8be50', '#b5b748', '#e6c95f', '#9fab46'][i % 4] : snow ? '#dfe0d0' : ['#8fa242', '#a2b04a', '#b0a548'][i % 3]); im.setColorAt(i, cl); }); im.computeBoundingSphere(); im.receiveShadow = true; scene.add(im); W.grass.push(im); } }

    /* people at the camp */
    if (m.fire) { (G.camp || []).forEach((n, i) => { const r = new Rig(n.who), fx = n.f.x + 0.5, fz = n.f.y + 0.5; r.o.position.set(n.x / T, 0, n.y / T); r.o.rotation.y = Math.atan2(fx - n.x / T, fz - n.y / T); scene.add(r.o); W.npc.push({ n, r }); }); const fl = []; for (const c of Art.props.fire) { const t = new H3.CanvasTexture(c); t.magFilter = t.minFilter = H3.NearestFilter; t.generateMipmaps = false; t.colorSpace = H3.SRGBColorSpace; fl.push(t); } W.fl = fl; const flame = () => { const f = new H3.Sprite(new H3.SpriteMaterial({ map: fl[0], transparent: true })); f.scale.set(1.5, 1.95, 1); scene.add(f); return f; }; W.flame = flame(); W.burn = Array.from({ length: 15 }, flame); W.own.push(...fl); }

    /* lights */
    W.hemi = new H3.HemisphereLight('#8aa0ff', '#4a4440', 1); W.sun = new H3.DirectionalLight('#ffb765', 3); W.sun.castShadow = true; const sc = W.sun.shadow; sc.mapSize.set(2048, 2048); Object.assign(sc.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 90 }); sc.bias = -0.0006; sc.normalBias = 0.03; scene.add(W.hemi, W.sun, W.sun.target);
    const spot = (c, ang, dist, size) => { const s = new H3.SpotLight(c, 0, dist, ang, 0.45, 1.1); s.castShadow = true; s.shadow.mapSize.set(size, size); s.shadow.camera.near = 0.25; s.shadow.bias = -0.002; s.shadow.normalBias = 0.03; scene.add(s, s.target); return s; };
    W.torch = spot('#ffe9a8', 0.5, 15, 1024); W.door = spot('#ffa23c', 0.85, 17, 1024); W.glow = new H3.PointLight('#ffd9a0', 0, 5, 1.4); W.fireL = new H3.PointLight('#ff7a28', 0, 13, 1.25); W.lamps = [0, 1, 2].map(() => new H3.PointLight('#ffc27a', 0, 11, 1.3)); scene.add(W.glow, W.fireL, ...W.lamps);
    scene.fog = new H3.Fog('#000', 34, 62);
    W.blood = new H3.InstancedMesh(new H3.BufferGeometry().copy(new Geo().box(-0.5, -0.5, -0.5, 0.5, 0.5, 0.5, '#fff').done()), M.flat, 160); W.blood.frustumCulled = false; W.blood.instanceMatrix.setUsage(H3.DynamicDrawUsage); W.blood.setColorAt(0, new H3.Color('#900')); scene.add(W.blood);
    uniform.uHit.value = V(0, 0, 0); uniform.uP.value = V(0, 0, 0);
  }
  function drop() { for (const o of W.own) o.dispose(); for (const q of W.tiles.values()) { q.tex.dispose(); q.mat.dispose(); } for (const o of W.icons.values()) o.dispose(); for (const q of W.grass || []) q.dispose(); W.blood.geometry.dispose(); W.blood.dispose(); for (const l of [W.sun, W.torch, W.door]) l.shadow.dispose(); for (const r of W.rigs.values()) r.mesh.skeleton.dispose(); for (const b of W.bodies) b.r.mesh.skeleton.dispose(); for (const n of W.npc) n.r.mesh.skeleton.dispose(); W = null; }

  /* ---------- drawing a frame ---------- */
  function init(c) {
    if (gl || dead) return !dead; canvas = c;
    try { gl = new H3.WebGLRenderer({ canvas: c, antialias: false, powerPreference: 'high-performance' }); } catch (e) { dead = true; return false; }
    gl.shadowMap.enabled = true; gl.shadowMap.type = H3.PCFShadowMap; cam = new H3.PerspectiveCamera(FOV, 1, 4, 90); size(VW, VH);
    c.addEventListener('webglcontextlost', e => e.preventDefault()); return true;
  }
  let dist = 28;
  function size(w, h) { VW = w; VH = h; if (!gl) return; gl.setPixelRatio(1); gl.setSize(w, h, false); cam.aspect = w / h; const t = Math.tan(FOV * Math.PI / 360); dist = Math.max(10.6 / (2 * t), 9.4 / (2 * t * cam.aspect)); cam.updateProjectionMatrix(); }
  const tv = { v: null }, mix = (a, b, t) => new H3.Color(a).lerp(new H3.Color(b), t);
  function project(x, y, h) { const v = (tv.v || (tv.v = V(0, 0, 0))).set(x / T, (h || 0), y / T).project(cam); return [Math.round((v.x + 1) / 2 * VW), Math.round((1 - v.y) / 2 * VH)]; }
  function pick(px, py) { const v = V(px / VW * 2 - 1, 1 - py / VH * 2, 0.5).unproject(cam).sub(cam.position).normalize(), t = (1 - cam.position.y) / v.y; return [(cam.position.x + v.x * t) * T, (cam.position.z + v.z * t) * T]; }
  const face = a => Math.PI / 2 - a;
  function rigFor(z) { let r = W.rigs.get(z); if (!r) { r = new Rig(z.look || z.skin || z.who); r.o.rotation.y = face(z.a); scene.add(r.o); W.rigs.set(z, r); } return r; }
  function turn(o, a, k) { let d = (face(a) - o.rotation.y) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; o.rotation.y += d * k; }
  const inH = (h, x, y) => x > h.x && x < h.x + h.w && y > h.y && y < h.y + h.h - 0.2;

  function render(G, dt, shake) {
    if (!W || W.G !== G) build(G); const p = G.p, m = G.m, X = p.x / T, Z = p.y / T, day = G.day, t = G.t, storm = G.sky === 'rain', k = Math.min(1, dt * 14);
    /* camera */
    const cx = G.cam.x / T + (shake ? (Math.random() - 0.5) * shake * 0.05 : 0), cz = G.cam.y / T + (shake ? (Math.random() - 0.5) * shake * 0.05 : 0), ch = C(PITCH) * dist; cam.position.set(cx + S(YAW) * ch, S(PITCH) * dist + 0.8, cz + C(YAW) * ch); cam.lookAt(cx, 0.8, cz); cam.updateMatrixWorld();
    uniform.uP.value.set(X, 0.9, Z).applyMatrix4(cam.matrixWorldInverse); uniform.uT.value = t; uniform.uLift.value = 0.03 + 0.3 * clamp(day * 1.4, 0, 1); // people stand out from the ground by day, sink into the dark at night
    uniform.uHit.value.set(X, G.p.hide ? 0 : 1, Z);
    /* sky */
    const nt = 1 - day, sunK = clamp(day * 2.2, 0, 1) * (storm ? 0.32 : 1), moon = clamp((nt - 0.62) * 3, 0, 1) * (storm ? 0.4 : 1), useMoon = sunK < 0.02;
    const el = useMoon ? 0.75 : 0.28 + day * 0.42, az = useMoon ? 2.4 : -2.5, sx = C(az) * C(el), sz = S(az) * C(el) * 0.75; W.sun.target.position.set(Math.round(cx * 2) / 2, 0, Math.round(cz * 2) / 2); W.sun.position.copy(W.sun.target.position).add(V(sx, S(el), sz).multiplyScalar(42)); W.sun.color.copy(useMoon ? mix('#6f8cff', '#8ea6ff', 0.5) : mix('#ff8636', '#ffc87c', clamp(day * 1.25, 0, 1))); W.sun.intensity = useMoon ? 0.9 * moon : (G.sky === 'snow' ? 3 : 5.6) * sunK;
    W.hemi.color.copy(mix('#2c3a78', storm ? '#7f8ea6' : '#7f95ee', clamp(day * 1.5, 0, 1))); W.hemi.groundColor.copy(mix('#141628', storm ? '#4c5058' : '#6a6070', clamp(day * 1.5, 0, 1))); W.hemi.intensity = lerp(0.75, storm ? 2.6 : G.sky === 'snow' ? 1.75 : 2.3, clamp(day * 1.5, 0, 1)) + (G.bolt > 0 ? 3 : 0); scene.fog.near = dist + 8; scene.fog.far = dist + 36; scene.fog.color.copy(mix('#05070f', storm ? '#39414c' : '#5a5f86', clamp(day * 1.4, 0, 1))); scene.background = scene.fog.color;
    /* houses open up when you go in */
    let inside = null; for (const h of W.houses) { const far = Math.abs(h.h.x + h.h.w / 2 - X) > 44 || Math.abs(h.h.y + h.h.h / 2 - Z) > 44; if (far && !h.open) continue; const o = inH(h.h, X, Z); if (o) inside = h; if (o !== h.open) { h.open = o; h.parts.forEach((q, i) => { q.material = o ? M.ghost : h.mats[i]; }); } }
    for (const q of W.doors) { const a = q.d.open, hp = q.d.board || 0; q.bar.forEach((b, i) => { b.visible = hp > [0, 34, 67][i]; }); q.o.rotation.y = q.base + (q.vert ? -1 : 1) * a * 1.5; }
    /* lights */
    const dir = [C(p.a), S(p.a)], on = p.light && !p.hide && !p.drive && !p.sleep && G.over !== 'dead'; W.torch.position.set(X + dir[0] * 0.3, 1.25, Z + dir[1] * 0.3); W.torch.target.position.set(X + dir[0] * 6, 0.1, Z + dir[1] * 6); W.torch.intensity = on ? lerp(4, 62, clamp(nt * 1.6 - 0.3, 0, 1)) * (0.97 + Math.random() * 0.03) : 0;
    W.glow.position.set(X, 1.7, Z); W.glow.intensity = G.muzzle > 0 ? 40 : 1.1 * clamp(nt * 1.5 - 0.4, 0, 1); W.glow.distance = G.muzzle > 0 ? 14 : 5;
    const fl = 0.86 + S(t * 11) * 0.06 + S(t * 17.3) * 0.05 + Math.random() * 0.03, nk = 0.25 + nt * 0.75; if (W.flame) { const b = G.fires[0], fx = b ? b.x / T : m.fire.x + 0.5, fz = b ? b.y / T : m.fire.y + 0.5; W.fireL.position.set(fx, 1.1, fz); W.fireL.intensity = (b ? 55 : 30) * fl * nk; W.flame.material.map = W.fl[Math.floor(t * 9) & 3]; W.flame.position.set(m.fire.x + 0.5, 0.85, m.fire.y + 0.5); W.burn.forEach((q, i) => { const f = G.fires[i / 5 | 0]; q.visible = !!f; if (!f) return; const a = i * 1.7, e = i % 5 ? 0.85 : 0; q.position.set(f.x / T + C(a) * e, 0.7, f.y / T + S(a) * e); q.material.map = W.fl[Math.floor(t * 9 + i) & 3]; q.scale.setScalar(Math.min(1, f.t) * 1.3); }); }
    const L = m.lamps.filter(l => l.ph < 7.5 && Math.abs(l.x - cx) < 20 && Math.abs(l.y - cz) < 20).map(l => [Math.hypot(l.x - cx, l.y - cz), l]).sort((a, b) => a[0] - b[0]); W.lamps.forEach((q, i) => { const l = L[i]; if (!l) { q.intensity = 0; return; } const f = l[1].ph > 5 && S(t * 23 + l[1].ph) > 0.7 ? 0.15 : 1; q.position.set(l[1].x + (l[1].x % 2 ? -0.35 : 1.35), 3.9, l[1].y + 0.5); q.intensity = 24 * f * clamp((nt - 0.45) * 4, 0, 1) * clamp((16 - l[0]) / 3, 0, 1); });
    const car = W.car, K = G.car; let lit = null, ld = 40; for (const h of m.houses) if (h.lit) { const d = Math.hypot(h.x - X, h.y - Z); if (d < ld) { ld = d; lit = h; } }
    if (car) { if (K) { car.rotation.y = -K.a; car.position.set(K.x / T - 1.5 * C(K.a) + S(K.a), K.run ? Math.random() * 0.02 : 0, K.y / T - 1.5 * S(K.a) - C(K.a)); } else if (G.power) car.position.y = Math.random() * 0.02; }
    const beam = K ? K.run : G.power; if (beam && car) { const a = K ? K.a : 0, x = K ? K.x / T : m.truck.x + 1.5, y = K ? K.y / T : m.truck.y + 1; W.door.color.set('#fff0c0'); W.door.position.set(x + C(a) * 1.6, 0.7, y + S(a) * 1.6); W.door.target.position.set(x + C(a) * 8, 0.1, y + S(a) * 8); W.door.intensity = 75; W.door.angle = 0.5; } else if (lit) { const d = lit.doorAt; W.door.color.set('#ffa23c'); W.door.angle = 0.85; W.door.position.set(d.x + 0.5, 1.5, d.y - 2.6); W.door.target.position.set(d.x + 0.5, -0.6, d.y + 3.5); W.door.intensity = 70 * fl * nk; } else W.door.intensity = 0;
    /* actors */
    const seenZ = new Set(); for (const z of G.zs) { const r = rigFor(z); seenZ.add(z); r.o.visible = z.vis; if (!z.vis) { z.was3 = z.step; continue; } r.o.position.set(z.x / T, 0, z.y / T); turn(r.o, z.a, k * 0.7);
      const mv = Math.abs(z.step - (z.was3 || 0)) > 0.0005; z.was3 = z.step; z.mv3 = mv ? 0.12 : (z.mv3 || 0) - dt; let a = 'idle', q = 0; if (z.hurt > 0) a = 'hurt'; else if (z.wind > 0) { a = 'wind'; q = 1 - z.wind / z.k.wind; } else if (z.hit > 0) a = 'bite'; else if (z.mv3 > 0) a = 'walk'; act(r, z.kind, a, q, t, z.ph || 0, z.st === 'chase' ? 2 : 0, dt, Math.min(1, dt * (a === 'walk' ? 12 : 18))); r.mesh.material = z.flash > 0 ? M.white : M.skin; }
    let P = W.player; if (!P) { P = W.player = new Rig('player'); P.o.rotation.y = face(p.a); scene.add(P.o); } { const g = dressed(p.wear); if (P.mesh.geometry !== g) { P.mesh.geometry = g; P.line.geometry = g; } P.tool.geometry = toolGeo[p.wear.hand] || toolGeo.pipe; } P.o.visible = !p.hide && !p.drive && G.over !== 'dead'; P.o.position.set(X, 0, Z); turn(P.o, p.a, k); { let a = 'idle', q = 0; if (p.swing > -0.1 && p.swing < 0.2 && p.swung) { a = 'swing'; q = clamp(1 - p.swing / 0.2, 0, 1); } else if (p.aim > 0) { a = 'shoot'; q = clamp((p.aim - 0.2) * 7, 0, 1); } else if (p.inv > 0.45) a = 'hurt'; else if (p.busy) { a = { eat: 'eat', drink: 'drink', sip: 'drink', fill: 'use', pills: 'eat', heal: 'heal', board: 'build', power: 'build', mend: 'build', make: 'build', sleep: 'sit' }[p.busy.kind] || 'use'; q = p.busy.t / p.busy.need; } else if (p.sleep) a = 'sit'; else if (p.crouch) a = 'sneak'; else if (p.moving) a = p.loud > 1 ? 'run' : 'walk'; act(P, 'player', a, q, t, 0, p.moving, dt, Math.min(1, dt * (a === 'swing' ? 40 : 16))); const gun = a === 'shoot'; P.gun.visible = gun; P.tool.visible = !gun && p.wear.hand !== 'fists' && !/eat|drink|heal|sit/.test(a); }
    for (const f of G.falls) if (!f.r3) { f.r3 = new Rig(f.who === 'player' ? 'player' : f.look || f.who); if (f.who === 'player') { f.r3.mesh.geometry = f.r3.line.geometry = dressed(p.wear); f.r3.tool.geometry = toolGeo[p.wear.hand] || toolGeo.pipe; } f.r3.o.position.set(f.x / T, 0, f.y / T); f.r3.o.rotation.y = face(f.a || 0); f.r3.back = Math.random() < 0.5 ? 1 : -1; scene.add(f.r3.o); W.bodies.push({ r: f.r3, t: 0 }); }
    for (const b of W.bodies) if (b.t < 1.05) { b.t += dt; b.r.pose(fallPose(clamp(b.t / 0.95, 0, 1), b.r.back), Math.min(1, dt * 30)); } while (W.bodies.length > 26) { const b = W.bodies.shift(); scene.remove(b.r.o); b.r.mesh.skeleton.dispose(); }
    const seenS = new Set(); for (const s of G.surv) { const r = rigFor(s); seenS.add(s); const hid = m.gt[Math.floor(s.y / T) * m.W + Math.floor(s.x / T)] === 4; r.o.visible = !s.ride && (!hid || Logic.los(m, p.x, p.y, s.x, s.y) && !!inside); r.o.position.set(s.x / T, 0, s.y / T); turn(r.o, s.a, k * 0.8); const mv = Math.abs(s.step - (s.was3 || 0)) > 0.0005; s.was3 = s.step; s.mv3 = mv ? 0.12 : (s.mv3 || 0) - dt; let a = 'idle', q = 0; if (s.hurt > 0) a = 'hurt'; else if (s.swing > -0.1 && s.swing < 0.24 && s.cd > 0) { a = 'swing'; q = clamp(1 - s.swing / 0.24, 0, 1); } else if (s.act === 'use') a = 'use'; else if (s.act === 'rest') a = 'sit'; else if (s.sneak) a = 'sneak'; else if (s.mv3 > 0) a = 'walk'; act(r, s.who, a, q, t, s.ph, s.mv3 > 0, dt, Math.min(1, dt * 16)); }
    for (const [z, r] of W.rigs) if (!seenZ.has(z) && !seenS.has(z)) { scene.remove(r.o); W.rigs.delete(z); r.mesh.skeleton.dispose(); }
    for (const { n, r } of W.npc) { r.o.visible = Math.abs(n.x / T - X) < 34 && Math.abs(n.y / T - Z) < 34; if (!r.o.visible) continue; if (n.aim !== undefined && n.cool > 0) { turn(r.o, n.aim, k); act(r, n.who, 'shoot', clamp(n.cool * 3, 0, 1), t, n.ph, 0, dt, Math.min(1, dt * 14)); } else act(r, n.who, n.sit ? 'sit' : 'idle', 0, t, n.ph, 0, dt, Math.min(1, dt * 6)); }
    /* things to pick up, blood in the air */
    const close = o => Math.abs(o.x / T - X) < 30 && Math.abs(o.y / T - Z) < 30;
    for (const o of G.items) { if (!close(o)) continue; let s = W.items.get(o); if (!s) { const id = o.part || o.type; let q = W.icons.get(id); if (!q) { q = new H3.CanvasTexture(Art.icons[id]); q.magFilter = q.minFilter = H3.NearestFilter; q.generateMipmaps = false; q.colorSpace = H3.SRGBColorSpace; W.icons.set(id, q); } s = new H3.Sprite(new H3.SpriteMaterial({ map: q, transparent: true, fog: false })); const e = o.type === 'part' ? 0.85 : 0.6; s.scale.set(e, e, 1); scene.add(s); W.items.set(o, s); } s.visible = !m.gt || m.gt[Math.floor(o.y / T) * m.W + Math.floor(o.x / T)] !== 4 || !!inside; s.position.set(o.x / T, 0.5 + S(t * 3 + o.x) * 0.06, o.y / T); s.material.color.setScalar(o.type === 'part' ? 1 : lerp(0.35, 1, day)); }
    for (const [o, s] of W.items) if (!close(o) || !G.items.includes(o)) { scene.remove(s); s.material.dispose(); W.items.delete(o); }
    { const mx = new H3.Matrix4(), c = new H3.Color(); let n = 0; for (const f of G.fx) { if (f.slam || n >= 160) continue; if (f.bottle) { const q = f.t / f.dur; mx.makeRotationX(f.t * 14).scale(V(0.1, 0.3, 0.1)).setPosition(f.x / T, 1.1 + S(q * Math.PI) * 1.2 - q, f.y / T); c.set('#5fa06f'); } else { const s = 0.035 * (f.s + 1); mx.makeScale(s, s, s).setPosition(f.x / T, f.z / T * 1.4, f.y / T); c.set(f.c); } W.blood.setMatrixAt(n, mx); W.blood.setColorAt(n++, c); } W.blood.count = n; W.blood.instanceMatrix.needsUpdate = true; W.blood.instanceColor.needsUpdate = true; }
    G.ground.near(G.cam.x, G.cam.y, 29, W.warm ? 0 : 20); W.warm = true; G.ground.work(4); W.dirtyT -= dt; const wet = W.dirtyT <= 0; if (wet) W.dirtyT = 0.3;
    for (const c of G.ground.map.values()) { if (!c.ready) continue; let q = W.tiles.get(c); if (!q) { const tex = new H3.CanvasTexture(c.c); tex.magFilter = tex.minFilter = H3.NearestFilter; tex.generateMipmaps = false; tex.colorSpace = H3.SRGBColorSpace; const mat = new H3.MeshLambertMaterial({ map: tex }), o = new H3.Mesh(W.tileGeo, mat), w = W; o.receiveShadow = true; o.position.set(c.tx, 0, c.ty); scene.add(o); q = { tex, mat, o }; W.tiles.set(c, q); c.dirty = false; c.free = () => { w.root.remove(o); tex.dispose(); mat.dispose(); w.tiles.delete(c); }; } else if (c.dirty && wet) { q.tex.needsUpdate = true; c.dirty = false; } }
    gl.render(scene, cam);
  }
  // Slow phone: first softer shadows, then no shadows from the small lights.
  function ease(n) { if (!W) return; if (n === 1) { W.sun.shadow.mapSize.set(1024, 1024); W.torch.shadow.mapSize.set(512, 512); W.door.shadow.mapSize.set(512, 512); for (const l of [W.sun, W.torch, W.door]) if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; } } else if (n === 2) W.torch.castShadow = W.door.castShadow = false; }
  window.World = { ease, init, size, render, project, pick, YAW, get ok() { return !!gl && !dead; }, info: () => gl && gl.info.render };
})();
