import bpy,math,random,json
from pathlib import Path
from mathutils import Vector,Matrix
from math import cos,sin,pi
P=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0;sc=bpy.context.scene
def M(name,col,rough=.62,metal=0,em=0,tex=None,normal=None):
 m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*col,1);nt=m.node_tree;b=nt.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
 if em:b.inputs['Emission Color'].default_value=(*col,1);b.inputs['Emission Strength'].default_value=em
 if tex:
  t=nt.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(str(P/'sources'/tex),check_existing=True);t.image.pack();nt.links.new(t.outputs['Color'],b.inputs['Base Color'])
 if normal:
  t=nt.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(str(P/'sources'/normal),check_existing=True);t.image.colorspace_settings.name='Non-Color';t.image.pack();nn=nt.nodes.new('ShaderNodeNormalMap');nn.inputs['Strength'].default_value=.64;nt.links.new(t.outputs['Color'],nn.inputs['Color']);nt.links.new(nn.outputs['Normal'],b.inputs['Normal'])
 return m
brick=M('Warm russet brick',(.31,.135,.085),.82,tex='russet-brick.jpg',normal='russet-normal.png')
stone=M('Light Jura stone',(.56,.49,.35),.78,tex='entry-stone.jpg');buff=M('Tuscan caststone',(.61,.54,.42),.70);copper=M('Weathered folded zinc',(.21,.32,.30),.44,.56,tex='zinc-weathering.jpg')
zinc=M('Pale green-grey rim',(.28,.37,.35),.41,.62);bronze=M('Blackened bronze',(.071,.093,.089),.37,.65);brass=M('Champagne bronze letters',(.59,.43,.20),.34,.66)
black=M('Deep reveals',(.040,.051,.052),.79);g=[M('Residential glass dark / '+str(i),c,.23,.30) for i,c in enumerate([(.115,.205,.24),(.19,.276,.283),(.13,.224,.225),(.28,.31,.30),(.075,.125,.17)])]
warm=[M('Curtained windows / '+str(i),c,.27,.08,.06) for i,c in enumerate([(.68,.44,.18),(.73,.57,.35),(.58,.34,.14)])]
entryglass=M('Ground floor glazed entry',(.165,.255,.26),.22,.26);lamp=M('Porcelain warm sconce',(.97,.61,.28),.32,0,.08);iron=M('Powder coated support',(.11,.13,.14),.43,.52)
pave=M('Promenade stone tile',(.33,.31,.29),.82);soil=M('Soil in decorative planter',(.12,.095,.065),.91);fol=[M('Leaf muted '+str(i),(.11+i*.024,.20+i*.021,.09+i*.009),.85) for i in range(3)]
G={};LOD=0
def add(n,v,f,m):
 V,F=G.setdefault((n,m.name),([],[]));i=len(V);V.extend(v);F.extend([tuple(k+i for k in x) for x in f])
def box(n,p,s,m):
 x,y,z=p;a,b,c=[k/2 for k in s];v=[(x+i*a,y+j*b,z+k*c) for k in(-1,1) for j in(-1,1) for i in(-1,1)]
 add(n,v,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],m)
def local(side,cx,cy,W,D,u,d,z):
 if side=='F':return(cx+u,cy-D/2-d,z)
 if side=='B':return(cx+u,cy+D/2+d,z)
 if side=='L':return(cx-W/2-d,cy+u,z)
 return(cx+W/2+d,cy+u,z)
