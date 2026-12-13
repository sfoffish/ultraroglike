"""Bing2 参考图对照表：每个角色 12 张，两个角色一张图。"""
import os, glob
from PIL import Image, ImageDraw

SRC = r'D:\ultraroglike\assets\ref\bing2'
OUT = r'D:\ultraroglike\assets\ref\bing2\_sheets'
os.makedirs(OUT, exist_ok=True)

SLUGS = ['ultraman','seven','jack','ace','taro','leo','eighty','gaia','cosmos','nexus','max',
         'mebius','zoffy','powered','ginga','x','orb','geed','zero','rosso','taiga','z',
         'trigger','decker','blazar','arc','omega','theo','neos']

TH = 215
PAD = 5
COLS = 6

def files_for(slug):
    fs = sorted(glob.glob(os.path.join(SRC, slug + '_*')))
    return [f for f in fs if f.lower().endswith(('.png', '.jpg', '.jpeg'))][:12]

for gi in range(0, len(SLUGS), 2):
    group = SLUGS[gi:gi + 2]
    rows = len(group) * 2
    W = COLS * (TH + PAD) + 110
    H = rows * (TH + PAD) + 24 * len(group) + PAD
    sheet = Image.new('RGB', (W, H), (16, 18, 24))
    d = ImageDraw.Draw(sheet)
    y = PAD
    for slug in group:
        files = files_for(slug)
        d.text((4, y + 4), slug, fill=(240, 214, 140))
        for i, f in enumerate(files):
            im = Image.open(f).convert('RGBA')
            bg = Image.new('RGB', im.size, (34, 36, 44))
            bg.paste(im, mask=im.split()[-1])
            bg.thumbnail((TH, TH), Image.LANCZOS)
            cell = Image.new('RGB', (TH, TH), (34, 36, 44))
            cell.paste(bg, ((TH - bg.width) // 2, (TH - bg.height) // 2))
            x = 110 + (i % COLS) * (TH + PAD)
            yy = y + (i // COLS) * (TH + PAD)
            sheet.paste(cell, (x, yy))
            d.text((x + 2, yy + TH - 13), str(i + 1), fill=(255, 235, 160))
        y += 2 * TH + 2 * PAD + 24
    out = os.path.join(OUT, f's{gi//2 + 1}.jpg')
    sheet.save(out, quality=90)
    print(out, sheet.size)
