# Chaise Aplomb : modèle procédural d'après les photos (inputs/photos/chaise).
import bpy, bmesh, math, numpy as np
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
TEX='/tmp/bag/tex/'
W=0.42; D=0.42; SEAT=0.455; TOP=0.82; LOW=0.10; BACK0=0.60; R=0.0065
BOW=0.035   # cintrage du dossier (vers l'arrière)
def srgb(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(((v+0.055)/1.055)**2.4 if v>0.04045 else v/12.92 for v in c)
def mat(name,col,rough,metal=0.0,normal=None,nstr=1.0):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if normal:
        t=nt.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(TEX+normal); t.image.colorspace_settings.name='Non-Color'
        nm=nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value=nstr
        nt.links.new(t.outputs['Color'],nm.inputs['Color']); nt.links.new(nm.outputs['Normal'],b.inputs['Normal'])
    return m
M={'metal':mat('metal',srgb('#e9e9ea'),0.07,1.0),
   'cuir':mat('cuir',srgb('#3a2420'),0.42,normal='cuir_n.png',nstr=0.15),
   'patin':mat('patin',srgb('#141414'),0.6)}
def mesh(name,V,F,UV,m,smooth=True):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in V],[],F); me.update()
    uv=me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        p.use_smooth=smooth
        for li in p.loop_indices: uv.data[li].uv=UV[me.loops[li].vertex_index]
    ob=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(ob); ob.data.materials.append(m); return ob
# ---------- tubes
def tube(name,pts,r=R,seg=20,closed=False):
    pts=[np.array(p,float) for p in pts]; n=len(pts)
    V=[];F=[];UV=[]
    # repère de Bishop simple
    T=[]
    for i in range(n):
        a=pts[min(i+1,n-1)]-pts[max(i-1,0)] if not closed else pts[(i+1)%n]-pts[i-1]
        T.append(a/np.linalg.norm(a))
    ref=np.array([0,0,1.0]) if abs(T[0][2])<0.9 else np.array([1.0,0,0])
    N=np.cross(T[0],ref); N/=np.linalg.norm(N)
    s=0
    for i in range(n):
        if i>0:
            N=N-T[i]*np.dot(N,T[i]); N/=np.linalg.norm(N); s+=np.linalg.norm(pts[i]-pts[i-1])
        Bv=np.cross(T[i],N)
        for k in range(seg):
            a=2*math.pi*k/seg; V.append(pts[i]+r*(math.cos(a)*N+math.sin(a)*Bv)); UV.append((k/seg,s/0.1))
    m=n if closed else n-1
    for i in range(m):
        j=(i+1)%n
        for k in range(seg):
            F.append((i*seg+k,i*seg+(k+1)%seg,j*seg+(k+1)%seg,j*seg+k))
    if not closed:
        F.append(tuple(range(seg))[::-1]); F.append(tuple((n-1)*seg+k for k in range(seg)))
    return mesh(name,V,F,UV,M['metal'])
def rounded(poly,rad=0.018,steps=6):
    """polyligne aux angles cintrés (tube plié)"""
    P=[np.array(p,float) for p in poly]; out=[P[0]]
    for i in range(1,len(P)-1):
        a=P[i]-P[i-1]; b=P[i+1]-P[i]; la=np.linalg.norm(a); lb=np.linalg.norm(b); a/=la; b/=lb
        r=min(rad,la/2,lb/2); p0=P[i]-a*r; p1=P[i]+b*r
        for t in np.linspace(0,1,steps): out.append((1-t)**2*p0+2*(1-t)*t*P[i]+t*t*p1)
    out.append(P[-1]); return out
def lin(a,b,n=2): return [np.array(a)+(np.array(b)-np.array(a))*t for t in np.linspace(0,1,n)]
x0,x1=-W/2,W/2; yf,yb=-D/2,D/2
def arcpts(z,n=24):
    return [(x,yb+BOW*(1-(x/(W/2))**2),z) for x in np.linspace(x0,x1,n)]
