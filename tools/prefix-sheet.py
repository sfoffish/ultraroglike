"""把某个前缀的参考图拼成一张对照表：python tools/prefix-sheet.py <dir> <prefix> <out> [cols]"""
import sys, glob, os
from PIL import Image, ImageDraw

src, prefix, out = sys.argv[1], sys.argv[2], sys.argv[3]
cols = int(sys.argv[4]) if len(sys.argv) > 4 else 6
files = sorted(glob.glob(os.path.join(src, prefix + '_*')))
files = [f for f in files if f.lower().endswith(('.png', '.jpg', '.jpeg'))]
TH = 260
PAD = 4
rows = (len(files) + cols - 1) // cols
W = cols * (TH + PAD) + PAD
H = rows * (TH + 18 + PAD) + PAD
sheet = Image.new('RGB', (W, H), (18, 20, 26))
d = ImageDraw.Draw(sheet)
for i, f in enumerate(files):
    im = Image.open(f).convert('RGBA')
    bg = Image.new('RGB', im.size, (30, 32, 40))
    bg.paste(im, mask=im.split()[-1])
    bg.thumbnail((TH, TH), Image.LANCZOS)
    cell = Image.new('RGB', (TH, TH), (30, 32, 40))
    cell.paste(bg, ((TH - bg.width) // 2, (TH - bg.height) // 2))
    x = PAD + (i % cols) * (TH + PAD)
    y = PAD + (i // cols) * (TH + 18 + PAD)
    sheet.paste(cell, (x, y))
    d.text((x + 2, y + TH + 3), os.path.basename(f), fill=(255, 230, 150))
sheet.save(out, quality=90)
print(out, sheet.size, len(files))
