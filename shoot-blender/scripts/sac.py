# Sac Fermoir pour les photos : construit aux vraies cotes (28 x 11,5 x 17 cm) d'après les photos de Clément.
# Volume en haricot, creux au DOS (côté charnières), façade bombée ; coutures, jonc, couvercle à tranche noire,
# charnières en cuir à deux rivets, bandoulière cousue sur les côtés avec passant, rivet et trous.
# Les images du cuir et de la doublure viennent du modèle du site (public/models/bag.glb).
# Repère du sac : x = largeur, -y = façade, z = haut, z = 0 sous le corps (les pieds descendent à -FOOT).
import math, os
import bpy
import numpy as np
from mathutils import Matrix, Vector

W, D, HT = 0.28, 0.115, 0.17          # cotes réelles, couvercle compris, pieds non compris
LID, GAP = 0.0055, 0.0040             # épaisseur du couvercle, jour sous le couvercle
H = HT - LID - GAP                    # hauteur du corps
FOOT = 0.006
T = 0.0030                            # épaisseur de la paroi
SEAM_X = 0.098                        # les deux coutures verticales de la façade
TILE_U, TILE_V = 0.050, 0.062         # taille d'une tuile de grain (étiré en hauteur, comme sur les photos)
N = 2000
SW, ST = 0.018, 0.0036                # bandoulière : largeur, épaisseur
RMIN = 0.026                          # rayon de pliure minimal de la sangle
SEWN = 0.062                          # longueur cousue sur le côté
PITCH = 0.0033                        # pas des points de couture
FAR = 50.0                            # « loin de toute couture » (mm)


# ------------------------------------------------------------------ contour
def _outline(web):
    t = np.linspace(0, 2 * np.pi, 20000, endpoint=False)
    p = 2.25
    x = np.sign(np.cos(t)) * np.abs(np.cos(t)) ** (2 / p)
    y = np.sign(np.sin(t)) * np.abs(np.sin(t)) ** (2 / p)
    y = np.where(y > 0, y * 1.0 - 0.52 * np.exp(-(x / 0.46) ** 2) * np.clip(y, 0, 1) ** 0.5, y * 0.92)
    x = x * W / 2
    y = (y - (y.max() + y.min()) / 2) * D / (y.max() - y.min())
    P = np.stack([x, y], 1)
    # départ du tour sur la couture gauche de la façade : le raccord de la texture y est caché
    front = np.where(y < 0)[0]
    k = front[np.argmin(np.abs(x[front] + SEAM_X))]
    P = np.roll(P, -k, 0)
    Q = np.vstack([P, P[:1]])
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]
    u = np.linspace(0, s[-1], N + 1)
    if web:      # peu de points, resserrés sur les deux coutures de la façade
        f = np.where(Q[:, 1] < 0)[0]
        s1 = s[f[np.argmin(np.abs(Q[f, 0] - SEAM_X))]]
        near = np.arange(-0.0045, 0.00451, 0.0005)
        u = np.linspace(0, s[-1], 260)
        u = u[(np.abs(u - s1) > 0.005) & (u > 0.005) & (u < s[-1] - 0.005)]
        u = np.unique(np.r_[0, near[near > 1e-6], s1 + near, s[-1] + near[near < -1e-6], s[-1], u])
    return np.c_[np.interp(u, s, Q[:, 0]), np.interp(u, s, Q[:, 1])], u


def prepare(web=False):
    """Calcule le contour et ses normales ; web=True : maillage léger pour le modèle 3D du site (sac_web.py)."""
    global P0, S, PER, NRM, N, _front, _back, S_SEAM, HINGE_X, HINGE_Y, WEB
    WEB = web
    P0, S = _outline(web)                 # N + 1 points, le dernier = le premier
    N = len(S) - 1
    PER = S[-1]
    d = np.roll(P0[:-1], -1, 0) - np.roll(P0[:-1], 1, 0)
    n = np.stack([d[:, 1], -d[:, 0]], 1)
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    NRM = np.vstack([n, n[:1]])
    _front = np.where(P0[:-1, 1] < 0)[0]
    S_SEAM = [0.0, S[_front[np.argmin(np.abs(P0[_front, 0] - SEAM_X))]]]
    _back = np.where(P0[:-1, 1] > 0)[0]
    HINGE_X = abs(P0[_back[np.argmax(P0[_back, 1])], 0])
    HINGE_Y = P0[_back, 1].max()


prepare()


def ring(off=0.0):
    return P0 + NRM * (off if np.isscalar(off) else np.asarray(off)[:, None])


def seam_relief():
    """Pincement des coutures verticales : un trait creux, deux bourrelets, deux lignes de points enfoncées."""
    r = np.zeros(N + 1)
    for s0 in S_SEAM:
        d = np.abs((S - s0 + PER / 2) % PER - PER / 2)
        r += -0.0010 * np.exp(-(d / 0.0005) ** 2) + 0.0007 * np.exp(-((d - 0.0014) / 0.0010) ** 2) \
             - 0.0003 * np.exp(-((d - 0.0029) / 0.0005) ** 2)
    return r


def soft(z):
    """Le cuir n'est jamais parfaitement tendu : ondulation lente de moins d'un millimètre."""
    a = S / PER * 2 * np.pi
    k = math.sin(math.pi * min(max(z / H, 0), 1)) ** 0.7
    return k * (0.0007 * np.sin(3 * a + 1.1 + 9 * z) + 0.0005 * np.sin(5 * a + 0.4 - 14 * z) + 0.0003 * np.sin(11 * a + 22 * z) - 0.0012)


