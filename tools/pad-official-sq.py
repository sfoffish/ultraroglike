"""把 official 参考图批量补成白底正方形，输出到 assets/ref/official_sq。"""
import os, glob
from PIL import Image

SRC = r'D:\ultraroglike\assets\ref\official'
DST = r'D:\ultraroglike\assets\ref\official_sq'
os.makedirs(DST, exist_ok=True)
for f in glob.glob(os.path.join(SRC, '*')):
    if not f.lower().endswith(('.png', '.jpg', '.jpeg')):
        continue
    name = os.path.splitext(os.path.basename(f))[0]
    im = Image.open(f).convert('RGBA')
    bg = Image.new('RGB', im.size, (250, 250, 250))
    bg.paste(im, mask=im.split()[-1])
    s = max(bg.size)
    canvas = Image.new('RGB', (s, s), (250, 250, 250))
    canvas.paste(bg, ((s - bg.width) // 2, (s - bg.height) // 2))
    if canvas.width > 1500:
        canvas.thumbnail((1500, 1500), Image.LANCZOS)
    canvas.save(os.path.join(DST, name + '.png'))
    print(name, canvas.size)
