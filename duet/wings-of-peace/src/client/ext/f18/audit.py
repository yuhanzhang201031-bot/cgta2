"""Read only the F18 visual inventory from the pinned v0 zip. No extraction."""
import hashlib,json,sys,zipfile,re
from pathlib import Path
f=Path(sys.argv[1]); expected='106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990'
assert f.stat().st_size==21972211
assert hashlib.sha256(f.read_bytes()).hexdigest()==expected
z=zipfile.ZipFile(f)
names=z.namelist()
assert (sum(not i.is_dir() for i in z.infolist()),sum(i.is_dir() for i in z.infolist()))==(974,44)
selected=[s for s in names if re.match(r'src/client/(?:render/(?:air.*|models.*|heritageArt|heavy.*|gallery.*|.*[sS]kin.*|.*[Ll]iver.*|.*[Aa]rt.*|practice.*|standins|.*[Ss]tudy.*|heron.*|.*[Pp]aint.*)\.ts|ext/(?:airframe|coldwar|newjets)/.*\.js|lang/data_.*.ts)$',s)]
selected+=['src/client/formalAirLooks.ts','src/client/airViewArt.ts','src/client/lobbyExhibit.ts']
assert len(set(selected))==80
number=re.compile(r'(?i)(?<![a-z])(?:ar[. _-]*232|bv[. _-]*222|do[. _-]*335|he[. _-]*219|ju[. _-]*352|me[. _-]*323|si[. _-]*204|ho?[. _-]*vii(?!i)|ho[. _-]*7(?![0-9]))')
alias=re.compile(r'(?i)(?:tausendf[üu](?:ss|ß)ler|tatzelwurm|wiking|pfeil|\buhu\b|herkules|gigant|猫头鹰|千足虫|大力神|维京人|巨人号|霍顿七)')
maker=re.compile(r'(?i)(?:arado|blohm|\bvoss|dornier|heinkel|junkers|messerschmitt|siebel|\bhorten|阿拉多|布洛姆|多尼尔|海因克尔|容克|梅塞施密特|西贝尔|霍顿|赫尔滕)')
art={n:z.read(n).decode() for n in selected}
def hits(pat):
    return {n:sorted(set(pat.findall(t))) for n,t in art.items() if pat.search(t)}
result={'sha256':expected,'files':974,'folders':44,
        'existingF18':any(n.startswith('src/client/ext/f18/') for n in names),
        'publicExhibits':[n for n in names if n.startswith('public/exhibits/models/') and not n.endswith('/')],
        'meshFiles':[n for n in names if n.lower().endswith(('.glb','.gltf','.fbx','.obj','.ac','.blend','.stl','.3ds'))],
        'numberPaths':[n for n in names if number.search(n)],'number':hits(number),'alias':hits(alias),
        'maker':hits(maker),'checked':sorted(selected)}
print(json.dumps(result,ensure_ascii=False,indent=2))
z.close()
