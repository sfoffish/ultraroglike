#!/usr/bin/env python3
"""全机体特有卡卡图独立审计（QA / ART-Q0 基线 + 后续最终验收）

清单来源（当前数据动态收集，唯一化后为 97 张：ART-QF5 的 75 张 + 东马快斗/DASH 8 张 + 后续新增 14 张）：
  data/config.json -> mechs[].special
                   -> mechs[].loadouts[*].special
                   -> mechs[].variants[].id

用法（需要 Pillow；本机系统 Python 无 Pillow，请用 bundled Python）：
  <bundled-python> tests/mech-special-art-check.py
      基线清单模式：未制作的新卡记为 PENDING，不算失败；现有 11 张若有损坏/规格不符/基线回归则失败。
  <bundled-python> tests/mech-special-art-check.py --write-baseline shots/art-specials/baseline-manifest.json
      基线模式并记录既有卡图文件哈希（供后续最终验收核对既有 11 张未被覆盖）。
  <bundled-python> tests/mech-special-art-check.py --final --baseline-manifest shots/art-specials/baseline-manifest.json
      最终验收模式：当前 97 张必须全部有合法 art 字段/文件/规格；非 blocked 卡均有 SOURCES.md 记录；
      新制作的非 blocked 卡必须有 compare_<id>.png；既有 11 张哈希与基线一致（若给出 manifest）。
      最终验收（KAITO-DASH）：expected blocked 0（当前 97/97 完成）；若未来再有 blocked 需重新配置分类；
      只要仍有 expected blocked，--final 即退出 1（未全量完成），但非 blocked 失败会单列。
  --json 输出机器可读完整 JSON（不混合人类日志）。

只读审计 data/config.json、data/cards.json、assets/art/cards/**、card_art_samples/**；
仅 --write-baseline 会把基线记录写到指定证据文件。不改产品代码/数据/美术资产。
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from pathlib import Path

try:
    from PIL import Image, ImageStat
except ImportError:
    print("FAIL  缺少 Pillow：请使用带 Pillow 的 Python（本机用 bundled Python）运行", file=sys.stderr)
    sys.exit(2)
try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:  # noqa: BLE001
    pass

EXPECTED_TOTAL = 97
BASELINE_EXISTING = [
    "delac_cannon", "full_salvo", "tornado", "tornado_three", "hawk_air_combine",
    "abylock_missile", "strike_vanisher", "mega_cannon_vanisher",
    "ultimate_vanisher_charge", "ultimate_vanisher_shot", "hyper_strike_vanisher",
]
# 清单随数据增长：ART-QF5 的 75 张 + 东马快斗/DASH 8 张 + 后续新增 14 张 = 当前 97/97 完成，0 blocked。
# 已解 block：ugm_r1_missile(QF2)、ugm_laser_gun/ugm_flame_gun(QF3)、
# mac2_separate/mac2_wide_strike/xig_space_laser(QF4)、missile_cluster(QF5，用户提供并确认的 F-106 原图)。
# DASH 8 张：dash_broadside_missiles / dash_ray_wingblade / dash_melee_switch / dash_energy_burst /
# dash_cutting_blade / dash_attack_switch / dash_ragnarok_missile / dash_final_laser。
EXPECTED_BLOCKED: list[str] = []
ART_SIZE = (375, 200)
ART_COLORS = 40


def read_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def validate_image(path: Path) -> dict:
    """解码并核对 375×200 / RGB / 40 色 / 无透明 / 非空白；返回 facts/errors。"""
    if not path.is_file():
        return {"ok": False, "errors": ["file_missing"], "facts": None}
    if path.stat().st_size <= 0:
        return {"ok": False, "errors": ["file_empty"], "facts": None}
    try:
        im = Image.open(path)
        im.load()
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "errors": [f"decode_failed:{exc}"], "facts": None}
    colors = im.getcolors(maxcolors=1_000_000)
    color_count = None if colors is None else len(colors)
    stddev = ImageStat.Stat(im.convert("RGB")).stddev
    dominant = (max(count for count, _ in colors) / float(im.width * im.height)) if colors else 0.0
    has_alpha = bool(getattr(im, "has_transparency_data", False) or "A" in im.getbands())
    facts = {
        "format": im.format,
        "size": list(im.size),
        "mode": im.mode,
        "colors": color_count,
        "has_alpha": has_alpha,
        "stddev": [round(float(v), 2) for v in stddev],
        "dominant": round(dominant, 4),
        "bytes": path.stat().st_size,
        "file_sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
        "pixel_sha256": hashlib.sha256(im.convert("RGB").tobytes()).hexdigest(),
    }
    errors = []
    if facts["format"] != "PNG":
        errors.append(f"format!=PNG({facts['format']})")
    if tuple(facts["size"]) != ART_SIZE:
        errors.append(f"size!={ART_SIZE[0]}x{ART_SIZE[1]}({facts['size']})")
    if facts["mode"] != "RGB":
        errors.append(f"mode!=RGB({facts['mode']})")
    if facts["has_alpha"]:
        errors.append("has_alpha_or_transparency")
    if facts["colors"] != ART_COLORS:
        errors.append(f"colors!=40({facts['colors']})")
    if color_count is not None and not (color_count > 1 and sum(stddev) > 10):
        errors.append("blank_or_low_variance")
    if dominant >= 0.98:
        errors.append(f"near_solid({dominant:.3f})")
    return {"ok": not errors, "errors": errors, "facts": facts}


def token_re(card_id: str):
    # 边界包含下划线，避免 tornado 误匹配 tornado_three。
    return re.compile(r"(?<![A-Za-z0-9_])" + re.escape(card_id) + r"(?![A-Za-z0-9_])")


SOURCE_LINE_EXCLUDE = ("未覆盖", "未改动", "不重做", "既有 11", "mtime")


def source_covered(text: str, card_id: str) -> bool:
    """判断 SOURCES.md 是否有针对该卡的实质来源行，而非仅出现在“未覆盖/未改动”声明里。

    规则：某一行包含该卡 ID 精确 token，且不是“未覆盖/未改动/既有 11/mtime”类否定/说明行，
    并且该行具备来源线索之一：URL、最终卡图路径、compare 路径，或带官方/参考字样的表格行。
    """
    pattern = token_re(card_id)
    for line in text.splitlines():
        if not pattern.search(line):
            continue
        if any(phrase in line for phrase in SOURCE_LINE_EXCLUDE):
            continue
        if "http" in line or "assets/art/cards/" in line or "compare_" in line:
            return True
        if line.strip().startswith("|") and any(word in line for word in ("官方", "参考", "来源", "Bandai")):
            return True
    return False


def digest_path(root: Path, p: str) -> Path:
    path = Path(p)
    return path if path.is_absolute() else (root / path)


def main() -> int:
    parser = argparse.ArgumentParser(description="机体特有卡卡图独立审计（QA）")
    parser.add_argument("--root", default=str(Path(__file__).resolve().parent.parent), help="仓库根目录")
    parser.add_argument("--final", action="store_true", help="最终验收模式：非 blocked 卡缺失/未接线/无来源记录均算失败；expected blocked 单独归类")
    parser.add_argument("--json", action="store_true", help="仅输出 JSON")
    parser.add_argument("--baseline-manifest", default=None, help="基线 manifest（JSON）路径；核对既有 11 张未被改动")
    parser.add_argument("--write-baseline", default=None, help="把当前既有 11 张的哈希写入该 JSON 文件")
    args = parser.parse_args()
    root = Path(args.root).resolve()

    failures: list[str] = []
    warnings: list[str] = []
    notes: list[str] = []
    try:
        config = read_json(root / "data/config.json")
        cards_doc = read_json(root / "data/cards.json")
        cards = cards_doc.get("cards", [])
    except Exception as exc:  # noqa: BLE001
        msg = f"无法解析数据文件：{exc}"
        print(json.dumps({"ok": False, "errors": [msg]}, ensure_ascii=False, indent=2) if args.json else f"FAIL  {msg}")
        return 1
    cards_by_id = {c.get("id"): c for c in cards}

    # 动态收集当前 97 张清单（special / loadout special / variants）。
    roles: dict[str, dict] = {}
    def add_ref(card_id: str, role: str, mech_id: str) -> None:
        if not card_id:
            return
        rec = roles.setdefault(card_id, {"roles": set(), "mechs": set()})
        rec["roles"].add(role)
        rec["mechs"].add(mech_id)

    for mech in config.get("mechs", []):
        mech_id = str(mech.get("id", ""))
        for cid in mech.get("special") or []:
            add_ref(cid, "special", mech_id)
        for host, loadout in (mech.get("loadouts") or {}).items():
            for cid in (loadout or {}).get("special") or []:
                add_ref(cid, f"loadout:{host}", mech_id)
        for variant in mech.get("variants") or []:
            if variant.get("id"):
                add_ref(variant["id"], "variant", mech_id)
    union_ids = sorted(roles)
    special_count = len({cid for cid, r in roles.items() if any(x == "special" for x in r["roles"])})
    loadout_count = len({cid for cid, r in roles.items() if any(x.startswith("loadout:") for x in r["roles"])})
    variant_count = len({cid for cid, r in roles.items() if "variant" in r["roles"]})
    loadout_only = sorted(cid for cid, r in roles.items()
                          if any(x.startswith("loadout:") for x in r["roles"]) and "special" not in r["roles"])
    variant_only = sorted(cid for cid, r in roles.items()
                          if "variant" in r["roles"] and "special" not in r["roles"])
    baseline_set = set(BASELINE_EXISTING)
    missing_baseline_from_union = sorted(baseline_set - set(union_ids))
    if len(union_ids) != EXPECTED_TOTAL:
        failures.append(f"清单数量 {len(union_ids)} != 预期 {EXPECTED_TOTAL}")
    if missing_baseline_from_union:
        failures.append(f"基线 11 张不在当前清单：{missing_baseline_from_union}")
    if config.get("mechs") is None:
        failures.append("data/config.json 缺少 mechs")

    # SOURCES.md 覆盖（card_art_samples/**/SOURCES.md）。
    source_files = sorted((root / "card_art_samples").rglob("SOURCES.md")) if (root / "card_art_samples").is_dir() else []
    source_texts = {}
    for sf in source_files:
        try:
            source_texts[str(sf.relative_to(root)).replace("\\", "/")] = sf.read_text(encoding="utf-8-sig", errors="replace")
        except Exception as exc:  # noqa: BLE001
            warnings.append(f"SOURCES.md 无法读取：{sf} ({exc})")
    compare_files = {}
    if (root / "card_art_samples").is_dir():
        for p in (root / "card_art_samples").rglob("compare_*.png"):
            compare_files.setdefault(p.name, []).append(p)

    items = {}
    actual_existing = []
    pending = []
    unwired = []
    broken = []
    invalid = []
    blocked_expected_set = set(EXPECTED_BLOCKED)
    blocked_present = []
    blocked_anomalies: list[str] = []
    expected_blocked_missing = sorted(blocked_expected_set - set(union_ids))
    if expected_blocked_missing:
        failures.append(f"预期 blocked 不在当前清单：{expected_blocked_missing}")
    for cid in union_ids:
        card = cards_by_id.get(cid)
        rec = roles[cid]
        expected_rel = f"assets/art/cards/{cid}.png"
        expected_path = root / expected_rel
        art = card.get("art") if card else None
        item = {
            "id": cid,
            "roles": sorted(rec["roles"]),
            "mechs": sorted(rec["mechs"]),
            "art": art,
            "expected_path": expected_rel,
            "source_files": [sf for sf, text in source_texts.items() if source_covered(text, cid)],
            "compare_files": sorted(str(p.relative_to(root)).replace("\\", "/") for p in compare_files.get(f"compare_{cid}.png", [])),
            "expected_blocked": cid in blocked_expected_set,
        }
        if card is None:
            item["status"] = "blocked_missing_card"
            failures.append(f"BLOCKED {cid}: cards.json 中不存在该卡")
        elif cid in blocked_expected_set:
            # blocked：不得有 art 字段，也不得产出卡图文件；二者任一存在都算异常（单列 blocked_anomalies）。
            problems = []
            if isinstance(art, str) and art.strip():
                problems.append(f"art 字段存在({art})")
            if expected_path.is_file():
                problems.append("assets/art/cards/<id>.png 文件存在")
            if problems:
                item["status"] = "blocked_artifact_present"
                blocked_anomalies.append(f"{cid}: {'; '.join(problems)}")
            else:
                item["status"] = "blocked"
                blocked_present.append(cid)
        elif not isinstance(art, str) or not art.strip():
            if expected_path.is_file():
                item["status"] = "file_not_wired"
                item["image"] = validate_image(expected_path)
                unwired.append(cid)
                warnings.append(f"{cid}: 文件已存在但 cards.json.art 尚未接线")
            else:
                item["status"] = "pending"
                pending.append(cid)
        else:
            path = root / art
            item["image"] = validate_image(path)
            if art != expected_rel:
                warnings.append(f"{cid}: art 路径 {art} 不等于约定路径 {expected_rel}")
                if args.final:
                    failures.append(f"{cid}: art 路径不符合约定 {expected_rel}")
            if not path.is_file():
                item["status"] = "broken_missing_file"
                broken.append(cid)
                failures.append(f"FAIL {cid}: art 指向不存在文件 {art}")
            elif not item["image"]["ok"]:
                item["status"] = "invalid_image"
                invalid.append(cid)
                failures.append(f"FAIL {cid}: {', '.join(item['image']['errors'])}")
            else:
                item["status"] = "existing"
                actual_existing.append(cid)
                # 既有 11 张（以及任何已经接入的图）路径规范检查只作 warning（最终模式上面已判失败）。
        items[cid] = item

    actual_existing_set = set(actual_existing)
    baseline_missing_now = sorted(baseline_set - actual_existing_set)
    unexpected_existing = sorted(actual_existing_set - baseline_set)
    if baseline_missing_now:
        failures.append(f"基线既有 11 张中缺少/损坏/未接线：{baseline_missing_now}")
    if unexpected_existing:
        notes.append(f"已有合法卡图但不在基线 11 清单中：{unexpected_existing}")
    # 最终模式复核当前全部 97 张。
    if args.final:
        for cid in pending:
            failures.append(f"FINAL 缺失卡图：{cid}")
        for cid in unwired:
            failures.append(f"FINAL 未接线 art：{cid}")
        for cid in union_ids:
            if cid in blocked_expected_set:
                continue
            if not items[cid]["source_files"]:
                failures.append(f"FINAL 无 SOURCES.md 覆盖：{cid}")
            if cid not in baseline_set and not items[cid]["compare_files"]:
                failures.append(f"FINAL 缺少新卡自检对比表 compare_{cid}.png")
    # 既有 11 张来源记录缺口：基线模式列 WARN，最终模式也作为 FAIL（来源可追溯是最终口径）。
    existing_source_gaps = [cid for cid in sorted(actual_existing) if not items[cid]["source_files"]]
    if existing_source_gaps:
        (failures if args.final else warnings).append(f"已有卡图缺少 SOURCES.md 来源记录：{existing_source_gaps}")
    if args.final:
        orphan_sources = [cid for cid in pending + unwired if items[cid]["source_files"]]
        if orphan_sources:
            notes.append(f"待制作卡已有 SOURCES 记录但尚无合法卡图：{orphan_sources}")
    # 既有 11 张哈希与基线 manifest 比较（可选；提供 manifest 时强校验）。
    manifest_check = None
    if args.baseline_manifest:
        mpath = digest_path(root, args.baseline_manifest)
        try:
            manifest = read_json(mpath)
            images = manifest.get("images", {})
            mismatches = []
            for cid in BASELINE_EXISTING:
                want = (((images.get(cid) or {}).get("facts") or {}).get("file_sha256"))
                got = ((items.get(cid) or {}).get("image") or {}).get("facts") or {}
                got_hash = got.get("file_sha256")
                if not want or not got_hash or want != got_hash:
                    mismatches.append(cid)
            replacement_checks = []
            for rid, info in (manifest.get("authorized_replacements") or {}).items():
                old_hash = info.get("old_sha256")
                backup_rel = info.get("backup")
                backup_path = root / backup_rel if backup_rel else None
                backup_hash = (hashlib.sha256(backup_path.read_bytes()).hexdigest()
                               if backup_path is not None and backup_path.is_file() else None)
                cur_hash = (((items.get(rid) or {}).get("image") or {}).get("facts") or {}).get("file_sha256")
                new_hash = info.get("new_sha256") or (((images.get(rid) or {}).get("facts") or {}).get("file_sha256"))
                backup_ok = bool(old_hash and backup_hash and backup_hash == old_hash)
                current_ok = bool(new_hash and cur_hash and cur_hash == new_hash)
                replacement_checks.append({
                    "id": rid, "backup": backup_rel, "old_sha256": old_hash,
                    "backup_sha256": backup_hash, "backup_matches_old_baseline": backup_ok,
                    "new_sha256": new_hash, "current_sha256": cur_hash,
                    "current_matches_authorized_new": current_ok,
                })
                if not backup_ok:
                    failures.append(f"授权替换旧图备份缺失或与旧基线 hash 不一致：{rid} ({backup_rel})")
                if not current_ok:
                    failures.append(f"授权替换后当前图与 manifest 新 hash 不一致：{rid}")
            manifest_check = {
                "path": str(mpath), "checked": len(BASELINE_EXISTING), "mismatches": mismatches,
                "authorized_replacements": replacement_checks,
            }
            if mismatches:
                failures.append(f"既有 11 张相对基线 manifest 被改动/缺失：{mismatches}")
        except Exception as exc:  # noqa: BLE001
            failures.append(f"无法读取 baseline manifest {mpath}: {exc}")
    # 可选写出基线 manifest（仅记录既有 11 张当前哈希/规格/来源）。不触碰产品。
    written_manifest = None
    if args.write_baseline:
        out = digest_path(root, args.write_baseline)
        manifest = {
            "generated_by": "tests/mech-special-art-check.py",
            "baseline_existing_ids": sorted(BASELINE_EXISTING),
            "images": {
                cid: {
                    "path": items[cid]["expected_path"],
                    "facts": (items[cid].get("image") or {}).get("facts"),
                    "source_files": items[cid]["source_files"],
                    "compare_files": items[cid]["compare_files"],
                }
                for cid in sorted(BASELINE_EXISTING) if cid in items and items[cid]["status"] == "existing"
            },
        }
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
        written_manifest = str(out)

    pending_source_gaps = [cid for cid in pending if not items[cid]["source_files"]]
    summary = {
        "mode": "final" if args.final else "baseline",
        "total": len(union_ids),
        "expected_total": EXPECTED_TOTAL,
        "breakdown": {
            "special": special_count,
            "loadout_special": loadout_count,
            "variants": variant_count,
            "loadout_only": loadout_only,
            "variant_only": variant_only,
        },
        "existing_valid": len(actual_existing),
        "pending": len(pending),
        "expected_blocked": sorted(blocked_present),
        "expected_blocked_count": len(blocked_present),
        "blocked_anomalies": blocked_anomalies,
        "blocked_expected_missing": expected_blocked_missing,
        "file_not_wired": len(unwired),
        "broken_missing_file": len(broken),
        "invalid_image": len(invalid),
        "baseline_expected_existing": len(BASELINE_EXISTING),
        "baseline_11_missing_or_invalid": baseline_missing_now,
        "existing_ids": sorted(actual_existing),
        "pending_ids": sorted(pending),
        "sources_md_files": list(source_texts),
        "existing_with_source": len(actual_existing) - len(existing_source_gaps),
        "existing_source_gaps": existing_source_gaps,
        "pending_with_source": len(pending) - len(pending_source_gaps),
        "pending_source_gaps": len(pending_source_gaps),
        "file_not_wired_with_source": len([cid for cid in unwired if items[cid]["source_files"]]),
        "file_not_wired_with_compare": len([cid for cid in unwired if items[cid]["compare_files"]]),
        "existing_with_compare": len([cid for cid in actual_existing if items[cid]["compare_files"]]),
        "pending_with_compare": len([cid for cid in pending if items[cid]["compare_files"]]),
        "baseline_manifest_check": manifest_check,
        "written_baseline_manifest": written_manifest,
        "nonblocked_failures": failures,
        "failures": failures,
        "warnings": warnings,
        "notes": notes,
    }
    all_nonblocked_ok = not failures
    complete = all_nonblocked_ok and not blocked_anomalies and not blocked_present and not expected_blocked_missing
    ok = complete if args.final else (all_nonblocked_ok and not blocked_anomalies and not expected_blocked_missing)
    result = {
        "ok": ok,
        "complete": complete,
        "all_nonblocked_ok": all_nonblocked_ok,
        "mode": summary["mode"],
        "summary": summary,
        "items": [items[cid] for cid in union_ids],
    }

    if args.json:
        print(json.dumps(result, ensure_ascii=False, indent=2))
    else:
        print(f"MODE  {'FINAL' if args.final else 'BASELINE'}  root={root}")
        print(f"INVENTORY max_total={EXPECTED_TOTAL} actual={len(union_ids)} special={special_count} "
              f"loadout_special={loadout_count} variants={variant_count} "
              f"loadout_only={loadout_only} variant_only={variant_only}")
        print(f"BASELINE_EXPECTED_EXISTING={len(BASELINE_EXISTING)} ACTUAL_EXISTING_VALID={len(actual_existing)} "
              f"PENDING={len(pending)} FILE_NOT_WIRED={len(unwired)} BROKEN={len(broken)} INVALID={len(invalid)} "
              f"EXPECTED_BLOCKED={len(blocked_present)} BLOCKED_ANOMALIES={len(blocked_anomalies)}")
        print(f"BASELINE_11_MATCH={'yes' if not baseline_missing_now else 'no'}"
              + (f" missing_or_invalid={baseline_missing_now}" if baseline_missing_now else ""))
        for cid in sorted(actual_existing):
            item = items[cid]
            facts = (item.get("image") or {}).get("facts") or {}
            source = ",".join(item["source_files"]) or "NONE"
            compare = ",".join(item["compare_files"]) or "NONE"
            print(f"EXISTING {cid} size={facts.get('size')} mode={facts.get('mode')} colors={facts.get('colors')} "
                  f"format={facts.get('format')} bytes={facts.get('bytes')} source={source} compare={compare}")
        for cid in sorted(pending):
            print(f"PENDING {cid} roles={','.join(items[cid]['roles'])} mechs={','.join(items[cid]['mechs'])}")
        for cid in sorted(unwired):
            print(f"UNWIRED {cid} roles={','.join(items[cid]['roles'])} mechs={','.join(items[cid]['mechs'])}")
        for cid in sorted(blocked_present):
            print(f"EXPECTED_BLOCKED {cid} roles={','.join(items[cid]['roles'])} mechs={','.join(items[cid]['mechs'])}")
        print(f"SOURCES_MD={','.join(source_texts) if source_texts else 'NONE'} "
              f"existing_covered={summary['existing_with_source']}/{len(actual_existing)} "
              f"pending_covered={summary['pending_with_source']}/{len(pending)}")
        if unwired:
            print(f"UNWIRED_COVERAGE source={summary['file_not_wired_with_source']}/{len(unwired)} "
                  f"compare={summary['file_not_wired_with_compare']}/{len(unwired)}")
        if existing_source_gaps:
            print(f"SOURCE_GAPS_EXISTING {existing_source_gaps}")
        print(f"COMPARE existing={summary['existing_with_compare']}/{len(actual_existing)} "
              f"pending={summary['pending_with_compare']}/{len(pending)}")
        if summary["written_baseline_manifest"]:
            print(f"WROTE_BASELINE_MANIFEST {summary['written_baseline_manifest']}")
        if manifest_check:
            print(f"BASELINE_MANIFEST mismatches={manifest_check['mismatches']}")
        for note in notes:
            print(f"NOTE  {note}")
        for warn in warnings:
            print(f"WARN  {warn}")
        for failure in failures:
            print(f"FAIL  {failure}")
        for anomaly in blocked_anomalies:
            print(f"BLOCKED_ANOMALY  {anomaly}")
        print(f"NONBLOCKED_FAILURES={len(failures)} BLOCKED_ANOMALIES={len(blocked_anomalies)} "
              f"EXPECTED_BLOCKED={len(blocked_present)} WARNINGS={len(warnings)}")
        print(f"RESULT {'PASS' if ok else 'FAIL'}  complete={complete} all_nonblocked_ok={all_nonblocked_ok}")
    # 基线模式待制作数量不导致失败；最终模式缺失已在 failures 中。
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
