"""Cuts the painted Corin (painted/corin-webtoon.png) into the parts the 2.5D rig needs, fills what was hidden,
and draws the pieces a still picture has not got (shut eyes, open mouth, waving hand).
   python cut_painted.py      (run in the anime folder; writes characters/corin-painted/raw/ and master.png)
All positions are in the painting's own 1024 x 1024 pixels; the parts come out at twice that."""
import os
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as blur, binary_dilation as grow, binary_erosion as shrink, binary_fill_holes as fill, label
K, N = 2, 2048; OUT = 'characters/corin-painted/'; os.makedirs(OUT + 'raw', exist_ok=True)
src = Image.open('painted/corin-webtoon.png').convert('RGBA').resize((N, N), Image.LANCZOS); a = np.asarray(src).astype(float); rgb, al = a[..., :3].copy(), a[..., 3] / 255
INK = np.array([58, 26, 14.]); SKIN = np.array([250, 219, 190.]); SKINS = np.array([214, 157, 133.]); HAIR = np.array([221, 176, 112.]); DARK = np.array([168, 114, 75.]); GLOVE = np.array([128, 84, 54.]); GLOVED = np.array([98, 60, 40.])
# the outer line had a green tint left from the green screen
rim = grow(al < .9, iterations=7) & (al > 0); lum = rgb.mean(-1); d = rim & (lum < 100); rgb[d] = INK * .8 + rgb[d] * .2 * np.array([1, .6, .6]); g = rim & ~d; rgb[..., 1] = np.where(g, np.minimum(rgb[..., 1], rgb[..., 0] * .93), rgb[..., 1]); lum = rgb.mean(-1)
yy, xx = np.mgrid[0:N, 0:N] / K
def smooth(p, n=10):                        # a closed curve through the points
    p = np.array(p, float); m = len(p); o = []
    for i in range(m):
        a0, a1, a2, a3 = p[i - 1], p[i], p[(i + 1) % m], p[(i + 2) % m]
        for t in np.arange(n) / n: o.append(.5 * (2 * a1 + (a2 - a0) * t + (2 * a0 - 5 * a1 + 4 * a2 - a3) * t * t + (3 * a1 - a0 - 3 * a2 + a3) * t ** 3))
    return o
def mask(p, curve=False, feather=0):
    p = smooth(p) if curve else p; im = Image.new('L', (N * 2, N * 2)); ImageDraw.Draw(im).polygon([(x * K * 2, y * K * 2) for x, y in p], fill=255); m = np.asarray(im.resize((N, N), Image.BOX)) / 255.
    return blur(m, feather) if feather else m
def stroke(p, w, w1=None, n=14):            # an open line, thick in the middle when w1 (the ends) is smaller
    q = np.array(p, float); o = []
    for i in range(len(q) - 1):
        a0, a1, a2, a3 = q[max(i - 1, 0)], q[i], q[i + 1], q[min(i + 2, len(q) - 1)]
        for t in np.arange(n) / n: o.append(.5 * (2 * a1 + (a2 - a0) * t + (2 * a0 - 5 * a1 + 4 * a2 - a3) * t * t + (3 * a1 - a0 - 3 * a2 + a3) * t ** 3))
    o.append(q[-1]); im = Image.new('L', (N * 2, N * 2)); dr = ImageDraw.Draw(im)
    for i, (x, y) in enumerate(o):
        r = (w if w1 is None else w1 + (w - w1) * np.sin(np.pi * i / (len(o) - 1))) * K
        if i: dr.line([(px * K * 2, py * K * 2), (x * K * 2, y * K * 2)], fill=255, width=max(1, int(r * 2)))
        dr.ellipse([x * K * 2 - r, y * K * 2 - r, x * K * 2 + r, y * K * 2 + r], fill=255); px, py = x, y
    return np.asarray(im.resize((N, N), Image.BOX)) / 255.
def paint(*layers):                          # (mask, colour or picture) from back to front
    c = np.zeros((N, N, 3)); A = np.zeros((N, N))
    for m, col in layers:
        m = np.clip(m, 0, 1); na = m + A * (1 - m); k = np.where(na > 0, m / np.maximum(na, 1e-6), 0)[..., None]; c = c * (1 - k) + np.broadcast_to(col, (N, N, 3)) * k; A = na
    return c, A
