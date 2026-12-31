"""Sandstone Wedge: one original fictional tapered public-office exterior decoration.
Not a real building, structure, site, room, map or navigable environment."""
from pathlib import Path
from collections import defaultdict
import bpy,math,json,hashlib
import numpy as np
from mathutils import Vector
P=Path(__file__).resolve().parent
# Asymmetric clipped wedge plan, continuously receding in X,Y and shifting in X/Z.
PLAN=[(-14,-8),(-9,-11),(9,-11),(15,-7),(15,7),(10,10),(-11,10),(-14,6)]
TOP=55.6
def plan(z):
 t=max(0,min(z/TOP,1));return [((x*(1-.34*t)+3.7*t),y*(1-.16*t)+1.0*t)for x,y in PLAN]
G=defaultdict(lambda:[[],[]]);M={}
PAL={
 'stone_gold':((.65,.535,.365),.71,.01,0,True),
 'stone_cream':((.78,.69,.51),.68,.01,0,True),
 'stone_ochre':((.46,.348,.226),.74,.02,0,True),
 'stone_plinth':((.31,.28,.236),.76,.015,0,True),
 'bronze':((.19,.151,.106),.4,.32,0,False),
 'bronze_edge':((.42,.31,.19),.52,.38,0,False),
 'dark_reveal':((.125,.112,.085),.71,.07,0,False),
 'glass1':((.16,.213,.211),.32,.22,0,False),
 'glass2':((.23,.288,.261),.34,.17,0,False),
 'glass3':((.098,.145,.143),.37,.15,0,False),
 'glass_warm':((.53,.35,.16),.40,.04,.37,False),
 'glass_lobby':((.44,.31,.17),.40,.045,.30,False),
 'rail_glass':((.145,.19,.174),.34,.20,0,False),
 'roof_cap':((.448,.429,.365),.57,.21,0,False),
 'roof_grille':((.116,.125,.113),.67,.1,0,False),
 'planter':((.24,.223,.17),.81,.02,0,False),
 'foliage':((.20,.29,.11),.8,0,0,False)}
def setup():
 global G,M
 bpy.ops.wm.read_factory_settings(use_empty=True);G=defaultdict(lambda:[[],[]]);M={}
 for i,(n,(c,r,m,e,tx))in enumerate(PAL.items()):
  ma=bpy.data.materials.new(n);ma.use_nodes=True;ma.diffuse_color=(*c,1);pr=ma.node_tree.nodes.get('Principled BSDF');pr.inputs['Base Color'].default_value=(*c,1);pr.inputs['Roughness'].default_value=r;pr.inputs['Metallic'].default_value=m;pr.inputs['Emission Color'].default_value=(*c,1);pr.inputs['Emission Strength'].default_value=e
  if tx:
   q=128;yy,xx=np.mgrid[0:q,0:q];rng=np.random.default_rng(194+i)
   # Original subtle mineral pores and horizontal strata, not borrowed image.
   grain=rng.normal(0,.021,(q,q))+.018*np.sin((yy+.12*xx)*math.tau/47)+.009*np.cos((yy+.17*xx)*math.tau/11)
   arr=np.ones((q,q,4),np.float32)
   for k,v in enumerate(c):arr[:,:,k]=np.clip(v*(1+grain),.01,1)
   im=bpy.data.images.new('Sandstone Wedge original mineral pigment '+n,width=q,height=q);im.pixels.foreach_set(arr.ravel());im.pack();t=ma.node_tree.nodes.new('ShaderNodeTexImage');t.image=im;ma.node_tree.links.new(t.outputs['Color'],pr.inputs['Base Color'])
  M[n]=ma
def mesh(g,k,v,f):
 a,b=G[(g,k)];i=len(a);a.extend(tuple(x)for x in v);b.extend(tuple(i+j for j in q)for q in f)
