# Sac Fermoir : modèle procédural fidèle aux photos (inputs/photos/sac), couvercle articulé.
import bpy, bmesh, math, numpy as np
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
TEX='/tmp/bag/tex/'
A,B,C=0.155,0.088,0.026     # demi-longueur, demi-profondeur, creux de la face avant
H=0.195                      # hauteur du corps
T=0.0035                     # épaisseur du cuir
N=192

def outline(off=0.0, n=N):
    t=np.linspace(0,2*np.pi,n,endpoint=False)
    p=2.4
    x=A*np.sign(np.cos(t))*np.abs(np.cos(t))**(2/p)
    y=B*np.sign(np.sin(t))*np.abs(np.sin(t))**(2/p)
    front=(np.sin(t)<0)
    y=y+np.where(front, C*np.exp(-(x/(0.5*A))**2)*np.abs(np.sin(t))**0.5, 0)
    y=y-0.01  # recentre
    P=np.stack([x,y],1)
    if off:
        d=np.roll(P,-1,0)-np.roll(P,1,0); nrm=np.stack([d[:,1],-d[:,0]],1); nrm/=np.linalg.norm(nrm,axis=1,keepdims=True)
        P=P+nrm*off
    return P
def arclen(P):
    s=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(np.vstack([P,P[:1]]),axis=0),axis=1))])
    return s
def mat(name,col,rough=0.5,metal=0.0,normal=None,img=None,uvscale=1,tint=False):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if img and tint:
        # texture neutre x couleur : exportée en baseColorTexture + baseColorFactor (coloris teintable dans le site)
        t=nt.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(TEX+img)
        mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs['Factor'].default_value=1.0
        mx.inputs[7].default_value=(*col,1)
        nt.links.new(t.outputs['Color'],mx.inputs[6]); nt.links.new(mx.outputs[2],b.inputs['Base Color'])
    elif img:
        t=nt.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(TEX+img); nt.links.new(t.outputs['Color'],b.inputs['Base Color'])
    if normal:
        t=nt.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(TEX+normal); t.image.colorspace_settings.name='Non-Color'
        nm=nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value=1.0
        nt.links.new(t.outputs['Color'],nm.inputs['Color']); nt.links.new(nm.outputs['Normal'],b.inputs['Normal'])
    return m
def srgb(h): 
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(((v+0.055)/1.055)**2.4 if v>0.04045 else v/12.92 for v in c)
M={
 'cuir': mat('cuir',srgb('#b7aee0'),0.55,normal='cuir_n.png',img='cuir_albedo.png',tint=True),
 'tranche': mat('tranche',srgb('#3a3546'),0.38),
 'doublure': mat('doublure',(0.6,0.56,0.56),0.8,img='doublure.png',tint=True),  # assombrie : dans le sac, la doublure est à l'ombre (photos)
 'metal': mat('metal',srgb('#d8d6d2'),0.22,1.0),
 'laiton': mat('laiton',srgb('#b98a5e'),0.3,1.0),
}
def mesh(name,verts,faces,uvs,material,smooth=True,parent=None):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts],[],faces); me.update()
    uv=me.uv_layers.new(name='UVMap')
    for poly in me.polygons:
        for li in poly.loop_indices:
            uv.data[li].uv=uvs[me.loops[li].vertex_index]
    for p in me.polygons: p.use_smooth=smooth
    ob=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(ob); ob.data.materials.append(material)
    if parent: ob.parent=parent
    return ob
def ring_strip(rows, uvrows, closed=True):
    """rows: list of (n,3) arrays -> quads between successive rows"""
    n=len(rows[0]); V=[];UV=[];F=[]
    for r,(row,uvr) in enumerate(zip(rows,uvrows)):
        V+=list(row); UV+=list(uvr)
    for r in range(len(rows)-1):
        for i in range(n if closed else n-1):
            j=(i+1)%n; F.append((r*n+i,r*n+j,(r+1)*n+j,(r+1)*n+i))
    return V,UV,F
