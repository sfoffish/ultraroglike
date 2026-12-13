"""为 29 位奥特曼各挑 6 张候选参考图，拼成便于挑选的对照表。"""
import os, json, glob
from PIL import Image, ImageDraw

REF = r'D:\ultraroglike\assets\ref\ultra'
OUT = r'D:\ultraroglike\assets\ref\ultra\_sheets'
os.makedirs(OUT, exist_ok=True)
SLUGS = ['ultraman','seven','jack','ace','taro','leo','eighty','gaia','cosmos','nexus','max',
         'mebius','zoffy','powered','ginga','x','orb','geed','zero','rosso','taiga','z',
         'trigger','decker','blazar','arc','omega','theo','neos']

def score(path):
    try:
        im = Image.open(path); im.load()
    except Exception:
        return None
    w, h = im.size
    if h <= w: return None
    rgb = im.convert('RGB')
    # 四角白度
    pts = [(4, 4), (w - 14, 4), (4, h - 14), (w - 14, h - 14)]
    vals = []
    for x, y in pts:
        box = rgb.crop((max(0, x), max(0, y), min(w, x + 10), min(h, y + 10)))
        px = list(box.getdata())
        vals.append(sum(sum(p) / 3 for p in px) / len(px))
    white = sum(vals) / len(vals)
    return {'path': path, 'w': w, 'h': h, 'ratio': h / w, 'white': white, 'area': w * h}

picks = {}
for slug in SLUGS:
    files = [p for p in glob.glob(os.path.join(REF, slug + '_*')) if p.lower().endswith(('.png', '.jpg', '.jpeg'))]
    items = [s for s in (score(p) for p in files) if s]
    # 白底优先，其次竖构图比例接近 1.45、面积大
    items.sort(key=lambda s: (-(s['white'] > 235), -min(s['white'], 255), -s['area']))
    items = items[:6]
    picks[slug] = items

# 每个字符一行，6 列
TH = 190
PAD = 4
LBL = 16
rows_per_sheet = 6
for si in range(0, len(SLUGS), rows_per_sheet):
    group = SLUGS[si:si + rows_per_sheet]
    cols = 6
    W = cols * (TH + PAD + 4) + 70
    H = len(group) * (TH + LBL + PAD + 4) + 8
    sheet = Image.new('RGB', (W, H), (18, 20, 26))
    d = ImageDraw.Draw(sheet)
    y = 4
    for slug in group:
        d.text((4, y + TH // 2), slug, fill=(240, 214, 140))
        x = 70
        for i, it in enumerate(picks[slug]):
            im = Image.open(it['path']).convert('RGB')
            im.thumbnail((TH, TH), Image.LANCZOS)
            cell = Image.new('RGB', (TH, TH), (30, 32, 40))
            cell.paste(im, ((TH - im.width) // 2, (TH - im.height) // 2))
            sheet.paste(cell, (x, y))
            d.text((x + 2, y + TH - 13), f"{i+1} {it['w']}x{it['h']}", fill=(255, 230, 150))
            x += TH + PAD
        y += TH + LBL + PAD
    out = os.path.join(OUT, f'sheet_{si//rows_per_sheet + 1}.jpg')
    sheet.save(out, quality=90)
    print(out, sheet.size)

json.dump({k: [dict(path=os.path.basename(i['path']), w=i['w'], h=i['h'], white=round(i['white'])) for i in v] for k, v in picks.items()},
          open(os.path.join(OUT, 'picks.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
