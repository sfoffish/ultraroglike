"""第二波 A 组（UGM 线）自检对比表（8 张完成卡）+ 总览 + blocked 注记。"""
import os
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(r"D:\ultraroglike")
REF = ROOT / "assets/ref/cardart-ugm"
CARDS = ROOT / "assets/art/cards"
OUT = ROOT / "card_art_samples/ugm"
OUT.mkdir(parents=True, exist_ok=True)
FONT = "C:/Windows/Fonts/msyh.ttc"
FONT_B = "C:/Windows/Fonts/msyhbd.ttc"


def font(size, bold=False):
    return ImageFont.truetype(FONT_B if bold else FONT, size)


META = [
    dict(
        id="ugm_monster_analysis", cn="怪兽分析摄影", form="スカイハイヤー（Sky Higher；项目名 空中战车）",
        refs=[("fuj09226_0.jpg", "Fujimi 1/350『単座式主力多目的戦闘攻撃機 スカイハイヤー』官方商品图（©円谷プロ）")],
        check="T2 空中战车特有卡（技能）。本体取自 Fujimi 官方商品图（2024）；机首 Body Research Ray 扫描锥/分析环/网格为程序合成。官方设定：机首搭载以图像分析怪兽能力的ボディリサーチ・レイ。",
    ),
    dict(
        id="silver_eagle_joint", cn="银鹰联合射击", form="シルバーガル（Silver Gull；项目名 银色雄鹰）合体形态",
        refs=[("hma83243_0.jpg", "HMA 2025『ウルトライドクロニクル UGM主力戦闘機 シルバーガル』官方商品图（合体形态；©円谷プロ）")],
        check="T3 银色雄鹰特有卡（合体形态联合攻击）。合体形态取自 HMA 官方商品图；多炮门联合射击光效为程序合成；官方设定：α号高速机叠于β号倾斜旋翼全翼机之上，分离/合体可还原。",
    ),
    dict(
        id="silver_eagle_tactic", cn="战术机动", form="シルバーガル（Silver Gull；项目名 银色雄鹰）合体形态",
        refs=[("hma83243_0.jpg", "HMA 2025 官方商品图（合体形态；©円谷プロ）")],
        check="T3 银色雄鹰特有卡（合体形态技能）。官方 HMA 合体形态本体；护盾环/规避速度线/轮廓光为程序合成；无对照虚构机体。",
    ),
    dict(
        id="silver_eagle_split", cn="分离机动", form="シルバーガル α号 / β号（分离形态）",
        refs=[("dengeki_34.jpg", "HMA 官方 α号商品图（高速机；©円谷プロ）"),
              ("dengeki_22.jpg", "HMA 官方 β号商品图（倾斜旋翼全翼机；©円谷プロ）"),
              ("hma83243_0.jpg", "HMA 官方合体形态商品图")],
        check="T3 银色雄鹰形态卡（分离）。α号/β号均为 HMA 2025 官方商品图（α、β 2 机构成，可分离合体）；分离闪光、轨迹与两侧光环为程序合成；未混用其他机体。",
    ),
    dict(
        id="silver_eagle_lure", cn="β号诱敌机动", form="シルバーガル β号（倾斜旋翼全翼机）",
        refs=[("dengeki_22.jpg", "HMA 官方 β号商品图（©円谷プロ）")],
        check="T3 银色雄鹰分离形态技能。β号单机取自 HMA 官方商品图；橙色诱敌信标/脉冲环/左侧瞄准图形为程序合成；无人物/文字/水印。",
    ),
    dict(
        id="silver_eagle_dash", cn="α号折刀飞行", form="シルバーガル α号（高速机）",
        refs=[("dengeki_34.jpg", "HMA 官方 α号商品图（©円谷プロ）")],
        check="T3 银色雄鹰分离形态攻击。α号单机取自 HMA 官方商品图；俯冲速度线/橙色刀锋弧/机首光束为程序合成。官方战法「フォーメーション・ヤマト」：α号先行急上升、β号自下方折刀攻击。",
    ),
    dict(
        id="silver_eagle_merge", cn="合体机动", form="シルバーガル α号 + β号 → 合体形态",
        refs=[("dengeki_34.jpg", "HMA 官方 α号商品图"),
              ("dengeki_22.jpg", "HMA 官方 β号商品图"),
              ("hma83243_0.jpg", "HMA 官方合体形态商品图")],
        check="T3 银色雄鹰技能（恢复合体形态）。α号、β号与合体形态均取自 HMA 官方商品图；对接锁定光环/汇合光带/火花为程序合成；未改造机体。",
    ),
    dict(
        id="ugm_mothership_repair", cn="母舰修整", form="スペースマミー（Space Mammy；项目名 宇宙妈咪号）",
        refs=[("tm_09.jpg", "讲谈社 TELEMAGA 刊载《ウルトラマン80》官方剧照（©円谷プロ PHOTO／講談社）；成品已裁除版权行")],
        check="T4 宇宙妈咪号特有卡（技能）。底图为官方剧照（968×943；成品裁取 y=104..620、深蓝调色、保留舰体/海面/烟雾）；护盾穹顶/维修光束/焊花为程序合成；版权行不进入成品。",
    ),
]
BLOCKED = ["ugm_spark_ray", "ugm_r1_missile", "ugm_laser_gun", "ugm_flame_gun", "amoeba_overflow"]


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
    panel = Image.new("RGB", (600, 600), (8, 10, 15))
    d = ImageDraw.Draw(panel)
    refs = meta["refs"]
    if len(refs) == 1:
        im = Image.open(REF / refs[0][0]).convert("RGB")
        im.thumbnail((596, 596), Image.LANCZOS)
        panel.paste(im, ((600 - im.width) // 2, (600 - im.height) // 2))
    else:
        cols, rows = 2, (len(refs) + 1) // 2
        cell = (300, 300)
        for i, (path, _) in enumerate(refs):
            im = Image.open(REF / path).convert("RGB")
            im.thumbnail((cell[0] - 10, cell[1] - 46), Image.LANCZOS)
            x = (i % cols) * cell[0] + (cell[0] - im.width) // 2
            y = (i // cols) * cell[1] + 6
            panel.paste(im, (x, y))
            f = font(14)
            for li, line in enumerate(wrap(d, refs[i][1], cell[0] - 12, f)[:2]):
                d.text(((i % cols) * cell[0] + 6, y + cell[1] - 42 + li * 17), line, font=f, fill=(190, 200, 220))
    return panel


def make_sheet(meta):
    W, H = 1680, 1070
    ink, sub, accent, good = (238, 243, 252), (150, 165, 190), (120, 205, 255), (140, 235, 170)
    im = Image.new("RGB", (W, H), (13, 16, 24))
    d = ImageDraw.Draw(im)
    d.text((44, 22), "第二波 A 组（UGM 线）· 机体特有卡自检对比表", font=font(32, True), fill=ink)
    d.text((W - 330, 34), "art · 2026-12-17", font=font(20), fill=sub)
    d.line((44, 82, W - 44, 82), fill=(45, 58, 80), width=2)
    d.text((44, 96), f"{meta['cn']}  /  {meta['id']}", font=font(30, True), fill=accent)
    panel = make_ref_panel(meta)
    d.rounded_rectangle((40, 142, 648, 752), radius=10, outline=(45, 58, 80), width=2)
    im.paste(panel, (44, 146))
    y = draw_lines(d, (44, 766), f"官方参考：{meta['form']}", font(19, True), ink, 610, 26)
    for _, label in meta["refs"]:
        y = draw_lines(d, (44, y + 1), label, font(14), sub, 610, 20)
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
               "通用检查：无驾驶员/人间体/奥特曼/人物；无叠字/水印/边框；本体只做官方图抠图/缩放/调色，未重绘结构；"
               "背景与光效为程序合成。参考图上的 ©/角标仅存在于自检表，不进入成品。", font(17), sub, 1590, 24)
    im.save(OUT / f"compare_{meta['id']}.png", "PNG")
    print("sheet ->", meta["id"])


def make_contact():
    cols, cw = 4, 750
    W = cols * cw + (cols + 1) * 20
    H = 84 + 2 * (400 + 56) + 24 + 160 + 24 + 32
    im = Image.new("RGB", (W, H), (13, 16, 24))
    d = ImageDraw.Draw(im)
    d.text((28, 22), "第二波 A 组（UGM 线）· 八张完成卡总览（2× 最近邻放大）", font=font(32, True), fill=(238, 243, 252))
    for i, meta in enumerate(META):
        x = 20 + (i % cols) * (cw + 20)
        y = 84 + (i // cols) * (400 + 56)
        final = Image.open(CARDS / (meta["id"] + ".png")).convert("RGB")
        im.paste(final.resize((750, 400), Image.NEAREST), (x, y))
        d.rectangle((x - 1, y - 1, x + 750, y + 400), outline=(45, 58, 80), width=2)
        d.text((x, y + 408), f"{meta['cn']}  /  {meta['id']}", font=font(22, True), fill=(238, 243, 252))
    y0 = 84 + 2 * (400 + 56) + 12
    d.text((24, y0), "UI 58px 高度实际尺寸（109×58，2× 最近邻放大）", font=font(22, True), fill=(120, 205, 255))
    for i, meta in enumerate(META):
        final = Image.open(CARDS / (meta["id"] + ".png")).convert("RGB")
        ui = final.resize((109, 58), Image.LANCZOS).resize((218, 116), Image.NEAREST)
        im.paste(ui, (24 + i * 280, y0 + 36))
    d.text((24, y0 + 164), "BLOCKED（未产出，不凑数）：" + "、".join(BLOCKED),
           font=font(21, True), fill=(255, 190, 120))
    d.text((24, y0 + 194), "原因：无可确认的官方本体/武器参考（Space 7 无官方可下载全貌图；R-1 导弹、Riser Gun 剧中原型、宇宙阿米巴无合格官方参考）——详见 SOURCES.md。",
           font=font(17), fill=(160, 170, 188))
    im.save(OUT / "batch_contact_sheet.png", "PNG")
    print("contact sheet")


if __name__ == "__main__":
    for m in META:
        make_sheet(m)
    make_contact()
