"""试验不同像素化参数，挑一个更接近迪迦图标的清晰度。"""
from PIL import Image, ImageEnhance, ImageFilter, ImageDraw

def variant(src, colors, contrast, color, sharpen):
    im = Image.open(src).convert('RGB')
    w, h = im.size
    if w != h:
        s = min(w, h)
        im = im.crop(((w - s) // 2, 0, (w - s) // 2 + s, s))
    im = im.resize((200, 200), Image.BOX)
    im = ImageEnhance.Color(im).enhance(color)
    im = ImageEnhance.Contrast(im).enhance(contrast)
    if sharpen:
        im = im.filter(ImageFilter.UnsharpMask(radius=1.2, percent=90, threshold=2))
    return im.quantize(colors=colors, method=Image.MEDIANCUT).convert('RGB')

src = r'D:\ultraroglike\assets\raw\ultra_taro_v4.png'
variants = [
    ('current', variant(src, 40, 1.06, 1.12, False)),
    ('flat24', variant(src, 24, 1.12, 1.18, False)),
    ('sharp32', variant(src, 32, 1.10, 1.15, True)),
    ('sharp24', variant(src, 24, 1.15, 1.20, True)),
]
tiga = Image.open(r'D:\ultraroglike\assets\art\tiga_multi.png').convert('RGB')
W = 4 * 210 + 210
sheet = Image.new('RGB', (W, 240), (20, 22, 28))
d = ImageDraw.Draw(sheet)
for i, (name, im) in enumerate(variants):
    sheet.paste(im, (i * 210 + 5, 30))
    d.text((i * 210 + 5, 8), name, fill=(240, 220, 140))
sheet.paste(tiga, (4 * 210 + 5, 30))
d.text((4 * 210 + 5, 8), 'tiga', fill=(240, 220, 140))
sheet.save(r'D:\ultraroglike\assets\raw\_variant_test.png')
print('ok')
