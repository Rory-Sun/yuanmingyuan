# 用 Blender 雕塑海晏堂的十二生肖：一个穿袍端坐的石身（十二尊共用），十二个铜兽首。
#
#   node tools/blender/bl.cjs run tools/blender/make_zodiac.py
#
# 雕塑的工具（捏泥、融合、下刀、算铜锈、导出）都在 make_statues.py 的前半截，这里直接借用。
# 坐标：Blender 里 Z 朝上，像的脸朝 -Y；脚踩在 z = 0（就是石台的台面）。导出时转成 three.js 的 Y 朝上、脸朝 +z。
# 原物是清宫造办处按郎世宁的稿子铸的：兽首铜铸，人身石雕，身着袍服坐在池边的石台上。
# 已经回归的七件（牛、虎、猴、猪、马、鼠、兔）口鼻写实、毛发成绺；龙、蛇、羊、鸡、狗至今下落不明，这五件是按同一路手法推想的。

import os

_src = open(os.path.join(r"D:\study\claude-code\yuanmingyuan", "tools", "blender", "make_statues.py"), encoding="utf-8").read()
exec(_src.split("# ---------------------------------------------------------------- 铜梅花鹿")[0], globals())

S = 1.2  # 比真人略大，隔着水池也看得清
HS = 1.12  # 兽首再略大一点（原物的头也偏大）
NECK = 1.03  # 脖子与石身相接处的高度（未放大前）
WHAT = ["heads"]  # 石身没改就不用重做（要重做时加上 "body"）
ONLY = []  # 只重做其中几个兽首时填名字，例如 ["tiger", "monkey"]；空 = 全部
NAMES = ["rat", "ox", "tiger", "rabbit", "dragon", "snake", "horse", "goat", "monkey", "rooster", "dog", "pig"]


def smooth_shade(ob):
    for p in ob.data.polygons:
        p.use_smooth = True
    ob.data.update()


def apply_cuts(ob, cuts):
    for c in cuts:
        if c[0] == "d":
            dent(ob, c[1], c[2], c[3])
        else:
            crease(ob, c[1], c[2], c[3])


# ---------------------------------------------------------------- 人身：穿袍端坐，双手拢在袖里
def build_body(sc):
    bm = Clay()
    P = lambda p: (p[0] * S, -p[1] * S, p[2] * S)  # 写的时候用 (右, 朝前, 上)
    R = lambda r: (r[0] * S, r[1] * S, r[2] * S)
    B = lambda c, rad, seg=16: blob(bm, P(c), R(rad), (0, 0, 0), seg)
    K = lambda pts, radii, squash=(1, 1, 1), sub=4: stroke(bm, [P(p) for p in pts], [r * S for r in radii], sub, squash)
    cuts = []
    C = lambda pts, rad, d: cuts.append(("c", [P(p) for p in pts], rad * S, d * S))

    # 袍子从腰以下像钟一样罩下来，把坐墩整个盖住
    B((0, 0.1, 0.25), (0.26, 0.3, 0.27), seg=24)
    B((0, -0.02, 0.44), (0.23, 0.19, 0.14), seg=20)  # 臀
    K([(0, 0, 0.55), (0, 0.0, 0.7), (0, 0.012, 0.86), (0, 0.0, 0.955)], [0.15, 0.135, 0.15, 0.122], squash=(1.14, 0.8, 1))  # 躯干
    K([(0, 0, 0.97), (0, 0.005, 1.03)], [0.066, 0.062])  # 颈（石），铜首插在上面
    # 交领：一圈立起来的领子，前面低
    ring = [(0.088 * math.sin(i / 12 * math.tau), 0.078 * math.cos(i / 12 * math.tau) + 0.008, 1.0 - 0.04 * math.cos(i / 12 * math.tau)) for i in range(13)]
    K(ring, [0.021] * 13)
    # 腰带
    belt = [(0.17 * math.sin(i / 16 * math.tau), 0.126 * math.cos(i / 16 * math.tau), 0.715) for i in range(17)]
    K(belt, [0.02] * 17, squash=(1, 1, 1.3))
    for sx in (-1, 1):
        B((sx * 0.165, 0, 0.945), (0.082, 0.085, 0.066))  # 肩：溜肩
        K([(sx * 0.195, 0, 0.93), (sx * 0.24, 0.045, 0.79), (sx * 0.225, 0.13, 0.7)], [0.064, 0.062, 0.066])  # 上臂
        # 小臂：往里收到胸腹之间，袖子越到袖口越阔，两只袖口对在一起
        K([(sx * 0.225, 0.13, 0.7), (sx * 0.14, 0.225, 0.7), (sx * 0.035, 0.265, 0.705)], [0.066, 0.076, 0.088], squash=(1, 0.8, 1.15))
        K([(sx * 0.19, 0.17, 0.665), (sx * 0.15, 0.215, 0.58), (sx * 0.085, 0.25, 0.535)], [0.05, 0.062, 0.04], squash=(1, 0.7, 1))  # 袖子垂下来的那一兜
        K([(sx * 0.1, 0.0, 0.5), (sx * 0.14, 0.22, 0.515), (sx * 0.15, 0.42, 0.5)], [0.105, 0.098, 0.088])  # 大腿
        K([(sx * 0.15, 0.42, 0.5), (sx * 0.152, 0.455, 0.28), (sx * 0.15, 0.45, 0.07)], [0.088, 0.08, 0.08])  # 小腿（袍子裹着）
        B((sx * 0.1, 0.53, 0.03), (0.046, 0.07, 0.032))  # 鞋尖从袍下露出来
        B((sx * 0.225, 0.2, 0.27), (0.07, 0.23, 0.26))  # 袍子的侧面
    B((0, 0.2, 0.49), (0.17, 0.25, 0.085))  # 两膝之间绷着的袍面
    B((0, 0.447, 0.25), (0.19, 0.078, 0.25))  # 两小腿之间垂下的袍：只略凹进去一点，是一件袍子而不是两条裤腿
    K([(-0.25, 0.36, 0.035), (-0.13, 0.5, 0.032), (0.13, 0.5, 0.032), (0.25, 0.36, 0.035)], [0.034, 0.036, 0.036, 0.034])  # 下摆
    K([(-0.275, 0.3, 0.035), (-0.285, 0.05, 0.035), (-0.2, -0.165, 0.035), (0, -0.215, 0.035), (0.2, -0.165, 0.035), (0.285, 0.05, 0.035), (0.275, 0.3, 0.035)], [0.032] * 7)  # 下摆绕到身后

    # 衣纹
    C([(-0.07, 0.075, 0.99), (0.02, 0.14, 0.88), (0.11, 0.145, 0.76)], 0.016, 0.009)  # 右衽：领子斜压到右腋下
    C([(0, 0.28, 0.57), (0, 0.42, 0.535), (0, 0.5, 0.45)], 0.04, 0.016)  # 两膝之间的袍面往下塌
    C([(0, 0.52, 0.4), (0.01, 0.525, 0.22), (0, 0.53, 0.07)], 0.02, 0.008)
    for sx in (-1, 1):
        C([(sx * 0.07, 0.52, 0.4), (sx * 0.065, 0.53, 0.22), (sx * 0.06, 0.535, 0.07)], 0.018, 0.007)
        C([(sx * 0.215, 0.5, 0.4), (sx * 0.23, 0.5, 0.22), (sx * 0.245, 0.47, 0.07)], 0.02, 0.009)
        C([(sx * 0.29, 0.3, 0.42), (sx * 0.305, 0.28, 0.2), (sx * 0.315, 0.27, 0.07)], 0.022, 0.01)
        C([(sx * 0.295, 0.1, 0.4), (sx * 0.315, 0.08, 0.2), (sx * 0.325, 0.06, 0.07)], 0.022, 0.009)
        C([(sx * 0.285, 0.075, 0.81), (sx * 0.295, 0.115, 0.74), (sx * 0.26, 0.19, 0.715)], 0.016, 0.007)  # 肘弯
        C([(sx * 0.275, 0.02, 0.84), (sx * 0.295, 0.06, 0.775)], 0.014, 0.006)
        C([(sx * 0.2, 0.22, 0.63), (sx * 0.16, 0.26, 0.57), (sx * 0.1, 0.285, 0.53)], 0.014, 0.007)  # 袖兜的褶
        C([(sx * 0.1, 0.13, 0.9), (sx * 0.13, 0.13, 0.8)], 0.014, 0.005)
    C([(0, 0.34, 0.78), (0, 0.355, 0.7), (0, 0.34, 0.63)], 0.012, 0.007)  # 两只袖口相对的缝
    for k in range(5):
        x = -0.16 + k * 0.08
        C([(x, -0.2, 0.42), (x * 1.15, -0.25, 0.22), (x * 1.25, -0.27, 0.07)], 0.02, 0.008)  # 背后的褶

    ob = fuse(sc, "ZodiacBody", bm, 0.011, 2400, smooth=4, detail=lambda o: apply_cuts(o, cuts))
    smooth_shade(ob)
    return ob


