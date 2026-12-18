# Télécharge les assets CC0 de Poly Haven utilisés pour la scène
import json, os, sys, urllib.request
OUT = sys.argv[1]
UA = {"User-Agent": "blender-scene-builder"}
def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA)).read()
def save(url, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if not os.path.exists(path):
        open(path, "wb").write(get(url))
    return path
TEX = ["white_plaster_rough_02", "beige_wall_001", "smooth_concrete_floor", "wool_boucle", "rough_linen", "poly_wool_herringbone", "patterned_clay_plaster", "smoked_walnut_veneer", "oak_veneer_01"]
MAPS = {"Diffuse": "diff", "nor_gl": "nor", "Rough": "rough", "Displacement": "disp"}
for t in TEX:
    f = json.loads(get(f"https://api.polyhaven.com/files/{t}"))
    for k, short in MAPS.items():
        if k in f:
            res = "2k"
            fmt = "jpg" if "jpg" in f[k][res] else "png"
            save(f[k][res][fmt]["url"], os.path.join(OUT, "textures", t, f"{t}_{short}_2k.{fmt}"))
    print("tex", t)
for h in ["kloofendal_43d_clear"]:
    f = json.loads(get(f"https://api.polyhaven.com/files/{h}"))
    save(f["hdri"]["4k"]["exr"]["url"], os.path.join(OUT, "hdri", f"{h}_4k.exr"))
    print("hdri", h)
for m in ["dry_branches_medium_01", "ceramic_vase_03", "wooden_stool_02", "ceramic_vase_02", "ceramic_vase_04"]:
    f = json.loads(get(f"https://api.polyhaven.com/files/{m}"))
    g = f["gltf"]["2k"]["gltf"]
    base = os.path.join(OUT, "models", m)
    save(g["url"], os.path.join(base, os.path.basename(g["url"])))
    for rel, inc in g.get("include", {}).items():
        save(inc["url"], os.path.join(base, rel))
    print("model", m)

# tapis : ambientCG Carpet016 (CC0)
import io, zipfile
d = os.path.join(OUT, "textures", "Carpet016_acg")
if not os.path.exists(os.path.join(d, "Carpet016_2K-JPG_Color.jpg")):
    zipfile.ZipFile(io.BytesIO(get("https://ambientcg.com/get?file=Carpet016_2K-JPG.zip"))).extractall(d)
print("tex Carpet016")
