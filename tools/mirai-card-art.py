"""日比野未来 & 迫水真吾：19 张新卡卡图（官方参考抠图 + 程序光效合成）。

- 官方参考全部来自圆谷官方角色页 / 官方旧·CBC 怪獣図鑑 / 万代商品情报页的商品图；
- 机体与角色像素只做抠图、等比缩放、整体色调统一与轮廓光，不重绘、不改结构/涂装/标志；
- 背景为项目 Z-Image 工作流（fx_zimage_api.json）生成的纯背景（无主体）；
- 光束、电弧、光环、粒子、尾迹等卡面演出由 Pillow/NumPy 程序合成；
- 最后输出 375x200 / RGB / 精确 40 色到 assets/art/cards/<id>.png。

用法：
  python tools/mirai-card-art.py --cutouts   # 重建官方图抠图（assets/raw/mirai_cut_*.png）
  python tools/mirai-card-art.py            # 合成全部 19 张
  python tools/mirai-card-art.py --only <id>
  python tools/mirai-card-art.py --sheet    # 复核对比表/总览
"""
import argparse
import importlib.util
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ROOT = Path(r"D:\ultraroglike")
REF = ROOT / "assets/ref/mirai_shingo"
RAW = ROOT / "assets/raw"
CARDS = ROOT / "assets/art/cards"
SAMPLES = ROOT / "card_art_samples/mirai-shingo"
W, H = 1500, 800

# 复用东马快斗/DASH 批次已经验证过的绘图工具（同一项目的卡面合成风格）
_spec = importlib.util.spec_from_file_location("kaitoart", ROOT / "tools/kaito-card-art.py")
KA = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(KA)

YY, XX = KA.YY, KA.XX

# 背景（Z-Image, fx_zimage_api.json, 1216x640；种子见 SOURCES.md）
BG = {
    "orbit": ("mirai_bg_orbit.png", 20261235),
    "cobalt": ("mirai_bg_cobalt.png", 20261231),
    "twilight": ("mirai_bg_twilight.png", 20261232),
    "storm": ("mirai_bg_storm.png", 20261233),
    "flame": ("mirai_bg_flame.png", 20261234),
    "tech": ("mirai_bg_tech.png", 20261236),
}

# 官方参考 -> 抠图。roi 为源图坐标 (left, top, right, bottom)；None 表示整幅。
CUT_SOURCES = {
    "mebius": (None, None),
    "mebius_brave": ("bandai_mebiusbrave.jpg", None),
    "miclas": ("bandai_miclas55.jpg", None),
    "windom": ("bandai_windom124.jpg", None),
    "firewindom": ("cbc_firewindom_p006.jpg", (10, 4, 236, 323)),
    "winger": ("bandai_winger.jpg", (22, 175, 550, 530)),
    "loader": ("bandai_loader.jpg", (25, 55, 550, 470)),
    "booster": ("bandai_booster.jpg", None),
    "striker": ("bandai_striker.jpg", (30, 120, 545, 460)),
    "nest": ("bandai_phoenixnest.jpg", (18, 92, 540, 448)),
    "memdisp": ("bandai_memorydisplay.jpg", (188, 88, 548, 500)),
}

CUTS = {}


def _largest_component(alpha, thresh=96, grow=3):
    """只保留最大连通域（去掉商品照里的地勤人员、小道具、背景碎片），保留边缘软 alpha。"""
    from rembg import remove
    raise NotImplementedError


def build_cutouts(force=False):
    from rembg import remove, new_session
    session = None
    for name, (src, roi) in CUT_SOURCES.items():
        cache = RAW / f"mirai_cut_{name}.png"
        if cache.exists() and not force:
            continue
        if name == "mebius":
            im = Image.open(REF / "m78_mebius.png").convert("RGBA")
            a = np.asarray(im)[..., 3]
            ys, xs = np.nonzero(a > 8)
            cut = im.crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))
        else:
            if session is None:
                session = new_session("u2net")
            im = Image.open(REF / src).convert("RGB")
            if roi:
                im = im.crop(roi)
            out = remove(im, session=session, post_process_mask=True)
            rgba = np.asarray(out).astype(np.uint8).copy()
            a = rgba[..., 3]
            # 连通域（保留最大者 + 边缘软 alpha）
            from collections import deque
            h, w = a.shape
            lab = np.zeros((h, w), np.int32)
            comps = []
            cur = 0
            for y in range(h):
                for x in np.nonzero(a[y] > 96)[0]:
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
                            if 0 <= ny < h and 0 <= nx < w and a[ny, nx] > 96 and lab[ny, nx] == 0:
                                lab[ny, nx] = cur
                                q.append((ny, nx))
                    comps.append((n, cur))
            comps.sort(reverse=True)
            main = comps[0][1]
            keep = (lab == main)
            # 生长 2px 以保留边沿半透明
            k = Image.fromarray((keep * 255).astype(np.uint8), "L").filter(ImageFilter.MaxFilter(5))
            near = np.asarray(k) > 127
            rgba[..., 3] = np.where(near, a, 0).astype(np.uint8)
            ys, xs = np.nonzero(rgba[..., 3] > 8)
            cut = Image.fromarray(rgba, "RGBA").crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))
        cut.save(cache)
        print("cutout", name, cut.size, "->", cache)


def load_cuts():
    for name in CUT_SOURCES:
        CUTS[name] = Image.open(RAW / f"mirai_cut_{name}.png").convert("RGBA")
    # CARD-REDRAW-BRAVE-CRUSHER-01：官方 Gun Phoenix Striker 高清透明图（1600×1040）
    # 源自 assets/raw/mechgap/cut_gan_strike_phoenix.png（Fandom File:Gun_Phoenix_Striker.png，
    # 与 assets/art/gan_strike_phoenix.png 同源）；仅等比缩小缓存，未重绘。
    hr = RAW / "mirai_cut_striker_hr.png"
    if hr.exists():
        CUTS["striker_hr"] = Image.open(hr).convert("RGBA")


# ============================================================ backgrounds
def fit_cover(im):
    s = max(W / im.width, H / im.height)
    nw, nh = int(round(im.width * s)), int(round(im.height * s))
    im = im.resize((nw, nh), Image.LANCZOS)
    l, t = (nw - W) // 2, (nh - H) // 2
    return im.crop((l, t, l + W, t + H))


def load_bg(kind, flip=False, gain=0.92, sat=1.15, con=1.07, zoom=1.0, dx=0.0, dy=0.0):
    im = Image.open(RAW / BG[kind][0]).convert("RGB")
    if flip:
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    if zoom != 1.0:
        s = max(W / im.width, H / im.height) * zoom
        nw, nh = int(round(im.width * s)), int(round(im.height * s))
        im = im.resize((nw, nh), Image.LANCZOS)
        l = int((nw - W) * 0.5 + dx)
        t = int((nh - H) * 0.5 + dy)
        l = max(0, min(nw - W, l)); t = max(0, min(nh - H, t))
        im = im.crop((l, t, l + W, t + H))
    else:
        im = fit_cover(im)
    im = ImageEnhance.Color(im).enhance(sat)
    im = ImageEnhance.Contrast(im).enhance(con)
    arr = np.asarray(im).astype(np.float32) / 255.0
    return np.clip(arr * gain, 0, 1)


# ============================================================ finish
def finish(img, card_id, darken=1.0, target=40):
    arr = np.clip(img * darken, 0, 1)
    arr = np.clip((arr - 0.008) * 1.045, 0, 1)
    r2 = ((XX - W / 2) / (W * 0.62)) ** 2 + ((YY - H / 2) / (H * 0.62)) ** 2
    vig = np.clip(1.0 - 0.22 * np.clip(r2 - 0.55, 0, 1), 0, 1)
    arr = arr * vig[..., None]
    master = Image.fromarray((np.clip(arr, 0, 1) * 255 + 0.5).astype(np.uint8), "RGB")
    master.save(RAW / f"mirai_card_{card_id}_master.png")
    small = master.resize((375, 200), Image.BOX)
    small = ImageEnhance.Color(small).enhance(1.12)
    small = ImageEnhance.Contrast(small).enhance(1.06)
    q = small.quantize(colors=target, method=Image.MEDIANCUT).convert("RGB")
    q.save(CARDS / f"{card_id}.png", "PNG")
    colors = len(q.getcolors(maxcolors=100000))
    print(f"[final] {card_id}: {q.size[0]}x{q.size[1]} {q.mode} colors={colors}")
    assert q.size == (375, 200) and q.mode == "RGB" and colors == target, (card_id, q.size, q.mode, colors)
    return q


# ============================================================ shared effect helpers
add_mask = KA.add_mask
add_flare = KA.add_flare
add_cross = KA.add_cross
add_rays = KA.add_rays
add_beam = KA.add_beam
add_crescent = KA.add_crescent
add_arc = KA.add_arc
add_ring = KA.add_ring
add_ring_seg = KA.add_ring_seg
add_sparks = KA.add_sparks
new_overlay = KA.new_overlay
composite_overlay = KA.composite_overlay
paste_craft = KA.paste_craft
add_speed_lines = KA.add_speed_lines
add_exhaust = KA.add_exhaust
add_missile = KA.add_missile
blur_mask = KA.blur_mask
mask_from_pil = KA.mask_from_pil
add_poly_masks = KA.add_poly_masks
bezier = KA.bezier


