"""在 MAT Arrow 2 的 Z-Image/i2i 底图上合成清晰可读的激光双束、火箭齐射与爆炸。
输出 1536x832 master 与 375x200 40 色预览。
用法：python .tmp/laser-rocket/effects.py <base.png> <out.png>
"""
import math
import random
from pathlib import Path
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

W, H = 1536, 832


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
    return m


def add_blur(arr, mask, color, strength, radius):
    m = np.asarray(mask.filter(ImageFilter.GaussianBlur(radius)), dtype=np.float32) / 255.0
    arr += m[..., None] * (np.array(color, dtype=np.float32) / 255.0) * strength


def add_glow(arr, cx, cy, rx, ry, color, strength, power=2.0):
    YY, XX = np.mgrid[0:H, 0:W]
    r2 = ((XX - cx) / rx) ** 2 + ((YY - cy) / ry) ** 2
    arr += (np.exp(-r2 * power) * strength)[..., None] * (np.array(color, dtype=np.float32) / 255.0)


def beam(arr, p0, p1, w0, w1, strength=1.0, core=(238, 250, 255), glow=(95, 190, 255)):
    m = quad_mask(p0, p1, w0, w1)
    add_blur(arr, m, (30, 95, 230), 0.35 * strength, 34)
    add_blur(arr, m, glow, 0.55 * strength, 11)
    add_blur(arr, m, core, 1.05 * strength, 2.0)
    # thin hot center
    m2 = quad_mask(p0, p1, max(1.5, w0 * 0.25), max(2.0, w1 * 0.25))
    add_blur(arr, m2, (255, 255, 255), 0.95 * strength, 0.8)


def bezier(p0, c, p1, n=28):
    pts = []
    for i in range(n + 1):
        t = i / n
        u = 1 - t
        pts.append((u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0],
                    u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]))
    return pts


def rocket(arr, overlay, launch, pos, ctrl, seed, strength=1.0):
    pts = bezier(launch, ctrl, pos, 30)
    trail = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(trail)
    d.line([(float(x), float(y)) for x, y in pts], fill=255, width=18, joint="curve")
    # fade smoke / flame intensity toward the rocket? additive glow strongest near rocket
    add_blur(arr, trail, (255, 115, 35), 0.30 * strength, 20)
    mid = Image.new("L", (W, H), 0)
    d2 = ImageDraw.Draw(mid)
    d2.line([(float(x), float(y)) for x, y in pts[-22:]], fill=255, width=8, joint="curve")
    add_blur(arr, mid, (255, 160, 60), 0.75 * strength, 5)
    core = Image.new("L", (W, H), 0)
    d3 = ImageDraw.Draw(core)
    d3.line([(float(x), float(y)) for x, y in pts[-14:]], fill=255, width=3, joint="curve")
    add_blur(arr, core, (255, 245, 215), 0.95 * strength, 1.1)

    # rocket body oriented along last segment
    x0, y0 = pts[-3]
    x1, y1 = pts[-1]
    ang = math.atan2(y1 - y0, x1 - x0)
    ux, uy = math.cos(ang), math.sin(ang)
    px, py = -uy, ux
    L = 36
    half = 6.5
    tail = (x1 - ux * L * 0.55, y1 - uy * L * 0.55)
    nose = (x1 + ux * L * 0.55, y1 + uy * L * 0.55)
    od = ImageDraw.Draw(overlay)

    def pt(t, w):
        return (tail[0] + ux * L * t + px * w, tail[1] + uy * L * t + py * w)

    # body
    od.polygon([pt(0.05, -half), pt(0.72, -half), pt(0.85, -half * 0.65), pt(0.85, half * 0.65), pt(0.72, half), pt(0.05, half)], fill=(236, 232, 220, 255))
    # nose cone
    od.polygon([pt(0.78, -half * 0.72), pt(1.0, 0), pt(0.78, half * 0.72)], fill=(225, 62, 40, 255))
    # red band
    od.polygon([pt(0.42, -half), pt(0.58, -half), pt(0.58, half), pt(0.42, half)], fill=(205, 55, 40, 255))
    # fins
    od.polygon([pt(0.08, -half), pt(0.22, -half * 2.1), pt(0.30, -half), ], fill=(70, 78, 92, 255))
    od.polygon([pt(0.08, half), pt(0.22, half * 2.1), pt(0.30, half)], fill=(70, 78, 92, 255))
    # flame at tail
    add_glow(arr, tail[0], tail[1], 26, 26, (255, 170, 80), 0.75 * strength)
    add_glow(arr, tail[0], tail[1], 10, 10, (255, 245, 220), 0.9 * strength)


