# Photos du sac Fermoir dans la scène brutaliste : poses, cadrages 4:5 et rendus.
# blender -b shoot-blender/shoot_aplomb.blend --python shoot-blender/scripts/shoot_sac.py -- [noms…] [--brouillon]
# Chaque image sort dans renders/sac/<nom>.png ; tools/photos/scene.mjs les exporte vers public/photos.
import bpy, json, math, os, sys
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import sac

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
DRAFT = "--brouillon" in args
only = [a for a in args if not a.startswith("--")]
OUT = os.path.join(os.path.dirname(HERE), "renders", "sac_brouillon" if DRAFT else "sac")
os.makedirs(OUT, exist_ok=True)
CACHE = os.path.join(OUT, "..", "sac_sangles.json")
cache = json.load(open(CACHE)) if os.path.exists(CACHE) else {}

scene = bpy.context.scene
EN = (-1.46, 0.96, 1.51, 1.98); TOP = 0.70              # plateau de l'enfilade
FZ = TOP + sac.FOOT                                     # le sac repose sur ses pieds
for o in list(bpy.data.objects):                        # l'ancien sac sort de la scène
    if o.name.split(".")[0] in ("Sac_Fermoir", "attache_g", "attache_d", "couvercle", "couvercle_cuir", "couvercle_tranche", "sac_cuir",
                                "sac_doublure", "sac_laiton", "sac_metal", "sac_tranche", "Bandouliere", "Boucle"):
        bpy.data.objects.remove(o)
coll = bpy.data.collections.get("Sac_photo")
if not coll:
    coll = bpy.data.collections.new("Sac_photo"); scene.collection.children.link(coll)
chair = list(bpy.data.collections["Chaise_Aplomb"].objects)


def at(x, y, z, yaw, tilt=None):
    m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(yaw), 4, "Z")
    return m @ tilt if tilt else m


# assise de la chaise : hauteur lue sur le maillage
def seat():
    c = bpy.data.objects["Chaise_Aplomb"].matrix_world
    dg = bpy.context.evaluated_depsgraph_get(); zs = []
    for dx in (-.1, -.05, 0, .05, .1):
        for dy in (-.05, 0, .05):
            hit, loc, *_ = scene.ray_cast(dg, c @ Vector((dx, dy, 0.60)), Vector((0, 0, -1)))
            if hit: zs.append(loc.z)
    return max(zs)


couche = Matrix.Translation((0, 0, 0)) @ Matrix.Rotation(math.radians(-90), 4, "X")     # sac couché sur le dos
# pose : matrice, réglages de la sangle, ouverture du couvercle, chaise visible
POSES = {
    "devant": dict(m=at(0.42, 1.745, FZ, -18), sim=dict(lean=1.0)),
    "droite": dict(m=at(0.40, 1.745, FZ, 24), sim=dict(lean=1.0)),
    "face": dict(m=at(0.42, 1.70, FZ, 4), sim=dict(lean=-1.2)),
    "posee": dict(m=at(0.42, 1.83, FZ, -20), sim=dict(lean=1.0)),
    "dos": dict(m=at(0.42, 1.74, FZ, 160), sim=dict(lean=0.9)),
    "profil": dict(m=at(0.40, 1.75, FZ, -72), sim=dict(lean=0.9)),
    "ouvert": dict(m=at(0.42, 1.80, FZ, -14), sim=dict(lean=1.0, lid=False), lid=112),
    "suspendu": dict(m=at(0.16, 2.0 - sac.D / 2 - 0.006, 0.80, 0), hang=0.45),
    "couche": dict(m=at(0.40, 1.80, TOP + sac.D / 2 + 0.004, -20, couche), hang=0.45, patere=False),   # sangle tendue derrière le sac, hors champ
    "chaise": dict(chair=True, sim=dict(lean=1.1)),
}
# vue : pose, caméra et cible dans le repère du sac debout (mètres), focale, diaphragme
VIEWS = {
    "scene-sac": ("devant", (0.62, -2.05, 0.30), (0.0, 0, 0.02), 105, 4),
    "sac-trois-quarts": ("droite", (-0.75, -1.35, 0.42), (0.0, 0, 0.035), 90, 5.6),
    "sac-face": ("face", (0.0, -1.75, 0.20), (0, 0, 0.085), 112, 5.6),
    "sac-anse-nouee": ("posee", (0.42, -1.25, 0.50), (-0.015, -0.03, 0.065), 84, 5.6),
    "sac-profil": ("profil", (1.25, -0.28, 0.34), (0.0, -0.07, 0.075), 78, 5.6),
    "sac-dos": ("dos", (0.35, 1.25, 0.34), (0, 0, 0.08), 92, 5.6),
    "sac-porte-face": ("suspendu", (0.32, -1.75, 0.26), (0, 0, 0.265), 84, 5.6),
    "sac-ouvert": ("ouvert", (0.55, -1.05, 0.62), (-0.03, -0.01, 0.125), 80, 5.6),
    "sac-ouvert-cote": ("ouvert", (-0.36, -0.40, 0.66), (0.0, 0.03, 0.14), 62, 8),
    "sac-fond": ("couche", (0.26, -0.50, -0.95), (0.005, -0.028, 0.03), 92, 8),
    "sac-chaise": ("chaise", (0.95, -1.45, 0.52), (0, 0, 0.04), 74, 4),
    "sac-detail-grain": ("face", (-0.16, -0.40, 0.20), (-0.055, -0.05, 0.100), 100, 11),
    "sac-detail-doublure": ("ouvert", (0.16, -0.30, 0.44), (0.055, 0.0, 0.125), 85, 11),
    "sac-detail-charniere": ("dos", (0.23, 0.42, 0.29), (0.080, 0.055, 0.146), 100, 11),
    "sac-detail-cote": ("suspendu", (-0.50, -0.26, 0.25), (-0.135, -0.005, 0.120), 95, 8),
    "sac-detail-passant": ("suspendu", (-0.46, -0.24, 0.42), (-0.095, 0, 0.330), 90, 8),
    # vues de la chaise où le sac apparaît
    "scene-ensemble": ("devant", "Cam_01_ensemble"),
    "scene-chaise-sac": ("devant", "Cam_13_chaise_vers_sac"),
}


