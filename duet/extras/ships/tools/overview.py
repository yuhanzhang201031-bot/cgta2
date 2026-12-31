import sys, os
from PIL import Image, ImageDraw
src, dst = sys.argv[1], sys.argv[2]; ids = sys.argv[3:]
W = 1000; rows = []
for i in ids:
    for v in ['side', 'top', 'proxy-side']:
        p = f'{src}/{i}.{v}.ppm'
        if not os.path.exists(p): continue
        im = Image.open(p); im = im.resize((W, int(im.height * W / im.width)))
        d = ImageDraw.Draw(im); d.text((4, 2), f'{i} {v}', fill=(0, 0, 0)); rows.append(im)
H = sum(r.height for r in rows); out = Image.new('RGB', (W, H)); y = 0
for r in rows: out.paste(r, (0, y)); y += r.height
out.save(dst, quality=85)
