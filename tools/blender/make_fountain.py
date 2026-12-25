# 用 Blender 雕塑两处喷泉的兽：谐奇趣楼前水池的铜鹅、铜羊、翻尾石鱼，海晏堂池沿上卧着的鱼龙。
#
#   blender -b --factory-startup --python tools/blender/make_fountain.py            （不开窗口也能跑）
#   node tools/blender/bl.cjs run tools/blender/make_fountain.py                    （或者送进开着的 Blender）
#
# 雕塑的工具都借 make_statues.py 和 make_zodiac.py 的（捏泥、融合、下刀、只存半边、算铜锈）。
# 坐标：写形体时用 (x 右, f 朝前, z 上)，单位是米；导出后 three.js 里脸朝 +z。四件都左右对称。
#
# 依据（铜版画《谐奇趣南面》《海晏堂西面》，2026 年 12 月 25 日放大看的）：
#   鹅：身子伏在池沿的一只小座上，长脖子斜着往前上方伸直，水从嘴里射出去 —— 画上看得清；有没有额瘤、羽毛怎么刻，看不清，照中国家鹅做。
#   羊：池子后沿一排卧着的兽，头朝前，水从头上射起来；文字里叫"铜羊"。毛、角的样子是我定的。
#   石鱼：池子正中一大团，正面看像一个圆鼓鼓的头，水从顶上直冲起来；文字里叫"翻尾石鱼" —— 尾巴翻上来、嘴朝天。具体样子是我定的。
#   鱼龙：头朝池沿正中，张着嘴，头上一对角，前爪按在池沿上；身子拱起来、满身是鳞、背上一道鳍，尾巴在外端卷成一个圈 —— 画上看得清。

import os

_src = open(os.path.join(r"D:\study\claude-code\yuanmingyuan", "tools", "blender", "make_zodiac.py"), encoding="utf-8").read()
exec(_src.split("\nsc = scene()\nclear(sc)")[0], globals())

MAKE = ["goose", "ram", "fish", "dragon"]  # 改了哪样跑哪样
_only = os.environ.get("YMY_ONLY")
if _only:
    MAKE = _only.split(",")


class Beast(Fig):
    """单位是米，不放大；skins 是下刀之前先铺上去的鳞、羽、毛"""

    s = 1.0 / S

    def __init__(self):
        super().__init__()
        self.skins = []

    def S(self, pts, rad, height, up):
        self.cuts.append(("s", [self.p(tuple(q)) for q in pts], rad, height, self._dir(up)))

    def B(self, pts, half, height):
        self.cuts.append(("b", [self.p(tuple(q)) for q in pts], half, height))

    def V(self, pts, rad, depth):
        self.cuts.append(("v", [self.p(tuple(q)) for q in pts], rad, depth))


class Sub(Head):
    """把一个现成的生肖兽首借来安在兽身上：放大 k，绕左右轴低头 pitch（弧度，正 = 低头），再搬到 (f0, z0)"""

    def __init__(self, host, k, pitch, f0, z0):
        self.bm = host.bm
        self.cuts = host.cuts
        self.keep = host.keep
        self.mouth = (0.25, 0.14)
        self.s = k / S
        self.cp, self.sp, self.f0, self.z0 = math.cos(pitch), math.sin(pitch), f0, z0

    def p(self, q):
        k = self.s * S
        f = q[1] * self.cp + q[2] * self.sp
        z = -q[1] * self.sp + q[2] * self.cp
        return (q[0] * k, -(f * k + self.f0), z * k + self.z0)

    def neck(self, r=0.054):
        pass  # 脖子是兽身的一部分

    def collar(self, r=0.062):
        pass


def fz(co):
    return co[:, 0], -co[:, 1], co[:, 2]


def spine_points(pts, sub=14):
    cp, _ = catmull([(0.0, -f, z) for f, z in pts], [0] * len(pts), sub)
    return np.array([tuple(c) for c in cp], dtype=np.float64)


