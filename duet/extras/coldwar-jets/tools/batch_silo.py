import sys, subprocess
from PIL import Image, ImageDraw
exp = sys.argv[1]; only = sys.argv[2:]
for l in open('crops.txt'):
    p = l.split()
    if not p: continue
    jid, src = p[0], p[1]
    if only and jid not in only: continue
    x0, y0, x1, y1 = map(int, p[2:6]); opts = p[6:]
    im = Image.open(src).convert('RGB'); d = ImageDraw.Draw(im)
    for o in opts:
        if o.startswith('erase:'):
            d.rectangle(tuple(map(int, o[6:].split(','))), fill=(255, 255, 255))
    im.crop((x0, y0, x1, y1)).save(f'{jid}-side.png')
    a = ['python3', '/home/user/work/cw-tools/silo.py', exp, jid, f'{jid}-side.png', f'{jid}-cmp.png', jid, '--dilate=' + next((o[3:] for o in opts if o.startswith('dil')), '1'), '--prof', '--fin']
    if 'flip' in opts: a.append('--flip')
    if 'gear' not in opts: a += ['--gearup', '--clipbottom']
    out = subprocess.run(a, capture_output=True, text=True).stdout
    open(f'{jid}-prof.txt', 'w').write(out); print(out.splitlines()[0] if out else jid + ' ERR')
