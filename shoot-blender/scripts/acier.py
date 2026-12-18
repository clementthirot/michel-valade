# Structure en acier de la chaise, reconstruite en barre carrée d'après les axes mesurés sur le modèle Tripo.
# Le cuir reste celui de Tripo ; on retire seulement les faces du tube d'origine, bosselé.
# Repère de la chaise : x vers la droite, avant = -y, z vers le haut, sol à z = 0.
import math
import bpy
import bmesh
import numpy as np
from mathutils import Vector

HALF = 0.006           # barre carrée de 12 mm
# Le modèle Tripo fait 1 m de haut par convention : on le ramène aux cotes provisoires de Clément,
# 45 (largeur) x 85 (hauteur) x 45 cm (profondeur). Les points ci-dessous sont dans l'échelle Tripo.
SIZE = (0.45, 0.45, 0.85)
TRIPO_SIZE = (0.4302, 0.5449, 1.0)
SCALE = tuple(a / b for a, b in zip(SIZE, TRIPO_SIZE))
BEVEL = 0.0011         # arêtes adoucies
LOW = 0.119            # hauteur du cadre bas
CAP = 0.024            # embouts en caoutchouc

V = Vector
LEGS_FRONT = {          # pied avant, pliage, longeron d'assise jusqu'au montant arrière
    "G": [V((-0.1982, -0.2632, 0.004)), V((-0.1990, -0.2500, 0.4455)), V((-0.1978, 0.1735, 0.4570))],
    "D": [V((0.2040, -0.2632, 0.004)), V((0.2012, -0.2480, 0.4430)), V((0.1980, 0.1760, 0.4565))],
}
POSTS = {               # pied arrière, cassure au niveau de l'assise, haut du dossier
    "G": [V((-0.2012, 0.2310, 0.004)), V((-0.1968, 0.1725, 0.4600)), V((-0.1988, 0.2372, 0.9900))],
    "D": [V((0.2022, 0.2275, 0.004)), V((0.1980, 0.1752, 0.4600)), V((0.1996, 0.2452, 0.9900))],
}

# passants en cuir autour de l'acier, mesurés sur Tripo : chemin, segment, début, fin le long de la barre,
# débord extérieur, puis étendue basse et haute (verticale pour l'assise, avant-arrière pour le dossier)
LOOPS = [(LEGS_FRONT["G"], 1, 0.052, 0.104, 0.0150, -0.0106, 0.0134), (LEGS_FRONT["G"], 1, 0.148, 0.196, 0.0145, -0.0121, 0.0165),
         (LEGS_FRONT["G"], 1, 0.264, 0.312, 0.0150, -0.0100, 0.0165), (LEGS_FRONT["D"], 1, 0.072, 0.116, 0.0130, -0.0118, 0.0110),
         (LEGS_FRONT["D"], 1, 0.168, 0.220, 0.0134, -0.0125, 0.0122), (LEGS_FRONT["D"], 1, 0.272, 0.320, 0.0136, -0.0118, 0.0110),
         (POSTS["G"], 1, 0.384, 0.452, 0.0145, -0.0115, 0.0120), (POSTS["D"], 1, 0.360, 0.428, 0.0145, -0.0100, 0.0125)]


def _s(p):
    return V((p.x * SCALE[0], p.y * SCALE[1], p.z * SCALE[2]))


def _at(path, z):
    """Point du premier segment d'un pied à la hauteur z."""
    a, b = path[0], path[1]
    return a.lerp(b, (z - a.z) / (b.z - a.z))


def axes():
    """Liste (nom, points, rayon de pliage)."""
    out = [("Pied_avant_" + k, p, 0.020) for k, p in LEGS_FRONT.items()]
    out += [("Montant_arriere_" + k, p, 0.0) for k, p in POSTS.items()]
    fl, fr = _at(LEGS_FRONT["G"], LOW), _at(LEGS_FRONT["D"], LOW)
    bl, br = _at(POSTS["G"], LOW), _at(POSTS["D"], LOW)
    # cadre bas ramené à l'horizontale
    out += [("Barre_avant", [fl, fr], 0), ("Barre_arriere", [bl, br], 0),
            ("Barre_gauche", [fl, bl], 0), ("Barre_droite", [fr, br], 0)]
    return out


def _round(pts, r, steps=10):
    """Remplace l'angle du milieu par un arc de rayon r (pliage de la barre)."""
    if r <= 0 or len(pts) < 3:
        return pts
    a, b, c = pts
    u, v = (a - b).normalized(), (c - b).normalized()
    ang = u.angle(v)
    t = r / math.tan(ang / 2)
    ctr = b + (u + v).normalized() * (r / math.sin(ang / 2))
    s, e = b + u * t - ctr, b + v * t - ctr
    w = s.angle(e)
    arc = [ctr + (s * math.sin((1 - k / steps) * w) + e * math.sin(k / steps * w)) / math.sin(w) for k in range(steps + 1)]
    return [a] + arc + [c]


