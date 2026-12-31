"""PA-15-v2: background-only aesthetic extension to a fictional civic block.
Original PA-15 input is never written. No game/real-world map data."""
import bpy,bmesh,math,random,hashlib,json
from pathlib import Path
from mathutils import Vector,Matrix
from collections import defaultdict
R=Path(__file__).resolve().parent;BASE=R.parent
ORIG=BASE/'PA-1231-block';old=ORIG/'Morrow-Folio-Arcstep.blend'
fold=BASE/'PA-1231-highrise/models/Foldlight-Court-LOD2.glb'
vesper=BASE/'PA-1231-hotel/deliver/models/Vesper-far.glb'
bpy.ops.wm.open_mainfile(filepath=str(old));S=bpy.context.scene;S.frame_set(1)
bpy.context.preferences.filepaths.save_version=0
rng=random.Random(151502)
def hashfile(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def digest(o):
 h=hashlib.sha256();h.update(o.name.encode());h.update(str(tuple(round(i,7) for row in o.matrix_world for i in row)).encode())
 h.update(str(tuple(m.name for m in o.data.materials if m)).encode());h.update(str(len(o.data.vertices)).encode())
 for v in o.data.vertices:h.update(str(tuple(round(i,6) for i in v.co)).encode())
 for f in o.data.polygons:h.update(str((tuple(f.vertices),f.material_index)).encode())
 return h.hexdigest()
original={o.name:digest(o) for o in S.objects if o.type=='MESH'}
def bounds(objects):
 p=[o.matrix_world@Vector(v) for o in objects if o.type=='MESH' for v in o.bound_box];return [[min(q[i] for q in p) for i in range(3)],[max(q[i] for q in p) for i in range(3)]]
def collection(n):
 c=bpy.data.collections.new(n);S.collection.children.link(c);return c
def relink(o,c):
 for cc in list(o.users_collection):cc.objects.unlink(o)
 c.objects.link(o)
exterior=collection('07 • PA15v2 perimeter ground / original asphalt and local park parcels')
buildings=collection('08 • PA15v2 existing rear streetwalls and two far-LOD towers')
cladding=collection('09 • PA15v2 endwall facade details (existing buildings)')
forest=collection('10 • PA15v2 trees from existing three far prototypes')
mats=bpy.data.materials
# New ground meshes live outside x/y = +/-32m primary junction geometry.
def addmesh(name,vs,fs,mat,col):
 me=bpy.data.meshes.new(name);me.from_pydata(vs,[],fs);me.update();me.materials.append(mat)
 o=bpy.data.objects.new(name,me);col.objects.link(o);return o
def patch(n,xa,xb,ya,yb,z,m,UV=None,col=exterior):
 if xb<=xa or yb<=ya:return
 o=addmesh(n,[(xa,ya,z),(xb,ya,z),(xb,yb,z),(xa,yb,z)],[(0,1,2,3)],m,col)
 if UV:
  lay=o.data.uv_layers.new(name='Existing asphalt atlas slice')
  for u,v in zip(lay.data,UV):u.uv=v
 return o
# Reuse original road atlas at preserved metric density; choose the existing edge
# strip, where only the existing double centre line remains in the source image.
asph=mats['Bituminous aggregate'];sek=mats['Sidewalk 2'];curb=mats['Weathered pale curb stone']
for axis,end in [('N',73.3),('S',88),('E',83),('W',83)]:
 at=32.001;span=11.50
 while at<end:
  b=min(at+span,end);f=(b-at)/64
  if axis in ('N','S'):
   lo,hi=(at,b) if axis=='N' else (-b,-at)
   patch('EXT | texture-matched road continuation '+axis,-5.68,5.68,lo,hi,-.006,asph,[(.5-5.68/64,1-f),(.5+5.68/64,1-f),(.5+5.68/64,1),(.5-5.68/64,1)])
  else:
   lo,hi=(at,b) if axis=='E' else (-b,-at)
   patch('EXT | texture-matched road continuation '+axis,lo,hi,-5.68,5.68,-.006,asph,[(1-f,.5-5.68/64),(1,.5-5.68/64),(1,.5+5.68/64),(1-f,.5+5.68/64)])
  at=b
# Thin slabs are only decorative edging beyond the old core.
batch={}
faces=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
def box(col,n,m,x,y,z,dx,dy,dz):
 key=(col,n,m);vs,fs=batch.setdefault(key,([],[]));off=len(vs)
 vs.extend([(x+a*dx*.5,y+b*dy*.5,z+c*dz*.5) for a,b,c in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]])
 fs.extend(tuple(off+i for i in f) for f in faces)