# ---------------------------------------------------------------- 兽首
# 兽首左右对称，所以只导出右半边（x ≥ 0），网页里镜像还原：同样的字节数，面数翻一倍。
# 减面时用顶点权重护住五官（眼、鼻孔、口、耳根），后脑勺和脖子多减。
class Head:
    """写形体时用 (x 右, f 朝前, z 上)，原点在脖子与石身相接处"""

    def __init__(self):
        self.bm = Clay()
        self.cuts = []
        self.keep = []  # 要护住细节的地方：(中心, 半径)，Blender 坐标
        self.mouth = (0.25, 0.14)

    @staticmethod
    def p(q):
        return (q[0] * HS * S, -(q[1] * HS + 0.005) * S, (q[2] * HS + NECK) * S)

    def E(self, x, f, z, rx, rf, rz, seg=14):
        k = HS * S
        blob(self.bm, self.p((x, f, z)), (rx * k, rf * k, rz * k), (0, 0, 0), seg)

    def K(self, pts, radii, squash=(1, 1, 1), sub=4):
        stroke(self.bm, [self.p(tuple(q)) for q in pts], [r * HS * S for r in radii], sub, squash)

    def D(self, c, rad, depth):
        self.cuts.append(("d", self.p(tuple(c)), rad * HS * S, depth * HS * S))

    def C(self, pts, rad, depth):
        self.cuts.append(("c", [self.p(tuple(q)) for q in pts], rad * HS * S, depth * HS * S))

    def focus(self, c, r):
        self.keep.append((self.p(tuple(c)), r * HS * S))

    def collar(self, r=0.062):
        ring = [(r * math.sin(i / 12 * math.tau), r * math.cos(i / 12 * math.tau), 0.01) for i in range(13)]
        self.K(ring, [0.016] * 13)

    def neck(self, r=0.054):
        self.K([(0, -0.01, -0.06), (0, 0.0, 0.03), (0, 0.012, 0.11)], [r * 0.94, r, r * 1.05])
        self.collar(max(0.062, r + 0.01))

    def eye(self, sx, x, f, z, r=0.02, out=0.5, slant=0.0, upper=0.36, lower=0.26):
        """眼：眼球半埋在脸里，上下各一道眼睑，围出杏核形的眼裂。out 越大眼睛越朝两侧看；slant > 0 外眼角上挑"""
        a = math.atan(out)
        fw = Vector((sx * math.sin(a), math.cos(a), 0.0))
        t = Vector((sx * math.cos(a), -math.sin(a), slant)).normalized()
        up = Vector((0.0, 0.0, 1.0))
        c = Vector((sx * x, f, z))
        self.E(c.x, c.y, c.z, r, r, r, seg=12)
        pi_ = c - t * (1.22 * r) + fw * (0.42 * r)
        po = c + t * (1.22 * r) + fw * (0.28 * r)
        ui = c - t * (0.62 * r) + up * (0.6 * r) + fw * (0.68 * r)
        um = c + up * (0.8 * r) + fw * (0.74 * r)
        uo = c + t * (0.62 * r) + up * (0.58 * r) + fw * (0.6 * r)
        li = c - t * (0.62 * r) - up * (0.5 * r) + fw * (0.64 * r)
        lm = c - up * (0.7 * r) + fw * (0.7 * r)
        lo = c + t * (0.62 * r) - up * (0.48 * r) + fw * (0.56 * r)
        u, lw = upper * r, lower * r
        self.K([pi_, ui, um, uo, po], [u * 0.7, u, u * 1.1, u, u * 0.7], sub=3)
        self.K([pi_, li, lm, lo, po], [lw * 0.7, lw, lw, lw, lw * 0.7], sub=3)
        self.D(c + fw * r, 0.32 * r, 0.14 * r)  # 瞳孔
        self.focus(c + fw * (0.5 * r), r * 2.6)

    def brow(self, pts, radii):
        """眉弓：不是贴在脸上的一根圆条，而是从脸里鼓出来的一道棱 —— 往里埋一些，上下压扁"""
        self.K([(q[0], q[1] - 0.008, q[2]) for q in pts], radii, squash=(1, 0.9, 0.62))

    def nostril(self, sx, x, f, z, r=0.012, depth=0.008):
        """鼻孔：一道逗号形的小沟，内低外高（刻成圆坑远看像一只眼睛）"""
        self.C([(sx * (x - r * 0.55), f, z - r * 0.5), (sx * (x + r * 0.35), f - r * 0.2, z + r * 0.15), (sx * (x + r * 0.7), f - r * 0.5, z + r * 0.55)], r * 0.55, depth)
        self.focus((sx * x, f, z), r * 2.4)

    def leaf(self, base, tip, width, thick=0.0075, normal=(0, 1, 0), cup=0.0, shape="round", bend=(0, 0, 0), rim=0.0):
        """一片薄叶：耳朵、冠、肉髯、鬣。从 base 到 tip，半宽 width；normal 是叶面朝哪边，cup > 0 两边向那一侧卷（耳廓）"""
        B = Vector(base)
        axis = Vector(tip) - B
        L = axis.length
        a = axis / L
        n = Vector(normal)
        n = (n - a * n.dot(a)).normalized()
        side = a.cross(n)
        bendv = Vector(bend)
        nt = max(4, int(L / (thick * 0.85)))
        for i in range(nt + 1):
            t = i / nt
            if shape == "round":
                w = math.sqrt(max(0.0, 1 - (2 * t - 1) ** 2))
            elif shape == "point":
                w = min(1.0, (t / 0.2) ** 0.6) * (1 - t) ** 0.7
            else:  # spoon：两头收、中段宽、梢部略窄
                w = math.sin(math.pi * min(1.0, t)) ** 0.5 * (1 - 0.22 * t)
            w = max(0.0, min(1.0, w)) * width
            c = B + axis * t + bendv * math.sin(math.pi * t)
            ns = max(0, int(w / (thick * 0.85)))
            for j in range(-ns, ns + 1):
                s = j / ns if ns else 0.0
                q = c + side * (w * s) + n * (cup * w * s * s)
                r = max(thick, rim) if (rim and abs(j) == ns) else thick
                self.E(q.x, q.y, q.z, r, r, r, seg=8)

    def lock(self, pts, r, flat=(1, 0.55, 1), sub=3):
        """一绺毛：根部饱满，到梢收尖，截面压扁"""
        n = len(pts)
        self.K(pts, [r * max(0.22, 1.0 - (i / (n - 1)) ** 1.8) for i in range(n)], squash=flat, sub=sub)


