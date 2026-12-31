"""Local-only visual checks. Call from the project root with the source ZIP and a new output path."""
import os, hashlib, json, re, shutil, subprocess, sys, tempfile, zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
EXT = Path('src/client/ext/e11-battleships')
PROJECT = Path.cwd()
BIN = PROJECT / 'node_modules/.bin'
ARCHIVE = Path(sys.argv[1]).resolve()
OUT = Path(sys.argv[2]).resolve()
DIGEST = '106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990'
IDS = 'iowa yamato bismarck richelieu kgv sodak vanguard littorio montana h39'.split()
def digest():
    return hashlib.sha256(ARCHIVE.read_bytes()).hexdigest()
assert digest() == DIGEST and ARCHIVE.stat().st_size == 21972211
z = zipfile.ZipFile(ARCHIVE)
assert z.testzip() is None
OUT.mkdir(parents=True, exist_ok=False)

def read(name):
    return z.read(name).decode('utf-8')
def visual(name):
    return read('src/client/render/' + name + '.ts')
def function(source, name):
    return re.search(r'^function '+name+r'\(.*?^\}', source, re.S|re.M)[0]
def select(source, prefix):
    return next(line for line in source.splitlines() if line.startswith(prefix))
def save(target, text):
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(text, encoding='utf-8')
def call(args, root):
    subprocess.run(args, cwd=root, check=True)

def prepare(root):
    # Apply the review file only to a disposable copy. Never bundle that whole file.
    render = root/'src/client/render'
    base = render/'models_bb.ts'
    save(base, visual('models_bb'))
    diff = HERE.parent/'models_bb.diff'
    call(['git','apply','--check',diff],root)
    call(['git','apply',diff],root)
    revised = base.read_text()
    assert hashlib.sha256(revised.encode()).hexdigest() == 'a2cc88b294723ace0e1c9bde3a591680b1523fb1244d49c6a8fb19c47245ef4a'
    for script in HERE.parent.glob('*.ts'):
        save(root/EXT/script.name,script.read_text())
    # Isolate type checking from the vehicle dependency graph.
    save(render/'boatyard.d.ts',"""
import type {Material} from 'three';
export declare const dockTrimMetal:Material;
export declare function clearTrim(id:string,L:number,z:number,half:number): boolean;
""")
    call([BIN/'tsc','--strict','--skipLibCheck','--isolatedModules','--target','ES2022',
          '--module','ESNext','--moduleResolution','Bundler','--noEmit',
          *sorted((root/EXT).glob('*.ts'))],root)
    for name in ['marinePack','boatyard','plating','quayside','studioBrush','galleryLip','louvre','shipFinish','register']:
        save(render/(name+'.ts'),visual(name))
    kit = visual('kit')
    kit = kit.replace(select(kit,'import { camoTexture'), 'const camoTexture=deckTexture, trackTexture=deckTexture; function deckTexture(){ throw Error("unused texture"); }')
    save(render/'kit.ts',kit)
    src = visual('models_bb_ships')
    naval = visual('models_naval').replace('export function ','function ')
    draws = [select(src,'const deckMin = '),function(src,'level')]
    for ident in IDS:
        lines = [l.split('//')[0] for l in function(src,ident).splitlines()
                 if l.startswith(('  level(c,','  const O1 = ','  funnel(c,'))]
        assert len(lines)>=5 and all(re.fullmatch(r'  (?:level\(c,|const O1 = |funnel\(c,)[^;]+;\s*',l) for l in lines)
        draws.append('function '+ident+'(c){\n'+'\n'.join(lines)+'\n}')
    draws.append("const layouts = {"+','.join(IDS)+"};")
    for label, text in [('before',visual('models_bb')),('after',revised)]:
        # Only the appearance helpers and the pre-selected draw calls enter the fixture.
        code = [l for l in text.splitlines() if 'from \'../ext/e11-battleships/' in l]
        code += [select(text,'const V = '),select(text,'const octPts = ')+'\n'+select(text,'  [[x - a + cf,'),select(text,'const ellipsePts = ')]
        code += ['const BMAT = {',select(text,'  planks: ()'),select(text,'  fit: ()'),'};']
        code += [function(text,n) for n in ['poly','block','rail','house','portholes','funnel','plankTexture']]
        code += [function(naval,'hullGeometry'),function(naval,'rod')]
        code += draws
        apply = text.split('  rememberMid(hull,mid.hull);rememberMid(deck,mid.deck);')[1].split('deck);',1)[0]+'deck);'
        shell = (HERE/'fixture.mjs').read_text().replace('/*DRAW*/', '\n'.join(code)).replace('/*APPLY*/',apply)
        assert not re.search(r'(?i)(shared/|weapon|radar|turret|gunMount|server/)',shell)
        save(render/(label+'.ts'),shell)
    page = read('dev/shipsheet.ts')
    page = page[:page.index('// ?boxes=1')] + page[page.index('const bb ='):]
    page = page.replace(select(page,'import { VEHICLES'), '').replace('const def = VEHICLES[id];','')
    page = page.replace(select(page,'import { createModel'), "import {createModel} from '../src/client/render/after';")
    save(root/'dev/shipsheet.ts',page)
    save(root/'dev/compare.ts',(HERE/'compare.mjs').read_text())
    for entry in ['shipsheet','compare']:
        call([BIN/'esbuild','dev/'+entry+'.ts','--bundle','--target=es2022','--format=esm','--log-level=warning',
              '--outfile='+entry+'.js','--metafile='+entry+'.json'],root)
        meta=json.loads((root/(entry+'.json')).read_text())
        assert not any('/shared/' in k or '/server/' in k or 'models_bb.ts' in k for k in meta['inputs'])
    return {'/dev/shipsheet.html':read('dev/shipsheet.html'),'/dev/shipsheet.ts':(root/'shipsheet.js').read_text(),
            '/compare.html':'<!doctype html><meta charset="utf-8"><script type="module" src="/compare.js"></script>',
            '/compare.js':(root/'compare.js').read_text()}

def run(files):
    errors, rows = [], []
    with sync_playwright() as play:
        browser = play.chromium.launch(executable_path=os.getenv('E11_BROWSER'),headless=True,
            args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width':1800,'height':1100},device_scale_factor=1)
        page.on('pageerror',lambda err:errors.append(str(err)))
        page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
        def serve(route):
            path = route.request.url.removeprefix('http://e11.test').split('?')[0]
            if path not in files:
                return route.abort()
            route.fulfill(body=files[path], content_type='text/html; charset=utf-8' if path.endswith('.html') else 'text/javascript')
        page.route('**/*',serve)
        page.goto('http://e11.test/dev/shipsheet.html?id=iowa')
        assert not errors, errors
        assert page.evaluate('!!window.done && window.sheet.id==="iowa"')
        print('dev/shipsheet.html',page.evaluate('window.sheet'),flush=True)
        page.screenshot(path=OUT/'sheet.png')
        page.set_viewport_size({'width':1920,'height':1560})
        page.goto('http://e11.test/compare.html')
        assert not errors,errors
        for ident in IDS:
            row = page.evaluate('(id)=>window.show(id)',ident)
            assert not errors, errors
            print(row,flush=True)
            rows.append(row)
            page.screenshot(path=OUT/(ident+'.png'))
        browser.close()
    (OUT/'results.json').write_text(json.dumps(rows,indent=2))

with tempfile.TemporaryDirectory(prefix='e11-review-',dir=PROJECT) as tmp:
    run(prepare(Path(tmp)))
assert digest()==DIGEST
print('OK | 10 isolated appearance checks | ZIP unchanged')
