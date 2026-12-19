"""ART-MECH-GAP-01B · 补最后一张 blocked 机体图：xig_phoenix（凤凰喷气机 / 藤宮専用機 フェニックス）。

来源：官方特摄剧《ウルトラマンガイア》第36话「再会の空」正片一帧（15:54.05，1440×1080 的 BDrip 帧）。
      画面 = 藤宮博也驾驶白色专用机「フェニックス」飞向虫洞（自爆前）；由其专用机设定与第36话剧情确认身份。
      该帧来自 YouTube 用户上传的完整剧集（视频 id VHJRZxQcvJU，1080p 格式），不是官方单独发布的剧照；
      画面内容是官方作品画面。未做 AI 重绘 / AI 超分。参考 URL / 剧情依据见 SOURCE 字典。
处理：官方帧 16:9 裁切 (0,270)-(1440,1080) → 1500×800 母版；不做抠图、不换背景（保留官方虫洞漩涡场景），
      只做亮度/饱和/对比的轻微统一 + 40 色量化。为保住两枚橙色发动机尾焰（MEDIANCUT 会丢掉这种极小块暖色），
      40 色量化改用确定性加权 k-means 调色板（对暖色像素加权采样）。
输出：assets/art/xig_phoenix.png（375×200 RGB 40 色）、assets/art_hd/xig_phoenix.png（900×480）、
      母版 assets/raw/mechgap/master_xig_phoenix.png、官方帧副本 assets/raw/mechgap/xig_phoenix_official_frame.png，
      并更新 card_art_samples/mech-images/manifest.json 的 xig_phoenix 条目（blocked → done）。
"""
import hashlib
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageEnhance

ROOT = Path(r"D:\ultraroglike")
RAW = ROOT / "assets/raw/mechgap"
OUT = ROOT / "assets/art"
HD = ROOT / "assets/art_hd"
SAMPLE = ROOT / "card_art_samples/mech-images"
FRAME = RAW / "xig_phoenix_official_frame.png"
MASTER = RAW / "master_xig_phoenix.png"
CROP = (0, 270, 1440, 1080)          # 16:9 from the 1440×1080 official frame
W, H = 1500, 800
FINAL_W, FINAL_H, COLORS = 375, 200, 40
FRAME_SHA256 = "3f7b24bca7bcde173d0e6daa4691f321460410144032473e1d3053b835ab3db9"

SOURCE = {
    "kind": "官方特摄剧画面（第36话正片一帧；官方作品画面，YouTube 用户上传的 1080p BDrip）",
    "title": "ウルトラマンガイア 第36話「再会の空」15:54.05 フェニックス（藤宮専用機）",
    "page": "https://www.youtube.com/watch?v=VHJRZxQcvJU",
    "url": "",
    "ref": "1440×1080 RGB 视频帧（16:9 裁切区 1440×810）；原帧 sha256 3f7b24bca7bcde173d0e6daa4691f321460410144032473e1d3053b835ab3db9",
    "form": "藤宮専用機「フェニックス」（Phoenix；白色自製カスタムジェット、自爆装置搭載）。盖亚第36话；非 XIG 制式机。画面为自机后下方视角：细长机身、平直长主翼 + 翼尖荚舱、双发尾喷、T 尾。",
    "how": "官方正片帧（BDrip 1080p，YouTube 视频 id VHJRZxQcvJU，1080p 格式）用 OpenCV 按时间 954.05s 取帧 → 16:9 裁切 (0,270)-(1440,1080)（1440×810）→ Lanczos 放大到 1500×800 母版；不抠图、不换背景（保留官方虫洞漩涡），不做 AI 超分/重绘；仅亮度/饱和/对比微调后量化 40 色（加权 k-means 调色板保留橙色发动机尾焰）。",
}

STILL_INFO = {
    "src": "xig_phoenix_official_frame.png",
    "crop": list(CROP),
    "size": [1440, 1080],
    "note": "第36话 15:54.05 官方帧：虫洞中的藤宫专用机「フェニックス」全机（自机后下方视角）；16:9 裁切 (0,270)-(1440,1080)，保留官方虫洞背景，未抠图、未合成虚构图。",
}


def sha256_file(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for ch in iter(lambda: f.read(1 << 20), b""):
            h.update(ch)
    return h.hexdigest()


def main():
    assert FRAME.exists(), FRAME
    assert sha256_file(FRAME) == FRAME_SHA256, "official frame sha mismatch"
    OUT.mkdir(exist_ok=True); HD.mkdir(exist_ok=True)

    # ---- master 1500×800 (straight 16:9 crop → resize; no grade on master besides crop/scale)
    im = Image.open(FRAME).convert("RGB").crop(CROP)
    im = im.resize((W, H), Image.LANCZOS)
    im.save(MASTER)

    # ---- final 375×200 : same light grade tested in development, then weighted-kmeans 40 colors
    sm = im.resize((FINAL_W, FINAL_H), Image.LANCZOS)
    sm = ImageEnhance.Color(sm).enhance(1.25)
    sm = ImageEnhance.Brightness(sm).enhance(1.12)
    sm = ImageEnhance.Contrast(sm).enhance(1.10)
    arr = np.asarray(sm).reshape(-1, 3).astype(np.float32)
    warm = arr[(arr[:, 0] > arr[:, 2] + 5)]
    samples = np.vstack([arr, np.repeat(warm, 12, axis=0)])
    cv2.setRNGSeed(42)
    criteria = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 40, 0.5)
    _, _, centers = cv2.kmeans(samples, COLORS, None, criteria, 8, cv2.KMEANS_PP_CENTERS)
    centers = np.clip(centers, 0, 255).astype(np.uint8)
    d = ((arr[:, None, :] - centers[None, :, :].astype(np.float32)) ** 2).sum(2)
    lab = d.argmin(1)
    q = centers[lab].reshape(FINAL_H, FINAL_W, 3)
    out_im = Image.fromarray(q, "RGB")
    cols = len(out_im.getcolors(100000) or [])
    assert cols == COLORS, cols
    out_im.save(OUT / "xig_phoenix.png", "PNG", optimize=True)

    hd = im.resize((900, 480), Image.LANCZOS)
    hd.save(HD / "xig_phoenix.png", "PNG", optimize=True)

    # ---- manifest
    mp = SAMPLE / "manifest.json"
    manifest = json.loads(mp.read_text(encoding="utf-8"))
    old = manifest.get("xig_phoenix", {})
    p = OUT / "xig_phoenix.png"
    entry = {
        "id": "xig_phoenix", "name": "凤凰喷气机", "group": "高山我梦&藤宫博也",
        "status": "done", "kind": "official-still",
        "out": "assets/art/xig_phoenix.png", "out_size": [375, 200], "mode": "RGB",
        "colors": cols, "bytes": p.stat().st_size, "sha256": sha256_file(p),
        "hd": "assets/art_hd/xig_phoenix.png", "hd_size": [900, 480], "hd_sha256": sha256_file(HD / "xig_phoenix.png"),
        "cut": "assets/raw/mechgap/cut_xig_phoenix.png",
        "bg": None, "src": SOURCE, "still": STILL_INFO,
        "official_frame": "assets/raw/mechgap/xig_phoenix_official_frame.png",
        "official_frame_sha256": FRAME_SHA256,
    }
    manifest["xig_phoenix"] = entry
    mp.write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
    print("xig_phoenix:", out_im.size, out_im.mode, "colors", cols, "bytes", p.stat().st_size,
          "sha256", entry["sha256"], "hd", entry["hd_sha256"])


if __name__ == "__main__":
    main()
