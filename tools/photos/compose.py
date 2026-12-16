"""Compose a detoured product photo on a concrete studio backdrop.
usage: compose.py src.jpg mask.png bg.jpg out.jpg [--cut-top Y] [--fill 0.62] [--ground 0.82] [--hang] [--cutout out.png]"""
import sys, argparse, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, binary_erosion, shift as ndshift
ap=argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('mask'); ap.add_argument('bg'); ap.add_argument('out')
ap.add_argument('--cut-top',type=float,default=0)   # fraction of src height: erase above
ap.add_argument('--erase',type=str,default='')      # x0,y0,x1,y1 fractions; ; separated
ap.add_argument('--fill',type=float,default=0.62)
ap.add_argument('--fillw',type=float,default=0.78)
ap.add_argument('--ground',type=float,default=0.84)
ap.add_argument('--hang',action='store_true')
ap.add_argument('--cutout',default='')
ap.add_argument('--exp',type=float,default=1.0)
a=ap.parse_args()
src=np.asarray(Image.open(a.src).convert('RGB'),np.float32)/255
m=np.asarray(Image.open(a.mask).convert('L'),np.float32)/255
h,w=m.shape
if a.cut_top: m[:int(a.cut_top*h)]=0
for r in filter(None,a.erase.split(';')):
    x0,y0,x1,y1=[float(t) for t in r.split(',')]; m[int(y0*h):int(y1*h),int(x0*w):int(x1*w)]=0
# drop small islands left by erasing (fragments of hands, cut straps)
from scipy.ndimage import label
lab,nl=label(m>0.5)
if nl>1:
    sizes=np.bincount(lab.ravel()); sizes[0]=0; keep=sizes>=sizes.max()*0.01
    m=m*np.isin(lab,np.where(keep)[0]) if False else m*(keep[lab] | (lab==0))
# tighten halo: slight gamma on alpha
m=np.clip((m-0.04)/0.92,0,1)**1.15
# white balance from bright, low-sat background pixels
bgpx=src[m<0.02]; lum=bgpx.mean(1); sat=bgpx.max(1)-bgpx.min(1)
sel=bgpx[(lum>np.quantile(lum,0.85))&(sat<0.18)]
ref=sel.mean(0) if len(sel)>500 else np.ones(3)
gain=ref.mean()/ref; gain=np.clip(1+(gain-1)*0.35,0.95,1.05)   # partial correction
img=np.clip(src*gain*a.exp,0,1)
# edge decontamination: colors of semi-transparent pixels come from the solid interior
inner=(m>0.97).astype(np.float32)
num=gaussian_filter(img*inner[...,None],(4,4,0)); den=gaussian_filter(inner,4)[...,None]
est=np.where(den>1e-3,num/np.maximum(den,1e-3),img)
img=np.where((m<0.97)[...,None],est,img)
m=np.clip((m-0.12)/0.85,0,1)
# gentle S-curve + clarity
def scurve(x,k=0.10): return np.clip(x+k*np.sin((x-0.5)*np.pi)*(-1)*-1*0.5,0,1)
img=np.clip(img+(img-gaussian_filter(img,(18,18,0)))*0.07,0,1)
img=scurve(img)
l=img.mean(2,keepdims=True); img=np.clip(l+(img-l)*0.9,0,1)
ys,xs=np.where(m>0.3); y0,y1,x0,x1=ys.min(),ys.max(),xs.min(),xs.max()
crop=img[y0:y1+1,x0:x1+1]; cm=m[y0:y1+1,x0:x1+1]
if a.cutout:
    Image.fromarray((np.dstack([crop,cm])*255).astype(np.uint8),'RGBA').save(a.cutout)
bg=np.asarray(Image.open(a.bg).convert('RGB'),np.float32)/255
H,W=bg.shape[:2]
ch,cw=crop.shape[:2]
s=min(a.fill*H/ch, a.fillw*W/cw)
nw,nh=int(cw*s),int(ch*s)
cr=np.asarray(Image.fromarray((crop*255).astype(np.uint8)).resize((nw,nh),Image.LANCZOS),np.float32)/255
cmm=np.asarray(Image.fromarray((cm*255).astype(np.uint8)).resize((nw,nh),Image.LANCZOS),np.float32)/255
ox=(W-nw)//2
oy= -1 if a.hang else int(a.ground*H)-nh
if a.hang: oy=int(a.ground*H)-nh
M=np.zeros((H,W),np.float32); O=np.zeros((H,W,3),np.float32)
ty0=max(0,oy); sy0=ty0-oy; ty1=min(H,oy+nh)
M[ty0:ty1,ox:ox+nw]=cmm[sy0:sy0+ty1-ty0]; O[ty0:ty1,ox:ox+nw]=cr[sy0:sy0+ty1-ty0]
# shadows: key light from upper-left -> shadow falls down-right on the floor plane
def sh(off,blur,op):
    t=ndshift(M,(off[1],off[0]),order=1,mode='constant')
    return gaussian_filter(t,blur)*op
D=sh((W*0.004,H*0.003),4,0.55)+sh((W*0.018,H*0.012),28,0.32)+sh((W*0.05,H*0.03),90,0.18)
# grounding: ambient occlusion band under the base
base=np.zeros((H,W),np.float32)
cols=np.where(M.max(0)>0.5)[0]
if len(cols) and not a.hang:
    by=int(a.ground*H)
    # contact shadow hugging the lower contour of the object
    low=np.clip(ndshift(M,(H*0.004,0),order=1)-M*0.0,0,1)
    D+=gaussian_filter(low,(6,10))*0.45+gaussian_filter(ndshift(M,(H*0.012,W*0.004),order=1),(22,30))*0.25
D=np.clip(D,0,0.85)
out=bg*(1-D[...,None])
# light the object like the backdrop: soft key gradient top-left
yy,xx=np.mgrid[:H,:W].astype(np.float32)
key=0.94+0.12*np.exp(-(((xx/W-0.3)**2)*1.2+((yy/H-0.2)**2)*0.8)/0.3)
O=np.clip(O*key[...,None],0,1)
out=out*(1-M[...,None])+O*M[...,None]
# unify with fine grain
out+=np.random.default_rng(1).standard_normal((H,W,1)).astype(np.float32)*0.008
Image.fromarray((np.clip(out,0,1)*255).astype(np.uint8)).save(a.out,quality=93)
