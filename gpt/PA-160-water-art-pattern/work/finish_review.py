from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
from scipy.ndimage import gaussian_filter,label
import numpy as np,hashlib,zipfile,json,shutil
o=Path(__file__).resolve().parent.parent;root=o.parent;sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
pm=json.loads((o/'patch-proof-mist.json').read_text());pd=json.loads((o/'patch-proof-day.json').read_text());rr=json.loads((o/'actual-mist-proof.json').read_text());tex=json.loads((o/'texture-proof.json').read_text())
assert sha(o/'Farwater-Pattern-Art-Mist.blend')==pm['candidate_blend_SHA'] and rr['new_candidate_reopened_actual_render']
for p in [pm,pd]:
 assert p['geometry_UV_colors_matrices_exact'] and p['world_node_graph_exact'] and p['compositor_old_mist_graph_exact'] and p['all_other_material_graphs_defaults_links_equal']
 assert p['new_local_visual_branch']['all_original_node_defaults_and_images_preserved'] and p['all_existing_packed_images_identical']
refs={'mist':(root/'PA-157-low-mist-art/low-mist-actual.jpg','975233a10fc8ccd7743f5c86770078e0ea2ef081c98b8f6c9687f5beab2ad522'), 'day':(root/'PA-151-openwater-isle/farwater-day.jpg','642fd1e8bd183b1859aa3dfe1dbb3e28c5884e64fbd9bde0d6450ff7031c9df6')}
for k,(p,h) in refs.items():
 assert sha(p)==h
 shutil.copyfile(p,o/f'original-{k}-actual.jpg')
assert sha(o/'water-art-mist-actual.jpg')==rr['actual_same_camera_84_samples']['sha256']
assert sha(root/'PA-151-openwater-isle/Farwater-Island.blend')==pd['source_original_SHA'] and sha(root/'PA-157-low-mist-art/Farwater-Low-Mist.blend')==pm['source_original_SHA']
rgb=lambda p:np.asarray(Image.open(p).convert('RGB'),dtype=np.float32)
lum=lambda a:a@np.array([.2126,.7152,.0722],dtype=np.float32)
def region_stats(x):
 l=lum(x);sm=gaussian_filter(l,1.6);g=sm-gaussian_filter(sm,(9,28));g-=g.mean()
 ac=lambda lag:float(np.mean(g[:,lag:]*g[:,:-lag])/max(1e-9,np.mean(g*g)))
 # Broad dark residual shapes only, not actual physical phenomena or real surface data.
 mm=(g<-2.8)
 labs,n=label(mm,np.ones((3,3),dtype=int));long_shapes=[]
 for i in range(1,n+1):
  yy,xx=np.where(labs==i)
  if len(yy)<50:continue
  wx=int(xx.max()-xx.min()+1);hh=int(yy.max()-yy.min()+1)
  if wx>=60 and wx/max(1,hh)>=3.5:long_shapes.append({'area':len(yy),'width':wx,'height':hh})
 return {'mean_RGB':list(map(float,x.mean((0,1)))),'lowpass_luma_mean':float(sm.mean()),'lowpass_luma_std':float(sm.std()),'x_residual_autocorrelation':{str(k):ac(k) for k in [8,12,16,24,32,48,72]},'lowpass_gradient_x_over_y':float(np.abs(np.diff(sm,axis=1)).mean()/max(1e-9,np.abs(np.diff(sm,axis=0)).mean())), 'elongated_dark_residual_shapes_count':len(long_shapes),'elongated_dark_residual_area_pixels':sum(v['area'] for v in long_shapes),'largest_dark_shape_x_extent':max([v['width'] for v in long_shapes] or [0])}
