import sys, pathlib, time
from PIL import Image
from rembg import remove, new_session
s = new_session(sys.argv[1])
out = pathlib.Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
for f in sys.argv[3:]:
    t=time.time(); p=pathlib.Path(f)
    im = Image.open(p).convert('RGB')
    m = remove(im, session=s, only_mask=True)
    m.save(out/(p.stem+'_mask.png')); print(p.name, round(time.time()-t,1), flush=True)