def h_rat(h):
    h.neck(0.05)
    h.E(0, 0.025, 0.2, 0.08, 0.1, 0.082, seg=20)
    h.E(0, 0.07, 0.232, 0.058, 0.06, 0.048)  # 额
    h.K([(0, 0.09, 0.2), (0, 0.17, 0.185), (0, 0.24, 0.169), (0, 0.278, 0.161)], [0.064, 0.048, 0.033, 0.021])  # 尖吻
    h.E(0, 0.292, 0.164, 0.015, 0.013, 0.013)  # 鼻头
    h.K([(0, 0.07, 0.143), (0, 0.17, 0.138), (0, 0.25, 0.144)], [0.044, 0.031, 0.015], squash=(1, 1, 0.75))  # 下颌
    for sx in (-1, 1):
        h.E(sx * 0.052, 0.07, 0.168, 0.042, 0.06, 0.05)  # 腮
        h.E(sx * 0.026, 0.228, 0.157, 0.025, 0.034, 0.022)  # 须垫
        h.eye(sx, 0.055, 0.125, 0.23, r=0.016, out=0.75)
        # 圆而大的耳，像两只小碟子朝前张着
        h.leaf((sx * 0.058, -0.012, 0.258), (sx * 0.125, -0.05, 0.372), 0.052, thick=0.007, normal=(sx * 0.42, 0.9, 0.1), cup=0.32, shape="round", rim=0.0105)
        for k in range(3):  # 须垫上的胡须沟
            h.C([(sx * 0.018, 0.256, 0.17 - k * 0.011), (sx * 0.044, 0.215, 0.174 - k * 0.013), (sx * 0.06, 0.17, 0.172 - k * 0.015)], 0.005, 0.003)
        h.K([(sx * 0.01, 0.258, 0.144), (sx * 0.01, 0.26, 0.133)], [0.009, 0.006], sub=2)  # 门齿：只露一点
        h.C([(sx * 0.004, 0.276, 0.143), (sx * 0.034, 0.22, 0.146), (sx * 0.05, 0.15, 0.152)], 0.007, 0.004)  # 口缝
        h.nostril(sx, 0.008, 0.303, 0.166, 0.005, 0.003)
    h.C([(0, 0.3, 0.158), (0, 0.283, 0.146)], 0.005, 0.003)  # 人中
    h.focus((0, 0.26, 0.15), 0.05)
    h.mouth = (0.275, 0.142)


def h_ox(h):
    h.neck(0.066)
    h.E(0, 0.02, 0.205, 0.104, 0.105, 0.1, seg=20)
    h.E(0, 0.085, 0.24, 0.08, 0.05, 0.07)  # 宽而平的额
    h.K([(0, 0.1, 0.19), (0, 0.158, 0.153), (0, 0.198, 0.12)], [0.07, 0.06, 0.052], squash=(1.1, 1, 0.95))  # 吻：比额头窄，往下收
    h.E(0, 0.22, 0.106, 0.05, 0.023, 0.038)  # 鼻镜
    h.K([(0, 0.05, 0.112), (0, 0.125, 0.084), (0, 0.185, 0.068)], [0.052, 0.042, 0.031], squash=(1.05, 1, 0.85))  # 下颌
    h.K([(0, 0.035, 0.09), (0, 0.045, 0.03), (0, 0.04, -0.04)], [0.036, 0.03, 0.018], squash=(0.6, 1, 1))  # 颔下的垂皮
    for sx in (-1, 1):
        h.E(sx * 0.074, 0.045, 0.154, 0.05, 0.07, 0.07)  # 颊
        h.brow([(sx * 0.045, 0.126, 0.258), (sx * 0.09, 0.118, 0.262), (sx * 0.124, 0.085, 0.25)], [0.014, 0.017, 0.012])  # 眉弓
        h.eye(sx, 0.09, 0.1, 0.226, r=0.021, out=0.9)
        # 角：从额角出来，先向外，再朝前朝上弯
        h.K([(sx * 0.07, -0.005, 0.286), (sx * 0.15, -0.012, 0.304), (sx * 0.215, 0.02, 0.34), (sx * 0.238, 0.07, 0.394), (sx * 0.222, 0.1, 0.448)], [0.037, 0.035, 0.029, 0.02, 0.008])
        for k in range(3):  # 角根的环纹
            a = 0.09 + k * 0.03
            h.C([(sx * a, 0.03, 0.29 + k * 0.006), (sx * a, -0.005, 0.325 + k * 0.006), (sx * a, -0.04, 0.29 + k * 0.006)], 0.006, 0.003)
        h.leaf((sx * 0.1, -0.03, 0.222), (sx * 0.215, -0.055, 0.2), 0.034, thick=0.007, normal=(0, 1, 0.2), cup=0.42, shape="point", rim=0.009)  # 耳：横着伸在角的下面
        h.E(sx * 0.03, 0.232, 0.114, 0.017, 0.011, 0.014)  # 鼻翼
        h.nostril(sx, 0.03, 0.246, 0.114, 0.012, 0.008)
        h.C([(sx * 0.018, 0.212, 0.082), (sx * 0.056, 0.172, 0.09), (sx * 0.074, 0.11, 0.108)], 0.008, 0.005)  # 口缝
        h.C([(sx * 0.05, 0.138, 0.278), (sx * 0.09, 0.13, 0.28), (sx * 0.122, 0.1, 0.266)], 0.006, 0.003)  # 眉上的皱
    for k in range(2):  # 鼻梁上的横纹
        h.C([(-0.05, 0.178 + k * 0.016, 0.168 - k * 0.02), (0, 0.192 + k * 0.016, 0.176 - k * 0.02), (0.05, 0.178 + k * 0.016, 0.168 - k * 0.02)], 0.007, 0.003)
    for k in range(4):  # 额心的旋毛
        a0 = k * 1.57
        h.C([(0.012 * math.cos(a0), 0.134, 0.262 + 0.012 * math.sin(a0)), (0.03 * math.cos(a0 + 0.8), 0.13, 0.262 + 0.03 * math.sin(a0 + 0.8)), (0.045 * math.cos(a0 + 1.4), 0.122, 0.262 + 0.045 * math.sin(a0 + 1.4))], 0.006, 0.003)
    h.focus((0, 0.23, 0.095), 0.07)
    h.mouth = (0.236, 0.084)


