"""C 组（XIO + 科特队）八张卡图：官方参考 vs 成品自检对比表 + 总览拼版。

输入：assets/ref/cardart-xio-sssp/（开发期官方参考，出图后清理；本脚本仅在生成自检图时使用）
      assets/art/cards/<id>.png（成品）
输出：card_art_samples/xio-sssp/compare_<id>.png × 8 + batch_contact_sheet.png
"""
import os
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(r"D:\ultraroglike")
REF = ROOT / "assets/ref/cardart-xio-sssp"
CARDS = ROOT / "assets/art/cards"
OUT = ROOT / "card_art_samples/xio-sssp"
OUT.mkdir(parents=True, exist_ok=True)

FONT = "C:/Windows/Fonts/msyh.ttc"
FONT_B = "C:/Windows/Fonts/msyhbd.ttc"


def font(size, bold=False):
    return ImageFont.truetype(FONT_B if bold else FONT, size)


# ref items: (filename, mode) mode "alpha" = transparent RGBA on dark panel; "crop" = JPEG cropped to remove watermark
CARDS_META = [
    dict(
        id="xio_scan", cn="XIO 战术扫描", owner="T1 XIO 火枪手（xio_alpha）特有卡；T2–T4 卡组沿用",
        refs=[("xio_musketty_fandom.png", "alpha", "ジオマスケッティ / XIO 火枪手（XiO_Musketeee.png）")],
        ref_note="官方机体透明渲染：Fandom Ultraman Wiki「File:XiO_Musketeee.png」；与既有 XIO 立绘同源。身份交叉核对：圆谷官网 Xio 页、Bandai DX スカイマスケッティ 商品页。",
        check="T1 XIO 火枪手特有卡；机体为官方透明渲染等比放大（不重绘）；左侧扫描光锥 / 同心扫描环 / 锁定准星 / 橙红装甲裂纹火花为程序合成，表达「战术扫描 + 装甲破损」。",
        flow="背景：Z-Image fx_zimage_api.json 纯背景 bg_storm_night（seed 202612171，无机体/人物/文字）；机体：官方透明渲染；光效：Pillow/NumPy 程序合成（tools/cardart-xio-sssp.py）。",
    ),
    dict(
        id="xio_particle_shot", cn="XIO 粒子射击", owner="T1–T2 共有（xio_alpha / xio_beta 卡组）",
        refs=[("sky_musketty_fandom.png", "alpha", "スカイマスケッティ / 空战马斯凯迪（SkyMuskety.png）")],
        ref_note="官方机体透明渲染：Fandom Ultraman Wiki「File:SkyMuskety.png」；与既有 XIO 立绘同源。官方设定：两翼「梵顿光子炮」；Bandai DX スカイマスケッティ 商品页交叉核对。",
        check="T1–T2 共有卡；空战马斯凯迪以官方渲染等比放大，蓝白双光子束自两翼炮荚舱射向右侧（程序合成的能量演出，非重绘）；带少量速度线。",
        flow="背景：程序合成纯背景 bgp_high_sky（tools/cardart-xio-sssp-procbg.py，无机体/人物/文字）；机体：官方透明渲染；光效：程序合成。",
    ),
    dict(
        id="xio_tactical_strike", cn="XIO 战术打击", owner="T2–T4 共有（xio_beta / xio_gamma / xio_ultimate 卡组）",
        refs=[("space_musketty_fandom.png", "alpha", "スペースマスケッティ / 宇宙马斯凯迪号（SpaceMuskety.png）")],
        ref_note="官方机体透明渲染：Fandom Ultraman Wiki「File:SpaceMuskety.png」；与既有 XIO 立绘同源。身份交叉核对：圆谷官网 Xio 页、Bandai DX ジオアラミス＆ジオポルトスセット 商品页。",
        check="T2–T4 共有卡；宇宙马斯凯迪号以官方渲染等比放大（不重绘）；左侧橙色动能冲击 / 冲击环 / 装甲碎片与火花为程序合成，表达「战术打击 / 对装甲破损目标增伤」。",
        flow="背景：程序合成纯背景 bgp_space（无机体/人物/文字）；机体：官方透明渲染；光效：Pillow/NumPy 程序合成。",
    ),
    dict(
        id="xio_ultimate_particle", cn="XIO 终极粒子炮", owner="T4 陆上马斯凯迪号（xio_ultimate）特有卡",
        refs=[("land_musketty_fandom.png", "alpha", "ランドマスケッティ / 陆上马斯凯迪号（LandMuskety.png）")],
        ref_note="官方机体透明渲染：Fandom Ultraman Wiki「File:LandMuskety.png」；与既有 XIO 立绘同源。官方设定：主炮为「ファントンレールキャノン / 梵顿电磁诱导炮」；Bandai DX ジオアラミス＆ジオポルトスセット 商品页交叉核对。",
        check="T4 陆上马斯凯迪号特有卡；官方渲染整体顺时针旋转 22° 构图（结构/涂装不变）；由官方大型炮口射出的青白巨幅粒子束 / 电弧 / 命中环与碎光为程序合成，表达「终极粒子炮」。",
        flow="背景：程序合成纯背景 bgp_battlefield（无机体/人物/文字）；机体：官方透明渲染（旋转 22°、等比放大）；光效：Pillow/NumPy 程序合成。",
    ),
    dict(
        id="sssp_private_car", cn="私车公用", owner="T1 科特队专用车（sssp_car）特有卡",
        refs=[("dengeki_sssp_car.jpg", (70, 120, 700, 460), "科学特捜隊専用車 / 科特队专用车（官方商品图）")],
        ref_note="BANDAI 2017「メカコレクション ウルトラマンシリーズ 科学特捜隊セット [エクストラフィニッシュ]」官方商品图（電撃ホビーウェブ 2017-07-29 刊载，mechacolle-ultra_005_R.jpg）；官方参考顶部水印已裁掉。",
        check="T1 科特队专用车特有卡；车体从官方商品图直接抠出（去支架/背景，不重绘；补回车窗深色玻璃区域）；金色光轮、光柱、车灯与粒子为程序合成的「光明」演出，表达 2 回合光明。",
        flow="背景：程序合成纯背景 bgp_night_road（无机体/人物/文字）；车体：官方商品图抠图；光效：Pillow/NumPy 程序合成。",
    ),
    dict(
        id="heavy_anesthetic", cn="强效麻醉弹", owner="T2 小型威托（mini_vtol）特有卡",
        refs=[("dengeki_mini_beetle.jpg", (190, 45, 660, 330), "小型ビートル / 小型威托（Sub VTOL，官方商品图）")],
        ref_note="BANDAI 2017「メカコレクション 科学特捜隊セット」官方商品图（電撃ホビーウェブ刊载，mechacolle-ultra_007_R1.jpg）；官方参考顶部水印与底座小配件已裁掉。",
        check="T2 小型威托特有卡；小型ビートル 从官方商品图直接抠出（去支架/背景，不重绘）；青绿色麻醉弹光、催眠波纹、药雾光点与气泡为程序合成，表达「眩晕 2 回合」。",
        flow="背景：程序合成纯背景 bgp_retro_citynight（无机体/人物/文字）；机体：官方商品图抠图；光效：Pillow/NumPy 程序合成。",
    ),
    dict(
        id="mars133_hoist", cn="吊装", owner="T3 喷气威托（jet_vtol）特有卡",
        refs=[("dengeki_jet_beetle.jpg", (165, 60, 650, 320), "ジェットビートル / 喷气威托 S111（官方商品图）"),
              ("Mars_133.png", "alpha", "マルス133 / 火星133 射线枪（MARS-133 道具透明图）")],
        ref_note="机体：BANDAI 2017「メカコレクション 科学特捜隊セット」官方商品图（電撃ホビーウェブ刊载，mechacolle-ultra_008_R1.jpg）。武装：Fandom Ultraman Wiki「File:Mars_133.png」MARS-133 道具透明抠图（原始道具铭文 MARS-133）。",
        check="T3 喷气威托特有卡；官方 S111 喷气威托 + 官方 MARS-133 枪体均直接取自参考图（不重绘）；吊索为程序合成的细索（对应剧中钢索吊运作战），枪口四连橙白光束 / 四个命中爆点对应 2×4 物理伤害（火星133 追击）。",
        flow="背景：程序合成纯背景 bgp_night_clouds（无机体/人物/文字）；机体/武器：官方参考直接抠图；吊索与光效：Pillow/NumPy 程序合成。",
    ),
    dict(
        id="spark8_cover", cn="火花8号掩护", owner="T4 宇宙威托（space_vtol）特有卡",
        refs=[("dengeki_space_beetle.jpg", (195, 60, 680, 355), "宇宙ビートル / 宇宙威托 117（官方商品图）")],
        ref_note="BANDAI 2017「メカコレクション 科学特捜隊セット」官方商品图（電撃ホビーウェブ刊载，mechacolle-ultra_009_R.jpg）；官方参考顶部水印已裁掉。",
        check="T4 宇宙威托特有卡；宇宙ビートル 117 从官方商品图直接抠出（去支架/背景，不重绘）；橙金色「火花」光弹弹幕 / 命中爆点 / 火星为程序合成的抽象光效（不复刻也不虚构道具外形），表达「火花8号掩护」火力支援。",
        flow="背景：程序合成纯背景 bgp_space（无机体/人物/文字）；机体：官方商品图抠图；光效：Pillow/NumPy 程序合成。",
    ),
]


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


