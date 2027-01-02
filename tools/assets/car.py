"""The pickup, a saloon and a van, modelled from a side outline: bevelled sheet metal, real wheel arches, glass, lights, tyres.
   blender -b --factory-startup -P car.py -- <out.json>     x runs to the nose, y up, z across; 3 by 2 tiles."""
import bpy, bmesh, sys, json, math, base64, random
import numpy as np
OUT = sys.argv[sys.argv.index('--') + 1]
PAINT, DARK, GLASS, CHROME, HEAD, TAIL, TYRE, RIM, BED, SEAT = range(10)
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True); parts.clear()
parts = []
def add(me, col, smooth=40):
    o = bpy.data.objects.new('p', me); bpy.context.collection.objects.link(o); parts.append((o, col, smooth)); return o
def mesh(v, f): me = bpy.data.meshes.new('m'); me.from_pydata(v, [], f); me.update(); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); return me
def bevel(o, w, n=2, ang=35): m = o.modifiers.new('b', 'BEVEL'); m.width = w; m.segments = n; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(ang); return o
def box(x0, y0, z0, x1, y1, z1, col, b=.015): 
    v = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]; o = add(mesh(v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]), col)
    return bevel(o, b) if b else o
def extrude(pts, hw, col, b=.045, tum=0, y0=0, y1=1, n=3, taper=None):
    """An outline seen from the side, as wide as 2*hw, leaning in by tum towards the top and narrowing to the ends."""
    N = len(pts); W = lambda x, y: hw - tum * max(0, min(1, (y - y0) / (y1 - y0))) ** 1.4 - (taper(x) if taper else 0)
    v = [(x, y, 1 + W(x, y)) for x, y in pts] + [(x, y, 1 - W(x, y)) for x, y in pts]
    return bevel(add(mesh(v, [tuple(range(N)), tuple(range(2 * N - 1, N - 1, -1))] + [(i, (i + 1) % N, N + (i + 1) % N, N + i) for i in range(N)]), col), b, n)
def arch(x, r, y): return [(x + r * math.cos(a), y + r * math.sin(a)) for a in [math.pi * k / 9 for k in range(10)]]
def side(quad, col, out, tumble):
    """A flat shape laid on both sides of the cab, following its lean."""
    for s in (1, -1):
        v = [(x, y, 1 + s * (tumble(x, y) + out)) for x, y in quad] + [(x, y, 1 + s * (tumble(x, y) - .03)) for x, y in quad]; n = len(quad)
        add(mesh(v, [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]), col, 20)
def wheel(x, z, r=.285, w=.2):
    s = 1 if z > 1 else -1; n = 18
    def lathe(pr, col): # profile of [radius, out]
        v = [(x + q * math.cos(a), r + q * math.sin(a), z + s * o) for q, o in pr for a in [2 * math.pi * k / n for k in range(n)]]
        f = [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(len(pr) - 1) for k in range(n)]; add(mesh(v, f), col, 50)
    lathe([(.1, -w / 2), (r * .93, -w / 2), (r, -w * .3), (r, w * .3), (r * .93, w / 2), (r * .68, w / 2), (r * .62, w * .36)], TYRE)
    lathe([(r * .64, w * .38), (r * .58, w * .46), (r * .5, w * .3), (r * .22, w * .34), (r * .18, w * .5), (.001, w * .5)], RIM)
    for k in range(5):
        a = 2 * math.pi * k / 5; cx, cy = x + r * .4 * math.cos(a), r + r * .4 * math.sin(a); d = .022; v = [(cx + d * math.cos(q), cy + d * math.sin(q), z + s * w * .36) for q in [math.pi * j / 3 for j in range(6)]]; add(mesh(v, [tuple(range(6))]), DARK)
def common(nose, tail, hood, ww=.72, lamp=.5):
    for x in (WB[0], WB[1]):
        for z in (1 - ww + .02, 1 + ww - .02): wheel(x, z)
        box(x - .2, .2, .36, x + .2, .46, 1.64, DARK, 0)
    box(.3, .2, .42, 2.7, .36, 1.58, DARK, 0)
