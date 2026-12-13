"""从 Bing2 参考图中自动挑一张最适合做半身像的官方立绘。
评分：透明/白底、单人竖构图、主体高度占比、清晰度。
输出 assets/ref/bing2/_auto_picks.json
"""
import os, glob, json
from PIL import Image

SRC = r'D:\ultraroglike\assets\ref\bing2'
SLUGS = ['ultraman','seven','jack','ace','taro','leo','eighty','gaia','cosmos','nexus','max',
         'mebius','zoffy','powered','ginga','x','orb','geed','zero','rosso','taiga','z',
         'trigger','decker','blazar','arc','omega','theo','neos']

def analyze(path):
    try:
        im = Image.open(path)
        im.load()
    except Exception:
        return None
    w, h = im.size
    if w < 200 or h < 300:
        return None
    ratio = h / w
    if ratio < 1.05 or ratio > 2.6:
        return None
    has_alpha = im.mode in ('RGBA', 'LA') or 'transparency' in im.info
    rgba = im.convert('RGBA')
    alpha = rgba.split()[-1]
    hist = alpha.histogram()
    transparent = hist[0] / (w * h) if has_alpha else 0.0
    rgb = Image.new('RGB', (w, h), (255, 255, 255))
    rgb.paste(rgba, mask=alpha)
    # 主体 bbox：透明图用 alpha，白底图用与白色差异
    if transparent > 0.05:
        mask = alpha.point(lambda v: 255 if v > 20 else 0)
    else:
        g = rgb.convert('L')
        mask = g.point(lambda v: 255 if v < 225 else 0)
    bbox = mask.getbbox()
    if not bbox:
        return None
    bx0, by0, bx1, by1 = bbox
    bw, bh = bx1 - bx0, by1 - by0
    fill_h = bh / h
    fill_w = bw / w
    cx = (bx0 + bx1) / 2 / w
    corner_white = 0
    for (x, y) in [(2, 2), (w - 12, 2), (2, h - 12), (w - 12, h - 12)]:
        box = rgb.crop((x, y, x + 10, y + 10))
        avg = sum(sum(p) / 3 for p in box.getdata()) / 100
        corner_white += 1 if avg > 238 else 0
    score = 0.0
    score += 3.0 if transparent > 0.1 else 0.0
    score += 1.5 if corner_white >= 3 else 0.0
    score += 2.0 * min(fill_h, 0.9)
    score += 1.0 if 0.40 <= cx <= 0.60 else 0.0
    score -= 2.0 if fill_w > 0.85 else 0.0
    score -= 1.0 if fill_h < 0.45 else 0.0
    score += min(w * h, 1200 * 1800) / (1200 * 1800) * 0.8
    return {'path': path, 'w': w, 'h': h, 'transparent': round(transparent, 3),
            'corner_white': corner_white, 'fill_h': round(fill_h, 2), 'fill_w': round(fill_w, 2),
            'cx': round(cx, 2), 'score': round(score, 2)}

picks = {}
for slug in SLUGS:
    fs = [p for p in glob.glob(os.path.join(SRC, slug + '_*')) if p.lower().endswith(('.png', '.jpg', '.jpeg'))]
    stats = [s for s in (analyze(p) for p in fs) if s]
    stats.sort(key=lambda s: -s['score'])
    picks[slug] = stats
    print(slug, 'top:', [(os.path.basename(s['path']), s['score']) for s in stats[:3]])

json.dump(picks, open(os.path.join(SRC, '_auto_stats.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
json.dump({k: os.path.basename(v[0]['path']) for k, v in picks.items() if v},
          open(os.path.join(SRC, '_auto_picks.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('picked', len([v for v in picks.values() if v]))
