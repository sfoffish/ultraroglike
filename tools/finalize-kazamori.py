"""重做风森正辉的人间体立绘（2026-12-14）：清掉左下角百度水印，重裁重出像素图。

旧图是百度百科缩略图裁出来的，左下角压着「Baidu 百科」水印，而且底子只有 640×480。
这里改用同一张剧照的干净原图（`assets/ref/host_kazamori_masaki_2.jpg`）：水印那一块
本来就是空墙面，按行在左右墙色之间插值补平 + 补回颗粒，再裁 640×451、轻度锐化，
最后按 200px 高 / 40 色像素化（参数与 tools/pixelize.py 一致）。

    python tools/finalize-kazamori.py
"""
import os

import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

SRC = r"D:\ultraroglike\assets\ref\host_kazamori_masaki_2.jpg"
HD = r"D:\ultraroglike\assets\art_hd\kazamori_masaki.png"
ART = r"D:\ultraroglike\assets\art\kazamori_masaki.png"

W, H = 640, 451          # art_hd 统一尺寸（和 dan_moroboshi / himeya_jun 一致）
TARGET_H, COLORS = 200, 40

# 水印外扩一圈的矩形（剧照坐标），整块都在牛仔外套左边的墙面上
X0, X1, Y0, Y1 = 16, 150, 396, 476
FEATHER = 7

im = Image.open(SRC).convert("RGB")
assert im.size == (640, 480), im.size

# 1. 按行插值补平水印所在的墙面
arr = np.asarray(im).astype(np.float32)
filled = arr.copy()
rng = np.random.default_rng(7)
for y in range(Y0, Y1):
    left = np.median(arr[y, 2:14], axis=0)
    right = np.median(arr[y, X1 - 12:X1 - 2], axis=0)
    if right.mean() > 78:  # 右侧已经压到外套，退回只用左侧墙色
        right = left
    span = np.linspace(0.0, 1.0, X1 - X0)[:, None]
    filled[y, X0:X1] = left[None, :] * (1 - span) + right[None, :] * span
    filled[y, X0:X1] += rng.normal(0, 2.6, size=(X1 - X0, 3))  # 补回墙面颗粒

# 2. 羽化边缘，避免出现补丁边界
mask = np.zeros((im.height, im.width), dtype=np.uint8)
mask[Y0:Y1, X0:X1] = 255
mask = np.asarray(Image.fromarray(mask).filter(ImageFilter.GaussianBlur(FEATHER))).astype(np.float32)[:, :, None] / 255.0
arr = filled * mask + arr * (1 - mask)
im = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))

# 3. 裁掉底部 29px 到 640×451，轻度锐化
im = im.crop((0, 0, W, H))
im = ImageEnhance.Contrast(im).enhance(1.10)
im = ImageEnhance.Color(im).enhance(1.10)
im = im.filter(ImageFilter.UnsharpMask(radius=1.5, percent=80, threshold=2))

os.makedirs(os.path.dirname(HD), exist_ok=True)
im.save(HD)
print("hd  ->", HD, im.size)

# 4. 像素化（同 tools/pixelize.py 的参数）
w = max(1, round(im.width * TARGET_H / im.height))
small = im.resize((w, TARGET_H), Image.BOX)
small = ImageEnhance.Color(small).enhance(1.12)
small = ImageEnhance.Contrast(small).enhance(1.06)
small = small.quantize(colors=COLORS, method=Image.MEDIANCUT).convert("RGB")
small.save(ART, "PNG")
print("art ->", ART, small.size)
