"""Makes every sound of the film from scratch: voice/<n>.wav (small made-up voices, one per line) and film.wav (the whole mix).
   python anime/sound.py        (run in the anime folder; needs numpy)"""
import json, wave, os
import numpy as np
SR = 44100; F = json.load(open('film.json')); N = int(F['duration'] * SR); R = np.random.default_rng(4); S = F['scenes']
mix = np.zeros(N + SR * 4)
def t(d): return np.arange(int(d * SR)) / SR
def add(x, at, g=1.0):
    i = int(at * SR); x = x[:len(mix) - i]; mix[i:i + len(x)] += x * g
def save(p, x):
    x = (np.clip(x, -1, 1) * 32767).astype('<i2')
    with wave.open(p, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(x.tobytes())
def band(x, lo, hi):
    f = np.fft.rfft(x); q = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(f * (1 / (1 + (q / hi) ** 4)) * (1 - 1 / (1 + (q / max(lo, 1)) ** 4)), len(x))
def noise(d, lo, hi): x = band(R.standard_normal(int(d * SR)), lo, hi); return x / (np.abs(x).max() + 1e-9)
def env(n, a, r): k = np.ones(n); a = int(a * SR); r = int(r * SR); k[:a] *= np.linspace(0, 1, a); k[n - r:] *= np.linspace(1, 0, r); return k
def note(f, d, kind='pad'):
    q = t(d)
    if kind == 'pad': x = sum(np.sin(2 * np.pi * f * k * q * (1 + e)) / k ** 1.7 for k in range(1, 7) for e in (-.002, .002)); return x * env(len(q), min(.5, d / 3), min(.8, d / 2)) / 3
    if kind == 'pluck': return sum(np.sin(2 * np.pi * f * k * q) / k ** 1.5 * np.exp(-q * (2.2 + k)) for k in range(1, 6)) * env(len(q), .004, .05)
    return np.tanh(3 * sum(np.sin(2 * np.pi * f * k * q) / k for k in range(1, 9))) * env(len(q), .01, .05) * .5
HZ = lambda m: 440 * 2 ** ((m - 69) / 12)
# ---- voices: two formants a vowel, each character its own pitch
FM = dict(a=(850, 1400), i=(330, 2600), u=(360, 900), e=(540, 2100), o=(540, 980), n=(260, 1100))
for n, l in enumerate(F['lines']):
    if not l['who']: continue
    rob = l['who'] == 'robot'; vs = l['vowels'].split(); step = .2 if rob else .165; y = np.zeros(int((len(vs) * step + .2) * SR))
    for k, v in enumerate(vs):
        q = t(step * .92); lift = [0, 2, 1, 3, -1, 1, 0, 4][k % 8] * (.5 if rob else 1) + (3 if '!' in l['text'] else 0)
        f0 = (118 if rob else 290) * 2 ** (lift / 12) * (1 + .012 * np.sin(2 * np.pi * 5.5 * q)); ph = 2 * np.pi * np.cumsum(f0) / SR; sr = 0
        for h in range(1, 26 if rob else 14):
            w = sum(np.exp(-((h * f0.mean() - c) / 170) ** 2) * a for c, a in zip(FM[v], (1, .5))) + .05; sr = sr + np.sin(h * ph) * w
        if rob: sr = sr * (1 + .5 * np.sign(np.sin(2 * np.pi * 59 * q)))
        sr = sr / np.abs(sr).max() * env(len(q), .02, .07); cons = noise(.03, 2500, 8000) * env(int(.03 * SR), .002, .02) * .12
        i = int(k * step * SR); y[i:i + len(sr)] += sr; y[i:i + len(cons)] += cons
    y = y / np.abs(y).max() * .6; l['wav'] = f'voice/{n}.wav'; save(l['wav'], y); add(y, l['at'], .5)
json.dump([l.get('wav') for l in F['lines']], open('voice/index.json', 'w'))
# ---- the dead city: wind, a low drone, far thunder
add(noise(18, 120, 700) * (.6 + .4 * np.sin(2 * np.pi * .17 * t(18))) * env(18 * SR, 2, 2), 0, .11)
for m in (33, 40, 45): add(note(HZ(m), 11), 0, .12)
for a, m in ((.9, 69), (2.0, 72), (3.1, 71), (4.2, 64)): add(note(HZ(m), 2.5, 'pluck'), a, .22)
add(noise(3, 20, 120) * np.exp(-t(3) * 1.6), .5, .4)
# ---- the shed: sparks, a clock-like tick
for k in range(46):
    a = S['shed'][0] + .5 + k * .09
    if (k // 7) % 2 == 0: add(noise(.05, 2500, 12000) * np.exp(-t(.05) * 60), a + R.random() * .03, .16)
for k, m in enumerate((57, 60, 64, 67, 64, 60, 59, 64)): add(note(HZ(m), 1.6, 'pluck'), S['shed'][0] + .3 + k * .55, .17)
# ---- power on: a hum that rises, two blips
w = S['wake'][0]; q = t(2.1); fr = 50 + 210 * (q / 2.1) ** 2; add(np.sin(2 * np.pi * np.cumsum(fr) / SR) * (q / 2.1) ** 1.5 * env(len(q), .1, .08), w, .28)
for a in (.9, 1.15, 1.35): add(noise(.07, 800, 6000) * np.exp(-t(.07) * 50), w + a, .2)
for a, m in ((2.0, 76), (2.12, 83)): add(note(HZ(m), .9, 'pluck'), w + a, .35)
# ---- joy
j = S['joy'][0]; [add(note(HZ(m), 1.4, 'pluck'), j + k * .09, .26) for k, m in enumerate((60, 64, 67, 72, 76, 79, 84))]; [add(note(HZ(m), 3.2), j, .11) for m in (48, 55, 64)]
# ---- the fight: drums and bass from the horde to the hit
def kick(): q = t(.32); return np.sin(2 * np.pi * np.cumsum(45 + 130 * np.exp(-q * 30)) / SR) * np.exp(-q * 9)
def snare(): return noise(.2, 300, 7000) * np.exp(-t(.2) * 20)
a = S['horde'][0]; b = .2; end = S['fist'][0]; k = 0
while a + k * b < end - .01:
    if k % 4 in (0, 3): add(kick(), a + k * b, .55)
    if k % 4 == 2: add(snare(), a + k * b, .26)
    add(noise(.04, 6000, 14000) * np.exp(-t(.04) * 90), a + k * b, .1); add(note(HZ((33, 33, 36, 32)[k // 4 % 4]), .19, 'bass'), a + k * b, .13); k += 1
add(noise(2, 90, 420) * np.abs(np.sin(2 * np.pi * 21 * t(2))) * env(2 * SR, .5, .6), a, .28)
add(noise(.7, 300, 9000) * (t(.7) / .7) ** 2, S['fist'][0], .5)
h = S['hit'][0]; add(noise(1.6, 20, 260) * np.exp(-t(1.6) * 4), h, 1.0); add(kick(), h, 1.0); add(noise(.5, 500, 9000) * np.exp(-t(.5) * 9), h, .5)
# ---- the hill: a warm song
m0 = S['hill'][0]; add(noise(11, 500, 3500) * (.5 + .5 * np.sin(2 * np.pi * .22 * t(11))) * env(11 * SR, 1.5, 3), m0, .035)
for k, c in enumerate(((48, 55, 64, 67), (43, 55, 62, 71), (45, 57, 60, 64), (41, 57, 60, 65), (48, 55, 64, 72))): [add(note(HZ(m), 2.9), m0 + k * 2.15, .12) for m in c]
for k, m in enumerate((76, 79, 84, 83, 79, 76, 74, 79, 76, 72, 74, 76, 72, 69, 72, 77, 76, 84)): add(note(HZ(m), 1.6, 'pluck'), m0 + .15 + k * .5375, .22)
T = S['title'][0]; add(kick(), T + .5, .6); [add(note(HZ(m), 3.2), T + .5, .13) for m in (36, 60, 67, 76)]
n = N; out = mix[:n]; wet = np.zeros(n)
for d, gk in ((.031, .3), (.057, .24), (.089, .2), (.143, .15), (.211, .1), (.32, .07)): i = int(d * SR); wet[i:] += out[:n - i] * gk
out = np.tanh((out + .55 * wet) * 1.25); out *= env(n, .05, 1.2); save('film.wav', out / np.abs(out).max() * .9); print('film.wav', round(n / SR, 1), 's')