def spine_field(co, P):
    """每个顶点在脊线上的位置（离头多少米）、绕脊线的角度（0 = 背，π = 腹）、离脊线多远。脊线从头走到尾"""
    d, q, s = _polyline_field(co, P)
    seg = np.linalg.norm(P[1:] - P[:-1], axis=1)
    acc = np.concatenate([[0], np.cumsum(seg)])
    L = acc[-1]
    s = s * L
    T = np.gradient(P, axis=0)
    T /= np.maximum(np.linalg.norm(T, axis=1), 1e-9)[:, None]
    ty = np.interp(s, acc, T[:, 1])
    tz = np.interp(s, acc, T[:, 2])
    # (朝前, 朝上) 里头 → 尾的方向是 (tf, tz)，背在它的右手边：(tz, -tf)
    tf = -ty
    w = co - q
    back = (-w[:, 1]) * tz + w[:, 2] * (-tf)
    return s, np.arctan2(np.abs(co[:, 0]), back), d, L


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def scales(P, row, ncol, h, s0, s1, amax=2.5, mask=None):
    """一片压一片的圆鳞：每片后缘翘起。row 一排多长（米），ncol 半圈几片"""

    def run(ob):
        co, no = mesh_np(ob)
        s, a, d, L = spine_field(co, P)
        v0 = s / row
        # 后缘是圆的：片的两侧比正中靠前。奇偶排错开半片，各算一遍取盖在上面的那片
        out = np.zeros(len(co))
        for par in (0, 1):
            col = a / math.pi * ncol + 0.5 * par
            fc = np.abs(col - np.floor(col) - 0.5) * 2
            v = v0 + 0.75 * fc * fc
            r = np.floor((v - par) / 2)
            fr = ((v - par) / 2 - r) * 2  # 这一片从根到梢走了多少（0..2，露出来的是后一半）
            k = np.where(fr > 0, fr / 2, 0)
            out = np.maximum(out, k)
        m = smoothstep(s0, s0 + row * 1.2, s) * (1 - smoothstep(s1 - row * 1.5, s1, s)) * (1 - smoothstep(amax - 0.3, amax, a))
        if mask is not None:
            m = m * mask(*fz(co))
        set_co(ob, co + no * ((out - 0.5) * h * m)[:, None])

    return run


def wool(seed, r, h, mask):
    """羊毛：一个挨一个的小卷，每卷里一道螺旋沟"""

    def run(ob):
        co, no = mesh_np(ob)
        m = mask(*fz(co))
        idx = np.nonzero(m > 0.5)[0]
        rng = np.random.default_rng(seed)
        rng.shuffle(idx)
        seeds = []
        S_ = np.empty((0, 3))
        for i in idx[:6000]:
            c = co[i]
            if abs(c[0]) < r * 0.45:
                c = c * np.array([0.0, 1.0, 1.0])  # 正中一列骑在缝上
            if len(S_) and np.min(((S_ - c) ** 2).sum(1)) < (r * 1.15) ** 2:
                continue
            seeds.append((c, no[i]))
            S_ = np.concatenate([S_, c[None]])
        best = np.full(len(co), 1e9)
        who = np.zeros(len(co), dtype=np.int64)
        for k, (c, n) in enumerate(seeds):
            d = np.linalg.norm(co - c, axis=1)
            g = d < best
            best[g] = d[g]
            who[g] = k
        C = np.array([c for c, _ in seeds])[who]
        N = np.array([n for _, n in seeds])[who]
        up = np.array([0.0, 0.0, 1.0])
        t = np.cross(N, up)
        t /= np.maximum(np.linalg.norm(t, axis=1), 1e-6)[:, None]
        b = np.cross(N, t)
        w = co - C
        ang = np.arctan2((w * b).sum(1), (w * t).sum(1))
        x = np.clip(best / r, 0, 1.2)
        dome = np.sqrt(np.clip(1 - (x / 1.05) ** 2, 0, 1))
        groove = 0.5 + 0.5 * np.cos(ang + x * 9.0)
        set_co(ob, co + no * (h * m * (dome - 0.45 * groove * np.clip(x * 1.6, 0, 1) * dome))[:, None])
        print("wool curls", len(seeds))

    return run


