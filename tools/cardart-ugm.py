"""第二波 A 组（UGM 线）8 张可确认官方参考的卡图；5 张无合格官方参考者为 blocked，不产出凑数图。
本体：HMA 2025 シルバーガル官方商品图（α/β/合体）、Fujimi 2024 スカイハイヤー官方商品图、
讲谈社 TELEMAGA 刊载的《ウルトラマン80》官方剧照（スペースマミー）。
背景/光效全部 Pillow/NumPy 程序合成，无 AI 生成/重绘。
"""
import os
import sys
import math
import argparse
from collections import deque
from pathlib import Path

ROOT = Path(r"D:\ultraroglike")
REF = ROOT / "assets/ref/cardart-ugm"
RAW = ROOT / "assets/raw/cardart-ugm"
CARDS = ROOT / "assets/art/cards"
SAMPLES = ROOT / "card_art_samples/ugm"
RAW.mkdir(parents=True, exist_ok=True)
SAMPLES.mkdir(parents=True, exist_ok=True)
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance

W, H = 1500, 800
YY, XX = np.mgrid[0:H, 0:W].astype(np.float32)

DONE_IDS = ["ugm_monster_analysis", "silver_eagle_joint", "silver_eagle_tactic",
            "silver_eagle_split", "silver_eagle_lure", "silver_eagle_dash",
            "silver_eagle_merge", "ugm_mothership_repair"]
BLOCKED_IDS = ["ugm_spark_ray", "ugm_r1_missile", "ugm_laser_gun", "ugm_flame_gun", "amoeba_overflow"]


# ----------------------------------------------------------- mask helpers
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


def extract_white(name, tag, th=26, main_only=True, minarea=300, close=True, blur=0.55):
    """白底官方商品图：边缘背景差分 -> 主连通域 -> 填孔。文字/©角标是独立连通域，不进入本体。"""
    im = Image.open(REF / name).convert("RGB")
    a = np.asarray(im).astype(np.float32)
    h, w, _ = a.shape
    # 四周白色系的背景估计（图样四周均为近白底）
    border = np.concatenate([a[:8].reshape(-1, 3), a[-8:].reshape(-1, 3),
                             a[:, :8].reshape(-1, 3), a[:, -8:].reshape(-1, 3)], axis=0)
    bg = np.median(border, axis=0)
    diff = np.max(np.abs(a - bg), axis=2)
    mask = diff > th
    lab, sizes = label_mask(mask)
    keep = [k for k, v in sizes.items() if v >= minarea]
    if main_only:
        keep = [max(sizes, key=sizes.get)]
    m = np.isin(lab, keep)
    m = fill_holes(m)
    mb = Image.fromarray((m * 255).astype("uint8"), "L")
    if close:
        mb = mb.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MinFilter(3))
    alpha = np.asarray(mb.filter(ImageFilter.GaussianBlur(blur))).astype(np.float32) / 255.0
    ys, xs = np.nonzero(m)
    x0, y0, x1, y1 = int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1
    # 外扩 3px 以避免裁切抗锯齿边角
    x0, y0, x1, y1 = max(0, x0 - 3), max(0, y0 - 3), min(w, x1 + 3), min(h, y1 + 3)
    rgba = np.dstack([np.asarray(im), (alpha * 255).astype("uint8")])
    out = Image.fromarray(rgba, "RGBA").crop((x0, y0, x1, y1))
    out.save(RAW / f"_cut_{tag}.png")
    print(f"[cut] {tag}: {out.size} bbox=({x0},{y0},{x1},{y1})")
    return out


def extract_mammy():
    """官方剧照：裁掉左上版权行（只裁天空），保留 968x516 画幅，深色调色后作为整卡底图。"""
    im = Image.open(REF / "tm_09.jpg").convert("RGB")
    # 原图 968x943；版权行在顶端（含底边毛边），从 y=104 开始裁；舰体桅杆顶在 y≈150，完整保留。
    crop = im.crop((0, 104, 968, 620)).resize((W, H), Image.LANCZOS)
    crop.save(RAW / "_mammy_src_crop.png")
    print("[cut] mammy still crop:", crop.size)
    return np.asarray(crop).astype(np.float32) / 255.0


# ----------------------------------------------------------- drawing utils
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


