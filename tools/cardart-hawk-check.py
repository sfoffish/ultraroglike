"""HAWK-B1 验收自检：8 张新卡图规格 + 既有 11 张先例卡图未被破坏的只读核对。

只读 assets/art/cards/*.png，不修改任何文件。
"""
import os
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(r"D:\ultraroglike")
CARDS = ROOT / "assets/art/cards"

NEW_IDS = [
    "hawk_alpha_beam",
    "hawk_precision",
    "hawk_emerium",
    "hawk_high_laser",
    "hawk_separate",
    "hawk_beta_cannon",
    "hawk_gamma_rocket",
    "hawk_missile",
]
EXISTING_11 = [
    "delac_cannon", "full_salvo", "tornado", "tornado_three", "hawk_air_combine",
    "abylock_missile", "strike_vanisher", "mega_cannon_vanisher",
    "ultimate_vanisher_charge", "ultimate_vanisher_shot", "hyper_strike_vanisher",
]
OTHER_HAWK = ["hawk_maintenance", "hawk_windom", "hawk_miclas"]


def check(cid, must_meet_spec=True):
    p = CARDS / f"{cid}.png"
    if not p.exists():
        print(f"[MISSING] {cid}")
        return False
    im = Image.open(p)
    a = np.asarray(im.convert("RGB")).astype(np.float32)
    cols = im.convert("RGB").getcolors(maxcolors=100000)
    ok = im.size == (375, 200) and im.mode == "RGB" and len(cols) == 40 and a.std() > 12
    spec = f"{im.size[0]}x{im.size[1]} {im.mode} colors={len(cols)} std={a.std():.1f} bytes={os.path.getsize(p)}"
    print(("[OK]  " if ok else "[BAD] ") + f"{cid:26s} {spec}")
    return ok


def main():
    all_ok = True
    print("== 新卡（本批 8 张，必须 375x200/RGB/40 色）==")
    for cid in NEW_IDS:
        all_ok &= check(cid)
    print("== 既有 11 张先例卡图（只读核对，应保持合法且仍在）==")
    for cid in EXISTING_11:
        all_ok &= check(cid)
    print("== 既有 hawk 常规卡图（只读核对）==")
    for cid in OTHER_HAWK:
        p = CARDS / f"{cid}.png"
        print(("[OK]  " if p.exists() else "[MISSING] ") + f"{cid:26s} {Image.open(p).size if p.exists() else ''}")
    print("ALL_OK" if all_ok else "HAS_PROBLEM")
    sys.exit(0 if all_ok else 1)


if __name__ == "__main__":
    main()