def h_tiger(h):
    h.neck(0.07)
    h.E(0, 0.02, 0.205, 0.114, 0.11, 0.104, seg=20)
    h.E(0, 0.078, 0.256, 0.078, 0.055, 0.052)  # 额
    h.K([(0, 0.118, 0.228), (0, 0.166, 0.195), (0, 0.196, 0.17)], [0.03, 0.034, 0.03], squash=(1.45, 1, 0.9))  # 宽鼻梁
    h.E(0, 0.213, 0.16, 0.034, 0.016, 0.022)  # 鼻头
    h.E(0, 0.148, 0.088, 0.042, 0.046, 0.03)  # 下巴
    h.E(0, 0.15, 0.113, 0.026, 0.04, 0.01)  # 舌
    for sx in (-1, 1):
        h.E(sx * 0.086, 0.07, 0.186, 0.046, 0.05, 0.042)  # 颧
        h.E(sx * 0.036, 0.166, 0.142, 0.046, 0.046, 0.04)  # 须垫
        h.K([(sx * 0.078, 0.05, 0.13), (sx * 0.066, 0.11, 0.102), (sx * 0.03, 0.15, 0.084)], [0.03, 0.026, 0.024])  # 下颌
        h.K([(sx * 0.03, 0.19, 0.13), (sx * 0.03, 0.194, 0.1)], [0.012, 0.004], sub=2)  # 上犬齿
        h.brow([(sx * 0.03, 0.136, 0.258), (sx * 0.066, 0.128, 0.262), (sx * 0.112, 0.092, 0.25)], [0.014, 0.018, 0.013])  # 眉：内端压低，怒目
        h.eye(sx, 0.058, 0.122, 0.228, r=0.02, out=0.45, slant=0.25)
        h.leaf((sx * 0.066, -0.01, 0.268), (sx * 0.112, -0.022, 0.35), 0.041, thick=0.008, normal=(sx * 0.2, 1, 0), cup=0.32, shape="round", rim=0.0115)  # 圆耳
        for k in range(4):  # 颊毛：四绺短毛，贴着头向后下披
            z0 = 0.208 - k * 0.044
            h.lock([(sx * 0.112, 0.05, z0), (sx * 0.15, 0.025, z0 - 0.016), (sx * 0.166, -0.005, z0 - 0.04)], 0.03)
        for k in range(3):  # 颊上的斑纹
            h.C([(sx * 0.1, 0.1, 0.205 - k * 0.034), (sx * 0.135, 0.07, 0.2 - k * 0.038), (sx * 0.16, 0.03, 0.19 - k * 0.042)], 0.008, 0.005)
        for k in range(3):  # 头顶的斑纹
            h.C([(sx * 0.03, 0.06 - k * 0.04, 0.305 - k * 0.004), (sx * 0.065, 0.05 - k * 0.04, 0.296 - k * 0.006), (sx * 0.095, 0.025 - k * 0.04, 0.275 - k * 0.008)], 0.008, 0.005)
        h.nostril(sx, 0.016, 0.226, 0.158, 0.007, 0.005)
        for k in range(3):  # 须垫上的须孔
            h.C([(sx * 0.03, 0.208, 0.15 - k * 0.012), (sx * 0.06, 0.185, 0.152 - k * 0.012)], 0.004, 0.0025)
    for k, z in enumerate((0.27, 0.29, 0.308)):  # 额上的"王"
        h.C([(-0.034 + k * 0.004, 0.128 - k * 0.015, z), (0.034 - k * 0.004, 0.128 - k * 0.015, z)], 0.008, 0.005)
    h.C([(0, 0.132, 0.264), (0, 0.092, 0.314)], 0.008, 0.005)
    h.focus((0, 0.19, 0.125), 0.07)
    h.mouth = (0.2, 0.108)


def h_rabbit(h):
    h.neck(0.05)
    h.E(0, 0.02, 0.2, 0.08, 0.1, 0.085, seg=20)
    h.E(0, 0.07, 0.232, 0.055, 0.055, 0.05)
    h.K([(0, 0.085, 0.198), (0, 0.15, 0.181), (0, 0.2, 0.166)], [0.056, 0.045, 0.033])  # 吻
    h.E(0, 0.218, 0.17, 0.017, 0.013, 0.014)  # 鼻头
    h.E(0, 0.16, 0.12, 0.028, 0.036, 0.022)  # 下巴
    for sx in (-1, 1):
        h.E(sx * 0.022, 0.196, 0.152, 0.025, 0.03, 0.023)  # 兔唇两瓣
        h.E(sx * 0.058, 0.06, 0.162, 0.04, 0.06, 0.052)  # 腮
        h.eye(sx, 0.071, 0.09, 0.227, r=0.023, out=1.6)
        # 长耳：并着向后上方竖起，耳廓朝外
        h.leaf((sx * 0.034, -0.03, 0.27), (sx * 0.074, -0.17, 0.6), 0.042, thick=0.007, normal=(sx * 0.62, 0.78, 0.1), cup=0.42, shape="spoon", rim=0.0095, bend=(0, 0.03, 0))
        h.K([(sx * 0.01, 0.206, 0.134), (sx * 0.01, 0.208, 0.122)], [0.009, 0.006], sub=2)  # 门齿：只露一点
        h.C([(sx * 0.004, 0.222, 0.146), (sx * 0.03, 0.19, 0.134), (sx * 0.045, 0.14, 0.138)], 0.006, 0.004)  # 口缝
        h.nostril(sx, 0.009, 0.228, 0.172, 0.005, 0.003)
        for k in range(2):
            h.C([(sx * 0.02, 0.218, 0.16 - k * 0.012), (sx * 0.045, 0.19, 0.164 - k * 0.014)], 0.004, 0.0025)
    h.C([(0, 0.228, 0.162), (0, 0.22, 0.14)], 0.005, 0.004)  # 唇裂
    h.focus((0, 0.21, 0.15), 0.05)
    h.mouth = (0.214, 0.128)


def h_dragon(h):
    h.neck(0.06)
    h.E(0, 0.02, 0.2, 0.095, 0.105, 0.095, seg=20)
    h.E(0, 0.075, 0.24, 0.07, 0.055, 0.05)  # 额
    h.K([(0, 0.08, 0.206), (0, 0.18, 0.182), (0, 0.27, 0.18), (0, 0.322, 0.198)], [0.068, 0.052, 0.046, 0.04], squash=(1.1, 1, 0.82))  # 长吻，吻端上翘
    h.K([(0, 0.06, 0.122), (0, 0.18, 0.102), (0, 0.29, 0.108)], [0.045, 0.034, 0.024], squash=(1.1, 1, 0.7))  # 下颌
    h.K([(0, 0.24, 0.088), (0, 0.242, 0.02), (0, 0.2, -0.05)], [0.028, 0.022, 0.006])  # 颔下的须
    h.E(0, 0.15, 0.13, 0.024, 0.07, 0.01)  # 舌
    for k, f in enumerate((0.14, 0.19, 0.24, 0.285)):
        h.E(0, f, 0.232 - k * 0.011, 0.018, 0.02, 0.014)  # 鼻梁上的一串棱
    for sx in (-1, 1):
        h.E(sx * 0.026, 0.334, 0.214, 0.021, 0.02, 0.019)  # 鼻
        h.nostril(sx, 0.03, 0.352, 0.216, 0.009, 0.006)
        h.brow([(sx * 0.025, 0.135, 0.258), (sx * 0.075, 0.122, 0.29), (sx * 0.125, 0.065, 0.282), (sx * 0.155, 0.0, 0.3)], [0.022, 0.03, 0.023, 0.008])  # 火焰眉
        h.eye(sx, 0.068, 0.11, 0.24, r=0.022, out=0.7, slant=0.2)
        h.K([(sx * 0.05, -0.02, 0.282), (sx * 0.076, -0.08, 0.382), (sx * 0.096, -0.16, 0.462), (sx * 0.1, -0.24, 0.502)], [0.028, 0.024, 0.019, 0.008])  # 鹿角
        h.K([(sx * 0.076, -0.08, 0.382), (sx * 0.122, -0.07, 0.452), (sx * 0.142, -0.04, 0.502)], [0.02, 0.016, 0.007])  # 角的叉
        h.K([(sx * 0.088, -0.12, 0.425), (sx * 0.13, -0.16, 0.455)], [0.016, 0.006], sub=3)  # 第二个叉
        for k in range(4):  # 鬣：火焰状，向后飘
            z0 = 0.235 - k * 0.055
            h.lock([(sx * 0.088, 0.0, z0), (sx * (0.15 + k * 0.008), -0.085, z0 + 0.012), (sx * (0.172 + k * 0.012), -0.17, z0 + 0.045), (sx * (0.165 + k * 0.012), -0.225, z0 + 0.085)], 0.032, flat=(0.55, 1, 1))
        h.K([(sx * 0.045, 0.3, 0.168), (sx * 0.11, 0.33, 0.134), (sx * 0.16, 0.29, 0.064), (sx * 0.17, 0.22, 0.004)], [0.016, 0.015, 0.013, 0.006])  # 长须
        h.leaf((sx * 0.092, 0.0, 0.25), (sx * 0.17, -0.04, 0.29), 0.022, thick=0.007, normal=(0, 1, 0.3), cup=0.4, shape="point", rim=0.009)  # 耳
        h.K([(sx * 0.04, 0.27, 0.15), (sx * 0.04, 0.276, 0.116)], [0.012, 0.005], sub=2)  # 上牙
        h.K([(sx * 0.03, 0.262, 0.118), (sx * 0.03, 0.262, 0.142)], [0.009, 0.004], sub=2)  # 下牙
        for k in range(4):  # 吻侧的鳞
            f0 = 0.13 + k * 0.045
            h.C([(sx * 0.03, f0, 0.222 - k * 0.006), (sx * 0.058, f0 + 0.012, 0.196 - k * 0.006), (sx * 0.06, f0 + 0.004, 0.162 - k * 0.004)], 0.007, 0.0035)
        h.C([(sx * 0.02, 0.325, 0.168), (sx * 0.055, 0.25, 0.146), (sx * 0.07, 0.15, 0.138)], 0.009, 0.006)  # 口裂
    h.focus((0, 0.29, 0.15), 0.08)
    h.mouth = (0.31, 0.138)


