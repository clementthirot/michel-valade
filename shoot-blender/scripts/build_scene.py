# Construit la scène « pièce de vie brutaliste » pour le shoot de la chaise Aplomb.
# A exécuter dans Blender 5.2 (via le MCP ou Texte > Exécuter). Unités : mètres, Z vers le haut.
import bpy, bmesh, math, os
from mathutils import Vector, Matrix

ROOT = r"C:\Users\Clément\Documents\GitHub\michel-valade"
ASSETS = os.path.join(ROOT, "shoot-blender", "assets")
# modèle Tripo HD (génération multivue d'après les photos, ~1,5 M triangles), export Tripo Studio
CHAIR = os.path.join(ASSETS, "models", "aplomb_tripo_hd", "aplomb-chaise-tripo.glb")

# Dimensions de la pièce
BACK_Y = 2.0          # mur du fond
LEFT_X = -2.4         # mur gauche (fenêtre)
RIGHT_X = 3.2
FRONT_Y = -5.0
H = 3.4               # hauteur sous plafond
WALL_T = 0.45         # épaisseur des murs (embrasure profonde)

bpy.ops.wm.read_homefile(use_empty=True)
scene = bpy.context.scene


def tex_path(name, kind):
    d = os.path.join(ASSETS, "textures", name)
    for f in os.listdir(d):
        if f"_{kind}_" in f:
            return os.path.join(d, f)
    return None


def pbr_material(name, tex, scale=1.0, tint=None, rough_mul=1.0, bump=0.3, sat=1.0, val=1.0):
    """Matériau PBR à partir d'une texture Poly Haven (coordonnées objet en mètres)."""
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    nodes, links = nt.nodes, nt.links
    bsdf = nodes["Principled BSDF"]
    coord = nodes.new("ShaderNodeTexCoord")
    mapping = nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (scale, scale, scale)
    links.new(coord.outputs["Object"], mapping.inputs["Vector"])

    def img(kind, non_color=False):
        p = tex_path(tex, kind)
        if not p:
            return None
        n = nodes.new("ShaderNodeTexImage")
        n.image = bpy.data.images.load(p, check_existing=True)
        n.projection = "BOX"
        n.projection_blend = 0.25
        if non_color:
            n.image.colorspace_settings.name = "Non-Color"
        links.new(mapping.outputs["Vector"], n.inputs["Vector"])
        return n

    diff = img("diff")
    if diff:
        hsv = nodes.new("ShaderNodeHueSaturation")
        hsv.inputs["Saturation"].default_value = sat
        hsv.inputs["Value"].default_value = val
        links.new(diff.outputs["Color"], hsv.inputs["Color"])
        out = hsv.outputs["Color"]
        if tint:
            mix = nodes.new("ShaderNodeMix")
            mix.data_type = "RGBA"
            mix.blend_type = "MULTIPLY"
            mix.inputs["Factor"].default_value = 1.0
            mix.inputs[7].default_value = (*tint, 1)
            links.new(out, mix.inputs[6])
            out = mix.outputs[2]
        links.new(out, bsdf.inputs["Base Color"])
    r = img("rough", True)
    if r:
        mr = nodes.new("ShaderNodeMath")
        mr.operation = "MULTIPLY"
        mr.inputs[1].default_value = rough_mul
        links.new(r.outputs["Color"], mr.inputs[0])
        links.new(mr.outputs[0], bsdf.inputs["Roughness"])
    n = img("nor", True)
    if n:
        nm = nodes.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = 1.0
        links.new(n.outputs["Color"], nm.inputs["Color"])
        d = img("disp", True)
        if d and bump > 0:
            b = nodes.new("ShaderNodeBump")
            b.inputs["Strength"].default_value = bump
            b.inputs["Distance"].default_value = 0.01
            links.new(d.outputs["Color"], b.inputs["Height"])
            links.new(nm.outputs["Normal"], b.inputs["Normal"])
            links.new(b.outputs["Normal"], bsdf.inputs["Normal"])
        else:
            links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def box(name, x0, x1, y0, y1, z0, z1, mat=None, coll=None):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(x1 - x0, y1 - y0, z1 - z0), verts=bm.verts)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me)
    o.location = ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
    if mat:
        o.data.materials.append(mat)
    (coll or scene.collection).objects.link(o)
    return o


def apply_modifiers(o):
    """Applique les modificateurs sans opérateur (contexte MCP limité)."""
    dg = bpy.context.evaluated_depsgraph_get()
    ev = o.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev)
    o.modifiers.clear()
    old = o.data
    o.data = me
    bpy.data.meshes.remove(old)


def collection(name):
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c


C_ROOM = collection("Piece")
C_PROPS = collection("Accessoires")
C_CHAIR = collection("Chaise_Aplomb")
C_LIGHT = collection("Lumieres")
C_CAM = collection("Cameras")

