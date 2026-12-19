"""ART-MECH-GAP-01 · 40 台缺图鉴机体 → 39 张 375×200 RGB 40 色图鉴立绘 + manifest。

流程（全部确定性，无生成随机数）：
  1. 官方参考 → tools/mech-art-gap-cutouts.py 的 RGBA 抠图（assets/raw/mechgap/cut_<id>.png）
     （或对 5 台只有官方剧照/截图的机体直接以官方剧照 16:9 裁切作画面基底）
  2. 纯机库背景：Z-Image 生成的空机库（3 张，seed 20261231/20261232/20261233，无任何机体）
  3. 1500×800 构图画布：背景 + 机库地面阴影 + 后置冷色光晕 + 官方机体（等比缩放、轻量色调统一）
     + 边缘轮廓光 + 淡倒影 + 暗角。只做合成/调色，不重绘、不生成机体。
  4. 缩到 375×200，Color/Contrast 对齐 tools/pixelize.py，MEDIANCUT 量化 40 色 → assets/art/<id>.png（RGB）
     另存 assets/art_hd/<id>.png（900×480，等比）。

只写：assets/art/<新 id>.png、assets/art_hd/<新 id>.png、assets/raw/mechgap/*、
      card_art_samples/mech-images/{manifest.json, compare_*.png, batch_contact_sheet.png, ...}
不改 data/js/tests/docs；不提交 git。
"""
import hashlib
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont
from scipy import ndimage

ROOT = Path(r"D:\ultraroglike")
REF = ROOT / "assets/ref/mech-gap"
RAW = ROOT / "assets/raw/mechgap"
OUT = ROOT / "assets/art"
HD = ROOT / "assets/art_hd"
SAMPLE = ROOT / "card_art_samples/mech-images"

W, H = 1500, 800
FINAL_W, FINAL_H, COLORS = 375, 200, 40
BG_SEEDS = {"a": 20261231, "b": 20261232, "c": 20261233}

# ------------------------------------------------------------------ roster
GROUPS = [
    ("乡秀树", ["mat_jiro", "mat_airo1", "mat_airo_space", "mat_airo2"]),
    ("北斗星司&南夕子", ["tac_fighter", "tac_airo", "tac_space", "tac_eagle"]),
    ("东光太郎", ["zat_andromeda", "zat_tsubame", "zat_condor", "zat_whale"]),
    ("凤源", ["mac_f106", "mac_3", "mac_2", "mac_1"]),
    ("矢的猛", ["ugm_space7", "ugm_sky", "ugm_silver_eagle", "ugm_mothership"]),
    ("高山我梦&藤宫博也", ["xig_swordfish", "xig_phoenix", "xig_adventure", "xig_fighter_ex"]),
    ("姬矢准/千树怜", ["chester_assault", "chester_combine", "chester_mega_cannon", "chester_hyper_strike"]),
    ("东马快斗", ["dash_bird3", "dash_bird2", "dash_bird1", "dash_mothership"]),
    ("日比野未来", ["gan_wing", "gan_loader", "gan_booster", "gan_strike_phoenix"]),
    ("迫水真吾", ["sakomizu_cross", "sakomizu_phoenix", "sakomizu_hyper_vtol", "sakomizu_phoenix_nest"]),
]
NAMES = {
    "mat_jiro": "杰罗号", "mat_airo1": "爱罗一号", "mat_airo_space": "宇宙爱罗号", "mat_airo2": "爱罗二号",
    "tac_fighter": "防卫军战机", "tac_airo": "TAC爱罗号", "tac_space": "宇宙号", "tac_eagle": "鹰号",
    "zat_andromeda": "安德罗米达", "zat_tsubame": "燕子号", "zat_condor": "神鹰号", "zat_whale": "天鲸号",
    "mac_f106": "F-106战斗机", "mac_3": "麦基三号", "mac_2": "麦基二号", "mac_1": "麦基一号",
    "ugm_space7": "太空七号", "ugm_sky": "空中战车", "ugm_silver_eagle": "银色雄鹰", "ugm_mothership": "宇宙妈咪号",
    "xig_swordfish": "箭鱼7500", "xig_phoenix": "凤凰喷气机", "xig_adventure": "冒险号", "xig_fighter_ex": "希格战斗机EX",
    "chester_assault": "突击型切斯特", "chester_combine": "突击型切斯特·合体", "chester_mega_cannon": "百万加农炮切斯特",
    "chester_hyper_strike": "超高音速强击型切斯特", "dash_bird3": "DASH飞鸟3号", "dash_bird2": "DASH飞鸟2号",
    "dash_bird1": "DASH飞鸟1号", "dash_mothership": "DASH母舰", "gan_wing": "雁-飞翼号", "gan_loader": "雁-装载号",
    "gan_booster": "雁-推进号", "gan_strike_phoenix": "雁-强袭凤凰号", "sakomizu_cross": "十字号", "sakomizu_phoenix": "凤凰号",
    "sakomizu_hyper_vtol": "超光速喷气威托", "sakomizu_phoenix_nest": "凤凰巢",
}
BLOCKED = {"xig_phoenix": "无合格官方本体图：沿用 card_art_samples/mac-xig/SOURCES.md §10.1 核查结论（Fandom XIG 图库 / 商品线 / 剧集页均无藤宫专用机 Phoenix 的官方清晰图；仅官方剧照里不存在可用整机）。待补官方设定稿/剧照或商品图后才能做。"}

