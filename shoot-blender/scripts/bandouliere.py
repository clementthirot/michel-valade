# Bandoulière souple du sac Fermoir : portage de src/scripts/strap.ts (Verlet + contraintes de longueur).
# Mêmes longueur, raideur et collisions que sur le site, avec en plus le meuble sous le sac.
import math
import bpy
from mathutils import Matrix, Vector

N = 72
LEN, WIDTH, THICK = 1.12, 0.02, 0.0032     # mètres
GRAV = -9.81
R_EDGE = 0.012     # rayon de pliure du cuir sur l'arête du meuble
SUB = 5            # sections de ruban par segment simulé


def simulate(root, a, b, top_z, support, lean=1.0, seconds=16.0):
    """root : matrice monde du sac ; a, b : attaches ; support : (x0, x1, y0, y1) du plateau, dont le dessus est à top_z."""
    inv = root.inverted()
    fwd = (root.to_3x3() @ Vector((0, -1, 0))).normalized()
    up = Vector((0, 0, math.cos(lean))) + fwd * math.sin(lean)
    seg = LEN / N
    rise = max(0.05, (LEN - (a - b).length) / 2.2)
    p = [a.lerp(b, i / N) + up * (rise * math.sin(math.pi * i / N)) for i in range(N + 1)]
    q = [v.copy() for v in p]
    h = 1 / 120
    half = THICK / 2 + 0.001
    x0, x1, y0, y1 = support
    m = 0.0085
    touch = [0.0] * (N + 1)

    def collide():
        for i in range(1, N):
            v = p[i]
            # plateau du meuble : dessus avec frottement, arête avant arrondie, chant glissant
            if x0 < v.x < x1 and v.y > y0 - half and v.z < top_z + half:
                cy, cz = y0 + R_EDGE, top_z - R_EDGE
                if v.y < cy and v.z > cz:
                    dy, dz = v.y - cy, v.z - cz
                    d = math.hypot(dy, dz) or 1e-6
                    if d < R_EDGE + half:
                        v.y, v.z = cy + dy / d * (R_EDGE + half), cz + dz / d * (R_EDGE + half)
                elif top_z + half - v.z <= v.y - (y0 - half):
                    v.z = top_z + half
                    q[i].x += (v.x - q[i].x) * 0.35
                    q[i].y += (v.y - q[i].y) * 0.35
                    touch[i] = 1.0
                else:
                    v.y = y0 - half
            # corps du sac : super-ellipse dans le repère du modèle
            w = inv @ v
            if -0.01 < w.z < 0.207 + m:
                e = abs(w.x / (0.159 + m)) ** 2.4 + abs((w.y + 0.002) / (0.086 + m)) ** 2.4
                if 1e-9 < e < 1:
                    f = e ** (-1 / 2.4)
                    if 0.207 + m - w.z < (f - 1) * math.hypot(w.x, w.y):
                        w.z = 0.207 + m
                        touch[i] = 1.0
                    else:
                        w.x *= f
                        w.y = -0.002 + (w.y + 0.002) * f
                    p[i] = root @ w

    move = 0.0
    steps = int(seconds / h)
    for n in range(steps):
        damp = 0.985 if n < steps / 2 else 0.80     # chute libre, puis amorti pour une image au repos
        touch[:] = [0.0] * (N + 1)
        before = [v.copy() for v in p]
        for i in range(1, N):
            vel = (p[i] - q[i]) * damp
            q[i] = p[i].copy()
            p[i] = p[i] + vel + Vector((0, 0, GRAV * h * h))
        for _it in range(14):
            for i in range(N):
                d = p[i + 1] - p[i]
                ln = d.length or 1e-6
                c = d * ((ln - seg) / ln)
                if i == 0:
                    p[1] -= c
                elif i + 1 == N:
                    p[i] += c
                else:
                    p[i] += c * 0.5
                    p[i + 1] -= c * 0.5
            for i in range(1, N):
                p[i] += ((p[i - 1] + p[i + 1]) / 2 - p[i]) * 0.14
            collide()
        move = max((p[i] - before[i]).length for i in range(N + 1))
    return p, touch, move


