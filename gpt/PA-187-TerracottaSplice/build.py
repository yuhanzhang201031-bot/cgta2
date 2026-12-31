"""Terracotta Splice: original fictional civilian exterior art in an empty scene.
No real site/engineering/room layout, game or military use. Scene units are artistic.
"""
from pathlib import Path
from collections import defaultdict
import bpy,math,json,hashlib
import numpy as np
from mathutils import Vector
P=Path(__file__).resolve().parent;O=P/'renders';O.mkdir(exist_ok=True)
# One connected offset two-mass tower, not independent twin towers. Original artistic outline.
LOW=[(-15,-8),(-13,-10),(5,-10),(8,-7),(8,0),(13,0),(15,2),(15,12),(12,15),(-3,15),(-6,12),(-6,4),(-13,4),(-15,2)]
UP=[(-6,0),(13,0),(15,2),(15,12),(12,15),(-3,15),(-6,12)]
TERRACE=[(-15,-8),(-13,-10),(5,-10),(8,-7),(8,0),(-6,0),(-6,4),(-13,4),(-15,2)]
def shrunk(p,scale=0.91):
 c=(4.5,7.5);return [(c[0]+(x-c[0])*scale,c[1]+(y-c[1])*scale)for x,y in p]
TOP=shrunk(UP,.91)
assert all(sum(p[i][0]*p[(i+1)%len(p)][1]-p[(i+1)%len(p)][0]*p[i][1]for i in range(len(p)))>0 for p in [LOW,UP,TERRACE,TOP])
G=defaultdict(lambda:[[],[]]);M={}
PAL={
 'terracotta':((.43,.245,.142),.65,.03,0,True),
 'terracotta_dark':((.25,.147,.093),.69,.05,0,True),
 'copper':((.265,.197,.126),.42,.47,0,False),
 'copper_deep':((.132,.108,.083),.52,.42,0,False),
 'stone':((.56,.515,.436),.72,.01,0,True),
 'stone_dark':((.25,.258,.244),.79,.0,0,True),
 'graphite':((.075,.093,.10),.47,.38,0,False),
 'reveal':((.094,.105,.103),.7,.04,0,False),
 'glass1':((.100,.169,.177),.29,.22,0,False),
 'glass2':((.165,.223,.229),.25,.25,0,False),
 'glass3':((.07,.116,.121),.34,.19,0,False),
 'glass_warm':((.53,.36,.186),.43,.06,.45,False),
 'lobby':((.34,.285,.20),.42,.11,.31,False),
 'roof_cap':((.43,.46,.45),.55,.24,0,False),
 'roof_grille':((.084,.111,.112),.62,.15,0,False),
 'wood':((.31,.197,.118),.71,.02,0,False),
 'planter':((.158,.178,.153),.76,0,0,False),
 'foliage':((.15,.25,.119),.8,0,0,False)}
def setup():
 global G,M
 bpy.ops.wm.read_factory_settings(use_empty=True);G=defaultdict(lambda:[[],[]]);M={}
 for i,(n,(c,r,me,e,tex))in enumerate(PAL.items()):
  ma=bpy.data.materials.new(n);ma.diffuse_color=(*c,1);ma.use_nodes=True;pr=ma.node_tree.nodes.get('Principled BSDF');pr.inputs['Base Color'].default_value=(*c,1);pr.inputs['Roughness'].default_value=r;pr.inputs['Metallic'].default_value=me;pr.inputs['Emission Color'].default_value=(*c,1);pr.inputs['Emission Strength'].default_value=e
  if tex:
   N=192;rng=np.random.default_rng(187+i);yy,xx=np.mgrid[0:N,0:N];noise=rng.normal(0,.028,(N,N))+.027*np.sin(xx*math.tau/47)*np.cos(yy*math.tau/53)+.015*np.sin((xx+2*yy)*math.tau/19)
   arr=np.ones((N,N,4),np.float32)
   for k,v in enumerate(c):arr[:,:,k]=np.clip(v*(1+noise),.002,1)
   im=bpy.data.images.new('Terracotta Splice original pigment '+n,width=N,height=N);im.pixels.foreach_set(arr.reshape(-1));im.pack();node=ma.node_tree.nodes.new('ShaderNodeTexImage');node.image=im;ma.node_tree.links.new(node.outputs['Color'],pr.inputs['Base Color'])
  M[n]=ma
def mesh(g,k,vs,faces):
 v,f=G[(g,k)];a=len(v);v.extend(tuple(x)for x in vs);f.extend(tuple(a+i for i in face)for face in faces)