def poly(g,k,v):mesh(g,k,v,[tuple(range(len(v)))])
def prism(g,k,p,q,z,h):
 n=len(p);v=[(*xy,z)for xy in p]+[(*xy,z+h)for xy in q];f=[(i,(i+1)%n,(i+1)%n+n,i+n)for i in range(n)]+[tuple(reversed(range(n))),tuple(range(n,2*n))];mesh(g,k,v,f)
def point(j,s,z,d=0):
 p=plan(z);a=Vector(p[j]);b=Vector(p[(j+1)%len(p)]);t=(b-a).normalized();n=Vector((t.y,-t.x));q=a+(b-a)*s+n*d
 return (*q,z)
def quad(j,l,r,b,u,d):return [point(j,l,b,d),point(j,r,b,d),point(j,r,u,d),point(j,l,u,d)]
def facadebox(g,k,j,l,r,b,u,d1,d2,near,typ='all'):
 v=quad(j,l,r,b,u,d1)+quad(j,l,r,b,u,d2)
 fs=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
 use=list(range(6))if near or typ=='all'else([1,3,4,5]if typ=='v'else[1,2,4])
 mesh(g,k,v,[fs[i]for i in use])
def box(g,k,x,y,z,w,d,h,near=True):
 v=[(x+i*w/2,y+j*d/2,z+q*h/2)for q in[-1,1]for i,j in[(-1,-1),(1,-1),(1,1),(-1,1)]]
 ff=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
 mesh(g,k,v,ff if near else ff[:5])
COUNTS=[2,8,2,6,2,8,2,6]
def cells(z,h,i,near):
 rows=[];b=z;u=z+h;g='Entry tier'if i==0 else f'Tapered tier {i:02d}'
 for j,count in enumerate(COUNTS):
  # Unequal narrow vertical windows; altered decorative center spacing by side, not random geometry.
  weights=[(.96,1.05,1.0)[(k+j)%3]for k in range(count)];a=0
  for k,w in enumerate(weights):
   l=a+.001; a+=w/sum(weights);r=a-.001;delta=r-l;mid=(l+r)/2
   mode='entry'if i==0 and j==1 and k in[2,3,4,5]else'terrace'if i==8 and j==1 and k in[1,2,3,4,5,6]else'normal'
   color='stone_cream'if (j%2==0 or j==1 and k in[0,7])else'stone_gold'
   seed=int.from_bytes(hashlib.sha256(f'wedge194/{i}/{j}/{k}'.encode()).digest()[:4],'little')%997
   if mode=='normal' and seed%17==0: color='stone_ochre'
   lo=b+(.58 if mode=='normal'else.14);hi=u-(.23 if mode=='normal'else.30)
   pad=delta*(.26 if mode=='normal'else.075);s=l+pad;t=r-pad
   D=-.42 if mode=='normal' else -1.26 if mode=='terrace' else -1.52
   def ring(mat,o,p):
    for a0 in range(4):
     a1=(a0+1)%4;poly(g,mat,[o[a0],o[a1],p[a1],p[a0]])
   out=quad(j,l,r,b,u,.025);rim=quad(j,s,t,lo,hi,.025);ring(color,out,rim)
   off=delta*.012;ins=quad(j,s+off,t-off,lo+.045,hi-.044,D+.094);ring('dark_reveal',rim,ins)
   face=quad(j,s+off*2,t-off*2,lo+.09,hi-.09,D);ring('bronze',ins,face)
   mat='glass_lobby'if mode=='entry'else'glass_warm'if seed%19==0 else'glass2'if seed%5 in(0,1)else'glass3'if seed%9==0 else'glass1'
   poly(g,mat,face)
   # Narrow recessed glass and primary lines in both LODs, stronger machined bronze details near.
   if mode=='normal':
    facadebox(g,'bronze',j,mid-delta*.012,mid+delta*.012,lo+.12,hi-.12,D+.015,D+.09,near,'v')
    facadebox(g,'bronze',j,s+.012*delta,t-.012*delta,lo+(hi-lo)*.22,lo+(hi-lo)*.22+.055,D+.012,D+.09,near,'h')
    facadebox(g,'bronze_edge',j,s-.012*delta,t+.012*delta,lo-.082,lo+.018,-.12,.12,near,'h')
    if near:
     # Fine visible stone saddle/vertical framing: major outlines stay far.
     for pp in [l+.045*delta,r-.045*delta]:
      facadebox(g,'stone_ochre',j,pp-.008*delta,pp+.008*delta,b+.10,u-.07,.03,.063,True,'v')
     for zz in[b+.23,u-.07]:
      facadebox(g,'stone_cream',j,l+.009*delta,r-.009*delta,zz,zz+.028,.025,.066,True,'h')
   else:
    # Shallow opaque exterior art recess with visually open horizontal sash; no actual access or internal layout.
    poly(g,'stone_plinth',[point(j,s,lo,.14),point(j,t,lo,.14),point(j,t,lo,D),point(j,s,lo,D)])
    facadebox(g,'stone_cream',j,l,r,lo-.08,lo+.06,-.08,.18,near,'h')
    for pp in[l+.09*delta,r-.09*delta]:
     facadebox(g,'bronze',j,pp-.025*delta,pp+.025*delta,lo+.08,hi-.12,D+.15,D+.24,near,'v')
    if mode=='terrace':
     poly(g,'rail_glass',quad(j,l+.07*delta,r-.07*delta,lo+.18,lo+.76,.20))
     facadebox(g,'bronze_edge',j,l+.04*delta,r-.04*delta,lo+.76,lo+.83,.15,.26,near,'h')
     for pp in[l+.065*delta,r-.065*delta]:
      facadebox(g,'bronze',j,pp-.014*delta,pp+.014*delta,lo+.10,lo+.83,.14,.24,near,'v')
   rows.append({'tier':i,'edge':j,'unit':k,'mode':mode,'interval':[l,r],'recess':D,'shade':mat})
  for t in[0,1]:
   facadebox('Chamfered vertical edges','stone_ochre',j,t-.004,t+.004,b,u,.017,.095,near,'v')
 return rows
