"""C 组第二波（MAT + TAC + ZAT，13 张）：官方参考 vs 成品自检对比表 + 总览拼版。

输入：assets/ref/cardart-mat-tac-zat/（开发期官方参考，出图后清理）
      assets/art/cards/<id>.png（成品）
输出：card_art_samples/mat-tac-zat/compare_<id>.png × 13 + batch_contact_sheet.png
"""
import os
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(r"D:\ultraroglike")
REF = ROOT / "assets/ref/cardart-mat-tac-zat"
CARDS = ROOT / "assets/art/cards"
OUT = ROOT / "card_art_samples/mat-tac-zat"
OUT.mkdir(parents=True, exist_ok=True)

FONT = "C:/Windows/Fonts/msyh.ttc"
FONT_B = "C:/Windows/Fonts/msyhbd.ttc"


def font(size, bold=False):
    return ImageFont.truetype(FONT_B if bold else FONT, size)


# refs: (filename, mode, caption); mode "alpha" = transparent RGBA on dark checker, "rgb" = as is,
#       ("rotate", degrees) = RGBA rotated for display
CARDS_META = [
    dict(
        id="napalm", cn="凝固汽油弹", owner="T1 杰罗号（mat_jiro / MAT Gyro）特有卡",
        refs=[("MAT_Gyro_Full.png", "alpha", "MAT Gyro 官方透明渲染（MAT_Gyro_Full.png）"),
              ("MAT_Gyro.png", "rgb", "MAT Gyro 官方设定画（MAT_Gyro.png，蓝底）")],
        ref_note="官方商品核对：BANDAI 2008「HDM ウルトラ超兵器 -Monster Attack Team編-」第 4 弹「マットジャイロ」。"
                 "外形：左右大型涵道风扇 + 后部小型风扇的倾转旋翼机，白/红/蓝涂装。",
        check="T1 杰罗号特有卡；MAT Gyro 直接取自官方透明渲染（等比放大、不重绘）；机腹投下的凝固汽油火流 / 地面火池 / 毒烟火光为程序合成，表达「火力 + 3 层炙蚀」。",
        flow="背景：程序合成纯背景 bg_night_fire（tools/cardart-mat-tac-zat-procbg.py，无机体/人物/文字）；机体：官方透明渲染；光效：Pillow/NumPy 程序合成。",
    ),
    dict(
        id="water_jet", cn="水流推进机动", owner="T2 爱罗一号（mat_airo1 / MAT Arrow 1）特有卡",
        refs=[("MAT-ARROW1.png", "alpha", "MAT Arrow 1 官方透明渲染（MAT-ARROW1.png）"),
              ("MAT_Arrow_1_2009.png", "rgb", "MAT Arrow 1 官方道具模型照片（MAT Arrow 1 2009.png）")],
        ref_note="官方商品核对：BANDAI 2008「HDM ウルトラ超兵器 -Monster Attack Team編-」第 1 弹「マットアロー1号」。"
                 "红白涂装、双垂尾 + 水平尾翼的单座 VTOL 战斗机。",
        check="T2 爱罗一号特有卡；MAT Arrow 1 直接取自官方透明渲染（不重绘）；高压水流喷流 / 海面浪花 / 蓝色水幕护盾环 / 速度线为程序合成，表达「护盾 12 + 本回合速度 +2」。",
        flow="背景：程序合成纯背景 bg_sea_dusk（无机体/人物/文字）；机体：官方透明渲染；光效：程序合成。",
    ),
    dict(
        id="warhead", cn="加装弹头", owner="T3 宇宙爱罗号（mat_airo_space / Space Arrow）特有卡",
        refs=[("SPACE-ARROW.png", "alpha", "Space Arrow 官方透明渲染（SPACE-ARROW.png）"),
              ("SPACE-ARROW-1.png", "rgb", "Space Arrow 官方设定页（SPACE-ARROW-1.png，杂志图）")],
        ref_note="官方商品核对：BANDAI 2008「HDM ウルトラ超兵器 -Monster Attack Team編-」第 3 弹「スペースアロー」。"
                 "官方设定：为宇宙往返改装的 MAT Arrow 1，红白涂装、箭头形机身、机体完全无武装（本卡即「加装弹头」）。",
        check="T3 宇宙爱罗号特有卡；Space Arrow 直接取自官方透明渲染（不重绘）；左侧橙（燃烧）/ 青（冷冻）/ 紫（电击）三枚弹头能量核心、能量连线与小电弧为程序合成，表达三种弹头加装。",
        flow="背景：程序合成纯背景 bg_space（无机体/人物/文字）；机体：官方透明渲染；光效：程序合成。",
    ),
    dict(
        id="laser_rocket", cn="激光炮火箭", owner="T4 爱罗二号（mat_airo2 / MAT Arrow 2）特有卡",
        refs=[("MAT-ARROW-2.png", "alpha", "MAT Arrow 2 官方透明渲染（MAT-ARROW-2.png）"),
              ("MAT_Arrow_2_HD_003.png", "rgb", "MAT Arrow 2 官方剧照（MAT Arrow 2 HD 003.png）")],
        ref_note="官方商品核对：BANDAI 2008「HDM ウルトラ超兵器 -Monster Attack Team編-」第 2 弹「マットアロー2号」。"
                 "半圆形主翼 + 单发大尾喷口；官方设定：武装同 Arrow 1，但以激光炮取代火箭弹荚舱。",
        check="T4 爱罗二号特有卡；MAT Arrow 2 直接取自官方透明渲染（不重绘）；两道蓝白激光（光线 12）与三枚橙白火箭尾焰（火力 8）为程序合成。",
        flow="背景：程序合成纯背景 bg_night_clouds（无机体/人物/文字）；机体：官方透明渲染；光效：程序合成。",
    ),
    dict(
        id="red_flash", cn="红色闪光炮", owner="T1 防卫军战机（tac_fighter / TDF Fighter）特有卡",
        refs=[("F-4.png", "rgb", "TDF 防卫军战机 F-4 Phantom II 官方剧照（F-4.png）"),
              ("Terrestrial_Defense_Force_Fighter.png", "rgb", "TDF Fighter 编队剧照（Terrestrial Defense Force Fighter.png）")],
        ref_note="官方设定：TDF（地球防卫军）使用的常规战斗机为 F-4 Phantom II（剧中为实机 F-4 编队影像），即「防卫军战机」；"
                 "本卡从官方剧照 F-4.png 直接抠出 4 架编队飞机（阈值 + 连通域 + 补洞），未重绘。",
        check="T1 防卫军战机特有卡；4 架 F-4 取自官方剧照像素（低清剧照放大，轮廓略软）；机首齐射的红色闪光炮 / 红白光束 / 红色冲击光为程序合成，表达光线伤害与「耐久低于目标时施加装甲破损」。",
        flow="背景：程序合成纯背景 bg_dusk_sky（无机体/人物/文字）；机体：官方剧照抠图；光效：程序合成。",
    ),
    dict(
        id="special_laser", cn="特殊激光", owner="T2 TAC 爱罗号（tac_airo / TAC Arrow）特有卡",
        refs=[("TAC_Arrow.png", "alpha", "TAC Arrow 官方透明渲染（TAC Arrow.png）"),
              ("TAC_Arrow_TV_04.png", "rgb", "TAC Arrow 官方剧照（TAC Arrow TV 04.png）")],
        ref_note="官方商品/资料核对：BANDAI ダイカモデル「TACアロー」等；官方设定：TAC 主力单座战斗攻击机，红白涂装、双尾撑 + 双发动机舱、下弯机首。"
                 "与 TAC Space 区别明显（本卡用 TAC Arrow，不用 Space）。",
        check="T2 TAC 爱罗号特有卡；TAC Arrow 直接取自官方透明渲染（不重绘）；机首与炮舱射出的两道青白特殊激光、穿透命中爆点、TAC 红粉色电弧为程序合成，表达「14 光线 / 对装甲破损目标无视护盾」。",
        flow="背景：程序合成纯背景 bg_high_sky（无机体/人物/文字）；机体：官方透明渲染；光效：程序合成。",
    ),
    dict(
        id="supersonic", cn="超音速飞行", owner="T3 宇宙号（tac_space / TAC Space）特有卡",
        refs=[("TAC_Space.png", "alpha", "TAC Space 官方透明渲染（TAC Space.png）"),
              ("TAC_Space_Missile.png", "rgb", "TAC Space 官方剧照（TAC Space Missile.png）")],
        ref_note="官方商品/资料核对：BANDAI ダイカモデル「TACスペース」。官方设定：双座超高速宇宙战斗攻击机，长 18m、宽 14.5m、最高 7.7 马赫，可从富士湖底 / 山腹基地起飞。",
        check="T3 宇宙号特有卡；TAC Space 直接取自官方透明渲染（不重绘）；机首激波环 / 速度线 / 音爆锥光为程序合成，表达「本回合速度 +3 / 下一张多段攻击不受连射衰减」。",
        flow="背景：程序合成纯背景 bg_space（水平翻转，无机体/人物/文字）；机体：官方透明渲染；光效：程序合成。",
    ),
    dict(
        id="rocket_barrage", cn="联排火箭弹", owner="T4 鹰号（tac_eagle / TAC Falcon）特有卡",
        refs=[("TAC_Falcon.png", ("rotate", 90), "TAC Falcon 官方俯视透明图（TAC_Falcon.png，逆时针旋转 90°）"),
              ("TAC_Falcon_and_ZAT_Sky_Whale.png", "rgb", "官方频道画面：TAC Falcon（左）与 ZAT Sky Whale（右）")],
        ref_note="官方资料核对：TAC Falcon（タックファルコン，中文“鹰号”），长 210m 的空中要塞型大型战斗攻击机，可垂直起降并搭载 2 架 TAC Arrow；"
                 "官方设定：两主翼挂载火箭弹、机首天线激光炮、机腹弹仓可载各种兵器。参考图 ② 来自 ULTRAMAN OFFICIAL 官方频道画面。",
        check="T4 鹰号特有卡；TAC Falcon 俯视透明图整体旋转 -90° 后构图（结构/涂装不变，不重绘）；四波联排火箭弹（12 道尾焰光迹）与地面爆点 / 橙白火花为程序合成，表达 8×4 火力与转火。",
        flow="背景：程序合成纯背景 bg_night_battle（无机体/人物/文字）；机体：官方俯视透明图（旋转）；光效：程序合成。",
    ),
    dict(
        id="photon_beam", cn="光子能量束", owner="T1 安德罗米达（zat_andromeda / Andromeda）特有卡",
        refs=[("Andromeda.png", "rgb", "Andromeda 官方 OP 剧照（Andromeda.png）")],
        ref_note="官方资料：ZAT 的大型宇宙航行火箭「アンドロメダ」——船体周围配置 3 基火箭引擎、以光子力能量飞行，全长 167m、全幅 32m；仅于《泰罗奥特曼》OP 影像登场。"
                 "本卡无透明渲染可用，直接采用官方 OP 剧照为画面基底（裁 16:9 + 冷色调 + 光效），未重绘。",
        check="T1 安德罗米达特有卡；画面机体为官方 OP 剧照原像素（自下仰视的银红火箭，尾部出画属原剧照取景）；青白光子能量束、光子核心光芒、能量环与粒子为程序合成，表达「10 光线 / 本回合用过火力卡则获 2 层能源」。",
        flow="基底：官方 OP 剧照 Andromeda.png（裁 16:9、冷色调）；星点/光效/能量环：程序合成（Pillow/NumPy）。",
    ),
    dict(
        id="aerial_flip", cn="空中翻筋斗", owner="T2 燕子号（zat_tsubame / Super Swallow）特有卡",
        refs=[("Super_Swallow.png", "rgb", "Super Swallow 官方剧照（Super_Swallow.png，机库内特写）"),
              ("z_Sky_Whale_OP_1.png", "rgb", "Super Swallow 官方 OP 画面（Sky_Whale_OP_1.png）")],
        ref_note="官方资料：ZAT「スーパースワロー / Super Swallow」——小型高机动战斗攻击机，长 19m、全幅 17m、全高 8m、最高 9.1 马赫，"
                 "红/蓝涂装、红色座舱与背鳍（中文“燕子号”）。本卡无透明渲染可用，直接采用官方剧照 Super_Swallow.png 为画面基底（裁 16:9 + 冷色调 + 光效），未重绘。",
        check="T2 燕子号特有卡；机体为官方剧照原像素（机库内近景，构图未重绘）；翻筋斗回环光轨、六边形闪避护盾、速度线与光点为程序合成，表达「护盾 10 + 下次敌方攻击 40% 闪避」。",
        flow="基底：官方剧照 Super_Swallow.png（裁 16:9、冷色调）；光轨/护盾/速度线：程序合成（Pillow/NumPy）。",
    ),
    dict(
        id="heat_ray", cn="热能光束发射器", owner="T3 神鹰号（zat_condor / Condor 1）特有卡",
        refs=[("Condor_1.png", "alpha", "Condor 1 官方透明渲染（Condor_1.png）"),
              ("ZATMecha.png", "rgb", "ZAT 机体检证图（ZATMecha.png）")],
        ref_note="官方商品核对：BANDAI 2008「HDM創絶 ウルトラ超兵器 ZARIBA OF ALL TERRITORY編」第 2 弹「コンドル1号」。"
                 "官方设定：ZAT 高速战斗机，可折叠环形主翼，内装「热能光束发射器」。",
        check="T3 神鹰号特有卡；Condor 1 直接取自官方透明渲染（红/蓝双环翼、不重绘）；机首射出的橙红热能光束、火焰弧、命中爆环与带绿意的炙蚀烟雾为程序合成，表达「18 光线 + 炙蚀层数 +50%」。",
        flow="背景：程序合成纯背景 bg_night_clouds（水平翻转、暖色调，无机体/人物/文字）；机体：官方透明渲染；光效：程序合成。",
    ),
    dict(
        id="box_missile", cn="箱型导弹", owner="T4 天鲸号（zat_whale / Sky Whale）特有卡",
        refs=[("Sky_Whale_HD_0001.png", "alpha", "Sky Whale 官方透明渲染（Sky_Whale_HD_0001.png）"),
              ("Sky_Whale_TV_024.png", "rgb", "Sky Whale 官方剧照（Sky_Whale_TV_024.png）")],
        ref_note="官方商品核对：BANDAI 2008「HDM創絶 ウルトラ超兵器 ZARIBA OF ALL TERRITORY編」第 1 弹「スカイホエール」。"
                 "官方设定：ZAT 大型主力战斗机 / 移动司令室，长 60m、全幅 54m、最高 3.3 马赫；两主翼根挂载「箱型导弹 / 凝固汽油弹发射器」，机首激光炮。",
        check="T4 天鲸号特有卡；Sky Whale 直接取自官方透明渲染（不重绘）；两波共 4 枚「箱型」发光弹体 + 橙白尾迹 + 落点爆光为程序合成的简化演出（弹体为几何发光块，不代表官方单体精细设定），表达 9×2 两次火力与「失衡时追加炙蚀」。",
        flow="背景：程序合成纯背景 bg_high_sky（水平翻转，无机体/人物/文字）；机体：官方透明渲染；光效：程序合成。",
    ),
    dict(
        id="grapple", cn="钩锁", owner="T4 天鲸号（zat_whale / Sky Whale）特有卡",
        refs=[("Sky_Whale_HD_0001.png", "alpha", "Sky Whale 官方透明渲染（Sky_Whale_HD_0001.png）"),
              ("Sky_Whale_TV_029.png", "rgb", "Sky Whale 官方剧照（Sky_Whale_TV_029.png）")],
        ref_note="官方商品核对：BANDAI 2008「HDM創絶 ウルトラ超兵器 ZARIBA OF ALL TERRITORY編」第 1 弹「スカイホエール」。"
                 "官方设定：可依任务在机腹挂载各种装备（剧中曾用钩/爪类装备）；本卡「钩锁」为机腹挂载式抓钩演出。",
        check="T4 天鲸号特有卡；Sky Whale 直接取自官方透明渲染（不重绘）；机腹射出的钩锁缆绳 + 三爪钩（简化线形道具演出）、落点爆光 / 失衡旋纹 / 自身六边形护盾为程序合成，表达「8 物理 + 失衡 2 回合 + 6 护盾」。",
        flow="背景：程序合成纯背景 bg_sea_dusk（无机体/人物/文字）；机体：官方透明渲染；光效/钩锁：程序合成。",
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
    im = Image.open(REF / name)
    if isinstance(mode, tuple) and mode[0] == "rotate":
        im = im.convert("RGBA").rotate(mode[1], expand=True, resample=Image.BICUBIC)
        return im
    if mode == "alpha":
        return im.convert("RGBA")
    return im.convert("RGB")


def fit_into(im, box_w, box_h, checker=True):
    if im.mode == "RGBA":
        w, h = im.size
        s = min(box_w / w, box_h / h)
        nw, nh = max(1, int(w * s)), max(1, int(h * s))
        out = im.resize((nw, nh), Image.LANCZOS)
        bg = Image.new("RGBA", (nw, nh), (16, 21, 36, 255))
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
    H = 1160
    im = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(im)
    d.text((44, 22), "MAT + TAC + ZAT · C 组第二波卡图自检对比表", font=font(34, True), fill=ink)
    d.text((W - 360, 34), "art-3 · 2026-12-17", font=font(20), fill=sub)
    d.line((44, 82, W - 44, 82), fill=(45, 58, 80), width=2)
    d.text((44, 96), f"{meta['cn']}  /  {meta['id']}", font=font(30, True), fill=accent)
    d.text((W - 760, 104), meta["owner"], font=font(19), fill=sub)

    # left: official reference(s)
    d.rounded_rectangle((40, 142, 648, 752), radius=10, outline=(45, 58, 80), width=2, fill=(8, 10, 15))
    refs = meta["refs"]
    if len(refs) == 1:
        r = fit_into(open_ref(refs[0]), 586, 500)
        im.paste(r, (44 + (600 - r.width) // 2, 148 + (500 - r.height) // 2))
        d.text((44, 676), f"官方参考：{refs[0][2]}", font=font(17, True), fill=ink)
        y = 764
    else:
        r1 = fit_into(open_ref(refs[0]), 586, 228)
        im.paste(r1, (44 + (600 - r1.width) // 2, 148 + (232 - r1.height) // 2))
        d.text((44, 388), f"官方参考 ①：{refs[0][2]}", font=font(16, True), fill=ink)
        r2 = fit_into(open_ref(refs[1]), 586, 228)
        im.paste(r2, (44 + (600 - r2.width) // 2, 418 + (232 - r2.height) // 2))
        d.text((44, 658), f"官方参考 ②：{refs[1][2]}", font=font(16, True), fill=ink)
        y = 764
    draw_lines(d, (44, y), meta["ref_note"], font(16), sub, 600, 23)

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

    d.line((44, 900, W - 44, 900), fill=(45, 58, 80), width=2)
    d.text((44, 912), "规格：375×200 · RGB PNG · 40 色；对应文件：assets/art/cards/" + meta["id"] + ".png",
           font=font(20, True), fill=ink)
    y = 948
    d.text((44, y), "自检：", font=font(20, True), fill=good)
    y = draw_lines(d, (132, y), meta["check"], font(18), ink, 1490, 26)
    y += 6
    y = draw_lines(d, (44, y), "通用检查：无驾驶员/人间体/奥特曼/其他人格；无叠加文字、水印与边框；仅保留官方机体/道具本体及其原始涂装标识；"
                              "机体与武器像素直接取自官方参考（官方透明渲染/官方商品图/官方剧照；未重绘、未补全结构）；参考图上的水印与媒体角标不进入成品。", font(17), sub, 1590, 25)
    y += 4
    y = draw_lines(d, (44, y), "流程：" + meta["flow"], font(16), sub, 1590, 24)
    H = y + 22
    im = im.crop((0, 0, W, H))
    out = OUT / f"compare_{meta['id']}.png"
    im.save(out, "PNG")
    print("sheet ->", out, im.size)


def make_contact():
    cols = 4
    rows = (len(CARDS_META) + cols - 1) // cols
    cw, ch = 750, 400
    W = cols * cw + (cols + 1) * 24
    row_h = ch + 56
    y_ui = 84 + rows * row_h + 16
    H = y_ui + 60 + 116 + 40
    im = Image.new("RGB", (W, H), (13, 16, 24))
    d = ImageDraw.Draw(im)
    d.text((30, 22), "MAT + TAC + ZAT · C 组第二波 13 张机体特有卡总览（2× 最近邻放大）", font=font(34, True), fill=(238, 243, 252))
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
    step58 = (W - 48) // len(CARDS_META)
    for i, meta in enumerate(CARDS_META):
        final = Image.open(CARDS / (meta["id"] + ".png")).convert("RGB")
        ui = final.resize((109, 58), Image.LANCZOS).resize((218, 116), Image.NEAREST)
        x = 24 + i * step58
        im.paste(ui, (x + 8, y_ui + 44))
        d.text((x + 8, y_ui + 166), meta["id"], font=font(15), fill=(150, 165, 190))
    im.save(OUT / "batch_contact_sheet.png", "PNG")
    print("contact ->", OUT / "batch_contact_sheet.png", im.size)


if __name__ == "__main__":
    for m in CARDS_META:
        make_sheet(m)
    make_contact()
