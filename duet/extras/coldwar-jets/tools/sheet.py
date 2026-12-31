import sys
from PIL import Image
out, ids = sys.argv[1], sys.argv[2:]
W, H = 700, 330
o = Image.new('RGB', (2 * W, ((len(ids) + 1) // 2) * H), 'white')
for k, j in enumerate(ids):
    im = Image.open(f'{j}-cmp.png'); im.thumbnail((W, H)); o.paste(im, ((k % 2) * W, (k // 2) * H))
o.save(out, quality=85)
