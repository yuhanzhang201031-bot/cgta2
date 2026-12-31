"""Inspect v0 art references only, without unpacking or importing the archive."""
from hashlib import sha256
from pathlib import Path
import re
import sys
import zipfile

path = Path(sys.argv[1])
with path.open('rb') as source:
    digest = sha256()
    for block in iter(lambda: source.read(262144), b''):
        digest.update(block)
assert digest.hexdigest() == '106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990'
assert path.stat().st_size == 21972211
z = zipfile.ZipFile(path)
fs = [n for n in z.namelist() if not n.endswith('/')]
assert (len(fs), len(z.namelist()) - len(fs)) == (974, 44)
catalogs = ['src/client/' + n + '.ts' for n in
            ('formalAirLooks','restoredJets','heritageCatalog','heavyCatalog','flightRoster')]
catalogs += ['src/client/lang/' + n + '.ts' for n in ('data_zh','data_ja','zh','en','ja')]
art = ['src/client/render/' + n + '.ts' for n in
       ('models_air','airStudyMesh','airframeSkin','heritageArt','heavyEast','heavyWest',
        'airkit','register','skins','liveryArt','standins','galleryCabinNewJets','galleryCabinColdWar')]
art += [n for n in fs if re.match(r'src/client/ext/(newjets|coldwar)/(?!bay|gear|panel)[^/]+[.]js$', n)]
alias = re.compile(
    r'(?<![a-z])(?:[xх][ _‐‑–—-]?(?:32|35)[abc]?|(?:yak(?:ovlev)?|як(?:овлев)?|雅克|雅科夫列夫|ヤク)'
    r'[ _‐‑–—-]?(?:141|41)(?:m|м)?|(?:su|sukhoi|су(?:хой)?|苏|蘇|スホーイ)[ _‐‑–—-]?75|freestyle|'
    r'check[ _-]?mate|将死|将军|將死|шах.{0,5}мат|jsf|l[tт][sс]|л[тt]с|изделие[ _-]?75)(?![0-9])', re.I)
print('SHA-256', digest.hexdigest(), '| files 974 | folders 44')
print('Candidate filenames:', [n for n in fs if alias.search(n)])
print('Standalone meshes:', [n for n in fs if re.search(
    r'(?i)\.(bin|ply|gltf|usdz?|vrm|3mf|mesh|glb|obj|stl|fbx|blend|dae|3ds)$', n)])
print('Catalogs / visual files:', len(catalogs), len(art))
for name in catalogs + art + ['licenses/OPEN-SOURCE-MODELS.json']:
    src = z.read(name).decode()
    for m in alias.finditer(src):
        print(name, src.count('\n', 0, m.start()) + 1, m.group())
    if name.endswith('models_air.ts'):
        print('Named AirSpec shapes:', ', '.join(re.findall(r'const (\w+): AirSpec', src)))
    if name.endswith(('flightRoster.ts','models_air.ts','specs.js','formalAirLooks.ts')):
        keys = sorted(set(re.findall(
            r"""['"]((?:f35|j35|su[345]|yak|carrier35|av8b|mig144|yf23|a32)[a-z0-9_]*)['"]""", src)))
        print(name, 'similar IDs:', keys)
# Select only quoted labels in the existing catalog. Never import any game module.
fields = re.findall(r"""(?:\bid|\bname)\s*:\s*['"]([^'"]{1,80})['"]""",
                    z.read('src/shared/vehicles.ts').decode())
print('Matching base ID/name fields:', [f for f in fields if alias.search(f)])
print('Similar base IDs:', [f for f in fields if f in ('f35a', 'su57', 'su35')])
z.close()
