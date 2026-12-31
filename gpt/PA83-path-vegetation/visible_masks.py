import bpy,os
from pathlib import Path
r=Path.cwd();p=r/'pack';bpy.ops.wm.open_mainfile(filepath=str(p/'CreeksidePathEdge-PA83-editable.blend'));s=bpy.context.scene
base=bpy.data.collections['Creekside path edge · static sample'];vl=[bpy.data.collections[f'PA83 LOD{i} · '+('sparse licensed plants'if i==0 else 'same anchors and materials')]for i in range(2)]
near=next(o for o in bpy.data.objects if o.type=='CAMERA'and o.name.startswith('Near inspection'));medium=next(o for o in bpy.data.objects if o.type=='CAMERA'and o.name.startswith('Medium inspection'))
s.render.engine='CYCLES';s.cycles.samples=12;s.cycles.use_denoising=False;s.render.threads_mode='FIXED';s.render.threads=2;s.render.resolution_x=720;s.render.resolution_y=480;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA';s.render.film_transparent=True;s.view_settings.view_transform='Standard';s.view_settings.exposure=0.
# Hold out actual occluding stones and ground without altering the saved paired scene.
h=bpy.data.materials.new('Diagnostic only holdout');h.use_nodes=True;n=h.node_tree.nodes;l=h.node_tree.links;k=n.new('ShaderNodeHoldout');l.new(k.outputs[0],n.get('Material Output').inputs[0])
for o in base.objects:
 o.data.materials.clear();o.data.materials.append(h)
# Original converted alpha textures mapped to white emission. Actual visible canopy, no hidden source object render.
for m in {o.data.materials[0]for c in vl for o in c.objects}:
 nd=m.node_tree.nodes;li=m.node_tree.links;bs=next(x for x in nd if x.type=='BSDF_PRINCIPLED');alpha=bs.inputs['Alpha'];assert alpha.is_linked
 texsocket=alpha.links[0].from_socket;on=next(x for x in nd if x.type=='OUTPUT_MATERIAL');emit=nd.new('ShaderNodeEmission');emit.inputs['Color'].default_value=(1,1,1,1);trans=nd.new('ShaderNodeBsdfTransparent');mix=nd.new('ShaderNodeMixShader')
 li.new(texsocket,mix.inputs[0]);li.new(trans.outputs[0],mix.inputs[1]);li.new(emit.outputs[0],mix.inputs[2]);li.new(mix.outputs[0],on.inputs[0])
for o in bpy.data.objects:
 if o.type=='LIGHT':o.hide_render=True
for name,cam,lod in [('visible-near-LOD0',near,0),('visible-medium-LOD0',medium,0),('visible-medium-LOD1',medium,1)]:
 for i,c in enumerate(vl):c.hide_render=i!=lod;c.hide_viewport=i!=lod
 s.camera=cam;s.render.filepath=str(p/(name+'.png'));bpy.ops.render.render(write_still=True)
# Diagnostic visible wet substrate mask (native prior transition map, original ground UV).
for c in vl:c.hide_render=True;c.hide_viewport=True
g=next(o for o in base.objects if o.name.startswith('Wet creekside shoulder'))
m=bpy.data.materials.new('Wet texture weight inspection only');m.use_nodes=True;nd=m.node_tree.nodes;li=m.node_tree.links;t=nd.new('ShaderNodeTexImage');t.image=bpy.data.images.load(str(Path(os.environ.get('PA83_BASE_DIR',str(r.parent/'PA77-creekside-path/delivery')))/'transition-mask.png'));t.image.colorspace_settings.name='Non-Color';e=nd.new('ShaderNodeEmission');li.new(t.outputs['Color'],e.inputs['Color']);li.new(e.outputs[0],nd.get('Material Output').inputs[0]);g.data.materials.clear();g.data.materials.append(m)
for name,cam in [('visible-near-wet-substrate',near),('visible-medium-wet-substrate',medium)]:
 s.camera=cam;s.render.filepath=str(p/(name+'.png'));bpy.ops.render.render(write_still=True)
# Intentionally no save: masks are analytical overlays only, not the authoring scene.
