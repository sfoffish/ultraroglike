"""把赛文的眼睛由偏红修正为琥珀黄（只处理头部高饱和暖色像素）。"""
import numpy as np
from PIL import Image, ImageEnhance

src = Image.open(r'D:\ultraroglike\assets\raw\ultra_seven_v4.png').convert('RGB')
arr = np.asarray(src).astype(np.float32) / 255.0
h, w = arr.shape[:2]
hsv = np.asarray(src.convert('HSV')).astype(np.float32)
H, S, V = hsv[..., 0] * 360 / 255, hsv[..., 1] / 255, hsv[..., 2] / 255
yy = np.arange(h)[:, None] / h
region = yy < 0.52
warm = ((H < 40) | (H > 335)) & (S > 0.45) & (V > 0.35)
mask = region & warm
H2 = H.copy(); S2 = S.copy()
H2[mask] = 36.0
S2[mask] = np.clip(S[mask] * 1.05 + 0.05, 0, 1)
out = Image.fromarray(np.stack([H2 / 360 * 255, S2 * 255, V * 255], -1).astype(np.uint8), 'HSV').convert('RGB')
out.save(r'D:\ultraroglike\assets\raw\_seven_fixed.png')

im = out.convert('RGB').resize((200, 200), Image.BOX)
im = ImageEnhance.Color(im).enhance(1.12)
im = ImageEnhance.Contrast(im).enhance(1.06)
im.quantize(colors=40, method=Image.MEDIANCUT).convert('RGB').save(r'D:\ultraroglike\assets\raw\_seven_fixed_200.png')
print('masked', int(mask.sum()))
