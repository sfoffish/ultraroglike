#!/usr/bin/env python3
"""Independent BALANCE-BATCH-01 asset checks (Pillow; read-only)."""
from pathlib import Path
import hashlib
import json
import sys
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass


def sha(rel):
    return hashlib.sha256((ROOT / rel).read_bytes()).hexdigest()


def facts(rel):
    p = ROOT / rel
    with Image.open(p) as im:
        im.load()
        colors = im.getcolors(maxcolors=1000000)
        return {
            "format": im.format, "size": im.size, "mode": im.mode,
            "colors": len(colors) if colors else None,
            "alpha": bool(im.has_transparency_data or "A" in im.getbands()),
            "bytes": p.stat().st_size, "sha": sha(rel),
        }


cfg = json.loads((ROOT / "data/config.json").read_text(encoding="utf-8-sig"))
cards = {c["id"]: c for c in json.loads((ROOT / "data/cards.json").read_text(encoding="utf-8-sig"))["cards"]}
mechs = cfg["mechs"]
n = 0


def ok(cond, label):
    global n
    if not cond:
        raise AssertionError(label)
    n += 1
    print("PASS ", label)


ok(len(mechs) == 64 and all(m.get("art") for m in mechs), "64/64 机体都有 config art")
ok(all((ROOT / m["art"]).is_file() for m in mechs), "64/64 art 文件真实存在")
x = next(m for m in mechs if m["id"] == "xig_phoenix")
ok(x.get("art") == "assets/art/xig_phoenix.png", "xig_phoenix art 接线")
fi = facts("assets/art/xig_phoenix.png")
ok(fi["format"] == "PNG" and fi["size"] == (375, 200) and fi["mode"] == "RGB" and fi["colors"] == 40 and not fi["alpha"], "xig_phoenix 375x200 RGB 恰40色 无透明")
ok(fi["bytes"] == 23686 and fi["sha"] == "dd9ca5fff0e5142a56f8cae4cc8470e3d8a3d67ab2f7eb407e472d2dd872a6dc", "xig_phoenix bytes/sha 与交付一致")
manifest = json.loads((ROOT / "card_art_samples/mech-images/manifest.json").read_text(encoding="utf-8-sig"))
ok(len(manifest) == 40 and all(v.get("status") == "done" for v in manifest.values()), "mech-images manifest 40 done / 0 blocked")
mx = manifest["xig_phoenix"]
ok(mx.get("out") == "assets/art/xig_phoenix.png" and mx.get("bytes") == fi["bytes"] and mx.get("sha256") == fi["sha"] and mx.get("out_size") == [375, 200] and mx.get("colors") == 40, "xig manifest 与实图一致")
hd = facts("assets/art_hd/xig_phoenix.png")
ok(hd["format"] == "PNG" and hd["size"] == (900, 480) and hd["mode"] == "RGB" and hd["sha"] == mx.get("hd_sha256") == "d4f71c99866d8a9479f3c8a44efffa2b9932c56a4e4c33bb6f17dabc680ee1ad", "xig HD 900x480 RGB hash一致")

b = "assets/art/cards/brave_crusher_ray.png"
bf = facts(b)
ok(bf["format"] == "PNG" and bf["size"] == (375, 200) and bf["mode"] == "RGB" and bf["colors"] == 40 and not bf["alpha"], "brave新图 375x200 RGB 恰40色 无透明")
ok(bf["bytes"] == 35445 and bf["sha"] == "f22c5ceb163a69f488d45bf5ff7b4380b995804145293d3bffa827ce1481c131", "brave新图 bytes/sha 与redraw报告一致")
old = "card_art_samples/redraw-brave-crusher/before_brave_crusher_ray.png"
of = facts(old)
ok(of["bytes"] == 34564 and of["sha"] == "73b0c85692cccc2312dd04bf1a694b27f17ea044c16e8c967c398c557d039ced", "旧梦比优斯备份 hash/bytes 保留")
ok(bf["sha"] != of["sha"], "新图与旧备份逐字节不同")
ok((ROOT / "card_art_samples/redraw-brave-crusher/compare_before_after.png").is_file() and (ROOT / "card_art_samples/redraw-brave-crusher/compare_before_after.png").stat().st_size > 0, "前后对比图存在")
ok(cards["brave_crusher_ray"]["art"] == b and "强袭凤凰号" in cards["brave_crusher_ray"]["text"] and "机体光束" in cards["brave_crusher_ray"]["text"] and "梦比优斯" not in cards["brave_crusher_ray"]["text"], "brave数据art/文本指向机体光束、不写梦比优斯")
ver = (ROOT / "card_art_samples/mirai-shingo/VERIFICATION.md").read_text(encoding="utf-8-sig")
ok(bf["sha"] in ver and "35445" in ver, "MIRAI VERIFICATION 更新到新图 hash")
src = (ROOT / "card_art_samples/redraw-brave-crusher/SOURCES.md").read_text(encoding="utf-8-sig")
ok("CARD-REDRAW-BRAVE-CRUSHER-01" in src and "已重绘" in src and "无梦比优斯" in src, "redraw SOURCES 记录授权、重绘与主体")
for doc in ("README.md", "agents/ultraroglike/knowledge.md"):
    text = (ROOT / doc).read_text(encoding="utf-8-sig")
    ok("64/64" in text and "63/64" not in text and "xig_phoenix" in text, doc + " 收口64/64且无旧63/64")
    ok("1.8" in text and "四百文飞踢" in text and "蒙萨尔特飞踢" in text and "学生的声援" in text and "奥特V字屏障" in text, doc + " 有赛文1.8与爱迪新名")
    for stale in ("爱迪飞踢", "月牙光刃", "人类的勇气", "爱迪屏障"):
        ok(stale not in text, doc + " 无旧卡名 " + stale)
    ok("一次" in text and ("追击" in text), doc + " 有一次性追击说明")

print(f"\nRESULT: {n} asset/doc probes passed")
