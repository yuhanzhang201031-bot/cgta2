#!/usr/bin/env python3
"""Rebuild "Steel Horizon Offline.html" from the pieces in game/.

  python3 build.py            -> writes ../Steel Horizon Offline.html
  python3 build.py --check    -> also checks that the unpatched pieces rebuild V143 byte for byte

game/bundle.original.min.js is the original V143 compiled script (Vite/esbuild output,
three.js r186 inlined). The original TypeScript sources were not in the package, so fixes
are kept as small, reviewable text patches in game/patches/: each pair (old, new) must match
exactly once, which makes a patch fail loudly instead of applying to the wrong place.
"""
import glob, hashlib, importlib.util, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.join(HERE, 'game')
OUT = os.path.join(HERE, '..', 'Steel Horizon Offline.html')
V143_SHA256 = '5835a8b3545587fae4bddf851137a7d098556ec8300927773721e8a9aba4ce23'


def read(name):
    with open(os.path.join(GAME, name), encoding='utf-8') as f:
        return f.read()


def assemble(js):
    sk = read('skeleton.html')
    assert sk.count('/*STYLE*/') == 1 and sk.count('/*BUNDLE*/') == 1
    return sk.replace('/*STYLE*/', read('style.css')).replace('/*BUNDLE*/', js)


def patched_bundle():
    js = read('bundle.original.min.js')
    for path in sorted(glob.glob(os.path.join(GAME, 'patches', 'p*.py'))):
        spec = importlib.util.spec_from_file_location('patch', path)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        for old, new in mod.PATCHES:
            n = js.count(old)
            if n != 1:
                sys.exit('%s: expected 1 match, found %d: %r' % (os.path.basename(path), n, old[:80]))
            js = js.replace(old, new)
        print('applied', os.path.basename(path), '(%d edits)' % len(mod.PATCHES))
    return js


if __name__ == '__main__':
    if '--check' in sys.argv:
        orig = hashlib.sha256(assemble(read('bundle.original.min.js')).encode('utf-8')).hexdigest()
        print('unpatched rebuild matches V143:', orig == V143_SHA256)
        if orig != V143_SHA256:
            sys.exit(1)
    html = assemble(patched_bundle()).encode('utf-8')
    with open(OUT, 'wb') as f:
        f.write(html)
    print('wrote', os.path.normpath(OUT), len(html), 'bytes, sha256', hashlib.sha256(html).hexdigest())