def make(near):
 setup();rows=[]
 p=plan(0);pp=[(x*1.035,y*1.045)for x,y in p];prism('Stone base apron','stone_plinth',pp,pp,0,.16);prism('Plinth','stone_ochre',plan(.16),plan(.42),.16,.26)
 rows+=cells(.42,4.58,0,near)
 # A central shallow bronze entrance canopy with opaque decorative display beyond; no blueprint.
 j=1;l=.26;r=.74
 facadebox('Entry bronze hood','bronze',j,l,r,3.86,4.04,-.12,1.54,near,'all')
 facadebox('Entry sandstone cap','stone_cream',j,l-.01,r+.01,4.035,4.16,-.08,1.59,near,'all')
 facadebox('Entry warm decorative strip','glass_lobby',j,l+.018,r-.018,3.81,3.855,1.32,1.35,near,'all')
 facadebox('Entry threshold','stone_plinth',j,l-.025,r+.025,.20,.41,-.02,1.42,near,'all')
 for t in[l+.024,r-.024]:
  facadebox('Entry edge detail','bronze',j,t-.008,t+.008,.42,3.86,1.00,1.12,near,'all')
 z=5.0
 for i in range(1,17):
  h=(TOP-5)/16
  for k in[0,1]: 
   zz=z if k==0 else z+h-.15;height=.14 if k==0 else .15
   prism('Slim horizontal sandstone band','stone_cream'if i%5==0 or i==8 else'stone_gold',plan(zz),plan(zz+height),zz,height)
  rows+=cells(z+.14,h-.29,i,near)
  z+=h
 # Single horizontal mid-height inset decoration remains physically recessed.
 roof=plan(TOP);prism('Crown surface','stone_plinth',roof,roof,TOP,.17)
 for j in range(len(PLAN)):
  facadebox('Crown parapet','stone_ochre',j,0,1,TOP+.17,TOP+.95,-.05,.11,near,'h')
  facadebox('Crown coping','stone_cream',j,-.006,1.006,TOP+.95,TOP+1.07,-.10,.16,near,'h')
 for x,y,w,d,h in[(-.85,1.5,6.1,3.35,1.48),(6.7,2.75,3.5,2.35,1.02)]:
  box('Roof art casing','roof_cap',x,y,TOP+.17+h/2,w,d,h);box('Roof art casing','stone_cream',x,y,TOP+.24+h,w+.14,d+.15,.15)
  for sy in[-1,1]:
   box('Roof vents','roof_grille',x,y+sy*(d/2+.026),TOP+.17+h*.52,w-.30,.05,h*.59)
   for j in range(7 if near else 4):
    xx=x-(w-.46)/2+(w-.46)*j/((7 if near else 4)-1);box('Roof ventilation art','roof_cap',xx,y+sy*(d/2+.077),TOP+.17+h*.52,.065,.08,h*.51,near)
 for x,y in[(-2.2,-3.6),(6.2,-3.6)]:
  box('Roof planter art','planter',x,y,TOP+.42,2.25,.74,.50)
  for k in range(6):
   xx=x-.92+.37*k
   for ang in [0,2.15,4.2]if near else[0,2.15]:
    dx=.20*math.cos(ang);dy=.20*math.sin(ang)
    poly('Roof plants','foliage',[(xx,y,TOP+.62),(xx+dx-.05,y+dy+.08,TOP+.84),(xx+dx*1.65,y+dy*1.4,TOP+1.04),(xx+dx+.08,y+dy-.06,TOP+.85)])
 for (group,k),(v,f)in sorted(G.items()):
  me=bpy.data.meshes.new(group+' | '+k);me.from_pydata(v,[],f);me.update();me.materials.append(M[k]);uv=me.uv_layers.new(name='Original mineral pigment')
  for po in me.polygons:
   ax=max(range(3),key=lambda i:abs(po.normal[i]));u,w=[i for i in range(3)if i!=ax]
   for l in po.loop_indices:
    q=me.vertices[me.loops[l].vertex_index].co;uv.data[l].uv=(q[u]/2.9,q[w]/2.9)
  ob=bpy.data.objects.new(me.name,me);bpy.context.collection.objects.link(ob)
 name='SandstoneWedge-Near'if near else'SandstoneWedge-Far';count=len(bpy.context.scene.objects);bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(P/(name+'.blend')),compress=True)
 for k in PAL:
  os=[o for o in bpy.context.scene.objects if o.type=='MESH'and o.data.materials[0].name==k]
  if len(os)>1:
   bpy.ops.object.select_all(action='DESELECT')
   for o in os:o.select_set(True)
   bpy.context.view_layer.objects.active=os[0];bpy.ops.object.join()
 bpy.ops.export_scene.gltf(filepath=str(P/(name+'.glb')),export_format='GLB',export_animations=False,export_cameras=False,export_lights=False)
 n=0
 for o in bpy.context.scene.objects:o.data.calc_loop_triangles();n+=len(o.data.loop_triangles)
 return {'name':name,'triangles':n,'batchedObjects':len(bpy.context.scene.objects),'editableAreas':count,'windowArt':rows,'windowArtCount':len(rows),'warmArtPanes':sum(x['shade']=='glass_warm'for x in rows),'slotArtCount':sum(x['mode']=='terrace'for x in rows),'entryArtCount':sum(x['mode']=='entry'for x in rows),'sha256':hashlib.sha256((P/(name+'.glb')).read_bytes()).hexdigest()}
v=[make(True),make(False)];assert v[0]['windowArt']==v[1]['windowArt']
(P/'asset-proof.json').write_text(json.dumps({'variants':v,'identity':'Sandstone Wedge: one entirely original fictional tapered golden stone civilian public-office exterior, no real site/room/engineering/map/game.','upperTiers':16,'groundRecessedEntryTier':1,'horizontalSlotLevels':[8],'exactNearFarCellPositionsAndMaterials':True},indent=2)+'\n')
print('WEDGE',[(x['name'],x['triangles'],x['windowArtCount'],x['warmArtPanes'],x['slotArtCount'])for x in v])
