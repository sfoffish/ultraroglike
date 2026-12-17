"""MAC+XIG（第二波 B 组）卡图合成：官方本体抠图 + 程序合成背景/光效。

- 机体像素来自官方来源图片（见 card_art_samples/mac-xig/SOURCES.md），由 tools/cardart-mac-xig-cut.py 抠图；
  本脚本只做缩放、整体色调微调、贴到深蓝科幻程序背景并合成光束/能量/爆炸等卡面演出。
- 不重绘、不 AI 编辑机体，不新增机体结构。未使用任何 AI 生成图（背景全部为 Pillow/NumPy 程序生成）。
- 输出：assets/art/cards/<id>.png，375x200 / RGB / 精确 40 色。
- 只做已确认官方本体的 10 张；blocked 4 张见 SOURCES.md（不使用自由设计/AI图凑数）。

复用第一波 B 组的绘制辅助函数（tools/cardart-hawk.py 的纯函数，只读导入）。
"""
import importlib.util
import math
import os
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ROOT = Path(r"D:\ultraroglike")
RAW_DIR = ROOT / "assets/raw/cardart-mac-xig"
REF_DIR = ROOT / "assets/ref/cardart-mac-xig"
CARDS_DIR = ROOT / "assets/art/cards"
SAMPLES_DIR = ROOT / "card_art_samples/mac-xig"


def _load(name, path):
    spec = importlib.util.spec_from_file_location(name, str(path))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


hk = _load("hk_helpers", ROOT / "tools/cardart-hawk.py")

W, H = 1500, 800
XX, YY = hk.XX, hk.YY

CARD_IDS = [
    "entasia_cannon",
    "auto_pilot",
    "xig_light",
    "marin_burst",
    "mac2_combine",
    "mac2_laser_missile",
    "self_destruct",
    "photon_engine",
    "uranium_load",
    "un105x_bomb",
]


def get_cut(name):
    return Image.open(RAW_DIR / f"cut_{name}.png").convert("RGBA")


def add_stars(img, n, seed, bright=0.85):
    hk.add_stars(img, n, seed, bright)


def finish(img, card_id, preview=None):
    if preview is None:
        preview = PREVIEW_FLAG["preview"]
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
    outdir = (RAW_DIR / "preview") if preview else CARDS_DIR
    outdir.mkdir(parents=True, exist_ok=True)
    q.save(outdir / f"{card_id}.png", "PNG")
    print(f"[final] {card_id}: 375x200 RGB colors={len(q.getcolors(maxcolors=100000))} -> {outdir}")
    return q


def bg_space(seed, accent=(25, 95, 165), accent2=(55, 55, 145), warm=None):
    img = hk.proc_space(seed, accent=accent, accent2=accent2, warm=warm)
    add_stars(img, 130, seed + 5)
    return img


# ================================================================ XIG
def card_entasia_cannon():
    """恩塔西亚炮：XIG Fighter EX + 三联青白光线（8×3 段）。"""
    cut = get_cut("xigex")
    img = bg_space(31, accent=(20, 95, 170), accent2=(55, 60, 150))
    hk.add_flare(img, 300, 420, 560, (25, 100, 190), 0.30)
    hk.add_flare(img, 1150, 280, 560, (35, 55, 150), 0.22)
    s, ox, oy = 0.90, 380, 20
    to = lambda x, y: (ox + x * s, oy + y * s)
    muzzle = to(5, 649)
    # 三连射：从机头/前部向左下扇出三道光束（对应 3 段 × 8 伤害）
    beams = [
        ((muzzle[0], muzzle[1] - 30), (-30, 520), 10, 40, 0.92, (60, 180, 255)),
        ((muzzle[0] + 4, muzzle[1]), (-30, 665), 12, 46, 1.0, (70, 190, 255)),
        ((muzzle[0] + 8, muzzle[1] + 32), (-30, 790), 10, 38, 0.88, (60, 180, 255)),
    ]
    for p0, p1, w0, w1, st, glow in beams:
        hk.add_beam(img, p0, p1, w0, w1, core=(250, 255, 255), glow=glow, strength=st, outer=38, mid=11, inner=2.2)
    hk.add_flare(img, 20, 665, 260, (90, 200, 255), 0.34)
    # 电弧（翼尖能量）
    for i, (a, b) in enumerate([((300, 120), (430, 300)), ((1320, 200), (1250, 340)), ((260, 660), (420, 610))]):
        hk.add_arc(img, a, b, (140, 220, 255), 310 + i, width=4, strength=0.55, jag=30, segments=12)
    hk.paste_craft(img, cut, ox, oy, s, rim=(95, 190, 255), rim_strength=0.42, gain=1.03, contrast=1.09,
                   grade_tint=(0.985, 1.0, 1.04), shadow=0.10, saturation=1.06)
    for p0, p1, w0, w1, st, glow in beams:
        hk.add_flare(img, p0[0], p0[1], 62, (185, 240, 255), 0.85, 2.0)
        hk.add_cross(img, p0[0], p0[1], 62, 3, (210, 245, 255), 0.38)
    hk.add_flare(img, muzzle[0], muzzle[1], 90, (160, 235, 255), 0.55, 2.0)
    hk.add_sparks(img, (70, 650), 50, 280, (170, 235, 255), 311, 0.56, 52)
    hk.add_sparks(img, muzzle, 28, 210, (190, 240, 255), 312, 0.5, 44)
    return finish(img, "entasia_cannon")


