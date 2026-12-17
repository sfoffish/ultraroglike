"""MAC+XIG（第二波 B 组补漏）：マッキー2号 α号/β号 分离形态 2 张卡图合成。

官方来源（Fandom 收录的旧刊书页扫描；原刊名/年份/版权未能确认）：
  File:MAC_IV.jpg（1652×1169，扫描页页码 11；Fandom 用户 Gabirurezende 2018-12-28 上传）
  - 中段左：α号（长条红色机身/小翼/红色尾翼，银色座舱、MAC 字样）
  - 中段右：β号（两枚红/黑圆盘翼 + 中央机身）
  File:MAC_III.jpg（扫描页页码 10，同批上传）印刷文字「本体と主翼の2つに分離」交叉核对。
抠图：tools/cardart-mac-xig-sep-cut.py → assets/raw/cardart-mac-xig/cut_m2alpha.png / cut_m2beta.png
本脚本：只做等比缩放 + 整体色调微调 + 程序合成背景/光效/分离演出；不重绘、不新增结构。
输出：assets/art/cards/mac2_separate.png、mac2_wide_strike.png（375×200 / RGB / 40 色）。
复用 tools/cardart-mac-xig.py 的 helper（hk / finish）。
用法：python tools/cardart-mac-xig-sep.py [--preview]
"""
import importlib.util
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(r"D:\ultraroglike")


def _load(name, path):
    spec = importlib.util.spec_from_file_location(name, str(path))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


mx = _load("mx_base", ROOT / "tools/cardart-mac-xig.py")
hk = mx.hk
W, H = 1500, 800
RAW_DIR = mx.RAW_DIR


def get_cut(name):
    return Image.open(RAW_DIR / f"cut_{name}.png").convert("RGBA")