# ---------------------------------------------------------------- 鹅：伏在小座上，身长（尾到胸）约 1 米，嘴尖伸到前面 1.3 米、高 1.15 米
def b_goose(h):
    E, K = h.E, h.K
    K([(0, -0.46, 0.27), (0, -0.28, 0.255), (0, -0.05, 0.25), (0, 0.16, 0.26), (0, 0.29, 0.285)], [0.1, 0.185, 0.235, 0.225, 0.175], squash=(1.0, 1, 0.96), sub=6)
    E(0, 0.0, 0.1, 0.2, 0.34, 0.1)  # 腹底压平，伏在座上
    K([(0, -0.42, 0.29), (0, -0.58, 0.345), (0, -0.72, 0.42)], [0.1, 0.075, 0.03], squash=(1.35, 1, 0.55), sub=6)  # 尾：短，往上翘
    # 脖子：先往上抬一点，再斜着伸直；根部粗，越往上越细
    K([(0, 0.25, 0.36), (0, 0.35, 0.49), (0, 0.45, 0.63), (0, 0.6, 0.785), (0, 0.8, 0.915), (0, 0.97, 1.0)], [0.15, 0.1, 0.07, 0.054, 0.048, 0.049], sub=8)
    E(0, 1.02, 1.025, 0.055, 0.088, 0.06, seg=20)  # 头
    K([(0, 1.06, 1.068), (0, 1.1, 1.075), (0, 1.13, 1.06)], [0.024, 0.027, 0.016], squash=(1, 1, 1))  # 额瘤：骑在上喙根上
    K([(0, 1.07, 1.038), (0, 1.16, 1.062), (0, 1.25, 1.094)], [0.04, 0.034, 0.027], squash=(1.2, 1, 0.66))  # 上喙
    K([(0, 1.06, 1.002), (0, 1.15, 1.006), (0, 1.22, 1.022)], [0.032, 0.027, 0.019], squash=(1.2, 1, 0.5))  # 下喙，张着
    for sx in (-1, 1):
        # 翅：收在身侧，翅尖在尾根上交叠
        K([(sx * 0.165, 0.2, 0.33), (sx * 0.205, 0.06, 0.345), (sx * 0.2, -0.14, 0.345), (sx * 0.14, -0.36, 0.35), (sx * 0.055, -0.6, 0.395)], [0.085, 0.13, 0.125, 0.085, 0.024], squash=(0.52, 1, 1), sub=8)
        h.eye(sx, 0.044, 1.045, 1.04, r=0.014, out=2.4)
        h.V([(sx * 0.19, 0.2, 0.245), (sx * 0.23, 0.02, 0.22), (sx * 0.215, -0.18, 0.225), (sx * 0.15, -0.38, 0.26), (sx * 0.08, -0.5, 0.3)], 0.022, 0.016)  # 翅的下沿
        for j in range(4):  # 飞羽：一根根长的，从翅中往翅尖收
            t = j / 3
            h.S([(sx * 0.27, -0.08, 0.26 + 0.12 * t), (sx * 0.245, -0.25, 0.28 + 0.1 * t), (sx * 0.15, -0.44, 0.315 + 0.07 * t), (sx * 0.07, -0.585, 0.375 + 0.025 * t)], 0.034, 0.014, (0, 0, 1))
        for j in range(2):  # 尾羽
            h.V([(sx * (0.025 + j * 0.045), -0.5, 0.375), (sx * (0.018 + j * 0.04), -0.6, 0.4), (sx * (0.01 + j * 0.022), -0.7, 0.44)], 0.014, 0.009)

    def feathers(ob):
        co, no = mesh_np(ob)
        x, f, z = fz(co)
        # 翅上的覆羽和胸前的小羽：都是一片压一片的圆片，翅上的大、刻得深
        wingm = smoothstep(0.235, 0.265, z) * smoothstep(-0.13, -0.06, f) * (1 - smoothstep(0.2, 0.27, f)) * smoothstep(0.12, 0.15, np.abs(x))
        breast = (1 - wingm) * smoothstep(0.08, 0.16, z) * (1 - smoothstep(0.32, 0.42, f + (z - 0.4) * 0.6)) * smoothstep(-0.45, -0.3, f)
        w = np.arctan2(np.abs(x), z - 0.2)
        out = np.zeros(len(co))
        for par in (0, 1):
            col = w / 0.42 + 0.5 * par
            fc = np.abs(col - np.floor(col) - 0.5) * 2
            v = (0.24 - f) / 0.095 + 0.7 * fc * fc
            out = np.maximum(out, (v - par) / 2 - np.floor((v - par) / 2))
        set_co(ob, co + no * ((out - 0.5) * (0.026 * wingm + 0.011 * breast))[:, None])

    h.skins.append(feathers)
    return dict(voxel=0.0075, tris=4400, floor=0.86, sharp=46.0, out="fountain_goose", aim=(0.1, 0, 0.55), dist=4.2)


