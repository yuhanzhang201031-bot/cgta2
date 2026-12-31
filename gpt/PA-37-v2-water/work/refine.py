from pathlib import Path
from mathutils import Vector,noise
import bpy,math,hashlib
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent
src=root/'PA-37-headland'/'Northglass-Cape-deliver.blend'
bpy.ops.wm.open_mainfile(filepath=str(src));s=bpy.context.scene
sea=next(o for o in s.objects if o.type=='MESH' and o.name.startswith('Sea |'));m=sea.data.materials[0];nt=m.node_tree;bs=nt.nodes.get('Principled BSDF')
tn=next(n for n in nt.nodes if n.type=='TEX_IMAGE')
tn.image=bpy.data.images.load(str(w/'Sea-unique-normal.jpg'));tn.image.colorspace_settings.name='Non-Color';tn.extension='EXTEND';tn.image.pack();tn.image.filepath='//packed/Sea-unique-normal.jpg';tn.label='Singular original irregular normal field'
nrm=next(n for n in nt.nodes if n.type=='NORMAL_MAP');nrm.inputs['Strength'].default_value=.85
rough=nt.nodes.new('ShaderNodeTexImage');rough.image=bpy.data.images.load(str(w/'Sea-unique-rough.jpg'));rough.image.colorspace_settings.name='Non-Color';rough.extension='EXTEND';rough.image.pack();rough.image.filepath='//packed/Sea-unique-rough.jpg';rough.label='Broader and narrower reflection patches';nt.links.new(rough.outputs['Color'],bs.inputs['Roughness'])
for l in sea.data.loops:
 x,y,z=sea.data.vertices[l.vertex_index].co;sea.data.uv_layers.active.data[l.index].uv=((x+130)/290,(y+130)/330)
layer=sea.data.color_attributes['Tint']
def smooth(a,b,t):
 q=min(1,max(0,(t-a)/(b-a)));return q*q*(3-2*q)
for i,v in enumerate(sea.data.vertices):
 c=list(layer.data[i].color[:3]);x,y,z=v.co
 if c[0]>.047:
  # Tone down the frothy outlines. Existing contact mask is retained but made irregular and subdued.
  q=smooth(.047,.22,c[0]);patch=smooth(-.52,.58,noise.noise_vector(Vector((x*.93,y*.93,372.5))).x)
  reduction=q*(.33+.42*patch)
  c=[v*(1-reduction)+[.042,.123,.135][k]*reduction for k,v in enumerate(c)]
 lum=.2126*c[0]+.7152*c[1]+.0722*c[2];mix=.34+.08*smooth(.05,.18,lum)
 c=[.985*(v*(1-mix)+lum*k*mix) for v,k in zip(c,(.94,1.007,1.058))]
 layer.data[i].color=(*c,1)
# Keep mesh, camera, view settings, environment and cliff textures exactly the same. Only sea UV/tint/normal/roughness differ.
for _ in range(2):bpy.ops.outliner.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
bpy.ops.file.pack_all();bpy.context.preferences.filepaths.save_version=0
s['PA37_v2']='Sea art material only; original rock models, land, sky and cameras unchanged. No physical water model.'
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Northglass-Cape-water-v2.blend'),compress=True)
# Quick small same-camera real preview, final renders are full fidelity after visual review.
s.render.resolution_percentage=62;s.cycles.samples=14;s.render.filepath=str(w/'day-quick.jpg');bpy.ops.render.render(write_still=True)
