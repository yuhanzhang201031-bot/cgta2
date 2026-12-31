from pathlib import Path
import zipfile,json,hashlib
P=Path(__file__).resolve().parent;R=P.parent
def sha(b):return hashlib.sha256(b).hexdigest()
def fsha(p):
 with p.open('rb')as f:return hashlib.file_digest(f,'sha256').hexdigest()
chosen=[
('Bridge near art','PA-1231-bridge/PA-1231-bridge-苇影步桥.zip','6f3d289a91c52eea7182776a598c8e80ef49476a640c9f4b108beb98555708a0','Reedglass-Footbridge.glb','PA-1231-bridge/deliver/Reedglass-Footbridge.glb'),
('PA55 corrected medium/far bridge reference','PA-55-Reedglass-audit/PA55-苇影步桥远档木件修订.zip',None,'Reedglass-Footbridge-LOD1-trestles-v2.glb','PA-55-Reedglass-audit/output/Reedglass-Footbridge-LOD1-trestles-v2.glb'),
('North shop Rill','PA-1231-RowShops-v2/PA39-v2-RowShops-LOD.zip','46a3cef7f5357bac762a05f1a55d53d2572bac4728f838ce0b14134081d745b8','near/Rill.glb','PA-1231-RowShops-v2/near/Rill.glb'),
('North shop Harbor','PA-1231-RowShops-v2/PA39-v2-RowShops-LOD.zip','46a3cef7f5357bac762a05f1a55d53d2572bac4728f838ce0b14134081d745b8','near/Harbor.glb','PA-1231-RowShops-v2/near/Harbor.glb'),
('Lower shop Aster','PA-1231-RowShops-v2/PA39-v2-RowShops-LOD.zip','46a3cef7f5357bac762a05f1a55d53d2572bac4728f838ce0b14134081d745b8','near/Aster.glb','PA-1231-RowShops-v2/near/Aster.glb'),
('Existing polygon stonework medium proxy','PA-1231-marigold-paving-proxy/PA-112-Flagstone-LOD1.zip','588caad1ff31ac860de7ac4c977274dc7d18f0c99fd2499fff802457e997b193','FlagstoneCourtyard-PA112-LOD1.glb','PA-1231-marigold-paving-proxy/FlagstoneCourtyard-PA112-LOD1.glb'),
('Existing tree visual accents','PA-1231-greenery/PA-1231-Greenery-CreekGarden.zip','c9f8bf327818ee500f7afe7f2ea4120ba5090923b827e3ce255e56d78ae8ceb2','CreekGarden_LOD1.glb','PA-1231-greenery/pack/CreekGarden_LOD1.glb'),
('Existing upper terrace color scan','PA-1231-small-cobble/PA-117-Damp-Rounded-Cobbles.zip','63bbaf518ef9c3e441df3d6f08fa4ebc6e2447728af0737c27a380592d41df01','sources/diffuse.jpg','PA-1231-small-cobble/sources/diffuse.jpg'),
('Existing upper terrace normal scan','PA-1231-small-cobble/PA-117-Damp-Rounded-Cobbles.zip','63bbaf518ef9c3e441df3d6f08fa4ebc6e2447728af0737c27a380592d41df01','sources/normal-gl.jpg','PA-1231-small-cobble/sources/normal-gl.jpg'),
('Existing upper terrace roughness scan','PA-1231-small-cobble/PA-117-Damp-Rounded-Cobbles.zip','63bbaf518ef9c3e441df3d6f08fa4ebc6e2447728af0737c27a380592d41df01','sources/roughness.jpg','PA-1231-small-cobble/sources/roughness.jpg')]
rows=[]
for label,z,h,n,p in chosen:
 zf=R/z;ex=fsha(zf)
 if h:assert ex==h
 with zipfile.ZipFile(zf) as a:
  assert a.testzip()is None
  b=a.read(n)
 assert sha(b)==fsha(R/p)
 rows.append({'label':label,'archive':z,'archive_sha256':ex,'member':n,'member_sha256':sha(b),'existing_source_path':p,'bytes':len(b),'used_in_scene':'reference'not in label.lower()})
(P/'dependencies.json').write_text(json.dumps(rows,indent=2,ensure_ascii=False)+'\n')