# ---------------------------------------------------------------- 羊：跪卧，头昂着，身长约 1.3 米、到角顶高约 1.1 米
def sheep_head(h):
    """绵羊的头：鼻梁高高隆起，一对粗角从额上往后、绕过耳朵、再往前卷；没有胡子"""
    h.E(0, 0.0, 0.2, 0.086, 0.1, 0.092, seg=20)
    h.E(0, 0.06, 0.236, 0.062, 0.05, 0.05)
    h.K([(0, 0.07, 0.212), (0, 0.15, 0.186), (0, 0.22, 0.134)], [0.066, 0.056, 0.044])  # 鼻梁：隆
    h.E(0, 0.238, 0.118, 0.041, 0.034, 0.036)  # 吻
    h.K([(0, 0.05, 0.122), (0, 0.14, 0.088), (0, 0.215, 0.066)], [0.046, 0.034, 0.025])  # 下颌，微张
    for sx in (-1, 1):
        h.E(sx * 0.055, 0.045, 0.15, 0.038, 0.062, 0.062)  # 颊
        horn = [(sx * 0.05, 0.02, 0.272), (sx * 0.1, -0.05, 0.325), (sx * 0.165, -0.12, 0.29), (sx * 0.195, -0.12, 0.19), (sx * 0.19, -0.045, 0.115), (sx * 0.19, 0.045, 0.115), (sx * 0.2, 0.085, 0.175), (sx * 0.22, 0.05, 0.215)]
        rad = [0.05, 0.055, 0.054, 0.05, 0.043, 0.034, 0.024, 0.011]
        h.K(horn, rad)
        cp, cr = catmull(horn, rad, 5)
        for k in range(2, len(cp) - 4, 2):  # 角上的棱节
            h.E(cp[k].x, cp[k].y, cp[k].z, cr[k] * 1.12, cr[k] * 0.9, cr[k] * 1.12, seg=12)
        h.leaf((sx * 0.095, 0.03, 0.19), (sx * 0.2, 0.12, 0.2), 0.03, thick=0.008, normal=(0, 0.5, 0.86), cup=0.4, shape="point", rim=0.01)  # 耳：从角圈里伸出来
        h.brow([(sx * 0.045, 0.11, 0.246), (sx * 0.075, 0.1, 0.246), (sx * 0.094, 0.065, 0.236)], [0.012, 0.015, 0.01])
        h.eye(sx, 0.07, 0.09, 0.218, r=0.02, out=1.4)
        h.nostril(sx, 0.018, 0.268, 0.122, 0.008, 0.005)
        h.C([(sx * 0.006, 0.268, 0.094), (sx * 0.034, 0.236, 0.09), (sx * 0.046, 0.17, 0.104)], 0.008, 0.007)  # 口缝


