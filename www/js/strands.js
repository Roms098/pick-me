/* Corin's hair moves: 22 strands, each a pair of weights on springs (the middle and the tip), hung round the head. They lag when she starts, swing on when she stops, stream back when she runs, and may not pass through the head. */
(() => {
  const S = Math.sin, C = Math.cos, TAU = Math.PI * 2, AROUND = 16, FRINGE = 5, CURL = 21, N = 22;
  // Which strand a point of the hair belongs to, by where it hangs: 16 round the head, 5 along the fringe, and the curl on top.
  const near = (x, y, z) => y > 1.69 ? CURL : (Math.round(Math.atan2(x, z) / TAU * AROUND) + AROUND) % AROUND, fringe = x => AROUND + Math.max(0, Math.min(FRINGE - 1, Math.round(x / 0.04) + 2));
  const REST = []; for (let i = 0; i < AROUND; i++) { const a = i / AROUND * TAU; REST.push([S(a) * 0.14, 1.49, C(a) * 0.145], [S(a) * 0.155, 1.385, C(a) * 0.155]); } for (let i = 0; i < FRINGE; i++) { const x = (i - 2) * 0.04; REST.push([x, 1.57, 0.13], [x, 1.5, 0.126]); } REST.push([0.008, 1.71, 0.02], [-0.05, 1.715, 0.04]);
  // [pull back to its place, how fast a swing dies, how much the air catches it, how far it may go]
  const MID = [420, 11, 3, 0.03], TIP = [170, 6.5, 3.4, 0.075], FR_MID = [700, 14, 2, 0.01], FR_TIP = [380, 11, 2.4, 0.016], SK = [0.1, 0.137, 0.113], STEP = 1 / 120;
  const make = () => ({ q: new Float32Array(N * 6), v: new Float32Array(N * 6), was: new Float32Array(N * 6), off: new Float32Array(N * 6), now: new Float32Array(N * 6), on: false });
  // m: the head's place in the world with the body's own shape taken off (a Matrix4); inv: its inverse; wind: [x, y, z] in the world, in metres a second.
  function swing(s, m, inv, dt, wind) {
    if (!(dt > 0)) return s.off; const M = m.elements, I = inv.elements, n = Math.min(12, Math.max(1, Math.round(dt / STEP))), h = Math.min(dt, 0.1) / n, sc = Math.hypot(M[4], M[5], M[6]) || 1, dx = -M[4] / sc * 5, dy = (1 - M[5] / sc) * -5, dz = -M[6] / sc * 5; let far = !s.on;
    for (let i = 0; i < N * 2; i++) { const [x, y, z] = REST[i], j = i * 3; for (let k = 0; k < 3; k++) s.now[j + k] = M[k] * x + M[4 + k] * y + M[8 + k] * z + M[12 + k]; }
    for (let k = 0; k < 3; k++) if (Math.abs(s.now[k] - s.was[k]) > 0.9) far = true; if (far) { s.q.set(s.now); s.was.set(s.now); s.v.fill(0); s.off.fill(0); s.on = true; return s.off; }
    const G = [-dx, dy, -dz];
    for (let i = 0; i < N * 2; i++) {
      const j = i * 3, tip = i & 1, st = i >> 1, [k, c, air, lim] = st < AROUND ? tip ? TIP : MID : tip ? FR_TIP : FR_MID, r = REST[i], f = 1 + 0.16 * S(st * 2.7), P = [0, 0, 0];
      for (let e = 1; e <= n; e++) { const t = e / n; for (let a = 0; a < 3; a++) { const T = s.was[j + a] + (s.now[j + a] - s.was[j + a]) * t, vT = (s.now[j + a] - s.was[j + a]) / (h * n), hold = tip ? s.off3 ? s.off3[a] * 0.5 : 0 : 0; s.v[j + a] += (k * f * (T + hold - s.q[j + a]) + c * (vT - s.v[j + a]) + air * (wind[a] * (1 + 0.5 * S(st * 1.9 + a)) - s.v[j + a]) + G[a]) * h; s.q[j + a] += s.v[j + a] * h; } }
      // Back into the head's own space: not too far, and not through the skull.
      for (let a = 0; a < 3; a++) P[a] = I[a] * s.q[j] + I[4 + a] * s.q[j + 1] + I[8 + a] * s.q[j + 2] + I[12 + a]; let ox = P[0] - r[0], oy = P[1] - r[1], oz = P[2] - r[2], l = Math.hypot(ox, oy, oz), hit = false; if (l > lim) { const g = lim / l; ox *= g; oy *= g; oz *= g; hit = true; }
      const ux = (r[0] + ox) / SK[0], uy = (r[1] + oy - 1.503) / SK[1], uz = (r[2] + oz - 0.004) / SK[2], d = Math.hypot(ux, uy, uz); if (d < 1.08) { const g = 1.08 / d; ox = ux * g * SK[0] - r[0]; oy = uy * g * SK[1] + 1.503 - r[1]; oz = uz * g * SK[2] + 0.004 - r[2]; hit = true; }
      if (hit) { const x = r[0] + ox, y = r[1] + oy, z = r[2] + oz; for (let a = 0; a < 3; a++) { s.q[j + a] = M[a] * x + M[4 + a] * y + M[8 + a] * z + M[12 + a]; s.v[j + a] = s.v[j + a] * 0.5 + (s.now[j + a] - s.was[j + a]) / (h * n) * 0.5; } }
      s.off[j] = ox; s.off[j + 1] = oy; s.off[j + 2] = oz; if (!tip) s.off3 = [s.q[j] - s.now[j], s.q[j + 1] - s.now[j + 1], s.q[j + 2] - s.now[j + 2]];
    }
    s.was.set(s.now); return s.off;
  }
  // The same bend on the graphics card. uv.y holds the strand number and, after the point, how loose the spot is.
  const GLSL = `uniform vec3 uSway[${N * 2}]; vec3 swayed(vec3 p, float code) { float l = fract(code); if (l < 0.01) return p; int i = int(code) * 2; vec3 a = uSway[i], b = uSway[i + 1]; p += l < 0.5 ? a * l * l * 4.0 : mix(a, b, (l - 0.5) * 2.0); vec3 k = vec3(${SK.map(v => v.toFixed(3))}) * 1.02, d = (p - vec3(0.0, 1.503, 0.004)) / k; float r = length(d); if (r < 1.0) p = mix(p, d / max(r, 0.2) * k + vec3(0.0, 1.503, 0.004), smoothstep(0.1, 0.3, l)); return p; }\n`;
  window.Strands = { N, make, swing, near, fringe, code: (i, l) => i + Math.max(0, Math.min(0.98, l)), GLSL, rest: REST };
})();
