"""UGM 线补漏（art-3，2026-12-17）：尝试解除 2 张 blocked。

- ugm_spark_ray：官方剧照 `Space 7.png`（スペース7号，第23话）作为画面基底 + 程序合成电光棒射线 / 电弧。
- amoeba_overflow：官方剧照 `Amoeza HD 032.png`（アメーザ / Amoeba Monster，第23话）作为画面基底 + 程序合成外溢阿米巴黏菌 / 污染演出。

不使用 AI 生成/重绘；机体与怪兽像素全部来自官方剧照；背景保留官方剧照场景并做冷/暗调色。
输出：assets/art/cards/<id>.png（375×200 RGB 40 色）；母版在 assets/raw/cardart-ugm-unblock/。
"""
import importlib.util
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(r"D:\ultraroglike")
REF_DIR = ROOT / "assets/ref/cardart-ugm-unblock"
RAW_DIR = ROOT / "assets/raw/cardart-ugm-unblock"
CARDS_DIR = ROOT / "assets/art/cards"

_spec = importlib.util.spec_from_file_location("xio_helpers", ROOT / "tools/cardart-xio-sssp.py")
xio = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(xio)
xio.RAW_DIR = RAW_DIR
xio.CARDS_DIR = CARDS_DIR

W, H = xio.W, xio.H
add_flare = xio.add_flare
add_glow_ellipse = xio.add_glow_ellipse
add_cross = xio.add_cross
add_beam = xio.add_beam
add_cone = xio.add_cone
add_arc = xio.add_arc
add_ring = xio.add_ring
add_line = xio.add_line
add_sparks = xio.add_sparks
add_dots = xio.add_dots
add_stars = xio.add_stars
new_overlay = xio.new_overlay
composite_overlay = xio.composite_overlay
finish = xio.finish


def fit_still(name, crop, tint=None):
    im = Image.open(REF_DIR / name).convert("RGB").crop(crop)
    s = max(W / im.width, H / im.height)
    nw, nh = int(math.ceil(im.width * s)), int(math.ceil(im.height * s))
    im = im.resize((nw, nh), Image.LANCZOS)
    l, t = (nw - W) // 2, (nh - H) // 2
    im = im.crop((l, t, l + W, t + H))
    arr = np.asarray(im).astype(np.float32) / 255.0
    if tint is not None:
        arr = arr * np.array(tint, dtype=np.float32)
    return np.clip(arr, 0, 1).copy()


def add_ball(img, cx, cy, r, color, strength=1.0, ring=True):
    """A slime bubble / orb (programmatic)."""
    r2 = ((xio.XX - cx) ** 2 + (xio.YY - cy) ** 2) / (r * r)
    c = np.array(color, dtype=np.float32) / 255.0
    img += (np.exp(-r2 * 1.2) * strength)[..., None] * c * 0.55
    if ring:
        add_ring(img, cx, cy, r, r, color, strength * 0.8, max(2, int(r * 0.14)), 2)
        add_flare(img, cx - r * 0.32, cy - r * 0.36, r * 0.42, (235, 255, 240), strength * 0.55, 2.2)


