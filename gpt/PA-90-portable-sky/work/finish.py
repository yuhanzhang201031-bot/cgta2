from pathlib import Path
import math,json,hashlib,shutil
from PIL import Image,ImageDraw,ImageFont
from scipy.ndimage import map_coordinates
import numpy as np
w=Path(__file__).resolve().parent;o=w.parent;root=o.parent;base=root/'PA-86-summer-sky'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
proof=json.loads((o/'render-proof.json').read_text());q86=json.loads((base/'QA.json').read_text())
assert sha(base/'Northglass-Cape-summer-sky.blend')==proof['source_PA86_sha256']==q86['candidate_sha256']
assert sha(o/'PA90-Summer-Sky-board.blend')==proof['sky_only_blend_sha']
refp=o/'fixed-sky-reference.png';boardp=o/'fixed-sky-board.png';panop=o/'summer-sky-visual-equirect-2048x1024.png';shutil.copyfile(w/'panorama-actual-test.png',panop)
ref=Image.open(refp).convert('RGB');board=Image.open(boardp).convert('RGB');pano=Image.open(panop).convert('RGB');assert ref.size==(1120,720) and board.size==(2240,1440) and pano.size==(2048,1024)
# Actual top portion of the larger direct render; no invented terrain/sky pixels, useful as upper strip.
strip=board.crop((0,0,2240,550));strip.save(o/'fixed-sky-upper-strip-2240x550.png',compress_level=3)
source=base/'summer-after.jpg';assert sha(source)==q86['real_same_camera_before_after']['after_new_SHA']
src=Image.open(source).convert('RGB');assert src.size==ref.size
shutil.copyfile(source,o/'PA86-actual-scene-reference.jpg')
a=np.asarray(pano,dtype=np.float32);r=np.asarray(ref,dtype=np.float32);sb=np.asarray(src,dtype=np.float32)
down=np.asarray(board.resize(ref.size,Image.Resampling.LANCZOS),dtype=np.float32)
# Pure visual reprojection, with Blender actual camera orientation and full angular extent.
R=np.array(proof['source_camera_matrix'])[:3,:3];P=np.array(proof['pano_camera']['matrix'])[:3,:3]
height,width=r.shape[:2];yy,xx=np.mgrid[:height,:width]
sensor=36.0;cam=np.stack([(xx+.5-width/2)*sensor/proof['fixed_camera_lens']/width,(height/2-yy-.5)*sensor/proof['fixed_camera_lens']/width,-np.ones_like(xx)],axis=-1)
cam=cam@R.T;lv=cam@P;lv/=np.linalg.norm(lv,axis=-1,keepdims=True)
phi=np.arcsin(np.clip(lv[:,:,1],-1,1));theta=np.arctan2(lv[:,:,0],-lv[:,:,2]);H,W=a.shape[:2]
xp=(((theta/(2*np.pi)+.5)*W-.5)%W);yp=np.clip((.5-phi/np.pi)*H-.5,0,H-1)
# Pad x edge explicitly for wrap-safe bilinear sampling.
ap=np.concatenate([a[:,-1:,:],a,a[:,:1,:]],axis=1)
rep=np.stack([map_coordinates(ap[:,:,i],[yp,xp+1],order=1,mode='nearest') for i in range(3)],-1)
repi=Image.fromarray(np.uint8(np.rint(np.clip(rep,0,255))))
repi.save(o/'equirect-reprojected-match-QA.png')
def means(x):return {'mean_RGB':list(map(float,x.mean((0,1)))),'code_min':int(x.min()),'code_max':int(x.max()),'pixels_any_channel_below1_pct':round(float(((x<=1).any(2)).mean()*100),6),'pixels_any_channel_above253_pct':round(float(((x>=254).any(2)).mean()*100),6),'pixels_all_channels_above253_pct':round(float(((x>=254).all(2)).mean()*100),6),'luma_p1_p50_p99':list(map(float,np.quantile(x[:,:,0]*.2126+x[:,:,1]*.7152+x[:,:,2]*.0722,[.01,.5,.99])))}
seams={}
for tag,y0,y1 in [('upper_hemisphere_rows_5_511',5,512),('all_rows',0,1024),('near_horizon_rows_250_619',250,620)]:
 z=a[y0:y1];edge=abs(z[:,0]-z[:,-1]);interior=abs(np.diff(z,axis=1));seams[tag]={'mean_RGB_seam_adjacent_pixel_difference':round(float(edge.mean()),5),'mean_RGB_internal_adjacent_pixel_difference':round(float(interior.mean()),5),'seam_p95':round(float(np.quantile(edge,.95)),5),'internal_p95':round(float(np.quantile(interior,.95)),5)}