def cap(P,z,flip,uvs_scale,inset_rows=None):
    # éventail depuis le centre : triangles
    c=P.mean(0); V=[(c[0],c[1],z)]+[(p[0],p[1],z) for p in P]; n=len(P)
    F=[(0,i+1,(i+1)%n+1) if not flip else (0,(i+1)%n+1,i+1) for i in range(n)]
    UV=[(v[0]/uvs_scale,v[1]/uvs_scale) for v in V]
    return V,UV,F

TILE=0.12   # une tuile de grain = 12 cm (grain agrandi à la demande de Clément)
# ---------- corps : fond arrondi + paroi extérieure
R=0.0045
P0=outline(); s=arclen(P0); per=s[-1]
rows=[];uvr=[]
prof=[(R*(1-math.cos(a)), R*(1-math.sin(a))) for a in np.linspace(0,math.pi/2,9)]  # (inset, z) du bas vers le côté
prof=[(R,0.0)]+[(R-R*math.sin(a), R-R*math.cos(a)) for a in np.linspace(0,math.pi/2,10)][1:]
for k in np.linspace(R,H,14)[1:]: prof.append((-0.004*math.sin(math.pi*min(1,(k-R)/(H-R))*0.85)**1.2,k))
vacc=0
last=None
for inset,z in prof:
    P=outline(-inset); rows.append(np.c_[P,np.full(len(P),z)])
    if last is not None: vacc+=math.hypot(inset-last[0],z-last[1])
    last=(inset,z); uvr.append(np.c_[s[:-1]/TILE, np.full(len(P),vacc/TILE)])