# ------------------------------------------------------------------ composition config (cutouts)
# bg: a=标准纵深机库 b=圆形星空闸门机库 c=暗色重工业机库
# maxw/maxh: 1500×800 母版上机体框上限；cy: 机体中心 y；dx: 水平偏移；flip: 是否水平翻转机体（不改造型）
# gain/con/bri: 轻微整体调色（不是改涂装）；refl: 地面倒影强度
CONFIG = {
    "mat_jiro":        dict(bg="a", maxw=1040, maxh=560, cy=382, flip=False, refl=0.12),
    "mat_airo1":       dict(bg="a", maxw=1120, maxh=590, cy=384, flip=False, refl=0.14),
    "mat_airo_space":  dict(bg="b", maxw=980, maxh=600, cy=380, flip=False, refl=0.12),
    "mat_airo2":       dict(bg="c", maxw=1080, maxh=592, cy=382, flip=True, refl=0.12),
    "tac_fighter":     dict(bg="a", maxw=1140, maxh=590, cy=388, flip=True, refl=0.08, gain=(1.06, 1.0, 0.94), con=1.09),
    "tac_airo":        dict(bg="a", maxw=1130, maxh=585, cy=384, flip=False, refl=0.12),
    "tac_space":       dict(bg="c", maxw=1150, maxh=588, cy=384, flip=False, refl=0.12),
    "tac_eagle":       dict(bg="b", maxw=1180, maxh=588, cy=384, flip=False, refl=0.10),
    "zat_condor":      dict(bg="a", maxw=1120, maxh=606, cy=380, flip=False, refl=0.10),
    "zat_whale":       dict(bg="b", maxw=1120, maxh=600, cy=380, flip=False, refl=0.10),
    "mac_3":           dict(bg="a", maxw=1130, maxh=586, cy=384, flip=False, refl=0.10),
    "mac_2":           dict(bg="b", maxw=1080, maxh=592, cy=382, flip=False, refl=0.10),
    "mac_1":           dict(bg="c", maxw=1120, maxh=592, cy=382, flip=False, refl=0.10),
    "ugm_sky":         dict(bg="a", maxw=1190, maxh=590, cy=384, flip=False, refl=0.12),
    "ugm_silver_eagle": dict(bg="b", maxw=1180, maxh=596, cy=382, flip=False, refl=0.10),
    "xig_swordfish":   dict(bg="a", maxw=1110, maxh=590, cy=384, flip=False, refl=0.12),
    "xig_adventure":   dict(bg="b", maxw=980, maxh=590, cy=382, flip=False, refl=0.10),
    "xig_fighter_ex":  dict(bg="c", maxw=1120, maxh=590, cy=384, flip=False, refl=0.12),
    "chester_assault": dict(bg="a", maxw=1120, maxh=590, cy=384, flip=False, refl=0.12),
    "chester_combine": dict(bg="b", maxw=1120, maxh=590, cy=384, flip=False, refl=0.12),
    "chester_mega_cannon": dict(bg="c", maxw=1150, maxh=590, cy=386, flip=False, refl=0.12),
    "chester_hyper_strike": dict(bg="b", maxw=1100, maxh=600, cy=382, flip=False, refl=0.12),
    "dash_bird3":      dict(bg="a", maxw=1120, maxh=588, cy=384, flip=False, refl=0.12),
    "dash_bird2":      dict(bg="b", maxw=1130, maxh=590, cy=384, flip=False, refl=0.12),
    "dash_bird1":      dict(bg="c", maxw=1130, maxh=588, cy=384, flip=False, refl=0.12),
    "dash_mothership": dict(bg="a", maxw=1060, maxh=590, cy=382, flip=False, refl=0.12),
    "gan_wing":        dict(bg="a", maxw=1220, maxh=590, cy=386, flip=False, refl=0.12),
    "gan_loader":      dict(bg="b", maxw=1130, maxh=590, cy=382, flip=False, refl=0.12),
    "gan_booster":     dict(bg="c", maxw=1090, maxh=590, cy=382, flip=False, refl=0.12),
    "gan_strike_phoenix": dict(bg="b", maxw=1140, maxh=592, cy=382, flip=False, refl=0.12),
    "sakomizu_cross":  dict(bg="a", maxw=1020, maxh=590, cy=382, flip=False, refl=0.12),
    "sakomizu_phoenix": dict(bg="b", maxw=980, maxh=604, cy=380, flip=False, refl=0.12),
    "sakomizu_hyper_vtol": dict(bg="c", maxw=1110, maxh=590, cy=384, flip=False, refl=0.12),
    "sakomizu_phoenix_nest": dict(bg="a", maxw=1120, maxh=592, cy=384, flip=False, refl=0.10),
}

