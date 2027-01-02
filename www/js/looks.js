/* The full look: the finished 3D picture is caught before it reaches the screen and drawn once more with
   neon glow, light hanging round the lamps, wet ground that mirrors the street, and low mist.
   The lite look skips all of this. Plain WebGL 2, because the bundled three.js carries only what the game needs. */
(() => {
  'use strict';
  const LAMPS = 10;
  const VS = '#version 300 es\nout vec2 uv; void main() { uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0); }';
  const HEAD = '#version 300 es\nprecision highp float; precision highp sampler2D; in vec2 uv; out vec4 o;\n';
  // What shines: bright and, above all, strongly coloured.
  const BRIGHT = HEAD + `uniform sampler2D pic; uniform vec2 px;
    vec3 f(vec2 u) { vec3 c = texture(pic, u).rgb; float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)); return c * smoothstep(0.55, 0.95, hi) * mix(0.12, 1.0, smoothstep(0.15, 0.6, hi - lo)); }
    void main() { o = vec4((f(uv + px * vec2(-1.0, -1.0)) + f(uv + px * vec2(1.0, -1.0)) + f(uv + px * vec2(-1.0, 1.0)) + f(uv + px)) * 0.25, 1.0); }`;
  const BLUR = HEAD + `uniform sampler2D pic; uniform vec2 px;
    void main() { vec3 c = texture(pic, uv).rgb * 0.227; c += (texture(pic, uv + px * 1.385).rgb + texture(pic, uv - px * 1.385).rgb) * 0.316; c += (texture(pic, uv + px * 3.231).rgb + texture(pic, uv - px * 3.231).rgb) * 0.0703; o = vec4(c, 1.0); }`;
  const LAST = HEAD + `uniform sampler2D pic, deep, near, wide, land, cloud;
    uniform mat4 toWorld, toView, lens, back; uniform vec3 eye, air; uniform vec2 size; uniform float t, night, wet, rain, mist, shine, smoothly;
    uniform vec4 lampAt[${LAMPS}]; uniform vec3 lampC[${LAMPS}]; uniform int lamps;
    vec3 viewAt(vec2 u) { vec4 q = back * vec4(vec3(u, texture(deep, u).r) * 2.0 - 1.0, 1.0); return q.xyz / q.w; }
    vec2 ring(vec2 p, float s) { // where a drop lands, a ring runs out
      vec2 c = floor(p); float h = fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5), q = s * 1.3 + h, a = fract(q), n = floor(q);
      vec2 d = fract(p) - 0.5 - 0.25 * vec2(sin(h * 40.0 + n), cos(h * 70.0 + n)); float r = length(d), e = abs(r - a * 0.4);
      return d / max(r, 0.01) * smoothstep(0.08, 0.0, e) * (1.0 - a); }
    void main() {
      vec3 c = texture(pic, uv).rgb, v = viewAt(uv), w = (toWorld * vec4(v, 1.0)).xyz, ray = normalize(w - eye); float far = length(w - eye), sharp = texture(deep, uv).r;
      // Lamps further off than the three real ones, painted on by distance.
      vec3 add = vec3(0.0), halo = vec3(0.0);
      for (int i = 0; i < lamps; i++) { vec3 L = lampAt[i].xyz - eye; float along = dot(L, ray), off = length(L - ray * along);
        halo += lampC[i] * (0.85 * exp(-off * off * 2.2) + 0.34 * exp(-off * 0.85)) * smoothstep(-0.7, 0.3, far - along);
        if (lampAt[i].w > 0.0) { float d = length(lampAt[i].xyz - w); add += lampC[i] * lampAt[i].w * max(0.0, 1.0 - d / 8.0) / (1.0 + d * 0.35); } }
      c += (min(c, 0.35) * 2.0 + 0.035) * add * (1.0 - 0.8 * smoothstep(0.3, 0.8, max(c.r, max(c.g, c.b)))); // what is lit already gains little
      // Wet ground, in the same size of pixel as the street itself.
      if (wet > 0.0 && abs(w.y) < 0.06 && sharp < 1.0) {
        vec2 g = smoothly > 0.5 ? w.xz : (floor(w.xz * 24.0) + 0.5) / 24.0; float hard = texture(land, g / size).r;
        if (hard > 0.02) {
          float n = texture(cloud, g * 0.045).r * 0.7 + texture(cloud, g.yx * 0.17).r * 0.3, pool = smoothstep(0.50 - 0.05 * smoothly, 0.53 + 0.05 * smoothly, n + (hard - 0.55) * 0.14 + (wet - 0.7) * 0.2), want = max(pool, hard * 0.34) * min(1.0, hard * 3.0);
          vec2 rip = (ring(g * 1.7, t) + ring(g * 2.3 + 7.0, t * 1.1)) * rain * pool * 0.16 + (texture(cloud, g * 0.6 + t * 0.012).rg - 0.5) * mix(0.16, 0.03, pool);
          vec3 N = normalize(vec3(rip.x, 1.0, rip.y)), R = reflect(ray, N), r = mat3(toView) * R, p = v; float st = 0.42; vec3 got = air * 0.9;
          for (int i = 0; i < 13; i++) { p += r * st; st *= 1.17; vec4 q = lens * vec4(p, 1.0); vec2 s = q.xy / q.w * 0.5 + 0.5; if (s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0) break;
            float d = viewAt(s).z - p.z; if (d > 0.0 && d < st * 2.2 + 0.3) { vec2 e = smoothstep(vec2(0.0), vec2(0.1), s) * smoothstep(vec2(0.0), vec2(0.1), 1.0 - s); got = mix(got, mix(texture(near, s).rgb * 1.3 + texture(pic, s).rgb * 0.35, texture(pic, s).rgb, pool) * 1.15, e.x * e.y); break; } }
          vec3 glint = vec3(0.0); for (int i = 0; i < lamps; i++) { vec3 L = lampAt[i].xyz - w; float d = length(L); glint += lampC[i] * pow(max(dot(R, L / d), 0.0), mix(14.0, 90.0, pool)) * max(0.0, 1.0 - d / 14.0); }
          c = c * (1.0 - 0.38 * max(pool, hard * 0.25) * mix(0.55, 1.0, night)) + (got * mix(0.42, 0.85, night) + glint * mix(0.55, 2.2, pool)) * want;
        } }
      // Mist lies low and drifts.
      if (mist > 0.0) { float m = texture(cloud, w.xz * 0.022 + vec2(t * 0.006, t * 0.003)).r * 0.65 + texture(cloud, w.zx * 0.05 - vec2(t * 0.009, 0.0)).r * 0.35; c = mix(c, mix(air * 1.1, vec3(0.15, 0.11, 0.34), night * 0.8) + add * 0.14, smoothstep(0.42, 0.74, m) * exp(-max(w.y, 0.0) * 0.9) * mist); }
      vec3 b = texture(near, uv).rgb * 1.0 + texture(wide, uv).rgb * 1.5; b = (b * shine + halo) * mix(0.12, 1.0, night);
      o = vec4(1.0 - (1.0 - clamp(c, 0.0, 1.0)) * (1.0 - clamp(b, 0.0, 0.92)), 1.0);
    }`;
  let g, bind, W = 0, H = 0, many = 0, blurK = 1, catching = false, prog, buf, cloud, land, landOf = null, vao, bad = false;
  function program(fs, names) { const p = g.createProgram(); for (const [k, s] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, fs]]) { const q = g.createShader(k); g.shaderSource(q, s); g.compileShader(q); g.attachShader(p, q); } g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p) + [...g.getAttachedShaders(p)].map(q => g.getShaderInfoLog(q)).join('')); const u = {}; for (const n of names) u[n] = g.getUniformLocation(p, n); return { p, u }; }
  function texture(w, h, inner, outer, type, data, soft, wrap) { const q = g.createTexture(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, q); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.texImage2D(g.TEXTURE_2D, 0, inner, w, h, 0, outer, type, data || null); const f = soft ? g.LINEAR : g.NEAREST, r = wrap ? g.REPEAT : g.CLAMP_TO_EDGE; g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, f); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, f); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, r); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, r); return q; }
  function target(w, h, soft, deep) { const o = { w, h, tex: texture(w, h, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, null, soft), f: g.createFramebuffer() }; bind(g.FRAMEBUFFER, o.f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, o.tex, 0); if (deep) { o.deep = texture(w, h, g.DEPTH_COMPONENT24, g.DEPTH_COMPONENT, g.UNSIGNED_INT); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, o.deep, 0); } if (g.checkFramebufferStatus(g.FRAMEBUFFER) !== g.FRAMEBUFFER_COMPLETE) throw new Error('no off-screen picture'); return o; }
  // Cloud pictures that meet at the edges: a few layers of smooth noise on a wrapping grid.
  function clouds() {
    const N = 128, a = new Float32Array(N * N * 2), rnd = Logic.rng(77); for (let ch = 0; ch < 2; ch++) for (let cells = 4, k = 0.5; cells <= 64; cells *= 2, k *= 0.55) { const v = Array.from({ length: cells * cells }, rnd); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const fx = x / N * cells, fy = y / N * cells, ix = fx | 0, iy = fy | 0, s = q => q * q * (3 - 2 * q), u = s(fx - ix), w = s(fy - iy), at = (i, j) => v[(iy + j) % cells * cells + (ix + i) % cells]; a[(y * N + x) * 2 + ch] += k * ((at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - w) + (at(0, 1) * (1 - u) + at(1, 1) * u) * w); } }
    const d = new Uint8Array(N * N * 2); for (let ch = 0; ch < 2; ch++) { let lo = 9, hi = -9; for (let i = ch; i < a.length; i += 2) { lo = Math.min(lo, a[i]); hi = Math.max(hi, a[i]); } for (let i = ch; i < a.length; i += 2) d[i] = (a[i] - lo) / (hi - lo) * 255; } return texture(N, N, g.RG8, g.RG, g.UNSIGNED_BYTE, d, true, true);
  }
  function start(context) {
    g = context; bind = g.bindFramebuffer.bind(g); const buffers = g.drawBuffers.bind(g);
    // While catching, what three.js sends to the screen lands in our picture instead.
    g.bindFramebuffer = (k, f) => bind(k, f === null && catching ? (buf.edge || buf.full).f : f); g.drawBuffers = l => buffers(catching && l[0] === g.BACK ? [g.COLOR_ATTACHMENT0] : l);
    vao = g.createVertexArray(); prog = { bright: program(BRIGHT, ['pic', 'px']), blur: program(BLUR, ['pic', 'px']), last: program(LAST, ['pic', 'deep', 'near', 'wide', 'land', 'cloud', 'toWorld', 'toView', 'lens', 'back', 'eye', 'air', 'size', 't', 'night', 'wet', 'rain', 'mist', 'shine', 'smoothly', 'lampAt', 'lampC', 'lamps']) }; cloud = clouds();
  }
  // Edges are smoothed by drawing every pixel in `n` places and mixing them.
  function target4(w, h, n) { const o = { w, h, f: g.createFramebuffer(), rb: [g.createRenderbuffer(), g.createRenderbuffer()] }; bind(g.FRAMEBUFFER, o.f); [[g.RGBA8, g.COLOR_ATTACHMENT0], [g.DEPTH_COMPONENT24, g.DEPTH_ATTACHMENT]].forEach(([k, a], i) => { g.bindRenderbuffer(g.RENDERBUFFER, o.rb[i]); g.renderbufferStorageMultisample(g.RENDERBUFFER, n, k, w, h); g.framebufferRenderbuffer(g.FRAMEBUFFER, a, g.RENDERBUFFER, o.rb[i]); }); if (g.checkFramebufferStatus(g.FRAMEBUFFER) !== g.FRAMEBUFFER_COMPLETE) { g.deleteFramebuffer(o.f); o.rb.forEach(r => g.deleteRenderbuffer(r)); return null; } return o; }
  function copy(a, b, what) { bind(g.READ_FRAMEBUFFER, a); bind(g.DRAW_FRAMEBUFFER, b); g.blitFramebuffer(0, 0, W, H, 0, 0, W, H, what, g.NEAREST); }
  function fit(w, h, n) { if (buf && W === w && H === h && many === n) return; many = n; blurK = Math.max(1, Math.min(w, h) / 440); if (buf) for (const k in buf) { if (!buf[k]) continue; g.deleteFramebuffer(buf[k].f); if (buf[k].rb) buf[k].rb.forEach(r => g.deleteRenderbuffer(r)); g.deleteTexture(buf[k].tex || null); if (buf[k].deep) g.deleteTexture(buf[k].deep); } W = w; H = h; const q = k => [Math.max(1, Math.round(w / k / blurK)), Math.max(1, Math.round(h / k / blurK)), true]; buf = { edge: n ? target4(w, h, n) : null, full: target(w, h, false, true), a: target(...q(3)), b: target(...q(3)), c: target(...q(8)), d: target(...q(8)) }; }
  // How much water each square can hold: streets most, grass a little, floors none.
  function soil(m) { if (landOf === m) return; landOf = m; if (land) g.deleteTexture(land); const R = Logic.GROUND, d = new Uint8Array(m.W * m.H); for (let i = 0; i < d.length; i++) d[i] = m.gt[i] === R.ROAD ? 255 : m.gt[i] === R.WALK ? 165 : m.gt[i] === R.GRASS ? 50 : 0; land = texture(m.W, m.H, g.R8, g.RED, g.UNSIGNED_BYTE, d, true); }
  const at = new Float32Array(LAMPS * 4), col = new Float32Array(LAMPS * 3);
  window.Looks = {
    LAMPS, get broken() { return bad; },
    // Draw with the full look; false when this device cannot, and the caller draws the plain way.
    draw(renderer, scene, cam, m, s, o) {
      o = o || {};
      if (bad) return false;
      try { if (!g) start(renderer.getContext()); fit(renderer.domElement.width, renderer.domElement.height, o.edges ? Math.min(4, g.getParameter(g.MAX_SAMPLES)) : 0); soil(m); } catch (e) { bad = true; catching = false; if (bind) bind(g.FRAMEBUFFER, null); renderer.resetState(); console.warn('Full look is off:', e.message); return false; }
      renderer.resetState(); catching = true; bind(g.FRAMEBUFFER, (buf.edge || buf.full).f); try { renderer.render(scene, cam); } finally { catching = false; }
      if (buf.edge || o.plain) { g.disable(g.SCISSOR_TEST); if (buf.edge) copy(buf.edge.f, buf.full.f, g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); if (o.plain) { copy(buf.full.f, null, g.COLOR_BUFFER_BIT); bind(g.FRAMEBUFFER, null); renderer.resetState(); return true; } }
      g.disable(g.DEPTH_TEST); g.disable(g.BLEND); g.disable(g.CULL_FACE); g.disable(g.SCISSOR_TEST); g.disable(g.STENCIL_TEST); g.disable(g.POLYGON_OFFSET_FILL); g.colorMask(true, true, true, true); g.depthMask(false); g.bindVertexArray(vao);
      const pass = (q, to, texs) => { bind(g.FRAMEBUFFER, to ? to.f : null); g.viewport(0, 0, to ? to.w : W, to ? to.h : H); g.useProgram(q.p); texs.forEach(([n, x], i) => { g.activeTexture(g.TEXTURE0 + i); g.bindSampler(i, null); g.bindTexture(g.TEXTURE_2D, x); g.uniform1i(q.u[n], i); }); }, go = () => g.drawArrays(g.TRIANGLES, 0, 3);
      const soft = (q, from, to, x, y) => { pass(q, to, [['pic', from.tex]]); g.uniform2f(q.u.px, x, y); go(); }, B = buf;
      if (s.night > 0.02 || s.wet > 0) { soft(prog.bright, B.full, B.a, blurK / W, blurK / H); soft(prog.blur, B.a, B.b, 1 / B.a.w, 0); soft(prog.blur, B.b, B.a, 0, 1 / B.a.h); soft(prog.blur, B.a, B.c, 1 / B.c.w, 0); soft(prog.blur, B.c, B.d, 0, 1 / B.c.h); soft(prog.blur, B.d, B.c, 1.6 / B.c.w, 0); soft(prog.blur, B.c, B.d, 0, 1.6 / B.c.h); }
      const q = prog.last, u = q.u, n = Math.min(LAMPS, s.lamps.length); pass(q, null, [['pic', B.full.tex], ['deep', B.full.deep], ['near', B.a.tex], ['wide', B.d.tex], ['land', land], ['cloud', cloud]]);
      for (let i = 0; i < n; i++) { const l = s.lamps[i]; at.set([l.x, l.y, l.z, l.fill], i * 4); col.set([l.r, l.g, l.b], i * 3); }
      g.uniform4fv(u.lampAt, at); g.uniform3fv(u.lampC, col); g.uniform1i(u.lamps, n); g.uniformMatrix4fv(u.toWorld, false, cam.matrixWorld.elements); g.uniformMatrix4fv(u.toView, false, cam.matrixWorldInverse.elements); g.uniformMatrix4fv(u.lens, false, cam.projectionMatrix.elements); g.uniformMatrix4fv(u.back, false, cam.projectionMatrixInverse.elements);
      g.uniform3f(u.eye, cam.position.x, cam.position.y, cam.position.z); g.uniform3f(u.air, s.air[0], s.air[1], s.air[2]); g.uniform2f(u.size, m.W, m.H); g.uniform1f(u.smoothly, +!!o.smooth); for (const k of ['t', 'night', 'wet', 'rain', 'mist', 'shine']) g.uniform1f(u[k], s[k]); go();
      g.depthMask(true); g.bindVertexArray(null); renderer.resetState(); return true;
    },
  };
})();
