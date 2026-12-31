import bpy,math,hashlib,json,time,random
import numpy as np
from pathlib import Path
from mathutils import Vector,Matrix,noise
o=Path(__file__).resolve().parent.parent;root=o.parent
base=root/'PA-79-sea-polish/Northglass-Cape-sea-polish.blend';summer=root/'PA-86-summer-sky/Northglass-Cape-summer-sky.blend'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(base)=='9a92c00c967489cad360f2d9747537ba1b2abfd1984bc6a5f6982b25646d1fa6'
assert sha(summer)=='c251cda2e75c3bae5a0625ee8a8b323a23437eaa8c18a900651b0559fa10a5b7'
bpy.ops.wm.open_mainfile(filepath=str(base));s=bpy.context.scene
old=list(s.objects);cliffs=[bpy.data.objects['Northglass | curved geological scarp'],bpy.data.objects['West Reed | detached cliff point']]
crownmat=bpy.data.materials['Headland top | rocky turf'];seamat=bpy.data.materials['Rainbreak sea | depth-colour artwork'].copy();seamat.name='Openwater | static varied reflection artwork'
day=bpy.data.worlds['01-Daybreaks'];over=bpy.data.worlds['02-Overcast'];day.use_fake_user=True;over.use_fake_user=True
# Append exact summer camera-only photographic option, no old scenery. Reuse equal packed HDR bytes to avoid duplication.
with bpy.data.libraries.load(str(summer),link=False) as (a,b):
 b.worlds=['PA86 | summer cloud opening - camera only']
summerworld=b.worlds[0];summerworld.name='PA151 | summer photographic sky (day)'
im0=next(n.image for n in day.node_tree.nodes if n.type=='TEX_ENVIRONMENT')
for n in summerworld.node_tree.nodes:
 if n.type=='TEX_ENVIRONMENT':
  assert hashlib.sha256(n.image.packed_file.data).hexdigest()==hashlib.sha256(im0.packed_file.data).hexdigest()
  n.image=im0
# All art units are arbitrary, no real place, elevations, physics or navigation.
def smooth(a,b,x):
 t=max(0.,min(1.,(x-a)/(b-a)));return t*t*(3-2*t)
def no(x,y,z,scl=.1):return noise.fractal(Vector((x*scl,y*scl,z)),.82,2.,4)
def add_mesh(name,verts,faces,mat):
 me=bpy.data.meshes.new(name+' mesh');me.from_pydata(verts,[],faces);me.update()
 ob=bpy.data.objects.new(name,me);s.collection.objects.link(ob);me.materials.append(mat)
 for p in me.polygons:p.use_smooth=True
 return ob
# New one-piece sculptural low rock island crown. A broad asymmetrical silhouette, no tiny cones or repeated ridge teeth.
cx,cy=6.,95.;rx,ry=59.,32.
def edge(a):return 1.+.105*math.sin(3*a+.42)+.075*math.cos(5*a-.64)+.035*math.sin(9*a+.8)
hill1c=6.8*math.exp(-(17/25)**2-(6/18)**2);hill2c=4.2*math.exp(-(24/18)**2-(4/12)**2)
centerz=-2.+13.8+hill1c+hill2c+4.5*no(0,0,3.1,.055)+1.1*no(0,0,7.6,.16)
verts=[(cx,cy,centerz)];rings=37;N=128
for k in range(1,rings+1):
 r=k/rings
 for j in range(N):
  a=2*math.pi*j/N;q=edge(a);x=cx+rx*r*q*math.cos(a);y=cy+ry*r*q*math.sin(a)
  # Soft broad asymmetry and short irregular exposures. Not a height dataset.
  hill1=6.8*math.exp(-((x-cx+17)/25)**2-((y-cy-6)/18)**2)
  hill2=4.2*math.exp(-((x-cx-24)/18)**2-((y-cy-4)/12)**2)
  g=no(x-cx,y-cy,3.1,.055);detail=no(x-cx,y-cy,7.6,.16)
  rim=1-smooth(.62,1.0,r)
  z=-2.+(13.8+hill1+hill2+4.5*g+1.1*detail)*rim
  z+=1.2*math.sin(2*a+.9)*smooth(.12,.45,r)*rim
  verts.append((x,y,z))