# ------------------------------------------------------------------ still-based arts (official stills only)
# crop = 原参考像素坐标；直接取官方剧照 16:9 区域做基底，深蓝压色 + 暗角 + 轻轮廓光，不抠图不重绘。
STILLS = {
    "zat_andromeda": dict(src="Andromeda.png", crop=(0, 300, 1608, 1205), size=(1608, 1208),
                          gamma=0.66, gain=(0.93, 0.99, 1.10), blue=0.13, contrast=1.05,
                          note="官方 OP 剧照取下方红银船体区（16:9）；保留发射井结构与原始透视。"),
    "zat_tsubame": dict(src="Super_Swallow.png", crop=(0, 150, 1610, 1055), size=(1610, 1208),
                        gamma=0.90, gain=(0.88, 0.97, 1.10), blue=0.16, contrast=1.08,
                        note="官方 Super Swallow 机库特写剧照 16:9 裁切 (0,150)-(1610,1055)；保留红色机首/座舱/前翼与官方机库环境（同源第二参考 Sky_Whale_OP_1.png 为交叉核对）。"),
    "ugm_space7": dict(src="Space_7.png", crop=(86, 0, 2220, 1138), size=(2306, 1138),
                       gamma=0.84, gain=(0.86, 0.96, 1.12), blue=0.20, contrast=1.10,
                       note="官方第23话剧照的 Space 7 整舰；16:9 裁切（裁掉两侧少量留白）。"),
    "ugm_mothership": dict(src="Space_Mammy_Misc_01.png", crop=(0, 5, 952, 540), size=(952, 546),
                           gamma=1.02, gain=(0.82, 0.93, 1.10), blue=0.22, contrast=1.08,
                           note="官方剧照（无版权字的 Miscellaneous 01）16:9 裁切；保留原海天场景，压成深蓝冷调。"),
    "mac_f106": dict(src="user_f106_reference.png", crop=(0, 42, 378, 243), size=(378, 284),
                     gamma=1.20, gain=(1.04, 0.98, 1.00), blue=0.0, contrast=1.12, upscale=True,
                     note="用户本人提供并确认『这个就是 f106』的 378×284 参考（sha256 16c67509…）；原图三机编队，裁 y=42..243 → 375×200 等比。原图低清已如实披露。"),
}

