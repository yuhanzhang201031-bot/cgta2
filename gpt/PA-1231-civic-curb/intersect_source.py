import bpy,json,math,pathlib
s=bpy.context.scene
out=[]
for name in ('PA91 stage | edging','PA91 stage | stone'):
 ob=s.objects[name]
 for f in ob.data.polygons:
  vs=[ob.matrix_world@ob.data.vertices[i].co for i in f.vertices]
  if max(abs(v.x+8) for v in vs)<1e-5 and max(v.y for v in vs)>-66 and min(v.y for v in vs)<-42:
   out.append({'object':name,'face_id':f.index,'plane_x':float(vs[0].x),'y_range':[min(v.y for v in vs),max(v.y for v in vs)],'z_range':[min(v.z for v in vs),max(v.z for v in vs)]})
result=[]
for a in out:
 for b in out:
  if a['object'].endswith('edging') and b['object'].endswith('stone'):
   y0=max(a['y_range'][0],b['y_range'][0]);y1=min(a['y_range'][1],b['y_range'][1]);z0=max(a['z_range'][0],b['z_range'][0]);z1=min(a['z_range'][1],b['z_range'][1]);
   if y1>y0 and z1>z0:result.append({'edging_face':a['face_id'],'stone_face':b['face_id'],'shared_plane_x':-8,'overlap_y':[y0,y1],'overlap_z':[z0,z1],'art_face_overlap_area':(y1-y0)*(z1-z0)})
(pathlib.Path(__file__).resolve().parent/'source-coplanar-proof.json').write_text(json.dumps({'source_faces':out,'exact_coplanar_pairs':result},indent=2))
print('coplanar',len(result),'length',sum(x['overlap_y'][1]-x['overlap_y'][0] for x in result),'art area',sum(x['art_face_overlap_area'] for x in result))
print(result)