for s in (-1,1):
 for k in range(32,83):
  box(exterior,'New outside-core curb from existing stone palette',curb,s*5.83,k+.5,.058,.27,.96,.136)
  box(exterior,'New outside-core curb from existing stone palette',curb,s*5.83,-k-.5,.058,.27,.96,.136)
  box(exterior,'New outside-core curb from existing stone palette',curb,k+.5,s*5.83,.058,.96,.27,.136)
  box(exterior,'New outside-core curb from existing stone palette',curb,-k-.5,s*5.83,.058,.96,.27,.136)
 # original sidewalks y32..96 and x32..96 stay as-is; place the new paths just behind them
 a,b=(10.63,20.25) if s>0 else (-20.25,-10.63)
 patch('EXT | rear paved sidewalk/lot seam',a,b,32,93.2,.045,sek)
 patch('EXT | east-west rear paved lot seam',32,93.2,a,b,.045,sek)
 patch('EXT | east-west rear paved lot seam',-93.2,-32,a,b,.045,sek)
# Softly graded grass parcels; vertex tint under physically sized meadow plots.
def gmat():
 m=bpy.data.materials.new('EXT | existing-vegetation palette meadow');m.diffuse_color=(.12,.20,.085,1);m.use_nodes=True
 bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Roughness'].default_value=.9;n=m.node_tree.nodes.new('ShaderNodeVertexColor');n.layer_name='meadow_tint';m.node_tree.links.new(n.outputs['Color'],bs.inputs['Base Color']);return m
meadow=gmat()
def landheight(x,y):
 return -.018+(max(0,y-94)/61)**1.65*(1.0+1.55*(.54+.46*math.sin(x*.065+y*.12))+1.05*(.54+.46*math.cos(x*.12-y*.095)))
def grass(n,xa,xb,ya,yb):
 nx=max(2,math.ceil((xb-xa)/3.3));ny=max(2,math.ceil((yb-ya)/3.3));v=[];f=[];C=[]
 for j in range(ny+1):
  y=ya+(yb-ya)*j/ny
  for i in range(nx+1):
   x=xa+(xb-xa)*i/nx;v.append((x,y,landheight(x,y)))
   t=.6+.26*math.sin(x*.117+y*.104)+.10*math.cos(x*.293-y*.26)+rng.uniform(-.06,.06);t=max(.25,min(1,t));C.append((.085+.095*t,.119+.13*t,.042+.051*t,1))
 for j in range(ny):
  for i in range(nx):
   a=j*(nx+1)+i;f.append((a,a+1,a+nx+2,a+nx+1))
 o=addmesh(n,v,f,meadow,exterior);col=o.data.color_attributes.new(name='meadow_tint',type='FLOAT_COLOR',domain='POINT')
 for a,c in zip(col.data,C):a.color=c
 return o
for s in (-1,1):
 x1,x2=(20.26,155) if s>0 else (-155,-20.26)
 grass('EXT | landscaped behind rear street blocks',x1,x2,32.001,94)
 x1,x2=(32.001,155) if s>0 else (-155,-32.001)
 grass('EXT | landscaped beyond side street',x1,x2,20.25,32.000)
grass('EXT | distant soft park ridge',-155,155,94.001,155)
# Store verified building plot footprints. No overlap with old core or added towers.
occupied=[]
def addplot(n,b):
 occupied.append((n,b));return b
