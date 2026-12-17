"""MAC+XIG（第二波 B 组补漏）：最后一张 `missile_cluster`（导弹集群打击 / F-106 战斗机）。

唯一 F-106 本体参考：用户本人提供并确认的图像（“这个就是 f106”）
  card_art_samples/mac-xig/user_f106_reference.png（378×284 RGB，sha256 16c675091d161693b41d1db7515e42a75c838331664a21c206ff783bcddcae6e）
  —— 保留的证据副本；本脚本直接读取该副本，可复现。
取用：原图整幅宽 × 纵向 y=42..244（378×202 像素）→ 等比 LANCZOS 放大到 1500×800 master；
  三架红色 F-106 编队完整保留，不抠图重画、不换机型、不补画看不清的细节、不做 AI 重绘/超分。
  天空仅做程序调色（压暗成暮色蓝）＋机体所在区域保留原像素亮度/略增对比饱和（软椭圆遮罩过渡）。
演出（程序合成，非官方导弹造型）：5 道发光导弹轨迹（白热弹头＋暖橙尾焰＋烟尾）、发射焰、
  着弹爆点/冲击环/火花/余烬、锁定光环、速度线。不画导弹具体弹体结构（无官方单体设计）。

用法：python tools/cardart-mac-xig-missile.py [--preview | --apply]
输出：assets/art/cards/missile_cluster.png（375×200 / RGB / 40 色）
"""
import importlib.util
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ROOT = Path(r"D:\ultraroglike")
REF = ROOT / "card_art_samples/mac-xig/user_f106_reference.png"   # 证据副本（保留），378×284
SHA_EXPECT = "16c675091d161693b41d1db7515e42a75c838331664a21c206ff783bcddcae6e"


def _load(name, path):
    spec = importlib.util.spec_from_file_location(name, str(path))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


mx = _load("mx_base", ROOT / "tools/cardart-mac-xig.py")
hk = mx.hk
W, H = 1500, 800

# 原图取用区域：整幅宽 × 纵向 y=42..244（202 px）；等比放大到 1500×800
CROP = (0, 42, 378, 244)
SX = W / 378.0
SY = H / 202.0

# 三架红色 F-106 在原图中的包围盒（x0,y0,x1,y1）；用于“保留机体亮度/对比”的软遮罩与发射点定位
PLANES = {
    "left": (26, 99, 114, 142),
    "top": (158, 60, 250, 99),
    "mid": (148, 126, 228, 185),
}


def P(sx, sy):
    """原图坐标 → master 坐标。"""
    return (sx * SX, (sy - CROP[1]) * SY)


