"""Reopen the actual source members in a relocated sibling directory, including fixed optional material preview."""
from pathlib import Path
import bpy,sys,json,hashlib,struct,zipfile,tempfile
P=Path(__file__).resolve().parent;R=P.parent;root=Path(sys.argv[sys.argv.index('--')+1]).resolve()
archive_root=Path(sys.argv[sys.argv.index('--')+2]).resolve() if len(sys.argv)>sys.argv.index('--')+2 else R
res={}
files={
 'PA106':'PA-1231-marigold-courtyard/Marigold-Courtyard-linked.blend',
 'PA112':'PA-1231-marigold-paving-proxy/FlagstoneCourtyard-PA112-LOD1.blend',
 'PA117':'PA-1231-small-cobble/PA117-WetCobble-editable.blend',
 'PA124':'PA-1231-cobble-transition/PA124-StoneEdge-linked.blend',
 'PA130':'PA-1231-flagstone-mineral/PA130-Mineral-Grain-material-only.blend',
 'PA137-preview':'PA137-preview/StoneEdge-Mineral-preview.blend'
}
bs=json.loads((P/'bindings.json').read_text())
def fsha(f):
 with f.open('rb') as q:return hashlib.file_digest(q,'sha256').hexdigest()
def geo(s):
 d={}
 for o in s.objects:
  if o.type!='MESH':continue
  h=hashlib.sha256()
  for v in o.data.vertices:h.update(struct.pack('<fff',*v.co))
  for p in o.data.polygons:h.update(struct.pack('<I',len(p.vertices)));h.update(struct.pack('<'+'I'*len(p.vertices),*p.vertices))
  for uv in o.data.uv_layers:
   h.update(uv.name.encode())
   for l in uv.data:h.update(struct.pack('<ff',*l.uv))
  for row in o.matrix_world:h.update(struct.pack('<ffff',*row))
  d[o.name]=h.hexdigest()
 return d
for key,relative in files.items():
 p=root/relative;bpy.ops.wm.open_mainfile(filepath=str(p));s=bpy.context.scene;bpy.context.view_layer.update()
 libs=[];imgs=[]
 for lib in bpy.data.libraries:
  path=Path(bpy.path.abspath(lib.filepath,library=lib.parent)).resolve()
  assert lib.filepath.startswith('//') and path.is_file() and path.is_relative_to(root) and not lib.is_missing,(key,lib.filepath,str(path))
  libs.append({'name':lib.name,'stored_relative_path':lib.filepath,'resolved_within_stage':str(path.relative_to(root))})
 for i in bpy.data.images:
  if i.source=='FILE' and i.users:
   assert i.packed_file and i.size[0]>0 and not i.is_missing,(key,i.name,i.source,i.library)
   imgs.append({'name':i.name,'size':list(i.size),'source_library':i.library.name if i.library else None,'embedded_sha256':hashlib.sha256(i.packed_file.data).hexdigest()})
 rec={'blend_sha256':fsha(p),'objects':len(s.objects),'mesh_objects':sum(o.type=='MESH' for o in s.objects),'linked_libraries':libs,'used_packed_bitmaps':imgs}
 res[key]=rec
 if key=='PA130':assert len(s.objects)==0 and len([m for m in bpy.data.materials if m.name.startswith('PA130 Mineral')])==4
 if key=='PA124':baseline=geo(s)
 if key=='PA137-preview':
  assert baseline==geo(s)
  old={}
  for v in bs:
   ob=s.objects[v['object']];assert ob.data.materials[0].name==v['original_data_material'];assert ob.material_slots[0].material.name==v['variant_material'] and ob.material_slots[0].link=='OBJECT'
   old[ob.name]=ob.material_slots[0].material.name
  rec['verified_optional_slot_overrides']=old
  s.render.resolution_x=840;s.render.resolution_y=552;s.render.resolution_percentage=100;s.cycles.samples=18;s.render.filepath=str(P/'02-Reopened-Mineral-Transition.jpg');s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=90
  bpy.ops.render.render(write_still=True)
  for v in bs:
   ob=s.objects[v['object']];ob.material_slots[0].link='DATA';assert ob.material_slots[0].material.name==v['original_data_material']
  rec['reverted_four_slots_in_memory_without_saving']=True;assert geo(s)==baseline
# Reimport actual three prior standalone GLBs independently from current authorized old sources.
glbs=[
 ('near','PA-1231-marigold-courtyard/FlagstoneCourtyard-ArtOnly.glb'),
 ('medium','PA-1231-marigold-paving-proxy/FlagstoneCourtyard-PA112-LOD1.glb'),
 ('rounded','PA-1231-small-cobble/PA117-WetCobble-SingleTile.glb')]
md=json.loads((P/'dependencies.json').read_text())
glbrecs={}
for label,relative in glbs:
 name=Path(relative).name
 rows=[row for row in md['archives'] if name in row['members']];assert len(rows)==1
 ar=rows[0];member=ar['members'][name]
 zp=next((x for x in [archive_root/ar['archive_path'],archive_root/ar['archive_name']] if x.is_file() and fsha(x)==ar['archive_sha256']),None)
 assert zp is not None,'Missing exact source archive: '+ar['archive_name']
 with zipfile.ZipFile(zp) as z:raw=z.read(name)
 h=hashlib.sha256(raw).hexdigest();assert h==member['sha256']
 # glTF container: no external image/buffer URIs.
 magic,ver,ln,size,kind=struct.unpack_from('<4sIIII',raw)
 assert magic==b'glTF' and ver==2 and ln==len(raw) and kind==0x4e4f534a
 q=json.loads(raw[20:20+size]);assert not [x for k in ['images','buffers'] for x in q.get(k,[]) if 'uri'in x]
 bpy.ops.wm.read_factory_settings(use_empty=True)
 with tempfile.TemporaryDirectory(prefix='PA137-glb-') as tmp:
  p=Path(tmp)/name;p.write_bytes(raw);bpy.ops.import_scene.gltf(filepath=str(p))
 s=bpy.context.scene
 obs=[o for o in s.objects if o.type=='MESH'];tris=0;lo=[float('inf')]*3;hi=[float('-inf')]*3
 for o in obs:
  o.data.calc_loop_triangles();tris+=len(o.data.loop_triangles)
  for v in o.data.vertices:
   x=o.matrix_world@v.co
   for j in range(3):lo[j]=min(lo[j],x[j]);hi[j]=max(hi[j],x[j])
 glbrecs[label]={'file':name,'sha256':h,'bytes':len(raw),'objects':len(obs),'triangles':tris,'images_embedded':len(q['images']),'world_bounds':[lo,hi]}
assert glbrecs['near']['world_bounds']==glbrecs['medium']['world_bounds']
res['GLB-independent-reimport']=glbrecs;res['blender']=bpy.app.version_string
(P/'paving-reopen.json').write_text(json.dumps(res,indent=2,ensure_ascii=False)+'\n')
