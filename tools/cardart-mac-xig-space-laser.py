"""MAC+XIG 线补漏（art-3，2026-12-17，goal round 2）：xig_space_laser 对空间激光系统。

官方本体（画面主体）：G.U.A.R.D. 对空间激光卫星（GUARD Anti-Space Laser Satellite）
  Fandom `File:GUARD 7.png`（1522×948，官方剧照；使用页面 = GUARD 条目，图注「GUARD Anti-Space Laser Satellite」）。
  官方设定：太阳能军用卫星，两侧太阳能板收集太阳能，经中央反射面聚焦发射高输出激光，用于大气圈防卫；
  第36话「再会の空」登场（GUARD/SDL Anti Airspace Laser System，被藤宫黑入；不是 Phoenix 固定武装）。
  本卡卡名即「对空间激光系统」→ 画面表现的是该激光卫星 / 系统本体，不是 Phoenix 机体（见 SOURCES §10）。
背景：程序合成深空 + 星点（无机体/人物/文字）；卫星用官方剧照 max 合入（其星空背景近黑，自然融合）。
光效：主激光束 / 充能环 / 束上环 / 目标锁定准星 / 面板反光 / 火星 —— 全部程序合成。
未使用 AI 生成/重绘；卫星像素来自官方剧照；输出 375×200 RGB 40 色。
"""
import importlib.util
import math
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(r"D:\ultraroglike")
REF_DIR = ROOT / "assets/ref/cardart-mac-xig-unblock"
RAW_DIR = ROOT / "assets/raw/cardart-mac-xig-unblock"
CARDS_DIR = ROOT / "assets/art/cards"

_spec = importlib.util.spec_from_file_location("xio_helpers_g", ROOT / "tools/cardart-xio-sssp.py")
xio = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(xio)
xio.RAW_DIR = RAW_DIR
xio.CARDS_DIR = CARDS_DIR

W, H = xio.W, xio.H
add_flare = xio.add_flare
add_glow_ellipse = xio.add_glow_ellipse
add_cross = xio.add_cross
add_beam = xio.add_beam
add_cone = xio.add_cone
add_ring = xio.add_ring
add_line = xio.add_line
add_sparks = xio.add_sparks
add_dots = xio.add_dots
add_stars = xio.add_stars
add_arc = xio.add_arc
finish = xio.finish


def add_reticle(img, x, y, r, color, strength=0.7):
    """Target-lock reticle (programmatic): ring + 4 ticks + center dot."""
    add_ring(img, x, y, r, r, color, strength, 5, 3)
    add_ring(img, x, y, r * 1.5, r * 1.5, color, strength * 0.5, 4, 4)
    for a in range(4):
        ang = a * math.pi / 2
        add_line(img, (x + (r + 8) * math.cos(ang), y + (r + 8) * math.sin(ang)),
                 (x + (r + 26) * math.cos(ang), y + (r + 26) * math.sin(ang)), color, strength * 0.9, 4, 2)
    add_flare(img, x, y, 18, (255, 245, 220), 0.72, 2.2)


