"""Cerulean Wave: one fictional broad ceramic curtain-wall civilian exterior artwork.
No real site/engineering, room or map. Empty new scene, no imported materials or meshes.
"""
from pathlib import Path
from collections import defaultdict
import bpy,math,json,hashlib
import numpy as np
from mathutils import Vector
P=Path(__file__).resolve().parent
# One coherent broad S-wave front; rear gently asymmetric rather than a second tower.
FX=[-18,-15.2,-12.6,-9.7,-6.4,-3.4,-.6,2.1,5.3,8.8,12.0,15.4,18]
FY=[-7.0,-8.1,-9.2,-9.8,-9.4,-8.4,-7.4,-6.3,-5.8,-6.0,-6.7,-7.5,-7.9]
FRONT=list(zip(FX,FY));BACK=[(18,8.0),(14.6,8.5),(10.8,8.8),(6.7,8.4),(3,7.7),(-.5,7.1),(-4.1,7.2),(-7.8,7.8),(-11.4,8.6),(-15.0,8.5),(-18,7.9)]
PLAN=FRONT+BACK
assert sum(PLAN[i][0]*PLAN[(i+1)%len(PLAN)][1]-PLAN[(i+1)%len(PLAN)][0]*PLAN[i][1]for i in range(len(PLAN)))>0
G=defaultdict(lambda:[[],[]]);M={}
PAL={
 'ceramic':((.47,.565,.548),.48,.045,0,True),
 'ceramic_pale':((.65,.672,.63),.49,.025,0,True),
 'ceramic_shadow':((.285,.372,.358),.56,.035,0,True),
 'warm_stone':((.50,.463,.399),.74,.01,0,True),
 'base_stone':((.21,.236,.234),.80,.02,0,True),
 'graphite':((.077,.099,.106),.48,.28,0,False),
 'dark_reveal':((.092,.117,.112),.67,.07,0,False),
 'metal':((.22,.227,.210),.39,.55,0,False),
 'glass1':((.108,.188,.20),.31,.24,0,False),
 'glass2':((.176,.244,.249),.26,.25,0,False),
 'glass3':((.064,.127,.141),.37,.18,0,False),
 'glass_warm':((.50,.35,.185),.39,.06,.40,False),
 'glass_lobby':((.425,.325,.228),.41,.04,.33,False),
 'rail_glass':((.15,.245,.238),.30,.19,0,False),
 'roof_cap':((.49,.514,.499),.53,.25,0,False),
 'roof_grille':((.065,.086,.09),.66,.1,0,False),
 'planter':((.16,.19,.16),.8,0,0,False),
 'foliage':((.15,.248,.115),.79,0,0,False)}
def setup():
 global G,M
 bpy.ops.wm.read_factory_settings(use_empty=True);G=defaultdict(lambda:[[],[]]);M={}
 for i,(n,(c,r,m,e,tx))in enumerate(PAL.items()):
  ma=bpy.data.materials.new(n);ma.use_nodes=True;ma.diffuse_color=(*c,1);pr=ma.node_tree.nodes.get('Principled BSDF');pr.inputs['Base Color'].default_value=(*c,1);pr.inputs['Roughness'].default_value=r;pr.inputs['Metallic'].default_value=m;pr.inputs['Emission Color'].default_value=(*c,1);pr.inputs['Emission Strength'].default_value=e
  if tx:
   q=128;yy,xx=np.mgrid[0:q,0:q];rng=np.random.default_rng(192+i);grain=rng.normal(0,.017,(q,q))+.019*np.sin(xx*math.tau/33)*np.cos(yy*math.tau/37)+.009*np.cos((xx+2*yy)*math.tau/22)
   arr=np.ones((q,q,4),np.float32)
   for k,v in enumerate(c):arr[:,:,k]=np.clip(v*(1+grain),.01,1)
   im=bpy.data.images.new('Cerulean Wave original ceramic pigment '+n,width=q,height=q);im.pixels.foreach_set(arr.ravel());im.pack();t=ma.node_tree.nodes.new('ShaderNodeTexImage');t.image=im;ma.node_tree.links.new(t.outputs['Color'],pr.inputs['Base Color'])
  M[n]=ma