def h_snake(h):
    h.K([(0, -0.01, -0.06), (0, -0.03, 0.05), (0, -0.02, 0.17), (0, 0.03, 0.25)], [0.052, 0.05, 0.05, 0.057])  # 长颈昂起
    h.collar()
    h.K([(0, 0.03, 0.264), (0, 0.13, 0.264), (0, 0.23, 0.238), (0, 0.302, 0.214)], [0.078, 0.08, 0.06, 0.035], squash=(1.3, 1, 0.66))  # 扁而呈楔形的头
    h.K([(0, 0.05, 0.216), (0, 0.17, 0.202), (0, 0.282, 0.192)], [0.054, 0.05, 0.023], squash=(1.35, 1, 0.5))  # 下颌
    for sx in (-1, 1):
        h.E(sx * 0.08, 0.085, 0.26, 0.043, 0.066, 0.043)  # 颌后鼓起的两腮，头因此是三角的
        h.brow([(sx * 0.04, 0.262, 0.258), (sx * 0.076, 0.195, 0.306), (sx * 0.094, 0.1, 0.304)], [0.012, 0.022, 0.018])  # 眼上的棱
        h.eye(sx, 0.074, 0.185, 0.278, r=0.02, out=2.2)
        h.nostril(sx, 0.022, 0.322, 0.224, 0.008, 0.006)
        h.K([(0, 0.36, 0.18), (sx * 0.03, 0.41, 0.166)], [0.011, 0.0065], sub=2)  # 信子的叉
        h.C([(sx * 0.012, 0.318, 0.202), (sx * 0.078, 0.21, 0.21), (sx * 0.094, 0.1, 0.214)], 0.009, 0.006)  # 口缝
        for k in range(4):  # 上唇的鳞
            f0 = 0.13 + k * 0.045
            h.C([(sx * (0.098 - k * 0.012), f0, 0.25 - k * 0.006), (sx * (0.1 - k * 0.012), f0 + 0.004, 0.222 - k * 0.004)], 0.005, 0.003)
    h.K([(0, 0.292, 0.195), (0, 0.36, 0.18)], [0.013, 0.012], squash=(1.3, 1, 0.6))  # 信子
    for z in (0.0, 0.045, 0.09, 0.135, 0.18):  # 颈上的腹鳞
        h.C([(0.052 * math.sin(a), -0.024 + 0.056 * math.cos(a), z + 0.012 * math.cos(a)) for a in (-1.5, -0.75, 0, 0.75, 1.5)], 0.007, 0.004)
    # 头顶的大鳞：一道中缝，几道横缝
    h.C([(0, 0.07, 0.318), (0, 0.17, 0.318), (0, 0.26, 0.276)], 0.006, 0.003)
    for f in (0.09, 0.14, 0.19, 0.24):
        h.C([(-0.062, f - 0.012, 0.3 - (f - 0.09) * 0.2), (0, f, 0.322 - max(0.0, f - 0.15) * 0.42), (0.062, f - 0.012, 0.3 - (f - 0.09) * 0.2)], 0.006, 0.003)
    h.focus((0, 0.3, 0.2), 0.06)
    h.mouth = (0.335, 0.188)


def h_horse(h):
    h.neck(0.068)
    h.E(0, 0.01, 0.215, 0.088, 0.1, 0.096, seg=20)
    h.E(0, 0.07, 0.25, 0.066, 0.052, 0.056)  # 额
    h.K([(0, 0.08, 0.224), (0, 0.16, 0.182), (0, 0.235, 0.132), (0, 0.285, 0.096)], [0.07, 0.061, 0.054, 0.05], squash=(0.95, 1, 1))  # 长脸
    h.E(0, 0.302, 0.078, 0.054, 0.044, 0.048)  # 吻端：方而厚
    h.E(0, 0.285, 0.04, 0.036, 0.032, 0.026)  # 下唇
    h.K([(0, 0.03, 0.134), (0, 0.13, 0.096), (0, 0.235, 0.054)], [0.052, 0.042, 0.032], squash=(0.9, 1, 1))  # 下颌
    h.K([(0, -0.05, 0.325), (0, -0.1, 0.24), (0, -0.095, 0.1), (0, -0.075, -0.02)], [0.026, 0.032, 0.03, 0.02], squash=(0.6, 1, 1))  # 颈脊上的鬃
    for sx in (-1, 1):
        h.E(sx * 0.056, 0.05, 0.148, 0.042, 0.074, 0.08)  # 大颊
        h.K([(sx * 0.066, 0.105, 0.198), (sx * 0.056, 0.175, 0.16)], [0.012, 0.008])  # 面嵴
        h.brow([(sx * 0.05, 0.116, 0.262), (sx * 0.084, 0.104, 0.262), (sx * 0.098, 0.07, 0.25)], [0.012, 0.015, 0.011])  # 眉弓
        h.eye(sx, 0.08, 0.1, 0.236, r=0.021, out=1.5)
        h.leaf((sx * 0.046, -0.02, 0.29), (sx * 0.066, -0.045, 0.402), 0.027, thick=0.007, normal=(sx * 0.5, 0.85, 0), cup=0.5, shape="point", rim=0.009)  # 竖耳
        h.nostril(sx, 0.034, 0.338, 0.094, 0.016, 0.011)
        h.C([(sx * 0.008, 0.342, 0.052), (sx * 0.05, 0.305, 0.05), (sx * 0.06, 0.24, 0.074)], 0.009, 0.006)  # 口缝
        for k in range(5):  # 鬃：一绺绺从颈脊披向两侧
            z0 = 0.29 - k * 0.066
            h.lock([(sx * 0.012, -0.088, z0), (sx * 0.052, -0.072, z0 - 0.03), (sx * 0.072, -0.04, z0 - 0.078)], 0.03, flat=(0.6, 1, 1))
    for dx in (-0.026, 0.0, 0.026):  # 额发：贴着额头垂下的三绺
        h.lock([(dx * 0.6, 0.03, 0.312), (dx, 0.085, 0.3), (dx * 1.3, 0.122, 0.272), (dx * 1.5, 0.138, 0.238)], 0.024, flat=(1, 0.55, 1), sub=4)
    h.focus((0, 0.31, 0.07), 0.07)
    h.mouth = (0.34, 0.05)


