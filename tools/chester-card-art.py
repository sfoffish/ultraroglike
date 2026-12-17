"""CHESTER-B1：六张切斯特机体特有卡卡图（官方商品图抠图 + 程序合成光效）。

机体像素只来自 Bandai 2024 UltraIdle Chronicle 官方商品图（@Press/厂商稿 828px 版本），
只做抠图、缩放、整体色调统一，不重绘、不改结构。其余背景与光效为程序合成，
其中背景底图由项目 Z-Image 工作流生成（纯背景，无机体）。最后按项目卡图规格
输出 375x200 / 40 色 RGB PNG 到 assets/art/cards/。

用法：python tools/chester-card-art.py <reference_dir> <raw_dir> <cards_dir> [--only id]
参考图仅开发期存在，生产稿完成后按项目规则清理。
"""
import math
import os
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

W, H = 1500, 800
YY, XX = np.mgrid[0:H, 0:W].astype(np.float32)

ROOT = Path(r"D:\ultraroglike")
_argv = sys.argv[1:]
ONLY = None
if "--only" in _argv:
    _i = _argv.index("--only")
    ONLY = _argv[_i + 1]
    del _argv[_i : _i + 2]
REF_DIR = Path(_argv[0]) if len(_argv) > 0 else ROOT / "assets/ref/chester"
RAW_DIR = Path(_argv[1]) if len(_argv) > 1 else ROOT / "assets/raw"
CARDS_DIR = Path(_argv[2]) if len(_argv) > 2 else ROOT / "assets/art/cards"

SAMPLES_DIR = ROOT / "card_art_samples/chester"
CARD_IDS = [
    "abylock_missile",
    "strike_vanisher",
    "mega_cannon_vanisher",
    "ultimate_vanisher_charge",
    "ultimate_vanisher_shot",
    "hyper_strike_vanisher",
]


# ---------------------------------------------------------------- cutouts
def extract_cutout(name):
    im = Image.open(REF_DIR / name).convert("RGB")
    arr = np.asarray(im).astype(np.float32)
    h, w, _ = arr.shape
    strip = np.concatenate([arr[:, :14, :], arr[:, w - 14 :, :]], axis=1)
    bg_row = np.median(strip, axis=1)[:, None, :]
    diff = np.max(np.abs(arr - bg_row), axis=2)
    mask = diff > 18
    mask[770:, :] = False  # 去掉底部版权字
    lab = np.zeros((h, w), dtype=np.int32)
    cur = 0
    sizes = {}
    for y in range(h):
        for x in np.nonzero(mask[y])[0]:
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
                    if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not lab[ny, nx]:
                        lab[ny, nx] = cur
                        q.append((ny, nx))
            sizes[cur] = cnt
    keep = [k for k, v in sizes.items() if v > 150]
    m = np.isin(lab, keep)
    # 填充机体内部的封闭孔洞（深色涂装/座舱/缝隙处阈值会漏检，否则合成后出现透明噪点）
    m = fill_holes(m)
    ys, xs = np.nonzero(m)
    bbox = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
    mb = Image.fromarray((m * 255).astype(np.uint8), "L")
    er = mb.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MinFilter(3))
    alpha = np.asarray(er.filter(ImageFilter.GaussianBlur(0.7))).astype(np.float32) / 255.0
    rgba = np.dstack([np.asarray(im), (alpha * 255).astype(np.uint8)])
    return Image.fromarray(rgba, "RGBA").crop(bbox)


def fill_holes(m):
    """把被机体包围的背景连通域全部并入掩码。"""
    h, w = m.shape
    inv = ~m
    seen = np.zeros((h, w), dtype=bool)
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


# ---------------------------------------------------------------- background
def fit_cover(im):
    s = max(W / im.width, H / im.height)
    nw, nh = int(round(im.width * s)), int(round(im.height * s))
    im = im.resize((nw, nh), Image.LANCZOS)
    l, t = (nw - W) // 2, (nh - H) // 2
    return im.crop((l, t, l + W, t + H))


