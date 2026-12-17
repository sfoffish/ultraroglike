"""UGM Riser Gun 补漏（art-3，2026-12-17）：ugm_laser_gun / ugm_flame_gun。

官方唯一可用本体：Fandom UGM 条目的 `File:Laser-Gun.jpg`（250×188，官方道具照，枪置于英文报纸上）。
- 手工多边形精确抠出枪体（tools/cardart-ugm-riser-cut.py → cut_riser.png），旋转 -24° 后以 LANCZOS 保守放大；
  不做生成式补全 / 不重绘枪体结构；仅做轻量对比/亮度统一。
- 背景：官方 Space 7 剧照 File:Space 7.png（同 §9/§10），冷蓝调暗。
- 光效（青白激光 / 橙红火焰）为 Pillow/NumPy 程序合成。
输出：assets/art/cards/<id>.png（375×200 RGB 40 色）；母版在 assets/raw/cardart-ugm-unblock/。
"""
import importlib.util
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(r"D:\ultraroglike")
REF_DIR = ROOT / "assets/ref/cardart-ugm-unblock"
RAW_DIR = ROOT / "assets/raw/cardart-ugm-unblock"
CARDS_DIR = ROOT / "assets/art/cards"

_spec = importlib.util.spec_from_file_location("xio_helpers_r", ROOT / "tools/cardart-xio-sssp.py")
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
add_ring = xio.add_ring
add_line = xio.add_line
add_sparks = xio.add_sparks
add_dots = xio.add_dots
add_stars = xio.add_stars
finish = xio.finish

GUN = Image.open(RAW_DIR / "cut_riser_rot.png").convert("RGBA")


def fit_still(name, crop, tint=None, flip=False, dim=1.0):
    im = Image.open(REF_DIR / name).convert("RGB").crop(crop)
    if flip:
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    s = max(W / im.width, H / im.height)
    nw, nh = int(math.ceil(im.width * s)), int(math.ceil(im.height * s))
    im = im.resize((nw, nh), Image.LANCZOS)
    l, t = (nw - W) // 2, (nh - H) // 2
    im = im.crop((l, t, l + W, t + H))
    arr = np.asarray(im).astype(np.float32) / 255.0
    if tint is not None:
        arr = arr * np.array(tint, dtype=np.float32)
    arr = arr * dim
    return np.clip(arr, 0, 1).copy()


def place_gun(img, x0, y0, width, glow=(90, 180, 255), glow_s=0.30, glow_r=10,
              gain=1.05, contrast=1.06, tint=(1.0, 1.0, 1.0)):
    """把官方 Riser Gun 抠图（转 -24° 的 cut_riser_rot.png）保守放大贴到画布；返回枪口 master 坐标。"""
    cut = GUN
    w = width
    h = int(round(w * cut.height / cut.width))
    c = cut.resize((w, h), Image.LANCZOS)
    a_arr = np.asarray(c).astype(np.float32) / 255.0
    rgb = np.clip((a_arr[..., :3] - 0.5) * contrast + 0.5, 0, 1) * gain * np.array(tint, dtype=np.float32)
    rgb = np.clip(rgb, 0, 1)
    a = a_arr[..., 3]
    # soft outer glow from alpha
    al = Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(radius=glow_r))
    gl = np.asarray(al).astype(np.float32) / 255.0
    sub = img[y0:y0 + h, x0:x0 + w]
    sub += gl[..., None] * (np.array(glow, dtype=np.float32) / 255.0) * glow_s
    sub[:] = sub * (1 - a[..., None]) + rgb * a[..., None]
    # muzzle = rightmost alpha column centroid
    full = np.asarray(cut)[..., 3]
    xr = np.where(full.max(axis=0) > 40)[0].max()
    yy = np.where(full[:, xr] > 40)[0]
    s = w / cut.width
    return (x0 + xr * s, y0 + float(yy.mean()) * s)