# ------------------------------------------------------------------ outils de maillage
def _mesh(name, V, F, UV, mat, root, coll, sharp=40, parent=None, couture=None):
    """couture = (double, simple) : deux jeux d'UV lus par src/scripts/stitching.ts pour le relief des points sur le site.
    Par sommet : distance à la couture en mm (FAR = aucune), position en nombre de points."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(map(float, v)) for v in V], [], F)
    uvl = me.uv_layers.new(name="UVMap")
    idx = np.empty(len(me.loops), dtype=np.int32)
    me.loops.foreach_get("vertex_index", idx)
    uvl.data.foreach_set("uv", np.asarray(UV, dtype=np.float32)[idx].ravel())
    if WEB and mat.name == "Sac_cuir":
        far = np.full((len(V), 2), FAR)
        for k, nm in enumerate(("Couture_double", "Couture_simple")):
            a = far if couture is None or couture[k] is None else np.asarray(couture[k], dtype=np.float32)
            me.uv_layers.new(name=nm).data.foreach_set("uv", np.asarray(a, dtype=np.float32)[idx].ravel())
        me.uv_layers.active_index = 0
    me.materials.append(mat)
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    if sharp:
        me.set_sharp_from_angle(angle=math.radians(sharp))
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    o.matrix_world = root
    return o


def _sweep(rows, uvs):
    """Rangées de N + 1 points -> quads, normale vers l'extérieur quand les rangées montent."""
    n = len(rows[0]); V = np.vstack(rows); UV = np.vstack(uvs); F = []
    for r in range(len(rows) - 1):
        a = r * n
        F += [(a + i, a + i + 1, a + n + i + 1, a + n + i) for i in range(n - 1)]
    return V, F, UV


def _wall(name, prof, mat, root, coll, inner=False, tu=None, tv=None, deform=None, couture=False):
    tu, tv = tu or TILE_U, tv or TILE_V
    rows, uvs, acc, last = [], [], 0.0, None
    for off, z in prof:
        o = np.full(N + 1, float(off))
        if deform is not None:
            o = o + deform(z)
        rows.append(np.c_[ring(o), np.full(N + 1, z)])
        if last:
            acc += math.hypot(off - last[0], z - last[1])
        last = (off, z)
        uvs.append(np.c_[S / tu, np.full(N + 1, acc / tv)])
    V, F, UV = _sweep(rows, uvs)
    cout = None
    if couture:      # les deux coutures de la façade, et la ligne de points sous l'ourlet
        # signe opposé d'une couture à l'autre : la distance reste continue à mi-chemin
        d = np.stack([sg * ((S - s0 + PER / 2) % PER - PER / 2) for sg, s0 in zip((1, -1), S_SEAM)]); d = d[np.argmin(np.abs(d), 0), np.arange(N + 1)]
        d = np.clip(d * 1000, -FAR, FAR)
        cout = (np.vstack([np.c_[d, np.full(N + 1, (z - 0.006) / PITCH)] for _, z in prof]),
                np.vstack([np.c_[np.full(N + 1, min((H - 0.0078 - z) * 1000, FAR)), S / PITCH] for _, z in prof]))
    return _mesh(name, V, [f[::-1] for f in F] if inner else F, UV, mat, root, coll, couture=cout)


def _disc(name, off, zf, mat, root, coll, up=True, tile=None, edge=None):
    """Surface pleine à l'intérieur du contour ; zf(r) = hauteur selon la distance au centre (0 à 1)."""
    P = ring(off); c = np.array([0.0, (P[:, 1].min() + P[:, 1].max()) / 2 - 0.008])
    rows, uvs = [], []
    for r in np.linspace(1, 0.004, 9 if WEB else 40):
        q = c + (P - c) * r
        rows.append(np.c_[q, np.full(N + 1, zf(r))]); uvs.append(q / np.array(tile or (TILE_U, TILE_V)))
    V, F, UV = _sweep(rows, uvs)
    cout = None
    if edge is not None:      # ligne de points à `edge` du bord
        Q = V[:, :2]; dm = np.full(len(Q), 1e9)
        for a, b in zip(P0[:-1], P0[1:]):
            ab = b - a; t = np.clip((Q - a) @ ab / (ab @ ab), 0, 1)
            dm = np.minimum(dm, np.linalg.norm(Q - a - t[:, None] * ab, axis=1))
        cout = (None, np.c_[(dm - edge) * 1000, np.tile(S / PITCH, len(rows))])
    return _mesh(name, V, F if up else [f[::-1] for f in F], UV, mat, root, coll, couture=cout)


