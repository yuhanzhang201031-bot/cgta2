"""Optional isolated E9 WebGL comparison. No game server or site is started."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
from urllib.parse import urlparse
import zipfile
from playwright.sync_api import sync_playwright

here = Path(__file__).resolve().parent
root = here.parents[3]
entry = 'src/client/ext/newjets/buildJet.js'
ap = argparse.ArgumentParser()
ap.add_argument('original', type=Path, help='Original v0 ZIP, read only')
ap.add_argument('output', type=Path, help='Use a fresh directory outside the project')
ap.add_argument('--browser', type=Path, help='Optional Chromium executable')
ap.add_argument('--batch', type=int, choices=range(1, 7))
args = ap.parse_args()
with args.original.open('rb') as src:
    digest = hashlib.sha256(src.read()).hexdigest()
if digest != json.loads((here/'sources.json').read_text('utf8'))['source']['sha256']:
    raise SystemExit('Not the selected original v0 ZIP')
with zipfile.ZipFile(args.original) as archive:
    original_entry = archive.read(entry)
if (root/entry).read_bytes() == original_entry:
    raise SystemExit('Apply the reviewed diff to your isolated v0 copy first')
out = args.output.resolve()
out.mkdir(exist_ok=False, parents=True)
html = """<!doctype html><meta charset="utf-8">
<script type="importmap">
{"imports":{"three":"/node_modules/three/build/three.module.js",
"three/examples/":"/node_modules/three/examples/",
"three/addons/":"/node_modules/three/examples/jsm/"}}
</script><script type="module" src="/render.js"></script>"""
allow = ('node_modules/three/', 'src/client/ext/newjets/', 'src/client/ext/coldwar/',
         'src/client/ext/airframe/', 'src/client/ext/e9-coldwar/')

def serve(route):
    u = urlparse(route.request.url)
    rel = u.path.lstrip('/')
    if u.hostname != 'e9.local' or '..' in rel or chr(92) in rel:
        return route.abort()
    if not rel:
        return route.fulfill(status=200, content_type='text/html', body=html)
    if rel == 'render.js':
        body = (here/'plates.js').read_bytes()
    elif rel == 'src/client/ext/newjets/v0.js':
        body = original_entry
    elif rel.startswith(allow) and rel.endswith('.js'):
        body = (root/rel).read_bytes()
    else:
        return route.abort()
    return route.fulfill(status=200, content_type='text/javascript', body=body)

with sync_playwright() as playwright:
    for batch in ([args.batch] if args.batch else range(1, 7)):
        settings = dict(headless=True, args=['--use-gl=angle','--use-angle=swiftshader'])
        if args.browser:
            settings['executable_path'] = str(args.browser)
        browser = playwright.chromium.launch(**settings)
        page = browser.new_page()
        page.route('**/*', serve)
        page.goto('http://e9.local/')
        page.wait_for_function('window.ready===true', timeout=90000)
        ids = page.evaluate('window.ids')
        for ix in range((batch-1)*5, batch*5):
            name = f'{ix+1:02}_{ids[ix]}'
            r = page.evaluate('ix=>window.run(ix)', ix)
            s = r['stats']
            if any(s['webgl']) or not s['skin'] or not all(n[0] for n in s['diff']):
                raise RuntimeError(str(s))
            (out/(name+'.webp')).write_bytes(base64.b64decode(r['sheet']))
            if r.get('strip'):
                (out/f'LOD_{batch:02}.webp').write_bytes(base64.b64decode(r['strip']))
            (out/(name+'.json')).write_text(json.dumps(s), 'utf8')
            print(name, flush=True)
        browser.close()
