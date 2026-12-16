import sys, pathlib
from PIL import Image
src, dst = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]); dst.mkdir(parents=True, exist_ok=True)
for p in sorted(src.glob('*.jpg')):
    im = Image.open(p).convert('RGB')
    for w in (640, 1080, 1600):
        r = im.resize((w, int(w*1.25)), Image.LANCZOS)
        r.save(dst/f'{p.stem}-{w}.webp', quality=80, method=6)
        r.save(dst/f'{p.stem}-{w}.avif', quality=58, speed=5)
    print(p.stem, flush=True)
