"""UGM 线补漏：2 张解 block 卡的自检对比表 + 小总览（写入 card_art_samples/ugm/）。

输出：compare_ugm_spark_ray.png、compare_amoeba_overflow.png、unblocked_contact_sheet.png
不覆盖 UGM 原有 compare_*、batch_contact_sheet.png 或 SOURCES.md（SOURCES 以追加附录处理）。
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(r"D:\ultraroglike")
REF = ROOT / "assets/ref/cardart-ugm-unblock"
CARDS = ROOT / "assets/art/cards"
OUT = ROOT / "card_art_samples/ugm"

FONT = "C:/Windows/Fonts/msyh.ttc"
FONT_B = "C:/Windows/Fonts/msyhbd.ttc"


def font(size, bold=False):
    return ImageFont.truetype(FONT_B if bold else FONT, size)


META = [
    dict(
        id="ugm_spark_ray", cn="电光棒射线", owner="T1 太空七号 / スペース7号（ugm_space7 / Space 7）特有卡",
        refs=[("Space_7.png", "rgb", "スペース7号 / 太空七号 官方剧照（Space 7.png，第23话）")],
        ref_note="官方剧照：Fandom Ultraman Wiki「File:Space 7.png」（2306×1138，第23话空镜；画面内无人物/字幕/水印）。"
                 "官方设定：スペース7号 = UNDA 外宇宙行星探测船，仅第23话登场，返航途中被宇宙阿米巴（アメーザ）占据（日文维基 / UGM 条目 / 第23话条目）。",
        check="T1 太空七号特有卡；Space 7 本体为官方剧照原像素（裁 16:9、冷色调，未重绘）；青白电光射线、分叉电弧、能量环与光点为程序合成演出（「电光棒射线」无官方同名武装条目，以官方机体 + 电光射线表现，不改机体结构）。",
        flow="基底：官方剧照 Space_7.png（裁 16:9、冷色调）；光束/电弧/能量环/星点：程序合成（tools/cardart-ugm-unblock.py）。",
    ),
    dict(
        id="amoeba_overflow", cn="外溢阿米巴", owner="T1 太空七号（ugm_space7）卡组诅咒卡（curse）",
        refs=[("Amoeza_HD_032.png", "rgb", "アメーザ / Amoeba Monster 官方高清剧照（Amoeza_HD_032.png）"),
              ("Space_amoeba.png", "rgb", "宇宙アメーバ 官方剧照（Space amoeba.png）")],
        ref_note="官方剧照：Fandom Ultraman Wiki「File:Amoeza HD 032.png」（1030×1530）与「File:Space amoeba.png」（423×320）；第23话「SOS!! 宇宙アメーバの大侵略」登场的アメーバ怪獣アメーザ / 宇宙阿米巴。"
                 "「外溢阿米巴」是游戏内污染状态，无独立官方造型；本卡以官方阿米巴怪兽アメーザ剧照为官方本体。",
        check="T1 太空七号诅咒卡；Amoeza（アメーザ）为官方高清剧照原像素（裁头部/上身 16:9、暗青绿色调，未重绘）；外溢黏菌球泡、污染波纹、孢子与光点为程序合成，表达「宇宙阿米巴外溢 / 手牌诅咒」；无奥特曼、无人物、无字幕水印。",
        flow="基底：官方剧照 Amoeza_HD_032.png（裁 16:9、暗青绿色调）；黏菌球泡/污染波纹/孢子：程序合成（tools/cardart-ugm-unblock.py）。",
    ),
    dict(
        id="ugm_r1_missile", cn="在途R-1导弹", owner="T1 太空七号（ugm_space7）卡组技能卡（skill · exhaust）",
        refs=[("R1_Missile.png", "rgb", "R-1 导弹官方剧照（R1_Missile.png，第23话发射）"),
              ("Space_7.png", "rgb", "スペース7号 官方剧照（Space_7.png）——R-1 的拦截对象")],
        ref_note="官方剧照：Fandom「File:R1 Missile.png」（1610×1208，第23话 R-1 导弹发射场景；使用页面为 UGM 条目「R1 Missile」）。"
                 "官方设定：R1ミサイル = 拦截被宇宙阿米巴占据的スペース7号的多级重型导弹（UGM 条目 / 日文维基）。"
                 "※ 另两张候选「Missile R-1 2.png / Missile R-1 3.png」经核对是 1966《奥特曼》TDF 的 Planet-Attack Missile R-1（使用页面 TDF），并非本卡 UGM 的 R-1，未采用、未进入成品。",
        check="T1 太空七号技能卡（exhaust）；R-1 导弹与发射架为官方剧照原像素（裁 16:9、黄昏冷调，未重绘）；尾焰/上升激波环/在途轨迹/三处目标标记为程序合成，表达「下一回合开始时对敌方全体 16 点火力」；Space 7 仅作参考②交叉说明拦截对象，未进入成品像素。",
        flow="基底：官方剧照 R1_Missile.png（裁 16:9、黄昏冷调）；尾焰/激波环/轨迹/目标标记：程序合成（tools/cardart-ugm-unblock.py）。",
    ),
    dict(
        id="ugm_laser_gun", cn="UGM光线枪·激光", owner="T1 太空七号（ugm_space7）卡组攻击卡",
        refs=[("Laser-Gun.jpg", "rgb", "官方低清道具照（Laser-Gun.jpg，250×188；UGM 条目「Riser Gun」）"),
              ("Space_7.png", "rgb", "スペース7号 官方剧照（Space_7.png）——背景组合来源")],
        ref_note="官方唯一可用 Riser Gun 本体：Fandom UGM 条目「Riser Gun」所用 File:Laser-Gun.jpg（250×188，枪置于英文报纸上；图注 Laser-Gun.jpg|Riser Gun）。"
                 "低清来源说明：原图仅 250×188，枪体约占 223×133px；本卡手工多边形抠出枪体（去报纸/英文字）、顺时针转 24° 后 LANCZOS 保守放大（母版≈5×，成品 1:1 约为源图 1.1×），未做生成式补全/重绘结构。"
                 "※ lead 提供的 LASER-GUN.png 经核对为 MAT 的 Laser Gun SP-70（不是 UGM Riser Gun），未采用（见 §10.2）。",
        check="T1 太空七号攻击卡；Riser Gun 为官方低清道具照抠图（未重绘、未补结构）；青白激光束（光线）+ 命中处被削减的蓝色六边护盾/碎片为程序合成，表达「攻击前削 4 护盾、随后 8 光线伤害」；Space 7 官方剧照作暗蓝背景（未改舰体）。",
        flow="基底：Space 7 官方剧照（翻转、冷蓝压暗）+ Riser Gun 官方低清道具照抠图（tools/cardart-ugm-riser-cut.py → cardart-ugm-riser.py）；光效：程序合成。",
    ),
    dict(
        id="ugm_flame_gun", cn="UGM光线枪·火焰", owner="T1 太空七号（ugm_space7）卡组攻击卡",
        refs=[("Laser-Gun.jpg", "rgb", "官方低清道具照（Laser-Gun.jpg，250×188；UGM 条目「Riser Gun」）"),
              ("Space_7.png", "rgb", "スペース7号 官方剧照（Space_7.png）——背景组合来源")],
        ref_note="同一 Riser Gun 官方低清道具照 File:Laser-Gun.jpg（250×188；UGM 条目「Riser Gun」；可换弹夹切换 flame / laser / tranquilizer 三模式）——本卡为火炎模式。"
                 "低清来源说明：原图仅 250×188，枪体约占 223×133px；手工多边形抠出枪体、顺时针转 24°、LANCZOS 保守放大（母版≈5×），未做生成式补全/重绘结构。",
        check="T1 太空七号攻击卡；同一 Riser Gun 官方低清道具照抠图（未重绘、未补结构）；橙红火焰喷流/火舌/余烬/绿毒烟为程序合成，表达「6 火力 + 2 炙蚀 + 移除手牌 1 张外溢阿米巴」；Space 7 官方剧照作暗蓝背景。",
        flow="基底：Space 7 官方剧照（翻转、冷蓝压暗）+ Riser Gun 官方低清道具照抠图；火焰/余烬/毒烟：程序合成（tools/cardart-ugm-riser.py）。",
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


def fit_into(im, box_w, box_h):
    s = min(box_w / im.width, box_h / im.height)
    nw, nh = max(1, int(im.width * s)), max(1, int(im.height * s))
    return im.resize((nw, nh), Image.LANCZOS)


def make_sheet(m):
    W = 1680
    BG = (13, 16, 24)
    ink = (238, 243, 252)
    sub = (150, 165, 190)
    accent = (120, 205, 255)
    good = (140, 235, 170)
    H = 1140
    im = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(im)
    d.text((44, 22), "UGM 线补漏 · 卡图自检对比表（解 block）", font=font(34, True), fill=ink)
    d.text((W - 390, 34), "art-3 · 2026-12-17", font=font(20), fill=sub)
    d.line((44, 82, W - 44, 82), fill=(45, 58, 80), width=2)
    d.text((44, 96), f"{m['cn']}  /  {m['id']}", font=font(30, True), fill=accent)
    d.text((W - 760, 104), m["owner"], font=font(19), fill=sub)

    d.rounded_rectangle((40, 142, 648, 752), radius=10, outline=(45, 58, 80), width=2, fill=(8, 10, 15))
    refs = m["refs"]
    if len(refs) == 1:
        r = fit_into(Image.open(REF / refs[0][0]).convert("RGB"), 590, 500)
        im.paste(r, (44 + (600 - r.width) // 2, 148 + (500 - r.height) // 2))
        d.text((44, 676), f"官方参考：{refs[0][2]}", font=font(17, True), fill=ink)
    else:
        r1 = fit_into(Image.open(REF / refs[0][0]).convert("RGB"), 570, 296)
        im.paste(r1, (44 + (600 - r1.width) // 2, 148 + (296 - r1.height) // 2))
        r2 = fit_into(Image.open(REF / refs[1][0]).convert("RGB"), 560, 150)
        im.paste(r2, (44 + (600 - r2.width) // 2, 478 + (150 - r2.height) // 2))
        d.text((44, 450), f"官方参考 ①：{refs[0][2]}", font=font(16, True), fill=ink)
        d.text((44, 634), f"官方参考 ②：{refs[1][2]}", font=font(16, True), fill=ink)
    draw_lines(d, (44, 760), m["ref_note"], font(16), sub, 600, 23)

    final = Image.open(CARDS / (m["id"] + ".png")).convert("RGB")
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

    d.line((44, 900, W - 44, 900), fill=(45, 58, 80), width=2)
    d.text((44, 912), "规格：375×200 · RGB PNG · 40 色；对应文件：assets/art/cards/" + m["id"] + ".png", font=font(20, True), fill=ink)
    y = 948
    d.text((44, y), "自检：", font=font(20, True), fill=good)
    y = draw_lines(d, (132, y), m["check"], font(18), ink, 1490, 26)
    y += 6
    y = draw_lines(d, (44, y), "通用检查：无驾驶员/人间体/奥特曼/其他人格；无叠加文字、水印与边框；仅保留官方本体与原始标识；"
                              "机体/怪兽像素直接取自官方剧照（未重绘、未补全结构），光效/黏菌为程序合成；官方剧照上的字幕/水印不进入成品。", font(17), sub, 1590, 25)
    y += 4
    y = draw_lines(d, (44, y), "流程：" + m["flow"], font(16), sub, 1590, 24)
    H2 = y + 22
    im = im.crop((0, 0, W, H2))
    out = OUT / f"compare_{m['id']}.png"
    im.save(out, "PNG")
    print("sheet ->", out, im.size)


def make_contact():
    cw, ch = 750, 400
    cols = len(META)
    W = cols * cw + (cols + 1) * 24
    H = 84 + ch + 56 + 16 + 60 + 116 + 40
    im = Image.new("RGB", (W, H), (13, 16, 24))
    d = ImageDraw.Draw(im)
    d.text((24, 22), f"UGM 线补漏 · {cols} 张解 block 卡（2× 最近邻放大）", font=font(32, True), fill=(238, 243, 252))
    d.text((W - 390, 34), "art-3 · 2026-12-17", font=font(20), fill=(150, 165, 190))
    for i, m in enumerate(META):
        x = 24 + i * (cw + 24)
        y = 84
        final = Image.open(CARDS / (m["id"] + ".png")).convert("RGB")
        im.paste(final.resize((cw, ch), Image.NEAREST), (x, y))
        d.rectangle((x - 1, y - 1, x + cw, y + ch), outline=(45, 58, 80), width=2)
        d.text((x, y + 408), f"{m['cn']}  /  {m['id']}", font=font(22, True), fill=(238, 243, 252))
    y_ui = 84 + ch + 56 + 16
    d.text((24, y_ui), "UI 58px 高度实际尺寸（109×58，2× 最近邻放大）", font=font(22, True), fill=(120, 205, 255))
    for i, m in enumerate(META):
        final = Image.open(CARDS / (m["id"] + ".png")).convert("RGB")
        ui = final.resize((109, 58), Image.LANCZOS).resize((218, 116), Image.NEAREST)
        x = 24 + i * ((W - 48) // cols)
        im.paste(ui, (x + 8, y_ui + 44))
        d.text((x + 8, y_ui + 166), m["id"], font=font(15), fill=(150, 165, 190))
    out = OUT / "unblocked_contact_sheet.png"
    im.save(out, "PNG")
    print("contact ->", out, im.size)


if __name__ == "__main__":
    for m in META:
        make_sheet(m)
    make_contact()
