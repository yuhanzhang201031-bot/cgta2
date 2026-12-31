"""PA82: isolated fictional civilian street surface art patch based on PA47-v2. No real road or drainage design."""
import bpy,math,random,json,hashlib,struct,sys
from pathlib import Path
from mathutils import Vector,Matrix
P=Path(__file__).resolve().parent;B=P.parent/'PA-1231-wetstreet-v2';SRC=P/'sources'
bpy.ops.wm.open_mainfile(filepath=str(B/'Rainline-Row-v2.blend'));bpy.context.preferences.filepaths.save_version=0;sc=bpy.context.scene
sc.frame_set(2);bpy.context.view_layer.update()
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def fp(o):
 m=o.data;h=hashlib.sha256();h.update(o.name.encode());h.update(struct.pack('<16d',*(v for a in o.matrix_world for v in a)))
 for v in m.vertices:h.update(struct.pack('<3f',*v.co))
 for f in m.polygons:h.update(struct.pack('<2I',len(f.vertices),f.material_index));h.update(struct.pack('<'+'I'*len(f.vertices),*f.vertices))
 for u in m.uv_layers:
  h.update(u.name.encode())
  for x in u.data:h.update(struct.pack('<2f',*x.uv))
 for m in m.materials:h.update(m.name.encode())
 return h.hexdigest()
def polykey(o,f):
 return hashlib.sha256(repr(([tuple(o.data.vertices[i].co) for i in f.vertices],f.material_index)).encode()).hexdigest()
objects=[o for o in sc.objects if o.type=='MESH']
roadobj=next(o for o in objects if o.name.startswith('Road stone underlay |'))
curbobj=next(o for o in objects if o.name.startswith('South curb blocks |'))
tileobjs=[o for o in objects if o.name.startswith('Herring-stagger walkway setts |')]
stripeobj=next(o for o in objects if o.name.startswith('Pedestrian crossing stripe |'))
dotobj=next(o for o in objects if o.name.startswith('Tactile paving dots |'))
roadmat=roadobj.data.materials[0];curbmat=curbobj.data.materials[0]
targets=[roadobj,curbobj,stripeobj,dotobj]+tileobjs;targetnames={o.name for o in targets};old_other={o.name:fp(o) for o in objects if o.name not in targetnames}
oldall={o.name:fp(o) for o in objects};oldimages={i.name:hashlib.sha256(i.packed_file.data).hexdigest() for i in bpy.data.images if i.packed_file}
def coll(n):
 c=bpy.data.collections.new(n);sc.collection.children.link(c);return c
camco=coll('PA82 independent comparison camera rig');nearcol=coll('PA82 short curb art patch');wetcol=coll('PA82 decorative soft damp edge');propcol=coll('PA82 reused civilian props')
def mkcam(n,pos,look,lens):
 d=bpy.data.cameras.new(n);o=bpy.data.objects.new(n,d);camco.objects.link(o);o.location=pos;o.rotation_euler=(Vector(look)-o.location).to_track_quat('-Z','Y').to_euler();d.lens=lens;d.sensor_width=36;return o
cams={'near':mkcam('PA82 local visual close',(20.4,-11.95,1.62),(17.7,-14.85,.14),33),'context':mkcam('PA82 wider contextual angle',(10.4,-17.35,2.50),(20.0,-13.9,1.50),24)}
old_camera=sc.camera;oldres=[sc.render.resolution_x,sc.render.resolution_y,sc.render.resolution_percentage];oldsamples=sc.cycles.samples;oldfilepath=sc.render.filepath;oldthreads=(sc.render.threads_mode,sc.render.threads)
sc.render.resolution_x=1180;sc.render.resolution_y=760;sc.render.resolution_percentage=100;sc.cycles.samples=20;sc.render.threads_mode='FIXED';sc.render.threads=4
def render(cam,n):
 sc.camera=cams[cam];sc.render.filepath=str(P/'renders'/n);bpy.ops.render.render(write_still=True)
