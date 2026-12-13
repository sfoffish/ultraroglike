"""用统一的机库背景重做雷欧半身像（官方立绘 + 模糊机库背景）。"""
from PIL import Image, ImageFilter, ImageEnhance

# 背景取其他奥特曼生成图里的机库，轻微模糊压暗
bg = Image.open(r'D:\ultraroglike\assets\raw\ultra_zero_v4.png').convert('RGB')
w, h = bg.size
s = min(w, h)
bg = bg.crop(((w - s) // 2, 0, (w - s) // 2 + s, s)).resize((1024, 1024), Image.LANCZOS)
bg = bg.filter(ImageFilter.GaussianBlur(6))
bg = ImageEnhance.Brightness(bg).enhance(0.52)

src = Image.open(r'D:\ultraroglike\assets\ref\official\leo.png').convert('RGBA')
w, h = src.size
crop = src.crop((0, 0, w, w)).resize((960, 960), Image.LANCZOS)

canvas = bg.copy()
canvas.paste(crop, (32, 16), crop)
canvas.save(r'D:\ultraroglike\assets\raw\ultra_leo_v4.png')
print('ok')
