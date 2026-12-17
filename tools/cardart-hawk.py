"""HAWK-B1：奥特飞鹰线 8 张机体特有卡卡图（官方商品图抠图 + 程序合成背景/光效）。

- 机体/武装像素 100% 来自 Bandai Hobby / 円谷官方商品图（来源见 card_art_samples/hawk/SOURCES.md），
  由 tools/cardart-hawk-cut.py 自动抠图；本脚本只做缩放、整体色调统一、贴到暗色科幻背景上，
  并程序合成光束/导弹/能量等卡面演出。不重绘、不 AI 编辑机体，不改结构/涂装/编号。
- 背景底图优先使用 assets/raw/cardart-hawk/hawk_bg_*.png（Z-Image 仅生成纯背景，无机体），
  缺失时退回程序生成的深蓝星云/走廊/机库底。
- 输出：assets/art/cards/<id>.png，375x200 / RGB / 精确 40 色（与既有 64 张卡图同规格）。

用法：
  python tools/cardart-hawk.py                 # 写正式卡图
  python tools/cardart-hawk.py --preview       # 只写 assets/raw/cardart-hawk/preview/
  python tools/cardart-hawk.py --only hawk_missile
"""
import importlib.util
import math
import os
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ROOT = Path(r"D:\ultraroglike")
RAW_DIR = ROOT / "assets/raw/cardart-hawk"
CUT_DIR = RAW_DIR
CARDS_DIR = ROOT / "assets/art/cards"
PREVIEW_DIR = RAW_DIR / "preview"
SAMPLES_DIR = ROOT / "card_art_samples/hawk"

W, H = 1500, 800
YY, XX = np.mgrid[0:H, 0:W].astype(np.float32)

# 载入抠图模块（文件名带连字符，用 importlib）
_spec = importlib.util.spec_from_file_location("hawk_cut", str(ROOT / "tools/cardart-hawk-cut.py"))
hawk_cut = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(hawk_cut)

CARD_IDS = [
    "hawk_alpha_beam",
    "hawk_precision",
    "hawk_emerium",
    "hawk_high_laser",
    "hawk_separate",
    "hawk_beta_cannon",
    "hawk_gamma_rocket",
    "hawk_missile",
]

PREVIEW_MODE = {"preview": False}


# ================================================================ generic utils
def load_background(kind):
    """优先读 AI 纯背景底图；没有则用程序底。返回 float32 (H,W,3) 0..1。"""
    names = {
        "space_a": "hawk_bg_space_a.png",
        "space_b": "hawk_bg_space_b.png",
        "corridor": "hawk_bg_corridor.png",
        "hangar": "hawk_bg_hangar.png",
    }
    p = RAW_DIR / names[kind]
    if p.exists():
        im = Image.open(p).convert("RGB")
        s = max(W / im.width, H / im.height)
        nw, nh = int(round(im.width * s)), int(round(im.height * s))
        im = im.resize((nw, nh), Image.LANCZOS)
        l, t = (nw - W) // 2, (nh - H) // 2
        im = im.crop((l, t, l + W, t + H))
        arr = np.asarray(im).astype(np.float32) / 255.0
        print(f"[bg] {kind} <- {p.name}")
        return np.clip(arr, 0, 1)
    print(f"[bg] {kind} <- procedural fallback")
    if kind == "space_a":
        return proc_space(11, accent=(22, 110, 160), accent2=(50, 60, 150))
    if kind == "space_b":
        return proc_space(17, accent=(30, 85, 160), accent2=(90, 55, 140), warm=(130, 80, 30))
    if kind == "corridor":
        return proc_corridor(23)
    if kind == "hangar":
        return proc_hangar(29)
    raise ValueError(kind)


def _noise(seed, cells=(7, 4), blur=55):
    rng = np.random.default_rng(seed)
    small = (rng.random((cells[1], cells[0])) * 255).astype(np.uint8)
    im = Image.fromarray(small, "L").resize((W, H), Image.BICUBIC).filter(ImageFilter.GaussianBlur(blur))
    a = np.asarray(im).astype(np.float32) / 255.0
    return a


def add_stars(img, n, seed, bright=0.9):
    rng = np.random.default_rng(seed)
    for _ in range(n):
        x = int(rng.integers(2, W - 2))
        y = int(rng.integers(2, H - 2))
        v = rng.uniform(0.2, bright) * (rng.uniform(0.3, 1.0) ** 1.5)
        c = np.array([0.72, 0.86, 1.0], dtype=np.float32) * v
        img[y, x] += c
        if rng.random() < 0.22:
            img[y, x + 1] += c * 0.45
        if rng.random() < 0.04:
            img[y - 1, x] += c * 0.5
            img[y + 1, x] += c * 0.5


