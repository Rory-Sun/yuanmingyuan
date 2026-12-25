# 用 Blender 雕塑海晏堂十二生肖的石身：六种坐姿，两腿不对称，整件导出（不再只存半边）。
#
#   blender -b --factory-startup --python tools/blender/make_zodiac_seats.py
#   只重做其中几种：环境变量 YMY_ONLY=0,3
#
# 依据（铜版画《海晏堂西面》的两张局部放大图，2026 年 12 月 25 日看的）：
#   北岸从里往外 牛兔蛇羊鸡猪，南岸 鼠虎龙马猴狗。多数是靠里（靠蚌壳）的一条腿支起来、靠外的一条盘着，两手搭在支起的膝上；
#   蛇两膝都收在身前、双手合掌；兔、鼠盘腿，手举在胸前；牛伸一条腿下来，狗的袍子铺开、一只脚踏出来；
#   龙一肩披着斗篷，一膝支起、一腿垂下；猴斜扛长杖，一膝支起，另一条腿往旁边撇；猪一膝支起，两臂抱在身前。都露着脚。
#   虎那一尊看不清腿怎么放，借用牛的一种（镜像）；衣纹的走法是我定的。
# 六种都按北岸的方向做（+x = 靠里）；南岸的在网页里镜像。脖子的位置和原来一样：兽首不用改。
#
# 坐标同 make_zodiac.py：(x 右, f 朝前, z 上)，原点在石座面上、两胯正中，乘 S 才是米。

import os

_src = open(os.path.join(r"D:\study\claude-code\yuanmingyuan", "tools", "blender", "make_zodiac.py"), encoding="utf-8").read()
exec(_src.split("\nsc = scene()\nclear(sc)")[0], globals())

SEATS = ["knee", "cross", "both", "step", "cloak", "swept"]
_only = os.environ.get("YMY_ONLY")
PICK = [int(i) for i in _only.split(",")] if _only else list(range(6))


def V3(*a):
    return np.array(a, dtype=np.float64)


def unit(v):
    return v / max(1e-9, np.linalg.norm(v))