def card_ugm_spark_ray():
    # Space 7 official still: 2306×1138 → 16:9 crop (141,0,2164,1138) → cover-fit 1500×800
    img = fit_still("Space_7.png", (141, 0, 2164, 1138), tint=(0.90, 0.97, 1.10))
    add_stars(img, 90, 3001, color=(0.75, 0.88, 1.0), bright=0.8)
    add_glow_ellipse(img, 720, 400, 560, 340, (40, 110, 220), 0.26)
    # front emitter of the Space 7 hull (still-space mapping: still (1075,690) → master ~ (692,490))
    em = (692, 492)
    # electric-charged "spark ray": one main cyan-white beam toward the left, with lightning forks
    add_beam(img, em, (-30, 372), 38, 126, core=(245, 253, 255), glow=(70, 195, 255), strength=0.96, outer=48, mid=14, inner=2.8)
    add_beam(img, em, (-30, 372), 12, 40, core=(255, 255, 255), glow=(170, 240, 255), strength=0.92, outer=20, mid=7, inner=1.4)
    add_cone(img, em, (-30, 372), 30, 210, color=(130, 220, 255), strength=0.14, blur=52)
    add_flare(img, em[0], em[1], 130, (170, 240, 255), 0.75, 2.0)
    add_cross(img, em[0], em[1], 120, 4, (225, 250, 255), 0.46)
    # jagged lightning arcs (electric "spark" feel) around the emitter and along the ray
    arcs = [((em[0], em[1]), (70, 410), (150, 232, 255), 20),
            ((em[0], em[1]), (140, 610), (170, 150, 255), 26),
            ((em[0], em[1]), (330, 260), (120, 225, 255), 22),
            ((em[0], em[1]), (960, 210), (150, 230, 255), 26),
            ((em[0], em[1]), (1030, 620), (170, 150, 255), 24),
            ((em[0], em[1]), (450, 700), (120, 225, 255), 22)]
    for i, (p0, p1, col, jag) in enumerate(arcs):
        add_arc(img, p0, p1, col, 3010 + i, width=4, strength=0.62, jag=jag, segments=16)
    # energy gain feel: rising motes + energy ring around the probe
    add_ring(img, 760, 410, 600, 330, (110, 210, 255), 0.26, 6, 6, rotate=-10)
    add_ring(img, 760, 410, 680, 390, (70, 170, 245), 0.16, 4, 8, rotate=-10)
    for i, (x, y, r) in enumerate([(300, 250, 9), (230, 560, 7), (460, 180, 6), (1180, 300, 8), (1230, 560, 6), (980, 690, 7)]):
        add_flare(img, x, y, r * 4.5, (150, 230, 255), 0.5, 2.0)
    add_sparks(img, em, 44, 210, (180, 240, 255), 3020, 0.72, 54)
    add_sparks(img, (120, 400), 26, 150, (200, 245, 255), 3021, 0.55, 42)
    add_dots(img, 40, 60, 1460, 80, 760, (170, 230, 255), 3022, 4.5, 0.5)
    return finish(img, "ugm_spark_ray")


def card_amoeba_overflow():
    # official Amoeza still (1030×1530): crop the head/upper torso to 16:9 → cover-fit 1500×800
    img = fit_still("Amoeza_HD_032.png", (0, 140, 1030, 720), tint=(0.66, 0.80, 0.84))
    # toxic green-teal atmosphere
    add_glow_ellipse(img, 760, 360, 640, 400, (30, 130, 90), 0.13)
    add_glow_ellipse(img, 640, 690, 560, 200, (40, 170, 110), 0.18)
    # overflow slime: glistening blobs pouring from the lower body / bottom edge
    blobs = [(170, 772, 86, 0.85), (360, 792, 70, 0.8), (560, 778, 66, 0.75), (780, 800, 92, 0.85),
             (1010, 786, 72, 0.8), (1210, 774, 86, 0.82), (1390, 790, 66, 0.75),
             (120, 650, 44, 0.6), (1350, 640, 42, 0.58)]
    for i, (x, y, r, st) in enumerate(blobs):
        add_ball(img, x, y, r, (90, 235, 160) if i % 2 == 0 else (60, 210, 190), st, ring=True)
    # slime drip strands at the sides only (subtle)
    for i, (x0, y0, x1, y1) in enumerate([(80, 470, 96, 640), (1420, 480, 1404, 650)]):
        add_beam(img, (x0, y0), (x1, y1), 8, 14, core=(170, 255, 190), glow=(40, 190, 120), strength=0.34, outer=18, mid=6, inner=1.6)
    # contamination ripples / spores (curse aura)
    for i, (rx, ry, st, wd) in enumerate([(250, 80, 0.46, 7), (400, 128, 0.30, 5), (560, 180, 0.20, 4)]):
        add_ring(img, 760, 700, rx, ry, (120, 245, 180), st, wd, 4)
    add_ring(img, 760, 700, 150, 50, (200, 255, 220), 0.38, 5, 3)
    add_glow_ellipse(img, 760, 720, 520, 110, (80, 240, 160), 0.26)
    # floating spores / droplets
    rng = np.random.default_rng(3101)
    for i in range(26):
        x = rng.uniform(60, 1440); y = rng.uniform(80, 640); r = rng.uniform(3, 10)
        add_flare(img, x, y, r * 2.6, (140, 255, 190), rng.uniform(0.25, 0.6), 2.0)
    # dark teal rim / miasma around the upper corners
    add_glow_ellipse(img, 120, 90, 380, 230, (16, 60, 52), 0.42)
    add_glow_ellipse(img, 1400, 80, 380, 230, (16, 60, 52), 0.42)
    add_sparks(img, (760, 720), 34, 300, (150, 255, 190), 3102, 0.46, 38)
    add_dots(img, 40, 40, 1460, 100, 760, (160, 250, 200), 3103, 4.5, 0.55)
    return finish(img, "amoeba_overflow")


