# Modèle 3D de la chaise pour le site : celle des photos (scène shoot_aplomb.blend), allégée, Draco + WebP.
# blender -b --python shoot-blender/scripts/chaise_web.py        -> public/models/chair.glb
# La scène est ouverte en lecture seule (rien n'est enregistré). Sortie ailleurs : ... --python chaise_web.py -- chemin.glb
# Matières lues par src/scripts/scene3d/models.ts : metal (barre carrée), cuir (tressage Tripo HD, textures cuites),
# passant et tranche (boucles de cuir autour de la barre), patin (embouts en caoutchouc).
import bpy, bmesh, math, os, sys
import numpy as np
from mathutils import Matrix
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else os.path.join(ROOT, "public", "models", "chair.glb")
TRIS = 70000           # tressage : 1,13 M triangles dans la scène
TEX, TEX_ORM = 2048, 1024
CAP, BROWN = 0.035, (1.35, 0.93, 0.80)     # plafond de clarté du cuir (linéaire), teinte brune
SPEC = 0.22            # reflet du cuir : plus discret que la valeur par défaut (0,5), le brun reste très foncé

bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, "shoot-blender", "shoot_aplomb.blend"), load_ui=False)
scene = bpy.context.scene
chair = bpy.data.objects["Chaise_Aplomb"]
keep = set(chair.children_recursive) | {chair}
for o in list(bpy.data.objects):
    if o not in keep: bpy.data.objects.remove(o)
chair.matrix_world = Matrix.Identity(4)
bpy.context.view_layer.update()
high = bpy.data.objects["Aplomb_Tripo_HD"]


def select(active, *others):
    bpy.ops.object.select_all(action="DESELECT")
    for o in (active, *others): o.hide_set(False); o.select_set(True)
    bpy.context.view_layer.objects.active = active


# ---------------------------------------------------------------- tressage allégé, déplié à neuf
low = high.copy(); low.data = high.data.copy(); low.name = low.data.name = "chaise_cuir"
high.users_collection[0].objects.link(low)
select(low)
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.remove_doubles(threshold=1e-5)
bpy.ops.object.mode_set(mode="OBJECT")
d = low.modifiers.new("Alleger", "DECIMATE"); d.ratio = TRIS / len(low.data.polygons)
bpy.ops.object.modifier_apply(modifier=d.name)
while low.data.uv_layers: low.data.uv_layers.remove(low.data.uv_layers[0])
low.data.uv_layers.new(name="UVMap")
# une sangle et celle qui passe dessous sont d'un seul tenant chez Tripo : on détache les faces recouvertes,
# sinon le dépliage les projette au même endroit de la texture
bm = bmesh.new(); bm.from_mesh(low.data); bm.normal_update()
tree = BVHTree.FromBMesh(bm)
under = {f: tree.ray_cast(f.calc_center_median() + f.normal * 1e-4, f.normal, 0.03)[0] is not None for f in bm.faces}
cut = [e for e in bm.edges if len(e.link_faces) == 2 and under[e.link_faces[0]] != under[e.link_faces[1]]]
bmesh.ops.split_edges(bm, edges=cut)
bm.to_mesh(low.data); bm.free()
print("FACES recouvertes", sum(under.values()))
low.data.polygons.foreach_set("use_smooth", [True] * len(low.data.polygons))
if "sharp_edge" in low.data.attributes: low.data.attributes.remove(low.data.attributes["sharp_edge"])
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.delete_loose()
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=math.radians(72), island_margin=0.0012, area_weight=0.6)
bpy.ops.mesh.select_all(action="DESELECT")
bpy.ops.uv.select_overlap()
bpy.ops.object.mode_set(mode="OBJECT")
print("CHEVAUCHEMENT dans la texture", sum(f.select for f in low.data.polygons), "faces")
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.object.mode_set(mode="OBJECT")
print("TRESSAGE", len(low.data.vertices), "sommets", len(low.data.polygons), "faces")

# ---------------------------------------------------------------- cuisson : couleur, relief, rugosité, ombre de contact
scene.render.engine = "CYCLES"
cp = bpy.context.preferences.addons["cycles"].preferences
try:
    cp.compute_device_type = "OPTIX"; cp.refresh_devices()
    for dev in cp.devices: dev.use = dev.type == "OPTIX"
    scene.cycles.device = "GPU"
except Exception as e: print("cuisson au processeur", e)
for x in list(bpy.data.materials): x.name = "scene_" + x.name       # libère les noms attendus par le site
m = bpy.data.materials.new("cuir")

low.data.materials.clear(); low.data.materials.append(m)
n, l = m.node_tree.nodes, m.node_tree.links
bsdf = n["Principled BSDF"]
node = n.new("ShaderNodeTexImage"); n.active = node; node.select = True


def bake(name, kind, size, samples, color=False, **kw):
    im = bpy.data.images.new(name, size, size, alpha=False, float_buffer=False)
    im.colorspace_settings.name = "sRGB" if color else "Non-Color"
    node.image = im
    scene.cycles.samples = samples
    select(low, high)
    bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=0.0004, max_ray_distance=0.0016, margin=12, **kw)
    return im


def pixels(im):
    a = np.empty(len(im.pixels), np.float32); im.pixels.foreach_get(a); return a.reshape(-1, 4)