def paste(img, name, cx, cy, width=None, scale=None, angle=0.0, flip=False, rim=(120, 190, 255),
          rim_strength=0.38, rim_outer=26, rim_inner=8, tint=(1.0, 1.0, 1.0), contrast=1.04, gain=1.0,
          shadow=False, opacity=1.0):
    """把抠图按目标中心 (cx,cy) 贴入；angle 为逆时针度数。返回(local->global) 坐标转换函数。"""
    cut = CUTS[name]
    if flip:
        cut = cut.transpose(Image.FLIP_LEFT_RIGHT)
    if width is not None:
        scale = width / cut.width
    w, h = max(1, int(round(cut.width * scale))), max(1, int(round(cut.height * scale)))
    c = cut.resize((w, h), Image.LANCZOS)
    if angle:
        c2 = c.rotate(angle, expand=True, resample=Image.BICUBIC)
        rot_off = ((c2.width - w) / 2.0, (c2.height - h) / 2.0)
    else:
        c2 = c
        rot_off = (0.0, 0.0)
    arr = np.asarray(c2).astype(np.float32) / 255.0
    rgb = np.clip((arr[..., :3] - 0.5) * contrast + 0.5, 0, 1) * gain * np.array(tint, dtype=np.float32)
    alpha = arr[..., 3] * opacity
    cw, ch = c2.size
    ox, oy = int(round(cx - cw / 2)), int(round(cy - ch / 2))
    # 贴图整幅落到母版（clip 由 numpy 切片完成）
    full = np.zeros((H, W), dtype=np.float32)
    x0, y0 = max(0, ox), max(0, oy)
    x1, y1 = min(W, ox + cw), min(H, oy + ch)
    if x1 <= x0 or y1 <= y0:
        return lambda x, y: (cx, cy)
    sx0, sy0 = x0 - ox, y0 - oy
    a = alpha[sy0:sy0 + (y1 - y0), sx0:sx0 + (x1 - x0)]
    full[y0:y1, x0:x1] = a
    if shadow:
        sm = blur_mask(np.roll(np.roll(full, 18, axis=0), 10, axis=1), 26)
        img[:] = img * (1 - 0.35 * sm[..., None])
    glow = blur_mask(full, rim_outer)
    glow2 = blur_mask(full, rim_inner)
    add_mask(img, glow, rim, rim_strength)
    add_mask(img, glow2, rim, rim_strength * 0.45)
    reg = img[y0:y1, x0:x1]
    img[y0:y1, x0:x1] = reg * (1 - a[..., None]) + np.clip(rgb[sy0:sy0 + (y1 - y0), sx0:sx0 + (x1 - x0)], 0, 1) * a[..., None]
    # local (unrotated cut pixel) -> global
    def to_global(x, y):
        px = (x * scale - w / 2.0) * (1 if not flip else 1)
        py = y * scale - h / 2.0
        if angle:
            th = math.radians(-angle)
            rx = px * math.cos(th) - py * math.sin(th)
            ry = px * math.sin(th) + py * math.cos(th)
            px, py = rx + rot_off[0], ry + rot_off[1]
        return (ox + cw / 2.0 + px, oy + ch / 2.0 + py)
    return to_global


