"""Shrinks and packs everything into the two files the game loads: www/js/models.js (shapes) and www/js/surfaces.js (pictures).
   python3 pack.py <work folder> : needs people.json, props.json, car.json, tx/<surface>/d.jpg, dl/<model>/textures, imp/<plant>.npz"""
import json, sys, os, io, base64, glob
import numpy as np
from PIL import Image, ImageFilter, ImageEnhance
W = sys.argv[1]; WWW = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../www/js')
SPARE = 'bin army planter barrier spade can jerry trunk snag sack ladder covered'.split()  # scanned, not used in the game yet
people, props, cars = [json.load(open('%s/%s.json' % (W, n))) for n in ('people', 'props', 'car')]
GRAIN = {'plain': None, 'wood': ('wood_planks_grey', .5, 1.4), 'plank': ('weathered_brown_planks', .5, 1.4), 'metal': ('green_metal_rust', .1, 1.8), 'iron': ('corrugated_iron_02', .2, 1.5), 'stone': ('asphalt_04', .1, 1.6), 'cloth': ('poly_wool_herringbone', .1, 1.5), 'rust': ('rusty_metal_02', .9, 1), 'paint': ('green_metal_rust', .1, 1.3), 'plaster': ('worn_plaster_wall', .1, 1.2)}
cells = {k: 54 + i for i, k in enumerate(GRAIN)}
open(WWW + '/models.js', 'w').write('/* Shapes, made by tools/assets. People: MakeHuman (CC0). Things: Poly Haven (CC0). Cars: our own. */\nwindow.Models = ' + json.dumps({'cells': cells, 'people': people, 'cars': cars, 'props': {k: {a: b for a, b in v.items() if a != 'src'} for k, v in props.items() if k not in SPARE}}, separators=(',', ':')) + ';\n')
def uri(im, q=80, lossless=False):
    b = io.BytesIO(); im.save(b, 'WEBP', quality=q, lossless=lossless, method=6); return 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()
