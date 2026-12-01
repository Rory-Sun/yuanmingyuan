# 用 Blender 雕塑大水法的铜像与狮首，导出成网页用的紧凑二进制（src/assets/*.bin）。
#
#   node tools/blender/bl.cjs run tools/blender/make_statues.py
#
# 做法（相当于捏泥）：
#   先搭"骨架"——一串带粗细的关节；沿每根骨头密密地排一串椭球，再把全身的椭球用体素重构融成一整块，
#   平滑、减面。四肢与躯干因此自然衔接成一体，而不是几根圆棍插在一起。
#   眉弓、嘴角、鬃毛这类条状的形体用"泥条"（stroke）：沿一条曲线排小球。
#   鹿角太细，融合会被体素吃掉，直接放样成一根根渐细的圆管再拼上。
# 全部在独立的场景 YMY_Statues 里进行，不碰 Blender 里已有的场景；只用 Workbench 出预览，CPU 占用很轻。
#
# 坐标：Blender 里 X 朝前（鹿、犬的头的方向）、Z 朝上；狮首的脸朝 -Y。导出时转成 three.js 的 Y 朝上。

import bpy
import bmesh
import math
import os
import struct
import time
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

ROOT = r"D:\study\claude-code\yuanmingyuan"
OUT = os.path.join(ROOT, "src", "assets")
SHOTS = os.path.join(ROOT, "shots")
os.makedirs(OUT, exist_ok=True)
os.makedirs(SHOTS, exist_ok=True)

# 这次要做哪几件（改形体时可以只跑其中一件）
WHAT = ["hound"]


def scene():
    name = "YMY_Statues"
    sc = bpy.data.scenes.get(name) or bpy.data.scenes.new(name)
    if bpy.context.window:
        bpy.context.window.scene = sc
    return sc


def clear(sc):
    for o in list(sc.objects):
        bpy.data.objects.remove(o, do_unlink=True)


def rad3(r):
    """粗细：一个数 = 圆；(左右半宽, 上下半高)；或 (前后, 左右, 上下) 三个半轴"""
    if isinstance(r, (int, float)):
        return (r, r, r)
    if len(r) == 2:
        return ((r[0] + r[1]) / 2, r[0], r[1])
    return tuple(r)


class Rig:
    """骨架：joint(名字, 位置, 粗细) 加点，bone(a, b, ...) 连线，chain 从某个关节接出一串。s 为整体缩放。"""

    def __init__(self, s=1.0):
        self.s = s
        self.pts = []
        self.rad = []
        self.idx = {}
        self.edges = []

    def joint(self, name, p, r):
        s = self.s
        self.idx[name] = len(self.pts)
        self.pts.append(Vector((p[0] * s, p[1] * s, p[2] * s)))
        self.rad.append(tuple(c * s for c in rad3(r)))
        return name

    def bone(self, *names):
        for a, b in zip(names[:-1], names[1:]):
            self.edges.append((self.idx[a], self.idx[b]))

    def chain(self, prefix, start, pts):
        prev = start
        for i, (p, r) in enumerate(pts):
            n = self.joint("%s%d" % (prefix, i), p, r)
            self.bone(prev, n)
            prev = n
        return prev


def unit_sphere(seg):
    """单位球的顶点与三角形（经纬球）"""
    rings = seg // 2 + 2
    verts = [(0.0, 0.0, 1.0)]
    for i in range(1, rings):
        th = math.pi * i / rings
        for j in range(seg):
            ph = math.tau * j / seg
            verts.append((math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph), math.cos(th)))
    verts.append((0.0, 0.0, -1.0))
    faces = []
    for j in range(seg):
        faces.append((0, 1 + j, 1 + (j + 1) % seg))
    for i in range(rings - 2):
        a = 1 + i * seg
        b = a + seg
        for j in range(seg):
            j2 = (j + 1) % seg
            faces.append((a + j, b + j, b + j2))
            faces.append((a + j, b + j2, a + j2))
    last = len(verts) - 1
    a = 1 + (rings - 2) * seg
    for j in range(seg):
        faces.append((last, a + (j + 1) % seg, a + j))
    return np.array(verts, dtype=np.float64), np.array(faces, dtype=np.int64)


class Clay:
    """一团泥：往里加椭球，最后一次性生成网格。
    （不用 bmesh 逐个建球：bmesh 的每次操作都要扫一遍已有的全部网格，球一多就慢得不可接受。）"""

    def __init__(self):
        self.v = []
        self.f = []
        self.n = 0
        self.cache = {}

    def blob(self, c, rad, rot=(0, 0, 0), seg=14):
        """一个椭球：c 中心，rad 三个半轴，rot 欧拉角"""
        if seg not in self.cache:
            self.cache[seg] = unit_sphere(seg)
        uv, uf = self.cache[seg]
        p = uv * np.array(rad, dtype=np.float64)
        if rot[0] or rot[1] or rot[2]:
            m = Matrix.Rotation(rot[2], 3, "Z") @ Matrix.Rotation(rot[1], 3, "Y") @ Matrix.Rotation(rot[0], 3, "X")
            p = p @ np.array([list(row) for row in m], dtype=np.float64).T
        self.v.append(p + np.array(tuple(c), dtype=np.float64))
        self.f.append(uf + self.n)
        self.n += len(uv)

    def mesh(self, name):
        v = np.concatenate(self.v)
        f = np.concatenate(self.f)
        me = bpy.data.meshes.new(name)
        me.from_pydata(v.tolist(), [], f.tolist())
        me.update()
        return me


def blob(clay, c, rad, rot=(0, 0, 0), seg=14):
    clay.blob(c, rad, rot, seg)