# Existing AABB primary plots.
orig_cols=[c for c in S.collection.children if c.name.startswith(('02','03','04','05'))]
for c in orig_cols:addplot(c.name,bounds(c.objects))
def islands(o):
 b=bmesh.new();b.from_mesh(o.data);seen=set()
 for v in b.verts:
  if v in seen:continue
  todo=[v];verts=[];seen.add(v)
  while todo:
   q=todo.pop();verts.append(q)
   for e in q.link_edges:
    k=e.other_vert(q)
    if k not in seen:seen.add(k);todo.append(k)
  pts=[o.matrix_world@a.co for a in verts];lo=[min(p[i] for p in pts) for i in range(3)];hi=[max(p[i] for p in pts) for i in range(3)]
  yield b,verts,lo,hi
 b.free()
# Snapshot true existing streetshell plot bounds (not decorative boxes).
for o in list(S.objects):
 if o.name.startswith('ROAD | Distant streetscape / Facade') or o.name.startswith('ROAD | Street architecture / Facade'):
  for _,vs,lo,hi in islands(o):addplot('existing block core',[lo,hi])
def clear(b,pad=.05):
 for n,A in occupied:
  if all(min(b[1][i],A[1][i]+pad)-max(b[0][i],A[0][i]-pad)>0 for i in range(2)):return False
 return True
def plaza(n,b):
 # A small paved apron around each lot. Its top is behind the original sidewalks.
 a,c=b;patch('EXT | pedestrian aprons '+n,a[0]-.45,c[0]+.45,a[1]-.5,c[1]+.5,.046,sek)
additions=[]
def import_tower(p,name,xyz,rotation):
 before=set(S.objects);bpy.ops.import_scene.gltf(filepath=str(p));new=[o for o in S.objects if o not in before]
 tf=Matrix.Translation(Vector(xyz))@Matrix.Rotation(math.radians(rotation),4,'Z')
 copied=[]
 for o in new:
  if o.type!='MESH':continue
  M=o.matrix_world.copy();o.parent=None;o.matrix_world=tf@M;relink(o,buildings);o.name='EXT | '+name+' | '+o.name;copied.append(o)
 for o in new:
  if o.type!='MESH':bpy.data.objects.remove(o,do_unlink=True)
 bpy.context.view_layer.update();b=bounds(copied)
 if not clear(b,.15):raise RuntimeError('tower plot overlaps '+name+str(b))
 addplot(name,b);plaza(name,b)
 additions.append({'identity':name,'source':str(p.relative_to(BASE)),'position':xyz,'orientation_deg':rotation,'bounds':b,'instance_count':1,'new_model':False})
 return copied
import_tower(fold,'Existing Foldlight far',(-54.0,56.0,.10),0)
import_tower(vesper,'Existing Vesper far',(64.0,55.0,.10),-8)
# A visible pedestrian spine links each tower apron to the prior sidewalk,
# with modest contrasting stone borders. These are visual paths only.
for tag,xa,xb,y0,y1 in [('Foldlight walk',-55.4,-52.4,20.25,46.95),('Vesper walk',60.2,63.8,20.25,41.03)]:
 patch('EXT | '+tag,xa,xb,y0,y1,.043,sek)
 for x in [xa,xb]:box(exterior,'Existing curb trim for '+tag,curb,x,(y0+y1)/2,.040,.125,y1-y0,.12)

# Reuse two original near street-wall buildings, taking only disconnected full mesh islands from their existing plots.
def street_template(which):
 c=Vector((-15.5,-24,0)) if which=='A' else Vector((-25.4,-26.4,0));parts={}
 for o in list(S.objects):
  if not o.name.startswith('ROAD | Street architecture /'):continue
  for bm,vs,lo,hi in islands(o):
   x=(lo[0]+hi[0])/2;y=(lo[1]+hi[1])/2
   include=((-20.15<=x<=-9.65 and -29.65<=y<=-18.30) if which=='A' else (-31<=x<-20.15 and -31.1<=y<=-21.85))
   if not include:continue
   m=o.data.materials[0];v,f=parts.setdefault(m,([],[]));ofs=len(v);ind={q:ofs+i for i,q in enumerate(vs)};v.extend([o.matrix_world@q.co-c for q in vs])
   ff={t for q in vs for t in q.link_faces};f.extend([tuple(ind[q] for q in t.verts) for t in ff if all(q in ind for q in t.verts)])
 return parts
