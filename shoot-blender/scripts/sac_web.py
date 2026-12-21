# Modèle 3D du sac pour le site : même construction que les photos (sac.py), maillage léger, Draco + WebP.
# blender -b --python shoot-blender/scripts/sac_web.py        -> public/models/bag.glb
# Noms lus par src/scripts/scene3d/ (models.ts, bag.ts) : matières cuir, fil, tranche, doublure, metal ;
# UV 2 et 3 du cuir : distances aux coutures (sac.py, `couture`), lues par src/scripts/stitching.ts ;
# nœuds couvercle (pivot sur la charnière), attache_g et attache_d (départ de la bandoulière simulée).
import bpy, os, sys
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
import sac

bpy.ops.wm.read_factory_settings(use_empty=True)
sac.TILE_U, sac.TILE_V = 0.12, 0.12          # grain agrandi, comme demandé par Clément pour la fiche
sac.prepare(web=True)
coll = bpy.context.scene.collection
sac.build(Matrix.Identity(4), coll)

# matières exportables : celles du modèle d'origine (texture neutre x couleur), plus le fil et le métal doré
keep = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, "assets", "models-source", "bag-ancien.glb"))
site = {}
for m in bpy.data.materials:
    if not m.name.startswith("Sac_"): site.setdefault(m.name.split(".")[0], m)
for o in [o for o in bpy.data.objects if o not in keep]: bpy.data.objects.remove(o)


def plain(name, col, rough, metal=0.0):
    m = bpy.data.materials.new(name); b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*col, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    return m


site["metal"].name = "ancien_metal"
mats = {"cuir": site["cuir"], "doublure": site["doublure"], "tranche": site["tranche"],
        "fil": plain("fil", (0.022, 0.022, 0.055), 0.6), "metal": plain("metal", (0.80, 0.70, 0.54), 0.2, 1.0)}

piv = Vector((0, sac.HINGE_Y + 0.0012, sac.H + 0.0022))
lid = bpy.data.objects.new("couvercle", None); coll.objects.link(lid); lid.location = piv
groups = {}
for o in list(bpy.data.objects):
    if o.type == "MESH":
        groups.setdefault((o.name.startswith("Couvercle"), o.data.materials[0].name[4:]), []).append(o)
for (is_lid, mat), objs in groups.items():
    with bpy.context.temp_override(active_object=objs[0], selected_editable_objects=objs, selected_objects=objs):
        if len(objs) > 1: bpy.ops.object.join()
    o = objs[0]; o.name = o.data.name = ("couvercle_" if is_lid else "sac_") + mat
    o.data.materials.clear(); o.data.materials.append(mats[mat]); mats[mat].name = mat
    if mat not in ("cuir", "doublure"):
        while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    if is_lid:
        o.data.transform(Matrix.Translation(-piv)); o.parent = lid
    print("MAILLE", o.name, len(o.data.vertices))
xa = sac.W / 2 + sac.ST / 2 + 0.0012
for nm, x in (("attache_g", -xa), ("attache_d", xa)):
    e = bpy.data.objects.new(nm, None); coll.objects.link(e); e.location = (x, 0, sac.H)
bpy.context.view_layer.update()
pts = [o.matrix_world @ v.co for o in bpy.data.objects if o.type == "MESH" for v in o.data.vertices]
for k, nm in enumerate("xyz"): print("GLB cotes", nm, min(p[k] for p in pts), max(p[k] for p in pts))
out = os.path.join(ROOT, "public", "models", "bag.glb")
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, export_image_format="WEBP", export_image_quality=85,
                          export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
                          export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=14)
print("GLB", os.path.getsize(out) // 1024, "Ko", "pivot", tuple(piv), "charniere", sac.HINGE_X)
