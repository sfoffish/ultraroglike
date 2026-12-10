"""把迪迦官方设定稿前视图按形态重映射配色，输出到 ComfyUI input 供参考图使用。
用法：python tools/recolor_tiga.py sky|power
"""
import sys
import numpy as np
from PIL import Image

mode = sys.argv[1] if len(sys.argv) > 1 else "sky"
src = r"D:\ultraroglike\assets\ref\tiga4.jpg"
im = Image.open(src).convert("RGB").crop((40, 430, 470, 1540))
w, h = im.size
tw = int(h * 0.75)
canvas = Image.new("RGB", (max(tw, w), h), (235, 235, 235))
canvas.paste(im, ((canvas.width - w) // 2, 0))

arr = np.asarray(canvas).astype(np.float32) / 255.0
hsv = np.array(canvas.convert("HSV")).astype(np.float32)
H, S, V = hsv[..., 0], hsv[..., 1], hsv[..., 2]

# PIL 的 H 是 0-255；换算成角度
deg = H * 360.0 / 255.0
sat = S / 255.0
val = V / 255.0

red = ((deg < 18) | (deg > 342)) & (sat > 0.35) & (val > 0.15)
purple = (deg > 245) & (deg < 325) & (sat > 0.22) & (val > 0.12)
blue = (deg > 185) & (deg < 245) & (sat > 0.25) & (val > 0.12)
gold = (deg > 30) & (deg < 62) & (sat > 0.3) & (val > 0.3)

mask = np.zeros_like(deg, dtype=bool)
if mode == "sky":
    mask = red | purple
    new_h = 215.0
elif mode == "power":
    mask = blue | purple
    new_h = 355.0
else:
    raise SystemExit("mode must be sky or power")

# 保留一点明暗与饱和，只换色相
H2 = H.copy()
H2[mask] = new_h * 255.0 / 360.0
# 让换色区域更饱和一点，接近皮套质感
S2 = S.copy()
S2[mask] = np.clip(S[mask] * 1.08 + 10, 0, 255)
# 金色与银色不动
hsv2 = np.stack([H2, S2, V], axis=-1).astype(np.uint8)
out = Image.fromarray(hsv2, "HSV").convert("RGB")

dst = rf"E:\Comfy-Desktop\ComfyUI-Shared\input\tiga_{mode}_sheet.png"
out.save(dst)
print("saved", dst, out.size, "masked pixels", int(mask.sum()))
