#!/usr/bin/env python3
"""CHESTER-Q0/Q1 · 独立美术静态审计（QA）

运行（需要 Pillow）：
    python tests/chester-art-check.py
本机系统 Python 无 Pillow 时，可用工作区自带 Python：
    <bundled-python.exe> tests/chester-art-check.py

只读审计：
- assets/art/cards/<六张特有卡>.png 的 PNG 可解码/尺寸/模式/色数/非空白；
- cards.json 中所有 art 引用均解析到非空文件；
- card_art_samples/chester 自检图与 SOURCES.md 存在；
- assets/ref/chester 与 assets/raw 中本次中间稿清理（仅匹配切斯特任务相关名，不误报历史文件）。
不修改产品代码、数据或美术资产。
"""
from __future__ import annotations

import hashlib
import json
import re
import sys
from pathlib import Path

try:
    from PIL import Image, ImageStat
except ImportError:
    print("FAIL  缺少 Pillow：请使用带 Pillow 的 Python 运行本脚本（如工作区 bundled Python）")
    sys.exit(2)

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

ROOT = Path(__file__).resolve().parent.parent
IDS = [
    "abylock_missile",
    "strike_vanisher",
    "mega_cannon_vanisher",
    "ultimate_vanisher_charge",
    "ultimate_vanisher_shot",
    "hyper_strike_vanisher",
]
EXPECTED_SIZE = (375, 200)
EXPECTED_COLORS = 40
CHESTER_NAME_RE = re.compile(
    r"(chester|abylock|vanisher|hyper[_-]?strike|mega[_-]?cannon)", re.IGNORECASE
)

passed = 0
failures: list[tuple[str, str]] = []


def check(name: str, condition: bool, detail: str = "") -> None:
    global passed
    if condition:
        passed += 1
        print(f"PASS  {name}")
    else:
        failures.append((name, detail))
        print(f"FAIL  {name}" + (f" :: {detail}" if detail else ""))


def info(message: str) -> None:
    print(f"INFO  {message}")


def png_facts(path: Path):
    """返回 (im, facts dict)，失败返回 (None, error)。"""
    try:
        im = Image.open(path)
        im.load()
    except Exception as exc:  # noqa: BLE001
        return None, f"无法解码：{exc}"
    colors = im.getcolors(maxcolors=1000000)
    color_count = None if colors is None else len(colors)
    stddev = ImageStat.Stat(im.convert("RGB")).stddev
    dominant = 0.0
    if colors:
        dominant = max(count for count, _ in colors) / float(im.width * im.height)
    facts = {
        "format": im.format,
        "size": im.size,
        "mode": im.mode,
        "colors": color_count,
        "has_alpha": bool(getattr(im, "has_transparency_data", False) or "A" in im.getbands()),
        "stddev": stddev,
        "dominant": dominant,
        "pixel_sha256": hashlib.sha256(im.convert("RGB").tobytes()).hexdigest(),
        "bytes": path.stat().st_size,
    }
    return im, facts


# ---------- 1. 六张最终卡图 ----------
pixel_hashes: dict[str, str] = {}
for card_id in IDS:
    path = ROOT / "assets" / "art" / "cards" / f"{card_id}.png"
    check(f"{card_id} 最终文件存在", path.is_file(), str(path))
    if not path.is_file():
        continue
    check(f"{card_id} 文件非空", path.stat().st_size > 0, str(path.stat().st_size))
    _, facts = png_facts(path)
    if not isinstance(facts, dict):
        check(f"{card_id} PNG 可解码", False, str(facts))
        continue
    check(f"{card_id} PNG 可解码", True)
    check(f"{card_id} 格式为 PNG", facts["format"] == "PNG", str(facts["format"]))
    check(f"{card_id} 尺寸 375×200", facts["size"] == EXPECTED_SIZE, str(facts["size"]))
    check(f"{card_id} 模式 RGB（无透明通道）", facts["mode"] == "RGB", str(facts["mode"]))
    check(f"{card_id} 非透明", not facts["has_alpha"], "检测到 alpha/透明")
    check(f"{card_id} 精确 40 色", facts["colors"] == EXPECTED_COLORS, str(facts["colors"]))
    check(f"{card_id} 非空白（颜色与亮度有变化）",
          facts["colors"] is not None and facts["colors"] > 1 and sum(facts["stddev"]) > 10,
          f"colors={facts['colors']} stddev={facts['stddev']}")
    check(f"{card_id} 非纯色底（主色占比 < 98%）", facts["dominant"] < 0.98,
          f"dominant={facts['dominant']:.3f}")
    pixel_hashes[card_id] = facts["pixel_sha256"]
    info(f"{card_id}: {facts['size']} {facts['mode']} colors={facts['colors']} bytes={facts['bytes']} "
         f"stddev={[round(v, 1) for v in facts['stddev']]} dominant={facts['dominant']:.3f}")

check("六张最终卡图像素内容互不重复", len(set(pixel_hashes.values())) == len(pixel_hashes) == len(IDS),
      f"unique={len(set(pixel_hashes.values()))}")

# ---------- 2. cards.json.art 全部解析 ----------
cards_path = ROOT / "data" / "cards.json"
static_error = []
cards = []
try:
    cards = json.loads(cards_path.read_text(encoding="utf-8")).get("cards", [])
