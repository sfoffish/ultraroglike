"""HAWK-B1：从官方商品图抠出机体本体（只做阈值/连通域/洞填充/边缘羽化，不重绘、不改结构）。

参考来源（全部为开发期临时文件，存 assets/ref/cardart-hawk/，完成后删除）：
- bandai_alpha_155.jpg  Bandai Hobby 01_1090 商品图：ウルトラホーク1号 合体状态（全机 1200px）
- bandai_alpha_153.jpg  Bandai Hobby 01_1090 商品图：α/β/γ 三机分离展示（全机 1200px）
- bandai_hawk2_153.jpg  Bandai Hobby 01_786 商品图：ウルトラホーク2号 侧面（1200px，黑底）
- bandai_hawk3_153.jpg  Bandai Hobby 01_827 商品图：ウルトラホーク3号 前 3/4（1200px）
- bandai_hawk3_156.jpg  Bandai Hobby 01_827 商品图：ウルトラホーク3号 机腹（可见导弹炮，1200px）

用法：python tools/cardart-hawk-cut.py [--only name]   # 输出 RGBA 抠图与预览到 assets/raw/cardart-hawk/
"""
import os
import sys
from collections import deque

import numpy as np
from PIL import Image, ImageFilter

ROOT = r"D:\ultraroglike"
REF_DIR = os.path.join(ROOT, "assets", "ref", "cardart-hawk")
RAW_DIR = os.path.join(ROOT, "assets", "raw", "cardart-hawk")


