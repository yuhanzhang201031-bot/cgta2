"""Independent static model package checks; no building engineering or real-time performance claims."""
from pathlib import Path
import bpy,json,hashlib,struct,re,math
from mathutils import Vector
P=Path(__file__).resolve().parent;M=json.loads((P/'build-evidence.json').read_text())['lod_stats']
def sha(p):
 with p.open('rb')as f:return hashlib.file_digest(f,'sha256').hexdigest()
def inspect(p):
 b=p.read_bytes();assert b[:4]==b'glTF' and struct.unpack_from('<II',b,4)==(2,len(b));n=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+n]);assert j['asset']['version']=='2.0'
 assert not any('uri' in x for x in j['buffers']);assert all('bufferView'in x and 'uri'not in x for x in j['images']);assert not {'KHR_draco_mesh_compression','EXT_meshopt_compression'}&set(j.get('extensionsUsed',[]))
 assert not j.get('animations') and not j.get('skins')
 textured=[]
 for x in j['materials']:
  if x['name'] in ('Kiln-fired taupe copper masonry','Ivory sand-cut limestone','Muted sandy concrete'):
   pbr=x['pbrMetallicRoughness'];assert 'baseColorTexture'in pbr and 'metallicRoughnessTexture' in pbr and 'normalTexture'in x
   textured.append(x['name'])
 assert len(textured)==3
 return j,textured
def bounds(obs):
 v=[o.matrix_world@Vector(p)for o in obs for p in o.bound_box];return [[min(p[i]for p in v)for i in range(3)],[max(p[i]for p in v)for i in range(3)]]
results={}
for j in (0,1):
 p=P/f'NicheCourt-LOD{j}.glb';g,tx=inspect(p);assert sha(p)==M[str(j)]['source_sha']
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(p));bpy.context.view_layer.update()
 obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];assert len(obs)==M[str(j)]['export_objects']
 tri=0;dup=0;degenerate=0;seen=set();mat_counts={};dupes=[]
 for o in obs:
  o.data.calc_loop_triangles();tri+=len(o.data.loop_triangles)
  mat=o.data.materials[0].name;mat_counts[mat]=len(o.data.loop_triangles)
  vv=[o.matrix_world@v.co for v in o.data.vertices]
  for f in o.data.loop_triangles:
   a,b,c=(vv[k]for k in f.vertices)
   if (b-a).cross(c-a).length<1e-9:degenerate+=1
   key=tuple(sorted(tuple(round(float(t),5)for t in vv[i])for i in f.vertices))
   if key in seen:
    dup+=1
    if len(dupes)<12:dupes.append((mat,key))
   seen.add(key)
 b=bounds(obs);bd=max(abs(b[a][k]-M[str(j)]['bounds'][a][k])for a in (0,1)for k in range(3))
 assert tri==M[str(j)]['triangles'] and bd<1e-5
 results[str(j)]={'sha256':sha(p),'bytes':p.stat().st_size,'nodes':len(obs),'triangles':tri,'bounds':b,'bounds_delta':bd,'degenerate_triangle_count':degenerate,'coincident_triangle_count_quantized_1e_5':dup,'coincident_examples':dupes,'image_count':len(g['images']),'all_images_and_buffers_embedded':True,'non_animated_static':True,'PBR_texture_materials':tx,'materials_triangle_counts':mat_counts}
bpy.ops.wm.open_mainfile(filepath=str(P/'NicheCourt.blend'))
s=bpy.context.scene;bpy.context.view_layer.update()
imgs=[i for i in bpy.data.images if i.source=='FILE'];assert all(i.packed_file for i in imgs)
assert not bpy.data.libraries
levels={}
for lod in (0,1):
 c=bpy.data.collections['Niche Court '+('LOD0 near' if lod==0 else 'LOD1 distant')]
 oo=[o for o in c.objects if o.type=='MESH'];assert len(oo)==M[str(lod)]['objects']
 floor_names={}
 for o in oo:
  a=re.search(r'F(\d\d) outer face (\d)',o.name)
  if a:
   i=int(a.group(1));k=int(a.group(2));floor_names.setdefault(i,set()).add(k)
 assert set(floor_names)==set(range(15)),floor_names
 assert all(x==set(range(6))for x in floor_names.values())
 # Inspect actual front exterior wall normal orientation; positive outward is world -Y.
 a=[o for o in oo if 'F01 outer face 0' in o.name and 'Kiln-fired' in o.name][0]
 normals=[p.normal.y for p in a.data.polygons if p.center.y<-7.99 and abs(p.normal.y)>.95]
 assert normals and all(y<-.95 for y in normals),normals
 roof=[o for o in oo if 'Roof' in o.name or 'roof' in o.name];assert roof
 levels[str(lod)]={'exterior_faces_each_of_15_levels':{str(k):len(v)for k,v in floor_names.items()},'front_wall_outward_orientation_faces':len(normals),'roof_art_mesh_groups':len(roof),'raw_editable_mesh_groups':len(oo)}
report={'models':results,'editable_sha':sha(P/'NicheCourt.blend'),'editable_packed_image_count':len(imgs),'editable_external_libraries':0,'editable_levels':levels,'triangle_reduction_percent':100*(1-results['1']['triangles']/results['0']['triangles']),'GLB_size_reduction_percent':100*(1-results['1']['bytes']/results['0']['bytes']),'limitations':'Only static geometry and format; not functional or structural assessment, no game testing'}
(P/'verify.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps({k:{a:v[a]for a in ('triangles','nodes','degenerate_triangle_count','coincident_triangle_count_quantized_1e_5','image_count','bounds_delta')}for k,v in results.items()}),flush=True)
