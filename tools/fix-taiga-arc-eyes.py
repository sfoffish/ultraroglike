"""把泰迦、亚刻的眼睛从偏橙修正为亮黄色。"""
import numpy as np
from PIL import Image

for slug in ['taiga', 'arc']:
    p = rf'D:\ultraroglike\assets\art\ultra_{slug}.png'
    src = Image.open(p).convert('RGB')
    a = np.asarray(src).astype(np.float32)
    hsv = np.asarray(src.convert('HSV')).astype(np.float32)
    H, S, V = hsv[..., 0] * 360 / 255, hsv[..., 1] / 255, hsv[..., 2] / 255
    h, w = H.shape
    yy = np.arange(h)[:, None] / h
    xx = np.arange(w)[None, :] / w
    region = (yy < 0.44) & (xx > 0.15) & (xx < 0.85)
    mask = region & (S > 0.35) & (H > 8) & (H < 70) & (V > 0.35)
    a[mask] = [255, 222, 55]
    Image.fromarray(a.astype(np.uint8)).save(p)
    print(slug, int(mask.sum()))