# ---------------------------------------------------------------- matériaux
def limewash(name, c1, c2, rough=(0.85, 0.95), noise_scale=1.2, bump_tex=None, bump_scale=1.0,
             bump_strength=0.08, detail_scale=None, color_from_bump=0.0):
    """Enduit / béton procédural : nuages de couleur doux + relief tiré d'une texture Poly Haven."""
    m = bpy.data.materials.new(name)
    nt = m.node_tree; n = nt.nodes; l = nt.links
    bsdf = n["Principled BSDF"]
    tc = n.new("ShaderNodeTexCoord")
    nz = n.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = noise_scale
    nz.inputs["Detail"].default_value = 6
    nz.inputs["Roughness"].default_value = 0.62
    l.new(tc.outputs["Object"], nz.inputs["Vector"])
    ramp = n.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.35
    ramp.color_ramp.elements[0].color = (*c1, 1)
    ramp.color_ramp.elements[1].position = 0.68
    ramp.color_ramp.elements[1].color = (*c2, 1)
    l.new(nz.outputs["Fac"], ramp.inputs["Fac"])
    l.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    rr = n.new("ShaderNodeMapRange")
    rr.inputs["To Min"].default_value = rough[0]
    rr.inputs["To Max"].default_value = rough[1]
    l.new(nz.outputs["Fac"], rr.inputs["Value"])
    l.new(rr.outputs["Result"], bsdf.inputs["Roughness"])
    if bump_tex:
        mp = n.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (bump_scale,) * 3
        l.new(tc.outputs["Object"], mp.inputs["Vector"])
        im = n.new("ShaderNodeTexImage")
        im.image = bpy.data.images.load(tex_path(bump_tex, "disp"), check_existing=True)
        im.image.colorspace_settings.name = "Non-Color"
        im.projection = "BOX"; im.projection_blend = 0.3
        l.new(mp.outputs["Vector"], im.inputs["Vector"])
        bp = n.new("ShaderNodeBump")
        bp.inputs["Strength"].default_value = bump_strength
        bp.inputs["Distance"].default_value = 0.005
        l.new(im.outputs["Color"], bp.inputs["Height"])
        l.new(bp.outputs["Normal"], bsdf.inputs["Normal"])
        if color_from_bump > 0:
            # assombrit les creux du relief (fibres, tissage)
            ao = n.new("ShaderNodeMix"); ao.data_type = "RGBA"; ao.blend_type = "MULTIPLY"
            ao.inputs["Factor"].default_value = color_from_bump
            l.new(ramp.outputs["Color"], ao.inputs[6])
            l.new(im.outputs["Color"], ao.inputs[7])
            l.new(ao.outputs[2], bsdf.inputs["Base Color"])
    return m


# enduit à la chaux, crème chaud et légèrement nuagé
M_WALL = pbr_material("Enduit_argile_chaux", "patterned_clay_plaster", scale=0.32,
                      tint=(1.0, 0.95, 0.88), rough_mul=1.0, bump=0.35, sat=0.25, val=1.35)
# on adoucit le motif : 55 % de couleur unie crème, le relief reste entier
_n = M_WALL.node_tree.nodes; _l = M_WALL.node_tree.links
_bsdf = _n["Principled BSDF"]
_src = _bsdf.inputs["Base Color"].links[0].from_socket
_flat = _n.new("ShaderNodeMix"); _flat.data_type = "RGBA"
_flat.inputs["Factor"].default_value = 0.55
_flat.inputs[7].default_value = (0.76, 0.71, 0.63, 1)
_l.new(_src, _flat.inputs[6]); _l.new(_flat.outputs[2], _bsdf.inputs["Base Color"])
M_CEIL = limewash("Plafond_chaux", (0.70, 0.66, 0.60), (0.78, 0.74, 0.67), noise_scale=0.6)
# béton ciré clair, un peu satiné
M_FLOOR = limewash("Beton_cire", (0.55, 0.53, 0.50), (0.66, 0.64, 0.60), rough=(0.38, 0.55),
                   noise_scale=0.7, bump_tex="smooth_concrete_floor", bump_scale=0.4, bump_strength=0.04)
M_LINEN = pbr_material("Abat_jour_lin", "rough_linen", scale=4.0,
                       tint=(0.95, 0.92, 0.86), rough_mul=1.0, bump=0.2, sat=0.3, val=1.2)
# l'abat-jour laisse passer un peu de lumière
M_LINEN.node_tree.nodes["Principled BSDF"].inputs["Subsurface Weight"].default_value = 0.0
M_LINEN.node_tree.nodes["Principled BSDF"].inputs["Transmission Weight"].default_value = 0.25

M_BLACK = bpy.data.materials.new("Metal_noir_mat")
b = M_BLACK.node_tree.nodes["Principled BSDF"]
b.inputs["Base Color"].default_value = (0.012, 0.012, 0.012, 1)
b.inputs["Metallic"].default_value = 0.6
b.inputs["Roughness"].default_value = 0.42

