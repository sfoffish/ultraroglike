"""重做银河+维克特利双人图：头部对齐、去掉底部反光条、用新版银河。"""
from PIL import Image, ImageFilter, ImageEnhance

bg = Image.open(r'D:\ultraroglike\assets\raw\ultra_zero_v4.png').convert('RGB')
w, h = bg.size
s = min(w, h)
bg = bg.crop(((w - s) // 2, 0, (w - s) // 2 + s, s)).resize((1024, 1024), Image.LANCZOS)
bg = bg.filter(ImageFilter.GaussianBlur(10))
bg = ImageEnhance.Brightness(bg).enhance(0.5)

def piece(path, box):
    im = Image.open(path).convert('RGB')
    im = im.crop(box)
    return im.resize((560, 784), Image.LANCZOS)

ginga = piece(r'D:\ultraroglike\assets\raw\ultra_ginga_v4.png', (180, 10, 780, 850))
victory = piece(r'D:\ultraroglike\assets\raw\ultra_victory_v4.png', (220, 50, 820, 890))

canvas = bg.copy()
canvas.paste(ginga, (16, 20))
canvas.paste(victory, (448, 20))
canvas.save(r'D:\ultraroglike\assets\raw\ultra_ginga_victory_duo_v4.png')
print('ok')