def card_ugm_laser_gun():
    """UGM光线枪·激光：Riser Gun 官方低清道具照抠图 + 青白激光 / 破盾环。"""
    img = fit_still("Space_7.png", (141, 0, 2164, 1138), tint=(0.52, 0.64, 0.94), flip=True, dim=0.74)
    add_stars(img, 70, 3301, color=(0.72, 0.86, 1.0), bright=0.7)
    add_glow_ellipse(img, 760, 300, 620, 300, (40, 110, 220), 0.22)
    add_glow_ellipse(img, 900, 450, 520, 250, (60, 170, 255), 0.20)
    mz = place_gun(img, 60, 296, 1000, glow=(70, 170, 255), glow_s=0.32, glow_r=10, gain=1.08, contrast=1.08, tint=(0.97, 1.0, 1.04))
    # main cyan-white laser beam along the barrel line (muzzle → right edge)
    add_beam(img, mz, (1510, 232), 26, 72, core=(245, 253, 255), glow=(80, 200, 255), strength=0.95, outer=40, mid=13, inner=2.6)
    add_beam(img, mz, (1510, 232), 9, 24, core=(255, 255, 255), glow=(190, 245, 255), strength=0.9, outer=16, mid=6, inner=1.3)
    add_cone(img, mz, (1510, 232), 24, 180, color=(130, 220, 255), strength=0.13, blur=48)
    add_flare(img, mz[0], mz[1], 120, (170, 240, 255), 0.72, 2.0)
    add_cross(img, mz[0], mz[1], 90, 4, (230, 250, 255), 0.42)
    add_ring(img, mz[0], mz[1], 82, 56, (130, 220, 255), 0.30, 5, 5, rotate=-10)
    # shield being stripped at the right: blue hex barrier with a gap + fragments
    c = (1335, 278)
    add_ring(img, c[0], c[1], 96, 96, (120, 220, 255), 0.5, 6, 4)
    add_ring(img, c[0], c[1], 134, 134, (80, 180, 255), 0.26, 4, 5)
    for i in range(6):
        a0 = i * 60 + 12
        a1 = i * 60 + 50
        p1 = (c[0] + 112 * math.cos(math.radians(a0)), c[1] + 112 * math.sin(math.radians(a0)))
        p2 = (c[0] + 112 * math.cos(math.radians(a1)), c[1] + 112 * math.sin(math.radians(a1)))
        add_line(img, p1, p2, (150, 232, 255), 0.42, 5, 2.4)
    add_flare(img, c[0], c[1], 120, (150, 230, 255), 0.55)
    for (x, y, r) in [(1245, 190, 9), (1420, 170, 8), (1468, 300, 7), (1240, 350, 8), (1408, 386, 6)]:
        add_flare(img, x, y, r * 3.2, (170, 238, 255), 0.5, 2.0)
    add_sparks(img, c, 34, 150, (180, 240, 255), 3311, 0.72, 42)
    add_sparks(img, mz, 26, 120, (190, 240, 255), 3312, 0.55, 40)
    add_dots(img, 36, 40, 1460, 40, 760, (170, 230, 255), 3313, 4.5, 0.5)
    return finish(img, "ugm_laser_gun")


def card_ugm_flame_gun():
    """UGM光线枪·火焰：Riser Gun 官方低清道具照抠图 + 橙红火焰喷射 / 余烬 / 绿毒烟 hint。"""
    img = fit_still("Space_7.png", (141, 0, 2164, 1138), tint=(0.52, 0.64, 0.94), flip=True, dim=0.74)
    add_stars(img, 70, 3321, color=(0.72, 0.86, 1.0), bright=0.7)
    add_glow_ellipse(img, 760, 300, 620, 300, (40, 110, 220), 0.20)
    add_glow_ellipse(img, 1060, 400, 560, 300, (255, 120, 40), 0.20)
    mz = place_gun(img, 60, 296, 1000, glow=(255, 150, 70), glow_s=0.26, glow_r=10, gain=1.08, contrast=1.08, tint=(1.04, 1.0, 0.96))
    # flame jet: layered orange/red cone from the muzzle to the right edge
    add_beam(img, mz, (1510, 262), 42, 152, core=(255, 250, 215), glow=(255, 118, 32), strength=0.93, outer=52, mid=17, inner=2.8)
    add_beam(img, mz, (1510, 262), 14, 52, core=(255, 255, 232), glow=(255, 212, 120), strength=0.88, outer=24, mid=8, inner=1.5)
    add_cone(img, mz, (1510, 262), 26, 236, color=(255, 130, 40), strength=0.22, blur=52)
    # turbulent flame tongues / hot blobs along the jet
    rng = np.random.default_rng(3331)
    for i in range(16):
        t = rng.uniform(0.12, 0.92)
        x = mz[0] + (1480 - mz[0]) * t
        y = mz[1] - 14 + (262 - mz[1] + 14) * t + rng.uniform(-34, 34) * (0.4 + t)
        r = rng.uniform(16, 40) * (0.7 + t * 0.8)
        add_flare(img, x, y, r * 2.0, (255, 165, 70) if i % 2 else (255, 120, 45), rng.uniform(0.35, 0.62), 2.0)
    # muzzle flash & fire burst at the far end
    add_flare(img, mz[0], mz[1], 110, (255, 222, 165), 0.68)
    add_cross(img, mz[0], mz[1], 72, 4, (255, 235, 190), 0.32)
    add_flare(img, 1340, 268, 170, (255, 150, 60), 0.50)
    add_flare(img, 1440, 250, 120, (255, 190, 100), 0.40)
    # green toxic fumes at the edge (poison / burning space amoeba hint)
    for (x, y, rx, ry, st) in [(1210, 330, 110, 46, 0.15), (1310, 374, 96, 40, 0.14), (1410, 336, 104, 44, 0.14), (1460, 390, 80, 36, 0.12)]:
        add_glow_ellipse(img, x, y, rx, ry, (110, 230, 140), st)
    add_sparks(img, (1300, 272), 48, 230, (255, 180, 80), 3322, 0.8, 50)
    add_sparks(img, (1450, 226), 26, 160, (255, 205, 125), 3323, 0.7, 40)
    add_sparks(img, mz, 24, 110, (255, 220, 160), 3324, 0.55, 40)
    # rising embers
    rng2 = np.random.default_rng(3332)
    for i in range(22):
        x = rng2.uniform(980, 1470); y = rng2.uniform(120, 430); r = rng2.uniform(4, 10)
        add_flare(img, x, y, r * 2.4, (255, 190, 100), rng2.uniform(0.3, 0.6), 2.0)
    add_dots(img, 36, 40, 1460, 40, 760, (255, 200, 130), 3325, 4.5, 0.5)
    return finish(img, "ugm_flame_gun")


if __name__ == "__main__":
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    CARDS_DIR.mkdir(parents=True, exist_ok=True)
    card_ugm_laser_gun()
    card_ugm_flame_gun()
