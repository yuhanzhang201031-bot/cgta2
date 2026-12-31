"""Read only the catalogues, display geometry signatures and archive names. Never import the game."""
from pathlib import Path
import zipfile,sys,re,hashlib,json
path=Path(sys.argv[1])
assert path.stat().st_size==21972211
digest=hashlib.sha256(path.read_bytes()).hexdigest()
assert digest=="106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990"
z=zipfile.ZipFile(path)
names=z.namelist()
assert [sum(not t.is_dir() for t in z.infolist()),sum(t.is_dir() for t in z.infolist())]==[974,44]
def read(k):return z.read(k).decode('utf8')
folders=['src/client/ext/newjets/','src/client/ext/coldwar/','dev/scenery-counter/','public/exhibits/','src/client/lang/']
files=['src/client/'+x+'.ts' for x in ['formalAirLooks','flightRoster','restoredJets','heritageCatalog','heavyCatalog','lobbyExhibit','airViewArt','privateSkin','rotorCraft','displayFormation']]
files += ['src/client/render/'+x+'.ts' for x in ['models_air','models','airFinish','airkit','heritageArt','heavyEast','heavyWest','heronSculpt','galleryCabinSpecs','standins','airStudyMesh','practiceExterior','liveryArt','skins','register','practiceTailPaint','b1aPortrait','galleryCabinNewJets','galleryCabinColdWar']]
files.append("src/client/deck/ornament.ts")
files+= [k for k in names if any(k.startswith(s) for s in folders) and k.endswith(('.ts','.js','.html','.json')) and (not k.startswith('dev/') or 'aircraft' in k)]

aliases=[["Ryan NYP",1927,["ryannyp","nyp","spiritofstlouis","spiritofsaintlouis","nx211","圣路易斯精神","圣路易精神","圣路易斯之魂","林白","ライアンNYP"]],["Dornier Do X",1929,["dornierdox","dox","多尼尔X","多尼尔DoX","ドルニエDoX","d1929"]],["Handley Page H.P.42",1930,["hp42","hp45","handleypage42","hannibal","heracles","汉德利佩奇","汉尼拔","ハンドレページ"]],["Macchi M.C.72",1931,["mc72","macchic72","macchi72","马基72","马基MC72","マッキMC72"]],["Gee Bee R-1",1932,["geebee","granville","super sportster","格兰维尔","吉比R1","ジービー","nr2100"]],["Beechcraft Model 17 Staggerwing",1932,["staggerwing","beech17","beechcraft17","beechmodel17","beechcraftmodel17","d17s","17r","比奇17","比奇歪翼","スタッガーウィング"]],["de Havilland DH.88 Comet",1934,["dh88","cometracer","gacss","gacsr","gacsp","grosvenorhouse","彗星赛车","德哈维兰彗星","デハビランドコメット"]],["Lockheed Model 10 Electra",1934,["lockheed10","lockheedmodel10","electra","l10e","nr16020","洛克希德10","伊莱克特拉","エレクトラ","洛克希德电星"]]]
# Keep separators flexible within names but require token boundaries.
def pattern(s):
    return re.compile(r'(?<![0-9a-z])'+r'[ _·.‐‑–—/\-]*'.join(c for c in s if c.isalnum())+r'(?![0-9a-z])',re.I)
evidence={}
for path in files:
    s=read(path)
    if path.endswith('html'):
        # Embedded textures aren't identifiers. Check the document title and
        # textual fields, removing long binary runs.
        s=re.sub(r'[A-Za-z0-9+/=]{160,}',' ',s)
    evidence[path]=s
evidence['ZIP entries']='\n'.join(names)
out={'source':digest,'files':974,'directories':44,'art_files_checked':len(files),
     'archive_mesh_paths':[n for n in names if n.lower().endswith(('.obj','.glb','.gltf','.fbx','.dae','.ac','.blend','.stl'))],
     'read_list':sorted(files),'checks':{}}
for k,year,extra in aliases:
    hits={}
    for alias in [k]+extra:
        rx=pattern(alias)
        found=[name for name,s in evidence.items() if rx.search(s)]
        if found:hits[alias]=found
    out['checks'][k]={'year':year,'aliases':extra,'token_candidates':hits}
out['exhibit_titles']={p:re.findall(r'<title>(.*?)</title>',s) for p,s in evidence.items() if p.endswith('.html')}
out['air_spec_keys']=re.findall(r'const\s+(\w+)\s*:\s*AirSpec',evidence['src/client/render/models_air.ts'])
print(json.dumps(out,ensure_ascii=False,indent=2))