# ------------------------------------------------------------------ sources (official URLs)
FB = "https://ultra.fandom.com/wiki/File:"
SRC = {
 "mat_jiro": dict(kind="Fandom 收录官方透明渲染", title="MAT Gyro Full.png", page=FB+"MAT_Gyro_Full.png", url="https://static.wikia.nocookie.net/ultra/images/e/ec/MAT_Gyro_Full.png", ref="379×259 RGBA", form="MAT Gyro（杰罗号）", how="RGBA 官方透明图，取 alpha 裁边。"),
 "mat_airo1": dict(kind="Fandom 收录官方透明渲染", title="MAT-ARROW1.png", page=FB+"MAT-ARROW1.png", url="https://static.wikia.nocookie.net/ultra/images/f/f4/MAT-ARROW1.png", ref="907×516 RGBA", form="MAT Arrow 1（爱罗一号）", how="RGBA 官方透明图，取 alpha 裁边。"),
 "mat_airo_space": dict(kind="Fandom 收录官方透明渲染", title="SPACE-ARROW.png", page=FB+"SPACE-ARROW.png", url="https://static.wikia.nocookie.net/ultra/images/b/ba/SPACE-ARROW.png", ref="604×441 RGBA", form="Space Arrow（宇宙爱罗号）", how="RGBA 官方透明图，取 alpha 裁边。"),
 "mat_airo2": dict(kind="Fandom 收录官方透明渲染", title="MAT-ARROW-2.png", page=FB+"MAT-ARROW-2.png", url="https://static.wikia.nocookie.net/ultra/images/c/cb/MAT-ARROW-2.png", ref="780×541 RGBA", form="MAT Arrow 2（爱罗二号）", how="RGBA 官方透明图，取 alpha 裁边；本批亦与 assets/ref/cardart-mat-tac-zat/MAT-ARROW-2.png 为同一图。"),
 "tac_fighter": dict(kind="Fandom 收录官方剧照", title="F-4.png", page=FB+"F-4.png", url="https://static.wikia.nocookie.net/ultra/images/5/57/F-4.png", ref="1614×1200 RGB（四机编队）", form="地球防卫军 F-4 Phantom II 单机（取左上）", how="官方四机编队剧照裁剪左上单机 → 以天空蓝差(B−R<74)取机体 mask + 形态学开闭/填小洞/1px 收边 0.8px 羽化；未重绘。"),
 "tac_airo": dict(kind="Fandom 收录官方透明渲染", title="TAC_Arrow.png", page=FB+"TAC_Arrow.png", url="https://static.wikia.nocookie.net/ultra/images/3/3e/TAC_Arrow.png", ref="1440×930 RGBA", form="TAC Arrow（TAC爱罗号）", how="RGBA 官方透明图，取 alpha 裁边。"),
 "tac_space": dict(kind="Fandom 收录官方透明渲染", title="TAC_Space.png", page=FB+"TAC_Space.png", url="https://static.wikia.nocookie.net/ultra/images/d/d2/TAC_Space.png", ref="1428×860 RGBA", form="TAC Space（宇宙号）", how="RGBA 官方透明图，取 alpha 裁边。"),
 "tac_eagle": dict(kind="Fandom 收录官方透明渲染", title="TAC_Falcon.png", page=FB+"TAC_Falcon.png", url="https://static.wikia.nocookie.net/ultra/images/0/0a/TAC_Falcon.png", ref="816×1438 RGBA（官方俯视透明图）", form="TAC Falcon（鹰号）", how="RGBA 官方俯视图，整机逆时针旋转 90° 以适配 16:9 构图（与 mirai 批次同一旋转方向）；未改结构涂装。"),
 "zat_andromeda": dict(kind="Fandom 收录官方 OP 剧照", title="Andromeda.png", page=FB+"Andromeda.png", url="https://static.wikia.nocookie.net/ultra/images/e/e6/Andromeda.png", ref="1608×1208 RGB", form="Andromeda（安德罗米达）", how="官方 OP 剧照 16:9 裁切 (0,300)-(1608,1205) → 1500×800，整体提亮+冷蓝调；未抠图未重绘（船体透视与发射井保留）。"),
    "zat_tsubame": dict(kind="Fandom 收录官方剧照", title="Super_Swallow.png", page=FB+"Super_Swallow.png", url="https://static.wikia.nocookie.net/ultra/images/5/57/Super_Swallow.png", ref="1610×1208 RGB", form="Super Swallow（燕子号）官方机库特写剧照（交叉核对：Sky_Whale_OP_1.png 官方 OP 俯视画面）", how="官方剧照 16:9 裁切 (0,150)-(1610,1055) → 1500×800，冷蓝压色 + 暗角；未抠图未重绘。机首/座舱/前翼与官方造型一致。"),
 "zat_condor": dict(kind="Fandom 收录官方透明渲染", title="Condor_1.png", page=FB+"Condor_1.png", url="https://static.wikia.nocookie.net/ultra/images/d/dc/Condor_1.png", ref="1548×1179 RGBA", form="Condor 1（神鹰号）", how="RGBA 官方透明图，取 alpha 裁边。"),
 "zat_whale": dict(kind="Fandom 收录官方透明渲染", title="Sky_Whale_HD_0001.png", page=FB+"Sky_Whale_HD_0001.png", url="https://static.wikia.nocookie.net/ultra/images/b/b7/Sky_Whale_HD_0001.png", ref="1200×996 RGBA", form="Sky Whale（天鲸号）", how="RGBA 官方透明图，取 alpha 裁边。"),
 "mac_f106": dict(kind="用户提供并确认的官方机型参考", title="user_f106_reference.png（card_art_samples/mac-xig 证据副本）", page="", url="", ref="378×284 RGB（三架红色 F-106 编队）", form="F-106 战斗机（三机编队原图）", how="证据副本（sha256 16c675091d161693b41d1db7515e42a75c838331664a21c206ff783bcddcae6e）裁 y=42..243 → 等比放大到 1500×800 + 深蓝调色/暗角。未 AI 超分；低清风险已披露。"),
 "mac_3": dict(kind="Fandom 收录官方透明渲染", title="Maccy 3.png", page=FB+"Maccy_3.png", url="https://static.wikia.nocookie.net/ultra/images/b/bc/Maccy_3.png", ref="216×394 RGBA", form="Maccy 3（麦基三号）", how="RGBA 官方透明渲染，整机顺时针旋转 90° 适配横构图；原始分辨率仅 216×394（放大后略软，已披露）。"),
 "mac_2": dict(kind="Fandom 收录官方透明渲染", title="Maccy 2.png", page=FB+"Maccy_2.png", url="https://static.wikia.nocookie.net/ultra/images/5/5a/Maccy_2.png", ref="553×352 RGBA", form="Maccy 2 合体形态（data 名称『麦基二号』主形态；非分离 α/β）", how="RGBA 官方透明图，取 alpha 裁边；未用分离形态。"),
 "mac_1": dict(kind="Fandom 收录官方透明渲染", title="Maccy 1.png", page=FB+"Maccy_1.png", url="https://static.wikia.nocookie.net/ultra/images/c/cd/Maccy_1.png", ref="2185×1465 RGBA", form="Maccy 1（麦基一号）", how="RGBA 官方透明图，取 alpha 裁边。"),
 "ugm_space7": dict(kind="Fandom 收录官方剧照", title="Space 7.png", page=FB+"Space_7.png", url="https://static.wikia.nocookie.net/ultra/images/e/e1/Space_7.png", ref="2306×1138 RGB", form="スペース7号 / Space 7（太空七号）", how="官方第23话剧照 16:9 裁切 (86,0)-(2220,1138) → 1500×800 + 深蓝调色/暗角；保留完整舰体。"),
 "ugm_sky": dict(kind="Fujimi 官方商品图（经 HLJ 官方 CDN）", title="fuj09226_0.jpg", page="https://fujimimokei.com/item/items/4968728092263/", url="https://www.hlj.com/productimages/fuj/fuj09226_0.jpg", ref="2093×991 RGB", form="スカイハイヤー / Sky Higher（空中战车）1/350 Fujimi 官方商品图（飞行形态）", how="白底差分+GrabCut 精修（最大连通域、填小洞、1px 收边、0.8px 羽化）；右下 © 角标区域置为背景不进入抠图。"),
 "ugm_silver_eagle": dict(kind="HMA 官方商品图（经 HLJ 官方 CDN）", title="hma83243_0.jpg", page="https://www.hlj.com/ultraman-80-ugm-main-fighter-silver-gull-plastic-model-kit-hma83243", url="https://www.hlj.com/productimages/hma/hma83243_0.jpg", ref="1924×1406 RGB", form="シルバーガル合体形态（Silver Gull；项目名 银色雄鹰）— data 默认合体形态", how="裁 y<1215 避开底部日文注记/©；白底差分+GrabCut（最大连通域、填小洞、1px 收边、0.8px 羽化）。官方注记『開発中の3Dモデル』已按官方图呈现、未改色。"),
 "ugm_mothership": dict(kind="Fandom 收录官方剧照", title="Space Mammy Miscellaneous 01.png", page=FB+"Space_Mammy_Miscellaneous_01.png", url="https://static.wikia.nocookie.net/ultra/images/7/7f/Space_Mammy_Miscellaneous_01.png", ref="952×546 RGB", form="スペースマミー / Space Mammy（宇宙妈咪号）", how="官方剧照 16:9 裁切 (0,5)-(952,540) → 1500×800 + 深蓝压色/暗角；原图无文字无水印，保留海天场景。"),
 "xig_swordfish": dict(kind="Fandom 收录官方透明图", title="Siren 7500.png", page=FB+"Siren_7500.png", url="https://static.wikia.nocookie.net/ultra/images/1/1e/Siren_7500.png", ref="2514×1807 RGBA", form="セイレーン7500 / Siren 7500（箭鱼7500）", how="RGBA 官方透明图，取 alpha 裁边。比旧卡用的 omochagura 商品实拍更清晰；官方形象一致。"),
 "xig_adventure": dict(kind="Bandai ポピニカ 官方商品实拍（omochagura 收藏资料站）", title="gaia0141.jpg", page="http://omochagura.sakura.ne.jp/bandai/gaia/gaia6.html", url="http://omochagura.sakura.ne.jp/bandai/gaia/gaia0141.jpg", ref="900×634 RGB", form="XIG Adventure（シグアドベンチャー）battle mode（CV-10）", how="GrabCut(55,30)-(875,615) 抠图 → 最大连通域、仅填小洞(<1200px)、1px 收边 0.8px 羽化。官方商品实拍（非官网渲染，同前批口径）。"),
 "xig_fighter_ex": dict(kind="Fandom 收录官方透明商品图", title="XIG Fighter EX.png", page=FB+"XIG_Fighter_EX.png", url="https://static.wikia.nocookie.net/ultra/images/a/a7/XIG_Fighter_EX.png", ref="2091×1239 RGBA", form="XIG Fighter EX（希格战斗机EX）", how="RGBA 官方透明图，取 alpha 裁边。与 atpress 新闻稿商品图造型一致但更清晰；右下 © 字已不在透明图内。"),
 "chester_assault": dict(kind="Bandai 2024 Ultraid Chronicle 官方新闻稿商品图（@Press）", title="LL_img_399136_5.jpg（クロムチェスターγ 单机）", page="https://www.atpress.ne.jp/news/399136", url="https://www.atpress.ne.jp/releases/399136/LL_img_399136_5.jpg", ref="828×828 RGB", form="クロムチェスターγ（Chrom Chester γ）单机（T1 特有卡 abylock_missile 官方来源即 γ 机）；T1 取单机形态，T2 起才是合体", how="沿用 chester-card-art.py 的 atpress 抠图口径：行边缘中值背景 → 颜色差>18 → 主连通域 → 填洞 → 1px 收边/0.7px 羽化；mask 排除底部 © 円谷プロ 区域。"),
 "chester_combine": dict(kind="Bandai 2024 Ultraid Chronicle 官方新闻稿商品图（@Press）", title="LL_img_399136_7.jpg（ストライクチェスター）", page="https://www.atpress.ne.jp/news/399136", url="https://www.atpress.ne.jp/releases/399136/LL_img_399136_7.jpg", ref="828×828 RGB", form="ストライクチェスター（Strike Chester，α+β+γ 三机合体）", how="同上 atpress 抠图；画面为三机合体形态（data 名称带『合体』）。"),
 "chester_mega_cannon": dict(kind="Bandai 2024 Ultraid Chronicle 官方新闻稿商品图（@Press）", title="LL_img_399136_8.jpg（メガキャノンチェスター）", page="https://www.atpress.ne.jp/news/399136", url="https://www.atpress.ne.jp/releases/399136/LL_img_399136_8.jpg", ref="827×827 RGB", form="メガキャノンチェスター（Mega Cannon Chester，α+β+γ 陆战炮形态）", how="同上 atpress 抠图。"),
 "chester_hyper_strike": dict(kind="Bandai 2024 Ultraid Chronicle 官方新闻稿商品图（@Press）", title="LL_img_399136_2.jpg（ハイパーストライクチェスター）", page="https://www.atpress.ne.jp/news/399136", url="https://www.atpress.ne.jp/releases/399136/LL_img_399136_2.jpg", ref="827×827 RGB", form="ハイパーストライクチェスター（Hyper Strike Chester，4 机全合体）", how="同上 atpress 抠图。"),
 "dash_bird3": dict(kind="Bandai 2005 ダッシュマシンシリーズ 官方商品图（kaito 批次既有官方抠图缓存）", title="kaito_cut_bird3_jet.png ← 1000070235_1.jpg（ジェットモード）", page="https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112349088000", url="https://bandai-a.akamaihd.net/bc/img/model/b/1000070235_1.jpg", ref="291×189 RGBA（raw 抠图）", form="DASH Bird 3 · 飞行/喷气模式（data 默认机体；与专属卡 dash_broadside_missiles 同源同形态）", how="复用 assets/raw/kaito_cut_bird3_jet.png（来自 Bandai 商品图逐模式抠图）；未重做/未重绘。"),
 "dash_bird2": dict(kind="Bandai 2005 ダッシュマシンシリーズ 官方商品图", title="bandai_bird2.jpg → 1000070633_1.jpg（上：通常モード）", page="https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112329578000", url="https://bandai-a.akamaihd.net/bc/img/model/b/1000070633_1.jpg", ref="560×560 RGB；取上方 通常モード 单机", form="DASH Bird 2 · 通常模式（data 名称无模式；取主形态 通常モード，非下方必杀模式/左侧待机）", how="本批新抠：裁 (200,12)-(558,202) 的上方『通常モード』单机 → GrabCut → 最大连通域 → 填洞 → 1px 收边/0.8px 羽化。"),
 "dash_bird1": dict(kind="Bandai 2005 ダッシュマシンシリーズ 官方商品图（kaito 批次既有抠图缓存）", title="kaito_cut_bird1_normal.png ← 1000070789_1.jpg（ノーマルモード）", page="https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112329561000", url="https://bandai-a.akamaihd.net/bc/img/model/b/1000070789_1.jpg", ref="380×216 RGBA（raw 抠图）", form="DASH Bird 1 · 通常/默认模式（data 默认形态，非攻击/近战模式）", how="复用 assets/raw/kaito_cut_bird1_normal.png；未重绘。"),
 "dash_mothership": dict(kind="Bandai 2005 ダッシュマシンシリーズ 官方商品图（kaito 批次既有抠图缓存）", title="kaito_cut_mother_normal.png ← 1000070632_1.jpg（通常モード）", page="https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112329585000", url="https://bandai-a.akamaihd.net/bc/img/model/b/1000070632_1.jpg", ref="348×279 RGBA（raw 抠图）", form="DASH Mother · 通常（巡航）模式（data 默认形态，非爆击模式）", how="复用 assets/raw/kaito_cut_mother_normal.png；未重绘。"),
 "gan_wing": dict(kind="Fandom 收录官方透明图（Bandai ガイズマシンシリーズ商品图）", title="Gun Winger.png", page=FB+"Gun_Winger.png", url="https://static.wikia.nocookie.net/ultra/images/5/59/Gun_Winger.png", ref="3426×1283 RGBA", form="ガンウィンガー（Gun Winger；雁-飞翼号）", how="RGBA 官方透明图，取 alpha 裁边。同前批 mirai 卡的 Bandai 商品图一致，但分辨率更高。"),
 "gan_loader": dict(kind="Fandom 收录官方透明图（Bandai 商品图）", title="Gun Loader.png", page=FB+"Gun_Loader.png", url="https://static.wikia.nocookie.net/ultra/images/d/d1/Gun_Loader.png", ref="2817×1977 RGBA", form="ガンローダー（Gun Loader；雁-装载号）", how="RGBA 官方透明图，取 alpha 裁边。"),
 "gan_booster": dict(kind="Fandom 收录官方透明图（Bandai 商品图）", title="Gun Booster.png", page=FB+"Gun_Booster.png", url="https://static.wikia.nocookie.net/ultra/images/c/cc/Gun_Booster.png", ref="2350×1918 RGBA", form="ガンブースター（Gun Booster；雁-推进号）", how="RGBA 官方透明图，取 alpha 裁边。"),
 "gan_strike_phoenix": dict(kind="Fandom 收录官方透明图（Bandai DX 商品图）", title="Gun Phoenix Striker.png", page=FB+"Gun_Phoenix_Striker.png", url="https://static.wikia.nocookie.net/ultra/images/c/ca/Gun_Phoenix_Striker.png", ref="4160×2704 RGBA", form="ガンフェニックストライカー（Gun Phoenix Striker；雁-强袭凤凰号，三机 DX 合体）", how="RGBA 官方透明图，取 alpha 裁边。"),
 "sakomizu_cross": dict(kind="Fandom 收录官方透明图", title="Gun Crusader.png", page=FB+"Gun_Crusader.png", url="https://static.wikia.nocookie.net/ultra/images/1/1e/Gun_Crusader.png", ref="1022×810 RGBA", form="ガンクルセイダー（Gun Crusader；十字号，旧 GUYS 主力机，非 MX）", how="RGBA 官方透明图，取 alpha 裁边。"),
 "sakomizu_phoenix": dict(kind="Fandom 收录官方透明图", title="Gun Phoenix.png", page=FB+"Gun_Phoenix.png", url="https://static.wikia.nocookie.net/ultra/images/2/2f/Gun_Phoenix.png", ref="3089×2737 RGBA", form="ガンフェニックス（Gun Phoenix；凤凰号 = Winger + Loader 合体）", how="RGBA 官方透明图，取 alpha 裁边。"),
 "sakomizu_hyper_vtol": dict(kind="Fandom 收录官方模型照片（HD）", title="Space VTOL S217 HD 000.png", page=FB+"Space_VTOL_S217_HD_000.png", url="https://static.wikia.nocookie.net/ultra/images/2/2a/Space_VTOL_S217_HD_000.png", ref="2134×1426 RGB", form="Space VTOL S217（超光速移动装置搭载机；Mebius 第42话迫水回忆中的 FTL-equipped VTOL S217）", how="GrabCut(150,70,1870,1240) → 主连通域/只填小洞 → 用外圈像素拟合米色背景平面并剔除颜色接近的大块米色背景 → 收边羽化；保留机腹编号 S217。这张官方模型照带米色棚拍底，已抠掉。"),
 "sakomizu_phoenix_nest": dict(kind="Fandom 收录官方透明图", title="Phoenix Nest.png", page=FB+"Phoenix_Nest.png", url="https://static.wikia.nocookie.net/ultra/images/9/9b/Phoenix_Nest.png", ref="3989×2708 RGBA", form="フェニックスネスト（Phoenix Nest；凤凰巢，官方底座形态）", how="RGBA 官方透明图，取 alpha 裁边。"),
}


