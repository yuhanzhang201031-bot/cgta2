"""Fictional exterior-only Art Deco inspired civilian tower; original geometry in empty scene.
No real building/room, engineering, site, map, or game functionality.
"""
from pathlib import Path
from collections import defaultdict
import bpy,math,json,hashlib
import numpy as np
from mathutils import Vector
P=Path(__file__).resolve().parent
# Single slender rectilinear tower with chamfered corners and increasingly narrow stepped crown.
def octa(a,b,c):
 return [(-a+c,-b),(a-c,-b),(a,-b+c),(a,b-c),(a-c,b),(-a+c,b),(-a,b-c),(-a,-b+c)]
PL=octa(12.5,9.4,2);SHAFT=octa(10.65,8.25,2.0);CROWN1=octa(8.4,6.5,1.55);CROWN2=octa(6.35,4.85,1.2)
G=defaultdict(lambda:[[],[]]);M={}
PAL={
 'limestone':((.59,.57,.516),.72,.015,0,True),
 'limestone_shadow':((.43,.427,.391),.72,.015,0,True),
 'limestone_pale':((.72,.68,.60),.71,.01,0,True),
 'granite':((.26,.276,.274),.80,.02,0,True),
 'bronze':((.195,.124,.074),.42,.53,0,False),
 'bronze_dark':((.092,.081,.069),.48,.40,0,False),
 'bronze_light':((.34,.235,.126),.43,.47,0,False),
 'exterior_reveal':((.112,.120,.115),.76,.06,0,False),
 'glass_slate':((.095,.151,.165),.31,.19,0,False),
 'glass_pale':((.17,.219,.23),.28,.22,0,False),
 'glass_shadow':((.062,.092,.106),.36,.12,0,False),
 'glass_amber':((.53,.36,.19),.4,.02,.43,False),
 'lobby_glow':((.58,.40,.215),.43,.02,.32,False),
 'roof_cap':((.45,.46,.438),.59,.22,0,False),
 'roof_grille':((.08,.095,.10),.68,.13,0,False)}
def setup():
 global M,G
 bpy.ops.wm.read_factory_settings(use_empty=True);G=defaultdict(lambda:[[],[]]);M={}
 for i,(n,(c,r,m,e,tx))in enumerate(PAL.items()):
  a=bpy.data.materials.new(n);a.diffuse_color=(*c,1);a.use_nodes=True;pr=a.node_tree.nodes.get('Principled BSDF');pr.inputs['Base Color'].default_value=(*c,1);pr.inputs['Roughness'].default_value=r;pr.inputs['Metallic'].default_value=m;pr.inputs['Emission Color'].default_value=(*c,1);pr.inputs['Emission Strength'].default_value=e
  if tx:
   q=160;rng=np.random.default_rng(189+i);yy,xx=np.mgrid[0:q,0:q];grain=rng.normal(0,.028,(q,q))+.024*np.sin(xx*math.tau/43)*np.cos(yy*math.tau/31)+.013*np.sin((xx+yy*3)*math.tau/19)
   arr=np.ones((q,q,4),np.float32)
   for k,v in enumerate(c):arr[:,:,k]=np.clip(v*(1+grain),0.01,1)
   img=bpy.data.images.new('Obsidian Cornice original stone grain '+n,width=q,height=q);img.pixels.foreach_set(arr.ravel());img.pack();node=a.node_tree.nodes.new('ShaderNodeTexImage');node.image=img;a.node_tree.links.new(node.outputs['Color'],pr.inputs['Base Color'])
  M[n]=a
def mesh(g,k,vs,fs):
 v,f=G[(g,k)];i=len(v);v.extend(tuple(x)for x in vs);f.extend(tuple(i+j for j in q)for q in fs)
def poly(g,k,v):mesh(g,k,v,[tuple(range(len(v)))])
def prism(g,k,p,z,h):
 n=len(p);v=[(*xy,zz)for zz in[z,z+h]for xy in p];f=[(i,(i+1)%n,(i+1)%n+n,i+n)for i in range(n)]+[tuple(reversed(range(n))),tuple(range(n,2*n))];mesh(g,k,v,f)
def box(g,k,a,t,z,w,d,h,out=0,near=True,typ='all'):
 a=Vector(a);t=Vector(t);n=Vector((t.y,-t.x));v=[(*(a+t*i*w/2+n*(out+j*d/2)),z+q*h/2)for q in[-1,1]for i,j in[(-1,-1),(1,-1),(1,1),(-1,1)]]
 f=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
 keep=list(range(6))if near or typ=='all'else ([1,3,4,5]if typ=='vertical'else[0,1,4])
 mesh(g,k,v,[tuple(reversed(f[i]))for i in keep])
