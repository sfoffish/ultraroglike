"""官方参考 vs 生成半身像 对照表（每组 6 位）。"""
import os
from PIL import Image, ImageDraw

OFF = r'D:\ultraroglike\assets\ref\official'
RAW = r'D:\ultraroglike\assets\raw'
OUT = r'D:\ultraroglike\assets\ref\official'
SLUGS = ['ultraman','seven','jack','ace','taro','leo','eighty','gaia','cosmos','nexus','max',
         'mebius','zoffy','powered','ginga','x','orb','geed','zero','rosso','taiga','z',
         'trigger','decker','blazar','arc','omega','theo','neos']

def open_ref(slug):
    for ext in ('.png', '.jpg'):
        p = os.path.join(OFF, slug + ext)
        if os.path.exists(p):
            return Image.open(p).convert('RGB')
    raise FileNotFoundError(slug)

for gi in range(0, len(SLUGS), 6):
    group = SLUGS[gi:gi + 6]
    RH, GH = 260, 260
    W = 900
    H = len(group) * (RH + 26) + 8
    sheet = Image.new('RGB', (W, H), (16, 18, 24))
    d = ImageDraw.Draw(sheet)
    y = 6
    for slug in group:
        d.text((6, y + 4), slug, fill=(240, 214, 140))
        ref = open_ref(slug)
        ref.thumbnail((190, RH), Image.LANCZOS)
        sheet.paste(ref, (100, y))
        gen = Image.open(os.path.join(RAW, f'ultra_{slug}_v4.png')).convert('RGB')
        gen.thumbnail((GH, GH), Image.LANCZOS)
        sheet.paste(gen, (330, y))
        d.text((620, y + 4), 'ref | generated', fill=(160, 190, 220))
        y += RH + 26
    out = os.path.join(OUT, f'_cmp_{gi//6 + 1}.jpg')
    sheet.save(out, quality=92)
    print(out, sheet.size)
