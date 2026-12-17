"""C 组第二波（MAT + TAC + ZAT）卡图程序合成纯背景（无任何机体/人物/文字）。

输出 assets/raw/cardart-mat-tac-zat/bg_<name>.png（1500×800）。
"""
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(r"D:\ultraroglike")
OUT = ROOT / "assets/raw/cardart-mat-tac-zat"
OUT.mkdir(parents=True, exist_ok=True)
W, H = 1500, 800
YY, XX = np.mgrid[0:H, 0:W].astype(np.float32)


def noise(rng, cells_x, cells_y, octaves=4, persistence=0.55):
    out = np.zeros((H, W), np.float32)
    amp, total = 1.0, 0.0
    for o in range(octaves):
        gw = max(2, int(cells_x * (2 ** o)))
        gh = max(2, int(cells_y * (2 ** o)))
        g = rng.random((gh + 1, gw + 1)).astype(np.float32)
        gim = Image.fromarray((g * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)
        out += np.asarray(gim).astype(np.float32) / 255.0 * amp
        total += amp
        amp *= persistence
    return out / total


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def save(arr, name, vig_strength=0.5):
    arr = np.clip(arr, 0, 1)
    r2 = ((XX - W / 2) / (W * 0.66)) ** 2 + ((YY - H / 2) / (H * 0.70)) ** 2
    vig = 1 - vig_strength * np.clip(r2 - 0.35, 0, 1)
    arr = arr * vig[..., None]
    rng = np.random.default_rng(7)
    arr = arr + (rng.random((H, W, 1)).astype(np.float32) - 0.5) * 0.012
    im = Image.fromarray((np.clip(arr, 0, 1) * 255 + 0.5).astype(np.uint8), "RGB")
    im.save(OUT / f"bg_{name}.png")
    print("bg", name)


def add_stars(arr, seed, n, ymax, bright=0.9):
    rng = np.random.default_rng(seed)
    for _ in range(n):
        x = rng.integers(2, W - 2)
        y = int(rng.random() ** 1.4 * ymax)
        v = rng.uniform(0.25, 1.0) ** 2 * bright
        c = np.array([0.78, 0.86, 1.0]) * v
        arr[y, x] += c
        if rng.random() < 0.3:
            arr[y, min(W - 1, x + 1)] += c * 0.4


def bg_space():
    rng = np.random.default_rng(202612181)
    arr = np.zeros((H, W, 3), np.float32) + np.array([0.012, 0.018, 0.045], np.float32)
    for i, (cx, cy, rx, ry, col, strg) in enumerate([
        (280, 280, 640, 360, (0.05, 0.26, 0.32), 0.55),
        (1080, 560, 620, 330, (0.13, 0.10, 0.34), 0.55),
        (760, 380, 520, 300, (0.04, 0.12, 0.30), 0.45),
        (1250, 150, 380, 240, (0.05, 0.20, 0.28), 0.35),
    ]):
        g = np.exp(-(((XX - cx) / rx) ** 2) - ((YY - cy) / ry) ** 2)
        n = noise(rng, 4 + i, 3, 4)
        w = smoothstep(0.35, 0.8, n)
        arr += (g * w * strg)[..., None] * np.array(col, np.float32)
    add_stars(arr, 1811, 300, H, 0.95)
    for (sx, sy, v) in [(180, 110, 0.9), (640, 96, 0.7), (1320, 200, 0.8), (980, 330, 0.6), (420, 620, 0.7), (1180, 690, 0.5)]:
        r2 = ((XX - sx) ** 2 + (YY - sy) ** 2) / 300.0
        arr += np.exp(-r2)[..., None] * np.array([0.7, 0.85, 1.0], np.float32) * v * 0.55
    save(arr, "space")


def bg_high_sky():
    rng = np.random.default_rng(202612182)
    t = YY / H
    top = np.array([0.020, 0.035, 0.085], np.float32)
    mid = np.array([0.035, 0.070, 0.160], np.float32)
    bot = np.array([0.060, 0.115, 0.235], np.float32)
    arr = top + (mid - top) * smoothstep(0, 0.6, t)[..., None] + (bot - mid) * smoothstep(0.55, 1.0, t)[..., None]
    n1 = noise(rng, 3, 2, 4)
    n2 = noise(rng, 6, 3, 4)
    band = np.exp(-((t - 0.68) / 0.23) ** 2)
    cl = smoothstep(0.48, 0.78, n1 * 0.65 + n2 * 0.35) * band
    arr += cl[..., None] * np.array([0.10, 0.16, 0.28], np.float32) * 0.65
    dk = smoothstep(0.52, 0.35, n2) * band
    arr *= (1 - 0.30 * dk)[..., None]
    glow = np.exp(-(((XX - 760) / 720) ** 2) - (((YY - 800) / 230) ** 2))
    arr += glow[..., None] * np.array([0.10, 0.28, 0.42], np.float32) * 0.55
    add_stars(arr, 1821, 120, 330, 0.85)
    save(arr, "high_sky")


def bg_dusk_sky():
    rng = np.random.default_rng(202612183)
    t = YY / H
    top = np.array([0.020, 0.022, 0.075], np.float32)
    mid = np.array([0.075, 0.050, 0.140], np.float32)
    bot = np.array([0.230, 0.100, 0.130], np.float32)
    arr = top + (mid - top) * smoothstep(0.0, 0.55, t)[..., None] + (bot - mid) * smoothstep(0.55, 1.0, t)[..., None]
    n1 = noise(rng, 4, 2, 4)
    n2 = noise(rng, 8, 3, 3)
    band = np.exp(-((t - 0.72) / 0.28) ** 2)
    cl = smoothstep(0.44, 0.80, n1 * 0.6 + n2 * 0.4) * band
    arr += cl[..., None] * np.array([0.22, 0.12, 0.19], np.float32) * 0.55
    dk = smoothstep(0.52, 0.32, n1) * band
    arr *= (1 - 0.28 * dk)[..., None]
    # warm sunset glow on the horizon (right) + cool blue upper left
    arr += (np.exp(-(((XX - 980) / 520) ** 2) - (((YY - 800) / 190) ** 2)))[..., None] * np.array([0.72, 0.34, 0.16], np.float32) * 0.40
    arr += (np.exp(-(((XX - 260) / 520) ** 2) - (((YY - 180) / 300) ** 2)))[..., None] * np.array([0.09, 0.14, 0.30], np.float32) * 0.40
    add_stars(arr, 1831, 80, 320, 0.70)
    save(arr, "dusk_sky")


def bg_night_clouds():
    rng = np.random.default_rng(202612184)
    t = YY / H
    top = np.array([0.016, 0.026, 0.070], np.float32)
    mid = np.array([0.045, 0.062, 0.140], np.float32)
    bot = np.array([0.070, 0.075, 0.150], np.float32)
    arr = top + (mid - top) * smoothstep(0.0, 0.6, t)[..., None] + (bot - mid) * smoothstep(0.6, 1.0, t)[..., None]
    n1 = noise(rng, 3, 2, 5)
    n2 = noise(rng, 6, 3, 4)
    n3 = noise(rng, 11, 5, 3)
    cl = smoothstep(0.44, 0.78, n1 * 0.55 + n2 * 0.30 + n3 * 0.15)
    band = 0.35 + 0.65 * np.exp(-((t - 0.55) / 0.32) ** 2)
    arr += (cl * band)[..., None] * np.array([0.085, 0.105, 0.185], np.float32) * 0.60
    dk = smoothstep(0.52, 0.34, n1) * band
    arr *= (1 - 0.36 * dk)[..., None]
    arr += (np.exp(-(((XX - 1120) / 380) ** 2) - (((YY - 170) / 260) ** 2)))[..., None] * np.array([0.16, 0.24, 0.42], np.float32) * 0.30
    arr += (np.exp(-(((XX - 240) / 520) ** 2) - (((YY - 800) / 200) ** 2)))[..., None] * np.array([0.42, 0.24, 0.10], np.float32) * 0.40
    add_stars(arr, 1841, 90, 300, 0.8)
    haze = np.exp(-(((YY - 760) / 70) ** 2)) * (0.4 + 0.6 * noise(rng, 5, 2, 3))
    arr += haze[..., None] * np.array([0.22, 0.16, 0.16], np.float32) * 0.32
    save(arr, "night_clouds")


def bg_sea_dusk():
    rng = np.random.default_rng(202612185)
    t = YY / H
    horizon = 430
    top = np.array([0.014, 0.026, 0.068], np.float32)
    mid = np.array([0.040, 0.070, 0.140], np.float32)
    hor = np.array([0.10, 0.15, 0.23], np.float32)
    arr = top + (mid - top) * smoothstep(0.0, 0.45, t)[..., None] + (hor - mid) * smoothstep(0.45, 0.54, t)[..., None]
    # horizon glow (cool teal left, warm right)
    arr += (np.exp(-(((XX - 1100) / 480) ** 2) - (((YY - horizon) / 60) ** 2)))[..., None] * np.array([0.65, 0.36, 0.16], np.float32) * 0.34
    arr += (np.exp(-(((XX - 300) / 520) ** 2) - (((YY - horizon) / 70) ** 2)))[..., None] * np.array([0.10, 0.28, 0.36], np.float32) * 0.40
    # clouds above
    n1 = noise(rng, 4, 2, 4)
    cl = smoothstep(0.47, 0.82, n1) * np.exp(-((t - 0.26) / 0.22) ** 2)
    arr += cl[..., None] * np.array([0.07, 0.09, 0.16], np.float32) * 0.6
    # sea below
    sea = smoothstep(horizon / H - 0.012, horizon / H + 0.01, t)
    sea_col = np.array([0.018, 0.034, 0.062], np.float32)
    arr = arr * (1 - sea[..., None]) + sea_col * sea[..., None]
    # wave streaks (horizontal bands of lighter teal/steel)
    nw = noise(rng, 9, 14, 4)
    band = np.exp(-((t - 0.70) / 0.28) ** 2)
    waves = smoothstep(0.52, 0.80, nw) * band
    arr += waves[..., None] * np.array([0.06, 0.13, 0.19], np.float32) * 0.75
    # warm glints
    gl = smoothstep(0.62, 0.9, noise(rng, 18, 20, 3)) * np.exp(-((t - 0.66) / 0.16) ** 2) * np.exp(-(((XX - 1050) / 420) ** 2))
    arr += gl[..., None] * np.array([0.42, 0.26, 0.14], np.float32) * 0.5
    # horizon haze
    haze = np.exp(-(((YY - horizon) / 26) ** 2))
    arr += haze[..., None] * np.array([0.16, 0.20, 0.27], np.float32) * 0.32
    save(arr, "sea_dusk")


def bg_night_fire():
    rng = np.random.default_rng(202612186)
    t = YY / H
    top = np.array([0.018, 0.024, 0.060], np.float32)
    mid = np.array([0.040, 0.045, 0.095], np.float32)
    arr = top + (mid - top) * smoothstep(0.0, 0.6, t)[..., None]
    # ground from ~0.66
    ground = smoothstep(0.63, 0.70, t)
    arr = arr * (1 - ground[..., None]) + np.array([0.020, 0.018, 0.030], np.float32) * ground[..., None]
    # fire glow on the lower horizon: orange + deep red
    arr += (np.exp(-(((XX - 800) / 700) ** 2) - (((YY - 640) / 150) ** 2)))[..., None] * np.array([0.80, 0.30, 0.07], np.float32) * 0.55
    arr += (np.exp(-(((XX - 1180) / 380) ** 2) - (((YY - 700) / 100) ** 2)))[..., None] * np.array([0.90, 0.40, 0.10], np.float32) * 0.40
    arr += (np.exp(-(((XX - 260) / 400) ** 2) - (((YY - 690) / 110) ** 2)))[..., None] * np.array([0.65, 0.24, 0.07], np.float32) * 0.35
    # smoke clouds lit by fire
    n1 = noise(rng, 4, 2, 4)
    n2 = noise(rng, 8, 3, 3)
    smoke = smoothstep(0.42, 0.82, n1 * 0.6 + n2 * 0.4)
    band = np.exp(-((t - 0.58) / 0.24) ** 2)
    arr += (smoke * band)[..., None] * np.array([0.16, 0.085, 0.06], np.float32) * 0.65
    # low ruins / trees silhouettes
    sil = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(sil)
    rng2 = np.random.default_rng(1861)
    x = -20
    while x < W + 20:
        w = int(rng2.integers(10, 40))
        hgt = int(rng2.integers(14, 72))
        base = 668 + int(rng2.integers(-6, 10))
        d.rectangle((x, base - hgt, x + w, base + 10), fill=255)
        if rng2.random() < 0.4:
            d.polygon([(x, base - hgt), (x + w // 2, base - hgt - int(rng2.integers(8, 34))), (x + w, base - hgt)], fill=255)
        x += w + int(rng2.integers(4, 30))
    sm = np.asarray(sil.filter(ImageFilter.GaussianBlur(1.5))).astype(np.float32) / 255.0
    arr = arr * (1 - 0.88 * sm[..., None]) + np.array([0.014, 0.012, 0.020], np.float32) * 0.88 * sm[..., None]
    # embers
    for _ in range(100):
        x = int(rng2.integers(60, W - 60))
        y = int(rng2.integers(470, 690))
        r2 = ((XX - x) ** 2 + (YY - y) ** 2) / (rng2.uniform(2, 6) ** 2)
        arr += np.exp(-r2)[..., None] * np.array([1.0, 0.5, 0.16], np.float32) * rng2.uniform(0.25, 0.7)
    # bottom heat haze
    haze = np.exp(-((YY - 780) / 130) ** 2) * (0.3 + 0.7 * noise(rng, 5, 2, 3))
    arr += haze[..., None] * np.array([0.34, 0.14, 0.06], np.float32) * 0.42
    save(arr, "night_fire")


def bg_night_battle():
    rng = np.random.default_rng(202612187)
    t = YY / H
    top = np.array([0.018, 0.028, 0.068], np.float32)
    mid = np.array([0.040, 0.058, 0.120], np.float32)
    arr = top + (mid - top) * smoothstep(0.0, 0.55, t)[..., None]
    ground = smoothstep(0.55, 0.64, t)
    arr = arr * (1 - ground[..., None]) + np.array([0.016, 0.024, 0.042], np.float32) * ground[..., None]
    hz = np.exp(-(((YY - 470) / 95) ** 2)) * np.exp(-(((XX - 820) / 640) ** 2))
    arr += hz[..., None] * np.array([0.60, 0.26, 0.08], np.float32) * 0.52
    n1 = noise(rng, 5, 3, 4)
    smoke = smoothstep(0.45, 0.85, n1) * np.exp(-((t - 0.48) / 0.16) ** 2)
    arr += smoke[..., None] * np.array([0.10, 0.12, 0.19], np.float32) * 0.55
    # ruined skyline / towers
    sil = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(sil)
    rng2 = np.random.default_rng(1871)
    x = -30
    while x < W + 40:
        w = int(rng2.integers(24, 105))
        hgt = int(rng2.integers(18, 100))
        base = 472 + int(rng2.integers(-6, 14))
        if rng2.random() < 0.35:
            w = int(rng2.integers(8, 24))
            hgt = int(rng2.integers(80, 180))
            d.rectangle((x, base - hgt, x + w, base), fill=255)
            bx = x + w // 2
            d.line((bx, base - hgt, bx + int(rng2.integers(-36, 36)), base - hgt - int(rng2.integers(14, 42))), fill=255, width=4)
        elif rng2.random() < 0.55:
            d.rectangle((x, base - hgt // 2, x + w, base), fill=255)
            if rng2.random() < 0.5:
                d.rectangle((x + w // 3, base - hgt, x + 2 * w // 3, base - hgt // 2), fill=255)
        else:
            d.rectangle((x, base - int(hgt * 0.5), x + w, base), fill=255)
        x += w + int(rng2.integers(8, 44))
    sm = np.asarray(sil.filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255.0
    arr = arr * (1 - 0.88 * sm[..., None]) + np.array([0.012, 0.018, 0.034], np.float32) * 0.88 * sm[..., None]
    for _ in range(80):
        x = int(rng2.integers(40, W - 40))
        y = int(rng2.integers(430, 520))
        r2 = ((XX - x) ** 2 + (YY - y) ** 2) / (rng2.uniform(2, 6) ** 2)
        arr += np.exp(-r2)[..., None] * np.array([1.0, 0.5, 0.2], np.float32) * rng2.uniform(0.25, 0.6)
    haze = np.exp(-((YY - 760) / 160) ** 2) * (0.35 + 0.65 * noise(rng, 4, 2, 3))
    arr += haze[..., None] * np.array([0.04, 0.11, 0.20], np.float32) * 0.45
    save(arr, "night_battle")


if __name__ == "__main__":
    bg_space()
    bg_high_sky()
    bg_dusk_sky()
    bg_night_clouds()
    bg_sea_dusk()
    bg_night_fire()
    bg_night_battle()