def wb(g,k,x,y,z,w,d,h,near=True,typ='all'):box(g,k,(x,y),(1,0),z,w,d,h,0,near,typ)
def edge(p,j):
 a=Vector(p[j]);b=Vector(p[(j+1)%len(p)]);return a,(b-a).normalized(),(b-a).length
def deco_cell(g,a,t,l,r,b,u,seed,near,stage):
 n=Vector((t.y,-t.x));w=r-l;cx=(l+r)/2
 def V(x,z,d):return (*(a+t*x+n*d),z)
 def Q(l,r,b,u,d):return [V(l,b,d),V(r,b,d),V(r,u,d),V(l,u,d)]
 def ring(m,o,i):
  for k in range(4):j=(k+1)%4;poly(g,m,[o[k],o[j],i[j],i[k]])
 # Tall vertical proportion, pale front limestone, real outer surround and bevel/recess.
 pad=min(.37,w*.22);bot=b+(0.33 if stage else .41);top=u-.20;depth=-.35
 out=Q(l,r,b,u,.035);rim=Q(l+pad,r-pad,bot,top,.035);ring('limestone'if seed%7 else'limestone_shadow',out,rim)
 beve=Q(l+pad+.04,r-pad-.04,bot+.045,top-.045,-.03);ring('limestone_pale',rim,beve)
 inner=Q(l+pad+.075,r-pad-.075,bot+.087,top-.087,depth+.03);ring('exterior_reveal',beve,inner)
 pane=Q(l+pad+.117,r-pad-.117,bot+.127,top-.127,depth);ring('bronze',inner,pane)
 m='glass_amber' if seed%17==0 else 'glass_pale'if seed%5 in (0,1)else'glass_shadow'if seed%7==0 else'glass_slate';poly(g,m,pane)
 box(g,'bronze_dark',a+t*cx,t,(bot+top)/2,.055,.111,top-bot-.13,depth+.08,near,'vertical')
 # Tall narrow framed light, slender mullion subdivides but keeps clear broad glazing.
 box(g,'bronze_dark',a+t*cx,t,top-(top-bot)*.28,w-2*pad-.15,.09,.042,depth+.07,near,'horizontal')
 box(g,'bronze',a+t*cx,t,bot-.055,w-2*pad+.10,.40,.10,-.025,near,'horizontal')
 # Raised continuous dark bronze vertical pilaster edges, front/sides preserved in far.
 for x in [l+.09,r-.09]:
  box(g,'bronze_dark',a+t*x,t,(b+u)/2,.075,.16,u-b-.06,.09,near,'vertical')
  if near:
   box(g,'bronze_light',a+t*(x+.043),t,(b+u)/2,.026,.075,u-b-.14,.165,True,'vertical')
 if near:
  # Tiny shadow bands accent the cut stone; no additional invisible filler.
  for y in [u-.07,b+.09]:box(g,'limestone_shadow',a+t*cx,t,y,w-.10,.055,.028,.064,True,'horizontal')
 return m
def arch(g,a,t,l,r,b,u,near,seed):
 n=Vector((t.y,-t.x));cx=(l+r)/2;rad=min((r-l)*.39,1.37);spring=b+2.42;left=cx-rad;right=cx+rad
 def V(x,z,d):return (*(a+t*x+n*d),z)
 # Outer stone above arch curve, two piers left/right and solid stone below raised opening.
 for x0,x1 in [(l,left),(right,r)]:
  poly(g,'limestone_pale',[V(x0,b,.055),V(x1,b,.055),V(x1,u,.055),V(x0,u,.055)])
 curve=[(cx+rad*math.cos(math.pi-i*math.pi/16),spring+rad*math.sin(math.pi-i*math.pi/16))for i in range(17)]
 for i in range(len(curve)-1):
  x,z=curve[i];x2,z2=curve[i+1];poly(g,'limestone_pale',[V(x,z,.055),V(x2,z2,.055),V(x2,u,.055),V(x,u,.055)])
 # Segmented sculpted stone vestibule aperture, second inset bronze edge and opaque ornamental glazing.
 def profile(r,base,spring):
  return [(cx-r,base)]+[(cx+r*math.cos(math.pi-i*math.pi/16),spring+r*math.sin(math.pi-i*math.pi/16))for i in range(17)]+[(cx+r,base)]
 po=profile(rad,b,spring);p1=profile(rad-.105,b+.07,spring);p2=profile(rad-.19,b+.105,spring);p3=profile(rad-.235,b+.13,spring)
 def ring(k,o,i,d0,d1):
  for j in range(len(o)):
   jj=(j+1)%len(o);poly(g,k,[V(*o[j],d0),V(*i[j],d1),V(*i[jj],d1),V(*o[jj],d0)])
 ring('limestone_shadow',po,p1,.055,-.07);ring('bronze',p1,p2,-.07,-.27);ring('exterior_reveal',p2,p3,-.27,-.61)
 poly(g,'lobby_glow',[V(*x,-.62)for x in reversed(p3)])
 # Real ornament frame over backing panel, not door/room logic.
 for x in [cx-rad+.28,cx,cx+rad-.28]:
  box(g,'bronze_dark',a+t*x,t,(b+spring)/2,.07,.12,spring-b-.13,-.50,near,'vertical')
 box(g,'bronze_dark',a+t*cx,t,spring-.055,2*rad-.46,.12,.069,-.50,near,'horizontal')
 # Art Deco vertical shallow keystone and sunburst metal crest.
 box(g,'bronze_light',a+t*cx,t,spring+rad-.062,.22,.20,.38,.10,near,'vertical')
 if near:
  for i in [3,6,10,13]:
   x,z=curve[i];box(g,'limestone_shadow',a+t*x,t,z+.025,.07,.075,.12,.074,near,'vertical')
 return {'arch':True,'material':'lobby_glow','rimDepth':-.62}
