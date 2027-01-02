"""Packs the painted Corin's head and shoulders into one small picture the game can move: ../www/js/face.js.   python pack_face.py"""
import base64, io, json
from PIL import Image
X, Y, W, H, K = 316, 64, 392, 440, 1.25; R = 'characters/corin-painted/raw/'
SETS = dict(body=['body', 'arm_R_upper', 'arm_L'], rear=['rear_hair'], head=['ear_R', 'ear_L', 'face_base', 'nose'], white=['eye_white_R', 'eye_white_L'], iris=['iris_R', 'highlight_R', 'iris_L', 'highlight_L'], open=['lash_lower_R', 'lash_lower_L', 'lash_upper_R', 'lash_upper_L'], shut=['eye_closed_R', 'eye_closed_L'], glad=['eye_smile_R', 'eye_smile_L'], brow=['brow_R', 'brow_L'], lips=['mouth_closed'], talk=['mouth_cavity', 'mouth_tongue'], lock=['side_hair_R', 'side_hair_L'], hair=['bangs', 'ahoge'])
cut = {}
for n, ps in SETS.items():
    im = Image.new('RGBA', (2048, 2048))
    for p in ps: im.alpha_composite(Image.open(R + p + '.png').convert('RGBA'))
    im = im.crop((X * 2, Y * 2, (X + W) * 2, (Y + H) * 2)).resize((round(W * K), round(H * K)), Image.LANCZOS); b = im.getchannel('A').point(lambda v: 255 if v > 4 else 0).getbbox(); cut[n] = (im.crop(b), b[0], b[1])
SW = 1000; x = y = row = 0; at = {}; order = sorted(cut, key=lambda n: -cut[n][0].height)
for n in order:
    im = cut[n][0]
    if x + im.width > SW: x, y, row = 0, y + row + 2, 0
    at[n] = [x, y, im.width, im.height, cut[n][1], cut[n][2]]; x += im.width + 2; row = max(row, im.height)
sheet = Image.new('RGBA', (SW, y + row))
for n in order: sheet.paste(cut[n][0], tuple(at[n][:2]))
o = io.BytesIO(); sheet.save(o, 'WEBP', quality=86, alpha_quality=92, method=6); d = o.getvalue()
open('../www/js/face.js', 'w').write('// The painted Corin in pieces, made by anime/pack_face.py. Each piece: where it lies on the sheet, its size, and its place in the picture.\nconst FACE = { w: %d, h: %d, at: %s,\n  src: \'data:image/webp;base64,%s\' };\n' % (round(W * K), round(H * K), json.dumps(at), base64.b64encode(d).decode())); print(sheet.size, len(d))
