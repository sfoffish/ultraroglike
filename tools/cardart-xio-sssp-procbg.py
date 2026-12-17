"""C 组卡图备用纯背景：程序合成的深蓝/暗色科幻氛围底图（无任何机体/人物/文字）。

仅在 Z-Image 背景生成排队过慢时作为 fallback 使用；输出 assets/raw/cardart-xio-sssp/bgp_<name>.png。
"""
import math
import os
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(r"D:\ultraroglike")
RAW_DIR = ROOT / "assets/raw/cardart-xio-sssp"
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


def save(arr, name):
    arr = np.clip(arr, 0, 1)
    # soft vignette
    r2 = ((XX - W / 2) / (W * 0.66)) ** 2 + ((YY - H / 2) / (H * 0.70)) ** 2
    vig = 1 - 0.50 * np.clip(r2 - 0.35, 0, 1)
    arr = arr * vig[..., None]
    # fine grain
    rng = np.random.default_rng(7)
    arr = arr + (rng.random((H, W, 1)).astype(np.float32) - 0.5) * 0.012
    im = Image.fromarray((np.clip(arr, 0, 1) * 255 + 0.5).astype(np.uint8), "RGB")
    im.save(RAW_DIR / f"bgp_{name}.png")
    print("procedural bg", name)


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
        if v > 0.6:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if 0 <= x + dx < W and 0 <= y + dy < H:
                    arr[y + dy, x + dx] += c * 0.25


def bg_high_sky():
    rng = np.random.default_rng(202612172)
    t = YY / H
    top = np.array([0.020, 0.035, 0.085], np.float32)
    mid = np.array([0.035, 0.070, 0.160], np.float32)
    bot = np.array([0.060, 0.115, 0.235], np.float32)
    arr = top + (mid - top) * smoothstep(0, 0.6, t)[..., None] + (bot - mid) * smoothstep(0.55, 1.0, t)[..., None]
    # layered cloud bands in the lower-middle
    n1 = noise(rng, 3, 2, 4)
    n2 = noise(rng, 6, 3, 4)
    band = np.exp(-((t - 0.68) / 0.23) ** 2)
    cl = smoothstep(0.48, 0.78, n1 * 0.65 + n2 * 0.35) * band
    arr += cl[..., None] * np.array([0.10, 0.16, 0.28], np.float32) * 0.65
    # darker gaps
    dk = smoothstep(0.52, 0.35, n2) * band
    arr *= (1 - 0.30 * dk)[..., None]
    # cyan horizon glow low centre
    glow = np.exp(-(((XX - 760) / 720) ** 2) - (((YY - 800) / 230) ** 2))
    arr += glow[..., None] * np.array([0.10, 0.28, 0.42], np.float32) * 0.55
    add_stars(arr, 1721, 120, 330, 0.85)
    save(arr, "high_sky")


def bg_space():
    rng = np.random.default_rng(202612173)
    arr = np.zeros((H, W, 3), np.float32) + np.array([0.012, 0.018, 0.045], np.float32)
    # nebula wisps
    for i, (cx, cy, rx, ry, col, strg) in enumerate([
        (300, 300, 620, 360, (0.05, 0.26, 0.32), 0.55),
        (1080, 560, 600, 330, (0.13, 0.10, 0.34), 0.55),
        (760, 380, 520, 300, (0.04, 0.12, 0.30), 0.45),
        (1250, 150, 380, 240, (0.05, 0.20, 0.28), 0.35),
    ]):
        g = np.exp(-(((XX - cx) / rx) ** 2) - ((YY - cy) / ry) ** 2)
        n = noise(rng, 4 + i, 3, 4)
        w = smoothstep(0.35, 0.8, n)
        arr += (g * w * strg)[..., None] * np.array(col, np.float32)
    add_stars(arr, 1731, 300, H, 0.95)
    # a few bright stars with soft glow
    for (sx, sy, v) in [(180, 110, 0.9), (640, 96, 0.7), (1320, 200, 0.8), (980, 330, 0.6), (420, 620, 0.7), (1180, 690, 0.5)]:
        r2 = ((XX - sx) ** 2 + (YY - sy) ** 2) / 300.0
        arr += np.exp(-r2)[..., None] * np.array([0.7, 0.85, 1.0], np.float32) * v * 0.55
    save(arr, "space")