def _bar(name, pts, mat, coll, parent, across):
    """Balaye un carré chanfreiné ; across = direction d'une des faces."""
    c, b = HALF, HALF - BEVEL
    prof = [(c, -b), (c, b), (b, c), (-b, c), (-c, b), (-c, -b), (-b, -c), (b, -c)]
    vs, fs = [], []
    n = len(pts)
    for i, p in enumerate(pts):
        d0 = (pts[i] - pts[i - 1]).normalized() if i else (pts[1] - pts[0]).normalized()
        d1 = (pts[i + 1] - pts[i]).normalized() if i < n - 1 else d0
        t = (d0 + d1).normalized()
        k = 1 / max(0.3, t.dot(d0))             # onglet : section constante dans les angles
        s = (across - t * across.dot(t)).normalized()
        m = t.cross(s).normalized()
        vs += [p + s * x + m * (y * k) for x, y in prof]
    for i in range(n - 1):
        for j in range(8):
            a, b2 = i * 8 + j, i * 8 + (j + 1) % 8
            fs.append((a, b2, b2 + 8, a + 8))
    fs += [tuple(reversed(range(8))), tuple((n - 1) * 8 + j for j in range(8))]
    me = bpy.data.meshes.new(name)
    me.from_pydata(vs, [], fs)
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.materials.append(mat)
    me.set_sharp_from_angle(angle=math.radians(12))     # faces planes, arêtes nettes
    o = bpy.data.objects.new("Acier_" + name, me)
    coll.objects.link(o)
    o.parent = parent
    return o


def steel():
    m = bpy.data.materials.new("Acier_brosse")
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.74, 0.735, 0.725, 1)
    b.inputs["Metallic"].default_value = 1.0
    tc = n.new("ShaderNodeTexCoord")
    nz = n.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 55; nz.inputs["Detail"].default_value = 6
    l.new(tc.outputs["Object"], nz.inputs["Vector"])
    r = n.new("ShaderNodeMapRange"); r.inputs["To Min"].default_value = 0.15; r.inputs["To Max"].default_value = 0.29
    l.new(nz.outputs["Fac"], r.inputs["Value"]); l.new(r.outputs["Result"], b.inputs["Roughness"])
    return m


def rubber():
    m = bpy.data.materials.new("Caoutchouc_noir")
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.012, 0.012, 0.013, 1)
    b.inputs["Roughness"].default_value = 0.55
    return m


def leather():
    m = bpy.data.materials.new("Cuir_passants")
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.0150, 0.0125, 0.0145, 1)     # moyenne de la texture Tripo
    b.inputs["Roughness"].default_value = 0.55
    e = bpy.data.materials.new("Cuir_tranche")
    b = e.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.045, 0.026, 0.018, 1)         # chant brut, brun
    b.inputs["Roughness"].default_value = 0.8
    return m, e


def _ring(x0, x1, y0, y1, r):
    return [(cx + r * math.cos(math.radians(w0 + q * 15)), cy + r * math.sin(math.radians(w0 + q * 15)))
            for cx, cy, w0 in ((x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180), (x1 - r, y0 + r, 270))
            for q in range(7)]


def _sleeves(coll, parent):
    """Passants nets : une bande de cuir de 2,6 mm repliée autour de la barre."""
    ml, me_ = leather()
    th = 0.0026
    for path, k, s0, s1, out, lo, hi in LOOPS:
        t0 = (path[k + 1] - path[k]).normalized()
        p0, p1 = _s(path[k] + t0 * s0), _s(path[k] + t0 * s1)
        t = (p1 - p0).normalized()
        x = V((1 if p0.x > 0 else -1, 0, 0)); x = (x - t * t.dot(x)).normalized()
        rail = abs(t.y) > abs(t.z)
        y = V((0, 0, 1)) if rail else V((0, 1, 0)); y = (y - t * t.dot(y)).normalized()
        f = SCALE[2] if rail else SCALE[1]
        box = (-0.0095, out * 0.95, min(lo * f, -HALF - th - 0.0003), max(hi * f, HALF + th + 0.0003))
        o_, i_ = _ring(*box, 0.0055), _ring(box[0] + th, box[1] - th, box[2] + th, box[3] - th, 0.0029)
        n = len(o_)
        L = (p1 - p0).length
        vs = []
        # chant légèrement adouci : 4 anneaux extérieurs, 2 intérieurs
        rows = [(i_, 0.0), (o_, 0.0), (o_, L), (i_, L)]
        for ring, s in rows:
            vs += [p0 + t * s + x * u + y * v for u, v in ring]
        fs = [(j * n + i, j * n + (i + 1) % n, ((j + 1) % 4) * n + (i + 1) % n, ((j + 1) % 4) * n + i)
              for j in range(4) for i in range(n)]
        me = bpy.data.meshes.new("Passant")
        me.from_pydata(vs, [], fs)
        me.materials.append(ml); me.materials.append(me_)
        for q, p in enumerate(me.polygons):
            p.use_smooth = True
            p.material_index = 1 if q // n in (0, 2) else 0
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        o = bpy.data.objects.new("Passant", me)
        coll.objects.link(o)
        o.parent = parent
        bv = o.modifiers.new("Arrondi", "BEVEL")
        bv.width = 0.0005; bv.segments = 2; bv.limit_method = "ANGLE"; bv.angle_limit = math.radians(60); bv.harden_normals = True