V,UV,F=ring_strip(rows,uvr)
cv,cuv,cf=cap(outline(-R),0.0,True,TILE)
off=len(V); V+=cv; UV+=cuv; F+=[tuple(i+off for i in f) for f in cf]
# couture verticale au dos / devant : petites nervures ignorées (normal map suffit)
body=mesh('corps',V,[f[::-1] for f in F],UV,M['cuir'])
# ---------- tranche du haut (bord du corps)
Po=outline(); Pi=outline(-T)
V=[(p[0],p[1],H) for p in Po]+[(p[0],p[1],H) for p in Pi]; n=len(Po)
F=[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
UV=[(0,0)]*len(V)
mesh('tranche_corps',V,F,UV,M['tranche'],smooth=False)
# ---------- doublure (paroi intérieure + fond)
rows=[];uvr=[]; s2=arclen(Pi); LT=0.05
BAND=0.026
for z in np.linspace(H-BAND,0.008,10):
    rows.append(np.c_[Pi,np.full(n,z)]); uvr.append(np.c_[s2[:-1]/LT,np.full(n,(H-z)/LT)])
V,UV,F=ring_strip(rows,uvr)
cv,cuv,cf=cap(Pi,0.008,False,LT)
off=len(V); V+=cv; UV+=cuv; F+=[tuple(i+off for i in f) for f in cf]
mesh('doublure',V,[f[::-1] for f in F],UV,M['doublure'])
# bande de cuir à l'intérieur, en haut de la paroi (comme sur les photos sac ouvert)
rows=[np.c_[Pi,np.full(n,z)] for z in np.linspace(H,H-BAND-0.001,4)]
uvr=[np.c_[s2[:-1]/TILE,np.full(n,(H-z)/TILE)] for z in np.linspace(H,H-BAND-0.001,4)]
V,UV,F=ring_strip(rows,uvr)
mesh('bande_interieure',V,[f[::-1] for f in F],UV,M['cuir'])
# jonc du fond : petit bourrelet sombre sur l'arête du bas
Pw=outline(0.0006); rows=[];
for a in np.linspace(-math.pi/2,math.pi/2,7):
    Pa=outline(0.0006+0.0016*math.cos(a)); rows.append(np.c_[Pa,np.full(len(Pa),R*0.6+0.0018*math.sin(a))])
V,UV,F=ring_strip(rows,[np.zeros((len(Pw),2))]*len(rows))
mesh('jonc_fond',V,F,UV,M['tranche'])
# ---------- couvercle (pivot sur la charnière, au dos)
LH=0.0065
Pl=outline(0.0012)
hy=Pl[:,1].max()
hinge=bpy.data.objects.new('couvercle',None); bpy.context.collection.objects.link(hinge)
hinge.location=(0,hy,H)
def lidpart(name,verts,faces,uvs,m):
    ob=mesh(name,[(v[0],v[1]-hy,v[2]-H) for v in verts],faces,uvs,m,parent=hinge); return ob
z0=H+0.0006; z1=z0+LH; bev=0.0015
Ptop=outline(0.0012-bev)
cv,cuv,cf=cap(Ptop,z1,False,TILE); lidpart('couvercle_dessus',cv,cf,cuv,M['cuir'])
cv,cuv,cf=cap(Pl,z0,True,TILE); lidpart('couvercle_dessous',cv,cf,cuv,M['cuir'])
rows=[np.c_[Pl,np.full(len(Pl),z0)],np.c_[Pl,np.full(len(Pl),z1-bev)],np.c_[Ptop,np.full(len(Pl),z1)]]
V,UV,F=ring_strip(rows,[np.zeros((len(Pl),2))]*3)
lidpart('couvercle_tranche',V,F,UV,M['tranche'])
# ---------- pattes aimantées intérieures (sur la face avant, aux deux lobes)
def tab(cx,yfun,z_top,w=0.026,h=0.035,inward=-1,m=M['cuir'],name='patte',parent=None,dz=0):
    V=[];UV=[];F=[]
    pts=[]
    for a in np.linspace(math.pi,2*math.pi,12): pts.append((cx+w/2*math.cos(a), z_top-h+w/2+w/2*math.sin(a)))
    pts=[(cx+w/2,z_top)]+pts[::-1]+[(cx-w/2,z_top)]
    pts=pts[::-1]
    for th in (0,0.0025):
        for x,z in pts:
            y=yfun(x)+inward*th; V.append((x,y,z)); UV.append(((x-cx)/TILE,z/TILE))
    k=len(pts)
    F.append(tuple(range(k))[::-1 if inward<0 else 1]); F.append(tuple(range(k,2*k))[::1 if inward<0 else -1])
    for i in range(k-1): F.append((i,i+1,k+i+1,k+i))
    return mesh(name,V,F,UV,m,smooth=False,parent=parent)
from scipy.interpolate import interp1d
front=Pi[Pi[:,1]<Pi[:,1].mean()]; fy=interp1d(front[:,0],front[:,1],bounds_error=False,fill_value='extrapolate')
back=Pi[Pi[:,1]>Pi[:,1].mean()]; by=interp1d(back[:,0],back[:,1],bounds_error=False,fill_value='extrapolate')
tab(-0.085,lambda x: float(fy(x))+0.0003,H-0.004,inward=1,name='patte_g')
tab(0.085,lambda x: float(fy(x))+0.0003,H-0.004,inward=1,name='patte_d')
# ---------- pieds métal (5) et charnières
def cyl(name,x,y,z,r,h,m,seg=24,parent=None,rot=None):
    bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=r,radius2=r*0.92,depth=h)
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(ob); ob.data.materials.append(m); ob.location=(x,y,z)
    for p in me.polygons: p.use_smooth=True
    if parent: ob.parent=parent
    return ob
# pieds de maintien : 5 plots en laiton (2 par lobe, 1 au centre), ~12 mm de diamètre, 7 mm de haut
FOOT=0.007
for i,(x,y) in enumerate([(-0.108,0.03),(-0.108,-0.032),(0.0,0.03),(0.108,0.03),(0.108,-0.032)]):
    cyl(f'pied_{i}',x,y,-FOOT/2,0.006,FOOT,M['laiton'],seg=32)
    # tête légèrement bombée
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=8,radius=0.0056,location=(x,y,-FOOT))
    sp=bpy.context.active_object; sp.scale=(1,1,0.22); sp.name=f'pied_tete_{i}'; sp.data.materials.append(M['laiton'])
    for p in sp.data.polygons: p.use_smooth=True
def box(name,c,size,m,parent=None):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(ob); ob.data.materials.append(m)
    ob.location=c; ob.scale=size
    if parent: ob.parent=parent
    return ob
