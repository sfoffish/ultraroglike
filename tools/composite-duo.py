"""把两张半身像拼成双人同框图。"""
from PIL import Image, ImageFilter, ImageEnhance

def duo(a, b, out):
    bg = Image.open(r'D:\ultraroglike\assets\raw\ultra_zero_v4.png').convert('RGB')
    w, h = bg.size
    s = min(w, h)
    bg = bg.crop(((w - s) // 2, 0, (w - s) // 2 + s, s)).resize((1024, 1024), Image.LANCZOS)
    bg = bg.filter(ImageFilter.GaussianBlur(10))
    bg = ImageEnhance.Brightness(bg).enhance(0.5)

    def piece(path, size, x):
        im = Image.open(path).convert('RGB')
        w, h = im.size
        side = int(w * 0.62)
        im = im.crop(((w - side) // 2, 0, (w - side) // 2 + side, h))
        im = im.resize(size, Image.LANCZOS)
        return im, x

    left, lx = piece(a, (520, 940), 18)
    right, rx = piece(b, (520, 940), 486)
    canvas = bg.copy()
    canvas.paste(left, (lx, 20))
    canvas.paste(right, (rx, 20))
    canvas.save(out)
    print('saved', out)

duo(r'D:\ultraroglike\assets\raw\ultra_gaia_sv_v4.png', r'D:\ultraroglike\assets\raw\ultra_agul2_v4.png',
    r'D:\ultraroglike\assets\raw\ultra_gaia_agul_sv_v4.png')
duo(r'D:\ultraroglike\assets\raw\ultra_rosso_v4.png', r'D:\ultraroglike\assets\raw\ultra_blu_v4.png',
    r'D:\ultraroglike\assets\raw\ultra_rosso_blu_v4.png')
duo(r'D:\ultraroglike\assets\raw\ultra_ginga_v4.png', r'D:\ultraroglike\assets\raw\ultra_victory_v4.png',
    r'D:\ultraroglike\assets\raw\ultra_ginga_victory_duo_v4.png')
