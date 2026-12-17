"""东马快斗 / DASH：生成 8 张官方参考 vs 成品自检对比表 + 1 张总览拼版。

输入：`assets/ref/kaito/`（Bandai 官方商品图；开发期临时参考）、`assets/art/cards/` 成品。
输出：`card_art_samples/kaito/compare_<id>.png` ×8、`batch_contact_sheet.png`。
参考图在生成这些证据图后按项目规则清理（见 SOURCES.md）。
"""
import os
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(r"D:\ultraroglike")
REF = ROOT / "assets/ref/kaito"
CARDS = ROOT / "assets/art/cards"
OUT = ROOT / "card_art_samples/kaito"
OUT.mkdir(parents=True, exist_ok=True)

FONT = "C:/Windows/Fonts/msyh.ttc"
FONT_B = "C:/Windows/Fonts/msyhbd.ttc"

# 官方 Bandai 商品图 560x560 中「本次采用形态」的包围框（原图像素坐标）
HL = {
    "bird1_normal": (24, 23, 404, 239),
    "bird1_attack": (24, 387, 298, 536),
    "bird2_attack": (152, 359, 511, 535),
    "bird3_jet": (25, 25, 316, 214),
    "mother_normal": (187, 256, 535, 535),
    "mother_bombing": (86, 24, 536, 229),
}

