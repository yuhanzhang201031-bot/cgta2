from pathlib import Path
import json,hashlib,shutil,zipfile
from PIL import Image,ImageDraw,ImageFont
import numpy as np
from scipy.ndimage import gaussian_filter
w=Path(__file__).resolve().parent;o=w.parent;root=o.parent;prior=root/'PA-61-v2-pbr';base=root/'PA-61-winter-ridge'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
proof=json.loads((o/'bake-proof.json').read_text());geo=json.loads((o/'geometry-proof.json').read_text());rp=json.loads((o/'render-proof.json').read_text())
assert sha(base/'Slate-Needle-final.blend')==proof['source_native_sha256']
assert sha(prior/'Slate-Needle-PBR-art.glb')==proof['old_PBR_proxy_sha256']
assert sha(o/'Snow-dusted-rock-02-close.glb')==geo['new_glb_sha256'] and sha(o/'Snow-dusted-rock-02-close.blend')==geo['editable_blend_sha256']
old_q=json.loads((prior/'QA.json').read_text())
native_context=base/'scree-detail.jpg';old_context=prior/'review'/'pbr-detail.jpg';new_context=o/'new-context-detail.jpg'
assert sha(native_context)==old_q['actual_visual_metrics']['detail']['actual_render_files'][0]['sha256']
assert sha(old_context)==old_q['actual_visual_metrics']['detail']['actual_render_files'][2]['sha256']
assert sha(new_context)==rp['context_test']['sha']
ims_ctx=[Image.open(x).convert('RGB') for x in (native_context,old_context,new_context)]
assert all(im.size==(1120,700) for im in ims_ctx)
ims_iso=[Image.open(o/(tag+'-isolated.jpg')).convert('RGB') for tag in ['native','old','new']]
assert all(im.size==(960,720) for im in ims_iso)
assert rp['isolated']['native']['camera_matrix']==rp['isolated']['old']['camera_matrix']==rp['isolated']['new']['camera_matrix']
def score(a,b):
 a=np.asarray(a,dtype='float32');b=np.asarray(b,dtype='float32')
 lum=lambda t:t[:,:,0]*.2126+t[:,:,1]*.7152+t[:,:,2]*.0722
 x,y=lum(a),lum(b);xx=gaussian_filter(x,1);yy=gaussian_filter(y,1)
 return {'rgb_MAE':round(float(np.mean(abs(a-b))),5),'lowpass_luma_MAE':round(float(np.mean(abs(xx-yy))),5),'highfreq_luma_MAE':round(float(np.mean(abs((x-xx)-(y-yy)))),5)}
def stat(ims,box):
 a,b,c=[im.crop(box) for im in ims];return {'box':list(box),'old_vs_native':score(a,b),'new_vs_native':score(a,c),'new_vs_old':score(b,c)}
roi_iso={'complete image':(0,0,960,720),'rock front face':(210,228,701,535),'right layered stone cleft':(610,450,788,562),'upper snow and stone':(315,202,600,309)}
roi_ctx={'candidate rock02 localized':(500,450,830,651),'outside comparison rock region':(600,180,1008,398)}
prior_roi={'prior near snow':(90,558,930,696),'selected bright rock02':(520,460,826,643),'prior middle exposed slate face':(680,175,1008,382)}
stats_iso={n:stat(ims_iso,b) for n,b in roi_iso.items()};stats_ctx={n:stat(ims_ctx,b) for n,b in roi_ctx.items()}
before3={n:{'box':list(box),'old_PBR_vs_native':score(ims_ctx[0].crop(box),ims_ctx[1].crop(box))} for n,box in prior_roi.items()}
res=(stats_iso['rock front face']['old_vs_native']['rgb_MAE']-stats_iso['rock front face']['new_vs_native']['rgb_MAE'])/stats_iso['rock front face']['old_vs_native']['rgb_MAE']
ctxgain=(stats_ctx['candidate rock02 localized']['old_vs_native']['rgb_MAE']-stats_ctx['candidate rock02 localized']['new_vs_native']['rgb_MAE'])/stats_ctx['candidate rock02 localized']['old_vs_native']['rgb_MAE']
rdir=o/'review';rdir.mkdir(exist_ok=True)
shutil.copyfile(native_context,rdir/'native-context.jpg');shutil.copyfile(old_context,rdir/'old-context.jpg');shutil.copyfile(new_context,rdir/'new-context.jpg')
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',15);head=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',21)
def trio(ims,tag,width=420):
 h=round(width*ims[0].height/ims[0].width);a=Image.new('RGB',(3*width+28,h+72),(16,21,27));d=ImageDraw.Draw(a);d.text((8,7),tag,font=head,fill=(240,245,251))
 for i,lab in enumerate(['Native layered source','Previous PBR GLB','Compact one-rock GLB']):
  x=8+i*(width+6);d.text((x,38),lab,font=font,fill=(220,234,242));a.paste(ims[i].resize((width,h)),(x,65))
 return a
trio(ims_iso,'PA71  |  isolated art camera, 3 actual renders').save(rdir/'isolated-three-way.jpg',quality=96)
trio([im.crop(roi_ctx['candidate rock02 localized']) for im in ims_ctx],'PA71  |  same prior detail camera, only one rock replaced',390).save(rdir/'context-rock-crop-three-way.jpg',quality=96)
rows=[]
for name,box in prior_roi.items():
 a=ims_ctx[0].crop(box);b=ims_ctx[1].crop(box);cw=530;h=round(cw*a.height/a.width);rows.append((name,a,b,h))
height=54+sum(h+28 for _,_,_,h in rows);sheet=Image.new('RGB',(1080,height),(17,21,26));d=ImageDraw.Draw(sheet);d.text((8,8),'Three prior texture regions | actual native left, prior PBR right',font=head,fill=(242,248,249));y=39
for name,a,b,h in rows:
 d.text((8,y),name,font=font,fill=(220,230,240));y+=21;sheet.paste(a.resize((530,h)),(8,y));sheet.paste(b.resize((530,h)),(545,y));y+=h+7
sheet.save(rdir/'prior-three-texture-regions.jpg',quality=94)
# Larger matched pixel crop for isolated sharpness review.
crop=roi_iso['rock front face'];trio([im.crop(crop) for im in ims_iso],'PA71  |  front area 1:1 repeated comparison',491).save(rdir/'isolated-front-crop-three-way.jpg',quality=96)
report={'scope':'fictional civilian static decorative rock art; no actual geographic, physical, weather or military modeling; no game source/deploy','prior_three_region_comparison':before3,'selected_one_rock_only':'Snow-dusted loose rock 02, original scree-00 representative; no rework of other terrain/materials','native_old_new_isolated_metrics':stats_iso,'native_old_new_context_metrics':stats_ctx,'isolation_front_raw_RGB_MAE_reduction_pct':round(res*100,5),'context_target_raw_RGB_MAE_reduction_pct':round(ctxgain*100,5),'bake_proof':proof,'geometry_proof':geo,'render_proof':rp,'prior_source_context_images_exact':{'native':sha(native_context),'old_PBR':sha(old_context)},'review_files':{p.name:sha(p) for p in sorted(rdir.iterdir())},'limitation':'Native remains the highest-fidelity layer and source view. Existing scan sharp facets and small seams retained, no new mesh changes. Bakes correspond to this exact visual object pose and UV, not every rock instance. Actual real-time performance, gameplay or map integration not tested.'}
(o/'QA.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
print('ISO',stats_iso);print('CTX',stats_ctx);print('FRONT_GAIN',res,'CONTEXT_GAIN',ctxgain)
