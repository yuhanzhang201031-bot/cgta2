import sys, os, glob
from PIL import Image, ImageDraw
B, A, out = sys.argv[1], sys.argv[2], sys.argv[3]
ids = sorted({os.path.basename(f).split('.')[0] for f in glob.glob(A + '/*.side.ppm')})
def lab(im, t):
    d = ImageDraw.Draw(im); d.rectangle((0, 0, 8 * len(t) + 10, 16), fill=(255, 255, 255)); d.text((4, 2), t, fill=(0, 0, 0)); return im
for i in ids:
    W = 1200
    def L(dir, v, w=W):
        im = Image.open(f'{dir}/{i}.{v}.ppm'); return im.resize((w, int(im.height * w / im.width)))
    rows = [lab(L(A, 'side'), f'{i} close model (reference)'), lab(L(B, 'proxy-side'), 'BEFORE horizon proxy'), lab(L(A, 'proxy-side'), 'AFTER horizon proxy')]
    q = [lab(L(B, 'proxy-bowq', 600), 'BEFORE proxy, bow quarter'), lab(L(A, 'proxy-bowq', 600), 'AFTER proxy, bow quarter')]
    H = sum(r.height for r in rows) + q[0].height
    o = Image.new('RGB', (W, H), (255, 255, 255)); y = 0
    for r in rows: o.paste(r, (0, y)); y += r.height
    o.paste(q[0], (0, y)); o.paste(q[1], (600, y))
    o.save(f'{out}/{i}.jpg', quality=85)
print(len(ids))
