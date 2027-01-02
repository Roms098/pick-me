"""Bakes the painted Corin into a sheet of small moving pictures for the game: ../www/js/walk.js.   python pack_walk.py [check.png]
Three views (front, side, back) and sixteen pictures each: 0-3 standing (3 blinks), 4-11 walking, 12 lightning, 13-14 mending, 15 resting.
The head, body and arms are the painting; the legs, which it does not show, and the back of her are drawn here in the same colours."""
import base64, io, math, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops
R = 'characters/corin-painted/raw/'; P = .9; CW, CH = 208, 320; Y0, YH = 52, 1460; S = CH / YH; X0 = 512 - CW / S / 2; SS = 2
INK = (58, 26, 14); OR = (200, 110, 62); ORD = (154, 78, 48); CREAM = (243, 233, 210); HAIR = (221, 176, 112); HD = (176, 124, 78); HL = (244, 212, 150); YEL = (226, 174, 80); BRN = (110, 70, 52); TEAL = (62, 140, 142)
SZ = (round(1024 * P), round(1560 * P))
def load(*ns):
    o = Image.new('RGBA', SZ)
    for n in ns: o.alpha_composite(Image.open(R + n + '.png').convert('RGBA').resize((round(1024 * P),) * 2, Image.LANCZOS))
    return o
class Pen:                                   # draws in the painting's own positions, three times too big, then shrinks
    def __init__(s): s.im = Image.new('RGBA', (SZ[0] * 3, SZ[1] * 3)); s.d = ImageDraw.Draw(s.im)
    def q(s, p): return [(x * P * 3, y * P * 3) for x, y in p]
    def shape(s, p, c, w=5):
        p = curve(p); s.d.polygon(s.q(p), fill=c)
        if w: s.line(p + p[:1], INK, w)
    def line(s, p, c, w): r = w * P * 1.5; q = s.q(p); s.d.line(q, fill=c, width=round(r * 2), joint='curve'); [s.d.ellipse([x - r, y - r, x + r, y + r], fill=c) for x, y in (q[0], q[-1])]
    def done(s): return s.im.resize(SZ, Image.BOX)
def curve(p, n=8, t=.35):                    # rounds the corners a little
    o = []
    for i in range(len(p)):
        a, b, c = np.array(p[i - 1], float), np.array(p[i], float), np.array(p[(i + 1) % len(p)], float); u, v = b + (a - b) * t, b + (c - b) * t
        o += [tuple((1 - k) ** 2 * u + 2 * k * (1 - k) * b + k * k * v) for k in np.linspace(0, 1, n)]
    return o
def leg_front(pad=1):
    g = Pen(); g.shape([(372, 1340), (352, 1420), (348, 1478), (492, 1478), (488, 1420), (480, 1340)], BRN); g.line([(352, 1458), (488, 1458)], INK, 4); g.line([(392, 1385), (456, 1385)], (70, 42, 30), 5); g.line([(390, 1410), (458, 1410)], (70, 42, 30), 5)
    g.shape([(346, 840), (336, 960), (348, 1100), (360, 1250), (360, 1345), (492, 1345), (496, 1250), (504, 1100), (511, 960), (514, 850)], OR); g.d.polygon(g.q([(474, 900), (506, 900), (508, 960), (500, 1100), (492, 1250), (488, 1318), (462, 1318), (474, 1100)]), fill=ORD); g.shape([(355, 1312), (354, 1356), (497, 1356), (496, 1312)], (176, 92, 54))
    if pad: g.shape([(378, 1060), (424, 1040), (470, 1060), (474, 1140), (424, 1168), (374, 1140)], TEAL)
    if pad: g.line([(392, 1076), (424, 1062), (456, 1076)], (120, 190, 188), 5)
    return g.done()