# montants arrière + dossier : un tube plié en U inversé (montant, traverse cintrée, montant)
back=[(x0,yb,0.012)]+[(x0,yb,TOP-0.02)]+arcpts(TOP)[1:-1]+[(x1,yb,TOP-0.02),(x1,yb,0.012)]
tube('cadre_dos',rounded(back,0.02))
# traverse basse du dossier
tube('traverse_dos',arcpts(BACK0))
# pieds avant + ceinture d'assise : U (pied, traverse avant, pied)
tube('cadre_avant',rounded([(x0,yf,0.012),(x0,yf,SEAT),(x1,yf,SEAT),(x1,yf,0.012)],0.018))
for nm,a,b in (('ceinture_g',(x0,yf,SEAT),(x0,yb,SEAT)),('ceinture_d',(x1,yf,SEAT),(x1,yb,SEAT)),('ceinture_ar',(x0,yb,SEAT),(x1,yb,SEAT))):
    tube(nm,lin(a,b))
# entretoises basses (cadre complet)
tube('entretoise',[(x0,yf,LOW),(x1,yf,LOW),(x1,yb,LOW),(x0,yb,LOW)],closed=True)
# soudures : petites perles aux jonctions en T
def bead(p):
    bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=16,v_segments=10,radius=R*1.25); me=bpy.data.meshes.new('soudure'); bm.to_mesh(me); bm.free()
    for f in me.polygons: f.use_smooth=True
    o=bpy.data.objects.new('soudure',me); bpy.context.collection.objects.link(o); o.data.materials.append(M['metal']); o.location=p
for p in [(x0,yb,SEAT),(x1,yb,SEAT),(x0,yf,LOW),(x1,yf,LOW),(x0,yb,LOW),(x1,yb,LOW),(x0,yb,BACK0),(x1,yb,BACK0)]: bead(p)
# patins
for x in (x0,x1):
    for y in (yf,yb):
        bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=16,radius1=R*1.05,radius2=R*1.05,depth=0.012); me=bpy.data.meshes.new('patin'); bm.to_mesh(me); bm.free()
        o=bpy.data.objects.new('patin',me); bpy.context.collection.objects.link(o); o.data.materials.append(M['patin']); o.location=(x,y,0.006)
# ---------- sangles
SW=0.046; ST=0.0032; A=0.0026
def ribbon(name,P,U,w=SW,t=ST):
    P=np.array(P); U=np.array(U); n=len(P); V=[];UV=[];F=[]
    Tg=np.gradient(P,axis=0); Tg/=np.linalg.norm(Tg,axis=1,keepdims=True)
    s=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))])
    for i in range(n):
        up=U[i]-Tg[i]*np.dot(U[i],Tg[i]); up/=np.linalg.norm(up); side=np.cross(Tg[i],up)
        for a,b in ((-1,1),(1,1),(1,-1),(-1,-1)):
            V.append(P[i]+side*w/2*a+up*t/2*b); UV.append((s[i]/0.12,(a+1)/2*w/0.12+(0 if b>0 else 0.5)))
    for i in range(n-1):
        for k in range(4):
            a=i*4+k; b=i*4+(k+1)%4; F.append((a,b,b+4,a+4))
    F.append((3,2,1,0)); F.append(((n-1)*4,(n-1)*4+1,(n-1)*4+2,(n-1)*4+3))
    return mesh(name,V,F,UV,M['cuir'])
def wrap_end(p_edge,outward,up,length_under=0.035,rad=R+ST):
    """points qui enroulent la sangle autour du tube puis repassent dessous"""
    c=np.array(p_edge); o=np.array(outward); u=np.array(up); pts=[];ups=[]
    for a in np.linspace(math.pi/2,-math.pi/2,9):
        pts.append(c+rad*(math.sin(a)*u+math.cos(a)*o)); ups.append(math.sin(a)*u+math.cos(a)*o)
    pts.append(c-rad*u-o*length_under); ups.append(-u)
    return pts,ups
