"""C 组（XIO + 科特队）八张机体特有卡卡图：官方本体抠图 + 程序合成光效。

最高原则：机体 / 载具 / 武器造型只能来自官方图像，禁止重绘或补全结构。
  - XIO 四机：Fandom 收录的官方透明背景机体渲染图（与既有 XIO 立绘同一来源），
    已是透明抠图，只做等比缩放 / 轻微冷暖统一，不改结构。
  - SSSP 四机：电击 Hobby Web 刊载的 BANDAI 2017「メカコレクション 科学特捜隊セット」
    官方商品图（800x600），程序按亮度/饱和度阈值 + 手工支架排除多边形抠出本体，
    只去掉支架与背景，不重绘任何部件。
  - 火星133 射线枪：Fandom 收录的官方道具透明图（MARS-133 原始道具造型）。
背景底图由 Z-Image 工作流生成纯背景（不含机体/载具/人物/文字），
其余光束、扫描波、能量环、电弧、火花、光弹、吊索为程序合成的卡面演出。

用法：python tools/cardart-xio-sssp.py [cutouts|compose|all] [--only id]
参考图仅开发期存在，成品完成后按项目规则清理；中间稿放 assets/raw/cardart-xio-sssp/。
"""
import math
import os
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

ROOT = Path(r"D:\ultraroglike")
REF_DIR = ROOT / "assets/ref/cardart-xio-sssp"
RAW_DIR = ROOT / "assets/raw/cardart-xio-sssp"
CARDS_DIR = ROOT / "assets/art/cards"
SAMPLES_DIR = ROOT / "card_art_samples/xio-sssp"

W, H = 1500, 800
YY, XX = np.mgrid[0:H, 0:W].astype(np.float32)

CARD_IDS = [
    "xio_scan",
    "xio_particle_shot",
    "xio_tactical_strike",
    "xio_ultimate_particle",
    "sssp_private_car",
    "heavy_anesthetic",
    "mars133_hoist",
    "spark8_cover",
]


# ============================================================ generic helpers
def poly_mask(shape, pts):
    """bool mask of a polygon (x,y list) in image coordinates."""
    m = Image.new("L", (shape[1], shape[0]), 0)
    ImageDraw.Draw(m).polygon([(float(x), float(y)) for x, y in pts], fill=255)
    return np.asarray(m) > 0


def fill_holes(m):
    """Fill background pockets fully enclosed by the mask."""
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


def keep_components(m, min_size=200, largest_only=True):
    h, w = m.shape
    lab = np.zeros((h, w), dtype=np.int32)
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
    if largest_only:
        keep = [max(sizes, key=sizes.get)] if sizes else []
    else:
        keep = [k for k, v in sizes.items() if v >= min_size]
    return np.isin(lab, keep)


def crop_rgba(im, pad=2):
    a = np.asarray(im)
    ys, xs = np.nonzero(a[..., 3] > 8)
    if len(xs) == 0:
        return im
    x0, x1 = max(0, xs.min() - pad), min(im.width, xs.max() + 1 + pad)
    y0, y1 = max(0, ys.min() - pad), min(im.height, ys.max() + 1 + pad)
    return im.crop((x0, y0, x1, y1))


# ============================================================ official cutouts
# --- SSSP: Dengeki Hobby official product photos of BANDAI 2017 Mecha Collection set.
# Each entry: brightness threshold, saturation bonus, ROI, stand/cradle polygons to erase
# (all in original 800x600 photo coordinates), and optional polygons to restore after erase.
SSSP_PHOTOS = {
    "sssp_car": {
        "file": "dengeki_sssp_car.jpg",
        "thr": 95, "sat": 26,
        "roi": (70, 130, 700, 450),
        "erase": [], "restore": [],
        # dark window glass is part of the car; fill the cabin gap that the brightness threshold opens
        "fill": [
            [(288, 240), (297, 212), (330, 218), (370, 226), (402, 240), (405, 238),
             (425, 232), (450, 223), (478, 223), (505, 219), (530, 224), (540, 233),
             (540, 256), (530, 268), (500, 279), (470, 283), (440, 286), (422, 287),
             (400, 286), (380, 284), (350, 284), (322, 274), (300, 260)],
        ],
        "clear_dark_holes": 0,
    },
    "mini_vtol": {
        "file": "dengeki_mini_beetle.jpg",
        "thr": 44, "sat": 30,
        "roi": (195, 55, 630, 300),
        "erase": [
            # stand post under the belly; top edge follows just below the keel, down to the ROI edge
            [(448, 240), (458, 235), (470, 232), (480, 230), (490, 229), (500, 228),
             (510, 226), (520, 224), (530, 223), (540, 221), (550, 219), (560, 217),
             (570, 215), (580, 213), (585, 212), (585, 340), (448, 340)],
        ],
        "restore": [],
        "fill": [],
        "clear_dark_holes": 0,
    },
    "jet_vtol": {
        "file": "dengeki_jet_beetle.jpg",
        "thr": 60, "sat": 26,
        "roi": (170, 65, 645, 312),
        "erase": [
            # stand fork + post under the fuselage; the white ventral skid is restored below
            [(360, 270), (364, 255), (374, 246), (388, 240), (405, 236), (442, 228),
             (470, 236), (470, 340), (360, 340)],
        ],
        "restore": [
            # official ventral skid/pod of the model (front of the stand fork)
            [(340, 278), (345, 268), (356, 265), (382, 265), (390, 268), (391, 274),
             (388, 282), (376, 288), (350, 289), (340, 285)],
        ],
        "fill": [],
        "clear_dark_holes": 0,
    },
    "space_vtol": {
        "file": "dengeki_space_beetle.jpg",
        "thr": 60, "sat": 26,
        "roi": (200, 65, 675, 365),
        "erase": [
            # stand fork (top at y~284) + post under the fuselage; ventral skid restored below
            [(397, 288), (404, 285), (414, 283), (428, 280), (445, 278), (470, 278),
             (470, 400), (372, 400), (372, 338), (392, 338), (392, 300), (397, 300)],
        ],
        "restore": [
            # official ventral skid/pod
            [(370, 325), (378, 317), (394, 313), (404, 314), (408, 320), (407, 330),
             (398, 337), (382, 338), (371, 334)],
        ],
        "fill": [],
        # the open arch of the Space Beetle is a see-through hole: keep it transparent
        "clear_dark_holes": 2000,
    },
}


