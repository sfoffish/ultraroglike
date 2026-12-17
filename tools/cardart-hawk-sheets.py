"""HAWK-B1：生成 8 张官方参考 vs 成品自检对比表 + 1 张总览拼版。

官方参考图在开发期位于 assets/ref/cardart-hawk/（完成后删除）；最终卡图在 assets/art/cards/。
本脚本产出的对比表把官方参考与成品并排保留在 card_art_samples/hawk/ 作为自检证据。
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(r"D:\ultraroglike")
REF = ROOT / "assets/ref/cardart-hawk"
CARDS = ROOT / "assets/art/cards"
OUT = ROOT / "card_art_samples/hawk"
OUT.mkdir(parents=True, exist_ok=True)

FONT = "C:/Windows/Fonts/msyh.ttc"
FONT_B = "C:/Windows/Fonts/msyhbd.ttc"


def font(size, bold=False):
    return ImageFont.truetype(FONT_B if bold else FONT, size)


# ref_crop: (x0,y0,x1,y1) in the 1200x1200 source; ref_zoom label
CARDS_META = [
    dict(
        id="hawk_alpha_beam", cn="α光束", form="ウルトラホーク1号 α号（UH-001-1，中央胴体部）",
        ref="bandai_alpha_153.jpg", ref_crop=(90, 160, 1090, 715),
        ref_title="Bandai Hobby No.13「ウルトラホーク1号 α号」官方商品图（α/β/γ 三机分离展示；中央长胴体即 α号 UH-001-1）",
        ref_url="https://www.bandai-hobby.net/item/01_1090/",
        check="奥特飞鹰一号α（T1）特有卡；α号官方本体 + 机头射出的青白光束为程序合成光效（卡面演出，非官设光束形状）。",
        evid="α = 中央长胴体、红尾翼、T 形尾翼（UH-001-1）；未与 β/γ 或三号混用。",
    ),
    dict(
        id="hawk_precision", cn="宇宙精准打击", form="ウルトラホーク2号（UH-002）",
        ref="bandai_hawk2_153.jpg", ref_crop=(50, 400, 1170, 800),
        ref_title="Bandai Hobby No.08「ウルトラホーク2号」官方商品图（侧面，黑底；原图带白边与版权字）",
        ref_url="https://www.bandai-hobby.net/item/01_786/",
        check="奥特飞鹰二号（T2）特有卡；细长 Hawk 2 官方本体 + 细锐光束、瞄准环与命中碎光为程序合成，表现“精准打击/装甲破损”。",
        evid="长针状机身、双助推器、红色尾部喷口环、UH-002 编号与官方商品图一致。",
    ),
    dict(
        id="hawk_emerium", cn="艾梅利姆能量供给", form="ウルトラホーク3号（UH-3）",
        ref="bandai_hawk3_153.jpg", ref_crop=(160, 120, 1010, 760),
        ref_title="Bandai Hobby No.10「ウルトラホーク3号」官方商品图（前 3/4 视角；原图含展示架与版权字）",
        ref_url="https://www.bandai-hobby.net/item/01_827/",
        check="奥特飞鹰三号（T3）特有卡（技能）；官方 Hawk 3 本体 + 翠绿能量流/能量环/6 枚能量光球为程序合成，呼应“+6 层能源”，非官设光束。",
        evid="圆盘状大翼、蓝色翼面、尾翼 “3”、机头双炮口与 UH-3 编号与官方商品图一致。",
    ),
    dict(
        id="hawk_high_laser", cn="高能激光", form="ウルトラホーク1号（α+β+γ 合体，UH001）",
        ref="bandai_alpha_155.jpg", ref_crop=(50, 160, 1150, 760),
        ref_title="Bandai Hobby No.13 α号 商品页“3 机合体”展示图（合体状态；原图含展示架与版权字）",
        ref_url="https://www.bandai-hobby.net/item/01_1090/",
        check="奥特飞鹰一号（T4）特有卡；官方合体形态 + 机头大口径高能激光（白芯青蓝光）与速度线为程序合成光效。",
        evid="合体形态的 α 长胴体 + β 双三角前翼 + γ 蓝主翼、T 尾、UH-001-2 / UH-001-3 编号均与官方商品图一致。",
    ),
    dict(
        id="hawk_separate", cn="分离战术", form="ウルトラホーク1号 α号 / β号 / γ号（三机分离）",
        ref="bandai_alpha_153.jpg", ref_crop=(100, 150, 1120, 760),
        ref_title="Bandai Hobby No.13 α号 商品页“3 机分离”展示图（α / β / γ 三机；原图含展示架）",
        ref_url="https://www.bandai-hobby.net/item/01_1090/",
        check="奥特飞鹰一号/一号改（T4）特有卡（技能）；画面直接使用官方 α / β / γ 三机分离商品图抠出的三机本体，只加能量环/光轨/机头光点，表现“分离战术”。",
        evid="左上 γ=UH-001-3 蓝主翼、中部 α=UH-001-1 长胴体红尾、右下 β=UH-001-2 双三角黄前翼；三机齐全。",
    ),
    dict(
        id="hawk_beta_cannon", cn="β激光炮", form="ウルトラホーク1号 β号（UH-001-2，双三角前翼部）",
        ref="bandai_alpha_153.jpg", ref_crop=(525, 545, 1015, 760),
        ref_title="Bandai Hobby No.13/14/15 三机分离展示官方商品图局部（右下白黄双三角前翼即 β号 UH-001-2）",
        ref_url="https://www.bandai-hobby.net/item/01_1091/",
        check="奥特飞鹰一号β / 分离后追加特有卡；β 号官方本体 + 前缘三发橙白激光为程序合成，表现“β激光炮/火力”。",
        evid="β = 白底黄条双三角前翼、UH-001-2 编号；未与 α/γ/三号混用。",
    ),
    dict(
        id="hawk_gamma_rocket", cn="γ火箭炮", form="ウルトラホーク1号 γ号（UH-001-3，主翼部）",
        ref="bandai_alpha_153.jpg", ref_crop=(145, 165, 730, 445),
        ref_title="Bandai Hobby No.13/14/15 三机分离展示官方商品图局部（左上蓝白主翼即 γ号 UH-001-3）",
        ref_url="https://www.bandai-hobby.net/item/01_1092/",
        check="奥特飞鹰一号γ / 分离后追加特有卡；γ 号官方本体 + 扇形齐射的简化发光火箭弹/尾焰/碎片为程序合成（弹体为演出符号，不代表官设单体精细弹形）。",
        evid="γ = 蓝白主翼部、UH-001-3 编号；未与 α/β/三号混用。",
    ),
    dict(
        id="hawk_missile", cn="飞鹰导弹", form="奥特飞鹰三号改（项目内沿用三号官方本体，机腹导弹炮视角）",
        ref="bandai_hawk3_156.jpg", ref_crop=(250, 170, 990, 990),
        ref_title="Bandai Hobby No.10「ウルトラホーク3号」官方商品图（机腹视角，可见翼下导弹炮；原图含版权字）",
        ref_url="https://www.bandai-hobby.net/item/01_827/",
        check="奥特飞鹰三号改（T3）特有卡；官方 Hawk 3 机体（项目内三号改沿用三号立绘/官方本体）+ 六枚简化发光导弹与炙蚀绿雾为程序合成，表现“飞鹰导弹（全体/炙蚀）”。",
        evid="机腹视角：圆盘大翼、UH-3 编号、翼下两根可见导弹炮管与官方商品图一致；导弹为演出符号。",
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


def load_ref(meta):
    im = Image.open(REF / meta["ref"]).convert("RGB")
    if meta.get("ref_crop"):
        im = im.crop(meta["ref_crop"])
    return im


def fit_in(im, bw, bh):
    s = min(bw / im.width, bh / im.height)
    nw, nh = int(round(im.width * s)), int(round(im.height * s))
    return im.resize((nw, nh), Image.LANCZOS)


def make_sheet(meta):
    W, H = 1680, 1070
    IMG_BG = (13, 16, 24)
    ink = (238, 243, 252)
    sub = (150, 165, 190)
    accent = (120, 205, 255)
    good = (140, 235, 170)
    im = Image.new("RGB", (W, H), IMG_BG)
    d = ImageDraw.Draw(im)
    d.text((44, 22), "HAWK-B1 · 卡图自检对比表", font=font(34, True), fill=ink)
    d.text((W - 330, 34), "art-2 · 2026-12-17", font=font(20), fill=sub)
    d.line((44, 82, W - 44, 82), fill=(45, 58, 80), width=2)
    d.text((44, 96), f"{meta['cn']}  /  {meta['id']}", font=font(30, True), fill=accent)

    # left: official reference
    ref_im = load_ref(meta)
    ref_show = fit_in(ref_im, 596, 560)
    d.rounded_rectangle((40, 142, 648, 752), radius=10, outline=(45, 58, 80), width=2, fill=(8, 10, 15))
    im.paste(ref_show, (44 + (600 - ref_show.width) // 2, 146 + (600 - ref_show.height) // 2))
    y = draw_lines(d, (44, 766), f"官方参考：{meta['form']}", font(19, True), ink, 610, 26)
    y = draw_lines(d, (44, y + 2), meta["ref_title"], font(17), sub, 610, 24)
    y = draw_lines(d, (44, y + 2), "来源：" + meta["ref_url"], font(15), (120, 170, 230), 610, 21)
    d.text((44, min(y + 2, 1040)), "Bandai 官方商品图（©円谷プロ / BANDAI SPIRITS）", font=font(16), fill=sub)

    # right: final at 2x nearest, 1x, and 58px-height preview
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
    draw_lines(d, (132, 962), meta["check"], font(19), ink, 1490, 27)
    draw_lines(d, (44, 1000), "造型核对：" + meta["evid"], font(17), sub, 1590, 24)
    d.text((44, 1040), "流程：Bandai 官方商品图抠图（tools/cardart-hawk-cut.py）+ Pillow/NumPy 程序合成背景与全部光效（tools/cardart-hawk.py）；未使用 AI 生成/重绘机体。",
           font=font(15), fill=sub)
    out = OUT / f"compare_{meta['id']}.png"
    im.save(out, "PNG")
    print("sheet ->", out)


def make_contact():
    cw, ch = 750, 400
    W = 4 * cw + 5 * 24
    H = 96 + 2 * (ch + 58) + 28 + 36 + 116 + 46
    im = Image.new("RGB", (W, H), (13, 16, 24))
    d = ImageDraw.Draw(im)
    d.text((30, 24), "HAWK-B1 · 八张奥特飞鹰线机体特有卡总览（2× 最近邻放大）", font=font(34, True), fill=(238, 243, 252))
    for i, meta in enumerate(CARDS_META):
        col, row = i % 4, i // 4
        x = 24 + col * (cw + 24)
        y = 88 + row * (ch + 58)
        final = Image.open(CARDS / (meta["id"] + ".png")).convert("RGB")
        big = final.resize((cw, ch), Image.NEAREST)
        im.paste(big, (x, y))
        d.rectangle((x - 1, y - 1, x + cw, y + ch), outline=(45, 58, 80), width=2)
        d.text((x, y + ch + 8), f"{meta['cn']}  /  {meta['id']}", font=font(22, True), fill=(238, 243, 252))
    y0 = 88 + 2 * (ch + 58) + 24
    d.text((24, y0), "UI 58px 高度实际尺寸（109×58，2× 最近邻放大）", font=font(22, True), fill=(120, 205, 255))
    for i, meta in enumerate(CARDS_META):
        final = Image.open(CARDS / (meta["id"] + ".png")).convert("RGB")
        ui = final.resize((109, 58), Image.LANCZOS).resize((218, 116), Image.NEAREST)
        x = 24 + i * 270
        im.paste(ui, (x, y0 + 40))
    im.save(OUT / "batch_contact_sheet.png", "PNG")
    print("contact ->", OUT / "batch_contact_sheet.png")


def main():
    for meta in CARDS_META:
        make_sheet(meta)
    make_contact()


if __name__ == "__main__":
    main()
