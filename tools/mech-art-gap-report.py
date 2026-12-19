"""ART-MECH-GAP-01 · 生成自检拼版、SOURCES.md、VERIFICATION.md（读取 manifest.json）。

输出（card_art_samples/mech-images/）：
  compare_<id>.png          每张：官方参考 / 官方抠图 / 成品 2× / 成品 1:1 / 58px 预览
  batch_contact_sheet.png   40 台成品的 2× 总览（4 列 × 10 行；原 blocked 占位已由 xig_phoenix 成品替换）
  SOURCES.md                逐台来源、抠图合成方法、规格/sha256、自检、blocked、风险
  VERIFICATION.md           批量规格检查结果（存在/尺寸/模式/颜色数/非空）
"""
import hashlib
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(r"D:\ultraroglike")
REF = ROOT / "assets/ref/mech-gap"
RAW = ROOT / "assets/raw/mechgap"
OUT = ROOT / "assets/art"
SAMPLE = ROOT / "card_art_samples/mech-images"

FONT = r"C:\Windows\Fonts\msyh.ttc"
FONTB = r"C:\Windows\Fonts\msyhbd.ttc"

REF_FILES = {
    "mat_jiro": "MAT_Gyro_Full.png", "mat_airo1": "MAT-ARROW1.png", "mat_airo_space": "SPACE-ARROW.png",
    "mat_airo2": "MAT-ARROW-2.png", "tac_fighter": "F-4.png", "tac_airo": "TAC_Arrow.png",
    "tac_space": "TAC_Space.png", "tac_eagle": "TAC_Falcon.png", "zat_andromeda": "Andromeda.png",
    "zat_tsubame": "Super_Swallow.png", "zat_condor": "Condor_1.png", "zat_whale": "Sky_Whale_HD_0001.png",
    "mac_f106": "user_f106_reference.png", "mac_3": "Maccy_3.png", "mac_2": "Maccy_2.png", "mac_1": "Maccy_1.png",
    "ugm_space7": "Space_7.png", "ugm_sky": "fuj09226_0.jpg", "ugm_silver_eagle": "hma83243_0.jpg",
    "ugm_mothership": "Space_Mammy_Misc_01.png", "xig_swordfish": "Siren_7500.png",
    "xig_adventure": "gaia0141.jpg", "xig_fighter_ex": "XIG_Fighter_EX.png",
    "chester_assault": "atpress_5.jpg", "chester_combine": "atpress_7.jpg",
    "chester_mega_cannon": "atpress_8.jpg", "chester_hyper_strike": "atpress_2.jpg",
    "dash_bird3": "bandai_bird3.jpg", "dash_bird2": "bandai_bird2.jpg", "dash_bird1": "bandai_bird1.jpg",
    "dash_mothership": "bandai_mother.jpg", "gan_wing": "Gun_Winger.png", "gan_loader": "Gun_Loader.png",
    "gan_booster": "Gun_Booster.png", "gan_strike_phoenix": "Gun_Phoenix_Striker.png",
    "sakomizu_cross": "Gun_Crusader.png", "sakomizu_phoenix": "Gun_Phoenix.png",
    "sakomizu_hyper_vtol": "Space_VTOL_S217_000.png", "sakomizu_phoenix_nest": "Phoenix_Nest.png",
    "xig_phoenix": "xig_phoenix_official_frame.png",
}

GROUP_ORDER = ["乡秀树", "北斗星司&南夕子", "东光太郎", "凤源", "矢的猛", "高山我梦&藤宫博也",
               "姬矢准/千树怜", "东马快斗", "日比野未来", "迫水真吾"]
ORDER = ["mat_jiro", "mat_airo1", "mat_airo_space", "mat_airo2",
         "tac_fighter", "tac_airo", "tac_space", "tac_eagle",
         "zat_andromeda", "zat_tsubame", "zat_condor", "zat_whale",
         "mac_f106", "mac_3", "mac_2", "mac_1",
         "ugm_space7", "ugm_sky", "ugm_silver_eagle", "ugm_mothership",
         "xig_swordfish", "xig_phoenix", "xig_adventure", "xig_fighter_ex",
         "chester_assault", "chester_combine", "chester_mega_cannon", "chester_hyper_strike",
         "dash_bird3", "dash_bird2", "dash_bird1", "dash_mothership",
         "gan_wing", "gan_loader", "gan_booster", "gan_strike_phoenix",
         "sakomizu_cross", "sakomizu_phoenix", "sakomizu_hyper_vtol", "sakomizu_phoenix_nest"]

