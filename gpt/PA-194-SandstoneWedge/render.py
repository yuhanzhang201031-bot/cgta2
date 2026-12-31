"""Original generic gallery renderer; no previous building geometry reused."""
from pathlib import Path
import bpy,math,json,hashlib,sys
from mathutils import Vector
P=Path(__file__).resolve().parent;O=P/'renders';O.mkdir(exist_ok=True);sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
proof=json.loads((P/'asset-proof.json').read_text())
def light(s,n,typ,energy,col,loc,aim=None,rot=None,size=5):
 d=bpy.data.lights.new(n,typ);d.energy=energy;d.color=col
 if typ=='SUN':d.angle=math.radians(12)
 if typ=='AREA':d.shape='DISK';d.size=size
 o=bpy.data.objects.new(n,d);s.collection.objects.link(o);o.location=loc
 if rot:o.rotation_euler=tuple(math.radians(v)for v in rot)
 else:o.rotation_euler=(Vector(aim)-o.location).to_track_quat('-Z','Y').to_euler()
 return d
def camera(s,loc,target,scale):
 d=bpy.data.cameras.new('Fixed static art camera');o=bpy.data.objects.new('Fixed static art camera',d);s.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();d.type='ORTHO';d.ortho_scale=scale;s.camera=o;return o
cams=[('wide',(97,-125,79),(0,0,27),81,(740,680)),('street',(22,-63,18),(0,-6,10.5),41,(800,590))]
checks=[];records=[]
if '--street-only' in sys.argv:
 records=[x for x in json.loads((O/'proof.json').read_text())['actualRecords'] if '-wide-' in x['name']];assert len(records)==4
 cams=[q for q in cams if q[0]=='street']
for j,var in enumerate(proof['variants']):
 name=var['name'];lod='near' if j==0 else 'far';f=P/(name+'.glb');assert sha(f)==var['sha256']
 bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;bpy.ops.import_scene.gltf(filepath=str(f));bpy.context.view_layer.update();obs=[o for o in s.objects if o.type=='MESH'];tri=0;pts=[];warm=0
 for o in obs:
  o.pass_index=1;o.data.calc_loop_triangles();tri+=len(o.data.loop_triangles);pts.extend(o.matrix_world@v.co for v in o.data.vertices)
  for p in o.data.polygons:
   if o.data.materials[p.material_index] and o.data.materials[p.material_index].name=='glass_warm':warm+=len(p.vertices)-2
 bb=[[min(v[i]for v in pts)for i in range(3)],[max(v[i]for v in pts)for i in range(3)]];assert tri==var['triangles']
 checks.append({'lod':lod,'triangles':tri,'meshes':len(obs),'bounds':bb,'actualWarmPaneTriangles':warm,'images':[{'name':i.name,'packed':bool(i.packed_file)}for i in bpy.data.images if i.source!='VIEWER']})
 # Neutral fiction-only gallery ground, no terrain or map.
 bpy.ops.mesh.primitive_plane_add(size=600,location=(0,0,-.012));ground=bpy.context.object;ground.name='Gallery stage only'
 m=bpy.data.materials.new('Gallery stone ground');m.use_nodes=True;pr=m.node_tree.nodes.get('Principled BSDF');pr.inputs['Base Color'].default_value=(.205,.214,.206,1);pr.inputs['Roughness'].default_value=.87;ground.data.materials.append(m)
 world=bpy.data.worlds.new('Gallery sky gradient');s.world=world;world.use_nodes=True;nt=world.node_tree;bg=nt.nodes.get('Background');tc=nt.nodes.new('ShaderNodeTexCoord');sep=nt.nodes.new('ShaderNodeSeparateXYZ');r=nt.nodes.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.04;r.color_ramp.elements[1].position=.91;nt.links.new(tc.outputs['Normal'],sep.inputs[0]);nt.links.new(sep.outputs['Z'],r.inputs['Fac']);nt.links.new(r.outputs[0],bg.inputs['Color'])
 sun=light(s,'Gallery western key','SUN',2.7,(1,.91,.80),(0,0,0),rot=(24,-31,-35));fill=light(s,'Gallery cooler ambient return','SUN',.40,(.63,.78,1),(0,0,0),rot=(58,25,135))
 s.render.engine='CYCLES';s.cycles.samples=22;s.cycles.seed=194;s.cycles.use_denoising=False;s.cycles.max_bounces=6;s.render.resolution_percentage=100;s.render.image_settings.file_format='PNG';s.render.film_transparent=False
 s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
 def lighting(night):
  if night:
   sun.energy=.38;sun.color=(1,.64,.39);sun.angle=math.radians(20);fill.energy=.16;r.color_ramp.elements[0].color=(.31,.37,.48,1);r.color_ramp.elements[1].color=(.09,.15,.31,1);bg.inputs['Strength'].default_value=.32;s.view_settings.exposure=.35
  else:
   sun.energy=2.7;sun.color=(1,.91,.80);sun.angle=math.radians(12);fill.energy=.40;r.color_ramp.elements[0].color=(.62,.72,.87,1);r.color_ramp.elements[1].color=(.35,.52,.79,1);bg.inputs['Strength'].default_value=.63;s.view_settings.exposure=.12
 for camkey,loc,tar,scale,wh in cams:
  cam=camera(s,loc,tar,scale);s.render.resolution_x,s.render.resolution_y=wh
  for dusk in [False,True]:
   lighting(dusk);stem=lod+'-'+camkey+'-'+('dusk'if dusk else'day')
   s.use_nodes=True;layer=s.view_layers[0];layer.use_pass_object_index=True;layer.use_pass_emit=True;t=s.node_tree;t.nodes.clear();rl=t.nodes.new('CompositorNodeRLayers');co=t.nodes.new('CompositorNodeComposite');t.links.new(rl.outputs['Image'],co.inputs[0])
   mask=t.nodes.new('CompositorNodeIDMask');mask.index=1;mask.use_antialiasing=True;t.links.new(rl.outputs['IndexOB'],mask.inputs['ID value']);out=t.nodes.new('CompositorNodeOutputFile');out.base_path=str(O);out.file_slots[0].path=stem+'-id-';out.format.file_format='PNG';out.format.color_mode='BW';t.links.new(mask.outputs['Alpha'],out.inputs[0])
   if dusk:
    fo=t.nodes.new('CompositorNodeOutputFile');fo.base_path=str(O);fo.file_slots[0].path=stem+'-emit-';fo.format.file_format='PNG';t.links.new(rl.outputs['Emit'],fo.inputs[0])
   bpy.context.view_layer.update();s.render.filepath=str(O/(stem+'.png'));bpy.ops.render.render(write_still=True)
   records.append({'name':stem,'sha256':sha(O/(stem+'.png')),'resolution':wh,'matrix':[list(x)for x in cam.matrix_world],'scale':scale,'samples':22,'seed':194})
   (O/'proof.json').write_text(json.dumps({'imports':checks,'actualRecords':records,'scope':'Fictional static art reimport test, not game or map.'},indent=2)+'\n')