def card_auto_pilot():
    """智能驾驶模式：XIG Fighter EX 置于机库 + PAL 全息护盾/扫描环（10 护盾 + 抽 1）。"""
    cut = get_cut("xigex")
    img = hk.proc_hangar(33)
    hk.add_flare(img, 820, 400, 620, (25, 95, 165), 0.34)
    hk.add_flare(img, 500, 260, 360, (20, 130, 190), 0.18)
    s, ox, oy = 0.86, 330, 120
    to = lambda x, y: (ox + x * s, oy + y * s)
    cx, cy = to(560, 340)
    # 全息扫描线（横向）
    for i, yy in enumerate([cy - 150, cy - 70, cy + 10, cy + 90, cy + 170]):
        hk.add_beam(img, (cx - 430, yy), (cx + 430, yy), 2, 5, core=(180, 240, 255), glow=(40, 160, 240),
                    strength=0.16, outer=12, mid=4, inner=1)
    # 护盾穹顶（多层椭圆环）
    for k, (rx, ry, st) in enumerate([(350, 215, 0.46), (430, 265, 0.28), (520, 320, 0.14)]):
        hk.add_ring(img, cx, cy, rx, ry, (80, 210, 255), st, 5 - (k > 1), 4)
    hk.add_ring(img, cx, cy - 30, 270, 160, (160, 240, 255), 0.30, 3, 3)
    # 顶部锁定的“单张”能量光球（抽 1 张）
    px, py = cx + 40, cy - 250
    hk.add_dot(img, px, py, 14, (120, 235, 255), 0.9)
    hk.add_ring(img, px, py, 30, 30, (170, 245, 255), 0.42, 3, 2)
    hk.add_ring(img, px, py, 50, 50, (100, 215, 255), 0.22, 2, 3)
    # 电弧（扫描/锁定）
    for i, (a, b) in enumerate([((260, 170), (470, 300)), ((1380, 200), (1210, 300)), ((280, 640), (480, 560))]):
        hk.add_arc(img, a, b, (150, 235, 255), 330 + i, width=4, strength=0.6, jag=28, segments=12)
    hk.paste_craft(img, cut, ox, oy, s, rim=(90, 200, 255), rim_strength=0.44, gain=1.04, contrast=1.09,
                   grade_tint=(0.98, 1.0, 1.06), shadow=0.14, saturation=1.06)
    hk.add_flare(img, cx, cy, 330, (40, 150, 230), 0.10)
    hk.add_sparks(img, (cx - 40, cy - 30), 36, 430, (150, 230, 255), 331, 0.5, 38)
    hk.add_sparks(img, (px, py), 16, 130, (190, 245, 255), 332, 0.55, 32)
    return finish(img, "auto_pilot")


