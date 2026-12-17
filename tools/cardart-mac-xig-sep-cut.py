"""MAC+XIG（第二波 B 组补漏）：マッキー2号 α号 / β号 分离形态抠图。

官方来源：Fandom 收录的 MAC 页旧刊书页扫描（原刊名/年份/版权标注未能确认）
  File:MAC_IV.jpg（1652×1169，扫描页页码 11；Fandom 用户 Gabirurezende 2018-12-28 上传；`MAC_IV.png`）
  - 扫描页中部左：α号（长条红色机身/小翼/红色尾翼，银色座舱、MAC 字样）
  - 扫描页中部右：β号（两枚红/黑圆盘翼 + 中央机身）
  - 左下小图：分离后两机编队飞行（官方剧照扫描，仅作交叉核对）
  - 右侧摄影棚实拍有人物，不用。
交叉核对：File:MAC_III.jpg（扫描页页码 10；同批 2018-12-28 上传）有「マッキー2号」「本体と主翼の2つに分離」印刷文字与另一角度图。
注：原刊名/年份/版权未能确认；2023 年講談社MOOK《ウルトラメカ大全》晚于本扫描上传，已排除为其出处。
仅做阈值/连通域/填洞/收边，不重绘。输出 RGBA cut_m2alpha.png / cut_m2beta.png 到 assets/raw/cardart-mac-xig/。
"""
import os
from collections import deque

import numpy as np
from PIL import Image, ImageFilter

ROOT = r"D:\ultraroglike"
REF = os.path.join(ROOT, "assets", "ref", "cardart-mac-xig", "MAC_IV.png")
RAW = os.path.join(ROOT, "assets", "raw", "cardart-mac-xig")

ROIS = {
    "m2alpha": (235, 338, 610, 490),
    "m2beta": (585, 318, 1025, 585),
}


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
                x0 = min(x0, cx); x1 = max(x1, cx); y0 = min(y0, cy); y1 = max(y1, cy)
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


def fill_holes(m, max_area=None):
    h, w = m.shape
    inv = ~m
    seen = np.zeros((h, w), dtype=bool)
    dq = deque()
    for x in range(w):
        for y in (0, h - 1):
            if inv[y, x] and not seen[y, x]:
                seen[y, x] = True; dq.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if inv[y, x] and not seen[y, x]:
                seen[y, x] = True; dq.append((y, x))
    while dq:
        cy, cx = dq.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and inv[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True; dq.append((ny, nx))
    hole = inv & ~seen
    return m | hole


def extract(name, thr=18, sat_t=18, min_comp=3000, erode=True):
    im = Image.open(REF).convert("RGB")
    arr = np.asarray(im).astype(np.float32)
    x0, y0, x1, y1 = ROIS[name]
    r = arr[y0:y1, x0:x1]
    luma = 0.299 * r[..., 0] + 0.587 * r[..., 1] + 0.114 * r[..., 2]
    sat = r.max(axis=2) - r.min(axis=2)
    m = (luma > thr) | (sat > sat_t)
    m, info = keep_components(m, min_comp)
    print(name, "comps", info[:5])
    m = fill_holes(m)
    mb = Image.fromarray((m * 255).astype(np.uint8), "L")
    mb = mb.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))
    if erode:
        mb = mb.filter(ImageFilter.MinFilter(3))
    alpha = np.asarray(mb.filter(ImageFilter.GaussianBlur(0.7))).astype(np.float32) / 255.0
    ys, xs = np.nonzero(alpha > 0.03)
    bx0, bx1 = max(0, xs.min() - 3), min(r.shape[1], xs.max() + 4)
    by0, by1 = max(0, ys.min() - 3), min(r.shape[0], ys.max() + 4)
    rgba = np.dstack([r, alpha * 255]).astype(np.uint8)[by0:by1, bx0:bx1]
    cut = Image.fromarray(rgba, "RGBA")
    return cut, (x0 + bx0, y0 + by0, x0 + bx1, y0 + by1)


def main():
    os.makedirs(RAW, exist_ok=True)
    for name in ("m2alpha", "m2beta"):
        cut, bbox = extract(name)
        cut.save(os.path.join(RAW, f"cut_{name}.png"))
        # preview on mid-blue
        prev = Image.new("RGB", (cut.width + 24, cut.height + 24), (20, 35, 70))
        prev.paste(cut, (12, 12), cut)
        prev.save(os.path.join(RAW, f"cut_{name}_prev.png"))
        print("[cut]", name, cut.size, "bbox", bbox)


if __name__ == "__main__":
    main()
