"""C 组第二波（MAT + TAC + ZAT，13 张）机体特有卡卡图：官方本体 + 程序合成光效。

最高原则：机体/载具/武器造型只能来自可确认的官方图像，禁止重绘/补全结构。
  - 透明官方渲染/道具抠图：MAT Arrow 1、MAT Arrow 2、Space Arrow、MAT Gyro、TAC Arrow、TAC Space、
    TAC Falcon（俯视道具图）、Condor 1、Sky Whale —— 直接使用透明像素，只做等比缩放、整体色调统一。
  - TDF Fighter（F-4 Phantom II）：从官方剧照 F-4.png 抠出 4 架编队飞机（阈值 + 连通域 + 补洞）。
  - Super Swallow、Andromeda：只有官方剧照/官方道具仍图，直接以官方剧照为画面基底（裁 16:9 + 调色）加光效，
    不重绘、不抠造。
  - 背景：本批自建程序合成纯背景（tools/cardart-mat-tac-zat-procbg.py，无机体/人物/文字）。
  - 全部光束 / 火焰 / 弹幕 / 吊索 / 钩锁 / 护盾 / 波纹为程序合成演出。

用法：python tools/cardart-mat-tac-zat.py [compose|cutouts] [--only id]
中间稿在 assets/raw/cardart-mat-tac-zat/；最终 375×200 / 40 色 RGB PNG 写 assets/art/cards/。
"""
import importlib.util
import math
import os
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(r"D:\ultraroglike")
REF_DIR = ROOT / "assets/ref/cardart-mat-tac-zat"
RAW_DIR = ROOT / "assets/raw/cardart-mat-tac-zat"
CARDS_DIR = ROOT / "assets/art/cards"

# reuse the C1 drawing/compositing helpers (same 1500×800 canvas & finishing spec)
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
add_mask = xio.add_mask
add_sparks = xio.add_sparks
add_dots = xio.add_dots
add_shard = xio.add_shard
add_cable = xio.add_cable
add_stars = xio.add_stars
new_overlay = xio.new_overlay
composite_overlay = xio.composite_overlay
quad_mask = xio.quad_mask
paste_craft = xio.paste_craft
make_xf = xio.make_xf
map_pt = xio.map_pt
finish = xio.finish

CARD_IDS = ["napalm", "water_jet", "warhead", "laser_rocket", "red_flash", "special_laser",
            "supersonic", "rocket_barrage", "photon_beam", "aerial_flip", "heat_ray",
            "box_missile", "grapple"]
BATCH = "mat-tac-zat"


# ============================================================ reference loading
def load_rgba(name):
    im = Image.open(REF_DIR / name).convert("RGBA")
    a = np.asarray(im)[..., 3]
    ys, xs = np.nonzero(a > 10)
    return im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))


def fit_still(name, crop, tint=None):
    """Official still used as the base plate (16:9 crop, cover-fit to 1500×800)."""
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