def fill_holes(m, max_area=None):
    """把被机体包围的封闭背景孔洞并入掩码（深色涂装/座舱/缝隙处阈值会漏检）。

    max_area 不为空时只填面积 <= max_area 的孔洞（用于保留“ booster 与机身之间真实镂空”）。"""
    h, w = m.shape
    inv = ~m
    seen = np.zeros((h, w), dtype=bool)
    dq = deque()
    for x in range(w):
        for y in (0, h - 1):
            if inv[y, x] and not seen[y, x]:
                seen[y, x] = True
                dq.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if inv[y, x] and not seen[y, x]:
                seen[y, x] = True
                dq.append((y, x))
    while dq:
        cy, cx = dq.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and inv[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True
                dq.append((ny, nx))
    hole = inv & ~seen
    if max_area is None:
        return m | hole
    # 只填小孔
    keep = np.zeros((h, w), dtype=bool)
    lab = np.zeros((h, w), dtype=np.int32)
    cur = 0
    for y in range(h):
        for x in np.nonzero(hole[y])[0]:
            if lab[y, x]:
                continue
            cur += 1
            q = deque([(y, int(x))])
            lab[y, x] = cur
            pts = []
            while q:
                cy, cx = q.popleft()
                pts.append((cy, cx))
                for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                    if 0 <= ny < h and 0 <= nx < w and hole[ny, nx] and not lab[ny, nx]:
                        lab[ny, nx] = cur
                        q.append((ny, nx))
            if len(pts) <= max_area:
                for py, px in pts:
                    keep[py, px] = True
    return m | keep


def keep_components(m, min_size):
    """只保留面积 >= min_size 的连通域。"""
    h, w = m.shape
    lab = np.zeros((h, w), dtype=np.int32)
    keep = np.zeros((h, w), dtype=bool)
    info = []
    cur = 0
    for y in range(h):
        for x in np.nonzero(m[y])[0]:
            if lab[y, x]:
                continue
            cur += 1
            q = deque([(y, int(x))])
            lab[y, x] = cur
            pts = []
            x0 = x1 = x
            y0 = y1 = y
            while q:
                cy, cx = q.popleft()
                pts.append((cy, cx))
                if cx < x0: x0 = cx
                if cx > x1: x1 = cx
                if cy < y0: y0 = cy
                if cy > y1: y1 = cy
                for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                    if 0 <= ny < h and 0 <= nx < w and m[ny, nx] and not lab[ny, nx]:
                        lab[ny, nx] = cur
                        q.append((ny, nx))
            if len(pts) >= min_size:
                for py, px in pts:
                    keep[py, px] = True
                info.append((len(pts), x0, y0, x1, y1))
    info.sort(reverse=True)
    return keep, info


def adaptive_mask(name, thr, margin=20):
    """按行取左右边缘中值当背景亮度，机体=明显亮于本行背景（商品图背景为纵向渐变/暗纹理）。"""
    im = Image.open(os.path.join(REF_DIR, name)).convert("RGB")
    arr = np.asarray(im).astype(np.float32)
    mx = arr.max(axis=2)
    strip = np.concatenate([mx[:, :margin], mx[:, -margin:]], axis=1)
    bg = np.median(strip, axis=1)[:, None]
    return im, arr, (mx - bg) > thr


def union_mask(name, thr=28, sat_t=45, dark_t=55, margin=20, dk=7):
    """灰底商品图用：亮度明显高于本行背景 或 高饱和（红/蓝/黄涂装） 或 与机体相邻的暗部（黑舱/黑条/阴影）。

    展示架的透明底与深蓝灰底座饱和度低、亮度中等，不会被高饱和/亮度条件选中；
    暗部条件只扩展到与机体核心区相邻 3px 内，避免把底座暗面整块带入。
    """
    im = Image.open(os.path.join(REF_DIR, name)).convert("RGB")
    arr = np.asarray(im).astype(np.float32)
    mx = arr.max(axis=2)
    mn = arr.min(axis=2)
    strip = np.concatenate([mx[:, :margin], mx[:, -margin:]], axis=1)
    bg = np.median(strip, axis=1)[:, None]
    core = ((mx - bg) > thr) | ((mx - mn) > sat_t)
    core_img = Image.fromarray((core * 255).astype(np.uint8), "L").filter(ImageFilter.MaxFilter(dk))
    near = np.asarray(core_img) > 128
    dark = (mx < dark_t) & near
    return im, arr, core | dark


def rect_mask(shape, x0, y0, x1, y1):
    m = np.zeros(shape, bool)
    m[y0:y1, x0:x1] = True
    return m


def make_cutout(name, mask, erode=True, blur=0.8, pad=3, fill_max=None):
    im = Image.open(os.path.join(REF_DIR, name)).convert("RGB")
    arr = np.asarray(im)
    m = fill_holes(mask, fill_max)
    mb = Image.fromarray((m * 255).astype(np.uint8), "L")
    mb = mb.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))
    if erode:
        mb = mb.filter(ImageFilter.MinFilter(3))
    alpha = np.asarray(mb.filter(ImageFilter.GaussianBlur(blur))).astype(np.float32) / 255.0
    ys, xs = np.nonzero(alpha > 0.02)
    x0 = max(0, int(xs.min()) - pad)
    x1 = min(arr.shape[1], int(xs.max()) + 1 + pad)
    y0 = max(0, int(ys.min()) - pad)
    y1 = min(arr.shape[0], int(ys.max()) + 1 + pad)
    rgba = np.dstack([arr, (alpha * 255).astype(np.uint8)])[y0:y1, x0:x1]
    return Image.fromarray(rgba, "RGBA"), (x0, y0, x1, y1)


