"""CHESTER 后的 A 组（GUTS/胜利队线）8 张特有卡卡图。

原则：机体像素只来自官方商品图 / 官方发售商品照片 / 既有官方立绘，
本脚本只做抠图、等比缩放、整体色调统一与程序合成光效，不重绘机体。
背景全部程序生成（深色星空/星云），不使用 AI 重新生成机体。
输出 375x200 / RGB / 40 色到 assets/art/cards/。
"""
import os
import sys
import math
from collections import deque
from pathlib import Path

ROOT = Path(r"D:\ultraroglike")
DEPS = ROOT / "assets/raw/cardart-guts/_pydeps"
if DEPS.exists():
    sys.path.insert(0, str(DEPS))
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance

try:
    import cv2
except Exception:
    cv2 = None

W, H = 1500, 800
YY, XX = np.mgrid[0:H, 0:W].astype(np.float32)
REF = ROOT / "assets/ref/cardart-guts"
RAW = ROOT / "assets/raw/cardart-guts"
CARDS = ROOT / "assets/art/cards"
SAMPLES = ROOT / "card_art_samples/guts"
RAW.mkdir(parents=True, exist_ok=True)
SAMPLES.mkdir(parents=True, exist_ok=True)

CARD_IDS = ["falcon_armament", "exj_freeze", "exj_heat", "max_cannon",
            "spark_cannon", "three_body", "neo_max_cannon", "gyuvern_cannon"]


# ------------------------------------------------------------ mask helpers
def fill_holes(m):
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


def label_mask(mask):
    h, w = mask.shape
    lab = np.zeros((h, w), np.int32)
    sizes = {}
    cur = 0
    for y in range(h):
        for x in np.nonzero(mask[y])[0]:
            if lab[y, x]:
                continue
            cur += 1
            q = deque([(y, int(x))])
            lab[y, x] = cur
            n = 0
            while q:
                cy, cx = q.popleft()
                n += 1
                for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                    if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not lab[ny, nx]:
                        lab[ny, nx] = cur
                        q.append((ny, nx))
            sizes[cur] = n
    return lab, sizes


def mask_to_rgba(im, m, close=True, blur=0.6):
    mb = Image.fromarray((m * 255).astype("uint8"), "L")
    if close:
        mb = mb.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MinFilter(3))
    alpha = np.asarray(mb.filter(ImageFilter.GaussianBlur(blur))).astype(np.float32) / 255.0
    rgba = np.dstack([np.asarray(im.convert("RGB")), (alpha * 255).astype("uint8")])
    return np.asarray(im.convert("RGB")), alpha


def crop_rgba(im, m, tag):
    rgb, alpha = mask_to_rgba(im, m)
    rgba = np.dstack([rgb, (alpha * 255).astype("uint8")])
    ys, xs = np.nonzero(m)
    bbox = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
    out = Image.fromarray(rgba, "RGBA").crop(bbox)
    out.save(RAW / f"_cut_{tag}.png")
    print(f"[cut] {tag} {out.size} bbox={bbox}")
    return out


def extract_light_bg(name, th=30, ymax=None, minarea=400, keep_main=False, exclusions=(), tag=None):
    """白底官方商品图：按行估计背景色，差分取前景。"""
    im = Image.open(REF / name).convert("RGB")
    a = np.asarray(im).astype(np.float32)
    h, w, _ = a.shape
    strip = np.concatenate([a[:, :14, :], a[:, w - 14:, :]], axis=1)
    bg = np.median(strip, axis=1)[:, None, :]
    diff = np.max(np.abs(a - bg), axis=2)
    mask = diff > th
    if ymax:
        mask[ymax:, :] = False
    for x0, y0, x1, y1 in exclusions:
        mask[y0:y1, x0:x1] = False
    lab, sizes = label_mask(mask)
    if keep_main:
        main = max(sizes, key=sizes.get)
        m = lab == main
    else:
        keep = [k for k, v in sizes.items() if v >= minarea]
        m = np.isin(lab, keep)
    m = fill_holes(m)
    return crop_rgba(im, m, tag or name[:-4])


