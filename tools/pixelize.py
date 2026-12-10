"""把 assets/art 里的立绘统一转成像素风；原图备份到 assets/art_hd。"""
from PIL import Image, ImageEnhance
import os
import shutil
import sys

SRC = r"D:\ultraroglike\assets\art"
BAK = r"D:\ultraroglike\assets\art_hd"
TARGET_H = 200
COLORS = 40


def pixelize(path, out):
    im = Image.open(path).convert("RGB")
    w = max(1, round(im.width * TARGET_H / im.height))
    small = im.resize((w, TARGET_H), Image.BOX)
    small = ImageEnhance.Color(small).enhance(1.12)
    small = ImageEnhance.Contrast(small).enhance(1.06)
    q = small.quantize(colors=COLORS, method=Image.MEDIANCUT).convert("RGB")
    q.save(out, "PNG")


def main():
    os.makedirs(BAK, exist_ok=True)
    files = sorted(f for f in os.listdir(SRC) if f.lower().endswith(".png"))
    if len(sys.argv) > 1:
        files = sys.argv[1:]
    for f in files:
        src = os.path.join(SRC, f)
        if not os.path.exists(os.path.join(BAK, f)):
            shutil.copy2(src, os.path.join(BAK, f))
        pixelize(os.path.join(BAK, f), src)
        print("pixel", f, Image.open(src).size)


if __name__ == "__main__":
    main()