# Actual exposure profile in sky-only fixed and visual panorama, not HDR radiance.
metrics={'fixed_upper_sky_reference_vs_actual_PA86_RGB_MAE_0_255':round(float(np.mean(abs(r[:238]-sb[:238]))),6),'fixed_reference_vs_2240_actual_render_downsample_MAE_upper_sky':round(float(np.mean(abs(r[:238]-down[:238]))),6),'equirectangular_reproject_vs_fixed_reference_MAE_upper_sky':round(float(np.mean(abs(rep[:238]-r[:238]))),6),'equirectangular_reproject_vs_fixed_reference_MAE_full_board':round(float(np.mean(abs(rep-r))),6),'equirectangular_reproject_vs_actual_PA86_MAE_upper_sky':round(float(np.mean(abs(rep[:238]-sb[:238]))),6),'equirectangular_reproject_MAE_region':'rows 0:238, entire width, no geology; reprojection is bilinear sampling of actual panorama, not a separate rendered frame','panorama_seam_pixel_checks':seams,'display_exposure':{'reference_whole':means(r),'fixed_board_whole':means(np.asarray(board,dtype=np.float32)),'visual_panorama_whole':means(a),'visual_panorama_upper':means(a[:512]),'source_view_transform':proof['view_transform'],'source_exposure':proof['exposure'],'source_look':proof['look']},'dimensions_png':{'fixed-sky-reference.png':[1120,720],'fixed-sky-board.png':[2240,1440],'fixed-sky-upper-strip-2240x550.png':[2240,550],'summer-sky-visual-equirect-2048x1024.png':[2048,1024]},'PNG_transfer':'8-bit RGB display rendered with AgX, not light/radiance HDR. Fixed board is unique frame and not a seamless texture; equirect panorama wrap checked and approved as a static visual upper sky, lower half is original pure-sky blurred fill, no ground/real geography.'}
# Proof contact sheet: old scene reference remains labelled QA-only, fixed image truly geometry-free.
ft=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',21);sf=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',16)
sheet=Image.new('RGB',(1136,420),(18,22,28));d=ImageDraw.Draw(sheet)
d.text((9,7),'PA90  |  same camera: prior actual art scene vs sky-only board',font=ft,fill=(240,247,251))
for i,(img,label) in enumerate([(src,'PA86 prior real render (QA only)'),(ref,'PA90 actual sky-only render')]):
 x=8+i*564;d.text((x,40),label,font=sf,fill=(215,230,241));sheet.paste(img.resize((552,355)),(x,62))
sheet.save(o/'same-camera-source-compare.jpg',quality=94)
sheet=Image.new('RGB',(1136,234),(18,22,28));d=ImageDraw.Draw(sheet);d.text((9,7),'PA90 actual fixed sky left / visual panorama reprojected right',font=ft,fill=(240,247,251))
for i,im in enumerate([ref,repi]):
 x=8+i*564;sheet.paste(im.crop((0,0,1120,310)).resize((552,153)),(x,51))
sheet.save(o/'fixed-vs-panorama-projection.jpg',quality=94)
# Join exactly the two adjacent panorama wrap edges for visually checking the seam.
p1=pano.crop((1920,0,2048,640));p2=pano.crop((0,0,128,640));join=Image.new('RGB',(256,640));join.paste(p1,(0,0));join.paste(p2,(128,0))
sheet=Image.new('RGB',(550,710),(17,22,27));d=ImageDraw.Draw(sheet);d.text((7,8),'PA90 panorama wrap check (actual image)',font=ft,fill=(236,244,250));d.text((7,35),'Rightmost 128 px + leftmost 128 px, join at center',font=sf,fill=(223,232,241));sheet.paste(join,(145,60))
sheet.save(o/'panorama-seam-check.jpg',quality=95)
# Verify quality: actual wrap boundary no stronger than an ordinary interior adjacent pixel pair.
assert seams['upper_hemisphere_rows_5_511']['mean_RGB_seam_adjacent_pixel_difference']<seams['upper_hemisphere_rows_5_511']['mean_RGB_internal_adjacent_pixel_difference']
assert metrics['equirectangular_reproject_vs_fixed_reference_MAE_upper_sky']<2
files={}
for f in ['fixed-sky-reference.png','fixed-sky-board.png','fixed-sky-upper-strip-2240x550.png','summer-sky-visual-equirect-2048x1024.png','equirect-reprojected-match-QA.png','PA86-actual-scene-reference.jpg','same-camera-source-compare.jpg','fixed-vs-panorama-projection.jpg','panorama-seam-check.jpg']:
 p=o/f;im=Image.open(p);files[f]={'sha256':sha(p),'bytes':p.stat().st_size,'size_px':list(im.size),'mode':im.mode,'role':'actual original or new rendered image' if f in ['fixed-sky-reference.png','fixed-sky-board.png','summer-sky-visual-equirect-2048x1024.png','PA86-actual-scene-reference.jpg'] else 'explicit visual crop/comparison/reprojection'}
q={'source_proof':proof,'actual_image_checks':metrics,'files':files,'acceptance':'Static background use: panorama wrap checked against interior, reprojection of actual equirectangular visual render to original fixed camera matches fixed direct render closely. Fixed view board preferred for that composition, panorama usable for visual upper sky but not HDR/radiance/environment lighting or real-weather data. Source original sky/source materials unchanged.','scope':'independent fictional civilian static visual sky art only; no actual terrain, weather simulation, real-world navigation, military or game logic/deployment'}
(o/'QA.json').write_text(json.dumps(q,indent=2,ensure_ascii=False));print(json.dumps(metrics,indent=2))
