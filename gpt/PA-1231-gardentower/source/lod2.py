# Skyline-only alternate. Keep stepped envelope, occupied rows, major planting silhouette.
from pathlib import Path
import bpy
root=Path(__file__).resolve().parent.parent
bpy.ops.wm.open_mainfile(filepath=str(root/'Cascade-Garden.blend'))
keep=['Tiled podium','Deep window bay glass','splayed reveal','Stone window apron','Shade head','Flat slab','Stone vertical quoin','Cap block','Garden balcony overhang','Raised planting rim','Hedge cluster','Terrace deck','Front terrace paving','Roof upper paving','Pergola upright','Shade slats','Pergola fascia','Lobby portal pilaster','Glass entry canopy']
bpy.ops.object.select_all(action='DESELECT')
for o in bpy.context.scene.objects:
 if not (o.type=='MESH' and o.get('detail',0)==0 and any(' | '+name+' | ' in o.name for name in keep)):continue
 if ' | Hedge cluster | ' in o.name:
  bpy.context.view_layer.objects.active=o;mod=o.modifiers.new('Skyline plant leaf simplified','DECIMATE');mod.ratio=.19;bpy.ops.object.modifier_apply(modifier=mod.name)
 o.select_set(True)
out=root/'models/LOD2.glb'
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',use_selection=True,export_yup=True,export_draco_mesh_compression_enable=False)
