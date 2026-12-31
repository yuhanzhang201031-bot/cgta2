from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import zipfile,hashlib,json,numpy as np,shutil
w=Path(__file__).resolve().parent;o=w.parent
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
q=json.loads((o/'QA.json').read_text())
renders={}
for n in ('cold-sun.jpg','overcast.jpg','scree-detail.jpg','glb-art-proxy-preview.jpg'):
 p=o/n;im=Image.open(p);im.load()
 renders[n]={'size_px':list(im.size),'sha256':sha(p),'bytes':p.stat().st_size,'actual_blender_cycles_render':True,'camera':'near detail camera' if n=='scree-detail.jpg' else 'primary fixed scenic camera','representation':'UV color-baked GLB art proxy' if n.startswith('glb-') else 'native Blender'}
a=Image.open(o/'cold-sun.jpg').convert('RGB');b=Image.open(o/'overcast.jpg').convert('RGB');assert a.size==b.size==(1280,760)
d=np.asarray(a,dtype=np.float32)-np.asarray(b,dtype=np.float32)
q['actual_renders']=renders;q['primary_same_camera_light_variants_RGB_MAE']=float(np.mean(abs(d)));q['prior_rejected_preview_sha256']=sha(w/'preview-rejected.jpg')
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',17);heading=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',22)
sheet=Image.new('RGB',(1296,464),(20,25,31));dd=ImageDraw.Draw(sheet);dd.text((9,8),'Slate Needle  /  same native camera, actual rendered light studies',font=heading,fill=(242,249,251))
for i,(label,im) in enumerate([('COLD SUN  |  Native',a),('OVERCAST  |  Native',b)]):
 x=8+i*644;dd.text((x,40),label,font=font,fill=(218,232,242));sheet.paste(im.resize((636,378)),(x,68))
sheet.save(o/'lighting-comparison.jpg',quality=94)
# Separately label art proxy, same camera but differently baked material and resolution.
c=Image.open(o/'glb-art-proxy-preview.jpg').convert('RGB');sheet=Image.new('RGB',(1296,464),(20,25,31));dd=ImageDraw.Draw(sheet);dd.text((9,8),'Actual native render versus re-imported static art proxy',font=heading,fill=(242,249,251))
for i,(label,im) in enumerate([('Native Blender PBR',a),('GLB color bake  |  simplified material',c)]):
 x=8+i*644;dd.text((x,40),label,font=font,fill=(218,232,242));sheet.paste(im.resize((636,378)),(x,68))
sheet.save(o/'native-proxy-comparison.jpg',quality=94)
q['light_comparison_sha']=sha(o/'lighting-comparison.jpg');q['native_proxy_comparison_sha']=sha(o/'native-proxy-comparison.jpg')
(o/'QA.json').write_text(json.dumps(q,ensure_ascii=False,indent=2))
shutil.copyfile(w/'preview-rejected.jpg',o/'first-preview-rejected.jpg')
source=['Slate-Needle-final.blend','cold-sun.jpg','overcast.jpg','scree-detail.jpg','lighting-comparison.jpg','first-preview-rejected.jpg','README.md','SOURCES.md','sources.json','derivatives.json','sky-sources.json','sky-local-derivative.json','reused-sources.json','QA.json']
proxy=['Slate-Needle-art-proxy.glb','glb-art-proxy-preview.jpg','native-proxy-comparison.jpg','baked-proxy-colors.json','README.md','SOURCES.md','sources.json','derivatives.json','sky-sources.json','sky-local-derivative.json','reused-sources.json','QA.json']
for name,files in [('PA-61-Slate-Needle-native.zip',source),('PA-61-Slate-Needle-art-proxy.zip',proxy)]:
 p=o/name
 with zipfile.ZipFile(p,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
  for f in files:z.write(o/f,f)
 with zipfile.ZipFile(p) as z:assert z.testzip() is None;cnt=len(z.namelist())
 assert p.stat().st_size<=25000000,p.stat().st_size
 print(name,p.stat().st_size,cnt,sha(p))
