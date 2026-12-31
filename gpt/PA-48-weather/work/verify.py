from pathlib import Path
from array import array
import json,bpy,hashlib
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent
src=root/'PA-37-v2-water'/'Northglass-Cape-water-v2.blend';p=out/'Northglass-Weather.blend';sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
assert sha(src)==json.loads((src.parent/'QA.json').read_text())['candidate_blend_sha256']
def digest_obj(o):
 m=o.data
 coords=array('f',[0])*3*len(m.vertices);m.vertices.foreach_get('co',coords)
 loop=array('i',[0])*len(m.loops);m.loops.foreach_get('vertex_index',loop)
 uv=array('f',[0])*2*len(m.uv_layers.active.data);m.uv_layers.active.data.foreach_get('uv',uv)
 attr={}
 for c in m.color_attributes:
  color=array('f',[0])*4*len(c.data);c.data.foreach_get('color',color);attr[c.name]=hashlib.sha256(color.tobytes()).hexdigest()
 tex={}
 for mat in m.materials:
  for n in mat.node_tree.nodes:
   if n.type=='TEX_IMAGE' and n.image:
    assert n.image.packed_file
    tex[n.image.name]={'sha256':hashlib.sha256(n.image.packed_file.data).hexdigest(),'res':tuple(n.image.size)}
 return {'coords_indices_SHA':hashlib.sha256(coords.tobytes()+loop.tobytes()).hexdigest(),'uv_SHA':hashlib.sha256(uv.tobytes()).hexdigest(),'RGBA_attributes':attr,'textures':tex,'transform':[[float(x) for x in r] for r in o.matrix_world]}
def camera_digest(o):
 return {'matrix':[[float(x) for x in r] for r in o.matrix_world],'lens':o.data.lens,'clip':(o.data.clip_start,o.data.clip_end)}
bpy.ops.wm.open_mainfile(filepath=str(src));base=bpy.context.scene
dry={o.name:digest_obj(o) for o in base.objects if o.type=='MESH'};cams={o.name:camera_digest(o) for o in base.objects if o.type=='CAMERA'};active=base.camera.name
bpy.ops.wm.open_mainfile(filepath=str(p));s_names=['01 | SUNBREAK - clear coast','02 | LOW CLOUD - muted coast','03 | ROSE GOLD - luminous dusk']
assert len(bpy.data.scenes)==3
meta=json.loads((out/'SKY-SOURCES.json').read_text())
report={'baseline_sha256':sha(src),'candidate_sha256':sha(p),'source_unchanged':True,'shared_original_geometry_UV_material_textures_exact':True,'active_camera_exact_all_scenes':active,'weather_presets':{},'original_object_evidence':dry}
for n in s_names:
 sc=bpy.data.scenes[n];assert {o.name:digest_obj(o) for o in sc.objects if o.name in dry}==dry; assert {o.name:camera_digest(o) for o in sc.objects if o.type=='CAMERA'}==cams
 assert sc.camera.name==active
 assert (sc.render.resolution_x,sc.render.resolution_y,sc.render.resolution_percentage)==(1120,720,100)
 world=sc.world;env=next(n for n in world.node_tree.nodes if n.type=='TEX_ENVIRONMENT');im=env.image;h=hashlib.sha256(im.packed_file.data).hexdigest();row=next(row for row in meta if row['world']==world.name);assert h==row['derived_hdr_sha256']
 weather=[o for o in sc.objects if o.name not in dry and o.type!='CAMERA']
 # The genuine added volume meshes are exclusive, separate from original art.
 volumes=[o for o in weather if o.type=='MESH'];lights=[o for o in weather if o.type=='LIGHT'];assert all(o.get('art_source') for o in volumes)
 report['weather_presets'][n]={'active_camera_matrix':camera_digest(sc.camera),'HDR_sha256':h,'HDR_res':tuple(im.size),'volumes':[o.name for o in volumes],'lights':[o.name for o in lights]}
imgs=[im for im in bpy.data.images if im.type=='IMAGE' and im.name!='Render Result'];assert all(i.packed_file and min(i.size)>0 for i in imgs)
report['packed_images']=len(imgs);report['weather_visual_scope']='fictional local static visual scene presets, no physical/weather data or navigation simulation'
(out/'QA.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
print('PASS',[(k,len(v['volumes']),len(v['lights'])) for k,v in report['weather_presets'].items()],len(imgs))
