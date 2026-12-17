"""把用户提供的盖亚/阿古茹、罗索/布鲁、哥莫拉角色图适配为图鉴立绘。

做法：
- 盖亚/阿古茹、罗索/布鲁是双人图：按构图裁成正方形，保留两人的头部与上半身；
- 哥莫拉是竖图：裁成上半身肖像，只压低过曝天空（保留原图构图与背景）；
- 沿用旧图鉴立绘的 BOX 缩小 + 轻度调色 + MEDIANCUT 量化（奥特曼 60 色、怪兽 40 色）。

源图放在 assets/ref/codex-characters/（用户提供；assets/ref 不入库）。
运行：python tools/codex-character-art.py
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets" / "ref" / "codex-characters"
ART = ROOT / "assets" / "art"
EVIDENCE = ROOT / "shots" / "codex-characters"


def finish(im, size, colors, color=1.12, contrast=1.06, brightness=1.0):
    im = im.convert("RGB").resize(size, Image.BOX)
    im = ImageEnhance.Color(im).enhance(color)
    im = ImageEnhance.Contrast(im).enhance(contrast)
    im = ImageEnhance.Brightness(im).enhance(brightness)
    return im.quantize(colors=colors, method=Image.MEDIANCUT).convert("RGB")


def make_duo(src_name, crop, out_name):
    im = Image.open(SRC / src_name).convert("RGB")
    if im.size != (2560, 1440) and im.size != (1728, 1080):
        raise SystemExit(f"{src_name} 尺寸变了：{im.size}，请复核裁切框")
    box = im.crop(crop)
    if box.width != box.height:
        raise SystemExit(f"{out_name} 的裁切框不是正方形：{crop}")
    out = finish(box, (200, 200), 60)
    out.save(ART / out_name, "PNG")
    return out


def make_gomora():
    im = Image.open(SRC / "gomora_src.png").convert("RGB")
    if im.size != (500, 841):
        raise SystemExit(f"gomora_src 尺寸变了：{im.size}，请复核裁切框")
    box = im.crop((0, 0, 500, 650))
    size = (154, 200)  # 500:650 -> 154:200，接近图鉴 146x186 框
    a = np.asarray(box.resize(size, Image.LANCZOS)).astype(np.float32)
    lum = a.mean(axis=2)
    # 过曝天空/地面：只压缩亮部，保留怪兽中间的粉灰；不做换背景或暗角，避免把原图改得不像
    gain = np.ones_like(lum)
    over = lum > 150
    gain[over] = (150 + (lum[over] - 150) * 0.35) / lum[over]
    a = a * gain[:, :, None]
    return finish(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), size, 40, color=1.15, contrast=1.16)


def main():
    EVIDENCE.mkdir(parents=True, exist_ok=True)
    gaia = make_duo("gaia_agul_src.png", (470, 0, 1750, 1280), "ultra_gaia_agul.png")
    rosso = make_duo("rosso_blu_src.png", (335, 0, 1415, 1080), "ultra_rosso_blu.png")
    gomora = make_gomora()
    gomora.save(ART / "gomora.png", "PNG")

    # 对比图：左侧源图，中间新图鉴立绘，右侧放入 146x186 图鉴框的预览
    entries = [
        ("盖亚 & 阿古茹", "gaia_agul_src.png", gaia, "ultra_gaia_agul.png", (470, 0, 1750, 1280)),
        ("罗索 & 布鲁", "rosso_blu_src.png", rosso, "ultra_rosso_blu.png", (335, 0, 1415, 1080)),
        ("哥莫拉", "gomora_src.png", gomora, "gomora.png", (0, 0, 500, 650)),
    ]
    sheet = Image.new("RGB", (690, 3 * 240 + 20), (10, 12, 18))
    d = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype("C:/Windows/Fonts/msyh.ttc", 13)
    except OSError:
        font = ImageFont.load_default()
    for row, (label, src_name, final, out_name, crop) in enumerate(entries):
        src = Image.open(SRC / src_name).convert("RGB").crop(crop)
        y = 15 + row * 240
        d.text((15, y), f"{label}  |  {out_name}  {final.size[0]}x{final.size[1]}  colors={len(final.getcolors(100000))}", fill=(240, 214, 140), font=font)
        sw = int(src.width * 200 / src.height)
        sheet.paste(src.resize((sw, 200), Image.LANCZOS), (15, y + 20))
        sheet.paste(final, (260, y + 20))
        frame = Image.new("RGB", (146, 186), (14, 18, 26))
        if final.width == final.height:
            thumb = final.resize((146, 146), Image.LANCZOS)
            frame.paste(thumb, (0, 20))
        else:
            s = min(146 / final.width, 186 / final.height)
            thumb = final.resize((int(final.width * s), int(final.height * s)), Image.LANCZOS)
            frame.paste(thumb, ((146 - thumb.width) // 2, (186 - thumb.height) // 2))
        sheet.paste(frame, (500, y + 27))
    sheet.save(EVIDENCE / "compare_characters.png", "PNG")
    for label, out in [("gaia", gaia), ("rosso", rosso), ("gomora", gomora)]:
        print("[final]", label, out.size, "RGB", "colors", len(out.getcolors(100000)))


if __name__ == "__main__":
    main()
