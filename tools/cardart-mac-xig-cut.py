"""MAC+XIG（第二波 B 组）：从官方来源图片抠出机体本体（只做阈值/连通域/填洞/收边羽化，不重绘）。

参考来源（开发期临时文件，存 assets/ref/cardart-mac-xig/，完成后删除）：
- XIG Fighter EX：Bandai「ウルトライドクロニクル XIGファイターEX & SGセット」官方新闻稿商品图 bing/xigex_01.jpg
  （atpress 430527 img_430527_4.jpg，1200×1200；©円谷プロ）
- XIG Adventure：Bandai ポピニカ コンテナビークル CV-10 シグアドベンチャー 官方玩具实拍 omocha/gaia0143.jpg
  （omochagura 收藏资料站；官方商品实拍）
- セイレーン7500：Bandai ポピニカ コンテナビークル CV-11 セイレーン7500 官方玩具实拍 omocha/gaia0158.jpg
- マッキー2号：Bandai「究極円谷超兵器 壱ノ陣 マッキー2号」官方目录商品图 bandai_chogeki_4.jpg（560×560）
- マッキー3号：タカトク Zキャラクター マッキー3号 官方合金玩具实拍 bing/mackie3_01.jpg（1500×1500）
- マッキー1号：タカトク Zキャラクター マッキー1号 官方合金玩具实拍 bing/mackie1_01.jpg（1500×1500）

用法：python tools/cardart-mac-xig-cut.py [--only name]
输出 RGBA 抠图与预览到 assets/raw/cardart-mac-xig/。
"""
import os
import sys
from collections import deque

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = r"D:\ultraroglike"
REF = os.path.join(ROOT, "assets", "ref", "cardart-mac-xig")
RAW = os.path.join(ROOT, "assets", "raw", "cardart-mac-xig")


def fill_holes(m, max_area=None):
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


def rect_mask(shape, x0, y0, x1, y1):
    m = np.zeros(shape, bool)
    m[y0:y1, x0:x1] = True
    return m


def poly_mask(shape, pts):
    m = Image.new("L", (shape[1], shape[0]), 0)
    ImageDraw.Draw(m).polygon([(float(x), float(y)) for x, y in pts], fill=255)
    return np.asarray(m) > 128


def load(name):
    im = Image.open(os.path.join(REF, name)).convert("RGB")
    arr = np.asarray(im).astype(np.float32)
    return im, arr


def color_diff_mask(name, thr=20, sat_t=100, margin=18, roi=None, max_area=None, min_comp=400):
    """按行 Background（左右边缘中值）做颜色差 + 高饱和判定，ROI 限定；返回 (im, mask, info)。"""
    im, arr = load(name)
    h, w, _ = arr.shape
    strip = np.concatenate([arr[:, :margin, :], arr[:, w - margin:, :]], axis=1)
    bg = np.median(strip, axis=1)[:, None, :]
    diff = np.max(np.abs(arr - bg), axis=2)
    mx = arr.max(axis=2)
    mn = arr.min(axis=2)
    sat = mx - mn
    m = (diff > thr) | (sat > sat_t)
    if roi is not None:
        m &= roi
    m, info = keep_components(m, min_comp)
    return im, arr, m, info, max_area


def make_cutout(name, mask, erode=True, blur=0.8, pad=3, fill_max=None, close=True):
    im, arr = load(name)
    m = fill_holes(mask, fill_max)
    mb = Image.fromarray((m * 255).astype(np.uint8), "L")
    if close:
        mb = mb.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))
    if erode:
        mb = mb.filter(ImageFilter.MinFilter(3))
    alpha = np.asarray(mb.filter(ImageFilter.GaussianBlur(blur))).astype(np.float32) / 255.0
    ys, xs = np.nonzero(alpha > 0.02)
    x0 = max(0, int(xs.min()) - pad)
    x1 = min(arr.shape[1], int(xs.max()) + 1 + pad)
    y0 = max(0, int(ys.min()) - pad)
    y1 = min(arr.shape[0], int(ys.max()) + 1 + pad)
    rgba = np.dstack([np.asarray(im), (alpha * 255).astype(np.uint8)])[y0:y1, x0:x1]
    return Image.fromarray(rgba, "RGBA"), (x0, y0, x1, y1)


def preview(cut, path, bg=(20, 28, 56)):
    w, h = cut.size
    canvas = Image.new("RGB", (w + 24, h + 24), bg)
    canvas.paste(cut, (12, 12), cut)
    canvas.save(os.path.join(RAW, path))