M_GLASS = bpy.data.materials.new("Verre_fume")
g = M_GLASS.node_tree.nodes["Principled BSDF"]
g.inputs["Base Color"].default_value = (0.78, 0.72, 0.64, 1)
g.inputs["Transmission Weight"].default_value = 1.0
g.inputs["Roughness"].default_value = 0.02
g.inputs["IOR"].default_value = 1.47
_n = M_GLASS.node_tree.nodes; _l = M_GLASS.node_tree.links
_tr = _n.new("ShaderNodeBsdfTransparent"); _tr.inputs["Color"].default_value = (0.90, 0.86, 0.80, 1)
_lp = _n.new("ShaderNodeLightPath"); _mx = _n.new("ShaderNodeMixShader")
_l.new(_lp.outputs["Is Shadow Ray"], _mx.inputs[0]); _l.new(g.outputs[0], _mx.inputs[1]); _l.new(_tr.outputs[0], _mx.inputs[2])
_l.new(_mx.outputs[0], _n["Material Output"].inputs["Surface"])

# ---------------------------------------------------------------- la pièce
box("Sol", LEFT_X - WALL_T, RIGHT_X + WALL_T, FRONT_Y - WALL_T, BACK_Y + WALL_T, -0.1, 0.0, M_FLOOR, C_ROOM)
box("Plafond", LEFT_X - WALL_T, RIGHT_X + WALL_T, FRONT_Y - WALL_T, BACK_Y + WALL_T, H, H + 0.2, M_CEIL, C_ROOM)
box("Mur_fond", LEFT_X - WALL_T, RIGHT_X + WALL_T, BACK_Y, BACK_Y + WALL_T, 0, H, M_WALL, C_ROOM)
box("Mur_droit", RIGHT_X, RIGHT_X + WALL_T, FRONT_Y, BACK_Y, 0, H, M_WALL, C_ROOM)
box("Mur_face", LEFT_X - WALL_T, RIGHT_X + WALL_T, FRONT_Y - WALL_T, FRONT_Y, 0, H, M_WALL, C_ROOM)

# mur gauche percé d'une grande fenêtre verticale à embrasure profonde
WIN_Y0, WIN_Y1, WIN_Z0, WIN_Z1 = -2.1, -0.2, 0.32, 3.0
left = box("Mur_gauche", LEFT_X - WALL_T, LEFT_X, FRONT_Y, BACK_Y, 0, H, M_WALL, C_ROOM)
cutter = box("decoupe_fenetre", LEFT_X - WALL_T - 0.2, LEFT_X + 0.2, WIN_Y0, WIN_Y1, WIN_Z0, WIN_Z1, None, C_ROOM)
mod = left.modifiers.new("Fenetre", "BOOLEAN")
mod.object = cutter
mod.operation = "DIFFERENCE"
apply_modifiers(left)
bpy.data.objects.remove(cutter)
# léger arrondi des arêtes pour accrocher la lumière
for o in C_ROOM.objects:
    bv = o.modifiers.new("Arrondi", "BEVEL")
    bv.width = 0.012
    bv.segments = 3
    bv.limit_method = "ANGLE"

# volet à barres horizontales dans l'embrasure : il hache le soleil en bandes
BAR_PITCH, BAR_H, BAR_D = 0.125, 0.055, 0.03
BAR_X = LEFT_X - 0.30
C_SHUT = collection("Volet_barres")
z = WIN_Z0 + BAR_PITCH / 2
while z < WIN_Z1:
    box("Volet_barre", BAR_X - BAR_D / 2, BAR_X + BAR_D / 2, WIN_Y0, WIN_Y1, z - BAR_H / 2, z + BAR_H / 2, M_BLACK, C_SHUT)
    z += BAR_PITCH
for i in range(4):      # montants verticaux
    y = WIN_Y0 + 0.02 + i * (WIN_Y1 - WIN_Y0 - 0.04) / 3
    box("Volet_montant", BAR_X - 0.02, BAR_X + 0.02, y - 0.02, y + 0.02, WIN_Z0, WIN_Z1, M_BLACK, C_SHUT)

# ---------------------------------------------------------------- tapis
# tapis en laine bouclée épaisse : matériau ambientCG Carpet016 (CC0), relief réellement déplacé
RUG_DIR = os.path.join(ASSETS, "textures", "Carpet016_acg")
RUG_TILE = 0.55                     # un motif de texture = 55 cm
RX0, RX1, RY0, RY1 = -1.85, 1.15, -0.6, 1.45


def rug_img(kind, non_color=True):
    im = bpy.data.images.load(os.path.join(RUG_DIR, f"Carpet016_2K-JPG_{kind}.jpg"), check_existing=True)
    if non_color:
        im.colorspace_settings.name = "Non-Color"
    return im


M_RUG = bpy.data.materials.new("Tapis_laine_Carpet016")
nt = M_RUG.node_tree; n = nt.nodes; l = nt.links
bsdf = n["Principled BSDF"]
uv = n.new("ShaderNodeUVMap")
def rug_tex(kind, non_color=True):
    t = n.new("ShaderNodeTexImage"); t.image = rug_img(kind, non_color)
    l.new(uv.outputs["UV"], t.inputs["Vector"])
    return t