def card_xig_light():
    """光！：XIG Adventure（CV-10 官方商品实拍，コンテナ/ビークル形态）整体沐浴在金色光芒中。
    保留官方商品照本体像素（不抠图），只把浅灰摄影棚底/投影程序调成金白光芒并叠加放射光线/星芒。
    """
    im = Image.open(REF_DIR / "omocha/gaia0141.jpg").convert("RGB")
    sw, sh = 1242, 875
    im = im.resize((sw, sh), Image.LANCZOS)
    im = im.crop((0, 45, sw, 845))          # 1242 x 800，保留机体完整
    arr = np.zeros((H, W, 3), np.float32)
    arr[:, 129:129 + sw, :] = np.asarray(im).astype(np.float32) / 255.0
    # 两侧补边（用照片边缘列延伸，后续统一染成金色背景，避免黑边）
    arr[:, :129, :] = arr[:, 129:130, :]
    arr[:, 129 + sw:, :] = arr[:, 129 + sw - 1:129 + sw, :]
    # 把浅灰棚底（低饱和、高亮）映射为金白光芒；机体绿/银/深色保持
    luma = 0.299 * arr[..., 0] + 0.587 * arr[..., 1] + 0.114 * arr[..., 2]
    sat = arr.max(axis=2) - arr.min(axis=2)
    wbg = np.clip((luma - 0.48) / 0.30, 0, 1) * np.clip((0.18 - sat) / 0.12, 0, 1)
    wbg = hk.blur_mask(wbg, 2.2)
    gold = np.zeros_like(arr)
    gold[..., 0] = 0.80 + 0.16 * luma
    gold[..., 1] = 0.54 + 0.22 * luma
    gold[..., 2] = 0.18 + 0.24 * luma
    arr = arr * (1 - wbg[..., None] * 0.86) + gold * (wbg[..., None] * 0.86)
    img = np.clip(arr * 0.90, 0, 1)
    # 金色放射光 + 星芒（从机体中心偏上放射）
    cx, cy = 745, 190
    hk.add_flare(img, cx, cy, 540, (255, 205, 110), 0.18)
    rng = np.random.default_rng(71)
    for i in range(18):
        ang = rng.uniform(0, 2 * math.pi)
        L = rng.uniform(520, 900)
        x0, y0 = cx + 110 * math.cos(ang), cy + 80 * math.sin(ang)
        x1, y1 = cx + L * math.cos(ang), cy + L * 0.72 * math.sin(ang)
        hk.add_beam(img, (x0, y0), (x1, y1), 6, 30, core=(255, 245, 205), glow=(255, 170, 55),
                    strength=rng.uniform(0.035, 0.075), outer=24, mid=8, inner=1.1)
    hk.add_flare(img, cx, cy, 86, (255, 245, 210), 0.42, 2.2)
    hk.add_cross(img, cx, cy, 250, 4, (255, 240, 195), 0.30)
    hk.add_cross(img, cx, cy, 130, 3, (255, 245, 215), 0.20, rot=math.pi / 4)
    for k, (rx, ry, st) in enumerate([(340, 220, 0.22), (480, 310, 0.10)]):
        hk.add_ring(img, cx, cy, rx, ry, (255, 225, 140), st, 5 - (k > 1), 4)
    # 光之粒子
    for i in range(30):
        px = rng.uniform(40, W - 40)
        py = rng.uniform(30, H - 30)
        hk.add_dot(img, px, py, rng.uniform(2.0, 4.6), (255, 235, 175), rng.uniform(0.3, 0.62))
    hk.add_sparks(img, (cx, cy), 30, 480, (255, 235, 170), 72, 0.3, 36)
    # 顶部垂下的光柱
    hk.add_beam(img, (745, -20), (750, 260), 150, 44, core=(255, 248, 220), glow=(255, 195, 90), strength=0.10,
                outer=42, mid=13, inner=1.6)
    return finish(img, "xig_light")


