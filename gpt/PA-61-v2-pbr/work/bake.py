import bpy,json,math,hashlib
from pathlib import Path
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent
src=root/'PA-61-winter-ridge'/'Slate-Needle-final.blend';base=root/'PA-61-winter-ridge';spec=json.loads((base/'baked-proxy-colors.json').read_text())
assert hashlib.sha256(src.read_bytes()).hexdigest()==json.loads((base/'QA.json').read_text())['native_sha256']
bpy.ops.wm.open_mainfile(filepath=str(src));s=bpy.context.scene
s.render.engine='CYCLES';s.cycles.samples=1;s.cycles.use_denoising=False;s.render.bake.margin=12;s.render.bake.use_selected_to_active=False
s.render.bake.normal_space='TANGENT';s.render.bake.normal_r='POS_X';s.render.bake.normal_g='POS_Y';s.render.bake.normal_b='POS_Z'
rows=[]
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def bake(ob,key,role,res):
 # A temporary duplicate with same pose and same author textures. No original source modifications.
 m=ob.data.copy();m.name=key+' | temporary PBR UV bake';tmp=bpy.data.objects.new(key+' bake duplicate',m);s.collection.objects.link(tmp);tmp.matrix_world=ob.matrix_world.copy()
 art=m.materials[0].copy();m.materials.clear();m.materials.append(art);ns=art.node_tree.nodes;lk=art.node_tree.links;bs=ns.get('Principled BSDF')
 if role=='rough':
  # Material roughness only. Feed the original roughness shader's scalar output into Emission, no light.
  src=bs.inputs['Roughness'].links[0].from_socket if bs.inputs['Roughness'].is_linked else None
  e=ns.new('ShaderNodeEmission');e.inputs[1].default_value=1
  if src:lk.new(src,e.inputs[0])
  else:e.inputs[0].default_value=(bs.inputs['Roughness'].default_value,)*3+(1,)
  dest=next(n for n in ns if n.type=='OUTPUT_MATERIAL');lk.new(e.outputs[0],dest.inputs[0])
 im=bpy.data.images.new(key+' '+role+' bake',width=res,height=res,alpha=False,float_buffer=False);im.colorspace_settings.name='Non-Color'
 node=ns.new('ShaderNodeTexImage');node.image=im
 for nd in ns:nd.select=False
 node.select=True;ns.active=node
 bpy.ops.object.select_all(action='DESELECT');tmp.select_set(True);bpy.context.view_layer.objects.active=tmp
 assert tmp.data.uv_layers.active is not None
 bpy.ops.object.bake(type='NORMAL' if role=='normal' else 'EMIT', normal_space='TANGENT' if role=='normal' else 'TANGENT')
 # PNG raw bake retained; non-color transfer is explicitly tracked.
 path=w/'baked'/(key+'-'+role+'-raw.png');im.filepath_raw=str(path);im.file_format='PNG';im.save()
 record={'key':key,'role':role,'representative':ob.name,'raw_file':path.name,'raw_sha256':sha(path),'bytes':path.stat().st_size,'resolution':[res,res],'colorspace':im.colorspace_settings.name,'bake_type':'NORMAL tangent POS_X POS_Y POS_Z' if role=='normal' else 'Emission from original roughness socket, no light'}
 bpy.data.objects.remove(tmp,do_unlink=True);bpy.data.materials.remove(art);bpy.data.images.remove(im);bpy.data.meshes.remove(m)
 print('BAKED',key,role,res,record['bytes'],flush=True)
 rows.append(record);(out/'raw-bakes.json').write_text(json.dumps(rows,indent=2))
# Nine original materials, all representative rock bakes exactly match the prior color bake object's transform.
for rec in spec:
 key=rec['key'];ob=bpy.data.objects[rec['representative']]
 nres={'distant':1024,'principal':1536,'foreground':1536}.get(key,512);rres={'distant':768,'principal':1024,'foreground':1024}.get(key,384)
 bake(ob,key,'normal',nres);bake(ob,key,'rough',rres)
print('ALL_PBR_BAKES_COMPLETED',len(rows),flush=True)