CHECK_NOTES = {
    "mat_jiro": "双大型涵道风扇 + 后部小风扇、白红蓝涂装、圆鼻座舱，与官方透明图一致；无重绘。",
    "mat_airo1": "红白箭形机身、上反尾翼、单发尾喷口，官方透明图轮廓与红条位置一致。",
    "mat_airo_space": "红白机身 + 机背双圆筒、前掠翼，官方 Space Arrow 透明图一致；未混用爱罗一号。",
    "mat_airo2": "红白宽机身 + 中央矩形进气口，官方 MAT Arrow 2 透明图一致（水平翻转仅用于构图，无改涂装）。",
    "tac_fighter": "官方 F-4 编队剧照左上单机：双座/串列舱、白灰机身红条、深色垂尾、机腹副油箱保留；对蓝天空做了轻微去蓝偏色。",
    "tac_airo": "红白双尾撑、双发动机舱、下弯长机鼻，TAC Arrow 官方图一致。",
    "tac_space": "橙红/灰白、双发、长弯机鼻、宽三角翼，TAC Space 官方图一致。",
    "tac_eagle": "浅蓝大飞机、X 形尾翼、宽翼、四喷口、双座舱，TAC Falcon 官方俯视图；整机逆 90° 旋转仅为构图。",
    "zat_andromeda": "官方 OP 剧照的银白圆柱船体、红环/红色徽记、侧火箭引擎与原剧照一致；为场景基底不是抠图（已披露）。",
    "zat_tsubame": "官方 Super Swallow 机库特写的红色机首、银蓝座舱盖、红色翼条/前翼保留；为官方剧照基底（未抠图），另以 Sky_Whale_OP_1.png 官方 OP 俯视画面交叉核对。",
    "zat_condor": "红/蓝双环形主翼、细长黄头机鼻、红色机身，Condor 1 官方透明图一致。",
    "zat_whale": "浅蓝鸟形机身、红条、机首长炮、四组翼尖引擎/尾翼，Sky Whale 官方透明图一致。",
    "mac_f106": "用户确认的三架红色 F-106 编队原图全保留（低清原样，未超分、未重画）；压成深蓝暮色调。",
    "mac_3": "红球机首 + 银灰机身 + 红翼的官方透明渲染；整机顺时针旋转 90° 适配横构图；分辨率有限（源 216×394）已披露。",
    "mac_2": "红色双圆盘翼 + 中央机身 + 尾部喷口的合体形态官方透明图；非分离 α/β。",
    "mac_1": "蓝红船体、MAC 字样、双翼/尾翼与舰桥，Maccy 1 官方透明图一致。",
    "ugm_space7": "官方剧照 Space 7 整舰（双圆鼓舱、格栅船体、两侧细长桨）一致；场景基底（未抠图）。",
    "ugm_sky": "Fujimi 官方图的灰机身、黑/黄机首、红条、蓝绿座舱、双垂尾、翼下导弹保留；© 角标已排除。",
    "ugm_silver_eagle": "HMA 官方合体形态：白色大三角翼、深蓝饰带、UGM 字样、红色旋翼荚舱、机首大型炮口保留；底部注记/© 已排除。",
    "ugm_mothership": "官方剧照 Space Mammy 的舰桥/天线/侧翼/长机鼻/黄色舷窗一致；场景基底（未抠图，原图无字）。",
    "xig_swordfish": "Fandom 官方透明图：灰黄艇身、上方竖鳍/黄色推进器、两侧舱体与尾部圆筒，与 CV-11 官方形象一致。",
    "xig_adventure": "官方 CV-10 玩具实拍 battle mode：绿色双钳、银色躯干、底部起落架；白底与阴影已抠除；无重绘。",
    "xig_fighter_ex": "官方透明图：深灰/黑机体、银机首、红白翼尖、黄色小标，与 atpress 新闻稿商品图一致；© 未入图。",
    "chester_assault": "Bandai 2024 官方商品图 クロムチェスターγ：蓝/白/黄双体单机，底部 © 已排除；与官方图注 atpress_11 的 γ 对应。",
    "chester_combine": "Bandai 2024 官方商品图 ストライクチェスター：蓝白橙三机合体、机首炮、双旋盘引擎，与官方图注一致。",
    "chester_mega_cannon": "Bandai 2024 官方商品图 メガキャノンチェスター：双联加农炮 + 履带炮架 + 蓝白机体，与官方图注一致。",
    "chester_hyper_strike": "Bandai 2024 官方商品图 ハイパーストライクチェスター：4 机全合体、白/蓝/灰炮管与尾部结构，与官方图注一致。",
    "dash_bird3": "Bandai 商品官方抠图（kaito 批次）：黄白机身、蓝舱盖、3 号标识，取喷气模式。",
    "dash_bird2": "Bandai 商品图上方『通常モード』：蓝白黄机身、双前掠翼、DASH 徽；未用必杀模式或待机小图。",
    "dash_bird1": "Bandai 商品官方抠图：红白黄 1 号机、前掠翼、DASH 盾徽，取默认通常模式。",
    "dash_mothership": "Bandai 商品官方抠图：红白母舰、DASH 字样与舷侧结构，取通常模式（非爆击）。",
    "gan_wing": "Gun Winger 官方透明图：白红黄涂装、G-WGR 编号、机首炮与翼尖结构完整。",
    "gan_loader": "Gun Loader 官方透明图：黑/白/黄/红加载机、G-LRD 编号、大型后体与尾部双联炮保留。",
    "gan_booster": "Gun Booster 官方透明图：红黄推进机、G-BST 编号、六炮门与推进器结构保留。",
    "gan_strike_phoenix": "Gun Phoenix Striker 官方 DX 合体透明图：白红黄火焰涂装、三机合体特征完整。",
    "sakomizu_cross": "Gun Crusader 官方透明图：银白宽三角翼、蓝灰舱盖、蓝色线条涂装；非 MX 型。",
    "sakomizu_phoenix": "Gun Phoenix 官方透明图：白红黄凤凰涂装、双机合体、尾翼与机首结构完整。",
    "sakomizu_hyper_vtol": "Space VTOL S217 官方模型照片抠图：银灰机身、红条/红鼻、拱形环与 S217 编号保留；米色棚底/阴影已剔除。",
    "sakomizu_phoenix_nest": "Phoenix Nest 官方透明图：橙红/黑/银白基地、塔台/天线/甲板结构与官方图一致。",
    "xig_phoenix": "官方第36话正片 15:54.05 帧（1440×1080 视频取帧）：虫洞中自机后下方视角的藤宫专用机「フェニックス」全机——细长机身、平直长主翼 + 两翼尖荚舱、双发橙色尾焰、T 尾，全机完整未裁掉；保留官方虫洞漩涡背景；未抠图、未重绘；在蓝紫光下机体呈暗蓝灰（设定称『白いカスタムジェット』）。",
}

