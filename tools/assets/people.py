"""Bodies for the 3D people, made from the MakeHuman base mesh and its shape targets (both CC0).
   blender -b --factory-startup -P people.py -- <makehuman/data folder> <out.json>
   Each body is posed with its arms down, sized so its legs fit the game's walk, thinned, and given bones, shade and a region."""
import bpy, sys, json, math, base64, random
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
D, OUT = sys.argv[sys.argv.index('--') + 1:][:2]
V0, F, GR, g = [], [], {}, None
for l in open(D + '/3dobjs/base.obj'):
    if l.startswith('v '): V0.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('g '): g = l.split()[1]
    elif l.startswith('f '):
        f = [int(q.split('/')[0]) - 1 for q in l.split()[1:]]
        GR.setdefault(g, set()).update(f)
        if g == 'body': F.append(f if f[0] != f[-1] else f[:3])
V0 = np.array(V0); NB = max(max(f) for f in F) + 1
W = json.load(open(D + '/rigs/default_weights.mhw'))['weights']
JN = ['hips', 'spine', 'head', 'aL', 'eL', 'aR', 'eR', 'tL', 'kL', 'fL', 'tR', 'kR', 'fR']
def bone(n):
    s = 'L' if n.endswith('.L') else 'R'; b = n.split('.')[0]
    if b.startswith(('upperarm', 'shoulder')): return 'a' + s
    if b.startswith(('lowerarm', 'wrist', 'finger', 'metacarpal')): return 'e' + s
    if b.startswith('upperleg'): return 't' + s
    if b.startswith('lowerleg'): return 'k' + s
    if b.startswith(('foot', 'toe')): return 'f' + s
    if b in ('root', 'spine05') or b.startswith('pelvis'): return 'hips'
    if b.startswith(('spine', 'clavicle', 'breast')) or b == 'neck01': return 'spine'
    return 'head'
WT = np.zeros((len(V0), 13))
for n, l in W.items():
    for i, w in l: WT[i, JN.index(bone(n))] += w
WT /= np.maximum(WT.sum(1, keepdims=True), 1e-6)
def target(p):
    d = np.zeros_like(V0)
    for l in open(D + '/targets/macrodetails/' + p + '.target'):
        if l.strip() and l[0] != '#': i, x, y, z = l.split(); d[int(i)] = [float(x), float(y), float(z)]
    return d