def poly(g,k,points):mesh(g,k,points,[tuple(range(len(points)))])
def prism(g,k,p,z,h):
 N=len(p);vs=[(*q,w)for w in [z,z+h]for q in p];fs=[(i,(i+1)%N,(i+1)%N+N,i+N)for i in range(N)]+[tuple(reversed(range(N))),tuple(range(N,2*N))];mesh(g,k,vs,fs)
def box(g,k,a,t,z,w,depth,h,out=0,near=True,kind='all'):
 a=Vector(a);t=Vector(t);n=Vector((t.y,-t.x));vs=[(*(a+t*u*w/2+n*(out+v*depth/2)),z+q*h/2)for q in [-1,1]for u,v in[(-1,-1),(1,-1),(1,1),(-1,1)]]
 # tangent and outward vector form a left-handed basis; reverse all face winding.
 F=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
 if not near and kind=='vertical':sel=[1,3,4,5] # front + side + shallow top; back and hidden bottom omitted
 elif not near and kind=='horizontal':sel=[0,1,4] # upper/lower + exterior; end caps and hidden back omitted
 else:sel=list(range(6))
 mesh(g,k,vs,[tuple(reversed(F[i]))for i in sel])
def wbox(g,k,x,y,z,w,d,h,near=True,kind='all'):box(g,k,(x,y),(1,0),z,w,d,h,0,near,kind)
def ed(p,j):
 a,b=Vector(p[j]),Vector(p[(j+1)%len(p)]);t=(b-a).normalized();return a,t,(b-a).length
def cell(g,a,t,l,r,b,top,style,seed,near,entry=False):
 n=Vector((t.y,-t.x));width=r-l;h=top-b
 def v(x,z,d):return (*(a+t*x+n*d),z)
 def q(x0,x1,z0,z1,d):return [v(x0,z0,d),v(x1,z0,d),v(x1,z1,d),v(x0,z1,d)]
 def ring(k,outer,inner):
  for j in range(4):k2=(j+1)%4;poly(g,k,[outer[j],outer[k2],inner[k2],inner[j]])
 # Deep real relief: the frame outer ring has a rectangular cutout and short inward reveal walls.
 pad=min(width*.22,.36) if not entry else min(width*.11,.29)
 bottom=b+(.54 if not entry else .15);ceiling=top-(.30 if not entry else .31)
 outer=q(l,r,b,top,.022);opening=q(l+pad,r-pad,bottom,ceiling,.022)
 ring(style,outer,opening)
 d=-.30 if not entry else -1.21
 inner=q(l+pad+.055,r-pad-.055,bottom+.035,ceiling-.035,d+.04)
 ring('reveal',opening,inner)
 pane=q(l+pad+.107,r-pad-.107,bottom+.081,ceiling-.081,d)
 ring('graphite',inner,pane)
 if entry:k='lobby'
 else:k='glass_warm' if seed%13==0 else ('glass2'if seed%5 in [0,1]else'glass3'if seed%7==0 else'glass1')
 poly(g,k,pane)
 # Primary mullion, sill and upper glazing bar have actual geometry in both LODs.
 xx=(l+r)/2
 box(g,'graphite',a+t*xx,t,(ceiling+bottom)/2,.075,.115,ceiling-bottom-.08,d+.09,near,'vertical')
 box(g,'graphite',a+t*xx,t,ceiling-(ceiling-bottom)*.29,width-2*pad-.13,.112,.058,d+.088,near,'horizontal')
 box(g,'copper_deep',a+t*xx,t,bottom-.075,width-2*pad+.08,.44,.115,-.02,near,'horizontal')
 # Raised terracotta/bronze pier channels, secondary edge detail only on near.
 if near and not entry:
  for dx in [-1,1]:
   xx2=xx+dx*(width/2-.105);box(g,'copper_deep'if style=='copper'else'terracotta_dark',a+t*xx2,t,(b+top)/2,.055,.067,h-.16,.057,True,'vertical')
  box(g,'copper',a+t*xx,t,top-.13,width-2*.045,.060,.036,.068,True,'horizontal')
 return {'material':k,'rimDepth':d}
def spans(length,num,seed):
 # Unequal bays with consistent deterministic sizes and corners.
 weights=[(.88,1.23,.99,1.08,.82)[(seed+i*3)%5]for i in range(num)];scale=length/sum(weights);v=[0.]
 for w in weights:v.append(v[-1]+w*scale)
 return v