col = bake("chaise_couleur", "DIFFUSE", TEX, 4, True, pass_filter={"COLOR"})
nor = bake("chaise_relief", "NORMAL", TEX, 8)
rou = bake("chaise_rugosite", "ROUGHNESS", TEX_ORM, 4)
occ = bake("chaise_ombre", "AO", TEX_ORM, 64)
# La texture Tripo contient les reflets des photos de départ (grandes plages gris clair, figées) : on les rabat
# vers le brun très foncé du cuir ; la brillance vient de l'éclairage du site, qui suit la rotation.
c = pixels(col); rgb = c[:, :3]
lin = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
lum = (lin @ np.array([0.2126, 0.7152, 0.0722], np.float32))[:, None]
print("LUMINANCE du cuir (centiles 5, 50, 95)", np.percentile(lum[lum > 0], (5, 50, 95)))
flat = lum / (1 + lum / CAP)
lin = flat * (0.4 * lin / np.maximum(lum, 1e-5) + 0.6 * np.array(BROWN, np.float32))
c[:, :3] = np.where(lin <= 0.0031308, lin * 12.92, 1.055 * np.maximum(lin, 1e-9) ** (1 / 2.4) - 0.055)
col.pixels.foreach_set(c.ravel()); col.update()
orm = bpy.data.images.new("chaise_orm", TEX_ORM, TEX_ORM, alpha=False); orm.colorspace_settings.name = "Non-Color"
a, b = pixels(occ), pixels(rou)
px = np.zeros_like(a); px[:, 0] = a[:, 0]; px[:, 1] = b[:, 0]; px[:, 3] = 1
orm.pixels.foreach_set(px.ravel()); orm.update()
print("COULEUR moyenne sRGB", pixels(col)[:, :3].mean(0), "rugosité", b[:, 0].mean(), "ombre", a[:, 0].mean())
for im in (col, nor, orm): im.pack()

node.image = col; l.new(node.outputs[0], bsdf.inputs["Base Color"])
t = n.new("ShaderNodeTexImage"); t.image = nor
nm = n.new("ShaderNodeNormalMap"); l.new(t.outputs[0], nm.inputs["Color"]); l.new(nm.outputs[0], bsdf.inputs["Normal"])
t = n.new("ShaderNodeTexImage"); t.image = orm
sep = n.new("ShaderNodeSeparateColor"); l.new(t.outputs[0], sep.inputs[0]); l.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
bsdf.inputs["Metallic"].default_value = 0.0
bsdf.inputs["Specular IOR Level"].default_value = SPEC
g = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")          # occlusion lue par l'export glTF
g.interface.new_socket("Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
gn = n.new("ShaderNodeGroup"); gn.node_tree = g; l.new(sep.outputs["Red"], gn.inputs["Occlusion"])
bpy.data.objects.remove(high)

# ---------------------------------------------------------------- acier, passants, embouts
def plain(name, c, rough, metal=0.0):
    p = bpy.data.materials.new(name); s = p.node_tree.nodes["Principled BSDF"]
    s.inputs["Base Color"].default_value = (*c, 1); s.inputs["Roughness"].default_value = rough; s.inputs["Metallic"].default_value = metal
    if not metal: s.inputs["Specular IOR Level"].default_value = SPEC
    return p


swap = {"Acier_brosse": plain("metal", (0.74, 0.735, 0.725), 0.22, 1.0), "Cuir_passants": plain("passant", (0.0175, 0.0125, 0.0108), 0.55),
        "Cuir_tranche": plain("tranche", (0.045, 0.026, 0.018), 0.8), "Caoutchouc_noir": plain("patin", (0.012, 0.012, 0.013), 0.55)}
groups = {}
for o in [o for o in bpy.data.objects if o.type == "MESH" and o is not low]:
    if o.name.startswith("Acier_Barre"):
        # la barre s'arrête dans le pied, juste sous sa face : pas de faces superposées qui scintillent
        k = 0 if o.name.endswith(("avant", "arriere")) else 1
        c = [v.co[k] for v in o.data.vertices]; mid = (min(c) + max(c)) / 2
        for v in o.data.vertices: v.co[k] -= math.copysign(0.0049, v.co[k] - mid)
    select(o)
    for mod in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=mod.name)
    for i, s in enumerate(o.data.materials): o.data.materials[i] = swap[s.name[6:]]
    groups.setdefault(o.name.split("_")[0].split(".")[0], []).append(o)
for g_, objs in groups.items():
    select(objs[0], *objs[1:])
    if len(objs) > 1: bpy.ops.object.join()
    objs[0].name = objs[0].data.name = "chaise_" + g_.lower()

pts = []
for o in [o for o in bpy.data.objects if o.type == "MESH"]:
    w = o.matrix_world.copy(); o.parent = None; o.data.transform(w); o.matrix_world = Matrix.Identity(4)
    pts += [v.co.copy() for v in o.data.vertices]
    print("MAILLE", o.name, len(o.data.vertices), len(o.data.polygons), [x.name for x in o.data.materials])
bpy.data.objects.remove(chair)
for k, nm_ in enumerate("xyz"): print("GLB cotes", nm_, round(min(p[k] for p in pts), 4), round(max(p[k] for p in pts), 4))
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_image_format="WEBP", export_image_quality=82,
                          export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
                          export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=13)
print("GLB", OUT, os.path.getsize(OUT) // 1024, "Ko")