def mesh(g,k,v,f):
 a,b=G[(g,k)];i=len(a);a.extend(tuple(x)for x in v);b.extend(tuple(i+j for j in q)for q in f)
def poly(g,k,v):mesh(g,k,v,[tuple(range(len(v)))])
def prism(g,k,p,z,h):
 n=len(p);v=[(*xy,zz)for zz in[z,z+h]for xy in p];f=[(i,(i+1)%n,(i+1)%n+n,i+n)for i in range(n)]+[tuple(reversed(range(n))),tuple(range(n,2*n))];mesh(g,k,v,f)
def box(g,k,a,t,z,w,d,h,out=0,near=True,typ='all'):
 a=Vector(a);t=Vector(t);n=Vector((t.y,-t.x));v=[(*(a+t*i*w/2+n*(out+j*d/2)),z+q*h/2)for q in[-1,1]for i,j in[(-1,-1),(1,-1),(1,1),(-1,1)]]
 f=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
 fs=list(range(6))if near or typ=='all'else([1,3,4,5]if typ=='vertical'else[0,1,4])
 mesh(g,k,v,[tuple(reversed(f[i]))for i in fs])
def wb(g,k,x,y,z,w,d,h,near=True,typ='all'):box(g,k,(x,y),(1,0),z,w,d,h,0,near,typ)
def edge(p,j):
 a=Vector(p[j]);b=Vector(p[(j+1)%len(p)]);return a,(b-a).normalized(),(b-a).length
def cell(g,a,t,l,r,b,u,mode,i,j,near):
 n=Vector((t.y,-t.x));w=r-l;cx=(l+r)/2;h=u-b
 seed=int.from_bytes(hashlib.sha256(f'wave192:{i}:{j}:{round(l,3)}'.encode()).digest()[:4],'little')%997
 def V(x,z,d):return (*(a+t*x+n*d),z)
 def Q(l,r,b,u,d):return [V(l,b,d),V(r,b,d),V(r,u,d),V(l,u,d)]
 def ring(k,o,p):
  for i in range(4):ii=(i+1)%4;poly(g,k,[o[i],o[ii],p[ii],p[i]])
 pad=min(w*.19,.27);bottom=b+.40;top=u-.20;D=-.31
 if mode=='terrace':bottom=b+.14;top=u-.27;D=-1.36;pad=.14
 if mode=='entry':bottom=b+.10;top=u-.22;D=-1.25;pad=.105
 color='ceramic_pale'if mode=='entry'or seed%9==0 else'ceramic_shadow'if seed%7==0 else'ceramic'
 out=Q(l,r,b,u,.045);rim=Q(l+pad,r-pad,bottom,top,.045);ring(color,out,rim)
 inner=Q(l+pad+.035,r-pad-.035,bottom+.038,top-.038,D+.05);ring('dark_reveal',rim,inner)
 glass=Q(l+pad+.094,r-pad-.094,bottom+.087,top-.087,D);ring('graphite',inner,glass)
 mat='glass_lobby'if mode=='entry'else'glass_warm'if seed%16==0 else'glass2'if seed%5 in(0,1)else'glass3'if seed%8==0 else'glass1'
 poly(g,mat,glass)
 # Primary glazing mullion divides wide panes, simple horizontal transom preserves light pattern.
 if w>1.8:box(g,'graphite',a+t*cx,t,(bottom+top)/2,.066,.114,top-bottom-.14,D+.088,near,'vertical')
 box(g,'graphite',a+t*cx,t,top-(top-bottom)*.26,w-2*pad-.11,.112,.051,D+.08,near,'horizontal')
 if mode=='normal':
  box(g,'metal',a+t*cx,t,bottom-.06,w-2*pad+.07,.38,.092,-.02,near,'horizontal')
  # Thin ceramic tile ribs on the solid surface, near-only detailed joint edges.
  if near:
   for q in [l+.067,r-.067]:
    box(g,'ceramic_shadow',a+t*q,t,(b+u)/2,.033,.049,h-.095,.078,True,'vertical')
   box(g,'metal',a+t*cx,t,u-.082,w-.042,.058,.034,.097,True,'horizontal')
   box(g,'ceramic_pale',a+t*cx,t,b+.102,w-.042,.056,.034,.091,True,'horizontal')
 elif mode=='terrace':
  # Open shallow decorative slot with a real setback sill plane and freestanding visual rail.
  # Backing is opaque glaze, not a navigable area or real terrace design.
  poly(g,'base_stone',[V(l+pad,b+.12,.10),V(r-pad,b+.12,.10),V(r-pad,b+.12,D+.018),V(l+pad,b+.12,D+.018)])
  box(g,'ceramic_pale',a+t*cx,t,b+.16,w-.01,.37,.17,.14,near,'horizontal')
  box(g,'metal',a+t*cx,t,b+.99,w-.08,.093,.07,.21,near,'horizontal')
  # Low blue-gray reflective rail panel only, no transparency dependency.
  poly(g,'rail_glass',Q(l+.15,r-.15,b+.24,b+.77,.215))
  for x in[l+.12,r-.12,cx]:box(g,'metal',a+t*x,t,b+.58,.061,.09,.80,.23,near,'vertical')
 elif mode=='entry':
  poly(g,'warm_stone',[V(l+pad,b+.106,.15),V(r-pad,b+.106,.15),V(r-pad,b+.106,D+.016),V(l+pad,b+.106,D+.016)])
  for x in [l+.11,r-.11]:box(g,'metal',a+t*x,t,(b+u)/2,.10,.22,u-b-.15,-1.03,near,'vertical')
 return {'tier':i,'edge':j,'mode':mode,'width':w,'shade':mat,'recess':D}