def face_story(p,z,h,i,near,ground=False,crown=False):
 rs=[]
 for j in range(len(p)):
  a,t,L=edge(p,j);n=max(1,round(L/(4.15 if ground else 2.7)))
  weights=[(.86,1.05,1.17,1.00)[(k+j+i//4)%4]for k in range(n)]
  x=0
  for k,wt in enumerate(weights):
   w=L*wt/sum(weights);l=x+.012;r=x+w-.012;x+=w
   f='Ground'if ground else f'Floor-{i:02d}'
   if ground and j==0 and k in range(max(0,n//2-1),min(n,n//2+2)):
    q=arch(f,a,t,l,r,z,z+h,near,i+k);rs.append({'floor':i,'facade':j,'bay':k,'width':w,**q})
   else:
    seed=int.from_bytes(hashlib.sha256(f"art189::{i}:{j}:{k}".encode()).digest()[:4],"little")%997;mat=deco_cell(f,a,t,l,r,z,z+h,seed,near,crown);rs.append({'floor':i,'facade':j,'bay':k,'width':w,'arch':False,'material':mat})
  # Powerful uninterrupted Art Deco corners, independent sculpted fins; level edges physically joined.
  for y in [0,L]:box('Vertical corner ornament','limestone_pale',a+t*y,t,z+h/2,.19,.31,h+.03,.12,near,'vertical')
  if not ground and (j%2==0):
   # Larger edge pilasters, taper silhouette kept both LODs; small inner scoring near only.
   for u in [.08,.92]:
    c=a+t*L*u;box('Shaft vertical bronze ribs','bronze',c,t,z+h/2,.15,.29,h+.055,.245,near,'vertical')
    if near:box('Shaft vertical bronze ribs','bronze_light',c,t,z+h/2,.048,.078,h-.10,.41,near,'vertical')
 return rs
def decorate_roof(p,z,near):
 for j in range(len(p)):
  a,t,L=edge(p,j);c=a+t*L/2
  box('Crown parapet','limestone_pale',c,t,z+.64,L+.02,.20,1.08,.02,near,'horizontal')
  box('Crown copper cap','bronze_light',c,t,z+1.21,L+.05,.30,.13,.03,near,'horizontal')
 # Depressed center decorative rooftop equipment cases, crown still clear.
 for x,y,w,d,h in [(-2.8,-.4,2.7,2.2,1.12),(2.7,1.0,2.4,1.7,.98)]:
  wb('Roof equipment art','roof_cap',x,y,z+h/2,w,d,h);wb('Roof equipment art','limestone_pale',x,y,z+h+.06,w+.12,d+.12,.12)
  for sy in [-1,1]:
   wb('Roof equipment art','roof_grille',x,y+sy*(d/2+.02),z+h*.50,w-.28,.045,h*.55)
   nn=7 if near else 4
   for k in range(nn):wb('Roof equipment art','roof_cap',x-(w-.3)/2+(w-.3)*k/(nn-1),y+sy*(d/2+.07),z+h*.50,.065,.08,h*.48,near,'vertical')
def build(near):
 setup();rows=[]
 prism('Decorative pedestal','granite',octa(13.1,10.0,2.1),0,.21);prism('Base stone','limestone_shadow',PL,.21,.25)
 rows+=face_story(PL,.46,4.64,0,near,True)
 # Substantial triple arch entry threshold on front edge, no canopy hiding the arches.
 a,t,L=edge(PL,0);mid=a+t*L*.5
 box('Entry shallow stair ornament','granite',mid,t,.16,L*.72,1.25,.21,.62,near,'horizontal');box('Entry upper threshold','limestone_pale',mid,t,.35,L*.69,.95,.16,.33,near,'horizontal')
 prism('Art Deco lower frieze','bronze',PL,5.10,.34);prism('Art Deco lower cap','limestone_pale',PL,5.44,.23)
 z=5.67;h=3.06
 # Two lower facade tiers above arches, twelve independent shaft tiers, four stepped crown tiers.
 sequence=[PL]*2+[SHAFT]*12+[CROWN1]*2+[CROWN2]*2
 for i,p in enumerate(sequence,1):
  if i in (3,15,17):
   prev=sequence[i-2];prism('Stepped art shoulder','limestone_pale',prev,z,.20);prism('Deep bronze inset horizontal band','bronze_dark',p,z+.20,.13)
  else:prism('Stone level belt','limestone',p,z,.22)
  rows+=face_story(p,z+.22,h-.37,i,near,False,i>=15)
  prism('Stone coping lines','limestone_pale',p,z+h-.15,.15)
  # Deco abstract crown rosettes as real shallow ornament, no real building emblem.
  if i in (2,14,16,18):
   for j in range(0,len(p),2):
    a,t,L=edge(p,j);n=Vector((t.y,-t.x));center=a+t*L*.5
    box('Deco frieze details','bronze',center,t,z+h-.06,L*.70,.28,.13,.16,near,'horizontal')
    for k in range(max(3,round(L/2.4))):
     cx=center+t*(-L*.30+k*L*.60/max(2,round(L/2.4)-1))
     box('Deco frieze details','bronze_light',cx,t,z+h-.02,.12,.14,.24,.29,near,'vertical')
  z+=h
 prism('Crown roof slab','granite',CROWN2,z,.21);decorate_roof(CROWN2,z+.21,near)
 # small stepped roof crown/pedestal behind parapet, restrained abstract geometric top.
 p1=octa(3.4,2.50,.55);p2=octa(2.70,1.90,.44);p3=octa(1.9,1.35,.35)
 prism('Crown tier ornament','limestone_pale',p1,z+.21,.78);prism('Crown tier ornament','bronze',p1,z+.99,.14);prism('Crown tier ornament','limestone_pale',p2,z+1.13,.58);prism('Crown tier ornament','bronze_light',p2,z+1.71,.13);prism('Crown tier ornament','limestone_pale',p3,z+1.84,.47);prism('Crown tier ornament','bronze',p3,z+2.31,.12)
 # Create editable-by-area batches, actual UV stone pigments.
 for (group,k),(v,f)in sorted(G.items()):
  me=bpy.data.meshes.new(group+' | '+k);me.from_pydata(v,[],f);me.update();me.materials.append(M[k]);uv=me.uv_layers.new(name='Original limestone pigment')
  for po in me.polygons:
   ax=max(range(3),key=lambda i:abs(po.normal[i]));u,vv=[i for i in range(3)if i!=ax]
   for l in po.loop_indices:
    q=me.vertices[me.loops[l].vertex_index].co;uv.data[l].uv=(q[u]/2.5,q[vv]/2.5)
  ob=bpy.data.objects.new(me.name,me);bpy.context.collection.objects.link(ob)
 name='ObsidianCornice-Near'if near else'ObsidianCornice-Far';count=len(bpy.context.scene.objects);bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(P/(name+'.blend')),compress=True)
 for k in PAL:
  obs=[o for o in bpy.context.scene.objects if o.type=='MESH'and o.data.materials[0].name==k]
  if len(obs)>1:
   bpy.ops.object.select_all(action='DESELECT')
   for o in obs:o.select_set(True)
   bpy.context.view_layer.objects.active=obs[0];bpy.ops.object.join()
 bpy.ops.export_scene.gltf(filepath=str(P/(name+'.glb')),export_format='GLB',export_animations=False,export_cameras=False,export_lights=False)
 n=0
 for o in bpy.context.scene.objects:o.data.calc_loop_triangles();n+=len(o.data.loop_triangles)
 return {'name':name,'triangles':n,'batchedObjects':len(bpy.context.scene.objects),'editableAreas':count,'windowArt':rows,'windowArtCount':len(rows),'warmArtPanes':sum(x['material']=='glass_amber'for x in rows),'archEntryArtCount':sum(x.get('arch',False)for x in rows),'sha256':hashlib.sha256((P/(name+'.glb')).read_bytes()).hexdigest()}
v=[build(True),build(False)];assert v[0]['windowArt']==v[1]['windowArt']
(P/'asset-proof.json').write_text(json.dumps({'variants':v,'identity':'Obsidian Cornice, one original fictional Art Deco-inspired civilian tower, no real-world layout, building engineering, map or game.','upperExteriorWindowTiers':18,'doubleHeightArchedGroundExterior':1,'nearFarSameLayoutAndEmissiveMaterials':True},indent=2)+'\n');print('ART',[(x['name'],x['triangles'],x['windowArtCount'],x['archEntryArtCount'],x['warmArtPanes'])for x in v])
