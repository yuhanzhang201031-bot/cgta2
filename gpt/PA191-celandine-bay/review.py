import json,hashlib
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
from scipy.ndimage import distance_transform_edt,binary_erosion
R=Path.cwd();P=R/'PA191-celandine-bay/pack';W=R/'PA191-celandine-bay/work'
sha=lambda f:hashlib.sha256(Path(f).read_bytes()).hexdigest()
frames=json.loads((P/'actual-render-frames.json').read_text());assert len(frames)==7
assert all(sha(P/x['file'])==x['sha256']for x in frames)
j=json.load(open(P/'GLB-audit.json'));Ns=json.load(open(W/'import-Near.json'));Fs=json.load(open(W/'import-Far.json'));assert j['near']['triangles']==Ns['actual_triangles'] and j['far']['triangles']==Fs['actual_triangles']
assert Ns['world_bounds']==Fs['world_bounds'];assert all(v>0 for v in Ns['window_layers_z_bottom']) and Ns['window_layers_z_bottom']==Fs['window_layers_z_bottom']
assert sorted(v['sha']for v in Ns['packed_images'].values())==sorted(v['sha']for v in Fs['packed_images'].values())==sorted(sha(f)for f in (W/'images').iterdir()if f.is_file())
a=Image.open(P/'near-actual-coverage.png').convert('RGBA');b=Image.open(P/'far-actual-coverage.png').convert('RGBA');A=np.asarray(a)[:,:,3]>127;B=np.asarray(b)[:,:,3]>127
iou=(A&B).sum()/(A|B).sum();diff=(A^B).sum()/max((A|B).sum(),1)
ea=A^binary_erosion(A);eb=B^binary_erosion(B);d=np.concatenate([distance_transform_edt(~ea)[eb],distance_transform_edt(~eb)[ea]])
metric={'near_far_real_silhouette_mask_IoU':float(iou),'union_different_area_fraction':float(diff),'silhouette_boundary_distances_px_p95_max':[float(np.percentile(d,95)),float(d.max())], 'coverage_masks':{'near_sha':sha(P/'near-actual-coverage.png'),'far_sha':sha(P/'far-actual-coverage.png'),'size':list(a.size)},'same_world_bounds':Ns['world_bounds'],'matched_views':[], 'scope':'True rendered static art comparison; mask and RGB statistics not FPS, simulated physics or engineering quality.'}
for tag in ('day','dusk'):
 n=next(x for x in frames if x['file']==f'near-{tag}-full.jpg');f=next(x for x in frames if x['file']==f'far-{tag}-full.jpg');assert all(n[k]==f[k]for k in ('pos','rot','projection','ortho_scale','focal_length','samples','size'))
 ni=Image.open(P/n['file']).convert('RGB');fi=Image.open(P/f['file']).convert('RGB')
 N=np.asarray(ni,dtype=np.float32)/255;F=np.asarray(fi,dtype=np.float32)/255;ma=np.asarray(Image.fromarray(((A&B)*255).astype('uint8')).resize(ni.size,Image.Resampling.NEAREST))>127
 er=binary_erosion(ma,iterations=2)
 metric['matched_views'].append({'daylight':tag,'same_camera':True,'source_near_sha':n['sha256'],'source_far_sha':f['sha256'],'intersection_pixels':int(er.sum()),'RGB_mean_abs_normalized_inside_eroded_mask':float(np.abs(N[er]-F[er]).mean()),'mean_luminance_near':float((N[er]*np.array([.2126,.7152,.0722])).sum(-1).mean()),'mean_luminance_far':float((F[er]*np.array([.2126,.7152,.0722])).sum(-1).mean())})
 # actual render contact sheet, no invented imagery
 w,h=ni.size;ni.thumbnail((w//2,h//2));fi.thumbnail((w//2,h//2));can=Image.new('RGB',(ni.width+fi.width+12,max(ni.height,fi.height)+28),(24,28,30));d0=ImageDraw.Draw(can);d0.text((6,6),'Near — actual',fill='white');d0.text((ni.width+12,6),'Far — actual',fill='white');can.paste(ni,(0,22));can.paste(fi,(ni.width+12,22));can.save(P/f'matched-{tag}-compare.jpg',quality=92)
(P/'visual-verification.json').write_text(json.dumps(metric,ensure_ascii=False,indent=2));print(json.dumps(metric,ensure_ascii=False,indent=2))
