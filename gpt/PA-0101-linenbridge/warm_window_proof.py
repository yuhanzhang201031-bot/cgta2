"""Actual static warm-pane visibility masks from both independently imported original GLBs."""
from pathlib import Path
import bpy,json,hashlib,struct
P=Path(__file__).resolve().parent
def sha(p):
 with p.open('rb')as f:return hashlib.file_digest(f,'sha256').hexdigest()
def meta(p):
 b=p.read_bytes();n=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+n]);return {m['name']:{'emissiveFactor':m.get('emissiveFactor'),'emissiveStrength':m.get('extensions',{}).get('KHR_materials_emissive_strength',{}).get('emissiveStrength',1.0)}for m in g['materials']if m['name'] in names}
names={'Warm amber interior-art pane','Warm ivory interior-art pane','Warm pale interior-art pane'}
a=meta(P/'LinenBridge-LOD0.glb');b=meta(P/'LinenBridge-LOD1.glb');assert a==b and set(a)==names
rows=[]
for lod in (0,1):
 bpy.ops.wm.open_mainfile(filepath=str(P/'LinenBridge.blend'));s=bpy.context.scene
 for c in list(bpy.data.collections):
  if c.name.startswith('Linen Bridge LOD'):
   for o in list(c.objects):bpy.data.objects.remove(o,do_unlink=True)
   bpy.data.collections.remove(c)
 for m in list(bpy.data.meshes):
  if m.users==0:bpy.data.meshes.remove(m)
 for m in list(bpy.data.materials):
  if m.users==0:bpy.data.materials.remove(m)
 old=set(s.objects);f=P/f'LinenBridge-LOD{lod}.glb';bpy.ops.import_scene.gltf(filepath=str(f));art=[o for o in s.objects if o not in old and o.type=='MESH'];assert len(art)==json.loads((P/'verify.json').read_text())['models'][str(lod)]['nodes']
 def em(name,level):
  m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;n.clear();e=n.new('ShaderNodeEmission');e.inputs['Color'].default_value=(level,level,level,1);e.inputs['Strength'].default_value=1;out=n.new('ShaderNodeOutputMaterial');l.new(e.outputs['Emission'],out.inputs['Surface']);return m
 white=em('temporary white mask of warm geometric panes',1);black=em('temporary solid black mask occluders',0)
 found=set()
 for o in art:
  m=o.data.materials[0].name
  if m in names:found.add(m);o.data.materials[0]=white
  else:o.data.materials[0]=black
 assert found==names
 # No source geometry/camera moved. Recolored temporary masks solely to measure visible warm-pane area.
 s.world.use_nodes=True;s.world.node_tree.nodes.get('Background').inputs['Color'].default_value=(0,0,0,1)
 bpy.data.objects['Backdrop'].hide_render=True
 s.render.film_transparent=False;s.render.engine='CYCLES';s.cycles.samples=4;s.cycles.use_denoising=False;s.cycles.seed=193;s.cycles.max_bounces=0
 s.render.resolution_x=540;s.render.resolution_y=720;s.render.resolution_percentage=100;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='BW';s.view_settings.view_transform='Standard';s.view_settings.look='None';s.view_settings.exposure=0;s.view_settings.gamma=1
 for k,name in enumerate(('Wide linked wing exterior and stepping heights','Close shared entrance and short central link'),1):
  s.camera=bpy.data.objects[name];out=P/f'L{lod}-{k}-warm-mask.png';s.render.filepath=str(out);bpy.ops.render.render(write_still=True)
  rows.append({'file':out.name,'sha':sha(out),'source_GLBSHA':sha(f),'camera':name,'lod':lod})
(P/'warm-mask-render-evidence.json').write_text(json.dumps({'emissive_variants_equal':True,'actual_near_far_emissive_materials':a,'actual_masks':rows,'scope':'Temporary static same-view visibility masks, not lit photographs or physical light measurement. No model source changes.'},indent=2)+'\n')