def facade(p,z,h,level,near,upper=False,ground=False):
 records=[]
 for j in range(len(p)):
  a,t,L=ed(p,j);n=Vector((t.y,-t.x));num=max(1,round(L/(3.65 if ground else 2.84)))
  coords=spans(L,num,(j+level//4)%5)
  for ix in range(num):
   l,r=coords[ix]+.018,coords[ix+1]-.018
   style='stone' if ground else ('copper' if upper and (j+ix)%4==0 else 'terracotta_dark' if (level//3+j)%6==0 else 'terracotta')
   # Main visible ground front edge has actual deep shaded opening in center bays.
   entrance=ground and j==1 and ix in range(max(0,num//2-1),min(num,num//2+2))
   gg='Ground'if ground else f'Floor-{level:02d}'
   seed=(level*73+j*19+ix*37+level*ix*7)%997
   d=cell(gg,a,t,l,r,z,z+h,style,seed,near,entrance)
   records.append({'floor':level,'edge':j,'bay':ix,'material':d['material'],'width':r-l,'recess':d['rimDepth'],'entry':entrance})
   # Small raised bronze strip varies between levels but is decorative, not structural.
   if not ground and (j+ix+level)%5==0:
    box(gg,'copper',a+t*((l+r)*.5),t,z+h-.14,r-l-.08,.27,.085,.20,near,'horizontal')
  # Broad actual vertical bronze corner pier accents. Near finer ornament on chosen long faces.
  for e in [0,L]:
   box('Corner trims','copper_deep',a+t*e,t,z+h*.5,.20,.42,h,.03,near,'vertical')
 return records
def roofprops(p,z,near,upper=False):
 # Generic decorative equipment silhouette, not real functional machinery.
 for j in range(len(p)):
  a,t,L=ed(p,j);c=a+t*L/2
  box('Terrace rim','copper_deep',c,t,z+.48,L+.03,.13,.72,-.02,near,'horizontal')
  box('Terrace cap','stone',c,t,z+.89,L+.06,.23,.12,-.02,near,'horizontal')
 if upper:
  items=[(1.0,6.0,5.1,3.2,1.8),(8.3,9.8,3.5,2.1,1.38)]
 else:items=[(-9.5,-4.7,3.6,2.2,1.35),(2.7,-5.7,2.5,1.5,1.08)]
 for x,y,w,d,h in items:
  wbox('Roof decorative equipment','stone_dark',x,y,z+h/2,w,d,h);wbox('Roof decorative equipment','roof_cap',x,y,z+h+.08,w+.19,d+.18,.16)
  for sy in [-1,1]:
   wbox('Roof decorative equipment','roof_grille',x,y+sy*(d/2+.02),z+h*.49,w-.32,.028,h*.58)
   count=8 if near else 4
   for k in range(count):wbox('Roof decorative equipment','roof_cap',x-(w-.4)/2+k*(w-.4)/(count-1),y+sy*(d/2+.05),z+h*.49,.075,.085,h*.55,near,'vertical')
 # Three decorative troughs on lower terrace, consistent silhouettes.
 if not upper:
  for x,y in [(-12.4,-6.0),(-10.4,1.4),(3.5,-7.6)]:
   wbox('Terrace planters','planter',x,y,z+.21,1.7,.62,.42);wbox('Terrace planters','stone_dark',x,y,z+.42,1.56,.50,.04)
   for j in range(5):
    xx=x-.68+j*.34
    for k in range(3 if near else 2):
     a=k*2.39;dx=.16*math.cos(a);dy=.16*math.sin(a);poly('Terrace foliage','foliage',[(xx,y,z+.44),(xx+dx-.08,y+dy+.07,z+.68),(xx+dx*1.7,y+dy*1.4,z+.90),(xx+dx+.08,y+dy-.065,z+.71)])
def make(near):
 setup();rec=[]
 # continuous original stone apron and low base band. No interior floor plan.
 prism('Base apron','stone_dark',[(x*1.055,y*1.055)for x,y in LOW],0,.17)
 prism('Street plinth','stone',LOW,.17,.20)
 rec+=facade(LOW,.37,4.30,0,near,False,True)
 prism('Entrance header','copper_deep',LOW,4.67,.33)
 # Main front recessed public art portico. Existing aesthetic outline, no actual building layout.
 a,t,L=ed(LOW,1);mid=a+t*L*.5
 box('Deep portico - canopy','copper_deep',mid,t,3.71,L*.70,1.85,.24,1.08,near,'horizontal')
 box('Deep portico - shade','stone',mid,t,3.92,L*.72,1.97,.16,1.10,near,'horizontal')
 box('Deep portico - amber strip','lobby',mid,t,3.57,L*.64,.09,.047,1.89,near,'horizontal')
 for x in [-L*.29,-L*.10,L*.10,L*.29]:
  c=mid+t*x
  box('Deep portico - bronze posts','copper',c,t,1.90,.21,.23,3.36,1.72,near,'vertical')
  box('Deep portico - trim','stone_dark',c,t,.26,.31,.32,.18,1.72,near,'horizontal')
 box('Deep portico - threshold','stone',mid,t,.25,L*.71,2.09,.14,.70,near,'horizontal')
 # Height identity: 12 lower connected window tiers then 6 upper rear tiers, last two slightly setback.
 H=3.10;Z0=5.0
 for i in range(18):
  poly0=LOW if i<12 else UP if i<16 else TOP
  z=Z0+i*H;prism('Horizontal cornice','stone'if i in (0,11,15)else'copper_deep',poly0,z,.19)
  rec+=facade(poly0,z+.19,H-.38,i+1,near,i>=12)
  prism('Upper floor dark coping','copper_deep',poly0,z+H-.19,.19)
 # actual low roof terrace forewing, roof at full height, and upper set-back lip.
 tz=Z0+12*H;prism('Lower terrace surface','stone_dark',TERRACE,tz,.15);roofprops(TERRACE,tz+.15,near,False)
 uz=Z0+18*H;prism('Roof slab','stone_dark',TOP,uz,.20);roofprops(TOP,uz+.20,near,True)
 # visible original high shoulder where top two levels recess, with slim cap.
 prism('High shoulder ledge','copper',UP,Z0+16*H,.15)
 # Material batches with real per-face projection; groups remain editable by material+area.
 objs=[]
 for (group,k),(v,f)in sorted(G.items()):
  me=bpy.data.meshes.new(group+' | '+k);me.from_pydata(v,[],f);me.update();me.materials.append(M[k]);uv=me.uv_layers.new(name='Original pigment projection')
  for po in me.polygons:
   ax=max(range(3),key=lambda i:abs(po.normal[i]));u,w=[i for i in range(3)if i!=ax]
   for l in po.loop_indices:
    co=me.vertices[me.loops[l].vertex_index].co;uv.data[l].uv=(co[u]/2.3,co[w]/2.3)
  ob=bpy.data.objects.new(me.name,me);bpy.context.collection.objects.link(ob);objs.append(ob)
 # save independent editable asset, then export batched by material.
 name='TerracottaSplice-Near'if near else'TerracottaSplice-Far'
 bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(P/(name+'.blend')),compress=True)
 pre=len(objs)
 for k in PAL:
  a=[ob for ob in objs if ob and ob.name in bpy.data.objects and ob.data.materials[0].name==k]
  # bpy invalidated references after join; build each list from active scene instead.
  if len(a)>1:
   bpy.ops.object.select_all(action='DESELECT')
   for ob in a:ob.select_set(True)
   bpy.context.view_layer.objects.active=a[0];bpy.ops.object.join()
   objs=list(bpy.context.scene.objects)
 bpy.ops.export_scene.gltf(filepath=str(P/(name+'.glb')),export_format='GLB',export_animations=False,export_cameras=False,export_lights=False)
 tris=0
 for ob in bpy.context.scene.objects:ob.data.calc_loop_triangles();tris+=len(ob.data.loop_triangles)
 return {'name':name,'windowArt':rec,'windowArtCount':len(rec),'warmArtPanes':sum(x['material']=='glass_warm' for x in rec),'triangles':tris,'editableAreas':pre,'batchedObjects':len(bpy.context.scene.objects),'sha256':hashlib.sha256((P/(name+'.glb')).read_bytes()).hexdigest()}
res=[make(True),make(False)]
assert res[0]['windowArt']==res[1]['windowArt']
(P/'asset-proof.json').write_text(json.dumps({'variants':res,'lowerWindowTiers':12,'upperWindowTiers':6,'doubleHeightGroundExterior':1,'identity':'Terracotta Splice, one original connected offset dual-mass civilian tower, no real-world dimensions, no game/map.','exactNearFarCellPositionsAndMaterials':True},indent=2)+'\n')
print('ASSET',[(x['name'],x['triangles'],x['batchedObjects'],x['warmArtPanes'])for x in res])
