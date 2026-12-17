"""激光炮火箭重做 · 步骤 1：官方 MAT Arrow 2 透明渲染叠加到 Z-Image 纯风暴背景。

前置：
- assets/ref/cardart-mat-tac-zat/MAT-ARROW-2.png（官方透明渲染；实为 WebP，Pillow 可直接读）
- assets/raw/laser_rocket_bg_a.png（Z-Image 纯背景，见 SOURCES.md 的 prompt）
输出：assets/raw/laser_rocket_base_a.png（1536×832），供 img2img.mjs 使用。
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageEnhance

ROOT = Path(__file__).resolve().parents[2]
D = ROOT / "assets" / "raw"
bg = Image.open(D / "laser_rocket_bg_a.png").convert("RGB")
if bg.size != (1536, 832):
    bg = bg.resize((1536, 832), Image.LANCZOS)
bg = ImageEnhance.Brightness(bg).enhance(1.02)

craft = Image.open(ROOT / "assets/ref/cardart-mat-tac-zat/MAT-ARROW-2.png").convert("RGBA")
a = np.asarray(craft)[..., 3]
ys, xs = np.nonzero(a > 8)
craft = craft.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))

c = craft.resize((800, round(craft.height * 800 / craft.width)), Image.LANCZOS)
c = c.rotate(4, expand=True, resample=Image.BICUBIC)
r, g, b, al = c.split()
rgb = Image.merge("RGB", (r, g, b))
rgb = ImageEnhance.Color(rgb).enhance(0.98)
rgb = ImageEnhance.Contrast(rgb).enhance(1.08)
rgb = ImageEnhance.Brightness(rgb).enhance(0.97)
arr = np.asarray(rgb).astype(np.float32)
arr[..., 0] *= 0.96
arr[..., 2] *= 1.05
rgb = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
c = Image.merge("RGBA", (*rgb.split(), al))

canvas = bg.copy()
canvas.paste(c, (700, 50), c)
out = D / "laser_rocket_base_a.png"
canvas.save(out, "PNG")
print("saved", out, canvas.size, "craft placed", c.size)