faces=[]
for j in range(N):faces.append((0,1+j,1+(j+1)%N))
for k in range(1,rings):
 p=1+(k-1)*N;q=p+N
 for j in range(N):faces.append((p+j,q+j,q+(j+1)%N,p+(j+1)%N))
crownmat=crownmat.copy();crownmat.name='Low crown | CC0 rocky turf and original muted tint'
crown=add_mesh('Main island | irregular low crown sculpture',verts,faces,crownmat)
uv=crown.data.uv_layers.new(name='UVMap')
for loop in crown.data.loops:
 x,y,z=crown.data.vertices[loop.vertex_index].co;uv.data[loop.index].uv=(x*.071,y*.077+z*.013)
a=crown.data.color_attributes.new(name='Dry grass and exposed soil',type='FLOAT_COLOR',domain='POINT')
for i,v in enumerate(crown.data.vertices):
 x,y,z=v.co;r=math.hypot((x-cx)/rx,(y-cy)/ry);var=no(x,y,12.1,.14)
 p=smooth(-.16,.48,var+.12)*smooth(3,13,z)
 # More rocky neutral top than painted intense green.
 a.data[i].color=(.77+.07*p,.68+.12*p,.64+.10*p,1.)
# Keep exact source rock mesh and UV bytes, place selected intact CC0 derivative scarp shapes on crown's sheltered rim.
def mesh_digest(m):
 coords=np.array([v.co[:] for v in m.vertices],dtype=np.float32);loops=np.array([l.vertex_index for l in m.loops],dtype=np.int32)
 uv=np.array([u.uv[:] for u in m.uv_layers.active.data],dtype=np.float32)
 return hashlib.sha256(coords.tobytes()+loops.tobytes()+uv.tobytes()).hexdigest()
meshproof={ob.name:{'mesh_sha':mesh_digest(ob.data),'source_name':ob.name} for ob in cliffs}
placed=[]
# Transform only. Distinct rock forms are old two sources, not new asset identities.
def place(src,tag,x,y,z,scale,angle,matgroup='main'):
 old=src.data;v=np.array([i.co[:] for i in old.vertices]);q=(v.min(0)+v.max(0))*.5;q[2]=v[:,2].min()
 ob=bpy.data.objects.new(tag,old);s.collection.objects.link(ob)
 ob.matrix_world=Matrix.Translation(Vector((x,y,z)))@Matrix.Rotation(angle,4,'Z')@Matrix.Diagonal(Vector((*scale,1.)))@Matrix.Translation(Vector(tuple(-q)))
 ob['source_mesh_immutable']=src.name;ob['art_depth_group']=matgroup
 placed.append((ob,src.name,matgroup))
 return ob