def prototype(n):
 obs=[]
 for mat,(v,f) in street_template(n).items():
  me=bpy.data.meshes.new('Existing rear block '+n+'/'+mat.name);me.from_pydata(v,[],f);me.update();me.materials.append(mat);obs.append(me)
 return obs
prototypes={n:prototype(n) for n in ('A','B')}
def block(n,which,x,y,rot):
 tf=Matrix.Translation(Vector((x,y,.10)))@Matrix.Rotation(math.radians(rot),4,'Z');obs=[]
 for m in prototypes[which]:
  o=bpy.data.objects.new('EXT | Existing streetwall '+n+' / '+m.name,m);buildings.objects.link(o);o.matrix_world=tf;obs.append(o)
 bpy.context.view_layer.update();b=bounds(obs)
 if not clear(b,.3):raise RuntimeError('streetwall plot overlap '+n+str(b))
 addplot(n,b);plaza(n,b)
 additions.append({'identity':'Existing original rear block '+which,'instance':n,'position':[x,y,.10],'orientation_deg':rot,'bounds':b,'new_model':False})
for id,which,x,y,rot in [
 ('NW frontage 1','A',-32.5,56,-90),('NW frontage 2','B',-39,79,-90),('NW frontage 3','A',-76,70,-90),('NW frontage 4','B',-96,87,-90),
 ('NE frontage 1','B',33.5,57,180),('NE frontage 2','A',43,81,180),('NE frontage 3','B',87,63,180),('NE frontage 4','A',98,87,180)]:
 block(id,which,x,y,rot)
# Add real framed relief to two already existing plain distant end walls. No new building or source wall change.
def dress_endwall(x,ya,yb,H,normal,n):
 stone=mats['Off-white ceramic'];dark=mats['Roof and slab flashing'];outer=mats['Weathered pale curb stone']
 for row,z in enumerate([2.9+i*2.65 for i in range(int((H-3)/2.65)+1)]):
  if z+1.1>H-.55:continue
  for j,y in enumerate([ya+1.5,(ya+yb)/2,yb-1.5]):
   face=x+normal*.025
   glass=mats['Recessed glass '+str((row+j)%4)]
   box(cladding,n+' deep shadow backing',dark,face+normal*.025,y,z,.10,1.51,1.72)
   box(cladding,n+' glazing panel',glass,face+normal*.088,y,z,.024,1.27,1.47)
   for dy in (-.68,.68):box(cladding,n+' side frame',stone,face+normal*.120,y+dy,z,.18,.11,1.69)
   for dz in (-.775,.775):box(cladding,n+' horizontal frame',stone,face+normal*.120,y,z+dz,.18,1.47,.10)
   box(cladding,n+' sash divider',dark,face+normal*.15,y,z,.11,.049,1.45)
   box(cladding,n+' window sill',outer,face+normal*.161,y,z-.88,.34,1.68,.12)
 # Low cornice and simple service plinth add scale to old blank walls.
 box(cladding,n+' base trim',outer,x+normal*.07,(ya+yb)/2,.19,.19,yb-ya,.33)
 box(cladding,n+' cornice trim',stone,x+normal*.07,(ya+yb)/2,H-.24,.22,yb-ya,.16)
