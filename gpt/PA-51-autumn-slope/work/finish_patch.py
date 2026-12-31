import bpy,math,random,hashlib,json
from math import sin,cos,exp
from mathutils import Vector,noise
from pathlib import Path
w=Path(__file__).resolve().parent;out=w.parent
bpy.ops.wm.open_mainfile(filepath=str(out/'Amber-Path-final.blend'));s=bpy.context.scene;R=random.Random(5199)
def smooth(a,b,v):
 t=min(1,max(0,(v-a)/(b-a)));return t*t*(3-2*t)
def pathx(y):return -1.0+1.45*sin(.21*y+.8)+.063*y+.35*sin(.46*y-1.1)
def pathw(y):return .70+.11*sin(.55*y)+.09*cos(.24*y+.4)
def trail(x,y):
 d=abs(x-pathx(y));j=.11*noise.noise_vector(Vector((x*2.2,y*1.4,2.9))).x;return 1-smooth(pathw(y)-.13,pathw(y)+.25,d+j)
def height(x,y):
 n=noise.fractal(Vector((x*.42,y*.36,5.1)),.92,2,4);h=.32*sin(x*.3+.7)+.21*sin(.37*y)+.037*y+.65*exp(-((y-10)/10)**2)+.08*n
 h+=.032*sin(x*3.4+y*2.2)+.018*cos(x*4.7-y*2.1);d=x-pathx(y);m=trail(x,y);h-=.065*m;h+=.022*sin(y*3.8+.72*d)*m
 return h-.095*max(0,y-1)-.12*max(0,-x-4.0)*smooth(2,18,y)
land=bpy.data.objects['Sculpted trail | varied autumn slope'];a=land.data.color_attributes['Patchy autumn turf']
for i,v in enumerate(land.data.vertices):
 x,y,z=v.co;d=abs(x-pathx(y));q=noise.fractal(Vector((x*.52,y*.47,5.71)),.94,2,4);q2=noise.noise_vector(Vector((x*.81,y*.82,9.4))).y
 mask=(1-trail(x,y))*(.26+.70*smooth(-.62,.49,q*1.85+.46*q2+.18*sin(y*.59-x*.35)))*smooth(pathw(y)+.03,pathw(y)+.45,d)
 a.data[i].color=(mask,mask,mask,1)
nt=land.data.materials[0].node_tree
for n in nt.nodes:
 if n.type=='MIX_RGB' and n.blend_type=='MULTIPLY' and n.inputs[1].is_linked:
  src=n.inputs[1].links[0].from_node
  if src.type=='TEX_IMAGE' and 'Diffuse-768' in src.image.name:n.inputs[2].default_value=(.69,.86,.50,1)
grasscol=bpy.data.collections['01 | medium grass kit instances'];G=list({o.data for o in grasscol.objects if 'olive late season' in o.data.materials[0].name})
# Patches of short broad real grass geometry amongst dry tufts.
for k,(yc,side,d) in enumerate([(-7.5,-1,1.45),(-5.0,1,1.50),(-3.2,-1,1.65),(0.0,1,1.6),(2.8,-1,1.65)]):
 xc=pathx(yc)+side*d
 for i in range(58):
  q=R.uniform(0,6.28);r=R.uniform(.02,.78);x=xc+r*cos(q);y=yc+r*sin(q)*1.4
  if abs(x-pathx(y))<pathw(y)+.18:continue
  o=bpy.data.objects.new(f'Living turf clump {k}-{i:02d}',R.choice(G));grasscol.objects.link(o);o.location=(x,y,height(x,y)-.015);sc=R.uniform(1.25,2.1);o.scale=(sc*1.4,sc*R.uniform(1.0,1.4),sc*.82);o.rotation_euler[2]=R.uniform(0,6.28)
shrubs=bpy.data.collections['02 | static shrubs'];kit=list({o.data for o in shrubs.objects if o.name.startswith('Natural dried scrub')});m=max(kit,key=lambda q:max(v.co.x for v in q.vertices)-min(v.co.x for v in q.vertices))
for i,(y,side,d,k) in enumerate([(-6.15,-1,2.12,1.75),(-4.55,1,2.06,1.62),(-1.9,-1,2.11,1.48)]):
 x=pathx(y)+side*d;o=bpy.data.objects.new(f'Near prominent woody shrub {i+1}',m);shrubs.objects.link(o);o.location=(x,y,height(x,y)-.025);o.scale=(k,k*.98,k*.83);o.rotation_euler=(.08,.12,(-.48+.5*i))
# Compact the sky photograph derivative only; reused background mesh/texture hashes and new art remain unchanged.
sky=bpy.data.worlds['01-Daybreaks'];env=next(n for n in sky.node_tree.nodes if n.type=='TEX_ENVIRONMENT');old=env.image;origsha=hashlib.sha256(old.packed_file.data).hexdigest()
assert tuple(old.size)==(2048,1024)
copy=old.copy();copy.name='Daybreaks-local-1536';copy.scale(1536,768);pp=w/'Daybreaks-local-1536.hdr';copy.filepath_raw=str(pp);copy.file_format='HDR';copy.save()
ni=bpy.data.images.load(str(pp),check_existing=False);ni.pack();ni.filepath='//packed/Daybreaks-local-1536.hdr';env.image=ni
(out/'sky-local-derivative.json').write_text(json.dumps({'original_sha256':origsha,'derivative_sha256':hashlib.sha256(ni.packed_file.data).hexdigest(),'dimensions':list(ni.size),'method':'Blender float HDR local resize 2048x1024 to 1536x768, same licensed photographic image'},indent=2))
for _ in range(2):bpy.ops.outliner.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
for im in bpy.data.images:
 if im.type=='IMAGE' and im.packed_file:im.filepath='//packed/'+Path(im.filepath).name
bpy.ops.file.pack_all();s.render.resolution_percentage=100;bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Amber-Path-final.blend'),compress=True)
s.cycles.samples=14;s.render.resolution_percentage=60;s.render.filepath=str(w/'preview-v4.jpg');bpy.ops.render.render(write_still=True)