def open_ref(item):
    name, mode, _cap = item
    if isinstance(mode, tuple):
        im = Image.open(REF / name).convert("RGB")
        return im.crop(mode)
    im = Image.open(REF / name).convert("RGBA")
    ys, xs = im.split()[3].getbbox() if False else (None, None)
    return im


def fit_into(im, box_w, box_h):
    """Scale to fit while keeping aspect; returns RGB image + centered size."""
    if im.mode == "RGBA":
        w, h = im.size
        s = min(box_w / w, box_h / h)
        nw, nh = max(1, int(w * s)), max(1, int(h * s))
        out = im.resize((nw, nh), Image.LANCZOS)
        bg = Image.new("RGBA", (nw, nh), (16, 21, 36, 255))
        # subtle checker so transparent PNG is recognisable as a cutout
        db = ImageDraw.Draw(bg)
        step = 14
        for yy in range(0, nh, step):
            for xx in range(0, nw, step):
                if (xx // step + yy // step) % 2 == 0:
                    db.rectangle((xx, yy, xx + step - 1, yy + step - 1), fill=(25, 33, 52, 255))
        bg.alpha_composite(out)
        return bg.convert("RGB")
    s = min(box_w / im.width, box_h / im.height)
    nw, nh = max(1, int(im.width * s)), max(1, int(im.height * s))
    return im.resize((nw, nh), Image.LANCZOS)


def make_sheet(meta):
    W = 1680
    BG = (13, 16, 24)
    ink = (238, 243, 252)
    sub = (150, 165, 190)
    accent = (120, 205, 255)
    good = (140, 235, 170)
    H = 1150
    im = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(im)
    d.text((44, 22), "XIO + SSSP · C 组卡图自检对比表", font=font(34, True), fill=ink)
    d.text((W - 360, 34), "art-3 · 2026-12-17", font=font(20), fill=sub)
    d.line((44, 82, W - 44, 82), fill=(45, 58, 80), width=2)
    d.text((44, 96), f"{meta['cn']}  /  {meta['id']}", font=font(30, True), fill=accent)
    d.text((W - 700, 104), meta["owner"], font=font(19), fill=sub)

    # left: official reference(s)
    d.rounded_rectangle((40, 142, 648, 752), radius=10, outline=(45, 58, 80), width=2, fill=(8, 10, 15))
    refs = meta["refs"]
    y = 152
    if len(refs) == 1:
        r = fit_into(open_ref(refs[0]), 590, 520)
        im.paste(r, (44 + (600 - r.width) // 2, 146 + (596 - r.height) // 2))
        d.text((44, 760), f"官方参考：{refs[0][2]}", font=font(19, True), fill=ink)
        y = 790
    else:
        # two references stacked (e.g. jet + mars 133)
        r1 = fit_into(open_ref(refs[0]), 590, 270)
        im.paste(r1, (44 + (600 - r1.width) // 2, 150))
        d.text((44, 428), f"官方参考 ①：{refs[0][2]}", font=font(18, True), fill=ink)
        r2 = fit_into(open_ref(refs[1]), 590, 245)
        im.paste(r2, (44 + (600 - r2.width) // 2, 462))
        d.text((44, 716), f"官方参考 ②：{refs[1][2]}", font=font(18, True), fill=ink)
        y = 760
    y = draw_lines(d, (44, y), meta["ref_note"], font(16), sub, 600, 23)

    # right: final at 2x nearest, 1:1, 58px preview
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

    # facts / conclusion
    d.line((44, 900, W - 44, 900), fill=(45, 58, 80), width=2)
    d.text((44, 912), "规格：375×200 · RGB PNG · 40 色；对应文件：assets/art/cards/" + meta["id"] + ".png",
           font=font(20, True), fill=ink)
    y = 948
    d.text((44, y), "自检：", font=font(20, True), fill=good)
    y = draw_lines(d, (132, y), meta["check"], font(18), ink, 1490, 26)
    y += 6
    y = draw_lines(d, (44, y), "通用检查：无驾驶员/人间体/奥特曼/其他人格；无文字叠字、水印与边框；仅保留官方机体/道具本体及其官方涂装标识（S111 / 117 / MARS-133 为道具原始标记）；"
                              "机体与武器像素直接取自官方参考（阈值抠图 + 等比缩放 + 整体色调统一），未重绘、未补全结构。", font(17), sub, 1590, 25)
    y += 4
    y = draw_lines(d, (44, y), "流程：" + meta["flow"], font(16), sub, 1590, 24)
    H = y + 22
    im = im.crop((0, 0, W, H))
    out = OUT / f"compare_{meta['id']}.png"
    im.save(out, "PNG")
    print("sheet ->", out, im.size)


def make_contact():
    cols, rows = 4, 2
    cw, ch = 750, 400
    W = cols * cw + (cols + 1) * 24
    row_h = ch + 56
    y_ui = 84 + rows * row_h + 16
    H = y_ui + 60 + 116 + 40
    im = Image.new("RGB", (W, H), (13, 16, 24))
    d = ImageDraw.Draw(im)
    d.text((30, 22), "XIO + SSSP · C 组八张机体特有卡总览（2× 最近邻放大）", font=font(34, True), fill=(238, 243, 252))
    d.text((W - 360, 34), "art-3 · 2026-12-17", font=font(20), fill=(150, 165, 190))
    for i, meta in enumerate(CARDS_META):
        col, row = i % cols, i // cols
        x = 24 + col * (cw + 24)
        y = 84 + row * row_h
        final = Image.open(CARDS / (meta["id"] + ".png")).convert("RGB")
        im.paste(final.resize((cw, ch), Image.NEAREST), (x, y))
        d.rectangle((x - 1, y - 1, x + cw, y + ch), outline=(45, 58, 80), width=2)
        d.text((x, y + 408), f"{meta['cn']}  /  {meta['id']}", font=font(22, True), fill=(238, 243, 252))
    d.text((24, y_ui), "UI 58px 高度实际尺寸（109×58，2× 最近邻放大）", font=font(22, True), fill=(120, 205, 255))
    step58 = (W - 48) // 8
    for i, meta in enumerate(CARDS_META):
        final = Image.open(CARDS / (meta["id"] + ".png")).convert("RGB")
        ui = final.resize((109, 58), Image.LANCZOS).resize((218, 116), Image.NEAREST)
        x = 24 + i * step58
        im.paste(ui, (x + 12, y_ui + 44))
        d.text((x + 12, y_ui + 166), meta["id"], font=font(15), fill=(150, 165, 190))
    im.save(OUT / "batch_contact_sheet.png", "PNG")
    print("contact ->", OUT / "batch_contact_sheet.png", im.size)


if __name__ == "__main__":
    for m in CARDS_META:
        make_sheet(m)
    make_contact()
