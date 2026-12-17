from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path('.')
E = ROOT / 'card_art_samples/laser-rocket-redo'
FONT = 'C:/Windows/Fonts/msyh.ttc'
FONT_B = 'C:/Windows/Fonts/msyhbd.ttc'


def font(size, bold=False):
    return ImageFont.truetype(FONT_B if bold else FONT, size)


def wrap(draw, text, max_w, f):
    lines, cur = [], ''
    for ch in text:
        if ch == '\n':
            lines.append(cur); cur = ''; continue
        if draw.textlength(cur + ch, font=f) <= max_w:
            cur += ch
        else:
            lines.append(cur); cur = ch
    if cur:
        lines.append(cur)
    return lines


W, H = 1680, 1140
sheet = Image.new('RGB', (W, H), (10, 13, 20))
d = ImageDraw.Draw(sheet)
gold = (238, 213, 150)
ink = (224, 231, 242)
dim = (148, 160, 177)
red = (232, 126, 106)

d.text((28, 16), '激光炮火箭 / laser_rocket · 重做', font=font(36, True), fill=gold)
d.text((30, 64), 'T4 爱罗二号（mat_airo2 / MAT Arrow 2）特有卡 · 旧版 → 新版 · 2026-12-17', font=font(16), fill=dim)

# ---------- left column ----------
d.text((28, 96), '旧版（用户反馈：难看）', font=font(18, True), fill=red)
old = Image.open(E / 'legacy_laser_rocket.png').convert('RGB').resize((422, 225), Image.LANCZOS)
sheet.paste(old, (28, 122))

d.text((28, 363), '官方参考 ① MAT Arrow 2 官方透明渲染（780×541）', font=font(14), fill=ink)
ref_alpha = Image.open('assets/ref/cardart-mat-tac-zat/MAT-ARROW-2.png').convert('RGBA')
s = min(422 / ref_alpha.width, 262 / ref_alpha.height)
rw, rh = int(ref_alpha.width * s), int(ref_alpha.height * s)
checker = Image.new('RGB', (422, 262), (24, 28, 36))
cd = ImageDraw.Draw(checker)
for yy in range(0, 262, 16):
    for xx in range(0, 422, 16):
        if ((xx // 16) + (yy // 16)) % 2:
            cd.rectangle((xx, yy, xx + 15, yy + 15), fill=(30, 35, 44))
ra = ref_alpha.resize((rw, rh), Image.LANCZOS)
checker.paste(ra, ((422 - rw) // 2, (262 - rh) // 2), ra)
sheet.paste(checker, (28, 386))

d.text((28, 666), '官方参考 ② 官方剧照（飞行 · MAT_Arrow_2_HD_003）', font=font(14), fill=ink)
still = Image.open(E / 'official_still_MAT_Arrow_2.jpg').convert('RGB')
s = min(422 / still.width, 250 / still.height)
sw, sh = int(still.width * s), int(still.height * s)
sheet.paste(still.resize((sw, sh), Image.LANCZOS), (28 + (422 - sw) // 2, 690))

# ---------- middle column ----------
mx = 490
d.text((mx, 96), '新版成品 · 2× 最近邻预览（750×400）', font=font(18, True), fill=gold)
final = Image.open('assets/art/cards/laser_rocket.png').convert('RGB')
sheet.paste(final.resize((630, 336), Image.NEAREST), (mx, 122))
d.text((mx, 474), '成品 1:1（375×200 · RGB · 40 色 · 无透明）', font=font(14), fill=ink)
sheet.paste(final, (mx, 500))
d.text((mx, 718), 'UI 卡片预览（109×58；下方为 2× 最近邻）', font=font(14), fill=ink)
prev = final.resize((109, 58), Image.LANCZOS)
sheet.paste(prev, (mx, 744))
sheet.paste(prev.resize((218, 116), Image.NEAREST), (mx + 135, 744))
d.text((mx, 880), '旧版问题：机体占满画面、红色块扁平、左下白激光糊成一团；', font=font(13), fill=dim)
d.text((mx, 900), '新版：云层/光影统一、红白涂装层次、双激光 + 三枚火箭 + 命中爆炸。', font=font(13), fill=dim)

# ---------- right column ----------
rx = 1150
d.text((rx, 96), '过程 ① 官方透明渲染 + Z-Image 纯背景', font=font(16, True), fill=gold)
img1 = Image.open(E / 'step1_official_on_bg.png').convert('RGB')
sheet.paste(img1.resize((500, 271), Image.LANCZOS), (rx, 121))
d.text((rx, 405), '过程 ② Z-Image img2img（denoise 0.55）统一云层/光影', font=font(16, True), fill=gold)
img2 = Image.open(E / 'step2_i2i_refined.jpg').convert('RGB')
sheet.paste(img2.resize((500, 271), Image.LANCZOS), (rx, 430))
d.text((rx, 714), '过程 ③ 程序合成双激光、三枚火箭尾焰、命中爆炸', font=font(16, True), fill=gold)
img3 = Image.open(E / 'master_1536x832.png').convert('RGB')
sheet.paste(img3.resize((500, 271), Image.LANCZOS), (rx, 739))

# ---------- footer ----------
fy = 1012
notes = [
    '流程：Z-Image 纯背景（风暴海夜，无机体）→ 叠加官方透明渲染 MAT-ARROW-2.png（等比缩放、未改结构）→ img2img 0.55 统一云层/光影（官方机体被 AI 重绘质感）→ 程序合成双激光/火箭/爆炸 → 375×200 / 40 色。',
    '纯文生图草稿（full_a）生成的是普通双垂尾战机、不是 MAT Arrow 2，已弃用；最终以官方透明渲染为机体基底，没有用文生图设计新机体。光效/火箭/爆炸全为 Pillow/NumPy 程序绘制，非官方武器造型；卡面无文字、水印。',
    '旧版卡图与旧对比表备份：legacy_laser_rocket.png / legacy_compare_laser_rocket.png。来源与哈希见 SOURCES.md。官方设定核对：BANDAI 2008「HDM ウルトラ超兵器 -Monster Attack Team編-」第 2 弹「マットアロー2号」；半圆形主翼 + 单发大尾喷口。',
]
for i, line in enumerate(notes):
    for j, ln in enumerate(wrap(d, line, W - 60, font(13))):
        d.text((28, fy + i * 42 + j * 19), ln, font=font(13), fill=dim if i < 2 else (120, 132, 148))

sheet.save(E / 'compare_laser_rocket.png', 'PNG')
sheet.save('card_art_samples/mat-tac-zat/compare_laser_rocket.png', 'PNG')
print('saved sheets', sheet.size)
