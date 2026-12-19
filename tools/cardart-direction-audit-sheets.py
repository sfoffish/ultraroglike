"""ART-DIRECTION-01 · 生成 after_contact_sheet / before-after compare / 更新 mat-tac-zat compare+contact。"""
import hashlib
import importlib.util
import json
import shutil
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(r"D:\ultraroglike")
AUDIT = ROOT / "card_art_samples/direction-audit"
CARDS = ROOT / "assets/art/cards"
BATCH = ROOT / "card_art_samples/mat-tac-zat"
FONT = "C:/Windows/Fonts/msyh.ttc"
FONT_B = "C:/Windows/Fonts/msyhbd.ttc"


def font(sz, bold=False):
    return ImageFont.truetype(FONT_B if bold else FONT, sz)


def fit(im, w, h):
    s = min(w / im.width, h / im.height)
    return im.resize((int(im.width * s), int(im.height * s)), Image.LANCZOS)


def build():
    before = Image.open(AUDIT / "before_rocket_barrage.png").convert("RGB")
    after = Image.open(CARDS / "rocket_barrage.png").convert("RGB")
    ref = Image.open(ROOT / "assets/ref/cardart-mat-tac-zat/TAC_Falcon.png").convert("RGBA")

    # ---------------- before/after compare
    W, H = 1720, 1060
    b = Image.new("RGB", (W, H), (12, 14, 22))
    d = ImageDraw.Draw(b)
    d.text((28, 18), "rocket_barrage · 联排火箭弹 —— 炮火方向 REDRAW 前后对比", font=font(34, True), fill=(255, 232, 160))
    d.text((28, 68), "ART-DIRECTION-01 ｜ T4 鹰号（tac_eagle / TAC Falcon）｜ 官方机体像素与背景、配色、四波 12 道火箭语汇不变，仅纠正射击方向",
           font=font(18), fill=(165, 195, 225))
    bx, by = 28, 112
    ax, ay = 872, 112
    b.paste(before.resize((750, 400), Image.NEAREST), (bx, by))
    b.paste(after.resize((750, 400), Image.NEAREST), (ax, ay))
    d.rectangle((bx - 2, by - 2, bx + 752, by + 402), outline=(210, 80, 70), width=3)
    d.rectangle((ax - 2, ay - 2, ax + 752, ay + 402), outline=(80, 200, 130), width=3)
    d.text((bx, by + 412), "修改前：机首朝右，火箭却飞向画面左下（机尾方向）→ REDRAW",
           font=font(20, True), fill=(255, 150, 130))
    d.text((ax, ay + 412), "修改后：机首朝左，火箭自翼下发射位向左侧前方扇形飞出 → PASS",
           font=font(20, True), fill=(150, 235, 180))
    d.text((bx, by + 448), "REDRAW 原因：机首朝右（原图逆时针转 90°）；四波尾焰全部指向机身后下方。", font=font(17), fill=(215, 215, 225))
    d.text((bx, by + 476), "12 道尾焰/爆点位置与机头朝向相反（导弹头朝左下、尾焰连向翼下发射位）。", font=font(17), fill=(215, 215, 225))
    d.text((ax, ay + 448), "修正：官方 TAC Falcon 本体顺时针转 90°（机首朝左）；发射点仍为翼下 4 个原发射位。", font=font(17), fill=(215, 215, 225))
    d.text((ax, ay + 476), "目标爆点全部落在机首前半区（画面左侧/左下方）；未改机体结构、涂装、标记，未新增武器。", font=font(17), fill=(215, 215, 225))

    y2 = 632
    b.paste(before, (bx, y2))
    b.paste(after, (bx + 400, y2))
    d.text((bx, y2 + 208), "修改前 1:1", font=font(17), fill=(200, 200, 210))
    d.text((bx + 400, y2 + 208), "修改后 1:1", font=font(17), fill=(200, 200, 210))
    b.paste(before.resize((109, 58), Image.LANCZOS), (bx, y2 + 252))
    b.paste(after.resize((109, 58), Image.LANCZOS), (bx + 130, y2 + 252))
    d.text((bx, y2 + 318), "58px 高 UI 预览（前/后）", font=font(15), fill=(170, 185, 205))

    # official transparent reference (unrotated, original official orientation top view)
    r = fit(ref, 260, 330)
    rx, ry = 1330, 628
    bg = Image.new("RGBA", (r.width + 20, r.height + 20), (230, 235, 245, 255))
    bg.alpha_composite(r, (10, 10))
    b.paste(bg.convert("RGB"), (rx, ry))
    d.text((rx, ry + 360), "官方参考：TAC_Falcon.png（俯视，机首朝下）", font=font(15), fill=(205, 215, 230))
    d.text((rx, ry + 384), "顺时针 90° → 机首朝左；未镜像/未重绘", font=font(15), fill=(170, 185, 205))

    d.text((28, 1018), "规格：375×200 / RGB / 40 色。旧文件 sha256 acc38b14…（逐字节 = before_rocket_barrage.png）；新文件 sha256 da7fdc2c…（26870 B）。",
           font=font(16), fill=(165, 195, 225))
    b.save(AUDIT / "compare_rocket_barrage_before_after.png")
    print("compare ->", AUDIT / "compare_rocket_barrage_before_after.png", b.size)

    # ---------------- after contact sheet (affected cards = 1)
    aw, ah = 1500, 640
    a = Image.new("RGB", (aw, ah), (12, 14, 22))
    ad = ImageDraw.Draw(a)
    ad.text((26, 18), "ART-DIRECTION-01 · 重绘后受影响卡（2× 最近邻）", font=font(32, True), fill=(255, 232, 160))
    ad.text((26, 64), "REDRAW 1 张：rocket_barrage（联排火箭弹）· 已改为机首朝左、火箭向机首前方（画面左侧）扇形射出",
            font=font(19), fill=(165, 195, 225))
    a.paste(after.resize((750, 400), Image.NEAREST), (26, 110))
    ad.text((26, 516), "rocket_barrage · 联排火箭弹 · 重绘后（当前正式图）", font=font(20, True), fill=(238, 243, 252))
    a.paste(after, (820, 110))
    ad.text((820, 316), "1:1（375×200）", font=font(16), fill=(170, 195, 225))
    a.paste(after.resize((109, 58), Image.LANCZOS), (820, 350))
    ad.text((820, 418), "58px 高 UI 预览", font=font(16), fill=(170, 195, 225))
    ad.text((1040, 110), "修改前对照：", font=font(18, True), fill=(255, 170, 150))
    a.paste(before.resize((375, 200), Image.NEAREST), (1040, 140))
    ad.text((1040, 348), "旧图：机首朝右，火箭朝左下方（机尾）", font=font(15), fill=(230, 180, 170))
    ad.text((26, 556), "规格自检：375×200 / RGB PNG / 精确 40 色（26870 B）；sha256 da7fdc2ce80c6091…", font=font(16),
            fill=(170, 195, 225))
    ad.text((26, 584), "官方参考：TAC_Falcon.png（透明俯视图，机首朝下）→ 顺时针 90°（机首朝左）；未镜像、未重绘机体。body/涂装/尾翼/喷口不变。",
            font=font(16), fill=(170, 195, 225))
    a.save(AUDIT / "after_contact_sheet.png")
    print("after sheet ->", AUDIT / "after_contact_sheet.png", a.size)

    # ---------------- batch compare (overwrite), preserving official-ref panel from legacy board
    legacy = AUDIT / "legacy_compare_rocket_barrage.png"
    if not legacy.exists():
        shutil.copy2(BATCH / "compare_rocket_barrage.png", legacy)
    old_board = Image.open(legacy).convert("RGB")
    refpanel = old_board.crop((30, 134, 660, 790))  # official refs + their captions from the original compare board
    nb = Image.new("RGB", (1680, 1110), (13, 16, 24))
    nd = ImageDraw.Draw(nb)
    nd.text((36, 26), "MAT + TAC + ZAT · C 组第二波卡图自检对比表（ART-DIRECTION-01 更新）", font=font(32, True), fill=(238, 243, 252))
    nd.text((36, 88), "联排火箭弹 / rocket_barrage", font=font(28, True), fill=(120, 200, 255))
    nd.text((1010, 96), "T4 鹰号（tac_eagle / TAC Falcon）特有卡 —— 方向 REDRAW 已修正", font=font(19), fill=(150, 180, 210))
    nb.paste(refpanel, (36, 122))
    nd.rectangle((36, 122, 36 + refpanel.width, 122 + refpanel.height), outline=(55, 70, 95), width=2)
    nd.text((720, 128), "成品 · 修正后（当前 assets/art/cards/rocket_barrage.png）", font=font(22, True), fill=(255, 232, 160))
    nb.paste(after.resize((750, 400), Image.NEAREST), (720, 166))
    nd.text((720, 574), "成品 2× 最近邻", font=font(16), fill=(160, 185, 210))
    nb.paste(after, (720, 606))
    nb.paste(after.resize((109, 58), Image.LANCZOS), (1120, 630))
    nd.text((720, 816), "成品 1:1（375×200）", font=font(16), fill=(160, 185, 210))
    nd.text((1120, 700), "58px UI 预览", font=font(16), fill=(160, 185, 210))
    nd.text((1240, 606), "修改前（已备份）：", font=font(17, True), fill=(255, 170, 150))
    nb.paste(before.resize((375, 200), Image.NEAREST), (1240, 634))
    nd.text((1240, 842), "旧图：机首朝右，火箭朝左下方（尾部后方）", font=font(16), fill=(230, 180, 170))
    nd.text((720, 856), "【ART-DIRECTION-01 修正】旧图：机首朝右，火箭却射向左下（机身后方）→ REDRAW。", font=font(18), fill=(255, 210, 180))
    nd.text((720, 886), "新图：官方 TAC Falcon 本体顺时针转 90°（机首朝左）；火箭从翼下 4 发射位向左侧/左下前方射出，爆点在机首前半区。", font=font(17), fill=(255, 210, 180))
    nd.text((720, 916), "仅改旋转方向/弹道目标；背景 night_battle、比例 0.68、配色/轮廓光、四波 12 道尾焰沿用；机体无重绘、未镜像、未新增结构。", font=font(15), fill=(190, 200, 215))
    nd.text((720, 946), "规格：375×200 / RGB / 40 色。旧 hash acc38b14b…（before_rocket_barrage.png）；新 hash da7fdc2c…（26870 B）。", font=font(16), fill=(190, 200, 215))
    nd.text((36, 1000), "官方参考：TAC_Falcon.png（Fandom Ultra Wiki File:TAC_Falcon.png，官方透明道具俯视图，机首原本朝下）；官方频道画面（左）沿用原 compare 面板，仅作交叉核对。 ", font=font(15), fill=(150, 165, 190))
    nd.text((36, 1024), "完整逐卡方向审计（97 张）与 8 张保留披露清单见 card_art_samples/direction-audit/REPORT.md；前后对比见 compare_rocket_barrage_before_after.png。", font=font(15), fill=(150, 165, 190))
    nb.save(BATCH / "compare_rocket_barrage.png")
    print("batch compare updated")

    # ---------------- batch contact sheet via existing script (no refs needed)
    spec = importlib.util.spec_from_file_location("mtz_sheets", ROOT / "tools/cardart-mat-tac-zat-sheets.py")
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    m.make_contact()

    # ---------------- hashes
    def sha(p):
        return hashlib.sha256(p.read_bytes()).hexdigest()
    lines = []
    data = json.loads((AUDIT / "direction_audit.json").read_text(encoding="utf-8"))
    lines.append("# ART-DIRECTION-01 hashes · 2026-12-18")
    lines.append(f"before  rocket_barrage.png  {sha(AUDIT/'before_rocket_barrage.png')}  (= old formal image)")
    lines.append(f"after   rocket_barrage.png  {sha(CARDS/'rocket_barrage.png')}  bytes={ (CARDS/'rocket_barrage.png').stat().st_size }")
    lines.append("")
    lines.append("# all 97 special cards after audit")
    for r in data["cards"]:
        p = CARDS / (r["id"] + ".png")
        lines.append(f"{r['id']}\t{sha(p)}\t{'REDRAWN' if r['redrawn'] else 'unchanged'}")
    (AUDIT / "hash_before_after.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("hashes ->", AUDIT / "hash_before_after.txt")


if __name__ == "__main__":
    build()