if '--skip-before' not in sys.argv:render('near','01-before-local.jpg')
if '--skip-before' not in sys.argv or '--redo-context' in sys.argv:render('context','03-before-context.jpg')
# Only edit short region. Old nonselected original faces are kept byte for byte in local coordinate values.
edits={};rnd=random.Random(82054);G={}
def record_replace(o,remove,replacement_extra=()):
 me=o.data;verts=[tuple(v.co) for v in me.vertices];keep=[f for f in me.polygons if f.index not in remove];keepkeys=[polykey(o,f) for f in keep];old_n=len(me.polygons);oldsha=fp(o);mats=list(me.materials)
 new=bpy.data.meshes.new(o.name+' PA82 local face revision');fs=[tuple(f.vertices) for f in keep];matids=[f.material_index for f in keep]
 for v,f,mi in replacement_extra:
  k=len(verts);verts.extend(v);fs.extend(tuple(k+j for j in q) for q in f);matids.extend([mi]*len(f))
 new.from_pydata(verts,[],fs);new.update()
 for m in mats:new.materials.append(m)
 for f,mi in zip(new.polygons,matids):f.material_index=mi
 o.data=new
 assert [polykey(o,f) for f in new.polygons[:len(keep)]]==keepkeys
 edits[o.name]={'old_mesh_fingerprint':oldsha,'original_faces':old_n,'removed_faces':len(remove),'exact_unmodified_faces':len(keep),'replacement_extra_faces':len(new.polygons)-len(keep),'kept_face_hashes_sha256':hashlib.sha256(''.join(keepkeys).encode()).hexdigest(),'revised_mesh_fingerprint':fp(o)}
def add(group,vs,fs,m,c=nearcol):
 V,F=G.setdefault((c,group,m.name),([],[]));k=len(V);V.extend([tuple(v) for v in vs]);F.extend([tuple(k+i for i in f) for f in fs])
def mcopy(base,label,tone,rough):
 m=base.copy();m.name='PA82 '+label
 nt=m.node_tree;nd=nt.nodes;lk=nt.links;p=nd.get('Principled BSDF')
 # Independent material node copy, existing source texture/stone procedural input preserved.
 cp=p.inputs['Base Color'];old=cp.links[0].from_socket if cp.is_linked else None
 mul=nd.new('ShaderNodeMixRGB');mul.name='PA82 subtle local damp tone';mul.blend_type='MULTIPLY';mul.inputs[0].default_value=1.;mul.inputs[2].default_value=(tone,tone*.99,tone*.965,1)
 if old:lk.new(old,mul.inputs[1])
 else:mul.inputs[1].default_value=cp.default_value
 lk.new(mul.outputs[0],cp)
 rp=p.inputs['Roughness'];oldr=rp.links[0].from_socket if rp.is_linked else None
 q=nd.new('ShaderNodeMath');q.name='PA82 subtle local damp roughness';q.operation='MULTIPLY';q.inputs[1].default_value=rough
 if oldr:lk.new(oldr,q.inputs[0])
 else:q.inputs[0].default_value=rp.default_value
 lk.new(q.outputs[0],rp);return m
curbm=[mcopy(curbmat,'Curb limestone altered damp '+str(i),t,r) for i,(t,r) in enumerate([(.83,.85),(.92,.93),(.98,1.05),(.76,.76)])]
tilem={}
def tilemat(base,i):
 key=(base.name,i)
 if key not in tilem:
  t,r=[(.90,.96),(.79,.83),(.97,1.04),(.85,.90)][i]
  tilem[key]=mcopy(base,'Local worn paver '+base.name+' '+str(i),t,r)
 return tilem[key]
def chamfer_outline(cx,cy,w,d,cut):
 return [(cx-w/2+cut,cy-d/2),(cx+w/2-cut,cy-d/2),(cx+w/2,cy-d/2+cut),(cx+w/2,cy+d/2-cut),(cx+w/2-cut,cy+d/2),(cx-w/2+cut,cy+d/2),(cx-w/2,cy+d/2-cut),(cx-w/2,cy-d/2+cut)]