tc_ = rug_tex("Color", False); ao_ = rug_tex("AmbientOcclusion"); ro_ = rug_tex("Roughness"); no_ = rug_tex("NormalGL")
hsv = n.new("ShaderNodeHueSaturation")
hsv.inputs["Saturation"].default_value = 0.8; hsv.inputs["Value"].default_value = 1.05
l.new(tc_.outputs["Color"], hsv.inputs["Color"])
mao = n.new("ShaderNodeMix"); mao.data_type = "RGBA"; mao.blend_type = "MULTIPLY"
mao.inputs["Factor"].default_value = 1.0
l.new(hsv.outputs["Color"], mao.inputs[6]); l.new(ao_.outputs["Color"], mao.inputs[7])
l.new(mao.outputs[2], bsdf.inputs["Base Color"])
l.new(ro_.outputs["Color"], bsdf.inputs["Roughness"])
nm = n.new("ShaderNodeNormalMap"); nm.inputs["Strength"].default_value = 1.0
l.new(no_.outputs["Color"], nm.inputs["Color"]); l.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
bsdf.inputs["Sheen Weight"].default_value = 0.5
bsdf.inputs["Sheen Roughness"].default_value = 0.6

me = bpy.data.meshes.new("Tapis")
bm = bmesh.new()
sx, sy = RX1 - RX0, RY1 - RY0
bmesh.ops.create_grid(bm, x_segments=int(sx / 0.004), y_segments=int(sy / 0.004), size=0.5)
bmesh.ops.scale(bm, vec=(sx, sy, 1), verts=bm.verts)
uvl = bm.loops.layers.uv.new("UVMap")
for f in bm.faces:
    for lp in f.loops:
        co = lp.vert.co
        lp[uvl].uv = ((co.x + sx / 2) / RUG_TILE, (co.y + sy / 2) / RUG_TILE)
bm.to_mesh(me); bm.free()
rug = bpy.data.objects.new("Tapis", me)
C_PROPS.objects.link(rug)
rug.location = ((RX0 + RX1) / 2, (RY0 + RY1) / 2, 0.012)
for p in me.polygons:
    p.use_smooth = True
dtex = bpy.data.textures.new("Tapis_relief", "IMAGE")
dtex.image = rug_img("Displacement")
dsp = rug.modifiers.new("Relief_laine", "DISPLACE")
dsp.texture = dtex; dsp.texture_coords = "UV"; dsp.uv_layer = "UVMap"
dsp.strength = 0.016; dsp.mid_level = 0.5
sol = rug.modifiers.new("Epaisseur", "SOLIDIFY")
sol.thickness = 0.012; sol.offset = -1; sol.use_rim = True
rug.data.materials.append(M_RUG)

# ---------------------------------------------------------------- vase en verre à bulles
profile = [(0.0, 0.0), (0.075, 0.0), (0.095, 0.03), (0.098, 0.07), (0.075, 0.11),
           (0.062, 0.125), (0.085, 0.17), (0.09, 0.215), (0.07, 0.255), (0.05, 0.28),
           (0.058, 0.31), (0.062, 0.34), (0.058, 0.36)]
me = bpy.data.meshes.new("Vase")
bm = bmesh.new()
vs = [bm.verts.new((r, 0, z)) for r, z in profile]
for a, c in zip(vs, vs[1:]):
    bm.edges.new((a, c))
bm.to_mesh(me); bm.free()
vase = bpy.data.objects.new("Vase_verre", me)
C_PROPS.objects.link(vase)
s = vase.modifiers.new("Revolution", "SCREW"); s.steps = 64; s.render_steps = 64; s.use_merge_vertices = True
so = vase.modifiers.new("Epaisseur", "SOLIDIFY"); so.thickness = 0.004
sub = vase.modifiers.new("Lissage", "SUBSURF"); sub.levels = 2; sub.render_levels = 2
vase.data.materials.append(M_GLASS)
for p in vase.data.polygons:
    p.use_smooth = True
VASE_POS = (1.3, 1.72, 0.0)
vase.location = VASE_POS
vase.scale = (1.5, 1.5, 1.5)

# bouquet sec : branches Poly Haven redressées + plumes de pampa en particules
M_STEM = bpy.data.materials.new("Tige_seche")
p = M_STEM.node_tree.nodes["Principled BSDF"]
p.inputs["Base Color"].default_value = (0.36, 0.25, 0.15, 1)
p.inputs["Roughness"].default_value = 0.7
M_PAMPA = bpy.data.materials.new("Pampa")
p = M_PAMPA.node_tree.nodes["Principled BSDF"]
p.inputs["Base Color"].default_value = (0.78, 0.66, 0.50, 1)
p.inputs["Roughness"].default_value = 0.6
p.inputs["Sheen Weight"].default_value = 0.5
p.inputs["Transmission Weight"].default_value = 0.2

mdir = os.path.join(ASSETS, "models", "dry_branches_medium_01")
gl = [f for f in os.listdir(mdir) if f.endswith(".gltf")][0]
before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=os.path.join(mdir, gl))
branches = [o for o in bpy.data.objects if o not in before]
grp = bpy.data.objects.new("Bouquet", None)
C_PROPS.objects.link(grp)
grp.location = (VASE_POS[0], VASE_POS[1], 0.0)
for o in branches:
    for c in o.users_collection:
        c.objects.unlink(o)
    C_PROPS.objects.link(o)
    o.parent = grp
    o.matrix_parent_inverse.identity()
    o.location = (0, 0, 0)
    o.rotation_mode = "XYZ"
    if o.type == "MESH":
        o.data.materials.clear()
        o.data.materials.append(M_STEM)
