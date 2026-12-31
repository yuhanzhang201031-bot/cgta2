"""Join for runtime draw cost; authoring blend keeps separate edit groups."""
from pathlib import Path
import bpy,math,json
from mathutils import Vector
r=Path(__file__).resolve().parent.parent
report={}
def sig(obs):
 n=0;area=0.0;p=[]
 for o in obs:
  m=o.data;m.calc_loop_triangles();wv=[o.matrix_world@v.co for v in m.vertices];p+=wv;n+=len(m.loop_triangles)
  for t in m.loop_triangles:
   a,b,c=(wv[i] for i in t.vertices);area+=(b-a).cross(c-a).length*.5
 return [n,round(area,5),[round(min(v[i] for v in p),4) for i in range(3)],[round(max(v[i] for v in p),4) for i in range(3)]]
for f in sorted((r/'models').glob('LOD[12].glb')):
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(f));obs=[o for o in bpy.data.objects if o.type=='MESH'];pre=sig(obs);meshcount=len(obs)
 bpy.ops.object.select_all(action='DESELECT')
 for o in obs:o.select_set(True)
 bpy.context.view_layer.objects.active=obs[0];bpy.ops.object.join();one=bpy.context.object;one.name='Cascade Garden Tower '+f.stem
 post=sig([one])
 assert pre[0]==post[0] and pre[2:]==post[2:] and abs(pre[1]-post[1])/pre[1]<0.00001
 tmp=f.with_suffix('.batch.glb');bpy.ops.export_scene.gltf(filepath=str(tmp),export_format='GLB',use_selection=True,export_yup=True);tmp.replace(f)
 report[f.name]={'before_objects':meshcount,'after_objects':1,'before_tri_area_min_max':pre,'after_tri_area_min_max':post}
(r/'batch-report.json').write_text(json.dumps(report,indent=2))