def card_marin_burst():
    """马林爆裂炮：セイレーン7500（Siren 7500，CV-11 官方商品实拍）+ 前部双炮橙白爆裂 + 炙蚀绿雾。"""
    cut = get_cut("siren")
    img = bg_space(43, accent=(20, 100, 150), accent2=(55, 50, 140))
    hk.add_flare(img, 300, 470, 520, (150, 80, 25), 0.26)
    hk.add_flare(img, 1080, 300, 560, (25, 70, 150), 0.24)
    s, ox, oy = 1.30, 450, 105
    to = lambda x, y: (ox + x * s, oy + y * s)
    # 前部两炮（机体左右两侧的マーリンブラスト砲）→ 橙白爆裂弹道
    p_a, p_b = to(40, 300), to(64, 352)
    e_a, e_b = (-30, 520), (-30, 660)
    hk.add_beam(img, p_a, e_a, 14, 58, core=(255, 252, 240), glow=(255, 135, 40), strength=0.95, outer=40, mid=12, inner=2.6)
    hk.add_beam(img, p_b, e_b, 12, 48, core=(255, 252, 240), glow=(255, 125, 35), strength=0.88, outer=36, mid=11, inner=2.4)
    hk.add_flare(img, 20, 600, 300, (255, 160, 70), 0.34)
    hk.add_flare(img, 20, 690, 200, (255, 150, 60), 0.26)
    # 炙蚀绿雾（2 层）
    rng = np.random.default_rng(81)
    for i in range(8):
        gx, gy = rng.uniform(40, 330), rng.uniform(540, 770)
        hk.add_flare(img, gx, gy, rng.uniform(70, 150), (50, 220, 120), 0.20, 2.2)
    hk.paste_craft(img, cut, ox, oy, s, rim=(255, 175, 95), rim_strength=0.40, gain=1.0, contrast=1.08,
                   grade_tint=(1.02, 1.0, 0.97), shadow=0.12, saturation=1.10)
    for p in (p_a, p_b):
        hk.add_flare(img, p[0], p[1], 54, (255, 235, 190), 0.82, 2.0)
        hk.add_cross(img, p[0], p[1], 52, 3, (255, 240, 205), 0.36)
    hk.add_flare(img, p_a[0] - 30, p_a[1] + 40, 110, (255, 220, 170), 0.36, 2.2)
    hk.add_sparks(img, (90, 590), 46, 260, (255, 190, 95), 82, 0.7, 52)
    hk.add_sparks(img, (300, 690), 30, 220, (150, 255, 160), 83, 0.5, 42)
    for i in range(6):
        hk.add_ring(img, 120 + i * 16, 610 + (i % 2) * 12, 60 + i * 26, 36 + i * 16, (255, 170, 80), 0.14, 4, 4)
    return finish(img, "marin_burst")


# ================================================================ MAC
def card_mac2_combine():
    """合体机动：マッキー2号（Bandai 究極円谷超兵器 公式商品图，俯视）+ 双圆盘能量环向中心合拢。"""
    cut = get_cut("mackie2")
    img = bg_space(51, accent=(22, 95, 160), accent2=(55, 55, 145))
    hk.add_flare(img, 800, 400, 640, (22, 75, 165), 0.34)
    hk.add_flare(img, 250, 220, 420, (22, 120, 175), 0.24)
    s, ox, oy = 1.72, 470, 42
    to = lambda x, y: (ox + x * s, oy + y * s)
    cx, cy = to(228, 205)
    c1, c2 = to(233, 118), to(233, 308)
    # 两翼圆盘能量环（向中心合拢）
    for c, col in ((c1, (90, 220, 255)), (c2, (120, 200, 255))):
        for k, (rx, ry, st) in enumerate([(150, 150, 0.52), (215, 215, 0.30), (280, 280, 0.15)]):
            hk.add_ring(img, c[0], c[1], rx, ry, col, st, 5 - (k > 1), 4)
        hk.add_flare(img, c[0], c[1], 90, (150, 235, 255), 0.5, 2.0)
        hk.add_ring(img, c[0] + (cx - c[0]) * 0.5, c[1] + (cy - c[1]) * 0.5, 26, 26, (190, 245, 255), 0.5, 3, 2)
    # 中心合体闪光
    hk.add_flare(img, cx, cy, 210, (120, 220, 255), 0.42)
    hk.add_beam(img, (c1[0], c1[1] + 60), (c2[0], c2[1] - 60), 14, 14, core=(230, 250, 255), glow=(80, 190, 255),
                strength=0.5, outer=24, mid=8, inner=1.6)
    for i, (a, b) in enumerate([((250, 180), c1), ((1330, 230), c1), ((270, 640), c2), ((1320, 620), c2)]):
        hk.add_arc(img, a, b, (150, 225, 255), 510 + i, width=4, strength=0.55, jag=30, segments=12)
    hk.paste_craft(img, cut, ox, oy, s, rim=(100, 190, 255), rim_strength=0.44, gain=1.0, contrast=1.08,
                   grade_tint=(0.99, 1.0, 1.04), shadow=0.14, saturation=1.08)
    hk.add_flare(img, cx, cy, 90, (200, 240, 255), 0.7, 2.0)
    hk.add_cross(img, cx, cy, 160, 4, (220, 248, 255), 0.46)
    hk.add_sparks(img, (cx, cy), 44, 380, (160, 230, 255), 511, 0.55, 46)
    return finish(img, "mac2_combine")


