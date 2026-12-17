"""CHESTER-B1：生成 6 张官方参考 vs 成品自检对比表 + 1 张总览拼版。

输入：card_art_samples/chester/ 之外的 finals 在 assets/art/cards/；
官方参考图开发期在 assets/ref/chester/。只读这些图，写入 card_art_samples/chester/。
"""
import os
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(r"D:\ultraroglike")
REF = ROOT / "assets/ref/chester"
CARDS = ROOT / "assets/art/cards"
OUT = ROOT / "card_art_samples/chester"
OUT.mkdir(parents=True, exist_ok=True)

FONT = "C:/Windows/Fonts/msyh.ttc"
FONT_B = "C:/Windows/Fonts/msyhbd.ttc"


def font(size, bold=False):
    return ImageFont.truetype(FONT_B if bold else FONT, size)


CARDS_META = [
    dict(
        id="abylock_missile", cn="阿比洛克导弹", form="クロムチェスターγ（Chrom Chester γ）",
        ref="atpress_5.jpg", ref_note="γ 机：阿比洛克微型导弹搭载机；出自 Bandai 2024 ウルトライドクロニクル（Ultraid Chronicle）官方稿件图",
        check="T1 突击型切斯特特有卡；画面为官方 γ 机 + 阿比洛克导弹群（三段波次视觉）；机体未重绘。",
    ),
    dict(
        id="strike_vanisher", cn="突击射线", form="ストライクチェスター（Strike Chester）",
        ref="atpress_7.jpg", ref_note="Strike Chester：α+β+γ 三机合体；出自 Bandai 2024 ウルトライドクロニクル（Ultraid Chronicle）官方稿件图",
        check="T2 突击型切斯特·合体特有卡；沿用官方合体形态，炮塔发射能量光束为程序合成光效。",
    ),
    dict(
        id="mega_cannon_vanisher", cn="百万加农突击射线", form="メガキャノンチェスター（Mega Cannon Chester）",
        ref="atpress_8.jpg", ref_note="Mega Cannon Chester：α+β+γ 陆战炮形态，双联加农炮；官方 2024 商品图",
        check="T3 百万加农炮切斯特特有卡；双联加农炮为官方形态，暖色光束与护盾碎光为程序合成。",
    ),
    dict(
        id="ultimate_vanisher_charge", cn="终极射线充能", form="ハイパーストライクチェスター（Hyper Strike Chester）",
        ref="atpress_2.jpg", ref_note="Hyper Strike Chester：Strike Chester + δ 四机合体；官方 2024 商品图（@Press 稿件）",
        check="T4 姬矢准版特有卡（技能）；官方四机合体形态 + 能量汇聚/电弧效果，表现“充能”。",
    ),
    dict(
        id="ultimate_vanisher_shot", cn="终极射线射击", form="ハイパーストライクチェスター（Hyper Strike Chester）",
        ref="atpress_2.jpg", ref_note="Hyper Strike Chester：Strike Chester + δ 四机合体；官方 2024 商品图（@Press 稿件）",
        check="T4 姬矢准版特有卡（光线攻击）；官方机体 + 大口径合流光束，表现“终极射线”。",
    ),
    dict(
        id="hyper_strike_vanisher", cn="超级突入射击", form="ハイパーストライクチェスター（Hyper Strike Chester）",
        ref="atpress_2.jpg", ref_note="Hyper Strike Chester：Strike Chester + δ 四机合体；官方 2024 商品图（@Press 稿件）",
        check="T4 千树怜版特有卡（光线攻击）；官方机体 + 多道锐利突入光束与橙白碎片效果，区别于充能/终极射线。",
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


def make_sheet(meta):
    W, H = 1680, 1070
    IMG_BG = (13, 16, 24)
    ink = (238, 243, 252)
    sub = (150, 165, 190)
    accent = (120, 205, 255)
    good = (140, 235, 170)
    im = Image.new("RGB", (W, H), IMG_BG)
    d = ImageDraw.Draw(im)
    # header
    d.text((44, 22), "CHESTER-B1 · 卡图自检对比表", font=font(34, True), fill=ink)
    d.text((W - 330, 34), "art · 2026-12-17", font=font(20), fill=sub)
    d.line((44, 82, W - 44, 82), fill=(45, 58, 80), width=2)
    d.text((44, 96), f"{meta['cn']}  /  {meta['id']}", font=font(30, True), fill=accent)

    # left: official reference
    ref_im = Image.open(REF / meta["ref"]).convert("RGB")
    ref_show = ref_im.resize((600, 600), Image.LANCZOS)
    d.rounded_rectangle((40, 142, 648, 752), radius=10, outline=(45, 58, 80), width=2, fill=(8, 10, 15))
    im.paste(ref_show, (44, 146))
    y = draw_lines(d, (44, 766), f"官方参考：{meta['form']}", font(19, True), ink, 610, 26)
    y = draw_lines(d, (44, y + 2), meta["ref_note"], font(18), sub, 610, 25)
    d.text((44, y + 2), "Bandai 官方商品图（©円谷プロ / BANDAI SPIRITS）", font=font(17), fill=sub)

    # right: final at 2x nearest, 1x, and 58px-height preview
    final = Image.open(CARDS / (meta["id"] + ".png")).convert("RGB")
    big = final.resize((750, 400), Image.NEAREST)
    d.rounded_rectangle((700, 142, 1460, 552), radius=10, outline=(45, 58, 80), width=2, fill=(8, 10, 15))
    im.paste(big, (705, 147))
    d.text((700, 564), "成品 2× 放大预览（最近邻，便于看像素与结构）", font=font(19), fill=sub)
    # 1:1
    d.rounded_rectangle((700, 602, 1085, 812), radius=8, outline=(45, 58, 80), width=2, fill=(8, 10, 15))
    im.paste(final, (705, 607))
    d.text((700, 822), "成品 1:1（375×200）", font=font(19), fill=sub)
    # 58px height UI preview
    ui = final.resize((109, 58), Image.LANCZOS)
    ui_big = ui.resize((327, 174), Image.NEAREST)
    d.text((1128, 596), "UI 卡面 58px 高度预览", font=font(19, True), fill=ink)
    d.rounded_rectangle((1128, 628, 1460, 806), radius=8, outline=(45, 58, 80), width=2, fill=(20, 23, 32))
    im.paste(ui_big, (1130, 630))
    im.paste(ui, (1228, 818))
    d.text((1128, 880), "放大 3×（上，最近邻）与实际尺寸（下，109×58）", font=font(16), fill=sub)

    # facts / conclusion
    d.line((44, 918, W - 44, 918), fill=(45, 58, 80), width=2)
    d.text((44, 930), "规格：375×200 · RGB PNG · 40 色；对应文件：assets/art/cards/" + meta["id"] + ".png",
           font=font(20, True), fill=ink)
    d.text((44, 962), "自检：", font=font(20, True), fill=good)
    draw_lines(d, (132, 962), meta["check"], font(19), ink, 1490, 27)
    y2 = draw_lines(d, (44, 998), "通用检查：无驾驶员/人间体/奥特曼/其他人格；无文字叠字与水印；卡面只保留官方机体本体及其官方涂装标识；"
                                 "机体像素直接取自官方商品图（等比缩放 + 整体色调统一），未重绘结构。", font(18), sub, 1590, 25)
    d.text((44, 1036), "流程：官方商品图抠图 + Pillow/NumPy 程序合成光效（tools/chester-card-art.py）；纯背景由 Z-Image fx_zimage_api.json 生成（seed 20261217）。",
           font=font(16), fill=sub)
    out = OUT / f"compare_{meta['id']}.png"
    im.save(out, "PNG")
    print("sheet ->", out)


def make_contact():
    W = 3 * 750 + 4 * 24
    H = 90 + 2 * (400 + 56) + 60 + 180 + 50
    im = Image.new("RGB", (W, H), (13, 16, 24))
    d = ImageDraw.Draw(im)
    d.text((30, 24), "CHESTER-B1 · 六张机体特有卡总览（2× 最近邻放大）", font=font(34, True), fill=(238, 243, 252))
    # 2 rows x 3 cols
    for i, meta in enumerate(CARDS_META):
        col, row = i % 3, i // 3
        x = 24 + col * (750 + 24)
        y = 84 + row * (400 + 56)
        final = Image.open(CARDS / (meta["id"] + ".png")).convert("RGB")
        big = final.resize((750, 400), Image.NEAREST)
        im.paste(big, (x, y))
        d.rectangle((x - 1, y - 1, x + 750, y + 400), outline=(45, 58, 80), width=2)
        d.text((x, y + 408), f"{meta['cn']}  /  {meta['id']}", font=font(22, True), fill=(238, 243, 252))
    # 58px row
    y0 = 84 + 2 * (400 + 56) + 20
    d.text((24, y0), "UI 58px 高度实际尺寸（109×58，2× 最近邻放大）", font=font(22, True), fill=(120, 205, 255))
    for i, meta in enumerate(CARDS_META):
        final = Image.open(CARDS / (meta["id"] + ".png")).convert("RGB")
        ui = final.resize((109, 58), Image.LANCZOS).resize((218, 116), Image.NEAREST)
        x = 24 + i * (250)
        im.paste(ui, (x, y0 + 36))
    im.save(OUT / "batch_contact_sheet.png", "PNG")
    print("contact ->", OUT / "batch_contact_sheet.png")


def main():
    for meta in CARDS_META:
        make_sheet(meta)
    make_contact()


if __name__ == "__main__":
    main()
