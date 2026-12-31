#!/usr/bin/env python3
"""Re-create the optimised exhibit pages from the ORIGINAL V143 exhibits folder.

  python3 optimize_exhibits.py <original V143 exhibits dir> <output exhibits dir>

All changes are lossless: same vertices, same triangles, same draw order, same SVG markup;
only the storage format changes (welded/fixed-point mesh data, 16-bit indices where they fit,
DEFLATE + a small built-in inflater so the pages still open from file:// with no network).
archive.html is copied unchanged.
"""
import os, shutil, subprocess, sys

here = os.path.dirname(os.path.abspath(__file__))
src, dst = sys.argv[1], sys.argv[2]
os.makedirs(os.path.join(dst, 'models'), exist_ok=True)
py = [sys.executable, '-I']
shutil.copyfile(os.path.join(src, 'archive.html'), os.path.join(dst, 'archive.html'))
for name in ('me262.html', 'f4c.html'):
    subprocess.check_call(py + [os.path.join(here, 'opt_meshpage.py'), os.path.join(src, name), os.path.join(dst, name)])
glb = [
    ('j5.html', 'data',
     "let raw=Uint8Array.from(atob(document.getElementById('data').textContent.trim()),v=>v.charCodeAt(0)),",
     "let raw=sh_unpack(document.getElementById('data')),"),
    ('britannia.html', 'model',
     "const st=atob(document.querySelector('#model').textContent.trim()),bytes=Uint8Array.from(st,x=>x.charCodeAt(0)),",
     "const bytes=sh_unpack(document.querySelector('#model')),"),
]
for name, sid, old, new in glb:
    subprocess.check_call(py + [os.path.join(here, 'opt_glbpage.py'), os.path.join(src, 'models', name),
                                os.path.join(dst, 'models', name), sid, old, new])
subprocess.check_call(py + [os.path.join(here, 'opt_misc.py'), os.path.join(src, 'models'), os.path.join(dst, 'models')])
