"""旧 GUTS 4 卡只读审计：官方参考 + 旧图/暂存稿并排自检表 + 总览。"""
import os
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(r"D:\ultraroglike")
REF = ROOT / "assets/ref/cardart-legacy-guts"
CARDS = ROOT / "assets/art/cards"
RAW = ROOT / "assets/raw/cardart-legacy-guts"
OUT = ROOT / "card_art_samples/legacy-guts"
OUT.mkdir(parents=True, exist_ok=True)
FONT = "C:/Windows/Fonts/msyh.ttc"
FONT_B = "C:/Windows/Fonts/msyhbd.ttc"


def font(size, bold=False):
    return ImageFont.truetype(FONT_B if bold else FONT, size)


def resolve(name):
    p = REF / name
    if p.exists():
        return p
    return ROOT / name


META = {
    "delac_cannon": dict(
        cn="德拉克炮", form="ガッツウイング2号（GUTS Wing 2；飞燕二号）",
        refs=[("w2_2.jpg", "Bandai 官方商品图：ハイパーモード＋デキサスビーム（橙色射束）"),
              ("w2_8.jpg", "Bandai 官方商品图：フライトモード"),
              ("w2_6.jpg", "Bandai 官方商品图：ハイパー/フライト/スタンバイ 3 模式"),
              ("w2_5.jpg", "Bandai 官图：声音列表含「デキサスビーム音」（无声「デラック砲」）")],
        tag="warn", tag_text="机体贴合 · 武器/命名不贴合",
        verdict="旧图机体＝官方 GUTS Wing 2 ハイパーモード，但「德拉克炮」不属于飞燕二号",
        evidence=[
            "旧卡飞机与 Bandai『DX GUTSビークル ガッツウイング２号』官方商品图 w2_2（ハイパーモード，橙色デキサスビーム）同构型：黑/黄机身、双尾翼、白座舱、长左翼、中央ハイパーレールガン；姿态、配色与标记一致。旧图为暗色星火背景＋强化的再合成（叠加检验对位；非官方原始像素）。",
            "但官方商品页写明：GUTS Wing 2 的最大武器是「デキサスビーム」（ハイパーモード中央ハイパーレールガン，附件有ビームパーツ、LED 发光）；官方未见「デラック砲」为 GUTS Wing 2 武装。『デラック砲』是アートデッセイ号（雅格迪斯号）舰首后方的大口径舰炮，与マキシマエンジン直连时成为マキシマ砲。旧卡把「德拉克炮」挂在飞燕二号名下，属于卡名/归属与官方设定不符（不是飞燕二号造型画错）。",
        ],
        action="lead 决议（2026-12-17）：暂不改名、不换图、不换对象；旧图保留。旧图本体＝官方 GUTS Wing 2 ハイパーモード／デキサスビーム；卡名「德拉克炮」与官方归属（アートデッセイ号的デラック砲）不符，属既有内容命名问题，由 lead 在最终上报用户时决定。",
        sources="Bandai 官方商品页：https://www.bandai.co.jp/catalog/item.php?jan_cd=4549660571131000 ；官方商品图 1000152503_1..9.jpg；ja.wikipedia「ガッツウイング2号」「アートデッセイ号」（设定文字）。",
    ),
    "full_salvo": dict(
        cn="全弹发射", form="アートデッセイ号（Artdessei；项目名 雅格迪斯号）",
        refs=[("artdessei_1.jpg", "Bandai『ポピニカプラス サウンド母艦アートデッセイ号セット』官方商品图（舰体部分）"),
              ("assets/art_hd/yagdrasil.png", "既有官方立绘 assets/art_hd/yagdrasil.png（旧图本体来源；A 组已核）")],
        tag="ok", tag_text="贴合（既有官方立绘口径）· 可沿用",
        verdict="旧图与既有官方立绘 yagdrasil.png 精确同源；舰体符合官方 Artdessei 造型",
        evidence=[
            "叠加检验：旧 full_salvo 与 assets/art_hd/yagdrasil.png 在 375×200 下舰体、舰桥、尾翼、地球几乎逐像素重合；旧图＝该立绘缩放后叠加蓝白炮火/光点。无新增结构、无机体改造。",
            "yagdrasil.png 为既有官方立绘（900×480；ARTDESSEI/GUTS 印字、鲸形舰体、舰桥塔、黑黄饰条、舰首格纳库）；与 Bandai 官方商品图『ポピニカプラス サウンド母艦アートデッセイ号セット』的 Artdessei 造型相符（舰体大致轮廓、涂装分区、舰桥与舰首）。",
            "官方没有名为「全弹发射」的固定招式镜头；蓝色多束炮火/光弹为游戏技能演出（程序合成），不属于机体结构。旧图为 375×200/RGB/40 色，无文字/人物/水印。",
        ],
        action="lead 决议（2026-12-17）：接受既有图（既有官方立绘口径），保留本次补充的来源/对比记录，不改图。若最终验收只接受官方原始照片，再另行以官图重制。",
        sources="Bandai 官方商品页：https://www.bandai.co.jp/catalog/item.php?jan_cd=4902425761398000 ；官方商品图 1000076069_1.jpg；既有立绘 assets/art_hd/yagdrasil.png。",
    ),
    "tornado": dict(
        cn="龙卷雷鸣", form="ガッツイーグル（GUTS Eagle 合体形态；胜利神鹰号）",
        refs=[("atpress_2.jpg", "Bandai 2024 官方新闻稿商品图：合体形态（前 3/4）"),
              ("atpress_3.jpg", "Bandai 官方商品图：合体形态（另一角度）"),
              ("blog_05.jpg", "Bandai 官方玩具博客：2024 版合体形态（俯视）"),
              ("blog_16.jpg", "Bandai 官方玩具博客：2024 版合体形态（3/4）"),
              ("atpress_4.jpg", "官方商品图：α号（红白，前部高速机）"),
              ("atpress_8.jpg", "官方商品图：γ号（黄白，顶部哨戒机）")],
        tag="ok", tag_text="已替换为新图（官方图本体）",
        verdict="旧图因来源不可确认，已按 lead 授权替换；新图本体＝官方 atpress_2 合体 GUTS Eagle＋程序合成龙卷雷击",
        evidence=[
            "替换原因：旧 tornado 与 assets/art_hd/eagle.png（再渲染月夜图，无官方来源记录）完全重合，旧图＝eagle.png 缩放＋左下光束；来源不能确认官方。旧图已备份为 card_art_samples/legacy-guts/legacy_tornado.png（sha256 ebb31ff1306947a28cbb01248d741da585c841e76cccd88600e5bf441e23d0d6；375×200/RGB/40；旧图未删）。",
            "新图本体：官方 Bandai 2024-08-06 新闻稿商品图 atpress_2（合体 GUTS Eagle：α红白前下、β蓝白居中、γ黄白上方）；白底抠图，官方说明/© 不进入成品；光效/星云为程序合成（seed 301）：トルネードサンダー主束、青色龙卷光带与金色雷弧（表现雷击/麻痹演出）。",
            "新图文件：assets/art/cards/tornado.png；sha256 a9fe6b7ff891075d388cbb5869d94075415fbb0b4ae630a65c70b2fd2e24b356；375×200/RGB/精确 40 色。替换由 lead 2026-12-17 授权；旧/新 hash 与备份见 SOURCES.md。官方仅确认合体必杀トルネードサンダー，未给清晰光束造型；新图光束仍为演出级光效。",
        ],
        action="已采用（lead 2026-12-17 授权）：新图已覆盖 assets/art/cards/tornado.png；旧图备份 card_art_samples/legacy-guts/legacy_tornado.png。compare_tornado.png 已指向新图。回滚方式：把 legacy_tornado.png 复制回 assets/art/cards/tornado.png。",
        sources="Bandai 官方新闻稿：https://www.atpress.ne.jp/news/405496 ；商品页：https://p-bandai.jp/item/item-1000214255/ ；Bandai 玩具博客：https://toy.bandai.co.jp/ja/topics/01_18958/ ；官方商品图 atpress_2/3、blog_05/16 等；ja.wikipedia「ウルトラマンダイナ」ガッツイーグル条。",
    ),
    "tornado_three": dict(
        cn="三机齐射", form="ガッツイーグル α号 / β号 / γ号（分离形态；胜利神鹰号 variant）",
        refs=[("atpress_4.jpg", "官方商品图：α号（红白三角高速侦察机）"),
              ("atpress_6.jpg", "官方商品图：β号（蓝白宽翼机）"),
              ("atpress_8.jpg", "官方商品图：γ号（黄白长炮身哨戒机）"),
              ("blog_06.jpg", "Bandai 玩具博客：α号（旧/新对比）"),
              ("blog_07.jpg", "Bandai 玩具博客：β号（旧/新对比）"),
              ("blog_08.jpg", "Bandai 玩具博客：γ号（旧/新对比）")],
        tag="ok", tag_text="已替换为新图（官方三机本体）",
        verdict="旧图为 3 根同型炮管、不贴合官方，已按 lead 授权替换；新图＝官方 α/β/γ 三机分离＋同时射击",
        evidence=[
            "替换原因：旧图是 3 根横向排列、完全相同的金属炮管/炮身，各射一条蓝白光束；官方 GUTS Eagle α/β/γ 是三架外形/尺寸/涂装不同的战机，官方商品图与设定无『三连同型炮』，旧图疑似自由设计/生成物且无来源。旧图已备份为 card_art_samples/legacy-guts/legacy_tornado_three.png（sha256 cbc1cdc2e985ca4478427ce4a6b95d00ed3be2503d2f0ae8bf4be679fbc4b7f7；375×200/RGB/40；旧图未删）。",
            "新图本体：官方 atpress_4 α号（红白三角高速机）、atpress_6 β号（蓝白宽翼机）、atpress_8 γ号（黄白长机首哨戒机）三机抠图；三机分离阵位、三束不同高度/色调光束（α青白、β青蓝、γ金白）与协同光带/火花为程序合成（seed 302）；无同型炮管、无新增结构、不在同一机重复三遍。",
            "新图文件：assets/art/cards/tornado_three.png；sha256 5cb64fdf95ebfc00cd37e38a5cc97b848ac6e4316f1d2badf6988ff901e13326；375×200/RGB/精确 40 色。替换由 lead 2026-12-17 授权；旧/新 hash 与备份见 SOURCES.md。",
        ],
        action="已采用（lead 2026-12-17 授权）：新图已覆盖 assets/art/cards/tornado_three.png；旧图备份 card_art_samples/legacy-guts/legacy_tornado_three.png。compare_tornado_three.png 已指向新图。回滚方式：把 legacy_tornado_three.png 复制回 assets/art/cards/tornado_three.png。",
        sources="Bandai 官方新闻稿：https://www.atpress.ne.jp/news/405496 ；Bandai 玩具博客：https://toy.bandai.co.jp/ja/topics/01_18958/ ；官方商品图 atpress_4/6/8、blog_06/07/08；ja.wikipedia「ウルトラマンダイナ」ガッツイーグル各机条。",
    ),
}

