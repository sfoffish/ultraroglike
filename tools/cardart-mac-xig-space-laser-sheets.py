"""MAC+XIG 线补漏：xig_space_laser 自检对比表 + 小总览（写入 card_art_samples/mac-xig/）。

输出：compare_xig_space_laser.png、unblocked_contact_sheet.png
不覆盖 MAC-XIG 原有 compare_* / batch_contact_sheet.png / SOURCES.md（SOURCES 以追加 §10 处理）。
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(r"D:\ultraroglike")
REF = ROOT / "assets/ref/cardart-mac-xig-unblock"
CARDS = ROOT / "assets/art/cards"
OUT = ROOT / "card_art_samples/mac-xig"

FONT = "C:/Windows/Fonts/msyh.ttc"
FONT_B = "C:/Windows/Fonts/msyhbd.ttc"


def font(size, bold=False):
    return ImageFont.truetype(FONT_B if bold else FONT, size)


TITLE_CN = "对空间激光系统"
TITLE_ID = "xig_space_laser"
OWNER = "T2 凤凰喷气机（xig_phoenix / XIG Phoenix）特有卡 · 画面主体：G.U.A.R.D. 对空间激光卫星"
REF_CAP = "官方参考：G.U.A.R.D. 对空间激光卫星 官方剧照（GUARD 7.png，第36话）"
REF_NOTE = ("官方来源：Fandom Ultraman Wiki「File:GUARD 7.png」（1522×948，官方剧照；唯一使用页面 = GUARD (Geocentric Universal Alliance against the Radical Destruction)，"
            "图注 GUARD 7.png|GUARD Anti-Space Laser Satellite；上传者 Mrmarkertw 2023-01-09）。官方设定：GUARD Anti-Space Laser Satellite（GUARD対空間レーザー衛星）——"
            "太阳能军用卫星，两侧太阳能板收集太阳能、经中央反射面聚焦发射高输出激光，用于大气圈防卫；第36话「再会の空」登场（GUARD/SDL Anti Airspace Laser System，被藤宫黑入）。"
            "※ Phoenix（藤宫专用白色定制机）在 Fandom 未找到官方图；本卡卡名即「对空间激光系统」→ 画面表现的是该卫星/系统本体，不是 Phoenix 机体（见 SOURCES §10）。")
CHECK = ("T2 凤凰喷气机（xig_phoenix）卡组特有卡（造成 18 光线伤害、无视闪避）；画面主体为 G.U.A.R.D. 对空间激光卫星——官方剧照原像素（GUARD_7.png 缩至 1250 宽后 max 合入程序深空，未重绘、未改结构）；"
         "主激光束（白核青蓝外晕）/ 充能环 / 束上环 / 琥珀色目标锁定准星 / 面板反光 / 火星为程序合成，表达「对空间高能激光 + 锁定（无视闪避）」。")
FLOW = ("背景：程序合成深空 + 星点；卫星：官方剧照 GUARD_7.png（max 合入）；光效：程序合成（tools/cardart-mac-xig-space-laser.py）。")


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


def fit_into(im, box_w, box_h):
    s = min(box_w / im.width, box_h / im.height)
    return im.resize((max(1, int(im.width * s)), max(1, int(im.height * s))), Image.LANCZOS)


def make_sheet():
    W = 1680
    BG = (13, 16, 24)
    ink = (238, 243, 252)
    sub = (150, 165, 190)
    accent = (120, 205, 255)
    good = (140, 235, 170)
    H = 1140
    im = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(im)
    d.text((44, 22), "MAC + XIG 线补漏 · 卡图自检对比表（解 block）", font=font(34, True), fill=ink)
    d.text((W - 390, 34), "art-3 · 2026-12-17", font=font(20), fill=sub)
    d.line((44, 82, W - 44, 82), fill=(45, 58, 80), width=2)
    d.text((44, 96), f"{TITLE_CN}  /  {TITLE_ID}", font=font(30, True), fill=accent)
    d.text((W - 880, 104), OWNER, font=font(18), fill=sub)

    # left: official ref
    d.rounded_rectangle((40, 142, 648, 752), radius=10, outline=(45, 58, 80), width=2, fill=(8, 10, 15))
    r = fit_into(Image.open(REF / "GUARD_7.png").convert("RGB"), 586, 500)
    im.paste(r, (44 + (600 - r.width) // 2, 148 + (500 - r.height) // 2))
    d.text((44, 676), REF_CAP, font=font(17, True), fill=ink)
    note_end = draw_lines(d, (44, 760), REF_NOTE, font(16), sub, 600, 23)

    # right: final
    final = Image.open(CARDS / (TITLE_ID + ".png")).convert("RGB")
    d.rounded_rectangle((700, 142, 1460, 552), radius=10, outline=(45, 58, 80), width=2, fill=(8, 10, 15))
    im.paste(final.resize((750, 400), Image.NEAREST), (705, 147))
    d.text((700, 564), "成品 2× 放大预览（最近邻，便于看像素与结构）", font=font(19), fill=sub)
    d.rounded_rectangle((700, 602, 1085, 812), radius=8, outline=(45, 58, 80), width=2, fill=(8, 10, 15))
    im.paste(final, (705, 607))
    d.text((700, 822), "成品 1:1（375×200）", font=font(19), fill=sub)
    ui = final.resize((109, 58), Image.LANCZOS)
    d.text((1128, 596), "UI 卡面 58px 高度预览", font=font(19, True), fill=ink)
    d.rounded_rectangle((1128, 628, 1460, 806), radius=8, outline=(45, 58, 80), width=2, fill=(20, 23, 32))
    im.paste(ui.resize((327, 174), Image.NEAREST), (1130, 630))
    im.paste(ui, (1228, 818))
    d.text((1128, 880), "放大 3×（上，最近邻）与实际尺寸（下，109×58）", font=font(16), fill=sub)

    y_line = max(900, note_end + 14)
    d.line((44, y_line, W - 44, y_line), fill=(45, 58, 80), width=2)
    d.text((44, y_line + 12), "规格：375×200 · RGB PNG · 40 色；对应文件：assets/art/cards/" + TITLE_ID + ".png", font=font(20, True), fill=ink)
    y = y_line + 48
    d.text((44, y), "自检：", font=font(20, True), fill=good)
    y = draw_lines(d, (132, y), CHECK, font(18), ink, 1490, 26)
    y += 6
    y = draw_lines(d, (44, y), "通用检查：无驾驶员/人间体/奥特曼/其他人格；无叠加文字、水印与边框；仅保留官方本体与原始标识；"
                              "卫星像素直接取自官方剧照（未重绘、未补全结构），背景/光效/准星为程序合成；参考图上的角标/字幕不进入成品。", font(17), sub, 1590, 25)
    y += 4
    y = draw_lines(d, (44, y), "流程：" + FLOW, font(16), sub, 1590, 24)
    H2 = y + 22
    im = im.crop((0, 0, W, H2))
    out = OUT / f"compare_{TITLE_ID}.png"
    im.save(out, "PNG")
    print("sheet ->", out, im.size)


def make_contact():
    cw, ch = 750, 400
    W = cw + 48
    H = 84 + ch + 56 + 16 + 60 + 116 + 40
    im = Image.new("RGB", (W, H), (13, 16, 24))
    d = ImageDraw.Draw(im)
    d.text((24, 22), "MAC + XIG 线补漏 · 1 张解 block 卡（2× 最近邻放大）", font=font(32, True), fill=(238, 243, 252))
    d.text((W - 390, 34), "art-3 · 2026-12-17", font=font(20), fill=(150, 165, 190))
    final = Image.open(CARDS / (TITLE_ID + ".png")).convert("RGB")
    im.paste(final.resize((cw, ch), Image.NEAREST), (24, 84))
    d.rectangle((23, 83, 24 + cw, 84 + ch), outline=(45, 58, 80), width=2)
    d.text((24, 84 + 408), f"{TITLE_CN}  /  {TITLE_ID}", font=font(22, True), fill=(238, 243, 252))
    y_ui = 84 + ch + 56 + 16
    d.text((24, y_ui), "UI 58px 高度实际尺寸（109×58，2× 最近邻放大）", font=font(22, True), fill=(120, 205, 255))
    ui = final.resize((109, 58), Image.LANCZOS).resize((218, 116), Image.NEAREST)
    im.paste(ui, (32, y_ui + 44))
    d.text((32, y_ui + 166), TITLE_ID, font=font(15), fill=(150, 165, 190))
    out = OUT / "unblocked_contact_sheet.png"
    im.save(out, "PNG")
    print("contact ->", out, im.size)


if __name__ == "__main__":
    make_sheet()
    make_contact()