def leg_side(part, k=1.):
    c = lambda q: tuple(round(v * k) for v in q); g = Pen()
    if part == 'thigh': L1, L2 = [(388, 800), (396, 880), (420, 980), (446, 1100), (478, 1158), (512, 1162)], [(512, 1162), (550, 1158), (576, 1100), (604, 980), (628, 880), (634, 800)]; g.d.polygon(g.q(L1 + L2[1:]), fill=c(OR)); g.line(L1[1:] + L2[1:-1], INK, 5); g.d.polygon(g.q([(402, 890), (426, 980), (451, 1100), (478, 1152), (484, 1060), (466, 960), (440, 880)]), fill=c(ORD))
    else:
        g.shape([(462, 1340), (452, 1420), (450, 1478), (632, 1478), (628, 1436), (574, 1408), (562, 1340)], c(BRN)); g.line([(454, 1458), (628, 1458)], INK, 4); g.line([(530, 1392), (572, 1400)], (70, 42, 30), 5)
        g.shape([(446, 1080), (450, 1220), (454, 1345), (570, 1345), (574, 1220), (580, 1080), (512, 1050)], c(OR)); g.d.polygon(g.q([(450, 1090), (454, 1220), (458, 1310), (482, 1310), (478, 1180), (478, 1080)]), fill=c(ORD)); g.shape([(448, 1312), (446, 1356), (578, 1356), (577, 1312)], c((176, 92, 54)))
        g.shape([(536, 1056), (582, 1050), (600, 1100), (590, 1150), (544, 1158)], c(TEAL))
    return g.done()
def alpha(im): return im.getchannel('A')
def masked(im, m): o = im.copy(); o.putalpha(ImageChops.multiply(alpha(im), m)); return o
def ringed(im, w=5):                         # an ink line just inside the edge
    a = alpha(im); k = a
    for _ in range(round(w * P / 2)): k = k.filter(ImageFilter.MinFilter(3))
    o = Image.new('RGBA', SZ, INK + (255,)); o.putalpha(a); top = im.copy(); top.putalpha(k.filter(ImageFilter.GaussianBlur(.6))); o.alpha_composite(top); o.putalpha(a); return o
body = load('body'); m = Image.new('L', SZ, 0); ImageDraw.Draw(m).polygon([(x * P, y * P) for x, y in [(0, 0), (1024, 0), (1024, 905), (600, 915), (512, 938), (424, 915), (0, 905)]], fill=255); body = masked(body, m.filter(ImageFilter.GaussianBlur(1)))
armR = load('arm_R_fore', 'hand_R_relaxed', 'arm_R_upper'); armL = load('arm_L'); rear = load('rear_hair'); ears = {s: load('ear_' + s) for s in 'RL'}; face = load('face_base'); nose = load('nose'); eyes = load(*[n + s for s in 'RL' for n in ('eye_white_', 'iris_', 'highlight_', 'lash_lower_', 'lash_upper_')]); shut = load('eye_closed_R', 'eye_closed_L'); brow = load('brow_R', 'brow_L'); lips = load('mouth_closed'); laugh = load('mouth_cavity', 'mouth_tongue'); lock = {s: load('side_hair_' + s) for s in 'RL'}; hair = load('bangs', 'ahoge')
# the back of her head and of her clothes
sil = rear.copy()
for im in (hair, lock['R'], lock['L'], face): sil.alpha_composite(im)
g = Pen(); g.d.rectangle([0, 0, *g.im.size], fill=HAIR)
for i, x in enumerate(np.linspace(376, 648, 15)): g.line([(512 + (x - 512) * .2, 112), (512 + (x - 512) * .86, 200), (x, 300), (x + (x - 512) * .06, 372)], HD if i % 2 else (200, 152, 94), 9 if i % 2 else 5)
for x in (420, 455, 575, 612): g.line([(512 + (x - 512) * .75, 148), (x, 196)], HL, 10)
g.line([(380, 205), (430, 236), (512, 248), (594, 236), (648, 205)], INK, 34); g.line([(380, 205), (430, 236), (512, 248), (594, 236), (648, 205)], BRN, 25); g.shape([(492, 232), (532, 232), (532, 264), (492, 264)], (190, 150, 80), 4)
bh = g.done(); bh.putalpha(alpha(sil)); bh = ringed(bh, 6)
g = Pen(); g.d.rectangle([0, 0, *g.im.size], fill=CREAM); g.shape([(372, 585), (452, 548), (572, 548), (652, 585), (700, 960), (324, 960)], OR)
for a, b in (((424, 400), (566, 566)), ((600, 400), (458, 566))): g.line([a, b], INK, 46); g.line([a, b], OR, 37)
g.shape([(484, 462), (540, 462), (540, 506), (484, 506)], (120, 76, 50), 4); g.line([(380, 700), (512, 712), (644, 700)], INK, 5); g.line([(372, 742), (512, 754), (652, 742)], INK, 5); g.line([(512, 756), (512, 930)], INK, 4)
for x in (430, 594): g.shape([(x - 44, 790), (x + 44, 790), (x + 40, 872), (x, 890), (x - 40, 872)], (190, 102, 58), 4)
bb = g.done(); bb.putalpha(alpha(body)); bb = ringed(bb, 5); g = Pen(); g.shape([(420, 396), (440, 362), (584, 362), (604, 396), (592, 424), (512, 438), (432, 424)], YEL, 6); g.line([(440, 392), (512, 406), (584, 392)], (184, 130, 58), 7); g.shape([(560, 400), (604, 392), (668, 440), (640, 452), (590, 430)], YEL, 5); bb.alpha_composite(g.done())
def satchel(x, strap):                      # a shoulder bag: its strap, then the bag on the hip
    g = Pen(); g.line(strap, INK, 34); g.line(strap, (112, 74, 52), 24); g.shape([(x - 88, 790), (x + 88, 790), (x + 98, 930), (x + 70, 972), (x - 70, 972), (x - 98, 930)], (138, 90, 58), 7)
    g.shape([(x - 94, 782), (x + 94, 782), (x + 92, 868), (x, 892), (x - 92, 868)], (164, 108, 68), 6); g.shape([(x - 18, 850), (x + 18, 850), (x + 18, 906), (x - 18, 906)], (226, 190, 110), 5); g.shape([(x + 34, 800), (x + 72, 800), (x + 72, 838), (x + 34, 838)], TEAL, 4); return g.done()
