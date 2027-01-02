"""Scanned furniture and street things (Poly Haven, CC0), thinned to phone size and packed on one picture.
   blender -b --factory-startup -P props.py -- <folder of 1k glTF models> <out.json>     (the picture is made by pack.py)
   One line per thing: name, model, part, turn, largest size in tiles [wide, tall, deep], triangles."""
import bpy, sys, json, base64, math
import numpy as np
SRC, OUT = sys.argv[sys.argv.index('--') + 1:][:2]
L = '''homebed vintage_day_bed * 90 .94,1.1,1.95 900
wardrobe painted_wooden_cabinet_02 * 0 .96,1.95,.75 420
shelf wooden_bookshelf_worn * 0 1.9,1.95,.7 1100
shelf2 steel_frame_shelves_03 * 0 1.9,1.9,.75 1300
table wooden_table_02 * 0 1.75,.8,.92 196
table2 WoodenTable_01 * 0 1.85,.75,.9 500
sofa sofa_02 * 0 1.92,.95,.92 1000
sofa2 Sofa_01 * 0 1.9,1,.92 1000
stove electric_stove * 0 .8,.95,.78 900
chest painted_wooden_cabinet * 0 1.15,1.2,.65 700
cabinet drawer_cabinet * 0 .96,1.6,.6 900
bin utility_box_01 * 0 .8,1.3,.7 600
lamp street_lamp_01 * 0 1.2,4.6,.8 1100
fire stone_fire_pit * 0 1,.4,1 900
crate wooden_crate_02 * 90 .95,.62,.6 700
army wooden_military_crate * 0 .98,.55,.62 800
planter planter_box_02 * 0 .96,.5,.8 700
tyre old_tyre * 0 .62,.7,.62 420
carton cardboard_box_01 * 0 .6,.45,.6 300
barrier concrete_road_barrier * 0 1.6,.9,.7 380
spade rusted_spade_01 * 0 .3,1.2,.3 260
can watering_can_metal_01 * 0 .5,.35,.5 420
jerry metal_jerrycan * 0 .45,.5,.45 420
toolbox metal_toolbox * 0 .45,.4,.45 420
trash trashbag * 0 .65,.65,.65 420
barrel Barrel_01 * 0 .7,.95,.7 420
trunk dead_tree_trunk * 0 2.6,.5,.6 500
snag dead_quiver_trunk * 0 .5,2.4,.5 500
stump tree_stump_01 * 0 1.1,.5,1.1 420
boulder boulder_01 * 0 1,.75,1.2 420
rock rock_07 * 0 .5,.3,.5 180
chair dining_chair_02 * 0 .5,.95,.55 700
tv television_02 * 0 .5,.5,.45 420
bucket wooden_bucket_01 * 0 .35,.45,.35 420
pot brass_pot_01 * 0 .34,.34,.34 380
sack compost_bag_02 * 0 .55,.4,.6 420
ladder wooden_ladder * 0 .9,1.6,.5 420
lantern wooden_lantern_01 * 0 .24,.5,.24 420
axe hatchet * 0 .2,.52,.2 260
machete machete * 0 .2,.76,.2 260
bat baseball_bat * 0 .1,.84,.1 220
pistol service_pistol service_pistol_pistol_a+service_pistol_slide_a 90 .3,.28,.3 420
covered covered_car * 90 2.95,1.15,1.5 2200
branch dry_branches_medium_01 * 0 1.1,.4,1.1 420
food russian_food_cans_01 * 0 .3,.16,.3 300
bottle plastic_bottle_gallon * 0 .2,.3,.2 300
potato sweet_potato * 0 .14,.14,.14 120
onion yellow_onion * 0 .14,.14,.14 120'''.split('\n')
b64 = lambda a: base64.b64encode(a.tobytes()).decode(); out = {}
for cell, line in enumerate(L):
    name, src, part, turn, size, tris = line.split(); size = [float(x) for x in size.split(',')]; tris = int(tris)
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath='%s/%s/%s.gltf' % (SRC, src, src))
    for o in list(bpy.data.objects):
        if o.type != 'MESH' or part != '*' and not any(o.name.startswith(q) for q in part.split('+')): 
            if o.type == 'MESH': bpy.data.objects.remove(o)
    M = [o for o in bpy.data.objects if o.type == 'MESH']
    for o in M:
        if o.data.users > 1: o.data = o.data.copy()
        w = o.matrix_world.copy(); o.parent = None; o.matrix_world = w
    bpy.context.view_layer.update(); bpy.ops.object.select_all(action='DESELECT')
    for o in M: o.select_set(True)
    bpy.context.view_layer.objects.active = M[0]
    if len(M) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    import bmesh
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0004); bm.to_mesh(o.data); bm.free()
    n = sum(len(p.vertices) - 2 for p in o.data.polygons); o.modifiers.new('t', 'TRIANGULATE')
    if n > tris: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / n
    me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); me.calc_normals_split(); uv = np.zeros(len(me.loops) * 2); me.uv_layers[0].data.foreach_get("uv", uv); uv = np.nan_to_num(uv.reshape(-1, 2))
    P = np.array([v.co for v in me.vertices]); P = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1); a = math.radians(float(turn)); c, s = math.cos(a), math.sin(a); R = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]); P = P @ R.T
    lo, hi = P.min(0), P.max(0); k = min(size[i] / (hi[i] - lo[i]) for i in range(3)); P = (P - [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]) * k
    f = [min(1.35, size[i] / ((hi[i] - lo[i]) * k)) if cell < 12 and name != 'stove' or name in ('crate', 'army', 'planter') else 1 for i in range(3)]; P = P * f; k = k * np.array(f)
    V, I, key = [], [], {}
    for p in me.polygons:
        q = [uv[i] for i in p.loop_indices]; fu, fv = math.floor(sum(x[0] for x in q) / 3), math.floor(sum(x[1] for x in q) / 3)
        for i, w in zip(p.loop_indices, q):
            l = me.loops[i]; nn = l.normal; nn = R @ np.array([nn[0], nn[2], -nn[1]]); u, v = min(1, max(0, w[0] - fu)), min(1, max(0, w[1] - fv)); t = (l.vertex_index, round(u * 400), round(v * 400), *[round(float(np.nan_to_num(q)) * 5) for q in nn])
            if t not in key: key[t] = len(V); V.append([*P[l.vertex_index], *nn, u, v])
            I.append(key[t])
    V = np.nan_to_num(np.array(V)); print('PROP', name, len(V), len(I) // 3, np.round((hi - lo) * k, 2).tolist())
    out[name] = {'c': cell, 'src': src, 'n': len(V), 's': np.round((hi - lo) * k, 3).tolist(), 'p': b64(np.round(V[:, :3] * 5000).astype('<i2')), 'nm': b64(np.round(V[:, 3:6] * 127).astype('i1')), 'uv': b64(np.round(V[:, 6:] * 65535).astype('<u2')), 't': b64(np.array(I).astype('<u2'))}
json.dump(out, open(OUT, 'w'))
