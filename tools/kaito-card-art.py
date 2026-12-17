"""东马快斗 / DASH：八张机体特有卡卡图（官方商品图抠图 + 程序合成光效）。

机体像素只来自 Bandai 2005「ダッシュマシンシリーズ」官方商品图（Bandai 商品情报页），
只做抠图、等比缩放与整体色调统一，不重绘、不改结构、不改涂装/标志。
背景底图由项目 Z-Image 工作流（fx_zimage_api.json）生成（纯背景，无机体）；
光束、翼刃、导弹、尾焰、电弧、光环等卡面演出为 Pillow/NumPy 程序合成。
最后按项目卡图规格输出 375x200 / RGB PNG / 精确 40 色到 assets/art/cards/。

用法：python tools/kaito-card-art.py [--only id] [--extract]
参考图仅开发期存在（assets/ref/kaito/），生产稿完成后按项目规则清理；
已抽好的 RGBA 抠图缓存于 assets/raw/kaito_cut_<mode>.png（raw 已 gitignore），
所以清理参考图后仍可用缓存抠图重新合成。
"""
import math
import os
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

W, H = 1500, 800
YY, XX = np.mgrid[0:H, 0:W].astype(np.float32)

ROOT = Path(r"D:\ultraroglike")
REF_DIR = ROOT / "assets/ref/kaito"
RAW_DIR = ROOT / "assets/raw"
CARDS_DIR = ROOT / "assets/art/cards"
SAMPLES_DIR = ROOT / "card_art_samples/kaito"

CARD_IDS = [
    "dash_broadside_missiles",
    "dash_ray_wingblade",
    "dash_melee_switch",
    "dash_energy_burst",
    "dash_cutting_blade",
    "dash_attack_switch",
    "dash_ragnarok_missile",
    "dash_final_laser",
]

# 官方 Bandai 商品图（560x560，来源见 card_art_samples/kaito/SOURCES.md）
REF_FILES = {
    "bird1": "bandai_bird1_1.jpg",
    "bird2": "bandai_bird2_1.jpg",
    "bird3": "bandai_bird3_1.jpg",
    "mother": "bandai_mother_1.jpg",
}

# 与 Z-Image 种子对应（tools/kaito-card-bg.mjs 生成）
BG_FILES = {
    "twilight": "kaito_bg_twilight.png",
    "sunset": "kaito_bg_sunset.png",
    "storm": "kaito_bg_storm.png",
    "orbit": "kaito_bg_orbit.png",
    "aurora": "kaito_bg_aurora.png",
}
BG_SEEDS = {"twilight": 20261217, "sunset": 20261218, "storm": 20261219, "orbit": 20261220, "aurora": 20261221}


# ============================================================ cutouts
def _bg_model(arr):
    h, w, _ = arr.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    xn = xx / w * 2 - 1
    yn = yy / h * 2 - 1
    b = 6
    bm = np.zeros((h, w), dtype=bool)
    bm[:b, :] = True
    bm[-b:, :] = True
    bm[:, :b] = True
    bm[:, -b:] = True
    feats = np.stack([np.ones_like(xn), xn, yn, xn * xn, xn * yn, yn * yn], axis=-1)
    X = feats[bm]
    bg = np.zeros_like(arr)
    for c in range(3):
        y = arr[..., c][bm]
        coef, *_ = np.linalg.lstsq(X, y, rcond=None)
        bg[..., c] = feats @ coef
    return bg


def _diffmap(arr, bg):
    return np.max(np.abs(arr - bg), axis=2)


def _label(mask):
    h, w = mask.shape
    lab = np.zeros((h, w), dtype=np.int32)
    comps = []
    cur = 0
    for y in range(h):
        for x in np.nonzero(mask[y])[0]:
            if lab[y, x]:
                continue
            cur += 1
            q = deque([(y, int(x))])
            lab[y, x] = cur
            n = 0
            minx = maxx = int(x)
            miny = maxy = y
            while q:
                cy, cx = q.popleft()
                n += 1
                if cx < minx: minx = cx
                if cx > maxx: maxx = cx
                if cy < miny: miny = cy
                if cy > maxy: maxy = cy
                for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                    if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and lab[ny, nx] == 0:
                        lab[ny, nx] = cur
                        q.append((ny, nx))
            comps.append(dict(id=cur, area=n, bbox=(minx, miny, maxx + 1, maxy + 1)))
    return lab, comps


