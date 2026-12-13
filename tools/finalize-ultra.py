"""把 Qwen 输出的半身像裁成方形并像素化为 200x200 图鉴立绘。
用法：python tools/finalize-ultra.py <in.png> <out.png>
"""
import sys
from PIL import Image, ImageEnhance

src, dst = sys.argv[1], sys.argv[2]
TARGET = 200
COLORS = 40

im = Image.open(src).convert('RGB')
w, h = im.size
if h > w:
    # 取顶部正方形：头顶贴画面顶部，裁到胸口
    im = im.crop((0, 0, w, w))
elif w > h:
    left = (w - h) // 2
    im = im.crop((left, 0, left + h, h))

small = im.resize((TARGET, TARGET), Image.BOX)
small = ImageEnhance.Color(small).enhance(1.12)
small = ImageEnhance.Contrast(small).enhance(1.06)
small = small.quantize(colors=COLORS, method=Image.MEDIANCUT).convert('RGB')
small.save(dst, 'PNG')
print('saved', dst, small.size)
