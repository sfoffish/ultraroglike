"""把 assets/raw/ultra_*.png 统一像素化成 200x200 的图鉴立绘，并拼一张对比图。"""
import os, re
from PIL import Image, ImageEnhance, ImageDraw

RAW = r'D:\ultraroglike\assets\raw'
ART = r'D:\ultraroglike\assets\art'
TARGET = 200
COLORS = 40

def pixelize(im):
    im = im.convert('RGB')
    w = max(1, round(im.width * TARGET / im.height))
    small = im.resize((w, TARGET), Image.BOX)
    small = ImageEnhance.Color(small).enhance(1.12)
    small = ImageEnhance.Contrast(small).enhance(1.06)
    return small.quantize(colors=COLORS, method=Image.MEDIANCUT).convert('RGB')

files = sorted(f for f in os.listdir(RAW) if re.match(r'ultra_[a-z]+\.png$', f))
made = []
for f in files:
    im = Image.open(os.path.join(RAW, f))
    pix = pixelize(im)
    out = os.path.join(ART, f)
    pix.save(out, 'PNG')
    made.append((f.replace('ultra_', '').replace('.png', ''), pix))
print('pixelized', len(made))

# 对比图
cols = 7
cell = 210
rows = (len(made) + cols - 1) // cols
sheet = Image.new('RGB', (cols * cell, rows * (cell + 18)), (10, 12, 16))
d = ImageDraw.Draw(sheet)
for i, (label, im) in enumerate(made):
    x = (i % cols) * cell
    y = (i // cols) * (cell + 18)
    d.text((x + 6, y + 3), label, fill=(240, 214, 140))
    sheet.paste(im.resize((200, 200), Image.NEAREST), (x + 5, y + 18))
sheet.save(r'D:\ultraroglike\proto-ultra-sheet.png')
print('sheet', sheet.size)
