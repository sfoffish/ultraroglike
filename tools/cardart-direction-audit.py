"""ART-DIRECTION-01 · 炮火方向复查的唯一 REDRAW：rocket_barrage。

原图问题（见 card_art_samples/direction-audit/REPORT.md）：
  TAC Falcon 原图为俯视、机首朝下；旧图将机体逆时针转 90° 使机首朝右，
  却把四波火箭画向机身左下方（机尾方向）——火箭从翼下发射后向机尾一侧飞，方向反向。
修正：
  仍然只用官方 TAC Falcon 透明图本体（不改结构/涂装/标识），改为顺时针旋转 90° 使机首朝左；
  火箭从同一批翼下发射位（原切图坐标）向前（画面左侧）扇形射出，目标/爆点都位于机首前方半区。
  背景、配色、四波 12 道火箭尾焰的卡面演出语汇沿用原 recipe。

运行：
  python tools/cardart-direction-audit.py rocket_barrage
依赖：
  assets/ref/cardart-mat-tac-zat/TAC_Falcon.png（官方透明图，原 URL 见 mat-tac-zat/SOURCES.md §2）
  assets/raw/cardart-mat-tac-zat/bg_night_battle.png（由 tools/cardart-mat-tac-zat-procbg.py 生成）
"""
import importlib.util
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(r"D:\ultraroglike")
AUDIT = ROOT / "card_art_samples/direction-audit"
RAW_DIR = ROOT / "assets/raw/cardart-mat-tac-zat"
REF_DIR = ROOT / "assets/ref/cardart-mat-tac-zat"
CARDS_DIR = ROOT / "assets/art/cards"


def load_mtz():
    spec = importlib.util.spec_from_file_location("mtz", ROOT / "tools/cardart-mat-tac-zat.py")
    mtz = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mtz)
    # 只加载 TAC_Falcon，不重建该批其它机体（其 ref 早已清理）
    mtz.REF_DIR = REF_DIR
    mtz.RAW_DIR = RAW_DIR
    mtz.CARDS_DIR = CARDS_DIR
    mtz.xio.RAW_DIR = RAW_DIR
    mtz.xio.CARDS_DIR = CARDS_DIR
    return mtz


def card_rocket_barrage_v2(mtz, cut):
    xio = mtz.xio
    add_beam = mtz.add_beam
    add_flare = mtz.add_flare
    add_glow_ellipse = mtz.add_glow_ellipse
    add_ring = mtz.add_ring
    add_sparks = mtz.add_sparks
    add_dots = mtz.add_dots
    make_xf = mtz.make_xf
    map_pt = mtz.map_pt
    paste_craft = mtz.paste_craft

    img = xio.load_bg("night_battle", tint=(0.95, 0.97, 1.06))
    add_glow_ellipse(img, 300, 640, 500, 250, (255, 140, 50), 0.24)

    # 官方 TAC Falcon 本体：同原图比例 0.68；改为顺时针 90°（机首朝左）
    xf = make_xf(cut, 505, 95, 0.68, rot=90.0)
    # 翼下火箭发射位（原切图坐标，未改；原 recipe 的 launches）
    launches = [(200, 360), (600, 360), (220, 470), (580, 470), (400, 450)]
    # 四波 x 三枚，目标全部在机首朝向的前半区（画面左侧）；从翼下发射位向前扇形飞出
    waves = [
        [(330, 470), (240, 545), (150, 620)],
        [(400, 560), (300, 630), (200, 700)],
        [(455, 460), (370, 525), (290, 590)],
        [(330, 660), (230, 720), (130, 760)],
    ]
    rocket_paths = []
    for w_i, targets in enumerate(waves):
        p0 = map_pt(xf, *launches[w_i])
        for t_i, tgt in enumerate(targets):
            rocket_paths.append((p0, tgt, w_i, t_i))
            add_beam(img, p0, tgt, 8, 22, core=(255, 246, 214), glow=(255, 120, 30), strength=0.80,
                     outer=24, mid=8, inner=2.0)
    for w_i, targets in enumerate(waves):
        for t_i, tgt in enumerate(targets):
            add_flare(img, tgt[0], tgt[1], 68 + w_i * 8, (255, 170, 80), 0.52)
            add_flare(img, tgt[0], tgt[1], 26, (255, 244, 220), 0.72, 2.0)
            add_ring(img, tgt[0], tgt[1], 36, 22, (255, 200, 130), 0.38, 4, 3)
    paste_craft(img, cut, xf, rim=(255, 190, 120), rim_strength=0.42, gain=1.10, contrast=1.10,
                grade_tint=(1.0, 1.0, 1.03), sat=1.22)
    for i, (p0, tgt, w_i, t_i) in enumerate(rocket_paths):
        if t_i == 0:
            add_flare(img, p0[0], p0[1], 40, (255, 200, 140), 0.5, 2.0)
        add_sparks(img, tgt, 12, 56, (255, 190, 100), 900 + i, 0.62, 30)
    add_sparks(img, (240, 640), 24, 170, (255, 190, 110), 931, 0.55, 42)
    add_dots(img, 34, 40, 900, 420, 790, (255, 200, 130), 932, 4.5, 0.5)
    return mtz.finish(img, "rocket_barrage")


def main():
    AUDIT.mkdir(parents=True, exist_ok=True)
    old = CARDS_DIR / "rocket_barrage.png"
    before = AUDIT / "before_rocket_barrage.png"
    if not before.exists() and old.exists():
        Image.open(old).save(before)
        print("backup ->", before)
    mtz = load_mtz()
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    cut = mtz.load_rgba("TAC_Falcon.png")
    cut.save(RAW_DIR / "cut_tac_falcon.png")
    print("cut tac_falcon", cut.size)
    out = card_rocket_barrage_v2(mtz, cut)
    print("redraw ->", CARDS_DIR / "rocket_barrage.png", out.size)


if __name__ == "__main__":
    main()