def card_mac2_laser_missile():
    """激光导弹连发：マッキー2号（官方俯视商品图）+ 两道青紫激光（12×2）。"""
    cut = get_cut("mackie2")
    img = bg_space(53, accent=(26, 70, 160), accent2=(85, 50, 140))
    hk.add_flare(img, 280, 400, 520, (40, 90, 190), 0.30)
    hk.add_flare(img, 1100, 300, 560, (60, 45, 140), 0.24)
    s, ox, oy = 1.72, 520, 48
    to = lambda x, y: (ox + x * s, oy + y * s)
    nose = to(5, 196)
    # 两道平行激光（对应 2 段 × 12 光线）
    for dy0, dy1, w0, w1, st, glow in [(-46, -110, 11, 46, 0.95, (60, 170, 255)), (44, 96, 11, 46, 0.95, (130, 95, 255))]:
        p0 = (nose[0] + 20, nose[1] + dy0 * 0.4)
        p1 = (-30, nose[1] + dy1)
        hk.add_beam(img, p0, p1, w0, w1, core=(250, 250, 255), glow=glow, strength=st, outer=38, mid=11, inner=2.4)
        hk.add_flare(img, 30, p1[1], 240, glow, 0.32)
    # 速度线
    rng = np.random.default_rng(91)
    for i in range(9):
        yy = rng.uniform(250, 650)
        hk.add_beam(img, (rng.uniform(1200, 1360), yy), (1510, yy - rng.uniform(6, 26)), 2, 10, core=(200, 230, 255),
                    glow=(70, 110, 220), strength=0.26, outer=14, mid=5, inner=1)
    for i, (a, b) in enumerate([((255, 300), (460, 330)), ((280, 560), (470, 480))]):
        hk.add_arc(img, a, b, (170, 200, 255), 530 + i, width=4, strength=0.55, jag=28, segments=12)
    hk.paste_craft(img, cut, ox, oy, s, rim=(110, 175, 255), rim_strength=0.44, gain=1.0, contrast=1.08,
                   grade_tint=(0.99, 1.0, 1.05), shadow=0.14, saturation=1.08)
    for dy0 in (-46, 44):
        p = (nose[0] + 20, nose[1] + dy0 * 0.4)
        hk.add_flare(img, p[0], p[1], 64, (195, 235, 255), 0.85, 2.0)
        hk.add_cross(img, p[0], p[1], 62, 3, (215, 240, 255), 0.4)
    hk.add_flare(img, nose[0], nose[1], 100, (170, 225, 255), 0.6, 2.0)
    hk.add_sparks(img, (90, 360), 46, 280, (180, 220, 255), 531, 0.55, 52)
    return finish(img, "mac2_laser_missile")


