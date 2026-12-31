"""PA-29-v2: preserve original LOD0, optimize static exterior geometry of independent LOD1/2. Blender 4.3."""
import bpy,sys,os,shutil,json,hashlib,math
from pathlib import Path
from mathutils import Vector
if '--' in sys.argv:
 vals=sys.argv[sys.argv.index('--')+1:];orig=Path(vals[0]).resolve();root=Path(vals[1]).resolve()
else:
 root=Path(__file__).resolve().parent.parent;orig=root.parent/'PA-1231-gardentower'
root.mkdir(parents=True,exist_ok=True);(root/'models').mkdir(exist_ok=True);(root/'editable').mkdir(exist_ok=True)
# Only the LOD0 byte copy is used. Do not re-export/recompress the near asset.
src0=orig/'models/LOD0.glb';target0=root/'models/LOD0.glb';sha=hashlib.sha256(src0.read_bytes()).hexdigest();assert sha=='62e79fc387f8aecc29bb44f7d76c70a89cf7fc78aecd421a1ac5737437d59e28'
shutil.copyfile(src0,target0);assert hashlib.sha256(target0.read_bytes()).hexdigest()==sha
B=orig/'Cascade-Garden.blend'
F=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
def replace_mesh(o,vs,fs):
 if not fs:return False
 m=bpy.data.meshes.new(o.data.name);m.from_pydata(vs,[],fs);m.update()
 for mat in o.data.materials:m.materials.append(mat)
 old=o.data;o.data=m
 if old.users==0:bpy.data.meshes.remove(old)
 return True
def coords(o):return [tuple(v.co) for v in o.data.vertices]
def emit(v,f,vs,fs):
 off=len(v);v.extend(vs);f.extend(tuple(off+j for j in x) for x in fs)
def bounds(vs):
 a=[min(v[i] for v in vs) for i in range(3)];b=[max(v[i] for v in vs) for i in range(3)]
 return a,b,[(a[i]+b[i])/2 for i in range(3)],[b[i]-a[i] for i in range(3)]
def boxfaces(o,mode,lod):
 # Original geometry builder's box vertex ordering is known, but check actual data.
 src=coords(o);assert len(src)%8==0;v=[];f=[]
 for i in range(0,len(src),8):
  p=src[i:i+8];a,b,c,d=bounds(p);axes=[]
  if mode=='top':faces=[1]
  elif mode=='rail':
   if lod==1:
    faces=[2,3,4,5] # keep full outer sides at medium range
   else:
    # Two crossed broad quads preserve thin metallic silhouettes at distant screen scales.
    hx=d[0]*.67;hy=d[1]*.67;x,y,z=c
    emit(v,f,[(x-hx,y,a[2]),(x+hx,y,a[2]),(x+hx,y,b[2]),(x-hx,y,b[2]),(x,y-hy,a[2]),(x,y+hy,a[2]),(x,y+hy,b[2]),(x,y-hy,b[2])],[(0,1,2,3),(4,5,6,7)])
    continue
  else:
   if mode=='mullion':axis=0 if d[0]>d[1] else 1
   else:axis=0 if d[0]<d[1] else 1
   sign=1 if c[axis]>=0 else -1
   front={(0,1):3,(0,-1):5,(1,1):4,(1,-1):2}[(axis,sign)]
   if mode=='glass':faces=[front]
   elif mode=='sill':faces=[front,1]
   else:
    # Retain outer face and one top face for horizontal bevel/shade. Vertical bars use front and two sides in medium.
    if lod==1 and mode=='mullion':faces=[front,2,4] if axis==0 else [front,3,5]
    elif mode=='transom' and lod==1:faces=[front,1]
    else:faces=[front]
  subset=sorted(set(x for z in faces for x in F[z]));idx={a:j for j,a in enumerate(subset)}
  emit(v,f,[p[j] for j in subset],[tuple(idx[x] for x in F[k]) for k in faces])
 return replace_mesh(o,v,f)
