"""把 Bing 参考图按 3 个角色一组合成对照表，便于挑选。"""
import os, glob, json
from PIL import Image, ImageDraw

SRC = r'D:\ultraroglike\assets\ref\bing'
OUT = r'D:\ultraroglike\assets\ref\bing\_sheets'
os.makedirs(OUT, exist_ok=True)

GROUPS = [
    ['ultraman', 'seven', 'jack'],
    ['ace', 'taro', 'leo'],
    ['eighty', 'gaia', 'cosmos'],
    ['nexus', 'max', 'mebius'],
    ['zoffy', 'powered', 'ginga'],
    ['x', 'orb', 'geed'],
    ['zero', 'rosso', 'taiga'],
    ['z', 'trigger', 'decker'],
    ['blazar', 'arc', 'omega'],
    ['theo', 'neos'],
]

TH = 200
PAD = 5
def load(slug):
    fs = sorted(glob.glob(os.path.join(SRC, slug + '_*')))
    return [f for f in fs if f.lower().endswith(('.png', '.jpg', '.jpeg'))][:12]

for gi, group in enumerate(GROUPS):
    cols = 6
    W = cols * (TH + PAD) + 130
    H = len(group) * (2 * TH + 2 * PAD + 22) + PAD
    sheet = Image.new('RGB', (W, H), (16, 18, 24))
    d = ImageDraw.Draw(sheet)
    y = PAD
    for slug in group:
        files = load(slug)
        d.text((4, y + TH - 10), slug, fill=(240, 214, 140))
        for i, f in enumerate(files):
            im = Image.open(f).convert('RGBA')
            bg = Image.new('RGB', im.size, (34, 36, 44))
            bg.paste(im, mask=im.split()[-1])
            bg.thumbnail((TH, TH), Image.LANCZOS)
            cell = Image.new('RGB', (TH, TH), (34, 36, 44))
            cell.paste(bg, ((TH - bg.width) // 2, (TH - bg.height) // 2))
            x = 130 + (i % cols) * (TH + PAD)
            yy = y + (i // cols) * (TH + PAD)
            sheet.paste(cell, (x, yy))
            d.text((x + 2, yy + TH - 12), f"{i+1}", fill=(255, 235, 160))
        y += 2 * TH + 2 * PAD + 22
    out = os.path.join(OUT, f'g{gi+1}.jpg')
    sheet.save(out, quality=90)
    print(out, sheet.size, [len(load(s)) for s in group])