def b_ram(h):
    E, K = h.E, h.K
    K([(0, -0.52, 0.27), (0, -0.3, 0.3), (0, 0.0, 0.31), (0, 0.26, 0.34)], [0.19, 0.25, 0.255, 0.215], squash=(0.98, 1, 1.0), sub=6)
    E(0, -0.1, 0.12, 0.25, 0.44, 0.12)  # 卧着，肚子贴地
    K([(0, 0.24, 0.42), (0, 0.36, 0.56), (0, 0.42, 0.69)], [0.19, 0.15, 0.115], sub=6)  # 颈：毛厚，粗
    E(0, 0.42, 0.36, 0.15, 0.1, 0.16)  # 前胸
    K([(0, -0.66, 0.34), (0, -0.74, 0.25), (0, -0.74, 0.14)], [0.055, 0.058, 0.035])  # 尾
    for sx in (-1, 1):
        E(sx * 0.17, -0.34, 0.21, 0.13, 0.22, 0.19)  # 后腿的胯
        K([(sx * 0.26, -0.2, 0.09), (sx * 0.285, -0.02, 0.055), (sx * 0.28, 0.1, 0.048)], [0.07, 0.042, 0.034], sub=5)  # 后小腿往前伸
        K([(sx * 0.28, 0.1, 0.044), (sx * 0.275, 0.19, 0.04)], [0.036, 0.045])
        E(sx * 0.16, 0.28, 0.24, 0.1, 0.13, 0.15)  # 肩
        K([(sx * 0.165, 0.32, 0.19), (sx * 0.165, 0.46, 0.115), (sx * 0.155, 0.55, 0.062)], [0.09, 0.052, 0.05], sub=5)  # 前臂往前，跪着
        K([(sx * 0.155, 0.55, 0.046), (sx * 0.12, 0.44, 0.036), (sx * 0.1, 0.34, 0.036)], [0.045, 0.032, 0.036], sub=5)  # 小腿折回身下
        h.V([(sx * 0.262, 0.2, 0.05), (sx * 0.28, 0.235, 0.05)], 0.014, 0.014)  # 蹄缝
    H = Sub(h, 1.2, -0.1, 0.42, 0.66)
    sheep_head(H)

    def mask(x, f, z):
        head = smoothstep(0.72, 0.78, z + (f - 0.4) * 0.45)
        legs = 1 - smoothstep(0.1, 0.15, z)
        fore = smoothstep(0.43, 0.5, f) * (1 - smoothstep(0.2, 0.26, z))
        return np.clip(1 - head - legs - fore, 0, 1)

    h.skins.append(wool(7, 0.058, 0.022, mask))
    return dict(voxel=0.0066, tris=7500, floor=0.85, sharp=70.0, out="fountain_ram", aim=(-0.05, 0, 0.5), dist=4.6)


# ---------------------------------------------------------------- 翻尾石鱼：肚子伏在浪花座上，头和尾都翻上来，嘴朝天。长约 2.2 米，高约 1.75 米
FISH = [(1.02, 1.22), (0.95, 1.02), (0.79, 0.77), (0.52, 0.57), (0.18, 0.48), (-0.2, 0.47), (-0.56, 0.6), (-0.82, 0.86), (-0.9, 1.16), (-0.82, 1.36)]