def card_self_destruct():
    """自爆突击：マッキー3号（タカトク官方合金玩具实拍）+ 机首红橙爆裂/冲击环/碎片。"""
    cut = get_cut("mackie3")
    img = bg_space(55, accent=(100, 45, 25), accent2=(70, 30, 45), warm=(130, 65, 25))
    hk.add_flare(img, 300, 540, 600, (255, 120, 45), 0.42)
    hk.add_flare(img, 1100, 280, 520, (60, 30, 60), 0.24)
    s, ox, oy = 0.80, 320, 40
    to = lambda x, y: (ox + x * s, oy + y * s)
    # 机首（红色球形机首）处的爆裂
    nose = to(80, 190)
    hk.add_flare(img, nose[0], nose[1], 230, (255, 170, 80), 0.62, 2.0)
    for k, (rx, ry, st) in enumerate([(150, 120, 0.55), (240, 190, 0.34), (340, 270, 0.18)]):
        hk.add_ring(img, nose[0] - 40, nose[1] + 40, rx, ry, (255, 180, 90), st, 5 - (k > 1), 4)
    rng = np.random.default_rng(101)
    for i in range(22):
        ang = rng.uniform(0, 2 * math.pi)
        L = rng.uniform(120, 380)
        hk.add_beam(img, (nose[0] - 30, nose[1] + 30),
                    (nose[0] - 30 + L * math.cos(ang), nose[1] + 30 + L * math.sin(ang) * 0.8),
                    14, 3, core=(255, 246, 215), glow=(255, 120, 40), strength=rng.uniform(0.25, 0.5), outer=22, mid=7, inner=1.2)
    # 冲击速度线（向右后）
    for i in range(8):
        yy = rng.uniform(160, 650)
        hk.add_beam(img, (rng.uniform(1180, 1340), yy), (1520, yy - rng.uniform(10, 34)), 2, 10, core=(255, 225, 190),
                    glow=(255, 130, 45), strength=0.3, outer=15, mid=5, inner=1)
    hk.paste_craft(img, cut, ox, oy, s, rim=(255, 130, 70), rim_strength=0.44, gain=1.0, contrast=1.09,
                   grade_tint=(1.03, 0.99, 0.96), shadow=0.12, saturation=1.10)
    # 爆裂核心
    hk.add_flare(img, nose[0] - 55, nose[1] + 45, 150, (255, 245, 215), 0.75, 2.0)
    hk.add_cross(img, nose[0] - 55, nose[1] + 45, 180, 4, (255, 240, 200), 0.5)
    hk.add_flare(img, nose[0] - 40, nose[1], 70, (255, 210, 150), 0.6, 2.0)
    # 装甲碎片（物理伤害）
    ov = hk.new_overlay()
    for i in range(14):
        cx = rng.uniform(50, 460)
        cy = rng.uniform(430, 760)
        hk.add_shard(ov, (cx, cy), rng.uniform(10, 22), 700 + i, color=(200, 180, 160))
    hk.composite_overlay(img, ov)
    hk.add_sparks(img, (nose[0] - 40, nose[1] + 30), 70, 360, (255, 195, 100), 102, 0.8, 58)
    hk.add_sparks(img, (nose[0] - 130, nose[1] + 150), 36, 260, (255, 150, 70), 103, 0.62, 48)
    return finish(img, "self_destruct")


def card_photon_engine():
    """光子力引擎全开：マッキー1号（タカトク官方合金玩具实拍）+ 尾部光子喷射/速度线。"""
    cut = get_cut("mackie1")
    img = hk.proc_corridor(61)
    add_stars(img, 80, 613)
    hk.add_flare(img, 360, 420, 560, (25, 105, 190), 0.32)
    hk.add_flare(img, 1140, 330, 560, (20, 80, 160), 0.24)
    s, ox, oy = 0.72, 360, 34
    to = lambda x, y: (ox + x * s, oy + y * s)
    # 尾部光子喷射（蓝色舰尾方向：向右上）
    for (px, py, ey, w0, w1, st, glow) in [
        (930, 300, 180, 22, 92, 0.78, (70, 190, 255)),
        (1000, 420, 380, 26, 116, 0.86, (80, 200, 255)),
        (960, 540, 560, 20, 86, 0.72, (60, 180, 255)),
    ]:
        p0 = to(px, py)
        hk.add_beam(img, p0, (W + 30, ey), w0, w1, core=(245, 255, 255), glow=glow, strength=st, outer=44, mid=13, inner=2.6)
    hk.add_flare(img, 1400, 380, 240, (100, 210, 255), 0.28)
    hk.paste_craft(img, cut, ox, oy, s, rim=(105, 210, 255), rim_strength=0.44, gain=1.02, contrast=1.09,
                   grade_tint=(0.98, 1.0, 1.05), shadow=0.10, saturation=1.08)
    # 尾部喷口辉光
    for (px, py) in [(930, 300), (1000, 420), (960, 540)]:
        p = to(px, py)
        hk.add_flare(img, p[0], p[1], 84, (180, 240, 255), 0.75, 2.0)
        hk.add_cross(img, p[0], p[1], 76, 3, (210, 248, 255), 0.38)
    hk.add_ring(img, to(880, 420)[0], to(880, 420)[1], 90, 74, (150, 230, 255), 0.36, 4, 3)
    hk.add_ring(img, to(840, 420)[0], to(840, 420)[1], 130, 106, (110, 205, 255), 0.22, 3, 4)
    for i, (a, b) in enumerate([((220, 200), (480, 320)), ((1260, 130), (1180, 250)), ((200, 650), (430, 560))]):
        hk.add_arc(img, a, b, (160, 235, 255), 610 + i, width=4, strength=0.55, jag=30, segments=12)
    hk.add_sparks(img, (to(1000, 430)[0], to(1000, 430)[1]), 44, 300, (180, 240, 255), 611, 0.55, 56)
    return finish(img, "photon_engine")