def extract_starfield(name, tag, rth=60, gth=60, ymin=320, ymax=1120, info_cut=False):
    im = Image.open(REF / name).convert("RGB")
    a = np.asarray(im).astype(np.float32)
    h, w, _ = a.shape
    R, G = a[..., 0], a[..., 1]
    mask = (R > rth) | (G > gth)
    mask[:ymin, :] = False
    mask[ymax:, :] = False
    if info_cut:
        mask[905:, 490:] = False
    lab, sizes = label_mask(mask)
    keep = [k for k, v in sizes.items() if v >= 300]
    m = np.isin(lab, keep)
    m = fill_holes(m)
    return crop_rgba(im, m, tag)


def extract_sperio():
    """官方 SGM-09 商品照片抠图（GrabCut，阴影用多边形排除）。"""
    if cv2 is None:
        raise RuntimeError("cv2 missing (install deps)")
    img = cv2.imread(str(REF / "sperio_ref_daina51.jpg"))
    h, w = img.shape[:2]
    poly = [(67, 280), (110, 215), (205, 185), (212, 105), (330, 85), (345, 25), (420, 60),
            (430, 95), (575, 142), (680, 85), (700, 140), (755, 285), (740, 385), (640, 412),
            (615, 350), (560, 395), (540, 438), (420, 440), (355, 425), (315, 450), (200, 458),
            (110, 450), (80, 370)]
    mask = np.zeros((h, w), np.uint8)
    cv2.fillPoly(mask, [np.array(poly, np.int32)], cv2.GC_PR_FGD)
    b, g, r = [x.astype(np.int32) for x in cv2.split(img)]
    mx = np.maximum(np.maximum(r, g), b)
    mask[460:, :] = cv2.GC_BGD
    mask[430:, :250] = cv2.GC_BGD
    red = (r > 130) & (r > g + 40)
    dark = mx < 85
    mask[red] = cv2.GC_FGD
    mask[dark & (mask != cv2.GC_BGD)] = cv2.GC_FGD
    bgd = np.zeros((1, 65), np.float64)
    fgd = np.zeros((1, 65), np.float64)
    cv2.grabCut(img, mask, None, bgd, fgd, 8, cv2.GC_INIT_WITH_MASK)
    m = np.where((mask == 2) | (mask == 0), 0, 1).astype("uint8")
    n, lab, stats, _ = cv2.connectedComponentsWithStats(m, 8)
    if n > 1:
        idx = 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])
        m = (lab == idx).astype("uint8")
    ff = m.copy()
    mk = np.zeros((h + 2, w + 2), np.uint8)
    cv2.floodFill(ff, mk, (0, 0), 2)
    m[ff == 0] = 1
    rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    rgba = np.dstack([rgb, (m * 255).astype("uint8")])
    ys, xs = np.nonzero(m)
    bbox = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
    out = Image.fromarray(rgba, "RGBA").crop(bbox)
    out.save(RAW / "_cut_sperio.png")
    print(f"[cut] sperio {out.size} bbox={bbox}")
    return out


# ------------------------------------------------------------ drawing utils
def blur_mask(mask, radius):
    if radius <= 0:
        return mask
    m = Image.fromarray((np.clip(mask, 0, 1) * 255).astype(np.uint8), "L")
    return np.asarray(m.filter(ImageFilter.GaussianBlur(radius))).astype(np.float32) / 255.0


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
    add_mask(img, np.asarray(m).astype(np.float32) / 255.0, color, strength, 3)


def quad_mask(p0, p1, w0, w1):
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    dx, dy = p1[0] - p0[0], p1[1] - p0[1]
    L = math.hypot(dx, dy) or 1.0
    px, py = -dy / L, dx / L
    pts = [(p0[0] + px * w0 / 2, p0[1] + py * w0 / 2),
           (p1[0] + px * w1 / 2, p1[1] + py * w1 / 2),
           (p1[0] - px * w1 / 2, p1[1] - py * w1 / 2),
           (p0[0] - px * w0 / 2, p0[1] - py * w0 / 2)]
    d.polygon([(float(a), float(b)) for a, b in pts], fill=255)
    return np.asarray(m).astype(np.float32) / 255.0


