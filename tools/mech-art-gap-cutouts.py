"""ART-MECH-GAP-01 · 从官方参考图只做「抠图」的脚本（不重绘任何机体像素）。

输入：assets/ref/mech-gap/ 下的官方参考（Bandai/Fandom 收录官方图/Popy/HMA/Fujimi 商品图等）
输出：assets/raw/mechgap/cut_<id>.png（RGBA 抠图，按原参考坐标）
      assets/raw/mechgap/cut_preview.png（检查用）

只做：透明图裁边 / 背景阈值 / GrabCut / 连通域 / 填洞 / 收边羽化 / 旋转。
不会生成或补画机体细节。
"""
import os
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

ROOT = Path(r"D:\ultraroglike")
REF = ROOT / "assets/ref/mech-gap"
RAW = ROOT / "assets/raw/mechgap"
SAMPLE = ROOT / "card_art_samples/mech-images"


def read_bgr(path, crops=None):
    """用 Pillow 读取（Fandom 的 .png 实际是 WebP，OpenCV 的 imread 不一定支持）。
    crops=(x0,y0,x1,y1) 先裁原图。返回 OpenCV 的 BGR uint8。"""
    rgb = np.asarray(Image.open(path).convert("RGB"))
    if crops:
        x0, y0, x1, y1 = crops
        rgb = rgb[y0:y1, x0:x1]
    return cv2.cvtColor(np.ascontiguousarray(rgb), cv2.COLOR_RGB2BGR)


def save_rgba(arr_rgb, alpha, out, bbox=None, pad=4):
    """arr_rgb uint8 HxWx3; alpha float 0..1 HxW."""
    ys, xs = np.nonzero(alpha > 0.02)
    if bbox is None:
        x0 = max(0, int(xs.min()) - pad); x1 = min(arr_rgb.shape[1], int(xs.max()) + 1 + pad)
        y0 = max(0, int(ys.min()) - pad); y1 = min(arr_rgb.shape[0], int(ys.max()) + 1 + pad)
        bbox = (x0, y0, x1, y1)
    x0, y0, x1, y1 = bbox
    rgba = np.dstack([arr_rgb[y0:y1, x0:x1], (np.clip(alpha[y0:y1, x0:x1], 0, 1) * 255).astype(np.uint8)])
    im = Image.fromarray(rgba, "RGBA")
    im.save(out)
    return im


def fill_holes(m, max_area=None):
    """填洞；max_area 不为 None 时只填面积不超过 max_area 的封闭洞
    （避免把机翼/尾环围住的大片真实背景当成机体像素）。"""
    if max_area is None:
        return ndimage.binary_fill_holes(m)
    inv = ~m
    lab, n = ndimage.label(inv)
    if n == 0:
        return m
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])))
    sizes = ndimage.sum(inv, lab, range(1, n + 1))
    out = m.copy()
    for i, s in enumerate(sizes, 1):
        if i not in border and s <= max_area:
            out |= (lab == i)
    return out


def largest_component(m, min_size=200):
    lab, n = ndimage.label(m)
    if n == 0:
        return m
    sizes = ndimage.sum(m, lab, range(1, n + 1))
    keep = np.zeros_like(m)
    for i, s in enumerate(sizes, 1):
        if s >= min_size:
            keep |= (lab == i)
    # 如果只有一个小块，保留最大块
    if not keep.any():
        i = int(np.argmax(sizes)) + 1
        keep = lab == i
    return keep


def refine_alpha(m, erode_px=1, blur=0.8, close=True):
    mb = Image.fromarray((m * 255).astype(np.uint8), "L")
    if close:
        mb = mb.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))
    if erode_px >= 1:
        for _ in range(erode_px):
            mb = mb.filter(ImageFilter.MinFilter(3))
    if blur > 0:
        mb = mb.filter(ImageFilter.GaussianBlur(blur))
    return np.asarray(mb).astype(np.float32) / 255.0


def cut_alpha(src, out, rotate=0, flip=False, min_alpha=16):
    im = Image.open(REF / src).convert("RGBA")
    if rotate:
        im = im.rotate(rotate, expand=True)
    if flip:
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    a = np.asarray(im).astype(np.float32)
    alpha = a[..., 3] / 255.0
    alpha[alpha * 255 < min_alpha] = 0
    rgb = a[..., :3].astype(np.uint8)
    # 对半透明像素用邻近纯色补边，避免缩小时黑边：直接保留原 RGB（官方透明图一般 RGB 已填好）
    cut = save_rgba(rgb, alpha, RAW / out)
    print(f"[alpha] {out}: {cut.size} src={src}")
    return cut