except Exception as exc:  # noqa: BLE001
    static_error.append(f"data/cards.json 无法解析：{exc}")
check("data/cards.json 可解析", not static_error, "; ".join(static_error))
cards_by_id = {c.get("id"): c for c in cards}
for card_id in IDS:
    card = cards_by_id.get(card_id)
    check(f"cards.json 含新卡 {card_id}", card is not None)
    if card:
        check(f"{card_id}.art 指向固定路径 assets/art/cards/{card_id}.png",
              card.get("art") == f"assets/art/cards/{card_id}.png", str(card.get("art")))
with_art = [c for c in cards if c.get("art")]
missing_refs = []
for card in with_art:
    art = card.get("art")
    if not isinstance(art, str) or not art.strip():
        missing_refs.append(f"{card.get('id')}→非法 art")
        continue
    target = (ROOT / art).resolve()
    try:
        target.relative_to(ROOT)
    except ValueError:
        missing_refs.append(f"{card.get('id')}→越界路径 {art}")
        continue
    if not target.is_file() or target.stat().st_size <= 0:
        missing_refs.append(f"{card.get('id')}→{art}")
check("cards.json 中全部 art 引用解析到非空文件", not missing_refs, ", ".join(missing_refs))
check("带 art 的卡牌数 = 64", len(with_art) == 64, str(len(with_art)))
info(f"带 art 的卡牌 {len(with_art)} 张；全部 art 引用 {'OK' if not missing_refs else '缺失'}")

# ---------- 3. 自检图与 SOURCES.md ----------
samples_dir = ROOT / "card_art_samples" / "chester"
check("自检目录 card_art_samples/chester 存在", samples_dir.is_dir())
sources_path = samples_dir / "SOURCES.md"
check("SOURCES.md 存在且非空", sources_path.is_file() and sources_path.stat().st_size > 0)
sources_text = sources_path.read_text(encoding="utf-8") if sources_path.is_file() else ""
for card_id in IDS:
    check(f"SOURCES.md 记录最终路径 {card_id}",
          f"assets/art/cards/{card_id}.png" in sources_text)
    check(f"SOURCES.md 记录对比表 {card_id}",
          f"compare_{card_id}.png" in sources_text)
check("SOURCES.md 记录官方来源链接", "atpress.ne.jp/news/399136" in sources_text)
for card_id in IDS:
    sample = samples_dir / f"compare_{card_id}.png"
    check(f"自检对比表 compare_{card_id}.png 存在", sample.is_file())
    if sample.is_file():
        _, facts = png_facts(sample)
        check(f"自检对比表 compare_{card_id}.png 可解码", isinstance(facts, dict),
              "" if isinstance(facts, dict) else str(facts))
contact = samples_dir / "batch_contact_sheet.png"
check("自检总览 batch_contact_sheet.png 存在", contact.is_file())
if contact.is_file():
    _, facts = png_facts(contact)
    check("自检总览 batch_contact_sheet.png 可解码", isinstance(facts, dict),
          "" if isinstance(facts, dict) else str(facts))

# ---------- 4. 临时参考图/中间稿清理 ----------
ref_dir = ROOT / "assets" / "ref"
chester_ref = ref_dir / "chester"
check("assets/ref/chester 已删除", not chester_ref.exists(), str(chester_ref))
ref_task_files = []
if ref_dir.is_dir():
    for p in ref_dir.rglob("*"):
        if p.is_file() and CHESTER_NAME_RE.search(p.name):
            ref_task_files.append(str(p.relative_to(ROOT)))
check("assets/ref 下无切斯特任务相关残留文件", not ref_task_files, ", ".join(ref_task_files))
info(f"assets/ref 历史文件数={sum(1 for p in ref_dir.rglob('*') if p.is_file()) if ref_dir.is_dir() else 0}")

raw_dir = ROOT / "assets" / "raw"
raw_files = []
if raw_dir.is_dir():
    for p in raw_dir.rglob("*"):
        if p.is_file() and CHESTER_NAME_RE.search(p.name):
            raw_files.append(str(p.relative_to(ROOT)))
    for p in raw_dir.rglob("*"):
        if p.is_dir() and CHESTER_NAME_RE.search(p.name):
            raw_files.append(str(p.relative_to(ROOT)) + "/")
raw_total = sum(1 for p in raw_dir.rglob("*") if p.is_file()) if raw_dir.is_dir() else 0
check("assets/raw 中无切斯特任务相关中间稿", not raw_files, ", ".join(raw_files))
info(f"assets/raw 历史文件数={raw_total}（不误报非切斯特历史文件）")

tool_hits = sorted(p.name for p in (ROOT / "tools").glob("chester-*") if p.is_file())
info(f"保留的工具脚本（art 所有）：{', '.join(tool_hits) if tool_hits else '无'}")

# ---------- 汇总 ----------
total = passed + len(failures)
print(f"\nSUMMARY checks={total} passed={passed} failed={len(failures)}")
if failures:
    print("FAILURES:")
    for name, detail in failures:
        print(f" - {name}" + (f": {detail}" if detail else ""))
    print("RESULT FAIL: 美术静态审计存在失败项")
    sys.exit(1)
print("RESULT PASS: 美术静态审计全部通过")
