import bpy,json,hashlib
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector
import numpy as np
from pathlib import Path
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent;base=root/'PA-105-arid-slope'
q=json.loads((base/'QA.json').read_text());src=base/'Ochre-Hollow.blend';assert hashlib.sha256(src.read_bytes()).hexdigest()==q['source_blend_sha256']
bpy.ops.wm.open_mainfile(filepath=str(src));s=bpy.context.scene;bpy.context.view_layer.update();deps=bpy.context.evaluated_depsgraph_get()
ground=bpy.data.objects['Ochre hollow | one continuous dry earth surface'];ge=ground.evaluated_get(deps)
cams=[(bpy.data.objects['Overview | small arid sculpture'],1200,760),(bpy.data.objects['Close | dry clay to grit and stones'],1100,740)]
def support(ob,n=19):
 # Actual surfaces of the original artwork, never an anchor or real terrain/physics model.
 vv=np.array([ob.matrix_world@v.co for v in ob.data.vertices]);mi=vv.min(0);ma=vv.max(0);k=max(ma[0]-mi[0],ma[1]-mi[1]);inv=ob.matrix_world.inverted();d=(inv.to_3x3()@Vector((0,0,1))).normalized()
 xs=np.linspace(mi[0]+.015*k,ma[0]-.015*k,n);ys=np.linspace(mi[1]+.015*k,ma[1]-.015*k,n);samples=[]
 for x in xs:
  for y in ys:
   hit,co,_,_=ob.ray_cast(inv@Vector((x,y,mi[2]-max(2,k*2))),d)
   if not hit:continue
   bot=ob.matrix_world@co
   h2,gc,_,_=ge.ray_cast(Vector((x,y,20)),Vector((0,0,-1)))
   if h2:samples.append(float(bot.z-gc.z))
 vgap=[]
 for v in vv:
  hit,co,_,_=ge.ray_cast(Vector((v[0],v[1],20)),Vector((0,0,-1)))
  if hit:vgap.append(float(v[2]-co.z))
 bottom=vv[:,2]<=mi[2]+.25*(ma[2]-mi[2]);vg=np.asarray(vgap)
 a=np.asarray(samples);tol=.025*max(.4,k)
 return {'sample_count':len(a),'near_or_embedded_share':float((a<=tol).mean()),'embedded_share':float((a<=0).mean()),'gap_q10_q50_q90_max':[float(np.quantile(a,p))for p in [.1,.5,.9,1]],'tolerance':float(tol),'bbox_span':float(k),'height':float(ma[2]-mi[2]),'bottom_quartile_vertex_contact_share':float((vg[bottom]<=tol).mean()),'bottom_quartile_n':int(bottom.sum()),'gap_mean':float(a.mean())}
rec=[]
for ob in s.objects:
 if not ob.name.startswith('Stone specimen '):continue
 if max(ob.scale)<.10:continue
 v=[ob.matrix_world@ve.co for ve in ob.data.vertices]
 bb=np.array([list(co) for co in v]);bbmin=bb.min(0);bbmax=bb.max(0);cent=Vector((bbmin+bbmax)*.5)
 dct={'name':ob.name,'location':list(ob.location),'rotation':list(ob.rotation_euler),'scale':list(ob.scale),'support':support(ob),'projected':[]}
 for cam,W,H in cams:
  s.render.resolution_x=W;s.render.resolution_y=H
  p=world_to_camera_view(s,cam,cent);ps=[world_to_camera_view(s,cam,co)for co in v];xx=[x.x*W for x in ps if x.z>0];yy=[(1-x.y)*H for x in ps if x.z>0]
  if xx:dct['projected'].append({'camera':cam.name,'center':[float(p.x*W),float((1-p.y)*H)],'bounds':[float(min(xx)),float(min(yy)),float(max(xx)),float(max(yy))],'depth':float(p.z)})
 rec.append(dct)
(out/'placement-inspect-all.json').write_text(json.dumps(rec,indent=2))
print('actual objs',len(rec),flush=True)
for a in rec:
 if max(a['scale'])>=.6:
  p=a['projected'];print(a['name'],np.round(a['location'],2),np.round(a['scale'],2),'centers',[np.round(v['center'])for v in p],'sup',round(a['support']['near_or_embedded_share'],2),'qgap',np.round(a['support']['gap_q10_q50_q90_max'],2),flush=True)
