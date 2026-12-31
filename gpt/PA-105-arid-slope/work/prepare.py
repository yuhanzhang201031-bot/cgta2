from pathlib import Path
from PIL import Image
import json,hashlib,numpy as np
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent
dry=root/'PA64-earth-materials/src/mud_cracked_dry_03';bad=root/'PA-1231-badlands';prev=root/'PA-51-autumn-slope'
d=json.loads((dry/'sources.json').read_text());b=json.loads((bad/'pack/sources.json').read_text());p=json.loads((prev/'QA.json').read_text())
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
rec=[]
for role,res in [('color',1280),('normal',1280),('roughness',1024),('height',1024)]:
 v=d['files'][role];src=dry/v['file'];assert src.stat().st_size==v['bytes'] and sha(src)==v['sha256']
 dst=w/'tex'/('clay-'+role+('.png' if role=='height' else '.jpg'))
 im=Image.open(src)
 if role=='height':
  a=np.array(im,dtype=np.float32)/65535;im=Image.fromarray(np.uint8(np.clip(a*255+.5,0,255)),'L').resize((res,res),Image.Resampling.LANCZOS);im.save(dst,optimize=True)
 elif role=='normal':
  a=np.asarray(im.convert('RGB').resize((res,res),Image.Resampling.LANCZOS),dtype=np.float32)/127.5-1;a/=np.maximum(1e-6,np.linalg.norm(a,axis=-1,keepdims=True));Image.fromarray(np.uint8(np.clip((a+1)*127.5+.5,0,255)),'RGB').save(dst,quality=94,subsampling=0)
 else:im=im.convert('RGB').resize((res,res),Image.Resampling.LANCZOS);im.save(dst,quality=94,subsampling=0)
 rec.append({'asset':'Mud Cracked Dry 03','authors':d['author_metadata'],'license':'CC0-1.0','source_url':v['url'],'original_sha256':v['sha256'],'original_bytes':v['bytes'],'converted_file':str(dst.relative_to(out)),'packed_sha256':sha(dst),'packed_px':[res,res], 'role':role})
for asset in ['dry_ground_rocks','sandstone_cracks']:
 for role in ['Diffuse','nor_gl','Rough']:
  v=b[asset]['files'][role];src=bad/'src'/v['name'];assert src.stat().st_size==v['bytes'] and sha(src)==v['sha256']
  rec.append({'asset':asset,'authors':b[asset]['author'],'license':b[asset]['license'],'source_url':v['url'],'original_sha256':v['sha256'],'original_bytes':v['bytes'],'file':str(src.relative_to(root)),'packed_sha256':v['sha256'],'role':role})
q={'old_photo_dependencies':rec,'PA51_blend_sha256':p['candidate_sha256'],'PA61_native_blend_sha256':json.loads((root/'PA-61-winter-ridge/QA.json').read_text())['native_sha256'],'existing_source_license':'CC0-1.0; reused verified prior original authors; no new third-party downloads/searches'}
assert sha(prev/'Amber-Path-final.blend')==q['PA51_blend_sha256']
assert sha(root/'PA-61-winter-ridge/Slate-Needle-final.blend')==q['PA61_native_blend_sha256']
(out/'source-dependencies.json').write_text(json.dumps(q,indent=2));print('prepared',len(rec),flush=True)
