"""Render scanned plants to flat pictures: cd <work folder> && blender -b --factory-startup -P plants.py -- \
   b0:searsia_lucida:searsia_lucida_a:0:512 g2:fern_02:fern_02_b:0:256 g4:nettle_plant:nettle_plant_tall_a:0:256 g5:nettle_plant:nettle_plant_medium_a:0:256"""
import bpy,sys,math,numpy as np,os
from mathutils import Vector,Matrix
A=sys.argv[sys.argv.index('--')+1:]
YAW,P=.6,.86; D=Vector((math.sin(YAW)*math.cos(P),-math.cos(YAW)*math.cos(P),math.sin(P)))
def job(spec):
    out,n,objs,rot,size,opt=(spec.split(':')+['']*6)[:6]; size=int(size); rot=float(rot or 0)
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath='dl/%s/%s.gltf'%(n,n)); sc=bpy.context.scene
    keep=objs.split('+'); M=[o for o in bpy.data.objects if o.type=='MESH']
    for o in M:
        if not any(o.name.startswith(k) for k in keep): bpy.data.objects.remove(o)
    M=[o for o in bpy.data.objects if o.type=='MESH']
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        b=next((x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED'),None)
        if not b: continue
        nl=[x for x in ('leaves','twig','') ]
        f=[x for x in os.listdir('dl/'+n) if x.endswith('.png') and 'lpha' in x]; pick=None
        for x in f:
            t=x.lower()
            if len(f)==1 or ('leaves' in m.name and 'lea' in t) or ('twig' in m.name and 'twig' in t): pick=x
        link=b.inputs['Alpha'].links
        if pick and not (('trunk' in m.name) or ('branches' in m.name)) :
            i=m.node_tree.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(os.path.abspath('dl/%s/%s'%(n,pick))); i.image.colorspace_settings.name='Non-Color'; m.node_tree.links.new(i.outputs['Color'],b.inputs['Alpha'])
        if 'bare' in opt and ('leaves' in m.name or 'twigs' in m.name):
            m.node_tree.links.clear(); b.inputs['Alpha'].default_value=0
    c=sum((o.matrix_world.translation for o in M),Vector())/len(M); c.z=0
    if 'tuft' in opt:
        import random; random.seed(4); src=M[:]
        for o in src: o.location-=Vector((o.location.x,o.location.y,0))
        for k in range(int(opt[4:])):
            o=random.choice(src).copy(); bpy.context.collection.objects.link(o); a=random.random()*6.28; r=.32*math.sqrt(random.random()); o.location=(math.cos(a)*r,math.sin(a)*r,0); o.rotation_mode='XYZ'; o.rotation_euler=(0,0,random.random()*6.28); o.scale=(1.1,1.1,1.5+random.random()*.9)
        for o in src: bpy.data.objects.remove(o)
        c=Vector()
    else:
        e=bpy.data.objects.new('e',None); bpy.context.collection.objects.link(e); e.location=c
        bpy.context.view_layer.update()
        for o in M: w=o.matrix_world.copy(); o.parent=e; o.matrix_parent_inverse=Matrix(); o.matrix_world=w
        e.location=(0,0,0); e.rotation_euler=(0,0,rot)
    bpy.context.view_layer.update(); M=[o for o in bpy.data.objects if o.type=='MESH']
    R=Vector((math.cos(YAW),math.sin(YAW),0)); U=D.cross(R); q=[]
    for o in M:
        n_=len(o.data.vertices); a=np.empty(n_*3,'f'); o.data.vertices.foreach_get('co',a); a=a.reshape(-1,3)[::max(1,n_//40000)]; mw=np.array(o.matrix_world); q.append(a@mw[:3,:3].T+mw[:3,3])
    q=np.concatenate(q); x=q@np.array(R); y=q@np.array(U); hgt=q[:,2].max(); cx=(x.min()+x.max())/2; cy=(y.min()+y.max())/2; span=max(np.ptp(x),np.ptp(y))*1.03
    cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=span; cam.clip_end=300; co=bpy.data.objects.new('c',cam); bpy.context.collection.objects.link(co); sc.camera=co
    co.matrix_world=Matrix((R,U,D)).transposed().to_4x4(); co.location=R*cx+U*cy+D*80
    sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=24; sc.cycles.max_bounces=1; sc.cycles.transparent_max_bounces=24; sc.cycles.use_denoising=False; sc.render.film_transparent=True; sc.render.resolution_x=sc.render.resolution_y=size; sc.render.threads_mode='FIXED'; sc.render.threads=2
    w=bpy.data.worlds.new('w'); sc.world=w; v=bpy.context.view_layer; v.use_pass_diffuse_color=True; v.use_pass_normal=True; v.use_pass_ambient_occlusion=True
    s=sc.render.image_settings; s.file_format='OPEN_EXR_MULTILAYER'; s.color_depth='32'; sc.render.use_compositing=True; sc.use_nodes=True; t=sc.node_tree; t.nodes.clear(); rl=t.nodes.new('CompositorNodeRLayers'); 
    for k,nm in (('DiffCol','d'),('Normal','n'),('AO','o'),('Alpha','a')):
        fo=t.nodes.new('CompositorNodeOutputFile'); fo.base_path=os.path.abspath('imp'); fo.format.file_format='OPEN_EXR'; fo.format.color_depth='32'; fo.file_slots[0].path=out+'_'+nm+'_'; t.links.new(rl.outputs[k],fo.inputs[0])
    cpo=t.nodes.new('CompositorNodeComposite'); t.links.new(rl.outputs[0],cpo.inputs[0]); sc.render.filepath=os.path.abspath('imp/tmp_'+out); bpy.ops.render.render(write_still=False)
    def ld(nm):
        i=bpy.data.images.load(os.path.abspath('imp/%s_%s_0001.exr'%(out,nm))); i.colorspace_settings.name='Non-Color'; a=np.empty(size*size*4,'f'); i.pixels.foreach_get(a); return a.reshape(size,size,4)[::-1]
    d,nn,ao,al=ld('d'),ld('n'),ld('o'),ld('a')[:,:,0]; B=np.array([list(R),list(U),list(D)]); N=nn[:,:,:3]@B.T
    np.savez_compressed('imp/%s.npz'%out,d=d[:,:,:3].astype('f2'),n=N.astype('f2'),o=ao[:,:,0].astype('f2'),a=al.astype('f2'),m=np.array([span,cx,cy,hgt]))
    for nm in 'dnoa': os.remove('imp/%s_%s_0001.exr'%(out,nm))
    print('DONE',out,round(span,2),round(hgt,2))
for a in A: job(a)