def h_goat(h):
    h.neck(0.056)
    h.E(0, 0.01, 0.2, 0.084, 0.1, 0.09, seg=20)
    h.E(0, 0.07, 0.236, 0.058, 0.05, 0.05)
    h.K([(0, 0.075, 0.202), (0, 0.16, 0.163), (0, 0.225, 0.124)], [0.062, 0.051, 0.042])  # 脸：鼻梁微隆
    h.E(0, 0.244, 0.114, 0.04, 0.032, 0.034)  # 吻
    h.K([(0, 0.05, 0.122), (0, 0.14, 0.093), (0, 0.215, 0.073)], [0.042, 0.032, 0.024])  # 下颌
    for dx in (-0.012, 0.012):  # 山羊胡：两绺
        h.lock([(dx, 0.19, 0.065), (dx * 1.5, 0.195, 0.0), (dx * 0.8, 0.17, -0.08)], 0.022, flat=(0.8, 1, 1))
    for sx in (-1, 1):
        h.E(sx * 0.055, 0.045, 0.15, 0.036, 0.062, 0.06)  # 颊
        # 角：向后、向下，再往前卷；角上一圈圈横棱
        horn = [(sx * 0.045, 0.0, 0.282), (sx * 0.085, -0.075, 0.348), (sx * 0.135, -0.15, 0.312), (sx * 0.165, -0.15, 0.212), (sx * 0.172, -0.08, 0.142), (sx * 0.188, -0.01, 0.152)]
        h.K(horn, [0.037, 0.036, 0.032, 0.026, 0.018, 0.008])
        for k in range(1, 9):
            t = k / 9
            i = min(len(horn) - 2, int(t * (len(horn) - 1)))
            u = t * (len(horn) - 1) - i
            c = Vector(horn[i]).lerp(Vector(horn[i + 1]), u)
            h.E(c.x, c.y, c.z, 0.034 * (1 - t * 0.72), 0.034 * (1 - t * 0.72), 0.034 * (1 - t * 0.72), seg=10)  # 棱节
        h.leaf((sx * 0.085, 0.02, 0.2), (sx * 0.185, 0.085, 0.152), 0.03, thick=0.007, normal=(0, 0.5, 0.86), cup=0.4, shape="point", rim=0.009)  # 耳：平着朝外
        h.brow([(sx * 0.04, 0.118, 0.25), (sx * 0.075, 0.106, 0.25), (sx * 0.092, 0.07, 0.24)], [0.011, 0.014, 0.01])  # 眉
        h.eye(sx, 0.071, 0.095, 0.224, r=0.021, out=1.4)
        h.nostril(sx, 0.018, 0.272, 0.118, 0.008, 0.005)
        h.C([(sx * 0.006, 0.272, 0.094), (sx * 0.034, 0.24, 0.09), (sx * 0.044, 0.18, 0.1)], 0.007, 0.005)  # 口缝
    h.C([(0, 0.278, 0.108), (0, 0.27, 0.094)], 0.005, 0.003)
    h.focus((0, 0.25, 0.1), 0.06)
    h.mouth = (0.264, 0.09)


def h_monkey(h):
    h.neck(0.056)
    h.E(0, 0.01, 0.215, 0.098, 0.105, 0.1, seg=20)
    h.E(0, 0.085, 0.2, 0.06, 0.045, 0.07)  # 光脸
    h.brow([(-0.066, 0.108, 0.248), (-0.03, 0.128, 0.253), (0, 0.126, 0.248), (0.03, 0.128, 0.253), (0.066, 0.108, 0.248)], [0.016, 0.02, 0.018, 0.02, 0.016])  # 眉脊
    h.E(0, 0.142, 0.19, 0.017, 0.016, 0.03)  # 塌鼻梁
    h.E(0, 0.128, 0.144, 0.058, 0.052, 0.044)  # 凸出的口吻
    h.E(0, 0.108, 0.094, 0.04, 0.04, 0.026)  # 下巴
    for sx in (-1, 1):
        h.eye(sx, 0.035, 0.12, 0.224, r=0.017, out=0.3)
        h.E(sx * 0.014, 0.156, 0.17, 0.014, 0.012, 0.012)  # 鼻翼
        h.nostril(sx, 0.012, 0.168, 0.168, 0.006, 0.005)
        h.leaf((sx * 0.092, 0.0, 0.188), (sx * 0.14, -0.005, 0.262), 0.036, thick=0.007, normal=(sx * 0.25, 1, 0), cup=0.3, shape="round", rim=0.0105)  # 招风耳
        # 脸周一圈毛：一绺绺向外向后披，围成桃形
        for k in range(8):
            a = 0.25 + k * 0.36  # 从头顶绕到下颌
            cz, cx = math.cos(a), math.sin(a)
            x0, z0 = cx * 0.068, 0.2 + cz * 0.085
            h.lock([(sx * x0, 0.07, z0), (sx * (x0 + cx * 0.035), 0.045, z0 + cz * 0.035), (sx * (x0 + cx * 0.06), 0.0, z0 + cz * 0.055)], 0.024, flat=(1, 0.6, 1))
        h.C([(sx * 0.004, 0.176, 0.128), (sx * 0.04, 0.162, 0.127), (sx * 0.06, 0.13, 0.134)], 0.007, 0.005)  # 阔嘴
        h.C([(sx * 0.03, 0.152, 0.17), (sx * 0.05, 0.15, 0.14), (sx * 0.052, 0.13, 0.11)], 0.006, 0.003)  # 鼻唇沟
        for k in range(2):  # 额上的皱纹
            h.C([(sx * 0.008, 0.134, 0.27 + k * 0.016), (sx * 0.04, 0.128, 0.274 + k * 0.016), (sx * 0.068, 0.105, 0.268 + k * 0.014)], 0.005, 0.003)
    h.focus((0, 0.16, 0.14), 0.07)
    h.mouth = (0.176, 0.126)


def h_rooster(h):
    h.K([(0, -0.01, -0.06), (0, 0.0, 0.05), (0, 0.015, 0.13)], [0.05, 0.05, 0.055])
    h.collar()
    h.E(0, 0.03, 0.205, 0.074, 0.088, 0.082, seg=20)
    h.K([(0, 0.09, 0.206), (0, 0.18, 0.192), (0, 0.232, 0.168), (0, 0.25, 0.146)], [0.046, 0.03, 0.016, 0.006], squash=(0.85, 1, 1))  # 上喙：尖而带钩
    h.K([(0, 0.09, 0.172), (0, 0.2, 0.152)], [0.03, 0.009], squash=(0.85, 1, 0.7))  # 下喙
    tops = [0.022, 0.045, 0.06, 0.058, 0.045, 0.025]
    for k, t in enumerate(tops):  # 冠：一整片，边上是圆齿
        f = 0.115 - k * 0.04
        h.leaf((0, f, 0.262), (0, f - 0.012 - k * 0.004, 0.318 + t), 0.036, thick=0.009, normal=(1, 0, 0), shape="round")
    for sx in (-1, 1):
        h.leaf((sx * 0.02, 0.105, 0.158), (sx * 0.026, 0.1, 0.04), 0.03, thick=0.008, normal=(1, 0, 0), shape="round")  # 肉髯
        h.eye(sx, 0.058, 0.09, 0.224, r=0.018, out=2.0, upper=0.3, lower=0.3)
        h.E(sx * 0.068, 0.03, 0.17, 0.016, 0.026, 0.03)  # 耳垂
        h.nostril(sx, 0.016, 0.168, 0.212, 0.006, 0.004)
        h.C([(sx * 0.004, 0.244, 0.156), (sx * 0.028, 0.17, 0.168), (sx * 0.04, 0.1, 0.176)], 0.006, 0.005)  # 喙缝
        for tier, (zt, n, ln, out) in enumerate(((0.135, 5, 0.1, 0.03), (0.075, 6, 0.11, 0.045))):  # 颈羽：两层，尖头的羽片叠着披下来
            for k in range(n):
                a = (k + 0.5 + tier * 0.5) / n * math.pi
                cx, cf = sx * math.sin(a), math.cos(a)
                r0 = 0.05 + tier * 0.006
                h.leaf((cx * r0, cf * r0, zt), (cx * (r0 + out), cf * (r0 + out), zt - ln), 0.02, thick=0.007, normal=(cx, cf, 0.3), shape="point")
    h.focus((0, 0.2, 0.17), 0.07)
    h.mouth = (0.22, 0.162)