for _k, _v in META.items():
    _v["id"] = _k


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


def ref_panel(refs):
    panel = Image.new("RGB", (600, 600), (8, 10, 15))
    d = ImageDraw.Draw(panel)
    n = len(refs)
    cols = 2 if n <= 4 else 3
    rows = (n + cols - 1) // cols
    cw, ch = 600 // cols, 600 // rows
    for i, (path, cap) in enumerate(refs):
        p = resolve(path)
        im = Image.open(p).convert("RGB")
        im.thumbnail((cw - 12, ch - 48), Image.LANCZOS)
        x = (i % cols) * cw + (cw - im.width) // 2
        y = (i // cols) * ch + 6
        panel.paste(im, (x, y))
        f = font(12)
        for li, line in enumerate(wrap(d, cap, cw - 10, f)[:2]):
            d.text(((i % cols) * cw + 4, y + ch - 42 + li * 16), line, font=f, fill=(188, 202, 226))
    return panel


def make_sheet(meta, img_path, img_caption, verdict, tag, tag_text, evidence, action, sources, out_name):
    W, H = 1680, 1400
    ink, sub = (238, 243, 252), (150, 165, 190)
    tagcol = {"ok": (120, 230, 160), "warn": (255, 200, 100), "bad": (255, 120, 110)}[tag]
    im = Image.new("RGB", (W, H), (13, 16, 24))
    d = ImageDraw.Draw(im)
    d.text((44, 20), "旧 GUTS 4 卡 · 官方参考 / 贴合性复核（含 lead 授权替换记录）", font=font(32, True), fill=ink)
    d.text((W - 520, 32), "2026-12-17 · art · 旧图备份见 legacy-guts/", font=font(20), fill=sub)
    d.line((44, 82, W - 44, 82), fill=(45, 58, 80), width=2)
    label = "已替换为新图 · 复核" if meta["id"] in ("tornado", "tornado_three") else "旧卡审计（未改动）"
    d.text((44, 94), f"{meta['cn']}  /  {meta['id']}  —  {label}", font=font(30, True), fill=(120, 205, 255))
    panel = ref_panel(meta["refs"])
    d.rounded_rectangle((40, 140, 648, 748), radius=10, outline=(45, 58, 80), width=2)
    im.paste(panel, (44, 144))
    y = draw_lines(d, (44, 758), f"官方参考：{meta['form']}", font(19, True), ink, 610, 26)
    for _, label in meta["refs"]:
        y = draw_lines(d, (44, y), label, font(13), sub, 610, 18)
        if y > 850:
            break
    final = Image.open(img_path).convert("RGB")
    big = final.resize((750, 400), Image.NEAREST)
    d.rounded_rectangle((690, 140, 1450, 550), radius=10, outline=(45, 58, 80), width=2, fill=(8, 10, 15))
    im.paste(big, (695, 145))
    d.text((692, 560), img_caption + " 2× 最近邻", font=font(19), fill=sub)
    d.rounded_rectangle((690, 598, 1065, 808), radius=8, outline=(45, 58, 80), width=2, fill=(8, 10, 15))
    im.paste(final, (695, 603))
    d.text((692, 818), "1:1（375×200）", font=font(19), fill=sub)
    ui = final.resize((109, 58), Image.LANCZOS)
    d.text((1118, 592), "UI 58px 高度预览", font=font(19, True), fill=ink)
    d.rounded_rectangle((1118, 624, 1450, 800), radius=8, outline=(45, 58, 80), width=2, fill=(20, 23, 32))
    im.paste(ui.resize((327, 174), Image.NEAREST), (1120, 626))
    im.paste(ui, (1218, 812))
    d.text((1118, 878), "放大 3×（上）与实际尺寸（下，109×58）", font=font(15), fill=sub)
    # verdict box
    bx0, by0, bx1, by1 = 40, 900, W - 40, H - 24
    d.rounded_rectangle((bx0, by0, bx1, by1), radius=10, fill=(18, 22, 32), outline=tagcol, width=2)
    d.rounded_rectangle((bx0 + 16, by0 + 14, bx0 + 300, by0 + 50), radius=6, fill=tagcol)
    d.text((bx0 + 26, by0 + 18), tag_text, font=font(19, True), fill=(16, 20, 26))
    d.text((bx0 + 320, by0 + 15), verdict, font=font(21, True), fill=ink)
    y = by0 + 64
    for para in evidence:
        y = draw_lines(d, (bx0 + 24, y), "• " + para, font(17), (224, 230, 242), bx1 - bx0 - 50, 24) + 4
    d.line((bx0 + 24, y + 2, bx1 - 24, y + 2), fill=(48, 60, 80), width=1)
    y += 10
    y = draw_lines(d, (bx0 + 24, y), "处置建议：" + action, font(17, True), tagcol, bx1 - bx0 - 50, 24) + 4
    y = draw_lines(d, (bx0 + 24, y), "参考： " + sources, font(13), sub, bx1 - bx0 - 50, 19)
    im.save(OUT / out_name, "PNG")
    print("sheet ->", out_name)


def main():
    for cid, m in META.items():
        cap = "新图（已替换旧卡）" if cid in ("tornado", "tornado_three") else "旧卡（未改动）"
        make_sheet(m, CARDS / f"{cid}.png", cap, m["verdict"], m["tag"], m["tag_text"],
                   m["evidence"], m["action"], m["sources"], f"compare_{cid}.png")
    # 总览
    cols, cw = 2, 750
    W = cols * cw + (cols + 1) * 24
    H = 90 + 2 * (400 + 54) + 30 + 230
    im = Image.new("RGB", (W, H), (13, 16, 24))
    d = ImageDraw.Draw(im)
    d.text((28, 22), "旧 GUTS 4 卡复核总览（当前正式卡图 2×；tornado / tornado_three 已授权替换）", font=font(30, True), fill=(238, 243, 252))
    order = ["delac_cannon", "full_salvo", "tornado", "tornado_three"]
    for i, cid in enumerate(order):
        x = 24 + (i % cols) * (cw + 24)
        y = 84 + (i // cols) * (400 + 54)
        img = Image.open(CARDS / f"{cid}.png").convert("RGB")
        im.paste(img.resize((750, 400), Image.NEAREST), (x, y))
        d.rectangle((x - 1, y - 1, x + 750, y + 400), outline=(45, 58, 80), width=2)
        m = META[cid]
        tagcol = {"ok": (120, 230, 160), "warn": (255, 200, 100), "bad": (255, 120, 110)}[m["tag"]]
        d.rectangle((x, y + 408, x + 750, y + 444), fill=(20, 24, 34))
        d.text((x + 8, y + 414), f"{m['cn']} / {cid} — {m['tag_text']}", font=font(21, True), fill=tagcol)
    y0 = 84 + 2 * (400 + 54) + 10
    d.text((24, y0), "旧图备份（card_art_samples/legacy-guts/legacy_*.png；已退出正式资产，仅供回滚/审计）", font=font(22, True), fill=(255, 200, 100))
    for i, cid in enumerate(["tornado", "tornado_three"]):
        img = Image.open(OUT / f"legacy_{cid}.png").convert("RGB")
        im.paste(img.resize((300, 160), Image.NEAREST), (24 + i * 330, y0 + 38))
        d.text((24 + i * 330, y0 + 202), f"legacy_{cid}.png", font=font(17), fill=(200, 210, 225))
    im.save(OUT / "batch_contact_sheet.png", "PNG")
    print("contact")


if __name__ == "__main__":
    main()
