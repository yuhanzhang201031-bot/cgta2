"""PA164 reversible ordinary civic exterior visual detail layer.
No real site engineering, routing, gameplay, navigation or military.
Reads only fixed authorized archived visual assets and creates an independent set of display instances.
"""
from pathlib import Path
import bpy,math,json,hashlib,zipfile,struct,itertools
from mathutils import Vector,Matrix
def add_details(s,wide,low,root,P,materials):
 W=P/'work';O=P/'output';sha=lambda b:hashlib.sha256(b).hexdigest()
 groups=json.loads((P/'detail-dependencies.json').read_text())
 baseobjs=list(s.objects);basemats=list(bpy.data.materials);baseimages=list(bpy.data.images)
 bpy.context.view_layer.update()
 def norm(v):
  if isinstance(v,(str,int,bool)):return v
  if isinstance(v,float):return round(v,9)
  try:return [norm(x)for x in v]
  except TypeError:return str(v)
 def mh(me):
  h=hashlib.sha256()
  for v in me.vertices:h.update(struct.pack('3f',*v.co))
  for p in me.polygons:h.update(struct.pack('II',len(p.vertices),p.material_index));h.update(struct.pack('I'*len(p.vertices),*p.vertices))
  for uv in me.uv_layers:
   for v in uv.data:h.update(struct.pack('2f',*v.uv))
  return h.hexdigest()
 def nodes(nt):
  if nt is None:return None
  q=[]
  for n in nt.nodes:
   d={'name':n.name,'type':n.bl_idname,'sockets':{x.identifier:norm(x.default_value)for x in n.inputs if hasattr(x,'default_value')}}
   if hasattr(n,'image')and n.image:d['image']=n.image.name
   for k in ('operation','blend_type','interpolation','extension','distribution','vector_type','uv_map'):
    if hasattr(n,k):d[k]=getattr(n,k)
   if hasattr(n,'color_ramp'):d['ramp']=[(x.position,list(x.color))for x in n.color_ramp.elements]
   q.append(d)
  return {'nodes':q,'links':sorted([x.from_node.name,x.from_socket.identifier,x.to_node.name,x.to_socket.identifier]for x in nt.links)}
 def state():
  mesh={o.data.name:mh(o.data)for o in baseobjs if o.type=='MESH'}
  obs={}
  for o in baseobjs:
   d={'type':o.type,'matrix':norm(o.matrix_world),'parent':o.parent.name if o.parent else None,'hide':o.hide_render,'pass':o.pass_index}
   if o.type=='MESH':
    d['geometry']=mesh[o.data.name];d['dataSlots']=[m.name if m else '' for m in o.data.materials];d['objectSlots']=[(m.link,m.material.name if m.material else None)for m in o.material_slots]
   if o.type=='CAMERA':d['camera']={k:norm(getattr(o.data,k))for k in ('type','lens','sensor_width','sensor_height','sensor_fit','clip_start','clip_end','shift_x','shift_y','ortho_scale')}
   if o.type=='LIGHT':d['light']={k:norm(getattr(o.data,k))for k in ('type','energy','color','angle')if hasattr(o.data,k)}
   obs[o.name]=d
  return {'objects':obs,'materials':{m.name:nodes(m.node_tree)for m in basemats},'images':{i.name:sha(bytes(i.packed_file.data))if i.packed_file else None for i in baseimages if i.source=='FILE'},'world':nodes(s.world.node_tree)}
 before=state();hash0=sha(json.dumps(before,sort_keys=True).encode())
 col=bpy.data.collections.new('PA164 | Optional civic courtyard detail furniture and foliage');s.collection.children.link(col)
 item_map={it['key']:(g,it)for g in groups for it in g['items']}
 def read(key):
  g,r=item_map[key];p=(root/g['archive']).resolve();assert p.is_relative_to(root)and p.stat().st_size==g['archiveBytes']and sha(p.read_bytes())==g['archiveSHA']
  with zipfile.ZipFile(p)as z:
   assert z.testzip()is None;b=z.read(r['member']);assert len(b)==r['bytes']and sha(b)==r['sha256']
  dst=W/(key+Path(r['member']).suffix);dst.write_bytes(b);return dst,r
 def bounds(obs):
  a=[o.matrix_world@v.co for o in obs for v in o.data.vertices];return [[min(v[i]for v in a)for i in range(3)],[max(v[i]for v in a)for i in range(3)]]
 def triobs(obs):
  n=0
  for o in obs:o.data.calc_loop_triangles();n+=len(o.data.loop_triangles)
  return n
 # Restrained small-scale furnishings around existing quiet public plaza, outside primary water-view axis.
 # Coordinates only abstract art stage placement; not actual locations or functional infrastructure.
 placements={
 'cafe-near':[{'name':'Tea table, east apron','xy':(10.6,-46.4),'yaw':-22,'surface':-.028,'type':'bottom'}],
 'cafe-far':[{'name':'Tea table, west apron','xy':(-11.3,-24.2),'yaw':127,'surface':-.028,'type':'bottom'}],
 'bin':[{'name':'Bin, west quiet bench edge','xy':(-8.6,-26.0),'yaw':45,'surface':-.028,'type':'bottom'},{'name':'Bin, east table edge','xy':(13.7,-48.0),'yaw':-72,'surface':-.028,'type':'bottom'}],
 'rack':[{'name':'Decorative cycle rack by west retail','xy':(-24.2,-23.9),'yaw':5,'surface':-.028,'type':'bottom'}],
 'grate':[{'name':'West water-gallery decorative metal insert','xy':(-14.3,-48.2),'yaw':0,'surface':-.014,'type':'top'},{'name':'East water-gallery decorative metal insert','xy':(14.1,-41.9),'yaw':0,'surface':-.014,'type':'top'}],
 'treepit':[{'name':'Natural mulch and leaves on existing front-left tree bed','xy':(-18.8,-50.5),'yaw':15,'surface':.562,'type':'leaf'},{'name':'Natural mulch and leaves on existing front-right tree bed','xy':(18.9,-50.1),'yaw':-75,'surface':.562,'type':'leaf'}]
 }
 index={'cafe-near':14,'cafe-far':15,'bin':16,'rack':17,'grate':18,'treepit':19}
 recs=[];allrecs=[]
 for k,rlist in placements.items():
  path,item=read(k);old=set(s.objects);bpy.ops.import_scene.gltf(filepath=str(path));obs=list(set(s.objects)-old);bpy.context.view_layer.update();mes=[o for o in obs if o.type=='MESH']; b=bounds(mes);n=triobs(mes)
  srcfp={o.data.name:mh(o.data)for o in mes}
  for r in rlist:
   if r['type']=='bottom':zz=r['surface']-b[0][2]
   elif r['type']=='top':zz=r['surface']-b[1][2]
   else:
    # Existing original tree bed top .56. PA96 leaf litter lowest z=.178: tiny plant roots may visually embed by mm.
    leaf=next(o for o in mes if 'leaf bed' in o.name.lower());zz=r['surface']-bounds([leaf])[0][2]
   T=Matrix.Translation((*r['xy'],zz))@Matrix.Rotation(math.radians(r['yaw']),4,'Z')
   placed=[]
   for o in mes:
    q=bpy.data.objects.new('PA164 | '+r['name']+' | '+o.name,o.data);col.objects.link(q);q.matrix_world=T@o.matrix_world;q.pass_index=index[k];q['static_art_only']=True;placed.append(q)
   bpy.context.view_layer.update();outb=bounds(placed);assert triobs(placed)==n and all(mh(q.data)==srcfp[q.data.name]for q in placed)
   if r['type']=='bottom':err=abs(outb[0][2]-r['surface'])
   elif r['type']=='top':err=abs(outb[1][2]-r['surface'])
   else:
    q=next(q for q in placed if q.data==leaf.data);err=abs(bounds([q])[0][2]-r['surface'])
   assert err<.00002
   row={'name':r['name'],'key':k,'sourceSHA':item['sha256'],'triangles':n,'sourceBounds':b,'placedBounds':outb,'referenceSurface':r['surface'],'contactMode':r['type'],'contactResidual':err,'passIndex':index[k],'meshSourceExactlyPreserved':True}
   recs.append(row)
  allrecs.append({'key':k,'sourceSHA':item['sha256'],'sourceTriangleCount':n,'instances':len(rlist),'sourceMeshCount':len(mes)})
  for o in obs:bpy.data.objects.remove(o,do_unlink=True)
  assert sha(path.read_bytes())==item['sha256'];path.unlink()
 # Check no new furniture bounds touch any of the seven actual original extents; no new prop overlap.
 geo=json.loads((O/'geometry-proof.json').read_text())
 def gap(a,b):return max(a[0][0]-b[1][0],b[0][0]-a[1][0]),max(a[0][1]-b[1][1],b[0][1]-a[1][1])
 for a in recs:
  for b in geo['buildings']:
   assert max(gap(a['placedBounds'],b['placedBounds']))>=-.0001,(a['name'],b['key'])
 for a,b in itertools.combinations(recs,2):
  assert max(gap(a['placedBounds'],b['placedBounds']))>=-.0001,(a['name'],b['name'])
 # A single object-level material override of existing main limestone paving. The original DATA slot stays exact.
 # The texture is the licensed PA130 derived grain factor, not a newly claimed photograph/engineering material.
 path,item=read('grain');grain=bpy.data.images.load(str(path));grain.pack();assert sha(bytes(grain.packed_file.data))==item['sha256'];grain.colorspace_settings.name='Non-Color';path.unlink()
 surface=s.objects['Court stage | stone'];slot=surface.material_slots[0];original=slot.material
 assert original==materials['stone'] and slot.link=='DATA'
 copy=original.copy();copy.name='PA164 subtle mineral pore layer | optional';copy.use_nodes=True
 nt=copy.node_tree;n=nt.nodes;L=nt.links;bs=n.get('Principled BSDF')
 geoNode=n.new('ShaderNodeNewGeometry');vv=n.new('ShaderNodeVectorMath');vv.operation='SCALE';vv.inputs['Scale'].default_value=2.8;L.new(geoNode.outputs['Position'],vv.inputs[0])
 tex=n.new('ShaderNodeTexImage');tex.image=grain;tex.extension='REPEAT';tex.interpolation='Linear';L.new(vv.outputs[0],tex.inputs['Vector'])
 # Strength limited to small irregular mineral color and tactile grain with the existing tile seams intact.
 ramp=n.new('ShaderNodeValToRGB');ramp.color_ramp.elements[0].position=0;ramp.color_ramp.elements[0].color=(.84,.84,.84,1);ramp.color_ramp.elements[1].position=1;ramp.color_ramp.elements[1].color=(1.11,1.11,1.11,1);L.new(tex.outputs['Color'],ramp.inputs['Fac'])
 old_col=bs.inputs['Base Color'].links[0].from_socket;mx=n.new('ShaderNodeMixRGB');mx.blend_type='MULTIPLY';mx.inputs[0].default_value=.70;L.new(old_col,mx.inputs[1]);L.new(ramp.outputs['Color'],mx.inputs[2]);L.new(mx.outputs[0],bs.inputs['Base Color'])
 old_normal=bs.inputs['Normal'].links[0].from_socket
 bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.28;bump.inputs['Distance'].default_value=.018;L.new(tex.outputs['Color'],bump.inputs['Height']);L.new(old_normal,bump.inputs['Normal']);L.new(bump.outputs['Normal'],bs.inputs['Normal'])
 # Actual attach/revert test on isolated reconstruction; no source data slot modifications.
 slot.link='OBJECT';slot.material=copy
 assert surface.data.materials[0]==original and slot.material==copy
 slot.link='DATA';assert slot.material==original
 slot.link='OBJECT';slot.material=copy
 assert surface.data.materials[0]==original and slot.material==copy
 bpy.context.view_layer.update();after=state()
 intentional={'object':surface.name,'oldDataMaterial':original.name,'oldSlotLink':'DATA','previewMaterial':copy.name,'previewSlotLink':'OBJECT','actualAttachRevertTest':True,'sourceGrainImageSHA':item['sha256']}
 after['objects'][surface.name]['objectSlots']=before['objects'][surface.name]['objectSlots']
 assert before==after,'Original object, world, source materials or image altered unexpectedly'
 (O/'detail-proof.json').write_text(json.dumps({'baseSceneFingerprintExcludingExactOneObjectSlotOverride':hash0,'originalOtherStateExact':True,'originalObjects':len(baseobjs),'originalMeshObjects':sum(o.type=='MESH'for o in baseobjs),'originalMaterials':len(basemats),'originalImages':len(baseimages),'originalWorldAndCamerasExact':True,'intentionalMaterialOverride':intentional,'newAssetSourceGroups':allrecs,'newVisualInstances':recs,'newInstanceTriangleSum':sum(q['triangles']for q in recs),'originalBuildingLotPairsUntouched':len(recs)*7,'newInstancePairsNonoverlap':len(recs)*(len(recs)-1)//2,'note':'Small independent props with native mesh and source material data. Actual transparent leaves/soil can embed at existing tree base intentionally, metal grate top only decorative, no functional drain or geospatial/game logic. Stage shadows from real Cycles lighting may vary locally as intended.'},indent=2))
 return [{'key':'detail-'+k,'passIndex':v}for k,v in index.items()]