parts = {}
def save(n, c, A):
    c = np.where(grow(A > 0, iterations=6)[..., None], c, 0); parts[n] = np.dstack([np.clip(c, 0, 255), np.clip(A, 0, 1) * 255]).round().astype('uint8'); Image.fromarray(parts[n], 'RGBA').save(OUT + 'raw/' + n + '.png')
def heal(c, good, s=9):                      # colour for the pixels that are not good, from the good ones round them
    o = c.copy(); left = ~good; w = good.astype(float)
    for r in (s, s * 2.5, s * 6, s * 16):
        den = blur(w, r); num = np.dstack([blur(c[..., i] * w, r) for i in range(3)]); ok = left & (den > .02); o[ok] = (num / np.maximum(den, 1e-6)[..., None])[ok]; left &= ~ok
    o[left] = SKIN; return o
flip = lambda p: [(1024 - x, y) for x, y in p]
box = lambda x0, y0, x1, y1: (xx >= x0) & (xx < x1) & (yy >= y0) & (yy < y1)
gb = rgb[..., 1] - rgb[..., 2]; skin = (rgb[..., 0] > 186) & (gb < 37) & (al > .9)

# ---------- face: one clean skin with the jaw line and the plaster
FACE = [(434, 250), (435, 285), (442, 309), (451, 325), (462, 338), (480, 350), (497, 361), (512, 369), (527, 361), (545, 350), (562, 338), (573, 325), (582, 308), (588, 285), (590, 250), (588, 205), (566, 160), (512, 140), (458, 160), (436, 205)]
LIP = box(480, 314, 545, 342); NOSE = box(500, 284, 522, 309); EYE = box(434, 236, 494, 284) | box(530, 236, 592, 284)
fm = mask(FACE, True); inner = mask([(512 + (x - 512) * .955, 265 + (y - 265) * .955) for x, y in FACE], True) > .5
plast = mask([(547, 299), (549, 292), (556, 289), (566, 293), (581, 306), (584, 312), (573, 325), (562, 314), (549, 305)]) > .5
good = inner & (yy > 262) & skin & ~EYE & ~LIP & ~NOSE & (yy > 262) & (rgb[..., 0] > 236) & ~grow(~skin, iterations=5); clean = heal(rgb, good, 7)
shade = mask([(430, 130), (594, 130), (592, 212), (560, 216), (528, 244), (512, 236), (496, 236), (462, 216), (432, 214)], True, 3); clean = clean * (1 - .0 * shade[..., None])
keep = ((yy > 300) & fm.astype(bool) & ~LIP & ~NOSE & ((xx < 437.5) | (xx > 586.5) | True) & ~((xx < 456) & (yy < 300))) | plast; keep = keep & (al > .9); k = blur(keep.astype(float), 1.2)[..., None]
ck = clean * (1 - k) + rgb * k; edge = np.clip(stroke(FACE[-1:] + FACE[:3], 1.5) + stroke(FACE[12:16], 1.5), 0, 1); save('face_base', *paint((fm, ck), (edge * (fm > 0), INK)))

# ---------- hair
LOCK = [(418, 186), (446, 186), (436.5, 215), (434, 245), (436.5, 270), (443, 284), (453, 299), (440, 291), (438.5, 310), (441, 335), (448, 354), (458, 377.5), (447, 372), (433, 360), (424, 352), (416, 335), (414, 310), (416.5, 290), (419, 270), (415, 250), (409, 238), (413, 212)]
LOCKL = [(606, 186), (578, 186), (587.5, 215), (590, 245), (587.5, 270), (581, 284), (573.5, 297), (585, 291), (586.5, 310), (583, 335), (577, 354), (568, 377), (577, 372), (590, 360), (600, 352), (608, 335), (611, 310), (608.5, 290), (604, 270), (609, 250), (615, 238), (611, 212)]
nos = blur(1. - skin.astype(float), .8); lockR = mask(LOCK, feather=.7) * np.clip(nos * 1.6 - .3, 0, 1); lockL = mask(LOCKL, feather=.7) * np.clip(nos * 1.6 - .3, 0, 1)
for n, m in (('side_hair_R', lockR), ('side_hair_L', lockL)):
    top = np.clip((yy - 186) / 14, 0, 1); save(n, rgb, m * al * top)
