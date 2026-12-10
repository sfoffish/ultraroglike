"""生成 UI 背景：官方场景图 + 已生成的废墟城市。"""
from PIL import Image, ImageFilter, ImageEnhance, ImageOps
import os

OUT = r"D:\ultraroglike\assets\bg"
REF = r"D:\ultraroglike\assets\ref"
RAW = r"D:\ultraroglike\assets\raw"
os.makedirs(OUT, exist_ok=True)
W, H = 1600, 900


def cover(im, w=W, h=H, centering=(0.5, 0.45)):
    return ImageOps.fit(im.convert("RGB"), (w, h), Image.LANCZOS, centering=centering)


def grade(im, blur=0, bright=1.0, color=1.0, tint=None):
    if blur:
        im = im.filter(ImageFilter.GaussianBlur(blur))
    im = ImageEnhance.Brightness(im).enhance(bright)
    im = ImageEnhance.Color(im).enhance(color)
    if tint:
        overlay = Image.new("RGB", im.size, tint)
        im = Image.blend(im, overlay, 0.12)
    return im


def save(im, name):
    im.save(os.path.join(OUT, name), "JPEG", quality=88)
    print(name, im.size)


# 战斗：废墟城市（AI 生成）
save(grade(cover(Image.open(os.path.join(RAW, "bg_battle.png"))), bright=0.95), "battle.jpg")
# 地图：同一张，水平翻转做出区分
save(grade(ImageOps.mirror(cover(Image.open(os.path.join(RAW, "bg_battle.png")))), bright=0.9), "city.jpg")
# 整备：GUTS 机库
save(grade(cover(Image.open(os.path.join(RAW, "bg_hangar.png")), centering=(0.5, 0.55)), blur=1, bright=0.85), "hangar.jpg")
# 指挥室：GUTS 作战室
save(grade(cover(Image.open(os.path.join(RAW, "bg_command.png"))), blur=1, bright=0.9), "command.jpg")
# 结局：露露耶遗迹海面
save(grade(cover(Image.open(os.path.join(RAW, "bg_ruins.png"))), blur=1, bright=0.95), "ruins.jpg")