BAG = {'front': satchel(420, [(618, 412), (560, 560), (440, 790)]), 'back': satchel(604, [(406, 412), (470, 560), (584, 790)]), 'side': satchel(512, [(540, 410), (530, 600), (512, 790)])}
LF = leg_front(); LM = LF.transpose(Image.FLIP_LEFT_RIGHT); LB = leg_front(0); LC = LB.transpose(Image.FLIP_LEFT_RIGHT); TH, SH, THd, SHd = leg_side('thigh'), leg_side('shin'), leg_side('thigh', .8), leg_side('shin', .8)
# ---------- moving the pieces
I = np.eye(3)
def T(x, y): return np.array([[1, 0, x], [0, 1, y], [0, 0, 1.]])
def rot(d, x, y): c, s = math.cos(math.radians(d)), math.sin(math.radians(d)); return T(x, y) @ np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.]]) @ T(-x, -y)
def sc(a, b, x, y): return T(x, y) @ np.diag([a, b, 1.]) @ T(-x, -y)
class Frame:
    def __init__(s): s.im = Image.new('RGBA', (CW * SS, CH * SS))
    def put(s, im, M=I):
        k = S * SS; A = np.diag([P, P, 1.]) @ np.linalg.inv(M) @ T(X0, Y0) @ np.diag([1 / k, 1 / k, 1.]); s.im.alpha_composite(im.transform(s.im.size, Image.AFFINE, tuple(A[:2].ravel()), Image.BICUBIC))
    def spark(s, M, x, y):
        p = np.linalg.inv(np.linalg.inv(M)) @ np.array([x, y, 1.]); k = S * SS; cx, cy = (p[0] - X0) * k, (p[1] - Y0) * k; yy, xx = np.mgrid[0:CH * SS, 0:CW * SS]; d = np.hypot(xx - cx, yy - cy); a = np.clip(1.15 - d / 34, 0, 1) ** 1.5; w = np.clip(1.3 - d / 11, 0, 1)[..., None]; c = np.array([90, 236, 255]) * (1 - w) + 255 * w; s.im.alpha_composite(Image.fromarray(np.dstack([c, a * 255]).astype('uint8'), 'RGBA'))
    def done(s): return s.im.resize((CW, CH), Image.BOX)
def head(f, view, M, blink=0, glad=0, side=0):
    if view == 'back': f.put(bh, M); return
    t = lambda d: M @ T(side * d, 0); f.put(rear, t(-.55))
    return lambda: (f.put(ears['R'], t(-.5)), side < 8 and f.put(ears['L'], t(-.5)), f.put(face, t(.15)), f.put(nose, t(1.2)), f.put(shut if blink else eyes, t(.8)), f.put(brow, t(.75)), f.put(laugh if glad else lips, t(.95)), f.put(lock['R'], t(.1)), f.put(lock['L'], t(.25)), f.put(hair, t(.35)))