def h_dog(h):
    h.neck(0.058)
    h.E(0, 0.01, 0.202, 0.088, 0.1, 0.09, seg=20)
    h.E(0, 0.065, 0.24, 0.06, 0.055, 0.05)  # 额
    h.K([(0, 0.085, 0.2), (0, 0.17, 0.18), (0, 0.246, 0.17)], [0.055, 0.043, 0.037], squash=(1, 1, 0.9))  # 吻
    h.E(0, 0.27, 0.18, 0.025, 0.02, 0.021)  # 鼻头
    h.K([(0, 0.06, 0.128), (0, 0.16, 0.114), (0, 0.238, 0.108)], [0.04, 0.03, 0.02], squash=(1, 1, 0.7))  # 下颌：微张
    h.K([(0, 0.15, 0.134), (0, 0.235, 0.122)], [0.013, 0.011], squash=(1.7, 1, 0.5))  # 舌
    for sx in (-1, 1):
        h.E(sx * 0.05, 0.05, 0.158, 0.04, 0.06, 0.055)  # 颊
        h.E(sx * 0.03, 0.212, 0.152, 0.024, 0.04, 0.026)  # 上唇垂下来
        h.brow([(sx * 0.03, 0.118, 0.256), (sx * 0.062, 0.108, 0.258), (sx * 0.085, 0.075, 0.246)], [0.011, 0.014, 0.01])  # 眉
        h.eye(sx, 0.058, 0.1, 0.228, r=0.02, out=0.7)
        # 垂耳：从头顶两侧搭下来
        h.leaf((sx * 0.066, -0.015, 0.282), (sx * 0.098, 0.035, 0.1), 0.036, thick=0.007, normal=(sx, 0.2, 0.25), cup=-0.2, shape="spoon", rim=0.009, bend=(sx * 0.028, 0, 0.02))
        h.nostril(sx, 0.012, 0.286, 0.18, 0.006, 0.005)
        h.K([(sx * 0.026, 0.232, 0.142), (sx * 0.026, 0.236, 0.118)], [0.009, 0.004], sub=2)  # 犬齿
        h.C([(sx * 0.006, 0.262, 0.15), (sx * 0.04, 0.2, 0.132), (sx * 0.052, 0.12, 0.134)], 0.007, 0.005)  # 口缝
    h.C([(0, 0.288, 0.172), (0, 0.276, 0.154)], 0.005, 0.003)  # 人中
    h.D((0, 0.1, 0.244), 0.03, 0.006)  # 额段
    h.C([(0, 0.1, 0.262), (0, 0.06, 0.288)], 0.008, 0.003)  # 额沟
    h.focus((0, 0.25, 0.15), 0.07)
    h.mouth = (0.262, 0.136)


def h_pig(h):
    h.neck(0.072)
    h.E(0, 0.01, 0.205, 0.108, 0.108, 0.102, seg=20)
    h.E(0, 0.07, 0.24, 0.07, 0.055, 0.05)  # 额
    h.K([(0, 0.09, 0.192), (0, 0.17, 0.177), (0, 0.235, 0.168)], [0.068, 0.055, 0.048])  # 拱嘴
    h.E(0, 0.253, 0.168, 0.052, 0.016, 0.046, seg=18)  # 鼻盘
    h.K([(0, 0.06, 0.122), (0, 0.15, 0.118), (0, 0.222, 0.128)], [0.05, 0.04, 0.03])  # 下颌
    h.K([(0, 0.03, 0.305), (0, -0.03, 0.31), (0, -0.09, 0.27), (0, -0.115, 0.19)], [0.018, 0.022, 0.022, 0.016], squash=(0.6, 1, 1))  # 鬃：头顶到后颈一道硬鬃
    for sx in (-1, 1):
        h.E(sx * 0.062, 0.035, 0.142, 0.045, 0.07, 0.056)  # 腮肉
        h.brow([(sx * 0.035, 0.122, 0.262), (sx * 0.066, 0.112, 0.262), (sx * 0.09, 0.08, 0.25)], [0.012, 0.015, 0.011])  # 眉上的肉
        h.eye(sx, 0.062, 0.108, 0.236, r=0.014, out=0.7, upper=0.5, lower=0.4)
        # 大耳：朝上朝外，耳尖向前耷
        h.leaf((sx * 0.076, -0.01, 0.268), (sx * 0.152, 0.04, 0.38), 0.056, thick=0.0075, normal=(sx * 0.3, 0.93, -0.2), cup=0.3, shape="point", rim=0.01, bend=(0, -0.02, 0))
        h.nostril(sx, 0.02, 0.27, 0.17, 0.011, 0.01)
        h.K([(sx * 0.05, 0.178, 0.122), (sx * 0.064, 0.2, 0.15)], [0.012, 0.005], sub=2)  # 獠牙
        h.C([(sx * 0.006, 0.238, 0.13), (sx * 0.05, 0.19, 0.128), (sx * 0.07, 0.11, 0.14)], 0.008, 0.006)  # 口缝
        for k in range(3):  # 拱嘴上的横褶
            f0 = 0.13 + k * 0.035
            h.C([(sx * 0.0, f0 + 0.006, 0.243 - k * 0.012), (sx * 0.04, f0, 0.226 - k * 0.012), (sx * 0.06, f0 - 0.006, 0.19 - k * 0.008)], 0.007, 0.0035)
        for k in range(4):  # 鬃上的分绺
            h.C([(sx * 0.0, 0.01 - k * 0.035, 0.325 - k * 0.012), (sx * 0.018, 0.0 - k * 0.035, 0.305 - k * 0.014)], 0.005, 0.003)
    h.focus((0, 0.25, 0.15), 0.08)
    h.mouth = (0.258, 0.13)


HEADS = [h_rat, h_ox, h_tiger, h_rabbit, h_dragon, h_snake, h_horse, h_goat, h_monkey, h_rooster, h_dog, h_pig]


def halve(ob):
    """沿正中切开，只留 x ≥ 0 的半边"""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=(0, 0, 0), plane_no=(1, 0, 0), clear_inner=True)
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()


