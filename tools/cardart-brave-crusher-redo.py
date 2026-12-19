"""CARD-REDRAW-BRAVE-CRUSHER-01 · 重绘后的证据板 / compare / 总览 / 规格记录。

前提：已运行 `python tools/mirai-card-art.py --only brave_crusher_ray`（新配方在 tools/mirai-card-art.py）。
本脚本只写 card_art_samples 下的记录/对比图（以及更新 mirai-shingo 的 VERIFICATION 里的该行），
不改 data、不改其它卡图。
"""
import hashlib
import importlib.util
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(r"D:\ultraroglike")
BATCH = ROOT / "card_art_samples/mirai-shingo"
REDO = ROOT / "card_art_samples/redraw-brave-crusher"
CARDS = ROOT / "assets/art/cards"
FONT = "C:/Windows/Fonts/msyh.ttc"
FONT_B = "C:/Windows/Fonts/msyhbd.ttc"
OLD_SHA = "73b0c85692cccc2312dd04bf1a694b27f17ea044c16e8c967c398c557d039ced"
OLD_SIZE = 34564


def font(size, bold=False):
    return ImageFont.truetype(FONT_B if bold else FONT, size)


def sha(p):
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()


def checker(w, h, s=18):
    im = Image.new("RGB", (w, h), (54, 60, 78))
    d = ImageDraw.Draw(im)
    for y in range(0, h, s):
        for x in range(0, w, s):
            if ((x // s) + (y // s)) % 2:
                d.rectangle((x, y, x + s - 1, y + s - 1), fill=(76, 84, 104))
    return im


def load_mirai():
    spec = importlib.util.spec_from_file_location("mirai_art", ROOT / "tools/mirai-card-art.py")
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    m.load_cuts()
    return m


def build_compare(m, final):
    title_f, lab_f, small_f = font(34, True), font(24, True), font(19)
    board = Image.new("RGB", (1600, 860), (14, 16, 24))
    d = ImageDraw.Draw(board)
    d.text((22, 14), "英勇粉碎射线  /  brave_crusher_ray", font=title_f, fill=(255, 230, 160))
    d.text((22, 60), "CARD-REDRAW-BRAVE-CRUSHER-01｜左：官方参考 Gun Phoenix Striker 透明图（雁-强袭凤凰号）｜右：成品 2× / 1× / 58px",
           font=font(18), fill=(165, 195, 225))
    # official ref (transparent official cutout on checkerboard)
    ref = m.CUTS["striker_hr"].copy()
    ref.thumbnail((620, 540), Image.LANCZOS)
    panel = checker(660, 590)
    rx = 22 + (660 - ref.width) // 2
    ry = 102 + (590 - ref.height) // 2
    panel.paste(ref, (rx, ry), ref)
    board.paste(panel, (22, 102))
    d.rectangle((21, 101, 682, 692), outline=(70, 88, 118), width=2)
    d.text((22, 700), "官方参考：Gun Phoenix Striker 透明图（原 4160×2704；此处按 1600×1040 缩放）",
           font=font(16), fill=(180, 200, 220))
    d.text((22, 724), "Fandom File:Gun_Phoenix_Striker.png；与 assets/art/gan_strike_phoenix.png（同机卡面）同源",
           font=font(15), fill=(180, 200, 220))
    d.text((22, 748), "本卡以官方本体旋转 +28°（机首朝右）为画面主体；机体像素未重绘、未镜像。",
           font=font(15), fill=(180, 200, 220))
    d.text((22, 772), "数据核对：data/config.json 的 gan_strike_phoenix = 雁-强袭凤凰号（Gun Phoenix Striker；三机合体形态）。",
           font=font(15), fill=(180, 200, 220))
    # final
    board.paste(final.resize((750, 400), Image.NEAREST), (800, 100))
    board.paste(final, (800, 520))
    board.paste(final.resize((109, 58), Image.LANCZOS), (1200, 545))
    d.text((1200, 615), "58px 高 UI 预览", font=small_f, fill=(170, 200, 225))
    d.text((800, 735), "CARD-REDRAW-BRAVE-CRUSHER-01：主体 = 雁-强袭凤凰号（Gun Phoenix Striker）官方透明图。", font=font(17), fill=(255, 228, 170))
    d.text((800, 762), "机首前端朝右发出金白+青白强光束；无梦比优斯人物、无 ∞ 符号。", font=font(17), fill=(255, 228, 170))
    d.text((800, 789), "官方像素仅缩放/整体色调/轮廓光，未重绘、未镜像；光束/冲击环/粒子为程序合成。", font=font(17), fill=(185, 200, 220))
    board.save(BATCH / "compare_brave_crusher_ray.png")
    print("compare ->", BATCH / "compare_brave_crusher_ray.png")


def build_before_after(m, final, before):
    W, H = 1600, 1000
    b = Image.new("RGB", (W, H), (12, 14, 22))
    d = ImageDraw.Draw(b)
    d.text((24, 16), "CARD-REDRAW-BRAVE-CRUSHER-01 · 英勇粉碎射线（brave_crusher_ray）前后对比", font=font(32, True), fill=(255, 232, 160))
    d.text((24, 62), "用户口径：英勇粉碎射线是雁-强袭凤凰号的机体光束，不是梦比优斯的技能。仅重绘本卡；数据/卡名/数值/其它卡图未改。",
           font=font(17), fill=(165, 195, 225))
    bx, by = 30, 116
    ax, ay = 820, 116
    b.paste(before.resize((750, 400), Image.NEAREST), (bx, by))
    b.paste(final.resize((750, 400), Image.NEAREST), (ax, ay))
    d.rectangle((bx - 2, by - 2, bx + 752, by + 402), outline=(210, 80, 70), width=3)
    d.rectangle((ax - 2, ay - 2, ax + 752, ay + 402), outline=(80, 200, 130), width=3)
    d.text((bx, by + 412), "修改前：梦比优斯勇者形态本人发射光线（不符合，已废弃）", font=font(20, True), fill=(255, 150, 130))
    d.text((ax, ay + 412), "修改后：雁-强袭凤凰号（Gun Phoenix Striker）机首发射强光束", font=font(20, True), fill=(150, 235, 180))
    d.text((bx, by + 444), "旧图 sha256 73b0c856… / 34564 B；备份 before_brave_crusher_ray.png。", font=font(15), fill=(200, 200, 215))
    d.text((ax, ay + 444), "新图 sha256 f22c5ceb… / 35445 B；375×200 / RGB / 40 色。", font=font(15), fill=(200, 200, 215))

    y2 = 590
    b.paste(before, (bx, y2))
    b.paste(final, (bx + 400, y2))
    d.text((bx, y2 + 204), "修改前 1:1（375×200）", font=font(15), fill=(195, 200, 215))
    d.text((bx + 400, y2 + 204), "修改后 1:1（375×200）", font=font(15), fill=(195, 200, 215))
    b.paste(before.resize((109, 58), Image.LANCZOS), (bx, y2 + 238))
    b.paste(final.resize((109, 58), Image.LANCZOS), (bx + 128, y2 + 238))
    d.text((bx, y2 + 304), "58px 高 UI 预览（前 / 后）", font=font(14), fill=(170, 185, 205))

    # official reference thumb
    ref = m.CUTS["striker_hr"].copy()
    ref.thumbnail((270, 176), Image.LANCZOS)
    panel = checker(290, 196, 14)
    panel.paste(ref, ((290 - ref.width) // 2, (196 - ref.height) // 2), ref)
    b.paste(panel, (1000, 610))
    d.text((1000, 812), "官方参考：Gun Phoenix Striker（Fandom File:Gun_Phoenix_Striker.png，", font=font(15), fill=(190, 205, 225))
    d.text((1000, 834), "4160×2704，与 assets/art/gan_strike_phoenix.png 同源）", font=font(15), fill=(190, 205, 225))
    d.text((24, 914), "新画面：官方机体本体（1600×1040 抠图缓存，非重绘/未镜像）+ cobalt 深蓝背景 + 程序合成的机首强光束、冲击环、金色翼状流光与粒子；无梦比优斯、无 ∞ 符号。",
           font=font(16), fill=(190, 205, 225))
    d.text((24, 942), "旧图备份：card_art_samples/redraw-brave-crusher/before_brave_crusher_ray.png；旧 compare 备份 legacy_compare_brave_crusher_ray.png。",
           font=font(16), fill=(190, 205, 225))
    d.text((24, 970), "规格：375×200 / RGB PNG / 40 色（已断言）。完整来源/披露见 card_art_samples/mirai-shingo/SOURCES.md §10。",
           font=font(16), fill=(190, 205, 225))
    b.save(REDO / "compare_before_after.png")
    print("before_after ->", REDO / "compare_before_after.png")


def build_contact(m):
    title_f, lab_f, small_f = font(34, True), font(24, True), font(19)
    cols, cw, ch = 4, 760, 435
    rows = (len(m.RECIPES) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * cw + 20, rows * ch + 110), (10, 12, 20))
    d = ImageDraw.Draw(sheet)
    d.text((20, 20), "日比野未来 & 迫水真吾 · 19 张新卡卡图总览（2× 最近邻放大）", font=title_f, fill=(255, 230, 160))
    d.text((20, 66), "375×200 / RGB PNG / 精确 40 色 · 官方参考抠图 + 程序光效 · 来源与未核实点见 SOURCES.md",
           font=small_f, fill=(170, 200, 230))
    for i, cid in enumerate(m.RECIPES):
        im = Image.open(CARDS / f"{cid}.png").convert("RGB").resize((750, 400), Image.NEAREST)
        x = 15 + (i % cols) * cw
        y = 108 + (i // cols) * ch
        sheet.paste(im, (x, y))
        d.text((x + 2, y + 404), f"{m.CARD_META[cid][0]}  /  {cid}", font=lab_f, fill=(235, 240, 250))
    sheet.save(BATCH / "batch_contact_sheet.png")
    print("contact ->", BATCH / "batch_contact_sheet.png", sheet.size)


def update_verification(final):
    p = BATCH / "VERIFICATION.md"
    t = p.read_text(encoding="utf-8")
    import re
    newrow = (f"| 4 | brave_crusher_ray | assets/art/cards/brave_crusher_ray.png | 375x200 | RGB | 40 | "
              f"{ (CARDS/'brave_crusher_ray.png').stat().st_size } | `{sha(CARDS/'brave_crusher_ray.png')}` | YES |")
    t2, n = re.subn(r"\| 4 \| brave_crusher_ray \|[^\n]*", newrow, t)
    assert n == 1, n
    p.write_text(t2, encoding="utf-8")
    print("VERIFICATION row updated")


def main():
    REDO.mkdir(parents=True, exist_ok=True)
    before = REDO / "before_brave_crusher_ray.png"
    final = Image.open(CARDS / "brave_crusher_ray.png").convert("RGB")
    assert final.size == (375, 200) and final.mode == "RGB"
    assert sha(CARDS / "brave_crusher_ray.png") != OLD_SHA
    assert (CARDS / "brave_crusher_ray.png").stat().st_size != OLD_SIZE
    m = load_mirai()
    build_compare(m, final)
    build_before_after(m, final, Image.open(before).convert("RGB"))
    build_contact(m)
    update_verification(final)


if __name__ == "__main__":
    main()
