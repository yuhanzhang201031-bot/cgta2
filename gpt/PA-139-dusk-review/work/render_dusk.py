import bpy,hashlib,json,time
from pathlib import Path
o=Path(__file__).resolve().parent.parent;root=o.parent;sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
src=root/'PA-51-v2-lod/Amber-Path-LOD.blend'; sky=root/'PA-48-weather/Northglass-Weather.blend'
assert sha(src)=='aa12d42d860716a1659258d4174919c91027897d5f187ab8eafea11a7b922751';assert sha(sky)=='877685b85e15dab08f65a5ae92147d406d1841639e5e6bc2068965d8dbea1c50'
bpy.ops.wm.open_mainfile(filepath=str(src));s=bpy.context.scene
assert s.world.name=='01-Daybreaks' and s.camera.name=='Camera | low autumn footpath'
assert (s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage)==(1120,720,100)
# Preserve the original model and camera. For this optional new static art review, append only one verified HDR World.
with bpy.data.libraries.load(str(sky),link=False) as (data_from,data_to):
 assert '03-Afterlight' in data_from.worlds
 data_to.worlds=['03-Afterlight']
world=data_to.worlds[0];assert world
im=next(n.image for n in world.node_tree.nodes if n.type=='TEX_ENVIRONMENT')
assert im.packed_file and hashlib.sha256(im.packed_file.data).hexdigest()=='440d1b5d29c79bea0985a13777642df6829e80399602a9d5f39bc20203ae6d1b'
s.world=world
# Source PA51 subdued late sky art, no actual environment simulation or model changes.
original={'source_sha256':sha(src),'sky_source_blend_sha256':sha(sky),'appended_world':world.name,'packed_HDR_sha256':hashlib.sha256(im.packed_file.data).hexdigest(),'HDR_size':list(im.size),'original_camera':[[float(x) for x in r] for r in s.camera.matrix_world],'lens':s.camera.data.lens,'samples':s.cycles.samples,'seed':s.cycles.seed,'exposure':s.view_settings.exposure,'look':s.view_settings.look,'view':s.view_settings.view_transform,'world_strength':next(n.inputs['Strength'].default_value for n in world.node_tree.nodes if n.type=='BACKGROUND'),'mapping_rotation':list(next(n.inputs['Rotation'].default_value for n in world.node_tree.nodes if n.type=='MAPPING')),'mesh_objects':len([ob for ob in s.objects if ob.type=='MESH']),'lights':len([ob for ob in s.objects if ob.type=='LIGHT'])}
print('BASELINE',json.dumps(original),flush=True)
t=time.monotonic();s.render.filepath=str(o/'dusk-direct-world.jpg');bpy.ops.render.render(write_still=True)
record={'actual_file':'dusk-direct-world.jpg','sha256':sha(o/'dusk-direct-world.jpg'),'seconds':round(time.monotonic()-t,3),'source_still_exact':sha(src)==original['source_sha256'],'sky_source_still_exact':sha(sky)==original['sky_source_blend_sha256'],'configuration':original}
(o/'render-proof.json').write_text(json.dumps(record,ensure_ascii=False,indent=2))
print('ACTUAL',record,flush=True)