def lightning(img, p0, p1, seed, color=(150, 225, 255), width=5, strength=0.8, jag=38, segs=16, branches=3, core=(245, 252, 255)):
    """锯齿电弧 + 少量分叉。"""
    rng = np.random.default_rng(seed)
    pts = [p0]
    dx, dy = p1[0] - p0[0], p1[1] - p0[1]
    L = math.hypot(dx, dy) or 1.0
    nx, ny = -dy / L, dx / L
    for i in range(1, segs):
        t = i / segs
        off = rng.uniform(-jag, jag) * math.sin(math.pi * t)
        pts.append((p0[0] + dx * t + nx * off, p0[1] + dy * t + ny * off))
    pts.append(p1)
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    d.line([(float(x), float(y)) for x, y in pts], fill=255, width=width, joint="curve")
    add_mask(img, mask_from_pil(m), color, strength, 10)
    m2 = Image.new("L", (W, H), 0)
    d2 = ImageDraw.Draw(m2)
    d2.line([(float(x), float(y)) for x, y in pts], fill=255, width=max(1, width // 2), joint="curve")
    add_mask(img, mask_from_pil(m2), core, strength * 0.95, 1.0)
    for b in range(branches):
        k = int(rng.integers(2, segs - 2))
        bx, by = pts[k]
        ang = math.atan2(dy, dx) + rng.uniform(-0.9, 0.9)
        bl = L * rng.uniform(0.12, 0.3)
        ex, ey = bx + bl * math.cos(ang), by + bl * math.sin(ang)
        m3 = Image.new("L", (W, H), 0)
        d3 = ImageDraw.Draw(m3)
        p = (bx, by)
        for j in range(1, 5):
            t = j / 4
            q = (bx + (ex - bx) * t + rng.uniform(-jag * 0.3, jag * 0.3), by + (ey - by) * t + rng.uniform(-jag * 0.3, jag * 0.3))
            d3.line([p, q], fill=255, width=max(1, width // 2))
            p = q
        add_mask(img, mask_from_pil(m3), color, strength * 0.68, 5)
        add_mask(img, mask_from_pil(m3), core, strength * 0.65, 0.7)
    return pts


def energy_disc(img, cx, cy, rx, ry, tilt=0.0, color=(90, 200, 255), strength=0.6, width=12):
    """倾斜圆环（tilt 为角度，用一组点绘制椭圆）。"""
    th = math.radians(tilt)
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    for i in range(100):
        a = 2 * math.pi * i / 100
        x = rx * math.cos(a); y = ry * math.sin(a)
        d.line([(cx + x * math.cos(th) - y * math.sin(th), cy + x * math.sin(th) + y * math.cos(th)),
                (cx + x * math.cos(th + 0.06) - y * math.sin(th + 0.06), cy + x * math.sin(th + 0.06) + y * math.cos(th + 0.06))],
               fill=255, width=width)
    add_mask(img, mask_from_pil(m), color, strength, 5)
    m2 = Image.new("L", (W, H), 0)
    d2 = ImageDraw.Draw(m2)
    for i in range(100):
        a = 2 * math.pi * i / 100
        x = rx * math.cos(a); y = ry * math.sin(a)
        d2.line([(cx + x * math.cos(th) - y * math.sin(th), cy + x * math.sin(th) + y * math.cos(th)),
                 (cx + x * math.cos(th + 0.06) - y * math.sin(th + 0.06), cy + x * math.sin(th + 0.06) + y * math.cos(th + 0.06))],
                fill=255, width=max(1, width // 3))
    add_mask(img, mask_from_pil(m2), (255, 255, 255), strength * 0.7, 1.5)


def phoenix_glow(img, cx, cy, scale=1.0, color=(255, 170, 70), strength=0.22):
    """以柔光/羽状光束补一层火焰氛围（不描画具体武器结构）。"""
    add_flare(img, cx, cy, 520 * scale, color, strength, 1.7)
    add_rays(img, cx, cy, 26, 140 * scale, 900 * scale, color, strength * 0.55, int(cx * 3 + cy), width=10,
             angle0=-math.pi * 0.95, spread=math.pi * 0.9)


# ============================================================ extra effect helpers
def tracer(img, p0, p1, glow=(255, 180, 70), core=(255, 252, 235), w=12, strength=0.85):
    add_beam(img, p0, p1, w * 0.25, w, core=core, glow=glow, strength=strength, outer=18, mid=6, inner=1.2,
             outer_strength=0.55, mid_strength=0.60, core_strength=0.95)
    add_flare(img, p1[0], p1[1], w * 2.3, glow, 0.7 * strength, 2.0)


def burst(img, cx, cy, color=(255, 180, 80), strength=0.8, r=110, seed=1):
    add_flare(img, cx, cy, r * 1.6, color, strength * 0.8, 2.0)
    add_flare(img, cx, cy, r * 0.6, (255, 255, 250), strength * 0.8, 2.0)
    add_cross(img, cx, cy, r * 1.3, 5, (255, 250, 235), strength * 0.6)
    add_rays(img, cx, cy, 14, r * 0.3, r * 1.55, color, strength * 0.5, seed, width=8, angle0=0.0, spread=2 * math.pi)


def shock_rings(img, cx, cy, color=(255, 190, 95), strength=0.65, rings=((120, 60, 8), (190, 95, 8), (270, 135, 7), (370, 185, 6))):
    for rx, ry, w in rings:
        add_ring(img, cx, cy, rx, ry, color, strength, w, 5, core=(255, 250, 235))


def glint_points(img, pts, color=(180, 230, 255), strength=0.35):
    for (x, y) in pts:
        add_flare(img, x, y, 44, color, strength, 2.2)


def symbol_infinity(img, cx, cy, a, b, color=(255, 205, 110), strength=0.55, width=16, angle=0.0):
    """Mebius 的 ∞ 光环（勒姆尼斯凯特曲线）——效果装饰。"""
    th = math.radians(angle)
    pts = []
    n = 180
    for i in range(n + 1):
        t = 2 * math.pi * i / n
        x = a * math.cos(t) / (1 + math.sin(t) ** 2)
        y = b * math.sin(t) * math.cos(t) / (1 + math.sin(t) ** 2)
        pts.append((cx + x * math.cos(th) - y * math.sin(th), cy + x * math.sin(th) + y * math.cos(th)))
    for w, c, st, bl in ((width * 3.2, color, strength * 0.65, 14), (width, color, strength * 0.86, 4),
                         (max(2, width // 3), (255, 252, 235), strength * 0.95, 1.2)):
        m = Image.new("L", (W, H), 0)
        d = ImageDraw.Draw(m)
        d.line([(float(x), float(y)) for x, y in pts], fill=255, width=int(max(1, round(w))), joint="curve")
        add_mask(img, mask_from_pil(m), c, st, bl)


def spiral_arc(img, cx, cy, r0, r1, a0, sweep, color=(120, 220, 255), core=(250, 255, 255),
               strength=0.55, width=14, squash=0.62, turns=1.0):
    """对数式螺旋弧带（风刃/护盾旋转纹）。"""
    n = 70
    pts, widths = [], []
    for i in range(n):
        t = i / (n - 1)
        ang = a0 + sweep * t
        r = r0 + (r1 - r0) * (t ** 1.25)
        pts.append((cx + r * math.cos(ang), cy + r * math.sin(ang) * squash))
        widths.append(max(1.0, width * (0.25 + 0.75 * math.sin(math.pi * min(1.0, 0.06 + 0.88 * t)))))
    m = add_poly_masks(pts, widths)
    add_mask(img, m, color, strength, 14)
    m2 = add_poly_masks(pts, [max(0.8, w * 0.32) for w in widths])
    add_mask(img, m2, core, strength * 0.9, 1.8)
    return pts


# ============================================================ recipes
def card_rapid_fire_cannon():
    """雁-飞翼号（Gun Winger）机首两侧 Beak Vulcan 连续速射。"""
    img = load_bg("cobalt", gain=0.95, sat=1.12)
    add_flare(img, 350, 380, 560, (255, 150, 70), 0.10)
    add_speed_lines(img, 80, 740, 16, (150, 210, 255), 1011, strength=0.24, width=(2, 8),
                    length=(180, 480), tilt=0.06)
    to = paste(img, "winger", 1040, 430, width=810, rim=(120, 195, 255), rim_strength=0.42,
               tint=(1.0, 0.99, 0.99), contrast=1.05)
    # 机首左右两门 Beak Vulcan 大致位置（官方商品图机首两侧）
    m1 = to(24, 222)
    m2 = to(48, 205)
    add_flare(img, m1[0], m1[1], 120, (255, 180, 75), 0.75, 2.0)
    add_flare(img, m2[0], m2[1], 110, (255, 190, 90), 0.70, 2.0)
    add_cross(img, m1[0], m1[1], 100, 4, (255, 245, 220), 0.55)
    add_cross(img, m2[0], m2[1], 90, 4, (255, 245, 220), 0.50)
    # 连射：两条主弹道 + 交错短划线，向左前方延伸
    rng = np.random.default_rng(1001)
    for k, (mx, my) in enumerate((m1, m2)):
        end = (-30, my - 115 - 45 * k)
        # 连续光轨（半透明）
        add_beam(img, end, (mx, my), 14, 24, core=(255, 246, 220), glow=(255, 150, 60), strength=0.42,
                 outer=20, mid=7, inner=1.2, outer_strength=0.32, mid_strength=0.42, core_strength=0.62)
        # 一组高亮曳光弹
        for j in range(7):
            t0 = 0.06 + j * 0.135 + rng.uniform(-0.02, 0.02)
            t1 = min(0.98, t0 + rng.uniform(0.035, 0.06))
            p0 = (end[0] + (mx - end[0]) * t0, end[1] + (my - end[1]) * t0)
            p1 = (end[0] + (mx - end[0]) * t1, end[1] + (my - end[1]) * t1)
            tracer(img, p0, p1, glow=(255, 175, 70) if j % 2 else (255, 205, 115), w=14 + 3 * (j % 2),
                   strength=0.80 + 0.06 * (j % 2))
        # 轻微散射短痕
        for j in range(12):
            t = rng.uniform(0.12, 0.98)
            ox = end[0] + (mx - end[0]) * t
            oy = end[1] + (my - end[1]) * t + rng.uniform(-28, 28)
            ln = rng.uniform(40, 120)
            tracer(img, (ox - ln, oy + rng.uniform(-6, 6)), (ox, oy), glow=(255, 190, 95), w=6, strength=0.55)
    # 左侧远处着弹火花
    burst(img, 40, 500, (255, 170, 70), 0.55, 95, 1012)
    add_sparks(img, m1, 22, 200, (255, 210, 130), 1013, 0.55, 40)
    add_sparks(img, (130, 380), 26, 260, (255, 200, 120), 1014, 0.50, 42)
    add_speed_lines(img, 100, 720, 10, (255, 205, 130), 1015, strength=0.16, width=(2, 5),
                    length=(140, 380), tilt=0.06)
    return finish(img, "rapid_fire_cannon")


def card_gatling_detonator():
    """加特林引爆器：Gun Booster 六门光束炮齐射（2 门机首 + 4 门机翼）。"""
    img = load_bg("orbit", gain=0.94, zoom=1.16, dx=-60, dy=10, sat=1.14)
    add_flare(img, 330, 410, 560, (70, 175, 255), 0.14)
    add_speed_lines(img, 80, 740, 18, (160, 220, 255), 1201, strength=0.22, width=(2, 8),
                    length=(180, 480), tilt=0.04)
    to = paste(img, "booster", 900, 440, width=960, rim=(110, 195, 255), rim_strength=0.46,
               contrast=1.05, gain=1.02, tint=(0.995, 1.0, 1.01))
    # 六个炮口（沿用官方商品图可辨的机首两门与翼下四门位置；光束为演出）
    emitters = [to(28, 225), to(70, 268), to(150, 188), to(178, 208), to(300, 195), to(365, 228)]
    targets = [(-40, 105), (-40, 235), (-40, 350), (-40, 470), (-40, 600), (-40, 725)]
    for i, ((ex, ey), (tx, ty)) in enumerate(zip(emitters, targets)):
        w0 = 15 + 4 * (i % 2)
        add_beam(img, (tx, ty), (ex, ey), w0 * 1.2, w0, core=(250, 253, 255), glow=(95, 190, 255), strength=0.88,
                 outer=24, mid=8, inner=1.6, outer_strength=0.42, mid_strength=0.56, core_strength=0.90)
        add_flare(img, ex, ey, 64, (150, 225, 255), 0.80, 2.0)
        add_flare(img, ex, ey, 28, (255, 255, 255), 0.80, 2.0)
        add_ring(img, ex, ey, 44, 44, (160, 230, 255), 0.44, 5, 4, core=(250, 255, 255))
        # 远处着弹光点
        add_flare(img, tx + 10, ty, 150, (140, 220, 255), 0.52, 2.0)
        add_flare(img, tx + 10, ty, 46, (255, 255, 255), 0.56, 2.0)
    add_sparks(img, (240, 410), 58, 420, (170, 230, 255), 1202, 0.55, 48)
    add_sparks(img, (640, 420), 40, 300, (255, 205, 120), 1203, 0.46, 44)
    add_sparks(img, (780, 440), 32, 300, (255, 205, 120), 1204, 0.42, 44)
    glint_points(img, [(330, 210), (500, 640), (760, 190), (980, 690)], (160, 228, 255), 0.30)
    return finish(img, "gatling_detonator")


def card_pulse_ray():
    """雁-装载号（Gun Loader）机首重粒子光束炮 Variable Pulser。"""
    img = load_bg("cobalt", gain=0.95, zoom=1.16, dx=60, sat=1.14)
    add_flare(img, 320, 420, 600, (60, 170, 255), 0.12)
    add_speed_lines(img, 80, 740, 16, (150, 220, 255), 1021, strength=0.22, width=(2, 8),
                    length=(180, 480), tilt=0.03)
    to = paste(img, "loader", 1040, 420, width=890, rim=(100, 185, 255), rim_strength=0.42,
               tint=(0.99, 1.0, 1.02), contrast=1.05)
    em = to(58, 318)
    tx, ty = -40, 430
    # 主光束（蓝白）
    add_beam(img, (tx, ty), em, 46, 74, core=(245, 252, 255), glow=(70, 170, 255), strength=1.0,
             outer=40, mid=12, inner=2.4, outer_strength=0.50, mid_strength=0.62, core_strength=0.95)
    add_beam(img, (tx, ty - 2), em, 12, 22, core=(255, 255, 255), glow=(150, 225, 255), strength=0.9,
             outer=18, mid=6, inner=1.4, outer_strength=0.45, mid_strength=0.55, core_strength=0.95)
    # 炮口核心
    add_flare(img, em[0], em[1], 180, (160, 225, 255), 0.85, 2.0)
    add_flare(img, em[0], em[1], 74, (255, 255, 255), 0.85, 2.0)
    add_cross(img, em[0], em[1], 150, 5, (245, 252, 255), 0.55)
    # 脉冲环（沿光束传播）
    for i, (dist, rx, ry, st) in enumerate([(0.10, 16, 78, 0.80), (0.26, 22, 100, 0.70), (0.44, 28, 122, 0.58),
                                            (0.63, 32, 140, 0.46), (0.83, 34, 150, 0.34)]):
        x = tx + (em[0] - tx) * dist
        y = ty + (em[1] - ty) * dist
        add_ring(img, x, y, rx, ry, (145, 225, 255), st, 9, 5, core=(250, 255, 255))
        add_ring(img, x - 26, y, rx * 0.72, ry * 0.92, (95, 190, 255), st * 0.55, 5, 5)
    # 远处脉冲爆点
    add_flare(img, 16, 428, 240, (120, 215, 255), 0.62, 2.0)
    add_flare(img, 16, 428, 80, (255, 255, 255), 0.55, 2.0)
    add_sparks(img, em, 46, 300, (160, 225, 255), 1022, 0.60, 52)
    add_sparks(img, (120, 430), 36, 280, (160, 225, 255), 1023, 0.55, 48)
    glint_points(img, [(330, 250), (520, 640), (740, 210), (870, 690)], (160, 225, 255), 0.28)
    return finish(img, "pulse_ray")


def card_miclas_brute():
    """米克拉斯（Mebius 玛凯特怪兽）蓄力冲撞 / 重拳。"""
    img = load_bg("twilight", flip=True, gain=0.92, zoom=1.12, dy=-30, sat=1.16)
    add_flare(img, 330, 440, 560, (255, 150, 80), 0.16)
    add_speed_lines(img, 60, 760, 26, (255, 210, 160), 1031, strength=0.28, width=(2, 10),
                    length=(180, 520), tilt=0.02)
    to = paste(img, "miclas", 1090, 445, width=360, rim=(120, 170, 255), rim_strength=0.42,
               contrast=1.07, gain=1.05, angle=7)
    # 前冲拳头（画面左侧的左手）与挥击弧
    fist = to(26, 305)
    add_flare(img, fist[0], fist[1], 130, (255, 185, 100), 0.62, 2.0)
    # 重击冲击波
    cx, cy = 330, 455
    burst(img, cx, cy, (255, 180, 90), 0.78, 115, 1032)
    shock_rings(img, cx, cy, (255, 200, 110), 0.62)
    add_crescent(img, (980, 160), (600, 250), (330, 430), 32, 12, glow=(255, 165, 80),
                 core=(255, 250, 235), strength=0.72, outer=22, mid=8)
    add_crescent(img, (1000, 720), (620, 660), (330, 500), 34, 14, glow=(255, 165, 80),
                 core=(255, 250, 235), strength=0.72, outer=22, mid=8)
    # 碎裂岩屑（程序合成的冲击碎块）
    ov = new_overlay()
    rng = np.random.default_rng(1033)
    for s in range(13):
        px = rng.uniform(120, 650)
        py = rng.uniform(190, 700)
        sz = rng.uniform(8, 24)
        KA.add_shard(ov, (px, py), sz, int(rng.integers(1, 9999)), color=(168, 158, 160))
    composite_overlay(img, ov)
    add_sparks(img, (340, 455), 46, 300, (255, 205, 130), 1034, 0.60, 50)
    add_sparks(img, (650, 380), 30, 300, (180, 215, 255), 1035, 0.40, 44)
    add_arc(img, (900, 560), (640, 470), (255, 210, 150), 1036, width=6, strength=0.55, jag=30, segments=12)
    add_arc(img, (880, 260), (650, 360), (255, 210, 150), 1037, width=5, strength=0.45, jag=26, segments=11)
    return finish(img, "miclas_brute")


def card_miclas_brute_shock():
    """电击米克拉斯（エレキミクラス）：外观同米克拉斯，双臂放電（官方设定）。"""
    img = load_bg("storm", gain=0.96, zoom=1.08, dx=-40, dy=10, sat=1.15)
    add_flare(img, 900, 420, 620, (60, 170, 255), 0.15)
    to = paste(img, "miclas", 1080, 445, width=360, rim=(90, 210, 255), rim_strength=0.62,
               contrast=1.07, gain=1.06, tint=(0.97, 1.0, 1.05), angle=4)
    f1 = to(24, 302)
    f2 = to(262, 340)
    for fp, sd in ((f1, 1041), (f2, 1042)):
        add_flare(img, fp[0], fp[1], 150, (110, 220, 255), 0.80, 2.0)
        add_flare(img, fp[0], fp[1], 62, (255, 255, 255), 0.80, 2.0)
        lightning(img, fp, (fp[0] - 330, fp[1] - 150), sd, width=6, strength=0.86, jag=42, segs=16, branches=3)
        lightning(img, fp, (fp[0] - 250, fp[1] + 190), sd + 1, color=(180, 230, 255), width=5, strength=0.76,
                  jag=36, segs=14, branches=2)
        lightning(img, fp, (fp[0] + 220, fp[1] - 190), sd + 2, color=(130, 200, 255), width=4, strength=0.60,
                  jag=30, segs=12, branches=2)
    # 双臂之间的蜂鸣电弧
    lightning(img, f1, f2, 1045, color=(200, 235, 255), width=4, strength=0.55, jag=40, segs=18, branches=1)
    add_ring(img, 1080, 450, 380, 300, (110, 210, 255), 0.34, 8, 8, core=(245, 252, 255))
    add_ring(img, 1080, 450, 470, 372, (70, 160, 255), 0.22, 6, 9)
    add_sparks(img, f1, 38, 300, (180, 235, 255), 1046, 0.62, 50)
    add_sparks(img, f2, 38, 280, (180, 235, 255), 1047, 0.62, 50)
    add_sparks(img, (650, 420), 40, 380, (190, 235, 255), 1048, 0.50, 46)
    glint_points(img, [(360, 240), (440, 560), (560, 330), (250, 420)], (150, 225, 255), 0.34)
    return finish(img, "miclas_brute_shock")


def card_brave_crusher_ray():
    """雁-强袭凤凰号（Gun Phoenix Striker）：机首主炮/机体向前发出金白+青白强光束。

    CARD-REDRAW-BRAVE-CRUSHER-01：旧版误画成梦比优斯本人（已废弃）。现主体为官方
    Gun Phoenix Striker 高清透明素材（与 data/config.json 的 gan_strike_phoenix 一致）；
    机体像素未重绘、未镜像，光束/冲击环/粒子为程序合成。
    """
    img = load_bg("cobalt", flip=False, gain=0.93, zoom=1.16, dx=30, dy=-8, sat=1.14)
    add_flare(img, 1000, 430, 600, (255, 160, 70), 0.12)
    add_speed_lines(img, 60, 760, 20, (170, 215, 255), 1051, strength=0.22, width=(2, 8),
                    length=(180, 480), tilt=0.02)
    to = paste(img, "striker_hr", 470, 420, width=750, angle=28.0, rim=(255, 195, 95), rim_strength=0.48,
               contrast=1.05, gain=1.02, tint=(1.0, 0.99, 1.0))
    # 机首最前端（1600×1040 官方抠图坐标 (1560,1010) 附近）与机身中轴方向 → 朝机首前方出射
    front = to(1560, 1010)
    back = to(1067, 533)
    ddx, ddy = front[0] - back[0], front[1] - back[1]
    L = math.hypot(ddx, ddy) or 1.0
    ux, uy = ddx / L, ddy / L
    px, py = -uy, ux
    end = (front[0] + ux * 900.0, front[1] + uy * 900.0)
    theta = math.degrees(math.atan2(uy, ux))
    # 主射线：金色外晕 + 青白中层 + 白热芯
    add_beam(img, end, front, 178, 88, core=(255, 244, 210), glow=(255, 155, 60), strength=0.36,
             outer=46, mid=14, inner=2.6, outer_strength=0.44, mid_strength=0.46, core_strength=0.34)
    add_beam(img, end, front, 96, 46, core=(250, 253, 255), glow=(85, 185, 255), strength=0.96,
             outer=42, mid=13, inner=2.2, outer_strength=0.50, mid_strength=0.62, core_strength=0.95)
    add_beam(img, end, front, 28, 15, core=(255, 255, 255), glow=(190, 235, 255), strength=0.88,
             outer=18, mid=6, inner=1.4, outer_strength=0.45, mid_strength=0.55, core_strength=0.95)
    # 炮口核心
    add_flare(img, front[0], front[1], 172, (255, 215, 130), 0.84, 2.0)
    add_flare(img, front[0], front[1], 72, (255, 255, 248), 0.84, 2.0)
    add_cross(img, front[0], front[1], 150, 4, (255, 250, 232), 0.54)
    add_ring(img, front[0] + ux * 26, front[1] + uy * 26, 78, 66, (255, 215, 130), 0.42, 8, 5,
             core=(252, 255, 255))
    add_ring(img, front[0] + ux * 36, front[1] + uy * 36, 118, 100, (125, 210, 255), 0.26, 6, 6)
    # 光束上的冲击环（垂直于光束轴，朝前方扩散）
    for dist, rx, ry, st, col in ((120, 18, 58, 0.56, (255, 215, 130)), (255, 24, 78, 0.46, (150, 225, 255)),
                                  (410, 30, 100, 0.36, (255, 215, 130)), (580, 36, 122, 0.26, (150, 225, 255))):
        cxx = front[0] + ux * dist
        cyy = front[1] + uy * dist
        energy_disc(img, cxx, cyy, rx, ry, tilt=theta, color=col, strength=st, width=8)
    # 两侧金色凤凰翼状流光 + 粉碎火花
    for side in (-1, 1):
        p0 = (front[0] + px * 46 * side + ux * 50, front[1] + py * 46 * side + uy * 50)
        ctrl = (front[0] + px * 300 * side + ux * 260, front[1] + py * 300 * side + uy * 260)
        p1 = (front[0] + px * 120 * side + ux * 560, front[1] + py * 120 * side + uy * 560)
        add_crescent(img, p0, ctrl, p1, 24, 6, glow=(255, 170, 70), core=(255, 250, 230), strength=0.62,
                     outer=22, mid=8)
    ex = front[0] + ux * 600.0
    ey = front[1] + uy * 600.0
    add_flare(img, ex, ey, 200, (255, 220, 140), 0.50, 2.0)
    add_flare(img, ex, ey, 70, (255, 255, 250), 0.55, 2.0)
    add_sparks(img, front, 48, 320, (255, 225, 150), 1052, 0.62, 52)
    add_sparks(img, (ex, ey), 54, 280, (255, 220, 140), 1053, 0.55, 50)
    add_sparks(img, (600, 420), 26, 300, (170, 225, 255), 1054, 0.42, 42)
    ov = new_overlay()
    rng = np.random.default_rng(1055)
    for _ in range(16):
        dist = 480 + rng.uniform(-60, 160)
        off = rng.uniform(-170, 170)
        c = (front[0] + ux * dist + px * off, front[1] + uy * dist + py * off)
        KA.add_shard(ov, c, rng.uniform(8, 22), int(rng.integers(1, 9999)), color=(255, 224, 170))
    composite_overlay(img, ov)
    glint_points(img, [(240, 160), (720, 690), (1120, 210), (1380, 660), (1180, 320)], (255, 222, 150), 0.32)
    return finish(img, "brave_crusher_ray")


def card_phoenix_strike():
    """雁-强袭凤凰号（Gun Phoenix Striker）突击：官方三机合体形态 + 凤凰火焰光环。"""
    img = load_bg("flame", flip=True, gain=0.84, zoom=1.08, dy=-10, sat=1.12)
    phoenix_glow(img, 760, 410, 1.0, (255, 170, 70), 0.14)
    add_speed_lines(img, 60, 760, 24, (255, 205, 140), 1061, strength=0.26, width=(2, 10),
                    length=(180, 540), tilt=0.05)
    to = paste(img, "striker", 720, 450, width=950, rim=(255, 190, 85), rim_strength=0.52,
               contrast=1.06, gain=1.02, tint=(1.0, 0.99, 1.0))
    # 尾部喷射的火焰拖尾（从后部引擎向右）
    for (lx, ly, ang, ln, wd) in ((440, 232, -8, 330, 64), (365, 278, 4, 300, 54), (300, 292, 10, 230, 42)):
        ex, ey = to(lx, ly)
        add_exhaust(img, ex, ey, ang, ln, wd, color=(255, 145, 55), core=(255, 245, 205), strength=0.80)
    # 机首金色能量冲击
    nose = to(20, 292)
    add_flare(img, nose[0], nose[1], 200, (255, 200, 100), 0.82, 2.0)
    add_flare(img, nose[0], nose[1], 80, (255, 255, 245), 0.78, 2.0)
    add_cross(img, nose[0], nose[1], 170, 5, (255, 248, 225), 0.55)
    # 凤凰形光环（金橙色弧光）
    add_crescent(img, (900, 90), (1240, 180), (1300, 500), 60, 20, glow=(255, 150, 60),
                 core=(255, 248, 225), strength=0.72, outer=26, mid=9)
    add_crescent(img, (900, 760), (1280, 660), (1330, 380), 66, 22, glow=(255, 150, 60),
                 core=(255, 248, 225), strength=0.72, outer=26, mid=9)
    add_ring(img, 760, 450, 560, 330, (255, 185, 90), 0.32, 10, 8, core=(255, 248, 230))
    add_ring(img, 760, 450, 660, 395, (255, 150, 70), 0.20, 7, 9)
    add_sparks(img, (620, 430), 54, 380, (255, 210, 130), 1062, 0.56, 50)
    add_sparks(img, (1040, 520), 36, 280, (255, 200, 120), 1063, 0.50, 46)
    glint_points(img, [(300, 200), (380, 650), (980, 180), (1040, 690)], (255, 215, 140), 0.30)
    return finish(img, "phoenix_strike")


def card_windom_beam():
    """乌英达姆（Windom）额头光线。"""
    img = load_bg("cobalt", gain=0.94, zoom=1.06, dx=-50, sat=1.14)
    add_flare(img, 360, 360, 540, (75, 180, 255), 0.15)
    add_speed_lines(img, 80, 740, 14, (160, 220, 255), 1071, strength=0.20, width=(2, 8),
                    length=(180, 460), tilt=0.03)
    to = paste(img, "windom", 1080, 438, width=406, rim=(105, 200, 255), rim_strength=0.48,
               contrast=1.05, gain=1.04, tint=(0.98, 1.0, 1.04))
    em = to(170, 46)
    add_flare(img, em[0], em[1], 150, (140, 225, 255), 0.85, 2.0)
    add_flare(img, em[0], em[1], 64, (255, 255, 255), 0.85, 2.0)
    tx, ty = -40, 330
    add_beam(img, (tx, ty), em, 26, 52, core=(250, 253, 255), glow=(95, 190, 255), strength=0.98,
             outer=36, mid=11, inner=2.2, outer_strength=0.50, mid_strength=0.62, core_strength=0.95)
    add_ring(img, em[0], em[1], 84, 84, (150, 225, 255), 0.50, 8, 5, core=(250, 255, 255))
    add_ring(img, em[0], em[1], 130, 130, (110, 200, 255), 0.32, 6, 6)
    for dist, rx, ry, st in [(0.22, 16, 60, 0.62), (0.48, 20, 78, 0.48), (0.74, 24, 94, 0.34)]:
        add_ring(img, tx + (em[0] - tx) * dist, ty + (em[1] - ty) * dist, rx, ry, (155, 225, 255), st, 8, 4,
                 core=(250, 255, 255))
    add_flare(img, 24, 330, 210, (140, 220, 255), 0.60, 2.0)
    add_cross(img, em[0], em[1], 120, 4, (245, 252, 255), 0.50)
    add_sparks(img, em, 36, 250, (160, 225, 255), 1072, 0.58, 48)
    add_sparks(img, (170, 340), 30, 260, (160, 225, 255), 1073, 0.50, 42)
    glint_points(img, [(320, 220), (470, 600), (660, 180), (780, 660)], (160, 225, 255), 0.28)
    return finish(img, "windom_beam")


def card_windom_flame():
    """火焰乌英达姆（Fire Windom）火焰放射。"""
    img = load_bg("storm", flip=True, gain=0.86, zoom=1.12, dx=30, sat=1.16)
    add_flare(img, 420, 430, 600, (255, 140, 55), 0.22, 1.8)
    add_speed_lines(img, 80, 740, 18, (255, 200, 130), 1081, strength=0.22, width=(2, 8),
                    length=(180, 460), tilt=0.03)
    to = paste(img, "firewindom", 1080, 435, width=416, rim=(255, 165, 75), rim_strength=0.60,
               contrast=1.08, gain=1.05, tint=(1.0, 0.985, 0.97))
    em = to(46, 63)
    add_flare(img, em[0], em[1], 150, (255, 180, 70), 0.85, 2.0)
    add_flare(img, em[0], em[1], 62, (255, 252, 235), 0.85, 2.0)
    tx, ty = -60, 430
    rng = np.random.default_rng(1082)
    # 火焰射流：主锥 + 多条分叉火舌
    add_beam(img, (tx, ty), em, 86, 26, core=(255, 250, 215), glow=(255, 115, 35), strength=0.95,
             outer=44, mid=14, inner=2.4, outer_strength=0.50, mid_strength=0.62, core_strength=0.92)
    for k in range(15):
        frac = k / 14.0
        ang = rng.uniform(-0.34, 0.34)
        start = (tx + rng.uniform(-30, 120) * (1 - frac), ty + 260 * math.sin(ang) + rng.uniform(-60, 60))
        p_mid = (em[0] * 0.45 + start[0] * 0.55 + rng.uniform(-30, 30), em[1] * 0.45 + start[1] * 0.55 + rng.uniform(-50, 50))
        wd = rng.uniform(14, 40)
        add_crescent(img, start, p_mid, (em[0] - rng.uniform(0, 80), em[1] + rng.uniform(-40, 40)),
                     wd * 0.55, wd, glow=(255, 120, 35) if k % 3 else (255, 190, 70),
                     core=(255, 246, 200), strength=0.46 + 0.06 * (k % 3), outer=18, mid=7, core_scale=0.28)
    # 火舌前端的高热光团
    for i in range(10):
        f = i / 9.0
        cx = tx + (em[0] - tx) * f + rng.uniform(-24, 24)
        cy = ty + (em[1] - ty) * f + rng.uniform(-55, 55)
        add_flare(img, cx, cy, 70 + 24 * math.sin(i), (255, 150, 55) if i % 2 else (255, 205, 100),
                  0.24 + 0.04 * (i % 3), 2.1)
    add_ring(img, em[0] + 6, em[1], 130, 105, (255, 185, 90), 0.42, 8, 6, core=(255, 250, 230))
    add_sparks(img, em, 46, 300, (255, 190, 100), 1083, 0.62, 50)
    add_sparks(img, (260, 430), 52, 340, (255, 180, 90), 1084, 0.55, 48)
    glint_points(img, [(360, 210), (520, 640), (700, 200), (830, 690)], (255, 200, 110), 0.32)
    return finish(img, "windom_flame")


def card_meteor_spacium_missile():
    """流星技术·斯卑修姆弹头导弹：雁-飞翼号运输舱发射 + 青蓝斯卑修姆弹道。"""
    img = load_bg("orbit", gain=0.96, zoom=1.16, dy=-20, sat=1.14)
    add_flare(img, 420, 470, 540, (255, 170, 80), 0.12)
    add_speed_lines(img, 80, 740, 18, (160, 215, 255), 1091, strength=0.22, width=(2, 8),
                    length=(180, 480), tilt=0.04)
    to = paste(img, "winger", 380, 470, width=720, flip=True, rim=(120, 195, 255), rim_strength=0.42,
               contrast=1.05, tint=(1.0, 0.99, 1.0))
    launch = to(298, 66)   # flip 后的运输舱位置
    add_flare(img, launch[0], launch[1], 160, (255, 190, 95), 0.68, 2.0)
    add_flare(img, launch[0], launch[1], 70, (255, 250, 230), 0.65, 2.0)
    # 金色 METEOR 粒子（官方：进入机动模式时机体散发金色粒子）
    add_sparks(img, launch, 46, 260, (255, 205, 120), 1092, 0.58, 46)
    add_sparks(img, (400, 470), 30, 300, (255, 200, 115), 1093, 0.45, 40)
    ov = new_overlay()
    head = (1410, 235)
    ctrl = (940, 120)
    KA.add_missile(img, ov, launch, head, ctrl, body_len=150, body_w=38, flame_len=250, trail_w=46,
                   trail_strength=0.92, flame=(80, 185, 255), nose=(105, 190, 255), body=(214, 228, 246))
    composite_overlay(img, ov)
    # 斯卑修姆蓝色光环 & 尾迹
    pts = bezier(launch, ctrl, head, 22)
    for (px, py) in (pts[5], pts[11], pts[16]):
        add_ring(img, px, py, 20, 52, (165, 230, 255), 0.38, 6, 4, core=(250, 255, 255))
    add_flare(img, head[0], head[1], 180, (130, 215, 255), 0.72, 2.0)
    add_flare(img, head[0], head[1], 70, (255, 255, 255), 0.72, 2.0)
    add_cross(img, head[0], head[1], 150, 5, (245, 252, 255), 0.50)
    symbol_infinity(img, 1150, 390, 210, 125, (170, 225, 255), 0.26, 10, angle=-14)
    return finish(img, "meteor_spacium_missile")


def card_meteor_blinger_fan():
    """流星技术·布灵格扇（Gun Loader）：带电粒子飓风 / 旋转光扇。"""
    img = load_bg("cobalt", gain=0.93, zoom=1.12, dx=-50, sat=1.15)
    vx, vy = 430, 410
    # 先画背后的旋转气团与外环
    add_flare(img, vx, vy, 620, (70, 180, 255), 0.18, 1.7)
    for k in range(7):
        ang = k * 2 * math.pi / 7 + 0.25
        spiral_arc(img, vx, vy, 70, 400, ang, 1.9, (100, 205, 255) if k % 2 else (255, 196, 105),
                   0.34, 0.34, 30, 0.66)
    # 主扇叶（6 片弧形光刃）
    for k in range(6):
        ang = k * 2 * math.pi / 6 + 0.45
        p1 = (vx + 390 * math.cos(ang), vy + 390 * math.sin(ang) * 0.68)
        ctrl = (vx + 255 * math.cos(ang + 0.95), vy + 255 * math.sin(ang + 0.95) * 0.68)
        add_crescent(img, (vx, vy), ctrl, p1, 34, 120, glow=(115, 215, 255) if k % 2 else (255, 195, 100),
                     core=(255, 255, 250), strength=0.74, outer=22, mid=8, core_scale=0.30)
    add_ring(img, vx, vy, 408, 278, (130, 220, 255), 0.42, 10, 7, core=(250, 255, 255))
    add_ring_seg(img, vx, vy, 500, 340, 20, 150, 16, (90, 190, 255), 0.38, 7, core=(245, 252, 255))
    add_ring_seg(img, vx, vy, 500, 340, 200, 330, 16, (255, 195, 105), 0.38, 7, core=(255, 250, 230))
    add_flare(img, vx, vy, 220, (180, 235, 255), 0.72, 2.0)
    add_flare(img, vx, vy, 80, (255, 255, 255), 0.72, 2.0)
    # 机体：官方 Gun Loader 巡航形态（未改造型）；METEOR 金色粒子
    to = paste(img, "loader", 1070, 430, width=860, rim=(120, 200, 255), rim_strength=0.46,
               contrast=1.05, gain=1.02, tint=(0.995, 1.0, 1.01))
    add_sparks(img, (830, 410), 50, 360, (255, 205, 120), 1101, 0.52, 44)
    add_sparks(img, (vx, vy), 56, 420, (160, 230, 255), 1102, 0.58, 50)
    # 扇心卷起的碎风
    glint_points(img, [(300, 210), (600, 600), (760, 190), (980, 680), (1280, 210)], (165, 230, 255), 0.30)
    return finish(img, "meteor_blinger_fan")


def card_meteor_spiral_wall():
    """流星技术·螺旋防御墙（Gun Booster）：高速旋转的高能屏障。"""
    img = load_bg("orbit", flip=True, gain=0.95, zoom=1.12, dx=-30, sat=1.14)
    cx, cy = 820, 440
    # 来袭光束
    add_beam(img, (-40, 448), (430, 438), 20, 34, core=(250, 253, 255), glow=(90, 185, 255), strength=0.82,
             outer=28, mid=9, inner=1.6, outer_strength=0.40, mid_strength=0.52, core_strength=0.85)
    # 屏障外层
    for rx, ry, st, wd in ((780, 492, 0.26, 7), (690, 438, 0.38, 9), (600, 384, 0.52, 11)):
        add_ring(img, cx, cy, rx, ry, (95, 195, 255), st, wd, 8, core=(248, 253, 255))
    add_ring(img, cx, cy, 520, 332, (255, 196, 105), 0.42, 10, 7, core=(255, 250, 230))
    # 螺旋护盾纹（两色交替的旋转弧带）
    for k in range(4):
        ang = k * math.pi / 2 + 0.3
        spiral_arc(img, cx, cy, 180, 760, ang, 2.3, (110, 210, 255) if k % 2 else (255, 195, 100),
                   0.40, 0.42, 30, 0.64)
    # 命中点偏折
    hx, hy = 432, 438
    add_flare(img, hx, hy, 190, (150, 225, 255), 0.85, 2.0)
    add_flare(img, hx, hy, 76, (255, 255, 255), 0.82, 2.0)
    add_cross(img, hx, hy, 165, 5, (245, 252, 255), 0.55)
    add_crescent(img, (hx, hy), (hx - 170, hy - 240), (hx - 380, hy - 120), 30, 6, glow=(100, 200, 255),
                 core=(250, 253, 255), strength=0.72, outer=20, mid=8)
    add_crescent(img, (hx, hy), (hx - 190, hy + 240), (hx - 400, hy + 130), 30, 6, glow=(100, 200, 255),
                 core=(250, 253, 255), strength=0.72, outer=20, mid=8)
    add_ring(img, hx, hy, 130, 210, (160, 230, 255), 0.48, 9, 5, core=(250, 255, 255))
    # 机体：官方 Gun Booster
    to = paste(img, "booster", 820, 440, width=860, rim=(110, 200, 255), rim_strength=0.48,
               contrast=1.05, gain=1.02, tint=(0.995, 1.0, 1.01))
    add_sparks(img, (hx, hy), 46, 280, (170, 230, 255), 1111, 0.60, 48)
    add_sparks(img, (cx, cy), 54, 430, (170, 225, 255), 1112, 0.46, 42)
    for i in range(24):
        ang = i * 2 * math.pi / 24 + 0.15
        rr = 545 + 90 * (i % 3)
        add_flare(img, cx + rr * math.cos(ang), cy + rr * math.sin(ang) * 0.64, 36,
                  (255, 205, 120) if i % 4 == 0 else (140, 225, 255), 0.34, 2.2)
    return finish(img, "meteor_spiral_wall")


def card_meteor_phoenix_miracle():
    """流星技术·凤凰奇迹：凤凰巢 + 凤凰展翅全屏光辉（官方产品底座形态入画，已披露）。"""
    img = load_bg("flame", gain=0.88, zoom=1.10, dy=-24, sat=1.12)
    # 全屏光辉射线
    add_rays(img, 760, 360, 44, 180, 1300, (255, 222, 140), 0.38, 1121, width=14, angle0=0.0, spread=2 * math.pi)
    add_ring(img, 760, 360, 548, 342, (255, 215, 130), 0.48, 12, 8, core=(255, 252, 238))
    add_ring(img, 760, 360, 668, 420, (120, 210, 255), 0.32, 8, 9, core=(245, 252, 255))
    add_ring_seg(img, 760, 360, 420, 270, -20, 160, 18, (255, 225, 150), 0.60, 8, core=(255, 253, 240))
    add_ring_seg(img, 760, 360, 420, 270, 160, 340, 18, (255, 225, 150), 0.60, 8, core=(255, 253, 240))
    add_flare(img, 760, 360, 340, (255, 220, 140), 0.66, 1.9)
    add_flare(img, 760, 360, 130, (255, 255, 250), 0.72, 2.0)
    # 凤凰巢（官方 DX フェニックスネスト 商品图）
    to = paste(img, "nest", 760, 610, width=660, rim=(255, 200, 105), rim_strength=0.56,
               contrast=1.07, gain=1.04, tint=(1.0, 0.995, 0.99))
    # 上升光柱
    add_beam(img, (760, 430), (760, 40), 150, 70, core=(255, 252, 235), glow=(255, 190, 95), strength=0.34,
             outer=40, mid=14, inner=2.4, outer_strength=0.46, mid_strength=0.50, core_strength=0.55)
    symbol_infinity(img, 760, 250, 260, 140, (255, 235, 175), 0.34, 10, angle=0)
    add_sparks(img, (760, 360), 60, 480, (255, 222, 150), 1122, 0.56, 50)
    add_sparks(img, (760, 610), 42, 360, (255, 205, 120), 1123, 0.46, 44)
    glint_points(img, [(260, 180), (300, 610), (1210, 170), (1250, 590), (540, 110), (980, 120)],
                 (255, 228, 160), 0.42)
    return finish(img, "meteor_phoenix_miracle")


def card_spacium_warhead_volley():
    """斯卑修姆弹头弹齐射：三枚斯卑修姆弹头同时升空（Gun Crusader MX 三联装发射器描述；弹体为通用演出形）。"""
    img = load_bg("cobalt", flip=True, gain=0.92, zoom=1.16, dx=20, sat=1.15)
    add_flare(img, 400, 600, 600, (255, 165, 75), 0.12)
    add_speed_lines(img, 80, 740, 16, (160, 220, 255), 1131, strength=0.20, width=(2, 8),
                    length=(180, 460), tilt=0.03)
    ov = new_overlay()
    shots = [
        dict(launch=(60, 690), ctrl=(380, 390), head=(700, 225), body_len=108, body_w=27, flame_len=190, trail_w=32, dim=0.90),
        dict(launch=(40, 775), ctrl=(420, 520), head=(930, 385), body_len=124, body_w=31, flame_len=220, trail_w=38, dim=0.97),
        dict(launch=(120, 820), ctrl=(560, 680), head=(1200, 570), body_len=140, body_w=35, flame_len=245, trail_w=46, dim=1.0),
    ]
    for i, s in enumerate(shots):
        KA.add_missile(img, ov, s["launch"], s["head"], s["ctrl"], body_len=s["body_len"], body_w=s["body_w"],
                       flame_len=s["flame_len"], trail_w=s["trail_w"], trail_strength=0.92 * s["dim"],
                       flame=(80, 185, 255), nose=(105, 190, 255), body=(214, 228, 246), dim=s["dim"])
        pts = bezier(s["launch"], s["ctrl"], s["head"], 16)
        for idx in (5, 9, 12):
            px, py = pts[idx]
            add_ring(img, px, py, 14, 36, (170, 230, 255), 0.34 * s["dim"], 5, 4, core=(250, 255, 255))
        add_flare(img, s["head"][0], s["head"][1], 150 * s["dim"], (130, 215, 255), 0.66, 2.0)
        add_flare(img, s["head"][0], s["head"][1], 60 * s["dim"], (255, 255, 255), 0.68, 2.0)
        add_gold = [(pts[4][0] + 36, pts[4][1] + 26), (pts[8][0] - 32, pts[8][1] + 34)]
        for gx, gy in add_gold:
            add_flare(img, gx, gy, 42, (255, 205, 120), 0.42, 2.2)
    composite_overlay(img, ov)
    add_sparks(img, (430, 630), 50, 340, (255, 205, 120), 1132, 0.50, 44)
    add_sparks(img, (760, 420), 44, 420, (160, 228, 255), 1133, 0.48, 44)
    symbol_infinity(img, 580, 470, 230, 140, (170, 228, 255), 0.22, 9, angle=-30)
    glint_points(img, [(360, 250), (610, 660), (1010, 190), (1340, 430), (1080, 700)], (170, 228, 255), 0.30)
    return finish(img, "spacium_warhead_volley")


def card_twin_rapid_cannon():
    """联装速射机炮：Gun Loader 尾翼前双联旋回机炮 Double Gun Launcher。"""
    img = load_bg("orbit", gain=0.94, zoom=1.20, dy=26, sat=1.14)
    add_flare(img, 330, 360, 560, (255, 150, 70), 0.10)
    add_speed_lines(img, 80, 740, 16, (170, 215, 255), 1141, strength=0.22, width=(2, 8),
                    length=(180, 460), tilt=0.04)
    to = paste(img, "loader", 1070, 450, width=900, rim=(120, 195, 255), rim_strength=0.42,
               contrast=1.05, gain=1.03, tint=(1.0, 0.995, 1.0))
    m1 = to(243, 47)
    m2 = to(258, 53)
    add_flare(img, m1[0], m1[1], 110, (255, 185, 80), 0.82, 2.0)
    add_flare(img, m2[0], m2[1], 110, (255, 190, 90), 0.82, 2.0)
    add_cross(img, m1[0], m1[1], 90, 4, (255, 250, 230), 0.55)
    add_cross(img, m2[0], m2[1], 90, 4, (255, 250, 230), 0.55)
    rng = np.random.default_rng(1142)
    for k, (mx, my) in enumerate((m1, m2)):
        end = (-30, 320 + 125 * k)
        add_beam(img, end, (mx, my), 14, 24, core=(255, 246, 220), glow=(255, 150, 60), strength=0.40,
                 outer=20, mid=7, inner=1.2, outer_strength=0.30, mid_strength=0.40, core_strength=0.60)
        for j in range(7):
            t0 = 0.06 + j * 0.135 + rng.uniform(-0.02, 0.02)
            t1 = min(0.98, t0 + rng.uniform(0.035, 0.06))
            p0 = (end[0] + (mx - end[0]) * t0, end[1] + (my - end[1]) * t0)
            p1 = (end[0] + (mx - end[0]) * t1, end[1] + (my - end[1]) * t1)
            tracer(img, p0, p1, glow=(255, 175, 70) if j % 2 else (255, 208, 120), w=14 + 3 * (j % 2),
                   strength=0.80 + 0.06 * (j % 2))
        for j in range(12):
            t = rng.uniform(0.12, 0.98)
            ox = end[0] + (mx - end[0]) * t
            oy = end[1] + (my - end[1]) * t + rng.uniform(-30, 30)
            ln = rng.uniform(40, 120)
            tracer(img, (ox - ln, oy + rng.uniform(-6, 8)), (ox, oy), glow=(255, 190, 95), w=6, strength=0.55)
    burst(img, 36, 330, (255, 180, 80), 0.50, 95, 1143)
    burst(img, 36, 460, (255, 180, 80), 0.46, 88, 1144)
    add_sparks(img, m1, 20, 180, (255, 210, 130), 1145, 0.55, 38)
    add_sparks(img, m2, 20, 180, (255, 210, 130), 1146, 0.55, 38)
    add_sparks(img, (220, 390), 32, 300, (255, 200, 120), 1147, 0.46, 42)
    return finish(img, "twin_rapid_cannon")


def card_phoenix_cannon():
    """凤凰加农炮：Phoenix Nest 主炮（官方 DX フェニックスネスト 商品图底座形态 + 演出炮击）。"""
    img = load_bg("twilight", flip=True, gain=0.90, zoom=1.18, dy=20, sat=1.15)
    add_flare(img, 430, 250, 560, (255, 180, 85), 0.20, 1.9)
    add_speed_lines(img, 60, 760, 20, (255, 205, 140), 1151, strength=0.24, width=(2, 10),
                    length=(200, 520), tilt=0.10)
    to = paste(img, "nest", 760, 600, width=690, rim=(255, 195, 100), rim_strength=0.50,
               contrast=1.06, gain=1.02, tint=(1.0, 0.995, 0.99))
    # 主炮（官方设定：フライトモード的主炮；底座形态入画，炮口位置为演出假设）
    em = to(268, 78)
    tx, ty = 40, -40
    add_beam(img, (em[0] * 0.45 + tx * 0.55, em[1] * 0.45 + ty * 0.55),
             (em[0] * 0.12 + tx * 0.88, em[1] * 0.12 + ty * 0.88), 185, 330,
             core=(255, 211, 120), glow=(255, 125, 45), strength=0.55, outer=46, mid=12, inner=2.4,
             outer_strength=0.42, mid_strength=0.48, core_strength=0.55)
    # 主光束（先用多边形 mask 从炮口到画面左上角）
    add_beam(img, (tx, ty), em, 118, 74, core=(255, 252, 235), glow=(255, 160, 65), strength=0.98,
             outer=40, mid=13, inner=2.4, outer_strength=0.50, mid_strength=0.62, core_strength=0.95)
    add_beam(img, (tx, ty), em, 38, 22, core=(255, 255, 255), glow=(255, 225, 150), strength=0.85,
             outer=20, mid=7, inner=1.5, outer_strength=0.45, mid_strength=0.55, core_strength=0.95)
    # 炮口闪焰
    add_flare(img, em[0], em[1], 220, (255, 215, 135), 0.90, 2.0)
    add_flare(img, em[0], em[1], 96, (255, 255, 250), 0.86, 2.0)
    add_cross(img, em[0], em[1], 190, 6, (255, 250, 232), 0.58)
    for rx, ry, st, wd in ((170, 110, 0.66, 11), (270, 172, 0.50, 9), (380, 240, 0.36, 8), (500, 310, 0.24, 7)):
        add_ring(img, em[0] - 8, em[1] + 4, rx, ry, (255, 210, 125), st, wd, 6, core=(255, 252, 240))
    # 冲击波与火星
    add_sparks(img, em, 58, 380, (255, 220, 140), 1152, 0.62, 54)
    add_sparks(img, (330, 200), 52, 340, (255, 210, 130), 1153, 0.55, 48)
    glint_points(img, [(140, 210), (520, 120), (960, 120), (1110, 620), (250, 650)], (255, 220, 150), 0.36)
    # 机身金色轮廓光
    add_sparks(img, (760, 610), 34, 330, (255, 205, 120), 1154, 0.46, 42)
    return finish(img, "phoenix_cannon")


def card_meteor_unlock():
    """流星技术解禁：官方 DX ガイズメモリーディスプレイ + 蓝橙解禁光环。"""
    img = load_bg("tech", gain=0.86, zoom=1.10, dx=-50, dy=10, sat=1.12)
    cx, cy = 1030, 405
    # 蓝橙双色解禁环（在装置背后展开）
    add_rays(img, cx, cy, 44, 210, 1250, (140, 225, 255), 0.26, 1161, width=10, angle0=0.0, spread=2 * math.pi)
    for rx, ry, col, st, wd in ((560, 430, (255, 180, 80), 0.50, 14), (470, 360, (100, 210, 255), 0.52, 12),
                                (380, 290, (255, 200, 110), 0.55, 10), (300, 230, (140, 225, 255), 0.48, 9)):
        add_ring(img, cx, cy, rx, ry, col, st, wd, 7, core=(255, 252, 240))
    add_ring_seg(img, cx, cy, 610, 470, -30, 110, 20, (120, 220, 255), 0.52, 8, core=(250, 255, 255))
    add_ring_seg(img, cx, cy, 610, 470, 150, 290, 20, (255, 195, 105), 0.52, 8, core=(255, 250, 232))
    add_flare(img, cx, cy, 340, (130, 220, 255), 0.46, 1.9)
    # 官方 GUYS Memory Display（含胶囊）
    to = paste(img, "memdisp", 1030, 405, width=430, angle=-8, rim=(255, 195, 100), rim_strength=0.50,
               contrast=1.05, gain=1.02, tint=(1.0, 0.995, 0.99))
    add_sparks(img, (cx, cy), 58, 420, (255, 215, 140), 1162, 0.56, 48)
    add_sparks(img, (560, 400), 48, 380, (150, 225, 255), 1163, 0.52, 46)
    # 解禁的光束/上升能量柱
    add_beam(img, (720, 760), (720, 40), 120, 34, core=(255, 250, 232), glow=(255, 180, 85), strength=0.30,
             outer=36, mid=12, inner=2.0, outer_strength=0.40, mid_strength=0.46, core_strength=0.50)
    symbol_infinity(img, 620, 370, 330, 188, (255, 205, 115), 0.32, 13, angle=-10)
    glint_points(img, [(210, 170), (250, 640), (1300, 140), (1340, 650)], (255, 225, 160), 0.38)
    return finish(img, "meteor_unlock")


def card_meteor_rearm():
    """流星技术二次解禁：装置再次充能、双层叠加解禁光环。"""
    img = load_bg("tech", flip=True, gain=0.82, zoom=1.30, dx=40, dy=-10, sat=1.14)
    cx, cy = 1000, 400
    # 双环系统：强调“第二次”充能（没有画数字/文字）
    add_rays(img, cx, cy, 52, 210, 1350, (255, 205, 120), 0.26, 1171, width=12, angle0=0.0, spread=2 * math.pi)
    for rx, ry, col, st, wd in ((590, 452, (255, 185, 80), 0.54, 16), (565, 433, (255, 215, 140), 0.50, 8),
                                (470, 365, (255, 185, 80), 0.46, 12), (420, 326, (120, 215, 255), 0.50, 12),
                                (345, 270, (140, 225, 255), 0.48, 10)):
        add_ring(img, cx, cy, rx, ry, col, st, wd, 7, core=(255, 252, 240))
    # 充能电弧（橙金）
    for k in range(5):
        a0 = k * 2 * math.pi / 5 + 0.2
        p0 = (cx + 560 * math.cos(a0), cy + 430 * math.sin(a0))
        p1 = (cx + 180 * math.cos(a0 + 1.2), cy + 140 * math.sin(a0 + 1.2))
        lightning(img, p0, p1, 1172 + k, color=(255, 195, 90), width=6, strength=0.66, jag=44, segs=16, branches=2)
    add_flare(img, cx, cy, 420, (255, 195, 100), 0.46, 1.9)
    add_flare(img, cx, cy, 160, (255, 250, 230), 0.46, 2.0)
    # 装置（同一官方商品图，尺寸更小、位置不同）
    to = paste(img, "memdisp", 1000, 405, width=390, angle=10, rim=(130, 215, 255), rim_strength=0.50,
               contrast=1.05, gain=1.02, tint=(1.0, 0.995, 0.99))
    # 左侧第二个“充能核心”光环：与主环叠加
    add_ring(img, 500, 380, 250, 190, (255, 205, 120), 0.55, 14, 7, core=(255, 252, 240))
    add_ring(img, 500, 380, 170, 126, (140, 225, 255), 0.50, 10, 6, core=(250, 255, 255))
    add_flare(img, 500, 380, 200, (255, 215, 140), 0.66, 2.0)
    add_flare(img, 500, 380, 70, (255, 255, 250), 0.65, 2.0)
    add_cross(img, 500, 380, 150, 5, (255, 250, 232), 0.52)
    add_sparks(img, (cx, cy), 60, 440, (255, 215, 140), 1178, 0.56, 48)
    add_sparks(img, (500, 380), 44, 300, (160, 228, 255), 1179, 0.56, 46)
    glint_points(img, [(170, 160), (800, 100), (1330, 180), (1330, 660), (200, 680)], (255, 225, 160), 0.38)
    return finish(img, "meteor_rearm")


def card_phantom_flight():
    """幻影飞行：Gun Winger 高速机动留下的多重残影 + 加速气流（ファンタム・アビエイション）。"""
    img = load_bg("twilight", gain=0.90, zoom=1.16, dy=-20, sat=1.15)
    add_flare(img, 430, 420, 560, (100, 195, 255), 0.14)
    add_speed_lines(img, 60, 760, 34, (170, 225, 255), 1181, strength=0.28, width=(2, 11),
                    length=(220, 600), tilt=0.04)
    # 三重残影（由远到近，先画最淡的）
    for k, (ox, op, tint) in enumerate(((360, 0.16, (0.55, 0.80, 1.10)), (240, 0.26, (0.62, 0.86, 1.10)),
                                         (120, 0.38, (0.72, 0.92, 1.08)))):
        paste(img, "winger", 560 + ox, 400 + k * 7, width=740, opacity=op, rim=(90, 200, 255),
              rim_strength=0.36 + 0.06 * k, contrast=1.02, tint=tint)
    # 主残影→实体
    to = paste(img, "winger", 560, 405, width=740, rim=(110, 205, 255), rim_strength=0.48,
               contrast=1.05, gain=1.03, tint=(0.995, 0.998, 1.01))
    # 加速气流：绕机身的长弧形气流 + 速度线
    add_crescent(img, (1010, 260), (610, 150), (240, 360), 16, 6, glow=(115, 210, 255), core=(245, 252, 255),
                 strength=0.55, outer=18, mid=7)
    add_crescent(img, (1010, 560), (610, 670), (240, 470), 16, 6, glow=(115, 210, 255), core=(245, 252, 255),
                 strength=0.55, outer=18, mid=7)
    add_crescent(img, (1250, 340), (820, 260), (420, 390), 22, 8, glow=(115, 210, 255), core=(245, 252, 255),
                 strength=0.40, outer=18, mid=7)
    add_crescent(img, (1250, 480), (820, 560), (420, 430), 22, 8, glow=(115, 210, 255), core=(245, 252, 255),
                 strength=0.40, outer=18, mid=7)
    # 机首/尾喷口光效
    nose = to(24, 228)
    add_flare(img, nose[0], nose[1], 130, (170, 230, 255), 0.66, 2.0)
    add_flare(img, nose[0], nose[1], 52, (255, 255, 255), 0.66, 2.0)
    for (lx, ly, ang, ln, wd) in ((330, 150, -8, 380, 50), (430, 155, -3, 440, 46), (355, 205, 6, 360, 40)):
        ex, ey = to(lx, ly)
        add_exhaust(img, ex, ey, ang, ln, wd, color=(100, 195, 255), core=(240, 252, 255), strength=0.62)
    # 金色 METEOR 粒子
    add_sparks(img, (600, 400), 48, 420, (255, 205, 120), 1182, 0.46, 44)
    add_sparks(img, (360, 400), 36, 300, (170, 230, 255), 1183, 0.50, 48)
    glint_points(img, [(250, 180), (600, 650), (1020, 160), (1300, 600), (1380, 280)], (175, 230, 255), 0.30)
    return finish(img, "phantom_flight")


RECIPES = {
    "rapid_fire_cannon": card_rapid_fire_cannon,
    "gatling_detonator": card_gatling_detonator,
    "pulse_ray": card_pulse_ray,
    "miclas_brute": card_miclas_brute,
    "miclas_brute_shock": card_miclas_brute_shock,
    "brave_crusher_ray": card_brave_crusher_ray,
    "phoenix_strike": card_phoenix_strike,
    "windom_beam": card_windom_beam,
    "windom_flame": card_windom_flame,
    "meteor_spacium_missile": card_meteor_spacium_missile,
    "meteor_blinger_fan": card_meteor_blinger_fan,
    "meteor_spiral_wall": card_meteor_spiral_wall,
    "meteor_phoenix_miracle": card_meteor_phoenix_miracle,
    "spacium_warhead_volley": card_spacium_warhead_volley,
    "twin_rapid_cannon": card_twin_rapid_cannon,
    "phoenix_cannon": card_phoenix_cannon,
    "meteor_unlock": card_meteor_unlock,
    "meteor_rearm": card_meteor_rearm,
    "phantom_flight": card_phantom_flight,
}


CARD_META = {
    "rapid_fire_cannon": ("速射机炮", ["bandai_winger.jpg"],
                          "雁-飞翼号（Gun Winger）· Beak Vulcan 连射演出"),
    "pulse_ray": ("脉冲射线", ["bandai_loader.jpg"],
                  "雁-装载号（Gun Loader）· Variable Pulser 重粒子光束演出"),
    "gatling_detonator": ("加特林引爆器", ["bandai_booster.jpg"],
                          "雁-推进号（Gun Booster）· Gatling Detonator 六炮齐射演出"),
    "brave_crusher_ray": ("英勇粉碎射线", ["striker_hr.png"],
                          "雁-强袭凤凰号（Gun Phoenix Striker）官方透明图 · 机首光束演出（CARD-REDRAW-BRAVE-CRUSHER-01 重绘；原梦比优斯版已废弃）"),
    "phoenix_strike": ("凤凰强袭", ["bandai_striker.jpg"],
                       "雁-强袭凤凰号（Gun Phoenix Striker）官方三机合体商品图 + 火焰光环演出"),
    "miclas_brute": ("米克拉斯蛮力", ["bandai_miclas55.jpg"],
                     "米克拉斯（Bandai ウルトラ怪獣シリーズ55 商品图）· 冲撞/重击冲击波演出"),
    "miclas_brute_shock": ("米克拉斯蛮力电击", ["bandai_miclas55.jpg", "cbc_miclas_p001.jpg"],
                           "电击型米克拉斯（エレキミクラス，官方设定外观同米克拉斯）· 双臂电弧演出"),
    "windom_beam": ("乌英达姆光束", ["bandai_windom124.jpg"],
                    "乌英达姆（Bandai ウルトラ怪獣シリーズ124 商品图）· 额头发射光束演出"),
    "windom_flame": ("乌英达姆火焰放射", ["cbc_firewindom_p006.jpg", "bandai_windom124.jpg"],
                     "火焰乌英达姆（旧官网怪獣図鑑 p006，242×323 低清）· 火焰放射演出"),
    "meteor_spacium_missile": ("流星技术·斯卑修姆弹头导弹", ["bandai_winger.jpg", "cbc_gunwingermanoeuver_p003b.jpg"],
                               "雁-飞翼号运输舱发射 + 通用演出弹体/青蓝尾迹（官方弹体设定图未取得）"),
    "meteor_blinger_fan": ("流星技术·布灵格扇", ["bandai_loader.jpg", "cbc_gunloadermanoeuver_p004b.jpg"],
                           "雁-装载号 + 带电粒子旋风/光扇演出"),
    "meteor_spiral_wall": ("流星技术·螺旋防御墙", ["bandai_booster.jpg", "cbc_gunbooster_p010.jpg"],
                           "雁-推进号 + 高速旋转防护墙/偏折光束演出"),
    "meteor_phoenix_miracle": ("流星技术·凤凰奇迹", ["bandai_phoenixnest.jpg"],
                               "凤凰巢 DX 商品图（底座形态；飞行形态官方图未取得）+ 凤凰光辉演出"),
    "spacium_warhead_volley": ("斯卑修姆弹头弹齐射", [],
                               "未取得 Gun Crusader MX 官方商品图；仅三枚通用演出弹体 + 青蓝尾迹"),
    "twin_rapid_cannon": ("联装速射机炮", ["bandai_loader.jpg"],
                          "雁-装载号（Gun Loader）尾部 Double Gun Launcher 双炮速射演出"),
    "phoenix_cannon": ("凤凰加农炮", ["bandai_phoenixnest.jpg"],
                       "凤凰巢 DX 商品图（底座形态；主炮口与炮击为演出假设）"),
    "meteor_unlock": ("流星技术解禁", ["bandai_memorydisplay.jpg"],
                      "官方 DX ガイズメモリーディスプレイ + 蓝橙解禁光环；“解禁钥”为非官方表述"),
    "meteor_rearm": ("流星技术二次解禁", ["bandai_memorydisplay.jpg"],
                     "官方 DX ガイズメモリーディスプレイ + 双层解禁/再充能光环"),
    "phantom_flight": ("幻影飞行", ["bandai_winger.jpg", "cbc_gunwingermanoeuver_p003b.jpg"],
                       "雁-飞翼号三重残影 + 加速气流（ファンタム・アビエイション）"),
}


def _font(size, bold=False):
    from PIL import ImageFont
    p = "C:/Windows/Fonts/msyhbd.ttc" if bold else "C:/Windows/Fonts/msyh.ttc"
    try:
        return ImageFont.truetype(p, size)
    except Exception:
        return ImageFont.load_default()


def make_sheet():
    """批次总览 + 逐卡 官方参考/成品 对比表（来源图用完将删，对比表长期保留）。"""
    title_f, lab_f, small_f = _font(34, True), _font(24, True), _font(19)
    # ---------------- contact sheet
    cols, cw, ch = 4, 760, 435
    rows = (len(RECIPES) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * cw + 20, rows * ch + 110), (10, 12, 20))
    d = ImageDraw.Draw(sheet)
    d.text((20, 20), "日比野未来 & 迫水真吾 · 19 张新卡卡图总览（2× 最近邻放大）", font=title_f, fill=(255, 230, 160))
    d.text((20, 66), "375×200 / RGB PNG / 精确 40 色 · 官方参考抠图 + 程序光效 · 来源与未核实点见 SOURCES.md",
           font=small_f, fill=(170, 200, 230))
    for i, cid in enumerate(RECIPES):
        im = Image.open(CARDS / f"{cid}.png").convert("RGB").resize((750, 400), Image.NEAREST)
        x = 15 + (i % cols) * cw
        y = 108 + (i // cols) * ch
        sheet.paste(im, (x, y))
        d.text((x + 2, y + 404), f"{CARD_META[cid][0]}  /  {cid}", font=lab_f, fill=(235, 240, 250))
    sheet.save(SAMPLES / "batch_contact_sheet.png")
    print("sheet ->", SAMPLES / "batch_contact_sheet.png", sheet.size)
    # ---------------- compare boards
    for cid in RECIPES:
        title, refs, note = CARD_META[cid]
        board = Image.new("RGB", (1600, 860), (14, 16, 24))
        d = ImageDraw.Draw(board)
        d.text((22, 14), f"{title}  /  {cid}", font=title_f, fill=(255, 230, 160))
        d.text((22, 60), "左：官方参考（开发期临时拷贝，compare 内嵌留档）  右：成品（2× 最近邻 / 1× / 58px UI 预览）",
               font=small_f, fill=(165, 195, 225))
        # references (up to 2)
        rx0, ry0, rw, rh = 22, 100, 660, 650
        if refs:
            n = len(refs)
            for j, rf in enumerate(refs):
                im = Image.open(REF / rf).convert("RGB")
                im.thumbnail((rw if n == 1 else (rw // 2 - 8), rh), Image.LANCZOS)
                cw2 = rw if n == 1 else rw // 2 - 8
                x = rx0 + (0 if n == 1 else j * (cw2 + 16)) + (cw2 - im.width) // 2
                y = ry0 + (rh - im.height) // 2
                board.paste(im, (x, y))
                d.text((rx0 + (0 if n == 1 else j * (cw2 + 16)), ry0 + rh + 4), rf, font=small_f, fill=(180, 200, 220))
        else:
            d.rectangle((rx0, ry0, rx0 + rw, ry0 + rh), outline=(120, 90, 60), width=2)
            d.text((rx0 + 24, ry0 + 220), "无合格官方参考入画", font=lab_f, fill=(255, 160, 120))
            d.text((rx0 + 24, ry0 + 270), "未取得 Gun Crusader MX 官方商品图/设定图", font=small_f, fill=(230, 190, 150))
            d.text((rx0 + 24, ry0 + 300), "弹体为通用演出形，非官方造型（见 SOURCES.md）", font=small_f, fill=(230, 190, 150))
        final = Image.open(CARDS / f"{cid}.png").convert("RGB")
        board.paste(final.resize((750, 400), Image.NEAREST), (800, 100))
        board.paste(final, (800, 520))
        board.paste(final.resize((109, 58), Image.LANCZOS), (1200, 545))
        d.text((1200, 615), "58px 高 UI 预览", font=small_f, fill=(170, 200, 225))
        d.text((800, 735), note, font=small_f, fill=(235, 225, 195))
        d.text((800, 768), "官方像素仅抠图/等比缩放/整体色调与轮廓光，未重绘造型；光效为程序合成。", font=small_f,
               fill=(170, 190, 210))
        board.save(SAMPLES / f"compare_{cid}.png")
    print("compare boards ->", SAMPLES, len(RECIPES))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cutouts", action="store_true")
    ap.add_argument("--only", default=None)
    ap.add_argument("--sheet", action="store_true")
    args = ap.parse_args()
    for d in (RAW, CARDS, SAMPLES):
        d.mkdir(parents=True, exist_ok=True)
    if args.cutouts:
        build_cutouts(force=True)
        return
    if args.sheet:
        load_cuts()
        make_sheet()
        return
    load_cuts()
    for cid, fn in RECIPES.items():
        if args.only and cid != args.only:
            continue
        print("compose", cid)
        fn()


if __name__ == "__main__":
    main()