def clean_hangar(im):
    """抹掉 AI 背景图里误入的两架白色小机体；只改背景，不动机体。"""
    arr = np.asarray(im).astype(np.float32) / 255.0
    h, w, _ = arr.shape
    rects = [(310, 328, 490, 458), (806, 328, 1000, 462)]
    for x0, y0, x1, y1 in rects:
        for y in range(y0, y1):
            left = arr[y, max(0, x0 - 18) : max(1, x0 - 4)].mean(axis=0)
            right = arr[y, min(w - 1, x1 + 4) : min(w, x1 + 18)].mean(axis=0)
            t = np.linspace(0, 1, x1 - x0, dtype=np.float32)[:, None]
            arr[y, x0:x1] = left * (1 - t) + right * t
    patched = Image.fromarray(np.clip(arr * 255, 0, 255).astype(np.uint8), "RGB")
    patched = patched.filter(ImageFilter.GaussianBlur(1.1))
    soft = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(soft)
    for x0, y0, x1, y1 in rects:
        d.rectangle((x0 + 6, y0 + 6, x1 - 6, y1 - 6), fill=255)
    soft = soft.filter(ImageFilter.GaussianBlur(14))
    return Image.composite(patched, im, soft)


def load_background(kind):
    if kind == "space":
        im = fit_cover(Image.open(RAW_DIR / "chester_bg_space_a.png").convert("RGB"))
    elif kind == "hangar":
        im = fit_cover(clean_hangar(Image.open(RAW_DIR / "chester_bg_hangar.png").convert("RGB")))
    else:
        raise ValueError(kind)
    arr = np.asarray(im).astype(np.float32) / 255.0
    arr = np.clip(arr, 0, 1) ** 1.0
    return arr


def add_stars(img, n, seed):
    rng = np.random.default_rng(seed)
    for _ in range(n):
        x = int(rng.integers(2, W - 2))
        y = int(rng.integers(2, H - 2))
        v = rng.uniform(0.25, 0.95)
        c = np.array([0.75, 0.88, 1.0], dtype=np.float32) * v
        img[y, x] += c
        if rng.random() < 0.25:
            img[y, x + 1] += c * 0.4


# ---------------------------------------------------------------- drawing utils
def mask_from_pil(m):
    return np.asarray(m.convert("L")).astype(np.float32) / 255.0


def blur_mask(mask, radius):
    if radius <= 0:
        return mask
    m = Image.fromarray((np.clip(mask, 0, 1) * 255).astype(np.uint8), "L")
    return mask_from_pil(m.filter(ImageFilter.GaussianBlur(radius)))


def add_mask(img, mask, color, strength, radius=0):
    m = blur_mask(mask, radius) if radius else mask
    c = np.array(color, dtype=np.float32) / 255.0
    img += (m * strength)[..., None] * c


def add_flare(img, cx, cy, radius, color, strength=1.0, power=2.0):
    r2 = ((XX - cx) ** 2 + (YY - cy) ** 2) / (radius * radius)
    c = np.array(color, dtype=np.float32) / 255.0
    img += (np.exp(-r2 * power) * strength)[..., None] * c
    img += (np.exp(-r2 * power * 9.0) * strength * 0.8)[..., None] * np.array([1, 1, 1], dtype=np.float32)


def add_cross(img, cx, cy, length, thickness, color, strength=1.0):
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    d.line((cx - length, cy, cx + length, cy), fill=255, width=thickness)
    d.line((cx, cy - length * 0.55, cx, cy + length * 0.55), fill=255, width=thickness)
    add_mask(img, mask_from_pil(m), color, strength, 4)


