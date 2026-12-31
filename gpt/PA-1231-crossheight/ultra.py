import bpy,math,random,hashlib,json
from pathlib import Path
from mathutils import Vector,Matrix
from math import cos,sin,pi
P=Path(__file__).resolve().parent;SRC=P.parent/'PA-1231-helioarc'/'HelioArc-LOD1.glb'
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
sha_before=hashlib.sha256(SRC.read_bytes()).hexdigest();bpy.ops.import_scene.gltf(filepath=str(SRC))
drop=['L1 / Individual low spandrel','L1 / Individual high spandrel','L1 / Deep curtain wall metal jamb','L1 / Deep right jamb','L1 / Recessed individual glazing','L1 / Vertical bronze pane bars','L1 / Folded vertical sun fins','L1 / Horizontal pane crossbar','L1 / Vertical porcelain infill','L1 / Intermittent diagonal decorative fin','L1 / Thin sill edge']
removed=[]
for o in list(sc.objects):
 if any(o.name.startswith(p) for p in drop):
  removed.append(o.name);bpy.data.objects.remove(o,do_unlink=True)
# Copied pure mathematical curve from PA43 creator (original project input), to preserve its exact perimeter.
def make_path(wing):
 C=[Vector(v) for v in ([(-26,7),(-28,-6),(-16,-11),(-3.8,-3)] if wing==0 else [(3.8,-3),(13,-11.5),(26,-6.5),(26,5.5)])]
 def calc(t):
  u=1-t;p=C[0]*u**3+3*C[1]*u*u*t+3*C[2]*u*t*t+C[3]*t**3;v=(3*u*u*(C[1]-C[0])+6*u*t*(C[2]-C[1])+3*t*t*(C[3]-C[2])).normalized();return p,v,Vector((v.y,-v.x))
 dense=[calc(i/720)[0] for i in range(721)];cum=[0]
 for a,b in zip(dense,dense[1:]):cum.append(cum[-1]+(b-a).length)
 r=random.Random(323+wing);weights=[r.uniform(.74,1.26) for j in range(25 if wing==0 else 23)];total=sum(weights);targets=[0]+[sum(weights[:i+1])/total*cum[-1] for i in range(len(weights))]
 import bisect
 ts=[]
 for x in targets:
  j=bisect.bisect_left(cum,x);ts.append(0 if j<1 else min(1,(j-1+(x-cum[j-1])/(cum[j]-cum[j-1]+1e-9))/720))
 out=[];W=4.7 if wing==0 else 4.35
 for t in ts:
  p,v,n=calc(t);out.append(p+n*W)
 pe,ve,ne=calc(1)
 if wing==1:
  for j in range(1,13):a=pi*j/13;out.append(pe+W*(ne*cos(a)+ve*sin(a)))
 for t in ts[::-1]:
  p,v,n=calc(t);out.append(p-n*W)
 ps,vs,ns=calc(0)
 if wing==0:
  for j in range(1,13):a=pi*j/13;out.append(ps+W*(-ns*cos(a)-vs*sin(a)))
 contour=[]
 for v in out:
  if not contour or (v-contour[-1]).length>.0001:contour.append(v)
 return contour
def frames(c):
 result=[]
 for i,p in enumerate(c):
  q=c[(i+1)%len(c)];v=q-p;L=v.length;d=v.normalized();n=Vector((d.y,-d.x));result.append((p,d,n,L))
 return result
def xyz(s,u,d,z):
 p,v,n,L=s;q=p+v*u+n*d;return(q.x,q.y,z)
mat=lambda n:bpy.data.materials[n]
cer=mat('Mist white ceramic');shade=mat('Neutral spandrel');steel=mat('Brushed stainless mullions');bronze=mat('Bronze anodized blades');ink=mat('Dark graphite window reveals');pearl=mat('Pearl glazed ceramic')
g=[mat('Curtain pane / '+str(i)) for i in range(6)];warm=[mat('Office interior shade / '+str(i)) for i in range(3)]
def pane(wing,f,i,j):
 r=random.Random(19974+wing*12527+f*383+i*21+j)
 return r.choice(warm) if r.random()<.36 else r.choice(g)
D={};count=0
def add(group,vs,fs,m):
 global count
 V,F=D.setdefault((group,m.name),([],[]));k=len(V);V.extend(vs);F.extend(tuple(k+i for i in ff) for ff in fs)
 count+=sum(len(f)-2 for f in fs)