def _stitches(name, lines, mat, root, coll, r=0.00036, length=0.0025, pitch=PITCH):
    """Points de fil : petits fuseaux posés dans le cuir. lines = [(points, normales[, abscisses])] en 3D, repère du sac."""
    if WEB: r, length = r * 1.15, 0.0027      # un peu plus présents : sur le site le sac est vu de plus loin
    V, F = [], []
    for pts, nrm, *ab in lines:
        pts, nrm = np.asarray(pts, float), np.asarray(nrm, float)
        s = ab[0] if ab else np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
        for c in np.arange(pitch / 2, s[-1] - pitch / 3, pitch):
            at = lambda u, A: np.array([np.interp(u, s, A[:, k]) for k in range(3)])
            nn = at(c, nrm); nn /= np.linalg.norm(nn)
            tg = at(c + length / 2, pts) - at(c - length / 2, pts); tg /= np.linalg.norm(tg) + 1e-12
            sd = np.cross(nn, tg); sd /= np.linalg.norm(sd) + 1e-12
            b0 = len(V)
            prof = ((-0.5, 0.6, -0.9), (0, 1.1, 0.5), (0.5, 0.6, -0.9)) if WEB else ((-0.5, 0.55, -0.9), (-0.36, 1.0, 0.1), (0, 1.05, 0.45), (0.36, 1.0, 0.1), (0.5, 0.55, -0.9))
            m = 4 if WEB else 6
            for f, k, h in prof:
                q = at(c + f * length, pts) + nn * h * r
                for a in range(m):
                    an = a * 2 * math.pi / m
                    V.append(q + (sd * math.cos(an) + nn * math.sin(an)) * r * k)
            for j in range(len(prof) - 1):
                for a in range(m):
                    F.append((b0 + j * m + a, b0 + j * m + (a + 1) % m, b0 + j * m + m + (a + 1) % m, b0 + j * m + m + a))
    return _mesh(name, V, F, np.zeros((len(V), 2)), mat, root, coll, sharp=0)


def _strip(name, pts, side, width, thick, mat, root, coll, ends=(True, True), inset=0.0019, stitch=None, uv0=0.0):
    """Lanière de cuir cousue le long d'une courbe ; ends : bout arrondi (True) ou droit (False)."""
    pts, side = np.asarray(pts, float), np.asarray(side, float)
    s0 = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
    L = s0[-1]
    hw = width / 2
    e = hw * (1 - np.cos(np.linspace(0, math.pi / 2, 16)))
    g = np.unique(np.r_[e if ends[0] else [0, 0.0006], np.linspace(hw if ends[0] else 0.0012, L - (hw if ends[1] else 0.0012), max(int(L / 0.002), 6)), L - (e if ends[1] else np.array([0, 0.0006]))])
    g = g[np.r_[True, np.diff(g) > 1e-6]]
    at = lambda u, A: np.stack([np.interp(u, s0, A[:, k]) for k in range(3)], 1)
    C, Sd = at(g, pts), at(g, side)
    Tg = np.gradient(C, g, axis=0); Tg /= np.linalg.norm(Tg, axis=1, keepdims=True)
    Sd -= Tg * np.sum(Sd * Tg, 1, keepdims=True); Sd /= np.linalg.norm(Sd, axis=1, keepdims=True)
    Nn = np.cross(Sd, Tg)
    w = np.full(len(g), hw)
    if ends[0]: w = np.minimum(w, np.sqrt(np.clip(hw ** 2 - np.clip(hw - g, 0, None) ** 2, 1e-9, None)))
    if ends[1]: w = np.minimum(w, np.sqrt(np.clip(hw ** 2 - np.clip(hw - (L - g), 0, None) ** 2, 1e-9, None)))
    h = thick / 2; nt = 0.00035; rd = 0.0007
    V, UV, F, across = [], [], [], []
    for i in range(len(g)):
        ww = w[i]; r_ = min(rd, ww * 0.5); nn_ = min(nt, ww * 0.4); li = max(ww - inset, 0)
        sec = [(-ww + r_, h), (-li, h * 0.93), (-li * 0.6, h * 1.04), (0, h * 1.07), (li * 0.6, h * 1.04), (li, h * 0.93), (ww - r_, h), (ww - r_ * .25, h * .78),
               (ww, h * 0.4), (ww - nn_, 0), (ww, -h * 0.4), (ww - r_ * .25, -h * .78),
               (ww - r_, -h), (0, -h), (-ww + r_, -h), (-ww + r_ * .25, -h * .78), (-ww, -h * 0.4), (-ww + nn_, 0), (-ww, h * 0.4), (-ww + r_ * .25, h * .78)]
        for a, b in sec:
            across.append(a); V.append(C[i] + Sd[i] * a + Nn[i] * b); UV.append(((a + (0.03 if b < 0 else 0)) / TILE_U, (uv0 + g[i] + b) / TILE_V))
    k = len(sec)
    for i in range(len(g) - 1):
        for a in range(k):
            F.append((i * k + a, (i + 1) * k + a, (i + 1) * k + (a + 1) % k, i * k + (a + 1) % k))
    F.append(tuple(range(k))); F.append(tuple((len(g) - 1) * k + a for a in range(k))[::-1])
    cout = None
    if stitch:
        a = np.clip(w - inset, 0, None); keep = (g > inset) & (g < L - inset)
        ln = C + Sd * a[:, None]; ph = np.r_[0, np.cumsum(np.linalg.norm(np.diff(ln, axis=0), axis=1))]
        ph = (ph - ph[np.argmax(keep)]) / PITCH
        cout = (None, np.c_[(inset - (np.repeat(w, k) - np.abs(np.array(across)))) * -1000, np.repeat(ph, k)])
    o = _mesh(name, V, F, UV, mat, root, coll, sharp=55, couture=cout)
    if stitch:
        lines = []
        for face in (1, -1):
            hh = h * (0.95 if face > 0 else 1.0)
            for sg in (-1, 1):
                a = np.clip(w - inset, 0, None)
                keep = (g > inset) & (g < L - inset)
                lines.append(((C + Sd * (a * sg)[:, None] + Nn * face * hh)[keep], (Nn * face)[keep]))
            for k, e_ in ((np.argmin(np.abs(g - inset)), ends[0]), (np.argmin(np.abs(g - L + inset)), ends[1])):
                if not e_:                                   # bout droit : une ligne de points en travers
                    u = np.linspace(-hw + inset, hw - inset, 8)[:, None]
                    lines.append((C[k] + Sd[k] * u + Nn[k] * face * hh, np.repeat((Nn[k] * face)[None], 8, 0)))
        _stitches(name + "_fil", lines, stitch, root, coll)
    return o, (g, C, Sd, Nn, Tg)