def quad_mask(p0, p1, w0, w1):
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    dx, dy = p1[0] - p0[0], p1[1] - p0[1]
    L = math.hypot(dx, dy) or 1.0
    px, py = -dy / L, dx / L
    pts = [
        (p0[0] + px * w0 / 2, p0[1] + py * w0 / 2),
        (p1[0] + px * w1 / 2, p1[1] + py * w1 / 2),
        (p1[0] - px * w1 / 2, p1[1] - py * w1 / 2),
        (p0[0] - px * w0 / 2, p0[1] - py * w0 / 2),
    ]
    d.polygon([(float(a), float(b)) for a, b in pts], fill=255)
    return mask_from_pil(m)


def add_beam(img, p0, p1, w0, w1, core=(255, 255, 255), glow=(80, 180, 255), strength=1.0,
             outer=34, mid=10, inner=2.2):
    m = quad_mask(p0, p1, w0, w1)
    add_mask(img, m, glow, 0.42 * strength, outer)
    midc = tuple(int(a * 0.55 + b * 0.45) for a, b in zip(core, glow))
    add_mask(img, m, midc, 0.55 * strength, mid)
    add_mask(img, m, core, 0.90 * strength, inner)


def add_arc(img, p0, p1, color, seed, width=5, strength=0.8, jag=26, segments=14, blur_r=3):
    rng = np.random.default_rng(seed)
    pts = [p0]
    for i in range(1, segments):
        t = i / segments
        x = p0[0] + (p1[0] - p0[0]) * t + rng.uniform(-jag, jag)
        y = p0[1] + (p1[1] - p0[1]) * t + rng.uniform(-jag, jag)
        pts.append((x, y))
    pts.append(p1)
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    d.line([(float(x), float(y)) for x, y in pts], fill=255, width=width, joint="curve")
    add_mask(img, mask_from_pil(m), color, strength, blur_r)
    # 细亮芯
    m2 = Image.new("L", (W, H), 0)
    d2 = ImageDraw.Draw(m2)
    d2.line([(float(x), float(y)) for x, y in pts], fill=255, width=2, joint="curve")
    add_mask(img, mask_from_pil(m2), (240, 250, 255), strength * 0.8, 0.6)


def add_ring(img, cx, cy, rx, ry, color, strength, width=5, blur_r=3):
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), outline=255, width=width)
    add_mask(img, mask_from_pil(m), color, strength, blur_r)


def new_overlay():
    return Image.new("RGBA", (W, H), (0, 0, 0, 0))


def composite_overlay(img, overlay):
    a = np.asarray(overlay).astype(np.float32) / 255.0
    alpha = a[..., 3:4]
    img[:] = img * (1 - alpha) + a[..., :3] * alpha


def paste_craft(img, cut, ox, oy, scale, rim=(100, 170, 255), rim_strength=0.34, grade_tint=(0.98, 0.99, 1.04),
                contrast=1.05, gain=0.98):
    w, h = int(round(cut.width * scale)), int(round(cut.height * scale))
    craft = cut.resize((w, h), Image.LANCZOS)
    arr = np.asarray(craft).astype(np.float32) / 255.0
    rgb = arr[..., :3]
    rgb = np.clip((rgb - 0.5) * contrast + 0.5, 0, 1) * gain * np.array(grade_tint, dtype=np.float32)
    alpha = arr[..., 3]
    full = np.zeros((H, W), dtype=np.float32)
    full[oy : oy + h, ox : ox + w] = alpha
    glow = blur_mask(full, 24)
    glow2 = blur_mask(full, 8)
    add_mask(img, glow, rim, rim_strength)
    add_mask(img, glow2, rim, rim_strength * 0.45)
    reg = img[oy : oy + h, ox : ox + w]
    img[oy : oy + h, ox : ox + w] = reg * (1 - alpha[..., None]) + np.clip(rgb, 0, 1) * alpha[..., None]
    return lambda x, y: (ox + x * scale, oy + y * scale)