def rot(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def make(name, mix, tris, widen=1):
    V = V0 + sum(target(p) * k for p, k in mix)
    # In MakeHuman +z looks forward, +x is the left hand, y is up. The game uses the same.
    jt = lambda n: V[sorted(GR['joint-' + n])].mean(0)
    for s, k in (('l', 1), ('r', -1)):
        S, E, H = jt(s + '-shoulder'), jt(s + '-elbow'), jt(s + '-hand'); u = 'L' if k > 0 else 'R'
        R1 = rot(E - S, np.array([k * .09, -1, -.02])); R2 = rot(R1 @ (H - E), np.array([k * .03, -1, .1])) @ R1
        a, e = WT[:, JN.index('a' + u)][:, None], WT[:, JN.index('e' + u)][:, None]; E2 = S + R1 @ (E - S)
        P = V.copy(); V = P * (1 - a - e) + ((P - S) @ R1.T + S) * a + ((P - E) @ R2.T + E2) * e
        if k > 0: EL, HL, SL = E2, E2 + R2 @ (H - E), S
    hip, knee, ank = jt('l-upper-leg'), jt('l-knee'), jt('l-ankle'); sole = V[:NB, 1].min()
    k = .73 / (hip[1] - ank[1]); V = V * k; hip, knee, ank, EL, HL, SL = [q * k for q in (hip, knee, ank, EL, HL, SL)]; neck = jt('neck') ; head = jt('head'); V[:, 2] -= ank[2] + .01; sole *= k
    y = V[:, 1].copy(); V[:, 1] = np.interp(y, [sole, ank[1], knee[1], hip[1], hip[1] + 3], [0, .09, .46, .82, 3.82]); dy = .82 - hip[1]
    for q in (EL, HL, SL): q[1] += dy; q[2] -= ank[2] + .01
    neck = jt('neck'); V[:, 0] *= widen; SL[0] *= widen; EL[0] *= widen; HL[0] *= widen
    me = bpy.data.meshes.new(name); me.from_pydata(V[:NB].tolist(), [], F); ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob
    # Cloth does not follow every muscle and toe: smooth what will be dressed.
    import bmesh
    bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
    dead = [v for v in bm.verts if not v.link_faces]; top = neck[1] - .015
    hand = lambda c: abs(c.x) > SL[0] * .9 and c.y < HL[1] + .05 and c.y > .5
    sets = [(lambda c: c.y < .13, 14), (lambda c: .1 < c.y < top and not hand(c), 7)]
    keep = {v.index: V[v.index].copy() for v in bm.verts}
    for fn, n in sets:
        vs = [v for v in bm.verts if v.link_faces and fn(v.co)]
        for _ in range(n): bmesh.ops.smooth_vert(bm, verts=vs, factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    lay = bm.verts.layers.int.new('src')
    for v in bm.verts: v[lay] = v.index
    bmesh.ops.delete(bm, geom=dead, context='VERTS')
    bm.to_mesh(me); bm.free(); src = np.zeros(len(me.vertices), int); me.attributes['src'].data.foreach_get('value', src)
    for j, n in enumerate(JN):
        vg = ob.vertex_groups.new(name=n)
        for i, q in enumerate(src):
            if WT[q, j] > .01: vg.add([i], WT[q, j], 'REPLACE')
    m = ob.modifiers.new('t', 'TRIANGULATE'); m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = tris / (2 * len(F)); m.use_symmetry = True; m.symmetry_axis = 'X'
    me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    P = np.array([v.co for v in me.vertices]); N = np.array([v.normal for v in me.vertices]); T = np.array([list(p.vertices) for p in me.polygons]); w = np.zeros((len(P), 13))
    for v in me.vertices:
        for q in v.groups: w[v.index, q.group] = q.weight
    o = np.argsort(-w, 1)[:, :2]; a = np.take_along_axis(w, o, 1); b2 = a[:, 1] / np.maximum(a.sum(1), 1e-6)
    tree = BVHTree.FromPolygons(P.tolist(), T.tolist()); random.seed(3); ao = []
    rays = []
    while len(rays) < 64:
        q = Vector([random.uniform(-1, 1) for _ in range(3)])
        if .1 < q.length < 1: rays.append(q.normalized())
    for p, n in zip(P, N):
        n = Vector(n); h = t = 0
        for r in rays:
            c = r.dot(n)
            if c < .1: continue
            k2 = c * (1.3 if r.y > 0 else .7); t += k2
            if tree.ray_cast(Vector(p) + n * .006, r, .35)[0] is not None: h += k2
        ao.append(1 - .75 * h / t)
    C = P[T].mean(1); head_top = P[:, 1].max(); hb = neck[1]; hh = head_top - hb; face_z = P[(P[:, 1] > hb + .1), 2].max()
    zc = (face_z + P[P[:, 1] > hb + .1, 2].min()) / 2; R = np.zeros(len(T), int)
    for i, c in enumerate(C): # 0 skin, 1 hair, 2 top, 3 sleeve, 4 leg, 5 shoe, 6 hand, 7 forearm, 8 shin
        x, y, z = abs(c[0]), c[1], c[2]; arm = np.argmax(w[T[i]].sum(0)); arm = JN[arm][0]
        if arm == 'e': R[i] = 6 if y < HL[1] + .012 else 7
        elif arm == 'a': R[i] = 3
        elif y < .115: R[i] = 5
        elif arm in 'tk' or y < .84: R[i] = 8 if y < .46 else 4
        elif y < neck[1] - .004 + (z - zc) * -.15: R[i] = 2
        else: R[i] = 1 if y > hb + hh * .46 and (z < zc - .005 + (y - hb - hh * .6) * .9 or y > head_top - hh * .17) else 0
    EY = V[sorted(GR['joint-l-eye'])].mean(0)
    J = {'eye': EY.tolist(), 'neck': neck.tolist(), 'sh': SL.tolist(), 'el': EL.tolist(), 'hand': HL.tolist(), 'top': head_top, 'face': face_z, 'zc': zc, 'hw': float(P[P[:, 1] > hb + hh * .5, 0].max()), 'chest': float(P[np.abs(P[:, 1] - SL[1] + .1) < .04, 2].max()), 'back': float(P[np.abs(P[:, 1] - SL[1] + .1) < .05, 2].min())}
    b64 = lambda a: base64.b64encode(a.tobytes()).decode()
    print('BODY', name, len(P), len(T), {k: np.round(v, 3).tolist() for k, v in J.items()}, np.bincount(R))
    return {'n': len(P), 'j': J, 'p': b64(np.round(P * 10000).astype('<i2')), 'nm': b64(np.round(N * 127).astype('i1')), 'b': b64(o.astype('u1')), 'w': b64(np.round(b2 * 255).astype('u1')), 'ao': b64(np.round(np.array(ao) * 255).astype('u1')), 't': b64(T.astype('<u2')), 'r': b64(R.astype('u1'))}
bpy.ops.wm.read_factory_settings(use_empty=True)
u = lambda s, m, w: 'universal-%s-young-%smuscle-%sweight' % (s, m, w)
out = {'man': make('man', [(u('male', 'average', 'average'), 1), ('caucasian-male-young', 1)], 2600),
       'woman': make('woman', [(u('female', 'average', 'average'), 1), ('caucasian-female-young', 1)], 2600),
       'thin': make('thin', [(u('male', 'min', 'min'), .8), (u('male', 'average', 'min'), .2), ('caucasian-male-young', 1)], 2600),
       'big': make('big', [(u('male', 'max', 'max'), 1), ('caucasian-male-young', 1)], 2800)}
json.dump(out, open(OUT, 'w'))