def _fill_holes(m):
    h, w = m.shape
    inv = ~m
    pad = np.ones((h + 2, w + 2), dtype=bool)
    pad[1:-1, 1:-1] = inv
    seen = np.zeros_like(pad)
    q = deque([(0, 0)])
    seen[0, 0] = True
    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h + 2 and 0 <= nx < w + 2 and pad[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True
                q.append((ny, nx))
    exterior = seen[1:-1, 1:-1]
    return m | (inv & ~exterior)


def _dilate(mask, r=1):
    m = Image.fromarray((mask * 255).astype(np.uint8), "L")
    for _ in range(r):
        m = m.filter(ImageFilter.MaxFilter(3))
    return np.asarray(m) > 127


def _erode(mask, r=1):
    m = Image.fromarray((mask * 255).astype(np.uint8), "L")
    for _ in range(r):
        m = m.filter(ImageFilter.MinFilter(3))
    return np.asarray(m) > 127


def _ctr(c):
    x0, y0, x1, y1 = c["bbox"]
    return ((x0 + x1) / 2, (y0 + y1) / 2)


def extract_mode(name, src, select, th_hi=36, th_lo=24, er=1, grow_steps=3, close_r=1):
    """高置信度（diff>36 后腐蚀 1px）连通域作种子，再在 diff>24 内测地膨胀恢复边缘；填洞。"""
    arr = np.asarray(Image.open(REF_DIR / REF_FILES[src]).convert("RGB")).astype(np.float32)
    d = _diffmap(arr, _bg_model(arr))
    hi = d > th_hi
    seeds = _erode(hi, er) if er else hi
    lab, comps = _label(seeds)
    chosen = [c for c in comps if select(c)]
    assert chosen, f"no component for {name}"
    sel = np.isin(lab, [c["id"] for c in chosen])
    grow = sel.copy()
    for _ in range(grow_steps):
        grow = _dilate(grow, 1) & (d > th_lo)
    grow = _fill_holes(grow)
    if close_r:
        grow = _dilate(grow, close_r)
        grow = _erode(grow, close_r + 1)
        grow = _dilate(grow, 1)
    ys, xs = np.nonzero(grow)
    bb = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
    a = Image.fromarray((_erode(grow, 1) * 255).astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(0.6))
    alpha = np.asarray(a).astype(np.float32) / 255.0
    rgba = np.dstack([arr.astype(np.uint8), (alpha * 255).astype(np.uint8)])
    return Image.fromarray(rgba, "RGBA").crop(bb)


MODE_RULES = {
    "bird1_normal": ("bird1", lambda c: c["bbox"][1] < 50 and c["area"] > 500),
    "bird1_attack": ("bird1", lambda c: c["bbox"][1] > 380 and c["area"] > 100),
    "bird2_attack": ("bird2", lambda c: c["area"] > 8000 and _ctr(c)[1] > 420 and _ctr(c)[0] > 250),
    "bird3_jet": ("bird3", lambda c: c["area"] > 8000 and _ctr(c)[0] < 220 and _ctr(c)[1] < 170),
    "mother_normal": ("mother", lambda c: c["area"] > 8000 and _ctr(c)[1] > 350),
    "mother_bombing": ("mother", lambda c: c["area"] > 8000 and _ctr(c)[1] < 150),
}

CUTS = {}


def prepare_cutouts(force=False):
    for name, (src, select) in MODE_RULES.items():
        cache = RAW_DIR / f"kaito_cut_{name}.png"
        if cache.exists() and not force:
            CUTS[name] = Image.open(cache).convert("RGBA")
        else:
            cut = extract_mode(name, src, select)
            cut.save(cache)
            CUTS[name] = cut
            print("cutout", name, cut.size, "->", cache)


# ============================================================ background
def fit_cover(im):
    s = max(W / im.width, H / im.height)
    nw, nh = int(round(im.width * s)), int(round(im.height * s))
    im = im.resize((nw, nh), Image.LANCZOS)
    l, t = (nw - W) // 2, (nh - H) // 2
    return im.crop((l, t, l + W, t + H))


def load_bg(kind, flip=False, gain=0.90, sat=1.12, con=1.07):
    im = Image.open(RAW_DIR / BG_FILES[kind]).convert("RGB")
    if flip:
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    im = fit_cover(im)
    im = ImageEnhance.Color(im).enhance(sat)
    im = ImageEnhance.Contrast(im).enhance(con)
    arr = np.asarray(im).astype(np.float32) / 255.0
    arr = np.clip(arr * gain, 0, 1)
    return arr


# ============================================================ drawing utils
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


def add_cross(img, cx, cy, length, thickness, color, strength=1.0, ratio=0.55):
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    d.line((cx - length, cy, cx + length, cy), fill=255, width=thickness)
    d.line((cx, cy - length * ratio, cx, cy + length * ratio), fill=255, width=thickness)
    add_mask(img, mask_from_pil(m), color, strength, 4)


def add_rays(img, cx, cy, n, r0, r1, color, strength, seed, width=5, spread=2 * math.pi, angle0=0.0):
    rng = np.random.default_rng(seed)
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    for i in range(n):
        a = angle0 + spread * (i + rng.uniform(-0.25, 0.25)) / n
        ra = r0 * rng.uniform(0.7, 1.3)
        rb = r1 * rng.uniform(0.75, 1.2)
        d.line([(cx + ra * math.cos(a), cy + ra * math.sin(a) * 0.7),
                (cx + rb * math.cos(a), cy + rb * math.sin(a) * 0.7)], fill=255, width=int(width * rng.uniform(0.5, 1.3)))
    add_mask(img, mask_from_pil(m), color, strength, 12)
    add_mask(img, mask_from_pil(m), (255, 255, 255), strength * 0.55, 2.5)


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
             outer=34, mid=10, inner=2.2, outer_strength=0.42, mid_strength=0.55, core_strength=0.90):
    m = quad_mask(p0, p1, w0, w1)
    add_mask(img, m, glow, outer_strength * strength, outer)
    midc = tuple(int(a * 0.55 + b * 0.45) for a, b in zip(core, glow))
    add_mask(img, m, midc, mid_strength * strength, mid)
    add_mask(img, m, core, core_strength * strength, inner)


def add_poly_masks(pts, widths):
    """沿折线按每点宽度生成多边形 mask（用于弧形刃光 / 弧形尾迹）。"""
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    n = len(pts)
    left, right = [], []
    for i, (x, y) in enumerate(pts):
        if i == 0:
            tx, ty = pts[1][0] - x, pts[1][1] - y
        elif i == n - 1:
            tx, ty = x - pts[i - 1][0], y - pts[i - 1][1]
        else:
            tx, ty = pts[i + 1][0] - pts[i - 1][0], pts[i + 1][1] - pts[i - 1][1]
        L = math.hypot(tx, ty) or 1.0
        nx, ny = -ty / L, tx / L
        w = max(0.5, widths[i]) / 2
        left.append((x + nx * w, y + ny * w))
        right.append((x - nx * w, y - ny * w))
    d.polygon(left + right[::-1], fill=255)
    return mask_from_pil(m)


def bezier(p0, ctrl, p1, n=30):
    pts = []
    for i in range(n):
        t = i / (n - 1)
        a = (1 - t) ** 2
        b = 2 * (1 - t) * t
        c = t ** 2
        pts.append((a * p0[0] + b * ctrl[0] + c * p1[0], a * p0[1] + b * ctrl[1] + c * p1[1]))
    return pts


def add_crescent(img, p0, ctrl, p1, w_start, w_end, glow=(60, 200, 255), core=(255, 255, 255),
                 strength=1.0, outer=22, mid=7, core_blur=1.3, n=34, taper=0.72, core_scale=0.30,
                 outer_strength=0.50, mid_strength=0.66, core_strength=0.95):
    """弧形刃光：沿二次贝塞尔曲线生成由细到宽再收尖的镰形光刃，带外晕/中层/白热芯。"""
    pts = bezier(p0, ctrl, p1, n)
    widths = []
    for i in range(n):
        t = i / (n - 1)
        base = w_start * (1 - t) + w_end * t
        prof = 0.28 + 0.72 * (math.sin(math.pi * (0.04 + 0.90 * t)) ** taper)
        widths.append(max(0.8, base * prof))
    m = add_poly_masks(pts, widths)
    add_mask(img, m, glow, outer_strength * strength, outer)
    midc = tuple(int(a * 0.50 + b * 0.50) for a, b in zip(core, glow))
    add_mask(img, m, midc, mid_strength * strength, mid)
    mc = add_poly_masks(pts, [w * core_scale + 0.8 for w in widths])
    add_mask(img, mc, core, core_strength * strength, core_blur)
    return pts