# ---------------------------------------------------------------- 各机体定义
def extract_all(only=None, save=True):
    cuts = {}
    meta = {}

    def want(k):
        return (not only) or (k in only)

    # 1) 奥特飞鹰一号（合体） Bandai 01_1090 商品图（bandai_alpha_155.jpg）
    if want("hawk1"):
        _, _, base = union_mask("bandai_alpha_155.jpg")
        roi = rect_mask(base.shape, 60, 55, 1125, 745)
        m, info = keep_components(base & roi, 600)
        print("hawk1 comps", info[:8])
        cut, bbox = make_cutout("bandai_alpha_155.jpg", m)
        cuts["hawk1"] = cut
        meta["hawk1"] = bbox

    if any(want(k) for k in ("alpha", "beta", "gamma")):
        _, _, base = union_mask("bandai_alpha_153.jpg")
        Y, X = np.mgrid[0:base.shape[0], 0:base.shape[1]]

    # 2) α号（UH-001-1，中央胴体部）——三机分离图；排除 γ 区域与 β 区域
    if want("alpha"):
        roi = rect_mask(base.shape, 95, 170, 1090, 705)
        roi &= ~((X <= 735) & (Y <= 438)) & ~((X >= 520) & (Y >= 548))
        m, info = keep_components(base & roi, 700)
        print("alpha comps", info[:8])
        cut, bbox = make_cutout("bandai_alpha_153.jpg", m)
        cuts["alpha"] = cut
        meta["alpha"] = bbox

    # 3) β号（UH-001-2，双三角前翼部）
    if want("beta"):
        roi = rect_mask(base.shape, 525, 548, 1025, 775)
        m, info = keep_components(base & roi, 400)
        # 机头座舱（深蓝）与白色框在联动阈值下漏检：只在机头小范围补一次颜色差阈值
        at = np.asarray(Image.open(os.path.join(REF_DIR, "bandai_alpha_153.jpg")).convert("RGB")).astype(np.float32)
        strip = np.concatenate([at[:, :20], at[:, -20:]], axis=1)
        bgv = np.median(strip, axis=1)[:, None, :]
        diff = np.max(np.abs(at - bgv), axis=2)
        nose = rect_mask(at.shape[:2], 532, 658, 640, 722) & (diff > 28)
        m = (m | nose)
        m, info = keep_components(m, 400)
        # 机头后上方残留的展示架深色底座：机头在 x<575 处从 y≈685 才开始，上方一抹深色不是机体
        m[548:666, 528:575] = False
        print("beta comps", info[:8])
        cut, bbox = make_cutout("bandai_alpha_153.jpg", m)
        cuts["beta"] = cut
        meta["beta"] = bbox

    # 4) γ号（UH-001-3，主翼部）
    if want("gamma"):
        roi = rect_mask(base.shape, 150, 170, 735, 446)
        m, info = keep_components(base & roi, 400)
        print("gamma comps", info[:8])
        cut, bbox = make_cutout("bandai_alpha_153.jpg", m)
        cuts["gamma"] = cut
        meta["gamma"] = bbox

    # 5) 奥特飞鹰二号（UH-002）Bandai 01_786 商品图，黑底侧视
    if want("hawk2"):
        im = Image.open(os.path.join(REF_DIR, "bandai_hawk2_153.jpg")).convert("RGB")
        arr = np.asarray(im).astype(np.float32)
        mx = arr.max(axis=2)
        m = (mx > 24) & rect_mask(mx.shape, 60, 400, 1160, 800)
        m, info = keep_components(m, 400)
        print("hawk2 comps", info[:8])
        # 上方助推器与机身之间是真实镂空（约 5200px），不能当作内部孔洞填掉；只填小孔
        cut, bbox = make_cutout("bandai_hawk2_153.jpg", m, fill_max=1200)
        cuts["hawk2"] = cut
        meta["hawk2"] = bbox

    # 6) 奥特飞鹰三号（UH-3）Bandai 01_827 商品图，前 3/4（含展示架，按 y<=732 裁掉支架）
    if want("hawk3"):
        _, _, base = adaptive_mask("bandai_hawk3_153.jpg", 45)
        roi = rect_mask(base.shape, 240, 160, 980, 732)
        m, info = keep_components(base & roi, 500)
        print("hawk3 comps", info[:8])
        cut, bbox = make_cutout("bandai_hawk3_153.jpg", m)
        cuts["hawk3"] = cut
        meta["hawk3"] = bbox

    # 7) 奥特飞鹰三号 机腹（导弹炮可见）Bandai 01_827 商品图（bandai_hawk3_156.jpg）
    if want("hawk3u"):
        _, _, base = adaptive_mask("bandai_hawk3_156.jpg", 45)
        roi = rect_mask(base.shape, 280, 180, 980, 970)
        m, info = keep_components(base & roi, 500)
        print("hawk3u comps", info[:8])
        cut, bbox = make_cutout("bandai_hawk3_156.jpg", m)
        cuts["hawk3u"] = cut
        meta["hawk3u"] = bbox

    if save:
        os.makedirs(RAW_DIR, exist_ok=True)
        for k, cut in cuts.items():
            cut.save(os.path.join(RAW_DIR, f"cut_{k}.png"))
            w, h = cut.size
            canvas = Image.new("RGB", (w + 24, h + 24), (20, 28, 56))
            canvas.paste(cut, (12, 12), cut)
            canvas.save(os.path.join(RAW_DIR, f"cut_{k}_prev.png"))
            print(f"[cut] {k}: {w}x{h} bbox={meta[k]}")
    return cuts, meta


if __name__ == "__main__":
    only = None
    if "--only" in sys.argv:
        only = sys.argv[sys.argv.index("--only") + 1].split(",")
    extract_all(only)