# assise : 8 sangles avant-arrière, 8 gauche-droite, tressées
n=8; pitch=(W-2*R-0.004)/n
cs=[(i-(n-1)/2)*pitch for i in range(n)]
zt=SEAT+R+ST/2
def seat_strap(axis,idx):
    c=cs[idx]; L=np.linspace(-W/2+R+0.002,W/2-R-0.002,60)
    P=[];U=[]
    for v in L:
        ph=math.pi*(v/pitch+0.5)+math.pi*idx+(math.pi if axis=='y' else 0)
        z=zt-0.004+A*math.cos(ph)
        P.append((v,c,z) if axis=='x' else (c,v,z)); U.append((0,0,1))
    e=np.array([1,0,0]) if axis=='x' else np.array([0,1,0])
    p0=np.array([0,0,SEAT]); 
    a,ua=wrap_end(p0+e*(W/2)+(np.array([0,c,0]) if axis=='x' else np.array([c,0,0])),e,[0,0,1])
    b,ub=wrap_end(p0-e*(W/2)+(np.array([0,c,0]) if axis=='x' else np.array([c,0,0])),-e,[0,0,1])
    P=b[::-1]+P+a; U=ub[::-1]+U+ua
    ribbon(f'sangle_{axis}{idx}',P,U,w=pitch*0.92)
for i in range(n): seat_strap('x',i); seat_strap('y',i)
# dossier : sangles verticales enroulées sur les deux traverses + horizontales tressées
def bow(x): return yb+BOW*(1-(x/(W/2))**2)
def dbow(x): return -2*BOW*x/(W/2)**2
nv=8; pv=(W-2*R-0.004)/nv; xs=[(i-(nv-1)/2)*pv for i in range(nv)]
nh=3; ph_=(TOP-BACK0-2*R)/nh; zs=[BACK0+R+ph_*(j+0.5) for j in range(nh)]
def nrm_at(x):  # normale du dossier, vers l'avant (vers l'assise)
    t=np.array([1,dbow(x),0]); t/=np.linalg.norm(t); return np.cross(np.array([0,0,1.0]),t)*-1
for i,x in enumerate(xs):
    nv_=nrm_at(x); P=[];U=[]
    for z in np.linspace(BACK0,TOP,40):
        k=(z-BACK0-R)/ph_
        off=A*math.cos(math.pi*k+math.pi*i)
        P.append(np.array([x,bow(x),z])+nv_*(R+ST/2+off*0.8)); U.append(nv_)
    a,ua=wrap_end((x,bow(x),TOP),[0,0,1],nv_,0.03)
    b,ub=wrap_end((x,bow(x),BACK0),[0,0,-1],nv_,0.03)
    ribbon(f'dos_v{i}',b[::-1]+P+a,ub[::-1]+U+ua,w=pv*0.9)
for j,z in enumerate(zs):
    P=[];U=[]
    for x in np.linspace(x0+R,x1-R,60):
        nv_=nrm_at(x); k=(x/pv+0.5)
        off=A*math.cos(math.pi*k+math.pi*j+math.pi)
        P.append(np.array([x,bow(x),z])+nv_*(R+ST/2+off*0.8)); U.append(nv_)
    ribbon(f'dos_h{j}',P,U,w=ph_*0.86)
# ---------- regroupement par matière
def join(objs,name):
    objs=[o for o in objs if o.type=='MESH']
    with bpy.context.temp_override(active_object=objs[0],selected_editable_objects=objs,selected_objects=objs): bpy.ops.object.join()
    objs[0].name=name; return objs[0]
bpy.context.view_layer.update()
for o in bpy.data.objects:
    if o.type=='MESH': o.data.transform(o.matrix_basis); o.matrix_basis.identity()
for mn in ('metal','cuir','patin'):
    join([o for o in bpy.data.objects if o.type=='MESH' and o.data.materials[0].name==mn],'chaise_'+mn)
