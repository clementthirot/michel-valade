# Sépare l'acier et le cuir d'un GLB Tripo (un seul matériau à texture cuite) par la couleur de la texture.
import bpy, bmesh, numpy as np, sys, json
from mathutils import Vector
a=json.loads(sys.argv[-1])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a['in'])
ob=[o for o in bpy.data.objects if o.type=='MESH'][0]
src=ob.data.materials[0]
img=[n.image for n in src.node_tree.nodes if n.type=='TEX_IMAGE' and n.image and 'base' in (n.image.name.lower()+n.label.lower()+ ''.join(l.to_socket.name for l in n.outputs[0].links).lower()) or (n.type=='TEX_IMAGE' and any(l.to_socket.name=='Base Color' for l in n.outputs[0].links))][0]
W,H=img.size; px=np.array(img.pixels[:],dtype=np.float32).reshape(H,W,4)[...,:3]
bm=bmesh.new(); bm.from_mesh(ob.data); bm.faces.ensure_lookup_table(); uvl=bm.loops.layers.uv.active
def samp(uv):
    x=int((uv[0]%1)*(W-1)); y=int((uv[1]%1)*(H-1)); return px[y,x]
score=np.zeros(len(bm.faces))
for f in bm.faces:
    uvs=[l[uvl].uv for l in f.loops]; c=sum((Vector(u) for u in uvs),Vector((0,0)))/len(uvs)
    cols=np.array([samp(c)]+[samp(u*0.6+c*0.4) for u in uvs])
    mx=cols.max(1); mn=cols.min(1); sat=(mx-mn)/np.maximum(mx,1e-3); lum=cols@np.array([0.2126,0.7152,0.0722])
    m=((sat<a.get('sat',0.22))&(lum>a.get('lum',0.18))).mean()
    score[f.index]=m
# lissage par vote des voisins
for it in range(a.get('iters',3)):
    s2=score.copy()
    for f in bm.faces:
        nb=[g.index for e in f.edges for g in e.link_faces if g is not f]
        if nb: s2[f.index]=0.5*score[f.index]+0.5*score[nb].mean()
    score=s2
metal=score>0.5
print('metal faces',metal.sum(),'/',len(metal))
mm=bpy.data.materials.new('metal'); mm.use_nodes=True; b=mm.node_tree.nodes['Principled BSDF']
b.inputs['Base Color'].default_value=(0.80,0.80,0.81,1); b.inputs['Metallic'].default_value=1; b.inputs['Roughness'].default_value=a.get('rough',0.12)
src.name='cuir'
bs=src.node_tree.nodes.get('Principled BSDF')
if bs:
    for l in list(bs.inputs['Metallic'].links): src.node_tree.links.remove(l)
    bs.inputs['Metallic'].default_value=0.0
    if not bs.inputs['Roughness'].links: bs.inputs['Roughness'].default_value=0.42
ob.data.materials.append(mm)
for f in bm.faces: f.material_index=1 if metal[f.index] else 0
bm.to_mesh(ob.data); bm.free()
ob.rotation_euler[2]+=np.radians(a.get('rz',0))
ob.name='chaise'
bpy.ops.export_scene.gltf(filepath=a['out'],export_format='GLB',export_yup=True)