def _dome(name, c, n, r, h, mat, root, coll):
    """Tête de rivet bombée."""
    n = Vector(n).normalized(); M = n.to_track_quat("Z", "Y").to_matrix()
    V, F = [], []
    prof = [(1.0, 0.0), (1.0, 0.25), (0.94, 0.48), (0.8, 0.72), (0.55, 0.9), (0.28, 0.98), (0.02, 1.0)]
    for rr, zz in prof:
        for a in range(40):
            an = a * math.pi / 20
            V.append(Vector(c) + M @ Vector((math.cos(an) * r * rr, math.sin(an) * r * rr, h * zz)))
    for j in range(len(prof) - 1):
        for a in range(40):
            F.append((j * 40 + a, j * 40 + (a + 1) % 40, j * 40 + 40 + (a + 1) % 40, j * 40 + 40 + a))
    return _mesh(name, V, F, np.zeros((len(V), 2)), mat, root, coll, sharp=0)


# ------------------------------------------------------------------ matières
def materials():
    """Cuir (grain photographié du site), fil bleu nuit, tranche noire, doublure, métal."""
    if "Sac_cuir" in bpy.data.materials:
        return {k: bpy.data.materials["Sac_" + k] for k in ("cuir", "fil", "tranche", "doublure", "metal")}
    before = {c: set(getattr(bpy.data, c)) for c in ("objects", "materials", "meshes", "images")}
    root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    bpy.ops.import_scene.gltf(filepath=os.path.join(root, "assets", "models-source", "bag-ancien.glb"))
    src = {m.name.split(".")[0]: m for m in bpy.data.materials if m not in before["materials"]}

    def images(m):
        col = nor = None
        for l in m.node_tree.links:
            if l.from_node.type == "TEX_IMAGE":
                if l.to_node.type == "NORMAL_MAP": nor = l.from_node.image
                else: col = col or l.from_node.image
        return col, nor
    c_img, n_img = images(src["cuir"]); d_img, _ = images(src["doublure"])
    for im in (c_img, n_img, d_img):
        im.use_fake_user = True
        if not im.packed_file: im.pack()
    for o in [o for o in bpy.data.objects if o not in before["objects"]]:
        bpy.data.objects.remove(o)
    out = {}

    def new(name):
        m = bpy.data.materials.new("Sac_" + name); out[name] = m
        return m.node_tree.nodes, m.node_tree.links, m.node_tree.nodes["Principled BSDF"]
    n, l, b = new("cuir")
    uv = n.new("ShaderNodeUVMap")
    ci, ni = n.new("ShaderNodeTexImage"), n.new("ShaderNodeTexImage")
    ci.image, ni.image = c_img, n_img
    n_img.colorspace_settings.name = "Non-Color"
    for t in (ci, ni): l.new(uv.outputs[0], t.inputs[0])
    # creux du grain un peu plus foncés, puis la teinte lavande
    rp = n.new("ShaderNodeValToRGB"); rp.color_ramp.elements[0].position = 0.55; rp.color_ramp.elements[1].position = 0.92
    rp.color_ramp.elements[0].color = (0.150, 0.132, 0.440, 1)
    rp.color_ramp.elements[1].color = (0.290, 0.268, 0.690, 1)
    l.new(ci.outputs[0], rp.inputs[0])
    tc = n.new("ShaderNodeTexCoord"); cl = n.new("ShaderNodeTexNoise"); cl.inputs["Scale"].default_value = 14
    l.new(tc.outputs["Object"], cl.inputs["Vector"])
    hs = n.new("ShaderNodeHueSaturation"); mr = n.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value, mr.inputs["To Max"].default_value = 0.93, 1.06
    l.new(cl.outputs[0], mr.inputs["Value"]); l.new(mr.outputs[0], hs.inputs["Value"])
    l.new(rp.outputs[0], hs.inputs["Color"]); l.new(hs.outputs[0], b.inputs["Base Color"])
    nm = n.new("ShaderNodeNormalMap"); nm.inputs["Strength"].default_value = 0.75
    l.new(ni.outputs[0], nm.inputs["Color"])
    fine = n.new("ShaderNodeTexNoise"); fine.inputs["Scale"].default_value = 2600; fine.inputs["Detail"].default_value = 3
    l.new(tc.outputs["Object"], fine.inputs["Vector"])
    bp = n.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.12; bp.inputs["Distance"].default_value = 0.0002
    l.new(fine.outputs[0], bp.inputs["Height"]); l.new(nm.outputs[0], bp.inputs["Normal"]); l.new(bp.outputs[0], b.inputs["Normal"])
    b.inputs["Roughness"].default_value = 0.50
    b.inputs["Specular IOR Level"].default_value = 0.42

    n, l, b = new("fil"); b.inputs["Base Color"].default_value = (0.022, 0.022, 0.055, 1); b.inputs["Roughness"].default_value = 0.6
    n, l, b = new("tranche"); b.inputs["Base Color"].default_value = (0.010, 0.010, 0.014, 1); b.inputs["Roughness"].default_value = 0.34
    n, l, b = new("metal"); b.inputs["Base Color"].default_value = (0.80, 0.70, 0.54, 1); b.inputs["Metallic"].default_value = 1.0; b.inputs["Roughness"].default_value = 0.17
    n, l, b = new("doublure")
    uv = n.new("ShaderNodeUVMap"); t = n.new("ShaderNodeTexImage"); t.image = d_img
    l.new(uv.outputs[0], t.inputs[0]); l.new(t.outputs[0], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 0.85
    wv = n.new("ShaderNodeTexNoise"); wv.inputs["Scale"].default_value = 1800; tc = n.new("ShaderNodeTexCoord")
    l.new(tc.outputs["Object"], wv.inputs["Vector"])
    bp = n.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.25; bp.inputs["Distance"].default_value = 0.0002
    l.new(wv.outputs[0], bp.inputs["Height"]); l.new(bp.outputs[0], b.inputs["Normal"])
    return out


# ------------------------------------------------------------------ bandoulière
def simulate(root, top_z, support, lean=1.0, length=1.10, seconds=14.0, stiff=0.16, lid=True, n=72, frame=None):
    """Chute de la sangle (Verlet, comme sur le site) : collisions avec le sac, son couvercle et le meuble.
    support = (x0, x1, y0, y1) du plateau, dans le repère frame (monde par défaut). Renvoie les points dans le repère du sac."""
    fr = frame or Matrix.Identity(4)
    root = fr.inverted() @ root                             # calcul dans le repère du support
    inv = root.inverted()
    a, b = root @ Vector((-W / 2 - ST / 2 - 0.0012, 0, H)), root @ Vector((W / 2 + ST / 2 + 0.0012, 0, H))
    zax = (root.to_3x3() @ Vector((0, 0, 1))).normalized()
    fwd = (root.to_3x3() @ Vector((0, -1, 0))).normalized()
    up = zax * math.cos(lean) + fwd * math.sin(lean)
    seg = length / n
    rise = max(0.05, (length - (a - b).length) / 2.2)
    p = [a.lerp(b, i / n) + up * (rise * math.sin(math.pi * i / n)) for i in range(n + 1)]
    p[1], p[n - 1] = a + zax * seg, b + zax * seg           # la sangle sort du côté cousu vers le haut
    q = [v.copy() for v in p]
    h = 1 / 120; half = ST / 2 + 0.0008; hs = SW / 2; R = 0.010
    ha, hb = W / 2 + ST / 2 + 0.001, D / 2 + ST / 2 + 0.002
    ztop = HT + hs * 0.35 if lid else H
    if support: x0, x1, y0, y1 = support

    def collide():
        for i in range(2, n - 1):
            v = p[i]
            if support and x0 < v.x < x1 and v.y > y0 - half:
                fl = top_z + hs * 0.9                        # posée sur le meuble, la sangle tient presque sur la tranche
                if v.y > y0 + 0.02:
                    if v.z < fl and v.z > top_z - 0.06:
                        v.z = fl
                        q[i].x += (v.x - q[i].x) * 0.4; q[i].y += (v.y - q[i].y) * 0.4
                else:
                    cy, cz = y0 + R, top_z - R
                    if v.y < cy and v.z > cz:
                        dy, dz = v.y - cy, v.z - cz; d = math.hypot(dy, dz) or 1e-6
                        if d < R + half: v.y, v.z = cy + dy / d * (R + half), cz + dz / d * (R + half)
                    elif v.z <= cz: v.y = min(v.y, y0 - half)
                    elif v.z < top_z + half: v.z = top_z + half
            elif support is None and v.z < top_z + half:
                v.z = top_z + half
            w = inv @ v
            if -0.01 < w.z < ztop:
                e = abs(w.x / ha) ** 2.25 + abs(w.y / hb) ** 2.25
                if 1e-9 < e < 1:
                    f = e ** (-1 / 2.25)
                    if ztop - w.z < (f - 1) * math.hypot(w.x, w.y):
                        w.z = ztop
                        q[i].x += (v.x - q[i].x) * 0.3; q[i].y += (v.y - q[i].y) * 0.3
                    else:
                        w.x *= f; w.y *= f
                    p[i] = root @ w

    steps = int(seconds / h)
    for k in range(steps):
        damp = 0.985 if k < steps * 0.5 else 0.82
        for i in range(2, n - 1):
            vel = (p[i] - q[i]) * damp; q[i] = p[i].copy(); p[i] = p[i] + vel + Vector((0, 0, -9.81 * h * h))
        for _ in range(14):
            for i in range(1, n - 1):
                d = p[i + 1] - p[i]; ln = d.length or 1e-6; c = d * ((ln - seg) / ln)
                if i == 1: p[2] -= c
                elif i + 1 == n - 1: p[i] += c
                else: p[i] += c * 0.5; p[i + 1] -= c * 0.5
            for i in range(2, n - 1): p[i] += ((p[i - 1] + p[i + 1]) / 2 - p[i]) * stiff
            # cuir épais : le rayon de pliure ne descend pas sous RMIN (cordes minimales sur 2, 4 et 6 segments)
            for j in (2, 4, 6):
                cmin = 2 * RMIN * math.sin(min(j * seg / (2 * RMIN), math.pi / 2))
                for i in range(0, n + 1 - j):
                    d = p[i + j] - p[i]; ln = d.length or 1e-6
                    if ln < cmin:
                        c = d * ((cmin - ln) / ln * 0.5)
                        if i + j < n - 1: p[i + j] += c
                        if i > 1: p[i] -= c
            collide()
    return [inv @ v for v in p]


def hang_path(height=0.45, r=0.011):
    """Sac suspendu à une patère : la sangle est tendue, deux droites et un arc. Repère du sac."""
    xa = W / 2 + ST / 2 + 0.0012
    pts = [Vector((-xa, 0, H)), Vector((-xa, 0, H + 0.012)), Vector((-xa + .001, 0, H + 0.028))]
    ang = math.atan2(height, xa)
    pts += [Vector((-math.sin(ang) * r - (xa - .001 - math.sin(ang) * r) * (1 - t), 0, H + 0.028 + (height - 0.028 + math.cos(ang) * r) * t)) for t in np.linspace(0.05, 1, 30)]
    pts += [Vector((r * math.sin(a), 0, H + height + r * math.cos(a))) for a in np.linspace(-ang, ang, 14)[1:-1]]
    pts += [Vector((-v.x, 0, v.z)) for v in reversed(pts[:33])]
    return pts


def _strap(pts, M, root, coll, overlap=(0.16, 0.40)):
    """La sangle : partie cousue de chaque côté + courbe libre, recouvrement réglable avec passant, rivets et trous."""
    xa = W / 2 + ST / 2 + 0.0012
    zs = np.linspace(H - SEWN, H - 0.002, 14)
    # la paroi s'évase à peine : la partie cousue la suit
    pts = [(-xa + 0.0006 * (1 - k / 13), 0, z) for k, z in enumerate(zs)] + [tuple(v) for v in pts] + [(xa - 0.0006 * (k / 13), 0, z) for k, z in enumerate(zs[::-1])]
    A = np.array(pts, float)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(A, axis=0), axis=1))]
    g = np.arange(0, s[-1], 0.004)
    C = np.stack([np.interp(g, s, A[:, k]) for k in range(3)], 1)
    for _ in range(10): C[1:-1] = C[1:-1] * 0.5 + (C[:-2] + C[2:]) * 0.25          # lissage
    Tg = np.gradient(C, axis=0); Tg /= np.linalg.norm(Tg, axis=1, keepdims=True)
    # transport parallèle, puis torsion restante répartie pour finir à plat sur l'autre côté
    sd = np.zeros_like(C); v = np.array([0, 1.0, 0])
    for i in range(len(C)):
        v = v - Tg[i] * v.dot(Tg[i]); v /= np.linalg.norm(v); sd[i] = v
    tgt = np.array([0, 1.0, 0]); tgt -= Tg[-1] * tgt.dot(Tg[-1]); tgt /= np.linalg.norm(tgt)
    ang = math.atan2(np.cross(sd[-1], tgt).dot(Tg[-1]), sd[-1].dot(tgt))
    ang = (ang + math.pi / 2) % math.pi - math.pi / 2
    free = np.clip((g - SEWN) / (g[-1] - 2 * SEWN), 0, 1); tw = ang * free * free * (3 - 2 * free)
    sd = sd * np.cos(tw)[:, None] + np.cross(Tg, sd) * np.sin(tw)[:, None]
    _, (gg, CC, SS, NN, TT) = _strip("Bandouliere", C, sd, SW, ST, M["cuir"], root, coll, stitch=M["fil"])
    # couture centrale de la partie cousue, des deux côtés
    L = gg[-1]
    sgn = {}
    for nm, m_ in (("g", (gg > 0.010) & (gg < 0.042)), ("d", (gg > L - 0.042) & (gg < L - 0.010))):
        out = np.sign(CC[m_][0][0]); f = np.sign(NN[m_][0][0]) * out; sgn[nm] = f
        _stitches("Bandouliere_couture_" + nm, [(CC[m_] + NN[m_] * f * ST / 2 * 1.07, NN[m_] * f)], M["fil"], root, coll)
    # recouvrement : le second bout passe par-dessus, côté extérieur
    f = sgn["g"]; a0, a1 = SEWN + overlap[0], SEWN + overlap[1]
    m_ = (gg >= a0) & (gg <= a1)
    lay = (ST + 0.0004) * f
    _strip("Bandouliere_bout", CC[m_] + NN[m_] * lay, SS[m_], SW, ST, M["cuir"], root, coll, stitch=M["fil"], uv0=0.31)
    at = lambda u, X: np.array([np.interp(u, gg, X[:, k]) for k in range(3)])
    surf = ST * 1.5 + 0.0004
    for k in range(6):
        u = a0 + 0.050 + k * 0.026
        c, nn = at(u, CC), at(u, NN) * f; nn /= np.linalg.norm(nn)
        if k == 2: _dome("Bandouliere_rivet", c + nn * surf * 1.01, nn, 0.0032, 0.0016, M["metal"], root, coll)
        else: _dome("Bandouliere_trou", c + nn * (surf + ST * 0.03), nn, 0.0015, 0.0001, M["tranche"], root, coll)
    # passant : une petite boucle de cuir autour des deux épaisseurs
    u = a0 + 0.030; c, nn, ss, tt = (at(u, X) for X in (CC, NN, SS, TT))
    nn = nn * f; c = c + nn * (ST + 0.0004) / 2
    hw, hh, rr = SW / 2 + 0.0016, ST + 0.0020, 0.0028
    loop = []
    for cx, cy, st_ in ((hw - rr, hh - rr, 0), (-hw + rr, hh - rr, 1), (-hw + rr, -hh + rr, 2), (hw - rr, -hh + rr, 3)):
        for an in np.linspace(0, math.pi / 2, 7):
            an += st_ * math.pi / 2
            loop.append(c + ss * (cx + rr * math.cos(an)) + nn * (cy + rr * math.sin(an)))
    loop.append(loop[0])
    _strip("Bandouliere_passant", loop, np.repeat(tt[None], len(loop), 0), 0.0095, 0.0018, M["cuir"], root, coll, ends=(False, False), inset=0.0014)