def decimate_weighted(ob, tris, keep):
    """减面，但护住 keep 里的地方：先试一种权重方向，量一量五官处留下的顶点比例，方向反了就换另一种"""
    src = ob.data
    n = len(src.vertices)
    co = np.empty(n * 3)
    src.vertices.foreach_get("co", co)
    co = co.reshape(n, 3)
    w = np.ones(n)
    near = np.zeros(n, dtype=bool)
    for c, r in keep:
        d = np.linalg.norm(co - np.array(c), axis=1) / r
        w = np.minimum(w, np.clip(d, 0.0, 1.0) ** 2 * 0.6 + 0.4)
        near |= d < 1.0
    q = np.round(w * 7).astype(int)
    ntri = sum(len(p.vertices) - 2 for p in src.polygons)
    best = None
    for invert in (False, True):
        ob.data = src.copy()
        vg = ob.vertex_groups.get("dec") or ob.vertex_groups.new(name="dec")
        for lv in range(8):
            ids = np.nonzero(q == lv)[0].tolist()
            if ids:
                vg.add(ids, max(0.03, lv / 7), "REPLACE")
        dec = ob.modifiers.new("Decimate", "DECIMATE")
        dec.ratio = min(1.0, tris / ntri)
        dec.vertex_group = "dec"
        dec.vertex_group_factor = 1.0
        dec.invert_vertex_group = invert
        bake(ob)
        m = len(ob.data.vertices)
        co2 = np.empty(m * 3)
        ob.data.vertices.foreach_get("co", co2)
        co2 = co2.reshape(m, 3)
        near2 = np.zeros(m, dtype=bool)
        for c, r in keep:
            near2 |= np.linalg.norm(co2 - np.array(c), axis=1) < r
        gain = (near2.sum() / max(1, near.sum())) / (m / n)
        if best is None or gain > best[0]:
            if best is not None:
                bpy.data.meshes.remove(best[1])
            best = (gain, ob.data.copy(), invert)
        if gain > 1.15:
            break
    old = ob.data
    ob.data = best[1]
    bpy.data.meshes.remove(old)
    bpy.data.meshes.remove(src)
    return round(float(best[0]), 2)


def seam_snap(ob):
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    for v in bm.verts:
        if v.is_boundary:
            v.co.x = 0.0
        elif v.co.x < 2e-5:
            v.co.x = 2e-5
    # 清掉退化的面和没有面的孤点：它们的法线是零，进了着色器就是一块黑
    bmesh.ops.dissolve_degenerate(bm, dist=1e-6, edges=bm.edges[:])
    loose = [v for v in bm.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()


def mirror_full(sc, ob, name):
    """把半边镜像成整个头（网页里还原出来的就是它），顺序是：半边的顶点在前"""
    me = ob.data
    n = len(me.vertices)
    V = np.empty(n * 3)
    me.vertices.foreach_get("co", V)
    V = V.reshape(n, 3)
    F = np.array([tuple(p.vertices) for p in me.polygons], dtype=np.int64)
    seam = V[:, 0] == 0.0
    mp = np.arange(n)
    mp[~seam] = n + np.cumsum(~seam)[~seam] - 1
    Vm = V[~seam] * np.array([-1.0, 1.0, 1.0])
    Fm = mp[F][:, ::-1]
    me2 = bpy.data.meshes.new(name)
    me2.from_pydata(np.concatenate([V, Vm]).tolist(), [], np.concatenate([F, Fm]).tolist())
    me2.update()
    ob2 = bpy.data.objects.new(name, me2)
    sc.collection.objects.link(ob2)
    smooth_shade(ob2)
    return ob2, n, F


def export_half(full, n, F, name):
    """按 YMY2 的格式只写半边；凹处、棱角和法线是在整个头上算的，所以正中那条缝两边是连着的"""
    me = full.data
    ao, curv = bake_cavity(me)
    verts = [(v.co.x, v.co.z, -v.co.y) for v in me.vertices[:n]]
    NV = len(me.vertices)
    co = np.empty(NV * 3)
    me.vertices.foreach_get("co", co)
    co = co.reshape(NV, 3)
    no = np.empty(NV * 3)
    me.vertices.foreach_get("normal", no)
    no = no.reshape(NV, 3)
    bad = np.linalg.norm(no, axis=1) < 0.5
    fixed = int(bad.sum())
    if fixed:
        tri = np.array([tuple(p.vertices) for p in me.polygons], dtype=np.int64)
        fn = np.cross(co[tri[:, 1]] - co[tri[:, 0]], co[tri[:, 2]] - co[tri[:, 0]])
        acc = np.zeros((NV, 3))
        for k in range(3):
            np.add.at(acc, tri[:, k], fn)
        ln = np.linalg.norm(acc, axis=1)
        out = co - co.mean(axis=0)
        out /= np.maximum(np.linalg.norm(out, axis=1), 1e-9)[:, None]
        alt = np.where((ln > 1e-12)[:, None], acc / np.maximum(ln, 1e-12)[:, None], out)
        no[bad] = alt[bad]
    norms = [(float(v[0]), float(v[2]), float(-v[1])) for v in no[:n]]
    idx = [int(i) for i in F.ravel()]
    mn = [min(v[k] for v in verts) for k in range(3)]
    mx = [max(v[k] for v in verts) for k in range(3)]
    mn[0] = 0.0
    size = [max(1e-6, mx[k] - mn[k]) for k in range(3)]
    path = os.path.join(OUT, name + ".bin")
    with open(path, "wb") as f:
        f.write(b"YMY2")
        f.write(struct.pack("<II", len(verts), len(idx)))
        f.write(struct.pack("<6f", *mn, *size))
        for v in verts:
            f.write(struct.pack("<3H", *[max(0, min(65535, round((v[k] - mn[k]) / size[k] * 65535))) for k in range(3)]))
        for nn in norms:
            f.write(struct.pack("<3b", *[max(-127, min(127, round(c * 127))) for c in nn]))
        f.write(bytes(int(round(a * 255)) for a in ao[:n]))
        f.write(bytes(int(round((c * 0.5 + 0.5) * 255)) for c in curv[:n]))
        if len(verts) % 2:
            f.write(b"\0")
        f.write(struct.pack("<%dH" % len(idx), *idx))
    return {"half_verts": len(verts), "half_tris": len(idx) // 3, "full_tris": len(me.polygons), "bytes": os.path.getsize(path), "fixed_normals": fixed}


def build_head(sc, i):
    h = Head()
    HEADS[i](h)
    ob = fuse(sc, "Zodiac_" + NAMES[i], h.bm, 0.0042, 10 ** 9, smooth=2, detail=lambda o: apply_cuts(o, h.cuts))
    halve(ob)
    gain = decimate_weighted(ob, 2600 if NAMES[i] == "dragon" else 2000, h.keep)
    seam_snap(ob)
    full, n, F = mirror_full(sc, ob, "Head_" + NAMES[i])
    info = export_half(full, n, F, "zodiac_%d" % i)
    info["keep"] = gain
    bpy.data.objects.remove(ob, do_unlink=True)
    return full, h.mouth, info


sc = scene()
clear(sc)
result = {}
T0 = time.time()
SPACING = 0.64
if "body" in WHAT:
    body = build_body(sc)
    result["body"] = export_bin(body, "zodiac_body")
    preview(sc, "bl-zodiac-body", (0, -0.1, 0.62), 5.2, elev=8, azim=-62, res=(900, 900))
    bpy.data.objects.remove(body, do_unlink=True)
if "heads" in WHAT:
    mouths = []
    heads = []
    for i in range(12):
        if ONLY and NAMES[i] not in ONLY:
            heads.append(None)
            mouths.append(None)
            continue
        ob, mouth, info = build_head(sc, i)
        result[NAMES[i]] = info
        # 口的位置换成网页里的坐标：[朝前 (z), 离台面的高度 (y)]
        mouths.append([round((mouth[0] * HS + 0.005) * S, 3), round((mouth[1] * HS + NECK) * S, 3)])
        ob.location = ((i % 6) * SPACING, 0, 0)
        heads.append(ob)
    result["mouths"] = mouths
    for row in range(2):
        if not any(heads[row * 6 : row * 6 + 6]):
            continue
        for k, ob in enumerate(heads):
            if ob:
                ob.hide_render = (k // 6) != row
        cx = 2.5 * SPACING
        cz = (NECK + 0.26 * HS) * S
        preview(sc, "bl-zodiac-%d-front" % row, (cx, 0, cz), 7.9, elev=3, azim=-90, res=(1900, 640))
        preview(sc, "bl-zodiac-%d-side" % row, (cx + 0.12, 0, cz), 7.9, elev=8, azim=-56, res=(1900, 640))
result["seconds"] = round(time.time() - T0, 1)
print(result)
