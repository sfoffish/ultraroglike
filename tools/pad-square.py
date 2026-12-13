"""把参考图补成正方形白底，供 Qwen 编辑时输出正方形半身像。
用法：python tools/pad-square.py <in> <out>
"""
import sys
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGBA')
bg = Image.new('RGB', im.size, (250, 250, 250))
bg.paste(im, mask=im.split()[-1])
s = max(bg.size)
canvas = Image.new('RGB', (s, s), (250, 250, 250))
canvas.paste(bg, ((s - bg.width) // 2, (s - bg.height) // 2))
if canvas.width > 1400:
    canvas.thumbnail((1400, 1400), Image.LANCZOS)
canvas.save(dst)
print('saved', dst, canvas.size)