# ------------------------------------------------------------------ helpers
def sha256_file(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def load_hangar(key, flip=False):
    im = Image.open(ROOT / "assets/raw" / f"mechgap_hangar_{key}.png").convert("RGB")
    if flip:
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    s = max(W / im.width, H / im.height)
    nw, nh = int(round(im.width * s)), int(round(im.height * s))
    im = im.resize((nw, nh), Image.LANCZOS)
    l, t = (nw - W) // 2, (nh - H) // 2
    im = im.crop((l, t, l + W, t + H))
    return np.asarray(im).astype(np.float32) / 255.0


def vignette(arr, strength=0.22):
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    r2 = ((xx - W / 2) / (W * 0.60)) ** 2 + ((yy - H * 0.46) / (H * 0.72)) ** 2
    return arr * (1.0 - strength * np.clip(r2, 0, 1.6))[..., None]


def compose_cutout(mid, cfg):
    cut = Image.open(RAW / f"cut_{mid}.png").convert("RGBA")
    if cfg.get("flip"):
        cut = cut.transpose(Image.FLIP_LEFT_RIGHT)
    sw, sh = cut.size
    s = min(cfg.get("maxw", 1180) / sw, cfg.get("maxh", 600) / sh)
    nw, nh = max(1, int(round(sw * s))), max(1, int(round(sh * s)))
    cutr = cut.resize((nw, nh), Image.LANCZOS)
    a = np.asarray(cutr).astype(np.float32) / 255.0
    alpha = a[..., 3]
    sub = a[..., :3].copy()
    # gentle overall tone match (no change of paint pattern / silhouette)
    con = cfg.get("con", 1.05)
    bri = cfg.get("bri", 0.0)
    gain = np.array(cfg.get("gain", (1.0, 1.015, 1.05)), dtype=np.float32)
    sub = np.clip((sub - 0.5) * con + 0.5 + bri, 0, 1) * gain
    sub = np.clip(sub, 0, 1)

    bg = load_hangar(cfg.get("bg", "a"), cfg.get("bgflip", False))
    # placement
    cx = W // 2 + cfg.get("dx", 0)
    cy = cfg.get("cy", 384)
    x0 = int(round(cx - nw / 2)); y0 = int(round(cy - nh / 2))
    x0 = max(-nw + 1, min(W - 1, x0)); y0 = max(0, min(H - nh, y0)) if nh <= H else 0

    alpha_full = np.zeros((H, W), np.float32)
    rgb_full = np.zeros((H, W, 3), np.float32)
    # clip to canvas
    ax0 = max(0, x0); ay0 = max(0, y0); ax1 = min(W, x0 + nw); ay1 = min(H, y0 + nh)
    alpha_full[ay0:ay1, ax0:ax1] = alpha[ay0 - y0:ay1 - y0, ax0 - x0:ax1 - x0]
    rgb_full[ay0:ay1, ax0:ax1] = sub[ay0 - y0:ay1 - y0, ax0 - x0:ax1 - x0]

    # deep-blue halo behind subject
    glow = ndimage.gaussian_filter(alpha_full, sigma=42.0)
    glow2 = ndimage.gaussian_filter(alpha_full, sigma=10.0)
    bg = bg + glow[..., None] * np.array([0.035, 0.085, 0.17], dtype=np.float32)
    bg = bg + glow2[..., None] * np.array([0.05, 0.08, 0.11], dtype=np.float32)

    # ground shadow ellipse
    bottom = ay1
    scy = min(H - 10, bottom + 6)
    srx = max(60.0, nw * 0.43)
    sry = float(np.clip(nh * 0.065, 10, 34))
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    shadow = np.exp(-(((xx - cx) / srx) ** 2 + ((yy - scy) / sry) ** 2))
    bg *= (1.0 - 0.52 * shadow)[..., None]

    out = bg.copy()

    # soft reflection (flip vertically below subject), only if space allows
    refl = cfg.get("refl", 0.10)
    if refl > 0 and ay1 + min(nh, 240) < H + 40:
        rfl = rgb_full[::-1]
        ra = alpha_full[::-1]
        fade = np.exp(-np.arange(H, dtype=np.float32) / 120.0)[:, None]
        # reflect only the part of the flipped subject that lands below ay1+2
        rho = np.roll(ra, 0, axis=0)
        # shift so that mirrored subject's top (= original bottom) starts at ay1+2
        shift = (ay1 + 2) - (H - 1 - ay1) if False else 0
        # build reflection directly from cropped subject
        sub_rgb = sub[::-1].copy()
        sub_a = alpha[::-1] * fade[:nh] * refl
        ry0 = ay1 + 2
        ry1 = min(H, ry0 + nh)
        if ry1 > ry0:
            part_a = sub_a[:ry1 - ry0]
            part_rgb = sub_rgb[:ry1 - ry0]
            part_a = ndimage.gaussian_filter(part_a, sigma=2.2)
            out[ry0:ry1, ax0:ax1] = out[ry0:ry1, ax0:ax1] * (1 - part_a[:, :, None]) + part_rgb * part_a[:, :, None]

    # subject over background
    out = out * (1 - alpha_full[..., None]) + rgb_full * alpha_full[..., None]

    # rim / edge light (inner boundary of alpha)
    er = ndimage.grey_erosion(alpha_full, size=5)
    edge = np.clip(alpha_full - er, 0, 1)
    edge = ndimage.gaussian_filter(edge, sigma=1.2)
    topw = np.clip(1.1 - (yy / H) * 0.7, 0.3, 1.0)
    out = out + edge[..., None] * np.array([0.26, 0.50, 0.86], dtype=np.float32) * (0.55 * topw)[..., None]

    # cinematic vignette + gentle global cool grade
    out = vignette(out, 0.22)
    out = np.clip(out, 0, 1) ** np.float32(1.03)
    return Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8), "RGB")