def extract_sssp(name):
    cfg = SSSP_PHOTOS[name]
    im = Image.open(REF_DIR / cfg["file"]).convert("RGB")
    arr = np.asarray(im).astype(np.float32)
    lum = 0.299 * arr[..., 0] + 0.587 * arr[..., 1] + 0.114 * arr[..., 2]
    sat = arr.max(axis=2) - arr.min(axis=2)
    m = (lum > cfg["thr"]) | (sat > cfg["sat"])
    # drop everything outside the ROI (watermark / other accessories / floor sparkle)
    x0, y0, x1, y1 = cfg["roi"]
    roi = np.zeros_like(m)
    roi[y0:y1, x0:x1] = True
    m &= roi
    orig = m.copy()
    for poly in cfg["erase"]:
        m &= ~poly_mask(m.shape, poly)
    for poly in cfg["restore"]:
        m |= (poly_mask(m.shape, poly) & orig)
    for poly in cfg.get("fill", []):
        m |= poly_mask(m.shape, poly)
    # clean: keep body components, fill enclosed pockets
    m = keep_components(m, min_size=300, largest_only=False)
    m_filled = fill_holes(m)
    if cfg.get("clear_dark_holes", 0) > 0:
        # keep see-through openings that are big and show the dark studio backdrop
        holes = m_filled & ~m
        lab = np.zeros(holes.shape, dtype=np.int32)
        cur = 0
        for yy in range(holes.shape[0]):
            for xx in np.nonzero(holes[yy])[0]:
                if lab[yy, xx]:
                    continue
                cur += 1
                q = deque([(yy, int(xx))])
                lab[yy, xx] = cur
                pts = []
                while q:
                    cy, cx = q.popleft()
                    pts.append((cy, cx))
                    for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                        if 0 <= ny < holes.shape[0] and 0 <= nx < holes.shape[1] and holes[ny, nx] and not lab[ny, nx]:
                            lab[ny, nx] = cur
                            q.append((ny, nx))
                if len(pts) >= cfg["clear_dark_holes"]:
                    mean_lum = np.mean([lum[p] for p in pts])
                    if mean_lum < 75:
                        for p in pts:
                            m_filled[p] = False
    m = m_filled
    m = keep_components(m, largest_only=True)
    # anti-alias: slight erode of 1px + soft edge
    mb = Image.fromarray((m * 255).astype(np.uint8), "L")
    er = mb.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
    soft = er.filter(ImageFilter.GaussianBlur(0.6))
    alpha = np.asarray(soft).astype(np.float32) / 255.0
    # keep a tiny colour bleed on the boundary by using original RGB everywhere
    rgba = np.dstack([np.asarray(im), (np.clip(alpha, 0, 1) * 255 + 0.5).astype(np.uint8)])
    out = Image.fromarray(rgba, "RGBA")
    out = crop_rgba(out, 2)
    return out


XIO_FILES = {
    "xio_musketty": "xio_musketty_fandom.png",      # ジオマスケッティ / XIO 火枪手 (T1)
    "sky_musketty": "sky_musketty_fandom.png",      # スカイマスケッティ / 空战马斯凯迪 (T2)
    "space_musketty": "space_musketty_fandom.png",  # スペースマスケッティ / 宇宙马斯凯迪号 (T3)
    "land_musketty": "land_musketty_fandom.png",    # ランドマスケッティ / 陆上马斯凯迪号 (T4)
}


def extract_xio(mech):
    im = Image.open(REF_DIR / XIO_FILES[mech]).convert("RGBA")
    # original is already an official transparent render: only crop to the opaque body
    return crop_rgba(im, 2)


def extract_mars133():
    im = Image.open(REF_DIR / "Mars_133.png").convert("RGBA")
    return crop_rgba(im, 2)


def all_cutouts():
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    cuts = {}
    for n in ("sssp_car", "mini_vtol", "jet_vtol", "space_vtol"):
        c = extract_sssp(n)
        c.save(RAW_DIR / f"cut_{n}.png")
        cuts[n] = c
        print("cut", n, c.size)
    for n in XIO_FILES:
        c = extract_xio(n)
        c.save(RAW_DIR / f"cut_{n}.png")
        cuts[n] = c
        print("cut", n, c.size)
    c = extract_mars133()
    c.save(RAW_DIR / "cut_mars133.png")
    cuts["mars133"] = c
    print("cut mars133", c.size)
    return cuts


