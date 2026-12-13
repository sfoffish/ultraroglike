"""把黄色眼睛被量化成红色的几位图标修正为琥珀黄（只改头部区域的红眼像素）。"""
import numpy as np
from PIL import Image

SLUGS = ['ace', 'taro', 'taiga', 'zero']
for slug in SLUGS:
    p = rf'D:\ultraroglike\assets\art\ultra_{slug}.png'
    src = Image.open(p).convert('RGB')
    a = np.asarray(src).astype(np.float32)
    hsv = np.asarray(src.convert('HSV')).astype(np.float32)
    H, S, V = hsv[..., 0] * 360 / 255, hsv[..., 1] / 255, hsv[..., 2] / 255
    h, w = H.shape
    yy = np.arange(h)[:, None] / h
    xx = np.arange(w)[None, :] / w
    region = (yy < 0.42) & (xx > 0.18) & (xx < 0.82)
    mask = region & (S > 0.40) & (((H < 32) | (H > 338))) & (V > 0.28)
    a[mask] = [240, 175, 30]
    Image.fromarray(a.astype(np.uint8)).save(p)
    print(slug, 'changed', int(mask.sum()))
