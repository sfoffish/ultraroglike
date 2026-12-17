"""旧 GUTS 4 卡审计的 2 张重做稿（官方 atpress 商品图本体；光效程序合成）。
原为 assets/raw/cardart-legacy-guts/ 暂存稿；lead 2026-12-17 授权后逐字节采用为
assets/art/cards/tornado.png 与 tornado_three.png，旧图备份在
card_art_samples/legacy-guts/legacy_*.png。本脚本仅作制作记录保留。
"""
import os
import sys
import math
from collections import deque
from pathlib import Path

ROOT = Path(r"D:\ultraroglike")
REF = ROOT / "assets/ref/cardart-legacy-guts"
RAW = ROOT / "assets/raw/cardart-legacy-guts"
RAW.mkdir(parents=True, exist_ok=True)
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance

W, H = 1500, 800
YY, XX = np.mgrid[0:H, 0:W].astype(np.float32)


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


def extract_white(name, tag, th=24):
    im = Image.open(REF / name).convert("RGB")
    a = np.asarray(im).astype(np.float32)
    h, w, _ = a.shape
    border = np.concatenate([a[:8].reshape(-1, 3), a[-8:].reshape(-1, 3),
                             a[:, :8].reshape(-1, 3), a[:, -8:].reshape(-1, 3)], axis=0)
    bg = np.median(border, axis=0)
    diff = np.max(np.abs(a - bg), axis=2)
    mask = diff > th
    lab, sizes = label_mask(mask)
    main = max(sizes, key=sizes.get)
    m = fill_holes(lab == main)
    mb = Image.fromarray((m * 255).astype("uint8"), "L")
    mb = mb.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MinFilter(3))
    alpha = np.asarray(mb.filter(ImageFilter.GaussianBlur(0.55))).astype(np.float32) / 255.0
    ys, xs = np.nonzero(m)
    x0, y0, x1, y1 = max(0, int(xs.min()) - 3), max(0, int(ys.min()) - 3), min(w, int(xs.max()) + 4), min(h, int(ys.max()) + 4)
    rgba = np.dstack([np.asarray(im), (alpha * 255).astype("uint8")])
    out = Image.fromarray(rgba, "RGBA").crop((x0, y0, x1, y1))
    out.save(RAW / f"_cut_{tag}.png")
    print(f"[cut] {tag}: {out.size}")
    return out


def blur_mask(mask, radius):
    if radius <= 0:
        return mask
    m = Image.fromarray((np.clip(mask, 0, 1) * 255).astype(np.uint8), "L")
    return np.asarray(m.filter(ImageFilter.GaussianBlur(radius))).astype(np.float32) / 255.0


def add_mask(img, mask, color, strength, radius=0):
    m = blur_mask(mask, radius) if radius else mask
    img += (m * strength)[..., None] * np.array(color, dtype=np.float32) / 255.0


def add_flare(img, cx, cy, radius, color, strength=1.0, power=2.0):
    r2 = ((XX - cx) ** 2 + (YY - cy) ** 2) / (radius * radius)
    img += (np.exp(-r2 * power) * strength)[..., None] * np.array(color, dtype=np.float32) / 255.0
    img += (np.exp(-r2 * power * 9.0) * strength * 0.75)[..., None] * np.array([1, 1, 1], dtype=np.float32)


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
             outer=32, mid=9, inner=2.0):
    m = quad_mask(p0, p1, w0, w1)
    add_mask(img, m, glow, 0.42 * strength, outer)
    midc = tuple(int(a * 0.55 + b * 0.45) for a, b in zip(core, glow))
    add_mask(img, m, midc, 0.55 * strength, mid)
    add_mask(img, m, core, 0.90 * strength, inner)


def add_ring(img, cx, cy, rx, ry, color, strength, width=5, blur_r=3):
    m = Image.new("L", (W, H), 0)
    ImageDraw.Draw(m).ellipse((cx - rx, cy - ry, cx + rx, cy + ry), outline=255, width=width)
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
        ImageDraw.Draw(m).line([(float(x), float(y)) for x, y in pts], fill=255, width=wd, joint="curve")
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


