from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np,json,hashlib,zipfile
o=Path(__file__).resolve().parent.parent;root=o.parent;sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
p=json.loads((o/'diagnosis-proof.json').read_text());q=json.loads((o/'after-proof.json').read_text());ds=json.loads((o/'layer-diagnosis.json').read_text());ms=json.loads((o/'mask-proof.json').read_text())
assert sha(o/'before-actual.png')==p['true_before_render_sha'];assert sha(o/'after-actual.png')==q['actual_render_sha'];assert sha(root/'PA-79-sea-polish/Northglass-Cape-sea-polish.blend')==p['source_original_sha']==q['source_sha']
A=np.asarray(Image.open(o/'before-actual.png').convert('RGB'),dtype=np.float32);B=np.asarray(Image.open(o/'after-actual.png').convert('RGB'),dtype=np.float32);assert A.shape==B.shape==(720,1120,3)
h,w=A.shape[:2];Y,X=np.mgrid[:h,:w];l=A@np.array([.2126,.7152,.0722],dtype=np.float32);lb=B@np.array([.2126,.7152,.0722],dtype=np.float32)
def m(n):return np.asarray(Image.open(o/'work'/(n+'-0001.png')).convert('L'),dtype=np.float32)/255.
rock=m('rock-mask');water=m('water-mask');coords=np.asarray(ds['guide_display_xy']);guide=np.interp(np.arange(w),coords[:,0],coords[:,1]);D=Y-guide[None,:];band=(X>=285)&(X<955)&(D>=-8)&(D<=13);dark=band&(l<24)&(rock+water>.5)
am=np.maximum(np.asarray(Image.open(o/'rock-shadow-softening.png')),np.asarray(Image.open(o/'water-shadow-softening.png')))>0
def stat(mask):
 return {'pixels':int(np.sum(mask)),'before_mean_luma':float(l[mask].mean()),'after_mean_luma':float(lb[mask].mean()),'before_std':float(l[mask].std()),'after_std':float(lb[mask].std()),'before_below24':int(np.sum(l[mask]<24)),'after_below24':int(np.sum(lb[mask]<24)),'RGB_MAE':float(np.mean(np.abs(A[mask]-B[mask])))}
diff={'dark_band':stat(dark),'dark_rock':stat(dark&(rock>.8)),'dark_water':stat(dark&(water>.8)),'all_manually_selected_band':stat(band),'outside_art_mask':stat(~am),'outside_mask_exact_rgb_fraction':float(np.all(A[~am]==B[~am],axis=-1).mean()),'sky':stat((Y<220)),'far_upper_rock':stat((X>690)&(X<880)&(Y>=389)&(Y<450)&(rock>.8)),'open_foreground':stat((X>300)&(X<850)&(Y>=606)&(Y<680)&(water>.8))}
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',20)
def pair(img1,img2,name,title,dims):
 w,h=dims;im=Image.new('RGB',(w,2*h+66),(239,237,233));d=ImageDraw.Draw(im);d.text((10,5),'BEFORE / '+title+' — actual render',fill='#222121',font=font);im.paste(img1.resize((w,h),Image.Resampling.LANCZOS),(0,32));d.text((10,h+38),'AFTER / '+title+' — actual art-composited render',fill='#222121',font=font);im.paste(img2.resize((w,h),Image.Resampling.LANCZOS),(0,h+66));im.save(o/name,quality=94)
oa=Image.fromarray(A.astype('uint8'));ob=Image.fromarray(B.astype('uint8'))
pair(oa,ob,'actual-main-compare.jpg','fixed main view',(960,617))
cro=(250,460,1000,615);pair(oa.crop(cro),ob.crop(cro),'actual-contact-crop-compare.jpg','same pixel crop',(1000,207))
src=root/'PA-79-sea-polish/PA-79-Northglass-Cape-sea-polish.zip';assert sha(src)=='85bab21a13d11751b8ec39e491df20e234cd15a23445d769adc0815714ac7032'
with zipfile.ZipFile(src) as z:assert z.testzip() is None;members=len(z.infolist())
q={'scope':'Independent single fixed natural art composition; measures actual image pixels only. Not actual geography, lighting physics or simulation.','original_render':p,'after_render':q,'mask_proof':ms,'diagnosis':ds,'actual_comparison':diff,'source_archive':{'bytes':src.stat().st_size,'sha':sha(src),'members':members,'CRC':True},'comparison_images':{n:sha(o/n) for n in ['actual-main-compare.jpg','actual-contact-crop-compare.jpg','diagnostic-strip.jpg']}}
(o/'QA.json').write_text(json.dumps(q,indent=2));print(json.dumps(diff,indent=2))