WISP = [(452, 88), (455, 78), (480, 70), (505, 72), (522, 84), (526, 100), (523.5, 104), (518.5, 109), (514, 102), (505, 90), (490, 80), (470, 80)]
wisp = mask(WISP, feather=.6) * al; save('ahoge', rgb, wisp); wisp = grow(mask(WISP) > .01, iterations=8) & (yy < 97) | (wisp > .3)
head = (al > 0) & (yy < 380) & ~((yy > 348) & (xx > 474.5) & (xx < 550.5)) & ~(mask([(441, 384), (443, 372), (453, 361.5), (476, 356), (476, 392)]) > .5) & ~(mask([(549, 356), (566, 361), (580, 368), (585, 377), (594, 370), (601, 363.5), (700, 350), (700, 400), (549, 400)]) > .5)
ears = (mask([(405, 262), (409, 251), (416, 248), (421, 262), (419, 280), (418, 296), (411, 290), (406, 276)], True) > .5) | (mask([(619, 262), (615, 251), (608, 248), (603, 262), (605, 280), (606, 296), (613, 290), (618, 276)], True) > .5)
inface = mask(FACE, True) > .5
brow = (mask([(456, 220), (470, 221), (489, 231), (489, 234), (474, 229), (456, 229)]) > .5) | (mask([(566, 220), (553, 221), (533, 231), (533, 235), (549, 229), (566, 229)]) > .5)
fr = head & ~ears & ~wisp & ((yy < 236) | inface) & (yy < 264) & ~((yy > 176) & inface & skin) & ~(brow & inface) & ~(EYE & inface & (yy > np.where((xx < 440) | (xx > 584), 249, 241))); lab, _ = label(fr); fr = lab == lab[int(110 * K), int(480 * K)]
b = blur(fr.astype(float), .8) * np.clip((262 - yy) / 2, 0, 1); outer = np.clip((244 - yy) / 16, 0, 1); b = np.where(inface, b, b * np.where(yy > 228, outer, 1)); save('bangs', rgb, np.minimum(b, al))
hole = (mask([(414, 130), (610, 130), (612, 250), (610, 340), (590, 352), (549, 352), (475, 352), (434, 352), (414, 340), (412, 250)]) > .5) & (al > .5); under = grow(hole | (lockR > .05) | (lockL > .05) | ears, iterations=3) & (al > .5) & head
rh = rgb.copy(); rh = np.where((under | (yy < 224) & (al > 0) & shrink(al > .5, iterations=9))[..., None], DARK, rgb); rm = head & ~((yy < 224) & ~shrink(al > .5, iterations=26)); ga = np.where(box(440, 340, 476, 364) | box(549, 340, 586, 366), al, np.maximum(al, hole)); save('rear_hair', rh, blur(rm.astype(float), .7) * ga)
EAR = [(405.5, 264), (409, 252), (417, 248), (430, 256), (432, 286), (419, 297), (411, 290), (406.5, 277)]
for s, q in (('R', lambda p: p), ('L', flip)): e = mask(q(EAR), True); save('ear_' + s, *paint((e, SKIN), (mask(q([(411, 264), (416, 259), (420, 272), (418, 288), (413, 280)]), True) * e, SKINS), (stroke(q(EAR + EAR[:1]), 1.5), INK), (stroke(q([(411, 265), (415, 259), (419, 264)]), .9, .5), INK)))