def compose_still(mid, spec):
    src = Image.open(REF / spec["src"]).convert("RGB")
    im = src.crop(spec["crop"])
    target_ratio = W / H
    # cover to 1500x800
    s = max(W / im.width, H / im.height)
    im = im.resize((int(round(im.width * s)), int(round(im.height * s))), Image.LANCZOS)
    l, t = (im.width - W) // 2, (im.height - H) // 2
    im = im.crop((l, t, l + W, t + H))
    arr = np.asarray(im).astype(np.float32) / 255.0
    g = spec.get("gamma", 0.86)
    arr = np.clip(arr, 0, 1) ** g
    arr = arr * np.array(spec.get("gain", (0.88, 0.97, 1.12)), np.float32)
    lum = arr.mean(axis=2, keepdims=True)
    blue = spec.get("blue", 0.2)
    arr = arr * (1 - blue) + lum * np.array([0.60, 0.82, 1.30], np.float32) * blue
    arr = np.clip((arr - 0.5) * spec.get("contrast", 1.08) + 0.5, 0, 1)
    arr = vignette(arr, 0.30)
    # subtle top-light and cyan bottom rim gradient (cinematic)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    arr = arr + (np.exp(-((yy - 60) / 220.0) ** 2) * 0.025)[..., None] * np.array([0.55, 0.66, 0.9], np.float32)
    arr = np.clip(arr, 0, 1) * 1.01
    return Image.fromarray((np.clip(arr, 0, 1) * 255 + 0.5).astype(np.uint8), "RGB")