# Front lip is broken up with unequal scan sizes/angles; all main cliff bottoms overlap the static sea plane.
place(cliffs[0],'01 | broad warm rock front',-12,72,-1.8,(1.05,.78,1.38),.07)
place(cliffs[1],'02 | broken western shoulder',-47,89,-1.4,(.94,.88,1.37),-.50)
place(cliffs[0],'03 | east rough head',32,77,-1.65,(.83,.80,1.34),.67)
place(cliffs[1],'04 | low east toe',53,97,-1.6,(.60,.85,.9),1.2)
place(cliffs[0],'05 | back shoreline seam',-22,116,-1.5,(.8,.86,1.18),-2.55)
place(cliffs[1],'06 | far rim',29,118,-1.5,(.91,.94,1.10),2.85)
place(cliffs[1],'09 | middle broken rock buttress',12,62,-2.0,(.45,.62,1.00),.21)
place(cliffs[1],'10 | low uneven east shelf',55,78,-2.,(.43,.58,.76),1.41)
place(cliffs[1],'07 | separate small natural skerry',-82,117,-1.7,(.52,.55,.80),.32,'outer')
place(cliffs[0],'08 | narrow far rock shoulder',93,153,-1.95,(.38,.42,.64),-1.14,'outer')
# Add an artistic camera-only atmosphere wash using the identical actual horizon HDR from the prior licensed source.
# It does not illuminate other geometry and is not an atmospheric model.
sea_nodes=seamat.node_tree.nodes;sea_nodes['PA79 Horizon wash amount'].inputs['From Min'].default_value=140
sea_nodes['PA79 Horizon wash amount'].inputs['From Max'].default_value=1350
sea_nodes['PA79 Horizon wash amount'].inputs['To Max'].default_value=.93
sea_nodes['PA79 soften distant reflection'].inputs['From Min'].default_value=130
sea_nodes['PA79 soften distant reflection'].inputs['From Max'].default_value=690
sea_nodes['PA79 soften distant reflection'].inputs['To Max'].default_value=.105
# Break overly long reflected dark stripes seen in rejected wide preview with fine nonperiodic static shading.
sea_nodes['Normal Map'].inputs['Strength'].default_value=.70
matnt=seamat.node_tree;pos=sea_nodes.new('ShaderNodeNewGeometry');scale=sea_nodes.new('ShaderNodeVectorMath');scale.operation='MULTIPLY';scale.inputs[1].default_value=(.60,1.35,.70);matnt.links.new(pos.outputs['Position'],scale.inputs[0]);fine=sea_nodes.new('ShaderNodeTexNoise');fine.inputs['Scale'].default_value=.78;fine.inputs['Detail'].default_value=2.;fine.inputs['Roughness'].default_value=.63;matnt.links.new(scale.outputs[0],fine.inputs['Vector']);bump=sea_nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.22;bump.inputs['Distance'].default_value=.055;matnt.links.new(sea_nodes['Normal Map'].outputs[0],bump.inputs['Normal']);matnt.links.new(fine.outputs['Fac'],bump.inputs['Height']);matnt.links.new(bump.outputs[0],sea_nodes['Principled BSDF'].inputs['Normal'])
# New broad composition ocean surface. Texture field is a single nonperiodic reused PA79 visual image, no tile loops or actual wave calculations.
xs=[-1550,-1100,-750,-500,-380]+list(np.linspace(-300,300,193))+[380,500,750,1100,1550]
ys=[-1700,-900,-420,-280,-220]+list(np.linspace(-195,520,188))+[640,800,1040,1380,1760]
vv=[];cc=[]
for iy,y0 in enumerate(ys):
 for ix,x0 in enumerate(xs):
  x=float(x0);y=float(y0)
  # Artistic static surface subtle varied normals, only in painted texture region.
  z=.023*no(x,y,5.7,.17)+.013*no(x,y,8.4,.39)
  vv.append((x,y,z))
  th=math.atan2((y-cy)/ry,(x-cx)/rx);dist=math.hypot((x-cx)/rx,(y-cy)/ry)/edge(th)
  # Irregular shallow-looking painted cyan-grey margins. Not bathymetry, no simulation.
  mask=math.exp(-((dist-1.05)/.24)**2)
  p=smooth(-.36,.55,no(x,y,9.1,.17));mask*=.55+.45*p
  broad=.5+.5*max(-1.,min(1.,no(x,y,6.1,.026)))
  col=(.031+.011*broad,.060+.014*broad,.080+.016*broad)
  shade=(.100,.156,.161)
  c=[(1-.78*mask)*u+.78*mask*t for u,t in zip(col,shade)]
  # Sparse broken pale contact accents only; no perfect uniform foam ring.
  ink=smooth(.0,.75,no(x,y,13.8,.34))*smooth(.0,.8,no(x,y,4.6,.12))
  ink*=math.exp(-((dist-1.07)/.075)**2)*.12
  c=[v*(1-ink)+.32*ink for v in c];cc.append((*c,1.))