def fbox(n,side,cx,cy,W,D,u,d,z,len_,thick,H,m):
 # Distant glazing and thin linear trim retain visible geometry; deep masonry piers retain side reveals.
 if LOD==1 and (n in {'Front pane','Flat inset pane','Glazing crossbars','Bronze window bars','Zinc sheet panels','Oriel sill detail'} and thick<.13 or n in {'Masonry side jambs','Masonry lintel band','Vertical brick dividing strip','Standing brick panel'}):
  f=d+thick/2;r=d-thick/2;a=u-len_/2;b=u+len_/2;l=z-H/2;h=z+H/2
  v=[local(side,cx,cy,W,D,a,f,l),local(side,cx,cy,W,D,b,f,l),local(side,cx,cy,W,D,b,f,h),local(side,cx,cy,W,D,a,f,h)]
  fs=[(0,1,2,3) if side in 'FR' else (3,2,1,0)]
  if n in {'Masonry side jambs','Masonry lintel band','Vertical brick dividing strip','Standing brick panel'}:
   v.extend([local(side,cx,cy,W,D,a,r,l),local(side,cx,cy,W,D,b,r,l),local(side,cx,cy,W,D,b,r,h),local(side,cx,cy,W,D,a,r,h)])
   fs.extend([(0,3,7,4),(1,5,6,2)] if side in 'FR' else [(4,7,3,0),(2,6,5,1)])
  add(n,v,fs,m);return
 p=local(side,cx,cy,W,D,u,d,z);dim=(len_,thick,H) if side in 'FB' else (thick,len_,H);box(n,p,dim,m)
def vol(n,side,cx,cy,W,D,pts,m):
 # local point triplets, front and rear loops of a folded bay window
 v=[local(side,cx,cy,W,D,u,d,z) for u,d,z in pts];add(n,v,[(0,1,2,3,),(4,7,6,5),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],m)
def panel(n,side,cx,cy,W,D,quad,m):
 v=[local(side,cx,cy,W,D,u,d,z) for u,d,z in quad];add(n,v,[(0,1,2,3)],m)
def label(txt,loc,s,c):
 cu=bpy.data.curves.new('Entry inscription','FONT');cu.size=s;cu.body=txt;cu.align_x='CENTER';cu.align_y='CENTER';cu.extrude=.004;cu.resolution_u=3;o=bpy.data.objects.new('ORIEL COURT title',cu);c.objects.link(o);o.location=loc;o.rotation_euler=(pi/2,0,0);o.data.materials.append(brass);bpy.ops.object.select_all(action='DESELECT');bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.convert(target='MESH');o.select_set(False)
def pickglass(wing,f,k,side,sub):
 r=random.Random(81067+wing*5023+f*219+k*31+ord(side)*3+sub)
 return r.choice(warm) if r.random()<.31 else r.choice(g)
def oriel(wing,f,k,side,cx,cy,W,D,u,l,z,h,near):
 r=l*.44;out=r*.82;proj=.87 if wing==0 else .68
 lo=z+.55;hi=z+h-.49
 # The physical zinc shell tapers towards a smaller front opening. Bottom/sill & folded crown remain in both LODs.
 for a in [-1,1]:
  # Return glass cutout angled relative to front pane, with zinc side strips at its edges.
  v=[(u+a*r,.045,lo+.13),(u+a*out,proj-.04,lo+.13),(u+a*out,proj-.04,hi-.14),(u+a*r,.045,hi-.14)]
  panel('Angled return glazing',side,cx,cy,W,D,v,pickglass(wing,f,k,side,2))
  for bottom in [True,False]:
   z1=lo if bottom else hi-.14;z2=lo+.14 if bottom else hi
   panel('Folded zinc side bands',side,cx,cy,W,D,[(u+a*r,.015,z1),(u+a*out,proj+.05,z1),(u+a*out,proj+.05,z2),(u+a*r,.015,z2)],copper)
  fbox('Bay outer corner zinc edge',side,cx,cy,W,D,u+a*out,proj, (lo+hi)/2,.12,.13,hi-lo+.08,zinc)
  fbox('Bay wall-side bronze jamb',side,cx,cy,W,D,u+a*r,.025,(lo+hi)/2,.085,.10,hi-lo,bronze)
 # Physical bottom and hood surfaces, beveled by taper.
 vol('Oriel folded sill volume',side,cx,cy,W,D,[(u-r,.01,lo-.13),(u+r,.01,lo-.13),(u+out,proj+.06,lo-.13),(u-out,proj+.06,lo-.13),(u-r,.01,lo+.11),(u+r,.01,lo+.11),(u+out,proj+.06,lo+.11),(u-out,proj+.06,lo+.11)],copper)
 vol('Oriel folded hood volume',side,cx,cy,W,D,[(u-r,.01,hi),(u+r,.01,hi),(u+out,proj+.09,hi),(u-out,proj+.09,hi),(u-r,.01,hi+.19),(u+r,.01,hi+.19),(u+out,proj+.09,hi+.11),(u-out,proj+.09,hi+.11)],copper)
 fbox('Oriel shadow recess frame',side,cx,cy,W,D,u,proj-.09,(lo+hi)/2,2*out,.10,hi-lo-.12,black)
 for j in range(3):
  seg=2*out/3;uu=u-out+seg*(j+.5)
  fbox('Front pane',side,cx,cy,W,D,uu,proj-.015,(lo+hi)/2,seg-.052,.045,hi-lo-.23,pickglass(wing,f,k,side,j))
 for j in range(4):
  fbox('Bronze window bars',side,cx,cy,W,D,u-out+j*(2*out/3),proj+.028,(lo+hi)/2,.048,.059,hi-lo-.12,bronze)
 fbox('Glazing crossbars',side,cx,cy,W,D,u,proj+.032,lo+(hi-lo)*.62,2*out,.061,.047,bronze)
 if near:
  fbox('Oriel sill detail',side,cx,cy,W,D,u,proj+.06,lo+.14,2*out-.10,.066,.038,zinc)
  for j in [-1,0,1]:fbox('Oriel drainage shadow',side,cx,cy,W,D,u+j*.24,proj+.07,lo-.035,.079,.018,.019,bronze)
