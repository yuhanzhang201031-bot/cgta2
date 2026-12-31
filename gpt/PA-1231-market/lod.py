import bpy,json,struct
from pathlib import Path
P=Path(__file__).resolve().parent;bpy.ops.wm.open_mainfile(filepath=str(P/'Tideline.blend'));bpy.ops.object.select_all(action='DESELECT')
for o in list(bpy.context.scene.objects):
 if o.type!='MESH':continue
 n=o.name
 if n.startswith(('Crushed ice','Crate contents','Fresh market catch','Secondary sign','Chalk price','Market chalk menu','Individually jointed paving','Tidal glints','Chain','Foot bolts','Easel back')):bpy.data.objects.remove(o,do_unlink=True);continue
 if n.startswith(('Seafood section name','Market identity')):
  # At the far distance only the filled fronts draw; preserve the outlines without side bevels.
  import bmesh
  bm=bmesh.new();bm.from_mesh(o.data);bad=[f for f in bm.faces if f.normal.z<.999];bmesh.ops.delete(bm,geom=bad,context='FACES');bm.to_mesh(o.data);bm.free()
 o.select_set(True)
# Replaces individual cobbles with one unified upper surface at far distance.
bpy.ops.mesh.primitive_cube_add(size=1,location=(0,-.85,.024));ob=bpy.context.object;ob.name='Far walkway';ob.dimensions=(16.4,10.5,.055);ob.data.materials.append(bpy.data.materials['Cobblestone 2'])
for o in bpy.context.scene.objects:o.select_set(o.type=='MESH')
bpy.ops.export_scene.gltf(filepath=str(P/'Tideline-LOD1.glb'),export_format='GLB',use_selection=True,export_extras=True,export_animations=False)
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(P/'Tideline-LOD1.glb'))
raw=(P/'Tideline-LOD1.glb').read_bytes();d=json.loads(raw[20:20+struct.unpack('<I',raw[12:16])[0]]);tri=sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in bpy.context.scene.objects if o.type=='MESH');ex=[(k,x['uri']) for k in ['images','buffers'] for x in d.get(k,[]) if x.get('uri')];assert not ex and tri<20000
(P/'verify-lod.json').write_text(json.dumps({'Blender':bpy.app.version_string,'clean_reimport_triangles':tri,'embedded_images':len(d['images']),'external_URIs':ex},indent=2)+'\n')
