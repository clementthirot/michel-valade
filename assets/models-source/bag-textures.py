import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage
# --- grain cuir : heightmap tuilable depuis la photo macro
im=Image.open('/tmp/in/texture/IMG_4851.jpg').convert('L')
w,h=im.size; S=1800
c=np.asarray(im.crop((w//2-S//2,h//2-S//2,w//2+S//2,h//2+S//2)).resize((1024,1024),Image.LANCZOS),dtype=np.float32)/255
hp=c-ndimage.gaussian_filter(c,40)            # retire l'éclairage
hp=(hp-hp.mean())/hp.std()
# tuilage : fondu avec la version décalée d'une demi-tuile
N=1024; sh=np.roll(np.roll(hp,N//2,0),N//2,1)
y,x=np.mgrid[0:N,0:N]/N
m=np.minimum(np.minimum(x,1-x),np.minimum(y,1-y)); m=np.clip(m/0.18,0,1)
H=hp*m+sh*(1-m); H=ndimage.gaussian_filter(H,0.8)
H=(H-H.mean())/H.std()
gx=ndimage.sobel(H,1,mode='wrap'); gy=ndimage.sobel(H,0,mode='wrap')
k=0.09; n=np.dstack([-gx*k,gy*k,np.ones_like(H)]); n/=np.linalg.norm(n,axis=2,keepdims=True)
Image.fromarray(((n*0.5+0.5)*255).astype(np.uint8)).save('/tmp/bag/tex/cuir_n.png')
# albedo neutre (le coloris vient du facteur de couleur, teintable) : creux du grain un peu plus sombres, nuances de la photo
alb=np.clip(0.93+H*0.035,0,1)
Image.fromarray((np.dstack([alb]*3)*255).astype(np.uint8)).save('/tmp/bag/tex/cuir_albedo.png')
r=np.clip(0.55+H*0.05,0,1)   # rugosité un peu plus forte dans les creux
Image.fromarray((np.dstack([np.full_like(r,1),r,np.zeros_like(r)])*255).astype(np.uint8)).save('/tmp/bag/tex/cuir_orm.png')
# --- doublure : motif éventail art déco redessiné, tuilable
T=1024; s=4  # supersampling
img=Image.new('RGB',(T*s,T*s),(232,220,205)); d=ImageDraw.Draw(img)
cols=4; cw=T*s//cols; rh=int(cw*0.62)
wine=(118,22,52); plum=(72,18,48); gold=(196,160,88); line=(150,30,60)
import math
rows=int(round(T*s/rh)); rh=T*s//rows
for r in range(-1,rows+2):
  for cidx in range(-1,cols+2):
    cx=cidx*cw+(cw//2 if r%2 else 0); cy=r*rh
    # arche (écaille)
    d.arc([cx-cw//2,cy,cx+cw//2,cy+rh*2.0],180,360,fill=line,width=int(cw*0.022))
    O=(cx,cy+rh*1.02)
    for i in range(9):
      a=math.radians(-165+i*18.75)
      L=rh*(0.78 if i%2==0 else 0.64)
      col=wine if i%2 else plum
      pw=cw*0.045
      poly=[]
      for t in np.linspace(0.18,1,16):
        rr=pw*max(0.0,math.sin(math.pi*(t-0.18)/0.82))**0.7
        bx=O[0]+math.cos(a)*L*t; by=O[1]+math.sin(a)*L*t
        poly.append((bx+math.cos(a+math.pi/2)*rr, by+math.sin(a+math.pi/2)*rr))
      for t in np.linspace(1,0.18,16):
        rr=pw*max(0.0,math.sin(math.pi*(t-0.18)/0.82))**0.7
        bx=O[0]+math.cos(a)*L*t; by=O[1]+math.sin(a)*L*t
        poly.append((bx-math.cos(a+math.pi/2)*rr, by-math.sin(a+math.pi/2)*rr))
      d.polygon(poly,fill=col)
    d.polygon([(cx-cw*0.06,cy+rh*0.86),(cx+cw*0.06,cy+rh*0.86),(cx,cy+rh*1.04)],fill=gold)
img=img.resize((T,T),Image.LANCZOS)
# tuilage vertical exact : on recadre sur un nombre entier de rangées
img.save('/tmp/bag/tex/doublure.png')