def add_arc(img, p0, p1, color, seed, width=5, strength=0.8, jag=26, segments=14, blur_r=3, core=(240, 250, 255)):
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
    d2.line([(float(x), float(y)) for x, y in pts], fill=255, width=max(1, width // 3), joint="curve")
    add_mask(img, mask_from_pil(m2), core, strength * 0.85, 0.6)


def add_ring(img, cx, cy, rx, ry, color, strength, width=5, blur_r=3, core=None):
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), outline=255, width=width)
    add_mask(img, mask_from_pil(m), color, strength, blur_r)
    if core:
        m2 = Image.new("L", (W, H), 0)
        d2 = ImageDraw.Draw(m2)
        d2.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), outline=255, width=max(1, width // 3))
        add_mask(img, mask_from_pil(m2), core, strength * 0.8, 1.5)


def add_ring_seg(img, cx, cy, rx, ry, a0, a1, width, color, strength, blur_r=4, core=None, core_scale=0.35):
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    d.arc((cx - rx, cy - ry, cx + rx, cy + ry), start=a0, end=a1, fill=255, width=width)
    add_mask(img, mask_from_pil(m), color, strength, blur_r)
    if core:
        m2 = Image.new("L", (W, H), 0)
        d2 = ImageDraw.Draw(m2)
        d2.arc((cx - rx, cy - ry, cx + rx, cy + ry), start=a0, end=a1, fill=255, width=max(1, int(width * core_scale)))
        add_mask(img, mask_from_pil(m2), core, strength * 0.85, 1.6)


def add_sparks(img, center, n, spread, color, seed, intensity=0.9, length=55, width=(2, 5)):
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
        d.line([(x, y), (x + L * math.cos(ang2), y + L * math.sin(ang2))], fill=255, width=int(rng.integers(width[0], width[1])))
    add_mask(img, mask_from_pil(m), color, intensity, 4)
    add_mask(img, mask_from_pil(m), (255, 250, 235), intensity * 0.7, 1)


def new_overlay():
    return Image.new("RGBA", (W, H), (0, 0, 0, 0))


def composite_overlay(img, overlay):
    a = np.asarray(overlay).astype(np.float32) / 255.0
    alpha = a[..., 3:4]
    img[:] = img * (1 - alpha) + a[..., :3] * alpha


def paste_craft(img, cut, ox, oy, scale, rim=(100, 170, 255), rim_strength=0.34, grade_tint=(0.98, 0.99, 1.04),
                contrast=1.05, gain=0.99, rim_outer=24, rim_inner=8):
    """贴入官方机体抠图：只做整体对比/明暗/色调统一 + 轮廓光；不改结构、涂装、标志。"""
    w, h = int(round(cut.width * scale)), int(round(cut.height * scale))
    craft = cut.resize((w, h), Image.LANCZOS)
    arr = np.asarray(craft).astype(np.float32) / 255.0
    rgb = arr[..., :3]
    rgb = np.clip((rgb - 0.5) * contrast + 0.5, 0, 1) * gain * np.array(grade_tint, dtype=np.float32)
    alpha = arr[..., 3]
    full = np.zeros((H, W), dtype=np.float32)
    full[oy:oy + h, ox:ox + w] = alpha
    glow = blur_mask(full, rim_outer)
    glow2 = blur_mask(full, rim_inner)
    add_mask(img, glow, rim, rim_strength)
    add_mask(img, glow2, rim, rim_strength * 0.45)
    reg = img[oy:oy + h, ox:ox + w]
    img[oy:oy + h, ox:ox + w] = reg * (1 - alpha[..., None]) + np.clip(rgb, 0, 1) * alpha[..., None]
    return lambda x, y: (ox + x * scale, oy + y * scale)


def add_speed_lines(img, y_lo, y_hi, n, color, seed, strength=0.26, x_lo=80, x_hi=1500, width=(2, 8), length=(160, 420),
                    tilt=-0.03, spread=0.05):
    rng = np.random.default_rng(seed)
    for _ in range(n):
        y = rng.uniform(y_lo, y_hi)
        x0 = rng.uniform(x_lo, x_hi)
        L = rng.uniform(*length)
        a = tilt + rng.uniform(-spread, spread)
        x1 = x0 - L
        y1 = y + a * L
        w0 = rng.uniform(*width)
        add_beam(img, (x1, y1), (x0, y), w0 * 0.3, w0, core=(255, 255, 255), glow=color,
                 strength=strength * rng.uniform(0.6, 1.2), outer=10, mid=4, inner=1.2,
                 outer_strength=0.5, mid_strength=0.5, core_strength=0.55)


def add_exhaust(img, cx, cy, ang_deg, length, width, color=(255, 150, 60), core=(255, 250, 220), strength=0.8):
    a = math.radians(ang_deg)
    p1 = (cx + length * math.cos(a), cy + length * math.sin(a))
    add_beam(img, (cx, cy), p1, width * 0.8, width * 0.15, core=core, glow=color, strength=strength,
             outer=22, mid=7, inner=1.6, outer_strength=0.48, mid_strength=0.62, core_strength=0.85)
    add_flare(img, cx, cy, width * 2.6, color, strength * 0.75, 2.1)


def add_missile(img, overlay, launch, head, ctrl, body_len=82, body_w=20, flame_len=120,
                trail_w=22, trail_strength=0.82, flame=(255, 150, 60), nose=(255, 120, 50),
                body=(198, 208, 226), dim=1.0, trail_n=0.86):
    """带弧形尾迹的导弹：尾迹/尾焰写进 img（光），弹体写进 overlay（RGBA 简化弹形，卡面演出）。"""
    a_pts = bezier(launch, ctrl, head, 32)
    # soft smoke/glow trail
    seg = a_pts[: int(len(a_pts) * trail_n)]
    trail_pts = seg
    widths = []
    nn = len(trail_pts)
    for i in range(nn):
        t = i / (nn - 1)
        widths.append(3.0 + trail_w * (t ** 1.3))
    m = add_poly_masks(trail_pts, widths)
    add_mask(img, m, flame, 0.42 * trail_strength * dim, 16)
    add_mask(img, m, (255, 220, 160), 0.36 * trail_strength * dim, 7)
    add_mask(img, add_poly_masks(trail_pts, [max(1.2, w * 0.24) for w in widths]), (255, 250, 230), 0.72 * trail_strength * dim, 2.0)

    # tangent at head (flying direction)
    hx, hy = a_pts[-1]
    bx, by = a_pts[-4]
    dx, dy = hx - bx, hy - by
    L = math.hypot(dx, dy) or 1.0
    ux, uy = dx / L, dy / L
    px, py = -uy, ux
    base = (hx - ux * body_len, hy - uy * body_len)

    # exhaust flame (behind base) into img
    ex_end = (base[0] - ux * flame_len, base[1] - uy * flame_len)
    add_beam(img, ex_end, base, body_w * 0.20, body_w * 0.92, core=(255, 250, 225), glow=flame, strength=0.95 * dim,
             outer=24, mid=8, inner=2.0, outer_strength=0.52, mid_strength=0.68, core_strength=0.95)
    add_flare(img, base[0], base[1], body_w * 2.4, (255, 215, 150), 0.85 * dim, 2.0)
    add_flare(img, ex_end[0], ex_end[1], body_w * 2.0, flame, 0.45 * dim, 2.4)

    # missile body into overlay
    d = ImageDraw.Draw(overlay, "RGBA")
    def P(t, s):
        # t along body from base(0) to head(1), s lateral (-0.5..0.5)
        return (base[0] + ux * body_len * t + px * body_w * s, base[1] + uy * body_len * t + py * body_w * s)
    # main body polygon
    d.polygon([P(0.0, 0.42), P(0.12, 0.5), P(0.62, 0.5), P(0.82, 0.36), P(1.0, 0.0),
               P(0.82, -0.36), P(0.62, -0.5), P(0.12, -0.5), P(0.0, -0.42)], fill=tuple(body) + (255,),
              outline=(22, 28, 48, 235), width=max(1, int(body_w * 0.09)))
    # nose cone
    d.polygon([P(0.66, 0.5), P(0.84, 0.34), P(1.0, 0.0), P(0.84, -0.34), P(0.66, -0.5)], fill=tuple(nose) + (255,),
              outline=(22, 28, 48, 235), width=max(1, int(body_w * 0.09)))
    # red/heat band
    d.polygon([P(0.14, 0.5), P(0.22, 0.5), P(0.22, -0.5), P(0.14, -0.5)], fill=(220, 70, 55, 255))
    # fins
    for sgn in (-1, 1):
        d.polygon([P(0.02, 0.42 * sgn), P(-0.14, 0.98 * sgn), P(0.22, 0.46 * sgn)], fill=(150, 162, 182, 255))
    # highlight strip
    d.line([P(0.16, 0.24), P(0.62, 0.24)], fill=(250, 252, 255, 230), width=max(1, int(body_w * 0.10)))
    # tip glint
    add_flare(img, hx, hy, body_w * 1.25, (255, 245, 220), 0.55 * dim, 2.2)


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
    p0, p1 = pts[0], pts[1]
    d.polygon([p0, p1, center], fill=(230, 240, 255, 255))


# ============================================================ finishing
def finish(img, card_id, darken=1.0):
    arr = np.clip(img * darken, 0, 1)
    arr = np.clip((arr - 0.008) * 1.045, 0, 1)
    r2 = ((XX - W / 2) / (W * 0.62)) ** 2 + ((YY - H / 2) / (H * 0.62)) ** 2
    vig = np.clip(1.0 - 0.24 * np.clip(r2 - 0.55, 0, 1), 0, 1)
    arr = arr * vig[..., None]
    master = Image.fromarray((np.clip(arr, 0, 1) * 255 + 0.5).astype(np.uint8), "RGB")
    master.save(RAW_DIR / f"kaito_card_{card_id}_master.png")
    small = master.resize((375, 200), Image.BOX)
    small = ImageEnhance.Color(small).enhance(1.12)
    small = ImageEnhance.Contrast(small).enhance(1.06)
    q = small.quantize(colors=40, method=Image.MEDIANCUT).convert("RGB")
    q.save(CARDS_DIR / f"{card_id}.png", "PNG")
    colors = len(q.getcolors(maxcolors=100000))
    print(f"[final] {card_id}: {q.size[0]}x{q.size[1]} {q.mode} colors={colors}")
    assert q.size == (375, 200) and q.mode == "RGB" and colors == 40, (card_id, q.size, q.mode, colors)
    return q


# ============================================================ card recipes
# 各机体抠图原始尺寸（局部坐标见 recipes 内注释）：
#   bird1_normal 380x216 | bird1_attack 274x149 | bird2_attack 359x176
#   bird3_jet 291x189 | mother_normal 348x279 | mother_bombing 450x205


def card_broadside_missiles():
    """DASH飞鸟3号（喷气/飞行模式）两舷导弹齐射：上、下两舷导弹荚舱各 3 枚。"""
    img = load_bg("twilight", flip=False, gain=0.92)
    add_flare(img, 330, 420, 520, (255, 170, 90), 0.16)
    add_speed_lines(img, 120, 690, 16, (255, 210, 150), 101, strength=0.30, width=(2, 9), length=(200, 520), tilt=0.06)

    s, ox, oy = 2.55, 640, 150
    to = lambda x, y: (ox + x * s, oy + y * s)
    # 两舷导弹：上舷（画面左上侧荚舱）三枚；下舷（画面右下侧荚舱）三枚
    up_launch = to(52, 108)
    lo_launch = to(196, 152)

    ov = new_overlay()
    # upper flank: 3 missiles fanning forward-left from the upper side pod
    up = [
        (dict(head=(530, 306), ctrl=(680, 392), body_len=92, body_w=22, flame_len=140, trail_w=25, dim=1.0)),
        (dict(head=(382, 350), ctrl=(575, 420), body_len=84, body_w=20, flame_len=120, trail_w=22, dim=0.94)),
        (dict(head=(236, 398), ctrl=(470, 448), body_len=74, body_w=18, flame_len=102, trail_w=19, dim=0.86)),
    ]
    for i, m in enumerate(up):
        add_missile(img, ov, up_launch, m["head"], m["ctrl"], body_len=m["body_len"], body_w=m["body_w"],
                    flame_len=m["flame_len"], trail_w=m["trail_w"], dim=m["dim"], trail_strength=0.86)
    # lower flank: 3 missiles fanning forward-left from the lower side pod
    lo = [
        (dict(head=(900, 606), ctrl=(1030, 572), body_len=90, body_w=22, flame_len=136, trail_w=24, dim=1.0)),
        (dict(head=(742, 646), ctrl=(905, 622), body_len=82, body_w=20, flame_len=118, trail_w=21, dim=0.94)),
        (dict(head=(578, 676), ctrl=(800, 672), body_len=72, body_w=18, flame_len=100, trail_w=18, dim=0.86)),
    ]
    for i, m in enumerate(lo):
        add_missile(img, ov, lo_launch, m["head"], m["ctrl"], body_len=m["body_len"], body_w=m["body_w"],
                    flame_len=m["flame_len"], trail_w=m["trail_w"], dim=m["dim"], trail_strength=0.86)

    # tail thruster flames (behind craft)
    for (lx, ly, ang, ln, wd) in [(275, 68, 8, 150, 34), (262, 106, 14, 130, 30)]:
        tx, ty = to(lx, ly)
        add_exhaust(img, tx, ty, ang, ln, wd, color=(255, 170, 80), strength=0.65)

    paste_craft(img, CUTS["bird3_jet"], ox, oy, s, rim=(255, 185, 95), rim_strength=0.55, gain=1.10, contrast=1.07,
                grade_tint=(1.02, 1.0, 0.97))
    composite_overlay(img, ov)

    # muzzle flashes at both side pods (drawn after craft, on the pods)
    for (lx, ly, rad) in [(50, 106, 66), (194, 151, 70)]:
        mx, my = to(lx, ly)
        add_flare(img, mx, my, rad, (255, 210, 130), 0.80, 2.0)
        add_cross(img, mx, my, 52, 3, (255, 235, 200), 0.34)

    # 远处弹道末端的薄光（不遮挡弹体，强化“两舷齐射”纵深）
    add_flare(img, 54, 322, 96, (255, 185, 110), 0.26, 2.3)
    add_flare(img, 56, 548, 88, (255, 180, 100), 0.22, 2.3)
    add_sparks(img, (130, 340), 28, 210, (255, 210, 140), 111, 0.48, 38)
    add_sparks(img, (360, 690), 30, 240, (255, 210, 140), 112, 0.46, 40)
    add_sparks(img, (980, 430), 26, 170, (255, 225, 170), 113, 0.45, 30)
    return finish(img, "dash_broadside_missiles")


def card_ray_wingblade():
    """DASH飞鸟2号（攻击/必杀模式）主翼翼尖放出双道切割光刃（ウイングブレード）。"""
    img = load_bg("sunset", flip=False, gain=0.90)
    # 落日方向（左侧）压暗一点，让青白光刃更跳
    add_flare(img, 1080, 360, 620, (40, 20, 80), 0.14, 1.2)
    add_speed_lines(img, 150, 720, 14, (255, 185, 150), 203, strength=0.26, width=(2, 8), length=(180, 440), tilt=-0.04)

    s, ox, oy = 2.45, 590, 280
    to = lambda x, y: (ox + x * s, oy + y * s)
    tip_up = to(10, 137)      # 上侧前伸长翼尖
    tip_lo = to(58, 170)      # 下侧前伸长翼尖

    # 背后能量先铺一层冷色辉光
    add_flare(img, 520, 360, 420, (40, 170, 255), 0.22)

    # 两道镰形翼刃（先画，机体会盖住刃根，形成“从翼尖射出”的层次）
    add_crescent(img, tip_up, (470, 300), (96, 178), 58, 14, glow=(40, 190, 255), core=(250, 255, 255),
                 strength=1.0, outer=24, mid=8, core_blur=1.4)
    add_crescent(img, tip_lo, (660, 470), (92, 700), 62, 16, glow=(40, 190, 255), core=(250, 255, 255),
                 strength=1.0, outer=24, mid=8, core_blur=1.4)
    # 细一些的伴生切割线（射线感）
    add_crescent(img, tip_up, (500, 250), (170, 150), 16, 4, glow=(255, 150, 170), core=(255, 250, 250),
                 strength=0.62, outer=14, mid=5, core_blur=1.2)
    add_crescent(img, tip_lo, (690, 520), (150, 724), 18, 4, glow=(255, 150, 170), core=(255, 250, 250),
                 strength=0.62, outer=14, mid=5, core_blur=1.2)

    # engine thrust (rear, right side)
    for (lx, ly, ang, ln, wd) in [(335, 95, -6, 130, 26), (345, 120, -2, 110, 22)]:
        tx, ty = to(lx, ly)
        add_exhaust(img, tx, ty, ang, ln, wd, color=(90, 190, 255), core=(240, 250, 255), strength=0.55)

    paste_craft(img, CUTS["bird2_attack"], ox, oy, s, rim=(110, 220, 255), rim_strength=0.60, gain=1.10, contrast=1.08,
                grade_tint=(0.98, 1.0, 1.06))
    composite_overlay(img, ov := new_overlay())  # no overlay bodies

    # 翼尖发光节点 + 末端爆点
    for (mx, my, rad) in [(tip_up[0], tip_up[1], 80), (tip_lo[0], tip_lo[1], 84)]:
        add_flare(img, mx, my, rad, (170, 235, 255), 0.95, 2.0)
        add_cross(img, mx, my, 62, 3, (225, 248, 255), 0.45)
    for (ex, ey, rad) in [(96, 178, 170), (92, 700, 170)]:
        add_flare(img, ex, ey, rad, (120, 225, 255), 0.60, 2.2)
        add_flare(img, ex, ey, rad * 0.45, (255, 250, 240), 0.50, 2.0)
        add_cross(img, ex, ey, 86, 4, (235, 250, 255), 0.44)
    # 被切开的碎光/火花
    add_sparks(img, (300, 360), 36, 260, (150, 235, 255), 213, 0.55, 46)
    add_sparks(img, (330, 660), 36, 260, (150, 235, 255), 214, 0.55, 46)
    add_sparks(img, (100, 180), 22, 150, (255, 240, 210), 215, 0.55, 36)
    for i, (cx, cy) in enumerate([(420, 470), (520, 560), (300, 520), (610, 400), (250, 610), (760, 660)]):
        add_flare(img, cx, cy, 34, (190, 240, 255), 0.45, 2.2)
    return finish(img, "dash_ray_wingblade")


def card_melee_switch():
    """技能：DASH飞鸟1号切入近战（攻击/必杀模式）。机体换形 + 翼尖刃光点火 + 环形脉冲。"""
    img = load_bg("aurora", flip=False, gain=0.90)
    # 暖色能量场（与极光紫青形成冷暖对比）
    add_flare(img, 990, 440, 620, (255, 110, 60), 0.15, 1.6)
    add_flare(img, 720, 420, 420, (255, 170, 90), 0.09, 1.8)
    add_rays(img, 980, 450, 26, 260, 900, (255, 150, 90), 0.20, 301, width=7)

    s, ox, oy = 3.20, 560, 205
    to = lambda x, y: (ox + x * s, oy + y * s)
    tip_l = to(15, 28)       # 左上翼尖
    tip_r = to(262, 128)     # 右下翼尖

    # 环形脉冲（模式切换感应）
    add_ring(img, 980, 450, 510, 255, (255, 200, 130), 0.50, 10, 5, core=(255, 245, 220))
    add_ring(img, 980, 450, 585, 295, (105, 230, 255), 0.36, 7, 6, core=(220, 250, 255))
    add_ring(img, 980, 450, 430, 212, (255, 150, 90), 0.30, 6, 5)
    for i, (a0, a1, rr) in enumerate([(200, 262, 520), (20, 82, 520), (130, 172, 600), (300, 342, 600)]):
        add_ring_seg(img, 980, 450, rr, rr * 0.50, a0, a1, 9, (140, 240, 255), 0.65, 5, core=(255, 255, 255))
        add_ring_seg(img, 980, 450, rr * 0.86, rr * 0.43, a0 + 8, a1 - 8, 6, (255, 235, 200), 0.55, 4, core=(255, 255, 255))

    # 翼尖点火：两段短刃光（尚未完全放出，表现“切换完成、刃已就绪”）
    add_crescent(img, tip_l, (470, 250), (395, 232), 46, 16, glow=(255, 165, 70), core=(255, 252, 235),
                 strength=0.95, outer=22, mid=7, core_blur=1.4)
    add_crescent(img, tip_r, (1200, 690), (1105, 728), 48, 16, glow=(255, 165, 70), core=(255, 252, 235),
                 strength=0.92, outer=22, mid=7, core_blur=1.4)

    # 背后速度线（切入动作）
    add_speed_lines(img, 150, 700, 18, (255, 200, 150), 311, strength=0.30, width=(2, 9), length=(200, 500), tilt=0.03)

    paste_craft(img, CUTS["bird1_attack"], ox, oy, s, rim=(255, 200, 130), rim_strength=0.48, gain=1.09, contrast=1.09,
                grade_tint=(1.01, 1.0, 0.99))
    composite_overlay(img, new_overlay())

    # 翼尖能量节点 + 电弧
    add_flare(img, tip_l[0], tip_l[1], 84, (255, 235, 190), 0.88, 2.0)
    add_cross(img, tip_l[0], tip_l[1], 74, 3, (255, 250, 235), 0.50)
    add_flare(img, tip_r[0], tip_r[1], 86, (255, 235, 190), 0.88, 2.0)
    add_cross(img, tip_r[0], tip_r[1], 74, 3, (255, 250, 235), 0.50)
    add_arc(img, (tip_l[0] - 160, 150), (tip_l[0] + 20, tip_l[1] - 10), (130, 225, 255), 321, width=5, strength=0.65, jag=34, segments=10)
    add_arc(img, (tip_l[0] - 80, 330), tip_l, (255, 220, 160), 322, width=4, strength=0.60, jag=26, segments=9)
    add_arc(img, (1150, 560), tip_r, (255, 220, 160), 323, width=5, strength=0.62, jag=30, segments=10)
    add_arc(img, (1420, 520), (tip_r[0] + 20, tip_r[1] - 10), (130, 225, 255), 324, width=4, strength=0.60, jag=26, segments=9)
    add_sparks(img, (720, 420), 34, 260, (255, 225, 180), 331, 0.55, 44)
    add_sparks(img, (1150, 560), 34, 240, (255, 225, 180), 332, 0.55, 44)
    add_sparks(img, (980, 450), 40, 420, (150, 235, 255), 333, 0.44, 38)
    return finish(img, "dash_melee_switch")


def card_energy_burst():
    """DASH飞鸟1号（通常模式）放出的能量波爆击（对应官方“ブレイクショット”能量波）。"""
    img = load_bg("twilight", flip=False, gain=0.90)
    add_flare(img, 330, 490, 560, (50, 140, 255), 0.28, 1.6)
    add_speed_lines(img, 160, 680, 14, (160, 220, 255), 401, strength=0.26, width=(2, 8), length=(180, 440), tilt=0.02)

    s, ox, oy = 2.45, 560, 115
    to = lambda x, y: (ox + x * s, oy + y * s)
    nose = to(10, 172)         # 机首
    emitter = (to(34, 160)[0], to(34, 160)[1])

    # 能量波：从机首向左推进的同心波前（宽弧 + 中央锥形能量）
    ox_c, oy_c = 770, 500
    for i, (rr, thick, st, col) in enumerate([(300, 46, 0.72, (100, 200, 255)), (420, 40, 0.58, (80, 180, 255)),
                                              (545, 34, 0.46, (70, 160, 255)), (675, 28, 0.34, (60, 140, 255))]):
        add_ring_seg(img, ox_c, oy_c, rr, rr * 0.60, 138, 222, thick, col, st, 14, core=(235, 250, 255))
        add_ring_seg(img, ox_c, oy_c, rr, rr * 0.60, 150, 210, max(4, thick // 4), (255, 255, 255), st * 0.9, 4)
    # 中央能量锥（宽光束）
    add_beam(img, (emitter[0] - 20, emitter[1] - 4), (-70, 470), 38, 178, core=(255, 255, 255), glow=(65, 160, 255),
             strength=0.92, outer=46, mid=14, inner=3.0)
    add_beam(img, (emitter[0] - 90, emitter[1] - 4), (-40, 478), 22, 92, core=(240, 252, 255), glow=(130, 220, 255),
             strength=0.72, outer=26, mid=9, inner=2.2)

    # 机尾推进（右后）
    for (lx, ly, ang, ln, wd) in [(300, 90, -6, 140, 26), (300, 122, 0, 120, 24)]:
        tx, ty = to(lx, ly)
        add_exhaust(img, tx, ty, ang, ln, wd, color=(90, 180, 255), core=(235, 250, 255), strength=0.55)

    paste_craft(img, CUTS["bird1_normal"], ox, oy, s, rim=(120, 210, 255), rim_strength=0.58, gain=1.12, contrast=1.09,
                grade_tint=(0.99, 1.0, 1.05))
    composite_overlay(img, new_overlay())

    # 机首发射点 + 左侧主爆点
    add_flare(img, emitter[0], emitter[1], 118, (180, 235, 255), 0.82, 2.0)
    add_cross(img, emitter[0], emitter[1], 104, 4, (235, 250, 255), 0.44)
    add_sparks(img, emitter, 36, 210, (170, 230, 255), 411, 0.55, 46)
    add_flare(img, 34, 486, 300, (160, 225, 255), 0.48, 2.2)
    add_flare(img, 34, 486, 130, (255, 255, 250), 0.40, 2.0)
    add_cross(img, 34, 486, 200, 5, (240, 250, 255), 0.40)
    add_ring(img, 150, 490, 250, 165, (140, 230, 255), 0.34, 8, 5, core=(245, 252, 255))
    add_ring(img, 150, 490, 330, 218, (100, 200, 255), 0.24, 6, 6)
    for i, (cx, cy) in enumerate([(240, 320), (300, 660), (480, 250), (520, 690), (600, 480)]):
        add_flare(img, cx, cy, 46, (170, 235, 255), 0.42, 2.2)
    add_arc(img, (620, 360), (480, 300), (150, 230, 255), 421, width=5, strength=0.55, jag=36, segments=10)
    add_arc(img, (620, 650), (470, 690), (150, 230, 255), 422, width=5, strength=0.55, jag=36, segments=10)
    add_sparks(img, (200, 480), 46, 320, (170, 235, 255), 412, 0.55, 52)
    add_sparks(img, (430, 430), 26, 260, (230, 248, 255), 413, 0.5, 40)
    return finish(img, "dash_energy_burst")


def card_cutting_blade():
    """DASH飞鸟1号（攻击/必杀模式）翼尖放飞两道切割光线翼片（ウイングブレード）。"""
    img = load_bg("twilight", flip=True, gain=0.90)
    add_flare(img, 560, 430, 540, (255, 170, 80), 0.20, 1.7)
    add_speed_lines(img, 160, 720, 16, (255, 205, 140), 503, strength=0.28, width=(2, 8), length=(180, 460), tilt=0.03)

    s, ox, oy = 3.0, 610, 280
    to = lambda x, y: (ox + x * s, oy + y * s)
    tip_l = to(15, 28)      # 左上主翼尖
    tip_r = to(262, 128)    # 右下主翼尖

    # 两道金白色镰形光刃（先画，机体盖住根）
    add_crescent(img, tip_l, (430, 235), (85, 150), 56, 14, glow=(255, 170, 60), core=(255, 253, 235),
                 strength=1.0, outer=24, mid=8, core_blur=1.4)
    add_crescent(img, tip_r, (880, 700), (70, 585), 60, 16, glow=(255, 170, 60), core=(255, 253, 235),
                 strength=1.0, outer=24, mid=8, core_blur=1.4)
    add_crescent(img, tip_l, (480, 190), (180, 110), 18, 4, glow=(255, 110, 80), core=(255, 250, 240),
                 strength=0.62, outer=14, mid=5, core_blur=1.2)
    add_crescent(img, tip_r, (920, 740), (170, 600), 18, 4, glow=(255, 110, 80), core=(255, 250, 240),
                 strength=0.62, outer=14, mid=5, core_blur=1.2)

    # 尾部推进
    for (lx, ly, ang, ln, wd) in [(300, 95, 4, 130, 26), (300, 125, 8, 110, 22)]:
        tx, ty = to(lx, ly)
        add_exhaust(img, tx, ty, ang, ln, wd, color=(255, 175, 85), core=(255, 250, 230), strength=0.60)

    paste_craft(img, CUTS["bird1_attack"], ox, oy, s, rim=(255, 195, 110), rim_strength=0.58, gain=1.12, contrast=1.09,
                grade_tint=(1.01, 1.0, 0.98))
    composite_overlay(img, new_overlay())

    # 翼尖节点 + 远端爆点
    for (mx, my, rad) in [(tip_l[0], tip_l[1], 84), (tip_r[0], tip_r[1], 88)]:
        add_flare(img, mx, my, rad, (255, 230, 170), 0.95, 2.0)
        add_cross(img, mx, my, 64, 3, (255, 250, 235), 0.46)
    for (ex, ey, rad) in [(85, 150, 170), (70, 585, 170)]:
        add_flare(img, ex, ey, rad, (255, 200, 110), 0.62, 2.2)
        add_flare(img, ex, ey, rad * 0.45, (255, 252, 240), 0.52, 2.0)
        add_cross(img, ex, ey, 88, 4, (255, 250, 235), 0.44)
    add_sparks(img, (300, 300), 38, 270, (255, 215, 140), 513, 0.58, 48)
    add_sparks(img, (380, 610), 38, 280, (255, 215, 140), 514, 0.58, 48)
    add_sparks(img, (90, 150), 24, 150, (255, 245, 215), 515, 0.55, 36)
    for i, (cx, cy) in enumerate([(390, 390), (480, 560), (270, 490), (610, 330), (240, 660), (760, 710)]):
        add_flare(img, cx, cy, 34, (255, 230, 170), 0.46, 2.2)
    return finish(img, "dash_cutting_blade")


def card_attack_switch():
    """技能：DASH母舰由巡航形态切到攻击/爆击模式。攻击模式机体 + 展开感应环 + 舱内充能。"""
    img = load_bg("storm", flip=False, gain=1.07)
    add_flare(img, 890, 430, 680, (255, 95, 45), 0.28, 1.7)
    add_flare(img, 1100, 390, 480, (255, 170, 80), 0.20, 1.8)
    add_rays(img, 980, 430, 28, 300, 980, (255, 150, 90), 0.28, 601, width=8)

    s, ox, oy = 2.40, 420, 150
    to = lambda x, y: (ox + x * s, oy + y * s)
    bay = to(105, 150)     # 前部开启舱/炮口（充能汇聚点）

    # 感应环 + 旋转弧段
    add_ring(img, 980, 420, 560, 255, (255, 195, 125), 0.52, 11, 6, core=(255, 245, 220))
    add_ring(img, 980, 420, 640, 300, (255, 130, 75), 0.34, 8, 7, core=(255, 220, 180))
    add_ring(img, 980, 420, 470, 210, (105, 230, 255), 0.30, 7, 6, core=(230, 250, 255))
    for i, (a0, a1, rr) in enumerate([(196, 262, 580), (16, 84, 580), (126, 174, 670), (286, 338, 670)]):
        add_ring_seg(img, 980, 420, rr, rr * 0.50, a0, a1, 10, (255, 225, 170), 0.68, 5, core=(255, 255, 240))
        add_ring_seg(img, 980, 420, rr * 0.86, rr * 0.43, a0 + 10, a1 - 10, 6, (120, 230, 255), 0.55, 4, core=(255, 255, 255))

    # 能量向舱口汇聚
    rng = np.random.default_rng(611)
    for i, src in enumerate([(170, 130), (380, 80), (1500, 90), (1490, 700), (240, 740), (760, 760), (60, 420)]):
        add_beam(img, src, bay, 16, 6, core=(255, 245, 225), glow=(255, 150, 70), strength=0.42, outer=16, mid=6, inner=1.5)
    add_arc(img, (250, 110), bay, (255, 210, 150), 621, width=5, strength=0.62, jag=40, segments=14)
    add_arc(img, (1480, 130), bay, (255, 210, 150), 622, width=5, strength=0.55, jag=38, segments=12)
    add_arc(img, (360, 740), bay, (130, 225, 255), 623, width=4, strength=0.55, jag=30, segments=10)

    # 推进尾迹（右后方）
    for (lx, ly, ang, ln, wd) in [(430, 95, 4, 120, 24), (415, 130, 2, 100, 20)]:
        tx, ty = to(lx, ly)
        add_exhaust(img, tx, ty, ang, ln, wd, color=(255, 155, 80), core=(255, 245, 220), strength=0.58)

    paste_craft(img, CUTS["mother_bombing"], ox, oy, s, rim=(255, 190, 115), rim_strength=0.60, gain=1.12, contrast=1.09,
                grade_tint=(1.02, 1.0, 0.98))
    composite_overlay(img, new_overlay())

    # 舱口充能爆点 + 电弧
    add_flare(img, bay[0], bay[1], 96, (255, 230, 170), 0.80, 2.0)
    add_flare(img, bay[0], bay[1], 46, (255, 255, 245), 0.62, 2.0)
    add_cross(img, bay[0], bay[1], 92, 4, (255, 250, 235), 0.46)
    add_arc(img, bay, (300, 330), (255, 230, 180), 631, width=5, strength=0.65, jag=36, segments=11)
    add_arc(img, bay, (330, 610), (130, 230, 255), 632, width=5, strength=0.65, jag=34, segments=11)
    add_arc(img, bay, (720, 170), (255, 230, 180), 633, width=4, strength=0.58, jag=28, segments=9)
    add_sparks(img, bay, 44, 230, (255, 225, 160), 641, 0.60, 46)
    add_sparks(img, (980, 420), 40, 460, (255, 205, 150), 642, 0.42, 36)
    add_sparks(img, (1250, 520), 30, 260, (255, 210, 150), 643, 0.44, 34)
    return finish(img, "dash_attack_switch")


def card_ragnarok_missile():
    """DASH母舰（通常/巡航模式）空对空“诸神黄昏”导弹连射（ラグナロックミサイル）。"""
    img = load_bg("sunset", flip=True, gain=0.86)
    add_flare(img, 1050, 380, 620, (255, 160, 80), 0.30, 1.7)
    add_flare(img, 380, 300, 520, (255, 175, 70), 0.22, 1.8)
    add_speed_lines(img, 120, 720, 14, (255, 210, 160), 701, strength=0.26, width=(2, 8), length=(180, 460), tilt=-0.10)

    s, ox, oy = 2.35, 675, 85
    to = lambda x, y: (ox + x * s, oy + y * s)
    bay1 = to(140, 38)     # 背部前发射荚
    bay2 = to(228, 40)     # 背部后发射荚

    ov = new_overlay()
    # 四枚空对空导弹：两枚大（上层），两枚中（下层），自背荚向左上/左侧散开
    missiles = [
        dict(launch=bay1, head=(410, 150), ctrl=(690, 50), body_len=102, body_w=25, flame_len=160, trail_w=26, dim=1.0),
        dict(launch=bay2, head=(660, 86), ctrl=(960, 8), body_len=96, body_w=24, flame_len=150, trail_w=24, dim=0.97),
        dict(launch=bay1, head=(300, 330), ctrl=(640, 300), body_len=84, body_w=21, flame_len=128, trail_w=21, dim=0.90),
        dict(launch=bay2, head=(500, 392), ctrl=(790, 360), body_len=76, body_w=19, flame_len=114, trail_w=19, dim=0.84),
    ]
    for m in missiles:
        add_missile(img, ov, m["launch"], m["head"], m["ctrl"], body_len=m["body_len"], body_w=m["body_w"],
                    flame_len=m["flame_len"], trail_w=m["trail_w"], dim=m["dim"], trail_strength=0.86,
                    flame=(255, 150, 55))

    # 推进焰（机尾/侧后）
    for (lx, ly, ang, ln, wd) in [(330, 135, 16, 130, 26), (330, 95, 8, 110, 22)]:
        tx, ty = to(lx, ly)
        add_exhaust(img, tx, ty, ang, ln, wd, color=(255, 160, 80), strength=0.58)

    paste_craft(img, CUTS["mother_normal"], ox, oy, s, rim=(255, 200, 120), rim_strength=0.60, gain=1.13, contrast=1.09,
                grade_tint=(1.02, 1.0, 0.98))
    composite_overlay(img, ov)

    # 发射荚口焰
    for (mx, my) in [bay1, bay2]:
        add_flare(img, mx, my, 78, (255, 225, 160), 0.95, 2.0)
        add_cross(img, mx, my, 62, 3, (255, 245, 220), 0.42)
    add_flare(img, 280, 230, 140, (255, 185, 95), 0.32, 2.2)
    add_flare(img, 330, 150, 120, (255, 200, 110), 0.34, 2.2)
    add_sparks(img, (300, 180), 42, 260, (255, 215, 140), 711, 0.58, 48)
    add_sparks(img, (500, 330), 36, 250, (255, 215, 140), 712, 0.50, 42)
    add_sparks(img, bay2, 26, 160, (255, 235, 180), 713, 0.55, 36)
    return finish(img, "dash_ragnarok_missile")


def card_final_laser():
    """DASH母舰（攻击/爆击模式）主炮“最终极限”激光炮（ファイナルエクストリーム）全功率射击。"""
    img = load_bg("orbit", flip=False, gain=0.92)
    add_flare(img, 360, 460, 620, (50, 130, 255), 0.22, 1.5)
    add_flare(img, 140, 500, 420, (120, 90, 255), 0.18, 1.8)
    add_rays(img, 690, 460, 30, 280, 1000, (130, 215, 255), 0.18, 801, width=8)
    add_speed_lines(img, 140, 720, 18, (160, 220, 255), 802, strength=0.26, width=(2, 9), length=(200, 500), tilt=-0.02)

    s, ox, oy = 2.33, 440, 95
    to = lambda x, y: (ox + x * s, oy + y * s)
    emitter = to(105, 152)    # 舰首主炮口（开启舱前部）
    p1 = (-90, 486)

    # 全功率主炮：多层辉光 + 白热芯 + 外层电浆鞘
    add_beam(img, emitter, p1, 72, 250, core=(255, 255, 255), glow=(65, 95, 255), strength=0.90,
             outer=56, mid=20, inner=5.5, outer_strength=0.42, mid_strength=0.55, core_strength=0.45)
    add_beam(img, emitter, p1, 52, 165, core=(245, 252, 255), glow=(60, 190, 255), strength=1.0,
             outer=32, mid=12, inner=3.4, outer_strength=0.55, mid_strength=0.72, core_strength=0.85)
    add_beam(img, emitter, p1, 24, 72, core=(255, 255, 255), glow=(190, 240, 255), strength=1.0,
             outer=12, mid=5, inner=2.0, outer_strength=0.60, mid_strength=0.80, core_strength=1.0)

    # 后半段炮身外侧的螺旋/电弧
    for i, (yy, src) in enumerate([(300, (700, 320)), (360, (760, 345)), (420, (820, 375)), (560, (760, 545)), (640, (700, 620))]):
        add_arc(img, src, (emitter[0] - 160 - i * 55, emitter[1] - 20 + i * 9), (150, 225, 255), 811 + i, width=5,
                strength=0.68, jag=40, segments=12)

    # 推进尾焰
    for (lx, ly, ang, ln, wd) in [(430, 95, 4, 130, 26), (415, 130, 6, 110, 22)]:
        tx, ty = to(lx, ly)
        add_exhaust(img, tx, ty, ang, ln, wd, color=(110, 190, 255), core=(240, 250, 255), strength=0.54)

    paste_craft(img, CUTS["mother_bombing"], ox, oy, s, rim=(120, 210, 255), rim_strength=0.62, gain=1.12, contrast=1.10,
                grade_tint=(0.99, 1.0, 1.04))
    composite_overlay(img, new_overlay())

    # 炮口冲击环 + 十字星芒 + 汇聚电弧
    ex, ey = emitter
    add_flare(img, ex, ey, 150, (170, 230, 255), 0.82, 2.0)
    add_flare(img, ex, ey, 62, (255, 255, 255), 0.82, 2.0)
    add_cross(img, ex, ey, 152, 5, (240, 250, 255), 0.50)
    add_cross(img, ex, ey, 92, 3, (255, 255, 255), 0.44, ratio=0.9)
    for i, (rr, ry, st, wd) in enumerate([(140, 86, 0.72, 10), (210, 128, 0.60, 8), (285, 176, 0.46, 7), (370, 228, 0.32, 6)]):
        add_ring(img, ex - 6, ey + 6, rr, ry, (140, 225, 255), st, wd, 5, core=(250, 255, 255))
    add_arc(img, (ex - 280, 160), (ex, ey), (170, 235, 255), 821, width=6, strength=0.72, jag=46, segments=13)
    add_arc(img, (ex - 300, 720), (ex, ey), (170, 235, 255), 822, width=6, strength=0.72, jag=46, segments=13)
    add_arc(img, (ex + 40, 60), (ex, ey), (255, 240, 200), 823, width=5, strength=0.55, jag=34, segments=10)

    # 左侧终点爆闪
    add_flare(img, 20, 480, 260, (150, 220, 255), 0.55, 2.2)
    add_flare(img, 20, 480, 110, (255, 255, 250), 0.48, 2.0)
    add_cross(img, 30, 480, 200, 5, (240, 250, 255), 0.42)
    add_ring(img, 120, 486, 240, 160, (160, 230, 255), 0.36, 8, 5, core=(250, 255, 255))
    add_ring(img, 120, 486, 330, 220, (100, 190, 255), 0.24, 6, 6)

    add_sparks(img, (ex, ey), 54, 300, (180, 235, 255), 831, 0.62, 56)
    add_sparks(img, (160, 480), 52, 330, (180, 235, 255), 832, 0.60, 56)
    add_sparks(img, (420, 480), 30, 260, (235, 250, 255), 833, 0.52, 44)
    for i, (cx, cy) in enumerate([(330, 260), (360, 650), (520, 220), (540, 700), (620, 480)]):
        add_flare(img, cx, cy, 44, (180, 235, 255), 0.36, 2.2)
    return finish(img, "dash_final_laser")


RECIPES = {
    "dash_broadside_missiles": card_broadside_missiles,
    "dash_ray_wingblade": card_ray_wingblade,
    "dash_melee_switch": card_melee_switch,
    "dash_energy_burst": card_energy_burst,
    "dash_cutting_blade": card_cutting_blade,
    "dash_attack_switch": card_attack_switch,
    "dash_ragnarok_missile": card_ragnarok_missile,
    "dash_final_laser": card_final_laser,
}


def main():
    argv = sys.argv[1:]
    only = None
    if "--only" in argv:
        i = argv.index("--only")
        only = argv[i + 1]
    force = "--extract" in argv
    for d in (RAW_DIR, CARDS_DIR, SAMPLES_DIR):
        d.mkdir(parents=True, exist_ok=True)
    prepare_cutouts(force=force)
    for cid in CARD_IDS:
        if only and cid != only:
            continue
        print("compose", cid)
        RECIPES[cid]()


if __name__ == "__main__":
    main()