rois={'target foreground':(110,545,1150,740),'closest lower central':(260,640,1000,745),'middle seaward transition':(180,495,1100,545),'unchanged distant island and lower sky':(230,320,1020,445),'unchanged upper sky':(50,35,1210,290),'open far horizon':(15,385,230,425)}
metrics={}
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',23);small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',17)
for mode in ['mist','day']:
 a=Image.open(o/f'original-{mode}-actual.jpg').convert('RGB');b=Image.open(o/f'water-art-{mode}-actual.jpg').convert('RGB')
 assert a.size==(1260,760) and b.size==a.size
 aa=np.asarray(a,dtype=np.float32);bb=np.asarray(b,dtype=np.float32)
 vals={}
 for name,(x1,y1,x2,y2) in rois.items():
  x,y=aa[y1:y2,x1:x2],bb[y1:y2,x1:x2]
  s1,s2=region_stats(x),region_stats(y)
  vals[name]={'xyxy':[x1,y1,x2,y2],'before':s1,'after':s2,'rgb_change_mae':float(np.abs(x-y).mean()),'mean_RGB_delta':float(np.mean(np.abs(np.array(s1['mean_RGB'])-np.array(s2['mean_RGB'])))),'lowpass_luma_contrast_ratio':s2['lowpass_luma_std']/max(1e-9,s1['lowpass_luma_std']),'horizontal_corr_lag12_reduction_pct':100*(1-s2['x_residual_autocorrelation']['12']/max(1e-9,s1['x_residual_autocorrelation']['12'])),'horizontal_corr_lag24_reduction_pct':100*(1-s2['x_residual_autocorrelation']['24']/max(1e-9,s1['x_residual_autocorrelation']['24']))}
 r=vals['target foreground'];gates={'near_lag12_reduced_30pct':r['horizontal_corr_lag12_reduction_pct']>=30,'near_lag24_reduced_30pct':r['horizontal_corr_lag24_reduction_pct']>=30,'foreground_preserves_nonflat_luma_contrast_ratio_0p67_to_1p5':.67<=r['lowpass_luma_contrast_ratio']<=1.5,'foreground_mean_displayRGB_change_below_8':r['mean_RGB_delta']<=8,'upper_sky_color_exact_or_near':vals['unchanged upper sky']['rgb_change_mae']<1.0,'old_distant_isles_and_fog_color_preserved':vals['unchanged distant island and lower sky']['rgb_change_mae']<2.5}
 metrics[mode]={'new_actual_render_sha256':sha(o/f'water-art-{mode}-actual.jpg'),'old_actual_render_sha256':sha(o/f'original-{mode}-actual.jpg'),'resolution':[1260,760],'samples_max':84,'seed':151,'regions':vals,'visual_numeric_gates':gates,'all_numeric_gates_pass':all(gates.values())}
 page=Image.new('RGB',(1276,812),(18,25,31));dr=ImageDraw.Draw(page);dr.text((8,6),mode.upper()+' | actual matched-camera static reflection artwork',font=font,fill='white')
 for i,(im,txt) in enumerate([(a,'Original actual frame'),(b,'New actual nonparallel visual detail')]):
  x=8+i*634;dr.text((x,40),txt,font=small,fill='white');page.paste(im.resize((626,378),Image.Resampling.LANCZOS),(x,64))
  dr.text((x,451),'Actual foreground crop / identical region',font=small,fill='white')
  crop=im.crop((90,536,1170,748));page.paste(crop.resize((626,123),Image.Resampling.LANCZOS),(x,478))
  dr.text((x,610),'Actual lower fine reflection detail',font=small,fill='white')
  crop=im.crop((410,615,970,748));page.paste(crop.resize((626,148),Image.Resampling.LANCZOS),(x,636))
 page.save(o/f'same-camera-{mode}-actual-compare.jpg',quality=94)
# Low sample previews were actual frames; first rejected, second accepted for full sample check.
one=Image.open(o/'work/preview-v1-rejected.jpg').convert('RGB');two=Image.open(o/'work/preview-mist.jpg').convert('RGB');assert one.size==two.size==(1260,760)
page=Image.new('RGB',(1276,638),(18,25,31));dr=ImageDraw.Draw(page);dr.text((8,6),'Actual iteration previews (23 max samples), not final frames',font=font,fill='white')
for i,(im,txt) in enumerate([(one,'Rejected: long parallel marks remained'),(two,'Second draft: widened one-off art crop + shorter reflections')]):
 x=8+i*634;dr.text((x,40),txt,font=small,fill='white');page.paste(im.resize((626,378),Image.Resampling.LANCZOS),(x,64))
 crop=im.crop((200,545,1110,750));page.paste(crop.resize((626,141),Image.Resampling.LANCZOS),(x,470))
page.save(o/'actual-preview-rejection-comparison.jpg',quality=94)
archives={}
for path,h in [('PA-151-openwater-isle/PA-151-Farwater-Island-Art.zip','5c8a8f802e559f339cbea826ce0f5c1731170b4858e7c6cdafa1391ee540900a'),('PA-157-low-mist-art/PA-157-Farwater-Low-Mist-Art-Patch.zip','44e68a189b20721ac5fab463ccd940a3b9447cd432b8c3f13d6f2c5071048071'),('PA-79-sea-polish/PA-79-Northglass-Cape-sea-polish.zip','85bab21a13d11751b8ec39e491df20e234cd15a23445d769adc0815714ac7032')]:
 p=root/path;assert sha(p)==h
 with zipfile.ZipFile(p) as z:assert z.testzip() is None;n=len(z.infolist())
 archives[p.name]={'sha256':h,'bytes':p.stat().st_size,'CRC_checked':True,'members':n}
out={'scope':'Ordinary independent static reflection art only, no real-world sea physics/time/navigation/geography or military/game function.','exact_source_archives':archives,'mist_source_proof':pm,'day_source_proof':pd,'mist_real_reopen':rr,'art_texture_proof':tex,'actual_matched_A_B':metrics,'rejected_first_preview_sha256':sha(o/'work/preview-v1-rejected.jpg'),'revised_actual_preview_sha256':sha(o/'work/preview-mist.jpg'),'actual_preview_comparison_sha':sha(o/'actual-preview-rejection-comparison.jpg'),'actual_two_comparison_sheets_sha256':{m:sha(o/f'same-camera-{m}-actual-compare.jpg') for m in ['mist','day']}}
(o/'QA.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
for mode,x in metrics.items():
 r=x['regions']['target foreground']
 print(mode,'gates',x['visual_numeric_gates'],'correlation old/new',r['before']['x_residual_autocorrelation'],r['after']['x_residual_autocorrelation'],'lowcontrast ratio',r['lowpass_luma_contrast_ratio'],'meanRGBDelta',r['mean_RGB_delta'],'dark long shapes area',r['before']['elongated_dark_residual_area_pixels'],r['after']['elongated_dark_residual_area_pixels'],'gradient ratio',r['before']['lowpass_gradient_x_over_y'],r['after']['lowpass_gradient_x_over_y'])
 print('far',x['regions']['unchanged distant island and lower sky']['rgb_change_mae'],x['regions']['unchanged upper sky']['rgb_change_mae'])