def extract_f4():
    """Cut the four TDF F-4 Phantom II jets out of the official still F-4.png (sky key + hole fill)."""
    im = Image.open(REF_DIR / "F-4.png").convert("RGB")
    a = np.asarray(im).astype(np.float32) / 255.0
    R, G, B = a[..., 0], a[..., 1], a[..., 2]
    mx, mn = a.max(axis=2), a.min(axis=2)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    mask = (sat < 0.39) | ((R > B + 0.04) & (R > 0.22)) | (mx < 0.52)
    m = np.asarray(Image.fromarray((mask * 255).astype(np.uint8), "L").filter(ImageFilter.MinFilter(3))
                   .filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(3))) > 128

    def fill_holes(m):
        h, w = m.shape
        inv = ~m
        seen = np.zeros((h, w), bool)
        q = deque()
        for x in range(w):
            for y in (0, h - 1):
                if inv[y, x] and not seen[y, x]:
                    seen[y, x] = True
                    q.append((y, x))
        for y in range(h):
            for x in (0, w - 1):
                if inv[y, x] and not seen[y, x]:
                    seen[y, x] = True
                    q.append((y, x))
        while q:
            cy, cx = q.popleft()
            for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                if 0 <= ny < h and 0 <= nx < w and inv[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True
                    q.append((ny, nx))
        return m | (inv & ~seen)

    # keep the four big plane components
    h, w = m.shape
    lab = np.zeros((h, w), np.int32)
    cur = 0
    sizes = {}
    for y in range(h):
        for x in np.nonzero(m[y])[0]:
            if lab[y, x]:
                continue
            cur += 1
            q = deque([(y, int(x))])
            lab[y, x] = cur
            cnt = 0
            while q:
                cy, cx = q.popleft()
                cnt += 1
                for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                    if 0 <= ny < h and 0 <= nx < w and m[ny, nx] and not lab[ny, nx]:
                        lab[ny, nx] = cur
                        q.append((ny, nx))
            sizes[cur] = cnt
    keep = [k for k, v in sizes.items() if v > 12000]
    m = np.isin(lab, keep)
    m = fill_holes(m)
    mb = Image.fromarray((m * 255).astype(np.uint8), "L").filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
    alpha = np.asarray(mb.filter(ImageFilter.GaussianBlur(0.7))).astype(np.float32) / 255.0
    rgba = np.dstack([np.asarray(im), (np.clip(alpha, 0, 1) * 255 + 0.5).astype(np.uint8)])
    out = Image.fromarray(rgba, "RGBA")
    ys, xs = np.nonzero(alpha > 0.1)
    out = out.crop((max(0, xs.min() - 20), max(0, ys.min() - 20), min(w, xs.max() + 20), min(h, ys.max() + 20)))
    return out


def build_cutouts():
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    cuts = {}
    for key, fn in [("mat_arrow1", "MAT-ARROW1.png"), ("mat_arrow2", "MAT-ARROW-2.png"),
                    ("space_arrow", "SPACE-ARROW.png"), ("mat_gyro", "MAT_Gyro_Full.png"),
                    ("tac_arrow", "TAC_Arrow.png"), ("tac_space", "TAC_Space.png"),
                    ("tac_falcon", "TAC_Falcon.png"), ("condor1", "Condor_1.png"),
                    ("sky_whale", "Sky_Whale_HD_0001.png")]:
        cuts[key] = load_rgba(fn)
        cuts[key].save(RAW_DIR / f"cut_{key}.png")
        print("cut", key, cuts[key].size)
    cuts["f4"] = extract_f4()
    cuts["f4"].save(RAW_DIR / "cut_f4.png")
    print("cut f4", cuts["f4"].size)
    return cuts


# ============================================================ extra drawing helpers
def add_fire_trail(img, p0, p1, w0=14, w1=46, strength=0.9, outer=30, mid=10, inner=2.4):
    add_beam(img, p0, p1, w0, w1, core=(255, 246, 214), glow=(255, 112, 28), strength=strength,
             outer=outer, mid=mid, inner=inner)


def add_burst(img, c, size=110, color=(255, 170, 80), strength=0.55, seed=1, spark_n=20, spark_col=(255, 190, 100)):
    add_flare(img, c[0], c[1], size, color, strength, 2.0)
    add_flare(img, c[0], c[1], size * 0.42, (255, 248, 230), min(1.0, strength * 1.15), 2.0)
    add_cross(img, c[0], c[1], size * 0.62, 3, (255, 242, 215), min(0.6, strength * 0.6))
    add_ring(img, c[0], c[1], size * 0.62, size * 0.44, color, strength * 0.75, 4, 3)
    add_sparks(img, c, spark_n, size * 0.9, spark_col, seed, 0.7, 40)


def add_box_missile(img, overlay, p0, p1, size=30, strength=0.85, glow=(255, 130, 40)):
    """Simplified glowing box-shaped missile with a warm trail (abstract presentation of Sky Whale's box missile)."""
    p0 = np.array(p0, dtype=np.float32)
    p1 = np.array(p1, dtype=np.float32)
    u = p1 - p0
    L = float(np.hypot(u[0], u[1])) or 1.0
    u /= L
    p = np.array([-u[1], u[0]], dtype=np.float32)
    base = p1 - u * size * 1.6
    tail = np.maximum(0.0, base - u * size * 3.6)
    add_beam(img, (float(tail[0]), float(tail[1])), (float(base[0]), float(base[1])), size * 0.9, size * 0.35,
             core=(255, 244, 210), glow=glow, strength=strength, outer=26, mid=8, inner=2.2)
    add_flare(img, float(base[0]), float(base[1]), size * 1.5, (255, 180, 90), strength * 0.7, 2.2)
    d = ImageDraw.Draw(overlay, "RGBA")
    hw = size * 0.5
    hh = size * 0.42
    c = p1
    corners = [c - u * size * 0.9 + p * hw, c + u * size * 0.7 + p * hw, c + u * size * 0.7 - p * hw, c - u * size * 0.9 - p * hw]
    d.polygon([(float(x), float(y)) for x, y in corners], fill=(255, 214, 150, 255))
    # top highlight face
    hi = [c - u * size * 0.8 + p * hw * 0.55, c + u * size * 0.25 + p * hw * 0.55, c + u * size * 0.25 - p * hw * 0.1, c - u * size * 0.8 - p * hw * 0.1]
    d.polygon([(float(x), float(y)) for x, y in hi], fill=(255, 246, 220, 255))
    # dark rim
    d.line([(float(x), float(y)) for x, y in corners] + [(float(corners[0][0]), float(corners[0][1]))], fill=(120, 60, 30, 255), width=2)
    add_flare(img, float(p1[0]), float(p1[1]), size * 0.9, (255, 236, 200), strength * 0.65, 2.2)


def add_hook(img, p0, p1, color=(230, 235, 245), strength=0.9, prong=34):
    """Grapple cable with a simple three-prong hook at the end (simplified presentation)."""
    add_cable(img, p0, p1, 12, color=color, strength=strength, width=7)
    p0 = np.array(p0, dtype=np.float32)
    p1 = np.array(p1, dtype=np.float32)
    u = p1 - p0
    u /= (np.hypot(u[0], u[1]) or 1.0)
    a = math.atan2(u[1], u[0])
    for da in (-0.62, 0.0, 0.62):
        b = a + da
        q = (p1[0] + prong * math.cos(b), p1[1] + prong * math.sin(b))
        add_line(img, (float(p1[0]), float(p1[1])), q, color, strength, 6, 2.0)
    add_flare(img, float(p1[0]), float(p1[1]), 34, (255, 235, 190), 0.6, 2.0)


def add_shield(img, cx, cy, rx, ry, color=(90, 200, 255), strength=0.5, rotate=0.0):
    add_ring(img, cx, cy, rx, ry, color, strength, 6, 4, rotate=rotate)
    add_ring(img, cx, cy, rx * 0.82, ry * 0.82, color, strength * 0.45, 3, 3, rotate=rotate)


# ============================================================ card recipes
def card_napalm(cuts):
    """凝固汽油弹：杰罗号（MAT Gyro）低空投放凝固汽油弹 + 炙蚀毒烟。"""
    img = xio.load_bg("night_fire", tint=(1.0, 0.97, 0.98))
    add_glow_ellipse(img, 760, 660, 520, 220, (255, 130, 40), 0.22)
    cut = cuts["mat_gyro"]
    xf = make_xf(cut, 505, 55, 2.30)
    belly = map_pt(xf, 180, 208)
    # napalm canisters / fire streams falling from the belly
    drops = [((belly[0] - 60, belly[1] + 40), (720, 665)), ((belly[0] + 30, belly[1] + 70), (880, 705)),
             ((belly[0] + 120, belly[1] + 100), (1030, 720)), ((belly[0] + 210, belly[1] + 120), (1180, 700))]
    for i, (p0, p1) in enumerate(drops):
        add_fire_trail(img, p0, p1, 12, 48 + i * 6, strength=0.92, outer=34, mid=11, inner=2.4)
    # ground fire pools
    for i, (gx, gy, rad) in enumerate([(700, 705, 190), (880, 735, 210), (1060, 730, 190), (1210, 700, 160)]):
        add_flare(img, gx, gy, rad, (255, 120, 36), 0.62, 2.0)
        add_flare(img, gx, gy, rad * 0.45, (255, 238, 190), 0.72, 2.0)
        add_ring(img, gx, gy + 10, rad * 0.7, rad * 0.26, (255, 170, 80), 0.42, 5, 4)
    paste_craft(img, cut, xf, rim=(255, 170, 80), rim_strength=0.30, gain=0.97, contrast=1.10,
                grade_tint=(1.01, 0.99, 0.97), sat=1.18)
    # toxic smoke (green-yellow hint for 炙蚀) and embers on top
    add_glow_ellipse(img, 860, 590, 300, 120, (120, 180, 60), 0.16)
    add_glow_ellipse(img, 1090, 620, 240, 110, (150, 190, 70), 0.14)
    for i, (gx, gy) in enumerate([(700, 700), (890, 725), (1080, 720), (1220, 700)]):
        add_sparks(img, (gx, gy - 30), 20, 120, (255, 190, 90), 201 + i, 0.78, 46)
        add_sparks(img, (gx, gy - 50), 8, 100, (210, 235, 120), 211 + i, 0.42, 34)
    add_flare(img, belly[0], belly[1], 60, (255, 210, 140), 0.5)
    add_dots(img, 40, 560, 1400, 380, 780, (255, 190, 110), 221, 4.5, 0.55)
    return finish(img, "napalm")


def card_water_jet(cuts):
    """水流推进机动：爱罗一号（MAT Arrow 1）掠海 + 高压水流推进 / 护盾水幕。"""
    img = xio.load_bg("sea_dusk", tint=(0.94, 0.98, 1.08), flip=True)
    add_glow_ellipse(img, 460, 640, 520, 260, (40, 160, 220), 0.24)
    cut = cuts["mat_arrow1"]
    xf = make_xf(cut, 270, 60, 1.28)
    nose = map_pt(xf, 36, 470)
    belly = map_pt(xf, 330, 330)
    # high-pressure water jets pushed backward/downward from the hull (water-jet propulsion)
    for i, (p0, p1) in enumerate([(belly, (350, 785)), (nose, (130, 725)), ((nose[0] + 110, nose[1] - 20), (260, 790))]):
        add_beam(img, p0, p1, 26, 78, core=(225, 250, 255), glow=(70, 175, 255), strength=0.72, outer=42, mid=14, inner=2.4)
        add_flare(img, p1[0], p1[1], 120, (150, 225, 255), 0.5)
    # wake / spray bursts on the sea surface
    for i, (sx, sy, rad) in enumerate([(300, 745, 170), (430, 770, 200), (200, 760, 140)]):
        add_glow_ellipse(img, sx, sy, rad, rad * 0.36, (150, 225, 255), 0.34)
        add_sparks(img, (sx, sy), 22, rad * 0.9, (190, 240, 255), 301 + i, 0.62, 40)
    # speed lines trailing behind (right side)
    rng = np.random.default_rng(311)
    for i in range(8):
        y = 300 + i * 44 + rng.uniform(-10, 10)
        add_beam(img, (1180 + rng.uniform(0, 90), y), (1490, y + 8), 2, 8, core=(200, 240, 255), glow=(60, 150, 230), strength=0.28, outer=12, mid=4, inner=1)
    paste_craft(img, cut, xf, rim=(110, 215, 255), rim_strength=0.34, gain=0.95, contrast=1.09,
                grade_tint=(0.99, 1.0, 1.04), sat=1.2)
    # water shield ring around the craft (12 block / water barrier)
    add_ring(img, 720, 400, 480, 230, (110, 220, 255), 0.36, 7, 5, rotate=-16)
    add_ring(img, 720, 400, 550, 280, (60, 170, 245), 0.22, 5, 7, rotate=-16)
    add_flare(img, nose[0], nose[1], 70, (200, 245, 255), 0.55, 2.0)
    add_cross(img, nose[0], nose[1], 60, 3, (225, 248, 255), 0.28)
    add_sparks(img, (520, 700), 34, 180, (200, 245, 255), 321, 0.55, 40)
    add_dots(img, 36, 120, 900, 520, 780, (180, 235, 255), 322, 4.5, 0.5)
    return finish(img, "water_jet")


def card_warhead(cuts):
    """加装弹头：宇宙爱罗号（Space Arrow）在轨装填三种弹头（燃烧/冷冻/电击）。"""
    img = xio.load_bg("space", tint=(0.94, 0.96, 1.08))
    add_glow_ellipse(img, 240, 470, 430, 360, (70, 90, 190), 0.26)
    cut = cuts["space_arrow"]
    xf = make_xf(cut, 520, 88, 1.45)
    nose = map_pt(xf, 52, 424)
    # three warhead energy cores: burn (orange), freeze (cyan), electric (violet)
    cores = [(196, 292, (255, 150, 60), "burn"), (128, 458, (90, 220, 255), "freeze"), (206, 628, (170, 130, 255), "electric")]
    for i, (cx, cy, col, kind) in enumerate(cores):
        add_glow_ellipse(img, cx, cy, 150, 150, col, 0.38)
        add_flare(img, cx, cy, 96, col, 0.62, 2.0)
        add_flare(img, cx, cy, 30, (255, 255, 255), 0.85, 2.0)
        add_ring(img, cx, cy, 66, 66, col, 0.62, 5, 3)
        add_ring(img, cx, cy, 92, 92, col, 0.34, 3, 4)
        if kind == "electric":
            for k in range(3):
                add_arc(img, (cx + 18, cy - 10), (560 + k * 40, 420 + k * 70), col, 400 + i * 4 + k, width=3, strength=0.62, jag=22, segments=12)
        else:
            add_beam(img, (cx, cy), (700, 430), 6, 20, core=(255, 255, 255), glow=col, strength=0.42, outer=22, mid=7, inner=1.6)
    # loading ring around the craft
    add_ring(img, 980, 420, 430, 300, (130, 190, 255), 0.26, 6, 6, rotate=-14)
    add_ring(img, 980, 420, 500, 360, (90, 140, 230), 0.16, 4, 8, rotate=-14)
    paste_craft(img, cut, xf, rim=(140, 190, 255), rim_strength=0.44, gain=1.06, contrast=1.06,
                grade_tint=(0.99, 1.0, 1.04), sat=1.22)
    add_flare(img, nose[0], nose[1], 74, (170, 215, 255), 0.5, 2.0)
    add_cross(img, nose[0], nose[1], 56, 3, (220, 240, 255), 0.26)
    add_sparks(img, (700, 430), 34, 190, (170, 220, 255), 411, 0.5, 40)
    add_dots(img, 36, 60, 1100, 120, 740, (170, 210, 255), 412, 4.5, 0.5)
    return finish(img, "warhead")


def card_laser_rocket(cuts):
    """激光炮火箭：爱罗二号（MAT Arrow 2）激光炮 + 火箭齐射（光线 12 + 火力 8）。"""
    img = xio.load_bg("night_clouds", tint=(0.95, 0.98, 1.06))
    add_glow_ellipse(img, 260, 540, 420, 300, (50, 110, 200), 0.24)
    add_glow_ellipse(img, 300, 700, 420, 200, (255, 140, 60), 0.22)
    cut = cuts["mat_arrow2"]
    xf = make_xf(cut, 430, 110, 1.05)
    nose = map_pt(xf, 28, 512)
    wing = map_pt(xf, 300, 440)
    # twin blue-white laser lances from the forward hull
    add_beam(img, nose, (24, 500), 16, 76, core=(240, 252, 255), glow=(70, 160, 255), strength=0.94, outer=40, mid=13, inner=2.5)
    add_beam(img, (nose[0] + 14, nose[1] - 30), (24, 620), 12, 64, core=(240, 252, 255), glow=(90, 180, 255), strength=0.88, outer=36, mid=12, inner=2.2)
    add_flare(img, 26, 510, 130, (140, 210, 255), 0.32)
    # orange rocket salvo (firepower part) from under the wing, arcing down-left
    rockets = [((wing[0] - 20, wing[1] + 10), (160, 690)), ((wing[0] + 30, wing[1] + 40), (230, 752)), ((wing[0] + 100, wing[1] + 70), (350, 772))]
    for i, (p0, p1) in enumerate(rockets):
        add_fire_trail(img, p0, p1, 12, 34, strength=0.9, outer=28, mid=9, inner=2.2)
        add_flare(img, p1[0], p1[1], 96, (255, 170, 80), 0.55)
    paste_craft(img, cut, xf, rim=(120, 190, 255), rim_strength=0.32, gain=0.96, contrast=1.10,
                grade_tint=(0.99, 1.0, 1.04), sat=1.2)
    add_flare(img, nose[0], nose[1], 84, (180, 235, 255), 0.7, 2.0)
    add_cross(img, nose[0], nose[1], 68, 3, (225, 248, 255), 0.36)
    for i, (p0, p1) in enumerate(rockets):
        add_sparks(img, p1, 20, 96, (255, 185, 95), 501 + i, 0.7, 40)
    add_sparks(img, wing, 24, 130, (255, 190, 100), 511, 0.56, 40)
    add_dots(img, 30, 40, 650, 380, 780, (255, 200, 130), 512, 4.5, 0.5)
    return finish(img, "laser_rocket")


def card_red_flash(cuts):
    """红色闪光炮：防卫军战机（TDF F-4 Phantom II 编队）齐射红色闪光炮。"""
    img = xio.load_bg("dusk_sky", tint=(0.98, 0.96, 1.04))
    add_glow_ellipse(img, 1120, 740, 520, 220, (255, 110, 60), 0.22)
    cut = cuts["f4"]
    xf = make_xf(cut, 300, 150, 0.90)
    # red flashes from the noses of the formation (drawn under the planes)
    w, h = cut.size
    # original noses (in the cropped cutout coordinate system) are found from the plane layout of F-4.png
    # cutout bbox starts near (225, 350) of the 1614×1200 still; noses approx:
    noses = [(28, 160), (822, 84), (222, 352), (966, 312)]
    targets = [(10, 430), (30, 250), (30, 610), (60, 520)]
    for i, ((nx, ny), tg) in enumerate(zip(noses, targets)):
        p = map_pt(xf, nx, ny)
        add_beam(img, p, tg, 10, 54, core=(255, 244, 230), glow=(255, 48, 48), strength=0.8, outer=32, mid=10, inner=2.2)
        add_flare(img, tg[0] + 10, tg[1], 100, (255, 90, 80), 0.32)
    paste_craft(img, cut, xf, rim=(255, 110, 90), rim_strength=0.34, gain=1.06, contrast=1.12,
                grade_tint=(1.02, 0.99, 0.99), sat=1.24)
    for i, ((nx, ny), tg) in enumerate(zip(noses, targets)):
        p = map_pt(xf, nx, ny)
        add_flare(img, p[0], p[1], 46, (255, 205, 180), 0.62, 2.0)
        add_cross(img, p[0], p[1], 38, 3, (255, 235, 220), 0.28)
        add_sparks(img, tg, 14, 80, (255, 120, 95), 601 + i, 0.55, 36)
    add_dots(img, 26, 20, 700, 220, 720, (255, 160, 130), 611, 4.5, 0.5)
    return finish(img, "red_flash")


def card_special_laser(cuts):
    """特殊激光：TAC 爱罗号（TAC Arrow）双炮发射穿透性特殊激光。"""
    img = xio.load_bg("high_sky", tint=(0.95, 0.97, 1.08))
    add_glow_ellipse(img, 260, 420, 420, 340, (50, 120, 220), 0.24)
    cut = cuts["tac_arrow"]
    xf = make_xf(cut, 330, 70, 0.90)
    nose = map_pt(xf, 22, 690)
    pod1 = map_pt(xf, 280, 175)
    pod2 = map_pt(xf, 1005, 560)
    # cyan-white special laser from the nose and one boom cannon
    add_beam(img, nose, (10, 505), 22, 96, core=(240, 252, 255), glow=(70, 200, 255), strength=0.98, outer=46, mid=14, inner=2.6)
    add_beam(img, pod1, (10, 105), 16, 74, core=(240, 252, 255), glow=(70, 200, 255), strength=0.9, outer=40, mid=12, inner=2.2)
    add_beam(img, nose, (10, 505), 8, 34, core=(255, 255, 255), glow=(170, 240, 255), strength=0.9, outer=16, mid=6, inner=1.2)
    add_flare(img, 16, 505, 140, (130, 230, 255), 0.5)
    add_flare(img, 16, 105, 120, (130, 230, 255), 0.45)
    # pink-red TAC accent arcs near the craft
    add_arc(img, (pod1[0] - 40, pod1[1] - 50), (pod1[0] + 30, pod1[1] + 40), (255, 130, 150), 701, width=3, strength=0.45, jag=16, segments=10)
    paste_craft(img, cut, xf, rim=(110, 215, 255), rim_strength=0.44, gain=1.06, contrast=1.06,
                grade_tint=(0.99, 1.0, 1.04), sat=1.24)
    add_flare(img, nose[0], nose[1], 86, (180, 240, 255), 0.72, 2.0)
    add_cross(img, nose[0], nose[1], 70, 3, (225, 250, 255), 0.36)
    add_flare(img, pod1[0], pod1[1], 66, (180, 240, 255), 0.6, 2.0)
    add_sparks(img, nose, 24, 130, (170, 235, 255), 711, 0.55, 40)
    add_sparks(img, (80, 505), 26, 130, (170, 235, 255), 712, 0.58, 44)
    add_dots(img, 30, 40, 620, 120, 760, (170, 230, 255), 713, 4.5, 0.5)
    return finish(img, "special_laser")


def card_supersonic(cuts):
    """超音速飞行：宇宙号（TAC Space）突破音障 + 速度线 / 激波环。"""
    img = xio.load_bg("space", tint=(0.93, 0.96, 1.08), flip=True)
    add_glow_ellipse(img, 1180, 680, 480, 280, (40, 120, 220), 0.28)
    cut = cuts["tac_space"]
    xf = make_xf(cut, -160, -10, 1.02)
    nose = map_pt(xf, 1288, 690)
    tail = map_pt(xf, 140, 250)
    # speed streaks behind (left side) + shock diamond rings ahead of the nose
    rng = np.random.default_rng(801)
    for i in range(12):
        y = 90 + i * 55 + rng.uniform(-14, 14)
        add_beam(img, (30, y), (470 + rng.uniform(-60, 60), y - rng.uniform(2, 10)), 2, 12, core=(190, 235, 255), glow=(60, 150, 240), strength=0.32, outer=14, mid=5, inner=1)
    for i, (rx, ry, st, wd) in enumerate([(46, 60, 0.7, 5), (86, 100, 0.5, 4), (140, 150, 0.34, 4), (210, 210, 0.22, 3)]):
        add_ring(img, nose[0] + 30 + i * 18, nose[1] - 20 - i * 12, rx, ry, (150, 232, 255), st, wd, 3, rotate=30)
    add_cone(img, (nose[0] - 150, nose[1] - 95), (nose[0] + 150, nose[1] + 60), 70, 250, color=(140, 225, 255), strength=0.20, blur=46)
    # orange heat glow around the engines (TAC Space has orange-red hull)
    add_glow_ellipse(img, tail[0] + 120, tail[1] + 30, 260, 170, (255, 140, 70), 0.18)
    paste_craft(img, cut, xf, rim=(110, 210, 255), rim_strength=0.34, gain=1.0, contrast=1.10,
                grade_tint=(0.99, 1.0, 1.04), sat=1.22)
    add_flare(img, nose[0], nose[1], 100, (200, 242, 255), 0.7, 2.0)
    add_cross(img, nose[0], nose[1], 80, 3, (230, 250, 255), 0.36)
    add_arc(img, (nose[0] + 20, nose[1] - 140), (nose[0] + 130, nose[1] - 20), (160, 235, 255), 811, width=3, strength=0.55, jag=18, segments=12)
    add_arc(img, (nose[0] - 60, nose[1] - 40), (nose[0] + 40, nose[1] + 60), (160, 235, 255), 812, width=3, strength=0.5, jag=16, segments=12)
    add_sparks(img, nose, 26, 150, (180, 240, 255), 813, 0.58, 46)
    add_dots(img, 34, 60, 1300, 60, 760, (170, 225, 255), 814, 4.5, 0.5)
    return finish(img, "supersonic")


def card_rocket_barrage(cuts, rot=-90.0):
    """联排火箭弹：鹰号（TAC Falcon）俯视轰炸，四波联排火箭弹。"""
    img = xio.load_bg("night_battle", tint=(0.95, 0.97, 1.06))
    add_glow_ellipse(img, 240, 680, 480, 220, (255, 140, 50), 0.24)
    cut = cuts["tac_falcon"]
    xf = make_xf(cut, 470, -20, 0.68, rot=rot)
    # launch points in original (unrotated) cut coords: wings and bomb bay
    launches = [(200, 360), (600, 360), (220, 470), (580, 470), (400, 450)]
    # four waves of rockets fanning down-left to the ground
    waves = [
        [(220, 620), (300, 690), (390, 740)],
        [(120, 560), (200, 660), (280, 750)],
        [(330, 610), (430, 700), (520, 760)],
        [(60, 660), (150, 730), (240, 780)],
    ]
    rocket_paths = []
    for w_i, targets in enumerate(waves):
        src = launches[w_i % len(launches)]
        p0 = map_pt(xf, src[0], src[1])
        for t_i, tgt in enumerate(targets):
            rocket_paths.append((p0, tgt, w_i, t_i))
            add_beam(img, (p0[0] + 20 + t_i * 8, p0[1] - 10), tgt, 7, 20, core=(255, 246, 214), glow=(255, 120, 30), strength=0.8, outer=24, mid=8, inner=2.0)
    # ground impacts (waves share some impact points)
    for w_i, targets in enumerate(waves):
        for t_i, tgt in enumerate(targets):
            add_flare(img, tgt[0], tgt[1], 68 + w_i * 8, (255, 170, 80), 0.52)
            add_flare(img, tgt[0], tgt[1], 26, (255, 244, 220), 0.72, 2.0)
            add_ring(img, tgt[0], tgt[1], 36, 22, (255, 200, 130), 0.38, 4, 3)
    paste_craft(img, cut, xf, rim=(255, 190, 120), rim_strength=0.42, gain=1.10, contrast=1.10,
                grade_tint=(1.0, 1.0, 1.03), sat=1.22)
    # rocket heads / launch glints
    for i, (p0, tgt, w_i, t_i) in enumerate(rocket_paths):
        if t_i == 0:
            add_flare(img, p0[0], p0[1], 40, (255, 200, 140), 0.5, 2.0)
        add_sparks(img, tgt, 12, 56, (255, 190, 100), 900 + i, 0.62, 30)
    add_sparks(img, (300, 700), 24, 160, (255, 190, 110), 931, 0.55, 42)
    add_dots(img, 34, 40, 900, 420, 790, (255, 200, 130), 932, 4.5, 0.5)
    return finish(img, "rocket_barrage")


def card_photon_beam(cuts):
    """光子能量束：安德罗米达（Andromeda，官方 OP 剧照基底）+ 光子能量束 / 能量环。"""
    img = fit_still("Andromeda.png", (0, 16, 1608, 920), tint=(0.94, 0.98, 1.08))
    # cool the hangar toward deep blue and add star-like motes
    add_stars(img, 60, 1001, color=(0.70, 0.85, 1.0), bright=0.7)
    add_glow_ellipse(img, 760, 430, 520, 420, (40, 120, 230), 0.30)
    add_glow_ellipse(img, 850, 700, 380, 300, (255, 90, 40), 0.16)
    # photon energy rings around the red core / hull
    for i, (rx, ry, st, wd) in enumerate([(150, 60, 0.62, 6), (230, 96, 0.46, 5), (330, 140, 0.30, 4), (450, 190, 0.18, 3)]):
        add_ring(img, 900, 700, rx, ry, (120, 225, 255), st, wd, 4, rotate=-12)
    # photon energy beam from the rocket's upper hull up-right across the card (keep the nose visible)
    p0 = (762, 255)
    add_beam(img, p0, (1500, -30), 44, 130, core=(245, 253, 255), glow=(70, 190, 255), strength=0.92, outer=46, mid=13, inner=2.6)
    add_beam(img, p0, (1500, -30), 14, 40, core=(255, 255, 255), glow=(170, 240, 255), strength=0.9, outer=20, mid=7, inner=1.4)
    add_flare(img, p0[0], p0[1], 105, (160, 235, 255), 0.55, 2.0)
    add_cross(img, p0[0], p0[1], 96, 4, (225, 250, 255), 0.32)
    for i in range(4):
        add_arc(img, (p0[0] + 50, p0[1] - 30), (p0[0] + 230 + i * 40, p0[1] - 40 - i * 10), (150, 232, 255), 1002 + i, width=4, strength=0.5, jag=22, segments=14)
    # photon core at the red emblem area: rays + rings
    add_flare(img, 900, 720, 190, (140, 225, 255), 0.42)
    add_ring(img, 900, 720, 120, 50, (200, 245, 255), 0.55, 5, 3)
    for i in range(7):
        ang = -math.pi * (0.15 + i * 0.12)
        add_beam(img, (900, 720), (900 + 420 * math.cos(ang), 720 + 300 * math.sin(ang)), 8, 2, core=(210, 248, 255), glow=(70, 190, 255), strength=0.32, outer=20, mid=6, inner=1.2)
    add_sparks(img, p0, 40, 190, (180, 240, 255), 1011, 0.55, 52)
    add_glow_ellipse(img, 500, 760, 360, 160, (90, 200, 255), 0.18)
    add_dots(img, 36, 60, 1460, 60, 760, (170, 230, 255), 1012, 4.5, 0.52)
    return finish(img, "photon_beam")


def card_aerial_flip(cuts):
    """空中翻筋斗：超级燕子号（Super Swallow，官方剧照基底）+ 翻滚弧光 / 残影 / 闪避护盾。"""
    img = fit_still("Super_Swallow.png", (0, 96, 1610, 1004), tint=(0.92, 0.98, 1.08))
    add_glow_ellipse(img, 760, 420, 520, 330, (40, 120, 220), 0.26)
    # smooth loop swoosh (the aerial flip loop) — clean ellipses, no jagged arcs
    add_ring(img, 800, 430, 560, 310, (150, 235, 255), 0.50, 9, 6, rotate=-17)
    add_ring(img, 800, 430, 630, 370, (100, 210, 255), 0.28, 6, 8, rotate=-17)
    add_ring(img, 800, 430, 470, 250, (200, 245, 255), 0.26, 4, 5, rotate=-17)
    # a short trail of sparks along the loop
    for i, t in enumerate(np.linspace(0.55, 1.05, 9)):
        ang = 2 * math.pi * t
        x = 800 + 560 * math.cos(ang) * math.cos(math.radians(-17)) - 310 * math.sin(ang) * math.sin(math.radians(-17))
        y = 430 + 560 * math.cos(ang) * math.sin(math.radians(-17)) + 310 * math.sin(ang) * math.cos(math.radians(-17))
        add_flare(img, x, y, 22, (200, 245, 255), 0.55, 2.0)
    # dodge shield hexagon (partial) around the craft
    cx, cy, rr = 800, 430, 470
    hexpts = [(cx + rr * math.cos(math.radians(-17)), cy + rr * math.sin(math.radians(-17)))]
    for a in range(6):
        ang = 2 * math.pi * a / 6 - 0.25
        ex = cx + rr * math.cos(ang) * math.cos(math.radians(-17)) - rr * 0.58 * math.sin(ang) * math.sin(math.radians(-17))
        ey = cy + rr * math.cos(ang) * math.sin(math.radians(-17)) + rr * 0.58 * math.sin(ang) * math.cos(math.radians(-17))
        hexpts.append((ex, ey))
    for i in range(len(hexpts) - 1):
        add_line(img, hexpts[i], hexpts[i + 1], (130, 225, 255), 0.42, 4, 2.4)
    # speed streaks (right side only, short & subtle)
    rng = np.random.default_rng(1111)
    for i in range(7):
        y = 90 + i * 62 + rng.uniform(-12, 12)
        add_beam(img, (1200, y), (1490, y - rng.uniform(18, 50)), 2, 9, core=(190, 235, 255), glow=(70, 160, 240), strength=0.3, outer=14, mid=5, inner=1)
    add_sparks(img, (420, 620), 30, 170, (180, 235, 255), 1112, 0.5, 40)
    add_dots(img, 36, 60, 1440, 60, 760, (170, 230, 255), 1113, 4.5, 0.5)
    return finish(img, "aerial_flip")


def card_heat_ray(cuts):
    """热能光束发射器：神鹰号（Condor 1）+ 橙红热能光束 / 火焰 / 炙蚀烟雾。"""
    img = xio.load_bg("night_clouds", tint=(1.0, 0.94, 0.94), flip=True)
    add_glow_ellipse(img, 1100, 560, 520, 300, (255, 110, 40), 0.30)
    cut = cuts["condor1"]
    xf = make_xf(cut, 20, -70, 0.80)
    nose = map_pt(xf, 1130, 720)
    # heat ray from the nose toward the right edge
    add_beam(img, nose, (1520, 640), 30, 130, core=(255, 250, 230), glow=(255, 90, 30), strength=0.96, outer=50, mid=15, inner=2.8)
    add_beam(img, nose, (1520, 640), 10, 44, core=(255, 255, 245), glow=(255, 190, 90), strength=0.9, outer=20, mid=7, inner=1.4)
    add_beam(img, (nose[0] + 20, nose[1] - 40), (1440, 500), 14, 56, core=(255, 240, 200), glow=(255, 110, 40), strength=0.55, outer=30, mid=10, inner=2.0)
    add_flare(img, 1380, 620, 230, (255, 140, 60), 0.46)
    add_flare(img, 1380, 620, 100, (255, 240, 210), 0.6, 2.0)
    add_ring(img, 1360, 600, 150, 104, (255, 180, 100), 0.44, 6, 4)
    add_ring(img, 1360, 600, 230, 160, (255, 140, 70), 0.26, 5, 6)
    # heat shimmer arcs / flame tongues near the beam
    for i in range(5):
        add_arc(img, (nose[0] + 80 + i * 60, nose[1] + 20), (nose[0] + 200 + i * 90, nose[1] - 60 - i * 6), (255, 160, 70), 1201 + i, width=4, strength=0.42, jag=26, segments=12)
    # greenish poison smoke hint
    add_glow_ellipse(img, 1320, 700, 250, 110, (150, 190, 70), 0.16)
    paste_craft(img, cut, xf, rim=(255, 150, 80), rim_strength=0.44, gain=1.06, contrast=1.08,
                grade_tint=(1.04, 0.99, 0.96), sat=1.26)
    add_flare(img, nose[0], nose[1], 110, (255, 215, 160), 0.75, 2.0)
    add_cross(img, nose[0], nose[1], 90, 4, (255, 240, 210), 0.38)
    add_sparks(img, (1380, 620), 44, 200, (255, 170, 90), 1211, 0.75, 54)
    add_sparks(img, nose, 24, 130, (255, 200, 140), 1212, 0.55, 40)
    add_dots(img, 36, 700, 1490, 280, 760, (255, 190, 110), 1213, 4.5, 0.5)
    return finish(img, "heat_ray")


def card_box_missile(cuts):
    """箱型导弹：天鲸号（Sky Whale）两翼根箱型导弹两波齐射。"""
    img = xio.load_bg("high_sky", tint=(0.94, 0.97, 1.08), flip=True)
    add_glow_ellipse(img, 250, 540, 470, 300, (255, 130, 50), 0.24)
    cut = cuts["sky_whale"]
    xf = make_xf(cut, 470, -10, 0.84)
    # wing-root launch points (in cut coords)
    wl = map_pt(xf, 260, 520)
    wr = map_pt(xf, 790, 300)
    ov = new_overlay()
    # wave 1 & wave 2: two box-shaped missiles per wave, launched from the wing roots
    wave1 = [((wl[0], wl[1]), (150, 500)), ((wr[0], wr[1]), (250, 360))]
    wave2 = [((wl[0] - 20, wl[1] + 40), (120, 680)), ((wr[0] - 20, wr[1] + 60), (250, 650))]
    for i, (p0, p1) in enumerate(wave1):
        add_box_missile(img, ov, p0, p1, size=34, strength=0.85)
    composite_overlay(img, ov)
    # impacts wave 1 (drawn before craft)
    add_burst(img, (150, 500), 82, (255, 170, 80), 0.34, 1301)
    add_burst(img, (250, 360), 76, (255, 170, 80), 0.32, 1302)
    paste_craft(img, cut, xf, rim=(255, 190, 120), rim_strength=0.42, gain=1.06, contrast=1.06,
                grade_tint=(1.0, 0.99, 1.02), sat=1.2)
    ov2 = new_overlay()
    for i, (p0, p1) in enumerate(wave2):
        add_box_missile(img, ov2, p0, p1, size=32, strength=0.82)
    composite_overlay(img, ov2)
    add_burst(img, (120, 680), 84, (255, 170, 80), 0.34, 1303)
    add_burst(img, (250, 650), 80, (255, 170, 80), 0.32, 1304)
    # launcher glints at wing roots + toxic hint
    for p in (wl, wr):
        add_flare(img, p[0], p[1], 52, (255, 205, 145), 0.55, 2.0)
    add_glow_ellipse(img, 170, 590, 230, 110, (160, 190, 80), 0.14)
    add_sparks(img, (160, 520), 26, 140, (255, 190, 100), 1311, 0.62, 40)
    add_sparks(img, (180, 670), 26, 140, (255, 190, 100), 1312, 0.62, 40)
    add_dots(img, 32, 40, 800, 240, 780, (255, 205, 135), 1313, 4.5, 0.5)
    return finish(img, "box_missile")


def card_grapple(cuts):
    """钩锁：天鲸号（Sky Whale）发射钩锁 / 牵制 + 自身护盾。"""
    img = xio.load_bg("sea_dusk", tint=(0.94, 0.98, 1.08))
    add_glow_ellipse(img, 230, 620, 460, 260, (60, 160, 230), 0.22)
    cut = cuts["sky_whale"]
    xf = make_xf(cut, 470, 0, 0.85)
    belly = map_pt(xf, 440, 640)
    target = (220, 620)
    # grapple cable + hook fired from the belly toward the lower-left target
    add_hook(img, belly, target, color=(232, 240, 252), strength=1.0, prong=46)
    add_flare(img, target[0], target[1], 140, (150, 220, 255), 0.55)
    add_ring(img, target[0], target[1], 74, 48, (190, 240, 255), 0.62, 6, 3)
    add_ring(img, target[0], target[1], 118, 78, (110, 200, 255), 0.36, 4, 4)
    # imbalance swirl arcs at the target
    for i in range(3):
        add_arc(img, (target[0] - 70, target[1] - 40 - i * 16), (target[0] + 80, target[1] - 60 + i * 20), (210, 245, 255), 1401 + i, width=4, strength=0.55, jag=22, segments=12)
    paste_craft(img, cut, xf, rim=(110, 210, 255), rim_strength=0.44, gain=1.06, contrast=1.06,
                grade_tint=(0.99, 1.0, 1.04), sat=1.22)
    # energy shield around the Sky Whale (6 block)
    add_shield(img, 880, 400, 540, 300, color=(110, 215, 255), strength=0.42, rotate=-16)
    add_shield(img, 880, 400, 620, 360, color=(70, 180, 250), strength=0.22, rotate=-16)
    # cable origin glint + sparks
    add_flare(img, belly[0], belly[1], 66, (190, 235, 255), 0.62, 2.0)
    add_sparks(img, target, 28, 130, (190, 235, 255), 1411, 0.62, 40)
    add_sparks(img, belly, 18, 100, (190, 235, 255), 1412, 0.5, 34)
    add_dots(img, 34, 60, 900, 400, 780, (180, 230, 255), 1413, 4.5, 0.5)
    return finish(img, "grapple")


RECIPES = {
    "napalm": card_napalm,
    "water_jet": card_water_jet,
    "warhead": card_warhead,
    "laser_rocket": card_laser_rocket,
    "red_flash": card_red_flash,
    "special_laser": card_special_laser,
    "supersonic": card_supersonic,
    "rocket_barrage": card_rocket_barrage,
    "photon_beam": card_photon_beam,
    "aerial_flip": card_aerial_flip,
    "heat_ray": card_heat_ray,
    "box_missile": card_box_missile,
    "grapple": card_grapple,
}


def compose_all(only=None):
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    CARDS_DIR.mkdir(parents=True, exist_ok=True)
    cuts = build_cutouts()
    for cid in CARD_IDS:
        if only and cid != only:
            continue
        print("compose", cid)
        RECIPES[cid](cuts)


if __name__ == "__main__":
    args = sys.argv[1:]
    only = None
    if "--only" in args:
        i = args.index("--only")
        only = args[i + 1]
        del args[i:i + 2]
    mode = args[0] if args else "compose"
    if mode == "cutouts":
        build_cutouts()
    else:
        compose_all(only)