def add_sparks(img, center, n, spread, color, seed, intensity=0.9, length=55):
    rng = np.random.default_rng(seed)
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    for _ in range(n):
        ang = rng.uniform(0, 2 * math.pi)
        r = rng.uniform(0, spread)
        x = center[0] + r * math.cos(ang)
        y = center[1] + r * math.sin(ang) * 0.65
        L = rng.uniform(length * 0.3, length)
        ang2 = ang + rng.uniform(-0.45, 0.45)
        d.line([(x, y), (x + L * math.cos(ang2), y + L * math.sin(ang2))], fill=255, width=int(rng.integers(2, 5)))
    add_mask(img, mask_from_pil(m), color, intensity, 4)
    add_mask(img, mask_from_pil(m), (255, 250, 235), intensity * 0.7, 1)


def add_missile(img, overlay, head, angle_deg, body_len, body_w, trail_len, trail_strength=0.8):
    """把一枚微型导弹的尾焰写进 img（叠加光），弹体写进 overlay（RGBA）。"""
    a = math.radians(angle_deg)
    u = np.array([math.cos(a), math.sin(a)], dtype=np.float32)  # 飞行方向（朝左上方）
    p = np.array([-u[1], u[0]], dtype=np.float32)
    head = np.array(head, dtype=np.float32)
    base = head - u * body_len
    tail = base - u * trail_len
    add_beam(img, (float(tail[0]), float(tail[1])), (float(base[0]), float(base[1])), body_w * 1.15, body_w * 0.5,
             core=(255, 240, 200), glow=(255, 120, 35), strength=trail_strength, outer=24, mid=8, inner=2)
    add_flare(img, float(base[0]), float(base[1]), body_w * 2.4, (255, 190, 90), trail_strength * 0.7, 2.2)
    d = ImageDraw.Draw(overlay, "RGBA")
    wing = 0.75 * body_w
    tailc = tuple(int(v) for v in base)
    mid = tuple(int(v) for v in (base + u * body_len * 0.45))
    pts = [
        tuple(int(v) for v in (head[0], head[1])),
        tuple(int(v) for v in (base[0] + p[0] * body_w * 0.55, base[1] + p[1] * body_w * 0.55)),
        tuple(int(v) for v in (base[0] - p[0] * body_w * 0.55, base[1] - p[1] * body_w * 0.55)),
    ]
    # 弹体
    d.polygon([tuple(int(v) for v in base + p * body_w * 0.5),
               tuple(int(v) for v in (mid[0] + p[0] * body_w * 0.5, mid[1] + p[1] * body_w * 0.5)),
               tuple(int(v) for v in (head[0] + p[0] * body_w * 0.18, head[1] + p[1] * body_w * 0.18)),
               tuple(int(v) for v in (head[0] - p[0] * body_w * 0.18, head[1] - p[1] * body_w * 0.18)),
               tuple(int(v) for v in (mid[0] - p[0] * body_w * 0.5, mid[1] - p[1] * body_w * 0.5)),
               tuple(int(v) for v in base - p * body_w * 0.5)],
              fill=(205, 214, 228, 255))
    # 弹头暖色
    d.polygon([tuple(int(v) for v in (head[0], head[1])),
               tuple(int(v) for v in (base[0] + u[0] * body_len * 0.72 + p[0] * body_w * 0.42, base[1] + u[1] * body_len * 0.72 + p[1] * body_w * 0.42)),
               tuple(int(v) for v in (base[0] + u[0] * body_len * 0.72 - p[0] * body_w * 0.42, base[1] + u[1] * body_len * 0.72 - p[1] * body_w * 0.42))],
              fill=(255, 160, 60, 255))
    # 尾翼
    for sgn in (-1, 1):
        tip = base - u * body_len * 0.12 + p * body_w * wing * sgn
        d.polygon([tuple(int(v) for v in base + p * body_w * 0.3 * sgn),
                   tuple(int(v) for v in (base[0] + sgn * p[0] * wing, base[1] + sgn * p[1] * wing)),
                   tuple(int(v) for v in (base[0] + u[0] * body_len * 0.28 + sgn * p[0] * body_w * 0.55, base[1] + u[1] * body_len * 0.28 + sgn * p[1] * body_w * 0.55))],
                  fill=(150, 162, 180, 255))


