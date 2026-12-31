"""Independent static art swatch for two original apartment glazing panels.
Only visual material/decorative layering: no actual room or optical engineering.
Do not install into a game. Original source archive remains read-only.
"""
from pathlib import Path
import bpy,math,hashlib,json,zipfile,sys,struct,bmesh
from mathutils import Vector
P=Path(__file__).resolve().parent;O=P/'output';O.mkdir(exist_ok=True)
R=Path(sys.argv[sys.argv.index('--')+1]).resolve()if '--' in sys.argv else P.parent
src=R/'PA-122-VerdeCorner/PA122-青折角L形混合用途楼.zip'
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(src.read_bytes())=='95be38209e18d26ae0070170b1b9498b6cd64276d7b0047e385405cc17af1848'
with zipfile.ZipFile(src)as z:
 assert z.testzip()is None
 raw=z.read('VerdeCorner-Near.glb');assert sha(raw)=='52d12c6dba08b7017df577b581564c7839a2c859e70495c2cf64612d7892c746'
 refs=[]
 for n in z.namelist():
  if n.endswith(('LICENSE','LICENSE.txt','CITATION.cff','来源与筛选.md')):
   q=z.read(n);name=n.replace('/','__');d=P/'rights'/name;d.parent.mkdir(exist_ok=True);d.write_bytes(q);refs.append({'member':n,'bytes':len(q),'sha256':sha(q),'file':str(d.relative_to(P))})
(P/'dependency.json').write_text(json.dumps({'sourceArchive':str(src.relative_to(R)),'sha256':sha(src.read_bytes()),'member':'VerdeCorner-Near.glb','memberSHA':sha(raw),'bytes':len(raw),'rights':refs},ensure_ascii=False,indent=2)+'\n')
tmp=P/'source-exact-temporary.glb';tmp.write_bytes(raw)
bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene
bpy.ops.import_scene.gltf(filepath=str(tmp));tmp.unlink()
bpy.context.view_layer.update();source=[o for o in s.objects];assert sum(o.type=='MESH'for o in source)==23
# Actual original facade aperture locations, in source model-space only, not real construction dimensions.
# Select two adjacent first-tier frames, one original dark pane and one original cream pane.
step=24.8/9;W=step-.44;H=2.03;Y=-5.8;Z=4.8+1.91
targets=[{'key':'cool','x':-13.3+step*7.5,'originalMat':'Glazing dusk','rearMat':'shade'},{'key':'warm','x':-13.3+step*8.5,'originalMat':'Cream interior','rearMat':'warm'}]
# Original geometry digest of all imported source objects. Never change source datablocks.
def mesh_sha(obs):
 h=hashlib.sha256()
 for o in sorted(obs,key=lambda a:a.name):
  if o.type!='MESH':continue
  h.update(o.name.encode());h.update(struct.pack('16f',*[a for row in o.matrix_world for a in row]))
  for v in o.data.vertices:h.update(struct.pack('3f',*v.co))
  for f in o.data.polygons:h.update(struct.pack('II',len(f.vertices),f.material_index));h.update(struct.pack('I'*len(f.vertices),*f.vertices))
  for uv in o.data.uv_layers:
   for v in uv.data:h.update(struct.pack('2f',*v.uv))
 return h.hexdigest()
oldhash=mesh_sha(source)
selected={}
for target in targets:
 x=target['x'];box_rows=[]
 for o in source:
  if o.type!='MESH' or len(o.material_slots)!=1:continue
  m=o.material_slots[0].material.name
  if m not in [target['originalMat'],'Dark inset']:continue
  ids=[]
  for f in o.data.polygons:
   pp=[o.matrix_world@o.data.vertices[i].co for i in f.vertices]
   if all(abs(p.x-x)<W/2+.013 and abs(p.z-Z)<H/2+.005 and Y+.325 < p.y < Y+.42 for p in pp):ids.append(f.index)
  if ids:
   selected.setdefault(o,[]).extend(ids);box_rows.append({'object':o.name,'material':m,'faceIndices':ids,'faces':len(ids)})
 target['sourceFaceSelection']=box_rows
 print('PA177 actual selected source faces',target['key'],box_rows)
 assert sum(q['faces']for q in box_rows if q['material']==target['originalMat'])==2
 assert sum(q['faces']for q in box_rows if q['material']=='Dark inset')==12
