from pathlib import Path
from fontTools.ttLib import TTFont,TTCollection
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
from PIL import Image
import json,base64,hashlib,zipfile,os
P=Path(__file__).resolve().parent;ROOT=P.parent
def sha(b):return hashlib.sha256(b).hexdigest()
packs=[(ROOT/'PA-81-title-art/PA81-和平之翼英文斜体静态标题美术.zip','3bf27dc379d6f92b567cff5f593a3b8b7a2503f8e557bf0126a1a6c8897f1aba'),(ROOT/'PA-1231-responsive-title/PA-140-海岬标题自适应静态美术.zip','b6e27df809723295f9693ae1a75c53029a72c3a8d31e391abb9d9c3909226cc8'),(ROOT/'PA-1231-ui.zip','dcd51c2a360b544952aa967825d5a3680091260a03b546c1c77b5318853113ee')]
expect={'assets/coast.jpg':'da6f4477cbeec8b5e4138b1b24f261af063b087c4b080c93ecaf9c8ce3a4ff98','assets/city.jpg':'ed381cff0010144fec63721bdfc6d7730c8e4b87ff66cd42738bbcce8b0368f7'}
# Exact existing image hashes, no generated substitute.
manifest={'source_archives':[],'source_files':{},'fonts':{},'scope':'Existing verified CC0/attributed civilian render inputs; original static typography and editorial navigation only.'}
def put(name,b):
 p=P/name;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
for p,h in packs:
 if p.exists():
  assert sha(p.read_bytes())==h
  with zipfile.ZipFile(p) as z:assert z.testzip() is None
 manifest['source_archives'].append({'archive':p.name,'SHA256':h,'available_to_prepare':p.exists()})
if packs[0][0].exists():
 with zipfile.ZipFile(packs[0][0]) as z:
  for m in list(expect)+['fonts/Jost_400Regular.ttf','fonts/Jost_700Bold_Italic.ttf','fonts/OFL.txt']:
   b=z.read(m);put(m,b)
  for m in z.namelist():
   if m.startswith('credits/') and not m.endswith('/'):put(m,z.read(m))
  put('credits/PA81-sources.json',z.read('sources.json'))
  put('credits/PA81-original.md',z.read('README.md'))
if packs[1][0].exists():
 with zipfile.ZipFile(packs[1][0]) as z:assert z.read('assets/coast.jpg')==(P/'assets/coast.jpg').read_bytes()
for m,h in expect.items():
 b=(P/m).read_bytes();assert sha(b)==h;manifest['source_files'][m]={'sha256':h,'dimensions':Image.open(P/m).size}
F={}
letters='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 /·—-:'
han='风景选集作品说明收起海岬暮光雨夜街景静态美术原图许可详见随附文档选择视觉景观这是独立展示切换场景'
def addfont(key,f,chars,name,license):
 gs=f.getGlyphSet();cm=f.getBestCmap();units=f['head'].unitsPerEm;mt=f['hmtx'].metrics;glyphs={}
 for c in sorted(set(chars)):
  nm=cm[ord(c)];p=SVGPathPen(gs);gs[nm].draw(p);b=BoundsPen(gs);gs[nm].draw(b)
  glyphs[c]={'d':p.getCommands(),'bounds':b.bounds,'advance':mt[nm][0]}
 F[key]={'units':units,'glyphs':glyphs}
 manifest['fonts'][key]={'name':name,'license':license,'glyph_count':len(glyphs)}
for key,n in [('title','Jost_700Bold_Italic.ttf'),('latin','Jost_400Regular.ttf')]:
 f=TTFont(P/'fonts'/n);addfont(key,f,letters,n,'SIL OFL 1.1')
 manifest['fonts'][key]['source_sha256']=sha((P/'fonts'/n).read_bytes())
noto=Path(os.environ.get('NotoSansCJK', '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'))
c=TTCollection(noto)
cn=next(f for f in c.fonts if f['name'].getDebugName(1)=='Noto Sans CJK SC')
addfont('cn',cn,han,'Noto Sans CJK SC Regular','SIL OFL 1.1')
manifest['fonts']['cn']['source_sha256']=sha(noto.read_bytes())
manifest['fonts']['cn']['upstream']='https://github.com/notofonts/noto-cjk'
manifest['fonts']['cn']['note']='Outline paths only, no TTC or modified font binary distributed.'
copyright=Path('/usr/share/doc/fonts-noto-cjk/copyright')
if copyright.exists():put('fonts/Noto-CJK-Debian-copyright.txt',copyright.read_bytes())
images={}
for k in ['coast','city']:
 p=P/'assets'/f'{k}.jpg';im=Image.open(p)
 images[k]={'w':im.width,'h':im.height,'uri':'data:image/jpeg;base64,'+base64.b64encode(p.read_bytes()).decode()}
(P/'data.js').write_text('/* Reused exact original render bytes and OFL glyph outlines only. */\n(function(g){const data='+json.dumps({'font':F,'image':images},ensure_ascii=False,separators=(',',':'))+';if(typeof module==="object"&&module.exports)module.exports=data;else g.EntryData=data;})(globalThis);\n')
(P/'source-proof.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2))
print('fonts glyphs',[(k,len(v['glyphs'])) for k,v in F.items()])
