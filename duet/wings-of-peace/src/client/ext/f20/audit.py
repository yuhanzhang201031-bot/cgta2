"""Reproduce the source-only alias pass. No code from the source ZIP is imported."""
import os,re,zipfile,json,hashlib,sys
from pathlib import Path
path=sys.argv[1]
assert os.path.getsize(path)==21972211
digest=hashlib.sha256(open(path,'rb').read()).hexdigest()
assert digest=='106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990'
a=zipfile.ZipFile(path)
assert sum(not x.is_dir()for x in a.infolist())==974 and sum(x.is_dir()for x in a.infolist())==44
def load(n):return a.read(n).decode('utf-8','replace')
aliases=json.loads(r'''{"Cessna 152":["cessna152","c152","赛斯纳152","塞斯纳152","a152","cessna150","c150","cessna","赛斯纳","塞斯纳"],"Diamond DA20":["da20","dv20","katana","eclipse","钻石da20","钻石20","diamondaircraft","diamond20","钻石da20","da20i"],"Tecnam P2006T":["p2006","tecnam","泰克南","特克南","p06t"],"Schleicher ASK 21":["ask21","asktwentyone","schleicher","施莱歇尔","舒莱赫","滑翔机","sailplane","glider"],"DJI Phantom 4":["phantom4","大疆","精灵4","精灵四","dji","quadcopter","四旋翼","四轴","quadrotor"],"Meteodrone MM-670":["meteodrone","meteomatics","mm670","六旋翼","六轴","hexacopter","气象无人机"],"Ingenuity":["ingenuity","机智号","机智直升机","机敏号","火星直升机","marshelicopter","marscopter"],"NASA Helios":["helios","太阳神号","太阳神原型机","太阳神无人机","aerovironment","太阳能飞机","solarwing","solarplane","solaraircraft"]}''')
artnames=[n for n in a.namelist() if n.endswith(('.ts','.js','.json','.html','.md','.tsx','.mjs','.jsx')) and (n.startswith(('src/client/render/','src/client/ext/airframe/','src/client/ext/newjets/','src/client/ext/coldwar/','public/exhibits/models/','licenses/')) or re.search('formalAirLooks|i18n|tideAirWords|localAirSeries|airViewArt|flightRoster|heritageCatalog|heavyCatalog|scenic-aircraft|src/shared/skins|deck/catalog|dev/models|scenery-counter/island-su-aircraft|manifestView|privateSkin|aircraft-check',n)) and not re.search('missile|weapon|gun|bomb|rocket|ammo|torpedo|models_tank|models_ground|models_bb|models_naval|models_modern|/bay12|firecontrol',n,re.I)]
clean=lambda x:re.sub(r'[^a-z0-9一-龥]','',x.lower())
bodies={n:clean(load(n)) for n in artnames}
bodies['ZIP paths']=clean(' '.join(a.namelist()))

# Show ID, display name and art-kind fields only. No other shared data.
shared=re.findall(r"""\b(?:id|name|kind)\s*:\s*['"]([^'"]+)['"]""",load('src/shared/vehicles.ts'))
bodies['src/shared/vehicles.ts (names, ids and kinds only)']=clean(' '.join(shared))
hits={k:{q:[n for n,s in bodies.items() if clean(q)in s] for q in names if any(clean(q)in s for s in bodies.values())} for k,names in aliases.items()}
gl=[n for n in a.namelist()if re.search(r'\.(glb|gltf|dae|obj|ac|3ds|fbx|blend|ply|stl)$',n,re.I)]
report={'sha256':digest,'files':974,'directories':44,'artFiles':artnames,'modelFiles':gl,'aliasQueries':aliases,'normalizedSubstringsIncludingFalseHits':hits}
print(json.dumps(report,ensure_ascii=False,indent=2))