def proc_space(seed=1, accent=(22, 110, 160), accent2=(55, 60, 150), warm=None):
    y = np.linspace(0, 1, H, dtype=np.float32)[:, None]
    img = np.zeros((H, W, 3), np.float32)
    img[..., 0] = 0.012 + 0.014 * (1 - y)
    img[..., 1] = 0.026 + 0.034 * (1 - y)
    img[..., 2] = 0.066 + 0.070 * (1 - y)
    n1 = _noise(seed, (7, 4), 58)
    n2 = _noise(seed + 11, (5, 3), 84)
    img += (np.clip(n1 - 0.38, 0, 1) ** 1.5)[..., None] * np.array(accent, np.float32) / 255 * 0.9
    img += (np.clip(n2 - 0.42, 0, 1) ** 1.4)[..., None] * np.array(accent2, np.float32) / 255 * 0.8
    if warm is not None:
        nw = _noise(seed + 23, (4, 3), 74)
        img += (np.clip(nw - 0.5, 0, 1) ** 1.4)[..., None] * np.array(warm, np.float32) / 255 * 0.9
    add_stars(img, 170, seed + 5)
    return np.clip(img, 0, 1)


def proc_corridor(seed=23):
    img = proc_space(seed, accent=(20, 115, 180), accent2=(35, 70, 165))
    rng = np.random.default_rng(seed + 7)
    for _ in range(24):
        yy = rng.uniform(70, 760)
        x0 = rng.uniform(-200, 900)
        ll = rng.uniform(320, 1100)
        ww = rng.uniform(2.0, 6.0)
        add_beam(img, (x0, yy), (x0 + ll, yy + rng.uniform(-18, 18)), ww * 0.4, ww,
                 core=(200, 240, 255), glow=(40, 150, 225), strength=0.16, outer=13, mid=5, inner=1)
    add_flare(img, 1180, 390, 640, (25, 85, 170), 0.30)
    return np.clip(img, 0, 1)


def proc_hangar(seed=29):
    img = np.zeros((H, W, 3), np.float32)
    # 墙面（上暗下亮）+ 地面（远亮近暗）
    for y in range(H):
        if y < 560:
            t = y / 560.0
            img[y, :, :] = np.array([0.030, 0.058, 0.105], np.float32) * (0.62 + 0.66 * t)
        else:
            t = (y - 560) / 240.0
            img[y, :, :] = np.array([0.090, 0.118, 0.170], np.float32) * (1.05 - 0.58 * t)
    # 墙板竖线 / 横梁
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    for x in range(0, W, 188):
        d.rectangle((x - 3, 44, x + 3, 560), fill=255)
    for y in (150, 330, 486):
        d.rectangle((0, y - 3, W, y + 3), fill=255)
    d.rectangle((0, 0, W, 44), fill=255)
    add_mask(img, mask_from_pil(m), (8, 20, 40), 0.85, 2)
    # 地面透视网格
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    for x0 in range(-300, 1800, 220):
        d.line((750 + (x0 - 750) * 0.16, 560, x0, 800), fill=255, width=2)
    for t in (0.10, 0.26, 0.50, 0.80):
        yy = int(560 + t * 240)
        d.line((0, yy, W, yy), fill=255, width=2)
    add_mask(img, mask_from_pil(m), (18, 34, 58), 0.75, 2)
    # 地面黄色标线（透视）
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    d.line((410, 800, 630, 562), fill=255, width=11)
    d.line((1090, 800, 870, 562), fill=255, width=11)
    add_mask(img, mask_from_pil(m), (205, 165, 55), 0.50, 3)
    # 蓝色灯带
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    d.line((0, 556, W, 556), fill=255, width=7)
    add_mask(img, mask_from_pil(m), (35, 150, 240), 0.85, 7)
    add_mask(img, mask_from_pil(m), (170, 225, 255), 0.50, 1)
    # 顶部暖色射灯 + 光锥
    for x in (280, 750, 1220):
        add_flare(img, x, 18, 150, (255, 200, 120), 0.50, 1.8)
        for k in (-1, 0, 1):
            add_beam(img, (x, 12), (x + k * 170, 560), 16, 130, core=(255, 220, 160), glow=(255, 160, 70),
                     strength=0.060, outer=52, mid=18, inner=1)
    add_flare(img, 750, 580, 540, (25, 60, 120), 0.22)
    add_stars(img, 36, seed + 2, 0.28)
    return np.clip(img, 0, 1)


# ================================================================ drawing helpers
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


def add_cross(img, cx, cy, length, thickness, color, strength=1.0, rot=0.0):
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    ca, sa = math.cos(rot), math.sin(rot)
    for dx, dy in ((length, 0), (0, length * 0.55)):
        x0, y0 = cx - dx * ca + dy * sa, cy - dx * sa - dy * ca
        x1, y1 = cx + dx * ca - dy * sa, cy + dx * sa + dy * ca
        d.line((x0, y0, x1, y1), fill=255, width=thickness)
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
    m2 = Image.new("L", (W, H), 0)
    d2 = ImageDraw.Draw(m2)
    d2.line([(float(x), float(y)) for x, y in pts], fill=255, width=2, joint="curve")
    add_mask(img, mask_from_pil(m2), (240, 250, 255), strength * 0.8, 0.6)


def add_ring(img, cx, cy, rx, ry, color, strength, width=5, blur_r=3, start=0.0, end=360.0):
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    d.arc((cx - rx, cy - ry, cx + rx, cy + ry), start, end, fill=255, width=width)
    add_mask(img, mask_from_pil(m), color, strength, blur_r)