def build(root, p, touch, leather, metal, coll):
    """Ruban de cuir épais le long de la courbe, et sa boucle."""
    verts, faces, uvs = [], [], []
    # courbe lissée (Catmull-Rom) : le ruban ne casse pas entre deux points simulés
    P, T = [], []
    for i in range(N):
        a, b_, c_, d_ = p[max(i - 1, 0)], p[i], p[i + 1], p[min(i + 2, N)]
        for j in range(SUB):
            u = j / SUB
            P.append(0.5 * (2 * b_ + (c_ - a) * u + (2 * a - 5 * b_ + 4 * c_ - d_) * u * u
                            + (3 * b_ - a - 3 * c_ + d_) * u ** 3))
            T.append(touch[i] * (1 - u) + touch[i + 1] * u)
    P.append(p[N].copy()); T.append(touch[N])
    M_ = N * SUB
    tan = [(P[min(i + 1, M_)] - P[max(i - 1, 0)]).normalized() for i in range(M_ + 1)]
    prev = (root.to_3x3() @ Vector((0, -1, 0))).normalized()
    sides = []
    for i in range(M_ + 1):
        t = tan[i]
        side = (prev - t * prev.dot(t)).normalized()
        near = range(max(0, i - 3 * SUB), min(M_, i + 3 * SUB) + 1)
        c = sum(T[j] for j in near) / len(near)
        flat = t.cross(Vector((0, 0, 1)))
        if c > 0 and flat.length > 0.2:
            flat.normalize()
            if flat.dot(side) < 0:
                flat.negate()
            side = side.lerp(flat, c * 0.3).normalized()
        prev = side
        sides.append(side)
    for _ in range(60):      # torsion répartie le long de la sangle
        sides = [sides[0]] + [(sides[i - 1] + sides[i] * 2 + sides[i + 1]).normalized() for i in range(1, M_)] + [sides[-1]]
    buckle = None
    for i in range(M_ + 1):
        t = tan[i]
        side = (sides[i] - t * sides[i].dot(t)).normalized()
        nrm = t.cross(side).normalized()
        if i == round(M_ * 0.18):
            buckle = (P[i].copy(), t, nrm, side)
        for s, k in ((-1, 1), (1, 1), (1, -1), (-1, -1)):
            verts.append(P[i] + side * (s * WIDTH / 2) + nrm * (k * THICK / 2))
    for i in range(M_):
        for k in range(4):
            a, b = i * 4 + k, i * 4 + (k + 1) % 4
            faces.append((a, b, b + 4, a + 4))
            u = (0, WIDTH / 0.12) if k in (0, 2) else (0, THICK / 0.12)
            v0, v1 = i * LEN / M_ / 0.12, (i + 1) * LEN / M_ / 0.12
            uvs += [(u[0], v0), (u[1], v0), (u[1], v1), (u[0], v1)]
    faces += [(0, 3, 2, 1), tuple(M_ * 4 + k for k in range(4))]
    uvs += [(0, 0)] * 8
    me = bpy.data.meshes.new("Bandouliere")
    me.from_pydata(verts, [], faces)
    uvl = me.uv_layers.new(name="UVMap")
    for lp, uv in zip(uvl.data, uvs):
        lp.uv = uv
    me.materials.append(leather)
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    o = bpy.data.objects.new("Bandouliere", me)
    coll.objects.link(o)
    bv = o.modifiers.new("Arrondi", "BEVEL")
    bv.width, bv.segments, bv.limit_method = 0.0008, 2, "ANGLE"
    bv.harden_normals = True
    # boucle
    pos, t, nrm, side = buckle
    M = Matrix((t, nrm, side)).transposed().to_4x4()
    M.translation = pos
    w, h, th, ln = 0.026, 0.009, 0.0022, 0.004
    bverts, bfaces = [], []
    for c, d in (((0, 0, w / 2), (ln, h, th)), ((0, 0, -w / 2), (ln, h, th)),
                 ((0, h / 2, 0), (ln, th, w)), ((0, -h / 2, 0), (ln, th, w))):
        b0 = len(bverts)
        for x in (-.5, .5):
            for y in (-.5, .5):
                for z in (-.5, .5):
                    bverts.append((c[0] + x * d[0], c[1] + y * d[1], c[2] + z * d[2]))
        bfaces += [tuple(b0 + k for k in f) for f in
                   ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3))]
    bm = bpy.data.meshes.new("Boucle")
    bm.from_pydata(bverts, [], bfaces)
    bm.materials.append(metal)
    bo = bpy.data.objects.new("Boucle", bm)
    bo.matrix_world = M
    coll.objects.link(bo)
    return o