def space_bg(seed=1, tint=(22, 50, 110), top=(4, 8, 17), bottom=(9, 19, 34), stars=220):
    arr = np.zeros((H, W, 3), np.float32)
    for c in range(3):
        arr[..., c] = np.linspace(top[c], bottom[c], H, dtype=np.float32)[:, None] / 255.0
    rng = np.random.default_rng(seed)
    for cw, ch, st in ((20, 11, 0.27), (55, 30, 0.105), (130, 70, 0.04)):
        small = rng.random((ch, cw)).astype(np.float32)
        up = np.asarray(Image.fromarray((small * 255).astype(np.uint8), "L").resize((W, H), Image.BICUBIC)).astype(np.float32) / 255.0
        arr += (up ** 1.6)[..., None] * np.array(tint, np.float32) / 255.0 * st
    for _ in range(stars):
        x = int(rng.integers(2, W - 2))
        y = int(rng.integers(2, H - 2))
        v = rng.uniform(0.16, 0.85)
        arr[y, x] += np.array([0.75, 0.86, 1.0], np.float32) * v
        if rng.random() < 0.25:
            arr[y, x + 1] += np.array([0.75, 0.86, 1.0], np.float32) * v * 0.4
    return arr


def paste_craft(img, cut, ox, oy, scale, rim=(100, 170, 255), rim_strength=0.34,
                grade_tint=(0.99, 1.0, 1.04), contrast=1.05, gain=1.0):
    w, h = int(round(cut.width * scale)), int(round(cut.height * scale))
    craft = cut.resize((w, h), Image.LANCZOS)
    arr = np.asarray(craft).astype(np.float32) / 255.0
    rgb = arr[..., :3]
    rgb = np.clip((rgb - 0.5) * contrast + 0.5, 0, 1) * gain * np.array(grade_tint, dtype=np.float32)
    alpha = arr[..., 3]
    full = np.zeros((H, W), dtype=np.float32)
    full[oy:oy + h, ox:ox + w] = alpha
    add_mask(img, blur_mask(full, 24), rim, rim_strength)
    add_mask(img, blur_mask(full, 8), rim, rim_strength * 0.45)
    reg = img[oy:oy + h, ox:ox + w]
    img[oy:oy + h, ox:ox + w] = reg * (1 - alpha[..., None]) + np.clip(rgb, 0, 1) * alpha[..., None]
    return lambda x, y: (ox + x * scale, oy + y * scale)


def finish(img, name):
    arr = np.clip(img, 0, 1)
    arr = np.clip((arr - 0.006) * 1.04, 0, 1)
    r2 = ((XX - W / 2) / (W * 0.62)) ** 2 + ((YY - H / 2) / (H * 0.62)) ** 2
    vig = np.clip(1.0 - 0.20 * np.clip(r2 - 0.55, 0, 1), 0, 1)
    arr = arr * vig[..., None]
    m = Image.fromarray((np.clip(arr, 0, 1) * 255 + 0.5).astype(np.uint8), "RGB")
    m.save(RAW / f"_master_{name}.png")
    small = m.resize((375, 200), Image.BOX)
    small = ImageEnhance.Color(small).enhance(1.12)
    small = ImageEnhance.Contrast(small).enhance(1.06)
    q = small.quantize(colors=40, method=Image.MEDIANCUT).convert("RGB")
    q.save(RAW / f"{name}.png", "PNG")
    print(f"[proposed] {name}: {q.size} colors={len(q.getcolors(maxcolors=100000))}")


def card_proposed_tornado(comb):
    """龙卷雷鸣：官方合体 GUTS Eagle（atpress_2）本体；合体三机能量集中光束 + 龙卷/雷击 = 程序合成。"""
    img = space_bg(seed=301, tint=(20, 56, 104), top=(3, 8, 15), bottom=(6, 18, 28))
    add_flare(img, 330, 380, 540, (50, 150, 180), 0.25)
    add_flare(img, 1150, 240, 460, (80, 110, 220), 0.15)
    s, ox, oy = 0.78, 570, 45
    to = lambda x, y: (ox + x * s, oy + y * s)
    # 合体机首在左下（α号机首）；从合体机首前方发出主束
    muzzle = to(comb.width * 0.05, comb.height * 0.72)
    add_beam(img, muzzle, (-60, 520), 40, 150, core=(248, 255, 255), glow=(80, 205, 235), strength=0.95,
             outer=44, mid=12, inner=2.4)
    add_flare(img, 30, 515, 340, (140, 240, 255), 0.5)
    paste_craft(img, comb, ox, oy, s, rim=(100, 205, 240), rim_strength=0.36)
    add_flare(img, muzzle[0], muzzle[1], 105, (220, 255, 250), 0.75, 2.0)
    add_cross(img, muzzle[0], muzzle[1], 110, 3, (230, 255, 250), 0.5)
    # 龙卷雷击：沿光束前方盘绕的青色/金色弧线
    for i in range(5):
        add_arc(img, (muzzle[0] - 80 - i * 40, muzzle[1] - 150 + i * 60),
                (70 + i * 25, muzzle[1] + 240 - i * 55), (130, 235, 255), 311 + i,
                width=5 - (i % 2), strength=0.42, jag=36, segments=18, blur_r=4)
    for i in range(3):
        add_arc(img, (muzzle[0] - 150 - i * 70, muzzle[1] - 60 + i * 70), (muzzle[0] - 40, muzzle[1] + 10),
                (255, 225, 140), 320 + i, width=4, strength=0.62, jag=30, segments=12)
    #  tornado wind ring
    add_ring(img, muzzle[0] - 220, muzzle[1] + 10, 200, 82, (130, 230, 255), 0.22, 5, 4)
    add_ring(img, muzzle[0] - 300, muzzle[1] + 15, 280, 116, (100, 200, 240), 0.14, 4, 5)
    add_sparks(img, muzzle, 46, 240, (160, 235, 255), 323, 0.7, 60)
    add_sparks(img, (90, 520), 28, 150, (255, 225, 140), 324, 0.55, 45)
    finish(img, "proposed_tornado")