def new_overlay():
    return Image.new("RGBA", (W, H), (0, 0, 0, 0))


def composite_overlay(img, overlay):
    a = np.asarray(overlay).astype(np.float32) / 255.0
    alpha = a[..., 3:4]
    img[:] = img * (1 - alpha) + a[..., :3] * alpha


def paste_craft(img, cut, ox, oy, scale, rim=(100, 170, 255), rim_strength=0.34, grade_tint=(0.98, 0.99, 1.04),
                contrast=1.05, gain=0.98, shadow=0.0, saturation=1.0):
    """把官方抠图等比缩放贴到 master 画布；只做整体对比/明暗/冷色统一，不改结构。"""
    w, h = int(round(cut.width * scale)), int(round(cut.height * scale))
    craft = cut.resize((w, h), Image.LANCZOS)
    arr = np.asarray(craft).astype(np.float32) / 255.0
    rgb = arr[..., :3]
    rgb = np.clip((rgb - 0.5) * contrast + 0.5, 0, 1) * gain * np.array(grade_tint, dtype=np.float32)
    if saturation != 1.0:
        lum = (rgb * np.array([0.299, 0.587, 0.114], dtype=np.float32)).sum(axis=-1, keepdims=True)
        rgb = np.clip(lum + (rgb - lum) * saturation, 0, 1)
    alpha = arr[..., 3]
    # 安全裁剪贴图（允许少量越界）
    x0, y0 = max(0, ox), max(0, oy)
    x1, y1 = min(W, ox + w), min(H, oy + h)
    sx0, sy0 = x0 - ox, y0 - oy
    sx1, sy1 = sx0 + (x1 - x0), sy0 + (y1 - y0)
    if x1 > x0 and y1 > y0:
        full = np.zeros((H, W), dtype=np.float32)
        full[y0:y1, x0:x1] = alpha[sy0:sy1, sx0:sx1]
        # 轮廓光只落在机体轮廓外侧（不叠加进机体内部），避免银白官方涂装被染成一片白
        glow = blur_mask(full, 24) * (1 - full)
        glow2 = blur_mask(full, 7) * (1 - full)
        add_mask(img, glow, rim, rim_strength * 1.35)
        add_mask(img, glow2, rim, rim_strength * 0.85)
        if shadow > 0:
            # 底部柔和投影，让机体“浮”在背景前
            sm = blur_mask(full, 30)
            img *= (1 - shadow * sm)[..., None]
        reg = img[y0:y1, x0:x1]
        img[y0:y1, x0:x1] = reg * (1 - alpha[sy0:sy1, sx0:sx1, None]) + np.clip(rgb[sy0:sy1, sx0:sx1], 0, 1) * alpha[sy0:sy1, sx0:sx1, None]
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
        d.line([(x, y), (x + L * math.cos(ang2), y + L * math.sin(ang2))], fill=255,
               width=int(rng.integers(2, 5)))
    add_mask(img, mask_from_pil(m), color, intensity, 4)
    add_mask(img, mask_from_pil(m), (255, 250, 235), intensity * 0.7, 1)


def add_dot(img, cx, cy, r, color, strength=1.0):
    """小型能量弹/光点：柔光 + 亮芯。"""
    add_flare(img, cx, cy, r * 3.2, color, strength * 0.55, 2.4)
    add_flare(img, cx, cy, r, (255, 255, 255), strength * 0.85, 2.2)


def add_missile(img, overlay, head, angle_deg, body_len, body_w, trail_len, trail_strength=0.8,
                body=(205, 214, 228), nose=(255, 160, 60), glow=(255, 120, 35), core=(255, 240, 200)):
    """卡面演出用的简化发光导弹（弹体在 overlay，尾焰写进 img）。不是官设弹体精细还原。"""
    a = math.radians(angle_deg)
    u = np.array([math.cos(a), math.sin(a)], dtype=np.float32)
    p = np.array([-u[1], u[0]], dtype=np.float32)
    head = np.array(head, dtype=np.float32)
    base = head - u * body_len
    tail = base - u * trail_len
    add_beam(img, (float(tail[0]), float(tail[1])), (float(base[0]), float(base[1])), body_w * 1.15, body_w * 0.5,
             core=core, glow=glow, strength=trail_strength, outer=24, mid=8, inner=2)
    add_flare(img, float(base[0]), float(base[1]), body_w * 2.4, (255, 190, 90), trail_strength * 0.7, 2.2)
    d = ImageDraw.Draw(overlay, "RGBA")
    wing = 0.75 * body_w
    mid = base + u * body_len * 0.45
    # 弹体
    d.polygon([tuple(int(v) for v in base + p * body_w * 0.5),
               tuple(int(v) for v in mid + p * body_w * 0.5),
               tuple(int(v) for v in head + p * body_w * 0.18),
               tuple(int(v) for v in head - p * body_w * 0.18),
               tuple(int(v) for v in mid - p * body_w * 0.5),
               tuple(int(v) for v in base - p * body_w * 0.5)],
              fill=tuple(body) + (255,))
    # 弹头
    d.polygon([tuple(int(v) for v in head),
               tuple(int(v) for v in base + u * body_len * 0.72 + p * body_w * 0.42),
               tuple(int(v) for v in base + u * body_len * 0.72 - p * body_w * 0.42)],
              fill=tuple(nose) + (255,))
    # 尾翼
    for sgn in (-1, 1):
        d.polygon([tuple(int(v) for v in base + p * body_w * 0.3 * sgn),
                   tuple(int(v) for v in base + sgn * p * wing + u * body_len * 0.1),
                   tuple(int(v) for v in base + u * body_len * 0.30 + sgn * p * body_w * 0.55)],
                  fill=(150, 162, 180, 255))