# Build original visual source stage; fixed close camera, same four proof images.
def material(name,col,rough,metal=0,trans=0,emit=0):
 m=bpy.data.materials.new('PA177 | '+name);m.use_nodes=True;m.diffuse_color=(*col,1)
 p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*col,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal;p.inputs['Transmission Weight'].default_value=trans;p.inputs['Emission Color'].default_value=(*col,1);p.inputs['Emission Strength'].default_value=emit
 return m
glass=material('soft reflected clear decorative panel',(.89,.96,.96),.16,0,.87)
shade=material('opaque indigo privacy backing',(.035,.060,.058),.64)
shadefold=material('textured shade fold',(.13,.175,.15),.63)
warm=material('warm featureless interior backing',(.66,.51,.32),.62,0,0,.46)
warmfold=material('warm textile abstract fold',(.42,.31,.20),.67,0,0,.15)
trim=material('matte dark cavity edge',(.049,.057,.052),.82)
col=bpy.data.collections.new('PA177 | OPTIONAL two window art swatches');s.collection.children.link(col)
sample=[]
def mesh(name,vs,fs,m):
 me=bpy.data.meshes.new(name);me.from_pydata(vs,[],fs);me.update();me.materials.append(m);ob=bpy.data.objects.new(name,me);col.objects.link(ob);sample.append(ob);return ob
def box(n,x,y,z,w,d,h,m):
 vs=[(x+i*w/2,y+j*d/2,z+k*h/2)for k in[-1,1]for i,j in[(-1,-1),(1,-1),(1,1),(-1,1)]]
 fs=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
 return mesh(n,vs,fs,m)
for t in targets:
 x=t['x'];key=t['key'];yglass=Y+.358;yb=Y+.74
 # The original exterior frames and masonry are unchanged. Near visual insert has no room layout.
 mesh(key+' | clear reflection plane',[(x-(W-.02)/2,yglass,Z-(H-.02)/2),(x+(W-.02)/2,yglass,Z-(H-.02)/2),(x+(W-.02)/2,yglass,Z+(H-.02)/2),(x-(W-.02)/2,yglass,Z+(H-.02)/2)],[(0,1,2,3)],glass)
 box(key+' | opaque abstract rear veil',x,yb,Z,W+.02,.03,H,warm if key=='warm'else shade)
 # Shallow dark side reveal, not real interior construction.
 for q in [-1,1]:
  box(key+' | tiny side shade '+str(q),x+q*(W-.04)/2,(yb+yglass)/2,Z,.055,yb-yglass,H,trim)
  box(key+' | tiny horizontal shade '+str(q),x,(yb+yglass)/2,Z+q*(H-.03)/2,W,yb-yglass,.043,trim)
 # Folded partial privacy screen: no objects or room layout beyond opaque abstract backing.
 width=.64 if key=='cool'else .48;sign=-1 if key=='cool' else 1;ex=x+sign*(W/2-.055);start=ex-sign*width
 v=[];n=24
 for i in range(n+1):
  xx=start+(ex-start)*i/n;yy=yglass+.20+.029*math.sin(i*math.pi*6/n)
  v.extend([(xx,yy,Z-H/2+.05),(xx,yy,Z+H/2-.05)])
 f=[(2*i,2*i+1,2*i+3,2*i+2)for i in range(n)]
 mesh(key+' | private abstract folded shade',v,f,warmfold if key=='warm'else shadefold)
 for ob in sample:ob.hide_render=True
# Static art-only camera, broad sky gradient and actual soft lights for reflected contrast.
def make_light(n,typ,energy,color,loc,aim,size):
 d=bpy.data.lights.new(n,typ);d.energy=energy;d.color=color
 if typ=='AREA':d.shape='RECTANGLE';d.size=size;d.size_y=size*.56
 else:d.angle=math.radians(10)
 ob=bpy.data.objects.new(n,d);s.collection.objects.link(ob);ob.location=loc;ob.rotation_euler=(Vector(aim)-ob.location).to_track_quat('-Z','Y').to_euler();return d