tilts = {"a": (0, 0, 0.62), "b": (10, 40, 0.75), "c": (-12, -60, 0.8)}
bpy.context.view_layer.update()
for o in branches:
    k = o.name.split("_")[-1][:1]
    t, spin, sc = tilts.get(k, (0, 0, 0.7))
    o.rotation_euler = (math.radians(90 + t), 0, math.radians(spin))
    o.scale = (sc, sc, sc)
    bpy.context.view_layer.update()
    zs = [(o.matrix_world @ Vector(c)).z for c in o.bound_box]
    o.location.z += 0.04 - min(zs)

import random
random.seed(7)
def pampa(i, height, lean, az):
    top = Vector((math.sin(math.radians(lean)) * math.cos(math.radians(az)) * height,
                  math.sin(math.radians(lean)) * math.sin(math.radians(az)) * height,
                  math.cos(math.radians(lean)) * height))
    base = Vector((VASE_POS[0], VASE_POS[1], 0.03))
    # tige
    cu = bpy.data.curves.new(f"Tige_pampa_{i}", "CURVE")
    cu.dimensions = "3D"; cu.bevel_depth = 0.0022; cu.bevel_resolution = 2
    sp = cu.splines.new("BEZIER"); sp.bezier_points.add(1)
    for bp_, co in zip(sp.bezier_points, (base, base + top)):
        bp_.co = co; bp_.handle_left_type = bp_.handle_right_type = "AUTO"
    st = bpy.data.objects.new(f"Tige_pampa_{i}", cu)
    st.data.materials.append(M_STEM)
    C_PROPS.objects.link(st)
    # plume : centaines de fibres courbes (courbes fines), plus dense au centre
    axis = top.normalized()
    side = axis.cross(Vector((0, 0, 1)))
    if side.length < 1e-3:
        side = Vector((1, 0, 0))
    side.normalize()
    side2 = axis.cross(side).normalized()
    L = 0.40 + random.uniform(-0.04, 0.06)
    start = base + top - axis * (L * 0.85)
    pc = bpy.data.curves.new(f"Plume_{i}", "CURVE")
    pc.dimensions = "3D"; pc.bevel_depth = 0.00035; pc.bevel_resolution = 0
    for _ in range(2600):
        t = random.random()
        env = math.sin(math.pi * min(1.0, t * 1.05)) ** 0.6
        ang = random.uniform(0, 2 * math.pi)
        out = side * math.cos(ang) + side2 * math.sin(ang)
        ln = 0.11 * env * random.uniform(0.6, 1.1) + 0.01
        up = random.uniform(0.9, 1.6)
        p0 = start + axis * (t * L)
        p1 = p0 + (out * 0.55 + axis * up * 0.5).normalized() * ln * 0.5
        p2 = p0 + (out * 0.75 + axis * up * 0.55 - Vector((0, 0, 0.25))).normalized() * ln
        sp = pc.splines.new("POLY"); sp.points.add(2)
        for pt, co in zip(sp.points, (p0, p1, p2)):
            pt.co = (*co, 1.0)
            pt.radius = 1.0
        sp.points[2].radius = 0.3
    pl = bpy.data.objects.new(f"Plume_pampa_{i}", pc)
    pl.data.materials.append(M_PAMPA)
    C_PROPS.objects.link(pl)

for i, (h, lean, az) in enumerate([(1.05, 7, 200), (1.18, 13, 150), (0.95, 18, 30),
                                    (0.85, 22, 250), (1.12, 10, 80), (0.75, 26, 120)]):
    pampa(i, h, lean, az)

# ---------------------------------------------------------------- lampadaire noir à potence
LX, LY = 2.12, 1.6
box("Lampe_socle", LX - 0.16, LX + 0.16, LY - 0.16, LY + 0.16, 0, 0.022, M_BLACK, C_PROPS)
box("Lampe_mat", LX - 0.009, LX + 0.009, LY - 0.009, LY + 0.009, 0.022, 1.78, M_BLACK, C_PROPS)
box("Lampe_mat_2", LX - 0.009 - 0.05, LX + 0.009 - 0.05, LY - 0.009, LY + 0.009, 0.95, 1.78, M_BLACK, C_PROPS)
box("Lampe_traverse_1", LX - 0.059, LX, LY - 0.009, LY + 0.009, 0.94, 0.958, M_BLACK, C_PROPS)
box("Lampe_bras", LX - 0.40, LX + 0.009, LY - 0.009, LY + 0.009, 1.77, 1.788, M_BLACK, C_PROPS)
box("Lampe_tige", LX - 0.40, LX - 0.385, LY - 0.0075, LY + 0.0075, 1.62, 1.77, M_BLACK, C_PROPS)
me = bpy.data.meshes.new("Abat_jour")
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=False, segments=96, radius1=0.2, radius2=0.2, depth=0.26)
bm.to_mesh(me); bm.free()
shade = bpy.data.objects.new("Abat_jour", me)
shade.location = (LX - 0.39, LY, 1.53)
C_PROPS.objects.link(shade)
shade.data.materials.append(M_LINEN)
so = shade.modifiers.new("Epaisseur", "SOLIDIFY"); so.thickness = 0.003
for p in shade.data.polygons:
    p.use_smooth = True