def add_shard(overlay, center, size, seed, color=(170, 185, 210)):
    rng = np.random.default_rng(seed)
    d = ImageDraw.Draw(overlay, "RGBA")
    n = int(rng.integers(4, 7))
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n + rng.uniform(-0.3, 0.3)
        r = size * rng.uniform(0.55, 1.15)
        pts.append((center[0] + r * math.cos(a), center[1] + r * math.sin(a)))
    d.polygon([(float(x), float(y)) for x, y in pts], fill=tuple(color) + (255,))
    d.polygon([pts[0], pts[1], center], fill=(230, 240, 255, 255))


# ================================================================ finishing
def finish(img, card_id, preview=None):
    if preview is None:
        preview = PREVIEW_MODE["preview"]
    arr = np.clip(img, 0, 1)
    arr = np.clip((arr - 0.008) * 1.045, 0, 1)
    r2 = ((XX - W / 2) / (W * 0.62)) ** 2 + ((YY - H / 2) / (H * 0.62)) ** 2
    vig = np.clip(1.0 - 0.22 * np.clip(r2 - 0.55, 0, 1), 0, 1)
    arr = arr * vig[..., None]
    master = Image.fromarray((np.clip(arr, 0, 1) * 255 + 0.5).astype(np.uint8), "RGB")
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    master.save(RAW_DIR / f"card_{card_id}_master.png")
    small = master.resize((375, 200), Image.BOX)
    small = ImageEnhance.Color(small).enhance(1.12)
    small = ImageEnhance.Contrast(small).enhance(1.06)
    q = small.quantize(colors=40, method=Image.MEDIANCUT).convert("RGB")
    out_dir = PREVIEW_DIR if preview else CARDS_DIR
    out_dir.mkdir(parents=True, exist_ok=True)
    q.save(out_dir / f"{card_id}.png", "PNG")
    colors = len(q.getcolors(maxcolors=100000))
    print(f"[final] {card_id}: 375x200 RGB colors={colors} -> {out_dir}")
    return q


# ================================================================ recipes
def get_cut(name):
    return Image.open(CUT_DIR / f"cut_{name}.png").convert("RGBA")


def card_alpha_beam():
    cut = get_cut("alpha")
    img = load_background("space_a")
    add_stars(img, 130, 101)
    add_flare(img, 980, 360, 620, (24, 70, 160), 0.30)
    add_flare(img, 240, 300, 460, (20, 120, 170), 0.34)
    add_flare(img, 1250, 680, 400, (30, 60, 150), 0.20)
    s, ox, oy = 0.94, 420, 145
    to = lambda x, y: (ox + x * s, oy + y * s)
    muzzle = to(4, 474)
    # 光束方向：沿机身轴线向机头前方（左下）射出
    end = (muzzle[0] - 620, muzzle[1] + 620 * 0.335)
    add_beam(img, muzzle, end, 16, 112, core=(250, 255, 255), glow=(55, 175, 255), strength=0.98, outer=40, mid=11, inner=2.2)
    add_beam(img, (muzzle[0] + 10, muzzle[1] - 16), (end[0] + 20, end[1] - 30), 4, 20, core=(220, 250, 255), glow=(60, 160, 255), strength=0.45, outer=18, mid=6, inner=1.2)
    add_flare(img, float(end[0]), float(end[1]), 300, (90, 200, 255), 0.45)
    # 机体
    paste_craft(img, cut, ox, oy, s, rim=(95, 195, 255), rim_strength=0.36, gain=0.97, contrast=1.10,
                grade_tint=(0.99, 1.0, 1.03), shadow=0.10, saturation=1.08)
    # 枪口/光束前段
    add_flare(img, muzzle[0], muzzle[1], 92, (170, 240, 255), 0.92, 2.0)
    add_cross(img, muzzle[0], muzzle[1], 95, 3, (205, 245, 255), 0.42)
    add_flare(img, 40, end[1] - 30, 170, (180, 238, 255), 0.50)
    add_sparks(img, muzzle, 34, 250, (150, 228, 255), 102, 0.56, 52)
    add_sparks(img, (60, end[1] - 10), 44, 210, (180, 240, 255), 103, 0.50, 46)
    # 少量能量光点
    for (px, py, r) in [(1200, 210, 5), (1270, 260, 3.5), (1130, 160, 3), (1310, 420, 4), (300, 520, 4)]:
        add_dot(img, px, py, r, (90, 220, 255), 0.55)
    return finish(img, "hawk_alpha_beam")


