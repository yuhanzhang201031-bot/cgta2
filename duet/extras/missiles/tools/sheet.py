# Contact sheets from rendered PNGs: python3 -I sheet.py <dir> <out.png> <suffix> <cols> [ids...]
import sys, json, os
from PIL import Image, ImageDraw, ImageFont
d, out, suf, cols = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4])
stats = json.load(open(os.path.join(d, 'stats.json')))
ids = sys.argv[5:] or list(stats.keys())
ims = [Image.open(os.path.join(d, f'{i}-{suf}.png')) for i in ids]
w, h = ims[0].size; tw, th = w // 2, h // 2 + 22
rows = (len(ims) + cols - 1) // cols
sheet = Image.new('RGB', (cols * tw, rows * th), (24, 26, 30)); dr = ImageDraw.Draw(sheet)
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13)
except Exception: font = ImageFont.load_default()
for k, (i, im) in enumerate(zip(ids, ims)):
    x, y = (k % cols) * tw, (k // cols) * th
    sheet.paste(im.resize((tw, h // 2), Image.LANCZOS), (x, y))
    s = stats[i]; lab = f"{s['name']}  {s['L']:.2f} m x {s['d']*1000:.0f} mm  {s['near']} tris" + ('  ~' if s['approx'] else '')
    dr.text((x + 6, y + h // 2 + 3), lab, fill=(225, 228, 232), font=font)
sheet.save(out); print(out, sheet.size)