# ---------------------------------------------------------------- mobilier Poly Haven (CC0)
def import_model(asset, loc, rot_z=0.0, scale=1.0, on_top_of=None):
    """Importe un modèle Poly Haven, le pose au sol (ou sur un autre objet) et renvoie son pivot."""
    d = os.path.join(ASSETS, "models", asset)
    gl = [f for f in os.listdir(d) if f.endswith(".gltf")][0]
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(d, gl))
    objs = [o for o in bpy.data.objects if o not in before]
    root = bpy.data.objects.new(asset, None)
    C_PROPS.objects.link(root)
    for o in objs:
        for c in o.users_collection:
            c.objects.unlink(o)
        C_PROPS.objects.link(o)
        if o.parent is None:
            o.parent = root
    root.rotation_euler = (0, 0, math.radians(rot_z))
    root.scale = (scale,) * 3
    root.location = loc
    bpy.context.view_layer.update()
    zs = [(o.matrix_world @ Vector(c)).z for o in objs if o.type == "MESH" for c in o.bound_box]
    base = loc[2]
    if on_top_of is not None:
        base = top_of(on_top_of)
    root.location.z += base - min(zs)
    bpy.context.view_layer.update()
    return root


def top_of(root):
    return max((o.matrix_world @ Vector(c)).z for o in root.children_recursive if o.type == "MESH" for c in o.bound_box)


# ---------------------------------------------------------------- enfilade basse en chêne, au fond
EN_X0, EN_X1, EN_Y0, EN_Y1, EN_H = -1.45, 0.95, 1.52, 1.98, 0.70
M_OAK = pbr_material("Chene_huile", "oak_veneer_01", scale=1.6, tint=(0.98, 0.92, 0.84),
                     rough_mul=0.9, bump=0.05, sat=0.5, val=1.0)
M_GROOVE = bpy.data.materials.new("Joint_sombre")
M_GROOVE.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.02, 0.016, 0.012, 1)
C_ENF = collection("Enfilade_et_sac")
PL = 0.09   # socle en retrait
box("Enfilade_socle", EN_X0 + 0.06, EN_X1 - 0.06, EN_Y0 + 0.06, EN_Y1 - 0.02, 0, PL, M_BLACK, C_ENF)
caisson = box("Enfilade_caisson", EN_X0, EN_X1, EN_Y0, EN_Y1, PL, EN_H - 0.03, M_OAK, C_ENF)
plateau = box("Enfilade_plateau", EN_X0 - 0.01, EN_X1 + 0.01, EN_Y0 - 0.01, EN_Y1, EN_H - 0.03, EN_H, M_OAK, C_ENF)
for o in (caisson, plateau):
    bv = o.modifiers.new("Arrondi", "BEVEL"); bv.width = 0.003; bv.segments = 2
# quatre portes : joints verticaux fins + une gorge horizontale qui sert de poignée
n_doors = 4
w = (EN_X1 - EN_X0) / n_doors
for i in range(1, n_doors):
    x = EN_X0 + i * w
    box(f"Enfilade_joint_{i}", x - 0.0015, x + 0.0015, EN_Y0 - 0.002, EN_Y0 + 0.01, PL + 0.01, EN_H - 0.04, M_GROOVE, C_ENF)
box("Enfilade_gorge", EN_X0 + 0.01, EN_X1 - 0.01, EN_Y0 - 0.002, EN_Y0 + 0.02, EN_H - 0.052, EN_H - 0.042, M_GROOVE, C_ENF)

# sac Fermoir posé sur l'enfilade
# dernière version, celle du site ; la bandoulière n'est pas dans le GLB, elle est simulée plus bas
BAG = os.path.join(ROOT, "public", "models", "bag.glb")
before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=BAG)
bag_objs = [o for o in bpy.data.objects if o not in before]
bag = bpy.data.objects.new("Sac_Fermoir", None)
C_ENF.objects.link(bag)
for o in bag_objs:
    for c in o.users_collection:
        c.objects.unlink(o)
    C_ENF.objects.link(o)
    if o.parent is None:
        o.parent = bag
    if o.type == "MESH":
        for p in o.data.polygons:
            p.use_smooth = True
BAG_POS = Vector((0.42, 1.74, EN_H))
bag.location = BAG_POS
bag.rotation_euler = (0, 0, math.radians(-18))
bpy.context.view_layer.update()
import importlib, sys
sys.path.insert(0, os.path.join(ROOT, "shoot-blender", "scripts"))
import bandouliere
importlib.reload(bandouliere)
import acier
importlib.reload(acier)
_att = {k: next(o for o in bag_objs if o.name.startswith(k)).matrix_world.translation.copy() for k in ("attache_g", "attache_d")}
_mats = {m.name.split(".")[0]: m for o in bag_objs if o.type == "MESH" for m in o.data.materials}
strap_p, strap_t, strap_move = bandouliere.simulate(
    bag.matrix_world.copy(), _att["attache_g"], _att["attache_d"], EN_H, (EN_X0 - 0.01, EN_X1 + 0.01, EN_Y0 - 0.01, EN_Y1))
