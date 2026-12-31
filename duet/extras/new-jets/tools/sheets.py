"""Builds the preview contact sheets from tools/render.mjs output.
Usage: python3 -I tools/sheets.py <renderDir> <outDir>"""
import sys, json, os
from PIL import Image, ImageDraw, ImageFont
src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
F = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'
f28, f20, f16 = (ImageFont.truetype(F, s) for s in (28, 20, 16))
stats = json.load(open(f'{src}/stats.json'))
BG, INK, DIM = (16, 19, 20), (232, 228, 212), (170, 180, 176)
# per jet: 6 views
names = {'hero': '前侧', 'side': '侧视', 'top': '俯视', 'rear': '后侧', 'front': '正面', 'below': '仰视'}
for s in stats:
    id = s['id']; tw, th = 600, 373
    sh = Image.new('RGB', (tw * 3 + 40, th * 2 + 150), BG); d = ImageDraw.Draw(sh)
    d.text((16, 14), f"{s['nameZh']}  {s['name']}", font=f28, fill=INK)
    b, r = s['built'], s['real']
    d.text((16, 56), f"近景 {s['trisNear']:,} 面 · 远景 {s['trisFar']:,} 面 · 建模尺寸 长 {b['length']} 米（含空速管）/ 翼展 {b['span']} / 高 {b['height']}  ·  真机 长 {r['L']} / 翼展 {r['span']} / 高 {r['h']}", font=f16, fill=DIM)
    for i, v in enumerate(['hero', 'side', 'top', 'rear', 'front', 'below']):
        im = Image.open(f'{src}/{id}-{v}.png').resize((tw, th), Image.LANCZOS)
        x, y = 10 + (i % 3) * (tw + 10), 90 + (i // 3) * (th + 26)
        sh.paste(im, (x, y + 22)); d.text((x, y), names[v], font=f16, fill=DIM)
    sh.save(f'{out}/{id}.png', optimize=True)
# overview: hero of all 10
tw, th, cols = 540, 336, 5
ov = Image.new('RGB', (cols * (tw + 10) + 10, 2 * (th + 40) + 70), BG); d = ImageDraw.Draw(ov)
d.text((14, 16), '钢铁前线 · 10 架新增喷气机外形（离线软件渲染预览）', font=f28, fill=INK)
for k, s in enumerate(stats):
    im = Image.open(f"{src}/{s['id']}-hero.png").resize((tw, th), Image.LANCZOS)
    x, y = 10 + (k % cols) * (tw + 10), 64 + (k // cols) * (th + 40)
    ov.paste(im, (x, y + 30)); d.text((x, y + 4), f"{k + 1}. {s['nameZh']}  {s['name']}", font=f20, fill=INK)
ov.save(f'{out}/总览-前侧视角.png', optimize=True)
# planform comparison at a common scale (top views are each fitted, so rescale by span)
tw2 = 340
pl = Image.new('RGB', (cols * (tw2 + 10) + 10, 2 * (tw2 + 50) + 60), BG); d = ImageDraw.Draw(pl)
d.text((14, 14), '俯视外形对比（各自缩放到画面，标注真实翼展）', font=f20, fill=INK)
for k, s in enumerate(stats):
    im = Image.open(f"{src}/{s['id']}-top.png"); w, h = im.size; c = min(w, h)
    im = im.crop(((w - c) // 2, (h - c) // 2, (w + c) // 2, (h + c) // 2)).resize((tw2, tw2), Image.LANCZOS)
    x, y = 10 + (k % cols) * (tw2 + 10), 50 + (k // cols) * (tw2 + 50)
    pl.paste(im, (x, y + 26)); d.text((x, y + 2), f"{s['nameZh']} · 翼展 {s['real']['span']} 米", font=f16, fill=DIM)
pl.save(f'{out}/总览-俯视外形.png', optimize=True)
