"""A 组（GUTS/胜利队线）8 张卡图自检对比表 + 总览拼版。"""
import os
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(r"D:\ultraroglike")
REF = ROOT / "assets/ref/cardart-guts"
CARDS = ROOT / "assets/art/cards"
OUT = ROOT / "card_art_samples/guts"
OUT.mkdir(parents=True, exist_ok=True)
FONT = "C:/Windows/Fonts/msyh.ttc"
FONT_B = "C:/Windows/Fonts/msyhbd.ttc"


def font(size, bold=False):
    return ImageFont.truetype(FONT_B if bold else FONT, size)


CARDS_META = [
    dict(
        id="falcon_armament", cn="武装化改造", form="ガッツウイング1号（GUTS Wing 1）",
        refs=[("assets/ref/cardart-guts/guts_wing1_official_1.jpg", "Bandai 官方商品『DX GUTSビークル ガッツウイング１号』商品图")],
        check="T1 飞燕一号特有卡（技能：获得 6 层炮火）。官方 GUTS Wing 1 飞行形态、机首与翼面武器舱造型保留；机首光束与翼面武器舱能量光效为程序合成。",
    ),
    dict(
        id="exj_freeze", cn="冷冻光束", form="ガッツウイングEX-J（GUTS Wing EX-J）",
        refs=[("assets/ref/cardart-guts/exj2025_newscast_feature4.jpg", "Bandai 2025『ウルトライドクロニクル ガッツウイングEX-J』官方商品图")],
        check="T3 飞燕EX-J号特有卡（光线攻击）。官方 EX-J 飞行形态本体；官方设定 α号 装备ハイパーコールドビーム，冷光束与冰晶为程序合成。",
    ),
    dict(
        id="exj_heat", cn="高热光束", form="ガッツウイングEX-J（GUTS Wing EX-J）",
        refs=[("assets/ref/cardart-guts/exj2025_newscast_feature4.jpg", "Bandai 2025『ウルトライドクロニクル ガッツウイングEX-J』官方商品图")],
        check="T3 飞燕EX-J号特有卡（光线攻击）。官方 EX-J 飞行形态本体；官方设定 β号 装备ハイパーメルトガン，橙红高热光束与火星为程序合成。",
    ),
    dict(
        id="max_cannon", cn="麦克斯炮", form="アートデッセイ号（Artdessei；项目 id yagdrasil / 雅格迪斯号）",
        refs=[("assets/ref/cardart-guts/bandai_1000076069_1.jpg", "Bandai『ポピニカプラス サウンド母艦アートデッセイ号セット』官方商品图"),
              ("assets/art_hd/yagdrasil.png", "既有官方立绘（本体来源）")],
        check="T4 雅格迪斯号特有卡（光线攻击）。本体采用项目既有官方立绘（ARTDESSEI 官方造型，900×480），背景与地球沿用；主炮光束/光效为程序合成。",
    ),
    dict(
        id="spark_cannon", cn="火花轰炮", form="ガッツイーグルαスペリオル（GUTS Eagle α Speriol）",
        refs=[("assets/ref/cardart-guts/sperio_ref_daina51.jpg", "Bandai ポピニカ SGM-09 ガッツイーグル アルファスペリオル 官方商品实物照片")],
        check="T2 斯佩里奥号特有卡（火力攻击）。本体采用官方 SGM-09 商品实物照片；SGM-09 玩具盒标注可再现「スパークボンバー発射形態」，本卡以官方闭鼻形态 + 程序合成炮口能量演出。",
    ),
    dict(
        id="three_body", cn="三体战术", form="ガッツイーグル α号 / β号 / γ号（GUTS Eagle）",
        refs=[("assets/ref/cardart-guts/guts_eagle_atpress_4.jpg", "官方 ガッツイーグルα号"),
              ("assets/ref/cardart-guts/guts_eagle_atpress_6.jpg", "官方 ガッツイーグルβ号"),
              ("assets/ref/cardart-guts/guts_eagle_atpress_8.jpg", "官方 ガッツイーグルγ号")],
        check="T3 胜利神鹰号形态卡（技能：切换为分离形态）。三机均取自 Bandai 2024『ウルトライドクロニクル ガッツイーグル』官方商品图之 α/β/γ 单机，位置与光带为程序构图，未改机体。",
    ),
    dict(
        id="neo_max_cannon", cn="新麦克斯炮", form="クラーコフNF-3000（Clarkov NF-3000；id kurakof）",
        refs=[("assets/art_hd/kurakof.png", "既有官方立绘（本体来源；官方设定造型）")],
        check="T4 库拉克呼号特有卡（光线攻击）。本体采用项目既有官方立绘（900×480）；官方设定库拉克呼可装备ネオマキシマ砲（最终章），蓝白主束/电气为程序合成，发射点为演出推定。",
    ),
    dict(
        id="gyuvern_cannon", cn="居韦恩炮", form="クラーコフNF-3000（Clarkov NF-3000；id kurakof）",
        refs=[("assets/art_hd/kurakof.png", "既有官方立绘（本体来源；官方设定造型）")],
        check="T4 库拉克呼号特有卡。官方设定库拉克呼装备ギューベルン砲（热射线，本编未使用）；以官方立绘机体 + 双侧热射线/火花程序合成，发射口位置与双束形态属演出推定。",
    ),
]