def add_beam(img, p0, p1, w0, w1, core=(255, 255, 255), glow=(80, 180, 255), strength=1.0,
             outer=34, mid=10, inner=2.2):
    m = quad_mask(p0, p1, w0, w1)
    add_mask(img, m, glow, 0.42 * strength, outer)
    midc = tuple(int(a * 0.55 + b * 0.45) for a, b in zip(core, glow))
    add_mask(img, m, midc, 0.55 * strength, mid)
    add_mask(img, m, core, 0.90 * strength, inner)


def add_ring(img, cx, cy, rx, ry, color, strength, width=5, blur_r=3):
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), outline=255, width=width)
    add_mask(img, np.asarray(m).astype(np.float32) / 255.0, color, strength, blur_r)


def add_arc(img, p0, p1, color, seed, width=4, strength=0.7, jag=42, segments=14, blur_r=2.5):
    rng = np.random.default_rng(seed)
    pts = [p0]
    for i in range(1, segments):
        t = i / segments
        pts.append((p0[0] + (p1[0] - p0[0]) * t + rng.uniform(-jag, jag),
                    p0[1] + (p1[1] - p0[1]) * t + rng.uniform(-jag, jag)))
    pts.append(p1)
    for wd, st, br in ((width, strength, blur_r), (2, strength * 0.8, 0.5)):
        m = Image.new("L", (W, H), 0)
        d = ImageDraw.Draw(m)
        d.line([(float(x), float(y)) for x, y in pts], fill=255, width=wd, joint="curve")
        add_mask(img, np.asarray(m).astype(np.float32) / 255.0, color if wd > 2 else (240, 250, 255), st, br)


def add_sparks(img, center, n, spread, color, seed, intensity=0.8, length=55):
    rng = np.random.default_rng(seed)
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    for _ in range(n):
        ang = rng.uniform(0, 2 * math.pi)
        r = rng.uniform(0, spread)
        x = center[0] + r * math.cos(ang)
        y = center[1] + r * math.sin(ang) * 0.6
        L = rng.uniform(length * 0.3, length)
        ang2 = ang + rng.uniform(-0.5, 0.5)
        d.line([(x, y), (x + L * math.cos(ang2), y + L * math.sin(ang2))], fill=255, width=int(rng.integers(2, 5)))
    arr = np.asarray(m).astype(np.float32) / 255.0
    add_mask(img, arr, color, intensity, 4)
    add_mask(img, arr, (255, 250, 235), intensity * 0.7, 1)


def new_overlay():
    return Image.new("RGBA", (W, H), (0, 0, 0, 0))


def composite_overlay(img, overlay):
    a = np.asarray(overlay).astype(np.float32) / 255.0
    alpha = a[..., 3:4]
    img[:] = img * (1 - alpha) + a[..., :3] * alpha


def paste_craft(img, cut, ox, oy, scale, rim=(100, 170, 255), rim_strength=0.30,
                grade_tint=(0.99, 1.0, 1.04), contrast=1.05, gain=1.0, rim2=True):
    w, h = int(round(cut.width * scale)), int(round(cut.height * scale))
    craft = cut.resize((w, h), Image.LANCZOS)
    arr = np.asarray(craft).astype(np.float32) / 255.0
    rgb = arr[..., :3]
    rgb = np.clip((rgb - 0.5) * contrast + 0.5, 0, 1) * gain * np.array(grade_tint, dtype=np.float32)
    alpha = arr[..., 3]
    full = np.zeros((H, W), dtype=np.float32)
    full[oy:oy + h, ox:ox + w] = alpha
    glow = blur_mask(full, 24)
    add_mask(img, glow, rim, rim_strength)
    if rim2:
        glow2 = blur_mask(full, 8)
        add_mask(img, glow2, rim, rim_strength * 0.45)
    reg = img[oy:oy + h, ox:ox + w]
    img[oy:oy + h, ox:ox + w] = reg * (1 - alpha[..., None]) + np.clip(rgb, 0, 1) * alpha[..., None]
    return lambda x, y: (ox + x * scale, oy + y * scale)