def preview_cutouts():
    cuts = all_cutouts()
    names = ["xio_musketty", "sky_musketty", "space_musketty", "land_musketty",
             "sssp_car", "mini_vtol", "jet_vtol", "space_vtol", "mars133"]
    cw, ch = 520, 360
    sheet = Image.new("RGB", (3 * cw, 3 * ch), (40, 44, 54))
    d = ImageDraw.Draw(sheet)
    for i, n in enumerate(names):
        im = cuts[n]
        s = min((cw - 16) / im.width, (ch - 30) / im.height)
        im2 = im.resize((max(1, int(im.width * s)), max(1, int(im.height * s))), Image.LANCZOS)
        x = (i % 3) * cw + 8
        y = (i // 3) * ch + 22
        bg = Image.new("RGBA", im2.size, (90, 110, 140, 255))
        db = ImageDraw.Draw(bg)
        for yy in range(0, bg.height, 12):
            for xx in range(0, bg.width, 12):
                if (xx // 12 + yy // 12) % 2 == 0:
                    db.rectangle((xx, yy, xx + 11, yy + 11), fill=(140, 160, 190, 255))
        bg.alpha_composite(im2)
        sheet.paste(bg.convert("RGB"), (x, y))
        d.text((x, y - 17), f"{n}  {im.width}x{im.height}", fill=(255, 220, 120))
    sheet.save(RAW_DIR / "_preview_cutouts.png")


# ============================================================ compositing helpers
def load_bg(name, flip=False, tint=None):
    p = RAW_DIR / f"bg_{name}.png"
    if not p.exists():
        p = RAW_DIR / f"bgp_{name}.png"
    if not p.exists():
        raise FileNotFoundError(f"background {name} missing (bg_{name}.png / bgp_{name}.png)")
    im = Image.open(p).convert("RGB")
    s = max(W / im.width, H / im.height)
    nw, nh = int(round(im.width * s)), int(round(im.height * s))
    im = im.resize((nw, nh), Image.LANCZOS)
    l, t = (nw - W) // 2, (nh - H) // 2
    im = im.crop((l, t, l + W, t + H))
    if flip:
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    arr = np.asarray(im).astype(np.float32) / 255.0
    if tint is not None:
        arr = arr * np.array(tint, dtype=np.float32)
    return np.clip(arr, 0, 1).copy()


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


def add_stars(img, n, seed, color=(0.75, 0.88, 1.0), region=None, bright=0.9):
    rng = np.random.default_rng(seed)
    x0, x1, y0, y1 = region if region else (2, W - 2, 2, H - 2)
    for _ in range(n):
        x = int(rng.integers(int(x0), int(x1)))
        y = int(rng.integers(int(y0), int(y1)))
        v = rng.uniform(0.2, 1.0) ** 2 * bright
        c = np.array(color, dtype=np.float32) * v
        img[y, x] += c
        if rng.random() < 0.25 and x + 1 < W:
            img[y, x + 1] += c * 0.4


def add_flare(img, cx, cy, radius, color, strength=1.0, power=2.0):
    r2 = ((XX - cx) ** 2 + (YY - cy) ** 2) / (radius * radius)
    c = np.array(color, dtype=np.float32) / 255.0
    img += (np.exp(-r2 * power) * strength)[..., None] * c
    img += (np.exp(-r2 * power * 9.0) * strength * 0.8)[..., None] * np.array([1, 1, 1], dtype=np.float32)


def add_glow_ellipse(img, cx, cy, rx, ry, color, strength, power=2.0):
    r2 = ((XX - cx) / rx) ** 2 + ((YY - cy) / ry) ** 2
    c = np.array(color, dtype=np.float32) / 255.0
    img += (np.exp(-r2 * power) * strength)[..., None] * c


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


def add_cone(img, apex, far, w0, w1, color=(90, 200, 255), strength=0.25, blur=46):
    m = quad_mask(apex, far, w0, w1)
    add_mask(img, m, color, strength, blur)
    add_mask(img, m, color, strength * 0.5, blur * 0.35)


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


def add_ring(img, cx, cy, rx, ry, color, strength, width=5, blur_r=3, rotate=0.0):
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    if rotate:
        a = math.radians(rotate)
        pts = [(cx + rx * math.cos(t), cy + ry * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 90)]
        rot = []
        for x, y in pts:
            dx, dy = x - cx, y - cy
            rot.append((cx + dx * math.cos(a) - dy * math.sin(a), cy + dx * math.sin(a) + dy * math.cos(a)))
        d.line([(float(x), float(y)) for x, y in rot], fill=255, width=width, joint="curve")
    else:
        d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), outline=255, width=width)
    add_mask(img, mask_from_pil(m), color, strength, blur_r)