def finish(name):
    dg = bpy.context.evaluated_depsgraph_get(); P, N, C, T = [], [], [], []
    for o, col, sm in parts:
        o.data.use_auto_smooth = True; o.data.auto_smooth_angle = math.radians(sm)
        for p in o.data.polygons: p.use_smooth = True
    dg.update()
    for o, col, sm in parts:
        me = o.evaluated_get(dg).to_mesh(); me.calc_loop_triangles(); me.calc_normals_split(); key = {}
        for t in me.loop_triangles:
            for li, vi in zip(t.loops, t.vertices):
                n = me.loops[li].normal; k = (vi, round(n[0] * 6), round(n[1] * 6), round(n[2] * 6))
                if k not in key: key[k] = len(P); P.append(list(me.vertices[vi].co)); N.append(list(n)); C.append(col)
                T.append(key[k])
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    P, N, T = np.array(P), np.array(N), np.array(T); tr = BVHTree.FromPolygons(P.tolist() + [[-3, 0, -3], [6, 0, -3], [6, 0, 5], [-3, 0, 5]], T.reshape(-1, 3).tolist() + [[len(P), len(P) + 1, len(P) + 2], [len(P), len(P) + 2, len(P) + 3]]); random.seed(5); rays = []
    while len(rays) < 48:
        q = Vector([random.uniform(-1, 1) for _ in range(3)])
        if .1 < q.length < 1: rays.append(q.normalized())
    ao = []
    for p, n in zip(P, N):
        n = Vector(n); h = t = 0
        for r in rays:
            c = r.dot(n)
            if c > .1: t += c; h += c * (tr.ray_cast(Vector(p) + n * .008 + r * .004, r, .7)[0] is not None)
        ao.append(1 - .8 * h / max(t, .01))
    b = lambda a: base64.b64encode(a.tobytes()).decode(); print('CAR', name, len(P), len(T) // 3, P.min(0).round(2), P.max(0).round(2))
    return {'n': len(P), 'p': b(np.round(P * 5000).astype('<i2')), 'nm': b(np.round(N * 127).astype('i1')), 'r': b(np.array(C).astype('u1')), 'ao': b(np.round(np.array(ao) * 255).astype('u1')), 't': b(T.astype('<u2'))}
WB = (.62, 2.36); lin = lambda x0, y0, x1, y1: lambda x: y0 + (y1 - y0) * (x - x0) / (x1 - x0)
nose = lambda x: max(0, (x - 2.5) / .42) ** 2 * .07 + max(0, (.35 - x) / .35) ** 2 * .035
def lower(top, y0=.24, r=.335):
    """Sills, bumpers and both wheel arches, then along the top line given from nose to tail."""
    return [(.06, y0 + .1), (.12, y0)] + arch(WB[0], r, y0)[::-1] + arch(WB[1], r, y0)[::-1] + [(2.84, y0), (2.94, y0 + .1)] + top
def doors(xs, y0, y1, w):
    for x in xs: side([(x - .007, y0), (x + .007, y0), (x + .007, y1), (x - .007, y1)], DARK, .003, w)
    for x in xs[1:]: side([(x + .06 - .2, y1 - .07), (x + .15 - .2, y1 - .07), (x + .15 - .2, y1 - .045), (x + .06 - .2, y1 - .045)], CHROME, .014, w)
out = {}
# ---- pickup
reset(); common(0, 0, 0); hw = .74
extrude(lower([(2.95, .56), (2.91, .66), (2.78, .705), (2.1, .76), (1.02, .76), (1.02, .76)]) [:-1] + [(.06, .76)], hw, PAINT, .05, .03, .5, .8, 3, nose)
bw = lambda x, y: hw - .03 * max(0, min(1, (y - .5) / .3)) ** 1.4
# the bed: a dark well with ribbed floor and a rail round it
box(.15, .7, 1 - .6, .99, .772, 1 + .6, BED, 0)
for z in (1 - .665, 1 + .665): box(.07, .74, z - .055, 1.02, .86, z + .055, PAINT, .02)
box(.05, .74, 1 - .7, .14, .86, 1 + .7, PAINT, .02); box(1.0, .74, 1 - .7, 1.06, .9, 1 + .7, PAINT, .02)
for k in range(7): box(.17, .77, 1 - .5 + k * .16, .98, .785, 1 - .46 + k * .16, DARK, 0)
cab = [(1.04, .74), (2.12, .74), (1.84, 1.17), (1.74, 1.2), (1.2, 1.2), (1.1, 1.17)]; ch, ct = .7, .13; extrude(cab, ch, PAINT, .045, ct, .74, 1.2); cw = lambda x, y: ch - ct * max(0, min(1, (y - .74) / .46)) ** 1.4
side([(1.14, .79), (1.5, .79), (1.5, 1.13), (1.2, 1.13)], GLASS, .004, cw); side([(1.56, .79), (2.0, .79), (1.79, 1.13), (1.56, 1.13)], GLASS, .004, cw)
def screen(a, b, w0, w1, col=GLASS, o=.012): 
    d = np.array([b[0] - a[0], b[1] - a[1]]); n = np.array([d[1], -d[0]]) / np.hypot(*d) * o; v = [(a[0] + n[0], a[1] + n[1], 1 - w0), (a[0] + n[0], a[1] + n[1], 1 + w0), (b[0] + n[0], b[1] + n[1], 1 + w1), (b[0] + n[0], b[1] + n[1], 1 - w1)]; add(mesh(v, [(0, 1, 2, 3)]), col)
screen((2.08, .79), (1.86, 1.135), .6, .5); screen((1.1, 1.13), (1.055, .82), .47, .55)
doors([1.1, 1.53, 2.06], .32, .745, bw)
def face(grille=(.42, .6), lamp=(.46, .6), y=.5):
    box(2.86, .26, .3, 2.99, .38, 1.7, CHROME, .03); box(.01, .28, .3, .11, .4, 1.7, CHROME, .03); box(2.9, grille[0], 1 - .4, 2.958, grille[1], 1 + .4, DARK, .01)
    for k in range(4): box(2.94, grille[0] + .02 + k * .042, 1 - .39, 2.968, grille[0] + .034 + k * .042, 1 + .39, CHROME, 0)
    for s in (-1, 1): box(2.86, lamp[0], 1 + s * .54 - .105, 2.95, lamp[1], 1 + s * .54 + .105, HEAD, .025); box(2.8, lamp[0] + .02, 1 + s * .665 - .03, 2.9, lamp[1] - .02, 1 + s * .665 + .03, RIM, .01); box(.035, y, 1 + s * .64 - .055, .1, y + .2, 1 + s * .64 + .055, TAIL, .012); box(2.0, .8, 1 + s * .76 - .07, 2.07, .9, 1 + s * .76 + .06, DARK, .02)
    box(.02, .42, 1 - .13, .05, .5, 1 + .13, HEAD, 0); box(2.97, .3, 1 - .13, 3.0, .37, 1 + .13, HEAD, 0)
face(); box(2.2, .735, .62, 2.72, .752, 1.38, PAINT, .012); side([(.1, .5), (2.88, .5), (2.88, .515), (.1, .515)], DARK, .002, bw); out['pickup'] = finish('pickup')
# ---- saloon
reset(); common(0, 0, 0); extrude(lower([(2.95, .5), (2.9, .6), (2.72, .645), (2.05, .69), (.72, .7), (.16, .68), (.07, .6)]), hw, PAINT, .055, .04, .45, .7, 3, nose); bw = lambda x, y: hw - .04 * max(0, min(1, (y - .45) / .25)) ** 1.4
ch, ct = .69, .15; extrude([(.56, .68), (2.12, .68), (1.68, 1.06), (1.55, 1.085), (1.1, 1.085), (.95, 1.06)], ch, PAINT, .05, ct, .68, 1.085); cw = lambda x, y: ch - ct * max(0, min(1, (y - .68) / .405)) ** 1.4
side([(.78, .735), (1.31, .735), (1.31, 1.03), (1.02, 1.03)], GLASS, .004, cw); side([(1.37, .735), (1.97, .735), (1.64, 1.03), (1.37, 1.03)], GLASS, .004, cw); screen((2.06, .715), (1.72, 1.03), .58, .48); screen((.92, 1.03), (.62, .715), .48, .57); doors([.86, 1.34, 2.0], .32, .685, bw); face((.4, .53), (.42, .54), .46); box(2.15, .655, .6, 2.68, .668, 1.4, PAINT, .01); out['saloon'] = finish('saloon')
# ---- van
reset(); common(0, 0, 0); extrude(lower([(2.95, .58), (2.9, .68), (2.66, .76), (2.28, 1.3), (2.16, 1.36), (.16, 1.38), (.08, 1.33)]), hw, PAINT, .06, .1, .7, 1.38, 3, nose); bw = lambda x, y: hw - .1 * max(0, min(1, (y - .7) / .68)) ** 1.4
side([(1.72, .82), (2.54, .82), (2.24, 1.24), (1.72, 1.24)], GLASS, .004, bw); side([(.95, .86), (1.55, .86), (1.55, 1.24), (.95, 1.24)], GLASS, .004, bw); screen((2.63, .8), (2.31, 1.27), .62, .53); screen((.085, 1.24), (.075, .88), .5, .55); doors([.88, 1.63, 2.5], .32, 1.3, bw); face((.42, .6), (.46, .62), .5)
for z in (.55, 1.45): box(.4, 1.4, z - .015, 2.0, 1.425, z + .015, DARK, 0)
out['van'] = finish('van')
json.dump(out, open(OUT, 'w'))