def grabcut_cut(src, out, rect, crops=None, iters=6, erode_px=1, blur=0.8, min_comp=300,
                gc_fg_mask=None, post_mask=None, max_hole=None):
    """rect=(x,y,w,h) 相对原图（或 crops 裁剪后坐标）。"""
    bgr = read_bgr(REF / src, crops)
    h, w = bgr.shape[:2]
    mask = np.zeros((h, w), np.uint8)
    bgd = np.zeros((1, 65), np.float64)
    fgd = np.zeros((1, 65), np.float64)
    if gc_fg_mask is not None:
        mask = gc_fg_mask.astype(np.uint8).copy()
        cv2.grabCut(bgr, mask, None, bgd, fgd, iters, cv2.GC_INIT_WITH_MASK)
    else:
        cv2.grabCut(bgr, mask, rect, bgd, fgd, iters, cv2.GC_INIT_WITH_RECT)
    m = (mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD)
    if post_mask is not None:
        m &= post_mask
    m = largest_component(m, min_comp)
    m = fill_holes(m, max_hole)
    alpha = refine_alpha(m, erode_px=erode_px, blur=blur)
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    cut = save_rgba(rgb, alpha, RAW / out)
    print(f"[grabcut] {out}: {cut.size}")
    return cut


def white_mask_cut(src, out, crop=None, white_thr=240, sat_t=18, guard=None, erode_px=1, blur=0.8,
                   iters=5, fg_sat=38, fg_dark=175, max_hole=None):
    """白底商品图：白/近白 + 低饱和的边界连通域为背景，其它先验为前景，再 GrabCut 精修。"""
    rgb = np.asarray(Image.open(REF / src).convert("RGB"))
    if crop:
        x0, y0, x1, y1 = crop
        rgb = rgb[y0:y1, x0:x1]
    h, w = rgb.shape[:2]
    mn = rgb.min(axis=2).astype(np.int16)
    sat = (rgb.max(axis=2).astype(np.int16) - mn)
    bglike = (mn >= white_thr) & (sat <= sat_t)
    # 与边界连通的 bglike 才是真背景（机体内部纯白不会被挖掉）
    lab, n = ndimage.label(bglike)
    border_labels = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])))
    border_labels.discard(0)
    bgconn = np.isin(lab, list(border_labels))
    gmask = np.full((h, w), cv2.GC_PR_FGD, np.uint8)
    gmask[bgconn] = cv2.GC_BGD
    strong = (sat >= fg_sat) | (mn <= fg_dark)
    gmask[strong & ~bgconn] = cv2.GC_FGD
    if guard is not None:
        g = np.zeros((h, w), bool)
        gx0, gy0, gx1, gy1 = guard
        g[gy0:gy1, gx0:gx1] = True
        gmask[g] = cv2.GC_BGD
    bgr = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)
    mask = gmask.copy()
    bgd = np.zeros((1, 65), np.float64)
    fgd = np.zeros((1, 65), np.float64)
    cv2.grabCut(bgr, mask, None, bgd, fgd, iters, cv2.GC_INIT_WITH_MASK)
    m = (mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD)
    if guard is not None:
        m &= ~g
    m = largest_component(m, 400)
    m = fill_holes(m, max_hole)
    alpha = refine_alpha(m, erode_px=erode_px, blur=blur)
    cut = save_rgba(rgb, alpha, RAW / out)
    print(f"[whitebg] {out}: {cut.size}")
    return cut


def atpress_cut(src, out):
    """@Press 828px 官方商品图（灰黑渐变底）；沿用 chester-card-art.py 的抠图口径：
    行边缘中值估计背景 → 颜色差阈值 → 连通域（>150）→ 填洞 → 收边羽化；排除底部版权字。"""
    im = Image.open(REF / src).convert("RGB")
    arr = np.asarray(im).astype(np.float32)
    h, w, _ = arr.shape
    strip = np.concatenate([arr[:, :14, :], arr[:, w - 14:, :]], axis=1)
    bg_row = np.median(strip, axis=1)[:, None, :]
    diff = np.max(np.abs(arr - bg_row), axis=2)
    mask = diff > 18
    mask[770:, :] = False
    # 四角/版权字区域排除
    mask[760:, :130] = False
    m = largest_component(mask, 150)
    m = fill_holes(m)
    alpha = refine_alpha(m, erode_px=1, blur=0.7)
    rgb = np.asarray(im).astype(np.uint8)
    cut = save_rgba(rgb, alpha, RAW / out)
    print(f"[atpress] {out}: {cut.size}")
    return cut


