"""MAC+XIG（第二波 B 组）：10 张完成卡图的自检对比表 + 总览拼版。

官方参考图在开发期位于 assets/ref/cardart-mac-xig/（完成后删除）；成品在 assets/art/cards/。
输出 card_art_samples/mac-xig/compare_<id>.png 与 batch_contact_sheet.png（保留为自检证据）。
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(r"D:\ultraroglike")
REF = ROOT / "assets/ref/cardart-mac-xig"
CARDS = ROOT / "assets/art/cards"
OUT = ROOT / "card_art_samples/mac-xig"
OUT.mkdir(parents=True, exist_ok=True)

FONT = "C:/Windows/Fonts/msyh.ttc"
FONT_B = "C:/Windows/Fonts/msyhbd.ttc"


def font(size, bold=False):
    return ImageFont.truetype(FONT_B if bold else FONT, size)


CARDS_META = [
    dict(id="entasia_cannon", cn="恩塔西亚炮", form="XIGファイターEX（エキサイター）",
         ref="bing/xigex_01.jpg",
         ref_title="Bandai「ウルトライドクロニクル XIGファイターEX & SGセット」官方新闻稿商品图（EX 单机，1200×1200；©円谷プロ）",
         url="https://www.atpress.ne.jp/news/430527",
         check="希格战斗机EX（T4）特有卡；官方 Fighter EX 本体 + 机头三连青白光束（8×3 段）为程序合成演出。",
         evid="深灰/黑 XIG Fighter EX：银色机首、双垂尾、红白翼尖、翼前缘红框；与 Bandai 2025 官方商品图一致。"),
    dict(id="auto_pilot", cn="智能驾驶模式", form="XIGファイターEX（エキサイター）",
         ref="bing/xigex_01.jpg",
         ref_title="Bandai「ウルトライドクロニクル XIGファイターEX & SGセット」官方新闻稿商品图（EX 单机，1200×1200；©円谷プロ）",
         url="https://www.atpress.ne.jp/news/430527",
         check="希格战斗机EX（T4）特有卡（技能）；官方 Fighter EX 置于机库 + PAL 全息护盾/扫描环/锁定光点（10 护盾 + 抽 1）为程序合成。",
         evid="同卡同源：官方 Fighter EX 深灰机体、银色机首、红白翼尖完整；未加装未确认的实体部件。"),
    dict(id="xig_light", cn="光！", form="XIGアドベンチャー（CV-10 シグアドベンチャー／バトルモード）",
         ref="omocha/gaia0141.jpg",
         ref_title="Bandai ポピニカ コンテナビークル CV-10「シグアドベンチャー」官方玩具实拍（バトルモード 3/4 视角；1999 年映画《超時空の大決戦》登场机）",
         url="http://omochagura.sakura.ne.jp/bandai/gaia/gaia6.html",
         check="冒险号（T3）特有卡（技能）；保留官方商品实拍本体像素（不抠图、不重绘），仅将浅灰棚底/投影程序调成金白光芒并叠加放射光线/星芒/光柱。",
         evid="绿色双臂、银白躯干、底盘轮组、灰色夹爪；与 Bandai CV-10 商品实拍（battle mode）一致。"),
    dict(id="marin_burst", cn="马林爆裂炮", form="セイレーン7500（Siren 7500／チーム・マーリン）",
         ref="omocha/gaia0158.jpg",
         ref_title="Bandai ポピニカ コンテナビークル CV-11「セイレーン7500」官方玩具实拍（前 3/4 视角）",
         url="http://omochagura.sakura.ne.jp/bandai/gaia/gaia6.html",
         check="箭鱼7500（T1）特有卡；官方 Siren 7500 本体 + 前部双炮橙白爆裂 + 炙蚀绿雾为程序合成（炮位/弹道为演出）。",
         evid="灰黄配色潜艇、前部方形观察窗、黄色侧舷炮座、顶部黄色桅杆、尾部黄色推进器；与 Bandai CV-11 商品实拍一致。"),
    dict(id="mac2_combine", cn="合体机动", form="マッキー2号（Mackie 2，合体形态）",
         ref="bandai_chogeki_4.jpg",
         ref_title="Bandai「究極円谷超兵器 壱ノ陣 マッキー2号」官方目录商品图（俯视，560×560；2020 年 12 月，300 円，JAN 4549660534617）",
         url="https://www.bandai.co.jp/catalog/item.php?jan_cd=4549660534617000",
         check="麦基二号（T3）特有卡（技能）；官方 Mackie 2 合体形态（双圆盘翼 + 红色胴体）+ 双圆盘能量环向中心合拢的合体演出为程序合成。",
         evid="官方俯视图：红色流线胴体（尾端叉形尾翼、机首细长探针）、上下两枚红/银圆盘翼、翼上银黑炮管与橙黄炮口；与 Bandai 官方商品图一致。"),
    dict(id="mac2_laser_missile", cn="激光导弹连发", form="マッキー2号（Mackie 2，合体形态）",
         ref="bandai_chogeki_4.jpg",
         ref_title="Bandai「究極円谷超兵器 壱ノ陣 マッキー2号」官方目录商品图（俯视，560×560；2020 年 12 月，300 円，JAN 4549660534617）",
         url="https://www.bandai.co.jp/catalog/item.php?jan_cd=4549660534617000",
         check="麦基二号（T3）特有卡；官方 Mackie 2 合体形态 + 机首两道青/紫激光（12×2 段）为程序合成。",
         evid="同卡同源：官方 Mackie 2 俯视商品图完整；未改造机体或新增炮管。"),
    dict(id="self_destruct", cn="自爆突击", form="マッキー3号（Mackie 3）",
         ref="bing/mackie3_01.jpg",
         ref_title="タカトク（Takatoku）「マッキー3号」官方合金玩具实拍（1500×1500；1974 年官方授权商品；与 2024 年円谷プロ監修《MAC超兵器写真集》样张中红色球形机首＋银色 MAC 机身＋红翼一致）",
         url="https://ekizo.mandarake.co.jp/auction/item/itemInfoJa.html?index=569006",
         check="麦基三号（T2）特有卡；官方 Mackie 3 本体 + 机首红橙爆裂/冲击环/装甲碎片为程序合成。",
         evid="红色球形机首（带天线）、蓝色环、银色机身带 MAC 字样、红色机翼与银白前缘、起落橇；与官方实拍/剧照一致。"),
    dict(id="photon_engine", cn="光子力引擎全开", form="マッキー1号（Mackie 1）",
         ref="bing/mackie1_01.jpg",
         ref_title="タカトク（Takatoku）「マッキー1号」官方合金玩具实拍（1500×1500；1974 年官方授权商品）",
         url="https://ekizo.mandarake.co.jp/auction/item/itemInfoJa.html?index=569007",
         check="麦基一号（T4）特有卡（技能）；官方 Mackie 1 本体 + 舰尾青白光子喷射/速度线/电弧为程序合成。",
         evid="红黄尖锥机首、银灰箱形胴体（蓝舱口 + MAC 字样）、蓝色舰桥/T 形尾翼、红色主翼与尾翼、黄色喷口；与官方商品一致。"),
    dict(id="uranium_load", cn="MAC铀燃料装填", form="マッキー1号（Mackie 1）",
         ref="bing/mackie1_01.jpg",
         ref_title="タカトク（Takatoku）「マッキー1号」官方合金玩具实拍（1500×1500；1974 年官方授权商品）",
         url="https://ekizo.mandarake.co.jp/auction/item/itemInfoJa.html?index=569007",
         check="麦基一号（T4）特有卡（技能）；官方 Mackie 1 置于机库 + 三枚黄绿能量球沿光流装入舱口（3 层炮火/装填）为程序合成。",
         evid="同卡同源：官方 Mackie 1 完整；能量球/光流/舱口环为纯光效演出，未在机体上加装实体。"),
    dict(id="un105x_bomb", cn="UN-105X炸弹", form="マッキー1号（Mackie 1）",
         ref="bing/mackie1_01.jpg",
         ref_title="タカトク（Takatoku）「マッキー1号」官方合金玩具实拍（1500×1500；1974 年官方授权商品）",
         url="https://ekizo.mandarake.co.jp/auction/item/itemInfoJa.html?index=569007",
         check="麦基一号（T4）特有卡；官方 Mackie 1 本体 + 机首前方巨大爆裂/冲击环/炙蚀绿雾为程序合成；UN-105X 弹体无官设外形可确认，未画弹体，仅以光流与爆炸演出表现。",
         evid="同卡同源：官方 Mackie 1 完整；未新增弹体/挂架等未确认结构。"),
    dict(id="mac2_separate", cn="分离机动", form="マッキー2号 α号＋β号（分离形态）",
         ref="_ref_m2_sep.png",
         ref_title="Fandom 收录官方旧刊 MAC 页书页扫描（File:MAC_IV.jpg 页码 11；File:MAC_III.jpg 页码 10；2018-12-28 上传；原刊名/年份未确认）：左＝α号（长条红机身/小翼/红尾翼），右＝β号（双红/黑圆盘翼＋中央机身）；左下＝分离编队小图。",
         url="https://ultra.fandom.com/wiki/File:MAC_IV.jpg ／ File:MAC_III.jpg",
         check="麦基二号（T3）特有卡（技能：分离机动）；旧刊书页扫描的 α号＋β号 分离形态本体；深蓝星空＋分离闪光/冲击环/电弧/青・琥珀尾迹为程序合成。",
         evid="α号＝细长红色胴体、银色座舱、MAC 字样、小翼与上翘红色尾翼；β号＝两枚红/黑圆盘翼＋中央胴体（垂直尾翼、黄端部）。与扫描页 11 的分离形态一致；未把合体图自行拆解。"),
    dict(id="mac2_wide_strike", cn="分离广域打击", form="マッキー2号 α号＋β号（分离形态）",
         ref="_ref_m2_sep.png",
         ref_title="Fandom 收录官方旧刊 MAC 页书页扫描（File:MAC_IV.jpg 页码 11；2018-12-28 上传；原刊名/年份未确认）：α号（长条红机身/小翼/红尾翼）与 β号（双红/黑圆盘翼＋中央机身）；页码 10 印刷文字「本体と主翼の2つに分離」。",
         url="https://ultra.fandom.com/wiki/File:MAC_IV.jpg ／ File:MAC_III.jpg",
         check="麦基二号（T3）特有卡（分离广域打击：全体 14 光线）；旧刊书页扫描 α号＋β号；α 机首主炮＋β 多向光线扇＋大范围冲击波/光幕为程序合成。",
         evid="α号＝细长红色胴体/小翼/上翘红尾；β号＝双红黑圆盘翼＋中央胴体；与扫描页 11 分离形态一致。光线扇/光幕/冲击波均为演出，未新增实体炮管。"),
    dict(id="missile_cluster", cn="导弹集群打击", form="F-106 战斗机（mac_f106；红色三机编队）",
         ref="card_art_samples/mac-xig/user_f106_reference.png", ref_prefix="用户提供并确认（原图）",
         ref_title="用户本人提供并明确确认“这个就是f106”的原图（378×284 RGB，sha256 16c67509…；三架红色 F-106 编队）。成品以该整图为唯一 F-106 本体参考：取用原图整幅宽 × 纵向 y=42..244（378×202），保守 LANCZOS 放大至 1500×800 master；不换机型、不重绘、不补造。",
         url="证据副本 card_art_samples/mac-xig/user_f106_reference.png（保留）；工作副本 assets/ref/cardart-missile-cluster/（已清理）",
         check="F-106战斗机（T1）特有卡；用户确认的红色 F-106 三机编队整图为唯一本体参考；全图统一调色＋程序合成 5 道发光导弹轨迹（白热弹头＋暖橙尾焰）、发射焰、着弹爆点/冲击环/火花/锁定环为演出；导弹演出为程序合成，非官方导弹造型。",
         evid="三架红色 F-106 的三角翼/垂尾/机首/涂装取自用户原图整幅（未换机型、未重绘、未补画看不清的细节）；原图 378×284 分辨率有限，成品偏软来自原图，未做 AI 重绘/超分补造。"),
    dict(id="xig_space_laser", cn="对空间激光系统", form="G.U.A.R.D. 対空間レーザー衛星（art-3 §10；画面主体=卫星，非 Phoenix）",
         ref="GUARD_7.png",
         ref_title="（art-3 制作；详见 SOURCES.md §10 与既有 compare_xig_space_laser.png；本脚本不重生成其 compare）",
         url="https://ultra.fandom.com/wiki/File:GUARD_7.png",
         check="见 compare_xig_space_laser.png / SOURCES.md §10（art-3）。",
         evid="见 SOURCES.md §10。"),
]

BLOCKED = []


def build_m2_ref_panel():
    """生成 mac2_separate / mac2_wide_strike 对比表用的官方书页参考合成板（1200×1200）。"""
    from PIL import Image as _I
    T = (240, 244, 252); S = (150, 175, 205); A = (120, 205, 255)
    pn = _I.new("RGB", (1200, 1200), (12, 15, 22))
    dd = ImageDraw.Draw(pn)
    dd.text((10, 8), "Fandom 收录的旧刊 MAC 页书页扫描（File:MAC_IV，页 11；2018-12-28 上传；原刊名/年份未确认）", font=font(22, True), fill=T)
    page4 = _I.open(REF / "MAC_IV.png").convert("RGB")
    page3 = _I.open(REF / "MAC_III.png").convert("RGB")
    crop = page4.crop((195, 325, 1015, 615))
    crop = crop.resize((1180, int(crop.height * 1180 / crop.width)), _I.LANCZOS)
    pn.paste(crop, (10, 44))
    dd.text((10, 44 + crop.height + 4), "↑ α号（左：长条红机身＋小翼＋红色尾翼） ／ β号（右：两枚红/黑圆盘翼＋中央机身） ／ 左下小图：分离后的编队飞行",
            font=font(16, True), fill=A)
    y0 = 44 + crop.height + 34
    p4t = page4.resize((300, 212), _I.LANCZOS)
    p3t = page3.resize((300, 212), _I.LANCZOS)
    pn.paste(p4t, (10, y0)); pn.paste(p3t, (330, y0))
    dd.text((10, y0 + 216), "扫描页 11（File:MAC IV.jpg）", font=font(15), fill=S)
    dd.text((330, y0 + 216), "扫描页 10（File:MAC III.jpg）", font=font(15), fill=S)
    fl = page4.crop((196, 486, 372, 612)).resize((320, 229), _I.LANCZOS)
    pn.paste(fl, (660, y0))
    dd.text((660, y0 + 232), "扫描页 11 左下：分离后的两机编队飞行（官方剧照扫描，交叉核对）", font=font(14), fill=S)
    y = y0 + 258
    dd.line((10, y, 1190, y), fill=(45, 58, 80), width=2)
    y += 8
    dd.text((10, y), "来源与说明", font=font(20, True), fill=A); y += 30
    notes = [
        "Fandom Ultraman Wiki 收录的 MAC 页书页扫描：File:MAC_IV.jpg（1652×1169，扫描页页码 11）、File:MAC_III.jpg（1652×1169，页码 10）；同批 MAC_I–VII 由用户 Gabirurezende 于 2018-12-28 18:04–18:05 UTC 上传（Fandom API）。扫描页无 SAMPLE 水印；页内未见可读刊名/版权页；Fandom 文件页/API extmetadata 无说明、来源、版权信息 → 原刊名、年份、版权标注未能确认。",
        "页码 10 印刷文字：「マッキー2号 超高速ジェット戦闘機…機体を本体と主翼の2つに分離し、それぞれに隊員が2名ずつ乗り込み…」→ 与页码 11 的 α号（本体）/β号（主翼）两件对应。",
        "旁证（不作为本扫描出处）：講談社MOOK《ウルトラメカ大全》2023-07-06 出版（ISBN 9784065309872），晚于 2018 上传 → 已排除；TELEMAGA 2023 专栏与 Animageplus 2024 访谈仅佐证「Mac2 有分离设定 / 官书有分离图」。另核对 2013 年《ウルトラマンシリーズ超兵器大研究》未能确认为出处。",
        "取用：只从页码 11 中部抠出 α号、β号两件分离形态本体；右侧摄影棚实拍（含工作人员）、文字/页边/蓝色边框、左下飞行小图均不入成品。",
        "成品只用 α/β 本体像素（等比缩放＋整体色调微调）＋程序合成背景/光效（分离闪光、冲击环、尾迹、光线扇、光幕、速度线）。未重绘、未新增结构、未用同人 GK/合体图拆解。",
    ]
    for n in notes:
        y = draw_lines(dd, (10, y), "· " + n, font(15), (200, 210, 225), 1180, 21) + 2
    pn.save(REF / "_ref_m2_sep.png", "PNG")
    print("ref panel ->", REF / "_ref_m2_sep.png", y)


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


def fit_in(im, bw, bh):
    s = min(bw / im.width, bh / im.height)
    return im.resize((int(round(im.width * s)), int(round(im.height * s))), Image.LANCZOS)


def ref_path(meta):
    r = meta["ref"]
    rp = Path(r)
    if rp.is_absolute():
        return rp
    if r.startswith("card_art_samples/"):
        return ROOT / r
    return REF / r


def make_sheet(meta):
    W = 1680
    _dm = ImageDraw.Draw(Image.new("RGB", (10, 10)))
    n_chk = len(wrap(_dm, meta["check"], 1490, font(19)))
    n_ev = len(wrap(_dm, "造型核对：" + meta["evid"], 1590, font(17)))
    y_ck = 962
    y_ev = max(1000, y_ck + n_chk * 27 + 2)
    y_foot = max(1040, y_ev + n_ev * 24 + 2)
    H = max(1070, y_foot + 28)
    IMG_BG = (13, 16, 24)
    ink = (238, 243, 252)
    sub = (150, 165, 190)
    accent = (120, 205, 255)
    good = (140, 235, 170)
    im = Image.new("RGB", (W, H), IMG_BG)
    d = ImageDraw.Draw(im)
    d.text((44, 22), "MAC+XIG · 卡图自检对比表", font=font(34, True), fill=ink)
    d.text((W - 330, 34), "art-2 · 2026-12-17", font=font(20), fill=sub)
    d.line((44, 82, W - 44, 82), fill=(45, 58, 80), width=2)
    d.text((44, 96), f"{meta['cn']}  /  {meta['id']}", font=font(30, True), fill=accent)

    ref_im = Image.open(ref_path(meta)).convert("RGB")
    ref_show = fit_in(ref_im, 596, 560)
    d.rounded_rectangle((40, 142, 648, 752), radius=10, outline=(45, 58, 80), width=2, fill=(8, 10, 15))
    im.paste(ref_show, (44 + (600 - ref_show.width) // 2, 146 + (600 - ref_show.height) // 2))
    y = draw_lines(d, (44, 766), f"{meta.get('ref_prefix', '官方参考')}：{meta['form']}", font(19, True), ink, 610, 26)
    y = draw_lines(d, (44, y + 2), meta["ref_title"], font(16), sub, 610, 23)
    y = draw_lines(d, (44, y + 2), "来源：" + meta["url"], font(14), (120, 170, 230), 610, 20)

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
    d.text((44, y_ck), "自检：", font=font(20, True), fill=good)
    draw_lines(d, (132, y_ck), meta["check"], font(19), ink, 1490, 27)
    draw_lines(d, (44, y_ev), "造型核对：" + meta["evid"], font(17), sub, 1590, 24)
    if meta["id"] in ("mac2_separate", "mac2_wide_strike"):
        foot = "流程：官方书页扫描抠图（tools/cardart-mac-xig-sep-cut.py）+ Pillow/NumPy 程序合成背景/光效（tools/cardart-mac-xig-sep.py）；未使用 AI 生成/重绘机体、未用同人 GK。"
    elif meta["id"] == "missile_cluster":
        foot = "流程：用户提供并确认的 F-106 原图整幅裁切＋保守 LANCZOS 放大＋程序调色（tools/cardart-mac-xig-missile.py）；导弹轨迹/爆点/锁定环为程序合成；未 AI 重绘/超分补造。"
    else:
        foot = "流程：官方来源图抠图（tools/cardart-mac-xig-cut.py）+ Pillow/NumPy 程序合成背景/光效（tools/cardart-mac-xig.py）；未使用 AI 生成/重绘机体。"
    d.text((44, y_foot), foot,
           font=font(15), fill=sub)
    out = OUT / f"compare_{meta['id']}.png"
    im.save(out, "PNG")
    print("sheet ->", out)


def make_contact():
    cw, ch = 750, 400
    W = 4 * cw + 5 * 24
    N = len(CARDS_META)
    rows = (N + 3) // 4
    ui_rows = (N + 6) // 7
    y0 = 88 + rows * (ch + 58) + 24
    H = y0 + 40 + (ui_rows - 1) * 140 + 116 + 12 + 34
    im = Image.new("RGB", (W, H), (13, 16, 24))
    d = ImageDraw.Draw(im)
    d.text((30, 24), f"MAC+XIG · 第二波 B 组卡图总览（{N} 张完成 · 2× 最近邻放大）", font=font(34, True), fill=(238, 243, 252))
    for i, meta in enumerate(CARDS_META):
        col, row = i % 4, i // 4
        x = 24 + col * (cw + 24)
        y = 88 + row * (ch + 58)
        final = Image.open(CARDS / (meta["id"] + ".png")).convert("RGB")
        big = final.resize((cw, ch), Image.NEAREST)
        im.paste(big, (x, y))
        d.rectangle((x - 1, y - 1, x + cw, y + ch), outline=(45, 58, 80), width=2)
        d.text((x, y + ch + 8), f"{meta['cn']}  /  {meta['id']}", font=font(22, True), fill=(238, 243, 252))
    d.text((24, y0), "UI 58px 高度实际尺寸（109×58，2× 最近邻放大）", font=font(22, True), fill=(120, 205, 255))
    for i, meta in enumerate(CARDS_META):
        final = Image.open(CARDS / (meta["id"] + ".png")).convert("RGB")
        ui = final.resize((109, 58), Image.LANCZOS).resize((218, 116), Image.NEAREST)
        x = 24 + (i % 7) * 438
        yy = y0 + 40 + (i // 7) * 140
        im.paste(ui, (x, yy))
    yb = y0 + 40 + (ui_rows - 1) * 140 + 116 + 12
    d.text((24, yb), "BLOCKED 0：14 张全部完成（missile_cluster 经用户提供并确认的 F-106 原图解 block，见 SOURCES §13；xig_space_laser 由 art-3 解 block，见 §10）。",
           font=font(20), fill=(140, 235, 170))
    im.save(OUT / "batch_contact_sheet.png", "PNG")
    print("contact ->", OUT / "batch_contact_sheet.png")


def main():
    if (REF / "MAC_IV.png").exists():
        build_m2_ref_panel()
    else:
        print("skip ref panel (book-scan refs cleaned; existing compare sheets kept)")
    for meta in CARDS_META:
        if not ref_path(meta).exists() and (OUT / f"compare_{meta['id']}.png").exists():
            # 前 10 张的官方参考原图已按交付要求清理；其 compare 表沿用上一轮成果，不重跑
            print("keep existing compare (ref cleaned):", meta["id"])
            continue
        make_sheet(meta)
    make_contact()


if __name__ == "__main__":
    main()