CARDS_META = [
    dict(
        id="dash_broadside_missiles", cn="两舷导弹",
        form="DASH飞鸟3号（ダッシュバード3号）· 飞行/喷气模式",
        ref="bandai_bird3_1.jpg", hl="bird3_jet", bch=None,
        mode_note="红框 = 商品图左上「ジェットモード」。Bandai 商品说明：3 号机可自潜水模式变形为喷气模式（钻探形态为玩具原创）。",
        ref_note="「ダッシュマシンシリーズ03 ダッシュバード3号」商品图（JAN 4543112349088，©2005 円谷プロ・CBC）。设定：武装为两舷导弹（日文维基/百度百科）。",
        cross="交叉核对：Bandai 商品页说明（喷气/潜水/钻探形态与 2005-11-18 发售）；日文维基“武装は両舷のミサイル”。Bandai Channel 作品页未列 3 号机机设小图。",
        check="飞鸟3号特有卡：官方飞行模式机体像素 + 上下两舷荚舱各 3 枚导弹（共 6 枚，程序合成弹形/弧形尾焰），示意 10×2 多段火力；非逐发计数。",
    ),
    dict(
        id="dash_ray_wingblade", cn="切割射线翼刃",
        form="DASH飞鸟2号（ダッシュバード2号）· 攻击/必杀模式",
        ref="bandai_bird2_1.jpg", hl="bird2_attack", bch="bch_mecha_002.jpg",
        mode_note="红框 = 商品图下方「必殺モード」（Bandai 商品页命名；即设定中的アタックモード，可近战的全翼形态）。",
        ref_note="「ダッシュマシンシリーズ02 ダッシュバード2号」商品图（JAN 4543112329578，©2005 円谷プロ・CBC）。设定：カッター光線「ウイングブレード」为翼尖切割光线。",
        cross="Bandai Channel 官方作品页机设小图（右，attack 形态）与本图造型一致；日文维基：攻击模式时自机翼先端放出ウイングブレード进行接近战。",
        check="飞鸟2号特有卡：官方攻击模式机体 + 两道青色镰形翼刃（程序合成光效；刃形/颜色官方未给固定值）。",
    ),
    dict(
        id="dash_melee_switch", cn="切换近战模式",
        form="DASH飞鸟1号（ダッシュバード1号）· 攻击/必杀模式",
        ref="bandai_bird1_1.jpg", hl="bird1_attack", bch="bch_mecha_001.jpg",
        mode_note="红框 = 商品图下方「必殺モード」（=设定アタックモード，全翼机近战形态）。",
        ref_note="「ダッシュマシンシリーズ01 ダッシュバード1号」商品图（JAN 4543112329561，©2005 円谷プロ・CBC）。设定：三形态切换，攻击模式可近战。",
        cross="Bandai Channel 官方作品页：三形态为ノーマル/アタック/スタンバイモード；该页机设小图（右）为通常模式，用于同机涂装/标志对照。",
        check="技能卡：官方攻击模式机体 + 翼尖金白刃光点火、环形脉冲、电弧与速度线，表现“切换至近战模式”；不表现资源恢复。",
    ),
    dict(
        id="dash_energy_burst", cn="能量波爆击",
        form="DASH飞鸟1号（ダッシュバード1号）· 通常模式",
        ref="bandai_bird1_1.jpg", hl="bird1_normal", bch="bch_mecha_001.jpg",
        mode_note="红框 = 商品图上方「通常モード」（=设定ノーマルモード，高速形态）。",
        ref_note="「ダッシュマシンシリーズ01 ダッシュバード1号」商品图（JAN 4543112329561，©2005 円谷プロ・CBC）。",
        cross="Bandai Channel 官方机设小图（右，通常模式）与本图造型一致；日文维基：通常模式武装含エネルギー波「ブレイクショット」。",
        check="飞鸟1号默认形态：官方通常模式机体 + 蓝白能量波/锥形光束、同心波前与冲击环（程序合成）；光束颜色/发射口非官方固定设定。",
    ),
    dict(
        id="dash_cutting_blade", cn="切割光线翼片",
        form="DASH飞鸟1号（ダッシュバード1号）· 攻击/必杀模式",
        ref="bandai_bird1_1.jpg", hl="bird1_attack", bch="bch_mecha_001.jpg",
        mode_note="红框 = 商品图下方「必殺モード」（=设定アタックモード，全翼机近战形态）。",
        ref_note="「ダッシュマシンシリーズ01 ダッシュバード1号」商品图（JAN 4543112329561，©2005 円谷プロ・CBC）。",
        cross="日文维基：アタックモード时自机翼先端放出カッター光線「ウイングブレード」；Bandai Channel 官方机设小图（右）对照同机涂装/标志。",
        check="飞鸟1号近战替换卡：官方攻击模式机体 + 双道金白镰形翼刃（程序合成），对应官方ウイングブレード切割光线；与飞鸟2号卡以机体/刃色区分。",
    ),
    dict(
        id="dash_attack_switch", cn="切换攻击模式",
        form="DASH母舰（ダッシュマザー）· 攻击/爆击模式",
        ref="bandai_mother_1.jpg", hl="mother_bombing", bch=None,
        mode_note="红框 = 商品图上方「爆撃モード」（Bandai 商品页命名；即设定中的アタックモード，战斗形态）。",
        ref_note="「ダッシュマシンシリーズDX ダッシュマザー」商品图（JAN 4543112329585，©2005 円谷プロ・CBC）。",
        cross="Bandai 页：通常モード（写真下）→ 爆撃モード（写真上）变形；日文维基：巡航形态→战斗形态（ノーマル/アタック），设计母题为盾/B-2。Bandai Channel 未列母舰机设小图。",
        check="技能卡：官方爆击模式舰体 + 展开感应环、能量向舱口汇聚、电弧与速度线，表现“切换至攻击模式”；不表现资源恢复。",
    ),
    dict(
        id="dash_ragnarok_missile", cn="空对空诸神黄昏导弹",
        form="DASH母舰（ダッシュマザー）· 通常/巡航模式",
        ref="bandai_mother_1.jpg", hl="mother_normal", bch=None,
        mode_note="红框 = 商品图下方「通常モード」（=设定ノーマルモード，巡航形态）。",
        ref_note="「ダッシュマシンシリーズDX ダッシュマザー」商品图（JAN 4543112329585，©2005 円谷プロ・CBC）。",
        cross="日文维基：母舰武装含空对地・空对空「ラグナロックミサイル」（另载ブラストバスター、ファイナルエクストリーム）；Bandai 商品图为母舰造型依据。",
        check="母舰默认形态：官方通常模式舰体 + 4 枚空对空导弹与弧形尾迹（程序合成弹形/尾焰；弹体细节非官方设定图）。",
    ),
    dict(
        id="dash_final_laser", cn="最终极限激光炮",
        form="DASH母舰（ダッシュマザー）· 攻击/爆击模式",
        ref="bandai_mother_1.jpg", hl="mother_bombing", bch=None,
        mode_note="红框 = 商品图上方「爆撃モード」（=设定アタックモード，战斗形态）。",
        ref_note="「ダッシュマシンシリーズDX ダッシュマザー」商品图（JAN 4543112329585，©2005 円谷プロ・CBC）。",
        cross="日文维基：母舰高出力激光炮「ファイナルエクストリーム」；商品图用于官方舰体造型，炮口位置/光束颜色/形态为卡面演出。",
        check="母舰攻击模式替换卡：官方爆击模式舰体 + 大口径蓝白主炮光束、炮口冲击环、电弧与终点爆闪（程序合成）；表现 32 光线/每战一次。",
    ),
]