def card_ugm_r1_missile():
    """在途R-1导弹：UGM R-1 官方发射剧照为基底 + 黄昏化 + 尾焰/上升激波环/在途轨迹/多目标标记。"""
    # R1 Missile.png 1610×1208 → 16:9 crop (0,40,1610,946) → cover-fit 1500×800
    img = fit_still("R1_Missile.png", (0, 40, 1610, 946), tint=(0.58, 0.68, 0.96))
    add_stars(img, 80, 3201, color=(0.75, 0.86, 1.0), bright=0.7)
    add_glow_ellipse(img, 640, 580, 360, 230, (255, 140, 60), 0.16)
    add_glow_ellipse(img, 648, 300, 150, 420, (150, 195, 255), 0.26)
    base = (642, 650)
    # launch exhaust: hot flame column + glow (programmatic)
    add_beam(img, base, (618, 760), 32, 88, core=(255, 250, 225), glow=(255, 130, 40), strength=0.84, outer=36, mid=11, inner=2.4)
    add_flare(img, base[0], base[1], 128, (255, 160, 70), 0.46)
    add_flare(img, base[0], base[1], 44, (255, 240, 215), 0.6)
    # shock rings along the ascent column
    for i, (cy, rx, st, wd) in enumerate([(575, 130, 0.30, 5), (445, 155, 0.26, 4), (315, 180, 0.22, 4)]):
        add_ring(img, 645, cy, rx, 25, (140, 215, 255), st, wd, 4)
    # in-transit trajectory toward the upper right (quadratic bezier dotted light trail)
    p0, p1, p2 = (648, 56), (850, 42), (1250, 150)
    pts = []
    for t in np.linspace(0, 1, 28):
        x = (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0]
        y = (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]
        pts.append((x, y))
    for (x, y) in pts:
        add_flare(img, x, y, 13, (190, 235, 255), 0.55, 2.0)
    add_beam(img, p0, pts[10], 10, 18, core=(220, 245, 255), glow=(80, 170, 255), strength=0.42, outer=20, mid=7, inner=1.6)
    # multiple target-lock reticles: delayed all-enemy strike next turn
    for i, (x, y) in enumerate([(1005, 128), (1180, 228), (1345, 108)]):
        add_flare(img, x, y, 80, (255, 160, 70), 0.30)
        add_ring(img, x, y, 44, 44, (255, 210, 145), 0.62, 5, 3)
        add_ring(img, x, y, 64, 64, (255, 160, 80), 0.32, 4, 4)
        for a in range(4):
            ang = a * math.pi / 2
            add_line(img, (x + 54 * math.cos(ang), y + 54 * math.sin(ang)), (x + 78 * math.cos(ang), y + 78 * math.sin(ang)), (255, 228, 185), 0.62, 4, 2)
        add_flare(img, x, y, 18, (255, 240, 210), 0.72, 2.2)
    add_sparks(img, base, 44, 220, (255, 180, 90), 3211, 0.7, 52)
    add_sparks(img, (648, 160), 18, 100, (180, 225, 255), 3212, 0.42, 36)
    add_dots(img, 36, 40, 1460, 40, 760, (255, 210, 150), 3213, 4.5, 0.5)
    return finish(img, "ugm_r1_missile")


if __name__ == "__main__":
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    CARDS_DIR.mkdir(parents=True, exist_ok=True)
    card_ugm_spark_ray()
    card_amoeba_overflow()
    card_ugm_r1_missile()
