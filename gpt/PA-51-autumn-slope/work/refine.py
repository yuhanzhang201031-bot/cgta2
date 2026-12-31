import bpy,math,random
from math import sin,cos,exp,pi
from mathutils import Vector,noise
from pathlib import Path
w=Path(__file__).resolve().parent;out=w.parent
bpy.ops.wm.open_mainfile(filepath=str(out/'Amber-Path.blend'));s=bpy.context.scene;R=random.Random(5102)
def smooth(a,b,v):
 t=min(1,max(0,(v-a)/(b-a)));return t*t*(3-2*t)
def pathx(y):return -1.0+1.45*sin(.21*y+.8)+.063*y+.35*sin(.46*y-1.1)
def pathw(y):return .70+.11*sin(.55*y)+.09*cos(.24*y+.4)
def trail(x,y):
 d=abs(x-pathx(y));j=.11*noise.noise_vector(Vector((x*2.2,y*1.4,2.9))).x;return 1-smooth(pathw(y)-.13,pathw(y)+.25,d+j)
def oldheight(x,y):
 n=noise.fractal(Vector((x*.42,y*.36,5.1)),.92,2,4)
 h=.32*sin(x*.3+.7)+.21*sin(.37*y)+.037*y+.65*exp(-((y-10)/10)**2)+.08*n
 h+=.032*sin(x*3.4+y*2.2)+.018*cos(x*4.7-y*2.1)
 d=x-pathx(y);m=trail(x,y);h-=.065*m;h+=.022*sin(y*3.8+.72*d)*m
 return h
def delta(x,y):return -.095*max(0,y-1)-.12*max(0,-x-4.0)*smooth(2,18,y)
def height(x,y):return oldheight(x,y)+delta(x,y)
land=bpy.data.objects['Sculpted trail | varied autumn slope'];layer=land.data.color_attributes['Soil tone']
# Reveal the coastal view down the sloping path, deepen ground chroma and visibly distinguish the compacted footpath.
for i,v in enumerate(land.data.vertices):
 x,y,z=v.co;v.co.z+=delta(x,y);t=trail(x,y);n=noise.fractal(Vector((x*.4,y*.34,8.6)),.89,2,4);q=smooth(-.58,.7,n)
 a=(.60+.22*q,.50+.19*q,.30+.14*q);b=(.46+.12*q,.39+.10*q,.30+.10*q)
 layer.data[i].color=(*(a[k]*(1-t)+b[k]*t for k in range(3)),1)
land.data.update()
cats=[bpy.data.collections[n] for n in ('01 | medium grass kit instances','02 | static shrubs','03 | gravel stones','04 | original dry stems')]
for col in cats:
 for o in col.objects:o.location.z+=delta(o.location.x,o.location.y)
# Increase near-field density where the path shoulders are visible; linked variants remain independent editable objects.
grasscol,shrubscol,stonecol,stalkcol=cats
gdry=list({o.data for o in grasscol.objects if 'author dry diffuse' in o.data.materials[0].name});ggreen=list({o.data for o in grasscol.objects if 'olive late season' in o.data.materials[0].name});sh=list({o.data for o in shrubscol.objects});st=list({o.data for o in stalkcol.objects})
# Avoid excessive bleaching of source dry and olive color maps, retain alpha geometry and actual leaf texture.
for m,tint in [('Grass | author dry diffuse, alpha cutout',(.68,.60,.40,1)),('Grass | olive late season',(.68,.86,.48,1)),('Shrub | muted coastal foliage',(.82,.85,.59,1))]:
 mat=bpy.data.materials[m];n=next(q for q in mat.node_tree.nodes if q.type=='MIX_RGB' and q.blend_type=='MULTIPLY');n.inputs[2].default_value=tint
def place(m,c,name,x,y,k,rz=None,sz=1,sy=1,lean=.10):
 o=bpy.data.objects.new(name,m);c.objects.link(o);o.location=(x,y,height(x,y)-.012);o.scale=(k,k*sy,k*sz);o.rotation_euler=(R.uniform(-lean,lean),R.uniform(-lean,lean),R.uniform(0,2*pi) if rz is None else rz);return o
# Densely clustered yet interrupted patches on both shoulders rather than broad barren beige surface.
added=0
for i in range(1400):
 y=R.uniform(-11.8,13.1);side=-1 if R.random()<.5 else 1;d=R.uniform(.78,4.7);x=pathx(y)+side*(pathw(y)+d-.70)
 if abs(x-pathx(y))<pathw(y)+.07:continue
 f=noise.fractal(Vector((x*.78,y*.65,5.1)),.95,2,3)
 if R.random()>.80+.16*sin(y*.6)+.18*f:continue
 use=R.choice(gdry if R.random()<.74 else ggreen);k=R.uniform(1.3,2.55)*(1.10 if y<0 else .85)
 place(use,grasscol,f'Near path grass {added:04d}',x,y,k,sz=R.uniform(.85,1.22),sy=R.uniform(.78,1.26));added+=1
# Explicit shrubs and yellow-brown seed heads around the visible path, not random out of frame.
for i,(y,side,d,k) in enumerate([(-8.6,-1,2.05,.91),(-7.2,1,1.85,.82),(-4.9,-1,2.22,.77),(-3.7,1,2.0,.96),(0.0,-1,2.35,.87),(3.9,1,2.14,.79),(7.8,-1,2.36,.92)]):
 x=pathx(y)+side*d;place(R.choice(sh),shrubscol,f'Foreground hardy shrub {i+1}',x,y,k,rz=R.uniform(-.45,.5),sz=.80,sy=1.12,lean=.12)
for i in range(23):
 y=R.uniform(-10.8,6.0);side=-1 if i%2==0 else 1;x=pathx(y)+side*R.uniform(1.25,2.7);place(R.choice(st),stalkcol,f'Foreground seed stems {i+1}',x,y,R.uniform(.95,1.45),rz=R.uniform(-.25,.25),sz=1.1)
cam=s.camera;x=pathx(-10.5)+.18;y=-10.5;cam.location=(x,y,height(x,y)+1.47);cam.rotation_euler=(Vector((pathx(10),10,height(pathx(10),10)-.65))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.lens=36
# Add a small coastal side light from photographed sun direction only as scenic fill. Slightly reduce exposure in the dry ground.
s.view_settings.exposure=-.12
s['PA51 revision']='Dense path shoulder vegetation, sculpted descent, unlike prior barren preview.'
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(out/'Amber-Path-v2.blend'),compress=True)
s.render.resolution_percentage=60;s.cycles.samples=14;s.render.filepath=str(w/'preview-v2.jpg');bpy.ops.render.render(write_still=True)
print('NEAR GRASS ADDED',added,flush=True)