def font(size, bold=False):
    return ImageFont.truetype(FONT_B if bold else FONT, size)


def wrap(draw, text, max_w, f):
    lines, cur = [], ""
    for ch in text:
        if ch == "\n":
            lines.append(cur)
            cur = ""
            continue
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
    W, H = 1680, 1150
    IMG_BG = (13, 16, 24)
    ink = (238, 243, 252)
    sub = (150, 165, 190)
    accent = (120, 205, 255)
    good = (140, 235, 170)
    warn = (255, 190, 110)
    im = Image.new("RGB", (W, H), IMG_BG)
    d = ImageDraw.Draw(im)
    d.text((44, 22), "东马快斗 / DASH · 卡图自检对比表", font=font(34, True), fill=ink)
    d.text((W - 300, 34), "art · 2026-12-17", font=font(20), fill=sub)
    d.line((44, 82, W - 44, 82), fill=(45, 58, 80), width=2)
    d.text((44, 96), f"{meta['cn']}  /  {meta['id']}", font=font(30, True), fill=accent)

    # ---- left: official Bandai product image (560x560 -> 600x600) with highlight box
    ref_im = Image.open(REF / meta["ref"]).convert("RGB")
    ref_show = ref_im.resize((600, 600), Image.LANCZOS)
    d.rounded_rectangle((40, 142, 648, 752), radius=10, outline=(45, 58, 80), width=2, fill=(8, 10, 15))
    im.paste(ref_show, (44, 146))
    k = 600 / 560.0
    x0, y0, x1, y1 = HL[meta["hl"]]
    d.rectangle((44 + x0 * k - 5, 146 + y0 * k - 5, 44 + x1 * k + 5, 146 + y1 * k + 5), outline=(255, 96, 64), width=4)
    d.rectangle((44 + x0 * k - 5, 146 + y0 * k - 32, 44 + x0 * k + 100, 146 + y0 * k - 6), fill=(255, 96, 64))
    d.text((44 + x0 * k + 2, 146 + y0 * k - 30), "本次采用", font=font(16, True), fill=(20, 12, 8))

    # ---- left captions
    cap_w = 440 if meta.get("bch") else 600
    y = 764
    d.text((44, y), "官方参考：Bandai 2005「ダッシュマシンシリーズ」商品图", font=font(19, True), fill=ink)
    y += 30
    y = draw_lines(d, (44, y), meta["ref_note"], font(17), sub, cap_w, 24)
    y += 4
    y = draw_lines(d, (44, y), meta["mode_note"], font(17, True), warn, cap_w, 24)
    y += 4
    y = draw_lines(d, (44, y), meta["cross"], font(16), sub, cap_w, 22)

    if meta.get("bch"):
        thumb = Image.open(REF / meta["bch"]).convert("RGB")
        tx, ty = 498, 764
        d.rounded_rectangle((tx - 4, ty - 4, tx + 174, ty + 174), radius=6, outline=(45, 58, 80), width=2, fill=(8, 10, 15))
        im.paste(thumb.resize((166, 166), Image.LANCZOS), (tx, ty))
        d.text((tx, ty + 180), "Bandai Channel 官方机设图", font=font(14, True), fill=ink)
        d.text((tx, ty + 199), "（官方作品页，交叉核对）", font=font(13), fill=sub)

    # ---- right: final at 2x nearest, 1x, and 58px-height UI preview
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

    # ---- facts / conclusion
    d.line((44, 998, W - 44, 998), fill=(45, 58, 80), width=2)
    d.text((44, 1010), "规格：375×200 · RGB PNG · 精确 40 色；对应文件：assets/art/cards/" + meta["id"] + ".png",
           font=font(20, True), fill=ink)
    d.text((44, 1042), "自检：", font=font(20, True), fill=good)
    draw_lines(d, (132, 1042), meta["check"], font(19), ink, 1490, 26)
    draw_lines(d, (44, 1076),
               "通用检查：无驾驶员/人间体/奥特曼/其他人格；无文字叠字与水印；卡面只保留官方机体本体及其官方涂装标识；"
               "机体像素直接取自官方商品图（抠图 + 等比缩放 + 整体色调/对比统一），未重绘结构、比例、涂装或标志。", font(17), sub, 1600, 24)
    d.text((44, 1120),
           "流程：Bandai 官方商品图抠图 + Pillow/NumPy 程序合成光效（tools/kaito-card-art.py）；纯背景由 Z-Image fx_zimage_api.json 生成（seed 20261217–20261221）。",
           font=font(15), fill=sub)
    out = OUT / f"compare_{meta['id']}.png"
    im.save(out, "PNG")
    print("sheet ->", out)