cx=sum(t['x']for t in targets)/2
world=bpy.data.worlds.new('Imaginary teal and pearl sky for art reflection');s.world=world;world.use_nodes=True;nt=world.node_tree;bg=nt.nodes.get('Background');tc=nt.nodes.new('ShaderNodeTexCoord');sep=nt.nodes.new('ShaderNodeSeparateXYZ');r=nt.nodes.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.10;r.color_ramp.elements[1].position=.72
nt.links.new(tc.outputs['Normal'],sep.inputs[0]);nt.links.new(sep.outputs['Z'],r.inputs['Fac']);nt.links.new(r.outputs[0],bg.inputs['Color'])
sun=make_light('Artwork diagonal key','SUN',2.2,(1,.94,.83),(cx-8,-13,15),(cx,-5.8,6.7),0)
soft=make_light('Artwork soft sky card light','AREA',320,(.76,.88,1),(cx-3.0,-9.4,10.5),(cx,-5.8,6.7),5.2)
cd=bpy.data.cameras.new('Fixed window views');cam=bpy.data.objects.new('Fixed window views',cd);s.collection.objects.link(cam);cam.location=(cx+3.4,-17.6,Z+1.25);cam.rotation_euler=(Vector((cx,Y,Z))-cam.location).to_track_quat('-Z','Y').to_euler();cd.lens=61;cd.sensor_width=36;s.camera=cam
s.render.engine='CYCLES';s.cycles.samples=40;s.cycles.seed=177;s.cycles.use_denoising=False;s.cycles.max_bounces=8;s.cycles.transmission_bounces=6
s.render.resolution_x=1040;s.render.resolution_y=720;s.render.resolution_percentage=100;s.render.image_settings.file_format='PNG';s.render.film_transparent=False
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
def lighting(dusk):
 if dusk:
  r.color_ramp.elements[0].color=(.14,.18,.31,1);r.color_ramp.elements[1].color=(.45,.22,.13,1);bg.inputs['Strength'].default_value=.32;sun.energy=.20;sun.color=(1,.65,.36);soft.energy=27;s.view_settings.exposure=.4
 else:
  r.color_ramp.elements[0].color=(.50,.65,.85,1);r.color_ramp.elements[1].color=(.88,.93,1,1);bg.inputs['Strength'].default_value=.72;sun.energy=2.1;sun.color=(1,.94,.83);soft.energy=230;s.view_settings.exposure=.05
def render(name,dusk):
 lighting(dusk);s.render.filepath=str(O/(name+'.png'));bpy.ops.render.render(write_still=True)
# Original two frame renders. Do not edit the source. In the temporary scene alone,
# copy three material datablocks and remove exactly the 28 targeted triangles.
render('01-original-day',False);render('02-original-dusk',True)
original_data={}
for ob,ids in selected.items():
 original_data[ob]=ob.data;old=ob.data;new=old.copy();bm=bmesh.new();bm.from_mesh(new);bm.faces.ensure_lookup_table();bmesh.ops.delete(bm,geom=[bm.faces[i]for i in ids],context='FACES');bm.to_mesh(new);bm.free();new.update();assert len(old.polygons)-len(new.polygons)==len(ids);ob.data=new
for ob in sample:ob.hide_render=False
bpy.context.view_layer.update()
render('03-candidate-day',False);render('04-candidate-dusk',True)
for ob,dat in original_data.items():
 new=ob.data;ob.data=dat;bpy.data.meshes.remove(new)
for ob in sample:ob.hide_render=True
bpy.context.view_layer.update();assert mesh_sha(source)==oldhash
# Candidate standalone decorative swatch: source whole building not exported or saved.
for ob in source:bpy.data.objects.remove(ob,do_unlink=True)
for ob in sample:ob.hide_render=False
bpy.ops.object.select_all(action='DESELECT')
for ob in sample:ob.select_set(True)
bpy.context.view_layer.objects.active=sample[0]
bpy.ops.export_scene.gltf(filepath=str(P/'VerdeWindow-Optional.glb'),export_format='GLB',use_selection=True,export_animations=False,export_cameras=False,export_lights=False)
bpy.context.preferences.filepaths.save_version=0
# Purge only orphaned imported geometry/images from this independent copy.
bpy.data.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
bpy.ops.wm.save_as_mainfile(filepath=str(P/'VerdeWindow-Optional.blend'),compress=True)
results={'scope':'Only two decorative above-ground model-window art swatches, not room layout, real optical engineering, gameplay or complete building repair.','sourceMeshFingerprint':oldhash,'sourceRestoredAfterTrial':True,'sourceArchiveSHA':sha(src.read_bytes()),'sourceGLBSHA':sha(raw),'targets':targets,'sourceFacesTemporarilyMasked':sum(len(x)for x in selected.values()),'sampleObjects':len(sample),'sampleTriangles':sum(len(o.data.loop_triangles)for o in sample),'sameCamera':{'matrix':[list(x)for x in cam.matrix_world],'lens':cd.lens,'resolution':[1040,720],'samples':40,'seed':177},'images':[{'file':f.name,'sha256':sha(f.read_bytes()),'bytes':f.stat().st_size}for f in sorted(O.glob('*.png'))]}
(O/'actual-proof.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n')
print('PA177 completed 4 actual proof views plus isolated sample only')
