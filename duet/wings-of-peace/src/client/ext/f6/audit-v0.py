"""Offline read-only F6 catalog audit. Use only the designated v0 ZIP."""
import collections
import hashlib
import json
import re
import sys
import zipfile
from pathlib import Path

expected = "106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990"
path = Path(sys.argv[1])
with path.open('rb') as stream:
    digest = hashlib.file_digest(stream, 'sha256').hexdigest()
if digest != expected or path.stat().st_size != 21972211:
    raise SystemExit('Input differs from the designated v0 ZIP')

# Match labels only. Never import, extract or run the contents.
def relevant(n):
    if n in {"src/shared/vehicles.ts", "src/shared/skins.ts", "src/shared/liveries.ts"}:
        return True
    if n.startswith("src/client/") and n.split("/")[-1] in {
        "flightRoster.ts","heritageCatalog.ts","heavyCatalog.ts","formalAirLooks.ts",
        "privateSkin.ts","airViewArt.ts","manifestView.ts","restoredJets.ts",
        "airframeInspection.ts","models_air.ts","models.ts","models_modern.ts",
        "airStudyMesh.ts","airGroundStudy.ts","airframeSkin.ts","airMouthArt.ts",
        "liveryArt.ts","airFinish.ts","decals.ts","skins.ts","register.ts",
        "heritageArt.ts","practiceExterior.ts","lobbyExhibit.ts","i18n.ts"
    }:
        return True
    return bool(re.fullmatch(r"src/client/ext/(coldwar|newjets|airframe)/(?!bay|gear|panel)[^/]+\.js", n))

terms = {
    "fa18c": r"(?<![a-z])f[\s/_-]*a?[\s_-]*18[\s_-]*c\b|legacy[\s_-]*hornet|大黄蜂\s*[cＣ]型?",
    "ea18g": r"(?<![a-z])(?:ea?|f[\s/_-]*a?)[\s_-]*18[\s_-]*g\b|growler|咆哮者",
    "f16v": r"(?<![a-z])f[\s_-]*16[\s_-]*v\b|\bviper\b|蝰蛇|毒蛇|block[\s_-]*(?:70|72)\b",
    "family": r"(?<![a-z])(?:f[\s/_-]*a?[\s_-]*(?:18|16)[a-z]?|[a-z]*hornet|fighting\s*falcon)\b|大黄蜂|黄蜂|战隼|kestrel|ternjet"
}
found = {k: {} for k in terms}
with zipfile.ZipFile(path) as z:
    paths = z.namelist()
    sources = [n for n in paths if relevant(n)]
    for n in sources:
        data = z.read(n).decode("utf8")
        for key, regex in terms.items():
            results = collections.Counter(re.findall(regex, data, re.I))
            if results:
                found[key][n] = dict(results)
    out = dict(sha256=digest, bytes=path.stat().st_size,
               files=sum(not i.is_dir() for i in z.infolist()),
               directories=sum(i.is_dir() for i in z.infolist()),
               existing_f6=[n for n in paths if n.startswith('src/client/ext/f6/')],
               mesh_files=[n for n in paths if n.lower().endswith(('.glb','.gltf','.obj','.fbx','.dae','.stl','.blend','.3ds'))],
               label_files=sources, hits=found)
print(json.dumps(out, ensure_ascii=False, indent=2))
