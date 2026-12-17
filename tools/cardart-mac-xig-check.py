"""MAC+XIG（第二波 B 组）验收自检：10 张完成卡规格 + 4 张 blocked 未出图 + 基线 11 张哈希未变（只读）。"""
import hashlib
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(r"D:\ultraroglike")
CARDS = ROOT / "assets/art/cards"
SAMPLES = ROOT / "card_art_samples/mac-xig"
BASE = ROOT / "shots/art-specials/baseline-manifest.json"

DONE = ["entasia_cannon", "auto_pilot", "xig_light", "marin_burst", "mac2_combine",
        "mac2_laser_missile", "self_destruct", "photon_engine", "uranium_load", "un105x_bomb",
        "mac2_separate", "mac2_wide_strike", "missile_cluster",
        "xig_space_laser"]  # art-3 解 block（§10）
BLOCKED = []
# 2026-12-17 lead 授权的旧卡重做：新图哈希（QA 需按其更新 baseline manifest）
REDO = {"hawk_air_combine": "1a81137cf3a1e853778b25cd01f5609aa2b27d212d32dccdfed6dcaf04c8745f"}


def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def main():
    ok = True
    print("== 完成卡（14 张 = art-2 13 张 + art-3 xig_space_laser；必须 375x200 / RGB / 40 色 / 非空白）==")
    for cid in DONE:
        p = CARDS / f"{cid}.png"
        if not p.exists():
            print("[MISSING]", cid); ok = False; continue
        im = Image.open(p); a = np.asarray(im.convert("RGB")).astype(np.float32)
        cols = im.convert("RGB").getcolors(maxcolors=100000)
        good = im.size == (375, 200) and im.mode == "RGB" and len(cols) == 40 and a.std() > 12
        ok &= good
        print(("[OK]  " if good else "[BAD] ") + f"{cid:20s} {im.size} {im.mode} colors={len(cols)} std={a.std():.1f} bytes={p.stat().st_size}")
    print("== blocked（0 张：14 张全部完成）==")
    for cid in BLOCKED:
        p = CARDS / f"{cid}.png"
        print(("[absent OK] " if not p.exists() else "[EXISTS!] ") + cid)
        ok &= not p.exists()
    print("== 自检材料 ==")
    for cid in DONE:
        for fn in (f"compare_{cid}.png",):
            p = SAMPLES / fn
            print(("[OK]  " if p.exists() else "[MISSING] ") + fn)
            ok &= p.exists()
    for fn in ("batch_contact_sheet.png", "SOURCES.md"):
        p = SAMPLES / fn
        print(("[OK]  " if p.exists() else "[MISSING] ") + fn)
        ok &= p.exists()
    for fn in ("compare_hawk_air_combine.png",):
        p = ROOT / "card_art_samples/hawk" / fn
        print(("[OK]  " if p.exists() else "[MISSING] ") + fn)
        ok &= p.exists()
    print("== 基线 11 张哈希未变（对照 shots/art-specials/baseline-manifest.json）==")
    m = json.loads(BASE.read_text(encoding="utf-8"))
    images = m.get("images", m)
    for cid in m["baseline_existing_ids"]:
        p = CARDS / f"{cid}.png"
        rec = images.get(cid) if isinstance(images, dict) else None
        expect = None
        if isinstance(rec, dict):
            if isinstance(rec.get("facts"), dict):
                expect = rec["facts"].get("file_sha256")
            if not expect:
                expect = rec.get("sha256")
        elif isinstance(rec, str):
            expect = rec
        cur = sha(p) if p.exists() else None
        if cid in REDO:
            good = cur == REDO[cid]
            ok &= good
            print(("[OK redo] " if good else "[BAD redo!] ") + f"{cid:26s} {cur[:12] if cur else 'missing'} (old {expect[:12] if expect else '-'} -> authorized redo)")
            continue
        good = bool(expect) and cur == expect
        ok &= good
        print(("[OK]  " if good else "[CHANGED!] ") + f"{cid:26s} {cur[:12] if cur else 'missing'}")
    print("ALL_OK" if ok else "HAS_PROBLEM")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