def build(coll, parent):
    _sleeves(coll, parent)
    ms, mr = steel(), rubber()
    for name, pts, r in axes():
        across = V((0, 0, 1)) if name.startswith("Barre") else V((1, 0, 0))
        _bar(name, _round([_s(p) for p in pts], r), ms, coll, parent, across)
    for k, p in list(LEGS_FRONT.items()) + list(POSTS.items()):
        me = bpy.data.meshes.new("Embout")
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=40, radius1=0.0098, radius2=0.0092, depth=CAP)
        bm.to_mesh(me); bm.free()
        me.materials.append(mr)
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        me.set_sharp_from_angle(angle=math.radians(50))
        o = bpy.data.objects.new("Embout", me)
        coll.objects.link(o)
        o.parent = parent
        o.location = _at([_s(q) for q in p], CAP / 2)
        bv = o.modifiers.new("Arrondi", "BEVEL"); bv.width = 0.002; bv.segments = 3


def strip_tripo_tubes(obj, to_chair):
    """Retire du maillage Tripo les faces du tube d'origine. to_chair : matrice objet -> repère chaise."""
    me = obj.data
    n = len(me.vertices)
    co = np.empty(n * 3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
    M = np.array(to_chair)
    P = co @ M[:3, :3].T + M[:3, 3]
    # canal métal de la texture, par sommet
    nl = len(me.loops)
    lv = np.empty(nl, np.int32); me.loops.foreach_get("vertex_index", lv)
    uv = np.empty(nl * 2, np.float32); me.uv_layers[0].data.foreach_get("uv", uv); uv = uv.reshape(-1, 2)
    img = [x.image for x in me.materials[0].node_tree.nodes if x.type == "TEX_IMAGE" and x.image.name.startswith("ORM")][0]
    W, H = img.size
    px = np.empty(W * H * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(H, W, 4)
    met = np.zeros(n, np.float32)
    met[lv] = px[(uv[:, 1] % 1 * (H - 1)).astype(int), (uv[:, 0] % 1 * (W - 1)).astype(int), 2]
    dist = np.full(n, 9.0, np.float32)
    for _, pts, r in axes():
        pts = _round(pts, r)
        for a, b in zip(pts, pts[1:]):
            a, b = np.array(a), np.array(b)
            d = b - a
            t = np.clip((P - a) @ d / (d @ d), 0, 1)
            dist = np.minimum(dist, np.linalg.norm(P - a - t[:, None] * d, axis=1))
    z = P[:, 2]
    bare = (z < 0.36) | ((z > 0.475) & (z < 0.79))          # zones sans cuir : on enlève tout
    # au bord de l'assise et du dossier : on coupe franc côté extérieur, et on garde le cuir côté intérieur
    inloop = np.zeros(n, bool); outer = np.zeros(n, bool)
    for path, k in ((LEGS_FRONT["G"], 1), (LEGS_FRONT["D"], 1), (POSTS["G"], 1), (POSTS["D"], 1)):
        a, b = np.array(path[k]), np.array(path[k + 1])
        d = b - a; L = np.linalg.norm(d); d = d / L
        s = (P - a) @ d
        q = P - a - s[:, None] * d
        rad = np.linalg.norm(q, axis=1)
        sx = np.sign(a[0])
        outer |= (rad < 0.0135) & (s > 0) & (s < L) & (q[:, 0] * sx > -0.004)
        for pp, kk, s0, s1, *_ in LOOPS:
            if pp is path and kk == k:
                inloop |= (rad < 0.030) & (s > s0 - 0.003) & (s < s1 + 0.003) & (q[:, 0] * sx > -0.0065)
    tube = inloop | outer | ((dist < 0.0095) & (met > 0.5)) | (dist < 0.0068)
    kill = bare | tube
    bm = bmesh.new(); bm.from_mesh(me)
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.nonzero(kill)[0]], context="VERTS")
    # restes du tube : petits morceaux entièrement collés à l'axe (le cuir est lui aussi en îlots, on n'y touche pas)
    keep = np.nonzero(~kill)[0]
    bm.verts.index_update(); bm.verts.ensure_lookup_table()
    kd, km = dist[keep], met[keep]
    seen, crumbs = set(), []
    for v in bm.verts:
        if v in seen:
            continue
        isl, st = [], [v]
        seen.add(v)
        while st:
            q = st.pop(); isl.append(q)
            for e in q.link_edges:
                w = e.other_vert(q)
                if w not in seen:
                    seen.add(w); st.append(w)
        ids = [w.index for w in isl]
        if kd[ids].max() < 0.0125 and (len(isl) < 60 or km[ids].mean() > 0.15):
            crumbs += isl
    bmesh.ops.delete(bm, geom=crumbs, context="VERTS")
    left = len(bm.verts)
    # mise aux cotes, dans le repère de la chaise
    T = to_chair
    Ti = T.inverted()
    for v in bm.verts:
        v.co = Ti @ _s(T @ v.co)
    bm.to_mesh(me); bm.free()
    return n, left