def card_uranium_load():
    """MAC铀燃料装填：マッキー1号（官方玩具实拍）停在机库 + 三枚黄绿能量球沿光流装入中央舱口。"""
    cut = get_cut("mackie1")
    img = hk.proc_hangar(63)
    hk.add_flare(img, 800, 360, 520, (30, 120, 70), 0.16)
    s, ox, oy = 0.72, 330, 34
    to = lambda x, y: (ox + x * s, oy + y * s)
    bay = to(500, 500)          # 机体中央舱口附近
    # 装填通道：三枚能量球从上方落入舱口
    orbs = [(560, 190), (700, 120), (860, 190)]
    for i, (px, py) in enumerate(orbs):
        hk.add_beam(img, (px, py), (bay[0] + (i - 1) * 26, bay[1] - 20), 4, 14, core=(250, 255, 220), glow=(190, 230, 60),
                    strength=0.55, outer=22, mid=7, inner=1.6)
        hk.add_dot(img, px, py, 15, (230, 245, 90), 0.9)
        hk.add_ring(img, px, py, 28, 28, (240, 250, 150), 0.45, 3, 2)
        hk.add_ring(img, px, py, 46, 46, (200, 235, 90), 0.22, 2, 3)
    # 舱口能量环 + 黄绿辉光
    hk.add_ring(img, bay[0], bay[1], 150, 80, (240, 235, 110), 0.55, 5, 3)
    hk.add_ring(img, bay[0], bay[1], 210, 116, (210, 230, 80), 0.30, 4, 4)
    hk.add_flare(img, bay[0], bay[1], 160, (230, 235, 100), 0.40, 2.2)
    hk.add_beam(img, (bay[0], -20), (bay[0], 240), 120, 44, core=(255, 255, 225), glow=(200, 230, 80), strength=0.22,
                outer=40, mid=14, inner=1.8)
    # 黄绿警戒环（右上角，无文字）
    for k in range(3):
        hk.add_arc(img, (0, 0), (0, 0), (255, 230, 110), 630 + k, width=1, strength=0.0)
    for k, (rx, ry, st) in enumerate([(1180, 380, 0.18), (1290, 440, 0.10)]):
        hk.add_ring(img, 1230, 420, rx, ry, (220, 230, 90), st, 4, 4)
    hk.paste_craft(img, cut, ox, oy, s, rim=(215, 235, 110), rim_strength=0.40, gain=1.0, contrast=1.08,
                   grade_tint=(1.0, 1.02, 0.97), shadow=0.12, saturation=1.08)
    hk.add_flare(img, bay[0], bay[1], 60, (250, 250, 200), 0.55, 2.0)
    hk.add_sparks(img, (bay[0], bay[1] - 20), 40, 260, (235, 245, 130), 631, 0.55, 40)
    hk.add_sparks(img, (640, 260), 24, 240, (220, 240, 110), 632, 0.45, 34)
    return finish(img, "uranium_load")


