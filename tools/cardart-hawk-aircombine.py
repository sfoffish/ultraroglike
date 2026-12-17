"""HAWK-B1 旧卡 hawk_air_combine 重做（lead 2026-12-17 授权）：
用 Bandai Hobby No.13 α号 商品页官方「3機合体」商品图（bandai_alpha_155.jpg）的 Hawk 1 合体本体，
做成「空中合体」卡图（375×200 / RGB / 40 色）。

- 机体本体 = tools/cardart-hawk-cut.py 从官方商品图抠出的 cut_hawk1（与 hawk_high_laser 同一官方本体，不同构图/演出）。
- 演出：α/β/γ 三色能量流（青/琥珀/蓝）自三方汇入机体合体点 + 合体闪光/能量环/电弧/光点 + 速度线。
- 旧图（抽象三能量环）先备份到 card_art_samples/hawk/legacy_hawk_air_combine.png，再覆盖 assets/art/cards/hawk_air_combine.png。
- 同时生成新的 card_art_samples/hawk/compare_hawk_air_combine.png（官方参考 + 新成品 + 旧图备份 + 替换说明）。

用法：
  python tools/cardart-hawk-aircombine.py            # 只出预览到 assets/raw/cardart-hawk/preview/
  python tools/cardart-hawk-aircombine.py --apply    # 覆盖正式卡图并重出对比表
"""
import hashlib
import importlib.util
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFont

ROOT = Path(r"D:\ultraroglike")
RAW_DIR = ROOT / "assets/raw/cardart-hawk"
CARDS_DIR = ROOT / "assets/art/cards"
SAMPLES_DIR = ROOT / "card_art_samples/hawk"
LEGACY = SAMPLES_DIR / "legacy_hawk_air_combine.png"
REF_IMG = ROOT / "assets/ref/cardart-hawk/bandai_alpha_155.jpg"
FONT = "C:/Windows/Fonts/msyh.ttc"
FONT_B = "C:/Windows/Fonts/msyhbd.ttc"


def _load(name, path):
    spec = importlib.util.spec_from_file_location(name, str(path))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


hk = _load("hk_helpers_redo", ROOT / "tools/cardart-hawk.py")
W, H = hk.W, hk.H


def add_stars(img, n, seed, bright=0.85):
    hk.add_stars(img, n, seed, bright)