def card_precision():
    cut = get_cut("hawk2")
    img = load_background("space_b")
    add_stars(img, 150, 111)
    add_flare(img, 320, 240, 480, (25, 95, 185), 0.34)
    add_flare(img, 1060, 520, 560, (70, 45, 150), 0.26)
    add_flare(img, 1330, 700, 380, (150, 90, 35), 0.14)
    s, ox, oy = 1.10, 320, 232
    to = lambda x, y: (ox + x * s, oy + y * s)
    muzzle = to(4, 8)
    target = (86, 242)
    # 精准光束（细、锐）
    add_beam(img, muzzle, target, 7, 22, core=(250, 255, 255), glow=(70, 190, 255), strength=0.95, outer=26, mid=8, inner=1.8)
    # 瞄准环 + 刻度（图形，不含文字）
    for i, (rx, ry, st) in enumerate([(42, 42, 0.72), (74, 74, 0.46), (112, 112, 0.24)]):
        add_ring(img, target[0], target[1], rx, ry, (255, 205, 110), st, 4 - (i > 1), 3)
    add_cross(img, target[0], target[1], 132, 3, (255, 215, 130), 0.50)
    for ang in (0, 90, 180, 270):
        a = math.radians(ang + 45)
        add_beam(img, (target[0] + 128 * math.cos(a), target[1] + 128 * math.sin(a)),
                 (target[0] + 152 * math.cos(a), target[1] + 152 * math.sin(a)),
                 5, 5, core=(255, 225, 150), glow=(255, 170, 60), strength=0.6, outer=10, mid=4, inner=1)
    paste_craft(img, cut, ox, oy, s, rim=(100, 200, 255), rim_strength=0.38, gain=1.02, contrast=1.09,
                grade_tint=(0.99, 1.0, 1.04), shadow=0.10, saturation=1.06)
    add_flare(img, muzzle[0], muzzle[1], 72, (180, 242, 255), 0.85, 2.0)
    add_cross(img, muzzle[0], muzzle[1], 62, 3, (210, 245, 255), 0.38)
    # 命中点：星芒 + 装甲碎光
    add_flare(img, target[0], target[1], 64, (255, 235, 190), 1.0, 2.0)
    add_flare(img, target[0], target[1], 150, (255, 160, 70), 0.34, 2.2)
    ov = new_overlay()
    rng = np.random.default_rng(112)
    for i in range(9):
        ang = rng.uniform(-1.4, 1.4)
        r = rng.uniform(70, 190)
        add_shard(ov, (target[0] + r * math.cos(ang) * 0.7, target[1] + r * math.sin(ang)),
                  rng.uniform(8, 17), 500 + i, color=(255, 190, 110))
    composite_overlay(img, ov)
    add_sparks(img, target, 40, 200, (255, 190, 100), 113, 0.8, 50)
    add_sparks(img, target, 24, 180, (170, 235, 255), 114, 0.55, 40)
    # 后方速度线
    for i in range(5):
        yy = 300 + i * 34
        add_beam(img, (1150 + i * 18, yy), (1500, yy - 14), 2, 9, core=(150, 200, 255), glow=(40, 90, 200), strength=0.22, outer=12, mid=4, inner=1)
    return finish(img, "hawk_precision")


def card_emerium():
    cut = get_cut("hawk3")
    img = load_background("hangar")
    add_flare(img, 950, 420, 500, (20, 170, 120), 0.12)
    add_flare(img, 420, 380, 400, (20, 140, 100), 0.10)
    s, ox, oy = 1.05, 620, 108
    to = lambda x, y: (ox + x * s, oy + y * s)
    # 从上方落下的翠绿能量流（Emerium 绿）
    for i, (sx, sy, tx, ty, w0, w1, st) in enumerate([
        (470, -30, 810, 300, 8, 16, 0.46),
        (1060, -30, 1010, 270, 9, 18, 0.52),
        (1520, 240, 1220, 390, 8, 14, 0.38),
        (330, 150, 720, 490, 7, 14, 0.36),
    ]):
        add_beam(img, (sx, sy), (tx, ty), w0, w1, core=(215, 255, 230), glow=(30, 225, 150), strength=st, outer=34, mid=11, inner=2)
    # 底部升起的能量柱
    add_beam(img, (880, 830), (880, 420), 190, 70, core=(190, 255, 220), glow=(20, 200, 140), strength=0.12, outer=48, mid=16, inner=2)
    # 能量环（由机体向外扩散）
    for k, (rx, ry, st) in enumerate([(310, 185, 0.30), (420, 255, 0.16)]):
        add_ring(img, 990, 420, rx, ry, (70, 240, 170), st, 5 - (k > 1), 4)
    # 电弧
    for i, (a, b) in enumerate([((560, 80), (760, 330)), ((1350, 90), (1180, 330)), ((420, 250), (680, 480))]):
        add_arc(img, a, b, (130, 255, 200), 200 + i, width=4, strength=0.62, jag=32, segments=14)
    paste_craft(img, cut, ox, oy, s, rim=(100, 255, 190), rim_strength=0.34, gain=0.98, contrast=1.08,
                grade_tint=(0.98, 1.02, 0.99), shadow=0.12, saturation=1.08)
    # 六个翠绿能量球（呼应“+6 层能源”）
    for i, (px, py) in enumerate([(600, 222), (500, 340), (480, 480), (540, 612), (652, 712), (800, 748)]):
        add_dot(img, px, py, 11 + (i % 2) * 2, (70, 255, 170), 0.85)
        add_ring(img, px, py, 20, 20, (120, 255, 200), 0.35, 2, 2)
    add_sparks(img, (800, 420), 28, 380, (120, 255, 195), 211, 0.46, 40)
    add_sparks(img, (1010, 300), 18, 220, (170, 255, 220), 212, 0.46, 34)
    return finish(img, "hawk_emerium")