def bg_battlefield():
    rng = np.random.default_rng(202612174)
    t = YY / H
    top = np.array([0.020, 0.030, 0.070], np.float32)
    mid = np.array([0.045, 0.070, 0.140], np.float32)
    arr = top + (mid - top) * smoothstep(0.0, 0.55, t)[..., None]
    # ground from ~0.56
    ground = smoothstep(0.54, 0.62, t)
    arr = arr * (1 - ground[..., None]) + np.array([0.018, 0.026, 0.048], np.float32) * ground[..., None]
    # warm ember glow on the horizon
    hz = np.exp(-(((YY - 470) / 90) ** 2)) * np.exp(-(((XX - 820) / 620) ** 2))
    arr += hz[..., None] * np.array([0.55, 0.24, 0.08], np.float32) * 0.55
    # smoke above horizon
    n1 = noise(rng, 5, 3, 4)
    smoke = smoothstep(0.45, 0.85, n1) * np.exp(-((t - 0.48) / 0.16) ** 2)
    arr += smoke[..., None] * np.array([0.10, 0.12, 0.19], np.float32) * 0.55
    # silhouettes of ruins along horizon
    sil = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(sil)
    rng2 = np.random.default_rng(1741)
    for x in range(-20, W + 20, 1):
        pass
    shapes = []
    x = -30
    while x < W + 40:
        w = int(rng2.integers(26, 110))
        hgt = int(rng2.integers(18, 110))
        base = 468 + int(rng2.integers(-6, 16))
        if rng2.random() < 0.35:
            # broken tall tower / crane
            w = int(rng2.integers(8, 26))
            hgt = int(rng2.integers(80, 190))
            shapes.append((x, base - hgt, x + w, base))
            # a leaning beam
            bx = x + w // 2
            d.line((bx, base - hgt, bx + int(rng2.integers(-36, 36)), base - hgt - int(rng2.integers(14, 42))), fill=255, width=4)
        elif rng2.random() < 0.55:
            shapes.append((x, base - hgt // 2, x + w, base))
            if rng2.random() < 0.5:
                shapes.append((x + w // 3, base - hgt, x + 2 * w // 3, base - hgt // 2))
        else:
            shapes.append((x, base - int(hgt * 0.5), x + w, base))
        x += w + int(rng2.integers(8, 46))
    for r in shapes:
        d.rectangle(r, fill=255)
    sil = sil.filter(ImageFilter.GaussianBlur(1.2))
    sm = np.asarray(sil).astype(np.float32) / 255.0
    # keep silhouettes only near/below horizon, fade upward naturally (already shapes)
    arr = arr * (1 - 0.88 * sm[..., None]) + np.array([0.012, 0.018, 0.034], np.float32) * 0.88 * sm[..., None]
    # ember specks and distant fires
    for _ in range(70):
        x = int(rng2.integers(40, W - 40))
        y = int(rng2.integers(430, 520))
        r2 = ((XX - x) ** 2 + (YY - y) ** 2) / (rng2.uniform(2, 6) ** 2)
        arr += np.exp(-r2)[..., None] * np.array([1.0, 0.5, 0.2], np.float32) * rng2.uniform(0.25, 0.6)
    # faint haze at the bottom
    haze = np.exp(-((YY - 760) / 160) ** 2) * (0.35 + 0.65 * noise(rng, 4, 2, 3))
    arr += haze[..., None] * np.array([0.04, 0.11, 0.20], np.float32) * 0.45
    save(arr, "battlefield")


def bg_night_road():
    rng = np.random.default_rng(202612175)
    t = YY / H
    arr = np.zeros((H, W, 3), np.float32)
    # sky
    top = np.array([0.018, 0.028, 0.072], np.float32)
    hor = np.array([0.070, 0.090, 0.165], np.float32)
    arr[:] = top + (hor - top) * smoothstep(0.0, 0.47, t)[..., None]
    horizon = 398
    # warm city glow along horizon
    cg = np.exp(-(((YY - horizon) / 55) ** 2)) * (0.45 + 0.55 * np.exp(-(((XX - 720) / 520) ** 2)))
    arr += cg[..., None] * np.array([0.55, 0.30, 0.12], np.float32) * 0.55
    # clouds
    n1 = noise(rng, 4, 2, 4)
    cl = smoothstep(0.48, 0.82, n1) * np.exp(-((t - 0.20) / 0.20) ** 2)
    arr += cl[..., None] * np.array([0.06, 0.08, 0.14], np.float32) * 0.5
    # ground
    ground = smoothstep(0.47, 0.50, t)
    arr = arr * (1 - ground[..., None]) + np.array([0.014, 0.020, 0.036], np.float32) * ground[..., None]
    # road trapezoid (perspective), centred ~760 at horizon -> full width bottom
    y0, y1 = horizon + 4, H
    def road_half(y):
        f = (y - y0) / (y1 - y0)
        return 22 + 520 * (np.maximum(0, f) ** 1.15)
    road = (np.abs(XX - 760) < road_half(YY)) & (YY >= y0)
    arr[road] = arr[road] * 0.72 + np.array([0.020, 0.028, 0.050], np.float32)
    # wet sheen on the road: vertical reflections of warm/blue lights
    for (cx, col, wdt, stg) in [(560, (0.75, 0.42, 0.16), 46, 0.28), (890, (0.28, 0.50, 0.85), 54, 0.22), (700, (0.85, 0.50, 0.20), 30, 0.22)]:
        for yy in range(horizon + 8, H):
            f = (yy - y0) / (y1 - y0)
            xc = 760 + (cx - 760) * (0.4 + 0.8 * f)
            ww = wdt * (0.3 + 0.9 * f)
            m = np.exp(-((XX[yy] - xc) / ww) ** 2) * (0.35 + 0.65 * np.exp(-((yy - (horizon + 90 + (cx % 170))) / 90) ** 2))
            arr[yy] += (m * (1.0 - 0.55 * f))[:, None] * np.array(col, np.float32) * stg
    # dashed centre line & edge lines in perspective
    line = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(line)
    for i in range(9):
        ya = horizon + 16 + (i ** 1.65) * 15
        yb = ya + 6 + i * 7
        if yb >= H:
            break
        xa = 760
        wa = max(1, int(1 + i * 0.6))
        d.line((xa, ya, xa, yb), fill=255, width=wa)
    for sgn in (-1, 1):
        d.line((760 + sgn * 22, y0, 760 + sgn * 520, H), fill=140, width=4)
    lm = np.asarray(line.filter(ImageFilter.GaussianBlur(0.8))).astype(np.float32) / 255.0
    arr += lm[..., None] * np.array([0.62, 0.52, 0.30], np.float32) * 0.55
    # bokeh city lights and street lamps on the horizon line
    rng2 = np.random.default_rng(1751)
    for _ in range(120):
        x = rng2.uniform(60, W - 60)
        y = rng2.uniform(horizon - 36, horizon + 10)
        rad = rng2.uniform(2.5, 10)
        warm = rng2.random() < 0.62
        col = np.array([1.0, 0.62, 0.28] if warm else [0.40, 0.68, 1.0], np.float32)
        v = rng2.uniform(0.25, 0.9) * (1.0 if warm else 0.7)
        r2 = ((XX - x) ** 2 + (YY - y) ** 2) / (rad * rad)
        arr += (np.exp(-r2 * 1.5) * v)[..., None] * col
    # mist near horizon
    mist = np.exp(-(((YY - horizon) / 30) ** 2)) * (0.35 + 0.65 * noise(rng, 5, 2, 3))
    arr += mist[..., None] * np.array([0.15, 0.18, 0.25], np.float32) * 0.35
    save(arr, "night_road")


def bg_retro_citynight():
    rng = np.random.default_rng(202612176)
    t = YY / H
    top = np.array([0.015, 0.024, 0.068], np.float32)
    mid = np.array([0.038, 0.060, 0.135], np.float32)
    hor = np.array([0.105, 0.105, 0.190], np.float32)
    arr = top + (mid - top) * smoothstep(0.0, 0.6, t)[..., None] + (hor - mid) * smoothstep(0.55, 0.86, t)[..., None]
    # amber city glow
    cg = np.exp(-(((XX - 740) / 760) ** 2) - (((YY - 640) / 150) ** 2))
    arr += cg[..., None] * np.array([0.62, 0.34, 0.14], np.float32) * 0.42
    # cloud streaks
    n1 = noise(rng, 4, 2, 4)
    n2 = noise(rng, 7, 3, 3)
    cl = smoothstep(0.46, 0.80, n1 * 0.6 + n2 * 0.4) * np.exp(-((t - 0.40) / 0.19) ** 2)
    arr += cl[..., None] * np.array([0.065, 0.085, 0.155], np.float32) * 0.55
    dk = smoothstep(0.5, 0.32, n2) * np.exp(-((t - 0.44) / 0.2) ** 2)
    arr *= (1 - 0.25 * dk)[..., None]
    add_stars(arr, 1761, 160, 430, 0.8)
    # city silhouette at the bottom (y ~ 640..800)
    sil = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(sil)
    rng2 = np.random.default_rng(1762)
    x = -20
    tops = []
    while x < W + 30:
        w = int(rng2.integers(22, 74))
        hgt = int(rng2.integers(26, 128))
        top_y = 660 - hgt + int(rng2.integers(-8, 8))
        d.rectangle((x, top_y, x + w, H), fill=255)
        if rng2.random() < 0.35:
            d.rectangle((x + w // 3, top_y - int(rng2.integers(8, 22)), x + w // 3 + 5, top_y), fill=255)
        tops.append((x, top_y, w))
        x += w + int(rng2.integers(2, 14))
    sm = np.asarray(sil.filter(ImageFilter.GaussianBlur(1.0))).astype(np.float32) / 255.0
    arr = arr * (1 - 0.93 * sm[..., None]) + np.array([0.016, 0.020, 0.040], np.float32) * 0.93 * sm[..., None]
    # warm windows
    rng3 = np.random.default_rng(1763)
    for (bx, ty, bw) in tops:
        for _ in range(int(bw / 7)):
            if rng3.random() < 0.5:
                continue
            wx = int(bx + rng3.uniform(5, bw - 5))
            wy = int(rng3.uniform(max(ty + 6, 660), 790))
            r2 = ((XX - wx) ** 2 + (YY - wy) ** 2) / (rng3.uniform(1.6, 3.4) ** 2)
            arr += np.exp(-r2 * 1.6)[..., None] * np.array([1.0, 0.70, 0.34], np.float32) * rng3.uniform(0.25, 0.8)
    # horizon haze
    haze = np.exp(-(((YY - 668) / 44) ** 2)) * (0.4 + 0.6 * noise(rng, 5, 2, 3))
    arr += haze[..., None] * np.array([0.26, 0.21, 0.28], np.float32) * 0.42
    save(arr, "retro_citynight")


def bg_night_clouds():
    rng = np.random.default_rng(202612177)
    t = YY / H
    top = np.array([0.016, 0.026, 0.070], np.float32)
    mid = np.array([0.045, 0.062, 0.140], np.float32)
    bot = np.array([0.070, 0.075, 0.150], np.float32)
    arr = top + (mid - top) * smoothstep(0.0, 0.6, t)[..., None] + (bot - mid) * smoothstep(0.6, 1.0, t)[..., None]
    # big layered clouds
    n1 = noise(rng, 3, 2, 5)
    n2 = noise(rng, 6, 3, 4)
    n3 = noise(rng, 11, 5, 3)
    cl = smoothstep(0.44, 0.78, n1 * 0.55 + n2 * 0.30 + n3 * 0.15)
    band = 0.35 + 0.65 * np.exp(-((t - 0.55) / 0.32) ** 2)
    arr += (cl * band)[..., None] * np.array([0.085, 0.105, 0.185], np.float32) * 0.60
    dk = smoothstep(0.52, 0.34, n1) * band
    arr *= (1 - 0.36 * dk)[..., None]
    # moon-ish cool glow upper right + warm horizon glow lower left
    arr += (np.exp(-(((XX - 1120) / 380) ** 2) - (((YY - 170) / 260) ** 2)))[..., None] * np.array([0.16, 0.24, 0.42], np.float32) * 0.30
    arr += (np.exp(-(((XX - 240) / 520) ** 2) - (((YY - 800) / 200) ** 2)))[..., None] * np.array([0.42, 0.24, 0.10], np.float32) * 0.40
    add_stars(arr, 1771, 90, 300, 0.8)
    # low haze / distant city glow
    haze = np.exp(-(((YY - 760) / 70) ** 2)) * (0.4 + 0.6 * noise(rng, 5, 2, 3))
    arr += haze[..., None] * np.array([0.22, 0.16, 0.16], np.float32) * 0.32
    save(arr, "night_clouds")


if __name__ == "__main__":
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    bg_high_sky()
    bg_space()
    bg_battlefield()
    bg_night_road()
    bg_retro_citynight()
    bg_night_clouds()