def extract_all(only=None, save=True):
    cuts, meta = {}, {}

    def want(k):
        return (not only) or (k in only)

    # 1) XIG Fighter EX：官方新闻稿商品图（白→浅灰背景上的深灰机体）
    if want("xigex"):
        im, arr = load("bing/xigex_01.jpg")
        h, w, _ = arr.shape
        roi = rect_mask((h, w), 10, 120, w - 10, 1145)   # 去掉底部 ©円谷プロ
        _, _, m, info, _ = color_diff_mask("bing/xigex_01.jpg", thr=24, sat_t=38, margin=24, roi=roi, min_comp=800)
        print("xigex comps", info[:6])
        cut, bbox = make_cutout("bing/xigex_01.jpg", m)
        cuts["xigex"] = cut
        meta["xigex"] = bbox

    # 2) XIG Adventure（コンテナ/ビークルモード）：官方 CV-10 玩具实拍（白底、无地面重影的那张）
    if want("adventure"):
        im, arr = load("omocha/gaia0137.jpg")
        h, w, _ = arr.shape
        roi = rect_mask((h, w), 5, 5, w - 5, h - 5)
        _, _, m, info, _ = color_diff_mask("omocha/gaia0137.jpg", thr=18, sat_t=26, margin=14, roi=roi, min_comp=500)
        print("adventure comps", info[:6])
        cut, bbox = make_cutout("omocha/gaia0137.jpg", m, fill_max=6000)
        cuts["adventure"] = cut
        meta["adventure"] = bbox

    # 3) セイレーン7500：官方 CV-11 玩具实拍
    if want("siren"):
        im, arr = load("omocha/gaia0158.jpg")
        h, w, _ = arr.shape
        # 手工 ROI 贴合艇身，排除底部与两侧的柔光地面投影；再用颜色差 + 高饱和取机体
        siren_poly = [(505, 38), (595, 38), (600, 100), (660, 100), (720, 125), (748, 165), (756, 235), (750, 270),
                      (800, 320), (838, 355), (838, 420), (812, 432), (812, 470), (800, 532), (720, 535), (645, 520),
                      (630, 470), (600, 455), (540, 450), (460, 452), (330, 460), (235, 470), (170, 490), (118, 490),
                      (110, 460), (112, 410), (140, 390), (155, 330), (190, 300), (230, 285), (238, 262), (255, 225),
                      (330, 180), (420, 162), (488, 150), (503, 130), (505, 95)]
        im2, arr2 = load("omocha/gaia0158.jpg")
        strip = np.concatenate([arr2[:, :16, :], arr2[:, w - 16:, :]], axis=1)
        bg = np.median(strip, axis=1)[:, None, :]
        luma = 0.299 * arr2[..., 0] + 0.587 * arr2[..., 1] + 0.114 * arr2[..., 2]
        sat = arr2.max(axis=2) - arr2.min(axis=2)
        diff = np.max(np.abs(arr2 - bg), axis=2)
        m = ((diff > 16) | (sat > 28)) & poly_mask((h, w), siren_poly)
        m &= ~((sat < 22) & (luma > 160))
        m, info = keep_components(m, 500)
        print("siren comps", info[:6])
        cut, bbox = make_cutout("omocha/gaia0158.jpg", m, fill_max=600)
        cuts["siren"] = cut
        meta["siren"] = bbox

    # 4) マッキー2号：Bandai 官方目录商品图（白底俯视）
    if want("mackie2"):
        im, arr = load("bandai_chogeki_4.jpg")
        h, w, _ = arr.shape
        roi = rect_mask((h, w), 5, 5, w - 5, h - 5)
        _, _, m, info, _ = color_diff_mask("bandai_chogeki_4.jpg", thr=22, sat_t=30, margin=14, roi=roi, min_comp=400)
        print("mackie2 comps", info[:6])
        cut, bbox = make_cutout("bandai_chogeki_4.jpg", m)
        cuts["mackie2"] = cut
        meta["mackie2"] = bbox

    # 5) マッキー3号：タカトク官方合金玩具实拍（灰渐变底）
    if want("mackie3"):
        im, arr = load("bing/mackie3_01.jpg")
        h, w, _ = arr.shape
        roi = rect_mask((h, w), 5, 5, w - 5, h - 5)
        _, _, m, info, _ = color_diff_mask("bing/mackie3_01.jpg", thr=13, sat_t=22, margin=30, roi=roi, min_comp=1200)
        print("mackie3 comps", info[:8])
        cut, bbox = make_cutout("bing/mackie3_01.jpg", m, fill_max=6000)
        cuts["mackie3"] = cut
        meta["mackie3"] = bbox

    # 6) マッキー1号：タカトク官方合金玩具实拍（灰渐变底）
    if want("mackie1"):
        im, arr = load("bing/mackie1_01.jpg")
        h, w, _ = arr.shape
        roi = rect_mask((h, w), 5, 5, w - 5, h - 5)
        _, _, m, info, _ = color_diff_mask("bing/mackie1_01.jpg", thr=13, sat_t=22, margin=30, roi=roi, min_comp=1200)
        print("mackie1 comps", info[:8])
        cut, bbox = make_cutout("bing/mackie1_01.jpg", m, fill_max=8000)
        cuts["mackie1"] = cut
        meta["mackie1"] = bbox

    if save:
        os.makedirs(RAW, exist_ok=True)
        for k, cut in cuts.items():
            cut.save(os.path.join(RAW, f"cut_{k}.png"))
            preview(cut, f"cut_{k}_prev.png")
            print(f"[cut] {k}: {cut.size} bbox={meta[k]}")
    return cuts, meta


if __name__ == "__main__":
    only = None
    if "--only" in sys.argv:
        only = sys.argv[sys.argv.index("--only") + 1].split(",")
    extract_all(only)