def card_un105x_bomb():
    """UN-105X炸弹：マッキー1号（官方玩具实拍）+ 前方巨大火球/冲击波 + 炙蚀绿雾（不画未确认的弹体外形）。"""
    cut = get_cut("mackie1")
    img = bg_space(65, accent=(95, 65, 25), accent2=(60, 40, 90), warm=(130, 72, 28))
    s, ox, oy = 0.70, 380, 40
    to = lambda x, y: (ox + x * s, oy + y * s)
    nose = to(5, 936)
    # 发射光流（机首 → 左下爆点），只做能量演出，弹体外形不画
    blast = (270, 560)
    hk.add_beam(img, nose, blast, 12, 60, core=(255, 250, 225), glow=(255, 140, 50), strength=0.7, outer=42, mid=13, inner=2.4)
    # 巨大爆裂
    for r, st, col in [(430, 0.55, (255, 120, 40)), (300, 0.6, (255, 170, 70)), (190, 0.8, (255, 235, 190))]:
        hk.add_flare(img, blast[0], blast[1], r, col, st, 2.2)
    hk.add_flare(img, blast[0] - 10, blast[1] - 10, 90, (255, 252, 235), 0.95, 2.0)
    hk.add_cross(img, blast[0], blast[1], 240, 5, (255, 245, 210), 0.55)
    hk.add_cross(img, blast[0], blast[1], 140, 4, (255, 250, 230), 0.45, rot=math.pi / 4)
    hk.add_ring(img, blast[0], blast[1], 240, 200, (255, 190, 100), 0.42, 6, 4)
    hk.add_ring(img, blast[0], blast[1], 360, 300, (255, 160, 80), 0.22, 4, 5)
    rng = np.random.default_rng(111)
    for i in range(24):
        ang = rng.uniform(0, 2 * math.pi)
        L = rng.uniform(120, 430)
        hk.add_beam(img, (blast[0], blast[1]), (blast[0] + L * math.cos(ang), blast[1] + L * 0.8 * math.sin(ang)),
                    14, 3, core=(255, 246, 215), glow=(255, 120, 40), strength=rng.uniform(0.25, 0.5), outer=22, mid=7, inner=1.2)
    # 炙蚀绿雾（3→6 层）
    for i in range(9):
        gx, gy = rng.uniform(30, 470), rng.uniform(430, 780)
        hk.add_flare(img, gx, gy, rng.uniform(80, 170), (50, 220, 120), 0.22, 2.2)
    hk.paste_craft(img, cut, ox, oy, s, rim=(255, 160, 80), rim_strength=0.42, gain=1.0, contrast=1.09,
                   grade_tint=(1.02, 1.0, 0.96), shadow=0.12, saturation=1.08)
    hk.add_sparks(img, (blast[0] + 60, blast[1] - 80), 70, 340, (255, 190, 95), 112, 0.82, 60)
    hk.add_sparks(img, (240, 640), 40, 300, (160, 255, 160), 113, 0.5, 46)
    ov = hk.new_overlay()
    for i in range(14):
        cx = rng.uniform(30, 440)
        cy = rng.uniform(330, 740)
        hk.add_shard(ov, (cx, cy), rng.uniform(9, 20), 720 + i, color=(200, 180, 160))
    hk.composite_overlay(img, ov)
    return finish(img, "un105x_bomb")


RECIPES = {
    "entasia_cannon": card_entasia_cannon,
    "auto_pilot": card_auto_pilot,
    "xig_light": card_xig_light,
    "marin_burst": card_marin_burst,
    "mac2_combine": card_mac2_combine,
    "mac2_laser_missile": card_mac2_laser_missile,
    "self_destruct": card_self_destruct,
    "photon_engine": card_photon_engine,
    "uranium_load": card_uranium_load,
    "un105x_bomb": card_un105x_bomb,
}

PREVIEW_FLAG = {"preview": False}


def main():
    args = sys.argv[1:]
    preview = "--preview" in args
    PREVIEW_FLAG["preview"] = preview
    only = None
    if "--only" in args:
        only = args[args.index("--only") + 1].split(",")
    for cid in CARD_IDS:
        if only and cid not in only:
            continue
        print("compose", cid)
        RECIPES[cid]()


if __name__ == "__main__":
    main()