dress_endwall(52.8,10.60,18.60,16,-1,'E-side existing white building west end')
dress_endwall(-32.8,9.80,17.80,8,1,'W-side existing brown building east end')
# Finalize small decorative components before planting.
for (col,n,m),(v,f) in batch.items():addmesh('EXT | '+n+' | '+m.name,v,f,m,col)
# Reuse the three already verified distant tree species (two linked meshes per species).
existing_trees=next(c for c in S.collection.children if c.name.startswith('05 •'))
proto={}
for species in ['River_Ash','Park_Oak','Slender_Ash']:
 obs=[o for o in existing_trees.objects if species in o.name]
 assert len(obs)==2
 b=bounds(obs);anchor=Vector(((b[0][0]+b[1][0])/2,(b[0][1]+b[1][1])/2,b[0][2]))
 proto[species]=(obs,anchor,b)
positions=[
 (48.55,23.1),(48.4,30.2),(55.2,29.0),(69.6,31.5),(74.2,35.8),(-33.2,34.7),(-38.0,41.8),(-37.5,49.1),(-68.0,44.2),
 (-66,60),(-57,70),(-52.2,76),(-48,68),(-26.5,71),(-30,89),(-56.0,90),(-69.0,88),(-84,86),(-91,75),
 (29.2,44),(38,42),(43.5,51),(45.0,66),(48.0,73),(55,75),(70,72),(78.5,82),(86.2,82),(99.4,70),
 (34,91),(56,91),(85,94)]
# Soft continuous rear park edge beyond the background streetwalls. Spread existing tree
# variants without lining the entire horizon in cloned equal-height silhouettes.
for y in [101,115,131]:
 for i,x in enumerate(range(-121,122,16)):
  positions.append((x+rng.uniform(-3.5,3.5),y+rng.uniform(-3.4,3.4)))
placed=[]
for px,py in positions:
 species=list(proto)[len(placed)%3];obs,anchor,pb=proto[species];scale=rng.uniform(.82,1.10);rot=rng.uniform(-180,180);z=landheight(px,py)+.02
 radius=math.sqrt((pb[1][0]-pb[0][0])**2+(pb[1][1]-pb[0][1])**2)*scale*.5
 bb=[[px-radius,py-radius,z],[px+radius,py+radius,z+8]]
 if not clear(bb,.35) or any(math.hypot(px-x,py-y)<(radius+rad)*.80 for x,y,rad in placed):continue
 tf=Matrix.Translation(Vector((px,py,z)))@Matrix.Rotation(math.radians(rot),4,'Z')@Matrix.Diagonal((scale,scale,scale,1))@Matrix.Translation(-anchor)
 for source in obs:
  o=bpy.data.objects.new('EXT | '+species+' / existing far tree instance '+str(len(placed)).zfill(2),source.data);forest.objects.link(o);o.matrix_world=tf@source.matrix_world
 placed.append((px,py,radius))
bpy.context.view_layer.update()
assert all(digest(bpy.data.objects[k])==v for k,v in original.items())
bpy.ops.file.pack_all()
S.frame_set(1);S.camera=bpy.data.objects['01 • Whole block from south']
bpy.ops.wm.save_as_mainfile(filepath=str(R/'Morrow-Folio-Arcstep-v2.blend'),compress=True)
for o in S.objects:o.select_set(o.type=='MESH' and o.name.startswith('EXT |'))
bpy.ops.export_scene.gltf(filepath=str(R/'PA15v2-perimeter-only.glb'),export_format='GLB',use_selection=True,export_apply=True,export_lights=False,export_cameras=False,export_animations=False)
# Preserve original input hashes, used prototype count and actual unchanged mesh digests.
out={'input_files':{str(p.relative_to(BASE)):hashfile(p) for p in (old,ORIG/'PA-1231-Block-Morrow-Folio-Arcstep.zip',fold,vesper)},'original_mesh_objects_unchanged':len(original),'original_mesh_digests':original,'reused_existing_building_instances':additions,'new_building_designs':0,'used_tree_prototypes':list(proto),'tree_instances':len(placed),'tree_instance_positions':placed,'extension_meshes':sum(1 for o in S.objects if o.type=='MESH' and o.name.startswith('EXT |')),'original_source_folders_read_only':True}
(R/'extension-evidence.json').write_text(json.dumps(out,indent=2,ensure_ascii=False))
