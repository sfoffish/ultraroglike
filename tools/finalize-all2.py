"""最终出图：官方参考生成的 29 张半身像 -> 200x200，自定义调色板保留眼睛颜色。"""
import os
from PIL import Image, ImageEnhance, ImageDraw

RAW = r'D:\ultraroglike\assets\raw'
ART = r'D:\ultraroglike\assets\art'
SLUGS = ['ultraman','seven','jack','ace','taro','leo','eighty','gaia','cosmos','nexus','max',
         'mebius','zoffy','powered','ginga','x','orb','geed','zero','rosso','taiga','z',
         'trigger','decker','blazar','arc','omega','theo','neos','zearth']
AMBER = [(240,175,30),(255,205,70),(200,120,20),(255,230,130),(120,70,10),(255,160,20)]

def make(src, crop=None):
    im = Image.open(src).convert('RGB')
    if crop:
        im = im.crop(crop)
    w, h = im.size
    if w != h:
        s = min(w, h)
        im = im.crop(((w - s) // 2, 0, (w - s) // 2 + s, s))
    im = im.resize((200, 200), Image.BOX)
    im = ImageEnhance.Color(im).enhance(1.12)
    im = ImageEnhance.Contrast(im).enhance(1.06)
    q = im.quantize(colors=60, method=Image.MEDIANCUT)
    pal = q.getpalette()[:60 * 3]
    for c in AMBER:
        pal += list(c)
    p = Image.new('P', (1, 1))
    p.putpalette(pal)
    return im.quantize(palette=p, dither=Image.Dither.NONE).convert('RGB')

made = []
for slug in SLUGS:
    src = os.path.join(RAW, f'ultra_{slug}_v4.png')
    crop = (122, 0, 902, 780) if slug == 'leo' else None
    pix = make(src, crop)
    pix.save(os.path.join(RAW, f'ultra_{slug}_v4_200.png'))
    pix.save(os.path.join(ART, f'ultra_{slug}.png'))
    made.append((slug, pix))
print('made', len(made))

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
print('sheet', sheet.size)
