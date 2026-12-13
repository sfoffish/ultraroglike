"""把官方参考图拼成一张总览。"""
import os, glob
from PIL import Image, ImageDraw

SRC = r'D:\ultraroglike\assets\ref\official'
files = sorted(glob.glob(os.path.join(SRC, '*')))
files = [f for f in files if f.lower().endswith(('.png', '.jpg', '.jpeg'))]
TH = 330
PAD = 6
COLS = 6
rows = (len(files) + COLS - 1) // COLS
W = COLS * (TH + PAD) + PAD
H = rows * (TH + 22 + PAD) + PAD
sheet = Image.new('RGB', (W, H), (16, 18, 24))
d = ImageDraw.Draw(sheet)
for i, f in enumerate(files):
    im = Image.open(f).convert('RGBA')
    bg = Image.new('RGB', im.size, (34, 36, 44))
    bg.paste(im, mask=im.split()[-1])
    bg.thumbnail((TH, TH), Image.LANCZOS)
    cell = Image.new('RGB', (TH, TH), (34, 36, 44))
    cell.paste(bg, ((TH - bg.width) // 2, (TH - bg.height) // 2))
    x = PAD + (i % COLS) * (TH + PAD)
    y = PAD + (i // COLS) * (TH + 22 + PAD)
    sheet.paste(cell, (x, y))
    d.text((x + 2, y + TH + 3), os.path.basename(f), fill=(255, 235, 160))
out = os.path.join(SRC, '_sheet.jpg')
sheet.save(out, quality=92)
print(out, sheet.size, len(files))
