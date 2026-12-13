"""官方雷欧立绘 + 游戏机库背景（调成冷蓝色调）。"""
from PIL import Image, ImageFilter, ImageEnhance

bg = Image.open(r'D:\ultraroglike\assets\raw\bg_battle.png').convert('RGB')
w, h = bg.size
s = min(w, h)
bg = bg.crop(((w - s) // 2, 0, (w - s) // 2 + s, s)).resize((1024, 1024), Image.LANCZOS)
bg = bg.filter(ImageFilter.GaussianBlur(2))
bg = ImageEnhance.Brightness(bg).enhance(0.6)
r, g, b = bg.split()
r = r.point(lambda v: int(v * 0.82))
g = g.point(lambda v: int(v * 0.95))
b = b.point(lambda v: min(255, int(v * 1.25)))
bg = Image.merge('RGB', (r, g, b))

src = Image.open(r'D:\ultraroglike\assets\ref\official\leo.png').convert('RGBA')
w, h = src.size
crop = src.crop((0, 0, w, w)).resize((960, 960), Image.LANCZOS)

canvas = bg.copy()
canvas.paste(crop, (32, 16), crop)
canvas.save(r'D:\ultraroglike\assets\raw\ultra_leo_v4.png')
print('ok')
