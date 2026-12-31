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
  if x['name'] in ('Original light linen brick courses','Original pale mineral stone entrance and band'):
   pbr=x['pbrMetallicRoughness'];assert 'baseColorTexture'in pbr and 'metallicRoughnessTexture' in pbr and 'normalTexture'in x
   textured.append(x['name'])
 assert len(textured)==2
 return j,textured
def bounds(obs):
 v=[o.matrix_world@Vector(p)for o in obs for p in o.bound_box];return [[min(p[i]for p in v)for i in range(3)],[max(p[i]for p in v)for i in range(3)]]
results={}
for j in (0,1):
 p=P/f'LinenBridge-LOD{j}.glb';g,tx=inspect(p);assert sha(p)==M[str(j)]['sha']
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
bpy.ops.wm.open_mainfile(filepath=str(P/'LinenBridge.blend'))
s=bpy.context.scene;bpy.context.view_layer.update()
imgs=[i for i in bpy.data.images if i.source=='FILE'];assert all(i.packed_file for i in imgs)
assert not bpy.data.libraries
levels={}
for lod in (0,1):
 c=bpy.data.collections[f'Linen Bridge LOD{lod}']
 oo=[o for o in c.objects if o.type=='MESH'];assert len(oo)==M[str(lod)]['objects']
 floor_names={0:{},1:{}};podium=set();link=set()
 for o in oo:
  a=re.search(r'Wing(\d) F(\d\d) face (\d\d)',o.name)
  if a:wing=int(a.group(1));i=int(a.group(2));k=int(a.group(3));floor_names[wing].setdefault(i,set()).add(k)
  a=re.search(r'Common podium F00 face (\d\d)',o.name)
  if a:podium.add(int(a.group(1)))
  a=re.search(r'Center link F(\d\d) face (\d\d)',o.name)
  if a:link.add((int(a.group(1)),int(a.group(2))))
 assert set(floor_names[0])==set(range(1,16)) and set(floor_names[1])==set(range(1,13))
 assert all(x==set(range(5)) for wing in floor_names.values() for x in wing.values())
 assert podium==set(range(6)) and link=={(i,k)for i in range(1,6)for k in (0,2)}
 # Actual facade face direction, independent static geometry not engineering.
 a=[o for o in oo if '| Wing0 F04 face 00 | ' in o.name and o.data.materials[0].name=='Original light linen brick courses'][0]
 normals=[p.normal.y for p in a.data.polygons if p.center.y<-6.999 and abs(p.normal.y)>.95]
 assert normals and all(y<-.95 for y in normals),normals
 roofs={i:len([o for o in oo if f'Wing{i}' in o.name and ('roof' in o.name.lower() or 'crest' in o.name.lower())]) for i in (0,1)}
 assert all(v>0 for v in roofs.values())
 levels[str(lod)]={'upper_exterior_facades_by_wing':{str(i):{str(f):len(v) for f,v in a.items()} for i,a in floor_names.items()},'common_podium_facades':len(podium),'visible_link_facade_row_pairs':sorted(link),'front_wall_outward_orientation_faces':len(normals),'roof_art_mesh_groups_by_wing':roofs,'raw_editable_mesh_groups':len(oo)}
report={'models':results,'editable_sha':sha(P/'LinenBridge.blend'),'editable_packed_image_count':len(imgs),'editable_external_libraries':0,'editable_levels':levels,'triangle_reduction_percent':100*(1-results['1']['triangles']/results['0']['triangles']),'GLB_size_reduction_percent':100*(1-results['1']['bytes']/results['0']['bytes']),'limitations':'Only static geometry and format; not functional or structural assessment, no game testing'}
(P/'verify.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps({k:{a:v[a]for a in ('triangles','nodes','degenerate_triangle_count','coincident_triangle_count_quantized_1e_5','image_count','bounds_delta')}for k,v in results.items()}),flush=True)
