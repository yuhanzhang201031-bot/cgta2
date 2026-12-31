import bpy,numpy as np,hashlib,json
from mathutils import Vector
from pathlib import Path
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent;p=json.loads((out/'patch-transforms.json').read_text());sha=lambda x:hashlib.sha256(x.read_bytes()).hexdigest()
paths=[root/'PA-105-arid-slope/Ochre-Hollow.blend',out/'Ochre-Hollow-contact-v2.blend']
assert sha(paths[0])==p['base_source_sha256'] and sha(paths[1])==p['independent_candidate_blend_sha256']
results=[]
for path in paths:
 bpy.ops.wm.open_mainfile(filepath=str(path));bpy.context.view_layer.update();ge=bpy.data.objects['Ochre hollow | one continuous dry earth surface'].evaluated_get(bpy.context.evaluated_depsgraph_get())
 ret={}
 for row in p['changes']:
  ob=bpy.data.objects[row['name']];vv=np.asarray([ob.matrix_world@v.co for v in ob.data.vertices],dtype=float);mi=vv.min(0);ma=vv.max(0);k=max(ma[0]-mi[0],ma[1]-mi[1]);inv=ob.matrix_world.inverted();du=(inv.to_3x3()@Vector((0,0,1))).normalized();dd=-du
  samples=[]
  for x in np.linspace(mi[0]+.01*k,ma[0]-.01*k,21):
   for y in np.linspace(mi[1]+.01*k,ma[1]-.01*k,21):
    hit,co,_,_=ob.ray_cast(inv@Vector((x,y,mi[2]-max(2,k*2))),du);h2,gc,_,_=ge.ray_cast(Vector((x,y,20)),Vector((0,0,-1)));ht,ct,_,_=ob.ray_cast(inv@Vector((x,y,ma[2]+max(2,k*2))),dd)
    if hit and h2 and ht:samples.append([float((ob.matrix_world@co).z-gc.z),float((ob.matrix_world@ct).z-gc.z)])
  a=np.asarray(samples);tol=row['before_surface_samples']['tolerance']
  ret[row['name']]={'actual_surface_sample_count':len(a),'common_old_tolerance':tol,'near_or_embedded_share':float((a[:,0]<=tol).mean()),'gap_q90':float(np.quantile(a[:,0],.9)),'top_exposure_share':float((a[:,1]>tol).mean())}
 results.append(ret)
res=[]
for row in p['changes']:
 name=row['name'];a=results[0][name];b=results[1][name]
 assert b['near_or_embedded_share']>=a['near_or_embedded_share']+.05
 res.append({'name':name,'before_original':a,'after_independent_reopen':b})
summary={'same_original_tolerance_for_both_states_per_object':True,'fixed_tolerance_mean_near_or_embedded_share_before':float(np.mean([r['before_original']['near_or_embedded_share']for r in res])),'fixed_tolerance_mean_near_or_embedded_share_after':float(np.mean([r['after_independent_reopen']['near_or_embedded_share']for r in res])),'fixed_tolerance_per_object':res}
(w/'fixed-tolerance-proof.json').write_text(json.dumps(summary,indent=2));print('FIXED_TOLERANCE',summary['fixed_tolerance_mean_near_or_embedded_share_before'],summary['fixed_tolerance_mean_near_or_embedded_share_after'],flush=True)
