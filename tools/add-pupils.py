"""给赛文、雷欧的 200px 图标补上黑色瞳孔（官方两眼中心各有一个小黑点）。"""
import numpy as np
from PIL import Image

for slug, eye_rgb in [('seven', (255, 176, 34)), ('leo', (255, 214, 62))]:
    p = rf'D:\ultraroglike\assets\art\ultra_{slug}.png'
    src = Image.open(p).convert('RGB')
    a = np.asarray(src).astype(np.uint8).copy()
    hsv = np.asarray(src.convert('HSV')).astype(np.float32)
    H, S, V = hsv[..., 0] * 360 / 255, hsv[..., 1] / 255, hsv[..., 2] / 255
    h, w = H.shape
    yy = np.arange(h)[:, None] / h
    xx = np.arange(w)[None, :] / w
    region = (yy < 0.46) & (xx > 0.2) & (xx < 0.8)
    mask = region & (S > 0.35) & (H > 8) & (H < 70) & (V > 0.35)
    a[mask] = eye_rgb
    ys, xs = np.where(mask)
    if len(xs) > 0:
        mid = (xs.min() + xs.max()) / 2
        for side in (xs < mid, xs >= mid):
            sx, sy = xs[side], ys[side]
            if len(sx) < 4:
                continue
            cx, cy = int(np.median(sx)), int(np.median(sy))
            a[max(0, cy - 1):cy + 1, max(0, cx - 1):cx + 1] = [8, 8, 10]
    Image.fromarray(a, 'RGB').save(p)
    print(slug, 'eye px', int(mask.sum()))
