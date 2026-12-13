"""盖亚/罗索/银河三组形态总览。"""
from PIL import Image, ImageDraw

items = [
    ('盖亚V1', 'ultra_gaia'), ('盖亚V2', 'ultra_gaia_v2'), ('盖亚SV', 'ultra_gaia_sv'),
    ('阿古茹V1', 'ultra_agul'), ('阿古茹V2', 'ultra_agul2'), ('SV+阿古茹V2', 'ultra_gaia_agul_sv'),
    ('罗索', 'ultra_rosso'), ('布鲁', 'ultra_blu'), ('罗索+布鲁', 'ultra_rosso_blu'), ('罗布', 'ultra_ruebe'),
    ('银河', 'ultra_ginga'), ('维克特利', 'ultra_victory'),
    ('银河+维克特利', 'ultra_ginga_victory_duo'), ('银河维克特利', 'ultra_ginga_victory'),
]
TH, PAD, COLS = 230, 6, 7
rows = (len(items) + COLS - 1) // COLS
sheet = Image.new('RGB', (COLS * (TH + PAD) + PAD, rows * (TH + 24 + PAD) + PAD), (12, 14, 20))
d = ImageDraw.Draw(sheet)
for i, (label, f) in enumerate(items):
    im = Image.open(rf'D:\ultraroglike\assets\art\{f}.png').convert('RGB').resize((TH, TH), Image.NEAREST)
    x = PAD + (i % COLS) * (TH + PAD)
    y = PAD + (i // COLS) * (TH + 24 + PAD)
    sheet.paste(im, (x, y))
    d.text((x + 2, y + TH + 4), label, fill=(240, 214, 140))
sheet.save(r'D:\ultraroglike\proto-team-sheet.png')
print(sheet.size)
