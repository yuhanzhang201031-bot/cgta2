from pathlib import Path
import json,zipfile,hashlib
P=Path(__file__).resolve().parent;R=P.parent;sha=lambda b:hashlib.sha256(b).hexdigest()
path=R/'PA-172-CourtLighting/PA172-晨榭庭四静态光色试样交接.zip'
oldsha='e6dade9b1c93b829c420d806bfbf8de17d66987603a706ad49d4d63f55b03ba4'
assert sha(path.read_bytes())==oldsha
with zipfile.ZipFile(path)as z:
 assert z.testzip()is None
 docs=[]
 for n in z.namelist():
  if n.startswith('rights/') and not n.endswith(('.png','.jpg','.glb','.blend')) and z.getinfo(n).file_size<200000:
   b=z.read(n);out=P/n;out.parent.mkdir(parents=True,exist_ok=True);out.write_bytes(b);docs.append({'member':n,'bytes':len(b),'sha256':sha(b)})
 names=['build_for_light_study.py','lighting_study.py','backdrop.py','details.py','base158-reference.json','base-reference.json','base-dependencies.json','overlay-dependencies.json','detail-dependencies.json','study-reference.json','lighting-options.json']
 refs=[]
 for n in names:
  b=z.read(n);refs.append({'member':n,'bytes':len(b),'sha256':sha(b)})
  if n=='build_for_light_study.py':
   s=b.decode().replace('from lighting_study import render_study','from night_study import render_study');assert s!=b.decode()
   (P/'build_night_comparison.py').write_text(s)
  elif n=='lighting_study.py':
   s=b.decode();s=s.replace('for p in presets:render(p)',"""# One independent side-light trial only. All original four presets remain intact.
 from court_art_light import attach_candidate,detach_candidate,light_snapshot
 night=presets[-1]
 assert not preview
 before=dict(night,key='night-original')
 render(before)
 prior_lights=light_snapshot(s)
 layer=attach_candidate(s)
 same_original=light_snapshot(s,exclude=layer)==prior_lights
 assert same_original,'Original lamps altered'
 render(dict(night,key='night-candidate'))
 detach_candidate(layer)
 assert light_snapshot(s)==prior_lights
 assert geometry()==geom and fixed_surface()==surf
 (O/'reversible-layer-proof.json').write_text(json.dumps({'originalLightsSameAfterRestore':True,'originalLightsSameDuringCandidate':same_original,'geometryCameraSameAfterRemoval':True,'surfacesSameAfterRemoval':True,'candidateLayer':layer},indent=2)+'\\n')""")
   assert s!=b.decode();(P/'night_study.py').write_text(s)
  else:(P/n).write_bytes(b)
 for n in ['output/04-night.png','output/04-night-emit-0001.png','output/04-night-id-prism-0001.png','output/verification.json','output/geometry-proof.json','output/overlay-proof.json','output/detail-proof.json','output/actual-lighting-proof.json']:
  b=z.read(n);refs.append({'member':n,'bytes':len(b),'sha256':sha(b)})
 (P/'source-reference.json').write_text(json.dumps({'archive':str(path.relative_to(R)),'sha256':oldsha,'bytes':path.stat().st_size,'members':refs,'licenseDocuments':docs},ensure_ascii=False,indent=2)+'\n')
 print('verified original',len(docs),'rights')