bandouliere.build(bag.matrix_world.copy(), strap_p, strap_t, _mats["cuir"], _mats["metal"], C_ENF)

ceramic = import_model("ceramic_vase_04", (-1.15, 1.75, 0.0), rot_z=-30)
ceramic.location.z += EN_H   # cruche posée sur l'enfilade, côté gauche
import_model("ceramic_vase_02", (-1.85, 1.72, 0.0), rot_z=15)

# ---------------------------------------------------------------- la chaise
before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=CHAIR)
chair_objs = [o for o in bpy.data.objects if o not in before]
chair = bpy.data.objects.new("Chaise_Aplomb", None)
C_CHAIR.objects.link(chair)
for o in chair_objs:
    for c in o.users_collection:
        c.objects.unlink(o)
    C_CHAIR.objects.link(o)
    o.parent = chair
    o.matrix_parent_inverse.identity()
    if o.type == "MESH":
        o.name = "Aplomb_Tripo_HD"
        # le maillage Tripo est centré (z de -0,5 à 0,5) et regarde vers +Y : on le pose et on le retourne
        o.location = (0, 0, 0.5)
        o.rotation_mode = "XYZ"   # l'import glTF met les objets en quaternion
        o.rotation_euler = (0, 0, math.pi)
        for p in o.data.polygons:
            p.use_smooth = True
        # le cuir garde la texture Tripo ; l'acier est reconstruit dans acier.py
        m = o.data.materials[0]
        m.name = "Aplomb_cuir"
        nt = m.node_tree; n = nt.nodes; l = nt.links
        b_ = n["Principled BSDF"]
        sep = [x for x in n if x.type == "SEPARATE_COLOR"][0]
        rl = n.new("ShaderNodeMapRange")                              # cuir moins verni
        rl.inputs["To Min"].default_value = 0.42
        rl.inputs["To Max"].default_value = 0.75
        l.new(sep.outputs["Green"], rl.inputs["Value"])
        l.new(rl.outputs["Result"], b_.inputs["Roughness"])
        for lk in list(b_.inputs["Metallic"].links):
            l.remove(lk)
        b_.inputs["Metallic"].default_value = 0.0
        for x in n:                                                   # gouttes de pluie des photos, cuites dans le relief
            if x.type == "NORMAL_MAP":
                x.inputs["Strength"].default_value = 0.45
        tripo_verts = acier.strip_tripo_tubes(o, Matrix.Translation((0, 0, 0.5)) @ Matrix.Rotation(math.pi, 4, "Z"))
acier.build(C_CHAIR, chair)
CHAIR_POS, CHAIR_ROT = Vector((-0.55, 0.95, 0.014)), -28.0   # posée sur le tapis, dans le rayon de soleil
chair.location = CHAIR_POS
chair.rotation_euler = (0, 0, math.radians(CHAIR_ROT))


def on_chair(x, y, z):
    """Point dans le repère de la chaise (avant = -Y, en mètres réels) -> coordonnées monde."""
    a = math.radians(CHAIR_ROT)
    return Vector((CHAIR_POS.x + x * math.cos(a) - y * math.sin(a),
                   CHAIR_POS.y + x * math.sin(a) + y * math.cos(a), z))

# ---------------------------------------------------------------- lumière
world = bpy.data.worlds.new("Ciel")
scene.world = world
wn = world.node_tree.nodes
env = wn.new("ShaderNodeTexEnvironment")
env.image = bpy.data.images.load(os.path.join(ASSETS, "hdri", "kloofendal_43d_clear_4k.exr"))
mp = wn.new("ShaderNodeMapping"); tc = wn.new("ShaderNodeTexCoord")
world.node_tree.links.new(tc.outputs["Generated"], mp.inputs["Vector"])
world.node_tree.links.new(mp.outputs["Vector"], env.inputs["Vector"])
world.node_tree.links.new(env.outputs["Color"], wn["Background"].inputs["Color"])
wn["Background"].inputs["Strength"].default_value = 1.0

# soleil rasant qui entre par la fenêtre et dessine une diagonale sur le mur du fond
sun_data = bpy.data.lights.new("Soleil", "SUN")
sun_data.energy = 9.0
sun_data.angle = math.radians(0.53)     # taille réelle du soleil : les bandes du volet restent lisibles
sun_data.color = (1.0, 0.89, 0.74)
sun = bpy.data.objects.new("Soleil", sun_data)
C_LIGHT.objects.link(sun)
SUN_ELEV, SUN_AZ = 21.0, 47.0          # élévation, angle vers le fond de la pièce
sun.rotation_euler = (0, 0, 0)
d = Vector((math.cos(math.radians(SUN_ELEV)) * math.cos(math.radians(SUN_AZ)),
            math.cos(math.radians(SUN_ELEV)) * math.sin(math.radians(SUN_AZ)),
            -math.sin(math.radians(SUN_ELEV))))