ff=[];nx=len(xs)
for j in range(len(ys)-1):
 for i in range(nx-1):
  a=j*nx+i;ff.append((a,a+1,a+nx+1,a+nx))
sea=add_mesh('Open water | nonperiodic static studio surface',vv,ff,seamat)
vcol=sea.data.color_attributes.new(name='Tint',domain='POINT',type='FLOAT_COLOR')
for a,c in zip(vcol.data,cc):a.color=c
uv=sea.data.uv_layers.new(name='UVMap')
for loop in sea.data.loops:
 x,y,z=sea.data.vertices[loop.vertex_index].co
 uv.data[loop.index].uv=((x+285)/570,(y+205)/715)
# Use existing source photographic environment directions and artistic factor; keep per-object material copy on object slots rather than modifying the original mesh materials.
def haze_material(src,label,base_mix,over_mix):
 m=src.copy();m.name=label;nt=m.node_tree;ns=nt.nodes;lk=nt.links
 out=next(n for n in ns if n.type=='OUTPUT_MATERIAL')
 oldsurf=out.inputs['Surface'].links[0].from_socket
 geo=ns.new('ShaderNodeNewGeometry');dir=ns.new('ShaderNodeVectorMath');dir.operation='SCALE';dir.inputs['Scale'].default_value=-1;lk.new(geo.outputs['Incoming'],dir.inputs[0])
 sep=ns.new('ShaderNodeSeparateXYZ');lk.new(dir.outputs[0],sep.inputs[0]);comb=ns.new('ShaderNodeCombineXYZ')
 lk.new(sep.outputs['X'],comb.inputs['X']);lk.new(sep.outputs['Y'],comb.inputs['Y']);comb.inputs['Z'].default_value=.018
 norm=ns.new('ShaderNodeVectorMath');norm.operation='NORMALIZE';lk.new(comb.outputs[0],norm.inputs[0])
 def photo(w):
  on=next(n for n in w.node_tree.nodes if n.type=='TEX_ENVIRONMENT')
  om=next(n for n in w.node_tree.nodes if n.type=='MAPPING')
  bg=next(n for n in w.node_tree.nodes if n.type=='BACKGROUND')
  mp=ns.new('ShaderNodeMapping');mp.vector_type='POINT';mp.inputs['Rotation'].default_value=om.inputs['Rotation'].default_value;mp.inputs['Scale'].default_value=om.inputs['Scale'].default_value
  lk.new(norm.outputs[0],mp.inputs['Vector'])
  te=ns.new('ShaderNodeTexEnvironment');te.image=on.image;lk.new(mp.outputs[0],te.inputs['Vector'])
  vg=ns.new('ShaderNodeVectorMath');vg.operation='SCALE';vg.inputs['Scale'].default_value=bg.inputs['Strength'].default_value*.91;lk.new(te.outputs['Color'],vg.inputs[0]);return vg.outputs[0]
 p1=photo(day);p2=photo(over)
 val=ns.new('ShaderNodeValue');val.name='PA151 light art selector';val.outputs[0].default_value=0.
 mx=ns.new('ShaderNodeMixRGB');lk.new(val.outputs[0],mx.inputs[0]);lk.new(p1,mx.inputs[1]);lk.new(p2,mx.inputs[2])
 em=ns.new('ShaderNodeEmission');lk.new(mx.outputs[0],em.inputs['Color']);em.inputs['Strength'].default_value=1
 diff=ns.new('ShaderNodeMath');diff.operation='MULTIPLY_ADD';lk.new(val.outputs[0],diff.inputs[0]);diff.inputs[1].default_value=over_mix-base_mix;diff.inputs[2].default_value=base_mix
 lp=ns.new('ShaderNodeLightPath');gate=ns.new('ShaderNodeMath');gate.operation='MULTIPLY';lk.new(lp.outputs['Is Camera Ray'],gate.inputs[0]);lk.new(diff.outputs[0],gate.inputs[1]);mxf=ns.new('ShaderNodeMixShader');lk.new(gate.outputs[0],mxf.inputs[0]);lk.new(oldsurf,mxf.inputs[1]);lk.new(em.outputs[0],mxf.inputs[2]);lk.new(mxf.outputs[0],out.inputs['Surface'])
 return m