# ------------------------------------------------------------------ le sac
def build(root, coll, strap=None, lid_deg=0.0):
    """root : matrice monde du sac ; strap : points de la sangle (simulate ou hang_path) ; lid_deg : ouverture du couvercle."""
    M = materials(); cu, fil, noir = M["cuir"], M["fil"], M["tranche"]
    sr = seam_relief()
    rim = lambda z: sr * min(1, max(0, (z - 0.004) / 0.004)) + soft(z)
    # corps : jonc du bas, paroi, ourlet du haut
    prof = [(-0.0040, 0.0004)] + [(0.0002 + 0.0021 * math.sin(a), 0.0021 - 0.0021 * math.cos(a)) for a in np.linspace(0, math.pi * 0.86, 12)]
    prof += [(-0.0002, 0.0046), (0.0, 0.0056)] + [(0.0, z) for z in np.linspace(0.008, H - 0.0105, 9 if WEB else 44)]
    prof += [(0.0001, H - 0.0090), (-0.0003, H - 0.0078), (-0.0002, H - 0.0066), (-0.0003, H - 0.0054)]
    prof += [(-0.0010 + 0.0026 * math.cos(a), H - 0.0026 + 0.0026 * math.sin(a)) for a in np.linspace(-math.pi * 0.30, math.pi * 0.75, 16)]
    _wall("Sac_corps", prof, cu, root, coll, deform=rim, couture=True)
    _disc("Sac_fond", -0.0038, lambda r: 0.0004, cu, root, coll, up=False)
    # intérieur : bande de cuir puis doublure
    zb = H - 0.030
    _wall("Sac_bande", [(-0.0030, H - 0.0010), (-0.0034, H - 0.004), (-0.0034, zb + 0.0008), (-0.0030, zb)], cu, root, coll, inner=False)
    dt = 0.052
    _wall("Sac_doublure", [(-0.0026, zb + 0.001)] + [(-0.0026 - 0.002 * math.sin(math.pi * k), zb + (0.004 - zb) * k) for k in np.linspace(0.02, 1, 16)],
          M["doublure"], root, coll, tu=dt, tv=-dt)
    _disc("Sac_doublure_fond", -0.002, lambda r: 0.0045, M["doublure"], root, coll, tile=(dt, dt))
    # coutures du corps
    nr = np.c_[NRM, np.zeros(N + 1)]
    line = lambda off, z, sg=1: (np.c_[ring(off), np.full(N + 1, z)], nr * sg, S)
    lines = [line(soft(H - 0.0078) + sr * 0.5 - 0.0002, H - 0.0078), line(-0.0034, H - 0.0070, -1)]
    for s0 in S_SEAM:
        for d in (-0.0029, 0.0029):
            k = np.argmin(np.abs(S - (s0 + d) % PER))
            zz = np.linspace(0.006, H - 0.009, 60)
            lines.append((np.array([np.r_[P0[k] + NRM[k] * (rim(z)[k]), z] for z in zz]), np.repeat(nr[k][None], 60, 0)))
    _stitches("Sac_fil", lines, fil, root, coll)
    # pieds
    for x, y in ((-0.098, 0.022), (-0.098, -0.026), (0, -0.016), (0.098, 0.022), (0.098, -0.026)):
        V, F = [], []
        for r, z in ((0.0052, 0.001), (0.0052, -FOOT + 0.0008), (0.0046, -FOOT + 0.0002), (0.0002, -FOOT)):
            V += [(x + r * math.cos(a), y + r * math.sin(a), z) for a in np.linspace(0, 2 * np.pi, 48, endpoint=False)]
        for j in range(3): F += [(j * 48 + i, j * 48 + 48 + i, j * 48 + 48 + (i + 1) % 48, j * 48 + (i + 1) % 48) for i in range(48)]
        _mesh("Sac_pied", V, F, np.zeros((len(V), 2)), M["metal"], root, coll)
    # pattes intérieures, qui portent le couvercle
    for cx in (-0.066, 0.066):
        y = P0[_front[np.abs(P0[_front, 0] - cx) < 0.016], 1].max() + 0.0052     # en retrait de la paroi sur toute sa largeur
        pth = [(cx, y, H - 0.020 + t) for t in np.linspace(0, 0.014, 5)]
        r_ = 0.006
        pth += [(cx, y + r_ - r_ * math.cos(a), H - 0.006 + r_ * math.sin(a)) for a in np.linspace(0.2, math.pi / 2, 7)]
        pth += [(cx, y + r_ + t, H - 0.10 * t - 1.1 * t * t) for t in np.linspace(0.004, 0.030, 9)]
        _strip("Sac_patte", pth, np.repeat([[1.0, 0, 0]], len(pth), 0), 0.030, 0.0026, cu, root, coll, ends=(False, True), inset=0.0022, stitch=fil)
    # couvercle, pivot au dos
    piv = Matrix.Translation((0, HINGE_Y + 0.0012, H + 0.0022))
    lidm = root @ piv @ Matrix.Rotation(math.radians(-lid_deg), 4, "X") @ piv.inverted()
    z0, z1 = H + GAP, HT
    dome = lambda r: z1 + 0.0010 * (1 - r ** 4)
    _disc("Couvercle_dessus", -0.0006, dome, cu, lidm, coll, edge=0.0042)
    _disc("Couvercle_dessous", -0.0006, lambda r: z0, cu, lidm, coll, up=False, edge=0.0042)
    _wall("Couvercle_bord_haut", [(0.0008, z1 - 0.0014), (0.0006, z1 - 0.0006), (0.0, z1 - 0.0001), (-0.0008, z1)], cu, lidm, coll)
    _wall("Couvercle_tranche", [(-0.0007, z0), (0.0002, z0 + 0.0004), (0.0005, z0 + 0.0012), (0.0004, z0 + 0.0022), (0.0006, z0 + 0.0030), (0.0007, z1 - 0.0013)], noir, lidm, coll)
    q = np.zeros((N + 1, 3)); q[:, 2] = 1
    _stitches("Couvercle_fil", [(np.c_[ring(-0.0042), np.full(N + 1, z1 + 0.0002)], q, S), (np.c_[ring(-0.0042), np.full(N + 1, z0)], -q, S)], fil, lidm, coll)
    # charnières : une patte de cuir passe du dos au dessous du couvercle, deux rivets chacune
    R3 = Matrix.Rotation(math.radians(-lid_deg), 3, "X"); pv = Vector((0, HINGE_Y + 0.0012, H + 0.0022))
    for sx in (-1, 1):
        x = sx * HINGE_X; yb = HINGE_Y + 0.0029
        pth = [Vector((x, yb - 0.0006, H - 0.031 + t)) for t in np.linspace(0, 0.022, 8)] + [Vector((x, yb + 0.0016, H - 0.004))]
        for dy, dz in ((0.0004, 0.0008), (-0.004, GAP - 0.0034), (-0.010, GAP - 0.0034), (-0.018, GAP - 0.0034)):
            pth.append(pv + R3 @ Vector((0, dy, dz)) + Vector((x, 0, 0)))
        A = np.array([tuple(v) for v in pth]); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(A, axis=0), axis=1))]
        g = np.linspace(0, s[-1], 60); A = np.stack([np.interp(g, s, A[:, k]) for k in range(3)], 1)
        for _ in range(8): A[1:-1] = A[1:-1] * 0.5 + (A[:-2] + A[2:]) * 0.25
        if WEB:      # deux morceaux qui se rejoignent sur l'axe : l'un reste sur le corps, l'autre suit le couvercle
            k = int(np.argmin(np.linalg.norm(A[:, 1:] - np.array([pv.y, pv.z]), axis=1)))
            for nm, B in (("Charniere", A[:k + 1]), ("Couvercle_charniere", A[k - 1:])):
                _strip(nm, B, np.repeat([[-1.0, 0, 0]], len(B), 0), 0.013, 0.0022, cu, root, coll, ends=(False, False), inset=0.0016, stitch=fil)
        else:
            _strip("Charniere", A, np.repeat([[-1.0, 0, 0]], 60, 0), 0.013, 0.0022, cu, root, coll, ends=(False, False), inset=0.0016, stitch=fil)
        for z in (H - 0.024, H - 0.0145):
            _dome("Charniere_rivet", (x, yb + 0.0005, z), (0, 1, 0), 0.0031, 0.0018, M["metal"], root, coll)
    if strap is not None:
        _strap(strap, M, root, coll)
        return
    # sans sangle (modèle du site, où elle est simulée) : seulement les deux parties cousues sur les côtés
    xa = W / 2 + ST / 2 + 0.0012
    for sg, nm in ((-1, "g"), (1, "d")):
        pth = np.array([(sg * (xa - 0.0006 * (1 - t)), 0, H - SEWN + SEWN * t) for t in np.linspace(0, 1, 16)])
        _strip("Sangle_cousue_" + nm, pth, np.repeat([[0, -sg * 1.0, 0]], 16, 0), SW, ST, cu, root, coll, ends=(True, False), stitch=fil)
        q = pth[(pth[:, 2] > H - SEWN + 0.010) & (pth[:, 2] < H - SEWN + 0.042)] + np.array([sg * ST / 2 * 1.07, 0, 0])
        _stitches("Sangle_couture_" + nm, [(q, np.repeat([[sg * 1.0, 0, 0]], len(q), 0))], fil, root, coll)
