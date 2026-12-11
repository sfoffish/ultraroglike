from PIL import Image, ImageFilter
import numpy as np
from collections import deque

def key_black_composite(src, bg_path, out):
    im = Image.open(src).convert('RGB')
    bg = Image.open(bg_path).convert('RGB')
    # cover resize background
    w, h = im.size
    br = max(w / bg.width, h / bg.height)
    bg = bg.resize((int(bg.width * br + 0.5), int(bg.height * br + 0.5)), Image.LANCZOS)
    x = (bg.width - w) // 2
    y = (bg.height - h) // 2
    bg = bg.crop((x, y, x + w, y + h))

    arr = np.asarray(im).astype(np.int16)
    dark = arr.max(axis=2) < 32
    visited = np.zeros(dark.shape, dtype=bool)
    dq = deque()
    for yy in range(h):
        for xx in (0, w - 1):
            if dark[yy, xx] and not visited[yy, xx]:
                visited[yy, xx] = True
                dq.append((yy, xx))
    for xx in range(w):
        for yy in (0, h - 1):
            if dark[yy, xx] and not visited[yy, xx]:
                visited[yy, xx] = True
                dq.append((yy, xx))
    while dq:
        yy, xx = dq.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = yy + dy, xx + dx
            if 0 <= ny < h and 0 <= nx < w and dark[ny, nx] and not visited[ny, nx]:
                visited[ny, nx] = True
                dq.append((ny, nx))

    alpha = np.where(visited, 0, 255).astype(np.uint8)
    alpha_img = Image.fromarray(alpha).filter(ImageFilter.GaussianBlur(1))
    fg = im.convert('RGBA')
    fg.putalpha(alpha_img)
    comp = Image.alpha_composite(bg.convert('RGBA'), fg)

    r = 900 / 480
    cw, ch = comp.size
    if cw / ch > r:
        nw = int(ch * r)
        xx = (cw - nw) // 2
        comp = comp.crop((xx, 0, xx + nw, ch))
    else:
        nh = int(cw / r)
        yy = (ch - nh) // 2
        comp = comp.crop((0, yy, cw, yy + nh))
    comp = comp.resize((900, 480), Image.LANCZOS).convert('RGB')
    comp.save(out)

key_black_composite(r'D:\ultraroglike\assets\ref\eagle_alpha.jpg', r'D:\ultraroglike\assets\bg\hangar.jpg', r'D:\ultraroglike\assets\art_hd\eagle_alpha.png')
key_black_composite(r'D:\ultraroglike\assets\ref\sperio.jpg', r'D:\ultraroglike\assets\bg\hangar.jpg', r'D:\ultraroglike\assets\art_hd\sperio.png')
key_black_composite(r'D:\ultraroglike\assets\ref\eagle_b.jpg', r'D:\ultraroglike\assets\bg\battle.jpg', r'D:\ultraroglike\assets\art_hd\eagle.png')
print('composited')