# ------------------------------------------------------------ backgrounds
def space_bg(seed=1, tint=(22, 50, 110), top=(4, 8, 17), bottom=(9, 19, 34), stars=220):
    arr = np.zeros((H, W, 3), np.float32)
    for c in range(3):
        arr[..., c] = np.linspace(top[c], bottom[c], H, dtype=np.float32)[:, None] / 255.0
    rng = np.random.default_rng(seed)
    for cw, ch, st in ((20, 11, 0.27), (55, 30, 0.105), (130, 70, 0.04)):
        small = rng.random((ch, cw)).astype(np.float32)
        up = np.asarray(Image.fromarray((small * 255).astype(np.uint8), "L").resize((W, H), Image.BICUBIC)).astype(np.float32) / 255.0
        arr += (up ** 1.6)[..., None] * np.array(tint, np.float32) / 255.0 * st
    # stars
    for _ in range(stars):
        x = int(rng.integers(2, W - 2))
        y = int(rng.integers(2, H - 2))
        v = rng.uniform(0.16, 0.85)
        arr[y, x] += np.array([0.75, 0.86, 1.0], np.float32) * v
        if rng.random() < 0.25:
            arr[y, x + 1] += np.array([0.75, 0.86, 1.0], np.float32) * v * 0.4
    return arr


def load_art_base(name, zoom=1.0, center=(0.5, 0.5), gain=1.0):
    im = Image.open(ROOT / "assets/art_hd" / name).convert("RGB")
    im = im.resize((W, H), Image.LANCZOS)
    if zoom != 1.0:
        nw, nh = int(W * zoom), int(H * zoom)
        big = im.resize((nw, nh), Image.LANCZOS)
        ox = int((nw - W) * center[0])
        oy = int((nh - H) * center[1])
        im = big.crop((ox, oy, ox + W, oy + H))
    arr = np.asarray(im).astype(np.float32) / 255.0
    return np.clip(arr * gain, 0, 1)


# ------------------------------------------------------------ finalize
def finish(img, cid, master=True):
    arr = np.clip(img, 0, 1)
    arr = np.clip((arr - 0.006) * 1.04, 0, 1)
    r2 = ((XX - W / 2) / (W * 0.62)) ** 2 + ((YY - H / 2) / (H * 0.62)) ** 2
    vig = np.clip(1.0 - 0.20 * np.clip(r2 - 0.55, 0, 1), 0, 1)
    arr = arr * vig[..., None]
    m = Image.fromarray((np.clip(arr, 0, 1) * 255 + 0.5).astype(np.uint8), "RGB")
    if master:
        m.save(RAW / f"_master_{cid}.png")
    small = m.resize((375, 200), Image.BOX)
    small = ImageEnhance.Color(small).enhance(1.12)
    small = ImageEnhance.Contrast(small).enhance(1.06)
    q = small.quantize(colors=40, method=Image.MEDIANCUT).convert("RGB")
    q.save(CARDS / f"{cid}.png", "PNG")
    print(f"[final] {cid} 375x200 RGB colors={len(q.getcolors(maxcolors=100000))}")


# ------------------------------------------------------------ cards
def card_falcon_armament(cut):
    img = space_bg(seed=101, tint=(24, 58, 125))
    add_flare(img, 330, 260, 520, (40, 80, 175), 0.30)
    add_flare(img, 1240, 560, 420, (24, 64, 135), 0.20)
    s, ox, oy = 1.72, 470, 175
    to = lambda x, y: (ox + x * s, oy + y * s)
    # 机首炮口：官方 GUTS Wing 1 机首枪口位置（图注“機首の銃口がLEDで光る”）
    nose = to(8, 185)
    add_beam(img, nose, (-40, 300), 16, 88, core=(245, 255, 255), glow=(70, 180, 255), strength=1.0)
    add_flare(img, 30, 270, 230, (150, 230, 255), 0.55)
    paste_craft(img, cut, ox, oy, s, rim=(90, 180, 255), rim_strength=0.34)
    add_flare(img, nose[0], nose[1], 80, (180, 240, 255), 0.85, 2.0)
    add_cross(img, nose[0], nose[1], 80, 3, (210, 245, 255), 0.4)
    # 两处官方翼面武器舱（导弹舱/武器面板）能量化，表现“武装化改造”
    for (cx, cy), r in [((170, 65), 75), ((360, 190), 90)]:
        mx, my = to(cx, cy)
        add_flare(img, mx, my, r, (255, 190, 80), 0.55, 2.0)
        add_ring(img, mx, my, r * 1.5, r * 1.0, (255, 200, 100), 0.35, 4, 2.5)
    for i, (src, tgt) in enumerate([((1450, 120), to(170, 65)), ((1400, 690), to(360, 190))]):
        add_arc(img, src, tgt, (255, 205, 130), 111 + i, width=3, strength=0.45, jag=30, segments=12)
    add_sparks(img, nose, 30, 180, (140, 220, 255), 113, 0.55, 42)
    add_sparks(img, to(170, 65), 24, 150, (255, 185, 80), 114, 0.6, 35)
    add_sparks(img, to(360, 190), 24, 150, (255, 185, 80), 115, 0.6, 35)
    finish(img, "falcon_armament")


