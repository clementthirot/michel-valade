import sys, pathlib
from PIL import Image, ImageOps
import pillow_heif; pillow_heif.register_heif_opener()
src, dst = map(pathlib.Path, sys.argv[1:3])
for p in sorted(src.glob('*.HEIC')):
    im = ImageOps.exif_transpose(Image.open(p)).convert('RGB')
    o = dst/(p.stem+'.jpg')
    if not o.exists(): im.save(o, quality=92)
    print(p.name, im.size)