def paste_craft(img, cut, ox, oy, scale, rim=(100, 170, 255), rim_strength=0.32,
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


# ----------------------------------------------------------- cards
def card_monster_analysis(sky):
    """Sky Higher 官方模型图 + 机首 Body Research Ray（官方设定中的怪兽能力图像分析射线）。"""
    img = space_bg(seed=201, tint=(22, 70, 105), top=(3, 10, 15), bottom=(6, 22, 28))
    add_flare(img, 430, 400, 560, (40, 150, 150), 0.20)
    add_flare(img, 1170, 300, 420, (30, 90, 130), 0.12)
    s, ox, oy = 0.53, 390, 150
    to = lambda x, y: (ox + x * s, oy + y * s)
    # 官方 Fujimi 1/350 Sky Higher 渲染图（2093x991）机首在左下；机首略下方作为扫描发射位置
    muzzle = to(60, 840)
    # 扫描扇面（Body Research Ray）：从机首向左前方扫出的冷青色锥形束
    m = quad_mask(muzzle, (-80, 640), 30, 470)
    add_mask(img, m, (80, 220, 190), 0.28, 30)
    add_mask(img, m, (170, 255, 230), 0.22, 8)
    # 扫描环 / 分析格线（无文字）
    for i, (rx, ry) in enumerate([(210, 128), (330, 200), (450, 272)]):
        add_ring(img, muzzle[0] - 130 - i * 75, muzzle[1] + 10 - i * 4, rx, ry, (100, 235, 200), 0.32 - i * 0.05, 4, 4)
    for i in range(5):
        y = muzzle[1] - 170 + i * 70
        add_beam(img, (max(20, muzzle[0] - 460), y + 40), muzzle, 1, 5, core=(190, 255, 235),
                 glow=(60, 190, 170), strength=0.20, outer=10, mid=3, inner=1)
    paste_craft(img, sky, ox, oy, s, rim=(90, 200, 220), rim_strength=0.34)
    add_flare(img, muzzle[0], muzzle[1], 85, (170, 255, 235), 0.85, 2.0)
    add_cross(img, muzzle[0], muzzle[1], 85, 3, (210, 255, 245), 0.45)
    add_sparks(img, muzzle, 26, 150, (130, 245, 215), 205, 0.55, 38)
    # 左侧一个小型分析光环（纯图形，不含文字/怪物）
    add_ring(img, 170, 620, 78, 78, (140, 255, 220), 0.38, 4, 3)
    add_ring(img, 170, 620, 46, 46, (210, 255, 240), 0.32, 3, 2)
    add_flare(img, 170, 620, 30, (170, 255, 230), 0.45, 2.0)
    finish(img, "ugm_monster_analysis")


def card_silver_joint(comb):
    """合体形态 银鹰联合射击：官方 HMA 2025 合体形态，多炮门同时射击。"""
    img = space_bg(seed=202, tint=(30, 62, 130), top=(4, 8, 18), bottom=(9, 20, 36))
    add_flare(img, 320, 380, 540, (60, 120, 230), 0.24)
    add_flare(img, 1100, 250, 400, (255, 150, 70), 0.10)
    s, ox, oy = 0.56, 430, 55
    to = lambda x, y: (ox + x * s, oy + y * s)
    # 合体形态机首在左下；两主翼各有一处炮位/发射点（以官方外形的左/右翼面为发光点）
    muzzles = [to(comb.width * 0.08, comb.height * 0.72),
               to(comb.width * 0.26, comb.height * 0.20),
               to(comb.width * 0.72, comb.height * 0.58),
               to(comb.width * 0.90, comb.height * 0.50)]
    targets = [(-40, 420), (-40, 180), (-40, 540), (-40, 660)]
    for i, (mz, tg) in enumerate(zip(muzzles, targets)):
        add_beam(img, mz, tg, 16 + i * 3, 74 + i * 6, core=(248, 252, 255),
                 glow=(90, 170, 255) if i % 2 == 0 else (255, 165, 80), strength=0.95,
                 outer=30, mid=8, inner=2.0)
        add_flare(img, mz[0], mz[1], 68, (200, 238, 255), 0.8, 2.0)
        add_flare(img, tg[0] + 20, tg[1], 180, (140, 210, 255), 0.38)
    paste_craft(img, comb, ox, oy, s, rim=(100, 180, 255), rim_strength=0.36)
    # 翼下红色转子荚舱的橙色轮廓光（官方合体形态特征）
    add_ring(img, to(comb.width * 0.25, comb.height * 0.62)[0], to(comb.width * 0.25, comb.height * 0.62)[1],
             70, 46, (255, 160, 80), 0.25, 5, 4)
    add_cross(img, muzzles[0][0], muzzles[0][1], 90, 3, (230, 245, 255), 0.50)
    add_sparks(img, muzzles[0], 30, 200, (150, 220, 255), 211, 0.6, 45)
    finish(img, "silver_eagle_joint")


def card_silver_tactic(comb):
    """合体形态 战术机动：护盾 + 高速规避光带。"""
    img = space_bg(seed=203, tint=(24, 58, 120), top=(4, 8, 17), bottom=(9, 19, 34))
    add_flare(img, 760, 390, 560, (40, 100, 200), 0.24)
    # 高速规避：斜向速度光带
    for i in range(7):
        y = 140 + i * 80
        add_beam(img, (1430, y + 40), (1050, y), 2, 10, core=(170, 220, 255), glow=(50, 140, 255),
                 strength=0.20, outer=16, mid=5, inner=1)
    s, ox, oy = 0.56, 430, 55
    to = lambda x, y: (ox + x * s, oy + y * s)
    # 六边形/椭圆护盾轮廓围绕合体机
    cx, cy = 930, 400
    for i, (rx, ry, st) in enumerate([(555, 325, 0.38), (495, 285, 0.28), (590, 355, 0.16)]):
        add_ring(img, cx, cy, rx, ry, (100, 210, 255), st, 6 if i == 0 else 4, 4 + i)
    # 护盾网格（轻量菱形/多边形光条）
    for k in range(8):
        ang = k * math.pi / 4
        x1 = cx + 520 * math.cos(ang)
        y1 = cy + 302 * math.sin(ang)
        add_beam(img, (cx + 40 * math.cos(ang), cy + 23 * math.sin(ang)), (x1, y1), 2, 2,
                 core=(180, 235, 255), glow=(70, 160, 255), strength=0.12, outer=10, mid=3, inner=1)
    paste_craft(img, comb, ox, oy, s, rim=(110, 210, 255), rim_strength=0.40)
    add_flare(img, 930, 400, 620, (60, 150, 255), 0.12)
    add_sparks(img, (930, 400), 38, 460, (140, 220, 255), 221, 0.45, 45)
    add_flare(img, 430, 410, 92, (200, 245, 255), 0.55, 2.0)
    finish(img, "silver_eagle_tactic")


def card_silver_split(alpha, beta):
    """分离机动：官方 HMA 的 α号（高速机）与 β号（倾斜旋翼全翼机）分离；白闪 + 分离轨迹。"""
    img = space_bg(seed=204, tint=(28, 62, 128), top=(4, 8, 18), bottom=(9, 20, 36))
    add_flare(img, 800, 390, 520, (70, 140, 250), 0.26)
    # α 从中央向左上脱离；β 向右下脱离（均保留官方原始朝向/结构）
    sa = 1.03
    aox, aoy = 60, 70
    sb = 0.94
    box, boy = 790, 330
    ta = paste_craft(img, alpha, aox, aoy, sa, rim=(100, 190, 255), rim_strength=0.36)
    tb = paste_craft(img, beta, box, boy, sb, rim=(255, 150, 100), rim_strength=0.32)
    # 分离闪光在两者之间
    add_flare(img, 780, 390, 170, (220, 245, 255), 0.75, 2.0)
    add_cross(img, 780, 390, 200, 4, (230, 248, 255), 0.55)
    add_ring(img, 780, 390, 150, 96, (160, 225, 255), 0.38, 5, 4)
    add_ring(img, 780, 390, 250, 160, (120, 190, 255), 0.22, 4, 5)
    # 分离轨迹：α向左上、β向右下
    for i in range(4):
        add_arc(img, (780 + i * 8, 390 - i * 5), ta(alpha.width * 0.55, alpha.height * 0.50),
                (150, 220, 255), 231 + i, width=3, strength=0.30, jag=24, segments=12)
        add_arc(img, (780 + i * 6, 390 + i * 4), tb(beta.width * 0.42, beta.height * 0.45),
                (255, 190, 120), 235 + i, width=3, strength=0.26, jag=22, segments=12)
    add_sparks(img, (780, 390), 46, 260, (170, 225, 255), 237, 0.65, 55)
    finish(img, "silver_eagle_split")


def card_silver_lure(beta):
    """β号诱敌机动：官方 β号单机，橙色诱敌信标/雷达环 + 目标标记。"""
    img = space_bg(seed=205, tint=(80, 40, 70), top=(8, 6, 14), bottom=(16, 10, 22))
    add_flare(img, 1080, 330, 560, (200, 80, 70), 0.30)
    add_flare(img, 250, 430, 450, (255, 140, 60), 0.20)
    s, ox, oy = 1.22, 610, 150
    tb = paste_craft(img, beta, ox, oy, s, rim=(255, 150, 100), rim_strength=0.36)
    # β号周围诱敌脉冲环（暖橙/红）
    for i, (rx, ry, st) in enumerate([(380, 220, 0.40), (470, 280, 0.26), (560, 340, 0.14)]):
        add_ring(img, 1000, 380, rx, ry, (255, 160, 80), st, 6 if i == 0 else 4, 5)
    add_flare(img, 520, 390, 180, (255, 190, 100), 0.55, 2.0)
    add_cross(img, 520, 390, 150, 3, (255, 220, 170), 0.45)
    # 目标锁定图形（左侧）：菱形/同心环，无文字
    for rx, st in ((96, 0.5), (58, 0.38), (28, 0.4)):
        add_ring(img, 210, 470, rx, rx, (255, 180, 90), st, 4, 2)
    add_beam(img, (210, 380), (210, 560), 2, 2, core=(255, 220, 170), glow=(255, 130, 60), strength=0.35, outer=8, mid=3, inner=1)
    add_beam(img, (120, 470), (300, 470), 2, 2, core=(255, 220, 170), glow=(255, 130, 60), strength=0.35, outer=8, mid=3, inner=1)
    add_sparks(img, (520, 390), 34, 230, (255, 170, 90), 241, 0.65, 45)
    add_sparks(img, (210, 470), 16, 100, (255, 190, 100), 242, 0.55, 30)
    finish(img, "silver_eagle_lure")


def card_silver_dash(alpha):
    """α号折刀飞行：官方 α号单机俯冲，橙蓝速度线 + 机首炮光。"""
    img = space_bg(seed=206, tint=(25, 62, 130), top=(4, 8, 18), bottom=(9, 20, 36))
    add_flare(img, 360, 530, 520, (70, 140, 250), 0.25)
    add_flare(img, 1160, 220, 420, (255, 150, 70), 0.14)
    s, ox, oy = 1.18, 460, 140
    ta = paste_craft(img, alpha, ox, oy, s, rim=(100, 190, 255), rim_strength=0.36)
    # 折刀俯冲轨迹：左下到右上的斜向速度带 + 橙色刀锋弧光
    for i in range(8):
        off = i * 34
        add_beam(img, (80 + off, 760 - off * 0.2), (520 + off, 610 - off * 0.25), 2, 9,
                 core=(170, 225, 255), glow=(70, 150, 255), strength=0.20, outer=14, mid=4, inner=1)
    for i in range(2):
        add_arc(img, (180 + i * 40, 640), (1180 - i * 60, 120 + i * 60), (255, 170, 80), 251 + i,
                width=6 - i * 2, strength=0.35, jag=24, segments=18, blur_r=4)
    muzzle = ta(alpha.width * 0.06, alpha.height * 0.74)
    add_beam(img, muzzle, (-30, 640), 20, 100, core=(255, 250, 230), glow=(255, 150, 60), strength=0.95,
             outer=36, mid=10, inner=2.2)
    add_flare(img, muzzle[0], muzzle[1], 90, (255, 235, 190), 0.85, 2.0)
    add_cross(img, muzzle[0], muzzle[1], 95, 3, (255, 240, 210), 0.45)
    add_flare(img, 20, 630, 240, (255, 180, 90), 0.45)
    add_sparks(img, muzzle, 34, 180, (255, 195, 110), 253, 0.7, 50)
    finish(img, "silver_eagle_dash")


def card_silver_merge(alpha, beta):
    """合体机动：官方 α号 + β号从两侧向中央汇合；对接锁定光环。"""
    img = space_bg(seed=207, tint=(28, 64, 128), top=(4, 8, 18), bottom=(9, 20, 36))
    add_flare(img, 760, 390, 550, (70, 140, 250), 0.26)
    # α 在上/左，β 在下/右，向中心靠拢；保持官方原始形态与朝向
    sa = 0.92
    ta = paste_craft(img, alpha, 70, 55, 0.94, rim=(100, 190, 255), rim_strength=0.36)
    sb = 1.0
    tb = paste_craft(img, beta, 760, 310, sb, rim=(255, 150, 100), rim_strength=0.34)
    # 对接锁定环（中央偏右）与汇合光带
    cx, cy = 748, 390
    for i, (rx, ry, st) in enumerate([(360, 230, 0.30), (250, 160, 0.38), (150, 96, 0.40)]):
        add_ring(img, cx, cy, rx, ry, (120, 215, 255), st, 5, 4)
    add_flare(img, cx, cy, 140, (220, 245, 255), 0.65, 2.0)
    add_cross(img, cx, cy, 170, 4, (225, 245, 255), 0.5)
    for i in range(4):
        add_arc(img, ta(alpha.width * 0.60, alpha.height * 0.52), (cx + i * 8 - 12, cy - 10 + i * 6),
                (150, 225, 255), 261 + i, width=4, strength=0.35, jag=28, segments=14)
        add_arc(img, tb(beta.width * 0.30, beta.height * 0.45), (cx + i * 8 - 12, cy - 10 + i * 6),
                (255, 190, 120), 265 + i, width=4, strength=0.32, jag=24, segments=14)
    # 对接光点/火花
    add_sparks(img, (cx, cy), 50, 250, (175, 225, 255), 271, 0.65, 55)
    add_sparks(img, (cx, cy), 24, 180, (255, 195, 115), 272, 0.55, 42)
    finish(img, "silver_eagle_merge")


def card_mothership_repair(mammy_base):
    """母舰修整：官方 Space Mammy 剧照（裁掉版权行、深色调色）+ 护盾穹顶 + 维修光束/焊花。"""
    arr = mammy_base.copy()
    # 压暗为深蓝夜色，统一星舰卡风格；保留官方剧照的舰体形态与云层
    lum = arr.mean(axis=2, keepdims=True)
    arr = arr * np.array([0.55, 0.66, 0.88], dtype=np.float32)
    arr = np.clip((arr - 0.5) * 1.10 + 0.5, 0, 1)
    # 四周压暗，中心舰体提亮
    r2 = ((XX - 640) / 640) ** 2 + ((YY - 400) / 320) ** 2
    vign = np.clip(1.15 - 0.36 * r2, 0.35, 1.0)
    img = arr * vign[..., None]
    add_flare(img, 420, 390, 480, (30, 90, 160), 0.18)
    add_flare(img, 1150, 500, 440, (20, 70, 110), 0.12)
    # 护盾穹顶（椭圆弧），青蓝能量
    for i, (rx, ry, st) in enumerate([(660, 345, 0.42), (590, 300, 0.26)]):
        add_ring(img, 650, 400, rx, ry, (90, 220, 255), st, 6 if i == 0 else 4, 5)
    # 六边/径向护盾光条
    for k in range(10):
        ang = -0.9 + k * 0.2
        x1 = 650 + 640 * math.cos(ang)
        y1 = 400 + 335 * math.sin(ang)
        x0 = 650 + 210 * math.cos(ang)
        y0 = 400 + 110 * math.sin(ang)
        add_beam(img, (x0, y0), (x1, y1), 2, 2, core=(180, 240, 255), glow=(70, 170, 255), strength=0.15,
                 outer=10, mid=3, inner=1)
    # 维修光束：从右上方/右下方射向舰体（绿色/青色），加焊花
    repairs = [((1390, 160), (720, 300), (110, 255, 200)), ((1390, 650), (680, 430), (140, 240, 255)),
               ((120, 150), (330, 300), (140, 240, 255))]
    for i, (src, dst, col) in enumerate(repairs):
        add_beam(img, src, dst, 4, 10, core=(235, 255, 245), glow=col, strength=0.55, outer=24, mid=6, inner=1.6)
        add_flare(img, dst[0], dst[1], 70, (220, 255, 235), 0.80, 2.0)
        add_cross(img, dst[0], dst[1], 70, 3, (235, 255, 245), 0.4)
        add_sparks(img, dst, 30, 130, col, 281 + i, 0.75, 42)
    # 舰桥/舰体少量维修指示灯
    add_flare(img, 390, 300, 45, (255, 230, 150), 0.35, 2.0)
    add_flare(img, 330, 375, 35, (255, 190, 90), 0.45, 2.0)
    add_flare(img, 610, 380, 55, (130, 230, 255), 0.40, 2.0)
    finish(img, "ugm_mothership_repair")


def extract_all():
    comb = extract_white("hma83243_0.jpg", "silver_combined", th=26)
    alpha = extract_white("dengeki_34.jpg", "silver_alpha", th=26)
    beta = extract_white("dengeki_22.jpg", "silver_beta", th=26)
    sky = extract_white("fuj09226_0.jpg", "sky_higher", th=22)
    mammy = extract_mammy()
    return comb, alpha, beta, sky, mammy


def build_all():
    comb, alpha, beta, sky, mammy = extract_all()
    card_monster_analysis(sky)
    card_silver_joint(comb)
    card_silver_tactic(comb)
    card_silver_split(alpha, beta)
    card_silver_lure(beta)
    card_silver_dash(alpha)
    card_silver_merge(alpha, beta)
    card_mothership_repair(mammy)
    print("done:", DONE_IDS)
    print("blocked:", BLOCKED_IDS)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--cuts", action="store_true")
    args = ap.parse_args()
    if args.cuts:
        extract_all()
    else:
        build_all()