def build_cuts(only=None):
    RAW.mkdir(parents=True, exist_ok=True)

    def want(k):
        return (not only) or (k in only)

    # ---------- 官方透明图（Fandom 收录的官方渲染/设定透明图）
    alpha_srcs = {
        "mat_jiro": ("MAT_Gyro_Full.png", 0, False),
        "mat_airo1": ("MAT-ARROW1.png", 0, False),
        "mat_airo_space": ("SPACE-ARROW.png", 0, False),
        "mat_airo2": ("MAT-ARROW-2.png", 0, False),
        "tac_airo": ("TAC_Arrow.png", 0, False),
        "tac_space": ("TAC_Space.png", 0, False),
        "tac_eagle": ("TAC_Falcon.png", 90, False),   # 俯视图整体旋转 90° 便于 16:9 构图
        "zat_condor": ("Condor_1.png", 0, False),
        "zat_whale": ("Sky_Whale_HD_0001.png", 0, False),
        "mac_3": ("Maccy_3.png", -90, False),          # 官方透明渲染（俯视纵向 → 顺时针 90°）
        "mac_2": ("Maccy_2.png", 0, False),
        "mac_1": ("Maccy_1.png", 0, False),
        "xig_swordfish": ("Siren_7500.png", 0, False),
        "xig_fighter_ex": ("XIG_Fighter_EX.png", 0, False),
        "gan_wing": ("Gun_Winger.png", 0, False),
        "gan_loader": ("Gun_Loader.png", 0, False),
        "gan_booster": ("Gun_Booster.png", 0, False),
        "gan_strike_phoenix": ("Gun_Phoenix_Striker.png", 0, False),
        "sakomizu_cross": ("Gun_Crusader.png", 0, False),
        "sakomizu_phoenix": ("Gun_Phoenix.png", 0, False),
        "sakomizu_phoenix_nest": ("Phoenix_Nest.png", 0, False),
    }
    for k, (src, rot, flip) in alpha_srcs.items():
        if want(k):
            cut_alpha(src, f"cut_{k}.png", rotate=rot, flip=flip)

    # ---------- DASH 既有 raw 官方抠图（来自 Bandai 2005 官方商品图；本任务复用的官方参考缓存）
    dash_raw = {
        "dash_bird3": ("kaito_cut_bird3_jet.png", 0, False),
        "dash_bird1": ("kaito_cut_bird1_normal.png", 0, False),
        "dash_mothership": ("kaito_cut_mother_normal.png", 0, False),
    }
    if any(want(k) for k in dash_raw):
        for k, (src, rot, flip) in dash_raw.items():
            if want(k):
                im = Image.open(ROOT / "assets/raw" / src).convert("RGBA")
                if rot:
                    im = im.rotate(rot, expand=True)
                if flip:
                    im = im.transpose(Image.FLIP_LEFT_RIGHT)
                a = np.asarray(im).astype(np.float32)
                cut = save_rgba(a[..., :3].astype(np.uint8), a[..., 3] / 255.0, RAW / f"cut_{k}.png")
                print(f"[reuse raw] cut_{k}: {cut.size} <- {src}")

    # ---------- @Press 官方商品图 → 官方切斯特四形态
    if want("chester_assault"):
        atpress_cut("atpress_5.jpg", "cut_chester_assault.png")       # クロムチェスターγ（单机）
    if want("chester_combine"):
        atpress_cut("atpress_7.jpg", "cut_chester_combine.png")       # ストライクチェスター
    if want("chester_mega_cannon"):
        atpress_cut("atpress_8.jpg", "cut_chester_mega_cannon.png")   # メガキャノンチェスター
    if want("chester_hyper_strike"):
        atpress_cut("atpress_2.jpg", "cut_chester_hyper_strike.png")  # ハイパーストライクチェスター

    # ---------- 白底官方商品图（Fujimi / HMA / omochagura）
    if want("ugm_sky"):
        white_mask_cut("fuj09226_0.jpg", "cut_ugm_sky.png", white_thr=240, sat_t=16, erode_px=1, blur=0.8,
                       guard=(1750, 880, 2093, 991))
    if want("ugm_silver_eagle"):
        white_mask_cut("hma83243_0.jpg", "cut_ugm_silver_eagle.png", crop=(0, 0, 1924, 1215),
                       white_thr=240, sat_t=16, erode_px=1, blur=0.8)
    if want("xig_adventure"):
        grabcut_cut("gaia0141.jpg", "cut_xig_adventure.png", rect=(55, 30, 820, 585),
                    erode_px=1, blur=0.8, min_comp=600, max_hole=1200)

    # ---------- GrabCut（官方/官方授权商品图或官方剧照）
    if want("tac_fighter"):
        # F-4.png 是官方剧照（蓝天四机编队）；取左上单机。
        # 蓝天 B-R≈112~124，机体 B-R≈20~60 → 用蓝差做阈值得初始掩码，再形态学清理、填洞。
        crop_rgb = np.asarray(Image.open(REF / "F-4.png").convert("RGB"))[415:655, 210:725].astype(np.int16)
        br = crop_rgb[..., 2] - crop_rgb[..., 0]
        m = br < 74
        m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)).astype(bool)
        m = largest_component(m, 500)
        m = fill_holes(m, max_area=4000)
        alpha = refine_alpha(m, erode_px=1, blur=0.8)
        cut = save_rgba(crop_rgb.astype(np.uint8), alpha, RAW / "cut_tac_fighter.png")
        print("[grabcut] cut_tac_fighter:", cut.size)

    if want("dash_bird2"):
        # Bandai 2005 ダッシュバード2号 商品图 → 上「通常モード」（主形态；下方为必杀/攻击模式）
        crop = read_bgr(REF / "bandai_bird2.jpg", (200, 12, 558, 202))
        gh, gw = crop.shape[:2]
        rect = (4, 4, gw - 8, gh - 8)
        mask = np.zeros((gh, gw), np.uint8); bgd = np.zeros((1, 65), np.float64); fgd = np.zeros((1, 65), np.float64)
        cv2.grabCut(crop, mask, rect, bgd, fgd, 6, cv2.GC_INIT_WITH_RECT)
        m = (mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD)
        m = largest_component(m, 400); m = fill_holes(m)
        alpha = refine_alpha(m, erode_px=1, blur=0.8)
        cut = save_rgba(cv2.cvtColor(crop, cv2.COLOR_BGR2RGB), alpha, RAW / "cut_dash_bird2.png")
        print("[grabcut] cut_dash_bird2:", cut.size)

    if want("sakomizu_hyper_vtol"):
        # 官方 Space VTOL S217 模型官方照片（Fandom HD 000，2134×1426）；GrabCut 取机体，地面投影应被排除
        # GrabCut 后再剔除「米色背景」连通块：用外圈像素拟合背景色平面，颜色距离小的大块视为背景。
        bgr = read_bgr(REF / "Space_VTOL_S217_000.png")
        h, w = bgr.shape[:2]
        mask = np.zeros((h, w), np.uint8); bgd = np.zeros((1, 65), np.float64); fgd = np.zeros((1, 65), np.float64)
        cv2.grabCut(bgr, mask, (150, 70, 1870, 1240), bgd, fgd, 6, cv2.GC_INIT_WITH_RECT)
        m = (mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD)
        m = largest_component(m, 1000)
        m = fill_holes(m, max_area=12000)
        rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB).astype(np.float32)
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        # 外圈（背景）像素样本：顶/左/右/底细边
        sel = np.zeros((h, w), bool)
        sel[:70, :] = True; sel[-40:, :] = True; sel[:, :90] = True; sel[:, -90:] = True
        sel &= ~m
        X = np.stack([np.ones(sel.sum()), xx[sel] / w, yy[sel] / h], axis=1)
        coef = np.linalg.lstsq(X, rgb[sel], rcond=None)[0]  # 3x3
        pred = (np.stack([np.ones(h * w, dtype=np.float32), (xx / w).ravel(), (yy / h).ravel()], axis=1) @ coef).reshape(h, w, 3)
        dist = np.max(np.abs(rgb - pred), axis=2)
        bglike = (dist < 13) & m
        lab, n = ndimage.label(bglike)
        sizes = ndimage.sum(bglike, lab, range(1, n + 1)) if n else np.array([])
        big = [i for i, s in enumerate(sizes, 1) if s > 5000]
        print("[s217] bglike comps:", sorted([int(s) for s in sizes], reverse=True)[:6], "removed", len(big))
        if big:
            m &= ~np.isin(lab, big)
        m = largest_component(m, 1000)
        alpha = refine_alpha(m, erode_px=1, blur=0.8)
        cut = save_rgba(rgb.astype(np.uint8), alpha, RAW / "cut_sakomizu_hyper_vtol.png")
        print("[grabcut+s217bg] cut_sakomizu_hyper_vtol:", cut.size)

    print("done")


if __name__ == "__main__":
    only = None
    if "--only" in sys.argv:
        only = set(sys.argv[sys.argv.index("--only") + 1].split(","))
    build_cuts(only)