rocmats={}
for ob,src,grp in placed:
 base_mat=ob.data.materials[0];key=(base_mat.name,grp)
 if key not in rocmats:rocmats[key]=haze_material(base_mat,base_mat.name+' | '+grp+' fixed-art haze',.11 if grp=='main' else .20,.17 if grp=='main' else .28)
 ob.material_slots[0].link='OBJECT';ob.material_slots[0].material=rocmats[key]
crown.data.materials[0]=haze_material(crownmat,'Low crown | gentle camera haze',.11,.17)
# Remove old scene composition and original cameras only from newly opened in-memory copy.
for ob in old:
 bpy.data.objects.remove(ob,do_unlink=True)
camdat=bpy.data.cameras.new('Wide landscape lens');cam=bpy.data.objects.new('Wide openwater composition camera',camdat);s.collection.objects.link(cam);s.camera=cam
cam.location=(0.,-157.,8.4);look=Vector((4,95,12.0));cam.rotation_euler=(look-cam.location).to_track_quat('-Z','Y').to_euler();camdat.lens=30.;camdat.clip_end=2500
s.name='Farwater | open natural rock island - static art'
s.world=summerworld
s.render.engine='CYCLES';s.cycles.samples=58;s.cycles.seed=151;s.cycles.use_denoising=False;s.cycles.adaptive_threshold=.064
s.render.resolution_x=1260;s.render.resolution_y=760;s.render.resolution_percentage=100
s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=96
s.render.filepath='//farwater-day.jpg'
s['scope']='One fictional civilian art composition; purely static materials/shapes, no real map, water-motion, navigation, military or gameplay.'
s['art_light_switch']='Day: PA151 summer world + selector=0; Overcast: 02-Overcast + selector=1. Both stationary art choices.'
# Remove orphan copies (same exact underlying licensed texture bytes retained).
bpy.ops.outliner.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True);bpy.ops.file.pack_all()
bpy.context.preferences.filepaths.save_version=0
dst=o/'Farwater-Island.blend';bpy.ops.wm.save_as_mainfile(filepath=str(dst),compress=True)
proof={'source_PA79_SHA':sha(base),'source_PA86_SHA':sha(summer),'new_blend_sha':sha(dst),'old_scan_mesh_data_proof':meshproof,'placed_meshes':{ob.name:{'old_source':src,'mesh_sha':mesh_digest(ob.data),'matrix':[[float(v) for v in r] for r in ob.matrix_world],'art_group':grp} for ob,src,grp in placed},'new_crown_mesh_vertices':len(crown.data.vertices),'new_sea_mesh_vertices':len(sea.data.vertices),'camera_matrix':[[float(x) for x in r] for r in cam.matrix_world],'camera_lens':camdat.lens,'packed_images':{i.name:{'sha256':hashlib.sha256(i.packed_file.data).hexdigest(),'size':list(i.size)} for i in bpy.data.images if i.type=='IMAGE' and i.packed_file},'scope':'fictional civilian open sea static art, not actual geographic map, water simulation, navigation, military or gameplay; no deployment.'}
(o/'build-proof.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2));print('SAVED',dst.stat().st_size,proof['new_blend_sha'],flush=True)
# Fast actual scene preview at identical composition, lower sample count. Preview will be inspected before final images.
s.render.resolution_percentage=60;s.cycles.samples=20;s.render.filepath=str(o/'work/preview-day.jpg');bpy.ops.render.render(write_still=True);print('PREVIEW_DONE',flush=True)
