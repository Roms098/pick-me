/* The land in 3D: real human bodies, scanned furniture and photographed surfaces, drawn small with three.js, then enlarged into pixels. Rules stay in game.js and logic.js. */
(function () {
  'use strict';
  const T = 24, YAW = 0.6, PITCH = 0.86, FOV = 26, TAU = Math.PI * 2, H3 = window.THREE;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  let gl = null, cam, scene, W = null, canvas, VW = 480, VH = 270, dead = false;
  const V = (x, y, z) => new H3.Vector3(x, y, z), uniform = { uP: { value: null }, uT: { value: 0 }, uHit: { value: null }, uLift: { value: 0 } };

  /* ---------- shapes made by tools/assets ---------- */
  const cell = (c, u, v) => [(c % 8 + 0.01 + u * 0.98) / 8, 1 - (Math.floor(c / 8) + 0.99 - v * 0.98) / 8];
  const raw = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
  const KIND = { p: Int16Array, nm: Int8Array, uv: Uint16Array, t: Uint16Array, r: Uint8Array, b: Uint8Array, w: Uint8Array, ao: Uint8Array };
  function shape(set, k) { const q = window.Models[set][k]; if (!q.ok) { for (const a in KIND) if (q[a]) q[a] = new KIND[a](raw(q[a])); q.ok = true; } return q; }

  /* ---------- geometry builder ---------- */
  const tmpC = { c: null };
  class Geo {
    constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; this.b = []; this.m = null; this.bone = 0; this.jit = 0; this.seed = 1; }
    col(c, k) { const q = tmpC.c || (tmpC.c = new H3.Color()); q.set(c); const j = 1 + (this.jit ? (this.rand() - 0.5) * this.jit : 0); return [q.r * k * j, q.g * k * j, q.b * k * j]; }
    rand() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
    quad(a, b, c, d, col, uv, nm) {
      const P = [a, b, c, d].map(v => this.m ? v.clone().applyMatrix4(this.m) : v), n = nm || P[1].clone().sub(P[0]).cross(P[2].clone().sub(P[0])).normalize(), s = this.p.length / 3, k = this.col(col, 1);
      P.forEach((v, j) => { this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); this.c.push(...k); if (uv) this.u.push(uv[j][0], uv[j][1]); else if (this.tx) { const A = Math.abs(n.y) > 0.7 ? [0, 2] : Math.abs(n.x) > Math.abs(n.z) ? [2, 1] : [0, 1], L = k => Math.min(...P.map(o => o.getComponent(k))), w = k => clamp((v.getComponent(k) - L(k)) / 2, 0, 1), f = this.flip ? [w(A[1]), w(A[0])] : [w(A[0]), w(A[1])]; this.u.push(...cell(Models.cells[this.tx], f[0], f[1])); } else if (Math.abs(n.y) > 0.7) this.u.push(v.x / 2, v.z / 2); else if (Math.abs(n.x) > Math.abs(n.z)) this.u.push(v.z / 2, v.y / 2); else this.u.push(v.x / 2, v.y / 2); this.b.push(this.bone); });
      this.i.push(s, s + 1, s + 2, s, s + 2, s + 3); return this;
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
        for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * TAU, c = pw(Math.cos(a)), d = pw(Math.sin(a)), m = Math.max(r[1], r[2], 1e-3), nx = c * m / Math.max(r[1], 1e-3), nz = d * m / Math.max(r[2], 1e-3), l = Math.hypot(nx, nz) || 1, e = Math.hypot(1, sl); this.p.push(...put((r[3] || 0) + c * r[1], r[0], (r[4] || 0) + d * r[2])); this.n.push(...put(nx / l / e, sl / e, nz / l / e)); this.c.push(...k); this.u.push(...(this.tx ? cell(Models.cells[this.tx], 0.5, 0.5) : [0, 0])); this.b.push(r[6] === undefined || r[6] === null ? this.bone : [r[5], r[6], r[7]]); } });
      for (let j = 0; j < last; j++) for (let i = 0; i < n; i++) { const a = s + j * n + i, b = s + j * n + (i + 1) % n; this.i.push(a, a + n, b, b, a + n, b + n); }
      return this;
    }
    use(t, flip) { this.tx = t; this.flip = flip; return this; }
    at(x, y, z, ry, s, rx, rz) { this.m = new H3.Matrix4().compose(V(x, y, z), new H3.Quaternion().setFromEuler(new H3.Euler(rx || 0, ry || 0, rz || 0, 'YXZ')), V(s || 1, s || 1, s || 1)); return this; }
    // A scanned thing, its feet at x, y, z. tint is a colour laid over its own.
    thing(k, x, y, z, ry, s, tint, rx, rz) {
      const q = shape('props', k), m = new H3.Matrix4().compose(V(x, y || 0, z), new H3.Quaternion().setFromEuler(new H3.Euler(rx || 0, ry || 0, rz || 0, 'YXZ')), V(s || 1, s || 1, s || 1)), M0 = this.m ? new H3.Matrix4().multiplyMatrices(this.m, m) : m, v = V(0, 0, 0), b = this.p.length / 3, c = this.col(tint || '#fff', 1);
      for (let i = 0; i < q.n; i++) { v.set(q.p[i * 3] / 5000, q.p[i * 3 + 1] / 5000, q.p[i * 3 + 2] / 5000).applyMatrix4(M0); this.p.push(v.x, v.y, v.z); v.set(q.nm[i * 3], q.nm[i * 3 + 1], q.nm[i * 3 + 2]).transformDirection(M0); this.n.push(v.x, v.y, v.z); this.c.push(...c); this.u.push(...cell(q.c, q.uv[i * 2] / 65535, q.uv[i * 2 + 1] / 65535)); this.b.push(this.bone); }
      for (const i of q.t) this.i.push(b + i); return this;
    }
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
    if (tex.leaf) return; const B = Art.box;
    for (const k in Art.pics) { if (k.startsWith('g_')) continue; const im = Art.pics[k], [c, g] = Art.cv(im.width, im.height); g.drawImage(im, 0, 0); const t = new H3.CanvasTexture(c); t.magFilter = H3.NearestFilter; t.minFilter = k === 'things' ? 1008 : 1005; t.wrapS = t.wrapT = k === 'things' ? 1001 : H3.RepeatWrapping; t.colorSpace = H3.SRGBColorSpace; t.needsUpdate = true; tex[k] = t; }
    { const [c, g] = Art.cv(128, 128); g.drawImage(Art.pics.shrub, 0, 0); g.drawImage(Art.pics.fern, 64, 0); g.drawImage(Art.pics.nettle, 0, 64); g.drawImage(Art.pics.weed, 64, 64); const t = tex.plant = new H3.CanvasTexture(c); t.magFilter = t.minFilter = H3.NearestFilter; t.generateMipmaps = false; t.colorSpace = H3.SRGBColorSpace; }
    paint('leaf', 32, 32, (g, q) => { for (let i = 0; i < 46; i++) { const a = q(0, 628) / 100, r = q(0, 13), x = 16 + Math.cos(a) * r, y = 16 + Math.sin(a) * r; B(g, gray(q(0, 3) ? q(190, 255) : 120), x | 0, y | 0, q(2, 4), q(1, 3)); } });
    paint('needle', 32, 32, (g, q) => { for (let i = 0; i < 60; i++) { const y = q(2, 30), w = (y / 30) * 15, x = 16 + q(-100, 100) / 100 * w; B(g, gray(q(0, 3) ? q(180, 250) : 110), x | 0, y, q(1, 3), 1); } });
    paint('grass', 64, 32, (g, q) => { for (let i = 0; i < 46; i++) { const x = q(2, 60), h = q(10, 30), l = q(-3, 3); for (let y = 0; y < h; y++) { const k = y / h; B(g, k > 0.82 && i % 3 === 0 ? '#ffe3a4' : gray(Math.floor(105 + k * 150)), x + Math.round(l * k * k), 31 - y, 1, 1); } } });
    paint('water', 64, 64, (g, q) => { B(g, '#2f5358', 0, 0, 64, 64); for (let i = 0; i < 90; i++) { const x = q(0, 63), y = q(0, 63), w = q(3, 12); B(g, ['#37605f', '#294a52', '#3f6c6a', '#2b4f58'][i % 4], x, y, w, 1); B(g, ['#37605f', '#294a52'][i % 2], x - 64, y, w, 1); } for (let i = 0; i < 12; i++) B(g, '#7fa9a6', q(0, 60), q(0, 63), q(2, 5), 1); });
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
    M = { flat: mat({}), flatCut: mat({}, 1), brick: mat({ map: t.brick }, 1), siding: mat({ map: t.siding }, 1), roof: mat({ map: t.slate }, 1), tile: mat({ map: t.tile }, 1), inner: mat({ map: t.plaster }, 1), block: mat({ map: t.block }, 1), peel: mat({ map: t.peel }, 1), bark: mat({ map: t.bark }, 1), thing: mat({ map: t.things }), thingCut: mat({ map: t.things }, 1), plant: mat({ map: t.plant, alphaTest: 0.5, side: H3.DoubleSide }, 1), leaf: mat({ map: t.leaf, alphaTest: 0.5, side: H3.DoubleSide }, 1), needle: mat({ map: t.needle, alphaTest: 0.5, side: H3.DoubleSide }, 1), grass: mat({ map: t.grass, alphaTest: 0.5, side: H3.DoubleSide }, 0, 1), glow: new H3.MeshBasicMaterial({ color: '#ffc765' }), lamp: new H3.MeshBasicMaterial({ color: '#ffc765' }), yes: new H3.MeshBasicMaterial({ color: '#a8f08a', transparent: true, opacity: 0.55, depthWrite: false }), no: new H3.MeshBasicMaterial({ color: '#ff5a4a', transparent: true, opacity: 0.55, depthWrite: false }), water: mat({ map: t.water, color: '#9fb8ba' }), ghost: ghost(), skin: (() => { const m = mat({}); m.onBeforeCompile = q => { q.uniforms.uLift = uniform.uLift; q.fragmentShader = 'uniform float uLift;\n' + q.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * vec3(1.0, 0.9, 0.8) * uLift;\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'skin'; return m; })(), white: new H3.MeshBasicMaterial({ color: '#f6e8d8' }) };
  }

  /* ---------- people ---------- */
  // Thirteen joints, every limb its own bone, so knees, elbows, hips and spine all bend like a person's. Shoulders and head sit where each body has them.
  const J = { hips: [null, 0, 0.84, 0], spine: ['hips', 0, 0.94, 0], head: ['spine'], aL: ['spine'], eL: ['aL'], aR: ['spine'], eR: ['aR'], tL: ['hips', 0.085, 0.82, 0], kL: ['tL', 0.09, 0.46, 0], fL: ['kL', 0.09, 0.09, 0], tR: ['hips', -0.085, 0.82, 0], kR: ['tR', -0.09, 0.46, 0], fR: ['kR', -0.09, 0.09, 0], wR: ['eR'] }, jointsOf = {};
  function joints(b) { if (jointsOf[b]) return jointsOf[b]; const q = Models.people[b].j, o = jointsOf[b] = Object.assign({}, J); o.head = ['spine', 0, q.neck[1] + 0.035, q.neck[2] + 0.01]; for (const [s, k] of [['L', 1], ['R', -1]]) { o['a' + s] = ['spine', q.sh[0] * k, q.sh[1], q.sh[2]]; o['e' + s] = ['a' + s, q.el[0] * k, q.el[1], q.el[2]]; } o.wR = ['eR', -q.hand[0], q.hand[1], q.hand[2]]; return o; }
  // Where a handle lies in the closed hand, measured from the wrist, and how the fingers bend round it.
  const GRIP = [0.041, -0.088, 0.016], FIST = 0.029;
  function curl(q, n, side, wrist, R) { // q: point, n: normal, both changed. Fingers hang down from the knuckles; the palm faces the body.
    const x = -side * (q[0] - wrist[0]), y = q[1] - wrist[1] - GRIP[1]; if (y >= 0) return; const t = -y, a = t / R; q[2] += (wrist[2] + 0.013 - q[2]) * Math.min(1, t * 9) * 0.35; const off = x - 0.012 - 0.27 * t, c = C(a), e = S(a), d = R - off, nx = -side * n[0], ny = n[1]; q[0] = wrist[0] - side * (0.012 + R - d * c); q[1] = wrist[1] + GRIP[1] - d * e; n[0] = -side * (nx * c - ny * e); n[1] = nx * e + ny * c;
  }
  const JN = Object.keys(J), LOOK = {
    player: { skin: '#dba27a', hair: '#3a2417', top: '#e27a2c', sleeve: '#d8712a', leg: '#8f8256', shoe: '#4e3524', pack: '#66753a', hood: 1, jacket: 1 },
    guardA: { skin: '#b97f58', hair: '#1d1512', top: '#8c2f2a', sleeve: '#7d2925', leg: '#4a4438', shoe: '#2a211c', hat: '#4b5a34' },
    guardB: { b: 'woman', skin: '#e0ad88', hair: '#a8662c', top: '#3f6a72', sleeve: '#38606a', leg: '#3a3f55', shoe: '#2a211c' },
    guardC: { skin: '#8a5a3c', hair: '#1a1412', top: '#c9b268', sleeve: '#b8a25c', leg: '#54432f', shoe: '#2a211c', hat: '#a3402e' },
    guardD: { skin: '#c98f68', hair: '#2a1a12', top: '#3c6e58', sleeve: '#36644f', leg: '#4b4236', shoe: '#2a211c', pack: '#8a5a34', hat: '#2f3b48' },
    guardE: { skin: '#8a5c40', hair: '#16110f', top: '#c8a03a', sleeve: '#b58f32', leg: '#39445c', shoe: '#2a211c', pack: '#54626e' },
    guardF: { b: 'woman', skin: '#e3b592', hair: '#8c3f22', top: '#7a4a78', sleeve: '#6c416a', leg: '#3f3a34', shoe: '#2a211c', pack: '#66703c' },
    patient: { b: 'thin', skin: '#8fa277', hair: '#3d3b2a', top: '#a9b5b0', sleeve: '#8fa277', leg: '#8fa277', shoe: '#8fa277', gown: '#a0ada8', gore: 1 },
    nurse: { b: 'woman', skin: '#87a078', hair: '#4a3020', top: '#3f7f78', sleeve: '#3a756e', leg: '#356a66', shoe: '#9aa09a', gore: 1 },
    doctor: { skin: '#94a67a', hair: '#8a8a80', top: '#c9c6b4', sleeve: '#bdbaa8', leg: '#3a3c46', shoe: '#2b2422', gown: '#c4c1af', gore: 1 },
    worker: { skin: '#8aa070', hair: '#2a211a', top: '#9a5a2c', sleeve: '#8aa070', leg: '#3c4a62', shoe: '#33291f', gore: 1, hat: '#c9a13a' },
    student: { b: 'woman', skin: '#9aaa80', hair: '#6a3a22', top: '#7a3040', sleeve: '#6e2a3a', leg: '#4a4a50', shoe: '#a8a69a', gore: 1 },
    runner: { b: 'thin', skin: '#b98a78', hair: '#2a1a16', top: '#9a2a28', sleeve: '#b98a78', leg: '#2a3040', shoe: '#b98a78', gore: 1, bare: 1 },
    listener: { b: 'thin', skin: '#cfc4a8', hair: '#d8ceb2', top: '#57456a', sleeve: '#4c3c5e', leg: '#3a3348', shoe: '#2a2430', gore: 1, wrap: 1 },
    butcher: { b: 'big', skin: '#b3a184', hair: '#b3a184', top: '#a89778', sleeve: '#b3a184', leg: '#33303e', shoe: '#1c1a20', gown: '#c7b88c', gore: 1, big: 1 },
  }, geoOf = {};
  const SIZE = { man: 1.14, woman: 1.07, thin: 1.15, big: 1.52 };
  function bodyGeo(who) {
    if (geoOf[who]) return geoOf[who]; const L = LOOK[who], B = L.b || 'man', q = shape('people', B), j = q.j, g = new Geo(), id = k => JN.indexOf(k), on = k => { g.bone = id(k); return g; }, H = id('hips'), Sp = id('spine'), Th = [id('tL'), id('tR')], live = !L.gore, blood = '#6d0d14', shade = (c, k) => '#' + new H3.Color(c).multiplyScalar(k).getHexString();
    // The body, dressed: each patch of skin takes the colour and thickness of what covers it.
    const coat = L.gown || L.top, hand = L.gore ? shade(L.skin, 0.8) : L.skin, bare = L.sleeve === L.skin, KIT = [[L.skin, 0], [L.hood ? L.top : L.wrap || L.big ? L.skin : L.hair, L.hood ? 0.03 : L.big || L.wrap || L.hat ? 0.002 : 0.014], [L.top, L.jacket ? 0.02 : 0.012], [L.top, L.jacket ? 0.016 : 0.011], [L.leg, 0.01], [L.bare ? L.skin : L.shoe, L.bare ? 0 : 0.01], [hand, 0], [L.sleeve, bare ? 0 : L.jacket ? 0.013 : 0.009], [L.bare ? L.skin : L.leg, L.bare ? 0 : 0.012]].map(([c, t]) => [new H3.Color(c), t]);
    const thick = new Float32Array(q.n), mix = new Int8Array(q.n).fill(-1), seam = new Uint8Array(q.n), n3 = q.t.length / 3; for (let i = 0; i < n3; i++) for (let k = 0; k < 3; k++) { const v = q.t[i * 3 + k], r = q.r[i]; thick[v] = Math.max(thick[v], KIT[r][1]); if (mix[v] < 0) mix[v] = r; else if (mix[v] !== r) seam[v] = 1; }
    const Wr = [-j.hand[0], j.hand[1], j.hand[2]], fist = /^player|^guard[ADEF]|^butcher/.test(who), legs = [id('tL'), id('kL'), id('fL'), id('tR'), id('kR'), id('fR')],
      // The body was made standing astride. Bring the legs in so they run down their own bones and the feet land under the hips.
      tuck = (v, y) => { const w = q.w[v] / 255, n = (legs.includes(q.b[v * 2]) ? 1 - w : 0) + (legs.includes(q.b[v * 2 + 1]) ? w : 0); return n ? Math.sign(q.p[v * 3]) * n * 0.082 * clamp((0.84 - y) / 0.74, 0, 1) : 0; }, seen = new Map(), fold = (x, y, z) => S(y * 61 + x * 23 + S(z * 31 + y * 19) * 1.7) * S(x * 37 - y * 29 + z * 41), stain = (x, y, z) => S(x * 19 + 1.3) * S(y * 13 + x * 7) + S(z * 17 + y * 11) * 0.5;
    for (let i = 0; i < n3; i++) for (let k = 0; k < 3; k++) {
      const v = q.t[i * 3 + k], r = q.r[i], e = v * 16 + r; let w = seen.get(e); if (w === undefined) { w = g.p.length / 3; seen.set(e, w); const [c, ] = KIT[r], nx = q.nm[v * 3] / 127, ny = q.nm[v * 3 + 1] / 127, nz = q.nm[v * 3 + 2] / 127, y9 = q.p[v * 3 + 1] / 10000, t = L.gown && r === 4 && y9 > 0.52 && y9 < 0.95 ? thick[v] - 0.032 * Math.min(1, (y9 - 0.52) / 0.08) : thick[v], x = q.p[v * 3] / 10000 + nx * t - tuck(v, y9), y = q.p[v * 3 + 1] / 10000 + ny * t, z = q.p[v * 3 + 2] / 10000 + nz * t, cloth = r > 1 && r !== 6 && !(r === 7 && bare) && !(r === 8 && L.bare);
        let l = q.ao[v] / 255; l = 0.35 + 0.65 * l * l; if (seam[v] && r !== 0) l *= 0.68; if (cloth) l *= 1 + 0.16 * fold(x, y, z); if (r === 1 && !L.hood) l *= 0.9 + 0.25 * S(x * 190 + z * 120); let R0 = c.r * l, G0 = c.g * l, B0 = c.b * l;
        if (L.gore) { const s = stain(x, y, z) + (r === 2 && z > 0 ? 0.35 : 0) + (r === 6 ? 0.5 : 0) + (r === 0 && z > j.face - 0.03 && y < j.eye[1] - 0.03 ? 0.7 : 0); if (s > 0.62) { const f = Math.min(0.9, (s - 0.62) * 3); R0 = lerp(R0, 0.16 * l, f); G0 = lerp(G0, 0.008, f); B0 = lerp(B0, 0.012, f); } else if (cloth && s < -0.6) { R0 *= 0.6; G0 *= 0.58; B0 *= 0.5; } }
        const at = [x, y, z], nn = [nx, ny, nz]; let hold = null; if (r === 6) { const right = x < 0, wrist = right ? Wr : [-Wr[0], Wr[1], Wr[2]]; curl(at, nn, right ? -1 : 1, wrist, right && fist ? FIST : 0.085); if (right) hold = [id('eR'), id('wR'), clamp((wrist[1] + 0.012 - y) / 0.035, 0, 1)]; }
        g.p.push(...at); g.n.push(...nn); g.c.push(R0, G0, B0); g.u.push(0, 0); g.b.push(hold || [q.b[v * 2], q.b[v * 2 + 1], q.w[v] / 255]); }
      g.i.push(w);
    }
    // Loose cloth that hangs: coat tails and hems, and the collar.
    const hipX = B === 'big' ? 0.2 : B === 'woman' ? 0.158 : B === 'thin' ? 0.135 : 0.15, hipZ = B === 'big' ? 0.17 : B === 'woman' ? 0.128 : 0.115, N = 14, T0 = (y, k, w, c) => [y, hipX * k, hipZ * k, 0, -0.008, H, w > 0 ? Sp : Th[0], w > 0 ? w : 0, c];
    const tail0 = g.p.length / 3; if (L.gown) g.loft([T0(0.45, 1.34, 0, shade(coat, 0.45)), T0(0.45, 1.42, 0, shade(coat, 0.85)), T0(0.56, 1.36, 0, coat), T0(0.64, 1.31, 0, coat), T0(0.72, 1.28, 0, coat), T0(0.8, 1.23, 0, coat), T0(0.87, 1.17, 0.1, coat), T0(0.94, 1.12, 0.5, coat), T0(0.95, 0.98, 0.5, coat)], N, coat); else if (L.jacket) g.loft([T0(0.72, 1.08, 0, shade(L.top, 0.4)), T0(0.72, 1.15, 0, shade(L.top, 0.6)), T0(0.76, 1.16, 0, shade(L.top, 0.65)), T0(0.77, 1.17, 0, L.top), T0(0.86, 1.12, 0.1, L.top), T0(0.95, 0.99, 0.6, L.top)], N, L.top); else if (!L.bare) g.loft([T0(0.79, 1.06, 0, shade(L.top, 0.5)), T0(0.79, 1.1, 0, L.top), T0(0.87, 1.06, 0.1, L.top), T0(0.94, 0.96, 0.6, L.top)], N, L.top);
    const tail1 = g.p.length / 3;
    // Things on the head are shaped to the head.
    const k = j.hw / 0.095, hy = y => j.top - (1.69 - y) * k, h = (y, x, z, cz, c) => [hy(y), x * k, z * k, 0, j.zc + (cz || 0) * k, 0, null, 0, c];
    if (L.hat) on('head').loft([h(1.585, 0.105, 0.113, 0), h(1.59, 0.124, 0.132, 0), h(1.66, 0.122, 0.13, -0.004), h(1.71, 0.09, 0.095, -0.008), h(1.738, 0.01, 0.01, -0.008)], 12, L.hat).loft([h(1.6, 0.07, 0.07, 0.09, shade(L.hat, 0.7)), h(1.618, 0.078, 0.08, 0.1, shade(L.hat, 0.7)), h(1.625, 0.02, 0.02, 0.09, shade(L.hat, 0.7))], 12, L.hat);
    if (B === 'woman' && !L.hat) on('head').loft([h(1.36, 0.045, 0.02, -0.105), h(1.4, 0.085, 0.04, -0.098), h(1.5, 0.1, 0.055, -0.08), h(1.6, 0.1, 0.07, -0.06), h(1.66, 0.06, 0.05, -0.04)], 10, L.hair);
    if (L.hood) on('spine').loft([[j.neck[1] - 0.045, 0.1, 0.09, 0, -0.02, 0, null, 0, shade(L.top, 0.8)], [j.neck[1] - 0.01, 0.092, 0.088, 0, -0.02, 0, null, 0, L.top], [j.neck[1] + 0.03, 0.07, 0.074, 0, -0.012, 0, null, 0, shade(L.top, 0.7)]], 12, L.top);
    if (L.scarf) { const c = L.scarf, d = shade(c, 0.62), y = j.neck[1]; on('spine').loft([[y - 0.05, 0.105, 0.1, 0, -0.005, 0, null, 0, d], [y - 0.025, 0.118, 0.112, 0, 0, 0, null, 0, c], [y + 0.012, 0.106, 0.104, 0, 0.002, 0, null, 0, c], [y + 0.03, 0.082, 0.084, 0, 0, 0, null, 0, d]], 12, c).loft([[y - 0.42, 0.05, 0.012, 0.07, j.back - 0.07, 0, null, 0, d], [y - 0.34, 0.058, 0.016, 0.064, j.back - 0.052, 0, null, 0, c], [y - 0.16, 0.05, 0.018, 0.05, j.back - 0.03, 0, null, 0, c], [y - 0.02, 0.036, 0.022, 0.035, -0.09, 0, null, 0, c]], 8, c); }
    // Hair combed back off the face by the wind.
    if (L.swept) { const t = j.top, hc = j.zc; for (let i = 0; i < 15; i++) { const a = i / 14 * 2 - 1, row = i % 3, x = a * j.hw * 0.72, y = t - 0.035 - a * a * 0.042 - row * 0.006, z = hc + 0.05 - row * 0.05; on('head').prism(x, z, y, y + 0.046 + 0.01 * S(i * 2.3), 0.036, 0.007, 5, shade(L.hair, 0.84 + 0.26 * ((i * 7) % 5) / 5), { dx: x * 0.2, dz: -0.035 - 0.012 * S(i * 1.9) }); }
      for (let i = 0; i < 6; i++) { const a = i / 5 * 2 - 1, x = a * j.hw * 0.7, z = j.face - 0.022 - a * a * 0.045; on('head').prism(x + 0.012, z + 0.006, t - 0.088 - 0.014 * (i % 2), t - 0.022, 0.005, 0.03, 5, shade(L.hair, 0.8 + 0.1 * (i % 3)), { dx: -0.012, dz: -0.028 }); } }
    if (!L.bare && L.shoe !== L.skin) for (const [f, k] of [['fL', 1], ['fR', -1]]) { const c = L.shoe, d = shade(c, 0.6), X = J[f][1]; on(f).loft([[0.045, 0.035, 0.036, X, -0.043, id(f), null, 0, c], [0.09, 0.043, 0.027, X, -0.033, id(f), null, 0, c], [0.125, 0.042, 0.021, X - 0.003 * k, -0.026, id(f), null, 0, c], [0.152, 0.031, 0.016, X - 0.006 * k, -0.021, id(f), null, 0, c], [0.166, 0.01, 0.007, X - 0.007 * k, -0.018, id(f), null, 0, d]], 10, c, { ax: 'z' }); }
    // A broad belt where the coat is drawn in.
    if (L.scarf) on('hips').loft([[0.925, hipX * 1.15, hipZ * 1.2, 0, -0.008, H, Sp, 0.5, '#33231a'], [0.935, hipX * 1.19, hipZ * 1.25, 0, -0.008, H, Sp, 0.5, '#5c4029'], [0.97, hipX * 1.18, hipZ * 1.24, 0, -0.008, H, Sp, 0.6, '#5c4029'], [0.98, hipX * 1.12, hipZ * 1.17, 0, -0.008, H, Sp, 0.6, '#33231a']], 16, '#5c4029').box(-0.022, 0.932, hipZ * 1.22 - 0.01, 0.022, 0.973, hipZ * 1.22 + 0.006, '#b79a58');
    if (L.strap) on('spine').loft([[0.9, 0.018, 0.012, hipX * 0.75, j.chest - 0.02, 0, null, 0, '#4a3222'], [j.sh[1] - 0.12, 0.02, 0.012, -0.01, j.chest + 0.014, 0, null, 0, '#5c4029'], [j.sh[1] + 0.03, 0.02, 0.012, -j.sh[0] * 0.55, j.chest - 0.055, 0, null, 0, '#4a3222']], 6, '#5c4029'), on('hips').box(hipX * 0.9, 0.7, -0.09, hipX * 1.25 + 0.05, 0.88, 0.07, '#5c4029').box(hipX * 0.9, 0.82, -0.095, hipX * 1.25 + 0.055, 0.885, 0.075, '#6f4e32');
    if (L.wrap) on('head').loft([h(1.535, 0.09, 0.1, 0.006), h(1.545, 0.103, 0.114, 0.006), h(1.595, 0.103, 0.114, 0.004), h(1.605, 0.09, 0.1, 0.004)], 12, '#d8cdb0').box(-0.05, j.eye[1] - 0.012, j.face - 0.02, 0.05, j.eye[1] + 0.012, j.face + 0.004, blood);
    else for (const s of [-1, 1]) on('head').box(s * j.eye[0] - 0.011, j.eye[1] - 0.008, j.eye[2] - 0.02, s * j.eye[0] + 0.011, j.eye[1] + 0.008, j.eye[2] + 0.012, live ? '#1c1412' : '#ffd34a');
    if (L.jacket) on('spine').box(-0.006, 0.8, j.chest - 0.01, 0.006, j.sh[1], j.chest + 0.026, shade(L.top, 0.45));
    if (L.pack) {
      const pk = L.pack, d = shade(pk, 0.6), e = L.pk || 1, y0 = j.sh[1], r = (y, x, z, cz, c) => [y0 - 0.1 + (y - 1.17) * e * 0.82, x * e * 0.9, z * e * 0.9, 0, (cz + 0.1) * (e > 1 ? 1.2 : 1) * 0.9 + j.back - 0.012, 0, null, 0, c]; on('spine').loft([r(0.965, 0.09, 0.05, -0.19), r(0.985, 0.132, 0.082, -0.19), r(1.1, 0.138, 0.09, -0.195), r(1.2, 0.134, 0.086, -0.19), r(1.25, 0.13, 0.082, -0.19), r(1.26, 0.14, 0.092, -0.19, shade(pk, 1.25)), r(1.34, 0.128, 0.084, -0.185, shade(pk, 1.25)), r(1.385, 0.08, 0.05, -0.18, shade(pk, 1.25))], 12, pk, { sq: 0.6 });
      g.loft([r(1.0, 0.07, 0.02, -0.28), r(1.02, 0.09, 0.034, -0.285), r(1.12, 0.09, 0.034, -0.285), r(1.14, 0.07, 0.02, -0.28)], 8, d, { sq: 0.6 }).loft([[-0.16, 0.02, 0.02, y0 - 0.1 - 0.2 * e, 0.095 - j.back], [-0.155, 0.045, 0.045, y0 - 0.1 - 0.2 * e, 0.095 - j.back], [0.155, 0.045, 0.045, y0 - 0.1 - 0.2 * e, 0.095 - j.back], [0.16, 0.02, 0.02, y0 - 0.1 - 0.2 * e, 0.095 - j.back]], 8, '#a8976a', { ax: 'x' });
      for (const s of [-1, 1]) g.box(s * 0.08 - 0.014, y0 - 0.2, j.chest - 0.004, s * 0.08 + 0.014, y0 + 0.02, j.chest + 0.026, d).box(s * 0.08 - 0.014, y0 + 0.03, j.back, s * 0.08 + 0.014, y0 + 0.065, j.chest - 0.03, d);
    }
    if (L.gown) for (let i = tail0; i < tail1; i++) { const y = g.p[i * 3 + 1], x = g.p[i * 3], k = clamp((0.88 - y) / 0.16, 0, 1); if (k > 0) g.b[i] = [H, x > 0 ? Th[0] : Th[1], 1 - k * clamp(Math.abs(x) / 0.05, 0.25, 1)]; }
    const m = g.done(true); m.boundingSphere = new H3.Sphere(V(0, 0.9, 0), 2.4); return geoOf[who] = m;
  }
  // What you wear is what you see: the same body, rebuilt in other clothes. Rigs share bones, so only the surface changes.
  const SKINS = ['#f0c6a0', '#dba27a', '#a86f4a', '#6e452e'], HAIRS = ['#c2ad86', '#3a2417', '#a8662c', '#1d1512', '#8a8a86'], COATS = ['#48607c', '#383b44', '#e27a2c', '#8c2f2a', '#3f6a72', '#5b6e3a', '#c9a13a'];
  function dressed(w, me) {
    me = me && me.look || { body: 0, cut: 0, skin: 0, hair: 3, coat: 1 }; const k = ['player', w.head, w.body, w.back, w.feet, me.body, me.skin, me.hair, me.coat, me.cut].join('|'); if (!LOOK[k]) { const L = LOOK[k] = Object.assign({}, LOOK.player); L.b = me.body ? 'woman' : 'man'; L.skin = SKINS[me.skin]; L.hair = HAIRS[me.hair]; L.top = COATS[me.coat]; L.sleeve = '#' + new H3.Color(L.top).multiplyScalar(0.92).getHexString(); if (!me.cut) { L.hood = 0; L.gown = L.top; L.leg = '#3b3a3c'; L.shoe = '#35261c'; L.scarf = '#c08a2e'; L.pack = 0; L.swept = 1; L.strap = 1; } if (w.body === 'leather') { L.top = '#5a3a26'; L.sleeve = '#4f3221'; if (L.gown) L.gown = '#553624'; } if (w.body === 'camo') { L.top = '#65743f'; L.sleeve = '#556337'; L.gown = '#59683a'; } if (w.head) { L.hood = 0; L.swept = 0; L.hat = w.head === 'helmet' ? '#e0b030' : '#3f5f86'; } if (w.back === 'hiker') { L.pack = '#a8442c'; L.pk = 1.28; } if (w.feet === 'soft') L.shoe = '#4d8a86'; } return bodyGeo(k);
  }
  const toolGeo = {};
  function tools() {
    if (toolGeo.pipe) return; const T1 = (k, s, lift, more, rx, ry) => { const g = new Geo(); g.use('wood').thing(k, 0, -lift, 0, ry || 0, s, null, rx || 0); if (more) more(g); toolGeo[k === 'axe' ? 'pipe' : k] = g.done(); return g; };
    T1('axe', 1.15, 0.1); T1('bat', 0.95, 0.09); T1('machete', 0.95, 0.09); const nails = new Geo(); nails.use('metal').thing('bat', 0, -0.09, 0, 0, 0.95, '#b8a890'); for (let i = 0; i < 12; i++) { const a = i * 2.4, y = 0.42 + i * 0.024; nails.box(C(a) * 0.05 - 0.005, y, S(a) * 0.05 - 0.005, C(a) * 0.075 + 0.005, y + 0.01, S(a) * 0.075 + 0.005, '#dfe6e8'); } toolGeo.spike = nails.done();
    let g = new Geo(); g.use('wood', 1).prism(0, 0, -0.45, 1.05, 0.018, 0.016, 7, '#b08a58', { both: 1 }).use('metal').prism(0, 0, 1.05, 1.32, 0.036, 0.004, 5, '#d3dce0').use('cloth').prism(0, 0, 0.98, 1.08, 0.028, 0.028, 7, '#cfc8b4', { both: 1 }); toolGeo.spear = g.done();
    g = new Geo(); g.thing('pistol', 0, -0.1, 0.06, Math.PI, 0.9); toolGeo.gun = g.done();
    g = new Geo(); g.use('wood', 1).prism(0, 0, -0.1, 0.55, 0.03, 0.024, 7, '#8a6a48').use('rust').box(-0.016, 0.36, -0.24, 0.016, 0.64, 0.05, '#c3c9c9'); toolGeo.cleaver = g.done();
    g = new Geo(); g.use('wood', 1).prism(0, 0, -0.15, 1.5, 0.014, 0.006, 6, '#a8804c').use('plain').box(-0.003, 0.05, 0.015, 0.003, 1.48, 0.019, '#cfd4d6'); toolGeo.rod = g.done();
  }
  class Rig {
    constructor(who, big, woman) {
      tools(); this.who = who; this.big = big || LOOK[who].big; const body = woman ? 'woman' : LOOK[who].b || 'man'; this.body = body; const JB = joints(body); this.o = new H3.Group(); this.B = {}; const list = [];
      for (const k of JN) { const b = new H3.Bone(), [par, x, y, z] = JB[k], P = par && JB[par]; b.position.set(x - (P ? P[1] : 0), y - (P ? P[2] : 0), z - (P ? P[3] : 0)); b.rotation.order = 'YXZ'; if (par) this.B[par].add(b); this.B[k] = b; list.push(b); }
      this.mesh = new H3.SkinnedMesh(bodyGeo(who), M.skin); this.mesh.add(this.B.hips); this.mesh.updateMatrixWorld(true); this.mesh.bind(new H3.Skeleton(list)); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.o.add(this.mesh); this.o.scale.setScalar(SIZE[body]);
      const hold = (geo, v) => { const m = new H3.Mesh(geo, M.thing); m.castShadow = true; m.position.set(...GRIP); m.rotation.x = 1.45; m.visible = v; this.B.wR.add(m); return m; };
      if (/^guard[DEF]/.test(who)) this.tool = hold(toolGeo.pipe, true); else if (who === 'player') { this.tool = hold(toolGeo.pipe, true); this.gun = hold(toolGeo.gun, false); this.gun.rotation.x = 1.5; } if (who === 'butcher') this.tool = hold(toolGeo.cleaver, true); if (who.startsWith('guard')) { this.gun = hold(toolGeo.gun, who === 'guardA'); this.gun.rotation.x = 1.5; }
      // Nobody works out the joints of someone out of sight.
      this.o.updateMatrixWorld = function (f) { if (this.visible) H3.Group.prototype.updateMatrixWorld.call(this, f); };
      this.now = {}; this.age = 0;
    }
    // Ease every joint toward the wanted pose; fast for attacks, soft for walking.
    pose(P, rate, legs) { const rt = k => legs !== undefined && (/^[tkfyx]/.test(k) || k[0] === 'p') ? legs : k[0] === 'h' ? rate * 0.6 : rate; for (const k in P) this.now[k] = this.now[k] === undefined ? P[k] : lerp(this.now[k], P[k], rt(k)); for (const k in this.now) if (!(k in P)) this.now[k] = lerp(this.now[k], 0, rt(k)); const n = this.now, B = this.B, v = k => n[k] || 0;
      B.hips.position.x = v('x'); B.hips.position.y = 0.84 + v('y'); B.hips.position.z = v('pz'); B.hips.rotation.set(v('px'), v('py'), v('pr')); B.spine.rotation.set(v('sx'), v('sy'), v('sz')); B.head.rotation.set(v('hx'), v('hy'), v('hz'));
      { const w = clamp(v('wr') * 0.62, -0.5, 0.75); B.wR.rotation.x = w; if (this.tool) this.tool.rotation.x = 1.45 + v('wr') - w; } for (const s of ['L', 'R']) { B['a' + s].rotation.set(v('a' + s), v('ay' + s), v('az' + s)); B['e' + s].rotation.set(v('e' + s), 0, 0); B['t' + s].rotation.set(v('t' + s), 0, v('tz' + s)); B['k' + s].rotation.set(v('k' + s), 0, 0); B['f' + s].rotation.set(v('f' + s), 0, 0); } }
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
  /* One full stride, u from 0 to 1, starting as the left heel lands. A foot on the ground stays where it was put and rolls:
     down off the heel, flat under the body, then up over the ball. The ankle rides on that roll, so steps can be long
     without the hips sinking. o: step length, lift, low (crouch), sway, drag (a lame right leg), roll, r (0 walk, 1 run). */
  const HEEL = 0.05, BALL = 0.115;
  function stride(P, u, o) {
    const r = o.r || 0, roll = o.roll === undefined ? 1 : o.roll, duty = Math.min(0.62, 0.84 / (2 * o.step)), L = duty * 2 * o.step, sway = o.sway || 0.018, mid = TAU * (u - duty / 2);
    P.y = (P.y || 0) - lerp(0.016, 0.07, r) - (o.low || 0) - lerp(0.018, 0.045, r) * C(2 * TAU * u - r * TAU * duty); P.x = sway * C(mid); P.pr = sway * 2.2 * C(mid);
    const up = lerp(0.34, 0.1, r) * roll, off = lerp(0.95, 1.05, r) * roll;
    for (const s of ['L', 'R']) {
      const v = frac(u + (s === 'R' ? 0.5 : 0)), lame = s === 'R' && o.drag || 0, of = off * (1 - lame * 0.7), ua = up * (1 - lame); let z, y, toe;
      // where the ankle sits once the foot is tipped by toe (down is positive)
      const on = (flat, q) => { const c = C(q), n = S(q); z = flat; y = ANKLE; if (q < 0) { z += -HEEL + HEEL * c + ANKLE * n; y = ANKLE * c - HEEL * n; } else if (q > 0) { z += BALL - BALL * c + ANKLE * n; y = ANKLE * c + BALL * n; } };
      if (v < duty) { const w = v / duty; toe = -ua * (1 - ss(0, 0.2, w)) + of * Math.pow(clamp((w - 0.5) / 0.5, 0, 1), 1.7); on(L * (0.42 - w), toe); }
      else {
        const w = (v - duty) / (1 - duty); on(-L * 0.58, of); const z0 = z, y0 = y; on(L * 0.42, -ua); const z1 = z, y1 = y, e = w * w * (3 - 2 * w);
        z = z0 + (z1 - z0) * e + w * w * (1 - w) * L * 0.3; y = lerp(y0, y1, ss(0.05, 0.85, w)) + o.lift * (1 - lame * 0.8) * S(Math.PI * Math.pow(w, 0.72)); toe = lerp(of, -ua, ss(0, 0.72, w)) + lame * 0.5 * S(Math.PI * w); y = Math.max(y, ANKLE * C(toe) + (toe > 0 ? BALL : -HEEL) * S(toe));
      }
      reach(P, s, z, y, toe); P['tz' + s] = -P.pr - (s === 'L' ? 1 : -1) * 0.035 * (1 - r);
    }
    const tw = o.twist || 0.1; P.py = -tw * C(TAU * u); P.sy = -P.py * 1.9; P.sz = -P.pr * 1.3;
  }
  // Arms hang and swing against the legs, a beat late, the elbow closing as the hand comes forward.
  function arms(P, u, amp, bend, fold) { const a = C(TAU * u - 0.35); P.aL = a * amp - 0.06; P.aR = -a * amp - 0.06; P.eL = -bend - fold * Math.max(0, -a); P.eR = -bend - fold * Math.max(0, a); P.azL = 0.1 + Math.abs(a) * 0.03; P.azR = -P.azL; }
  function stand(P, l, r) { reach(P, 'L', l, ANKLE, 0); reach(P, 'R', r, ANKLE, 0); P.tzL = -(P.pr || 0) + 0.05; P.tzR = -(P.pr || 0) - 0.05; }
  let limp = 0; // how badly the one being posed favours the right leg
  const level = P => { P.hx = (P.hx || 0) - ((P.sx || 0) + (P.px || 0)) * 0.72; P.hy = (P.hy || 0) - ((P.sy || 0) + (P.py || 0)) * 0.9; P.hz = (P.hz || 0) - ((P.sz || 0) + (P.pr || 0)) * 0.8; };
  // kind, action, how far through the action, time, a number that makes each person differ, 2 = hunting, stride phase, speed
  function poseOf(kind, a, q, t, ph, mv, u, sp) {
    const P = {}, zed = kind !== 'player' && !kind.startsWith('guard'), br = S(t * 1.7 + ph); u = u || 0; sp = sp || 0;
    if (!zed) {
      if (a === 'idle') { // weight rests on one leg, then the other; the eyes wander
        const w = S(t * 0.42 + ph) * 1.6, k = clamp(w, -1, 1), lk = S(t * 0.31 + ph * 3) * S(t * 0.83 + ph); P.y = -0.025 + br * 0.004; P.x = 0.03 * k; P.pr = 0.045 * k; P.sz = -0.07 * k; P.py = 0.06 * k; P.sx = 0.03 + br * 0.018; P.hy = lk * 0.55; P.hx = -0.02 - br * 0.01; P.aL = 0.03 + br * 0.02; P.aR = -0.05 + br * 0.02; P.azL = 0.13 + br * 0.015; P.azR = -0.13 - br * 0.015; P.eL = -0.22; P.eR = -0.3; P.wr = 1.2; stand(P, 0.03 - 0.05 * k, -0.03 + 0.05 * k); return P;
      }
      if (a === 'walk' || a === 'run') {
        const r = ss(2.5, 3.7, sp); P.px = 0.1 * r; P.sx = lerp(0.03, 0.15, r) + br * 0.008; stride(P, u, { step: stepOf(sp), lift: lerp(0.055, 0.2, r), twist: lerp(0.09, 0.2, r), r, drag: limp, sway: 0.018 + limp * 0.03 }); P.sz += limp * 0.1 * C(TAU * u - 0.6); arms(P, u, lerp(0.4, 0.8, r), lerp(0.2, 1.35, r), lerp(0.3, 0.4, r)); P.wr = lerp(1.15, 0.1, r); if (r < 1) P.wr += Math.max(0, -P.aR - P.eR * 0.5) * 0.8 * (1 - r); level(P); return P;
      }
      if (a === 'sneak') { P.px = 0.12; P.sx = 0.5; P.hx = 0.02; if (mv) stride(P, u, { step: stepOf(sp), lift: 0.08, low: 0.17, twist: 0.08, roll: 0.6 }); else { P.y = -0.3 + br * 0.006; stand(P, 0.2, -0.2); P.fR += 0.35; } const c = mv ? C(TAU * u - 0.35) : 0; P.aL = -0.55 + c * 0.22; P.aR = -0.4 - c * 0.22; P.eL = -1.05; P.eR = -0.9; P.azL = 0.2; P.azR = -0.16; level(P); return P; }
      if (a === 'swing') { // load the back foot, drive off it, let the hips lead the shoulders and the arm come last
        const hp = ss(0, 0.5, q), sh = ss(0.1, 0.65, q), ar = ss(0.18, 0.75, q); P.px = lerp(-0.04, 0.12, hp); P.pz = lerp(-0.07, 0.1, hp); P.y = -0.06 - 0.05 * S(q * Math.PI); P.py = lerp(-0.45, 0.35, hp); P.sy = lerp(-0.75, 0.8, sh); P.sx = lerp(-0.08, 0.3, sh); P.aR = lerp(-2.5, -0.75, ar); P.azR = lerp(-0.75, 0.65, ar); P.eR = lerp(-1.5, -0.12, ar); P.wr = lerp(-0.5, 0.95, ar); P.aL = lerp(-0.9, 0.55, sh); P.eL = lerp(-0.6, -1.1, sh); P.azL = 0.25; stand(P, 0.24, -0.26); P.fR += 0.5 * hp; level(P); return P; }
      if (a === 'shoot') { P.y = -0.05; P.py = -0.25; P.sy = 0.2; P.sx = 0.08 - q * 0.14; P.aR = -1.5 - q * 0.3; P.azR = 0.18; P.eR = -0.05 - q * 0.2; P.aL = -1.35 - q * 0.25; P.ayL = -0.3; P.azL = -0.35; P.eL = -0.45; stand(P, 0.17, -0.19); level(P); P.hx -= 0.04; return P; }
      if (a === 'hurt') { P.y = -0.08; P.pz = -0.07; P.px = -0.08; P.sx = -0.28; P.sy = 0.3; P.hx = 0.35; P.hz = 0.2; P.aL = -0.95; P.aR = -0.6; P.eL = -1.5; P.eR = -1; P.azL = 0.55; P.azR = -0.5; stand(P, 0.12, -0.3); return P; }
      if (a === 'sit') { P.y = -0.52; P.tL = -1.75; P.tR = -1.6; P.kL = 1.95; P.kR = 1.75; P.fL = -0.15; P.fR = -0.1; P.sx = 0.28 + br * 0.02; P.hx = -0.12 + S(t * 0.5 + ph) * 0.06; P.hy = S(t * 0.37 + ph) * 0.35; P.aL = -0.9; P.aR = -0.85; P.eL = -0.8; P.eR = -0.9; return P; }
      if (a === 'eat' || a === 'drink') { const d = a === 'drink', h = d ? ss(0.1, 0.35, q) * (1 - ss(0.85, 1, q)) : 0.5 - 0.5 * C(t * 7); P.y = -0.03; P.aR = -0.55 - h * 0.4; P.eR = -1.3 - h * 0.85; P.azR = 0.12 + h * 0.18; P.aL = -0.5; P.eL = -1.15; P.azL = -0.1; P.sx = d ? 0.02 : 0.14; P.hx = d ? -0.45 * h : 0.2; stand(P, 0.05, -0.05); return P; }
      if (a === 'heal') { const w = t * 6; P.y = -0.04; P.sx = 0.16; P.hx = 0.32; P.hy = 0.25; P.aL = -0.75; P.eL = -1.25; P.azL = -0.12; P.aR = -0.8 + S(w) * 0.13; P.eR = -1.35 + C(w) * 0.2; P.azR = 0.3; stand(P, 0.06, -0.06); return P; }
      if (a === 'fish') { const w = q ? S(t * 22) * 0.06 : S(t * 0.9) * 0.03; P.y = -0.04 - q * 0.05; P.pz = -0.05 * q; P.sx = 0.05 - q * 0.22; P.hx = 0.16; P.aR = -0.95 - q * 0.35 + w; P.eR = -0.6; P.azR = 0.2; P.wr = -0.35; P.aL = -0.85 - q * 0.3 + w; P.eL = -0.95; P.azL = -0.3; stand(P, 0.16, -0.16); level(P); return P; }
      if (a === 'build') { const w = frac(t * 2.1), h = w < 0.6 ? ss(0, 0.6, w) : 1 - ss(0.6, 0.78, w); P.y = -0.05; P.sx = 0.16 - h * 0.14; P.sy = -0.25 * h; P.aL = -1.35; P.eL = -0.35; P.azL = -0.15; P.aR = -1.05 - h * 1.1; P.eR = -0.45 - h * 1.05; P.wr = 0.5 - h * 0.7; stand(P, 0.14, -0.16); level(P); return P; }
      // searching or repairing: bent over it, both hands busy
      P.y = -0.12; P.pz = -0.06; P.px = 0.14; P.sx = 0.45; P.hx = 0.05; P.sy = S(t * 2.3) * 0.12; P.aL = -1.05 + S(t * 8) * 0.24; P.aR = -1.05 - S(t * 8 + 1) * 0.24; P.eL = -0.65 - C(t * 8) * 0.2; P.eR = -0.65 + C(t * 8 + 1) * 0.2; stand(P, 0.14, -0.1); return P;
    }
    const run = kind === 'runner', big = kind === 'butcher', o1 = S(ph * 7), o2 = C(ph * 5), hunt = mv === 2; P.sx = (run ? 0.34 : big ? 0.14 : 0.2) + br * 0.03; P.hz = 0.24 * o1; P.hy = S(t * 0.7 + ph) * 0.22;
    P.aL = -0.28 - 0.18 * o1; P.aR = -0.12 + 0.12 * o2; P.eL = -0.5; P.eR = -0.3; P.azL = 0.14; P.azR = -0.14;
    const grab = () => { P.aL = -1.4 + S(t * 3 + ph) * 0.16; P.aR = -1.22 + S(t * 2.6 + ph * 2) * 0.16; P.eL = -0.3 + S(t * 4.1 + ph) * 0.15; P.eR = -0.4; };
    if (a === 'idle') { const k = S(t * 0.55 + ph); P.y = -0.04; P.x = 0.03 * k; P.pr = 0.05 * k; P.sz = 0.08 * k; P.hz += 0.06 * k; if (hunt && !big) grab(); stand(P, 0.07 * o2, -0.07 * o2); return P; }
    if (a === 'walk') {
      if (run) { P.px = 0.14; const hz = P.hz; stride(P, u, { step: stepOf(sp), lift: 0.2, sway: 0.03, twist: 0.24, r: 0.9 }); const c = C(TAU * u); P.aL = -0.95 + c * 0.55; P.aR = -0.95 - c * 0.55; P.eL = P.eR = -0.55; P.azL = 0.35; P.azR = -0.35; P.hz = hz; level(P); P.hz = hz; return P; }
      // The dead lurch: one leg drags, the trunk falls over the good one and the head follows late.
      const lame = big ? 0.25 : 0.55 + 0.4 * Math.abs(o1), hz = P.hz, hy = P.hy; stride(P, u, { step: stepOf(sp), lift: big ? 0.07 : 0.06, sway: big ? 0.055 : 0.04, twist: 0.12, drag: lame, roll: 0.55 }); const c = C(TAU * u - 0.6); P.sz += 0.1 * c * (0.5 + lame); P.sx += 0.06 * S(2 * TAU * u); if (hunt && !big) grab(); else { P.aL += c * 0.22; P.aR -= c * 0.14; }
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
    homebed(g, v) { g.thing('homebed', 0.5, 0, 1, 0, 1, ['#ffffff', '#ffd9d0', '#d5e2ff'][v]); g.use('cloth').box(0.1, 0.5, 0.75, 0.9, 0.58, 1.85, ['#5d7ea6', '#a05a68', '#6f8f62'][v]).box(0.2, 0.52, 0.2, 0.8, 0.62, 0.55, '#efe9d8'); },
    wardrobe(g, v) { g.thing('wardrobe', 0.5, 0, 0.42, 0, 1, ['#ffffff', '#ffe0c0', '#e0ffe8'][v]); },
    shelf(g, v) { if (v === 2) g.thing('shelf2', 1, 0, 0.45); else { g.thing('shelf', 1, 0, 0.42); g.use('cloth'); for (let i = 0; i < 3; i++) for (let k = 0; k < 8; k++) if ((k * 7 + i * 3 + v) % 4) g.box(0.3 + k * 0.17, 0.42 + i * 0.48, 0.3, 0.42 + k * 0.17, 0.66 + i * 0.48 + (k % 3) * 0.05, 0.55, ['#7a3a34', '#3f5a66', '#9a8a58', '#56694a'][(k + i) % 4]); } },
    table(g, v) { g.thing(v ? 'table' : 'table2', 1, 0, 0.5); g.thing('chair', v ? 0.3 : 1.5, 0, 0.72, v ? 1.2 : 2.9, 0.95); if (v === 1) g.thing('tv', 1, 0.8, 0.5, 0.3, 0.8); else if (v) g.thing('lantern', 1.2, 0.8, 0.5); else g.thing('food', 0.9, 0.75, 0.5).thing('bottle', 0.6, 0.75, 0.4); },
    sofa(g, v) { g.thing(v ? 'sofa' : 'sofa2', 1, 0, 0.5, 0, 1, ['#ffffff', '#ffe6d0', '#d0dcff'][v]); },
    fridge(g, v) { const c = ['#d8dcd8', '#c8d4cc', '#d8ccb8'][v]; g.use(v ? 'paint' : 'rust').box(0.12, 0.05, 0.1, 0.88, 1.72, 0.76, c).box(0.13, 1.17, 0.765, 0.87, 1.7, 0.83, c).box(0.13, 0.08, 0.765, 0.87, 1.14, 0.83, c).use('metal').box(0.17, 1.22, 0.83, 0.2, 1.42, 0.87, '#8a9290').box(0.17, 0.8, 0.83, 0.2, 1.08, 0.87, '#8a9290').use('plain').box(0.16, 0, 0.14, 0.84, 0.06, 0.74, '#1c1e20'); },
    sink(g, v) { if (v === 2) { g.thing('stove', 0.5, 0, 0.42, 0, 1.05); return; } g.use('wood').box(0.05, 0.08, 0.1, 0.95, 0.82, 0.68, ['#a8b0a0', '#b8a080'][v]).box(0.1, 0.14, 0.68, 0.48, 0.76, 0.7, ['#b8c0b0', '#c8b090'][v]).box(0.52, 0.14, 0.68, 0.9, 0.76, 0.7, ['#b8c0b0', '#c8b090'][v]).use('stone').box(0.02, 0.82, 0.06, 0.98, 0.87, 0.74, '#b8b8b0').use('metal').box(0.22, 0.872, 0.2, 0.78, 0.876, 0.62, '#6f7a7c').box(0.27, 0.877, 0.25, 0.73, 0.879, 0.57, '#3d4446').box(0.48, 0.87, 0.1, 0.52, 1.1, 0.14, '#c8d0d0').box(0.48, 1.08, 0.1, 0.52, 1.11, 0.32, '#c8d0d0'); },
    cabinet(g, v) { if (v === 1) { g.thing('chest', 0.5, 0, 0.38, 0, 0.82).thing('toolbox', 0.5, 0.95, 0.35, 0.2, 0.8); return; } g.thing('cabinet', 0.5, 0, 0.32); g.use('plain').box(0.24, 1.28, 0.53, 0.44, 1.48, 0.545, '#e8e4d8').box(0.31, 1.3, 0.546, 0.37, 1.46, 0.55, '#b4333a').box(0.26, 1.35, 0.546, 0.42, 1.41, 0.55, '#b4333a'); },
    dumpster(g, v) { const q = ['#3f7f9a', '#3f7a56', '#8a6a3a'][v]; g.use('paint').box(0.1, 0.12, 0.12, 1.9, 0.95, 0.93, q).use('metal').box(0.05, 0.86, 0.06, 1.95, 0.96, 0.98, q); for (const x of [0.35, 0.75, 1.15, 1.55]) g.box(x, 0.15, 0.93, x + 0.08, 0.88, 0.97, q); g.use('stone').box(0.04, 0.96, 0.04, 0.98, 1.03, 1, '#3a444c').box(1.02, 0.96, 0.04, 1.96, 1.03, 1, '#3a444c').use('plain'); for (const x of [0.25, 1.65]) g.box(x, 0, 0.2, x + 0.1, 0.13, 0.32, '#17181a').box(x, 0, 0.75, x + 0.1, 0.13, 0.87, '#17181a'); g.thing('trash', 2.15, 0, 0.5, v, 0.9); },
    lamp(g) { g.thing('lamp', 0.85, 0, 0.5); },
    grave(g, v) { const q = ['#a9afa6', '#949b94', '#b2b2a2'][v]; g.use('stone'); if (v === 1) g.box(0.44, 0, 0.4, 0.56, 1.05, 0.52, q).box(0.24, 0.66, 0.4, 0.76, 0.78, 0.52, q); else g.box(0.2, 0, 0.36, 0.8, 0.12, 0.64, '#6f756e').box(0.25, 0.12, 0.42, 0.75, 0.72, 0.56, q).prism(0.5, 0.49, 0.72, 0.84, 0.25, 0.14, 8, q, { fz: 0.28 }); },
    tent(g, v) { g.use('cloth'); const q = ['#c98a3e', '#4d7fa0', '#6f8f44'][v], d = ['#a06a2c', '#3b6580', '#566f34'][v], P = (x, y, z) => V(x, y, z); g.quad(P(0.05, 0, 1.95), P(1, 1.5, 1.95), P(1, 1.5, 0.05), P(0.05, 0, 0.05), q); g.quad(P(1.95, 0, 0.05), P(1, 1.5, 0.05), P(1, 1.5, 1.95), P(1.95, 0, 1.95), d); g.quad(P(0.05, 0, 0.05), P(1, 1.5, 0.05), P(1, 1.5, 0.05), P(1.95, 0, 0.05), d); g.quad(P(0.05, 0, 1.95), P(0.6, 0, 1.95), P(1, 1.5, 1.95), P(1, 1.5, 1.95), q); g.quad(P(1.4, 0, 1.95), P(1.95, 0, 1.95), P(1, 1.5, 1.95), P(1, 1.5, 1.95), q); g.quad(P(0.6, 0, 1.8), P(1.4, 0, 1.8), P(1, 1.4, 1.8), P(1, 1.4, 1.8), '#14120f'); },
    pond(g) { const N = 26, e = i => 1 + 0.06 * S(i * 1.7) + 0.05 * S(i * 3.1 + 1), P = (i, k, y) => { i %= N; const a = i / N * TAU; return V(3.5 + C(a) * 3.3 * k * e(i), y, 2 + S(a) * 1.8 * k * e(i)); }, c = 0; g.use('stone'); for (let i = 0; i < N; i++) { g.quad(P(i, 1.02, 0.015), P(i, 0.84, 0.06), P(i + 1, 0.84, 0.06), P(i + 1, 1.02, 0.015), '#4c4636'); g.use('stone'); if (i % 3 === 0) { const p = P(i, 1.02, 0); g.thing(i % 2 ? 'rock' : 'boulder', p.x, -0.03, p.z, i * 1.3, i % 2 ? 1 : 0.42); } } },
    fire(g) { g.thing('fire', 0.5, 0, 0.5); g.use('wood', 1); for (let i = 0; i < 4; i++) { const a = i * 0.8; g.at(g.ox + 0.5, 0.1 + i * 0.03, g.oz + 0.5, a).box(-0.34, 0, -0.045, 0.34, 0.09, 0.045, '#4a3222'); } },
  };
  /* A car from the workshop: sheet metal takes the paint, and rust if it has stood in the rain. */
  function car3(g, paint, type, rust) {
    const q = shape('cars', ['saloon', 'pickup', 'van'][type]), c = new H3.Color(), pc = new H3.Color(paint), M0 = g.m || new H3.Matrix4(), v = V(0, 0, 0), b = g.p.length / 3, body = Models.cells[rust ? 'rust' : 'paint'], plain = Models.cells.plain, PART = [null, '#1a1c1f', rust ? '#232a2c' : '#26343c', rust ? '#8a7f74' : '#a8acac', rust ? '#8c8c80' : '#fff0c8', '#9a1c1c', '#1b1b1d', rust ? '#5c4a3c' : '#8f9496', '#3a3532', '#2a2622'];
    for (let i = 0; i < q.n; i++) {
      const x = q.p[i * 3] / 5000, y = q.p[i * 3 + 1] / 5000, z = q.p[i * 3 + 2] / 5000, ny = Math.abs(q.nm[i * 3 + 1]), nx = Math.abs(q.nm[i * 3]), nz = Math.abs(q.nm[i * 3 + 2]), r = q.r[i], ao = q.ao[i] / 255; c.copy(r ? c.set(PART[r]) : pc); let k = 0.3 + 0.7 * ao; if (r === 0 && y < 0.5) k *= 0.72 + y * 0.56;
      v.set(x, y, z).applyMatrix4(M0); g.p.push(v.x, v.y, v.z); v.set(q.nm[i * 3], q.nm[i * 3 + 1], q.nm[i * 3 + 2]).transformDirection(M0); g.n.push(v.x, v.y, v.z); g.c.push(c.r * k, c.g * k, c.b * k); g.b.push(0);
      const uv = ny > nx && ny > nz ? [x / 3, z / 2] : nz >= nx ? [x / 3, y / 2] : [z / 2, y / 2]; g.u.push(...(r ? cell(plain, 0.5, 0.5) : cell(body, clamp(uv[0], 0, 1), clamp(uv[1], 0, 1))));
    }
    for (const i of q.t) g.i.push(b + i);
  }
  const WRECKS = ['#9aa8ac', '#c2ac78', '#6f8468', '#a85a48', '#5d7292'];

  /* ---------- the world ---------- */
  function build(G) {
    textures(); materials(); if (W) drop(); const m = G.m, I = (x, y) => y * m.W + x, rnd = Logic.rng(m.seed + 11), sn = G.snowAt, R = (a, b) => a + rnd() * (b - a), GR = Logic.GROUND;
    scene = new H3.Scene(); W = { G, root: scene, houses: [], doors: [], rigs: new Map(), bodies: [], own: [], dirtyT: 0, items: new Map(), npc: [], icons: new Map() };
    const add = (geo, mt, cast, recv, par) => { const o = new H3.Mesh(geo, mt); o.castShadow = !!cast; o.receiveShadow = recv !== false; (par || scene).add(o); W.own.push(geo); return o; };
    // Ground: the painted squares near the player, so blood lands on them exactly as drawn. Under it, plain earth out to the horizon.
    W.tiles = new Map(); { const g = new Geo(); g.quad(V(0, 0, Art.CH), V(Art.CH, 0, Art.CH), V(Art.CH, 0, 0), V(0, 0, 0), '#fff', [[0, 0], [1, 0], [1, 1], [0, 1]]); W.tileGeo = g.done(); W.own.push(W.tileGeo); }
    const og = new Geo(), plain = (x0, y0, x1, y1, h, snow) => og.quad(V(x0, h, y1), V(x1, h, y1), V(x1, h, y0), V(x0, h, y0), snow ? '#dfe5f0' : '#4b4a2a'); plain(-40, -40, m.W + 40, m.H + 40, -0.03, sn(2, 2)); for (const z of m.zones || []) if (sn(z.x + 4, z.y + 4) !== sn(2, 2)) plain(z.x - 4, z.y ? z.y : -40, z.x + z.w > m.W - 5 ? m.W + 40 : z.x + z.w + 4, z.y ? m.H + 40 : z.h + 4, -0.02, sn(z.x + 4, z.y + 4)); add(og.done(), M.flat);

    /* houses */
    const ROOF = ['#5a5f68', '#c08a7c', '#8c8078', '#e0a890'], WALLC = ['#ffffff', '#b4c6de', '#f6f0e0', '#e0cfa0'], CUT = 1.3;
    for (const h of m.houses) {
      const brick = h.style === 0 || h.style === 3 && h.id % 2 === 0, tall = h.style === 0, top = tall ? 4.5 : 2.7, lowO = new Geo(), lowI = new Geo(), hiO = new Geo(), hiI = new Geo(), roof = new Geo(), lit = h.lit, oc = brick ? '#ffffff' : WALLC[h.style], ic = ['#a8a88c', '#8ca4ae', '#b09294', '#a89e74'][h.id % 4], cap = '#a09c98', glow = new Geo(), caps = new Geo(), g0 = { x: h.x, y: h.y, w: h.w, h: h.h }, snow = sn(h.x, h.y);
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
      const wm = brick ? h.id % 2 ? M.brick : M.block : h.id % 3 ? M.siding : M.peel, rf = h.style === 2 ? M.roof : M.tile, hi = new H3.Group(); scene.add(hi); add(lowO.done(), wm, 1); add(lowI.done(), M.inner, 1); add(caps.done(), M.flatCut, 0, false); const parts = [add(hiO.done(), wm, 1, 1, hi), add(hiI.done(), M.inner, 1, 1, hi), add(roof.done(), tall ? M.inner : rf, 1, 1, hi)]; if (glow.p.length) add(glow.done(), M.lamp, 0, false);
      W.houses.push({ h: g0, parts, mats: parts.map(p => p.material), open: false });
    }
    for (const q of W.doors) { const g = new Geo().use('wood', 1), c = q.out ? ['#4f8f86', '#b04a3c', '#e0dac8', '#5b6f9a'][q.house.id % 4] : '#a9825a'; g.box(0, 0.02, -0.05, 0.92, 2.02, 0.05, c).box(0.14, 1.15, -0.065, 0.78, 1.8, 0.065, q.out ? '#3a4c56' : '#8d6a46').box(0.78, 0.9, -0.1, 0.84, 1, 0.1, '#d8b45e'); q.o = add(g.done(), M.thingCut, 1); q.bar = [0.45, 1.05, 1.6].map((y, i) => { const b = new Geo().use('plank'), z = 0.07; b.box(-0.08, y, -z - 0.05, 1, y + 0.17, -z, i % 2 ? '#9a7446' : '#b08850').box(-0.08, y + 0.03, z, 1, y + 0.2, z + 0.05, i % 2 ? '#b08850' : '#9a7446'); const o = add(b.done(), M.thingCut, 1, 1, q.o); o.rotation.z = (i - 1) * 0.05; o.visible = false; return o; }); if (q.vert) { q.o.position.set(q.mid, 0, q.y + 0.96); q.base = Math.PI / 2; } else { q.o.position.set(q.x + 0.04, 0, q.mid); q.base = 0; } }

    /* props, trees, grass */
    const Q = 15, chunk = {}, pen = (kind, x, z) => { const k = kind + Math.floor(x / Q) + '_' + Math.floor(z / Q); if (!chunk[k]) { chunk[k] = new Geo(); chunk[k].kind = kind; if (kind === 'solid') chunk[k].jit = 0.05; } return chunk[k]; };
    let solid, bark, leaf, needle, plant; const use = (x, z) => { solid = pen('solid', x, z); solid.m = null; solid.tx = 'plain'; solid.ox = x; solid.oz = z; plant = pen('plant', x, z); bark = pen('bark', x, z); leaf = pen('leaf', x, z); needle = pen('needle', x, z); };
    const card = (g, x, y, z, s, col, cx, cy, cz) => { const a = R(0, TAU), b = R(-0.7, 0.7), u = V(C(a) * s, 0, S(a) * s), v = V(S(b) * -S(a) * s, C(b) * s, S(b) * C(a) * s), p = V(x, y, z), n = V(x - cx, (y - cy) * 1.1 + 0.35, z - cz).normalize(); g.quad(p.clone().sub(u).sub(v), p.clone().add(u).sub(v), p.clone().add(u).add(v), p.clone().sub(u).add(v), col, [[0, 0], [1, 0], [1, 1], [0, 1]], n); };
    const GREEN = [['#4f7a2c', '#6b9434', '#86a83c'], ['#5c7d2a', '#7c9a34', '#a3b044'], ['#a8571c', '#cf7a24', '#e0a03a'], ['#8a3a1c', '#b8521f', '#d47a2c']];
    function tree(x, z, big, full) {
      const snow = sn(x, z); use(x, z);      const k = rnd(), s = R(0.85, 1.2) * (big ? 1.15 : 1), n = full ? 1 : 0.6; bark.m = null;
      if (k < 0.24) { const hh = 4.6 * s; bark.prism(x, z, 0, hh * 0.5, 0.15, 0.08, 6, '#b89a80'); for (let i = 0; i < 46 * n; i++) { const t = i / (46 * n), y = 0.7 + t * (hh - 0.7), r = (1 - t) * 1.25 * s + 0.08, a = i * 2.4; card(needle, x + C(a) * r * 0.7, y, z + S(a) * r * 0.7, 0.55 * s * (1.1 - t * 0.5), snow && i % 3 === 0 ? '#e8eefa' : ['#2f5a34', '#3d6c3a', '#4d7a3e'][i % 3], x, y - 0.3, z); } return; }
      if (k < 0.34 || snow && k < 0.7) { for (let i = 0; i < 7; i++) { const a = i * 2.4; if (!i) bark.prism(x, z, 0, 2.6 * s, 0.13, 0.06, 6, '#d8d0c0'); else bark.prism(x, z, 1 + i * 0.24, 2.2 + i * 0.35, 0.05, 0.02, 4, '#d8d0c0', { dx: C(a) * 0.95, dz: S(a) * 0.95 }); } return; }
      const th = 1.5 * s, pal = GREEN[k < 0.66 ? 0 : k < 0.8 ? 1 : k < 0.92 ? 2 : 3], cy = th + 1.15 * s; bark.prism(x, z, 0, th + 0.3, 0.19 * s, 0.11, 7, '#c0a088'); for (let i = 0; i < 5; i++) { const a = i * 1.26 + k * 9; bark.prism(x, z, th * 0.75, th + 0.9 * s, 0.07, 0.03, 5, '#c0a088', { dx: C(a) * 0.8 * s, dz: S(a) * 0.8 * s }); }
      for (let i = 0; i < 74 * n; i++) { const a = i * 2.39996, v = 1 - 2 * (i + 0.5) / (74 * n), r = Math.sqrt(Math.max(0, 1 - v * v)), q = 1.15 * s * (0.72 + rnd() * 0.42), px = x + C(a) * r * q * 1.15, py = cy + v * q * 0.85, pz = z + S(a) * r * q * 1.15; card(leaf, px, py, pz, R(0.34, 0.52) * s, snow && v > 0.3 && i % 2 ? '#eef2fb' : pal[v > 0.35 ? 2 : v > -0.25 ? 1 : 0], x, cy - 0.5, z); }
    }
    let wi = 0;
    for (const o of m.props) {
      const v = o.id % 3, snow = sn(o.x, o.y); use(o.x, o.y); solid.at(o.x, 0, o.y);
      if (o.type === 'pond') { const w = new Geo(), N = 26, e = i => 1 + 0.06 * S(i * 1.7) + 0.05 * S(i * 3.1 + 1), P = i => { i %= N; const a = i / N * TAU; return V(o.x + 3.5 + C(a) * 3.0 * e(i), 0.07, o.y + 2 + S(a) * 1.64 * e(i)); }, c = V(o.x + 3.5, 0.07, o.y + 2), dk = V(0, 1, 0); for (let i = 0; i < N; i++) w.quad(P(i + 1), P(i), c, c, '#fff', [P(i + 1), P(i), c, c].map(q => [q.x / 2, q.z / 2]), dk); add(w.done(), M.water, 0); }
      if (o.type === 'tree') tree(o.x + 0.5 + R(-0.2, 0.2), o.y + 0.5, 0, 1);
      else if (o.type === 'bush') { for (let i = 0; i < 34; i++) { const a = i * 2.4, r = R(0.1, 0.5), y = R(0.15, 0.85); card(leaf, o.x + 0.5 + C(a) * r, y, o.y + 0.5 + S(a) * r, 0.28, snow && y > 0.6 ? '#eef2fb' : GREEN[v === 2 ? 2 : v][y > 0.6 ? 2 : y > 0.35 ? 1 : 0], o.x + 0.5, 0.1, o.y + 0.5); } }
      else if (o.type === 'wreck') { const w = wi++; { if (w % 2) solid.at(o.x + 3, 0, o.y + 2, Math.PI); car3(solid, WRECKS[w % 5], w % 3, 1); } }
      else if (o.type === 'mycar') { W.car = new H3.Group(); const g = new Geo(); g.at(0, 0, 0); car3(g, '#b0402e', 1); W.car.position.set(o.x, 0, o.y); add(g.done(), M.thing, 1, 1, W.car); scene.add(W.car); }
      else if (MODEL[o.type]) { if (o.type === 'lamp' && o.x % 2) solid.at(o.x + 1, 0, o.y + 1, Math.PI); MODEL[o.type](solid, v); }
    }
    // Loose things people left behind. Only to look at: nothing here blocks the way.
    const grass = (x, y) => m.gt[I(x, y)] === GR.GRASS && m.g[I(x, y)] === 1;
    for (let k = 0; k < m.W * m.H / 60; k++) { const x = 2 + Math.floor(rnd() * (m.W - 4)), y = 2 + Math.floor(rnd() * (m.H - 4)); if (m.block[I(x, y)] || m.g[I(x, y)] !== 1 || m.gt[I(x, y)] === GR.INDOOR) continue; const t = k % 12; use(x, y); const X = x + R(0.3, 0.7), Z = y + R(0.3, 0.7), a = R(0, 6); if (t === 0) solid.thing('tyre', X, 0.16, Z, a, 1, null, Math.PI / 2); else if (t === 1 || t === 7) solid.thing('carton', X, 0, Z, a, R(0.8, 1.1)); else if (t === 2) solid.thing('trash', X, 0, Z, a); else if (t === 3) solid.thing('rock', X, 0, Z, a, R(0.7, 1.3)); else if (t === 4) solid.thing('branch', X, 0, Z, a, 0.9); else if (t === 5) solid.at(X, 0, Z, a).use('plank').box(-0.4, 0, -0.06, 0.4, 0.04, 0.06, '#a88a64').box(-0.3, 0.03, 0.06, 0.45, 0.07, 0.16, '#98785a'); else if (t === 6) solid.at(X, 0, Z, a).use('plain').box(-0.08, 0, -0.05, 0.08, 0.012, 0.06, '#c8c2b0'); else if (t === 8) solid.thing('bottle', X, 0.07, Z, a, 1, null, 1.57); else if (t === 9) solid.thing('bucket', X, 0, Z, a); else if (t === 10 && grass(x, y)) solid.thing(k % 24 < 12 ? 'stump' : 'boulder', X, -0.02, Z, a, R(0.5, 0.8)); else solid.thing('food', X, 0, Z, a); }
    for (const b of m.blocks) { if (!b.grave) continue; for (let x = b.x; x < b.x + b.w; x++) for (const y of [b.y, b.y + b.h - 0.1]) { use(x, y); solid.at(0, 0, 0).use('metal').box(x + 0.1, 0, y, x + 0.16, 0.8, y + 0.06, '#2b2e33').box(x + 0.55, 0, y, x + 0.61, 0.8, y + 0.06, '#2b2e33').box(x, 0.6, y, x + 1, 0.65, y + 0.06, '#2b2e33'); } }
    for (const h of m.houses) { const z = h.y - 1.9; for (let x = h.x - 1; x < h.x + h.w + 1; x++) if (x > 2 && x < m.W - 3 && z > 2.5 && rnd() < 0.8 && grass(x, Math.floor(z))) { use(x, z); solid.at(0, 0, 0).use('wood', 1).box(x + 0.08, 0, z, x + 0.4, 0.85, z + 0.05, '#dcd6c6').box(x + 0.56, 0, z, x + 0.9, 0.85, z + 0.05, '#dcd6c6').box(x, 0.5, z + 0.05, x + 1, 0.58, z + 0.09, '#c4bda9'); } }
    const sprig = (x, z, k, s, c) => { const [u, v, w, h] = [[0, 0.5, 0.5, 0.5], [0.5, 0.625, 0.375, 0.375], [0, 0.125, 0.25, 0.375], [0.5, 0.25, 0.25, 0.25]][k], W0 = w / h, a = R(0, 3); use(x, z); for (let i = 0; i < 2; i++) { const b = a + i * 1.57, dx = C(b) * s * W0 / 2, dz = S(b) * s * W0 / 2; plant.quad(V(x - dx, 0, z - dz), V(x + dx, 0, z + dz), V(x + dx, s, z + dz), V(x - dx, s, z - dz), c, [[u, v], [u + w, v], [u + w, v + h], [u, v + h]], V(0, 1, 0)); } };
    for (let k = 0; k < m.W * m.H / 9; k++) { const x = 2 + Math.floor(rnd() * (m.W - 4)), y = 2 + Math.floor(rnd() * (m.H - 4)); if (!grass(x, y) || m.block[I(x, y)] || sn(x, y)) continue; const t = k % 6, n = t < 3 ? 1 : 2; for (let i = 0; i < n; i++) sprig(x + R(0, 1), y + R(0, 1), t < 2 ? 0 : t < 4 ? 1 : t === 4 ? 2 : 3, t < 2 ? R(0.45, 0.8) : t < 4 ? R(0.4, 0.6) : R(0.3, 0.55), t < 2 ? ['#a8b45c', '#b08a4a'][t] : '#e8f0d0'); }
    // Woods all around the map edge.
    const way = y => (m.exits || []).some(e => Math.abs(e.y + 0.5 - y) < 4.5); for (let x = -3; x < m.W + 3; x += 1.9) for (const y of [-4.6, -2.2, 0.4, m.H - 0.6, m.H + 2, m.H + 4.6]) if (rnd() < 0.85) tree(x + R(-0.5, 0.5), y + R(-0.5, 0.5), 1); for (let y = 2; y < m.H; y += 1.9) for (const x of [-4.6, -2.2, 0.4, m.W - 0.6, m.W + 2, m.W + 4.6]) if (rnd() < 0.85 && !way(y)) tree(x + R(-0.5, 0.5), y + R(-0.5, 0.5), 1);
    for (const k in chunk) { const c = chunk[k]; if (c.p.length) add(c.done(), { solid: M.thing, bark: M.bark, leaf: M.leaf, needle: M.needle, plant: M.plant }[c.kind], 1).matrixAutoUpdate = false; }
    { const g = new Geo(), up = V(0, 1, 0), e = 0.62, q = (a, b) => g.quad(V(-a, 0, -b), V(a, 0, b), V(a, 1, b), V(-a, 1, -b), '#fff', [[0, 0], [1, 0], [1, 1], [0, 1]], up); q(e, 0.1); q(0.12, e); const list = []; for (let y = 2; y < m.H - 2; y++) for (let x = 2; x < m.W - 2; x++) { if (!grass(x, y) || m.block[I(x, y)]) continue; const t = m.tall[I(x, y)]; if (t) for (let k = 0; k < 4; k++) list.push([x + R(0, 1), y + R(0, 1), R(0.85, 1.25), 1]); else if (rnd() < 0.5) list.push([x + R(0, 1), y + R(0, 1), R(0.2, 0.42), 0]); }
      const geo = g.done(), mx = new H3.Matrix4(), qt = new H3.Quaternion(), cl = new H3.Color(), by = {}; W.own.push(geo); W.grass = []; for (const q of list) { const k = Math.floor(q[0] / Q) + '_' + Math.floor(q[1] / Q); (by[k] || (by[k] = [])).push(q); }
      for (const k in by) { const im = new H3.InstancedMesh(geo, M.grass, by[k].length); by[k].forEach(([x, y, s, t], i) => { const snow = sn(x, y); mx.compose(V(x, 0, y), qt.setFromAxisAngle(up, R(0, 6)), V(t ? 1 : 0.8, s, t ? 1 : 0.8)); im.setMatrixAt(i, mx); cl.set(t ? snow ? ['#d8c68c', '#e4d49a', '#c2b474'][i % 3] : ['#d8be50', '#b5b748', '#e6c95f', '#9fab46'][i % 4] : snow ? '#dfe0d0' : ['#8fa242', '#a2b04a', '#b0a548'][i % 3]); im.setColorAt(i, cl); }); im.computeBoundingSphere(); im.receiveShadow = true; im.at = by[k]; im.matrixAutoUpdate = false; scene.add(im); W.grass.push(im); } }

    /* people at the camp */
    if (m.fire) { (G.camp || []).forEach((n, i) => { const r = new Rig(n.who), fx = n.f.x + 0.5, fz = n.f.y + 0.5; r.o.position.set(n.x / T, 0, n.y / T); r.o.rotation.y = Math.atan2(fx - n.x / T, fz - n.y / T); scene.add(r.o); W.npc.push({ n, r }); }); const fl = []; for (const c of Art.props.fire) { const t = new H3.CanvasTexture(c); t.magFilter = t.minFilter = H3.NearestFilter; t.generateMipmaps = false; t.colorSpace = H3.SRGBColorSpace; fl.push(t); } W.fl = fl; const flame = () => { const f = new H3.Sprite(new H3.SpriteMaterial({ map: fl[0], transparent: true })); f.scale.set(1.5, 1.95, 1); scene.add(f); return f; }; W.flame = flame(); W.burn = Array.from({ length: 15 }, flame); W.own.push(...fl); }

    /* lights */
    W.hemi = new H3.HemisphereLight('#8aa0ff', '#4a4440', 1); W.sun = new H3.DirectionalLight('#ffb765', 3); W.sun.castShadow = true; const sc = W.sun.shadow; sc.mapSize.set(2048, 2048); Object.assign(sc.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 90 }); sc.bias = -0.0006; sc.normalBias = 0.03; scene.add(W.hemi, W.sun, W.sun.target);
    const spot = (c, ang, dist, size) => { const s = new H3.SpotLight(c, 0, dist, ang, 0.45, 1.1); s.castShadow = true; s.shadow.mapSize.set(size, size); s.shadow.camera.near = 0.25; s.shadow.bias = -0.002; s.shadow.normalBias = 0.03; scene.add(s, s.target); return s; };
    W.lot = new Map(); W.torch = spot('#ffe9a8', 0.5, 15, 1024); W.door = spot('#ffa23c', 0.85, 17, 1024); W.glow = new H3.PointLight('#ffd9a0', 0, 5, 1.4); W.fireL = new H3.PointLight('#ff7a28', 0, 13, 1.25); W.lamps = [0, 1, 2].map(() => new H3.PointLight('#ffc27a', 0, 11, 1.3)); scene.add(W.glow, W.fireL, ...W.lamps); W.fresh = true; W.late = true; for (const l of [W.sun, W.torch, W.door]) l.shadow.autoUpdate = false;
    scene.fog = new H3.Fog('#000', 34, 62);
    W.blood = new H3.InstancedMesh(new H3.BufferGeometry().copy(new Geo().box(-0.5, -0.5, -0.5, 0.5, 0.5, 0.5, '#fff').done()), M.flat, 160); W.blood.frustumCulled = false; W.blood.instanceMatrix.setUsage(H3.DynamicDrawUsage); W.blood.setColorAt(0, new H3.Color('#900')); scene.add(W.blood);
    uniform.uHit.value = V(0, 0, 0); uniform.uP.value = V(0, 0, 0);
    gl.compile(scene, cam); // the night's lamps are all on here, so dusk does not stop to prepare them
  }
  function drop() { for (const o of W.own) o.dispose(); for (const q of W.tiles.values()) { q.tex.dispose(); q.mat.dispose(); } for (const o of W.icons.values()) o.dispose(); for (const q of W.grass || []) q.dispose(); W.blood.geometry.dispose(); W.blood.dispose(); for (const l of [W.sun, W.torch, W.door]) l.shadow.dispose(); for (const r of W.rigs.values()) r.mesh.skeleton.dispose(); for (const b of W.bodies) b.r.mesh.skeleton.dispose(); for (const n of W.npc) n.r.mesh.skeleton.dispose(); W = null; }

  /* ---------- what the player builds ---------- */
  const BOARD = ['#a8a888', '#8e9078', '#b6b294', '#82846c', '#9c9a7c'];
  // One bush of a crop: two crossed cards from the plant sheet, k picks the plant.
  function leafy(g, x, z, k, s, c, a) { const [u, v, w, h] = [[0, 0.5, 0.5, 0.5], [0.5, 0.625, 0.375, 0.375], [0, 0.125, 0.25, 0.375], [0.5, 0.25, 0.25, 0.25]][k], W0 = w / h; for (let i = 0; i < 2; i++) { const b = a + i * 1.57, dx = C(b) * s * W0 / 2, dz = S(b) * s * W0 / 2; g.quad(V(x - dx, 0.2, z - dz), V(x + dx, 0.2, z + dz), V(x + dx, 0.2 + s, z + dz), V(x - dx, 0.2 + s, z - dz), c, [[u, v], [u + w, v], [u + w, v + h], [u, v + h]], V(0, 1, 0)); } }
  // A run of upright planks on two rails, from (0,0) along +x. Broken ones drop out as it takes damage.
  function fence(g, x0, x1, hurt, seed, h) {
    const n = Math.max(1, Math.round((x1 - x0) / 0.17)), w = (x1 - x0) / n; g.use('wood', 1).box(x0, 0.42, -0.07, x1, 0.52, -0.025, '#7c7a62').box(x0, 1.26, -0.07, x1, 1.36, -0.025, '#7c7a62'); g.use('plank', 1);
    for (let i = 0; i < n; i++) { const q = Math.abs(S(seed * 3.7 + i * 12.9) * 43.7) % 1, k = (i * 5 + seed) % 7; if (hurt > 0 && k < hurt * 2) { if (k % 2) g.box(x0 + i * w + 0.01, 0, -0.02, x0 + (i + 1) * w - 0.01, 0.35 + q * 0.5, 0.03, BOARD[(i + seed) % 5]); continue; } const z = (q - 0.5) * 0.014; g.box(x0 + i * w + 0.006, 0, -0.025 + z, x0 + (i + 1) * w - 0.006, h + (q - 0.5) * 0.2, 0.022 + z, BOARD[(i * 3 + seed) % 5]); }
  }
  function raise(g, pl, b, G, door) {
    const m = G.m, x = b.x, y = b.y, sd = (x * 7 + y * 13) % 97, hurt = b.max ? b.board < b.max * 0.34 ? 2 : b.board < b.max * 0.67 ? 1 : 0 : 0;
    if (b.kind === 'wall' || b.kind === 'gate') {
      const link = (i, j) => { const q = G.built.find(o => o.x === i && o.y === j); return q ? /wall|gate/.test(q.kind) : m.g[j * m.W + i] !== 1; }, L = [link(x + 1, y), link(x, y + 1), link(x - 1, y), link(x, y - 1)], n = L.filter(Boolean).length; let v = b.v; if (n && !(L[0] || L[2])) v = 1; if (n && !(L[1] || L[3])) v = 0;
      if (b.kind === 'gate') { g.at(x + 0.5, 0, y + 0.5, v ? Math.PI / 2 : 0).use('wood', 1).box(-0.5, 0, -0.07, -0.37, 2.15, 0.07, '#6e5236').box(0.37, 0, -0.07, 0.5, 2.15, 0.07, '#6e5236').box(-0.56, 2.05, -0.06, 0.56, 2.17, 0.06, '#7c5e3e'); if (door) { door.v = v; const d = door.g; fence(d.at(0, 0, 0), 0.01, 0.73, hurt, sd, 1.75); d.use('metal').box(0.62, 0.9, 0.02, 0.68, 1.08, 0.06, '#4a4e52').box(0, 0.45, 0.02, 0.3, 0.5, 0.035, '#3c4044').box(0, 1.29, 0.02, 0.3, 1.34, 0.035, '#3c4044'); } return; }
      const arm = n < 2 ? v ? [0, 1, 0, 1] : [1, 0, 1, 0] : L; g.at(x + 0.5, 0, y + 0.5).use('wood', 1).box(-0.065, 0, -0.065, 0.065, 1.95, 0.065, '#6e5236'); arm.forEach((on, i) => { if (on || L[i]) fence(g.at(x + 0.5, 0, y + 0.5, -i * Math.PI / 2), 0.04, 0.5, hurt, sd + i * 5, 1.8); }); return;
    }
    if (b.kind === 'box') { g.at(0, 0, 0); g.thing('crate', x + 0.5, 0, y + 0.5, b.v ? Math.PI / 2 : 0, 1, '#b4c0b0'); return; }
    if (b.kind === 'camp') { const k = b.fuel > 0 ? 1 : 0.35; g.at(0, 0, 0).thing('fire', x + 0.5, 0, y + 0.5, sd, 0.95, k < 1 ? '#8a8a8a' : null); g.use('wood', 1); for (let i = 0; i < 3; i++) g.at(x + 0.5, 0.1 + i * 0.03, y + 0.5, i + sd).box(-0.3, 0, -0.045, 0.3, 0.09, 0.045, k < 1 ? '#1c1a18' : '#4a3222'); g.at(0, 0, 0).thing('pot', x + 0.84, 0, y + 0.86, sd, 0.8); return; }
    if (b.kind === 'plot') {
      const q = '#98785a'; g.at(x, 0, y).use('plank', 1).box(0.02, 0, 0.02, 0.98, 0.26, 0.08, q).box(0.02, 0, 0.92, 0.98, 0.26, 0.98, '#8a6a4c').box(0.02, 0, 0.08, 0.08, 0.25, 0.92, '#a08262').box(0.92, 0, 0.08, 0.98, 0.25, 0.92, '#a08262'); const soil = b.wet > 0 ? '#3c2a1c' : '#7c6044'; g.use('stone').box(0.08, 0.1, 0.08, 0.92, 0.2, 0.92, soil); for (const z of [0.28, 0.5, 0.72]) g.box(0.12, 0.2, z - 0.06, 0.88, 0.235, z + 0.06, soil);
      if (b.crop && pl) { const st = b.g >= 1 ? 4 : Math.floor(b.g * 4), on = b.crop === 'onion'; for (let i = 0; i < 9; i++) { const X = x + 0.22 + (i % 3) * 0.28, Z = y + 0.28 + Math.floor(i / 3) * 0.22; leafy(pl, X, Z, on ? 3 : 2, [0.16, 0.3, 0.44, 0.58, 0.62][st], st === 4 ? on ? '#d8cf7a' : '#c8d070' : on ? '#d0f090' : '#b4e078', i * 1.3); if (st === 4 && i % 2 === 0) g.at(0, 0, 0).thing(b.crop, X + 0.08, 0.22, Z + 0.08, i, 1.1); } } return;
    }
    if (b.kind === 'gen') { const a = b.fuel > 0; g.use('paint').box(x + 0.16, 0.16, y + 0.22, x + 0.84, 0.56, y + 0.78, '#b0402e').use('metal').box(x + 0.12, 0.06, y + 0.18, x + 0.88, 0.12, y + 0.22, '#3a3c3e').box(x + 0.12, 0.06, y + 0.78, x + 0.88, 0.12, y + 0.82, '#3a3c3e').box(x + 0.12, 0.62, y + 0.18, x + 0.88, 0.66, y + 0.22, '#3a3c3e').box(x + 0.12, 0.62, y + 0.78, x + 0.88, 0.66, y + 0.82, '#3a3c3e'); for (const [i, k] of [[0.12, 0.18], [0.84, 0.18], [0.12, 0.78], [0.84, 0.78]]) g.box(x + i, 0, y + k, x + i + 0.04, 0.66, y + k + 0.04, '#3a3c3e'); g.box(x + 0.2, 0.56, y + 0.3, x + 0.62, 0.72, y + 0.7, '#26282a').prism(x + 0.74, y + 0.5, 0.56, 0.8, 0.035, 0.035, 7, '#6a6460', { both: 1 }).use('plain').box(x + 0.24, 0.3, y + 0.775, x + 0.44, 0.46, y + 0.79, a ? '#ffd070' : '#2a2622').use('metal').prism(x + 0.5, y + 0.1, 0, 2.1, 0.025, 0.02, 6, '#55585a', { both: 1 }).use('plain').box(x + 0.36, 2.02, y + 0.04, x + 0.64, 2.16, y + 0.2, a ? '#fff2c0' : '#6a6a60'); return; }
    if (b.kind === 'barrel') { g.at(0, 0, 0).thing('barrel', x + 0.5, 0, y + 0.5, sd, 1); if (b.water >= 1) g.use('plain').at(x + 0.5, 0, y + 0.5).prism(0, 0, 0.86, 0.9, 0.24, 0.24, 10, '#4f7f92'); return; }
    if (b.kind === 'roll') { g.at(x + 0.5, 0, y + 0.5, b.v ? Math.PI / 2 : 0).use('cloth', 1).box(-0.36, 0, -0.7, 0.36, 0.07, 0.72, '#5d7a50').box(-0.33, 0.07, -0.15, 0.33, 0.13, 0.7, '#6f8c5e').box(-0.34, 0.07, -0.26, 0.34, 0.15, -0.13, '#8aa478').box(-0.26, 0.07, -0.66, 0.26, 0.17, -0.34, '#e0d8c4'); }
  }
  // All of it is one mesh, redone when something changes. The gates hang on their own hinges.
  function homes(G, dt) {
    const H = W.home || (W.home = { key: '', own: [], gates: [], flames: [] }); if ((H.t = (H.t || 0) - dt) < 0) {
      H.t = 0.12; const key = G.built.map(b => [b.kind, b.x, b.y, b.board < b.max * 0.34 ? 2 : b.board < b.max * 0.67 ? 1 : 0, b.fuel > 0, b.crop, b.g >= 1 ? 4 : Math.floor((b.g || 0) * 4), b.wet > 0, b.water >= 1].join()).join('|');
      if (key !== H.key) {
        H.key = key; for (const o of H.own) { scene.remove(o); o.traverse(q => q.geometry && q.geometry.dispose && !q.isSprite && q.geometry.dispose()); } H.own = []; H.gates = []; for (const f of H.flames) scene.remove(f.s); H.flames = []; if (!G.built.length) return; const g = new Geo(), pl = new Geo(); g.jit = 0.05;
        // Grass is trodden flat where something stands.
        const no = new H3.Matrix4().makeScale(0, 0, 0), cut = H.cut || (H.cut = new Set()), fresh = G.built.filter(b => !cut.has(b.x + ',' + b.y)); for (const b of fresh) cut.add(b.x + ',' + b.y); if (fresh.length) for (const im of W.grass) { const q = im.at[0]; if (!fresh.some(b => Math.abs(b.x - q[0]) < 17 && Math.abs(b.y - q[1]) < 17)) continue; im.at.forEach((q, i) => { if (fresh.some(b => q[0] > b.x - 0.45 && q[0] < b.x + 1.45 && q[1] > b.y - 0.45 && q[1] < b.y + 1.45)) im.setMatrixAt(i, no); }); im.instanceMatrix.needsUpdate = true; }
        for (const b of G.built) { const door = b.kind === 'gate' ? { g: new Geo() } : null; raise(g, pl, b, G, door); if (door) { const o = new H3.Group(), q = new H3.Mesh(door.g.done(), M.thing); q.castShadow = q.receiveShadow = true; o.add(q); o.position.set(b.x + 0.5 - (door.v ? 0 : 0.37), 0, b.y + 0.5 + (door.v ? 0.37 : 0)); scene.add(o); H.own.push(o); H.gates.push({ b, o, base: door.v ? Math.PI / 2 : 0 }); } if (b.kind === 'camp' && b.fuel > 0) { const s = new H3.Sprite(new H3.SpriteMaterial({ map: W.fl[0], transparent: true })); s.scale.set(1.1, 1.45, 1); s.position.set(b.x + 0.5, 0.66, b.y + 0.5); scene.add(s); H.flames.push({ s, b }); } }
        for (const [q, mt] of [[g, M.thing], [pl, M.plant]]) if (q.p.length) { const o = new H3.Mesh(q.done(), mt); o.castShadow = o.receiveShadow = true; scene.add(o); H.own.push(o); }
      }
    }
    for (const q of H.gates) q.o.rotation.y = q.base + (q.b.open || 0) * 1.6; for (const f of H.flames) { f.s.material.map = W.fl[Math.floor(G.t * 9 + f.b.x) & 3]; f.s.visible = f.b.fuel > 0; }
    // The next piece, as a tinted ghost.
    const q = G.plan && G.spot, k = q ? [q.kind, q.x, q.y, q.v, !!q.why].join() : ''; if (k !== H.ghost) { H.ghost = k; if (H.gm) { scene.remove(H.gm); H.gm.geometry.dispose(); H.gm = null; } if (q) { const g = new Geo(); if (q.kind === 'undo') g.at(q.x, 0, q.y).use('plain').box(0, 0, 0, 1, 1.1, 1, '#fff'); else raise(g, null, Object.assign({ fuel: 1, wet: 1 }, q), G, { g }); if (q.kind === 'gate') g.at(q.x + 0.5, 0, q.y + 0.5, q.v ? Math.PI / 2 : 0).use('plain').box(-0.37, 0, -0.03, 0.37, 1.75, 0.03, '#fff'); H.gm = new H3.Mesh(g.done(), q.why ? M.no : M.yes); scene.add(H.gm); } }
    if (H.gm) H.gm.material.opacity = 0.5 + S(G.t * 5) * 0.12;
  }

  /* ---------- drawing a frame ---------- */
  function init(c) {
    if (gl || dead) return !dead; canvas = c;
    try { gl = new H3.WebGLRenderer({ canvas: c, antialias: false, powerPreference: 'high-performance' }); } catch (e) { dead = true; return false; }
    gl.shadowMap.enabled = true; gl.shadowMap.type = H3.PCFShadowMap; cam = new H3.PerspectiveCamera(FOV, 1, 4, 90); size(VW, VH);
    c.addEventListener('webglcontextlost', e => e.preventDefault()); return true;
  }
  let dist = 28;
  function size(w, h) { VW = w; VH = h; if (!gl) return; gl.setPixelRatio(1); gl.setSize(w, h, false); cam.aspect = w / h; const t = Math.tan(FOV * Math.PI / 360); dist = Math.max(12 / (2 * t), 10 / (2 * t * cam.aspect)); cam.updateProjectionMatrix(); }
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
    M.lamp.color.set(G.dark ? '#14161c' : '#ffc765'); M.water.map.offset.set(S(t * 0.25) * 0.04, t * 0.02 % 1);
    uniform.uHit.value.set(X, G.p.hide ? 0 : 1, Z);
    /* sky */
    const nt = 1 - day, sunK = clamp(day * 2.2, 0, 1) * (storm ? 0.32 : 1), moon = clamp((nt - 0.62) * 3, 0, 1) * (storm ? 0.4 : 1), useMoon = sunK < 0.02;
    const el = useMoon ? 0.75 : 0.28 + day * 0.42, az = useMoon ? 2.4 : -2.5, sx = C(az) * C(el), sz = S(az) * C(el) * 0.75; W.sun.target.position.set(Math.round(cx * 2) / 2, 0, Math.round(cz * 2) / 2); W.sun.position.copy(W.sun.target.position).add(V(sx, S(el), sz).multiplyScalar(42)); W.sun.color.copy(useMoon ? mix('#6f8cff', '#8ea6ff', 0.5) : mix('#ff8636', '#ffc87c', clamp(day * 1.25, 0, 1))); W.sun.intensity = useMoon ? 0.9 * moon : (G.sky === 'snow' ? 3 : 5.6) * sunK;
    W.hemi.color.copy(mix('#2c3a78', storm ? '#7f8ea6' : '#7f95ee', clamp(day * 1.5, 0, 1))); W.hemi.groundColor.copy(mix('#141628', storm ? '#4c5058' : '#6a6070', clamp(day * 1.5, 0, 1))); W.hemi.intensity = lerp(0.75, storm ? 2.6 : G.sky === 'snow' ? 1.75 : 2.3, clamp(day * 1.5, 0, 1)) + (G.bolt > 0 ? 3 : 0); scene.fog.near = dist + 8; scene.fog.far = dist + 36; scene.fog.color.copy(mix('#05070f', storm ? '#39414c' : '#5a5f86', clamp(day * 1.4, 0, 1))); scene.background = scene.fog.color;
    /* houses open up when you go in */
    let inside = null; for (const h of W.houses) { const far = Math.abs(h.h.x + h.h.w / 2 - X) > 44 || Math.abs(h.h.y + h.h.h / 2 - Z) > 44; if (far && !h.open) continue; const o = inH(h.h, X, Z); if (o) inside = h; if (o !== h.open) { h.open = o; h.parts.forEach((q, i) => { q.material = o ? M.ghost : h.mats[i]; }); } }
    for (const q of W.doors) { const a = q.d.open, hp = q.d.board || 0; q.bar.forEach((b, i) => { b.visible = hp > [0, 34, 67][i]; }); q.o.rotation.y = q.base + (q.vert ? -1 : 1) * a * 1.5; }
    /* lights */
    // By day the torch, the lit house and the street lamps are out of the picture altogether: a lamp that is off still costs every pixel.
    const late = clamp((nt - 0.17) * 8, 0, 1); if (late > 0 !== W.late) { W.late = late > 0; for (const l of [W.torch, W.door, ...W.lamps]) l.visible = W.late; W.fresh = true; }
    const dir = [C(p.a), S(p.a)], on = p.light && !p.hide && !p.drive && !p.sleep && G.over !== 'dead'; W.torch.position.set(X + dir[0] * 0.3, 1.25, Z + dir[1] * 0.3); W.torch.target.position.set(X + dir[0] * 6, 0.1, Z + dir[1] * 6); W.torch.intensity = on ? late * lerp(4, 62, clamp(nt * 1.6 - 0.3, 0, 1)) * (0.97 + Math.random() * 0.03) : 0;
    W.glow.position.set(X, 1.7, Z); W.glow.intensity = G.muzzle > 0 ? 40 : 1.1 * clamp(nt * 1.5 - 0.4, 0, 1); W.glow.distance = G.muzzle > 0 ? 14 : 5;
    const fl = 0.86 + S(t * 11) * 0.06 + S(t * 17.3) * 0.05 + Math.random() * 0.03, nk = 0.25 + nt * 0.75; if (W.flame && m.fire) { W.flame.visible = !m.fire.b; const b = G.fires[0], fx = b ? b.x / T : m.fire.x + 0.5, fz = b ? b.y / T : m.fire.y + 0.5; W.fireL.position.set(fx, 1.1, fz); W.fireL.intensity = (b ? 55 : 30) * fl * nk; W.flame.material.map = W.fl[Math.floor(t * 9) & 3]; W.flame.position.set(m.fire.x + 0.5, 0.85, m.fire.y + 0.5); W.burn.forEach((q, i) => { const f = G.fires[i / 5 | 0]; q.visible = !!f; if (!f) return; const a = i * 1.7, e = i % 5 ? 0.85 : 0; q.position.set(f.x / T + C(a) * e, 0.7, f.y / T + S(a) * e); q.material.map = W.fl[Math.floor(t * 9 + i) & 3]; q.scale.setScalar(Math.min(1, f.t) * 1.3); }); }
    const L = m.lamps.filter(l => l.ph < 7.5 && (l.gen ? l.gen.fuel > 0 : !G.dark) && Math.abs(l.x - cx) < 20 && Math.abs(l.y - cz) < 20).map(l => [Math.hypot(l.x - cx, l.y - cz), l]).sort((a, b) => a[0] - b[0]); W.lamps.forEach((q, i) => { const l = L[i]; if (!l) { q.intensity = 0; return; } const f = l[1].ph > 5 && S(t * 23 + l[1].ph) > 0.7 ? 0.15 : 1; if (l[1].gen) q.position.set(l[1].x + 0.5, 2.1, l[1].y + 0.5); else q.position.set(l[1].x + (l[1].x % 2 ? -0.35 : 1.35), 3.9, l[1].y + 0.5); q.intensity = 24 * f * clamp((nt - 0.45) * 4, 0, 1) * clamp((16 - l[0]) / 3, 0, 1); });
    const car = W.car, K = G.car; let lit = null, ld = 40; for (const h of m.houses) if (h.lit) { const d = Math.hypot(h.x - X, h.y - Z); if (d < ld) { ld = d; lit = h; } }
    if (car) { if (K) { car.rotation.y = -K.a; car.position.set(K.x / T - 1.5 * C(K.a) + S(K.a), K.run ? Math.random() * 0.02 : 0, K.y / T - 1.5 * S(K.a) - C(K.a)); } else if (G.power) car.position.y = Math.random() * 0.02; }
    for (const c of G.lot || []) { let o = W.lot.get(c); if (!o) { o = new H3.Group(); const g = new Geo(); g.at(0, 0, 0); car3(g, WRECKS[c.paint], { saloon: 0, pickup: 1, van: 2 }[c.kind], 1); const q = new H3.Mesh(g.done(), M.thing); q.castShadow = q.receiveShadow = true; o.add(q); scene.add(o); W.lot.set(c, o); } o.visible = Math.abs(c.x / T - X) < 34 && Math.abs(c.y / T - Z) < 34; o.rotation.y = -c.a; o.position.set(c.x / T - 1.5 * C(c.a) + S(c.a), c.run ? Math.random() * 0.02 : 0, c.y / T - 1.5 * S(c.a) - C(c.a)); }
    const D = p.drive && G.cur || K, beam = D ? D.run : G.power; if (beam && car) { const a = D ? D.a : 0, x = D ? D.x / T : m.truck.x + 1.5, y = D ? D.y / T : m.truck.y + 1; W.door.color.set('#fff0c0'); W.door.position.set(x + C(a) * 1.6, 0.7, y + S(a) * 1.6); W.door.target.position.set(x + C(a) * 8, 0.1, y + S(a) * 8); W.door.intensity = 75 * late; W.door.angle = 0.5; } else if (lit) { const d = lit.doorAt; W.door.color.set('#ffa23c'); W.door.angle = 0.85; W.door.position.set(d.x + 0.5, 1.5, d.y - 2.6); W.door.target.position.set(d.x + 0.5, -0.6, d.y + 3.5); W.door.intensity = 70 * fl * nk * late; } else W.door.intensity = 0;
    homes(G, dt);
    /* actors */
    const seenZ = new Set(); for (const z of G.zs) { const r = rigFor(z); seenZ.add(z); r.o.visible = z.vis; if (!z.vis) { z.was3 = z.step; continue; } r.o.position.set(z.x / T, 0, z.y / T); turn(r.o, z.a, k * 0.7);
      const mv = Math.abs(z.step - (z.was3 || 0)) > 0.0005; z.was3 = z.step; z.mv3 = mv ? 0.12 : (z.mv3 || 0) - dt; let a = 'idle', q = 0; if (z.hurt > 0) a = 'hurt'; else if (z.wind > 0) { a = 'wind'; q = 1 - z.wind / z.k.wind; } else if (z.hit > 0) a = 'bite'; else if (z.mv3 > 0) a = 'walk'; act(r, z.kind, a, q, t, z.ph || 0, z.st === 'chase' ? 2 : 0, dt, Math.min(1, dt * (a === 'walk' ? 12 : 18))); r.mesh.material = z.flash > 0 ? M.white : M.skin; }
    let P = W.player; const fem = p.who && p.who.look.body ? 1 : 0; if (P && P.fem !== fem) { scene.remove(P.o); P.mesh.skeleton.dispose(); P = null; } if (!P) { P = W.player = new Rig('player', 0, fem); P.fem = fem; P.o.rotation.y = face(p.a); scene.add(P.o); } { const g = dressed(p.wear, p.who); if (P.mesh.geometry !== g) { P.mesh.geometry = g; } P.tool.geometry = toolGeo[p.wear.hand] || toolGeo.pipe; } P.o.visible = !p.hide && !p.drive && G.over !== 'dead'; P.o.position.set(X, 0, Z); turn(P.o, p.a, k); { let a = 'idle', q = 0; if (p.swing > -0.1 && p.swing < 0.2 && p.swung) { a = 'swing'; q = clamp(1 - p.swing / 0.2, 0, 1); } else if (p.aim > 0) { a = 'shoot'; q = clamp((p.aim - 0.2) * 7, 0, 1); } else if (p.inv > 0.45) a = 'hurt'; else if (p.busy) { a = { eat: 'eat', drink: 'drink', sip: 'drink', fill: 'use', pills: 'eat', heal: 'heal', board: 'build', power: 'build', mend: 'build', make: 'build', sleep: 'sit', raise: 'build', undo: 'build', patch: 'build', chop: 'build', fish: 'fish', tap: 'drink' }[p.busy.kind] || 'use'; q = p.busy.kind === 'fish' ? +p.busy.on : p.busy.t / p.busy.need; if (p.busy.kind === 'make' && p.busy.o.fire) a = 'use'; } else if (p.sleep) a = 'sit'; else if (p.crouch) a = 'sneak'; else if (p.moving) a = p.loud > 1 ? 'run' : 'walk'; const w = p.hurt && p.hurt.leg; limp = w ? clamp(w.v / 70, 0, 1) * (w.wrap ? 0.5 : 0.9) : 0; act(P, 'player', a, q, t, 0, p.moving, dt, Math.min(1, dt * (a === 'swing' ? 40 : 16))); limp = 0; const gun = a === 'shoot'; P.gun.visible = gun; P.tool.visible = !gun && p.wear.hand !== 'fists' && !/eat|drink|heal|sit|fish/.test(a); }
    for (const f of G.falls) if (!f.r3) { f.r3 = new Rig(f.who === 'player' ? 'player' : f.look || f.who, 0, f.who === 'player' && p.who && p.who.look.body); if (f.who === 'player') { f.r3.mesh.geometry = dressed(p.wear, p.who); f.r3.tool.geometry = toolGeo[p.wear.hand] || toolGeo.pipe; } f.r3.o.position.set(f.x / T, 0, f.y / T); f.r3.o.rotation.y = face(f.a || 0); f.r3.back = Math.random() < 0.5 ? 1 : -1; scene.add(f.r3.o); W.bodies.push({ r: f.r3, t: 0 }); }
    for (const b of W.bodies) if (b.t < 1.05) { b.t += dt; b.r.pose(fallPose(clamp(b.t / 0.95, 0, 1), b.r.back), Math.min(1, dt * 30)); } while (W.bodies.length > 26) { const b = W.bodies.shift(); scene.remove(b.r.o); b.r.mesh.skeleton.dispose(); }
    const seenS = new Set(); for (const s of G.surv) { const r = rigFor(s); seenS.add(s); const hid = m.gt[Math.floor(s.y / T) * m.W + Math.floor(s.x / T)] === 4; r.o.visible = !s.ride && (!hid || Logic.los(m, p.x, p.y, s.x, s.y) && !!inside); r.o.position.set(s.x / T, 0, s.y / T); turn(r.o, s.a, k * 0.8); const mv = Math.abs(s.step - (s.was3 || 0)) > 0.0005; s.was3 = s.step; s.mv3 = mv ? 0.12 : (s.mv3 || 0) - dt; let a = 'idle', q = 0; if (s.hurt > 0) a = 'hurt'; else if (s.swing > -0.1 && s.swing < 0.24 && s.cd > 0) { a = 'swing'; q = clamp(1 - s.swing / 0.24, 0, 1); } else if (s.act === 'use') a = 'use'; else if (s.act === 'rest') a = 'sit'; else if (s.sneak) a = 'sneak'; else if (s.mv3 > 0) a = 'walk'; act(r, s.who, a, q, t, s.ph, s.mv3 > 0, dt, Math.min(1, dt * 16)); }
    for (const [z, r] of W.rigs) if (!seenZ.has(z) && !seenS.has(z)) { scene.remove(r.o); W.rigs.delete(z); r.mesh.skeleton.dispose(); }
    for (const { n, r } of W.npc) { r.o.visible = Math.abs(n.x / T - X) < 34 && Math.abs(n.y / T - Z) < 34; if (!r.o.visible) continue; if (n.aim !== undefined && n.cool > 0) { turn(r.o, n.aim, k); act(r, n.who, 'shoot', clamp(n.cool * 3, 0, 1), t, n.ph, 0, dt, Math.min(1, dt * 14)); } else act(r, n.who, n.sit ? 'sit' : 'idle', 0, t, n.ph, 0, dt, Math.min(1, dt * 6)); }
    /* things to pick up, blood in the air */
    const close = o => Math.abs(o.x / T - X) < 30 && Math.abs(o.y / T - Z) < 30;
    for (const o of G.items) { if (!close(o)) continue; let s = W.items.get(o); if (!s) { const id = o.part || o.type; let q = W.icons.get(id); if (!q) { q = new H3.CanvasTexture(Art.icons[id]); q.magFilter = q.minFilter = H3.NearestFilter; q.generateMipmaps = false; q.colorSpace = H3.SRGBColorSpace; W.icons.set(id, q); } s = new H3.Sprite(new H3.SpriteMaterial({ map: q, transparent: true, fog: false })); const e = o.type === 'part' ? 0.85 : 0.6; s.scale.set(e, e, 1); scene.add(s); W.items.set(o, s); } s.visible = !m.gt || m.gt[Math.floor(o.y / T) * m.W + Math.floor(o.x / T)] !== 4 || !!inside; s.position.set(o.x / T, 0.5 + S(t * 3 + o.x) * 0.06, o.y / T); s.material.color.setScalar(o.type === 'part' ? 1 : lerp(0.35, 1, day)); }
    for (const [o, s] of W.items) if (!close(o) || !G.items.includes(o)) { scene.remove(s); s.material.dispose(); W.items.delete(o); }
    { const mx = new H3.Matrix4(), c = new H3.Color(); let n = 0; for (const f of G.fx) { if (f.slam || n >= 160) continue; if (f.bottle) { const q = f.t / f.dur; mx.makeRotationX(f.t * 14).scale(V(0.1, 0.3, 0.1)).setPosition(f.x / T, 1.1 + S(q * Math.PI) * 1.2 - q, f.y / T); c.set('#5fa06f'); } else { const s = 0.035 * (f.s + 1); mx.makeScale(s, s, s).setPosition(f.x / T, f.z / T * 1.4, f.y / T); c.set(f.c); } W.blood.setMatrixAt(n, mx); W.blood.setColorAt(n++, c); } W.blood.count = n; W.blood.instanceMatrix.needsUpdate = true; W.blood.instanceColor.needsUpdate = true; }
    G.ground.near(G.cam.x, G.cam.y, 29, W.warm ? 0 : 25); W.warm = true; G.ground.work(G.ground.todo.length > 5 ? 6 : 2.5); W.dirtyT -= dt; const wet = W.dirtyT <= 0; if (wet) W.dirtyT = 0.3;
    for (const c of G.ground.map.values()) { if (!c.ready) continue; let q = W.tiles.get(c); if (!q) { const tex = new H3.CanvasTexture(c.c); tex.magFilter = tex.minFilter = H3.NearestFilter; tex.generateMipmaps = false; tex.colorSpace = H3.SRGBColorSpace; const mat = new H3.MeshLambertMaterial({ map: tex }), o = new H3.Mesh(W.tileGeo, mat), w = W; o.receiveShadow = true; o.position.set(c.tx, 0, c.ty); o.updateMatrix(); o.updateMatrixWorld(true); o.matrixAutoUpdate = false; scene.add(o); q = { tex, mat, o }; W.tiles.set(c, q); c.dirty = false; c.free = () => { w.root.remove(o); tex.dispose(); mat.dispose(); w.tiles.delete(c); }; } else if (c.dirty && wet) { q.tex.needsUpdate = true; c.dirty = false; } }
    // Shadows take as long to draw as everything else together, so they take turns: the sun on one frame, the lamps on the next.
    { const n = W.turn = (W.turn || 0) + 1, f = W.fresh, half = W.low ? 3 : 2; W.fresh = false; W.sun.shadow.needsUpdate = f || n % half === 0; W.torch.shadow.needsUpdate = W.torch.intensity > 0 && (f || n % half === 1); W.door.shadow.needsUpdate = W.door.intensity > 0 && (f || (beam ? n % half === 1 : n % 8 === 3)); }
    gl.render(scene, cam);
  }
  // For checking the models: everybody in a row, standing and walking.
  function lineup(tall) {
    const sc = new H3.Scene(), sun = new H3.DirectionalLight('#ffd7a0', 4), f = new Geo(); sun.position.set(-3, 5, 4); sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 5, bottom: -5 }); sun.shadow.mapSize.set(2048, 2048); sc.add(sun, new H3.HemisphereLight('#a0b4ff', '#6a6060', 2)); sc.background = new H3.Color('#6a7068'); f.quad(V(-20, 0, 20), V(20, 0, 20), V(20, 0, -20), V(-20, 0, -20), '#77796c'); const fl = new H3.Mesh(f.done(), M.flat); fl.receiveShadow = true; sc.add(fl);
    Object.keys(LOOK).filter(k => !k.includes('|')).forEach((k, i) => { const r = new Rig(k), row = i % 2, x = (i - 7.5) * 0.62; r.o.position.set(x, 0, row ? -1.1 : 0); r.o.rotation.y = i % 3 === 2 ? 2.4 : 0.4; r.pose(poseOf(LOOK[k].gore ? k : 'player', i % 2 ? 'walk' : 'idle', 0, 1 + i, i, LOOK[k].gore ? 1 : 0, 0.15 + i * 0.07, 1.6), 1); sc.add(r.o); });
    gl.setPixelRatio(1); gl.setSize(1300, 560, false); const c = new H3.PerspectiveCamera(20, 1300 / 560, 1, 80); c.position.set(0, 4.5, 10.5); c.lookAt(0, 0.6, -0.4); gl.render(sc, c);
  }
  // A film strip of one person moving, for checking the walk: who, tiles a second, action, side or front.
  function strip(rows) {
    const sc = new H3.Scene(), sun = new H3.DirectionalLight('#ffd7a0', 4), f = new Geo(); sun.position.set(-3, 5, 4); sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 7, bottom: -7 }); sun.shadow.mapSize.set(2048, 2048); sc.add(sun, new H3.HemisphereLight('#a0b4ff', '#6a6060', 2)); sc.background = new H3.Color('#6a7068'); f.quad(V(-20, 0, 20), V(20, 0, 20), V(20, 0, -20), V(-20, 0, -20), '#77796c'); const fl = new H3.Mesh(f.done(), M.flat); fl.receiveShadow = true; sc.add(fl);
    rows.forEach(([who, v, a, turn, mv], j) => { const T2 = 2 * stepOf(v / new Rig(who).o.scale.x) / (v / new Rig(who).o.scale.x); for (let i = 0; i < 10; i++) { const r = new Rig(who), o = r.o, n = Math.round((1.2 + T2 * i / 10) * 60); if (who === 'player') r.mesh.geometry = dressed({ hand: 'axe' }); for (let k = 0; k <= n; k++) { o.position.set(0, 0, v * k / 60); o.rotation.y = 0; act(r, who, a, 0, k / 60, j, mv || 0, 1 / 60, 0.25); } o.position.set((i - 4.5) * 1.15, 0, -j * 2.2); o.rotation.y = turn; sc.add(o); } });
    gl.setPixelRatio(1); gl.setSize(1300, 260 * rows.length, false); const H = 12 * 260 * rows.length / 1300, e = 0.32, m = -(rows.length - 1) * 1.1, D = 40, c = new H3.PerspectiveCamera(2 * Math.atan(H / 2 / D) * 360 / TAU, 5 / rows.length, 1, 80); c.position.set(0, 0.8 + D * S(e), m + D * C(e)); c.lookAt(0, 0.8, m); gl.render(sc, c);
  }
  // One person near the camera: who, action, turn, [x, y, z] looked at, how near.
  function close(list) {
    const sc = new H3.Scene(), sun = new H3.DirectionalLight('#ffe0b0', 4); sun.position.set(3, 5, 6); sc.add(sun, new H3.HemisphereLight('#a0b4ff', '#6a6060', 2.4)); sc.background = new H3.Color('#6a7068'); const n = list.length; list.forEach(([who, a, turn, hand, q, woman, gun], i) => { const r = new Rig(who, 0, woman); if (who === 'player') r.mesh.geometry = dressed({ hand: hand || 'axe' }, { look: { body: woman || 0, cut: 0, skin: 0, hair: 3, coat: 1 } }); if (r.tool && hand && toolGeo[hand]) r.tool.geometry = toolGeo[hand]; if (gun) { r.tool.visible = false; r.gun.visible = true; } const v = a === 'walk' ? 2 : a === 'run' ? 4.4 : 0; for (let f = 0; f < 70; f++) { r.o.position.set(0, 0, v * f / 60); act(r, who, a, q || 0, f / 60, 0, v > 0, 1 / 60, 0.3); } r.o.position.set((i - (n - 1) / 2) * 1.25, 0, 0); r.o.rotation.y = turn; sc.add(r.o); });
    gl.setPixelRatio(1); gl.setSize(1300, 620, false); const c = new H3.PerspectiveCamera(2 * Math.atan(1.25 * n * 620 / 1300 / 2 / 20) * 360 / TAU, 1300 / 620, 1, 50); c.position.set(0, 2.5, 20); c.lookAt(0, 0.95, 0); gl.render(sc, c);
  }
  // For test/rig.js: move one person for a while and write down where every joint really is, frame by frame.
  function gauge(who, v, a, sec, o) {
    o = o || {}; const r = new Rig(who, 0, o.woman), out = [], p = V(0, 0, 0), k = r.o.scale.x; for (let f = 0; f <= sec * 60; f++) { r.o.position.set(0, 0, v * f / 60); act(r, who, a, o.q ? o.q(f / 60) : 0, f / 60, o.ph || 0, v > 0, 1 / 60, o.rate || 0.25); r.o.updateMatrixWorld(true); const j = {}; for (const n of JN) { r.B[n].getWorldPosition(p); j[n] = [p.x / k, p.y / k, p.z / k]; } if (r.tool) { r.tool.getWorldPosition(p); j.tool = [p.x / k, p.y / k, p.z / k]; } for (const s of ['L', 'R']) { const b = r.B['f' + s]; for (const [n, z] of [['heel', -HEEL], ['ball', BALL]]) { b.localToWorld(p.set(0, -ANKLE, z)); j[n + s] = [p.x / k, p.y / k, p.z / k]; } j['knee' + s] = r.B['k' + s].rotation.x; j['elbow' + s] = r.B['e' + s].rotation.x; } out.push(j); } return out;
  }
  // The skin itself: every point must hang on real bones with shares that add up to one.
  function skinCheck(who, me) { const g = me ? dressed({ hand: 'axe' }, me) : bodyGeo(who), w = g.attributes.skinWeight, q = g.attributes.skinIndex, p = g.attributes.position; let bad = 0; const used = new Set(); for (let i = 0; i < w.count; i++) { let t = 0; for (let k = 0; k < 4; k++) { const v = w.array[i * 4 + k]; t += v; if (v < 0 || q.array[i * 4 + k] >= JN.length) bad++; if (v > 0) used.add(JN[q.array[i * 4 + k]]); } if (Math.abs(t - 1) > 1e-4 || !isFinite(p.array[i * 3] + p.array[i * 3 + 1] + p.array[i * 3 + 2])) bad++; } let sx = 0, sn = 0; for (let i = 0; i < w.count; i++) if (p.array[i * 3] > 0 && p.array[i * 3 + 1] < 0.08) { sx += p.array[i * 3]; sn++; } return { foot: sx / sn, points: w.count, bad, unused: JN.filter(n => !used.has(n)) }; }
  // The person being chosen on the first screen, turning slowly, copied into a small canvas.
  let booth = null;
  function portrait(canvas, me, t) {
    if (!gl || dead || !M) return; if (!booth) { const sc = new H3.Scene(), sun = new H3.DirectionalLight('#ffcf98', 4.2), rim = new H3.DirectionalLight('#8aa4ff', 2.4); sun.position.set(3, 4, 5); rim.position.set(-4, 3, -4); sc.add(sun, rim, new H3.HemisphereLight('#9fb0e8', '#6a5a50', 1.7)); sc.background = new H3.Color('#3a3733'); booth = { sc }; }
    const B = booth, fem = me.look.body ? 1 : 0, wear = { hand: 'axe', feet: me.job === 'post' ? 'soft' : undefined }, g = dressed(wear, me); if (!B.r || B.fem !== fem) { if (B.r) { B.sc.remove(B.r.o); B.r.mesh.skeleton.dispose(); } B.r = new Rig('player', 0, fem); B.fem = fem; B.sc.add(B.r.o); } B.r.mesh.geometry = g;
    const dt = B.t === undefined ? 0 : clamp(t - B.t, 0, 0.1), z = B.z = (B.z || 0) + 1.9 * dt; B.t = t; B.r.o.position.set(0, 0, z); B.r.o.rotation.y = 0; act(B.r, 'player', 'walk', 0, t, 0, true, dt, Math.min(1, dt * 16)); B.r.o.position.z = 0; if (B.r.live) B.r.live.z = z; B.r.o.rotation.y = 0.5 + S(t * 0.5) * 0.9; if (B.r.live) B.r.live.yw = 0;
    const el = gl.domElement, a = el.width / el.height, c = B.c || (B.c = new H3.PerspectiveCamera(20, 1, 1, 30)); c.aspect = a; c.fov = a < 1 ? 20 / a : 20; c.updateProjectionMatrix(); c.position.set(0, 1.5, 6.2); c.lookAt(0, 0.98, 0); const lift = uniform.uLift.value; uniform.uLift.value = 0.12; gl.render(B.sc, c); uniform.uLift.value = lift;
    const q = canvas.getContext('2d'), s = Math.min(el.width, el.height), h = s, w = h * canvas.width / canvas.height; q.imageSmoothingEnabled = false; q.drawImage(el, (el.width - w) / 2, (el.height - h) / 2, w, h, 0, 0, canvas.width, canvas.height);
  }
  // Slow phone: first softer shadows, then no shadows from the small lights, then thinner grass.
  function ease(n) { if (!W) return; if (n === 1) { W.sun.shadow.mapSize.set(1024, 1024); W.torch.shadow.mapSize.set(512, 512); W.door.shadow.mapSize.set(512, 512); for (const l of [W.sun, W.torch, W.door]) if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; } } else if (n === 2) W.torch.castShadow = W.door.castShadow = false; else for (const im of W.grass) im.count = Math.ceil(im.at.length * 0.55); W.low = true; W.fresh = true; }
  window.World = { close, gauge, skinCheck, kinds: () => Object.keys(LOOK), portrait, lineup, strip, ease, init, size, render, project, pick, YAW, get ok() { return !!gl && !dead; }, info: () => gl && gl.info.render };
})();
