from pathlib import Path
import hashlib,json,zipfile,itertools
import numpy as np
from PIL import Image,ImageDraw
P=Path(__file__).resolve().parent;R=P.parent;O=P/'output'
SHA=lambda b:hashlib.sha256(b).hexdigest()
deps=json.loads((P/'dependencies.json').read_text());geom=json.loads((O/'geometry-proof.json').read_text())
checks=[]
for d in deps:
 p=R/d['archive_path'];b=p.read_bytes();assert len(b)==d['archive_bytes'] and SHA(b)==d['archive_sha256']
 with zipfile.ZipFile(p) as z:
  assert z.testzip() is None;asset=z.read(d['member']);assert len(asset)==d['glb_bytes'] and SHA(asset)==d['glb_sha256']
  assert SHA((P/'work'/(d['key']+'.glb')).read_bytes())==d['glb_sha256']
  for q in d['rights']:
   b=z.read(q['member']);assert SHA(b)==q['sha256'] and (P/q['file']).read_bytes()==b
 checks.append({'key':d['key'],'archive':d['archive_path'],'archiveSHA256':d['archive_sha256'],'glbSHA256':d['glb_sha256'],'rightsOriginalExact':len(d['rights']),'crc':'PASS'})
assert len({d['glb_sha256']for d in deps[:-1]})==7
def sep(a,b):
 return max(a[0][0]-b[1][0],b[0][0]-a[1][0]),max(a[0][1]-b[1][1],b[0][1]-a[1][1])
for x in geom['buildings']:
 assert x['sourceTriangles']==x['placedTriangles']
 assert x['localMeshAndUVFingerprintBefore']==x['localMeshAndUVFingerprintAfter']
 assert x['rigidMatrixResidual']<.00005
 assert abs(x['placedApronTop'])<1e-6 and x['placedBounds'][0][2]<x['foregroundPavingZ']
for t,b in itertools.product(geom['trees'],geom['buildings']):
 dx,dy=sep(t['bounds'],b['placedBounds']);assert max(dx,dy)>=-.03
for a,b in itertools.combinations(geom['buildings'],2):
 assert max(sep(a['placedBounds'],b['placedBounds']))>=-1e-4
names=['01-skyline-day','02-skyline-dusk','03-street-day','04-street-dusk'];vis={};masks={};records=[]
for name in names:
 im=Image.open(O/(name+'.png')).convert('RGB');a=np.asarray(im);h,w=a.shape[:2];rgb=a.astype(float);v=rgb@np.array([.2126,.7152,.0722]);r=[]
 emit=None
 if 'dusk' in name:
  emit=np.asarray(Image.open(O/(name+'-emit-0001.png')).convert('RGB'))
 for row in geom['buildings']:
  k=row['key'];p=O/(name+'-id-'+k+'-0001.png');m=np.asarray(Image.open(p).convert('L'))>127;masks[(name,k)]=m;n=int(m.sum());yy,xx=np.where(m)
  report={'key':k,'visiblePixels':n,'imageFractionPercent':n/(w*h)*100,'bboxPixelXYXY':[int(xx.min()),int(yy.min()),int(xx.max())+1,int(yy.max())+1] if n else None,'meanVisibleEncodedLuma':float(v[m].mean())if n else None,'maskSHA256':SHA(p.read_bytes())}
  if emit is not None:
   # Direct Cycles Emit pass from this particular render, not a guessed physically calibrated quantity.
   ex=emit.max(axis=2);report['directEmissionPixels_aboveEncoded32']=int(((ex>32)&m).sum());report['meanVisibleDirectEmissionEncodedMax']=float(ex[m].mean()) if n else None
  r.append(report)
 vis[name]=r
 records.append({'render':name+'.png','size':[w,h],'sha256':SHA((O/(name+'.png')).read_bytes()),'bytes':(O/(name+'.png')).stat().st_size,'buildingVisibleCount':sum(v['visiblePixels']>100 for v in r)})
overlap=[]
for pair in [(names[0],names[1]),(names[2],names[3])]:
 for k in (x['key']for x in geom['buildings']):
  a,b=[masks[(n,k)]for n in pair];u=(a|b).sum();overlap.append({'camera':pair[0].split('-')[1],'key':k,'dayDuskIDMaskIoUPercent':float((a&b).sum()/u*100) if u else None})
# Visibility evidence: all seven designs must read in skyline; street can legitimately occlude rear ones.
assert records[0]['buildingVisibleCount']==7 and records[1]['buildingVisibleCount']==7
assert records[2]['buildingVisibleCount']>=4 and records[3]['buildingVisibleCount']>=4
report={'scope':'Static isolated civilian exterior art assembly; no game,map or FPS testing. Ground intentionally covers buried apron sides, visible original apron top aligned to 0.','archiveChecks':checks,'uniqueBuildingSourceSHA':7,'buildingTriangles':sum(x['sourceTriangles']for x in geom['buildings']),'buildingMeshObjects':sum(x['meshObjects']for x in geom['buildings']),'treeOriginalTriangles':geom['treeSourceTriangles'],'treeInstances':len(geom['trees']),'treeExpandedTriangles':geom['treeSourceTriangles']*len(geom['trees']),'buildingLotPairsWithoutOverlap':21,'treeBuildingPairsWithoutAABBOverlap':len(geom['trees'])*7,'gradeResidualMax':max(abs(x['placedApronTop'])for x in geom['buildings']),'rigidMatrixResidualMax':max(x['rigidMatrixResidual']for x in geom['buildings']),'treeGradeResidualMax':max(x['bottomResidual']for x in geom['trees']),'records':records,'visibleBuildingMasks':vis,'dayDuskIDMaskComparison':overlap}
(O/'verification.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
# Actual rendered contact proof: small 2x2 downscaled JPEG, not a separately generated scene.
canvas=Image.new('RGB',(1200,870),(29,35,40));dr=ImageDraw.Draw(canvas)
for i,name in enumerate(names):
 im=Image.open(O/(name+'.png')).convert('RGB');im.thumbnail((580,386),Image.Resampling.LANCZOS);x,y=(i%2)*600+10,(i//2)*435+30;canvas.paste(im,(x+(580-im.width)//2,y));dr.text((x+4,y-20),name.replace('-',' '),fill=(230,230,230))
canvas.save(O/'00-real-render-contact.jpg',quality=92)
print(json.dumps({k:report[k]for k in ('uniqueBuildingSourceSHA','buildingTriangles','buildingMeshObjects','treeOriginalTriangles','treeInstances','treeExpandedTriangles','buildingLotPairsWithoutOverlap','treeBuildingPairsWithoutAABBOverlap','gradeResidualMax','rigidMatrixResidualMax','treeGradeResidualMax','records')},indent=2))
