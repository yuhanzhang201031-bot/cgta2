import bpy,math,hashlib,json
from pathlib import Path
from collections import Counter
w=Path(__file__).resolve().parent;out=w.parent;bd=w/'baked';bd.mkdir(exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=str(out/'Slate-Needle-final.blend'));s=bpy.context.scene
s.render.engine='CYCLES';s.cycles.samples=1;s.cycles.use_denoising=False;s.render.bake.margin=8;s.render.bake.use_selected_to_active=False
terrain=[bpy.data.objects[n] for n in ('Distant folded mountain silhouettes','Slate Needle | principal carved ridge face','Granular foreground snow bank')]
rocks=[o for o in bpy.data.collections['Frosted author scanned boulders'].objects];meshes=sorted({o.data for o in rocks},key=lambda m:m.name)
baked=[]
def bake(ob,name,res):
 # Duplicate local data; source .blend remains untouched. Bake only art-channel color, not lights.
 m=ob.data.copy();m.name=name+' geometry';tmp=bpy.data.objects.new(name+' Bake temporary',m);s.collection.objects.link(tmp);tmp.matrix_world=ob.matrix_world.copy()
 art=m.materials[0].copy();m.materials.clear();m.materials.append(art);ns=art.node_tree.nodes;lk=art.node_tree.links;bs=ns.get('Principled BSDF')
 src=bs.inputs['Base Color'].links[0].from_socket
 e=ns.new('ShaderNodeEmission');lk.new(src,e.inputs[0]);e.inputs[1].default_value=1
 dest=next(n for n in ns if n.type=='OUTPUT_MATERIAL');lk.new(e.outputs[0],dest.inputs[0])
 im=bpy.data.images.new(name+' baked albedo',width=res,height=res,alpha=False,float_buffer=False);im.colorspace_settings.name='sRGB'
 n=ns.new('ShaderNodeTexImage');n.image=im
 for x in ns:x.select=False
 n.select=True;ns.active=n
 bpy.ops.object.select_all(action='DESELECT');tmp.select_set(True);bpy.context.view_layer.objects.active=tmp
 assert tmp.data.uv_layers.active is not None
 bpy.ops.object.bake(type='EMIT')
 im.filepath_raw=str(bd/(name+'.jpg'));im.file_format='JPEG';im.save();p=Path(im.filepath_raw)
 # Reload embedded-suitable JPEG instead of relying on generated image.
 tex=bpy.data.images.load(str(p),check_existing=False);tex.colorspace_settings.name='sRGB';tex.pack()
 new=bpy.data.materials.new(name+' | baked scenic color');new.use_nodes=True;nn=new.node_tree.nodes;links=new.node_tree.links;q=nn.get('Principled BSDF');t=nn.new('ShaderNodeTexImage');t.image=tex;links.new(t.outputs['Color'],q.inputs['Base Color']);q.inputs['Roughness'].default_value=.84;q.inputs['Metallic'].default_value=0
 bpy.data.objects.remove(tmp,do_unlink=True)
 baked.append({'key':name,'size':res,'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'bytes':p.stat().st_size,'representative':ob.name})
 print('BAKED',name,res,p.stat().st_size,flush=True)
 return new
for ob,key,res in zip(terrain,['distant','principal','foreground'],[1536,2048,1536]):
 mat=bake(ob,key,res);ob.data.materials.clear();ob.data.materials.append(mat)
for i,m in enumerate(meshes):
 ob=next(o for o in rocks if o.data==m);mat=bake(ob,'scree-%02d'%i,512);m.materials.clear();m.materials.append(mat)
# Art color proxy with geometry/transforms all preserved, native procedural normal/roughness layers not exported.
bpy.ops.object.select_all(action='DESELECT')
for ob in terrain+rocks:ob.select_set(True)
bpy.context.view_layer.objects.active=terrain[1]
glb=out/'Slate-Needle-art-proxy.glb'
bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',use_selection=True,export_apply=False,export_texcoords=True,export_normals=True,export_materials='EXPORT',export_image_format='AUTO',export_cameras=False,export_lights=False,export_yup=True)
(out/'baked-proxy-colors.json').write_text(json.dumps(baked,indent=2))
print('GLB_EXPORTED',glb.stat().st_size,flush=True)