def facade(z,h,i,near,ground=False):
 rs=[]
 for j in range(len(PLAN)):
  a,t,L=edge(PLAN,j);n=Vector((t.y,-t.x))
  # Long end cheek broken into uneven ceramic/glazing bays; frontage curves have true varied bay sizes.
  count=max(1,round(L/(3.6 if ground else 2.8)))
  weights=[(.9,1.11,.98,1.18)[(j+k+i//3)%4]for k in range(count)]
  x=0
  for k,w0 in enumerate(weights):
   wt=L*w0/sum(weights);l=x+.016;r=x+wt-.016;x+=wt;mode='normal'
   if ground and j in [4,5,6,7,8]:mode='entry'
   if not ground and ((i==6 and j in [2,3,4,5,6,7,8])or(i==12 and j in [5,6,7,8,9,10])):mode='terrace'
   # At selected alternating broad wall bays, still recessed narrow glazing, shade depth stays consistent.
   grp='Ground'if ground else f'Layer-{i:02d}'
   rs.append(cell(grp,a,t,l,r,z,z+h,mode,i,j,near))
  # Main curve-facing horizontal band, actual narrow ceramic fascia on all wave facets.
  if not ground:
   box('Continuous ceramic fascia','ceramic_pale',a+t*L/2,t,z+h-.11,L+.015,.29,.15,.13,near,'horizontal')
  for off in [0,L]:
   box('Wave seam edge','ceramic_shadow',a+t*off,t,z+h/2,.092,.22,h+.02,.06,near,'vertical')
 return rs
def roof(z,near):
 prism('Roof slab','base_stone',PLAN,z,.17);top=z+.17
 for j in range(len(PLAN)):
  a,t,L=edge(PLAN,j);c=a+t*L/2
  box('Wave parapet','ceramic_shadow',c,t,top+.49,L+.015,.17,.83,.035,near,'horizontal')
  box('Wave parapet coping','roof_cap',c,t,top+.94,L+.06,.26,.12,.035,near,'horizontal')
 for x,y,w,d,h in [(-7.0,1.2,5.7,3.5,1.55),(8.0,2.8,4.1,2.8,1.28)]:
  wb('Roof ornament','base_stone',x,y,top+h/2,w,d,h);wb('Roof ornament','roof_cap',x,y,top+h+.07,w+.13,d+.14,.14)
  for sy in [-1,1]:
   wb('Roof ornament','roof_grille',x,y+sy*(d/2+.025),top+h*.5,w-.36,.055,h*.58)
   N=8 if near else 4
   for j in range(N):wb('Roof ornament','roof_cap',x-(w-.45)/2+(w-.45)*j/(N-1),y+sy*(d/2+.074),top+h*.5,.075,.11,h*.52,near,'vertical')
 for x,y in [(-12,2.5),(13,1.8),(2.5,-3.7)]:
  wb('Roof planter','planter',x,y,top+.23,2.1,.70,.46);wb('Roof planter','base_stone',x,y,top+.47,1.95,.59,.04)
  for k in range(5):
   xx=x-.84+k*.42
   for j in range(3 if near else 2):
    a=j*2.4;dx=.18*math.cos(a);dy=.18*math.sin(a);poly('Roof foliage','foliage',[(xx,y,top+.48),(xx+dx-.07,y+dy+.06,top+.69),(xx+dx*1.7,y+dy*1.3,top+.92),(xx+dx+.08,y+dy-.06,top+.72)])
def make(near):
 setup();rows=[];prism('Base apron','base_stone',[(x*1.04,y*1.05)for x,y in PLAN],0,.15);prism('Base plinth','warm_stone',PLAN,.15,.25)
 rows+=facade(.4,4.45,0,near,True)
 # Recessed single opening sequence under continuous gently faceted canopy, no actual use/layout.
 for j in [4,5,6,7,8]:
  a,t,L=edge(PLAN,j);c=a+t*L/2
  box('Wave entry canopy','graphite',c,t,3.87,L+.03,1.54,.19,.79,near,'horizontal')
  box('Wave entry cap','ceramic_pale',c,t,4.03,L+.04,1.62,.13,.79,near,'horizontal')
  box('Wave entry decorative light','glass_lobby',c,t,3.75,L-.06,.075,.032,1.42,near,'horizontal')
  box('Entry threshold','warm_stone',c,t,.25,L+.035,1.67,.13,.39,near,'horizontal')
  if j in [4,6,8]:box('Entry decorative column','metal',a+t*.08,t,1.98,.14,.18,3.47,1.40,near,'vertical')
 z=4.85;H=3.11
 for i in range(1,16):
  prism('Horizontal ceramic belt','ceramic_pale',PLAN,z,.18)
  rows+=facade(z+.18,H-.37,i,near)
  prism('Upper narrow belt','ceramic_shadow',PLAN,z+H-.19,.19)
  z+=H
 roof(z,near)
 for (group,k),(v,f)in sorted(G.items()):
  me=bpy.data.meshes.new(group+' | '+k);me.from_pydata(v,[],f);me.update();me.materials.append(M[k]);uv=me.uv_layers.new(name='Original ceramic pigment')
  for po in me.polygons:
   ax=max(range(3),key=lambda i:abs(po.normal[i]));u,w=[i for i in range(3)if i!=ax]
   for l in po.loop_indices:
    q=me.vertices[me.loops[l].vertex_index].co;uv.data[l].uv=(q[u]/2.2,q[w]/2.2)
  ob=bpy.data.objects.new(me.name,me);bpy.context.collection.objects.link(ob)
 name='CeruleanWave-Near'if near else'CeruleanWave-Far';count=len(bpy.context.scene.objects);bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(P/(name+'.blend')),compress=True)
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
(P/'asset-proof.json').write_text(json.dumps({'variants':v,'identity':'Cerulean Wave: one original broad S-wave ceramic civilian tower, no real site or room/engineering/game.','upperTiers':15,'groundRecessedEntryTier':1,'horizontalSlotLevels':[6,12],'exactNearFarCellPositionsAndMaterials':True},indent=2)+'\n')
print('WAVE',[(x['name'],x['triangles'],x['windowArtCount'],x['warmArtPanes'],x['slotArtCount'])for x in v])