# ---------- eyes, brows, nose, mouth
LASH = [(436, 257), (446, 252.5), (442.5, 247.5), (449.5, 249), (455, 245), (463, 243.6), (473, 245), (481, 249.5), (488.5, 256.5), (489, 262.5), (483.5, 257), (477.5, 251.5), (470, 250), (460, 250.4), (453, 254.5), (449.5, 261), (450, 270), (443.5, 262)]
WHITE = [(447.5, 262), (452, 253), (461, 247.5), (476, 247.5), (484, 252.5), (488, 260), (487, 268), (481, 275), (468.5, 279), (457, 276), (450, 269)]
dark = np.clip((205 - lum) / 150, 0, 1)
for s, q, cx in (('R', lambda p: p, 470.2), ('L', flip, 554)):
    w = mask(q(WHITE), True); save('eye_white_' + s, *paint((w, [253, 250, 247]), (w * mask(q([(440, 240), (495, 240), (495, 258), (478, 253.5), (462, 254), (446, 264)]), True, 1), [205, 200, 203])))
    r = np.hypot((xx - cx) / 11.9, (yy - 262.6) / 14.2); disc = np.clip((1 - r) * 20, 0, 1); hl = np.hypot((xx - (cx - 5)) / 4.4, (yy - 256.6) / 4) < 1; c = rgb.copy(); up = yy < 252.5; c[(up | hl) & (r < .86)] = [47, 117, 114]; c = blur(c, (.8, .8, 0)) * (((up | hl) & (r < .9))[..., None]) + c * (~((up | hl) & (r < .9)))[..., None]; pup = np.clip((1 - np.hypot((xx - cx) / 4.7, (yy - 262.2) / 5.6)) * 9, 0, 1)
    save('iris_' + s, *paint((disc, c), (disc * np.clip((r - .86) * 14, 0, 1), [30, 52, 50]), (pup, [44, 58, 56])))
    save('highlight_' + s, *paint((np.clip((1 - np.hypot((xx - (cx - 5)) / 3.5, (yy - 256.6) / 3.1)) * 6, 0, 1), [255, 255, 255]), (np.clip((1 - np.hypot((xx - (cx + 4.5)) / 1.8, (yy - 269) / 1.8)) * 3, 0, 1), [235, 255, 248])))
    st = lambda x, y, R: mask([(x + (R if i % 2 == 0 else R * .24) * np.cos(i * np.pi / 4), y + (R if i % 2 == 0 else R * .24) * np.sin(i * np.pi / 4)) for i in range(8)]); save('eye_star_' + s, *paint((np.clip(st(cx, 261, 10) + st(cx + 6, 270, 4), 0, 1), [255, 252, 228])))
    crease = dark * mask(q([(459, 237.5), (474, 237.5), (486, 243), (490.5, 250), (485, 249), (474, 243), (459, 243)]), feather=.6); save('lash_upper_' + s, *paint((crease, [160, 98, 76]), (np.clip(1.25 * dark * (rgb[..., 0] > rgb[..., 1]) * blur(grow(mask(q(LASH)) > .5, iterations=3).astype(float), .8), 0, 1), INK)))
    save('lash_lower_' + s, *paint((dark * mask(q([(451, 273), (460, 277.5), (480, 276), (480, 282), (458, 282), (451, 278)]), feather=.6), INK)))
    save('eye_closed_' + s, *paint((np.clip(stroke(q([(440, 265), (452, 273), (468, 276.5), (482, 273), (489, 267)]), 2.5, 1) + stroke(q([(446, 270), (439, 273.5)]), 1, .5) + stroke(q([(452, 274), (447, 279)]), 1, .5), 0, 1), INK)))
    save('eye_smile_' + s, *paint((np.clip(stroke(q([(441, 270), (452, 259.5), (467, 255), (481, 259.5), (489, 269)]), 2.7, 1) + stroke(q([(444, 266), (436.5, 265)]), 1.1, .5), 0, 1), INK)))
    br = [(441, 231), (455, 224), (468, 221.8), (480, 225), (489, 232.5), (479, 229.5), (468, 227.3), (455, 227.5)]; save('brow_' + s, *paint((mask(q(br), True), [186, 134, 84]), (np.clip(stroke(q(br[:5]), .9, .5) + stroke(q([br[0], br[7], br[6], br[5], br[4]]), .8, .4), 0, 1), INK + 20)))
