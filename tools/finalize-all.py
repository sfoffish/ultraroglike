"""把 29 张 v4 半身像像素化成 200x200，并拼对照表（含迪迦/戴拿）。"""
import os
from PIL import Image, ImageEnhance, ImageDraw

RAW = r'D:\ultraroglike\assets\raw'
ART = r'D:\ultraroglike\assets\art'
SLUGS = ['ultraman','seven','jack','ace','taro','leo','eighty','gaia','cosmos','nexus','max',
         'mebius','zoffy','powered','ginga','x','orb','geed','zero','rosso','taiga','z',
         'trigger','decker','blazar','arc','omega','theo','neos']

def pixelize(im, slug=''):
    im = im.convert('RGB')
    w, h = im.size
    # 少数生成图头部偏小，额外裁掉下半身让头部占比接近迪迦
    CROP = {}
    if slug in CROP:
        s = int(min(w, h) * CROP[slug])
        left = (w - s) // 2
        im = im.crop((left, 0, left + s, s))
    elif h > w:
        im = im.crop((0, 0, w, w))
    elif w > h:
        left = (w - h) // 2
        im = im.crop((left, 0, left + h, h))
    small = im.resize((200, 200), Image.BOX)
    small = ImageEnhance.Color(small).enhance(1.12)
    small = ImageEnhance.Contrast(small).enhance(1.06)
    return small.quantize(colors=40, method=Image.MEDIANCUT).convert('RGB')

made = []
for slug in SLUGS:
    src = os.path.join(RAW, f'ultra_{slug}_v4.png')
    if not os.path.exists(src):
        print('MISSING', slug)
        continue
    pix = pixelize(Image.open(src), slug)
    pix.save(os.path.join(RAW, f'ultra_{slug}_v4_200.png'))
    made.append((slug, pix))

# 对照组：Tiga + Dyna + 29
extra = [('tiga', Image.open(os.path.join(ART, 'tiga_multi.png')).convert('RGB')),
         ('dyna', Image.open(os.path.join(ART, 'dyna_flash.png')).convert('RGB'))]
allitems = extra + made
cols = 8
cell = 210
rows = (len(allitems) + cols - 1) // cols
sheet = Image.new('RGB', (cols * cell, rows * (cell + 18)), (10, 12, 16))
d = ImageDraw.Draw(sheet)
for i, (label, im) in enumerate(allitems):
    x = (i % cols) * cell
    y = (i // cols) * (cell + 18)
    d.text((x + 6, y + 3), label, fill=(240, 214, 140))
    sheet.paste(im.resize((200, 200), Image.NEAREST), (x + 5, y + 18))
sheet.save(r'D:\ultraroglike\proto-ultra-sheet-v4.png')
print('done', len(made), 'sheet', sheet.size)