def flatwin(wing,f,k,side,cx,cy,W,D,u,l,z,H,near):
 w=l*.72;lo=z+.57;hi=z+H-.52
 fbox('Deep inset surround',side,cx,cy,W,D,u,-.125,(lo+hi)/2,w+.10,.07,hi-lo+.11,black)
 for j in [-1,1]:fbox('Flat window side reveal',side,cx,cy,W,D,u+j*(w/2+.01),-.035,(lo+hi)/2,.095,.30,hi-lo+.12,stone)
 fbox('Flat stone sill',side,cx,cy,W,D,u,.07,lo-.04,w+.25,.23,.15,stone)
 fbox('Flat head drip molding',side,cx,cy,W,D,u,.07,hi+.03,w+.20,.19,.09,stone)
 for j in range(2):
  uu=u-w/2+(j+.5)*w/2;fbox('Flat inset pane',side,cx,cy,W,D,uu,-.104,(lo+hi)/2,w/2-.065,.024,hi-lo-.10,pickglass(wing,f,k,side,j))
 for j in [-1,0,1]:fbox('Bronze window bars',side,cx,cy,W,D,u+j*w/2,-.075,(lo+hi)/2,.052,.065,hi-lo,bronze)
 fbox('Glazing crossbars',side,cx,cy,W,D,u,-.072,lo+.46*(hi-lo),w,.053,.046,bronze)
 if (f+k+wing)%6==0:
  a=u+w*.37;fbox('Zinc sheet panels',side,cx,cy,W,D,a,.02,(lo+hi)/2,.52,.085,hi-lo,copper)
  if near:
   for j in range(5):fbox('Decorative sun-shade folds',side,cx,cy,W,D,a-.22+j*.11,.065,(lo+hi)/2,.025,.06,hi-lo-.12,zinc)
