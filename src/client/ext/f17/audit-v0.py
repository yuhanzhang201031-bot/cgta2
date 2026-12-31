"""Offline, read-only v0 art identifier check. Does not evaluate any project source."""
import sys, re, zipfile, hashlib, json, os
p=sys.argv[1]
assert os.path.getsize(p)==21972211
with open(p,'rb') as f: digest=hashlib.sha256(f.read()).hexdigest()
assert digest=="106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990"
z=zipfile.ZipFile(p)
n=[a for a in z.namelist() if not a.endswith('/')]
assert len(n)==974 and len(z.namelist())-len(n)==44
paths=[a for a in n if re.match(r'src/client/(?:formalAirLooks|flightRoster|heavyCatalog|heritageCatalog|localAirSeries|restoredJets|airViewArt)\.ts$|src/client/render/(?:models_air|models_modern|models|heritageArt|heavyEast|heavyWest|practiceExterior|ownershipPlate|airStudyMesh|heronSculpt|practiceTailPaint|airFinish|galleryCabinSpecs|rotorPaint|liveryArt|skins|t4Art|airkit)\.ts$|src/client/ext/(?:coldwar|newjets)/.*\.(?:js|ts)$|src/client/lang/|src/shared/(?:vehicles|skins|liveries)\.ts$|public/exhibits/',a)]
groups=[
 ('yak6',r'(?:yak|jak|iak|як|雅克)@6|crib|nbb'),
 ('shche2',r'(?:shch?e?|shtche|sche|shche|shcherbakov|щ|ще|谢|谢切|谢尔巴科夫)@2|(?:ts|тс)@1'),
 ('il12',r'(?:il|ил|伊尔)@12|coach'),
 ('tu70',r'(?:tu|ту|图)@70|cart'),
 ('yak12',r'(?:yak|jak|iak|як|雅克)@12|creek'),
 ('su12',r'(?:su|су|苏)@12|sukhoi@rk|苏霍伊@rk'),
 ('an2',r'(?:安|an|ан)@2|colt|(?:运|y)@5'),
 ('be8',r'(?:be|бе|别|贝)@8|mole')
]
def entries():
    for a in n:
        yield 'path',a
    for a in paths:
        if not a.endswith('.webp'):
            yield a,z.read(a).decode('utf8','ignore')
checks=[(key,re.compile(r'(?i)(?<![a-zа-я0-9])(?:'+exp.replace('@',r'[ .‐‑–—_-]*')+r')(?![a-zа-я0-9])')) for key,exp in groups]
hits={key:[] for key,_ in checks}
for path,text in entries():
    for key,exp in checks:
        for m in exp.finditer(text):hits[key].append([path,m.group(0)])
print(json.dumps({'v0_sha256':digest,'files':len(n),'selected':paths,'identifiers':hits},ensure_ascii=False,indent=2))