def bez(p0, p1, p2, n=26):
    pts = []
    for i in range(n + 1):
        t = i / n
        x = (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t ** 2 * p2[0]
        y = (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t ** 2 * p2[1]
        pts.append((x, y))
    return pts


def add_curve(img, pts, color, width, strength, blur, core=None):
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    d.line([(float(x), float(y)) for x, y in pts], fill=255, width=width, joint="curve")
    hk.add_mask(img, hk.mask_from_pil(m), color, strength, blur)
    if core is not None:
        m2 = Image.new("L", (W, H), 0)
        d2 = ImageDraw.Draw(m2)
        d2.line([(float(x), float(y)) for x, y in pts], fill=255, width=max(2, width // 3), joint="curve")
        hk.add_mask(img, hk.mask_from_pil(m2), core, strength * 0.8, 0.8)


def reticle(img, cx, cy, r1, r2, col=(255, 205, 120), st=0.5):
    hk.add_ring(img, cx, cy, r1, r1, col, st, 4, 2)
    hk.add_ring(img, cx, cy, r2, r2, col, st * 0.7, 3, 2)
    for k in range(4):
        ang = k * math.pi / 2 + math.pi / 4
        x0 = cx + r1 * math.cos(ang); y0 = cy + r1 * math.sin(ang)
        x1 = cx + (r1 + 22) * math.cos(ang); y1 = cy + (r1 + 22) * math.sin(ang)
        hk.add_beam(img, (x0, y0), (x1, y1), 3, 2, core=(255, 235, 190), glow=col, strength=st * 0.8,
                    outer=10, mid=3, inner=1)
    hk.add_dot(img, cx, cy, 4, col, 0.7)


def compose():
    im = Image.open(REF).convert("RGB")
    assert im.size == (378, 284), im.size
    crop = im.crop(CROP)
    base = np.asarray(crop.resize((W, H), Image.LANCZOS)).astype(np.float32) / 255.0

    # ---------- 调色：整体略增对比/饱和 + 径向暮色暗角（中心保留原图亮度以保住红色机体与云层） ----------
    # 全程为整图统一色彩变换：不抠图、不重绘、不改动任何机体像素结构。
    lum = (0.299 * base[..., 0] + 0.587 * base[..., 1] + 0.114 * base[..., 2])[..., None]
    sat = lum + (base - lum) * 1.45
    sat = (sat - 0.5) * 1.10 + 0.5
    Xn = (hk.XX / W)
    Yn = (hk.YY / H)
    d = np.sqrt(((Xn - 0.40) / 0.62) ** 2 + ((Yn - 0.48) / 0.62) ** 2)
    t = np.clip((d - 0.35) / 0.85, 0, 1)[..., None]
    tint = np.array([1.0, 1.0, 1.0], np.float32) * (1 - t) + np.array([0.42, 0.50, 0.72], np.float32) * t
    img = np.clip(sat * tint * (1 - 0.22 * t), 0, 1)
    # 红色增强：R 明显高于 G 的像素（机体暖红部分 / 粉云）略提 R、压 G —— 让原本雾蒙蒙的红色机群更可辨；
    # 天空（B>R、R-G<0）不受影响。仅整体色彩微调，不改结构。
    rg = img[..., 0] - img[..., 1]
    rb = np.clip(rg / 0.14, 0, 1)
    img[..., 0] = np.clip(img[..., 0] * (1 + 0.55 * rb), 0, 1)
    img[..., 1] = np.clip(img[..., 1] * (1 - 0.10 * rb), 0, 1)

    # ---------- 大气辉光（暮色余晖 + 冷色环境光） ----------
    hk.add_flare(img, 1330, 240, 560, (255, 150, 100), 0.12, 2.2)   # 右侧余晖（呼应原图粉云）
    hk.add_flare(img, 1180, 560, 460, (60, 110, 200), 0.12, 2.4)    # 右下冷光
    hk.add_flare(img, 220, 660, 540, (40, 80, 150), 0.16, 2.4)      # 左下冷光
    hk.add_flare(img, 760, 330, 640, (60, 120, 210), 0.07, 2.6)     # 中央环境光

    # ---------- 导弹集群演出（程序合成；无官方导弹单体造型 → 仅发光轨迹/焰/光点） ----------
    # 发射点（各机机首/翼下附近）与原图坐标 → master
    launches = {
        "L1": P(110, 130), "L2": P(106, 136),
        "T1": P(226, 79),
        "M1": P(222, 151), "M2": P(216, 157),
    }
    # 5 条主弹道（对应 5 段 × 5 伤害的“导弹集群”）；目标点位于右侧/右下方
    shots = [
        ("L1", (1290, 170), 0.80, (255, 150, 55), 910),
        ("L2", (1398, 330), 0.76, (255, 140, 50), 911),
        ("T1", (1352, 470), 0.80, (255, 150, 60), 912),
        ("M1", (1290, 612), 0.76, (255, 140, 50), 913),
        ("M2", (1372, 718), 0.80, (255, 155, 60), 914),
    ]
    # 额外 3 条细弱副弹道（增强“集群”密度）
    extras = [
        (P(112, 133), (1190, 470), 714),
        (P(230, 82), (1510, 110), 715),
        (P(220, 154), (1470, 560), 716),
    ]

    # 先画细弱副弹道
    for p0, p1, seed in extras:
        hk.add_beam(img, p0, p1, 2, 9, core=(255, 238, 205), glow=(255, 130, 50), strength=0.34,
                    outer=16, mid=5, inner=1)
        hk.add_flare(img, p1[0], p1[1], 22, (255, 200, 130), 0.44, 2.0)

    # 主弹道：烟尾（低强度宽晕）→ 尾焰（细长渐变）→ 白热弹头；带一点弧度
    for key, tgt, st, glow, seed in shots:
        p0 = launches[key]
        # 控制点：让轨迹略呈抛物线（向上/下微弯）
        ctrl = ((p0[0] + tgt[0]) / 2, (p0[1] + tgt[1]) / 2 - 42)
        pts = bez(p0, ctrl, tgt, 22)
        add_curve(img, pts, (130, 110, 110), 11, 0.12, 16)            # 烟尾
        add_curve(img, pts, glow, 5, st * 0.56, 5, core=(255, 245, 220))  # 尾焰
        # 弹头（明亮光点）
        hk.add_flare(img, tgt[0], tgt[1], 40, (255, 225, 170), 0.74, 2.0)
        hk.add_flare(img, tgt[0], tgt[1], 17, (255, 252, 238), 0.90, 2.0)
        # 路径上的小余烬
        for t in (0.45, 0.68, 0.84):
            ex, ey = pts[int(t * (len(pts) - 1))]
            hk.add_dot(img, ex, ey, 3.0, (255, 205, 140), 0.45)

    # 发射焰（每个发射点）
    for key, p0 in launches.items():
        hk.add_flare(img, p0[0], p0[1], 24, (255, 225, 180), 0.62, 2.2)
        hk.add_flare(img, p0[0], p0[1], 10, (255, 250, 235), 0.80, 2.0)
        hk.add_cross(img, p0[0], p0[1], 20, 2, (255, 235, 200), 0.26)

    # 锁定光环（2 处，位于弹着前）
    reticle(img, 1180, 250, 34, 20, col=(255, 205, 120), st=0.42)
    reticle(img, 1150, 540, 34, 20, col=(255, 205, 120), st=0.38)

    # 5 处着弹爆点 + 冲击环 + 火花/余烬
    rng = np.random.default_rng(917)
    for i, (key, tgt, st, glow, seed) in enumerate(shots):
        x, y = tgt
        R = (100, 84, 108, 86, 102)[i]
        reticle(img, x, y, 40, 24, col=(255, 190, 110), st=0.30)
        hk.add_flare(img, x, y, R, (255, 120, 40), 0.50, 2.2)
        hk.add_flare(img, x, y, R * 0.64, (255, 185, 85), 0.48, 2.2)
        hk.add_flare(img, x, y, R * 0.30, (255, 246, 220), 0.82, 2.0)
        hk.add_cross(img, x, y, R * 0.62, 5, (255, 235, 195), 0.38)
        hk.add_cross(img, x, y, R * 0.36, 4, (255, 250, 235), 0.34, rot=math.pi / 4)
        hk.add_ring(img, x, y, R * 0.74, R * 0.60, (255, 185, 100), 0.36, 6, 4)
        hk.add_ring(img, x, y, R * 1.12, R * 0.92, (255, 150, 70), 0.18, 4, 5)
        hk.add_sparks(img, (x, y), 24, R * 1.8, (255, 205, 120), 920 + i, 0.62, 40)
        # 爆点周围小烟团/火光
        for k in range(4):
            a = rng.uniform(0, 2 * math.pi)
            rr = rng.uniform(0.35, 0.9) * R
            hk.add_flare(img, x + rr * math.cos(a), y + rr * 0.8 * math.sin(a), rng.uniform(24, 46),
                         (255, 150, 70), 0.20, 2.2)

    # 远处小爆点（右侧/下方远处，增强“集群覆盖”感）
    for (fx, fy, fr, fs) in [(1150, 710, 50, 0.30), (1480, 210, 60, 0.32), (1230, 110, 40, 0.26), (980, 690, 44, 0.24)]:
        hk.add_flare(img, fx, fy, fr, (255, 170, 90), fs, 2.2)
        hk.add_flare(img, fx, fy, fr * 0.4, (255, 245, 220), fs * 0.8, 2.0)

    # 余烬/火星（右下区域）
    for i in range(40):
        px, py = rng.uniform(560, W - 12), rng.uniform(120, H - 12)
        hk.add_dot(img, px, py, rng.uniform(2.0, 4.6), rng.choice([(255, 205, 130), (255, 170, 90), (255, 235, 190)]),
                   rng.uniform(0.3, 0.65))

    # 发射瞬间的短促前向光（机首方向），低强度
    for p0, p1, w in [(P(113, 128), (560, 330), 16), (P(228, 78), (965, 130), 14), (P(224, 150), (950, 420), 16)]:
        hk.add_beam(img, p0, p1, 4, 12, core=(255, 240, 210), glow=(255, 150, 60), strength=0.26, outer=20, mid=7, inner=1.2)

    return finish_card(img)


def finish_card(img):
    """1500×800 master → 375×200（BOX）→ Color 1.22 / Contrast 1.08 → MEDIANCUT 40 色 → RGB PNG。"""
    arr = np.clip(img, 0, 1)
    master = Image.fromarray((arr * 255 + 0.5).astype(np.uint8), "RGB")
    mx.RAW_DIR.mkdir(parents=True, exist_ok=True)
    master.save(mx.RAW_DIR / "card_missile_cluster_master.png")
    small = master.resize((375, 200), Image.BOX)
    small = ImageEnhance.Color(small).enhance(1.22)
    small = ImageEnhance.Contrast(small).enhance(1.08)
    q = small.quantize(colors=40, method=Image.MEDIANCUT).convert("RGB")
    outdir = (mx.RAW_DIR / "preview") if mx.PREVIEW_FLAG["preview"] else mx.CARDS_DIR
    outdir.mkdir(parents=True, exist_ok=True)
    q.save(outdir / "missile_cluster.png", "PNG")
    print(f"[{'preview' if mx.PREVIEW_FLAG['preview'] else 'final'}] missile_cluster: 375x200 RGB colors={len(q.getcolors(maxcolors=100000))} -> {outdir}")
    return q


def main():
    apply = "--apply" in sys.argv
    if not apply:
        mx.PREVIEW_FLAG["preview"] = True
    mx.RAW_DIR.mkdir(parents=True, exist_ok=True)
    q = compose()
    print("[preview]" if not apply else "[final]", q.size, q.mode, "colors", len(q.getcolors(maxcolors=100000)))
    if apply:
        pass


if __name__ == "__main__":
    main()