def add_line(img, p0, p1, color, strength=0.8, width=3, blur=2.0, core=True):
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    d.line((float(p0[0]), float(p0[1]), float(p1[0]), float(p1[1])), fill=255, width=width)
    add_mask(img, mask_from_pil(m), color, strength, blur)
    if core:
        m2 = Image.new("L", (W, H), 0)
        d2 = ImageDraw.Draw(m2)
        d2.line((float(p0[0]), float(p0[1]), float(p1[0]), float(p1[1])), fill=255, width=max(1, width // 3))
        add_mask(img, mask_from_pil(m2), (245, 250, 255), strength * 0.8, 0.6)


def add_rays(img, cx, cy, n, length, color, strength, seed, width=24, jitter=0.25):
    rng = np.random.default_rng(seed)
    for i in range(n):
        ang = -math.pi / 2 + (i - (n - 1) / 2) * (2 * math.pi / n) * 0.8 + rng.uniform(-jitter, jitter)
        p1 = (cx + length * math.cos(ang), cy + length * math.sin(ang))
        m = quad_mask((cx, cy), p1, 4, width * 2.2)
        add_mask(img, m, color, strength, 18)
        add_mask(img, m, color, strength * 0.5, 6)


def new_overlay():
    return Image.new("RGBA", (W, H), (0, 0, 0, 0))


def composite_overlay(img, overlay):
    a = np.asarray(overlay).astype(np.float32) / 255.0
    alpha = a[..., 3:4]
    img[:] = img * (1 - alpha) + a[..., :3] * alpha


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
    d.polygon([p0, p1, center], fill=(235, 242, 255, 255))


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


def add_dots(img, n, x0, x1, y0, y1, color, seed, rmax=5, strength=0.6):
    rng = np.random.default_rng(seed)
    for _ in range(n):
        x = rng.uniform(x0, x1)
        y = rng.uniform(y0, y1)
        r = rng.uniform(1.2, rmax)
        a = rng.uniform(0.35, 1.0) * strength
        r2 = ((XX - x) ** 2 + (YY - y) ** 2) / (r * r)
        c = np.array(color, dtype=np.float32) / 255.0
        img += (np.exp(-r2 * 1.6) * a)[..., None] * c


def add_cable(img, p0, p1, sag, color=(215, 225, 240), strength=0.8, width=4):
    """A slightly sagging hoist cable drawn as a glowing line."""
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    n = 26
    pts = []
    for i in range(n + 1):
        t = i / n
        x = p0[0] + (p1[0] - p0[0]) * t
        y = p0[1] + (p1[1] - p0[1]) * t + sag * math.sin(math.pi * t)
        pts.append((x, y))
    d.line([(float(x), float(y)) for x, y in pts], fill=255, width=width, joint="curve")
    add_mask(img, mask_from_pil(m), color, strength, 5)
    m2 = Image.new("L", (W, H), 0)
    d2 = ImageDraw.Draw(m2)
    d2.line([(float(x), float(y)) for x, y in pts], fill=255, width=max(1, width // 2), joint="curve")
    add_mask(img, mask_from_pil(m2), (250, 252, 255), strength * 0.85, 0.8)


def rotate_rgba(cut, deg):
    """deg > 0 rotates clockwise (image coords, y down)."""
    if not deg:
        return cut
    return cut.rotate(-deg, expand=True, resample=Image.BICUBIC)


def make_xf(cut, ox, oy, s, rot=0.0):
    ow, oh = cut.size
    if rot:
        rotated = rotate_rgba(cut, rot)
        rw, rh = rotated.size
    else:
        rw, rh = ow, oh
    return {"ox": ox, "oy": oy, "s": s, "rot": rot, "ow": ow, "oh": oh, "rw": rw, "rh": rh}


def map_pt(xf, x, y):
    s = xf["s"]
    if not xf["rot"]:
        return (xf["ox"] + x * s, xf["oy"] + y * s)
    a = math.radians(xf["rot"])
    dx, dy = x - xf["ow"] / 2, y - xf["oh"] / 2
    rx = dx * math.cos(a) - dy * math.sin(a)
    ry = dx * math.sin(a) + dy * math.cos(a)
    return (xf["ox"] + (rx + xf["rw"] / 2) * s, xf["oy"] + (ry + xf["rh"] / 2) * s)


def paste_craft(img, cut, xf, rim=(100, 170, 255), rim_strength=0.34, grade_tint=(0.98, 0.99, 1.04),
                contrast=1.05, gain=0.98, shadow=0.0, sat=1.0):
    """Composite the official mech cutout at the xf placement (no repainting; grade only)."""
    rot = xf["rot"]
    craft = rotate_rgba(cut, rot) if rot else cut
    w, h = int(round(xf["rw"] * xf["s"])), int(round(xf["rh"] * xf["s"]))
    craft = craft.resize((w, h), Image.LANCZOS)
    arr = np.asarray(craft).astype(np.float32) / 255.0
    rgb = arr[..., :3]
    rgb = np.clip((rgb - 0.5) * contrast + 0.5, 0, 1) * gain * np.array(grade_tint, dtype=np.float32)
    if sat != 1.0:
        g = rgb.mean(axis=2, keepdims=True)
        rgb = np.clip(g + (rgb - g) * sat, 0, 1)
    alpha = arr[..., 3]
    ox, oy = int(round(xf["ox"])), int(round(xf["oy"]))
    # clip to canvas
    x0, y0 = max(0, ox), max(0, oy)
    x1, y1 = min(W, ox + w), min(H, oy + h)
    if x1 <= x0 or y1 <= y0:
        return
    sa = alpha[y0 - oy:y1 - oy, x0 - ox:x1 - ox]
    srgb = rgb[y0 - oy:y1 - oy, x0 - ox:x1 - ox]
    if shadow > 0:
        sm = np.zeros((H, W), dtype=np.float32)
        sm[y0:y1, x0:x1] = sa
        sm = blur_mask(sm, 20)
        img *= (1 - np.clip(sm * shadow, 0, 1))[..., None]
    full = np.zeros((H, W), dtype=np.float32)
    full[y0:y1, x0:x1] = sa
    glow = blur_mask(full, 24)
    glow2 = blur_mask(full, 8)
    add_mask(img, glow, rim, rim_strength)
    add_mask(img, glow2, rim, rim_strength * 0.45)
    reg = img[y0:y1, x0:x1]
    img[y0:y1, x0:x1] = reg * (1 - sa[..., None]) + np.clip(srgb, 0, 1) * sa[..., None]


def finish(img, card_id):
    arr = np.clip(img, 0, 1)
    arr = np.clip((arr - 0.008) * 1.045, 0, 1)
    r2 = ((XX - W / 2) / (W * 0.62)) ** 2 + ((YY - H / 2) / (H * 0.62)) ** 2
    vig = np.clip(1.0 - 0.24 * np.clip(r2 - 0.5, 0, 1), 0, 1)
    arr = arr * vig[..., None]
    master = Image.fromarray((np.clip(arr, 0, 1) * 255 + 0.5).astype(np.uint8), "RGB")
    master.save(RAW_DIR / f"card_{card_id}_master.png")
    small = master.resize((375, 200), Image.BOX)
    small = ImageEnhance.Color(small).enhance(1.12)
    small = ImageEnhance.Contrast(small).enhance(1.06)
    q = small.quantize(colors=40, method=Image.MEDIANCUT).convert("RGB")
    q.save(CARDS_DIR / f"{card_id}.png", "PNG")
    colors = len(q.getcolors(maxcolors=100000))
    print(f"[final] {card_id}: 375x200 RGB colors={colors}")
    if colors != 40:
        print(f"  WARNING: colors={colors} != 40")
    return q


# ============================================================ card recipes
def card_xio_scan(cuts):
    """XIO 战术扫描：XIO 火枪手（ジオマスケッティ）+ 扫描波 / 目标锁定环 + 装甲破损火花。"""
    img = load_bg("storm_night", tint=(0.90, 0.97, 1.12))
    add_stars(img, 14, 101, color=(0.60, 0.80, 1.0))
    add_glow_ellipse(img, 320, 520, 560, 330, (25, 110, 170), 0.20)
    cut = cuts["xio_musketty"]
    xf = make_xf(cut, 735, 148, 1.92)
    nose = map_pt(xf, 10, 212)
    tgt = (330, 520)
    # scanning cone from the nose toward the sea / target zone
    add_cone(img, nose, (30, 545), 26, 560, color=(80, 200, 255), strength=0.17, blur=48)
    add_cone(img, nose, (60, 520), 10, 230, color=(150, 235, 255), strength=0.12, blur=20)
    # concentric scan rings + lock-on reticle
    for i, (rx, ry, st, wd) in enumerate([(74, 46, 0.58, 5), (128, 80, 0.46, 4), (192, 120, 0.34, 4), (268, 166, 0.24, 3)]):
        add_ring(img, tgt[0], tgt[1], rx, ry, (90, 212, 255), st, wd, 3)
    add_ring(img, tgt[0], tgt[1], 54, 54, (170, 240, 255), 0.72, 4, 2)
    add_flare(img, tgt[0], tgt[1], 130, (60, 170, 255), 0.22)
    for a in range(4):
        ang = a * math.pi / 2 + math.pi / 4
        p0 = (tgt[0] + 78 * math.cos(ang), tgt[1] + 78 * math.sin(ang))
        p1 = (tgt[0] + 112 * math.cos(ang), tgt[1] + 112 * math.sin(ang))
        add_line(img, p0, p1, (150, 235, 255), 0.75, 4, 2)
    add_line(img, (tgt[0] - 150, tgt[1]), (tgt[0] - 84, tgt[1]), (120, 225, 255), 0.5, 3, 2)
    add_line(img, (tgt[0] + 84, tgt[1]), (tgt[0] + 150, tgt[1]), (120, 225, 255), 0.5, 3, 2)
    add_line(img, (tgt[0], tgt[1] - 132), (tgt[0], tgt[1] - 76), (120, 225, 255), 0.5, 3, 2)
    add_line(img, (tgt[0], tgt[1] + 76), (tgt[0], tgt[1] + 132), (120, 225, 255), 0.5, 3, 2)
    # scan sweeps / data ticks
    for (px, py, ln) in [(120, 380, 40), (86, 470, 30), (508, 392, 34), (540, 630, 28), (170, 676, 36), (420, 700, 30)]:
        add_line(img, (px, py), (px + ln, py), (110, 215, 255), 0.42, 3, 2)
    # 装甲破损：目标处橙红裂纹火花
    add_sparks(img, tgt, 30, 118, (255, 150, 70), 611, 0.85, 40)
    add_sparks(img, tgt, 10, 66, (160, 235, 255), 612, 0.55, 26)
    paste_craft(img, cut, xf, rim=(90, 190, 255), rim_strength=0.42, gain=1.05, grade_tint=(1.0, 1.0, 1.04), sat=1.22)
    add_flare(img, nose[0], nose[1], 92, (150, 235, 255), 0.72, 2.0)
    add_cross(img, nose[0], nose[1], 74, 3, (210, 245, 255), 0.36)
    add_arc(img, (nose[0] - 30, nose[1] - 90), (tgt[0] + 60, tgt[1] - 70), (130, 220, 255), 621, width=3, strength=0.34, jag=30, segments=18)
    add_dots(img, 34, 60, 700, 300, 720, (150, 225, 255), 622, 4.5, 0.5)
    return finish(img, "xio_scan")


def card_xio_particle_shot(cuts):
    """XIO 粒子射击：空战马斯凯迪（スカイマスケッティ）双翼梵顿光子炮齐射。"""
    img = load_bg("high_sky", tint=(0.90, 0.97, 1.12))
    add_stars(img, 60, 102, color=(0.72, 0.85, 1.0))
    add_glow_ellipse(img, 1150, 520, 520, 320, (30, 105, 210), 0.32)
    cut = cuts["sky_musketty"]
    xf = make_xf(cut, 40, 150, 2.0)
    m1 = map_pt(xf, 138, 92)
    m2 = map_pt(xf, 250, 89)
    # twin photon beams (drawn under the craft so they emerge from the wing pods)
    add_beam(img, m1, (1540, 560), 16, 62, core=(240, 253, 255), glow=(70, 170, 255), strength=1.0, outer=44, mid=13, inner=2.6)
    add_beam(img, m2, (1540, 680), 16, 68, core=(240, 253, 255), glow=(70, 170, 255), strength=1.0, outer=44, mid=13, inner=2.6)
    add_beam(img, m1, (1540, 560), 6, 20, core=(255, 255, 255), glow=(150, 225, 255), strength=0.9, outer=16, mid=6, inner=1.2)
    add_beam(img, m2, (1540, 680), 6, 20, core=(255, 255, 255), glow=(150, 225, 255), strength=0.9, outer=16, mid=6, inner=1.2)
    add_flare(img, 1440, 560, 210, (120, 210, 255), 0.26)
    add_flare(img, 1440, 680, 210, (120, 210, 255), 0.26)
    # speed streaks behind (right side)
    rng = np.random.default_rng(1021)
    for i in range(7):
        y = 180 + i * 30 + rng.uniform(-8, 8)
        add_beam(img, (1180 + rng.uniform(0, 80), y), (1500, y - 6), 2, 7, core=(150, 220, 255), glow=(50, 140, 230), strength=0.26, outer=12, mid=4, inner=1)
    paste_craft(img, cut, xf, rim=(90, 190, 255), rim_strength=0.40, gain=1.08, contrast=1.08, grade_tint=(0.99, 0.99, 1.04), sat=1.30)
    for m in (m1, m2):
        add_flare(img, m[0], m[1], 50, (170, 240, 255), 0.36, 2.0)
        add_cross(img, m[0], m[1], 48, 3, (220, 248, 255), 0.22)
    for i, m in enumerate((m1, m2)):
        add_arc(img, (m[0] - 70, m[1] - 60), (m[0] + 6, m[1] - 6), (130, 225, 255), 630 + i, width=3, strength=0.45, jag=18, segments=12)
    add_sparks(img, m1, 24, 140, (170, 235, 255), 631, 0.42, 40)
    add_sparks(img, m2, 24, 140, (170, 235, 255), 632, 0.42, 40)
    add_dots(img, 30, 760, 1480, 260, 740, (170, 230, 255), 633, 4, 0.45)
    return finish(img, "xio_particle_shot")


def card_xio_tactical_strike(cuts):
    """XIO 战术打击：宇宙马斯凯迪号（スペースマスケッティ）突击 + 装甲击碎冲击。"""
    img = load_bg("space", tint=(0.93, 0.97, 1.10))
    add_stars(img, 130, 103, color=(0.78, 0.88, 1.0))
    add_glow_ellipse(img, 260, 470, 520, 380, (58, 105, 190), 0.30)
    add_glow_ellipse(img, 1340, 300, 420, 280, (30, 70, 150), 0.26)
    impact = (335, 458)
    # shock rings behind the strike point
    add_ring(img, impact[0], impact[1], 150, 112, (255, 190, 110), 0.50, 6, 3)
    add_ring(img, impact[0], impact[1], 236, 176, (255, 160, 80), 0.28, 5, 5)
    add_ring(img, impact[0], impact[1], 330, 246, (140, 190, 255), 0.16, 4, 7)
    # kinetic strike streak from the craft's forward hull to the impact
    add_beam(img, (1010, 404), impact, 46, 14, core=(255, 250, 235), glow=(255, 150, 60), strength=0.86, outer=36, mid=11, inner=2.2)
    # speed lines behind the craft (right side)
    rng = np.random.default_rng(1031)
    for i in range(10):
        y = 200 + i * 46 + rng.uniform(-12, 12)
        add_beam(img, (1280 + rng.uniform(0, 90), y), (1500, y - rng.uniform(4, 16)), 2, 9, core=(170, 220, 255), glow=(60, 130, 230), strength=0.28, outer=14, mid=4, inner=1)
    cut = cuts["space_musketty"]
    xf = make_xf(cut, 730, 150, 1.85)
    paste_craft(img, cut, xf, rim=(255, 190, 120), rim_strength=0.36, gain=1.10, contrast=1.08, grade_tint=(1.02, 1.0, 0.99), sat=1.28)
    # impact burst on top
    add_flare(img, impact[0], impact[1], 220, (255, 185, 95), 0.36)
    add_flare(img, impact[0], impact[1], 70, (255, 250, 235), 0.55)
    add_cross(img, impact[0], impact[1], 170, 4, (255, 245, 225), 0.30)
    add_ring(img, impact[0], impact[1], 72, 54, (255, 230, 190), 0.50, 5, 2)
    ov = new_overlay()
    rng = np.random.default_rng(1032)
    for i in range(16):
        ang = rng.uniform(0, 2 * math.pi)
        r = rng.uniform(70, 290)
        cx, cy = impact[0] + r * math.cos(ang) * 0.95, impact[1] + r * math.sin(ang) * 0.72
        col = [(150, 180, 220), (120, 150, 195), (190, 205, 230), (220, 160, 95)][i % 4]
        add_shard(ov, (cx, cy), rng.uniform(9, 22), 1100 + i, color=col)
    composite_overlay(img, ov)
    add_sparks(img, impact, 60, 290, (255, 180, 90), 1033, 0.72, 56)
    add_sparks(img, impact, 34, 240, (170, 220, 255), 1034, 0.48, 44)
    add_sparks(img, (1010, 404), 22, 100, (255, 215, 150), 1035, 0.5, 36)
    add_arc(img, (impact[0] + 30, impact[1] - 70), (impact[0] + 250, impact[1] - 150), (255, 190, 110), 1036, width=3, strength=0.45, jag=26, segments=16)
    return finish(img, "xio_tactical_strike")


def card_xio_ultimate_particle(cuts):
    """XIO 终极粒子炮：陆上马斯凯迪号（ランドマスケッティ）梵顿电磁诱导炮全功率射击。"""
    img = load_bg("battlefield", tint=(0.90, 0.97, 1.12))
    add_glow_ellipse(img, 1180, 340, 480, 300, (35, 110, 210), 0.30)
    cut = cuts["land_musketty"]
    xf = make_xf(cut, -20, 5, 1.75, rot=22.0)
    muzzle = map_pt(xf, 392, 12)
    tail = map_pt(xf, 250, 50)
    dx, dy = muzzle[0] - tail[0], muzzle[1] - tail[1]
    L = math.hypot(dx, dy) or 1
    ux, uy = dx / L, dy / L
    end = (muzzle[0] + ux * 980, muzzle[1] + uy * 980)
    # giant rail-cannon particle beam (drawn below the craft, emerges from the muzzle)
    add_beam(img, muzzle, end, 46, 150, core=(245, 253, 255), glow=(60, 170, 255), strength=0.95, outer=46, mid=12, inner=2.4)
    add_beam(img, muzzle, end, 14, 54, core=(255, 255, 255), glow=(150, 225, 255), strength=0.95, outer=22, mid=7, inner=1.4)
    add_beam(img, muzzle, (muzzle[0] + ux * 360, muzzle[1] + uy * 360), 24, 60, core=(255, 255, 255), glow=(180, 235, 255), strength=0.8, outer=26, mid=8, inner=1.6)
    # impact shock on the far right
    hit = (1330, 355)
    add_flare(img, hit[0], hit[1], 240, (130, 210, 255), 0.34)
    add_ring(img, hit[0], hit[1], 130, 100, (180, 235, 255), 0.42, 6, 3)
    add_ring(img, hit[0], hit[1], 210, 160, (100, 190, 255), 0.24, 5, 5)
    # charge arcs around the craft
    rng = np.random.default_rng(1041)
    for i in range(5):
        sx = rng.uniform(60, 720)
        sy = rng.uniform(420, 760)
        add_arc(img, (sx, sy), (muzzle[0] - 40, muzzle[1] + 40), (130, 220, 255), 1042 + i, width=4, strength=0.42, jag=36, segments=15)
    # ground glow under the tank
    add_glow_ellipse(img, 400, 760, 460, 100, (70, 170, 255), 0.16)
    paste_craft(img, cut, xf, rim=(100, 200, 255), rim_strength=0.32, gain=1.06, grade_tint=(0.99, 1.0, 1.02), sat=1.28)
    # muzzle flash & hot sparks
    add_flare(img, muzzle[0], muzzle[1], 105, (180, 242, 255), 0.50, 2.0)
    add_cross(img, muzzle[0], muzzle[1], 105, 4, (225, 248, 255), 0.28)
    add_flare(img, hit[0], hit[1], 95, (235, 248, 255), 0.42)
    add_cross(img, hit[0], hit[1], 130, 3, (225, 248, 255), 0.24)
    ov = new_overlay()
    rng = np.random.default_rng(1043)
    for i in range(12):
        ang = rng.uniform(-1.1, 1.1)
        r = rng.uniform(90, 250)
        add_shard(ov, (hit[0] + r * math.cos(ang), hit[1] + r * math.sin(ang) * 0.7), rng.uniform(9, 20), 1200 + i, color=(150, 195, 235))
    composite_overlay(img, ov)
    add_sparks(img, (muzzle[0] + 30, muzzle[1] + 20), 46, 210, (180, 240, 255), 1044, 0.75, 58)
    add_sparks(img, hit, 40, 240, (170, 232, 255), 1045, 0.7, 52)
    add_dots(img, 36, 300, 1480, 120, 500, (170, 230, 255), 1046, 4.5, 0.5)
    return finish(img, "xio_ultimate_particle")


def card_sssp_private_car(cuts):
    """私车公用：科特队专用车（科学特捜隊専用車）+ 金色「光明」光环 / 车灯。"""
    img = load_bg("night_road", tint=(0.95, 0.97, 1.06))
    add_glow_ellipse(img, 960, 470, 600, 360, (255, 180, 90), 0.13)
    # golden rays of "light"
    add_rays(img, 960, 470, 15, 700, (255, 208, 128), 0.075, 201, width=30)
    add_ring(img, 960, 470, 450, 210, (255, 208, 128), 0.19, 8, 7)
    add_ring(img, 960, 470, 540, 268, (255, 196, 110), 0.10, 6, 10)
    add_dots(img, 44, 240, 1460, 140, 700, (255, 220, 150), 202, 5, 0.5)
    cut = cuts["sssp_car"]
    xf = make_xf(cut, 555, 300, 1.5)
    hl1 = map_pt(xf, 38, 232)
    hl2 = map_pt(xf, 76, 246)
    # warm headlight cones toward the lower-left
    add_cone(img, hl1, (150, 690), 18, 170, color=(255, 225, 170), strength=0.13, blur=40)
    add_cone(img, hl2, (230, 730), 18, 190, color=(255, 225, 170), strength=0.13, blur=40)
    paste_craft(img, cut, xf, rim=(255, 205, 128), rim_strength=0.42, gain=0.91, contrast=1.13, grade_tint=(0.98, 0.99, 1.02), sat=1.08)
    for hl in (hl1, hl2):
        add_flare(img, hl[0], hl[1], 52, (255, 228, 175), 0.40, 2.0)
        add_cross(img, hl[0], hl[1], 40, 3, (255, 245, 220), 0.18)
    # golden halo arc over the car (blessing / light)
    add_arc(img, (520, 400), (1450, 330), (255, 215, 140), 203, width=5, strength=0.26, jag=34, segments=24, blur_r=5)
    add_sparks(img, (960, 420), 44, 380, (255, 215, 140), 204, 0.42, 40)
    add_dots(img, 36, 500, 1450, 190, 720, (255, 230, 170), 205, 4, 0.55)
    return finish(img, "sssp_private_car")


def card_heavy_anesthetic(cuts):
    """强效麻醉弹：小型威托（小型ビートル）+ 青绿色麻醉弹光 / 催眠波纹。"""
    img = load_bg("retro_citynight", tint=(0.96, 1.0, 1.08))
    add_stars(img, 50, 105, color=(0.75, 0.88, 1.0))
    add_glow_ellipse(img, 300, 600, 460, 260, (40, 190, 140), 0.20)
    cut = cuts["mini_vtol"]
    xf = make_xf(cut, 700, 180, 1.86)
    muzzle = map_pt(xf, 20, 158)
    tgt = (300, 600)
    # tranquilizer light shot: green-white glowing bolt with a soft trail
    add_beam(img, muzzle, (330, 592), 12, 40, core=(200, 255, 225), glow=(40, 205, 140), strength=0.80, outer=32, mid=10, inner=2.0)
    add_flare(img, 330, 592, 86, (80, 235, 170), 0.45)
    add_flare(img, tgt[0], tgt[1], 190, (50, 220, 150), 0.26)
    # hypnotic / sedative ripple rings
    for i, (rx, ry, st, wd) in enumerate([(64, 40, 0.60, 5), (112, 70, 0.48, 4), (172, 108, 0.36, 4), (244, 152, 0.24, 3)]):
        add_ring(img, tgt[0], tgt[1], rx, ry, (110, 245, 190), st, wd, 3)
    add_ring(img, tgt[0], tgt[1], 48, 48, (200, 255, 230), 0.66, 4, 2)
    # drifting sleepy mist / motes
    add_glow_ellipse(img, 360, 560, 230, 120, (80, 240, 180), 0.20)
    add_glow_ellipse(img, 210, 640, 200, 110, (60, 220, 160), 0.18)
    paste_craft(img, cut, xf, rim=(110, 255, 200), rim_strength=0.38, gain=1.05, grade_tint=(0.98, 1.02, 1.0), sat=1.14)
    add_flare(img, muzzle[0], muzzle[1], 66, (170, 255, 220), 0.50, 2.0)
    add_cross(img, muzzle[0], muzzle[1], 54, 3, (215, 255, 238), 0.24)
    add_sparks(img, (330, 592), 26, 120, (140, 250, 200), 1051, 0.55, 34)
    add_sparks(img, tgt, 18, 150, (120, 245, 190), 1052, 0.42, 30)
    add_dots(img, 46, 60, 720, 380, 740, (150, 255, 210), 1053, 5, 0.55)
    # small rising sedative bubbles
    rng = np.random.default_rng(1054)
    for i in range(9):
        cx = rng.uniform(120, 520)
        cy = rng.uniform(470, 700)
        add_ring(img, cx, cy, rng.uniform(8, 18), rng.uniform(8, 18), (150, 255, 215), 0.34, 2, 2)
    return finish(img, "heavy_anesthetic")


def card_mars133_hoist(cuts):
    """吊装：喷气威托（ジェットビートル S111）吊装火星133 射线枪（MARS-133）+ 四连打击爆点。"""
    img = load_bg("night_clouds", tint=(0.98, 0.98, 1.06))
    add_stars(img, 36, 106, color=(0.80, 0.86, 1.0))
    add_glow_ellipse(img, 170, 600, 480, 330, (255, 150, 70), 0.22)
    add_glow_ellipse(img, 1140, 170, 460, 260, (255, 190, 110), 0.18)
    impacts = [(128, 492), (86, 566), (128, 648), (212, 706)]
    cutg = cuts["mars133"]
    xfg = make_xf(cutg, 330, 440, 1.02)
    gz = map_pt(xfg, 8, 128)
    # four strike beams from the MARS-133 muzzle to the hit sparks
    for i, imp in enumerate(impacts):
        add_beam(img, gz, imp, 14, 30, core=(255, 248, 225), glow=(255, 150, 60), strength=0.62, outer=26, mid=9, inner=2.0)
        add_flare(img, imp[0], imp[1], 74, (255, 180, 90), 0.30)
        add_ring(img, imp[0], imp[1], 44 + i * 5, 31 + i * 4, (255, 215, 150), 0.36, 4, 3)
    # Jet Beetle (S111)
    cutj = cuts["jet_vtol"]
    xfj = make_xf(cutj, 745, 15, 1.45)
    paste_craft(img, cutj, xfj, rim=(255, 200, 120), rim_strength=0.40, gain=1.04, grade_tint=(1.01, 1.0, 0.98), sat=1.16)
    # hoist cables from the Jet's belly to the MARS-133 gun
    c1 = map_pt(xfj, 252, 202)
    c2 = map_pt(xfj, 288, 190)
    add_cable(img, c1, (838, 462), 26, color=(225, 232, 245), strength=0.90, width=6)
    add_cable(img, c2, (962, 482), 38, color=(225, 232, 245), strength=0.86, width=5)
    # the official MARS-133 ray gun
    paste_craft(img, cutg, xfg, rim=(255, 190, 110), rim_strength=0.42, gain=1.06, grade_tint=(1.01, 1.0, 0.98), sat=1.10)
    add_flare(img, gz[0], gz[1], 78, (255, 225, 170), 0.52, 2.0)
    add_cross(img, gz[0], gz[1], 60, 3, (255, 240, 210), 0.24)
    # cable attachment glints
    for p in (c1, (838, 462)):
        add_flare(img, p[0], p[1], 26, (255, 235, 190), 0.55, 2.0)
    ov = new_overlay()
    rng = np.random.default_rng(1061)
    for i in range(10):
        imp = impacts[i % len(impacts)]
        add_shard(ov, (imp[0] + rng.uniform(-70, 80), imp[1] + rng.uniform(-50, 50)), rng.uniform(8, 18), 1300 + i, color=(190, 175, 160))
    composite_overlay(img, ov)
    for i, imp in enumerate(impacts):
        add_sparks(img, imp, 22, 88, (255, 185, 95), 1062 + i, 0.68, 40)
        add_sparks(img, imp, 10, 66, (255, 235, 200), 1072 + i, 0.42, 26)
    add_sparks(img, gz, 18, 110, (255, 220, 160), 1082, 0.55, 36)
    add_dots(img, 30, 40, 700, 360, 760, (255, 205, 130), 1083, 4.5, 0.5)
    return finish(img, "mars133_hoist")


def card_spark8_cover(cuts):
    """火花8号掩护：宇宙威托（宇宙ビートル 117）+ 橙金色火花光弹连射 / 弹幕掩护。"""
    img = load_bg("space", tint=(0.90, 0.92, 1.04))
    add_stars(img, 90, 108, color=(0.82, 0.88, 1.0))
    add_glow_ellipse(img, 250, 590, 560, 360, (255, 140, 50), 0.20)
    add_glow_ellipse(img, 1340, 280, 400, 250, (30, 70, 150), 0.28)
    cut = cuts["space_vtol"]
    xf = make_xf(cut, 650, 105, 1.80)
    nose = map_pt(xf, 12, 232)
    # Spark 8 barrage: fan of golden-orange light bullets (abstract light effect, no invented gun hardware)
    shots = [
        ((660, 500), (96, 452), 18, 10),
        ((650, 535), (64, 548), 20, 10),
        ((665, 570), (118, 648), 20, 10),
        ((640, 588), (258, 716), 17, 9),
        ((630, 468), (40, 410), 16, 8),
        ((676, 555), (330, 558), 14, 8),
    ]
    for i, (p0, p1, w0, w1) in enumerate(shots):
        add_beam(img, p0, p1, w0, w1, core=(255, 250, 220), glow=(255, 130, 40), strength=0.86, outer=26, mid=8, inner=2.4)
        add_flare(img, p1[0], p1[1], 72, (255, 175, 80), 0.34)
        add_ring(img, p1[0], p1[1], 38 + i * 3, 27 + i * 2, (255, 215, 150), 0.38, 4, 3)
    # warm ground / debris glow on the left
    add_glow_ellipse(img, 120, 680, 330, 170, (255, 170, 80), 0.10)
    paste_craft(img, cut, xf, rim=(255, 180, 95), rim_strength=0.40, gain=1.06, grade_tint=(1.01, 1.0, 0.98), sat=1.16)
    add_flare(img, nose[0], nose[1], 70, (255, 225, 165), 0.50, 2.0)
    add_cross(img, nose[0], nose[1], 58, 3, (255, 242, 215), 0.24)
    ov = new_overlay()
    rng = np.random.default_rng(1081)
    for i in range(12):
        idx = i % len(shots)
        imp = shots[idx][1]
        add_shard(ov, (imp[0] + rng.uniform(-80, 70), imp[1] + rng.uniform(-60, 60)), rng.uniform(8, 19), 1400 + i, color=(200, 170, 130))
    composite_overlay(img, ov)
    for i, (p0, p1, w0, w1) in enumerate(shots):
        add_sparks(img, p1, 22, 82, (255, 190, 100), 1090 + i, 0.70, 40)
        add_sparks(img, p1, 8, 60, (255, 240, 205), 1100 + i, 0.45, 26)
    add_sparks(img, nose, 20, 130, (255, 215, 150), 1110, 0.55, 40)
    add_dots(img, 40, 40, 900, 380, 760, (255, 205, 135), 1111, 4.5, 0.55)
    return finish(img, "spark8_cover")


RECIPES = {
    "xio_scan": card_xio_scan,
    "xio_particle_shot": card_xio_particle_shot,
    "xio_tactical_strike": card_xio_tactical_strike,
    "xio_ultimate_particle": card_xio_ultimate_particle,
    "sssp_private_car": card_sssp_private_car,
    "heavy_anesthetic": card_heavy_anesthetic,
    "mars133_hoist": card_mars133_hoist,
    "spark8_cover": card_spark8_cover,
}


def compose_all(only=None):
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    CARDS_DIR.mkdir(parents=True, exist_ok=True)
    cuts = {}
    for n in ("sssp_car", "mini_vtol", "jet_vtol", "space_vtol"):
        cuts[n] = extract_sssp(n)
    for n in XIO_FILES:
        cuts[n] = extract_xio(n)
    cuts["mars133"] = extract_mars133()
    # recipe -> (cut name)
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
    mode = args[0] if args else "cutouts"
    if mode == "cutouts":
        preview_cutouts()
    elif mode in ("compose", "all"):
        compose_all(only)
        if mode == "all":
            preview_cutouts()