def bez(p0, p1, p2, n=30):
    pts = []
    for i in range(n + 1):
        t = i / n
        x = (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t ** 2 * p2[0]
        y = (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t ** 2 * p2[1]
        pts.append((x, y))
    return pts


def add_curve(img, pts, color, width, strength, blur, core=None):
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    d.line([(float(x), float(y)) for x, y in pts], fill=255, width=width, joint="curve")
    hk.add_mask(img, hk.mask_from_pil(m), color, strength, blur)
    if core is not None:
        m2 = Image.new("L", (W, H), 0)
        d2 = ImageDraw.Draw(m2)
        d2.line([(float(x), float(y)) for x, y in pts], fill=255, width=max(2, width // 3), joint="curve")
        hk.add_mask(img, hk.mask_from_pil(m2), core, strength * 0.8, 0.8)


def paste_both(img, placements, rim=(115, 200, 255), rim_strength=0.40, gain=1.0, tint=(0.99, 1.0, 1.04)):
    for cut, s, ox, oy in placements:
        hk.paste_craft(img, cut, ox, oy, s, rim=rim, rim_strength=rim_strength, gain=gain, contrast=1.09,
                       grade_tint=tint, shadow=0.12, saturation=1.08)


# ============================================================ 分离机动
def card_mac2_separate():
    """分离机动：α号（左上）与 β号（右下）分离飞行 + 中间分离闪光/冲击环/双色能量尾迹。"""
    a = get_cut("m2alpha")
    b = get_cut("m2beta")
    img = mx.bg_space(81, accent=(20, 100, 165), accent2=(70, 50, 140))
    hk.add_flare(img, 760, 360, 560, (40, 110, 190), 0.34)
    hk.add_flare(img, 320, 240, 420, (25, 135, 190), 0.22)
    hk.add_flare(img, 1180, 560, 460, (70, 70, 170), 0.20)
    # 分离闪光位置（两机之间）
    jx, jy = 772, 360
    # 背后冲击环
    for k, (rx, ry, st) in enumerate([(230, 165, 0.40), (340, 245, 0.24), (460, 330, 0.12)]):
        hk.add_ring(img, jx, jy, rx, ry, (120, 215, 255), st, 5 - (k > 1), 4)
    # 双色尾迹：分离点 → α（青）/ β（琥珀）
    for p1, col, col2, seed in [((180, 270), (70, 205, 255), (25, 105, 205), 811),
                                ((885, 520), (255, 180, 80), (190, 105, 35), 812)]:
        pts = bez((jx, jy), ((jx + p1[0]) / 2, (jy + p1[1]) / 2 + 60), p1)
        add_curve(img, pts, col2, 16, 0.38, 16)
        add_curve(img, pts, col, 6, 0.62, 4, core=(245, 250, 255))
        for t in (0.35, 0.6, 0.82):
            mx_, my_ = pts[int(t * (len(pts) - 1))]
            hk.add_dot(img, mx_, my_, 8, col, 0.8)
            if t == 0.6:
                hk.add_ring(img, mx_, my_, 22, 22, col, 0.4, 3, 2)
    # 分离点短放射
    rng0 = np.random.default_rng(810)
    for i in range(18):
        ang = 2 * math.pi * i / 18 + rng0.uniform(-0.12, 0.12)
        r0, r1 = rng0.uniform(80, 120), rng0.uniform(170, 300)
        hk.add_beam(img, (jx + r0 * math.cos(ang), jy + r0 * 0.72 * math.sin(ang)),
                    (jx + r1 * math.cos(ang), jy + r1 * 0.72 * math.sin(ang)),
                    6, 2, core=(240, 248, 255), glow=(95, 195, 255), strength=rng0.uniform(0.14, 0.30), outer=16, mid=5, inner=1)
    hk.add_flare(img, jx, jy, 104, (200, 240, 255), 0.38)
    hk.add_ring(img, jx, jy, 58, 44, (170, 240, 255), 0.5, 4, 3)
    hk.add_flare(img, jx, jy, 46, (255, 250, 238), 0.58, 2.0)
    # 两机本体（官方书页分离形态）
    sA, ax, ay = 1.55, 190, 140
    sB, bx, by = 1.50, 830, 402
    paste_both(img, [(a, sA, ax, ay), (b, sB, bx, by)], rim=(115, 200, 255), rim_strength=0.40, gain=1.0)
    # 分离点余辉 / 星芒（在机体间隙，不盖机体）
    hk.add_cross(img, jx, jy, 160, 4, (225, 245, 255), 0.34)
    hk.add_cross(img, jx, jy, 84, 3, (255, 250, 238), 0.28, rot=math.pi / 4)
    hk.add_flare(img, jx, jy, 70, (220, 245, 255), 0.28, 2.2)
    # 速度线（向右后掠）
    rng = np.random.default_rng(813)
    for i in range(9):
        yy = rng.uniform(120, 700)
        hk.add_beam(img, (rng.uniform(1180, 1340), yy), (1520, yy - rng.uniform(8, 30)), 2, 9, core=(190, 235, 255),
                    glow=(50, 160, 240), strength=0.26, outer=15, mid=5, inner=1)
        hk.add_beam(img, (rng.uniform(560, 700), yy * 0.9 + 40), (rng.uniform(880, 980), yy * 0.9 + 34), 2, 8,
                    core=(200, 238, 255), glow=(60, 160, 240), strength=0.18, outer=13, mid=4, inner=1)
    for i in range(22):
        px, py = rng.uniform(60, W - 60), rng.uniform(50, H - 50)
        hk.add_dot(img, px, py, rng.uniform(2.2, 5.0), rng.choice([(120, 225, 255), (255, 225, 165), (160, 190, 255)]), rng.uniform(0.35, 0.7))
    hk.add_sparks(img, (jx, jy), 44, 300, (180, 235, 255), 814, 0.58, 46)
    hk.add_sparks(img, (250, 420), 20, 200, (255, 210, 150), 815, 0.45, 36)
    return mx.finish(img, "mac2_separate")


# ============================================================ 分离广域打击
def card_mac2_wide_strike():
    """分离广域打击：α号机首主炮 + β号圆盘翼多向光线扇（广域齐射）+ 大范围冲击波。"""
    a = get_cut("m2alpha")
    b = get_cut("m2beta")
    img = mx.bg_space(83, accent=(28, 72, 165), accent2=(105, 45, 130))
    hk.add_flare(img, 320, 460, 600, (40, 90, 190), 0.30)
    hk.add_flare(img, 1150, 350, 560, (90, 50, 150), 0.24)
    # 广域扫射：左侧扇形光幕（低强度多边形光晕，用椭圆宽环 + 扇形 mask 模拟）
    sector = Image.new("L", (W, H), 0)
    ds = ImageDraw.Draw(sector)
    ds.polygon([(880, 520), (-40, 90), (-40, 780)], fill=255)
    sm = hk.mask_from_pil(sector)
    sm = hk.blur_mask(sm, 42)
    img += sm[..., None] * (np.array([30, 110, 190], np.float32) / 255.0) * 0.26
    img = np.clip(img, 0, 1)
    # 广域冲击波（三道大弧，横扫左侧）
    for k, (rx, ry, st) in enumerate([(330, 420, 0.26), (470, 590, 0.15), (600, 750, 0.08)]):
        hk.add_ring(img, 300, 470, rx, ry, (120, 205, 255), st, 5 - (k > 1), 5)
    # 两机位置
    sA, ax, ay = 1.45, 770, 148          # α号（上）
    sB, bx, by = 1.42, 845, 392          # β号（下）
    noseA = (ax + 4 * sA, ay + 122 * sA)         # ≈(776, 325)
    frontB = (bx + 20 * sB, by + 128 * sB)      # ≈(873, 574)
    # α号机首主炮：两道收敛的强光束（向左下）
    hk.add_beam(img, noseA, (-30, 420), 12, 54, core=(250, 253, 255), glow=(60, 180, 255), strength=0.82, outer=44, mid=15, inner=1.9)
    hk.add_beam(img, noseA, (-30, 300), 7, 28, core=(240, 250, 255), glow=(90, 160, 255), strength=0.5, outer=26, mid=9, inner=1.4)
    # β号：机首/两侧圆盘翼多向光线扇（4 道，覆盖左侧全域）
    fan = [(130, 0.74, (70, 185, 255)), (360, 0.78, (120, 140, 255)),
           (600, 0.78, (155, 120, 255)), (800, 0.70, (80, 165, 255))]
    for ey, st, glow in fan:
        hk.add_beam(img, frontB, (-30, ey), 10, 40, core=(248, 250, 255), glow=glow, strength=st, outer=38, mid=13, inner=1.8)
    # 远端着弹光斑/冲击
    for ey, r, st, col in [(200, 120, 0.36, (120, 210, 255)), (440, 110, 0.36, (160, 180, 255)),
                           (640, 110, 0.36, (170, 150, 255)), (780, 100, 0.32, (120, 200, 255))]:
        hk.add_flare(img, 20, ey, r, col, st)
        hk.add_ring(img, 40, ey, 70, 56, col, 0.3, 4, 4)
    # 两机本体
    paste_both(img, [(a, sA, ax, ay), (b, sB, bx, by)], rim=(125, 195, 255), rim_strength=0.42, gain=1.0,
               tint=(0.99, 1.0, 1.045))
    # 炮口闪光（在机首前缘，不盖机体）
    hk.add_flare(img, noseA[0] - 12, noseA[1] + 6, 66, (185, 235, 255), 0.82, 2.0)
    hk.add_cross(img, noseA[0] - 12, noseA[1] + 6, 60, 3, (215, 242, 255), 0.36)
    hk.add_flare(img, frontB[0] - 22, frontB[1] + 10, 78, (200, 225, 255), 0.78, 2.0)
    hk.add_cross(img, frontB[0] - 22, frontB[1] + 10, 66, 3, (220, 230, 255), 0.32)
    # 圆盘翼缘能量环（β 机两枚盘）
    c1 = (bx + 110 * sB, by + 60 * sB)
    c2 = (bx + 215 * sB, by + 150 * sB)
    for c in (c1, c2):
        hk.add_ring(img, c[0], c[1], 74, 44, (160, 210, 255), 0.36, 4, 3)
    # 速度线 / 电弧 / 光粒
    rng = np.random.default_rng(831)
    for i in range(10):
        yy = rng.uniform(130, 700)
        hk.add_beam(img, (rng.uniform(1180, 1340), yy), (1520, yy - rng.uniform(8, 30)), 2, 9, core=(200, 230, 255),
                    glow=(70, 120, 235), strength=0.26, outer=15, mid=5, inner=1)
    for i, (a0, b0) in enumerate([((260, 190), (520, 300)), ((240, 700), (520, 600)), ((640, 120), (760, 240))]):
        hk.add_arc(img, a0, b0, (160, 220, 255), 832 + i, width=4, strength=0.5, jag=28, segments=12)
    for i in range(22):
        px, py = rng.uniform(60, W - 60), rng.uniform(50, H - 50)
        hk.add_dot(img, px, py, rng.uniform(2.2, 5.0), rng.choice([(120, 225, 255), (190, 180, 255), (255, 225, 165)]), rng.uniform(0.35, 0.7))
    hk.add_sparks(img, (40, 430), 56, 260, (180, 225, 255), 833, 0.62, 52)
    hk.add_sparks(img, (40, 660), 40, 240, (190, 195, 255), 834, 0.55, 46)
    hk.add_sparks(img, (noseA[0] - 20, noseA[1] + 20), 26, 220, (200, 240, 255), 835, 0.55, 42)
    return mx.finish(img, "mac2_wide_strike")


def main():
    apply = "--apply" in sys.argv
    if not apply:
        mx.PREVIEW_FLAG["preview"] = True
    print("compose mac2_separate")
    card_mac2_separate()
    print("compose mac2_wide_strike")
    card_mac2_wide_strike()


if __name__ == "__main__":
    main()
