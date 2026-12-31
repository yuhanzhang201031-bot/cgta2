# Combine per-view renders into one review sheet per ship: side, top, then bowq/sternq/close/deck, front/rear, far/proxy.
import sys, os, glob
from PIL import Image, ImageDraw
src, dst = sys.argv[1], sys.argv[2]
os.makedirs(dst, exist_ok=True)
ids = sorted({os.path.basename(f).split('.')[0] for f in glob.glob(src + '/*.side.ppm')})
if len(sys.argv) > 3: ids = sys.argv[3:]
for i in ids:
    def L(n):
        p = f'{src}/{i}.{n}.ppm'
        return Image.open(p) if os.path.exists(p) else None
    side, top = L('side'), L('top')
    row = [L('bowq'), L('sternq')]; row2 = [L('close'), L('deck')]
    fr = [L('front'), L('rear')]
    far, prox = L('far-side'), L('proxy-side')
    W = 1600
    H = side.height + top.height + 520 * 2 + (far.height if far else 0) + (prox.height if prox else 0) + 30
    im = Image.new('RGB', (W, H), (40, 44, 50)); d = ImageDraw.Draw(im)
    y = 0
    im.paste(side, (0, y)); d.text((6, y + 4), f'{i} near side', fill=(0, 0, 0)); y += side.height
    im.paste(top, (0, y)); y += top.height
    x = 0
    for t in row: im.paste(t, (x, y)); x += 800
    y += 520; x = 0
    for t in row2: im.paste(t.resize((600, 390)), (x, y)); x += 600
    for t in fr: im.paste(t.resize((200, 260)), (x, y)); x += 200
    y += 520 - 130
    if far: im.paste(far, (0, y)); d.text((6, y + 4), 'far LOD', fill=(0, 0, 0)); y += far.height
    if prox: im.paste(prox, (0, y)); d.text((6, y + 4), 'horizon proxy', fill=(0, 0, 0)); y += prox.height
    im = im.crop((0, 0, W, y))
    im.save(f'{dst}/{i}.jpg', quality=88)
print(len(ids))