out = {}
# one picture for every scanned thing
C, N = 256, 8; A = Image.new('RGB', (C * N, C * N), (90, 80, 70))
for v in props.values():
    j = json.load(open('%s/dl/%s/%s.gltf' % (W, v['src'], v['src']))); m = j['materials'][0]; f = j['images'][j['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]['uri']
    im = Image.open('%s/dl/%s/%s' % (W, v['src'], f)).convert('RGB').resize((C, C), Image.LANCZOS); A.paste(ImageEnhance.Contrast(im).enhance(1.15), (v['c'] % N * C, v['c'] // N * C))
# grain for the things we model ourselves: near white, so their own colour shows
for k, g in GRAIN.items():
    if not g: A.paste((255, 255, 255), (cells[k] % N * C, cells[k] // N * C, cells[k] % N * C + C, cells[k] // N * C + C)); continue
    im = ImageEnhance.Color(Image.open('%s/tx/%s/d.jpg' % (W, g[0])).convert('RGB').resize((C, C), Image.LANCZOS)).enhance(g[1]); a = np.asarray(im).astype('f4'); m = a.mean(); a = (a - m) * g[2] * 128 / max(m, 60) + 205; A.paste(Image.fromarray(a.clip(0, 255).astype('u1')), (cells[k] % N * C, cells[k] // N * C))
out['things'] = uri(A, 82)
# surfaces: one texel is one game pixel, so they are kept small, a little sharpened and stretched in contrast
def surf(n, px, sat=1.1, con=1.15, tint=None, gain=1):
    im = Image.open('%s/tx/%s/d.jpg' % (W, n)).convert('RGB').resize((px, px), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1, 90, 0)); im = ImageEnhance.Color(ImageEnhance.Contrast(im).enhance(con)).enhance(sat); a = np.asarray(im).astype('f4')
    if tint is not None: a = a / a.mean((0, 1)) * np.array(tint)
    return Image.fromarray((a * gain).clip(0, 255).astype('u1'))
W_ = dict(brick=('red_brick_03', 128, 1.15, 1.2, (150, 88, 70)), block=('brick_wall_10', 128, 1, 1.3, (168, 150, 130)), siding=('weathered_plank_siding', 128, .5, 1.25, (196, 192, 182)), peel=('distressed_painted_planks', 128, 1, 1.3, (186, 186, 176)),
  slate=('grey_roof_01', 128, .8, 1.2, (150, 150, 156)), tile=('roof_09', 128, 1, 1.2, (176, 158, 150)), paper=('decrepit_wallpaper', 128, .8, 1.2, (176, 170, 156)), plaster=('worn_plaster_wall', 128, .7, 1.1, (184, 180, 166)),
  plank=('weathered_brown_planks', 128, 1, 1.2, (160, 124, 92)), wood=('wood_planks_grey', 128, 1, 1.3, (150, 122, 92)), iron=('rusty_corrugated_iron', 128, .8, 1.2, (150, 130, 118)), metal=('green_metal_rust', 128, .3, 1.5, (170, 172, 170)), bark=('bark_brown_02', 128, .8, 1.3, (120, 96, 74)), concrete=('asphalt_04', 128, .6, 1.3, (150, 148, 142)))
for k, a in W_.items(): out[k] = uri(surf(*a), 84)
# ground: 192 px covers 8 tiles
G = dict(g_grass=('leafy_grass', .9, 1.25, (92, 102, 48)), g_wild=('sparse_grass', 1, 1.3, (86, 92, 40)), g_dry=('withered_grass', 1, 1.2, (132, 112, 62)), g_road=('asphalt_02', .6, 1.35, (66, 67, 74)), g_road2=('worn_asphalt', .5, 1.5, (76, 72, 72)), g_dirt=('brown_mud_02', 1, 1.25, (104, 80, 56)), g_mud=('forest_ground_04', 1, 1.25, (116, 92, 62)),
  g_soil=('farm_soil', 1, 1.5, (78, 54, 36)), g_leaves=('forest_leaves_03', 1.3, 1.35, (128, 84, 36)), g_walk=('concrete_pavement_02', .7, 1.3, (142, 136, 122)), g_snow=('snow_02', .8, 1.1, (224, 230, 242)), g_wood=('old_wood_floor', 1.1, 1.3, (126, 90, 60)), g_lam=('laminate_floor_02', 1, 1.25, (150, 116, 78)), g_tiles=('floor_tiles_06', .8, 1.15, (122, 128, 130)), g_lino=('old_linoleum_flooring_01', .6, 1.1, (150, 128, 92)))
for k, a in G.items(): out[k] = uri(surf(a[0], 192, *a[1:]), 84)
# what the small ground pictures lose, for the smooth look: asphalt, paving and earth one under the other, grey, only the fine part
def fine(n, g, N=768):
    a = np.asarray(Image.open('%s/tx/%s/d.jpg' % (W, n)).convert('L').resize((N, N), Image.LANCZOS)).astype('f4') + 4; k = np.fft.fftfreq(N); low = np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * np.pi ** 2 * 25 * (k[:, None] ** 2 + k[None] ** 2))).real; return (128 + (a / low - 1) * g * 128).clip(0, 255).astype('u1')
out['detail'] = uri(Image.fromarray(np.vstack([fine('asphalt_02', .9), fine('concrete_pavement_02', 1.1), fine('brown_mud_02', 1.1)])), 62)
# plants: pieces of scanned trees and tufts, flat-lit colour with a hard edge
def plant(n, box=None, px=64, gain=1.0, grey=False, thr=.35):
    z = np.load('%s/imp/%s.npz' % (W, n)); d = np.clip(z['d'].astype('f4'), 0, 1); a = np.clip(z['a'].astype('f4'), 0, 1); d = d / np.maximum(a, .05)[..., None] if d[a < .5].mean() < d[a > .5].mean() * .9 else d; d = d * np.clip(z['o'].astype('f4'), .25, 1)[..., None] ** .8
    im = Image.fromarray((np.dstack([np.clip(d * gain, 0, 1) ** (1 / 2.2), a]) * 255).astype('u1'), 'RGBA')
    if box: im = im.crop([int(q * im.width) for q in box])
    w = px if isinstance(px, tuple) else (px, px); q = np.asarray(im).astype('f4'); k = q[..., 3:] / 255; pm = Image.fromarray(np.dstack([q[..., :3] * k, q[..., 3]]).astype('u1'), 'RGBA').resize(w, Image.BOX); q = np.asarray(pm).astype('f4'); al = q[..., 3]; rgb = q[..., :3] / np.maximum(al[..., None] / 255, .05)
    if grey: l = rgb @ [.3, .59, .11]; l = l / max(1, np.percentile(l[al > 90], 93)) * 245; rgb = np.dstack([l] * 3)
    mean = rgb[al > 90].mean(0) if (al > 90).any() else 90; rgb = np.where(al[..., None] > 40, rgb, mean); return Image.fromarray(np.dstack([rgb.clip(0, 255), np.where(al > 255 * thr, 255, 0)]).astype('u1'), 'RGBA')
out['shrub'] = uri(plant('b0', None, 64, 1, True, .3), lossless=True); out['fern'] = uri(plant('g2', None, 48, 1.3), lossless=True); out['nettle'] = uri(plant('g4', None, (32, 48), 1.3), lossless=True); out['weed'] = uri(plant('g5', None, 32, 1.3), lossless=True)
open(WWW + '/surfaces.js', 'w').write('/* Pictures, made by tools/assets from Poly Haven scans (CC0). */\nwindow.Surfaces = ' + json.dumps(out, separators=(',', ':')) + ';\n')
for f in ('models', 'surfaces'): print(f, os.path.getsize('%s/%s.js' % (WWW, f)) // 1024, 'KB')
import math
K = [k for k in out if k != 'things']; sh = Image.new('RGB', (8 * 200, math.ceil(len(K) / 8) * 200), (120, 60, 120))
for i, k in enumerate(K): im = Image.open(io.BytesIO(base64.b64decode(out[k].split(',')[1]))).convert('RGBA'); z = 192 // max(im.size); im = im.resize((im.width * z, im.height * z), 0); sh.paste(im, (i % 8 * 200, i // 8 * 200), im)
sh.save(W + '/surf.png')