def wrap(draw, text, max_w, f):
    lines, cur = [], ""
    for ch in text:
        if draw.textlength(cur + ch, font=f) <= max_w:
            cur += ch
        else:
            lines.append(cur)
            cur = ch
    if cur:
        lines.append(cur)
    return lines


def draw_lines(draw, xy, text, f, fill, max_w, line_h):
    x, y = xy
    for line in wrap(draw, text, max_w, f):
        draw.text((x, y), line, font=f, fill=fill)
        y += line_h
    return y


def make_ref_panel(meta):
    """返回一个 600x600 的官方参考拼图。"""
    panel = Image.new("RGB", (600, 600), (8, 10, 15))
    d = ImageDraw.Draw(panel)
    refs = meta["refs"]
    if len(refs) == 1:
        p = (ROOT / refs[0][0]) if not os.path.isabs(refs[0][0]) else Path(refs[0][0])
        im = Image.open(p).convert("RGB")
        im.thumbnail((596, 596), Image.LANCZOS)
        panel.paste(im, ((600 - im.width) // 2, (600 - im.height) // 2))
    else:
        cols = 2
        rows = (len(refs) + 1) // 2
        cell = (300, 300)
        for i, (path, _) in enumerate(refs):
            p = (ROOT / path) if not os.path.isabs(path) else Path(path)
            im = Image.open(p).convert("RGB")
            im.thumbnail((cell[0] - 10, cell[1] - 44), Image.LANCZOS)
            x = (i % cols) * cell[0] + (cell[0] - im.width) // 2
            y = (i // cols) * cell[1] + 6
            panel.paste(im, (x, y))
            lab = refs[i][1]
            f = font(14)
            for li, line in enumerate(wrap(d, lab, cell[0] - 12, f)[:2]):
                d.text(((i % cols) * cell[0] + 6, y + cell[1] - 40 + li * 17), line, font=f, fill=(190, 200, 220))
    return panel


def make_sheet(meta):
    W, H = 1680, 1070
    ink = (238, 243, 252)
    sub = (150, 165, 190)
    accent = (120, 205, 255)
    good = (140, 235, 170)
    im = Image.new("RGB", (W, H), (13, 16, 24))
    d = ImageDraw.Draw(im)
    d.text((44, 22), "A 组（GUTS/胜利队线）· 机体特有卡自检对比表", font=font(32, True), fill=ink)
    d.text((W - 330, 34), "art · 2026-12-17", font=font(20), fill=sub)
    d.line((44, 82, W - 44, 82), fill=(45, 58, 80), width=2)
    d.text((44, 96), f"{meta['cn']}  /  {meta['id']}", font=font(30, True), fill=accent)
    # left reference
    panel = make_ref_panel(meta)
    d.rounded_rectangle((40, 142, 648, 752), radius=10, outline=(45, 58, 80), width=2)
    im.paste(panel, (44, 146))
    y = draw_lines(d, (44, 766), f"官方参考：{meta['form']}", font(19, True), ink, 610, 26)
    for _, label in meta["refs"]:
        y = draw_lines(d, (44, y + 1), label, font(16), sub, 610, 22)
    # right final
    final = Image.open(CARDS / (meta["id"] + ".png")).convert("RGB")
    big = final.resize((750, 400), Image.NEAREST)
    d.rounded_rectangle((700, 142, 1460, 552), radius=10, outline=(45, 58, 80), width=2, fill=(8, 10, 15))
    im.paste(big, (705, 147))
    d.text((700, 564), "成品 2× 放大预览（最近邻，便于看像素与结构）", font=font(19), fill=sub)
    d.rounded_rectangle((700, 602, 1085, 812), radius=8, outline=(45, 58, 80), width=2, fill=(8, 10, 15))
    im.paste(final, (705, 607))
    d.text((700, 822), "成品 1:1（375×200）", font=font(19), fill=sub)
    ui = final.resize((109, 58), Image.LANCZOS)
    ui_big = ui.resize((327, 174), Image.NEAREST)
    d.text((1128, 596), "UI 卡面 58px 高度预览", font=font(19, True), fill=ink)
    d.rounded_rectangle((1128, 628, 1460, 806), radius=8, outline=(45, 58, 80), width=2, fill=(20, 23, 32))
    im.paste(ui_big, (1130, 630))
    im.paste(ui, (1228, 818))
    d.text((1128, 880), "放大 3×（上，最近邻）与实际尺寸（下，109×58）", font=font(16), fill=sub)
    d.line((44, 918, W - 44, 918), fill=(45, 58, 80), width=2)
    d.text((44, 930), "规格：375×200 · RGB PNG · 40 色；对应文件：assets/art/cards/" + meta["id"] + ".png",
           font=font(20, True), fill=ink)
    d.text((44, 962), "自检：", font=font(20, True), fill=good)
    y2 = draw_lines(d, (132, 962), meta["check"], font(19), ink, 1490, 27)
    draw_lines(d, (44, max(y2 + 2, 996)),
               "通用检查：无驾驶员/人间体/奥特曼/人物；无叠字/水印/边框；机体只做官方图抠图、等比缩放与整体色调统一，未重绘结构；"
               "光效/背景为程序合成。", font(18), sub, 1590, 25)
    im.save(OUT / f"compare_{meta['id']}.png", "PNG")
    print("sheet ->", meta["id"])


def make_contact():
    cols = 4
    cols_w = 750
    W = cols * cols_w + (cols + 1) * 20
    H = 90 + 2 * (400 + 56) + 60 + 180 + 40
    im = Image.new("RGB", (W, H), (13, 16, 24))
    d = ImageDraw.Draw(im)
    d.text((28, 22), "A 组（GUTS/胜利队线）· 八张机体特有卡总览（2× 最近邻放大）", font=font(32, True), fill=(238, 243, 252))
    for i, meta in enumerate(CARDS_META):
        x = 20 + (i % cols) * (cols_w + 20)
        y = 84 + (i // cols) * (400 + 56)
        final = Image.open(CARDS / (meta["id"] + ".png")).convert("RGB")
        big = final.resize((750, 400), Image.NEAREST)
        im.paste(big, (x, y))
        d.rectangle((x - 1, y - 1, x + 750, y + 400), outline=(45, 58, 80), width=2)
        d.text((x, y + 408), f"{meta['cn']}  /  {meta['id']}", font=font(22, True), fill=(238, 243, 252))
    y0 = 84 + 2 * (400 + 56) + 20
    d.text((24, y0), "UI 58px 高度实际尺寸（109×58，2× 最近邻放大）", font=font(22, True), fill=(120, 205, 255))
    for i, meta in enumerate(CARDS_META):
        final = Image.open(CARDS / (meta["id"] + ".png")).convert("RGB")
        ui = final.resize((109, 58), Image.LANCZOS).resize((218, 116), Image.NEAREST)
        im.paste(ui, (24 + i * 280, y0 + 36))
    im.save(OUT / "batch_contact_sheet.png", "PNG")
    print("contact sheet")


def main():
    for meta in CARDS_META:
        make_sheet(meta)
    make_contact()


if __name__ == "__main__":
    main()