def card_high_laser():
    cut = get_cut("hawk1")
    img = load_background("corridor")
    add_stars(img, 80, 121)
    add_flare(img, 430, 430, 540, (25, 105, 190), 0.36)
    add_flare(img, 1150, 350, 600, (25, 70, 150), 0.26)
    s, ox, oy = 1.02, 360, 100
    to = lambda x, y: (ox + x * s, oy + y * s)
    muzzle = to(5, 508)
    end = (muzzle[0] - 560, muzzle[1] + 560 * 0.365)
    # 高能激光：主光束 + 两层伴流
    add_beam(img, muzzle, end, 46, 190, core=(255, 255, 255), glow=(45, 175, 255), strength=1.0, outer=52, mid=15, inner=3.2)
    add_beam(img, (muzzle[0] + 20, muzzle[1] - 22), (end[0] + 30, end[1] - 52), 10, 46, core=(230, 250, 255), glow=(70, 180, 255), strength=0.55, outer=26, mid=8, inner=1.6)
    add_beam(img, (muzzle[0] + 10, muzzle[1] + 24), (end[0] + 30, end[1] + 50), 8, 38, core=(230, 250, 255), glow=(70, 180, 255), strength=0.48, outer=22, mid=7, inner=1.4)
    add_flare(img, float(end[0]), float(end[1]), 420, (90, 200, 255), 0.50)
    add_flare(img, float(end[0]) + 60, float(end[1]) + 10, 240, (200, 245, 255), 0.55)
    # 机体后方的速度线
    rng = np.random.default_rng(122)
    for i in range(10):
        yy = rng.uniform(250, 680)
        x0 = rng.uniform(1180, 1400)
        add_beam(img, (x0, yy), (1500, yy - rng.uniform(10, 44)), 2, 11, core=(160, 235, 255), glow=(40, 160, 235), strength=0.32, outer=15, mid=5, inner=1)
    paste_craft(img, cut, ox, oy, s, rim=(100, 210, 255), rim_strength=0.42, gain=0.99, contrast=1.09,
                grade_tint=(0.985, 1.0, 1.04), shadow=0.10, saturation=1.08)
    add_flare(img, muzzle[0], muzzle[1], 150, (185, 245, 255), 0.95, 2.0)
    add_cross(img, muzzle[0], muzzle[1], 150, 4, (210, 248, 255), 0.50)
    add_ring(img, muzzle[0], muzzle[1], 70, 52, (140, 225, 255), 0.42, 4, 3)
    add_ring(img, muzzle[0], muzzle[1], 104, 76, (110, 210, 255), 0.26, 3, 4)
    add_sparks(img, muzzle, 46, 300, (165, 235, 255), 123, 0.62, 62)
    add_sparks(img, (60, end[1] - 20), 40, 260, (195, 245, 255), 124, 0.55, 55)
    return finish(img, "hawk_high_laser")


def card_separate():
    cuts = {k: get_cut(k) for k in ("gamma", "alpha", "beta")}
    img = load_background("space_a")
    add_stars(img, 150, 131)
    add_flare(img, 760, 380, 720, (22, 70, 165), 0.34)
    add_flare(img, 260, 180, 420, (25, 115, 175), 0.30)
    add_flare(img, 1240, 640, 460, (60, 60, 160), 0.26)
    # 分离的能量涟漪（背景环）
    for k, (rx, ry, st) in enumerate([(560, 315, 0.20), (680, 380, 0.11)]):
        add_ring(img, 760, 400, rx, ry, (90, 200, 255), st, 5 - k, 4)
    # 三机分头飞行的光轨（在机体之前）
    add_beam(img, (520, 250), (1060, 120), 26, 6, core=(200, 245, 255), glow=(50, 170, 255), strength=0.34, outer=24, mid=8, inner=1.4)
    add_beam(img, (1080, 430), (1500, 300), 30, 8, core=(200, 245, 255), glow=(50, 170, 255), strength=0.34, outer=26, mid=9, inner=1.5)
    add_beam(img, (1240, 640), (1500, 610), 24, 8, core=(255, 235, 190), glow=(255, 150, 60), strength=0.34, outer=22, mid=8, inner=1.4)
    # γ：左上（蓝翼主翼部）
    sg, oxg, oyg = 1.12, 80, 62
    # α：中部（长胴体 + 红尾翼）
    sa, oxa, oya = 0.96, 330, 150
    # β：右下（双三角前翼部）
    sb, oxb, oyb = 1.30, 800, 508
    paste_craft(img, cuts["gamma"], oxg, oyg, sg, rim=(95, 190, 255), rim_strength=0.36, gain=0.98, contrast=1.09,
                grade_tint=(0.99, 1.0, 1.03), shadow=0.10, saturation=1.08)
    paste_craft(img, cuts["alpha"], oxa, oya, sa, rim=(120, 215, 255), rim_strength=0.36, gain=0.97, contrast=1.09,
                grade_tint=(0.99, 1.0, 1.03), shadow=0.10, saturation=1.08)
    paste_craft(img, cuts["beta"], oxb, oyb, sb, rim=(255, 190, 110), rim_strength=0.34, gain=0.99, contrast=1.09,
                grade_tint=(1.02, 1.0, 0.97), shadow=0.10, saturation=1.08)
    # 每机前端的小光点/速度火花
    for (px, py, col, sd) in [(150, 300, (120, 220, 255), 132), (420, 610, (170, 240, 255), 133), (880, 690, (255, 210, 140), 134)]:
        add_dot(img, px, py, 7, col, 0.7)
        add_sparks(img, (px, py), 14, 90, col, sd, 0.5, 34)
    add_sparks(img, (700, 420), 36, 430, (150, 225, 255), 135, 0.45, 36)
    add_sparks(img, (1120, 560), 24, 280, (255, 210, 140), 136, 0.45, 34)
    return finish(img, "hawk_separate")


