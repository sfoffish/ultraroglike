#!/usr/bin/env python3
"""ART-GAP-DIRECTION-QA-01 独立验收（QA）。

用带 Pillow 的 Python 运行：
  <bundled-python> tests/art-gap-direction-acceptance.py

只读产品/data/assets/art 证据；本脚本仅做验收断言并打印摘要，不改文件。
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import subprocess
import sys
import traceback
from collections import Counter, defaultdict
from pathlib import Path

try:
    from PIL import Image, ImageStat
except ImportError:
    print("缺少 Pillow，请用 bundled Python 运行本独立验收脚本", file=sys.stderr)
    raise SystemExit(2)

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:  # noqa: BLE001
    pass

ROOT = Path(__file__).resolve().parent.parent


def read_json(rel):
    return json.loads((ROOT / rel).read_text(encoding="utf-8-sig"))


def read_text(rel):
    return (ROOT / rel).read_text(encoding="utf-8-sig")


def sha_bytes(data):
    return hashlib.sha256(data).hexdigest()


def sha_file(path):
    return sha_bytes(Path(path).read_bytes())


def git_bytes(*args):
    p = subprocess.run(["git", *args], cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if p.returncode != 0:
        raise RuntimeError(p.stderr.decode("utf-8", "replace"))
    return p.stdout


def git_text(*args):
    return git_bytes(*args).decode("utf-8").strip()


passed = 0
failures = []


def test(name, fn):
    global passed
    try:
        fn()
        passed += 1
        print(f"PASS  {name}")
    except Exception as exc:  # noqa: BLE001
        failures.append((name, exc))
        print(f"FAIL  {name}")
        print(f"      {exc!r}")
        traceback.print_exc()


cfg = read_json("data/config.json")
cards_doc = read_json("data/cards.json")
cards_by_id = {c["id"]: c for c in cards_doc["cards"]}
mechs = cfg["mechs"]
head_cfg = json.loads(git_bytes("show", "HEAD:data/config.json").decode("utf-8"))
head_mechs = head_cfg["mechs"]
manifest = read_json("card_art_samples/mech-images/manifest.json")
done_ids = sorted(k for k, v in manifest.items() if v.get("status") == "done")
done_set = set(done_ids)


def image_facts(rel):
    path = ROOT / rel
    with Image.open(path) as im:
        im.load()
        colors = im.getcolors(maxcolors=1_000_000)
        has_alpha = bool(getattr(im, "has_transparency_data", False) or "A" in im.getbands())
        stat = ImageStat.Stat(im.convert("RGB"))
        return {
            "format": im.format,
            "size": list(im.size),
            "mode": im.mode,
            "colors": None if colors is None else len(colors),
            "has_alpha": has_alpha,
            "stddev": [round(float(v), 2) for v in stat.stddev],
            "bytes": path.stat().st_size,
            "sha256": sha_file(path),
        }


# =====================================================================
# A. 数据契约
# =====================================================================


def check_data_counts_and_warnings():
    assert len(mechs) == 64, len(mechs)
    with_art = [m for m in mechs if m.get("art")]
    no_art = [m for m in mechs if not m.get("art")]
    # BALANCE-BATCH-01 合法收尾：最后一张 xig_phoenix 已接入，64/64 有 art。
    assert len(with_art) == 64, len(with_art)
    assert no_art == []
    assert all((ROOT / m["art"]).is_file() for m in with_art)
    # 真实 buildDatabase，确认数据加载无 warning。
    code = (
        "import fs from 'node:fs'; import {buildDatabase} from './js/core/data.js';"
        "const raw={}; for (const n of ['config','cards','enemies','encounters','bonds','events','acts','scenarios'])"
        " raw[n]=JSON.parse(fs.readFileSync('./data/'+n+'.json','utf8'));"
        "const db=buildDatabase(raw); console.log(JSON.stringify(db.warnings));"
    )
    proc = subprocess.run(["node", "--input-type=module", "-e", code], cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding="utf-8")
    assert proc.returncode == 0, proc.stderr
    warnings = json.loads(proc.stdout.strip())
    assert warnings == [], warnings
    print("INFO  buildDatabase.warnings = []")


test("A1 config：mechs 64 / 有 art 64 / 无缺图；xig_phoenix 已接入；db.warnings=[]", check_data_counts_and_warnings)


def check_manifest_and_new_wiring():
    assert len(manifest) == 40, len(manifest)
    by_status = defaultdict(list)
    for id_, info in manifest.items():
        by_status[info.get("status")].append(id_)
    # BALANCE-BATCH-01：xig_phoenix 已完成，manifest 40 done / 0 blocked。
    assert len(done_ids) == 40 and len(by_status["done"]) == 40
    assert [k for k, v in manifest.items() if v.get("status") != "done"] == []
    xig_info = manifest["xig_phoenix"]
    assert xig_info.get("out") == "assets/art/xig_phoenix.png"
    assert next(m for m in mechs if m["id"] == "xig_phoenix")["art"] == xig_info["out"]
    assert (ROOT / "assets/art/xig_phoenix.png").is_file()
    assert (ROOT / "assets/art_hd/xig_phoenix.png").is_file()

    head_art_ids = {m["id"] for m in head_mechs if m.get("art")}
    current_art_ids = {m["id"] for m in mechs if m.get("art")}
    art_added = sorted(current_art_ids - head_art_ids)
    assert len(art_added) == 40
    assert art_added == done_ids, (set(art_added) ^ done_set)
    by_id = {m["id"]: m for m in mechs}
    for id_ in done_ids:
        m = by_id[id_]
        info = manifest[id_]
        rel = f"assets/art/{id_}.png"
        assert m["art"] == rel == info["out"], (id_, m.get("art"), info.get("out"))
        assert m["name"] == info["name"], (id_, m["name"], info.get("name"))
        assert (ROOT / rel).is_file()
    # 新40条路径（含收尾的xig_phoenix）必须一一对应且不重复；旧24条的历史别名在 HEAD 已存在，不算错配。
    new_art = [by_id[id_]["art"] for id_ in done_ids]
    assert len(new_art) == len(set(new_art)) == 40
    def dup_groups(ms):
        groups = defaultdict(list)
        for m in ms:
            if m.get("art"):
                groups[m["art"]].append(m["id"])
        return {k: sorted(v) for k, v in groups.items() if len(v) > 1}
    assert dup_groups(mechs) == dup_groups(head_mechs), (dup_groups(mechs), dup_groups(head_mechs))
    assert dup_groups(mechs) == {
        "assets/art/hawk3.png": ["hawk3", "hawk3_kai"],
        "assets/art/hawk1.png": ["hawk1", "hawk1_kai"],
    }
    old_art = [m for m in mechs if m.get("art") and m["id"] not in done_set]
    assert len(old_art) == 24
    head_art_by_id = {m["id"]: m["art"] for m in head_mechs if m.get("art")}
    assert all(m["art"] == head_art_by_id[m["id"]] for m in old_art)
    # 全部64条（含旧）art 文件存在。
    assert all((ROOT / m["art"]).is_file() for m in mechs if m.get("art"))


test("A2 mech-images manifest：40进 manifest=40 done+0 blocked；新40 art字段路径/名称一一对应，xig_phoenix收尾完成，无新增重复别名", check_manifest_and_new_wiring)


def check_config_diff():
    cur_by = {m["id"]: m for m in mechs}
    head_ids = {m["id"] for m in head_mechs}
    changed_nonart = []
    art_added_common = []
    for h in head_mechs:
        c = cur_by.get(h["id"])
        if c is None:
            continue
        keys = set(h) | set(c)
        for k in keys:
            if k == "art":
                continue
            if h.get(k) != c.get(k):
                changed_nonart.append((h["id"], k))
        if not h.get("art") and c.get("art"):
            art_added_common.append(c["id"])
    # DASH-ALPHA-01（后续合法任务）：母舰 desc/assist/assistAlt/modeNote/variants 双向切换元数据更新。
    # art-gap 只负责美术基线；除此之外的非art漂移仍必须为0。
    allowed_dash_meta = {("dash_mothership", k) for k in ["desc", "assist", "assistAlt", "modeNote", "variants"]}
    # UGM-BALANCE-02 + HAWK3-ASSIST-01（后续合法任务，content/data 已授权）：
    # 太空七号协战/侵蚀数值，奥特飞鹰三号协战与牌组；美术接线均未动。
    allowed_balance_meta = {
        ("ugm_space7", "assist"),
        ("ugm_space7", "erosion"),
        ("hawk3", "assist"),
        ("hawk3", "deck"),
    }
    allowed_meta = allowed_dash_meta | allowed_balance_meta
    unexpected_nonart = [x for x in changed_nonart if x not in allowed_meta]
    assert unexpected_nonart == [], unexpected_nonart[:10]
    assert set(changed_nonart) == allowed_meta, changed_nonart[:10]
    new_mech_ids = sorted(set(cur_by) - head_ids)
    assert len(new_mech_ids) == 8
    assert all(cur_by[i].get("art") for i in new_mech_ids)
    # 更名基线时已接31条；BALANCE-BATCH-01 补最后 xig_phoenix → 32；加前序新增整机8 = 40。
    assert len(art_added_common) == 32, len(art_added_common)
    # 工作树对 HEAD 的 tracked asset diff 只能有授权重绘的 rocket_barrage。
    changed_assets = sorted(git_text("diff", "--name-only", "HEAD", "--", "assets").splitlines())
    assert changed_assets == ["assets/art/cards/rocket_barrage.png"], changed_assets
    # 原24条机体图的22个唯一文件未改，与 HEAD blob 逐字节一致。
    old = [m for m in mechs if m.get("art") and m["id"] not in done_set]
    for rel in sorted({m["art"] for m in old}):
        blob = git_bytes("show", f"HEAD:{rel}")
        assert sha_bytes(blob) == sha_file(ROOT / rel), rel
    print(f"INFO  HEAD-common新增art={len(art_added_common)}；前序新增整机={len(new_mech_ids)}（两者合{len(art_added_common)+len(new_mech_ids)}）；DASH-ALPHA授权元数据5字段 + UGM/HAWK3授权4字段；tracked asset diff={changed_assets}")


test("A3 美术接线未误改：HEAD-common非art仅DASH母舰5个已授权元数据；新增art=32+xig收尾+前序8整机=40；tracked assets仅rocket改；旧24机体图逐字节如HEAD", check_config_diff)


# =====================================================================
# B. Pillow 图片规格
# =====================================================================


def check_new_lowres():
    bad = []
    for id_ in done_ids:
        rel = f"assets/art/{id_}.png"
        f = image_facts(rel)
        info = manifest[id_]
        errs = []
        if f["format"] != "PNG": errs.append("format")
        if f["size"] != [375, 200]: errs.append(f"size={f['size']}")
        if f["mode"] != "RGB": errs.append(f"mode={f['mode']}")
        if f["colors"] != 40: errs.append(f"colors={f['colors']}")
        if f["has_alpha"]: errs.append("alpha")
        if f["bytes"] <= 0: errs.append("bytes")
        if not (f["colors"] and f["colors"] > 1 and sum(f["stddev"]) > 10): errs.append("blank_or_low_variance")
        if info.get("out_size") != [375, 200]: errs.append("manifest.out_size")
        if info.get("mode") != "RGB": errs.append("manifest.mode")
        if info.get("colors") != 40: errs.append("manifest.colors")
        if info.get("bytes") != f["bytes"]: errs.append("manifest.bytes")
        if info.get("sha256") != f["sha256"]: errs.append("manifest.sha256")
        if info.get("hd") != f"assets/art_hd/{id_}.png": errs.append("manifest.hdpath")
        if errs:
            bad.append((id_, errs, f))
    assert not bad, bad[:5]
    print("INFO  40张低清新机体图逐张Pillow复开：PNG 375x200 RGB 40色 非空 无alpha，manifest sha/bytes/colors均匹配")


test("B1 40张新机体图（39批+xig_phoenix收尾）逐张 Pillow：375×200 / RGB / 恰40色 / 无alpha / 非空且manifest事实一致", check_new_lowres)


def check_hd():
    bad = []
    for id_ in done_ids:
        rel = manifest[id_]["hd"]
        assert rel == f"assets/art_hd/{id_}.png", (id_, rel)
        assert rel in read_text("card_art_samples/mech-images/manifest.json")  # path serialized
        f = image_facts(rel)
        errs = []
        if f["format"] != "PNG": errs.append("format")
        if f["size"] != [900, 480]: errs.append(f"size={f['size']}")
        if f["mode"] != "RGB": errs.append(f"mode={f['mode']}")
        if f["has_alpha"]: errs.append("alpha")
        if f["bytes"] <= 0: errs.append("bytes")
        if manifest[id_].get("hd_sha256") != f["sha256"]: errs.append("sha")
        if manifest[id_].get("hd_size") != [900, 480]: errs.append("manifest.hd_size")
        if errs:
            bad.append((id_, errs))
    assert not bad, bad[:5]
    print("INFO  assets/art_hd 40张高清新机体图：900×480 RGB PNG，sha与manifest一致")


test("B2 40张高清母版可选复核：存在/PNG/900×480/RGB/无alpha/manifest hd_sha一致", check_hd)


def check_direction_all97_spec():
    audit = read_json("card_art_samples/direction-audit/direction_audit.json")
    bad = []
    for c in audit["cards"]:
        rel = f"assets/art/cards/{c['id']}.png"
        f = image_facts(rel)
        if (f["format"], f["size"], f["mode"], f["colors"], f["has_alpha"]) != ("PNG", [375, 200], "RGB", 40, False):
            bad.append((c["id"], f))
    assert not bad, bad[:5]


# =====================================================================
# C. 方向审计：覆盖、计数、报告表、hash、前后证据
# =====================================================================

test("C0 审计范围内97张特有卡当前图逐张Pillow复核：PNG 375×200 RGB 40色 无alpha", check_direction_all97_spec)


def special_union():
    ids = set()
    for m in mechs:
        for cid in m.get("special") or []:
            ids.add(cid)
        for lo in (m.get("loadouts") or {}).values():
            for cid in (lo or {}).get("special") or []:
                ids.add(cid)
        for v in m.get("variants") or []:
            if v.get("id"):
                ids.add(v["id"])
    return ids


def check_direction_scope():
    union = special_union()
    audit = read_json("card_art_samples/direction-audit/direction_audit.json")
    cards = audit["cards"]
    ids = [c["id"] for c in cards]
    assert len(union) == 97, len(union)
    assert len(cards) == 97 == len(set(ids)), (len(cards), len(set(ids)))
    assert set(ids) == union, f"missing={sorted(union-set(ids))} extra={sorted(set(ids)-union)}"
    assert audit["scope_total"] == 97 and audit["focus_total"] == 32
    assert sum(1 for c in cards if c.get("focus")) == 32
    ai = read_json("card_art_samples/direction-audit/audit_input.json")
    assert [x["id"] for x in ai] == ids
    assert all(c["type"] == cards_by_id[c["id"]]["type"] for c in cards)
    assert all(c.get("damageType") == cards_by_id[c["id"]].get("damageType") for c in cards)
    assert all((ROOT / f"assets/art/cards/{id_}.png").is_file() for id_ in ids)
    # 由机读结果自己重算 verdict 计数。
    final = dict(Counter(c["verdict_final"] for c in cards))
    initial = dict(Counter(c["verdict_initial"] for c in cards))
    assert final == {"PASS": 50, "保留（披露）": 8, "N/A": 39}, final
    assert initial == {"PASS": 49, "保留（披露）": 8, "N/A": 39, "REDRAW": 1}, initial
    assert audit["summary_final"] == final and audit["summary_initial"] == initial
    assert audit["redrawn"] == ["rocket_barrage"] and audit["pending_redraw"] == []
    redrawn = [c["id"] for c in cards if c.get("redrawn")]
    assert redrawn == ["rocket_barrage"]
    rk = next(c for c in cards if c["id"] == "rocket_barrage")
    assert rk["verdict_initial"] == "REDRAW" and rk["verdict_final"] == "PASS"
    assert sum(1 for c in cards if c["verdict_final"] == "N/A" and c["type"] == "attack") == 8
    assert sum(1 for c in cards if c["verdict_final"] == "N/A" and c["type"] in ("skill", "curse")) == 31
    focus = Counter(c["verdict_final"] for c in cards if c.get("focus"))
    assert focus == {"N/A": 8, "保留（披露）": 5, "PASS": 19}, focus
    print("INFO  当前 config special/loadout/variant 去重97 == 审计97 == audit_input97；final PASS50/保留8/N/A39/REDRAW0；重点32")


test("C1 方向审计覆盖：97条无重复无遗漏=当前真实特有卡唯一集；最终/初判计数、重点32、唯一redrawn均与JSON一致", check_direction_scope)


def check_report_table():
    audit = read_json("card_art_samples/direction-audit/direction_audit.json")
    by_id = {c["id"]: c for c in audit["cards"]}
    report = read_text("card_art_samples/direction-audit/REPORT.md")
    rows = []
    for line in report.splitlines():
        if re.match(r"^\|\s*\d+\s*\|\s*`[^`]+`", line):
            cols = [x.strip() for x in line.strip().strip("|").split("|")]
            assert len(cols) == 7, (len(cols), line[:120])
            idx = int(cols[0])
            cid = cols[1].strip("`")
            verdict = cols[4].strip()
            if "→ PASS" in verdict:
                verdict = "PASS"
                assert cols[6].strip() == "是（已重绘）", (cid, cols[6])
            rows.append((idx, cid, verdict))
    assert len(rows) == 97, len(rows)
    assert [r[0] for r in rows] == list(range(1, 98))
    assert {r[1] for r in rows} == set(by_id)
    for idx, cid, verdict in rows:
        assert idx == by_id[cid]["idx"], (cid, idx, by_id[cid]["idx"])
        assert verdict == by_id[cid]["verdict_final"], (cid, verdict, by_id[cid]["verdict_final"])
    table_counts = dict(Counter(r[2] for r in rows))
    assert table_counts == audit["summary_final"], table_counts
    ver = read_text("card_art_samples/direction-audit/verification.md")
    verdict_rows = [l for l in ver.splitlines() if re.match(r"^\|\s*\d+\s*\|", l)]
    assert len(verdict_rows) == 97, len(verdict_rows)
    assert json.dumps(audit["summary_final"], ensure_ascii=False) in ver.replace("'", '"')
    assert json.dumps(audit["summary_initial"], ensure_ascii=False) in ver.replace("'", '"')
    # 证据文件齐备（非空）。
    for rel in [
        "card_art_samples/direction-audit/REPORT.md", "card_art_samples/direction-audit/direction_audit.json",
        "card_art_samples/direction-audit/verification.md", "card_art_samples/direction-audit/hash_before_after.txt",
        "card_art_samples/direction-audit/before_rocket_barrage.png",
        "card_art_samples/direction-audit/compare_rocket_barrage_before_after.png",
        "card_art_samples/direction-audit/after_contact_sheet.png",
    ]:
        assert (ROOT / rel).stat().st_size > 0, rel
    for n in range(1, 12):
        assert (ROOT / f"card_art_samples/direction-audit/sheets/sheet_{n:02d}.png").stat().st_size > 0


test("C2 REPORT.md 97行逐卡idx/id/判定=JSON（rocket重绘后PASS）；verification.md 97行及计数一致；联系表/前后对比齐备", check_report_table)


def parse_ledger():
    text = read_text("card_art_samples/direction-audit/hash_before_after.txt")
    mb = re.search(r"^before\s+rocket_barrage\.png\s+([0-9a-f]{64})", text, re.M)
    ma = re.search(r"^after\s+rocket_barrage\.png\s+([0-9a-f]{64})\s+bytes=(\d+)", text, re.M)
    assert mb and ma
    ledger = {}
    for line in text.splitlines():
        parts = line.split("\t")
        if len(parts) == 3 and re.fullmatch(r"[0-9a-f]{64}", parts[1]):
            assert parts[0] not in ledger
            ledger[parts[0]] = (parts[1], parts[2])
    return mb.group(1), ma.group(1), int(ma.group(2)), ledger


def check_hashes():
    old, new, new_bytes, ledger = parse_ledger()
    audit = read_json("card_art_samples/direction-audit/direction_audit.json")
    ids = {c["id"] for c in audit["cards"]}
    assert len(ledger) == 97 and set(ledger) == ids
    bad = [id_ for id_, (h, status) in ledger.items() if sha_file(ROOT / f"assets/art/cards/{id_}.png") != h]
    assert bad == [], bad
    # 之后另有授权卡图重绘（当前ledger里brave_crusher_ray标REDRAWN(brave-crusher-01)）；
    # ARTDIRECTION审计JSON的redrawn仍是rocket，历史QA保持原判，这里只要求rocket仍明确标REDRAWN。
    assert ledger["rocket_barrage"][1].startswith("REDRAWN")
    assert all(status == "unchanged" or status.startswith("REDRAWN") for _, status in ledger.values())
    current = ROOT / "assets/art/cards/rocket_barrage.png"
    backup = ROOT / "card_art_samples/direction-audit/before_rocket_barrage.png"
    head_blob = git_bytes("show", "HEAD:assets/art/cards/rocket_barrage.png")
    assert old == sha_file(backup) == sha_bytes(head_blob)
    assert new == sha_file(current) == "da7fdc2ce80c60910bc73f17bbd0ac387605918db4dbf934942947d52a7afe6b"
    assert new_bytes == current.stat().st_size == 26870 and len(head_blob) == 29052
    assert old != new
    # 重绘前独立历史 QA 快照也记录旧 hash（仅作为辅证）。
    inv = read_json("shots/art-specials/final/full-inventory.json")
    oldrow = next(r for r in inv["rows"] if r["id"] == "rocket_barrage")
    assert oldrow["file_sha256"] == old and oldrow["bytes"] == 29052
    print(f"INFO  rocket_barrage old={old[:12]}… ({len(head_blob)}B, HEAD=backup) → new={new[:12]}… ({new_bytes}B, current)")


test("C3 重绘hash：current=新sha da7fdc2c…/26870B；old acc38b14…=before备份=git HEAD旧图=旧QA快照；97张current全等台账after", check_hashes)


def check_nonredrawn_before():
    old, new, _, ledger = parse_ledger()
    audit = read_json("card_art_samples/direction-audit/direction_audit.json")
    ids = [c["id"] for c in audit["cards"]]
    tracked = set(git_text("ls-files", "--", "assets/art/cards").splitlines())
    tracked_ids = {Path(p).stem for p in tracked if p.startswith("assets/art/cards/")}
    bad_git = []
    checked_tracked = 0
    for id_ in ids:
        rel = f"assets/art/cards/{id_}.png"
        if rel not in tracked:
            continue
        if id_ == "rocket_barrage":
            assert sha_file(ROOT / rel) != sha_bytes(git_bytes("show", f"HEAD:{rel}"))
            continue
        checked_tracked += 1
        if sha_file(ROOT / rel) != sha_bytes(git_bytes("show", f"HEAD:{rel}")):
            bad_git.append(id_)
    assert not bad_git, bad_git
    untracked = sorted(set(ids) - tracked_ids)
    assert checked_tracked == 82 and len(untracked) == 14, (checked_tracked, len(untracked), untracked)
    assert checked_tracked + len(untracked) == 96
    later_redrawn = {i for i in ids if i != "rocket_barrage" and ledger[i][1].startswith("REDRAWN")}
    assert all(ledger[i][1] == "unchanged" for i in ids if i != "rocket_barrage" and i not in later_redrawn)
    # 其余14张是前序未跟踪的新卡图；用前序 MIRAI-SHINGO-ART-01 的独立 VERIFICATION 哈希作 before 对照。
    mirabi_ver = read_text("card_art_samples/mirai-shingo/VERIFICATION.md")
    prior = {}
    for line in mirabi_ver.splitlines():
        if re.match(r"^\|\s*\d+\s*\|\s*[a-z0-9_]+", line) and "assets/art/cards/" in line:
            cols = [x.strip() for x in line.strip().strip("|").split("|")]
            hm = re.search(r"`([0-9a-f]{64})`", cols[7])
            if hm:
                prior[cols[1]] = hm.group(1)
    assert len(prior) == 19, len(prior)
    bad_prior = [id_ for id_ in untracked if id_ not in later_redrawn and prior.get(id_) != sha_file(ROOT / f"assets/art/cards/{id_}.png")]
    assert bad_prior == [], bad_prior
    # mtime「唯一本轮重写」的历史辅证仅适用于当时；之后brave_crusher_ray等后续授权修改已由新ledger登记。
    print(f"INFO  改名前96校验：ledger哈希全部一致；82张tracked与HEAD一致；14张早先未跟踪图与其旧VERIFICATION一致；当前额外后续REDRAWN={sorted(later_redrawn)}由新ledger登记，不属direction任务改动")


test("C4 原96张历史基线：台账哈希一致；82 tracked=HEAD blob；14张旧VERIFICATION一致（后续另授权redrawn按台账允许并披露）", check_nonredrawn_before)


# =====================================================================
# D. 文档（只读）
# =====================================================================


def check_docs():
    readme = read_text("README.md")
    know = read_text("agents/ultraroglike/knowledge.md")
    # BALANCE-BATCH-01：文档已收口到64/64；旧63/64及xig blocked不再残留。
    assert "64/64" in readme and "xig_phoenix" in readme
    assert "63/64" not in readme and "63/64" not in know
    assert "xig_phoenix" in know and "64/64" in know and "0 blocked" in know
    # xig 的当前句是「补齐并接入……0 blocked」，不能把这句正确收口误判成旧 blocked。
    assert "xig_phoenix blocked" not in readme + "\n" + know
    assert "blocked：xig_phoenix" not in readme + "\n" + know
    assert "blocked: xig_phoenix" not in readme + "\n" + know
    for phrase in ["新增 39 张机体图", "复查 97/97 张特有卡", "唯一严重反向", "rocket_barrage", "其余 96 张未改"]:
        assert phrase in readme, phrase
    assert "复查 97/97 张特有卡" in know and "唯一严重反向" in know and "其余 96 张未改" in know
    # 不应再有把全部新机体/新卡说成无图、只能 glyph 的绝对过时句。
    stale_markers = ["新机体与新卡暂未配专属美术", "新机体和新卡仍没有专属美术", "新机体与新卡暂未配"]
    for marker in stale_markers:
        assert marker not in readme and marker not in know, marker
    # 现存 glyph 语句必须是限于 xig_phoenix 或 119 张奥特曼专属卡等合理范围。
    for line in readme.splitlines():
        if "按 `glyph` 占位" in line or "按 glyph 占位" in line:
            assert "xig_phoenix" in line or "凤凰喷气机" in line, line


test("D1 README/knowledge：64/64、xig_phoenix完成/0 blocked、方向97/97、rocket重绘/其余96不改均记载；旧63/64无残留", check_docs)


# =====================================================================
# E. QA 自有 shots manifest / 旧专项脚本维护
# =====================================================================


def check_qa_maintenance():
    m = read_json("shots/art-specials/baseline-manifest.json")
    assert len(m["baseline_existing_ids"]) == 11
    assert "rocket_barrage" not in m["images"], "历史 baseline 11 不含 rocket；原文件本来无此键"
    r = m["authorized_replacements"]["rocket_barrage"]
    assert r["old_sha256"] == "acc38b14b8c4a7e80ffa68b5538f941e6471b8d45b54dbbc7c4642e0d8386d32"
    assert r["new_sha256"] == "da7fdc2ce80c60910bc73f17bbd0ac387605918db4dbf934942947d52a7afe6b"
    assert r["backup_sha256"] == r["old_sha256"]
    assert sha_file(ROOT / r["backup"]) == r["old_sha256"]
    assert sha_file(ROOT / "assets/art/cards/rocket_barrage.png") == r["new_sha256"]
    # 既有11基线仍匹配。
    for cid, info in m["images"].items():
        assert sha_file(ROOT / info["path"]) == info["facts"]["file_sha256"], cid
    # 旧脚本的 EXPECTED_TOTAL 已维护到当前97；原11是历史基线，不冒充全量。
    chk = read_text("tests/mech-special-art-check.py")
    assert re.search(r"^EXPECTED_TOTAL = 97$", chk, re.M)
    assert "当前 97/97 完成" in chk
    assert "ART-GAP-DIRECTION-QA-01" in m["note"]
    # 历史 11 基线与本轮新增授权项各4项（3旧+1新）完整。
    assert sorted(m["authorized_replacements"]) == ["hawk_air_combine", "rocket_barrage", "tornado", "tornado_three"]
    print("INFO  baseline-manifest实际仅有历史baseline11(无rocket键)；新增authorized_replacements.rocket_barrage旧/新/备份校验，未改历史基线；checker EXPECTED_TOTAL 83→97")


test("E1 QA维护：baseline-manifest无原rocket键（报告指路有误），以授权替换登记新hash；基线11仍匹配；旧checker期望97", check_qa_maintenance)


# =====================================================================
# 汇总
# =====================================================================

print("\n================ 汇总 ================")
print(f"功能探针：{passed} passed / {len(failures)} failed（共 {passed + len(failures)} 个 test）")
if failures:
    for name, exc in failures:
        print(f"FAIL  {name}: {exc}")
    raise SystemExit(1)
print("RESULT: 全部通过")