def volume(wing,cx,cy,W,D,F,z0,H,near):
 T=z0+F*H
 # Core is set in, so the visible facade has deep spaces instead of pasted windows.
 box('Set-rear dark mass',(cx,cy,z0+(T-z0)/2),(W-.58,D-.58,T-z0),black)
 for side in 'FBLR':
  first=0
  if wing==0 and side=='R':
   # The first fifteen floors meet the shorter wing; the three exposed upper floors get their own recessed windows.
   first=15
   fbox('Adjoining masonry screen',side,cx,cy,W,D,0,0,z0+15*H/2,D,.25,15*H,brick)
  elif wing==1 and side=='L':
   fbox('Adjoining masonry screen',side,cx,cy,W,D,0,0,(z0+T)/2,D,.25,T-z0,brick);continue
  length=W if side in 'FB' else D;N=round((length-.48)/3.15);step=(length-.70)/N;u0=-N*step/2
  for f in range(first,F):
   z=z0+f*H
   fbox('Masonry lintel band',side,cx,cy,W,D,0,0,z+.275,length,.18,.55,brick)
   fbox('Masonry lintel band',side,cx,cy,W,D,0,0,z+H-.255,length,.18,.51,brick)
   # Slender white limestone course on alternate floors, not a balcony stripe.
   if (f+1)%4==0:fbox('Stone periodic accent course',side,cx,cy,W,D,0,.08,z+.07,length+.03,.22,.13,stone)
   for a in [-1,1]:fbox('Standing brick corner pilaster',side,cx,cy,W,D,a*(length/2-.18),.02,z+H/2,.40,.26,H,brick)
   for k in range(N):
    u=u0+(k+.5)*step;opening=step*.77
    # Real thickness between all visible windows.
    for a in [-1,1]:fbox('Masonry side jambs',side,cx,cy,W,D,u+a*(step+opening)/4,0,z+H/2,(step-opening)/2+.10,.23,H-.65,brick)
    if wing==0 and side=='R':flatwin(wing,f,k,side,cx,cy,W,D,u,step,z,H,near)
    elif (k+f+wing)%4!=1 and side in 'FR':
     oriel(wing,f,k,side,cx,cy,W,D,u,step,z,H,near)
    elif (k+2*f+wing)%6==1 and side in 'BL':oriel(wing,f,k,side,cx,cy,W,D,u,step,z,H,near)
    else:flatwin(wing,f,k,side,cx,cy,W,D,u,step,z,H,near)
    if k<N-1 and (k%2==0 or side in 'FB'):
     fbox('Vertical brick dividing strip',side,cx,cy,W,D,u+step/2,.055,z+H/2,.16,.27,H,brick)
  # Corner caps with vertical zinc rain screen strips at a repeated setback, distinct from a terrace tower.
  if side in 'FR':
   for a in [-1,1]:
    fbox('Vertical stone frame at corners',side,cx,cy,W,D,a*(length/2-.33),.14,(z0+T)/2,.28,.24,T-z0,buff)
   if side=='F':
    u=-length*.22
    for f in range(F//3):
     z=z0+f*H*3
     fbox('Three-level vertical shadow strip',side,cx,cy,W,D,u,.13,z+H*1.50,.18,.22,H*3-.12,copper)
 # Entire roof slab & pronounced brick crown.
 box('Roof shadow slab',(cx,cy,T+.035),(W+.20,D+.20,.24),buff)
 for side in 'FBLR':
  length=W if side in 'FB' else D
  fbox('Parapet wall',side,cx,cy,W,D,0,.025,T+.53,length+.08,.22,.92,brick)
  fbox('Parapet zinc coping',side,cx,cy,W,D,0,.03,T+1.04,length+.17,.32,.14,zinc)
 # Rooftop visible equipment forms are artistic silhouette and not actual service design.
 box('Roof garden pavilion',(cx-.95,cy+.95,T+1.05),(W*.37,D*.30,2.0),stone)
 box('Pavilion cap',(cx-.95,cy+.95,T+2.08),(W*.37+.32,D*.30+.32,.18),buff)
 box('Pavilion facade glass',(cx-.95,cy+.95-D*.15-.016,T+1.03),(W*.28,.065,1.65),g[1])
 box('Roof screened equipment',(cx+W*.23,cy+D*.22,T+.57),(2.55,2.0,1.08),copper)
 for j in range(10 if near else 5):
  box('Screened unit louvre', (cx+W*.23,cy+D*.22-1.05,T+.14+j*.84/(9 if near else 4)),(2.39,.09,.045),bronze)
 for x in [cx-W*.34,cx+W*.34]:
  y=cy-D*.31;box('Roof ornamental planter',(x,y,T+.22),(1.25,2.10,.42),stone);box('Planter earth',(x,y,T+.44),(1.13,1.93,.055),soil)
  for j in range(6 if near else 4):box('Roof garden decorative leaves',(x+.13*sin(j*1.8),y-.82+j*1.64/(5 if near else 3),T+.61),(.36,.36,.34+.07*cos(j)),fol[j%3])
def build(lod):
 global G,LOD
 LOD=lod;G={};near=lod==0;c=bpy.data.collections.new('LOD'+str(lod)+' / Oriel Court');sc.collection.children.link(c)
 # Ground podium covers two offset attached wings. Deep central portal is the main visual identity.
 cx=0;cy=-.25;W=27.75;D=17.1;front=cy-D/2
 box('Paving foundation',(0,-.62,-.13),(31.0,21.0,.26),pave)
 box('Dressed stone plinth',(0,cy,.15),(27.9,17.2,.33),stone)
 box('Interior shadow body',(0,cy+.32,2.26),(27.2,16.05,4.05),black)
 box('Back brickwork',(0,cy+D/2-.03,2.27),(27.6,.28,4.13),brick)
 for side in 'LR':
  fbox('Ground masonry returns',side,cx,cy,W,D,0,.06,2.19,D,.25,4.02,brick)
  for k in range(5):
   u=-6.1+k*3.05;fbox('Side projecting shop surround',side,cx,cy,W,D,u,.10,2.32,2.40,.22,2.76,stone)
   fbox('Side inset shop glass',side,cx,cy,W,D,u,.226,2.32,2.17,.034,2.48,g[k%5])
   fbox('Side storefront mullions',side,cx,cy,W,D,u,.255,2.32,.065,.055,2.5,bronze)
 # Stone portal and left/right glazed storefronts. Central door set 0.6 units behind masonry.
 for x in [-10.55,-6.84,-3.12,3.12,6.84,10.55]:
  box('Lower shop opening frame',(x,front+.11,2.06),(3.18,.20,3.20),stone);box('Shop glazing physically inside portal',(x,front+.02,2.07),(2.93,.038,2.92),warm[(int(abs(x)*2))%3] if x in [-6.84,3.12,10.55] else entryglass)
  for a in [-1,0,1]:box('Shop dark bronze mullions',(x+a*1.44,front-.04,2.07),(.075,.083,3.02),bronze)
  box('Shop upper grid transom',(x,front-.045,2.65),(2.95,.075,.071),bronze)
  if near:
   box('Shop door pull',(x+.15,front-.08,1.37),(.055,.09,.31),brass)
  for a in [-1,1]:
   xx=x+a*1.72;box('Ground stone vertical pilasters',(xx,front-.08,2.15),(.37,.55,3.92),stone)
   if near:box('Pilaster fillet',(xx,front-.375,2.20),(.060,.056,3.65),buff)
 # Main two-story-looking recessed lobby with articulated squared portal and canopy.
 box('Lobby vertical shadow aperture',(0,front+.58,2.16),(3.30,.08,3.78),black)
 for a in [-1,1]:
  x=a*.76;box('Lobby door bronze frame',(x,front+.51,1.62),(1.44,.07,2.62),bronze)
  box('Lobby transparent-looking inset panes',(x,front+.465,1.75),(1.27,.025,2.14),warm[1])
  box('Lobby brass bottom panel',(x,front+.442,.43),(1.24,.024,.35),brass)
  box('Lobby handle',(x-a*.43,front+.40,1.27),(.06,.087,.40),brass)
  box('Portal limestone columns',(a*1.88,front-.34,2.10),(.54,.78,3.86),stone)
  box('Step column decorative bevel',(a*1.60,front-.39,2.12),(.13,.64,3.70),buff)
 box('Tall lobby overdoor glass',(0,front+.43,3.28),(3.09,.035,.74),entryglass)
 for a in [-1,0,1]:box('Lobby overdoor grid',(a*.96,front+.38,3.28),(.06,.06,.75),bronze)
 box('Squared limestone portal lintel',(0,front-.34,3.89),(4.28,.78,.52),stone)
 box('Overhanging folded entry canopy',(0,front-1.06,3.66),(4.55,1.24,.125),copper)
 box('Sharp edge canopy trim',(0,front-1.67,3.64),(4.59,.095,.16),zinc)
 for a in [-1,1]:box('Canopy bronze tapered visual rod',(a*1.86,front-1.11,3.62),(.048,.74,.09),bronze)
 for a in [-1,1]:box('Modern glow sconce',(a*2.19,front-.685,2.70),(.14,.095,.34),lamp)
 box('Continuous limestone lintel course',(0,front-.18,4.17),(27.9,.51,.32),stone)
 if near:label('ORIEL  COURT',(0,front-.46,4.17),.235,c)
 box('Intermediate brick transition',(0,cy,4.44),(27.74,17.16,.28),brick)
 # Two asymmetrically offset residential wings at 18/15 occupied floors.
 z0=4.62;H=3.13
 volume(0,-6.77,-.65,13.58,15.8,18,z0,H,near)
 volume(1,6.79,0.72,13.50,13.98,15,z0,H,near)
 # Recessed glazed seam joins the two staggered exterior masses; not actual internal layout.
 box('Central vertical seam',(0,-6.80,z0+15*H/2),(.62,.11,15*H),bronze)
 for f in range(15):
  z=z0+f*H;box('Central seam pane',(0,-6.872,z+1.58),(.48,.035,2.74),pickglass(1,f,0,'F',4))
 # Compact pedestrian entrance ornament; no connection to real streets.
 for x in [-12.05,12.05]:
  box('Low street planter',(x,front-.76,.22),(1.62,.82,.44),stone);box('Planter bed',(x,front-.76,.45),(1.48,.70,.035),soil)
  for k in range(5 if near else 3):box('Planter decorative greenery',(x-.58+k*1.16/(4 if near else 2),front-.76,.62),(.32,.35,.33+.08*cos(k)),fol[k%3])
 # Build batched meshes with planar repeat UVs. Geometry and layers separately editable.
 for (n,mn),(vs,fs) in G.items():
  mesh=bpy.data.meshes.new(n);mesh.from_pydata(vs,[],fs);mesh.update();o=bpy.data.objects.new('L'+str(lod)+' / '+n,mesh);c.objects.link(o);m=bpy.data.materials[mn];o.data.materials.append(m)
  if m in [brick,stone,copper]:
   uv=mesh.uv_layers.new(name='Tiled surface')
   for f in mesh.polygons:
    a=max(range(3),key=lambda i:abs(f.normal[i]));S=2.95 if m==brick else (3.4 if m==stone else 2.45)
    for li in f.loop_indices:
     p=mesh.vertices[mesh.loops[li].vertex_index].co;uv.data[li].uv=((p.y if a==0 else p.x)/S,(p.y if a==2 else p.z)/S)
 # Reuse CC0 street light as licensed decorative foreground. Original proportions/geometry unchanged.
 before=set(sc.objects);bpy.ops.import_scene.gltf(filepath=str(P/'sources'/'poste_luz.glb'));objs=[o for o in sc.objects if o not in before];ms=[o for o in objs if o.type=='MESH'];verts=[o.matrix_world@v.co for o in ms for v in o.data.vertices];lo=Vector(min(v[k] for v in verts) for k in range(3));hi=Vector(max(v[k] for v in verts) for k in range(3));center=Vector(((lo.x+hi.x)/2,(lo.y+hi.y)/2,lo.z));s=3.45/(hi.z-lo.z);parts=[(o.data,o.matrix_world.copy()) for o in ms]
 for o in objs:bpy.data.objects.remove(o,do_unlink=True)
 for x in [-13.3,13.3]:
  T=Matrix.Translation(Vector((x,front-1.47,.025)))@Matrix.Diagonal((s,s,s,1))@Matrix.Translation(-center)
  for me,mw in parts:
   o=bpy.data.objects.new('CC0 walkway light',me);c.objects.link(o);o.matrix_world=T@mw;o['credits']='Kayque Rotondo and Cláudia Dias Roxinol / CC0'
 return c
c0,c1=build(0),build(1)
for l,c in enumerate([c0,c1]):
 bpy.ops.object.select_all(action='DESELECT')
 for o in c.objects:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(P/('OrielCourt-LOD'+str(l)+'.glb')),export_format='GLB',use_selection=True,export_texcoords=True,export_extras=True,export_animations=False)