def b_fish(h):
    E, K = h.E, h.K
    K([(0, f, z) for f, z in FISH], [0.15, 0.25, 0.335, 0.375, 0.37, 0.335, 0.265, 0.18, 0.115, 0.085], squash=(0.9, 1, 1), sub=8)
    # 嘴：朝天张着，下唇（朝前的一边）长出来一截，嘴角往下撇；中间挖下去
    lip = [(0.125 * math.sin(i / 16 * math.tau), 1.06 + 0.105 * math.cos(i / 16 * math.tau), 1.335 + 0.03 * math.cos(i / 16 * math.tau) - 0.045 * abs(math.sin(i / 16 * math.tau))) for i in range(17)]
    K(lip, [0.036 + 0.008 * math.cos(i / 16 * math.tau) for i in range(17)], sub=4)
    for i in range(16):
        a = i / 16 * math.tau
        E(0.1 * math.sin(a), 1.045 + 0.085 * math.cos(a), 1.24 + 0.02 * math.cos(a), 0.062, 0.062, 0.1)
    h.D((0, 1.05, 1.33), 0.105, 0.16)
    # 尾：两叶分叉的大扇，在正中的平面里翻卷
    base = (-0.83, 1.3)
    for tip, w, bow in (((-0.24, 1.72), 0.17, 0.09), ((-1.26, 1.74), 0.15, -0.05)):
        ax = (tip[0] - base[0], tip[1] - base[1])
        ln = math.hypot(*ax)
        nx, nz = -ax[1] / ln, ax[0] / ln
        for j in range(-6, 7):
            t = j / 6
            pts = []
            for u, ww in ((-0.1, 0.25), (0.35, 0.85), (0.72, 1.0), (1.0 - 0.13 * t * t, 0.72)):
                e = w * ww * t + bow * math.sin(math.pi * max(0, u))
                pts.append((0, base[0] + ax[0] * u + nx * e, base[1] + ax[1] * u + nz * e))
            K(pts, [0.07, 0.05, 0.038, 0.022], squash=(0.8, 1, 1), sub=5)
        for sx in (-1, 1):  # 尾叶上的条
            for t in (-0.6, -0.2, 0.2, 0.6):
                pts = []
                for u, ww in ((0.15, 0.5), (0.5, 0.95), (0.85, 0.9)):
                    e = w * ww * t + bow * math.sin(math.pi * u)
                    pts.append((sx * 0.05, base[0] + ax[0] * u + nx * e, base[1] + ax[1] * u + nz * e))
                h.V(pts, 0.022, 0.014)
    # 背鳍：在弯进来的背上，一整片，上沿是波浪
    P = spine_points(FISH)
    for i in range(46):
        t = 0.3 + i * 0.0105
        k = int(t * (len(P) - 1))
        T = P[k + 1] - P[k - 1]
        T /= np.linalg.norm(T)
        tf, tz = -T[1], T[2]
        bf, bz = tz, -tf
        c = (-P[k][1], P[k][2])
        r = 0.33 - 0.42 * max(0.0, t - 0.52)
        env = math.sin(math.pi * min(1, max(0, i / 45))) ** 0.5
        ht = (0.13 + 0.03 * math.cos(i * 0.78)) * env
        K([(0, c[0] + bf * r * 0.8, c[1] + bz * r * 0.8), (0, c[0] + bf * (r + ht * 0.6) + tf * 0.02, c[1] + bz * (r + ht * 0.6) + tz * 0.02), (0, c[0] + bf * (r + ht) + tf * 0.05, c[1] + bz * (r + ht) + tz * 0.05)], [0.05, 0.034, 0.02], squash=(0.8, 1, 1), sub=4)
    for sx in (-1, 1):
        h.eye(sx, 0.2, 0.98, 1.0, r=0.052, out=1.9)
        # 鳃盖：一道弧棱
        h.S([(sx * 0.1, 1.05, 0.62), (sx * 0.28, 0.82, 0.56), (sx * 0.33, 0.6, 0.7), (sx * 0.22, 0.56, 0.9)], 0.07, 0.034, (0, 1, 0.4))
        h.S([(sx * 0.08, 1.12, 0.74), (sx * 0.24, 0.98, 0.7), (sx * 0.3, 0.8, 0.8)], 0.05, 0.018, (0, 1, 0.4))
        # 须：从嘴角垂下来，贴着头
        K([(sx * 0.13, 1.1, 1.27), (sx * 0.2, 1.17, 1.19), (sx * 0.24, 1.17, 1.06), (sx * 0.255, 1.12, 0.95)], [0.03, 0.028, 0.022, 0.011])
        # 胸鳍、腹鳍：贴着身子往后张的扇
        for j in range(8):
            t = j / 7
            K([(sx * 0.28, 0.52, 0.42), (sx * (0.41 + 0.02 * t), 0.35 - 0.04 * t, 0.3 + 0.2 * t), (sx * (0.46 + 0.02 * t), 0.12 - 0.03 * t, 0.24 + 0.35 * t)], [0.05, 0.042, 0.024], squash=(0.7, 1, 1), sub=5)
        for j in range(5):
            t = j / 4
            K([(sx * 0.2, -0.3, 0.38), (sx * 0.31, -0.46, 0.28 + 0.12 * t), (sx * 0.35, -0.62, 0.24 + 0.22 * t)], [0.045, 0.036, 0.02], squash=(0.7, 1, 1), sub=5)
        # 浪花：座子四周一朵朵翻卷的浪头，根部埋在座子里，梢往回卷
        for f0, x0, k in ((0.82, 0.24, 0.9), (0.5, 0.42, 1.0), (0.1, 0.46, 1.1), (-0.32, 0.45, 1.05), (-0.7, 0.36, 0.9)):
            wave = [(sx * (x0 - 0.04), f0 + 0.27 * k, 0.05), (sx * x0, f0 + 0.12 * k, 0.13 * k), (sx * (x0 + 0.03), f0 - 0.02 * k, 0.235 * k), (sx * (x0 + 0.03), f0 - 0.14 * k, 0.235 * k), (sx * (x0 + 0.03), f0 - 0.17 * k, 0.15 * k), (sx * (x0 + 0.03), f0 - 0.1 * k, 0.125 * k)]
            K(wave, [0.035 * k, 0.085 * k, 0.07 * k, 0.05 * k, 0.034 * k, 0.022 * k], sub=6)
            h.V([(sx * (x0 + 0.1), f0 + 0.2 * k, 0.07), (sx * (x0 + 0.1), f0 + 0.05 * k, 0.17 * k), (sx * (x0 + 0.09), f0 - 0.08 * k, 0.235 * k)], 0.024, 0.016)
    h.loft([(0.0, 0.47, 1.0, -0.98, 2.3), (0.1, 0.46, 0.98, -0.96, 2.3), (0.2, 0.4, 0.86, -0.84, 2.2), (0.27, 0.3, 0.6, -0.62, 2.0)], n=56)
    h.skins.append(scales(P, 0.12, 5.5, 0.036, 0.62, 2.75, amax=2.35, mask=lambda x, f, z: (1 - smoothstep(0.36, 0.41, np.abs(x))) * smoothstep(0.24, 0.32, z)))
    h.focus((0, 1.02, 1.15), 0.32)
    return dict(voxel=0.0125, tris=6200, floor=0.8, sharp=42.0, out="fountain_fish", aim=(0, 0, 0.85), dist=8.4)


