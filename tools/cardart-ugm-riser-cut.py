"""Riser Gun (Laser-Gun.jpg 250×188) 手工多边形抠图 + 保守放大。
仅用 PIL/NumPy；不做生成式补全。轮廓按官方低清道具照逐点描出（5× 视图坐标 /5）。
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
import numpy as np

ROOT = Path(r"D:\ultraroglike")
REF = ROOT / "assets/ref/cardart-ugm-unblock"
OUT = ROOT / "assets/raw/cardart-ugm-unblock"
OUT.mkdir(parents=True, exist_ok=True)
SCALE = 5

# 主轮廓（含枪管、扳机护圈、后部、顶部圆钮）——顺时针
MAIN = [
    (204, 24), (207, 30), (203, 37), (196, 41),
    (186, 44), (177, 48), (172, 52), (168, 57),
    (160, 61), (150, 65), (140, 68),
    (130, 72), (120, 76), (112, 79),
    (104, 82), (101, 88), (101, 95), (104, 101), (110, 107), (118, 111), (126, 111), (133, 108), (139, 103), (142, 96), (141, 89), (138, 84), (133, 81), (126, 79),
    (118, 80), (108, 82), (100, 84),
    (92, 88), (84, 92), (76, 95), (68, 98), (60, 101),
    (54, 105), (48, 110), (43, 117), (36, 121), (30, 121), (26, 117), (25, 111), (28, 105), (33, 101), (39, 99),
    (44, 96), (46, 92), (50, 89),
    (53, 88), (54, 85), (58, 83), (64, 83), (69, 84), (72, 86), (73, 89),
    (78, 89), (84, 86), (88, 83),
    (94, 79), (100, 76), (106, 72), (112, 68), (119, 64), (127, 60), (135, 56), (143, 52), (150, 48), (156, 44), (162, 41), (168, 39), (173, 41), (178, 38), (184, 34), (190, 31), (196, 28), (200, 25),
]
# 握把（并集）
GRIP = [
    (82, 102), (86, 99), (96, 97), (106, 96), (114, 98), (117, 102), (113, 108), (115, 112), (120, 124), (125, 138), (131, 147), (137, 151), (136, 155), (130, 157), (122, 160), (112, 162), (104, 161), (99, 156), (96, 148), (92, 137), (88, 125), (84, 112),
]


def build_mask(scale=SCALE, blur=3.2):
    w, h = 250 * scale, 188 * scale
    m = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(m)
    for poly in (MAIN, GRIP):
        d.polygon([(int(x * scale), int(y * scale)) for x, y in poly], fill=255)
    m = m.filter(ImageFilter.GaussianBlur(radius=blur))
    return m


def make_cutout():
    im = Image.open(REF / "Laser-Gun.jpg").convert("RGB")
    z = im.resize((250 * SCALE, 188 * SCALE), Image.LANCZOS)
    m = build_mask()
    arr = np.asarray(z).astype(np.float32) / 255.0
    a = np.asarray(m).astype(np.float32) / 255.0
    rgba = np.dstack([arr, a[..., None]])
    out = Image.fromarray((np.clip(rgba, 0, 1) * 255).astype(np.uint8), "RGBA")
    # crop to alpha bbox with small margin
    xs = np.where(a.max(axis=0) > 0.02)[0]
    ys = np.where(a.max(axis=1) > 0.02)[0]
    pad = 8
    box = (max(0, xs.min() - pad), max(0, ys.min() - pad), min(out.width, xs.max() + 1 + pad), min(out.height, ys.max() + 1 + pad))
    out = out.crop(box)
    return out, box, z, m


def overlay():
    """Polygon overlay on enhanced 5x view for checking."""
    im = Image.open(REF / "Laser-Gun.jpg").convert("RGB")
    z = im.resize((250 * SCALE, 188 * SCALE), Image.LANCZOS)
    z = Image.eval(z, lambda v: min(255, int(v * 1.12)))
    d = ImageDraw.Draw(z)
    for poly, col in ((MAIN, (255, 60, 60)), (GRIP, (60, 255, 120))):
        pts = [(int(x * SCALE), int(y * SCALE)) for x, y in poly]
        d.line(pts + [pts[0]], fill=col, width=3)
        for p in pts:
            d.ellipse((p[0] - 4, p[1] - 4, p[0] + 4, p[1] + 4), fill=col)
    z.save(REF / "_cut_overlay.png")


def preview():
    cut, box, z, m = make_cutout()
    cut.save(OUT / "cut_riser.png")
    # composite on dark at 2x of original scale
    bg = Image.new("RGBA", (cut.width + 80, cut.height + 80), (16, 24, 40, 255))
    bg.alpha_composite(cut, (40, 40))
    bg.convert("RGB").save(OUT / "_cut_preview.png")
    # 转 -24°（顺时针）让枪身近水平、枪口朝右；用于卡面构图（同一官方本体，仅旋转）
    rot = cut.rotate(-24, expand=True, resample=Image.BICUBIC)
    a = np.asarray(rot)[..., 3]
    xs = np.where(a.max(axis=0) > 30)[0]
    ys = np.where(a.max(axis=1) > 30)[0]
    rot = rot.crop((int(xs.min()) - 6, int(ys.min()) - 6, int(xs.max()) + 7, int(ys.max()) + 7))
    rot.save(OUT / "cut_riser_rot.png")
    # muzzle point = rightmost alpha column centroid
    ar = np.asarray(rot)[..., 3]
    xr = np.where(ar.max(axis=0) > 40)[0].max()
    yy = np.where(ar[:, xr] > 40)[0]
    print("rot cut", rot.size, "muzzle(cut coords)", xr, float(yy.mean()))
    print("cut bbox", box, "size", cut.size)


if __name__ == "__main__":
    overlay()
    preview()