def explosion(arr, c, r, seed=1, strength=1.0):
    rng = random.Random(seed)
    cx, cy = c
    add_glow(arr, cx, cy, r * 2.0, r * 1.6, (255, 95, 30), 0.35 * strength, 1.6)
    add_glow(arr, cx, cy, r * 1.05, r * 0.95, (255, 155, 55), 0.75 * strength, 1.8)
    add_glow(arr, cx, cy, r * 0.55, r * 0.55, (255, 228, 150), 0.85 * strength, 2.0)
    add_glow(arr, cx, cy, r * 0.25, r * 0.25, (255, 255, 245), 1.0 * strength, 2.0)
    # jagged starburst
    pts = []
    n = 22
    for i in range(n * 2):
        ang = i * math.pi / n + rng.uniform(-0.08, 0.08)
        rad = r * (rng.uniform(0.78, 1.25) if i % 2 == 0 else rng.uniform(0.22, 0.42))
        pts.append((cx + math.cos(ang) * rad, cy + math.sin(ang) * rad * 0.82))
    m = Image.new("L", (W, H), 0)
    ImageDraw.Draw(m).polygon([(float(x), float(y)) for x, y in pts], fill=255)
    add_blur(arr, m, (255, 150, 55), 0.55 * strength, 8)
    add_blur(arr, m, (255, 225, 150), 0.35 * strength, 2)
    # sparks
    sm = Image.new("L", (W, H), 0)
    sd = ImageDraw.Draw(sm)
    for _ in range(42):
        ang = rng.uniform(0, 2 * math.pi)
        r0 = rng.uniform(r * 0.2, r * 0.7)
        r1 = rng.uniform(r * 0.9, r * 1.9)
        sd.line((cx + math.cos(ang) * r0, cy + math.sin(ang) * r0 * 0.8,
                 cx + math.cos(ang) * r1, cy + math.sin(ang) * r1 * 0.8), fill=255, width=rng.choice([1, 1, 2]))
    add_blur(arr, sm, (255, 190, 95), 0.8 * strength, 2.0)
    add_blur(arr, sm, (255, 245, 210), 0.45 * strength, 0.7)
    # smoke puffs, drawn before glows normally, but additive dark blue-grey here is tiny; keep light smoke
    for _ in range(8):
        ang = rng.uniform(math.pi * 0.9, math.pi * 1.9)
        rr = rng.uniform(r * 0.5, r * 1.4)
        add_glow(arr, cx + math.cos(ang) * rr, cy + math.sin(ang) * rr * 0.8, r * rng.uniform(0.25, 0.5), r * rng.uniform(0.2, 0.4), (80, 92, 115), 0.10 * strength)


