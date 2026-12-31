"""Read-only name and appearance audit for the pinned archive. No archive code runs."""
import sys, zipfile, json, hashlib, re
from pathlib import Path
p = Path(sys.argv[1])
expected = '106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990'
if p.stat().st_size != 21972211 or hashlib.sha256(p.read_bytes()).hexdigest() != expected:
    raise SystemExit('Expected the specified Wings-of-Peace-Merged-Source.zip v0')
a=zipfile.ZipFile(p)
files=[f for f in a.namelist() if not f.endswith('/')]
assert len(files)==974 and len(a.namelist())==1018
fls=[f for f in files if (re.search(r'^src/client/(?:render/(?:models_air|models|standins|heritageArt|airStudyMesh|practiceExterior|practiceCarrierArt|airframeSkin|wingArtFixture|galleryCabinSpecs|galleryCabinNewJets|galleryCabinColdWar|kestrelLiveries|heavyEast|heavyWest)|heritageCatalog|flightRoster|restoredJets|airframeInspection)\.ts$|^src/client/ext/(?:newjets/(?:specs|studies|world|us|ussr|world21|us21|ussr21|world22|us22|ussr22|profiles24|profiles25|contours|buildJet)|coldwar/(?:specs|shape)|airframe/(?:airframeDetail|detailChunk))\.js$|^licenses/OPEN-SOURCE-MODELS.json$|^src/shared/(?:skins|liveries).ts$',f))]
fls += [x for x in ['src/client/formalAirLooks.ts','src/client/heavyCatalog.ts','src/client/lang/data_zh.ts','src/client/lang/data_ja.ts','src/client/lang/zh.ts','src/client/lang/en.ts','src/client/lang/ja.ts','src/client/airViewArt.ts','src/client/lobbyExhibit.ts','src/client/rotorCraft.ts'] if x in files]
assert len(fls)==51
def text(f):
    assert f in fls
    return a.read(f).decode('utf-8')
terms=r'折潮|Tide[ _-]?fold|f11_tidefold|六代|第六代|6th[ _-]*gen|sixth[ _-]*gen|next[ _-]*gen|ngad|gcap|fcas|tempest|(?:\b|_)(?:f[-_ /]?47|j[-_ /]?36|j[-_ /]?50|f/?a[ -]?xx|ngf)\b|概念|concept|futuristic|双弦|双弧|双环|ring.wing|annular wing'
hits={}; by_file={}
for f in fls:
    s=text(f)
    found=sorted(set(m.group() for m in re.finditer(terms,s,re.I)))
    if found:
        hits[f]=found
    if f.startswith(('src/client/ext/newjets/','src/client/ext/coldwar/')):
        pairs=re.findall(r"""(?:\bid\s*[:=]\s*|(?:\.\.\.)?\w+\(\s*)['"]([-\w]+)['"]\s*,\s*(?:name\s*:\s*)?['"]([^'"]{3,60})['"]""",s)
        pairs+=re.findall(r"\.id='([\w-]+)';\w+\.name='([^']+)'",s)
        ids=sorted(set(re.findall(r"""\bid\s*[:=]\s*['"]([\w-]+)['"]""",s)) | set(k for k,v in pairs))
        if ids:
            by_file[f]={k:dict(pairs).get(k) for k in ids}
names=re.findall(r"""trainer\(\s*'[^']+',\s*'([^']+)',\s*'([^']+)',\s*'([^']+)'""",text('src/client/flightRoster.ts'))
air=text('src/client/render/models_air.ts')
formal=text('src/client/formalAirLooks.ts')
looks=re.findall(r"'([\w-]+)'",formal.split('extraAirLooks=[')[1].split('...studies')[0])
assert any(k=='j35' and shape=='carrier35' for k,_,shape in names)
assert all(token in air for token in ['const manta:AirSpec','museumStudies','shapeStudies','originalTrainers'])
assert all(token in text('src/client/render/heavyWest.ts') for token in ['b2:tailless(false)','b21:tailless(true)'])
report={
 'archive':p.name,'sha256':expected,'bytes':p.stat().st_size,'files':974,'dirs':44,
 'appearance_text_files':sorted(fls),
 'terms':terms,'match_in_appearance_texts':hits,
 'match_in_archive_paths':[f for f in files if re.search(terms,f,re.I)],
 'public_exhibits':[f for f in files if f.startswith('public/exhibits/') and f.endswith('.html')],
 'standalone_model_files':[f for f in files if Path(f).suffix.lower() in ('.glb','.gltf','.fbx','.obj','.blend','.dae','.stl')],
 'explicit_extra_look_ids':looks,
 'literal_roster_id_name_shape':{k:[name,shape] for k,name,shape in names},
 'render_base_keys':re.findall(r'(\w+): [A-Z0-9]+',air.split('const SPECS: Record<string, AirSpec> = {')[1].split('};')[0]),
 'extension_id_name_examples':by_file,
 'note':'Literal fields only. Null denotes a computed or unpaired name. Dynamic lists are not counted as concrete IDs. The visual review is in ORIGIN.md.'
}
print(json.dumps(report,ensure_ascii=False,indent=2))
