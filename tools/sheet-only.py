"""只用当前 assets/art 里的图拼总览（不再重新生成/覆盖）。"""
import os
from PIL import Image, ImageDraw

ART = r'D:\ultraroglike\assets\art'
SLUGS = ['ultraman','seven','jack','ace','taro','leo','eighty','gaia','cosmos','nexus','max',
         'mebius','zoffy','powered','ginga','x','orb','geed','zero','rosso','taiga','z',
         'trigger','decker','blazar','arc','omega','theo','neos','zearth']
items = [('tiga', 'tiga_multi'), ('dyna', 'dyna_flash')] + [(s, f'ultra_{s}') for s in SLUGS]
cols = 8
cell = 210
rows = (len(items) + cols - 1) // cols
sheet = Image.new('RGB', (cols * cell, rows * (cell + 18)), (10, 12, 16))
d = ImageDraw.Draw(sheet)
for i, (label, name) in enumerate(items):
    im = Image.open(os.path.join(ART, name + '.png')).convert('RGB')
    x = (i % cols) * cell
    y = (i // cols) * (cell + 18)
    d.text((x + 6, y + 3), label, fill=(240, 214, 140))
    sheet.paste(im.resize((200, 200), Image.NEAREST), (x + 5, y + 18))
sheet.save(r'D:\ultraroglike\proto-ultra-sheet-v4.png')
print('sheet', sheet.size)