def frame(view, n):
    f = Frame(); walk = 4 <= n < 12; ph = (n - 4) / 8 * 2 * math.pi; sw = math.sin(ph) if walk else 0; bob = -abs(math.cos(ph)) * 16 + 8 if walk else [0, 4, 7, 4][n] if n < 4 else 0; rest = n == 15; cast = n == 12; fix = n in (13, 14); drop = (225 if view == 'side' else 330) if rest else 0
    B = T(0, bob + drop) @ rot((2 if view == 'side' else sw * 1.2) + (6 if fix and view == 'side' else 0) + (9 if rest else 0), 512, 900); HM = B @ rot(-sw * 1.4 + (7 if rest else 4 if fix else 0), 512, 352) @ T(0, [0, 1, 2, 1][n] if n < 4 else 0); blink = n == 3 or rest; lean = [0, .6, 1, .6][n] if n < 4 else 0
    if view == 'side':
        Q = B @ sc(.76, 1, 512, 500); hip = lambda a, b, d: (T(0, bob + drop) @ rot(a, 512, 870), T(0, bob + drop) @ rot(a, 512, 870) @ rot(b, 512, 1105)); far, near = (-sw * 27, max(0, math.cos(ph)) * 44 if walk else 4), (sw * 27, max(0, -math.cos(ph)) * 44 if walk else 4)
        if rest: far, near = (-88, 96), (-80, 104)
        a, b = hip(far[0], far[1], 1); f.put(SHd, b); f.put(THd, a); farA = -44 if fix else 24 * sw + 9 if walk else 7; f.put(armL, B @ T(-92, 14) @ rot(farA, 642, 430) @ sc(.9, .84 if fix else 1, 642, 430))
        h = head(f, view, HM @ sc(.95, 1, 512, 352), blink, cast, 26); a, b = hip(near[0], near[1], 1); f.put(body, Q); f.put(SH, b); f.put(TH, a); f.put(BAG[view], Q); h(); A = B @ T(96, 20) @ rot((-92 if cast else (-58, -72)[n - 13] if fix else -24 * sw - 9 if walk else -6), 378, 430) @ sc(.92, .74 if cast else .86 if fix else 1, 378, 430); f.put(armR, A)
        if cast: f.spark(A, 285, 975)
        return f.done()
    lift = (max(0, math.sin(ph)), max(0, -math.sin(ph))) if walk else (0, 0); back = view == 'back'
    for im, l, sx in ((LB if back else LF, lift[0], -1), (LC if back else LM, lift[1], 1)): f.put(im, T(0, bob + drop * (.0 if rest else 1)) @ T(0, 330 if rest else 0) @ sc(1, .42 if rest else 1 - l * .17, 512, 880))
    ar = (118 if cast else -16 if fix else 0) + (4 if walk else lean); al = (16 if fix else 0) - (4 if walk else lean); fy = (1 - .1 * max(0, sw), 1 - .1 * max(0, -sw)) if walk else (.82 + .05 * (n - 13),) * 2 if fix else (1, 1); A = B @ rot(ar, 374, 417) @ sc(1, .62 if cast else fy[0], 374, 417); AL = B @ rot(al, 650, 417) @ sc(1, fy[1], 650, 417)
    if back:
        f.put(armL.transpose(Image.FLIP_LEFT_RIGHT), A); f.put(armR.transpose(Image.FLIP_LEFT_RIGHT), AL); f.put(bb, B); f.put(BAG[view], B)
        if cast: f.spark(A, 285, 975)
        f.put(bh, HM); return f.done()
    h = head(f, view, HM, blink, cast, 9); f.put(body, B); f.put(BAG[view], B); f.put(armR, A); f.put(armL, AL)
    if cast: f.spark(A, 285, 975)
    h(); return f.done()
sheet = Image.new('RGBA', (CW * 8, CH * 6))
for v, view in enumerate(('front', 'side', 'back')):
    for n in range(16): sheet.paste(frame(view, n), (n % 8 * CW, (v * 2 + n // 8) * CH))
o = io.BytesIO(); sheet.save(o, 'WEBP', quality=78, alpha_quality=90, method=6); d = o.getvalue()
open('../www/js/walk.js', 'w').write('// The painted Corin on foot, made by anime/pack_walk.py: three views, sixteen pictures each, 8 to a row.\nconst WALK = { w: %d, h: %d, cols: 8, rows: 6, foot: %.4f, tall: %.4f,\n  src: \'data:image/webp;base64,%s\' };\n' % (CW, CH, 1 - (1478 - Y0) / YH, (1478 - 95) / YH, base64.b64encode(d).decode())); print(sheet.size, len(d))
if len(sys.argv) > 1: b = Image.new('RGBA', sheet.size, (92, 104, 120, 255)); b.alpha_composite(sheet); b.convert('RGB').save(sys.argv[1])