def card_exj_freeze(cut):
    img = space_bg(seed=102, tint=(18, 60, 125))
    add_flare(img, 420, 260, 560, (40, 110, 210), 0.34)
    add_flare(img, 1150, 560, 360, (30, 80, 170), 0.15)
    s, ox, oy = 1.10, 470, 35
    to = lambda x, y: (ox + x * s, oy + y * s)
    # 冷光束由官方 EX-J 左翼尖光束炮位（图中翼尖炮口）发出
    muzzle = to(155, 95)
    add_beam(img, muzzle, (-40, 70), 18, 106, core=(245, 255, 255), glow=(80, 190, 255), strength=1.0)
    add_flare(img, -10, 90, 360, (120, 225, 255), 0.45)
    paste_craft(img, cut, ox, oy, s, rim=(100, 200, 255), rim_strength=0.34)
    add_flare(img, muzzle[0], muzzle[1], 95, (190, 240, 255), 0.85, 2.0)
    add_cross(img, muzzle[0], muzzle[1], 90, 3, (210, 245, 255), 0.4)
    # 冰晶 / 霜雾粒子
    rng = np.random.default_rng(12)
    for i in range(70):
        x = rng.uniform(-10, 850)
        y = rng.uniform(20, 560)
        r = rng.uniform(2, 7)
        m = Image.new("L", (W, H), 0)
        ImageDraw.Draw(m).ellipse((x - r, y - r, x + r, y + r), fill=255)
        add_mask(img, np.asarray(m).astype(np.float32) / 255.0, (170, 230, 255), 0.5, 2)
    add_ring(img, muzzle[0] - 200, muzzle[1] + 10, 170, 70, (120, 220, 255), 0.16, 5, 4)
    add_sparks(img, muzzle, 28, 170, (160, 230, 255), 121, 0.55, 38)
    finish(img, "exj_freeze")


def card_exj_heat(cut):
    img = space_bg(seed=103, tint=(100, 35, 25), top=(10, 5, 8), bottom=(24, 10, 10))
    add_flare(img, 380, 540, 540, (200, 70, 30), 0.34)
    add_flare(img, 1100, 170, 420, (120, 40, 30), 0.20)
    s, ox, oy = 1.14, 405, 30
    to = lambda x, y: (ox + x * s, oy + y * s)
    # 高热光束由官方 EX-J 前部（β号红白机首）位置发出
    muzzle = to(38, 590)
    add_beam(img, muzzle, (-40, 690), 34, 150, core=(255, 250, 230), glow=(255, 90, 30), strength=1.0)
    add_flare(img, 15, 650, 400, (255, 160, 70), 0.5)
    paste_craft(img, cut, ox, oy, s, rim=(255, 140, 80), rim_strength=0.34)
    add_flare(img, muzzle[0], muzzle[1], 115, (255, 220, 170), 0.9, 2.0)
    add_cross(img, muzzle[0], muzzle[1], 110, 3, (255, 235, 200), 0.45)
    add_ring(img, muzzle[0] - 170, muzzle[1] + 10, 190, 62, (255, 140, 60), 0.18, 6, 4)
    add_sparks(img, muzzle, 48, 215, (255, 150, 60), 131, 0.85, 60)
    add_sparks(img, (60, 680), 26, 150, (255, 200, 110), 132, 0.6, 45)
    finish(img, "exj_heat")