# ---------------------------------------------------------------- 鱼龙：沿着池沿卧，头在 +f 一端；从嘴尖到尾圈约 4.7 米，拱起来的背高约 1.05 米
DRAGON = [(1.75, 0.5), (1.5, 0.64), (1.15, 0.72), (0.72, 0.68), (0.3, 0.5), (-0.15, 0.31), (-0.65, 0.2), (-1.15, 0.17), (-1.62, 0.24), (-1.95, 0.5), (-1.98, 0.85), (-1.72, 1.1), (-1.4, 1.02), (-1.3, 0.76), (-1.47, 0.6), (-1.63, 0.68)]
D_RAD = [0.2, 0.25, 0.29, 0.3, 0.265, 0.22, 0.18, 0.152, 0.135, 0.12, 0.108, 0.094, 0.08, 0.066, 0.052, 0.04]


def b_dragon(h):
    E, K = h.E, h.K
    K([(0, f, z) for f, z in DRAGON], D_RAD, squash=(0.88, 1, 1), sub=8)
    K([(0, 1.3, 0.42), (0, 0.9, 0.36), (0, 0.4, 0.28), (0, -0.1, 0.2)], [0.27, 0.3, 0.26, 0.19], squash=(0.8, 1, 1), sub=8)  # 胸腹往下坠，坐在池沿上
    # 尾梢：三片卷草叶，从圈心往外翻
    for a, L_ in ((2.2, 0.34), (1.2, 0.3), (3.2, 0.28)):
        h.lock([(0, -1.63, 0.68), (0, -1.63 + math.cos(a) * L_ * 0.5, 0.68 + math.sin(a) * L_ * 0.5), (0, -1.63 + math.cos(a + 0.5) * L_, 0.68 + math.sin(a + 0.5) * L_)], 0.055, flat=(0.8, 1, 1), sub=5)
    P = spine_points(DRAGON)
    n = len(P)
    # 背鳍：从颈后一直到尾圈，一片片朝后倒的刺
    seg = np.concatenate([[0], np.cumsum(np.linalg.norm(P[1:] - P[:-1], axis=1))])
    for i in range(22):
        s = 0.22 + i * 0.155
        k = int(np.clip(np.searchsorted(seg, s), 1, n - 2))
        T = P[k + 1] - P[k - 1]
        T /= np.linalg.norm(T)
        tf, tz = -T[1], T[2]
        bf, bz = tz, -tf
        c = (-P[k][1], P[k][2])
        r = float(np.interp(k / (n - 1) * (len(D_RAD) - 1), range(len(D_RAD)), D_RAD))
        ht = 0.16 * min(1.0, 0.5 + s) * max(0.35, 1 - s / 4.2)
        K([(0, c[0] + bf * r * 0.85, c[1] + bz * r * 0.85), (0, c[0] + bf * (r + ht * 0.55) + tf * 0.05, c[1] + bz * (r + ht * 0.55) + tz * 0.05), (0, c[0] + bf * (r + ht) + tf * 0.15, c[1] + bz * (r + ht) + tz * 0.15)], [0.05, 0.036, 0.013], squash=(0.62, 1, 1), sub=4)
    # 头：借辰龙的兽首，放大、略低着，嘴冲着池沿正中的花瓶
    H = Sub(h, 1.75, 0.16, 1.74, 0.3)
    h_dragon(H)
    K([(0, 1.62, 0.55), (0, 1.76, 0.6), (0, 1.84, 0.62)], [0.22, 0.18, 0.13], sub=5)  # 颈接到后脑
    for sx in (-1, 1):
        # 前肢：肩 → 肘往后 → 爪按在池沿上，四趾
        E(sx * 0.2, 1.12, 0.52, 0.1, 0.17, 0.18)
        K([(sx * 0.22, 1.14, 0.46), (sx * 0.27, 1.0, 0.3), (sx * 0.27, 1.12, 0.14), (sx * 0.27, 1.26, 0.07)], [0.115, 0.095, 0.07, 0.062], sub=6)
        for j in range(4):
            x = 0.21 + j * 0.043
            K([(sx * (0.25 + (j - 1.5) * 0.02), 1.26, 0.08), (sx * x, 1.36, 0.075), (sx * x, 1.44, 0.03)], [0.036, 0.028, 0.012], sub=4)
        # 腮后的鬣和胸侧的一片鳍
        for k_ in range(4):
            z0 = 0.76 - k_ * 0.12
            h.lock([(sx * 0.17, 1.72, z0), (sx * 0.27, 1.56, z0 + 0.02), (sx * 0.29, 1.4, z0 + 0.07), (sx * 0.27, 1.28, z0 + 0.15)], 0.062, flat=(0.6, 1, 1), sub=5)
        for j in range(5):
            t = j / 4
            K([(sx * 0.2, 0.52, 0.42), (sx * 0.31, 0.36, 0.3 + 0.16 * t), (sx * 0.33, 0.16 - 0.03 * t, 0.2 + 0.32 * t)], [0.05, 0.04, 0.018], squash=(0.6, 1, 1), sub=5)
    h.skins.append(scales(P, 0.092, 6.0, 0.028, 0.35, 5.0, amax=2.3, mask=lambda x, f, z: (1 - smoothstep(0.285, 0.31, np.abs(x)))))
    h.focus((0, 2.15, 0.55), 0.4)
    return dict(voxel=0.0115, tris=7200, floor=0.6, sharp=42.0, out="fountain_dragon", aim=(0.1, 0, 0.6), dist=16)