def rig_blobs(bm, rig):
    """沿每根骨头排一串椭球，两端的粗细线性过渡。排得够密，融合后表面是顺的，不留一圈圈的棱"""
    for a, b in rig.edges:
        p0, p1 = rig.pts[a], rig.pts[b]
        r0, r1 = rig.rad[a], rig.rad[b]
        length = (p1 - p0).length
        rmin = max(0.008, min(min(r0), min(r1)))
        n = max(1, int(length / (0.18 * rmin)))
        for i in range(n + 1):
            t = i / n
            blob(bm, p0.lerp(p1, t), tuple(r0[k] + (r1[k] - r0[k]) * t for k in range(3)), seg=12)


def catmull(pts, radii, sub=4):
    """折线加密成一条过各控制点的平滑曲线，半径线性插值"""
    P = [Vector(p) for p in pts]
    n = len(P)
    out_p, out_r = [], []
    for i in range(n - 1):
        p0, p1, p2, p3 = P[max(0, i - 1)], P[i], P[i + 1], P[min(n - 1, i + 2)]
        for k in range(sub):
            t = k / sub
            t2, t3 = t * t, t * t * t
            out_p.append(0.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3))
            out_r.append(radii[i] + (radii[i + 1] - radii[i]) * t)
    out_p.append(P[-1])
    out_r.append(radii[-1])
    return out_p, out_r


def stroke(bm, pts, radii, sub=4, squash=(1, 1, 1)):
    """一根"泥条"：沿平滑曲线密排小球。squash 可以把截面压扁"""
    cp, cr = catmull(pts, radii, sub)
    for i in range(len(cp) - 1):
        a, b = cp[i], cp[i + 1]
        r0, r1 = cr[i], cr[i + 1]
        n = max(1, int((b - a).length / (0.3 * max(0.006, min(r0, r1)))))
        for k in range(n):
            t = k / n
            r = r0 + (r1 - r0) * t
            blob(bm, a.lerp(b, t), (r * squash[0], r * squash[1], r * squash[2]), seg=10)
    r = cr[-1]
    blob(bm, cp[-1], (r * squash[0], r * squash[1], r * squash[2]), seg=10)


def tube(bm, pts, radii, sides=6, sub=3):
    """沿平滑曲线放样一根渐细的圆管，末端收成尖（鹿角用）"""
    cp, cr = catmull(pts, radii, sub)
    n = len(cp)
    rings = []
    prev_u = None
    for i in range(n):
        d = (cp[min(n - 1, i + 1)] - cp[max(0, i - 1)]).normalized()
        if prev_u is None:
            ref = Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((1, 0, 0))
            u = d.cross(ref).normalized()
        else:
            u = (prev_u - d * prev_u.dot(d)).normalized()
        v = d.cross(u)
        prev_u = u
        rings.append([bm.verts.new(cp[i] + (u * math.cos(k / sides * math.tau) + v * math.sin(k / sides * math.tau)) * cr[i]) for k in range(sides)])
    for a, b in zip(rings[:-1], rings[1:]):
        for k in range(sides):
            bm.faces.new((a[k], a[(k + 1) % sides], b[(k + 1) % sides], b[k]))
    bm.faces.new(list(reversed(rings[0])))
    tip = bm.verts.new(cp[-1] + (cp[-1] - cp[-2]).normalized() * cr[-1] * 2.0)
    for k in range(sides):
        bm.faces.new((rings[-1][k], rings[-1][(k + 1) % sides], tip))


def bake(ob):
    """把修改器的结果固化成网格"""
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    old = ob.data
    ob.modifiers.clear()
    ob.data = me
    bpy.data.meshes.remove(old)


def fuse(sc, name, clay, voxel, tris, smooth=6, detail=None):
    """把一堆互相穿插的椭球融成一整块，平滑；detail(ob) 在减面之前刻细节（那时网格最密）；最后减面"""
    me = clay.mesh(name)
    ob = bpy.data.objects.new(name, me)
    sc.collection.objects.link(ob)
    rm = ob.modifiers.new("Remesh", "REMESH")
    rm.mode = "VOXEL"
    rm.voxel_size = voxel
    rm.use_smooth_shade = True
    bake(ob)
    if smooth:
        sm = ob.modifiers.new("Smooth", "SMOOTH")
        sm.factor = 0.5
        sm.iterations = smooth
        bake(ob)
    if detail:
        detail(ob)
        sm = ob.modifiers.new("Smooth", "SMOOTH")
        sm.factor = 0.5
        sm.iterations = 1
        bake(ob)
    n = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    if n > tris:
        dec = ob.modifiers.new("Decimate", "DECIMATE")
        dec.ratio = tris / n
        bake(ob)
    return ob


def mesh_np(ob):
    me = ob.data
    n = len(me.vertices)
    co = np.empty(n * 3)
    me.vertices.foreach_get("co", co)
    no = np.empty(n * 3)
    me.vertices.foreach_get("normal", no)
    return co.reshape(n, 3), no.reshape(n, 3)


def set_co(ob, co):
    ob.data.vertices.foreach_set("co", co.ravel())
    ob.data.update()


def snap(co, p):
    """下刀的位置只是估的：吸到离它最近的那个表面顶点上"""
    return co[np.argmin(((co - np.array(p, dtype=np.float64)) ** 2).sum(1))].copy()


def dent(ob, c, radius, depth, squash=(1, 1, 1)):
    """雕刻刀：把 c 附近的表面按下去（depth > 0）或鼓起来（depth < 0）"""
    co, no = mesh_np(ob)
    d = (co - snap(co, c)) / (radius * np.array(squash, dtype=np.float64))
    k = np.clip(1.0 - (d * d).sum(1), 0.0, 1.0)
    k = k * k * (3 - 2 * k)
    set_co(ob, co - no * (depth * k)[:, None])


