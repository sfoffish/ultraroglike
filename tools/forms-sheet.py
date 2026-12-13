"""把多组 Bing 参考图拼成一张大表，每组一行。"""
import os, glob
from PIL import Image, ImageDraw

SRC = r'D:\ultraroglike\assets\ref\bing'
GROUPS = ['agulv2', 'gaiav2', 'gaiasv', 'bluaqua', 'ruebe', 'gingavic']
TH = 200
PAD = 5
COLS = 8
W = COLS * (TH + PAD) + 110
H = len(GROUPS) * (TH + PAD + 20) + PAD
sheet = Image.new('RGB', (W, H), (16, 18, 24))
d = ImageDraw.Draw(sheet)
y = PAD
for g in GROUPS:
    files = sorted([f for f in glob.glob(os.path.join(SRC, g + '_*')) if f.lower().endswith(('.png', '.jpg'))])[:8]
    d.text((4, y + 4), g, fill=(240, 214, 140))
    for i, f in enumerate(files):
        im = Image.open(f).convert('RGBA')
        bg = Image.new('RGB', im.size, (34, 36, 44))
        bg.paste(im, mask=im.split()[-1])
        bg.thumbnail((TH, TH), Image.LANCZOS)
        cell = Image.new('RGB', (TH, TH), (34, 36, 44))
        cell.paste(bg, ((TH - bg.width) // 2, (TH - bg.height) // 2))
        x = 110 + i * (TH + PAD)
        sheet.paste(cell, (x, y))
        d.text((x + 2, y + TH - 13), str(i + 1), fill=(255, 235, 160))
    y += TH + PAD + 20
sheet.save(os.path.join(SRC, '_forms_sheet.jpg'), quality=92)
print(sheet.size)