def compose():
    cut = Image.open(RAW_DIR / "cut_hawk1.png").convert("RGBA")
    img = hk.proc_space(71, accent=(20, 110, 170), accent2=(60, 55, 150))
    add_stars(img, 150, 715)
    hk.add_flare(img, 300, 300, 560, (20, 110, 170), 0.28)
    hk.add_flare(img, 1150, 520, 560, (50, 55, 150), 0.24)
    # 合体汇合点（机体上方）与机体中段
    jx, jy = 900, 250
    cx, cy = 900, 400
    # 背景能量涟漪（合体冲击环）
    for k, (rx, ry, st) in enumerate([(340, 210, 0.22), (490, 300, 0.13), (640, 390, 0.07)]):
        hk.add_ring(img, cx, cy, rx, ry, (90, 215, 255), st, 5 - (k > 1), 4)

    def bez(p0, p1, p2, n=28):
        pts = []
        for i in range(n + 1):
            t = i / n
            x = (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t ** 2 * p2[0]
            y = (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t ** 2 * p2[1]
            pts.append((x, y))
        return pts

    def add_curve(pts, color, width, strength, blur, core=None):
        m = Image.new("L", (W, H), 0)
        d = ImageDraw.Draw(m)
        d.line([(float(x), float(y)) for x, y in pts], fill=255, width=width, joint="curve")
        hk.add_mask(img, hk.mask_from_pil(m), color, strength, blur)
        if core is not None:
            m2 = Image.new("L", (W, H), 0)
            d2 = ImageDraw.Draw(m2)
            d2.line([(float(x), float(y)) for x, y in pts], fill=255, width=max(2, width // 3), joint="curve")
            hk.add_mask(img, hk.mask_from_pil(m2), core, strength * 0.8, 0.8)

    # 三方能量尾迹（α 青 / β 琥珀 / γ 蓝）自三个方向弧形汇入合体点
    trails = [
        ((60, 600), (360, 520), (jx, jy), (60, 200, 255), (25, 105, 205)),
        ((120, 120), (470, 120), (jx, jy), (255, 165, 60), (185, 95, 25)),
        ((1460, 620), (1260, 420), (jx, jy), (135, 140, 255), (65, 70, 205)),
    ]
    for i, (p0, p1, p2, col, col2) in enumerate(trails):
        pts = bez(p0, p1, p2)
        add_curve(pts, col2, 16, 0.42, 16)
        add_curve(pts, col, 6, 0.72, 4, core=(245, 250, 255))
        for t in (0.30, 0.52, 0.74, 0.90):
            mx, my = pts[int(t * (len(pts) - 1))]
            r = 9 if t < 0.8 else 7
            hk.add_dot(img, mx, my, r, col, 0.82)
            if t in (0.30, 0.74):
                hk.add_ring(img, mx, my, 24, 24, col, 0.4, 3, 2)
        # 沿尾迹的细小电弧
        for k in range(3):
            a = pts[int((0.25 + 0.2 * k) * (len(pts) - 1))]
            b = pts[int((0.28 + 0.2 * k) * (len(pts) - 1))]
            hk.add_arc(img, (a[0] - 22, a[1] + 18), (b[0] + 24, b[1] - 22), col, 710 + i * 10 + k, width=3, strength=0.5, jag=18, segments=8)
    # 合体点：三色环 + 强光
    hk.add_flare(img, jx, jy, 190, (200, 240, 255), 0.36)
    hk.add_ring(img, jx, jy, 70, 56, (160, 240, 255), 0.55, 4, 3)
    hk.add_ring(img, jx, jy, 118, 96, (120, 220, 255), 0.34, 3, 4)
    hk.add_flare(img, jx, jy, 70, (255, 250, 235), 0.66, 2.0)
    hk.add_cross(img, jx, jy, 170, 4, (235, 248, 255), 0.36)
    hk.add_cross(img, jx, jy, 90, 3, (255, 250, 235), 0.30, rot=math.pi / 4)
    # 合体点向机体注入的短光束（3 道，对应三方能量汇入机体）
    for tx, ty in ((250, 250), (520, 235), (790, 250)):
        ex, ey = 440 + tx * 0.96, 120 + ty * 0.96
        hk.add_beam(img, (jx, jy + 24), (ex, ey), 4, 12, core=(235, 248, 255), glow=(90, 205, 255), strength=0.22, outer=20, mid=6, inner=1.0)
    # 机体（官方合体 Hawk 1 本体）
    s, ox, oy = 0.96, 440, 120
    to = lambda x, y: (ox + x * s, oy + y * s)
    hk.paste_craft(img, cut, ox, oy, s, rim=(105, 210, 255), rim_strength=0.38, gain=0.99, contrast=1.09,
                   grade_tint=(0.985, 1.0, 1.035), shadow=0.10, saturation=1.07)
    # 合体完成后的柔和辉光（在机体轮廓外/上方，不盖细节）
    hk.add_flare(img, jx, jy + 20, 120, (200, 240, 255), 0.22, 2.2)
    # 合体瞬间的短放射光束
    rng0 = np.random.default_rng(711)
    for i in range(16):
        ang = 2 * math.pi * i / 16 + rng0.uniform(-0.12, 0.12)
        r0, r1 = rng0.uniform(70, 110), rng0.uniform(170, 290)
        hk.add_beam(img, (jx + r0 * math.cos(ang), jy + r0 * 0.7 * math.sin(ang)),
                    (jx + r1 * math.cos(ang), jy + r1 * 0.7 * math.sin(ang)),
                    5, 1.5, core=(235, 248, 255), glow=(90, 200, 255), strength=rng0.uniform(0.14, 0.28), outer=16, mid=5, inner=1)
    # 速度线（合体后向右上拉出的光轨）
    rng = np.random.default_rng(716)
    for i in range(9):
        yy = rng.uniform(170, 640)
        hk.add_beam(img, (rng.uniform(1180, 1340), yy), (1520, yy - rng.uniform(8, 34)), 2, 10, core=(190, 235, 255),
                    glow=(50, 160, 240), strength=0.28, outer=15, mid=5, inner=1)
    # 光粒 / 火花
    for i in range(26):
        px, py = rng.uniform(60, W - 60), rng.uniform(50, H - 50)
        hk.add_dot(img, px, py, rng.uniform(2.2, 5.0), rng.choice([(120, 225, 255), (255, 225, 165), (160, 190, 255)]), rng.uniform(0.35, 0.7))
    hk.add_sparks(img, (jx, jy), 42, 310, (175, 235, 255), 717, 0.55, 46)
    hk.add_sparks(img, (390, 620), 26, 220, (255, 215, 150), 718, 0.5, 40)
    # vignette + 增强 + 量化（沿用 Hawk 口径）
    arr = np.clip(img, 0, 1)
    arr = np.clip((arr - 0.008) * 1.045, 0, 1)
    r2 = ((hk.XX - W / 2) / (W * 0.62)) ** 2 + ((hk.YY - H / 2) / (H * 0.62)) ** 2
    vig = np.clip(1.0 - 0.22 * np.clip(r2 - 0.55, 0, 1), 0, 1)
    arr = arr * vig[..., None]
    master = Image.fromarray((arr * 255 + 0.5).astype(np.uint8), "RGB")
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    master.save(RAW_DIR / "card_hawk_air_combine_master.png")
    small = master.resize((375, 200), Image.BOX)
    small = ImageEnhance.Color(small).enhance(1.12)
    small = ImageEnhance.Contrast(small).enhance(1.06)
    q = small.quantize(colors=40, method=Image.MEDIANCUT).convert("RGB")
    (RAW_DIR / "preview").mkdir(parents=True, exist_ok=True)
    q.save(RAW_DIR / "preview" / "hawk_air_combine.png", "PNG")
    return q, master


# ------------------------------------------------------------------ compare sheet
def font(size, bold=False):
    return ImageFont.truetype(FONT_B if bold else FONT, size)


def wrap(draw, text, max_w, f):
    lines, cur = [], ""
    for ch in text:
        if ch == "\n":
            lines.append(cur)
            cur = ""
            continue
        if draw.textlength(cur + ch, font=f) <= max_w:
            cur += ch
        else:
            lines.append(cur)
            cur = ch
    if cur:
        lines.append(cur)
    return lines


def draw_lines(draw, xy, text, f, fill, max_w, line_h):
    x, y = xy
    for line in wrap(draw, text, max_w, f):
        draw.text((x, y), line, font=f, fill=fill)
        y += line_h
    return y


def fit_in(im, bw, bh):
    s = min(bw / im.width, bh / im.height)
    return im.resize((int(round(im.width * s)), int(round(im.height * s))), Image.LANCZOS)


def make_sheet(final):
    Wd, Hd = 1680, 1210
    img = Image.new("RGB", (Wd, Hd), (13, 16, 24))
    d = ImageDraw.Draw(img)
    ink = (238, 243, 252); sub = (150, 165, 190); accent = (120, 205, 255); good = (140, 235, 170); warn = (255, 190, 120)
    d.text((44, 22), "HAWK-B1 · 空中合体（重做）来源与自检对比表", font=font(34, True), fill=ink)
    d.text((Wd - 330, 34), "art-2 · 2026-12-17", font=font(20), fill=sub)
    d.line((44, 82, Wd - 44, 82), fill=(45, 58, 80), width=2)
    d.text((44, 96), "空中合体  /  hawk_air_combine（重做，替换旧抽象能量环图）", font=font(28, True), fill=accent)

    # left: official reference (combined Hawk 1)
    ref_im = Image.open(REF_IMG).convert("RGB").crop((50, 160, 1150, 760))
    ref_show = fit_in(ref_im, 596, 560)
    d.rounded_rectangle((40, 142, 648, 752), radius=10, outline=(45, 58, 80), width=2, fill=(8, 10, 15))
    img.paste(ref_show, (44 + (600 - ref_show.width) // 2, 146 + (600 - ref_show.height) // 2))
    y = draw_lines(d, (44, 766), "官方参考：ウルトラホーク1号（α+β+γ 合体，UH001）", font(19, True), ink, 610, 26)
    y = draw_lines(d, (44, y + 2), "Bandai Hobby No.13「ウルトラホーク1号 α号」商品页“3機合体”展示图（官方文字：No.14 β号とNo.15 γ号合体が可能！）；原图含展示架与版权字", font(16), sub, 610, 23)
    y = draw_lines(d, (44, y + 2), "来源：https://www.bandai-hobby.net/item/01_1090/", font(14), (120, 170, 230), 610, 20)
    d.text((44, min(y + 2, 1030)), "Bandai 官方商品图（©円谷プロ / BANDAI SPIRITS）", font=font(16), fill=sub)

    # right: new final 2x / 1x / 58px
    big = final.resize((750, 400), Image.NEAREST)
    d.rounded_rectangle((700, 142, 1460, 552), radius=10, outline=(45, 58, 80), width=2, fill=(8, 10, 15))
    img.paste(big, (705, 147))
    d.text((700, 564), "新成品 2× 放大预览（最近邻；官方合体 Hawk 1 本体 + 三方能量汇合演出）", font=font(19), fill=sub)
    d.rounded_rectangle((700, 602, 1085, 812), radius=8, outline=(45, 58, 80), width=2, fill=(8, 10, 15))
    img.paste(final, (705, 607))
    d.text((700, 822), "新成品 1:1（375×200）", font=font(19), fill=sub)
    ui = final.resize((109, 58), Image.LANCZOS)
    ui_big = ui.resize((327, 174), Image.NEAREST)
    d.text((1128, 596), "UI 卡面 58px 高度预览（新图）", font=font(19, True), fill=ink)
    d.rounded_rectangle((1128, 628, 1460, 806), radius=8, outline=(45, 58, 80), width=2, fill=(20, 23, 32))
    img.paste(ui_big, (1130, 630))
    img.paste(ui, (1228, 818))
    d.text((1128, 880), "放大 3×（上，最近邻）与实际尺寸（下，109×58）", font=font(16), fill=sub)

    d.line((44, 918, Wd - 44, 918), fill=(45, 58, 80), width=2)
    d.text((44, 930), "规格：375×200 · RGB PNG · 精确 40 色；对应文件：assets/art/cards/hawk_air_combine.png（本次重做覆盖）", font=font(19, True), fill=ink)
    d.text((44, 960), "自检：", font=font(19, True), fill=good)
    draw_lines(d, (122, 960), "新图用官方 Bandai No.13 商品页“3机合体”商品图抠出的 Hawk 1 合体本体（α 长胴体 + β 双三角前翼 UH-001-2 + γ 蓝主翼 UH-001-3 + T 尾），只加青/琥珀/蓝三色能量流汇合、合体闪光、能量环、电弧、光点与速度线等程序合成演出；未重绘机体、未新增结构。", font(18), ink, 1500, 25)

    # legacy section
    d.line((44, 1032, Wd - 44, 1032), fill=(45, 58, 80), width=2)
    legacy = Image.open(LEGACY).convert("RGB")
    lsha = hashlib.sha256(LEGACY.read_bytes()).hexdigest()
    lthumb = legacy.resize((225, 120), Image.LANCZOS)
    d.rounded_rectangle((40, 1044, 272, 1174), radius=6, outline=(90, 70, 45), width=2, fill=(8, 10, 15))
    img.paste(lthumb, (44, 1048))
    d.text((44, 1174), "旧图备份 legacy_hawk_air_combine.png（1:1 的 60%）", font=font(12), fill=warn)
    d.text((292, 1046), "旧图记录（保留）与替换原因：", font=font(19, True), fill=warn)
    draw_lines(d, (292, 1074), f"旧图 sha256 {lsha[:32]}…（替换前基线哈希）。旧图为深蓝底三枚相连青蓝能量环的抽象技能图形：无官方机体本体、无 Hawk 1 合体形态像素，无法与官方参考作部件级核对，不满足“特有卡使用对应官方机体/武装形象”的严格口径。按 lead 2026-12-17 授权重做：以官方「3機合体」Hawk 1 本体替换；旧图仅保存在本备份与本表中，不再作为正式卡图。QA 需按新图更新基线 manifest。", font(16), sub, 1340, 23)
    out = SAMPLES_DIR / "compare_hawk_air_combine.png"
    img.save(out, "PNG")
    print("sheet ->", out)


def main():
    apply = "--apply" in sys.argv
    q, master = compose()
    print("[preview]", q.size, q.mode, "colors", len(q.getcolors(maxcolors=100000)), "-> assets/raw/cardart-hawk/preview/hawk_air_combine.png")
    if apply:
        if not LEGACY.exists():
            raise SystemExit("legacy backup missing! refuse to overwrite old card")
        old = CARDS_DIR / "hawk_air_combine.png"
        old_sha = hashlib.sha256(old.read_bytes()).hexdigest() if old.exists() else None
        q.save(old, "PNG")
        new_sha = hashlib.sha256(old.read_bytes()).hexdigest()
        print("[final] hawk_air_combine overwritten:", "old_sha", old_sha, "->", "new_sha", new_sha)
        make_sheet(q)


if __name__ == "__main__":
    main()