def leafcards(o,lod):
 v=[];f=[];p=coords(o);assert len(p)%5==0
 for j in range(0,len(p),5):
  if lod==2 and (j//5)%4==3:continue # 75% silhouettes, same leaf outer diamonds
  emit(v,f,p[j:j+4],[(0,1,2),(0,2,3)])
 return replace_mesh(o,v,f)
def crowns(o,lod):
 if lod==1:return True
 p=coords(o);assert len(p)%16==0;v=[];f=[]
 for i in range(0,len(p),16):
  # Retain extremal X and Y points of the two seven-vertex rings plus poles.
  ids=[0,2,3,4,5,7,9,10,11,12,14,15];vs=[p[i+j] for j in ids]
  fs=[(j,(j+1)%5,(j+1)%5+5,j+5) for j in range(5)]+[(10,(j+1)%5,j) for j in range(5)]+[(11,5+j,5+(j+1)%5) for j in range(5)]
  emit(v,f,vs,fs)
 return replace_mesh(o,v,f)
def blossoms(o,lod):
 p=coords(o);assert len(p)%12==0;v=[];f=[]
 for i in range(0,len(p),12):
  if lod==2 and i//12%2:continue
  a,b,c,d=bounds(p[i:i+12]);x,y,z=c
  emit(v,f,[(b[0],y,z),(x,b[1],z),(a[0],y,z),(x,a[1],z),(x,y,b[2]),(x,y,a[2])],[(4,j,(j+1)%4) for j in range(4)]+[(5,(j+1)%4,j) for j in range(4)])
 return replace_mesh(o,v,f)
meta={}
for lod in [1,2]:
 bpy.ops.wm.open_mainfile(filepath=str(B));bpy.context.preferences.filepaths.save_version=0;s=bpy.context.scene
 counts={};removed=[]
 for o in list(s.objects):
  if o.type!='MESH':
   bpy.data.objects.remove(o,do_unlink=True);continue
  names=o.name.split(' | ');k=names[1] if len(names)>=3 else o.name
  o.data.calc_loop_triangles();pre=len(o.data.loop_triangles)
  keep=True
  if k=='Render backdrop' or k=='Branched stems':keep=False
  elif k=='Separate leaves':keep=leafcards(o,lod)
  elif k=='Hedge cluster':keep=crowns(o,lod)
  elif k=='Flower heads':keep=blossoms(o,lod)
  elif k in ['Staggered paving','Soil well']:keep=boxfaces(o,'top',lod)
  elif k=='Handrail mullions':keep=boxfaces(o,'rail',lod)
  elif k=='Deep window bay glass':keep=boxfaces(o,'glass',lod)
  elif k=='Aluminum mullion':keep=boxfaces(o,'mullion',lod)
  elif k=='Transom':keep=boxfaces(o,'transom',lod)
  elif k=='Inset sill shadow':keep=boxfaces(o,'sill',lod)
  elif k=='Vent detail':keep=boxfaces(o,'transom',lod)
  elif lod==2 and (k.startswith('CASCADE  GARDENS') or k.startswith('CC0 forecourt planter') or k=='Door pull'):keep=False
  if keep:
   o.data.calc_loop_triangles();post=len(o.data.loop_triangles)
  else:
   post=0;removed.append(o.name);bpy.data.objects.remove(o,do_unlink=True)
  a=counts.setdefault(k,[0,0]);a[0]+=pre;a[1]+=post
 # ensure one frame and editable metadata independent from the original source
 for o in s.objects:o['lod_candidate']=lod
 p=root/'editable'/f'Cascade-Garden-LOD{lod}-v2.blend';bpy.ops.wm.save_as_mainfile(filepath=str(p),compress=True)
 bpy.ops.object.select_all(action='DESELECT')
 for o in s.objects:
  if o.type=='MESH':o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(root/'models'/f'LOD{lod}.glb'),export_format='GLB',use_selection=True,export_yup=True,export_draco_mesh_compression_enable=False)
 meta['LOD'+str(lod)]={'groups_triangles_before_after':counts,'totalTriangles':sum(v[1] for v in counts.values()),'sourceBlend':p.name,'removedObjects':removed}
(root/'repair-summary.json').write_text(json.dumps(meta,indent=2,ensure_ascii=False))