save('nose', *paint((dark * mask([(501, 297), (521, 297), (521, 309), (501, 309)], feather=1), [140, 74, 60])))
lip = np.clip((178 - lum) / 95, 0, 1); save('mouth_closed', *paint((lip * mask([(483, 316), (542, 316), (542, 330), (483, 330)], feather=1), INK), (np.clip((215 - rgb[..., 1]) / 50, 0, 1) * mask([(503, 333), (521, 333), (521, 341), (503, 341)], feather=.7), [219, 160, 140])))
MO = [(488, 320), (500, 322), (512, 322.5), (524, 322), (536, 320), (533, 334), (524, 342), (512, 344), (500, 342), (491, 334)]; mo = mask(MO, True)
save('mouth_cavity', *paint((mo, [122, 44, 40]), (mo * mask([(480, 312), (544, 312), (544, 325.5), (512, 328), (480, 325.5)], True), [255, 250, 243]), (stroke(MO + MO[:1], 1.35), INK)))
save('mouth_tongue', *paint((mask([(498, 341), (503, 335), (512, 333.5), (521, 335), (526, 341), (512, 346)], True), [232, 128, 112])))
save('blush', *paint((np.exp(-(((xx - 452) / 11) ** 2 + ((yy - 292) / 6) ** 2)) * .8 + np.exp(-(((xx - 566) / 9) ** 2 + ((yy - 287) / 5) ** 2)) * .6, [255, 120, 100])))

# ---------- arms and body
SLEEVE = [(404, 409), (376, 417), (358, 428), (344, 448), (334, 474), (318, 522), (298, 566), (277, 612), (288, 627), (314, 640), (332, 648.5), (352, 655.5), (385, 660.5), (387, 654), (385.5, 620), (383.5, 570), (385.5, 530), (383, 508), (386, 470), (396, 430)]
def arm(q, s):
    sl = mask(q(SLEEVE)); slv = sl * al * (1 - blur(((rgb[..., 0] - rgb[..., 2] > 50) & (lum > 120) & (yy > 634)).astype(float), 1.2)); fo = ((xx < 378) if s == 'R' else (xx > 646)) & (yy > 628)
    legs = mask([(384, 690), (366, 760), (352, 815), (336, 860), (333, 900), (334, 1024), (690, 1024), (691, 900), (688, 860), (672, 815), (658, 760), (640, 690)]) > .5
    lower = fo & (al > 0) & ~(sl > .5) & ~grow(legs, iterations=3); lab, _ = label(lower); i = lab[int(720 * K), int((320 if s == 'R' else 1024 - 320) * K)]; lower = lab == i
    xs = xx if s == 'R' else 1024 - xx; STUB = [(318, 640), (322, 612), (338, 600), (356, 600), (370, 612), (374, 640), (373, 668), (316, 668)]; st = mask(q(STUB), True); c = np.where((lower & (yy > 660))[..., None], rgb, SKIN); low = lower.astype(float) * al
    lw = blur(lower.astype(float), .6) * al; cf, af = paint((st * (xs < 370), SKIN), (st * (xs < 370) * mask(q([(360, 590), (380, 590), (380, 680), (366, 680)]), False, 1), SKINS), (stroke(q([(316, 650), (320, 612), (338, 599), (354, 599), (366, 612), (369, 650)]), 1.5), INK), (lw * np.clip((yy - 645) / 6, 0, 1), rgb)); return slv, cf, af