def lerp(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def torso(h, lapel=0.5, chest=(1, 1)):
    E, K = h.E, h.K
    h.loft([(0.0, 0.225, 0.17, -0.25, 2.6), (0.1, 0.22, 0.165, -0.235, 2.6), (0.2, 0.2, 0.15, -0.2, 2.6)])  # 胯
    h.loft([
        (0.1, 0.215, 0.14, -0.185, 2.6), (0.285, 0.19, 0.138, -0.152, 2.6), (0.37, 0.174, 0.128, -0.13, 2.6), (0.465, 0.184, 0.138, -0.124, 2.6),
        (0.555, 0.198, 0.13, -0.12, 2.8), (0.6, 0.186, 0.106, -0.106, 2.6), (0.64, 0.112, 0.076, -0.076, 2.2), (0.665, 0.07, 0.06, -0.058, 2.0),
    ], n=36)
    K([(0, 0, 0.65), (0, 0.004, NECK)], [0.052, 0.045])  # 比铜脖子（半径 0.054）细一点，藏在里头
    E(0, 0.075, 0.3, 0.15, 0.095, 0.1)
    ring = [(0.08 * math.sin(i / 12 * math.tau), 0.072 * math.cos(i / 12 * math.tau) + 0.008, 0.661 - 0.036 * math.cos(i / 12 * math.tau)) for i in range(13)]
    K(ring, [0.018] * 13, squash=(1, 1, 1.25))
    h.loft([(0.345, 0.184, 0.14, -0.138, 2.6), (0.395, 0.187, 0.142, -0.136, 2.6)], n=36)
    for sx in (-1, 1):
        E(sx * 0.15, 0.0, 0.585, 0.075, 0.085, 0.058)
        E(sx * 0.13, -0.13, 0.045, 0.17, 0.15, 0.05)  # 身后铺开的袍子
        K([(sx * 0.07, 0.066, 0.645), (sx * 0.047, 0.128, 0.57), (sx * 0.012, 0.146, lapel)], [0.0165, 0.0175, 0.0165], squash=(1.35, 0.7, 1))
        if chest[(sx + 1) // 2]:
            h.S([(sx * 0.165, 0.09, 0.56), (sx * 0.125, 0.125, 0.475), (sx * 0.085, 0.135, 0.405)], 0.04, 0.008, (sx, 0, 0))
        h.S([(sx * 0.15, -0.105, 0.565), (sx * 0.11, -0.125, 0.475), (sx * 0.075, -0.13, 0.405)], 0.045, 0.009, (sx, 0, 0))
        for x in (0.07, 0.16):  # 背后：从腰带垂到石座的竖褶
            h.S([(sx * x, -0.14, 0.33), (sx * x * 1.15, -0.2, 0.2), (sx * x * 1.35, -0.25, 0.03)], 0.045, 0.011, (sx, 0, 0))
        h.S([(sx * 0.21, -0.06, 0.22), (sx * 0.255, -0.12, 0.11), (sx * 0.27, -0.15, 0.03)], 0.045, 0.009, (0, -1, 0))
    h.V([(0, -0.15, 0.33), (0, -0.21, 0.2), (0, -0.25, 0.04)], 0.02, 0.008)
    h.focus((0, 0.1, 0.635), 0.1)
    for i in range(8):
        h.focus((0.075 * math.sin(i / 8 * math.tau), 0.07 * math.cos(i / 8 * math.tau), 0.665), 0.055)


def foot(h, heel, d, up=(0, 0, 1), k=1.0, shank=True):
    """一只光脚：heel 是脚跟（贴地的一点），d 是脚尖的方向"""
    d = unit(V3(*d))
    u = unit(V3(*up))
    s = np.cross(d, u)
    at = lambda a, b, c: tuple(V3(*heel) + d * a * k + s * b * k + u * c * k)
    h.K([at(0.0, 0, 0.04), at(0.06, 0, 0.042), at(0.13, 0, 0.03), at(0.165, 0, 0.022)], [0.04 * k, 0.041 * k, 0.036 * k, 0.026 * k], squash=(1.05, 1, 0.92), sub=6)
    if shank:
        h.K([at(0.0, 0, 0.05), at(-0.005, 0, 0.12)], [0.036 * k, 0.034 * k])  # 踝：平放着的脚不露这一截
    for j in range(5):
        b = (j - 2) * 0.0155
        L = 0.19 - 0.006 * j if j else 0.196
        h.K([at(0.145, b, 0.02), at(L, b * 1.12, 0.014)], [0.0135 * k if j else 0.016 * k, 0.0115 * k if j else 0.0145 * k], sub=3)
    h.focus(at(0.14, 0, 0.03), 0.09 * k)


def leg_flat(h, sx, knee=(0.335, 0.2, 0.105), ankle=(-0.03, 0.375, 0.075), toes=True, folds=True):
    """平盘着的一条腿：大腿往外撇，小腿折回身前，脚从袍子底下露出来。写的是 sx = +1 的样子"""
    X = lambda q: (sx * q[0], q[1], q[2])
    h.K([X((0.1, -0.02, 0.13)), X((0.22, 0.09, 0.135)), X(knee)], [0.128, 0.124, 0.112])
    h.E(sx * knee[0], knee[1], knee[2] + 0.005, 0.108, 0.115, 0.108)
    mid = lerp(knee, ankle, 0.5)
    h.K([X((knee[0] - 0.01, knee[1] + 0.03, 0.095)), X((mid[0], mid[1] + 0.035, 0.09)), X(ankle)], [0.1, 0.09, 0.07])
    h.E(sx * mid[0], mid[1] + 0.05, 0.035, 0.2, 0.07, 0.035)  # 铺在石座上的下摆
    if toes:
        foot(h, X((ankle[0] - 0.02, ankle[1] + 0.01, 0.018)), (-sx * 1.0, 0.22, 0.0), up=(0, 0.35, 1), k=0.95, shank=False)
    if folds:
        for f0, z1 in ((0.26, 0.04), (0.16, 0.04), (0.05, 0.05)):
            h.S([X((0.1, f0 * 0.7 + 0.05, 0.225)), X((0.21, f0 + 0.01, 0.255)), X((0.32, f0 + 0.005, 0.21)), X((0.44, f0 - 0.02, z1))], 0.048, 0.014, (0, -1, 0.15))
        for z0 in (0.17, 0.1):
            h.S([X((knee[0] + 0.02, knee[1] + 0.13, z0 - 0.02)), X((mid[0] + 0.03, mid[1] + 0.13, z0 - 0.055)), X((mid[0] - 0.1, mid[1] + 0.14, z0 - 0.045))], 0.042, 0.013, (0, 0, 1))


def leg_up(h, sx, knee=(0.2, 0.33, 0.43), ankle=(0.18, 0.37, 0.09), turn=0.12, folds=True):
    """支起来的一条腿：袍子从膝头披下来，盖到脚面"""
    X = lambda q: (sx * q[0], q[1], q[2])
    hip = (0.105, 0.0, 0.15)
    h.K([X(hip), X(lerp(hip, knee, 0.5)), X(knee)], [0.125, 0.108, 0.082])
    h.E(sx * knee[0], knee[1] + 0.005, knee[2], 0.082, 0.082, 0.08)
    h.K([X(knee), X(lerp(knee, ankle, 0.5)), X((ankle[0], ankle[1] + 0.005, ankle[2]))], [0.082, 0.09, 0.098], squash=(1.08, 1, 1))
    for i in range(7):  # 大腿底下兜着的袍面：从大腿一直垂到石座
        t = i / 6
        top = lerp(hip, knee, 0.2 + 0.75 * t)
        bot = (ankle[0] * (0.7 + 0.3 * t) + 0.02, -0.02 + (ankle[1] - 0.03) * t, 0.05)
        h.K([X(top), X(lerp(top, bot, 0.5)), X(bot)], [0.062, 0.058, 0.064], sub=5)
    foot(h, X((ankle[0], ankle[1] + 0.02, 0.005)), (sx * turn, 1.0, 0.0), k=1.14)
    if folds:
        o = knee[0] + 0.075
        # 从膝头披到地的几道，外侧三道、里侧一道
        h.S([X((o - 0.02, knee[1] - 0.03, knee[2] - 0.02)), X((o + 0.02, knee[1] - 0.08, 0.24)), X((o, knee[1] - 0.12, 0.03))], 0.045, 0.014, (0, -1, 0))
        h.S([X((o, knee[1] + 0.02, knee[2] - 0.06)), X((o + 0.01, knee[1], 0.23)), X((o - 0.01, knee[1] - 0.01, 0.04))], 0.042, 0.014, (0, -1, 0))
        h.S([X((o - 0.05, knee[1] - 0.12, knee[2] - 0.07)), X((o - 0.01, knee[1] - 0.2, 0.2)), X((o + 0.01, knee[1] - 0.24, 0.03))], 0.045, 0.013, (0, -1, 0))
        h.S([X((knee[0] + 0.03, knee[1] + 0.075, knee[2] - 0.05)), X((knee[0] + 0.04, knee[1] + 0.09, 0.24)), X((ankle[0] + 0.03, ankle[1] + 0.08, 0.1))], 0.038, 0.011, (1 * sx, 0, 0))
        h.S([X((knee[0] - 0.07, knee[1] + 0.03, knee[2] - 0.05)), X((knee[0] - 0.08, knee[1] - 0.02, 0.25)), X((knee[0] - 0.09, knee[1] - 0.1, 0.12))], 0.042, 0.013, (0, -1, 0))


def leg_hang(h, sx, knee=(0.18, 0.45, 0.2), ankle=(0.185, 0.525, -0.08), folds=True):
    """垂下来踏到低一级石台上的一条腿：石座高 0.19，脚底在 z = -0.19"""
    X = lambda q: (sx * q[0], q[1], q[2])
    h.K([X((0.1, 0.0, 0.14)), X((0.15, 0.22, 0.175)), X(knee)], [0.128, 0.118, 0.092])
    h.K([X(knee), X(lerp(knee, ankle, 0.5)), X((ankle[0], ankle[1] - 0.01, ankle[2]))], [0.098, 0.103, 0.112], squash=(1.12, 1, 1))
    hem = [X((ankle[0] + 0.122 * math.cos(i / 12 * math.tau), ankle[1] - 0.005 + 0.112 * math.sin(i / 12 * math.tau), -0.1 + 0.012 * math.cos(i / 12 * 3 * math.tau))) for i in range(13)]
    h.K(hem, [0.017] * 13, sub=3)
    h.E(sx * 0.16, 0.2, 0.07, 0.135, 0.24, 0.07)  # 大腿底下垫着的袍面
    foot(h, X((ankle[0], ankle[1] + 0.03, -0.187)), (sx * 0.12, 1.0, 0.0), k=1.18)
    if folds:
        for f0 in (0.08, 0.2, 0.32):
            h.S([X((0.06, f0 + 0.03, 0.27)), X((0.18, f0 + 0.05, 0.292)), X((0.265, f0 + 0.03, 0.22)), X((0.29, f0, 0.06))], 0.048, 0.013, (0, -1, 0.1))
        for x in (0.1, 0.185, 0.26):
            h.S([X((x, knee[1] + 0.07, knee[2] + 0.03)), X((x + 0.005, knee[1] + 0.12, 0.05)), X((x + 0.01, ankle[1] + 0.085, -0.13))], 0.04, 0.012, (sx * (1 if x > 0.15 else -1), 0, 0))


def hand(h, c, d, n, sx, k=1.0, curl=0.035):
    """搭着的一只手：c 手背正中，d 手指的方向，n 手背朝哪"""
    d, n = unit(V3(*d)), unit(V3(*n))
    s = np.cross(d, n)
    at = lambda a, b, c_: tuple(V3(*c) + d * a * k + s * b * k + n * c_ * k)
    for j in (-1, 0, 1):
        h.K([at(-0.045, j * 0.017, 0), at(0.028, j * 0.021, 0)], [0.021 * k, 0.02 * k], sub=3)
    for j in range(4):
        b = (j - 1.5) * 0.0215
        h.K([at(0.025, b, 0.002), at(0.066, b * 1.05, -0.004), at(0.092, b * 1.05, -curl)], [0.0125 * k, 0.012 * k, 0.0098 * k], sub=3)
    for b in (-0.0215, 0.0, 0.0215):  # 指缝
        h.V([at(0.02, b, 0.02), at(0.066, b * 1.05, 0.008), at(0.095, b * 1.05, -curl + 0.004)], 0.0085, 0.008)
    t = -sx
    h.K([at(-0.015, t * 0.036, -0.004), at(0.02, t * 0.056, -0.012), at(0.046, t * 0.056, -0.024)], [0.0145 * k, 0.013 * k, 0.0105 * k], sub=3)
    h.focus(at(0.03, 0, 0), 0.085 * k)


def arm(h, sx, elbow, wrist, hang=0.17, w=0.07):
    """一条袖子：从肩到肘越来越阔，小臂底下兜着一幅垂袖。elbow、wrist 直接写坐标"""
    sh = (sx * 0.178, 0, 0.585)
    mid = lerp(sh, elbow, 0.5)
    h.K([sh, (mid[0] + sx * 0.018, mid[1], mid[2]), elbow], [0.053, 0.061, w], squash=(0.94, 1.05, 1))
    h.K([elbow, lerp(elbow, wrist, 0.5), wrist], [w, w * 0.97, w * 0.86])
    h.E(sx * 0.19, 0.05, 0.44, 0.045, 0.065, 0.095)  # 袖子把臂与身之间填满
    for i in range(11):
        t = i / 10
        p = lerp(elbow, wrist, 0.05 + 0.93 * t)
        L = hang * (0.35 + 0.65 * math.sin(math.pi * (0.15 + 0.6 * t)))
        h.K([p, (p[0], p[1] - 0.01, p[2] - L * 0.55), (p[0] - sx * 0.008, p[1] - 0.02, p[2] - L)], [w * 0.72, w * 0.62, w * 0.42], sub=4)
    # 袖口：一圈翻边
    d = unit(V3(*wrist) - V3(*elbow))
    a = unit(np.cross(d, V3(0, 0, 1)))
    b = np.cross(a, d)
    ring = [tuple(V3(*wrist) + (a * math.cos(i / 10 * math.tau) + b * math.sin(i / 10 * math.tau)) * w * 0.84) for i in range(11)]
    h.K(ring, [0.012] * 11, sub=3)
    out = (sx * w * 0.9, 0, 0)
    e = lambda p, dz=0.0, df=0.0: (p[0] + out[0], p[1] + df, p[2] + dz)
    h.S([e(sh, -0.06), e(mid, -0.02, 0.03), e(elbow, 0.0, 0.04)], 0.042, 0.011, (0, -1, 0.3))
    h.S([e(lerp(sh, elbow, 0.7), 0.02, -0.03), e(elbow, -0.04, -0.01), e(lerp(elbow, wrist, 0.35), -0.08)], 0.04, 0.011, (0, -1, -0.3))
    h.S([e(lerp(elbow, wrist, 0.35), 0.03), e(lerp(elbow, wrist, 0.6), -0.03), e(lerp(elbow, wrist, 0.75), -hang * 0.7)], 0.038, 0.011, (0, -1, 0.2))


def clasp(h):
    """两手在胸腹之间相抱，手里可以拿东西；两只阔袖并成一幅垂到怀里"""
    for sx in (-1, 1):
        h.K([(sx * 0.178, 0, 0.585), (sx * 0.228, 0.05, 0.48), (sx * 0.234, 0.13, 0.4)], [0.053, 0.061, 0.07], squash=(0.92, 1.05, 1))
        h.K([(sx * 0.234, 0.13, 0.4), (sx * 0.15, 0.23, 0.435), (sx * 0.055, 0.28, 0.462)], [0.07, 0.066, 0.056], squash=(1, 0.85, 1.05))
        h.E(sx * 0.19, 0.07, 0.43, 0.045, 0.065, 0.09)
        h.S([(sx * 0.26, 0.07, 0.49), (sx * 0.29, 0.14, 0.415), (sx * 0.255, 0.2, 0.37)], 0.04, 0.011, (0, -1, 0.3))
        h.S([(sx * 0.21, 0.03, 0.56), (sx * 0.262, 0.08, 0.47), (sx * 0.28, 0.12, 0.42)], 0.04, 0.01, (0, -1, 0.3))
        h.S([(sx * 0.2, 0.22, 0.47), (sx * 0.15, 0.285, 0.42), (sx * 0.11, 0.3, 0.35)], 0.038, 0.01, (sx, 0, 0.2))
    for i in range(7):
        t = i / 6
        w = 0.19 * (1 - 0.5 * t * t)
        z = 0.4 - 0.13 * t
        h.K([(-w, 0.195 + 0.03 * t, z), (0, 0.25 + 0.03 * t, z - 0.01), (w, 0.195 + 0.03 * t, z)], [0.032, 0.038, 0.032], squash=(1, 0.8, 1), sub=3)
    for z0, w in ((0.375, 0.17), (0.325, 0.125), (0.285, 0.085)):  # 袖幅上同心的垂褶
        h.S([(x * w, 0.31, z0 - 0.045 * (1 - abs(x) ** 1.8)) for x in (-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1)], 0.034, 0.011, (0, 0, 1))
    h.E(0, 0.3, 0.474, 0.05, 0.036, 0.042)
    for j in range(4):  # 四根手指横着抱过来
        z = 0.505 - j * 0.0205
        h.K([(-0.058, 0.3, z), (-0.02, 0.337, z), (0.03, 0.34, z), (0.055, 0.318, z - 0.002)], [0.0125, 0.0125, 0.012, 0.0105], sub=3)
    h.K([(-0.03, 0.3, 0.513), (0.0, 0.318, 0.527), (0.026, 0.318, 0.522)], [0.0135, 0.0125, 0.0105], sub=3)
    h.focus((0, 0.315, 0.474), 0.09)


def s_knee(h):
    """一膝支起，两手交叠搭在膝上（鸡、羊、马）"""
    torso(h, chest=(1, 0))
    leg_flat(h, -1)
    leg_up(h, 1)
    arm(h, 1, (0.285, 0.13, 0.435), (0.245, 0.285, 0.475), hang=0.13)
    arm(h, -1, (-0.255, 0.13, 0.4), (0.045, 0.3, 0.478), hang=0.2)
    hand(h, (0.205, 0.345, 0.522), (-0.25, 0.95, -0.25), (0, 0.3, 1), 1)
    hand(h, (0.13, 0.35, 0.523), (0.8, 0.55, -0.12), (-0.1, 0.25, 1), -1)
    h.V([(-0.13, 0.27, 0.36), (-0.05, 0.3, 0.32), (0.05, 0.3, 0.3)], 0.014, 0.006)


def s_cross(h):
    """盘腿，一只脚伸在前面；两手举在胸前（兔执扇、鼠执短棍）"""
    torso(h, lapel=0.53, chest=(0, 0))
    leg_flat(h, 1, knee=(0.33, 0.2, 0.13), ankle=(0.04, 0.37, 0.085), toes=False)
    leg_flat(h, -1, knee=(-0.33 * -1, 0.17, 0.1), ankle=(0.12, 0.42, 0.06), toes=False)
    foot(h, (-0.08, 0.45, 0.008), (0.5, 0.86, 0.0), k=1.0, shank=False)
    foot(h, (0.0, 0.34, 0.05), (-1.0, 0.45, -0.12), up=(0, 0.4, 1), k=0.95, shank=False)
    clasp(h)


def s_both(h):
    """两膝都收在身前，双手合掌（蛇）"""
    torso(h, lapel=0.53, chest=(0, 0))
    leg_up(h, 1, knee=(0.125, 0.33, 0.385), ankle=(0.12, 0.39, 0.09), turn=0.1)
    leg_up(h, -1, knee=(0.125, 0.33, 0.385), ankle=(0.12, 0.36, 0.09), turn=0.1)
    for i in range(5):  # 两膝之间兜着的袍面
        t = i / 4
        h.K([(-0.1, 0.3 + 0.03 * t, 0.36 - 0.3 * t), (0, 0.285 + 0.035 * t, 0.33 - 0.27 * t), (0.1, 0.3 + 0.03 * t, 0.36 - 0.3 * t)], [0.06, 0.05, 0.06], sub=4)
    for k, z0 in enumerate((0.36, 0.28, 0.19)):
        h.S([(x * 0.09, 0.36, z0 - 0.045 * (1 - abs(x) ** 1.8)) for x in (-1, -0.6, -0.3, 0, 0.3, 0.6, 1)], 0.034, 0.012, (0, 0, 1))
    for sx in (-1, 1):
        arm(h, sx, (sx * 0.245, 0.12, 0.42), (sx * 0.05, 0.245, 0.495), hang=0.13)
        # 合着的两掌：竖着的，手指朝上
        h.K([(sx * 0.017, 0.268, 0.5), (sx * 0.015, 0.29, 0.55), (sx * 0.013, 0.3, 0.585)], [0.026, 0.026, 0.021], squash=(0.62, 1.25, 1), sub=4)
        for j in range(4):
            f = 0.268 + j * 0.0205
            h.K([(sx * 0.0125, f, 0.578 - 0.004 * j), (sx * 0.0105, f + 0.012, 0.632 - 0.007 * abs(j - 1.5))], [0.0118, 0.0088], sub=3)
        h.K([(sx * 0.017, 0.262, 0.54), (sx * 0.012, 0.25, 0.585)], [0.0125, 0.0095], sub=3)
    h.focus((0, 0.29, 0.57), 0.09)


def s_step(h):
    """一腿垂下来踏出去，一腿平盘；一手按膝，一手搭在怀里（牛、狗、虎）"""
    torso(h, chest=(1, 1))
    leg_flat(h, -1, ankle=(0.05, 0.35, 0.08))
    leg_hang(h, 1)
    arm(h, 1, (0.29, 0.13, 0.4), (0.225, 0.315, 0.335), hang=0.15)
    hand(h, (0.2, 0.385, 0.312), (-0.1, 0.95, -0.32), (0, 0.3, 1), 1, curl=0.045)
    arm(h, -1, (-0.28, 0.1, 0.4), (-0.17, 0.27, 0.3), hang=0.1)
    hand(h, (-0.125, 0.325, 0.268), (0.72, 0.66, -0.2), (0.05, 0.25, 1), -1)


def s_cloak(h):
    """一膝支起、一腿垂下，斗篷从一肩斜披过来（龙）"""
    torso(h, chest=(0, 0))
    leg_up(h, 1, knee=(0.2, 0.28, 0.425), ankle=(0.185, 0.3, 0.09))
    leg_hang(h, -1)
    arm(h, 1, (0.28, 0.09, 0.44), (0.25, 0.235, 0.48), hang=0.11)
    hand(h, (0.215, 0.305, 0.518), (-0.12, 0.95, -0.3), (0, 0.3, 1), 1, curl=0.045)
    arm(h, -1, (-0.285, 0.08, 0.41), (-0.22, 0.26, 0.325), hang=0.12)
    hand(h, (-0.195, 0.33, 0.302), (0.1, 0.96, -0.2), (0, 0.25, 1), -1)
    # 斗篷：从 +x 的肩头披下，胸前斜过去收在另一侧的腰间；背后整幅垂到石座
    for i in range(9):
        t = i / 8
        a = (0.19 - 0.13 * t, 0.075 + 0.02 * t, 0.63 - 0.005 * t)
        b = (0.09 - 0.12 * t, 0.158, 0.47 + 0.05 * t)
        c = (-0.1 - 0.075 * t, 0.15 - 0.03 * t, 0.36 + 0.075 * t)
        h.K([(a[0] + 0.01, -0.03, 0.638), a, b, c, (-0.21, 0.03, 0.36 + 0.06 * t)], [0.022, 0.026, 0.026, 0.024, 0.02], sub=5)
    for i in range(9):
        t = i / 8
        x = 0.215 - 0.4 * t
        h.K([(x * 0.95, -0.06, 0.63 - 0.1 * t), (x, -0.145, 0.46 - 0.04 * t), (x * 1.12, -0.185, 0.25), (x * 1.3, -0.25, 0.03)], [0.032, 0.036, 0.046, 0.05], sub=5)
        h.K([(x * 0.9, -0.09, 0.5 - 0.04 * t), (x, -0.13, 0.25), (x * 1.1, -0.17, 0.05)], [0.04, 0.06, 0.07], sub=5)  # 垫实，不离背
    for t in (0.1, 0.36, 0.62, 0.88):
        h.S([(0.19 - 0.13 * t, 0.1, 0.62), (0.09 - 0.12 * t, 0.185, 0.47 + 0.05 * t), (-0.1 - 0.075 * t, 0.175 - 0.03 * t, 0.36 + 0.075 * t)], 0.03, 0.012, (0.3, 0, 1))
        x = 0.215 - 0.4 * t
        h.S([(x, -0.17, 0.5 - 0.06 * t), (x * 1.12, -0.23, 0.27), (x * 1.28, -0.3, 0.05)], 0.042, 0.017, (1, 0, 0))
    h.K([(0.12, 0.09, 0.625), (0.135, 0.1, 0.622)], [0.026, 0.026])  # 肩上的扣子


def s_swept(h):
    """一膝支起，另一条腿往旁边撇、袍子铺开；两手抱在胸前（猴扛长杖、猪）"""
    torso(h, lapel=0.53, chest=(0, 0))
    leg_up(h, 1, knee=(0.215, 0.31, 0.4), ankle=(0.2, 0.36, 0.09))
    # 往旁边撇的腿：膝朝前，小腿折向外侧
    h.K([(-0.1, -0.01, 0.13), (-0.15, 0.17, 0.135), (-0.17, 0.33, 0.115)], [0.128, 0.12, 0.105])
    h.E(-0.17, 0.33, 0.115, 0.105, 0.11, 0.105)
    h.K([(-0.18, 0.35, 0.09), (-0.32, 0.22, 0.085), (-0.42, 0.06, 0.07)], [0.098, 0.09, 0.075])
    h.E(-0.3, 0.12, 0.035, 0.22, 0.2, 0.035)
    foot(h, (-0.43, 0.03, 0.02), (-0.75, -0.62, 0.0), up=(-0.35, 0.35, 0.85), k=0.95, shank=False)
    for x0, f0 in ((-0.1, 0.42), (-0.2, 0.42), (-0.28, 0.36)):
        h.S([(x0 * 0.6, 0.1, 0.255), (x0 * 0.9, f0 * 0.62, 0.25), (x0, f0, 0.16), (x0 * 1.03, f0 + 0.03, 0.04)], 0.046, 0.014, (1, 0, 0.1))
    for k in range(3):
        h.S([(-0.2, 0.2 - 0.07 * k, 0.23 - 0.02 * k), (-0.33, 0.19 - 0.08 * k, 0.16 - 0.01 * k), (-0.46, 0.12 - 0.08 * k, 0.05)], 0.045, 0.014, (0, -1, 0.15))
    clasp(h)


FIGS = [s_knee, s_cross, s_both, s_step, s_cloak, s_swept]


def clean(ob):
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bmesh.ops.dissolve_degenerate(bm, dist=1e-6, edges=bm.edges[:])
    loose = [v for v in bm.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()


def export_full(ob, name, sharp):
    """YMY2 格式，整件；棱上的法线断开"""
    me = ob.data
    ao, curv = bake_cavity(me)
    n = len(me.vertices)
    co = np.empty(n * 3)
    me.vertices.foreach_get("co", co)
    co = co.reshape(n, 3)
    tri = np.array([tuple(p.vertices) for p in me.polygons], dtype=np.int64)
    src, nrm, idx = split_corners(co + V3(1e-7, 0, 0), tri, len(tri), math.cos(math.radians(sharp)))
    P = co[src][:, [0, 2, 1]] * V3(1, 1, -1)
    N = nrm[:, [0, 2, 1]] * V3(1, 1, -1)
    mn = P.min(axis=0)
    size = np.maximum(P.max(axis=0) - mn, 1e-6)
    path = os.path.join(OUT, name + ".bin")
    with open(path, "wb") as f:
        f.write(b"YMY2" + struct.pack("<II", len(P), len(idx)) + struct.pack("<6f", *mn, *size))
        f.write(np.clip(np.round((P - mn) / size * 65535), 0, 65535).astype("<u2").tobytes())
        f.write(np.clip(np.round(N * 127), -127, 127).astype("i1").tobytes())
        f.write(np.clip(np.round(np.asarray(ao)[src] * 255), 0, 255).astype("u1").tobytes())
        f.write(np.clip(np.round((np.asarray(curv)[src] * 0.5 + 0.5) * 255), 0, 255).astype("u1").tobytes())
        if len(P) % 2:
            f.write(b"\0")
        f.write(np.asarray(idx, dtype="<u2").tobytes())
    return {"verts": len(P), "tris": len(tri), "bytes": os.path.getsize(path), "min": [round(float(v), 3) for v in mn], "size": [round(float(v), 3) for v in size]}


sc = scene()
clear(sc)
figs = []
for j, k in enumerate(PICK):
    t0 = time.time()
    h = Fig()
    FIGS[k](h)
    ob = fuse_crisp(sc, "Seat_" + SEATS[k], h.bm, 0.0062, 3, lambda o: apply_cuts(o, h.cuts))
    decimate_weighted(ob, 7000, h.keep, 0.7)
    clean(ob)
    info = export_full(ob, "zodiac_seat_%d" % k, 40.0)
    print("DONE", SEATS[k], info, round(time.time() - t0, 1))
    smooth_shade(ob)
    try:
        ob.data.set_sharp_from_angle(angle=math.radians(40.0))
    except Exception as e:
        print("sharp", e)
    ob.location = ((j % 3) * 1.15, 0, 0)
    figs.append(ob)
for row in range((len(figs) + 2) // 3):
    for j, ob in enumerate(figs):
        ob.hide_render = j // 3 != row
    m = min(3, len(figs) - row * 3)
    c = ((m - 1) * 0.575, -0.15, 0.3)
    wide = 1.7 + 1.35 * m
    preview(sc, "bl-seats-%d-front" % row, c, wide, elev=10, azim=-90, res=(1900, 800))
    preview(sc, "bl-seats-%d-side" % row, c, wide, elev=16, azim=-50, res=(1900, 800))