for i,x in enumerate((-0.07,0.07)):
    yb=float(by(x))+T
    box(f'charniere_{i}',(x,yb+0.0008,H-0.006),(0.022,0.0016,0.012),M['metal'])
    cyl(f'axe_{i}',x,yb+0.0012,H+0.0004,0.0018,0.022,M['metal']).rotation_euler=(0,math.pi/2,0)
# ---------- pattes de bandoulière (côtés) + bandoulière + boucle
SW=0.02; ST=0.003
def ribbon(name,path,w,t,m,uvlen=TILE):
    path=np.array(path); n=len(path); V=[];UV=[];F=[]
    d=np.gradient(path,axis=0); d/=np.linalg.norm(d,axis=1,keepdims=True)
    s=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(path,axis=0),axis=1))])
    for i in range(n):
        tg=d[i]; side=np.array([0,1.0,0]); nrm=np.cross(tg,side); nrm/=np.linalg.norm(nrm)
        for a,bq in ((-1,-1),(1,-1),(1,1),(-1,1)):
            V.append(path[i]+side*w/2*a+nrm*t/2*bq); UV.append((s[i]/uvlen,(a+1)/2*w/uvlen))
    for i in range(n-1):
        for k in range(4):
            a=i*4+k; b=i*4+(k+1)%4; F.append((a,b,b+4,a+4))
    F.append((3,2,1,0)); F.append(((n-1)*4,(n-1)*4+1,(n-1)*4+2,(n-1)*4+3))
    ob=mesh(name,V,F,UV,m)
    return ob
xe=Po[:,0].max(); xs=Po[:,0].min()
ye=float(Po[np.argmax(Po[:,0]),1]); ys=float(Po[np.argmin(Po[:,0]),1])
TOPZ=0.65
def strap_path(sign,x0,y0):
    pts=[]
    # patte cousue sur le côté, de 0.105 à H+0.03, puis la sangle monte en arche
    for z in np.linspace(0.10,H+0.02,10): pts.append((x0+sign*0.0035,y0,z))
    return pts
for sign,x0,y0,nm in ((1,xe,ye,'d'),(-1,xs,ys,'g')):
    tabp=[(x0+sign*0.002,y0,z) for z in np.linspace(0.095,H+0.025,8)]
    ribbon('patte_bandouliere_'+nm,tabp,0.024,0.003,M['cuir'])
# bandoulière : simulée dans le navigateur (strap.ts). On exporte seulement ses deux points d'attache,
# en haut des pattes cousues sur les côtés.
for nm,x,y in (('attache_g',xs-0.006,ys),('attache_d',xe+0.006,ye)):
    e=bpy.data.objects.new(nm,None); bpy.context.collection.objects.link(e); e.location=(x,y,H+0.022)
bpy.context.view_layer.update()
result={'objects':len(bpy.data.objects)}
print(result)

# ---------- regroupement par matière (moins de draw calls)
def join(objs,name):
    objs=[o for o in objs if o.type=='MESH']
    if not objs: return
    for o in objs: o.select_set(False)
    ctx={'active_object':objs[0],'selected_editable_objects':objs,'selected_objects':objs}
    with bpy.context.temp_override(**ctx): bpy.ops.object.join()
    objs[0].name=name; return objs[0]
lid=bpy.data.objects['couvercle']
# appliquer les parents non-couvercle (boucle) pour ne garder que la hiérarchie utile
bpy.context.view_layer.update()
for o in bpy.data.objects:
    if o.type=='MESH' and o.parent is None:
        o.data.transform(o.matrix_basis); o.matrix_basis.identity()
for o in lid.children:
    o.data.transform(o.matrix_basis); o.matrix_basis.identity()
for mname in ('cuir','tranche','doublure','metal','laiton'):
    join([o for o in bpy.data.objects if o.parent is None and o.type=='MESH' and o.data.materials[0].name==mname],'sac_'+mname)
    join([o for o in lid.children if o.data.materials[0].name==mname],'couvercle_'+mname)