# Fixed camera for both LODs and all paired lighting.
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
def light(name,k,loc,target,col,energy,size):
 d=bpy.data.lights.new(name,k);o=bpy.data.objects.new(name,d);sc.collection.objects.link(o);o.location=loc;aim(o,target);d.energy=energy;d.color=col
 if k=='AREA':d.shape='DISK';d.size=size
 else:d.angle=size
 return o
bgworld=bpy.data.worlds.new('Soft coastal studio');sc.world=bgworld;bgworld.use_nodes=True;bg=bgworld.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.57,.67,.73,1);bg.inputs[1].default_value=.58
sun=light('Day sunlight','SUN',(-25,-57,62),(0,0,25),(1,.81,.65),3.0,.08)
fill=light('Soft sky reflector','AREA',(30,-45,44),(0,0,27),(.60,.74,.95),2600,30)
entry=light('Portal glow','AREA',(0,-10,3.7),(0,-11,0),(1,.6,.31),10,4)
bpy.ops.mesh.primitive_plane_add(size=340,location=(0,0,-.28));plane=bpy.context.object;plane.name='Art studio backdrop only';plane.data.materials.append(M('Neutral studio ground',(.19,.21,.22),.85))
cam=bpy.data.cameras.new('Fixed camera');o=bpy.data.objects.new('Fixed camera',cam);sc.collection.objects.link(o);sc.camera=o;cam.type='ORTHO';cam.ortho_scale=70.8;o.location=(63,-102,51);aim(o,(0,0,32))
sc.render.engine='CYCLES';sc.cycles.samples=24;sc.cycles.use_denoising=False;sc.cycles.seed=3134;sc.render.resolution_x=1000;sc.render.resolution_y=1320;sc.render.resolution_percentage=100;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=94;sc.render.threads_mode='FIXED';sc.render.threads=4;sc.view_settings.view_transform='AgX'
def show(c):
 for q in [c0,c1]:q.hide_render=q!=c;q.hide_viewport=q!=c
