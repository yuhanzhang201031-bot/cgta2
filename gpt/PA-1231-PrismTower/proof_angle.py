import bpy,sys,math,hashlib,json
from mathutils import Vector
from pathlib import Path
P=Path(__file__).resolve().parent
FROM=Vector((.85,-1.0,.40));FROM.normalize()
def imports(fn):
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(fn))
 ob=[x for x in bpy.context.scene.objects if x.type=='MESH']
 coords=[o.matrix_world@Vector(v) for o in ob for v in o.bound_box]
 lo=Vector(tuple(min(v[i] for v in coords) for i in range(3)))
 hi=Vector(tuple(max(v[i] for v in coords) for i in range(3)))
 blob=fn.read_bytes();j=json.loads(blob[20:20+int.from_bytes(blob[12:16],'little')])
 m={'bytes':len(blob),'sha256':hashlib.sha256(blob).hexdigest(),'meshObjects':len(ob),'triangles':sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in ob),
 'bounds':[list(lo),list(hi)],'materials':len(j.get('materials',[])), 'emissiveMaterials':[{k:m[k] for k in ['name','emissiveFactor','extensions'] if k in m} for m in j.get('materials',[]) if any(m.get('emissiveFactor',[0,0,0]))],'externalURI':[x['uri'] for x in j.get('images',[])+j.get('buffers',[]) if 'uri' in x]}
 return lo,hi,coords,m
def stage():
 sc=bpy.context.scene
 sc.render.engine='CYCLES';sc.cycles.samples=14;sc.cycles.use_denoising=False
 sc.world=bpy.data.worlds.new('Neutral QA blue-gray world');sc.world.use_nodes=True
 b=sc.world.node_tree.nodes.get('Background');b.inputs[0].default_value=(.12,.22,.39,1);b.inputs[1].default_value=.42
 sc.render.film_transparent=True;sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA'
 sc.view_settings.view_transform='AgX';sc.view_settings.exposure=0
 sc.view_layers[0].use_pass_emit=True
 sc.use_nodes=True;nt=sc.node_tree;nt.nodes.clear();r=nt.nodes.new('CompositorNodeRLayers');o=nt.nodes.new('CompositorNodeComposite');nt.links.new(r.outputs['Image'],o.inputs[0]);e=nt.nodes.new('CompositorNodeOutputFile');e.name='Emit PNG';e.base_path=str(P/'emission');e.format.file_format='PNG';e.format.color_mode='RGBA';nt.links.new(r.outputs['Emit'],e.inputs[0])
 sun=bpy.data.lights.new('QA sun','SUN');s=bpy.data.objects.new(sun.name,sun);sc.collection.objects.link(s);sun.energy=.20;sun.angle=math.radians(9);sun.color=(.62,.76,1);s.rotation_euler=Vector((-.6,.75,-1.6)).to_track_quat('-Z','Y').to_euler()
 bpy.ops.object.camera_add();c=bpy.context.object;sc.camera=c;c.data.type='ORTHO';c.data.clip_end=1500
 return sc,c
def render(sc,c,name,loc,focus,scale,size):
 c.location=loc;c.rotation_euler=(focus-loc).to_track_quat('-Z','Y').to_euler();c.data.ortho_scale=scale
 sc.render.resolution_x,sc.render.resolution_y=size
 sc.render.resolution_percentage=100
 sc.node_tree.nodes['Emit PNG'].file_slots[0].path=name+'-emit-';sc.render.filepath=str(P/'renders'/(name+'.png'));bpy.ops.render.render(write_still=True)
def one(mdl):
 meta={}
 for lod in ('near','far'):
  lo,hi,coords,row=imports(P/('Prism-Near.glb' if lod=='near' else 'Prism-Far.glb'))
  meta[lod]=row
  if lod=='near':
   target=(lo+hi)/2;Nlo,Nhi=lo,hi
   q=(-FROM).to_track_quat('-Z','Y');right=q@Vector((1,0,0));up=q@Vector((0,1,0))
   spanx=max(abs(right.dot(v-target)) for v in coords)*2
   spany=max(abs(up.dot(v-target)) for v in coords)*2
   scale=1.12*max(spany,spanx*760/640)
  h=Nhi.z-Nlo.z;sc,c=stage()
  render(sc,c,mdl+'-'+lod+'-dusk',target+FROM*180,target,scale,(640,760))
  sc.world.node_tree.nodes.get('Background').inputs[0].default_value=(.52,.62,.72,1)
  sc.world.node_tree.nodes.get('Background').inputs[1].default_value=.85
  sun=bpy.data.lights.get('QA sun');sun.energy=2.2;sun.color=(1,.91,.82)
  render(sc,c,mdl+'-'+lod+'-day',target+FROM*180,target,scale,(640,760))
  # Same orthographic front-detail framing in each pair, lower 6-10 m of building.
  front=Vector((.35,-1,.16)).normalized()
  target2=Vector((target.x,-7.5,2.40))
  render(sc,c,mdl+'-'+lod+'-entrance',target2+front*140,target2,17.0,(840,340))
  (P/(mdl+'.json')).write_text(json.dumps(meta,indent=2))

lo,hi,coords,m=imports(P/'Prism-Near.glb');t=(lo+hi)/2
sc,c=stage()
sc.world.node_tree.nodes.get('Background').inputs[0].default_value=(.52,.62,.72,1)
sc.world.node_tree.nodes.get('Background').inputs[1].default_value=.85
sun=bpy.data.lights.get('QA sun');sun.energy=2.2;sun.color=(1,.91,.82)
direction=Vector((.12,-1,.85)).normalized()
render(sc,c,'Prism-near-corner',t+direction*180,t,58,(700,800))