def card_proposed_tornado_three(alpha, beta, gamma):
    """三机齐射：官方 GUTS Eagle α/β/γ 三架单机（atpress_4/6/8）+ 三束射击；不再用三根同型炮管。"""
    img = space_bg(seed=302, tint=(22, 56, 112), top=(3, 8, 16), bottom=(7, 19, 33))
    add_flare(img, 380, 280, 520, (55, 135, 220), 0.22)
    add_flare(img, 1150, 560, 450, (60, 100, 200), 0.15)
    # α 左上；β 右中上；γ 左下（各自官方朝向，未旋转/未改造）
    sa, aox, aoy = 0.60, 80, 25
    sb, box, boy = 0.68, 750, 40
    sg, gox, goy = 0.62, 160, 400
    ta = paste_craft(img, alpha, aox, aoy, sa, rim=(110, 200, 255), rim_strength=0.35)
    tb = paste_craft(img, beta, box, boy, sb, rim=(110, 200, 255), rim_strength=0.35)
    tg = paste_craft(img, gamma, gox, goy, sg, rim=(255, 205, 120), rim_strength=0.35)
    ma = ta(alpha.width * 0.06, alpha.height * 0.70)
    mb = tb(beta.width * 0.08, beta.height * 0.62)
    mg = tg(gamma.width * 0.08, gamma.height * 0.68)
    # 三束不同高度、不同色调（α 青白、β 青蓝、γ 金白）；到左缘
    add_beam(img, ma, (-40, 130), 18, 86, core=(248, 255, 255), glow=(95, 195, 255), strength=0.95, outer=32, mid=9, inner=2.0)
    add_beam(img, mb, (-40, 520), 22, 105, core=(245, 252, 255), glow=(110, 155, 255), strength=0.95, outer=36, mid=10, inner=2.2)
    add_beam(img, mg, (-40, 650), 24, 110, core=(255, 252, 230), glow=(255, 175, 80), strength=0.95, outer=38, mid=10, inner=2.2)
    for mz, tgc, col in ((ma, (30, 125), (170, 235, 255)), (mb, (30, 510), (170, 215, 255)), (mg, (30, 645), (255, 225, 160))):
        add_flare(img, mz[0], mz[1], 80, col, 0.85, 2.0)
        add_cross(img, mz[0], mz[1], 80, 3, (240, 250, 255), 0.42)
        add_sparks(img, mz, 22, 150, col, 333 + int(mz[1]), 0.6, 40)
        add_flare(img, tgc[0], tgc[1], 190, col, 0.38)
    # 三机之间的协同光带（仅光效）
    for i in range(3):
        add_arc(img, ma, mb, (120, 200, 255), 341 + i, width=3, strength=0.24, jag=30, segments=14)
        add_arc(img, mb, mg, (140, 190, 255), 345 + i, width=3, strength=0.20, jag=30, segments=14)
    add_sparks(img, (380, 380), 24, 300, (140, 210, 255), 349, 0.35, 45)
    finish(img, "proposed_tornado_three")


def main():
    comb = extract_white("atpress_2.jpg", "eagle_combined")
    alpha = extract_white("atpress_4.jpg", "eagle_alpha")
    beta = extract_white("atpress_6.jpg", "eagle_beta")
    gamma = extract_white("atpress_8.jpg", "eagle_gamma")
    card_proposed_tornado(comb)
    card_proposed_tornado_three(alpha, beta, gamma)


if __name__ == "__main__":
    main()