def lighting(night):
 sun.data.energy=.53 if night else 3.0;sun.data.color=(1,.57,.35) if night else (1,.81,.65);fill.data.energy=220 if night else 2600;bg.inputs[0].default_value=(.16,.25,.44,1) if night else (.57,.67,.73,1);bg.inputs[1].default_value=.30 if night else .58;entry.data.energy=375 if night else 10
 for m in warm+[lamp]:m.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=(2.05 if m in warm else 2.9) if night else .06
show(c0);lighting(False);sc.render.filepath=str(P/'01-Near-day.jpg');bpy.ops.wm.save_as_mainfile(filepath=str(P/'OrielCourt.blend'),compress=True)
for c,night,n in [(c0,False,'01-Near-day.jpg'),(c1,False,'02-Far-day.jpg'),(c0,True,'03-Near-night.jpg'),(c1,True,'04-Far-night.jpg')]:
 show(c);lighting(night);sc.render.filepath=str(P/n);bpy.ops.render.render(write_still=True)

# Extra frontal entrance study in the near variant, independent from fixed comparison views.
show(c0);lighting(False);cam.type='PERSP';cam.lens=40;o.location=(9,-23,3.7);aim(o,(0,-8.8,3.05));sc.render.resolution_x=1280;sc.render.resolution_y=790;sc.cycles.samples=30;sc.render.filepath=str(P/'06-Entrance-detail.jpg');bpy.ops.render.render(write_still=True)