def card_max_cannon():
    img = load_art_base("yagdrasil.png")
    # 已有官方立绘（900x480）等比放大；保持原背景/地球，仅叠加光效
    add_flare(img, 760, 320, 380, (60, 140, 255), 0.22)
    # 船体中部 Delac 炮基座（官方原画约 x=290,y=168 → 1500x800 比例约 483,280）
    origin = (760, 360)
    target = (-60, 470)
    add_beam(img, origin, target, 48, 170, core=(245, 252, 255), glow=(80, 170, 255), strength=1.0,
             outer=44, mid=12, inner=2.4)
    add_flare(img, origin[0], origin[1], 140, (200, 235, 255), 0.80, 2.0)
    add_flare(img, 60, 465, 330, (160, 225, 255), 0.55)
    add_ring(img, 760, 345, 150, 100, (100, 190, 255), 0.28, 6, 4)
    add_ring(img, 760, 345, 220, 150, (80, 160, 255), 0.16, 5, 5)
    add_cross(img, origin[0], origin[1], 150, 4, (220, 245, 255), 0.5)
    add_sparks(img, origin, 40, 260, (160, 225, 255), 141, 0.55, 65)
    finish(img, "max_cannon")


def card_spark_cannon(cut):
    img = space_bg(seed=105, tint=(140, 85, 25), top=(10, 8, 5), bottom=(26, 18, 10))
    add_flare(img, 300, 470, 560, (255, 150, 40), 0.38)
    s, ox, oy = 1.32, 590, 90
    to = lambda x, y: (ox + x * s, oy + y * s)
    muzzle = to(55, 350)
    # 火花轰炮（Spark Bomber）：由官方机下部机首炮位向前下方发射
    add_beam(img, muzzle, (-40, 655), 46, 175, core=(255, 252, 220), glow=(255, 140, 30), strength=1.0,
             outer=46, mid=12, inner=2.5)
    add_flare(img, 30, 640, 380, (255, 180, 70), 0.6)
    paste_craft(img, cut, ox, oy, s, rim=(255, 160, 80), rim_strength=0.32)
    add_flare(img, muzzle[0], muzzle[1], 150, (255, 225, 160), 0.95, 2.0)
    add_cross(img, muzzle[0], muzzle[1], 160, 4, (255, 240, 200), 0.55)
    add_ring(img, muzzle[0] - 190, muzzle[1] - 40, 210, 120, (255, 175, 70), 0.18, 6, 5)
    # 金色电弧与碎火花（“火花”感）
    for i in range(4):
        add_arc(img, (muzzle[0] - 160 - i * 40, muzzle[1] - 150 + i * 70), muzzle,
                (255, 190, 90), 150 + i, width=4, strength=0.55, jag=36, segments=14)
    add_sparks(img, muzzle, 60, 260, (255, 170, 70), 153, 0.9, 70)
    add_sparks(img, (80, 650), 35, 190, (255, 210, 120), 154, 0.7, 50)
    finish(img, "spark_cannon")


def card_three_body(cuts):
    img = space_bg(seed=106, tint=(22, 58, 125))
    add_flare(img, 750, 390, 620, (40, 95, 185), 0.20)
    add_stars_extra = None
    ca, cb, cg = cuts
    # 三机均为官方 GUTS Eagle α/β/γ 单机图；大小与位置错落，表现分离形态
    ta = paste_craft(img, ca, 50, 60, 0.68, rim=(90, 170, 255), rim_strength=0.36)
    tb = paste_craft(img, cb, 740, 35, 0.88, rim=(90, 170, 255), rim_strength=0.36)
    tg = paste_craft(img, cg, 760, 430, 0.70, rim=(110, 180, 255), rim_strength=0.36)
    # 三体分离的能量纽带（只画光/线，不改机体）
    center = (750, 390)
    for i, (cut, mp) in enumerate([(ca, ta), (cb, tb), (cg, tg)]):
        add_arc(img, center, mp(cut.width * 0.5, cut.height * 0.5), (120, 200, 255), 161 + i,
                width=4, strength=0.35, jag=35, segments=14, blur_r=3.0)
    add_ring(img, 750, 390, 250, 150, (100, 185, 255), 0.10, 4, 4)
    add_ring(img, 750, 390, 120, 72, (190, 230, 255), 0.14, 3, 2.5)
    add_flare(img, 750, 390, 55, (180, 225, 255), 0.30, 2.0)
    # 速度线 / 分离轨迹
    for i in range(9):
        y = 80 + i * 75
        add_beam(img, (1380, y + 20), (1150, y), 2, 8, core=(170, 225, 255), glow=(50, 140, 255), strength=0.22, outer=12, mid=4, inner=1)
    add_sparks(img, (750, 390), 30, 320, (160, 215, 255), 165, 0.45, 45)
    finish(img, "three_body")