def crease(ob, pts, radius, depth):
    """雕刻刀：沿一条折线刻一道沟（depth < 0 则是一道棱）。折线先加密、再逐点吸到表面上，所以沟是贴着形体走的"""
    co, no = mesh_np(ob)
    raw = np.array(pts, dtype=np.float64)
    dense = [raw[0]]
    for a, b in zip(raw[:-1], raw[1:]):
        m = max(1, int(np.linalg.norm(b - a) / (radius * 0.8)))
        for i in range(1, m + 1):
            dense.append(a + (b - a) * (i / m))
    P = np.array([snap(co, p) for p in dense])
    best = np.full(len(co), 1e9)
    for a, b in zip(P[:-1], P[1:]):
        ab = b - a
        t = np.clip(((co - a) @ ab) / max(1e-12, ab @ ab), 0.0, 1.0)
        best = np.minimum(best, np.linalg.norm(co - (a + t[:, None] * ab), axis=1))
    k = np.clip(1.0 - best / radius, 0.0, 1.0)
    k = k * k * (3 - 2 * k)
    set_co(ob, co - no * (depth * k)[:, None])


def bake_cavity(me, reach=0.2, rays=18):
    """每个顶点算两个数，给网页里的铜锈用：
       凹处（0..1）—— 从这一点往外看，有多少方向被自己身体挡住：铜绿和积垢长在这里；
       棱角（-1..1）—— 表面在这里是鼓的还是凹的：鼓出来的棱常被摸、被水冲，露出亮铜。"""
    n = len(me.vertices)
    verts = [v.co.copy() for v in me.vertices]
    tree = BVHTree.FromPolygons(verts, [tuple(p.vertices) for p in me.polygons])
    dirs = []
    for i in range(rays):
        z = 0.12 + 0.88 * (i + 0.5) / rays
        a = i * 2.399963
        r = math.sqrt(1 - z * z)
        dirs.append((math.cos(a) * r, math.sin(a) * r, z))
    ao = np.zeros(n)
    for i, v in enumerate(me.vertices):
        nrm = v.normal
        t = nrm.orthogonal().normalized()
        b = nrm.cross(t)
        o = v.co + nrm * 0.004
        hit = 0
        for dx, dy, dz in dirs:
            if tree.ray_cast(o, t * dx + b * dy + nrm * dz, reach)[0] is not None:
                hit += 1
        ao[i] = hit / rays
    co = np.array([tuple(c) for c in verts])
    no = np.empty(n * 3)
    me.vertices.foreach_get("normal", no)
    no = no.reshape(n, 3)
    ed = np.empty(len(me.edges) * 2, dtype=np.int32)
    me.edges.foreach_get("vertices", ed)
    ed = ed.reshape(-1, 2)
    acc = np.zeros((n, 3))
    deg = np.zeros(n)
    for a, b in ((0, 1), (1, 0)):
        np.add.at(acc, ed[:, a], co[ed[:, b]])
        np.add.at(deg, ed[:, a], 1)
    deg = np.maximum(deg, 1)
    mean_len = np.linalg.norm(co[ed[:, 0]] - co[ed[:, 1]], axis=1).mean()
    curv = -((acc / deg[:, None] - co) * no).sum(1) / mean_len  # 邻居的平均位置在表面之下 → 这里是鼓的

    def blur(x):
        s = np.zeros(n)
        for a, b in ((0, 1), (1, 0)):
            np.add.at(s, ed[:, a], x[ed[:, b]])
        return 0.5 * x + 0.5 * s / deg

    return np.clip(blur(ao), 0, 1), np.clip(blur(curv) * 3.0, -1, 1)


def mesh_object(sc, name, bm):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    sc.collection.objects.link(ob)
    return ob


def join(sc, name, obs):
    bm = bmesh.new()
    for o in obs:
        bm.from_mesh(o.data)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for o in obs:
        bpy.data.objects.remove(o, do_unlink=True)
    ob = bpy.data.objects.new(name, me)
    sc.collection.objects.link(ob)
    return ob


def ground(ob):
    """让最低点落在 z = 0，并统一平滑着色"""
    zmin = min(v.co.z for v in ob.data.vertices)
    for v in ob.data.vertices:
        v.co.z -= zmin
    for p in ob.data.polygons:
        p.use_smooth = True
    ob.data.update()