def place(name):
    ps = POSES[name]
    for o in list(coll.objects): bpy.data.objects.remove(o)
    if name == "chaise":
        c = bpy.data.objects["Chaise_Aplomb"].matrix_world
        pos = c @ Vector((0.0, -0.01, 0)); z = seat()
        ps["m"] = at(pos.x, pos.y, z + sac.FOOT - 0.001, -28 + 8)
        box, tz, fr = (-0.225, 0.225, -0.225, 0.17), z, Matrix.LocRotScale(Vector((c.translation.x, c.translation.y, 0)), c.to_quaternion(), None)
    else:
        box, tz, fr = EN, TOP, None
    m = ps["m"]
    if "hang" in ps:
        pts = sac.hang_path(ps["hang"])
    if "hang" in ps and ps.get("patere", True):
        mat = bpy.data.materials["Metal_noir_mat"]                 # patère : une tige noire plantée dans le mur
        import bmesh
        bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=48, radius1=0.009, radius2=0.009, depth=0.10)
        me = bpy.data.meshes.new("Patere"); bm.to_mesh(me); bm.free(); me.materials.append(mat)
        o = bpy.data.objects.new("Patere", me); coll.objects.link(o); o.rotation_euler = (math.pi / 2, 0, 0)
        t = m @ Vector((0, 0, sac.H + ps["hang"])); o.location = (t.x, 2.0 - 0.05, t.z)
        bv = o.modifiers.new("Arrondi", "BEVEL"); bv.width, bv.segments = 0.0015, 3
    if "sim" in ps:
        key = name + json.dumps([[round(v, 5) for r in m for v in r], box, ps["sim"]])
        if key not in cache:
            cache[key] = [list(v) for v in sac.simulate(m, tz, box, frame=fr, **ps["sim"])]
            json.dump(cache, open(CACHE, "w"))
        pts = [Vector(v) for v in cache[key]]
    sac.build(m, coll, pts, ps.get("lid", 0))
    return m


scene.render.resolution_x, scene.render.resolution_y = 1600, 2000
scene.render.resolution_percentage = 40 if DRAFT else 100
scene.cycles.samples = 32 if DRAFT else 192
cp = bpy.context.preferences.addons["cycles"].preferences      # OptiX, comme dans build_scene.py
cp.compute_device_type = "OPTIX"; cp.refresh_devices()
for d in cp.devices: d.use = d.type == "OPTIX"
scene.cycles.device = "GPU"

current = None
for name, v in sorted(VIEWS.items(), key=lambda kv: list(POSES).index(kv[1][0])):
    if only and name not in only: continue
    if v[0] != current:
        M = place(v[0]); current = v[0]
    if isinstance(v[1], str):
        cam = bpy.data.objects[v[1]]; show = True
    else:
        show = v[0] == "chaise"
        cd = bpy.data.cameras.new(name); cam = bpy.data.objects.new(name, cd); coll.objects.link(cam)
        loc, tgt = M @ Vector(v[1]), M @ Vector(v[2])
        cd.lens, cd.sensor_width, cd.clip_start = v[3], 36, 0.02
        cd.dof.use_dof, cd.dof.aperture_fstop, cd.dof.focus_distance = True, v[4], (loc - tgt).length
        cam.location = loc; cam.rotation_euler = (tgt - loc).to_track_quat("-Z", "Y").to_euler()
    for o in chair: o.hide_render = not show
    scene.camera = cam
    scene.render.filepath = os.path.join(OUT, name + ".png")
    bpy.ops.render.render(write_still=True)
    print("RENDU", name, flush=True)
if "--enregistrer" in args:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.path.dirname(HERE), "shoot_sac.blend"), copy=True)