def layered_stone(group,cx,cy,w,d,zbottom,ztop,bevel,cut,m,tilt=.0):
 # Angular but subtly chipped limestone / paver blocks; geometry not physical engineering dimensions.
 outer=chamfer_outline(cx,cy,w,d,cut);inner=chamfer_outline(cx,cy,w-bevel*2,d-bevel*2,max(.002,cut*.62))
 top_h=[ztop+tilt*(x-cx)/max(.001,w/2)+rnd.uniform(-.0015,.0015) for x,y in inner]
 v=[(x,y,zbottom) for x,y in outer]+[(x,y,ztop-bevel) for x,y in outer]+[(x,y,top_h[j]) for j,(x,y) in enumerate(inner)]+[(cx,cy,ztop+.001)]
 f=[tuple(range(7,-1,-1))]+[(j,(j+1)%8,8+(j+1)%8,8+j) for j in range(8)]+[(8+j,8+(j+1)%8,16+(j+1)%8,16+j) for j in range(8)]+[(16+j,16+(j+1)%8,24) for j in range(8)]
 add(group,v,f,m)
# Curb blocks have independent 8-vertex groups. Cut only complete selected decorative blocks, never unrelated faces.
me=curbobj.data;groups=[]
for j in range(0,len(me.vertices),8):
 vv=[me.vertices[i].co for i in range(j,min(j+8,len(me.vertices)))]
 if len(vv)!=8:continue
 cx=sum(v.x for v in vv)/8
 if 14.5<=cx<=21.5:groups.append(j//8)
removed={f.index for f in me.polygons if all(i//8 in groups for i in f.vertices)}
assert len(removed)==6*len(groups) and len(groups)==7
curb_heights={};paver_bounds=[]
for j in groups:
 vv=[me.vertices[i].co for i in range(j*8,j*8+8)];cx=sum(v.x for v in vv)/8;cy=sum(v.y for v in vv)/8
 # Slightly lowered worn crossing-side curb stones; narrow height and seam differences around ends, not a real accessible-ramp model.
 ht=.164+.008*abs(cx-17.8)/3+.004*rnd.random()
 if cx<15.6 or cx>20.6:ht=.19+.006*rnd.random()
 curb_heights[cx]=ht
 layered_stone('Weathered curb stones with chipped beveled edges',cx,cy,.958+rnd.random()*.022,.241+.005*rnd.random(),.007,ht,.012,.015+rnd.random()*.016,curbm[j%4],tilt=rnd.uniform(-.003,.003))
record_replace(curbobj,removed)
# Replace complete individual paving quads near the crosswalk by actual subtly beveled stones and damp color variation.
tcount=0
for o in tileobjs:
 remove=set()
 for f in o.data.polygons:
  vv=[o.data.vertices[i].co for i in f.vertices];x0=min(v.x for v in vv);x1=max(v.x for v in vv);y0=min(v.y for v in vv);y1=max(v.y for v in vv);cx=(x0+x1)/2;cy=(y0+y1)/2
  if not (13.9<cx<21.8 and -16.32<cy<-14.67):continue
  remove.add(f.index);tcount+=1
  ztop=.153+rnd.uniform(-.0025,.005);cut=.012+rnd.random()*.012;idx=(int((cy+16.4)*7)+int((cx-14)*2))%4
  # Near-curb band slightly more damp, never turns the whole pavement into a glossy mirror.
  if cy>-15.3:idx=1 if tcount%3 else 3
  paver_bounds.append((x0,x1,y0,y1,ztop))
  layered_stone('Individual weathered sidewalk paver with worn edge',cx,cy,x1-x0-.008,y1-y0-.006,.143,ztop,.005,cut,tilemat(o.data.materials[f.material_index],idx),tilt=rnd.uniform(-.0018,.0018))
 if remove:record_replace(o,remove)
assert tcount>=12
# Open a shallow artistic aperture in the road display plane only at original PA73 prop placement.
# Existing road underside and all side faces are retained exactly; no infrastructure/flow or navigation model.
me=roadobj.data;zmax=max(v.co.z for v in me.vertices);topf=next(f for f in me.polygons if all(abs(me.vertices[i].co.z-zmax)<1e-5 for i in f.vertices));x0=min(v.co.x for v in me.vertices);x1=max(v.co.x for v in me.vertices);y0=min(v.co.y for v in me.vertices);y1=max(v.co.y for v in me.vertices)
gx,gy=21.18,-14.10;A,B0=gx-.475,gx+.475;C,D=gy-.302,gy+.302
def quad(a,b,c,d):return ([(a,c,zmax),(b,c,zmax),(b,d,zmax),(a,d,zmax)],[(0,1,2,3)],topf.material_index)
extra=[quad(x0,A,y0,y1),quad(B0,x1,y0,y1),quad(A,B0,y0,C),quad(A,B0,D,y1)]
record_replace(roadobj,{topf.index},extra)

# Keep the original crossing decorative pattern and positions exactly; render as patchy flush paint
# instead of raised white boards. This is appearance only, no new sign/control layout.
pm=stripeobj.data.materials[0].copy();pm.name='PA82 flush worn crossing paint art';nt=pm.node_tree;nd=nt.nodes;lk=nt.links;ps=nd.get('Principled BSDF');out=next(q for q in nd if q.type=='OUTPUT_MATERIAL')
tc=nd.new('ShaderNodeTexCoord');no=nd.new('ShaderNodeTexNoise');no.inputs['Scale'].default_value=34.;no.inputs['Detail'].default_value=2.5;lk.new(tc.outputs['Object'],no.inputs['Vector'])
ram=nd.new('ShaderNodeValToRGB');ram.color_ramp.elements[0].position=.22;ram.color_ramp.elements[0].color=(.61,.61,.61,1);ram.color_ramp.elements[1].position=.70;ram.color_ramp.elements[1].color=(.99,.99,.99,1);lk.new(no.outputs['Fac'],ram.inputs['Fac'])
tr=nd.new('ShaderNodeBsdfTransparent');mix=nd.new('ShaderNodeMixShader');lk.new(ram.outputs['Color'],mix.inputs[0]);lk.new(tr.outputs[0],mix.inputs[1]);lk.new(ps.outputs[0],mix.inputs[2]);lk.new(mix.outputs[0],out.inputs['Surface'])
ps.inputs['Base Color'].default_value=(.61,.59,.53,1);ps.inputs['Roughness'].default_value=.71
mesh=stripeobj.data
for q in range(0,len(mesh.vertices),8):
 vv=[mesh.vertices[i].co for i in range(q,q+8)];x0p=min(v.x for v in vv);x1p=max(v.x for v in vv);y0p=min(v.y for v in vv);y1p=max(v.y for v in vv);z=zmax+.00055
 # Keep exact original overall projected span, vary only tiny painted edge wear.
 points=[(x0p,y0p,z),(x1p,y0p,z)]
 for j in range(1,16):points.append((x1p-rnd.uniform(0,.005),y0p+(y1p-y0p)*j/16,z))
 points.extend([(x1p,y1p,z),(x0p,y1p,z)])
 for j in range(15,0,-1):points.append((x0p+rnd.uniform(0,.005),y0p+(y1p-y0p)*j/16,z))
 add('Flush slightly worn decorative painted bars',points,[tuple(range(len(points)))],pm)
record_replace(stripeobj,{f.index for f in stripeobj.data.polygons})
# Existing embossed decorative dots on this short visual patch only: preserve their original x/y
# locations, replace exaggerated coin-height discs with shallower integrated amber art marks.
dm=mcopy(dotobj.data.materials[0],'Muted shallow amber visual embossments',.82,.96);mesh=dotobj.data;replgroups=[];dotcount=0
for q in range(0,len(mesh.vertices),16):
 vv=[mesh.vertices[i].co for i in range(q,min(q+16,len(mesh.vertices)))]
 if len(vv)!=16:continue
 x=sum(v.x for v in vv)/16;y=sum(v.y for v in vv)/16
 if not(-15.01<y<-14.30 and 14.5<x<21.6):continue
 replgroups.append(q//16);dotcount+=1
 z=.154
 if y>-14.67:
  nearx=min(curb_heights,key=lambda f:abs(f-x));z=curb_heights[nearx]+.0005
 else:
  for a,b,c,d,h in paver_bounds:
   if a-.012<=x<=b+.012 and c-.012<=y<=d+.012:z=h+.0005;break
 R=.035;N=12;vs=[(x+R*math.cos(j*2*math.pi/N),y+R*math.sin(j*2*math.pi/N),zz) for zz in (z,z+.004) for j in range(N)]
 fs=[tuple(range(N-1,-1,-1)),tuple(range(N,2*N))]+[(j,(j+1)%N,N+(j+1)%N,N+j) for j in range(N)]
 add('Shallow muted amber decorative embossments in original positions',vs,fs,dm)
dremove={f.index for f in mesh.polygons if all(i//16 in replgroups for i in f.vertices)};record_replace(dotobj,dremove)
assert dotcount==33

# Soft, irregular damp gutter shading, material reuses original road texture node graph/packed albedo+roughness.
wm=mcopy(roadmat,'Irregular wet gutter overlay',.77,.80);nt=wm.node_tree;nd=nt.nodes;lk=nt.links;p=nd.get('Principled BSDF');out=next(n for n in nd if n.type=='OUTPUT_MATERIAL')
tr=nd.new('ShaderNodeBsdfTransparent');mix=nd.new('ShaderNodeMixShader');att=nd.new('ShaderNodeAttribute');att.attribute_name='PA82WetOpacity';lk.new(att.outputs['Fac'],mix.inputs[0]);lk.new(tr.outputs[0],mix.inputs[1]);lk.new(p.outputs[0],mix.inputs[2]);lk.new(mix.outputs[0],out.inputs['Surface'])
def damp_oval(name,cx,cy,rx,ry,phase):
 N=46;v=[(cx,cy,zmax+.0013)];opacity=[.58]
 for q,alpha in [(.35,.52),(.72,.32),(1.,0.)]:
  for j in range(N):
   a=2*math.pi*j/N;rr=.83+.12*math.sin(a*3+phase)+.08*math.sin(a*7-phase)
   v.append((cx+rx*q*rr*math.cos(a),cy+ry*q*rr*math.sin(a),zmax+.0013));opacity.append(alpha*(.86+.14*math.sin(a*4+phase)**2))
 f=[(0,1+j,1+(j+1)%N) for j in range(N)]
 for k in [0,1]:
  for j in range(N):
   a=1+k*N+j;b=1+k*N+(j+1)%N;f.append((a,b,b+N,a+N))
 me=bpy.data.meshes.new(name);me.from_pydata(v,[],f);me.update();me.materials.append(wm);a=me.color_attributes.new(name='PA82WetOpacity',type='FLOAT_COLOR',domain='POINT')
 for i,x in enumerate(opacity):a.data[i].color=(x,x,x,1)
 ob=bpy.data.objects.new(name,me);wetcol.objects.link(ob);ob.visible_shadow=False
 for fr,val in [(1,True),(2,False),(3,False)]:
  ob.hide_render=val;ob.keyframe_insert(data_path='hide_render',frame=fr);ob.hide_viewport=val;ob.keyframe_insert(data_path='hide_viewport',frame=fr)
damp_oval('Soft curb-side irregular damp highlight A',17.83,-14.30,2.55,.31,.38)
damp_oval('Soft curb-side irregular damp highlight B',19.68,-14.25,.84,.21,1.7)
for (c,n,mn),(vs,fs) in G.items():
 me=bpy.data.meshes.new(n);me.from_pydata(vs,[],fs);me.update();o=bpy.data.objects.new(n+' | '+mn,me);c.objects.link(o);me.materials.append(bpy.data.materials[mn])
# Small licensed PA73 props from fixed verified files. New root transforms only.
props={}
def prop(name,f,pos,angle):
 p=SRC/f;before=set(sc.objects);bpy.ops.import_scene.gltf(filepath=str(p));obs=[o for o in sc.objects if o not in before];ms=[o for o in obs if o.type=='MESH'];root=bpy.data.objects.new(name+' root',None);propcol.objects.link(root)
 for ob in ms:
  M=ob.matrix_world.copy()
  for cc in list(ob.users_collection):cc.objects.unlink(ob)
  propcol.objects.link(ob);ob.parent=root;ob.matrix_world=M
 for ob in obs:
  if ob.type!='MESH':bpy.data.objects.remove(ob,do_unlink=True)
 root.location=pos;root.rotation_euler.z=angle;bpy.context.view_layer.update()
 tris=0
 for ob in ms:ob.data.calc_loop_triangles();tris+=len(ob.data.loop_triangles)
 props[name]={'file':f,'SHA256':sha(p),'triangles':tris,'root_position':list(pos),'rotation_visual_radians':angle}
prop('PA73 reused street bin','StreetBin-LOD0.glb',(14.55,-15.86,.159),math.pi)
prop('PA73 reused decorative grate','DrainGrate-LOD0.glb',(gx,gy,zmax-.136),0)
# Original baseline images remain exactly packed and unrelated meshes unchanged.
sc.frame_set(2);bpy.context.view_layer.update()
new_other={o.name:fp(o) for o in sc.objects if o.type=='MESH' and o.name in old_other};assert old_other==new_other
assert all(hashlib.sha256(bpy.data.images[n].packed_file.data).hexdigest()==h for n,h in oldimages.items())
metadata={'scope':'independent fictional civilian curb/paving material art refinement only; no navigation, traffic behavior or engineering','original_PA47_v2_blend_sha256':sha(B/'Rainline-Row-v2.blend'),'original_PA47_v2_zip_sha256':sha(B/'PA-47-v2-雨线街远端背景修订.zip'),'PA73_zip_sha256':sha(P.parent/'PA-1231-streetdetails'/'PA-73-StreetDetails.zip'),'road_texture_source_hashes':{f:sha(SRC/f) for f in ['road-albedo.jpg','road-rough.jpg']},'existing_non_target_meshes_exact_fingerprint_count':len(old_other),'existing_packed_images_exact_count':len(oldimages),'removed_curb_complete_blocks':len(groups),'replaced_complete_paver_quads':tcount,'same_position_shallow_embossments':dotcount,'original_painted_bar_layout_unchanged':True,'changed_original_ground_meshes':edits,'props':props}
(P/'patch-record.json').write_text(json.dumps(metadata,indent=2)+'\n');(P/'unchanged-meshes.json').write_text(json.dumps({'original':old_other,'revised':new_other},indent=2)+'\n')
# Restore original primary stage camera/resolution while retaining independent comparison cameras and frame2.
sc.camera=old_camera;sc.render.resolution_x,sc.render.resolution_y,sc.render.resolution_percentage=oldres;sc.cycles.samples=oldsamples;sc.render.filepath=oldfilepath;sc.render.threads_mode,sc.render.threads=oldthreads
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(P/'Rainline-Curb-PA82.blend'),compress=True)
sc.render.resolution_x=1180;sc.render.resolution_y=760;sc.render.resolution_percentage=100;sc.cycles.samples=20;sc.render.threads_mode='FIXED';sc.render.threads=4
render('near','02-after-local.jpg');render('context','04-after-context.jpg')
