from pathlib import Path
import json,hashlib,zipfile
from PIL import Image,ImageDraw,ImageFont
import numpy as np
from scipy.ndimage import gaussian_filter
o=Path(__file__).resolve().parent.parent;root=o.parent;sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
p=json.loads((o/'proof.json').read_text());r=json.loads((o/'reopen.json').read_text());assert r['actual_blender_reopen'] and r['candidate_sha']==p['saved_draft_blend']['sha']
src=root/'PA-79-sea-polish/PA-79-Northglass-Cape-sea-polish.zip'
assert sha(src)=='85bab21a13d11751b8ec39e491df20e234cd15a23445d769adc0815714ac7032'
with zipfile.ZipFile(src) as z:assert z.testzip() is None;members=len(z.infolist())
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',22)
def compare(a,b,title,out,sz=(960,617)):
    qa=Image.new('RGB',(sz[0],2*sz[1]+70),(239,236,229));d=ImageDraw.Draw(qa);d.text((10,7),'BEFORE / '+title+' (actual render)',font=font,fill='#20201e');qa.paste(a.resize(sz,Image.Resampling.LANCZOS),(0,33));d.text((10,sz[1]+40),'AFTER / '+title+' (actual render)',font=font,fill='#20201e');qa.paste(b.resize(sz,Image.Resampling.LANCZOS),(0,sz[1]+70));qa.save(o/out,quality=92)
metrics={}
for v,regions,crop in [('main',{'lower uneven mineral ledge':(344,487,535,524),'lower broad front face':(675,493,890,544),'dry upper face':(681,371,855,440),'unchanged sky':(35,40,1000,230),'open foreground water':(180,624,940,698)},(260,425,970,605)),('detail',{'lower uneven mineral ledge':(420,440,675,492),'eastern lower face':(748,450,1020,529),'dry upper face':(580,185,980,290),'unchanged sky':(20,25,155,135),'open foreground water':(155,601,1065,695)},(240,340,1120,585))]:
    original=o/p['actual']['before'][v]['file'];new=o/p['actual']['after'][v]['file']
    assert sha(original)==p['actual']['before'][v]['sha'] and sha(new)==p['actual']['after'][v]['sha']
    a,b=Image.open(original).convert('RGB'),Image.open(new).convert('RGB');assert a.size==b.size==(1120,720)
    compare(a,b,v,'compare-'+v+'.jpg')
    compare(a.crop(crop),b.crop(crop),v+' matched crop','compare-'+v+'-crop.jpg',(1000,round(1000*(crop[3]-crop[1])/(crop[2]-crop[0]))))
    reg={}
    for name,xy in regions.items():
        A=np.asarray(a.crop(xy),dtype=np.float32);B=np.asarray(b.crop(xy),dtype=np.float32)
        Y=A@np.array([.2126,.7152,.0722],dtype=np.float32);Z=B@np.array([.2126,.7152,.0722],dtype=np.float32)
        slowY=gaussian_filter(Y,3);slowZ=gaussian_filter(Z,3)
        reg[name]={'xyxy':xy,'rgb_mean_before':A.mean(axis=(0,1)).tolist(),'rgb_mean_after':B.mean(axis=(0,1)).tolist(),'rgb_MAE':float(np.mean(np.abs(A-B))),'smooth_luma_diff_std':float(np.std(slowY-slowZ)),'before_luma_std':float(Y.std()),'after_luma_std':float(Z.std()),'before_lowpass_luma':float(slowY.mean()),'after_lowpass_luma':float(slowZ.mean()),'before_smooth_contrast_std':float(slowY.std()),'after_smooth_contrast_std':float(slowZ.std())}
    metrics[v]={'regions':reg,'frame comparison sha':sha(o/('compare-'+v+'.jpg')),'crop comparison sha':sha(o/('compare-'+v+'-crop.jpg'))}
qa={'scope':'Only actual matched-image comparisons, not water physical measurements or real geography. Changes do not prove realism beyond these fixed views.','before_after':metrics,'source_archive':{'sha':sha(src),'bytes':src.stat().st_size,'CRC':True,'member_count':members},'reopened':r,'proof':p}
(o/'QA.json').write_text(json.dumps(qa,indent=2))
print(json.dumps(metrics,indent=2))