sun.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()

# portail de lumière dans la fenêtre (aide Cycles à échantillonner le ciel)
pd = bpy.data.lights.new("Portail_fenetre", "AREA")
pd.shape = "RECTANGLE"; pd.size = WIN_Z1 - WIN_Z0; pd.size_y = WIN_Y1 - WIN_Y0
pd.cycles.is_portal = True
portal = bpy.data.objects.new("Portail_fenetre", pd)
C_LIGHT.objects.link(portal)
portal.location = (LEFT_X - WALL_T + 0.01, (WIN_Y0 + WIN_Y1) / 2, (WIN_Z0 + WIN_Z1) / 2)
portal.rotation_euler = (0, math.radians(-90), 0)   # tourné vers la pièce

# réflecteur doux côté appareil photo (comme un grand panneau blanc hors champ)
fd = bpy.data.lights.new("Reflecteur", "AREA")
fd.shape = "RECTANGLE"; fd.size = 2.5; fd.size_y = 2.0
fd.energy = 60; fd.color = (1.0, 0.95, 0.88)
fill = bpy.data.objects.new("Reflecteur", fd)
C_LIGHT.objects.link(fill)
fill.location = (0.8, -4.2, 1.6)
fill.rotation_euler = Vector((0, 1, 0)).to_track_quat("-Z", "Y").to_euler()
fill.visible_camera = False
fill.visible_glossy = False

# ---------------------------------------------------------------- caméras
def camera(name, loc, target, lens, fstop=None, focus=None):
    cd = bpy.data.cameras.new(name)
    cd.lens = lens
    cd.sensor_width = 36
    if fstop:
        cd.dof.use_dof = True
        cd.dof.aperture_fstop = fstop
        cd.dof.focus_distance = focus or (Vector(loc) - Vector(target)).length
    o = bpy.data.objects.new(name, cd)
    C_CAM.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o

# toutes les vues sont au format 4:5 (1600 x 2000)
camera("Cam_01_ensemble", (0.30, -2.6, 0.90), (-0.08, 1.2, 0.66), 50, 8)
camera("Cam_02_trois_quarts", on_chair(1.25, -1.62, 0.72), on_chair(0.02, 0, 0.43), 62, 4)
camera("Cam_03_profil", on_chair(2.2, -0.2, 0.56), on_chair(0, 0.0, 0.43), 62, 5.6)
camera("Cam_04_face_basse", on_chair(-0.25, -1.75, 0.34), on_chair(0, 0, 0.44), 60, 4)
camera("Cam_05_assise_tressee", on_chair(0.42, -0.62, 0.98), on_chair(0.0, -0.02, 0.38), 60, 4)
camera("Cam_06_angle_acier", on_chair(0.56, -0.60, 0.60), on_chair(0.17, -0.17, 0.36), 85, 4)
camera("Cam_07_passants", on_chair(0.62, 0.02, 0.60), on_chair(0.19, 0.0, 0.385), 90, 4)
camera("Cam_08_dossier", on_chair(0.50, -0.72, 0.90), on_chair(0.02, 0.18, 0.70), 70, 4)
camera("Cam_09_montant", on_chair(0.62, -0.28, 0.86), on_chair(0.17, 0.18, 0.74), 85, 4)
camera("Cam_10_pieds_tapis", on_chair(0.75, -0.85, 0.26), on_chair(0.10, -0.08, 0.13), 70, 4)
camera("Cam_11_dos", on_chair(1.02, 0.95, 0.80), on_chair(0.0, 0.05, 0.50), 48, 4)
# le sac, puis le passage de la chaise au sac (la chaise en amorce floue)
camera("Cam_12_sac", (0.9, -0.6, 1.05), BAG_POS + Vector((0, 0, 0.05)), 85, 2.8)
camera("Cam_13_chaise_vers_sac", (-1.30, -0.35, 0.90), BAG_POS + Vector((-0.04, 0, 0.10)), 75, 2.0)
scene.camera = bpy.data.objects["Cam_01_ensemble"]

# ---------------------------------------------------------------- rendu
scene.render.engine = "CYCLES"
cp = bpy.context.preferences.addons["cycles"].preferences
cp.compute_device_type = "OPTIX"
cp.refresh_devices()
for dev in cp.devices:
    dev.use = dev.type == "OPTIX"
scene.cycles.device = "GPU"
scene.cycles.samples = 128
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 12
scene.cycles.transmission_bounces = 12
scene.cycles.caustics_reflective = False
scene.cycles.caustics_refractive = False
scene.render.resolution_x = 1600
scene.render.resolution_y = 2000
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.view_settings.exposure = 0.8
scene.render.image_settings.file_format = "PNG"

result = {"tripo_verts": tripo_verts, "strap_move_mm": strap_move * 1000, "strap_low_z": min(v.z for v in strap_p), "objects": len(bpy.data.objects), "chair": [o.name for o in chair_objs]}