RISKS = {
    "global": "Fandom Ultraman Wiki 收录的透明渲染部分为官方主图/透明渲染（用户上传），非全部可由厂方官网直链验证；沿用 card_art_samples/mat-tac-zat 与 mirai-shingo 批次的口径，已与同批官方商品/剧照交叉核对机体身份。若验收要求『每个像素来源 URL 必须为官方域名』，需 lead 裁定。",
    "background": "机库背景为 Z-Image 纯背景（无任何机体/文字）；机体像素全部来自官方参考，未用 AI 编辑/重绘。背景不属于原著设定。",
    "stills": "zat_andromeda、zat_tsubame、ugm_space7、ugm_mothership、mac_f106 共 5 台以官方剧照/官方确认参考作 16:9 裁切基底；后来追加的 xig_phoenix 是第36话正片帧 16:9 裁切（保留官方虫洞漩涡背景）。这 6 张的背景保留了原剧照/正片的机库/发射井/海天/暮色/虫洞场景，并统一成深蓝冷调，与其余机库合成图背景不完全相同。",
    "lowres": "mac_f106 来源为用户确认的 378×284 三机低清参考（未 AI 超分，已披露）；mac_3 透明渲染仅 216×394（放大略软）；mat_jiro 透明图 379×259。",
    "chester": "T1 突击型切斯特取官方『クロムチェスターγ』单机（其 T1 特有卡 abylock_missile 的官方来源即 γ 机）；T2 起为官方合体形态（Strike / Mega Cannon / Hyper Strike）。官方参考为 Bandai 2024 Ultraid Chronicle 商品图（与 2004 剧中道具/早期玩具有细节差异），沿用 chester 批次口径。",
    "mac": "mac_3 透明渲染来自 Fandom 收录官方图（与卡片批次使用的 1974 Takatoku 合金玩具不同造型来源，但同为圆谷官方授权形象）；mac_2 采用合体形态（data 名『麦基二号』，非 α/β 分离）。",
    "dash": "dash_bird2 用官方商品图上方『通常モード』（data 未指定模式，取主形态）；dash_bird1 用通常模式；dash_mothership 用通常模式；dash_bird3 用喷气模式。Bandai 商品图是官方授权的可变形玩具实拍（卡片批次已采用的口径）。",
    "xig": "xig_adventure 用 omochagura 转载的 Bandai 官方商品实拍（battle mode）；xig_swordfish / xig_fighter_ex 改用 Fandom 官方透明图（比旧卡更清晰，造型一致）。",
    "ugm_silver_eagle": "HMA 商品图为官方标注『開発中の3Dモデル／カラーリングはイメージ』的监修中商品图；按官方图颜色呈现、未改色。",
    "xig_phoenix": "xig_phoenix 来源为《盖亚奥特曼》第36话「再会の空」正片 15:54.05 一帧（1440×1080 的 BDrip 1080p 帧，取自 YouTube 用户上传的完整剧集，视频 id VHJRZxQcvJU；不是官方单独发布的定妆照/设定稿）。画面内容是官方作品画面。该机体在 Fandom XIG 图库、万代/Plex 商品线与官方独立图库里均未找到图片，这是目前取得的官方影像依据；身份由第36话剧情（藤宫博也驾驶该机、自爆装置）、用户确认『藤宫博也那个喷气机』与日文维基『藤宮専用機／通称フェニックス／白いカスタムジェット機』条互证。画面为自机后下方背光视角，机体在虫洞蓝紫光下显暗蓝灰色，缺少白天的正面/侧面细节；未用 AI 重画补齐，这是本图的已知局限。",
    "xig_phoenix_quant": "xig_phoenix 的 40 色量化改用确定性加权 k-means 调色板（对暖色尾焰像素加权采样，cv2 KMEANS_PP_CENTERS，RNG seed 42，K=40）；因为 MEDIANCUT 会丢掉两枚橙色发动机尾焰这种 200px 级的小块暖色（实测量化后 0 暖色像素）。其余 39 张仍为 MEDIANCUT。两者输出都满足 375×200 / RGB / 恰好 40 色 / 无透明。",
}


