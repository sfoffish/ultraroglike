"""从原剧照生成风森正辉近景卡面；水印区域从 y=396 起，完全不采样。"""
from pathlib import Path

from PIL import Image, ImageEnhance, ImageFilter, ImageOps

assets = Path(__file__).resolve().parents[1] / 'assets'
source = assets / 'ref' / 'host_kazamori_masaki_2.jpg'
with Image.open(source) as still:
    if still.size != (640, 480):
        raise ValueError('剧照尺寸已变化，请重新确认裁切范围')
    portrait = still.convert('RGB').crop((61, 0, 613, 389))

portrait = ImageOps.autocontrast(portrait, cutoff=(0.2, 0.1), preserve_tone=True)
portrait = ImageEnhance.Color(portrait).enhance(1.08)
hd = portrait.resize((640, 451), Image.Resampling.LANCZOS)
hd = hd.filter(ImageFilter.UnsharpMask(radius=1.6, percent=75, threshold=4))
small = hd.resize((284, 200), Image.Resampling.BOX)
small = ImageEnhance.Color(small).enhance(1.12)
small = ImageEnhance.Contrast(small).enhance(1.06)
small = small.quantize(colors=40, method=Image.Quantize.MEDIANCUT).convert('RGB')
for folder, image in [('art_hd', hd), ('art', small)]:
    dest = assets / folder / 'kazamori_masaki.png'
    dest.parent.mkdir(exist_ok=True)
    image.save(dest)
    print(folder, image.size, len(image.getcolors(640 * 451)))
