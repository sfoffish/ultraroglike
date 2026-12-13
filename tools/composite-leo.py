"""用官方立绘直接裁半身像并合成到机库背景，保证雷欧造型 100% 正确。"""
from PIL import Image, ImageFilter, ImageEnhance

src = Image.open(r'D:\ultraroglike\assets\ref\official\leo.png').convert('RGBA')
w, h = src.size
crop = src.crop((0, 0, w, w))  # 头顶到胸口，头顶不裁
scale = 960
crop = crop.resize((scale, scale), Image.LANCZOS)

bg = Image.open(r'D:\ultraroglike\assets\raw\_leo_bg_source.png').convert('RGB')
bw, bh = bg.size
s = min(bw, bh)
bg = bg.crop(((bw - s) // 2, 0, (bw - s) // 2 + s, s)).resize((1024, 1024), Image.LANCZOS)
bg = bg.filter(ImageFilter.GaussianBlur(24))
bg = ImageEnhance.Brightness(bg).enhance(0.60)

canvas = bg.copy()
canvas.paste(crop, ((1024 - scale) // 2, 14), crop)
canvas.save(r'D:\ultraroglike\assets\raw\ultra_leo_v4.png')
print('composited', crop.size)