def face(n,s,a,b,d,z0,z1,m):
 add(n,[xyz(s,a,d,z0),xyz(s,b,d,z0),xyz(s,b,d,z1),xyz(s,a,d,z1)],[(0,1,2,3)],m)
def fin(n,s,a,b,y0,y1,z0,z1,m):
 # Entire vertical strip projects from facade and maintains the visible character of folded frames.
 v=[xyz(s,u,d,z) for z in (z0,z1) for u,d in [(a,y0),(b,y0),(b+.025,y1),(a-.015,y1+.038)]]
 add(n,v,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],m)
for wing,F in [(0,16),(1,12)]:
 z0=5.1;H=3.3;T=z0+F*H;S=frames(make_path(wing))
 for i,s in enumerate(S):
  L=s[3]
  # Dark rear support plane + three-dimensional narrow continuous vertical fin, not a texture-only box.
  face('LOD2 continuous behind-panel shell',s,-.01,L+.01,-.18,z0-.02,T,ink)
  ext=.27+(.13 if (i+wing)%4==0 else 0)+.14
  fin('LOD2 continuous modeled vertical fins',s,-.047,.077,.045,ext,z0-.01,T+.01,bronze if (i+wing)%3==0 else steel)
  face('LOD2 flat corner right jamb',s,L-.10,L+.018,.099,z0,T,ink)
  for f in range(F):
   z=z0+f*H;style=(i+2*f+wing*3)%7;lo=z+(.32 if style in [0,1,4] else .53);hi=z+H-(.29 if style in [2,4,6] else .47)
   if style==3:lo=z+.72;hi=z+2.72
   m=cer if style in [0,1,3,5] else shade
   # Kept real planes and material per opening, same per-floor pane choice; no baked false skyline.
   face('LOD2 curved spandrel lower',s,0,L,.10,z+.08,lo,m)
   face('LOD2 curved spandrel upper',s,0,L,.10,hi,z+H-.055,m)
   uv0=.21 if style in [2,6] else .12;uv1=L-.10
   if uv1-uv0<.36:uv0,uv1=.08,L-.08
   if style in [2,6]:face('LOD2 alternating porcelain inserts',s,.055,.20,.13,lo,hi,pearl)
   parts=3 if style in [0,5] else (1 if style==3 else 2)
   for j in range(parts):
    a=uv0+(uv1-uv0)*j/parts;b=uv0+(uv1-uv0)*(j+1)/parts
    face('LOD2 separate recessed pane planes',s,a+.026,b-.026,-.115,lo+.045,hi-.045,pane(wing,f,i,j))
    if j>0:face('LOD2 bronze pane divides',s,a-.025,a+.025,-.060,lo,hi,bronze)
    if style in [1,3,4]:
     bar=lo+(hi-lo)*(.58 if (i+f)%2==0 else .38);face('LOD2 pane crossbars',s,a+.01,b-.01,-.060,bar-.024,bar+.024,steel)
# Preserve existing base, ground doors, atrium (its own meshes), curved belt courses and repaired solid roof exactly.
for (n,mn),(vs,fs) in D.items():
 me=bpy.data.meshes.new(n);me.from_pydata(vs,[],fs);me.update();ob=bpy.data.objects.new(n+' / '+mn,me);sc.collection.objects.link(ob);m=mat(mn);me.materials.append(m)
 if m in (cer,bronze):
  uv=me.uv_layers.new(name='Material repeat')
  for p in me.polygons:
   axis=max(range(3),key=lambda k:abs(p.normal[k]))
   for li in p.loop_indices:
    q=me.vertices[me.loops[li].vertex_index].co;uv.data[li].uv=((q.y if axis==0 else q.x)/2.35,(q.y if axis==2 else q.z)/2.35)
bpy.ops.object.select_all(action='SELECT');bpy.ops.export_scene.gltf(filepath=str(P/'HelioArc-LOD2.glb'),export_format='GLB',use_selection=True,export_extras=True,export_animations=False,export_texcoords=True)
assert hashlib.sha256(SRC.read_bytes()).hexdigest()==sha_before
(P/'ultra-origin.json').write_text(json.dumps({'derived_from':SRC.name,'source_original_sha256':sha_before,'removed_original_far_wing_mesh_objects':removed,'new_triangle_count_for_replacement_wing_surface':count,'retained':'Podium, ground doors, curved belts, corrected solid roof, atrium, original licensed plaza fountain; new individual colored pane planes use original deterministic material formula and unchanged perimeter points. Existing source GLB bytes not modified. Intended extreme distance only.'},indent=2)+'\n')