def main():
    base_path = sys.argv[1] if len(sys.argv) > 1 else "assets/raw/laser_rocket_i2i_a.png"
    out_path = sys.argv[2] if len(sys.argv) > 2 else ".tmp/laser-rocket/effects_on_i2i.png"
    img = Image.open(base_path).convert("RGB")
    if img.size != (W, H):
        img = img.resize((W, H), Image.LANCZOS)
    arr = np.asarray(img).astype(np.float32) / 255.0
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))

    # warm glow at horizon around target area (also on water/clouds)
    add_glow(arr, 200, 735, 310, 105, (255, 105, 35), 0.22, 1.8)
    # two cyan laser lances from underwing emitters converging on the lower-left target
    em1 = (806, 462)
    em2 = (1008, 545)
    tgt = (150, 708)
    beam(arr, em1, tgt, 9, 28, 1.0)
    beam(arr, em2, (160, 750), 8, 24, 0.85)
    # emitter flares
    add_glow(arr, em1[0], em1[1], 34, 34, (150, 225, 255), 0.8)
    add_glow(arr, em1[0], em1[1], 12, 12, (255, 255, 255), 1.0)
    add_glow(arr, em2[0], em2[1], 30, 30, (150, 225, 255), 0.7)
    add_glow(arr, em2[0], em2[1], 10, 10, (255, 255, 255), 0.9)

    # rockets: launch flashes under the wing, arcs toward the target area
    targets = [((800, 495), (430, 690), (620, 560), 11), ((880, 522), (525, 735), (700, 600), 12), ((950, 552), (630, 790), (780, 640), 13)]
    for launch, pos, ctrl, seed in targets:
        add_glow(arr, launch[0], launch[1], 30, 30, (255, 160, 70), 0.55)
    for launch, pos, ctrl, seed in targets:
        rocket(arr, overlay, launch, pos, ctrl, seed)

    # explosion: primary hit + rocket impacts
    explosion(arr, (152, 712), 82, seed=21, strength=0.95)
    explosion(arr, (505, 742), 54, seed=22, strength=0.82)
    explosion(arr, (650, 790), 36, seed=23, strength=0.7)

    # composite rocket bodies over additive glows
    out = Image.fromarray(np.clip(arr * 255, 0, 255).astype(np.uint8)).convert("RGBA")
    out.alpha_composite(overlay)
    out = out.convert("RGB")

    # lens flare crosses at laser origin and main explosion
    flare = np.asarray(out).astype(np.float32) / 255.0
    for (cx, cy, ln, col, st) in [(em1[0], em1[1], 95, (190, 240, 255), 0.55), (152, 712, 115, (255, 225, 160), 0.5)]:
        m = Image.new("L", (W, H), 0)
        d = ImageDraw.Draw(m)
        d.line((cx - ln, cy, cx + ln, cy), fill=255, width=3)
        d.line((cx, cy - ln * 0.55, cx, cy + ln * 0.55), fill=255, width=3)
        add_blur(flare, m, col, st, 3)
        m2 = Image.new("L", (W, H), 0)
        ImageDraw.Draw(m2).ellipse((cx - 24, cy - 24, cx + 24, cy + 24), fill=150)
        add_blur(flare, m2, (120, 190, 255), 0.18, 16)
    # gentle vignette + final contrast
    YY, XX = np.mgrid[0:H, 0:W]
    v = 1 - 0.20 * (((XX - W / 2) / (W / 2)) ** 2 + ((YY - H / 2) / (H / 2)) ** 2)
    flare = np.clip(flare * v[..., None], 0, 1)
    final = Image.fromarray((flare * 255).astype(np.uint8))
    final = ImageEnhance.Contrast(final).enhance(1.06)
    final = ImageEnhance.Color(final).enhance(1.05)
    final.save(out_path, "PNG")
    # 375x200 preview (exact 40-color pipeline)
    small = final.resize((375, 200), Image.BOX)
    small = ImageEnhance.Color(small).enhance(1.08)
    small = ImageEnhance.Contrast(small).enhance(1.06)
    q = small.quantize(colors=40, method=Image.MEDIANCUT).convert("RGB")
    q.save(out_path.replace(".png", "_375.png"), "PNG")
    print("saved", out_path, "and 375 preview; colors", len(q.getcolors(100000)))


if __name__ == "__main__":
    main()