def export_bin(ob, name):
    me = ob.data
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    me.update()
    # Blender (x, y, z) → three.js (x, z, -y)：是一次旋转，三角形绕序不变
    verts = [(v.co.x, v.co.z, -v.co.y) for v in me.vertices]
    norms = [(v.normal.x, v.normal.z, -v.normal.y) for v in me.vertices]
    idx = [i for p in me.polygons for i in p.vertices]
    if len(verts) >= 65536:
        raise RuntimeError("顶点太多，索引放不进 16 位")
    ao, curv = bake_cavity(me)
    mn = [min(v[k] for v in verts) for k in range(3)]
    mx = [max(v[k] for v in verts) for k in range(3)]
    size = [max(1e-6, mx[k] - mn[k]) for k in range(3)]
    path = os.path.join(OUT, name + ".bin")
    with open(path, "wb") as f:
        # YMY2 = YMY1 + 每顶点两个字节（凹处、棱角）
        f.write(b"YMY2")
        f.write(struct.pack("<II", len(verts), len(idx)))
        f.write(struct.pack("<6f", *mn, *size))
        for v in verts:
            f.write(struct.pack("<3H", *[max(0, min(65535, round((v[k] - mn[k]) / size[k] * 65535))) for k in range(3)]))
        for n in norms:
            f.write(struct.pack("<3b", *[max(-127, min(127, round(c * 127))) for c in n]))
        f.write(bytes(int(round(a * 255)) for a in ao))
        f.write(bytes(int(round((c * 0.5 + 0.5) * 255)) for c in curv))
        if len(verts) % 2:
            f.write(b"\0")
        f.write(struct.pack("<%dH" % len(idx), *idx))
    return {"verts": len(verts), "tris": len(idx) // 3, "bytes": os.path.getsize(path), "min": [round(s, 3) for s in mn], "size": [round(s, 3) for s in size], "ao": round(float(ao.mean()), 3)}


def preview(sc, name, target, dist, elev=10, azim=-60, res=(1100, 800)):
    """用 Workbench 出一张铜色泥塑质感的预览图（很快，不占 CPU）"""
    cam_data = bpy.data.cameras.new("cam")
    cam = bpy.data.objects.new("cam", cam_data)
    sc.collection.objects.link(cam)
    a = math.radians(azim)
    e = math.radians(elev)
    t = Vector(target)
    cam.location = t + Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e))) * dist
    cam.rotation_euler = (t - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam_data.lens = 70
    sc.camera = cam
    sc.render.engine = "BLENDER_WORKBENCH"
    sc.render.film_transparent = False
    sh = sc.display.shading
    sh.light = "STUDIO"
    sh.color_type = "SINGLE"
    sh.single_color = (0.72, 0.52, 0.2)
    sh.show_cavity = True
    sh.cavity_type = "BOTH"
    sh.show_shadows = True
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.filepath = os.path.join(SHOTS, name + ".png")
    bpy.ops.render.render(write_still=True, scene=sc.name)
    bpy.data.objects.remove(cam, do_unlink=True)
    return sc.render.filepath


# ---------------------------------------------------------------- 铜梅花鹿：昂首伫立
def build_deer(sc):
    S = 1.2  # 铜像比真鹿略大
    sc3 = lambda p: tuple(c * S for c in p)
    r = Rig(S)
    # 脊柱：臀 → 腰 → 胸 → 颈 → 头 → 吻。粗细 = (左右半宽, 上下半高)
    r.joint("hip", (-0.5, 0, 1.03), (0.16, 0.19))
    r.joint("loin", (-0.1, 0, 1.06), (0.14, 0.165))
    r.joint("chest", (0.34, 0, 1.04), (0.17, 0.24))
    r.joint("neck0", (0.5, 0, 1.2), (0.115, 0.16))
    r.joint("neck1", (0.61, 0, 1.44), (0.08, 0.105))
    r.joint("skull", (0.7, 0, 1.64), (0.082, 0.088))
    r.joint("face", (0.85, 0, 1.625), (0.06, 0.064))
    r.joint("muzzle", (0.97, 0, 1.59), (0.047, 0.048))
    r.joint("nose", (1.04, 0, 1.575), 0.04)
    r.bone("hip", "loin", "chest", "neck0", "neck1", "skull", "face", "muzzle", "nose")
    r.chain("tail", "hip", [((-0.68, 0, 1.06), 0.05), ((-0.76, 0, 0.98), 0.035)])
    for y in (-1, 1):
        # 前腿：直立，左右一前一后；腕关节略粗，管骨细，蹄冠收一下再放出蹄子
        x = 0.36 + 0.06 * y
        r.chain("fl%d" % y, "chest", [((x, y * 0.12, 0.84), (0.1, 0.07, 0.12)), ((x, y * 0.125, 0.6), 0.047), ((x + 0.015, y * 0.125, 0.46), 0.034), ((x + 0.02, y * 0.125, 0.36), 0.043), ((x + 0.012, y * 0.125, 0.22), 0.026), ((x + 0.005, y * 0.125, 0.1), 0.033), ((x + 0.03, y * 0.125, 0.06), 0.027), ((x + 0.055, y * 0.125, 0.028), (0.052, 0.037, 0.03))])
        # 后腿：大腿粗壮，飞节向后折
        x = -0.5 - 0.07 * y
        r.chain("hl%d" % y, "hip", [((x, y * 0.13, 0.82), (0.14, 0.09, 0.15)), ((x + 0.09, y * 0.14, 0.6), (0.075, 0.052, 0.075)), ((x - 0.02, y * 0.14, 0.47), 0.038), ((x - 0.1, y * 0.14, 0.37), 0.043), ((x - 0.078, y * 0.14, 0.22), 0.026), ((x - 0.055, y * 0.14, 0.1), 0.033), ((x - 0.03, y * 0.14, 0.06), 0.027), ((x, y * 0.14, 0.028), (0.052, 0.037, 0.03))])
    bm = Clay()
    rig_blobs(bm, r)
    B = lambda c, rad, rot=(0, 0, 0): blob(bm, sc3(c), sc3(rad), rot)
    K = lambda pts, radii, squash=(1, 1, 1): stroke(bm, [sc3(p) for p in pts], [x * S for x in radii], 4, squash)
    # 躯干的大块：胸廓、鬐甲、前胸；雄鹿颈下的长毛
    B((0.1, 0, 1.0), (0.31, 0.195, 0.215))
    B((0.3, 0, 1.2), (0.16, 0.062, 0.1))
    B((0.44, 0, 1.02), (0.09, 0.1, 0.13))
    K([(0.5, 0, 1.07), (0.6, 0, 1.3), (0.69, 0, 1.51)], [0.1, 0.08, 0.055])
    B((0.8, 0, 1.585), (0.1, 0.04, 0.045))  # 下颌
    for y in (-1, 1):
        B((0.33, y * 0.125, 0.98), (0.12, 0.06, 0.2), rot=(0, 0.25, 0))  # 肩胛与肩肌
        B((0.385, y * 0.11, 0.85), (0.05, 0.04, 0.075))  # 肘
        B((-0.46, y * 0.115, 0.95), (0.2, 0.08, 0.2), rot=(0, -0.2, 0))  # 臀与股
        B((-0.42, y * 0.125, 0.78), (0.075, 0.045, 0.1))  # 后膝
        B((-0.5 - 0.07 * y - 0.135, y * 0.14, 0.4), (0.034, 0.022, 0.05))  # 飞节后面的跟骨尖
        K([(0.665, y * 0.08, 1.7), (0.62, y * 0.15, 1.775), (0.575, y * 0.205, 1.8)], [0.03, 0.035, 0.012], squash=(1, 0.5, 1))  # 耳：向后外侧展开
        B((0.775, y * 0.066, 1.675), (0.024, 0.02, 0.022))  # 眼
        K([(0.735, y * 0.07, 1.706), (0.79, y * 0.073, 1.702), (0.83, y * 0.06, 1.678)], [0.015, 0.018, 0.012])  # 眉骨
        B((0.8, y * 0.045, 1.6), (0.07, 0.035, 0.05))  # 颊

    def detail(ob):
        D = lambda c, rad, d: dent(ob, sc3(c), rad * S, d * S)
        C = lambda pts, rad, d: crease(ob, [sc3(p) for p in pts], rad * S, d * S)
        for y in (-1, 1):
            C([(0.45, y * 0.17, 1.16), (0.475, y * 0.19, 0.98), (0.44, y * 0.16, 0.8)], 0.065, 0.009)  # 肩前的沟
            C([(0.2, y * 0.2, 1.14), (0.215, y * 0.21, 0.98), (0.3, y * 0.17, 0.8)], 0.055, 0.005)  # 肩后的沟
            C([(-0.27, y * 0.17, 1.1), (-0.3, y * 0.18, 0.93), (-0.36, y * 0.14, 0.76)], 0.075, 0.011)  # 胁：大腿前面那道凹
            for i in range(4):
                x = -0.14 + i * 0.085
                C([(x + 0.02, y * 0.19, 1.1), (x, y * 0.21, 0.98), (x - 0.03, y * 0.19, 0.86)], 0.026, 0.0045)  # 肋
            C([(0.56, y * 0.1, 1.2), (0.63, y * 0.075, 1.38), (0.7, y * 0.06, 1.54)], 0.025, 0.006)  # 颈侧的沟
            D((1.063, y * 0.022, 1.585), 0.016, 0.008)  # 鼻孔
            C([(1.07, y * 0.02, 1.553), (1.0, y * 0.045, 1.556), (0.92, y * 0.05, 1.565)], 0.011, 0.006)  # 口裂
            D((0.81, y * 0.07, 1.648), 0.022, 0.006)  # 泪窝
            for leg, x0 in (("f", 0.36 + 0.06 * y), ("h", -0.5 - 0.07 * y)):
                yy = y * (0.125 if leg == "f" else 0.14)
                C([(x0 + 0.055 + 0.05, yy, 0.03), (x0 + 0.055 - 0.02, yy, 0.03)] if leg == "f" else [(x0 + 0.05, yy, 0.03), (x0 - 0.02, yy, 0.03)], 0.009, 0.006)  # 偶蹄的蹄缝

    body = fuse(sc, "DeerBody", bm, 0.011, 10500, smooth=4, detail=detail)

    # 鹿角：主干先向外向后，再向上向前回弯；分出眉叉、中叉、顶叉。每一叉都从主干的中心线上长出来
    ab = bmesh.new()
    P = lambda x, y, z: (x * S, y * S, z * S)
    for y in (-1, 1):
        x = 0.72
        beam = [P(x, y * 0.045, 1.64), P(x - 0.04, y * 0.13, 1.92), P(x - 0.12, y * 0.25, 2.18), P(x - 0.09, y * 0.3, 2.42), P(x + 0.02, y * 0.27, 2.6)]
        tube(ab, beam, [0.032 * S, 0.026 * S, 0.021 * S, 0.016 * S, 0.007 * S], sides=7, sub=4)
        tube(ab, [beam[1], P(x + 0.1, y * 0.15, 1.99), P(x + 0.21, y * 0.18, 2.12)], [0.02 * S, 0.014 * S, 0.006 * S])
        tube(ab, [beam[2], P(x + 0.0, y * 0.31, 2.27), P(x + 0.12, y * 0.36, 2.38)], [0.017 * S, 0.012 * S, 0.005 * S])
        tube(ab, [beam[3], P(x - 0.15, y * 0.33, 2.5), P(x - 0.2, y * 0.34, 2.58)], [0.013 * S, 0.009 * S, 0.004 * S])
    antlers = mesh_object(sc, "DeerAntlers", ab)
    ob = join(sc, "Deer", [body, antlers])
    ground(ob)
    return ob


# ---------------------------------------------------------------- 铜猎犬：三种姿态，都张口吐水
# 0 伏身前扑（四肢伸开）  1 收拢腾跃（前后腿收在身下，弓背）  2 立定昂首而吠
HOUND_POSES = [
    dict(
        loin=0.615, head=(0.0, 0.0),
        flR=[(0.27, 0.45), (0.39, 0.28), (0.5, 0.15), (0.535, 0.11), (0.58, 0.058), (0.645, 0.03)],
        flL=[(0.33, 0.47), (0.5, 0.34), (0.63, 0.225), (0.665, 0.195), (0.71, 0.15), (0.775, 0.118)],
        hlR=[(-0.33, 0.48), (-0.25, 0.3), (-0.34, 0.235), (-0.43, 0.176), (-0.465, 0.1), (-0.49, 0.03)],
        hlL=[(-0.46, 0.47), (-0.47, 0.28), (-0.58, 0.232), (-0.69, 0.186), (-0.755, 0.125), (-0.82, 0.072)],
        tail=[(-0.56, 0.65), (-0.74, 0.72), (-0.87, 0.86)],
    ),
    dict(
        loin=0.665, head=(0.02, -0.075),
        flR=[(0.27, 0.45), (0.3, 0.29), (0.215, 0.175), (0.185, 0.135), (0.15, 0.08), (0.205, 0.03)],
        flL=[(0.3, 0.46), (0.41, 0.335), (0.345, 0.215), (0.315, 0.18), (0.275, 0.13), (0.33, 0.095)],
        hlR=[(-0.33, 0.48), (-0.2, 0.33), (-0.225, 0.25), (-0.25, 0.185), (-0.16, 0.1), (-0.07, 0.03)],
        hlL=[(-0.39, 0.48), (-0.28, 0.34), (-0.31, 0.26), (-0.34, 0.2), (-0.26, 0.11), (-0.17, 0.03)],
        tail=[(-0.56, 0.6), (-0.72, 0.52), (-0.86, 0.5)],
    ),
    dict(
        loin=0.625, head=(-0.035, 0.085),
        flR=[(0.27, 0.45), (0.295, 0.28), (0.3, 0.16), (0.3, 0.12), (0.305, 0.065), (0.345, 0.03)],
        flL=[(0.31, 0.46), (0.375, 0.3), (0.415, 0.175), (0.42, 0.135), (0.435, 0.075), (0.485, 0.03)],
        hlR=[(-0.33, 0.48), (-0.265, 0.3), (-0.33, 0.23), (-0.405, 0.165), (-0.41, 0.085), (-0.375, 0.03)],
        hlL=[(-0.44, 0.47), (-0.415, 0.29), (-0.485, 0.225), (-0.565, 0.16), (-0.575, 0.085), (-0.54, 0.03)],
        tail=[(-0.56, 0.67), (-0.7, 0.8), (-0.76, 0.96)],
    ),
]


def build_hound(sc, pose=0):
    S = 1.2
    Q = HOUND_POSES[pose]
    hx, hz = Q["head"]
    sc3 = lambda p: tuple(c * S for c in p)
    Hd = lambda p: (p[0] + hx, p[1], p[2] + hz)  # 头上的东西跟着头走
    r = Rig(S)
    r.joint("hip", (-0.4, 0, 0.62), (0.098, 0.118))
    r.joint("loin", (-0.07, 0, Q["loin"]), (0.072, 0.086))  # 细腰
    r.joint("chest", (0.26, 0, 0.58), (0.112, 0.16))
    r.joint("neck0", (0.42, 0, 0.67), (0.084, 0.104))
    r.joint("neck1", (0.55 + hx * 0.5, 0, 0.79 + hz * 0.6), (0.064, 0.076))
    r.joint("skull", Hd((0.655, 0, 0.878)), (0.073, 0.072))
    r.joint("stop", Hd((0.74, 0, 0.876)), (0.05, 0.044))  # 额段：头骨到吻的落差
    r.joint("muzzle", Hd((0.84, 0, 0.868)), (0.039, 0.031))
    r.joint("nose", Hd((0.915, 0, 0.862)), (0.033, 0.029))
    r.bone("hip", "loin", "chest", "neck0", "neck1", "skull", "stop", "muzzle", "nose")
    r.chain("tail", "hip", [((x, 0, z), rad) for (x, z), rad in zip(Q["tail"], (0.034, 0.024, 0.016))])
    paw = (0.056, 0.035, 0.027)
    # 腿：肩/股 → 肘/膝 → 腕/飞节（一个骨节）→ 掌 → 爪
    front = [(0.068, 0.048, 0.075), 0.037, 0.026, 0.031, 0.024, paw]
    hind = [(0.105, 0.064, 0.105), 0.047, 0.033, 0.034, 0.023, paw]
    for name, y, rads in (("flR", -0.09, front), ("flL", 0.09, front), ("hlR", -0.105, hind), ("hlL", 0.105, hind)):
        r.chain(name, "chest" if name[0] == "f" else "hip", [((x, y * (0.94 if i == 0 else 1), z), rad) for i, ((x, z), rad) in enumerate(zip(Q[name], rads))])
    bm = Clay()
    rig_blobs(bm, r)
    B = lambda c, rad, rot=(0, 0, 0): blob(bm, sc3(c), sc3(rad), rot)
    K = lambda pts, radii, squash=(1, 1, 1): stroke(bm, [sc3(p) for p in pts], [x * S for x in radii], 4, squash)
    B((0.24, 0, 0.5), (0.17, 0.095, 0.125))  # 深胸：猎犬的胸骨像船的龙骨
    B((0.09, 0, 0.6), (0.2, 0.1, 0.115))  # 胸廓
    # 下颌：张着口，与上吻之间留一道缝，水从这里射出
    K([Hd((0.7, 0, 0.836)), Hd((0.8, 0, 0.806)), Hd((0.893, 0, 0.782))], [0.036, 0.027, 0.019], squash=(1, 0.9, 0.75))
    K([Hd((0.8, 0, 0.83)), Hd((0.87, 0, 0.812))], [0.012, 0.01], squash=(1, 1.5, 0.6))  # 舌
    for y in (-1, 1):
        B((0.25, y * 0.085, 0.575), (0.095, 0.048, 0.15), rot=(0, 0.3, 0))  # 肩
        B((-0.37, y * 0.085, 0.57), (0.15, 0.052, 0.14), rot=(0, -0.3, 0))  # 股
        K([Hd((0.64, y * 0.06, 0.922)), Hd((0.6, y * 0.09, 0.895)), Hd((0.562, y * 0.1, 0.86))], [0.02, 0.023, 0.01], squash=(1, 0.5, 1))  # 耳：向后贴着（奔跑时的"玫瑰耳"）
        B(Hd((0.715, y * 0.05, 0.908)), (0.018, 0.015, 0.016))  # 眼
        K([Hd((0.68, y * 0.052, 0.932)), Hd((0.72, y * 0.055, 0.93)), Hd((0.755, y * 0.045, 0.912))], [0.011, 0.013, 0.009])  # 眉骨
    # 项圈：猎犬的标志
    ring = []
    cx, cz = 0.5 + hx * 0.35, 0.745 + hz * 0.4
    for i in range(13):
        a = i / 12 * math.tau
        ring.append((cx + -0.678 * math.sin(a) * 0.1, math.cos(a) * 0.08, cz + 0.735 * math.sin(a) * 0.1))
    K(ring, [0.015] * 13, squash=(1.5, 1, 1))

    def detail(ob):
        D = lambda c, rad, d: dent(ob, sc3(c), rad * S, d * S)
        C = lambda pts, rad, d: crease(ob, [sc3(p) for p in pts], rad * S, d * S)
        for y in (-1, 1):
            C([(0.36, y * 0.11, 0.7), (0.38, y * 0.125, 0.58), (0.34, y * 0.1, 0.46)], 0.03, 0.009)  # 肩前的沟
            C([(-0.19, y * 0.09, 0.69), (-0.21, y * 0.09, 0.6), (-0.25, y * 0.07, 0.52)], 0.035, 0.012)  # 胁
            for i in range(5):
                x = -0.06 + i * 0.062
                C([(x + 0.015, y * 0.1, 0.68), (x, y * 0.115, 0.59), (x - 0.02, y * 0.1, 0.5)], 0.017, 0.0045)  # 肋：瘦犬的肋骨看得见
            D(Hd((0.945, y * 0.014, 0.868)), 0.011, 0.006)  # 鼻孔
            C([(-0.3, y * 0.13, 0.62), (-0.26, y * 0.145, 0.5), (-0.24, y * 0.15, 0.38)], 0.02, 0.005)  # 大腿外侧肌肉之间的沟

    ob = fuse(sc, "Hound%d" % pose, bm, 0.0095, 4000, smooth=4, detail=detail)
    ground(ob)
    return ob


# ---------------------------------------------------------------- 吐水的狮首
def build_lion(sc):
    bm = Clay()

    # 写形体时用 (x 右, f 朝前凸出多少, z 上)，f 越大越靠近观者
    def E(x, f, z, rx, rf, rz, seg=16):
        blob(bm, (x, -f, z), (rx, rf, rz), seg=seg)

    def K(pts, radii, sub=4, squash=(1, 1, 1)):
        stroke(bm, [(p[0], -p[1], p[2]) for p in pts], radii, sub, squash)

    E(0, -0.15, 0.0, 0.46, 0.05, 0.46, seg=24)  # 贴在龛壁上的底盘
    E(0, 0.0, 0.1, 0.3, 0.25, 0.3, seg=24)  # 头骨
    E(0, 0.12, 0.28, 0.22, 0.14, 0.13, seg=20)  # 额
    E(0, 0.2, -0.1, 0.18, 0.2, 0.16, seg=20)  # 吻的基座
    # 鼻梁：一道宽而平的梁，自眉心向鼻头渐宽；两侧有斜坡过渡到面颊，所以是一道楔形的隆起而不是一根管子
    K([(0, 0.255, 0.19), (0, 0.31, 0.08), (0, 0.365, -0.02), (0, 0.4, -0.07)], [0.042, 0.05, 0.058, 0.06], squash=(1.6, 1, 1))
    E(0, 0.425, -0.1, 0.098, 0.05, 0.06)  # 鼻头：比鼻梁宽的一块软垫
    E(0, 0.19, -0.335, 0.075, 0.13, 0.026)  # 舌：口里一片，水从上面淌出来
    E(0, 0.19, -0.46, 0.14, 0.15, 0.08, seg=20)  # 下颌
    K([(-0.12, 0.26, -0.415), (0, 0.325, -0.4), (0.12, 0.26, -0.415)], [0.02, 0.024, 0.02])  # 下唇
    for sx in (-1, 1):
        E(sx * 0.095, 0.245, 0.0, 0.1, 0.11, 0.13)  # 鼻梁两侧的斜坡
        E(sx * 0.145, 0.19, 0.275, 0.13, 0.09, 0.075)  # 眉上的额肉：让眉弓是一道棱而不是一根管子
        E(sx * 0.075, 0.4, -0.108, 0.042, 0.04, 0.036)  # 鼻翼
        E(sx * 0.105, 0.31, -0.2, 0.112, 0.115, 0.084)  # 须垫：左右两团，中间自然成人中
        E(sx * 0.245, 0.09, -0.03, 0.135, 0.13, 0.18)  # 颧
        # 眉弓：内端压低（怒目），外端向后收进颧骨
        K([(sx * 0.055, 0.262, 0.178), (sx * 0.14, 0.262, 0.228), (sx * 0.235, 0.205, 0.225), (sx * 0.295, 0.13, 0.175)], [0.032, 0.04, 0.036, 0.026], squash=(1, 1, 0.85))
        E(sx * 0.142, 0.23, 0.098, 0.06, 0.05, 0.05)  # 眼球：露在眉弓下面
        K([(sx * 0.072, 0.258, 0.112), (sx * 0.142, 0.28, 0.156), (sx * 0.212, 0.24, 0.122)], [0.013, 0.016, 0.013])  # 上眼睑
        K([(sx * 0.072, 0.258, 0.088), (sx * 0.142, 0.272, 0.044), (sx * 0.212, 0.24, 0.078)], [0.012, 0.015, 0.012])  # 下眼睑
        # 耳：一片薄薄的圆耳，外缘一圈卷边
        E(sx * 0.315, 0.1, 0.315, 0.072, 0.024, 0.082)
        K([(sx * 0.25, 0.13, 0.26), (sx * 0.275, 0.14, 0.38), (sx * 0.35, 0.13, 0.4), (sx * 0.39, 0.115, 0.31), (sx * 0.365, 0.1, 0.235)], [0.02, 0.024, 0.024, 0.022, 0.018])
        K([(sx * 0.195, 0.17, -0.21), (sx * 0.2, 0.13, -0.32), (sx * 0.15, 0.16, -0.43)], [0.03, 0.025, 0.03])  # 嘴角：连起上唇与下颌，围成张开的口
        K([(sx * 0.09, 0.345, -0.265), (sx * 0.087, 0.35, -0.345)], [0.023, 0.006], sub=3)  # 上犬齿
        K([(sx * 0.058, 0.3, -0.405), (sx * 0.057, 0.305, -0.36)], [0.016, 0.005], sub=3)  # 下犬齿
        K([(sx * 0.095, 0.16, -0.49), (sx * 0.125, 0.14, -0.59), (sx * 0.09, 0.09, -0.68)], [0.055, 0.042, 0.01])  # 颔下的须
    K([(0, 0.2, -0.51), (0.0, 0.19, -0.61), (0.02, 0.13, -0.72)], [0.062, 0.05, 0.01])  # 须的正中一绺

    # 鬃毛：三层火焰状的毛绺，像扁扁的舌头一层压一层。
    # 每一绺从脸的边缘长出，向外并向下垂，左右摆成 S 形；大半程都是饱满的，到末了才收尖，梢部贴回龛壁。
    def lock(a, ax, az, L, f0, r0, wig, phase):
        sa, ca = math.sin(a), math.cos(a)
        side = 1 if sa >= 0 else -1
        droop = 0.3 + 0.7 * abs(sa)
        pts, rr = [], []
        N = 7
        for k in range(N):
            t = k / (N - 1)
            w = wig * math.sin(t * math.tau * 0.85 + phase) * (0.25 + 0.75 * t)
            x = ax * sa + sa * L * t + ca * w + side * 0.4 * max(0.0, ca) * L * t * t
            z = 0.05 + az * ca + ca * L * t - sa * w - droop * 0.55 * L * t * t
            f = f0 - 0.13 * t * t + 0.035 * math.sin(math.pi * t)
            pts.append((x, f, z))
            rr.append(r0 * max(0.08, 1.0 - t ** 2.3))
        K(pts, rr, sub=3, squash=(1, 0.6, 1))

    layers = [
        # 绺数, 根部椭圆 (横, 竖), 长, 凸出, 粗, 摆幅
        (16, 0.29, 0.32, 0.16, 0.13, 0.062, 0.04),
        (20, 0.325, 0.36, 0.2, 0.075, 0.07, 0.05),
        (24, 0.36, 0.395, 0.24, 0.015, 0.074, 0.06),
    ]
    for li, (n, ax, az, L, f0, r0, wig) in enumerate(layers):
        for i in range(n):
            a = -math.pi + (i + 0.5) / n * math.tau
            if li < 2 and abs(a) > math.pi - 0.55:
                continue  # 下巴正下方留给胡须
            if li < 2 and abs(abs(a) - 0.8) < (0.27 if li == 0 else 0.15):
                continue  # 让耳朵从鬃毛里露出来
            h = math.sin(i * 12.9898 + li * 78.233) * 43758.5453
            h -= math.floor(h)  # 0..1 的伪随机数，让每一绺略有不同
            longer = 1 + 0.35 * (1 - math.cos(a)) / 2  # 越往下越长
            lock(a + (h - 0.5) * 0.12, ax, az, L * longer * (0.85 + 0.3 * h), f0, r0 * (0.9 + 0.2 * h), wig * (1 if i % 2 else -1), h * 4.0)

    ob = fuse(sc, "Lion", bm, 0.0095, 10000, smooth=2)
    s = 1.2
    for v in ob.data.vertices:
        v.co *= s
    for p in ob.data.polygons:
        p.use_smooth = True
    ob.data.update()
    return ob


sc = scene()
result = {}
T0 = time.time()
if "deer" in WHAT:
    clear(sc)
    ob = build_deer(sc)
    result["deer"] = export_bin(ob, "deer")
    preview(sc, "bl-deer", (0.15, 0, 1.5), 12)
    preview(sc, "bl-deer-head", (0.85, 0, 1.95), 4.2, elev=6, azim=-50)
if "hound" in WHAT:
    for k in range(len(HOUND_POSES)):
        clear(sc)
        ob = build_hound(sc, k)
        result["hound%d" % k] = export_bin(ob, "hound%d" % k)
        preview(sc, "bl-hound%d" % k, (0.05, 0, 0.55), 6.5)
if "lion" in WHAT:
    clear(sc)
    ob = build_lion(sc)
    result["lion"] = export_bin(ob, "lion")
    preview(sc, "bl-lion", (0, 0, 0), 5.6, elev=4, azim=-90)
    preview(sc, "bl-lion-side", (0, 0, 0), 5.6, elev=12, azim=-48)
result["seconds"] = round(time.time() - T0, 1)
print(result)