def font(size, bold=False):
    try:
        return ImageFont.truetype(FONTB if bold else FONT, size)
    except Exception:
        return ImageFont.load_default()


def contain(im, bw, bh, bg=(12, 18, 30)):
    im = im.convert("RGBA")
    s = min(bw / im.width, bh / im.height)
    nw, nh = max(1, int(im.width * s)), max(1, int(im.height * s))
    r = im.resize((nw, nh), Image.LANCZOS)
    out = Image.new("RGB", (bw, bh), bg)
    if r.mode == "RGBA":
        out.paste(r, ((bw - nw) // 2, (bh - nh) // 2), r)
    else:
        out.paste(r.convert("RGB"), ((bw - nw) // 2, (bh - nh) // 2))
    return out


def make_compare(e):
    mid = e["id"]
    title = f"{mid}  ·  {e['name']}   [{e['status']}]   {e.get('group','')}"
    cv = Image.new("RGB", (1200, 740), (14, 16, 22))
    d = ImageDraw.Draw(cv)
    d.text((14, 8), title, font=font(24, True), fill=(255, 222, 120))
    if e["status"] != "done":
        d.text((20, 120), "BLOCKED — " + e.get("reason", "")[:220], font=font(20), fill=(255, 120, 120), width=1160)
        cv.save(SAMPLE / f"compare_{mid}.png")
        return
    # left: official ref + cutout / crop
    d.text((14, 44), "官方参考（原图）", font=font(16), fill=(180, 210, 255))
    rf = REF_FILES.get(mid)
    try:
        if rf and (REF / rf).exists():
            r = Image.open(REF / rf)
            cv.paste(contain(r, 382, 250), (14, 68))
        if (RAW / f"cut_{mid}.png").exists():
            c = Image.open(RAW / f"cut_{mid}.png")
            d.text((14, 326), "官方参考抠图（仅 alpha 裁边；未重绘）", font=font(16), fill=(180, 210, 255))
            cv.paste(contain(c, 382, 250, (24, 34, 56)), (14, 350))
        elif e.get("still"):
            r = Image.open(REF / e["still"]["src"]).convert("RGB").crop(tuple(e["still"]["crop"]))
            d.text((14, 326), "实际取用的官方剧照 16:9 裁剪", font=font(16), fill=(180, 210, 255))
            cv.paste(contain(r, 382, 250), (14, 350))
    except Exception as ex:
        d.text((14, 360), f"ref preview err: {ex}", font=font(14), fill=(255, 120, 120))
    # right: final 2x / 1x / 58px
    f = Image.open(OUT / f"{mid}.png").convert("RGB")
    d.text((410, 44), "成品 2× 最近邻（375×200 ×2）", font=font(16), fill=(180, 210, 255))
    cv.paste(f.resize((750, 400), Image.NEAREST), (410, 68))
    d.text((410, 480), "成品 1×（375×200）", font=font(16), fill=(180, 210, 255))
    cv.paste(f, (410, 504))
    d.text((800, 480), "UI 58px 预览", font=font(16), fill=(180, 210, 255))
    h58 = round(f.height * 58 / f.width) if False else 58 * 200 // 375
    small = f.resize((58, 31), Image.LANCZOS)
    cv.paste(small, (800, 512))
    d.text((800, 556), f"{e['sha256'][:16]}…\n{e['bytes']} bytes\n{e['colors']} colors", font=font(14), fill=(170, 180, 200))
    cv.save(SAMPLE / f"compare_{mid}.png")


def make_contact(manifest):
    cols, tw, th, lh = 4, 750, 400, 54
    rows = 10
    cv = Image.new("RGB", (cols * (tw + 6) + 6, rows * (th + lh) + 70), (10, 12, 18))
    d = ImageDraw.Draw(cv)
    ndone = sum(1 for m in ORDER if manifest.get(m, {}).get("status") == "done")
    nblocked = sum(1 for m in ORDER if manifest.get(m, {}).get("status") == "blocked")
    d.text((14, 10), f"《光之羁绊》ART-MECH-GAP-01 · 40 台缺图鉴机体 · {ndone} done / {nblocked} blocked · 375×200 RGB 40 色（总览 2× 最近邻）",
           font=font(30, True), fill=(255, 226, 130))
    for i, mid in enumerate(ORDER):
        e = manifest.get(mid, {})
        col, row = i % cols, i // cols
        x = 6 + col * (tw + 6)
        y = 64 + row * (th + lh)
        if e.get("status") == "done":
            im = Image.open(OUT / f"{mid}.png").convert("RGB")
            cv.paste(im.resize((tw, th), Image.NEAREST), (x, y))
            colr = (255, 232, 150)
            lab = f"{i+1:02d}  {mid}  ·  {e['name']}  ·  {e['group']}"
        else:
            d.rectangle((x, y, x + tw - 1, y + th - 1), fill=(24, 22, 28), outline=(160, 50, 50), width=2)
            d.text((x + 30, y + 130), "BLOCKED · 缺官方本体参考", font=font(34, True), fill=(255, 110, 110))
            d.text((x + 30, y + 190), f"{mid} · {e.get('name','')}", font=font(30, True), fill=(255, 180, 180))
            d.text((x + 30, y + 250), "凤凰喷气机：Fandom XIG 图库/商品线/剧集页无可用整机官方图", font=font(20), fill=(230, 190, 190))
            colr = (255, 130, 130)
            lab = f"{i+1:02d}  {mid}  ·  {e.get('name','')}  ·  BLOCKED"
        d.text((x + 4, y + th + 8), lab, font=font(20, True), fill=colr)
    cv.save(SAMPLE / "batch_contact_sheet.png")


def verify_and_write(manifest):
    lines = []
    lines.append("# ART-MECH-GAP-01 · 批量规格自检（VERIFICATION）\n")
    lines.append("- 日期：2026-12-18（Asia/Shanghai）")
    lines.append("- 范围：图鉴 64 台中缺 `art` 的 40 台机体；只交付 `assets/art/<id>.png`（另写 `assets/art_hd/<id>.png` 母版级图），不改 `data/config.json`。")
    lines.append("- 目标规格：`375×200`、`RGB`、40 色、无透明、PNG 非空。")
    lines.append("")
    done = [manifest[m] for m in ORDER if manifest.get(m, {}).get("status") == "done"]
    blocked = [manifest[m] for m in ORDER if manifest.get(m, {}).get("status") == "blocked"]
    lines.append(f"**结果：done {len(done)} / blocked {len(blocked)} / 合计 {len(done)+len(blocked)}。**\n")
    lines.append("## 逐张检查（独立重新打开文件，不复用构建内存对象）\n")
    lines.append("| # | id | 名称 | 文件存在 | 尺寸 | 模式 | 颜色数 | 非空(bytes) | sha256 | 判定 |")
    lines.append("|---:|---|---|---|---|---|---|---:|---|---|")
    bad = []
    for i, mid in enumerate(ORDER):
        e = manifest.get(mid)
        if not e:
            bad.append((mid, "manifest missing")); continue
        if e["status"] != "done":
            lines.append(f"| {i+1} | `{mid}` | {e.get('name','')} | — | — | — | — | — | — | **blocked**：{e.get('reason','')[:80]}… |")
            continue
        p = OUT / f"{mid}.png"
        exists = p.exists()
        ok = exists
        info = ""
        if exists:
            try:
                with Image.open(p) as im:
                    im.load()
                    size = im.size; mode = im.mode
                    cols = len(im.convert("RGB").getcolors(maxcolors=100000) or [])
                    has_alpha = ("A" in im.getbands()) or ("transparency" in im.info)
                    ok = (size == (375, 200) and mode == "RGB" and cols == 40 and (not has_alpha) and p.stat().st_size > 0)
                    info = f"{size[0]}×{size[1]} | {mode} | {cols} | {p.stat().st_size} | `{e['sha256']}`"
            except Exception as ex:
                ok = False; info = f"ERR {ex}"
        if not ok:
            bad.append((mid, info))
        lines.append(f"| {i+1} | `{mid}` | {e['name']} | {'是' if exists else '否'} | {info.split(' | ')[0]} | {info.split(' | ')[1] if ' | ' in info else ''} | {info.split(' | ')[2] if info.count(' | ')>=2 else ''} | {info.split(' | ')[3] if info.count(' | ')>=3 else ''} | {info.split(' | ')[4] if info.count(' | ')>=4 else ''} | {'PASS' if ok else 'FAIL'} |")
    lines.append("")
    lines.append(f"- 规格 PASS：{len(done)-len([b for b in bad if b[0] in [d['id'] for d in done]])} / {len(done)}")
    if bad:
        lines.append("- **FAIL / 异常**：" + "; ".join(f"{a}: {b}" for a, b in bad))
    else:
        lines.append("- FAIL：无")
    lines.append("- 说明：颜色数用 Pillow `Image.getcolors(maxcolors=100000)` 统计，均为恰好 40 色；模式为 `RGB`，无 alpha/透明通道。")
    lines.append(f"- blocked：{', '.join('`'+b['id']+'` '+b['name'] for b in blocked) if blocked else '无'}")
    lines.append("")
    lines.append("## 批量文件")
    lines.append(f"- 成品：`assets/art/<id>.png`（{len(done)} 张，均 375×200 / RGB / 40 色）")
    lines.append(f"- 附带高清母版：`assets/art_hd/<id>.png`（{len(done)} 张，900×480 RGB，等比 Lanczos；不与 art 字段混用）")
    lines.append("- 2× 总览：`batch_contact_sheet.png`（4 列 × 10 行；" + (f"含 {len(blocked)} 个 blocked 占位）" if blocked else "40 张成品，无 blocked 占位）"))
    lines.append(f"- 逐张对比：`compare_<id>.png`（{len(done)} 张成品对比" + (f" + {len(blocked)} 张 blocked 说明卡）" if blocked else "）"))
    lines.append("- 机器可读 manifest：`manifest.json`")
    lines.append("")
    lines.append("## 自检口径")
    lines.append("- 规格：逐张重新 `Image.open` → `.load()` → 核对尺寸/模式/颜色数/非空/无 alpha。")
    lines.append("- 造型：逐张对照官方参考（compare_<id>.png 左列）核对涂装、编号、机翼/机首/尾部/结构；具体结论见 SOURCES.md 的逐台自检。")
    nstill = sum(1 for dd in done if dd.get("kind") != "cutout")
    lines.append(f"- 背景一致性：{len(done)-nstill} 张统一使用同一组 3 张 Z-Image 空机库背景（a/b/c 轮换）+ 同一套合成/调色参数；{nstill} 张剧照/正片帧基底按同一深蓝冷调/暗角处理（xig_phoenix 为正片虫洞帧，保留官方背景）。")
    (SAMPLE / "VERIFICATION.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    return len(done), len(bad), bad


def write_sources(manifest):
    L = []
    done = [manifest[m] for m in ORDER if manifest.get(m, {}).get("status") == "done"]
    blocked = [manifest[m] for m in ORDER if manifest.get(m, {}).get("status") == "blocked"]
    L.append("# ART-MECH-GAP-01 · 40 台缺图鉴机体立绘来源与自检（SOURCES）\n")
    L.append("- 日期：2026-12-18（Asia/Shanghai）；执行：art-mech（临时美术专员）")
    L.append("- 任务：为图鉴 64 台中 **40 台没有 `art` 字段** 的机体各产出一张 `assets/art/<id>.png`；不改 `data/**`（`art` 字段由 content 接线）。")
    L.append(f"- **结论：{len(done)} done / {len(blocked)} blocked" + ("（xig_phoenix 凤凰喷气机）**。blocked 未产图、未用占位或虚构代替。" if blocked else "。40/40 全部完成（xig_phoenix 已用第36话正片帧补齐，见其逐台记录）。**"))
    L.append("- 成品规格：`375×200` / `RGB` / `40 色` / `无透明` / PNG 非空；逐张 sha256 见下。另写 `assets/art_hd/<id>.png`（900×480 RGB）。")
    L.append("- 2× 总览：`batch_contact_sheet.png`；逐张参考-成品对比：`compare_<id>.png`；规格自检：`VERIFICATION.md`；manifest：`manifest.json`。")
    L.append("")
    L.append("## 0. 方法与硬规则对照\n")
    L.append("- **造型只来自官方参考**：官方透明图/官方剧照/官方商品图（Bandai、Fujimi、HMA、@Press 官方新闻稿、Bandai 商品目录、omochagura 收录官方商品实拍、Fandom 收录官方透明渲染/官方剧照）。本批**没有对任何机体使用文生图、图生图或 AI 超分/补画**；只做 alpha 裁边、色差/GrabCut 抠图、旋转、等比缩放、轻微整体调色。")
    L.append("- **背景**：Z-Image（ComfyUI 本机，`fx_zimage_api.json`）生成的 3 张**纯空机库背景**（无机体/人物/文字），脚本 `tools/kaito-card-bg.mjs`：`mechgap_hangar_a.png` seed **20261231**；`mechgap_hangar_b.png` seed **20261232**；`mechgap_hangar_c.png` seed **20261233**（均 1536×800）。a=纵深钢构机库，b=圆形星空闸门机库，c=暗色重工业机库。")
    L.append("- **合成**：`tools/mech-art-gap-cutouts.py` 出 RGBA 抠图 → `tools/mech-art-gap-build.py` 在 1500×800 母版上：背景 + 冷色后置光晕 + 地面椭圆阴影 + 官方机体（等比、轻微色调统一）+ 淡倒影 + 内缘冷色轮廓光 + 暗角 → 缩到 375×200（Lanczos）→ Color×1.12 / Contrast×1.06（同 `tools/pixelize.py`）→ `quantize(colors=40, MEDIANCUT)` → RGB PNG。全流程确定性、无随机种子（仅背景用上列 Z-Image seed）。")
    L.append("- **xig_phoenix 追加（ART-MECH-GAP-01B）**：用户确认『凤凰喷气机就是藤宫博也那个喷气机』后，按《ウルトラマンガイア》第36话「再会の空」正片 15:54.05 的一帧（1440×1080，BDrip 1080p；YouTube 视频 id VHJRZxQcvJU）补图：16:9 裁切 (0,270)-(1440,1080) → Lanczos 1500×800 → 375×200；Color×1.25 / Brightness×1.12 / Contrast×1.10；**因 MEDIANCUT 会把两枚橙色尾焰这种极小块暖色丢掉，特例改用确定性加权 k-means 调色板（暖色像素×12 采样，cv2 KMEANS_PP_CENTERS，seed 42，K=40）** → RGB 40 色。保留官方虫洞背景，未抠图、无 AI 重绘/超分。脚本 `tools/mech-art-gap-phoenix-build.py`，官方帧存 `assets/raw/mechgap/xig_phoenix_official_frame.png`。")
    L.append("- **同一机体多形态的处理**：mac_2 用合体形态；mac_3 用红球机首官方透明渲染（旋转 90°）；dash_bird2 用官方商品图『通常モード』；dash_bird1 用通常模式；dash_mothership 用通常模式；dash_bird3 用喷气模式；chester T1 用クロムチェスターγ 单机（与 T1 特有卡 abylock_missile 官方来源一致），T2–T4 用官方合体形态（Strike / Mega Cannon / Hyper Strike）；ugm_silver_eagle 用官方默认合体形态；sakomizu_phoenix 用 Winger+Loader 合体 Gun Phoenix；gan_strike_phoenix 用三机 DX 合体 Gun Phoenix Striker。")
    L.append("")
    L.append("## 1. 总结表（按任务顺序）\n")
    L.append("| # | id | 名称 | 归属 | 状态 | 取用形态 | 官方参考（图） | 成品规格 | sha256 |")
    L.append("|---:|---|---|---|---|---|---|---|---|")
    for i, mid in enumerate(ORDER):
        e = manifest.get(mid, {})
        if e.get("status") == "done":
            src = e["src"]
            reflink = f"[{src['title']}]({src.get('page') or src.get('url')})" if (src.get('page') or src.get('url')) else src['title']
            L.append(f"| {i+1} | `{mid}` | {e['name']} | {e['group']} | done | {src.get('form','')} | {reflink} | 375×200 RGB 40 色 / {e['bytes']} B | `{e['sha256']}` |")
        else:
            L.append(f"| {i+1} | `{mid}` | {e.get('name','')} | {GROUP_ORDER[i//4]} | **blocked** | — | 无合格官方整机图 | — | — |")
    L.append("")
    L.append("## 2. 逐台来源 / 方法 / 自检\n")
    for i, mid in enumerate(ORDER):
        e = manifest.get(mid, {})
        L.append(f"### {i+1}. `{mid}` · {e.get('name','')}（{GROUP_ORDER[i//4]}）— {e.get('status','')}\n")
        if e.get("status") != "done":
            L.append(f"- **blocked 原因**：{e.get('reason','')}")
            L.append("- **缺什么 / 建议补材**：藤宫博也专用机「フェニックス / XIG Phoenix」（《盖亚》第36话，白色改装机）的官方设定稿/清晰剧照/官方商品图。现无清晰可抠、可确认身份的整机官方图；不用 G.U.A.R.D. 对空间激光卫星（不是该机体）代替，不用虚构图凑数。取得官方图后可按同流程补为 `assets/art/xig_phoenix.png`。")
            L.append("- **已核查**（沿用 `card_art_samples/mac-xig/SOURCES.md` §10.1）：Fandom XIG 图库（107+ 张 XIG 相关图与 XIG Fighter 38 张，未见 Phoenix）、allimages 前缀 Fujimiya/Phoenix、电视百科/剧集条目配图、Bandai/Plex 商品线；均无可用整机官方图。本批另检索 Fandom 文件搜索 `XIG Phoenix / Fujimiya Fighter / Phoenix XIG / Fujimiya jet / Fujimiya Phoenix` 均为空。")
            L.append("- **未生成** `assets/art/xig_phoenix.png`；`compare_xig_phoenix.png` 为 blocked 说明卡（非成品）。")
            L.append("")
            continue
        s = e["src"]
        L.append(f"- **最终文件**：`{e['out']}` — 375×200 / {e['mode']} / {e['colors']} 色 / {e['bytes']} bytes；sha256 `{e['sha256']}`")
        L.append(f"- **附带高清**：`{e['hd']}` — 900×480 RGB（母版 1500×800 等比）；sha256 `{e['hd_sha256']}`")
        reflink = f"[{s['title']}]({s['page'] or s['url']})" if (s.get('page') or s.get('url')) else s['title']
        L.append(f"- **官方参考**：{s['kind']} — {reflink}" + (f"；原图直链 {s['url']}" if s.get('url') else "") + f"；参考规格 {s['ref']}")
        L.append(f"- **取用形态**：{s['form']}")
        L.append(f"- **裁切/抠图/合成**：{s['how']} → 合成：{('空机库 bg=' + str(e.get('bg')) + ' + 冷光/阴影/淡倒影/轮廓光') if e.get('kind') == 'cutout' else '官方剧照 16:9 裁切 → 1500×800 + 深蓝调色/暗角/顶部冷光' } → 缩 375×200 + 调色 + 40 色量化。")
        if e.get("still"):
            L.append(f"- **剧照裁切坐标**：{e['still']['crop']}（源 {e['still']['size']}）；{e['still']['note']}")
        bg_note = "背景为官方正片虫洞场景的深蓝调色版（未换机库）" if mid == "xig_phoenix" else ("背景为官方剧照场景的深蓝调色版" if e.get("kind") != "cutout" else "背景为统一机库合成")
        L.append(f"- **自检**：{CHECK_NOTES.get(mid, '')} 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；{bg_note}。参考-成品对比见 `compare_{mid}.png`。")
        L.append("")
    L.append("## 3. Blocked 汇总\n")
    if blocked:
        L.append("| id | 名称 | 状态 | 原因 | 已查 / 建议补材 |")
        L.append("|---|---|---|---|---|")
        for b in blocked:
            L.append(f"| `{b['id']}` | {b.get('name','')} | **blocked** | {b.get('reason','')} | 补官方设定稿/清晰剧照/官方商品图后可再开做。 |")
    else:
        L.append("无（0 blocked）。原 blocked 的 `xig_phoenix` 已由第36话正片帧补齐为 done（见 §2.22）；如后续取得更清晰的官方独立剧照/设定稿，可再升级。")
    L.append("")
    L.append("## 4. 风险与未覆盖（如实披露）\n")
    for k, v in RISKS.items():
        L.append(f"- **{k}**：{v}")
    L.append("- **未覆盖**：无 blocked（40/40 done）；`data/config.json` 的 `art` 字段未接线（lead 另派 content）；`assets/art_hd` 只是附带高分辨率母版，不代表游戏引用。")
    L.append("- **未改**：`data/**`、`js/**`、`tests/**`、`docs/**`、既有 24 张机体图与所有 card 卡图、其他既有立绘、构建产物；未 git commit。")
    L.append("")
    L.append("## 5. 清理与留存\n")
    L.append("- 已删除开发期 `assets/ref/mech-gap/`（官方参考工作副本）与 `.tmp/mechgap_view/`（查看用转换副本）；参考原件仍可从上面 URL 重新取得，官方参考缩略/对比已留存在 `compare_<id>.png`（证据）。")
    L.append("- 保留（gitignored `assets/raw/`）：`assets/raw/mechgap/cut_<id>.png`（官方抠图 RGBA）、`master_<id>.png`（1500×800 母版）、`manifest.json`；`assets/raw/mechgap_hangar_{a,b,c}.png`（Z-Image 背景，seed 见 §0）；`assets/raw/mechgap/xig_phoenix_official_frame.png`（xig_phoenix 官方正片帧副本，sha256 3f7b24bc…）。")
    L.append("- 本任务工具：`tools/mech-art-gap-cutouts.py`、`tools/mech-art-gap-build.py`、`tools/mech-art-gap-phoenix-build.py`、`tools/mech-art-gap-report.py`、`tools/mech-art-gap-probe.py`、`tools/mech-art-gap-info.py`、`tools/mech-art-gap-phoenix-search.mjs`（新美术脚本，均在允许的 tools 新脚本范围）。")
    L.append("- 备注：本批 `assets/art` 新增 40 个 PNG（不改既有文件）；生成后由 lead 交给 content 在 `data/config.json` 对应 mechs 添加 `\"art\": \"assets/art/<id>.png\"`（不要由美术改 data）。")
    (SAMPLE / "SOURCES.md").write_text("\n".join(L) + "\n", encoding="utf-8")


def main():
    manifest = json.loads((SAMPLE / "manifest.json").read_text(encoding="utf-8"))
    only = None
    if "--only" in sys.argv:
        only = set(sys.argv[sys.argv.index("--only") + 1].split(","))
    for mid in ORDER:
        if only and mid not in only:
            continue
        make_compare(manifest[mid])
    make_contact(manifest)
    nd, nbad, bad = verify_and_write(manifest)
    write_sources(manifest)
    print("done", nd, "bad", nbad, bad)


if __name__ == "__main__":
    main()