def add_shard(overlay, img, center, size, seed, color=(170, 185, 210)):
    rng = np.random.default_rng(seed)
    d = ImageDraw.Draw(overlay, "RGBA")
    n = int(rng.integers(4, 7))
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n + rng.uniform(-0.3, 0.3)
        r = size * rng.uniform(0.55, 1.15)
        pts.append((center[0] + r * math.cos(a), center[1] + r * math.sin(a)))
    d.polygon([(float(x), float(y)) for x, y in pts], fill=tuple(color) + (255,))
    # 切面高光
    p0 = pts[0]
    p1 = pts[1]
    mid = ((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2)
    d.polygon([p0, p1, center], fill=(230, 240, 255, 255))


# ---------------------------------------------------------------- finishing
def finish(img, card_id):
    arr = np.clip(img, 0, 1)
    # 轻微冷暖统一与对比
    arr = np.clip((arr - 0.008) * 1.045, 0, 1)
    # 暗角
    r2 = ((XX - W / 2) / (W * 0.62)) ** 2 + ((YY - H / 2) / (H * 0.62)) ** 2
    vig = np.clip(1.0 - 0.22 * np.clip(r2 - 0.55, 0, 1), 0, 1)
    arr = arr * vig[..., None]
    master = Image.fromarray((np.clip(arr, 0, 1) * 255 + 0.5).astype(np.uint8), "RGB")
    master.save(RAW_DIR / f"chester_card_{card_id}_master.png")
    small = master.resize((375, 200), Image.BOX)
    small = ImageEnhance.Color(small).enhance(1.12)
    small = ImageEnhance.Contrast(small).enhance(1.06)
    q = small.quantize(colors=40, method=Image.MEDIANCUT).convert("RGB")
    q.save(CARDS_DIR / f"{card_id}.png", "PNG")
    colors = len(q.getcolors(maxcolors=100000))
    print(f"[final] {card_id}: 375x200 RGB colors={colors}")
    return q


# ---------------------------------------------------------------- card recipes
def card_abylock(cut):
    img = load_background("space")
    add_stars(img, 120, 11)
    add_flare(img, 1000, 430, 600, (60, 80, 185), 0.50)
    add_flare(img, 1160, 470, 360, (75, 95, 210), 0.20)
    add_flare(img, 250, 300, 420, (160, 80, 40), 0.12)
    s, ox, oy = 1.12, 625, 220
    to = lambda x, y: (ox + x * s, oy + y * s)
    # 尾焰（在机体之前画，被机体遮住发射处）
    overlay = new_overlay()
    rng = np.random.default_rng(20261217)
    waves = [
        (34, 10, 155, [(150, 175, 207), (240, 320, 203), (140, 470, 198), (300, 560, 196)]),
        (46, 13, 205, [(350, 130, 208), (430, 280, 204), (360, 440, 200), (470, 610, 197)]),
        (58, 15, 245, [(520, 120, 209), (590, 300, 205), (540, 470, 201), (600, 675, 198)]),
    ]
    for body_len, body_w, trail_len, heads in waves:
        for hx, hy, ang in heads:
            add_missile(img, overlay, (hx, hy), ang, body_len, body_w, trail_len, 0.72)
    # 机体
    paste_craft(img, cut, ox, oy, s, rim=(130, 155, 255), rim_strength=0.56, gain=1.20, contrast=1.10,
                grade_tint=(0.98, 0.99, 1.08))
    composite_overlay(img, overlay)
    # 发射口闪光（γ 两个荚舱下沿）
    for (mx, my) in [(to(90, 190)), (to(470, 330))]:
        add_flare(img, mx, my, 68, (255, 190, 110), 0.62, 2.0)
        add_cross(img, mx, my, 46, 3, (255, 220, 160), 0.30)
    # 少量高光粒子
    add_sparks(img, (180, 360), 40, 500, (255, 180, 90), 77, 0.55, 40)
    return finish(img, "abylock_missile")


def card_strike(cut):
    img = load_background("space")
    add_stars(img, 110, 12)
    add_flare(img, 260, 220, 460, (30, 110, 170), 0.35)
    s, ox, oy = 1.40, 390, 115
    to = lambda x, y: (ox + x * s, oy + y * s)
    muzzle = to(282, 88)
    end = (-40, 165)
    add_beam(img, muzzle, end, 24, 128, core=(245, 255, 255), glow=(60, 200, 255), strength=1.0)
    add_flare(img, -20, 170, 390, (80, 200, 255), 0.5)
    paste_craft(img, cut, ox, oy, s, rim=(90, 200, 255), rim_strength=0.38)
    add_flare(img, muzzle[0], muzzle[1], 86, (160, 240, 255), 0.80, 2.0)
    add_cross(img, muzzle[0], muzzle[1], 70, 3, (200, 245, 255), 0.40)
    add_flare(img, 30, 168, 185, (200, 245, 255), 0.52)
    add_sparks(img, muzzle, 30, 240, (160, 230, 255), 78, 0.55, 50)
    add_sparks(img, (40, 170), 40, 190, (190, 240, 255), 79, 0.5, 45)
    return finish(img, "strike_vanisher")


def card_mega(cut):
    img = load_background("hangar")
    add_flare(img, 760, 360, 620, (60, 90, 150), 0.20)
    add_flare(img, 180, 330, 420, (255, 140, 60), 0.26)
    s, ox, oy = 1.42, 385, 165
    to = lambda x, y: (ox + x * s, oy + y * s)
    m1, m2 = to(178, 68), to(536, 45)
    # 双联光束汇聚点
    add_beam(img, m1, (70, 330), 36, 120, core=(255, 252, 240), glow=(255, 150, 55), strength=1.0)
    add_beam(img, m2, (70, 300), 36, 120, core=(255, 252, 240), glow=(255, 150, 55), strength=1.0)
    add_flare(img, 180, 315, 430, (255, 160, 70), 0.42)
    # 能量护盾被击穿的环
    add_ring(img, 230, 315, 180, 138, (80, 210, 255), 0.40, 7, 3)
    add_ring(img, 230, 315, 220, 168, (60, 170, 255), 0.22, 5, 4)
    paste_craft(img, cut, ox, oy, s, rim=(255, 180, 110), rim_strength=0.30)
    for mx, my in (m1, m2):
        add_flare(img, mx, my, 95, (255, 220, 170), 0.82, 2.0)
        add_cross(img, mx, my, 70, 3, (255, 240, 210), 0.36)
    add_flare(img, 85, 315, 195, (255, 235, 200), 0.58)
    # 碎片与火花（护盾碎光）
    ov = new_overlay()
    rng = np.random.default_rng(21)
    for i in range(15):
        ang = rng.uniform(-0.9, 0.9)
        r = rng.uniform(150, 330)
        cx, cy = 210 + r * math.cos(ang) * 0.6, 315 + r * math.sin(ang)
        add_shard(ov, img, (cx, cy), rng.uniform(10, 22), 200 + i, color=(120, 205, 245))
    composite_overlay(img, ov)
    add_sparks(img, (150, 320), 55, 300, (255, 190, 95), 80, 0.75, 60)
    add_sparks(img, (230, 315), 30, 250, (120, 220, 255), 81, 0.55, 45)
    return finish(img, "mega_cannon_vanisher")


def card_charge(cut):
    img = load_background("space")
    add_stars(img, 110, 14)
    add_flare(img, 640, 340, 680, (35, 80, 180), 0.42)
    add_flare(img, 1000, 680, 420, (30, 120, 200), 0.22)
    s, ox, oy = 1.16, 520, 80
    to = lambda x, y: (ox + x * s, oy + y * s)
    m1, m2 = to(16, 212), to(232, 258)
    # 充能：向两个炮口汇聚的能量线
    rng = np.random.default_rng(31)
    sources = [(1400, 50), (1300, 250), (1480, 430), (1250, 720), (980, 780), (420, 110), (250, 420), (360, 700), (760, 770), (820, 40)]
    for i, src in enumerate(sources):
        tgt = m1 if i % 2 == 0 else m2
        add_beam(img, src, tgt, 18, 4, core=(220, 250, 255), glow=(60, 170, 255), strength=0.35, outer=18, mid=6, inner=1.5)
    # 电弧
    for i, (src, tgt) in enumerate([((1440, 90), m1), ((1430, 690), m2), ((360, 90), m1), ((420, 720), m2), ((1200, 40), m2)]):
        add_arc(img, src, tgt, (130, 220, 255), 300 + i, width=4, strength=0.65, jag=40, segments=16)
    # 能量环
    for k, (r, st) in enumerate([(62, 0.45), (110, 0.30), (165, 0.18), (225, 0.10)]):
        add_ring(img, m1[0], m1[1], r * 1.25, r, (80, 210, 255), st, 4 - (k > 1), 3)
        add_ring(img, m2[0], m2[1], r * 1.25, r, (100, 200, 255), st, 4 - (k > 1), 3)
    paste_craft(img, cut, ox, oy, s, rim=(100, 215, 255), rim_strength=0.46)
    for mx, my in (m1, m2):
        add_flare(img, mx, my, 110, (140, 220, 255), 0.75, 2.2)
        add_cross(img, mx, my, 130, 3, (200, 240, 255), 0.35)
    add_sparks(img, (m1[0] - 60, m1[1] - 40), 60, 380, (130, 210, 255), 82, 0.55, 38)
    add_sparks(img, (m2[0] - 30, m2[1] - 90), 60, 380, (160, 220, 255), 83, 0.55, 38)
    return finish(img, "ultimate_vanisher_charge")


def card_ultimate_shot(cut):
    img = load_background("space")
    add_stars(img, 100, 15)
    add_flare(img, 220, 340, 600, (40, 120, 230), 0.50)
    s, ox, oy = 1.16, 520, 80
    to = lambda x, y: (ox + x * s, oy + y * s)
    m1, m2 = to(16, 212), to(232, 258)
    # 究极的一击：两道炮口能量汇成左侧巨大光柱
    add_beam(img, m1, (-70, 322), 44, 170, core=(255, 255, 255), glow=(50, 170, 255), strength=1.0, outer=44, mid=12, inner=2.5)
    add_beam(img, m2, (-70, 372), 44, 190, core=(255, 255, 255), glow=(80, 190, 255), strength=1.0, outer=44, mid=12, inner=2.5)
    add_flare(img, 40, 350, 390, (150, 220, 255), 0.60)
    add_flare(img, 700, 340, 260, (80, 180, 255), 0.24)
    paste_craft(img, cut, ox, oy, s, rim=(110, 205, 255), rim_strength=0.44)
    for mx, my in (m1, m2):
        add_flare(img, mx, my, 150, (190, 240, 255), 1.0, 2.0)
        add_cross(img, mx, my, 170, 4, (220, 245, 255), 0.55)
    add_flare(img, 25, 350, 280, (230, 248, 255), 0.75)
    add_cross(img, 25, 350, 240, 4, (230, 248, 255), 0.45)
    # 横向光晕
    add_beam(img, (10, 350), (780, 345), 20, 6, core=(220, 245, 255), glow=(60, 160, 255), strength=0.45, outer=48, mid=14, inner=1)
    add_sparks(img, (70, 350), 60, 360, (170, 230, 255), 84, 0.6, 60)
    add_sparks(img, (m1[0], m1[1]), 30, 150, (200, 245, 255), 85, 0.5, 35)
    return finish(img, "ultimate_vanisher_shot")


def card_hyper(cut):
    img = load_background("space")
    add_stars(img, 100, 16)
    add_flare(img, 420, 330, 560, (25, 140, 160), 0.38)
    add_flare(img, 240, 400, 380, (255, 130, 50), 0.26)
    s, ox, oy = 1.32, 420, 15
    to = lambda x, y: (ox + x * s, oy + y * s)
    m1, m2 = to(16, 212), to(232, 258)
    # 突入速度线（机体后方）
    rng = np.random.default_rng(41)
    for i in range(9):
        y = rng.uniform(420, 760)
        x0 = rng.uniform(1180, 1380)
        add_beam(img, (x0, y), (1500, y - rng.uniform(0, 20)), 2, 12, core=(160, 240, 230), glow=(40, 190, 170), strength=0.33, outer=14, mid=4, inner=1)
    # 多道锐利突入光束（每门 2 道，略呈扇形）
    beams = [(m1, (10, 235), 9, 30), (m1, (0, 330), 10, 34), (m2, (0, 300), 9, 30), (m2, (10, 420), 10, 34)]
    for p0, p1, w0, w1 in beams:
        add_beam(img, p0, p1, w0, w1, core=(240, 255, 248), glow=(60, 210, 190), strength=0.9, outer=17, mid=6, inner=1.6)
        add_flare(img, p1[0] + 8, p1[1], 80, (255, 190, 100), 0.34, 2.2)
    paste_craft(img, cut, ox, oy, s, rim=(100, 230, 215), rim_strength=0.40)
    for mx, my in (m1, m2):
        add_flare(img, mx, my, 90, (170, 250, 235), 0.78, 2.0)
        add_cross(img, mx, my, 80, 3, (210, 250, 240), 0.36)
    # 左侧冲击：装甲碎片 + 橙色火花（装甲破损/炙蚀）
    ov = new_overlay()
    rng = np.random.default_rng(43)
    for i in range(10):
        cx = rng.uniform(40, 170)
        cy = rng.uniform(240, 440)
        add_shard(ov, img, (cx, cy), rng.uniform(9, 20), 400 + i, color=(150, 175, 200))
    composite_overlay(img, ov)
    add_sparks(img, (95, 330), 65, 260, (255, 170, 80), 86, 0.8, 55)
    add_sparks(img, (110, 350), 40, 230, (160, 245, 225), 87, 0.5, 45)
    # 外圈橙色能量弧
    add_ring(img, 120, 340, 170, 130, (255, 160, 70), 0.20, 6, 5)
    return finish(img, "hyper_strike_vanisher")


def main():
    for d in (RAW_DIR, CARDS_DIR, SAMPLES_DIR):
        d.mkdir(parents=True, exist_ok=True)
    cut_gamma = extract_cutout("atpress_5.jpg")   # クロムチェスターγ
    cut_strike = extract_cutout("atpress_7.jpg")  # ストライクチェスター
    cut_mega = extract_cutout("atpress_8.jpg")    # メガキャノンチェスター
    cut_hyper = extract_cutout("atpress_2.jpg")   # ハイパーストライクチェスター
    recipes = {
        "abylock_missile": (card_abylock, cut_gamma),
        "strike_vanisher": (card_strike, cut_strike),
        "mega_cannon_vanisher": (card_mega, cut_mega),
        "ultimate_vanisher_charge": (card_charge, cut_hyper),
        "ultimate_vanisher_shot": (card_ultimate_shot, cut_hyper),
        "hyper_strike_vanisher": (card_hyper, cut_hyper),
    }
    for cid in CARD_IDS:
        if ONLY and cid != ONLY:
            continue
        fn, cut = recipes[cid]
        print("compose", cid, "cut", cut.size)
        fn(cut)


if __name__ == "__main__":
    main()