slv, cf, af = arm(lambda p: p, 'R'); save('arm_R_upper', rgb, slv); cut = mask([(240, 806), (290, 804), (316, 812), (334, 822), (334, 1024), (240, 1024)], feather=.5)
wr = mask([(276, 800), (322, 800), (318, 826), (276, 826)]); save('arm_R_fore', *paint((wr * (1 - cut) * 0, SKIN), (af * (1 - cut), cf), (mask([(281, 800), (318, 812), (312, 836), (296, 842), (280, 836)], True), SKIN))); save('hand_R_relaxed', cf, af * cut)
# the waving hand: the painted cuff, a drawn palm and fingers
cuff = cut * af * np.clip((868 - yy) / 5, 0, 1); L = []; F = [((269, 916), (257, 945), (251, 966), 10.5), ((281, 922), (276, 956), (274, 982), 11.2), ((296, 922), (297, 957), (299, 984), 11.2), ((309, 914), (316, 944), (322, 968), 10.5), ((308, 872), (334, 888), (350, 908), 11.5)]
for p0, p1, p2, r in F: L += [(stroke([p0, p1, p2], r + 1.5, r + .2), INK), (stroke([p0, p1, p2], r - .2, r - 1.4), SKIN), (stroke([(p0[0] + 4, p0[1]), (p1[0] + 4, p1[1]), (p2[0] + 3, p2[1] - 2)], 2.6, 1.2), SKINS * .5 + SKIN * .5)]
PALM = [(266, 850), (290, 846), (314, 852), (322, 880), (321, 912), (312, 930), (290, 936), (268, 930), (258, 912), (258, 880)]; L += [(mask(PALM, True), GLOVE), (mask(PALM, True) * mask([(304, 840), (330, 840), (330, 940), (292, 940), (308, 900)], True), GLOVED)]
for p0, p1, p2, r in F: q = (np.array(p0) * .45 + np.array(p1) * .55); L += [(stroke([p0, tuple(q)], r + 1.7), INK), (stroke([p0, tuple(q)], r), GLOVE)]
L += [(mask([(266, 866), (292, 862), (314, 868), (318, 890), (315, 914), (292, 926), (270, 918), (262, 890)], True), GLOVE), (stroke([(261, 860), (256, 884), (257, 912)], 1.5), INK), (stroke([(272, 908), (290, 900), (308, 908)], .9, .4), GLOVED), (stroke([(304, 872), (298, 888), (302, 906)], .9, .4), GLOVED), (cuff, cf)]
save('hand_R_open', *paint(*L))
slvL, cL, aL = arm(flip, 'L'); save('arm_L', *paint((aL, cL), (slvL, rgb)))
body = (al > 0) & (yy > 348) & ~head; sl = np.maximum(mask(SLEEVE), mask(flip(SLEEVE))); hole_ = mask([(404, 404), (384, 413), (371, 424), (365, 440), (367, 462), (374, 490), (381, 520), (384, 560), (386, 620), (388, 700), (512, 700), (512, 380), (430, 380)]) > .5; near = hole_ | hole_[:, ::-1] | (yy > 690); hole2 = blur(shrink(al > .9, iterations=3).astype(float), 1); lowarm = (mask([(0, 628), (372, 655), (378, 700), (358, 770), (338, 826), (326, 870), (328, 1024), (0, 1024)]) > .5) | (mask(flip([(0, 628), (372, 655), (378, 700), (358, 770), (338, 826), (326, 870), (328, 1024), (0, 1024)])) > .5)
bm = body & ~((sl > .5) & ~near) & ~lowarm; lab, _ = label(bm); bm = lab == lab[int(600 * K), int(500 * K)]; c = rgb.copy(); tips = box(438, 352, 462, 381) | box(562, 352, 590, 381); sc = np.array([222, 168, 78.]); th = grow((lockR > .1) | (lockL > .1), iterations=3) & (mask([(446, 392), (446, 374), (455, 364.5), (476, 359.5), (549, 359.5), (566, 364.5), (579, 371), (583, 392)]) > .5); c[th] = [180, 126, 56]; bm |= th & (yy > 362)
neck = mask([(476, 300), (549, 300), (550, 384), (475, 384)]); save('body', *paint((neck, SKINS), (stroke([(475.5, 310), (476, 384)], 1.5), INK), (stroke([(549.5, 310), (549, 384)], 1.5), INK), (blur(bm.astype(float), .6) * np.where(th, 1, al), c), (np.clip(stroke([(386, 412), (372, 424), (366, 440), (368, 462), (375, 490), (382, 520), (385, 560), (387, 620)], 1.5) + stroke(flip([(386, 412), (372, 424), (366, 440), (368, 462), (375, 490), (382, 520), (385, 560), (387, 620)]), 1.5), 0, 1) * hole2, INK)))
order = ['rear_hair', 'body', 'arm_R_fore', 'hand_R_relaxed', 'arm_R_upper', 'arm_L', 'ear_R', 'ear_L', 'face_base', 'eye_white_R', 'iris_R', 'highlight_R', 'lash_lower_R', 'lash_upper_R', 'eye_white_L', 'iris_L', 'highlight_L', 'lash_lower_L', 'lash_upper_L', 'nose', 'mouth_closed', 'brow_R', 'brow_L', 'side_hair_R', 'side_hair_L', 'ahoge', 'bangs']
m = Image.new('RGBA', (N, N))
for n in order: m.alpha_composite(Image.fromarray(parts[n], 'RGBA'))
m.save(OUT + 'master.png'); print(len(parts), 'parts')