def card_neo_max_cannon():
    img = load_art_base("kurakof.png", gain=1.16)
    add_flare(img, 720, 480, 430, (80, 110, 255), 0.28)
    # 新麦克斯炮：由库拉克呼正面中央舰首发射，蓝白主束 + 电气
    origin = (720, 500)
    target = (120, 790)
    add_beam(img, origin, target, 46, 185, core=(250, 252, 255), glow=(90, 140, 255), strength=1.0,
             outer=46, mid=12, inner=2.5)
    add_flare(img, origin[0], origin[1], 150, (190, 215, 255), 0.85, 2.0)
    add_flare(img, 140, 775, 360, (170, 200, 255), 0.55)
    for i in range(4):
        add_arc(img, (origin[0] + 160 - i * 80, origin[1] - 130 + i * 50), origin,
                (150, 170, 255), 171 + i, width=4, strength=0.55, jag=34, segments=14)
    add_ring(img, 730, 360, 130, 90, (120, 150, 255), 0.30, 5, 4)
    add_cross(img, origin[0], origin[1], 170, 4, (220, 235, 255), 0.5)
    add_sparks(img, origin, 40, 260, (160, 200, 255), 173, 0.6, 65)
    finish(img, "neo_max_cannon")


def card_gyuvern_cannon():
    img = load_art_base("kurakof.png", zoom=1.10, center=(0.5, 0.35), gain=1.16)
    add_flare(img, 730, 480, 430, (255, 120, 40), 0.28)
    # ギューベルン砲（热射线）：采用舰体两侧前部炮荚位置发 twin 热线；属程序演出
    m1 = (148, 330)
    m2 = (1320, 300)
    tgt = (735, 800)
    add_beam(img, m1, tgt, 30, 95, core=(255, 245, 210), glow=(255, 85, 30), strength=0.95, outer=38, mid=10, inner=2.2)
    add_beam(img, m2, tgt, 30, 95, core=(255, 245, 210), glow=(255, 85, 30), strength=0.95, outer=38, mid=10, inner=2.2)
    add_flare(img, 735, 740, 340, (255, 150, 60), 0.55)
    for mx, my in (m1, m2):
        add_flare(img, mx, my, 110, (255, 210, 150), 0.8, 2.0)
        add_cross(img, mx, my, 90, 3, (255, 225, 180), 0.4)
    add_ring(img, 735, 580, 240, 110, (255, 140, 60), 0.16, 6, 5)
    add_sparks(img, (735, 760), 60, 260, (255, 155, 65), 181, 0.85, 65)
    add_sparks(img, m1, 22, 130, (255, 200, 100), 182, 0.55, 40)
    add_sparks(img, m2, 22, 130, (255, 200, 100), 183, 0.55, 40)
    finish(img, "gyuvern_cannon")


def main():
    print("[extract]")
    cut_falcon = extract_light_bg("guts_wing1_official_1.jpg", th=30, tag="falcon")
    cut_exj = extract_starfield("exj2025_newscast_feature4.jpg", "exj", info_cut=True)
    cut_alpha = extract_light_bg("guts_eagle_atpress_4.jpg", th=30, ymax=760, tag="eagle_alpha")
    cut_beta = extract_light_bg("guts_eagle_atpress_6.jpg", th=30, ymax=760, tag="eagle_beta")
    cut_gamma = extract_light_bg("guts_eagle_atpress_8.jpg", th=30, ymax=760, tag="eagle_gamma")
    cut_sperio = extract_sperio()

    card_falcon_armament(cut_falcon)
    card_exj_freeze(cut_exj)
    card_exj_heat(cut_exj)
    card_max_cannon()
    card_spark_cannon(cut_sperio)
    card_three_body((cut_alpha, cut_beta, cut_gamma))
    card_neo_max_cannon()
    card_gyuvern_cannon()
    print("done")


if __name__ == "__main__":
    main()
