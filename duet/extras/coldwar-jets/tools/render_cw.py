"""GL previews for the Cold War jets: game builder + airframe-detail shader (real GLSL), sun + sky lighting.
usage: xvfb-run -a python3 render_cw.py <export dir> <out dir> [id ...]"""
import json, os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import render as R0

def cams(meta):
    lo, hi = np.array(meta['box'][0]), np.array(meta['box'][1])
    c = (lo + hi) / 2; ext = hi - lo; L = ext[2]; span = ext[0]
    d = max(L, span)
    zN = hi[2]
    can = meta['spec'].get('canopy', {}); cz = meta['spec']['L'] / 2 - (can.get('zf0', 3) + can.get('zf1', 5)) / 2
    return [
        ('hero', (-d * .95, d * .42, c[2] + d * .75), c, 30),
        ('rear', (d * .9, d * .35, c[2] - d * .8), c, 30),
        ('side', (-d * 3.2, c[1] + .2, c[2]), c, 19),
        ('top', (0.001, d * 2.0, c[2]), c, 30),
        ('nose', (-4.2, 1.9, cz + 4.5), (0, .3, cz - .6), 38),
    ]

def main():
    exp, out = sys.argv[1], sys.argv[2]; ids = sys.argv[3:]
    os.makedirs(out, exist_ok=True)
    idx = json.load(open(os.path.join(exp, 'index.json')))
    r = R0.Renderer(1400, 875)
    for jid, meta in idx.items():
        if ids and jid not in ids: continue
        r.load(exp, jid, meta); r.set_uniforms(r.meta['detail']['params'], {})
        only = os.environ.get('VIEWS', '').split(',') if os.environ.get('VIEWS') else None
        for name, eye, tgt, fov in cams(r.meta):
            if only and name not in only: continue
            up_fix = name == 'top'
            if up_fix:  # look straight down with nose up the image
                eye = (tgt[0], eye[1], tgt[2] + .001)
            img, _ = r.render(np.array(eye, float), np.array(tgt, float), fov, True)
            if up_fix:
                rot = img.rotate(90, expand=True); k = min(img.width / rot.width, img.height / rot.height)
                rot = rot.resize((int(rot.width * k), int(rot.height * k)))
                bg = Image.new('RGB', img.size, img.getpixel((2, 2))); bg.paste(rot, ((img.width - rot.width) // 2, 0)); img = bg
            img.save(os.path.join(out, f'{jid}-{name}.png'))
        print(jid, flush=True)

if __name__ == '__main__':
    main()
