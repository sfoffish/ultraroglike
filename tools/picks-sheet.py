"""把自动挑中的 29 张参考图拼成一张总览。"""
import os, json
from PIL import Image, ImageDraw

SRC = r'D:\ultraroglike\assets\ref\bing2'
picks = json.load(open(os.path.join(SRC, '_auto_picks.json'), encoding='utf-8'))
TH = 300
PAD = 6
COLS = 6
rows = (len(picks) + COLS - 1) // COLS
W = COLS * (TH + PAD) + PAD
H = rows * (TH + 22 + PAD) + PAD
sheet = Image.new('RGB', (W, H), (16, 18, 24))
d = ImageDraw.Draw(sheet)
for i, (slug, fn) in enumerate(picks.items()):
    im = Image.open(os.path.join(SRC, fn)).convert('RGBA')
    bg = Image.new('RGB', im.size, (34, 36, 44))
    bg.paste(im, mask=im.split()[-1])
    bg.thumbnail((TH, TH), Image.LANCZOS)
    cell = Image.new('RGB', (TH, TH), (34, 36, 44))
    cell.paste(bg, ((TH - bg.width) // 2, (TH - bg.height) // 2))
    x = PAD + (i % COLS) * (TH + PAD)
    y = PAD + (i // COLS) * (TH + 22 + PAD)
    sheet.paste(cell, (x, y))
    d.text((x + 2, y + TH + 3), f'{slug}  {fn}', fill=(255, 235, 160))
out = os.path.join(SRC, '_auto_picks.jpg')
sheet.save(out, quality=92)
print(out, sheet.size)