def card_beta_cannon():
    cut = get_cut("beta")
    img = load_background("space_a")
    add_stars(img, 130, 141)
    add_flare(img, 320, 470, 520, (150, 80, 25), 0.30)
    add_flare(img, 1050, 320, 560, (30, 70, 160), 0.24)
    add_flare(img, 1300, 650, 380, (60, 45, 130), 0.18)
    s, ox, oy = 1.95, 470, 238
    to = lambda x, y: (ox + x * s, oy + y * s)
    # 三发橙白激光，从 β 机前缘向左扇出
    beams = [((10, 106), (-40, 388), 10, 36, 0.90), ((9, 126), (-40, 520), 8, 26, 0.82), ((22, 148), (-40, 648), 6, 18, 0.74)]
    for (a, b, w0, w1, st) in beams:
        p0, p1 = to(*a), b
        add_beam(img, p0, p1, w0, w1, core=(255, 252, 240), glow=(255, 140, 40), strength=st, outer=38, mid=11, inner=2.4)
    add_flare(img, 30, 470, 200, (255, 160, 70), 0.24)
    add_flare(img, 20, 600, 130, (255, 150, 60), 0.16)
    # 机体后方的暖色速度线
    rng = np.random.default_rng(142)
    for i in range(8):
        yy = rng.uniform(300, 640)
        add_beam(img, (rng.uniform(1230, 1380), yy), (1500, yy - rng.uniform(4, 24)), 2, 10, core=(255, 230, 180), glow=(255, 140, 50), strength=0.28, outer=14, mid=5, inner=1)
    paste_craft(img, cut, ox, oy, s, rim=(255, 180, 95), rim_strength=0.34, gain=0.98, contrast=1.09,
                grade_tint=(1.0, 1.0, 0.995), shadow=0.10, saturation=1.10)
    # 射击口（机体前缘）闪光
    for (a, b, w0, w1, st) in beams:
        p = to(*a)
        add_flare(img, p[0], p[1], 46, (255, 235, 190), 0.72, 2.0)
        add_cross(img, p[0], p[1], 46, 3, (255, 240, 205), 0.36)
    add_flare(img, 46, 470, 120, (255, 232, 190), 0.34)
    add_sparks(img, (60, 470), 34, 240, (255, 190, 95), 143, 0.62, 50)
    add_sparks(img, to(12, 125), 20, 160, (255, 220, 160), 144, 0.5, 38)
    return finish(img, "hawk_beta_cannon")


def card_gamma_rocket():
    cut = get_cut("gamma")
    img = load_background("space_b")
    add_stars(img, 140, 151)
    add_flare(img, 300, 520, 520, (150, 78, 26), 0.30)
    add_flare(img, 1050, 330, 580, (40, 55, 150), 0.24)
    add_flare(img, 1330, 650, 380, (110, 60, 25), 0.16)
    s, ox, oy = 2.12, 310, 152
    to = lambda x, y: (ox + x * s, oy + y * s)
    overlay = new_overlay()
    # 火箭弹：自 γ 机翼下方向左下方齐射（简化发光弹体，不代表官设单体精细弹形）
    rockets = [
        ((150, 560), 203, 62, 21, 250, 0.82),
        ((268, 636), 200, 54, 18, 225, 0.78),
        ((392, 700), 197, 48, 16, 200, 0.74),
        ((84, 672), 208, 44, 15, 190, 0.70),
        ((470, 606), 194, 40, 14, 175, 0.66),
    ]
    for (head, ang, bl, bw, tl, st) in rockets:
        add_missile(img, overlay, head, ang, bl, bw, tl, st)
    composite_overlay(img, overlay)
    # 发射闪光（机翼下沿，被机体遮挡一部分）
    for (a, b) in [((300, 170), (350, 205)), ((250, 190), (300, 215))]:
        p = to(*a)
        add_flare(img, p[0], p[1], 92, (255, 190, 100), 0.62, 2.0)
    paste_craft(img, cut, ox, oy, s, rim=(255, 185, 100), rim_strength=0.34, gain=0.98, contrast=1.09,
                grade_tint=(1.02, 1.0, 0.97), shadow=0.10, saturation=1.08)
    # 弹头/尾焰高光
    for (head, ang, bl, bw, tl, st) in rockets:
        hx, hy = head
        add_flare(img, hx, hy, 34, (255, 225, 170), 0.75, 2.0)
        add_dot(img, hx, hy, 5, (255, 220, 150), 0.65)
    # 左下冲击：火光 + 装甲碎片
    add_flare(img, 120, 650, 250, (255, 150, 60), 0.34, 2.2)
    ov2 = new_overlay()
    rng = np.random.default_rng(152)
    for i in range(10):
        cx = rng.uniform(40, 360)
        cy = rng.uniform(540, 760)
        add_shard(ov2, (cx, cy), rng.uniform(9, 18), 600 + i, color=(200, 190, 170))
    composite_overlay(img, ov2)
    add_sparks(img, (170, 630), 52, 300, (255, 185, 95), 153, 0.78, 56)
    add_sparks(img, (420, 700), 22, 190, (255, 210, 140), 154, 0.55, 42)
    return finish(img, "hawk_gamma_rocket")


