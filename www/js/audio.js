// Every sound is synthesised, so the game ships no audio files.
(function () {
  'use strict';
  let ac = null, out, noiseBuf, amb, muted = false, beat = 0;
  function start() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    ac = new C(); out = ac.createGain(); out.gain.value = muted ? 0 : 0.8;
    const cmp = ac.createDynamicsCompressor(); out.connect(cmp); cmp.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    amb = ac.createGain(); amb.gain.value = 0.16; amb.connect(out);
    for (const f of [41, 43.5, 61.7]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = f; g.gain.value = 0.12; const l = filt('lowpass', 130); o.connect(l); l.connect(g); g.connect(amb); o.start(); }
    const n = ac.createBufferSource(), l = filt('bandpass', 320, 0.7), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain(); n.buffer = noiseBuf; n.loop = true; g.gain.value = 0.2; lfo.frequency.value = 0.07; lg.gain.value = 0.14; lfo.connect(lg); lg.connect(g.gain); n.connect(l); l.connect(g); g.connect(amb); n.start(); lfo.start();
  }
  function filt(t, f, q) { const b = ac.createBiquadFilter(); b.type = t; b.frequency.value = f; if (q) b.Q.value = q; return b; }
  function env(v, a, d, pan) { const g = ac.createGain(), t = ac.currentTime; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan || 0)); g.connect(p); p.connect(out); } else g.connect(out); return g; }
  function noise(v, a, d, type, f0, f1, pan, q) { const n = ac.createBufferSource(), b = filt(type, f0, q), t = ac.currentTime; n.buffer = noiseBuf; b.frequency.exponentialRampToValueAtTime(f1, t + a + d); n.connect(b); b.connect(env(v, a, d, pan)); n.start(t, Math.random()); n.stop(t + a + d + 0.05); }
  function tone(v, a, d, type, f0, f1, pan) { const o = ac.createOscillator(), t = ac.currentTime; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + a + d); o.connect(env(v, a, d, pan)); o.start(t); o.stop(t + a + d + 0.05); }
  function voice(v, d, f, pan, rough) {
    const t = ac.currentTime, o = ac.createOscillator(), m = ac.createOscillator(), mg = ac.createGain(), e = env(v, d * 0.25, d * 0.75, pan);
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * (1 + Math.random() * 0.4), t + d * 0.3); o.frequency.linearRampToValueAtTime(f * 0.6, t + d);
    m.frequency.value = 23 + Math.random() * 18; mg.gain.value = f * rough; m.connect(mg); mg.connect(o.frequency);
    for (const [ff, q] of [[420 + Math.random() * 200, 5], [1050, 7], [2300, 8]]) { const b = filt('bandpass', ff, q); o.connect(b); b.connect(e); }
    o.start(t); m.start(t); o.stop(t + d + 0.05); m.stop(t + d + 0.05);
  }
  const S = {
    step: (v, p) => { noise(0.25 * v, 0.004, 0.07, 'lowpass', 900, 200, p); tone(0.18 * v, 0.003, 0.06, 'sine', 110, 50, p); },
    groan: (v, p) => voice(0.9 * v, 0.9 + Math.random() * 0.7, 70 + Math.random() * 40, p, 0.18),
    alert: (v, p) => voice(1.5 * v, 0.7, 170 + Math.random() * 60, p, 0.3),
    roar: (v, p) => { voice(2 * v, 1.4, 62, p, 0.35); noise(0.3 * v, 0.1, 1.2, 'lowpass', 500, 80, p); },
    scare: () => { for (const f of [311, 330, 622, 659, 932]) tone(0.16, 0.01, 0.9, 'sawtooth', f, f * 0.94); noise(0.5, 0.005, 0.5, 'highpass', 2000, 600); },
    swing: () => noise(0.35, 0.02, 0.13, 'bandpass', 700, 1900, 0, 1.5),
    hit: (v, p) => { noise(0.8 * v, 0.002, 0.16, 'lowpass', 1600, 150, p); tone(0.6 * v, 0.002, 0.12, 'square', 150, 45, p); noise(0.35 * v, 0.03, 0.2, 'bandpass', 800, 300, p, 3); },
    hurt: () => { voice(1, 0.35, 190, 0, 0.1); noise(0.6, 0.002, 0.2, 'lowpass', 1200, 200); },
    shot: () => { noise(1.4, 0.001, 0.5, 'lowpass', 6000, 120); tone(1, 0.001, 0.2, 'square', 190, 30); },
    click: () => noise(0.3, 0.001, 0.03, 'highpass', 3000, 3000),
    glass: (v, p) => { noise(0.8 * v, 0.001, 0.25, 'highpass', 3500, 6000, p); for (let i = 0; i < 6; i++) tone(0.12 * v, 0.001 + i * 0.02, 0.18, 'sine', 2200 + Math.random() * 3500, 1800 + Math.random() * 2500, p); },
    door: (v, p) => { voice(0.35 * v, 0.35, 260, p, 0.05); noise(0.2 * v, 0.01, 0.2, 'lowpass', 500, 120, p); },
    locker: () => { noise(0.35, 0.002, 0.12, 'bandpass', 1200, 500, 0, 3); tone(0.2, 0.002, 0.2, 'triangle', 240, 90); },
    pick: () => { tone(0.16, 0.005, 0.12, 'triangle', 520, 780); },
    part: () => { tone(0.25, 0.005, 0.5, 'triangle', 440, 445); tone(0.2, 0.09, 0.6, 'triangle', 660, 665); noise(0.2, 0.001, 0.2, 'highpass', 5000, 3000); },
    heal: () => noise(0.3, 0.05, 0.4, 'bandpass', 2500, 900, 0, 2),
    rummage: () => noise(0.16, 0.02, 0.14, 'bandpass', 900 + Math.random() * 1200, 700, 0, 2),
    breath: () => noise(0.25, 0.12, 0.35, 'bandpass', 1500, 600, 0, 1),
    power: () => { tone(0.6, 0.6, 2.4, 'sawtooth', 30, 120); noise(0.7, 0.01, 0.6, 'lowpass', 3000, 100); },
    slam: () => { tone(1.2, 0.002, 0.5, 'sine', 95, 28); noise(1, 0.002, 0.4, 'lowpass', 900, 60); },
    cricket: () => { for (let i = 0; i < 4; i++) setTimeout(() => ac && tone(0.022, 0.004, 0.03, 'sine', 4300, 4250, 0.5), i * 55); },
    engine: v => { tone(0.3 * v, 0.05, 0.3, 'sawtooth', 52, 46); noise(0.22 * v, 0.03, 0.25, 'lowpass', 260, 120); },
    rain: () => noise(0.05, 0.25, 0.5, 'highpass', 2600, 2000),
    thunder: () => { noise(0.5, 0.05, 2.4, 'lowpass', 190, 45); noise(0.25, 0.4, 1.6, 'lowpass', 90, 40); },
    hammer: () => { noise(0.5, 0.002, 0.08, 'bandpass', 900, 300, 0, 2); tone(0.35, 0.002, 0.09, 'square', 210, 90); },
    bang: (v, p) => { noise(0.9 * v, 0.002, 0.2, 'lowpass', 600, 90, p); tone(0.7 * v, 0.002, 0.16, 'sine', 120, 50, p); },
    crack: (v, p) => { for (let i = 0; i < 4; i++) setTimeout(() => ac && noise(0.8 * v, 0.001, 0.12, 'bandpass', 1800 - i * 300, 400, p, 2), i * 60); },
    eat: () => noise(0.25, 0.005, 0.09, 'bandpass', 1400, 700, 0, 2),
    gulp: () => tone(0.22, 0.02, 0.14, 'sine', 260, 130),
    zap: (v, p) => { tone(0.3 * v, 0.002, 0.14, 'sawtooth', 1800, 180, p); noise(0.5 * v, 0.001, 0.12, 'highpass', 5200, 1800, p); },
    surge: () => { tone(0.8, 0.02, 0.7, 'sawtooth', 70, 640); tone(0.9, 0.18, 0.6, 'sine', 120, 30); noise(0.9, 0.15, 0.5, 'bandpass', 4200, 300); },
    sell: () => { tone(0.16, 0.003, 0.09, 'square', 880, 885); setTimeout(() => ac && tone(0.16, 0.003, 0.2, 'square', 1320, 1325), 70); },
    up: () => { [330, 440, 660, 880].forEach((f, i) => setTimeout(() => ac && tone(0.2, 0.01, 0.28, 'triangle', f, f * 1.01), i * 90)); noise(0.3, 0.01, 0.5, 'bandpass', 1200, 5200, 0, 2); },
    heart: v => { tone(0.75 * v, 0.01, 0.13, 'sine', 62, 38); setTimeout(() => ac && tone(0.5 * v, 0.01, 0.13, 'sine', 54, 34), 150); },
  };
  window.Sfx = {
    start, play(n, v, p) { if (ac && ac.state === 'running' && !muted) S[n](v === undefined ? 1 : v, p || 0); },
    suspend() { if (ac) ac.suspend(); }, resume() { if (ac) ac.resume(); },
    mute(b) { muted = b; if (out) out.gain.value = b ? 0 : 0.8; },
    pulse(dt, danger) { if (danger < 0.12) { beat = 0.2; return; } beat -= dt; if (beat <= 0) { beat = 1.15 - danger * 0.72; this.play('heart', 0.35 + danger * 0.65); } },
  };
})();