def finalize(master, mid):
    small = master.resize((FINAL_W, FINAL_H), Image.LANCZOS)
    small = ImageEnhance.Color(small).enhance(1.12)
    small = ImageEnhance.Contrast(small).enhance(1.06)
    q = small.quantize(colors=COLORS, method=Image.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
    n = len(q.getcolors(maxcolors=100000) or [])
    tries = 0
    while n < COLORS and tries < 5:
        tries += 1
        small = ImageEnhance.Contrast(small).enhance(1.05)
        q = small.quantize(colors=COLORS, method=Image.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
        n = len(q.getcolors(maxcolors=100000) or [])
    if n != COLORS:
        q = small.quantize(colors=COLORS, method=Image.MAXCOVERAGE, dither=Image.Dither.NONE).convert("RGB")
        n = len(q.getcolors(maxcolors=100000) or [])
    if n != COLORS:
        raise RuntimeError(f"{mid}: colors={n} != {COLORS}")
    q.save(OUT / f"{mid}.png", "PNG", optimize=True)
    hd = master.resize((900, 480), Image.LANCZOS)
    hd.save(HD / f"{mid}.png", "PNG", optimize=True)
    return q, hd


def build(only=None, save_master=True):
    OUT.mkdir(exist_ok=True); HD.mkdir(exist_ok=True); RAW.mkdir(parents=True, exist_ok=True); SAMPLE.mkdir(parents=True, exist_ok=True)
    allids = [i for _, ids in GROUPS for i in ids]
    manifest = {}
    mpath = SAMPLE / "manifest.json"
    if mpath.exists():
        manifest = json.loads(mpath.read_text(encoding="utf-8"))
    for mid in allids:
        if only and mid not in only:
            continue
        if mid in BLOCKED:
            manifest[mid] = dict(id=mid, name=NAMES[mid], status="blocked", reason=BLOCKED[mid])
            print("BLOCKED", mid); continue
        if mid in STILLS:
            master = compose_still(mid, STILLS[mid])
            kind = "official-still"
        else:
            master = compose_cutout(mid, CONFIG[mid])
            kind = "cutout"
        if save_master:
            master.save(RAW / f"master_{mid}.png")
        q, hd = finalize(master, mid)
        cols = len(q.getcolors(maxcolors=100000))
        p = OUT / f"{mid}.png"
        entry = dict(
            id=mid, name=NAMES[mid], group=next(g for g, ids in GROUPS if mid in ids),
            status="done", kind=kind, out=str(p.relative_to(ROOT)).replace("\\", "/"),
            out_size=list(q.size), mode=q.mode, colors=cols, bytes=p.stat().st_size,
            sha256=sha256_file(p),
            hd=str((HD / f"{mid}.png").relative_to(ROOT)).replace("\\", "/"),
            hd_size=list(hd.size), hd_sha256=sha256_file(HD / f"{mid}.png"),
            cut=str((RAW / f"cut_{mid}.png").relative_to(ROOT)).replace("\\", "/"),
            bg=CONFIG.get(mid, {}).get("bg") if mid in CONFIG else None,
            src=SRC[mid], still=STILLS.get(mid),
        )
        manifest[mid] = entry
        print(f"[art] {mid}: {q.size} {q.mode} colors={cols} bytes={p.stat().st_size} sha={entry['sha256'][:12]}")
    mpath.write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
    print("manifest ->", mpath)


if __name__ == "__main__":
    only = None
    if "--only" in sys.argv:
        only = set(sys.argv[sys.argv.index("--only") + 1].split(","))
    build(only)