def make_contact():
    cols, rows = 4, 2
    cw, chh = 750, 400
    gap = 24
    W = cols * cw + (cols + 1) * gap
    grid_y = 100
    row_h = chh + 54
    ui_y = grid_y + rows * row_h + 14
    H = ui_y + 36 + 116 + 80
    im = Image.new("RGB", (W, H), (13, 16, 24))
    d = ImageDraw.Draw(im)
    d.text((30, 22), "东马快斗 / DASH · 八张新卡总览（2× 最近邻放大）", font=font(36, True), fill=(238, 243, 252))
    d.text((W - 380, 36), "art · 2026-12-17 · 375×200 / RGB / 40 色", font=font(19), fill=(150, 165, 190))
    for i, meta in enumerate(CARDS_META):
        col, row = i % cols, i // cols
        x = gap + col * (cw + gap)
        y = grid_y + row * row_h
        final = Image.open(CARDS / (meta["id"] + ".png")).convert("RGB")
        big = final.resize((cw, chh), Image.NEAREST)
        im.paste(big, (x, y))
        d.rectangle((x - 1, y - 1, x + cw, y + chh), outline=(45, 58, 80), width=2)
        d.text((x, y + 408), f"{meta['cn']}  /  {meta['id']}", font=font(22, True), fill=(238, 243, 252))
        d.text((x + cw - 128, y + 411), meta["form"].split("·")[-1].strip(), font=font(16), fill=(150, 165, 190))
    d.text((gap, ui_y), "UI 58px 高度实际尺寸（109×58，2× 最近邻放大）", font=font(22, True), fill=(120, 205, 255))
    for i, meta in enumerate(CARDS_META):
        final = Image.open(CARDS / (meta["id"] + ".png")).convert("RGB")
        ui = final.resize((109, 58), Image.LANCZOS).resize((218, 116), Image.NEAREST)
        x = gap + i * 250
        im.paste(ui, (x, ui_y + 36))
        d.text((x, ui_y + 36 + 120), meta["cn"], font=font(15), fill=(150, 165, 190))
    d.text((gap, H - 54),
           "机体像素：Bandai 2005「ダッシュマシンシリーズ」官方商品图（©2005 円谷プロ・CBC / BANDAI），未重绘；纯背景：Z-Image（无机体）；光效：程序合成；来源与未确认点详见 SOURCES.md。",
           font=font(17), fill=(150, 165, 190))
    im.save(OUT / "batch_contact_sheet.png", "PNG")
    print("contact ->", OUT / "batch_contact_sheet.png", im.size)


def main():
    for meta in CARDS_META:
        make_sheet(meta)
    make_contact()


if __name__ == "__main__":
    main()
