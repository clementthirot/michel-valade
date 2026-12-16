import numpy as np, sys
from PIL import Image, ImageFilter, ImageDraw
from scipy.ndimage import map_coordinates, gaussian_filter
seed = int(sys.argv[2]) if len(sys.argv)>2 else 7
rng = np.random.default_rng(seed)
W,H = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv)>4 else (2400,3000)
def noise(scale):
    sw, sh = max(3,int(W/scale)+3), max(3,int(H/scale)+3)
    a = rng.standard_normal((sh,sw)).astype(np.float32)
    yy = np.linspace(1, sh-2, H, dtype=np.float32)[:,None].repeat(W,1)
    xx = np.linspace(1, sw-2, W, dtype=np.float32)[None,:].repeat(H,0)
    return map_coordinates(a, [yy,xx], order=3, mode='reflect')
def fbm(oct, base, g=0.5):
    s=0; amp=1; tot=0
    for i in range(oct):
        s = s + amp*noise(base/(2**i)); tot+=amp; amp*=g
    return s/np.sqrt(tot)
yy,xx = np.mgrid[:H,:W].astype(np.float32)
# domain-warped blotches
wx = fbm(4,700)*90; wy = fbm(4,700)*90
f = fbm(6,1100,0.55)
blot = map_coordinates(f, [np.clip(yy+wy,0,H-1), np.clip(xx+wx,0,W-1)], order=1)
blot2 = np.tanh(fbm(5,260,0.6)*1.3)
sand = gaussian_filter(rng.standard_normal((H,W)).astype(np.float32),0.6)
sand2 = gaussian_filter(rng.standard_normal((H,W)).astype(np.float32),1.6)
v = blot*0.045 + blot2*0.018 + sand*0.022 + sand2*0.02
# laitance streaks: soft vertical runs
streak = gaussian_filter(rng.standard_normal((1,W)).astype(np.float32),(0,6)).repeat(H,0)*fbm(3,600)
v += streak*0.008
# pores: mostly tiny, few larger, shaded
P = Image.new('L',(W,H),0); R = Image.new('L',(W,H),0)
dp, dr = ImageDraw.Draw(P), ImageDraw.Draw(R)
dens = gaussian_filter(rng.random((H//50+1,W//50+1)),2)
n = int(W*H/1500)
for _ in range(n):
    x,y = rng.integers(0,W), rng.integers(0,H)
    if rng.random() > dens[y//50,x//50]*1.6: continue
    r = min(9, rng.pareto(2.6)*1.0+0.6)
    dp.ellipse([x-r,y-r*0.8,x+r,y+r*0.8], fill=int(min(255,90+r*28)))
    dr.ellipse([x-r,y-r*0.8+r*0.5,x+r,y+r*0.8+r*0.6], fill=60)
P = gaussian_filter(np.asarray(P,np.float32)/255,0.7); Rr = gaussian_filter(np.asarray(R,np.float32)/255,1.0)
v += Rr*0.05 - P*0.16
# formwork joint (béton banché) one faint line + tie holes
y0 = int(H*0.30)
band = np.exp(-((yy-y0)/2.0)**2); v -= band*0.018*(1+0.5*blot2)
v += np.exp(-((yy-y0-3)/2.0)**2)*0.012
# studio light: soft key top-left, falloff, vignette
gx = (xx/W-0.32); gy=(yy/H-0.22)
light = np.exp(-(gx**2*1.2+gy**2*0.8)/0.30)
vig = 1-0.30*(((xx/W-0.5)**2*0.9+(yy/H-0.5)**2)/0.5)
L = (0.72 + 0.15*light)*vig*(1+v)
tint = np.array([0.985,0.985,0.982],np.float32)
# subtle warm/cool tone variation
tv = fbm(3,900)[...,None]*np.array([0.010,0.0,-0.010],np.float32)
rgb = ((L[...,None]*(tint+tv))*255).clip(0,255).astype(np.uint8)
Image.fromarray(rgb).save(sys.argv[1], quality=94)