def card_xig_space_laser():
    # 1) 深空背景（程序合成）
    img = np.zeros((H, W, 3), np.float32)
    img[:] = np.array([0.010, 0.014, 0.036], dtype=np.float32)
    add_glow_ellipse(img, 1060, 360, 640, 380, (24, 58, 138), 0.30)
    add_glow_ellipse(img, 300, 660, 540, 300, (18, 42, 104), 0.26)
    add_stars(img, 170, 4001, color=(0.80, 0.88, 1.0), bright=0.95)
    add_stars(img, 70, 4002, color=(0.65, 0.80, 1.0), bright=0.55)

    # 2) 官方 GUARD 对空间激光卫星剧照：缩至宽 1250，max 合入（其背景为近黑星空，无矩形接缝）
    sat = Image.open(REF_DIR / "GUARD_7.png").convert("RGB")
    sw = 1250
    sh = int(round(sw * sat.height / sat.width))
    sat = sat.resize((sw, sh), Image.LANCZOS)
    sa = np.asarray(sat).astype(np.float32) / 255.0
    sa = np.clip((sa - 0.030) * 1.06, 0, 1) * np.array([0.94, 0.98, 1.08], dtype=np.float32)
    x0, y0 = 0, 10
    layer = np.zeros_like(img)
    layer[y0:y0 + sh, x0:x0 + sw] = sa
    img = np.maximum(img, layer)
    # faint cool glow so the hardware pops from the starfield
    add_glow_ellipse(img, 760, 420, 560, 320, (50, 110, 220), 0.06)

    # 3) 发射点：中央抛物面反射器（original 945,460 → master）
    s = sw / 1522.0
    em = (x0 + 948 * s, y0 + 462 * s)

    # 4) solar-energy feed lines: 两侧太阳能板 → 中央反射器（细微能量流）
    for (px, py) in [(250, 300), (330, 420), (560, 470), (1040, 470), (960, 560)]:
        add_beam(img, (x0 + px * s, y0 + py * s), em, 4, 10, core=(190, 235, 255), glow=(70, 170, 255), strength=0.26, outer=14, mid=5, inner=1.2)

    # 5) main high-output laser from the central reflector to the right edge
    tgt = (1524, 232)
    add_beam(img, em, tgt, 38, 132, core=(248, 253, 255), glow=(70, 185, 255), strength=0.95, outer=50, mid=15, inner=2.8)
    add_beam(img, em, tgt, 13, 46, core=(255, 255, 255), glow=(180, 240, 255), strength=0.92, outer=22, mid=8, inner=1.5)
    add_cone(img, em, tgt, 28, 220, color=(120, 210, 255), strength=0.10, blur=56)
    add_flare(img, em[0], em[1], 112, (170, 240, 255), 0.62, 2.0)
    add_cross(img, em[0], em[1], 86, 4, (230, 250, 255), 0.34)
    # charge rings around the dish
    add_ring(img, 742, 396, 144, 100, (130, 220, 255), 0.34, 6, 5, rotate=-20)
    add_ring(img, 742, 396, 198, 144, (80, 180, 255), 0.20, 4, 7, rotate=-20)
    # rings along the beam
    for (cx, cy, rx, ry, st) in [(945, 334, 44, 86, 0.36), (1118, 290, 54, 104, 0.32), (1290, 252, 64, 122, 0.28)]:
        add_ring(img, cx, cy, rx, ry, (150, 230, 255), st, 5, 4, rotate=-12)
    # target-lock reticle (ignore-dodge / lock-on) in amber, near the beam's far end
    add_reticle(img, 1392, 338, 44, (255, 212, 140), 0.66)
    add_flare(img, 1468, 240, 150, (170, 240, 255), 0.55)
    # glints on solar panel edges / hardware (source is official still; these are just flare overlays)
    for (x, y, r, st) in [(232, 222, 22, 0.50), (604, 300, 16, 0.40), (1042, 468, 20, 0.46), (690, 664, 16, 0.38), (362, 606, 14, 0.34)]:
        add_flare(img, x, y, r * 4.0, (190, 240, 255), st, 2.0)
    add_sparks(img, em, 42, 200, (190, 240, 255), 4011, 0.70, 50)
    add_sparks(img, (1360, 262), 34, 170, (190, 240, 255), 4012, 0.64, 44)
    add_sparks(img, (1468, 240), 26, 180, (220, 245, 255), 4013, 0.60, 40)
    add_dots(img, 40, 40, 1460, 40, 760, (170, 230, 255), 4014, 4.5, 0.55)
    return finish(img, "xig_space_laser")


if __name__ == "__main__":
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    CARDS_DIR.mkdir(parents=True, exist_ok=True)
    card_xig_space_laser()