def card_missile():
    cut = get_cut("hawk3u")
    img = load_background("space_b")
    add_stars(img, 140, 161)
    add_flare(img, 320, 560, 560, (30, 120, 90), 0.22)
    add_flare(img, 300, 600, 420, (150, 75, 28), 0.22)
    add_flare(img, 1080, 330, 560, (35, 55, 150), 0.26)
    s, ox, oy = 0.93, 760, 42
    to = lambda x, y: (ox + x * s, oy + y * s)
    overlay = new_overlay()
    # 六枚导弹朝左下扇形齐射（“对所有敌人” + 炙蚀绿雾）
    rockets = [
        ((590, 660), 137, 64, 22, 240, 0.84),
        ((470, 596), 140, 58, 20, 230, 0.80),
        ((680, 742), 133, 58, 20, 220, 0.80),
        ((360, 545), 146, 50, 17, 210, 0.74),
        ((250, 688), 151, 46, 16, 195, 0.70),
        ((146, 590), 155, 42, 15, 185, 0.66),
    ]
    for (head, ang, bl, bw, tl, st) in rockets:
        add_missile(img, overlay, head, ang, bl, bw, tl, st, body=(198, 208, 222), nose=(150, 255, 170),
                    glow=(255, 130, 40), core=(255, 245, 210))
    composite_overlay(img, overlay)
    # 发射口闪光
    for (mx, my) in [to(185, 455), to(295, 540), to(180, 500), to(300, 590)]:
        add_flare(img, mx, my, 70, (255, 200, 115), 0.62, 2.0)
    paste_craft(img, cut, ox, oy, s, rim=(255, 180, 95), rim_strength=0.34, gain=0.98, contrast=1.09,
                grade_tint=(1.02, 1.01, 0.97), shadow=0.12, saturation=1.08)
    # 导弹头部高光 + 炙蚀绿雾
    for (head, ang, bl, bw, tl, st) in rockets:
        hx, hy = head
        add_flare(img, hx, hy, 32, (210, 255, 200), 0.72, 2.0)
        add_dot(img, hx, hy, 5, (190, 255, 170), 0.60)
    rng = np.random.default_rng(162)
    for i in range(7):
        cx = rng.uniform(90, 520)
        cy = rng.uniform(560, 770)
        add_flare(img, cx, cy, rng.uniform(70, 150), (40, 220, 120), 0.22, 2.2)
    add_sparks(img, (360, 640), 60, 380, (160, 255, 160), 163, 0.55, 46)
    add_sparks(img, (500, 690), 44, 300, (255, 190, 100), 164, 0.68, 54)
    # 机尾速度光
    add_beam(img, (1090, 650), (1500, 760), 34, 8, core=(200, 230, 255), glow=(70, 110, 210), strength=0.28, outer=26, mid=9, inner=1.4)
    return finish(img, "hawk_missile")


RECIPES = {
    "hawk_alpha_beam": card_alpha_beam,
    "hawk_precision": card_precision,
    "hawk_emerium": card_emerium,
    "hawk_high_laser": card_high_laser,
    "hawk_separate": card_separate,
    "hawk_beta_cannon": card_beta_cannon,
    "hawk_gamma_rocket": card_gamma_rocket,
    "hawk_missile": card_missile,
}


def main():
    args = sys.argv[1:]
    preview = "--preview" in args
    PREVIEW_MODE["preview"] = preview
    only = None
    if "--only" in args:
        only = args[args.index("--only") + 1].split(",")
    # 确保抠图存在
    need = []
    if not only:
        need = None
    else:
        need = only
    if not all((CUT_DIR / f"cut_{k}.png").exists() for k in ("hawk1", "alpha", "beta", "gamma", "hawk2", "hawk3", "hawk3u")):
        hawk_cut.extract_all(need)
    for cid in CARD_IDS:
        if only and cid not in only:
            continue
        print("compose", cid)
        RECIPES[cid]()


if __name__ == "__main__":
    main()