ALL = {"goose": b_goose, "ram": b_ram, "fish": b_fish, "dragon": b_dragon}


def build_beast(sc, name):
    h = Beast()
    o = ALL[name](h)
    t0 = time.time()

    def carve(ob):
        for f in h.skins:
            f(ob)
        apply_cuts(ob, h.cuts)

    ob = fuse_crisp(sc, name + "_raw", h.bm, o["voxel"], 3, carve)
    dense = len(ob.data.vertices)
    halve(ob)
    if name in ("goose", "ram"):  # 羽毛和羊毛要靠面数撑着：不偏着五官减面
        h.keep = [((0.0, 0.0, 0.3), 50.0)]
    gain = decimate_weighted(ob, o["tris"], h.keep, 1.0 if name in ("goose", "ram") else o["floor"])
    seam_snap(ob)
    full, n, F = mirror_full(sc, ob, name)
    info = export_half(full, n, F, o["out"], sharp=o["sharp"])
    info.update(keep=gain, dense=dense, seconds=round(time.time() - t0, 1))
    bpy.data.objects.remove(ob, do_unlink=True)
    if o["sharp"]:
        try:
            full.data.set_sharp_from_angle(angle=math.radians(o["sharp"]))
        except Exception as e:
            info["sharp_preview"] = str(e)
    c = (0, -o["aim"][0], o["aim"][2])
    preview(sc, "bl-%s-side" % name, c, o["dist"], elev=8, azim=-8, res=(1500, 900))
    preview(sc, "bl-%s-front" % name, c, o["dist"], elev=16, azim=-58, res=(1500, 900))
    bpy.data.objects.remove(full, do_unlink=True)
    return info


if __name__ != "never":
    sc = scene()
    clear(sc)
    out_ = {}
    for name_ in MAKE:
        out_[name_] = build_beast(sc, name_)
        print("DONE", name_, out_[name_])
    print("RESULT", out_)
