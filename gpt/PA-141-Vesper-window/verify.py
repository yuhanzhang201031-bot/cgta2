import bpy,json,hashlib,collections,struct
from pathlib import Path
P=Path(__file__).parent;sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def load(p,blend=False):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 if blend:bpy.ops.wm.open_mainfile(filepath=str(p))
 else:bpy.ops.import_scene.gltf(filepath=str(p))
 obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];allv=[];tri=collections.Counter();frame=collections.Counter();em=collections.Counter()
 for o in obs:
  m=o.data;m.calc_loop_triangles();v=[o.matrix_world@x.co for x in m.vertices];allv+=v
  for t in m.loop_triangles:
   mat=m.materials[t.material_index].name
   corners=tuple(tuple(round(float(q),5) for q in v[i]) for i in t.vertices)
   key=(mat,min(corners[i:]+corners[:i] for i in range(3)));tri[key]+=1
   if o.name.startswith(('LowerFrame_Bronze','MiddleFrame_Bronze','UpperFrame_Bronze','LowerSill_FlutedSandstone','MiddleSill_FlutedSandstone','UpperSill_FlutedSandstone','LowerApron_Patina','MiddleApron_Patina','UpperApron_Patina','LowerApron_Travertine','MiddleApron_Travertine','UpperApron_Travertine')):frame[key]+=1
   if mat in ('WarmLight','LamplitWindow'):em[key]+=1
 return tri,frame,em,dict(sha256=sha(p),bytes=p.stat().st_size,objects=len(obs),triangles=sum(tri.values()),bounds=[[min(v[i] for v in allv) for i in range(3)],[max(v[i] for v in allv) for i in range(3)]],externalImages=[x.filepath for x in bpy.data.images if x.source=='FILE' and not x.packed_file])
N,NF,NE,n=load(P/'work/Vesper-near.glb');O,OF,OE,o=load(P/'work/Vesper-far.glb');Q,QF,QE,q=load(P/'Vesper-Far-v2.glb');E,EF,EE,e=load(P/'Vesper-Far-v2.blend',True)
assert n['sha256']=='3e11e91cf52ca59fb96377b8e1626e36ced9fc5e7abe0de6d6821f6661748355'
assert o['sha256']=='1544b264d295fe849c56114912ca55aa1b2b423c3e1796322b9b81ab69a74737'
missing=sum((O-Q).values());added=Q-O;bad=sum((added-NF).values());assert missing==bad==0,(missing,bad)
assert QE==OE
assert q['triangles']==e['triangles']==9032+sum(added.values())
assert q['bounds']==o['bounds']==n['bounds']
assert not q['externalImages'] and not e['externalImages']
def glb(p):
 b=p.read_bytes();ln=struct.unpack_from('<I',b,12)[0];d=json.loads(b[20:20+ln]);return ({x['name']:x for x in d['materials']},len(d.get('images',[])))
mo,io=glb(P/'work/Vesper-far.glb');mq,iq=glb(P/'Vesper-Far-v2.glb');assert mo==mq and io==iq
out=dict(near=n,original=o,revised=q,editable=e,missingOldTriangles=missing,addedTriangles=sum(added.values()),addedNotOriginalNearFrameSubset=bad,nearFrameTriangles=sum(NF.values()),emissiveTrianglesFar=sum(OE.values()),emissiveFarUnchanged=True,materialDefinitionsExactlyMatch=True,imageCount=iq)
(P/'verification.json').write_text(json.dumps(out,indent=2));print(out)
