from pathlib import Path
import hashlib,json,struct
import numpy as np
from PIL import Image,ImageDraw
P=Path(__file__).resolve().parent;O=P/'renders';sha=lambda b:hashlib.sha256(b).hexdigest()
v=json.loads((P/'asset-proof.json').read_text());r=json.loads((O/'proof.json').read_text());e=json.loads((P/'editable-reopen.json').read_text())
assert len(r['actualRecords'])==8 and len(r['imports'])==len(e)==2 and v['nearFarSameLayoutAndEmissiveMaterials'] and v['variants'][0]['windowArt']==v['variants'][1]['windowArt']
glbs=[]
for x,imp,ed in zip(v['variants'],r['imports'],e):
 p=P/(x['name']+'.glb');b=p.read_bytes();assert sha(b)==x['sha256'] and b[:4]==b'glTF' and struct.unpack_from('<I',b,8)[0]==len(b)
 leng=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+leng]);assert not any('uri'in q for q in g.get('images',[])+g.get('buffers',[]))
 tri=sum(g['accessors'][p['indices']]['count']//3 for m in g['meshes']for p in m['primitives'])
 assert tri==imp['triangles']==ed['triangles']==x['triangles'] and len(g['nodes'])==imp['meshes']==x['batchedObjects']
 assert all(i['packed']for i in ed['packedImages']+imp['images']) and sha((P/ed['file']).read_bytes())==ed['sha256']
 archtris=sum(g['accessors'][t['indices']]['count']//3 for m in g['meshes']for t in m['primitives'] if g['materials'][t['material']].get('name')=='lobby_glow');glbs.append({'actualArchGlowMaterialTriangles':archtris,'name':p.name,'bytes':len(b),'sha256':sha(b),'triangles':tri,'objects':len(g['nodes']),'embeddedImages':len(g.get('images',[])),'externalUris':False})
assert glbs[0]['actualArchGlowMaterialTriangles']==glbs[1]['actualArchGlowMaterialTriangles'] and glbs[0]['actualArchGlowMaterialTriangles']>0 and v['variants'][0]['archEntryArtCount']==3
assert r['imports'][0]['actualWarmPaneTriangles']==r['imports'][1]['actualWarmPaneTriangles']==2*v['variants'][0]['warmArtPanes']
bd=np.array(r['imports'][0]['bounds'])-np.array(r['imports'][1]['bounds']);bdmax=float(np.abs(bd).max())
for a in r['actualRecords']:assert sha((O/(a['name']+'.png')).read_bytes())==a['sha256']
records={q['name']:q for q in r['actualRecords']};L=lambda a:a.astype(float)@np.array([.2126,.7152,.0722])
read=lambda n:np.asarray(Image.open(O/n).convert('RGB'));mask=lambda n:np.asarray(Image.open(O/n).convert('L'))>127
results=[]
for cam in ['wide','street']:
 for t in ['day','dusk']:
  na='near-'+cam+'-'+t;fa='far-'+cam+'-'+t;x,y=records[na],records[fa]
  assert x['matrix']==y['matrix']and x['resolution']==y['resolution']and x['scale']==y['scale']and x['seed']==y['seed']
  a,b=read(na+'.png'),read(fa+'.png');m,n=mask(na+'-id-0001.png'),mask(fa+'-id-0001.png');both=m&n;union=m|n;lm,ln=L(a),L(b)
  old,new=float(lm[both].mean()),float(ln[both].mean())
  rec={'camera':cam,'time':t,'nearVisibleIDPixels':int(m.sum()),'farVisibleIDPixels':int(n.sum()),'silhouetteIoU':float(both.sum()/union.sum()*100),'nearMeanEncodedLuma':old,'farMeanEncodedLuma':new,'lumaDeltaPercent':float((new/old-1)*100),'meanAbsoluteLumaDifferenceOnCommonPixels':float(np.abs(lm[both]-ln[both]).mean()),'nearAnyChannelGE250Percent':float((a.max(2)>=250).mean()*100),'farAnyChannelGE250Percent':float((b.max(2)>=250).mean()*100),'actualIDMaskSHA':[sha((O/(k+'-id-0001.png')).read_bytes())for k in (na,fa)]}
  if t=='dusk':
   E,F=read(na+'-emit-0001.png'),read(fa+'-emit-0001.png');e1=m&(E.max(2)>32);e2=n&(F.max(2)>32);bo=e1&e2;uo=e1|e2
   rec['actualDirectEmit']={'nearPixelsGT32':int(e1.sum()),'farPixelsGT32':int(e2.sum()),'relativePixelDeltaPercent':float((e2.sum()/max(e1.sum(),1)-1)*100),'positionIoUPercent':float(bo.sum()/max(uo.sum(),1)*100),'actualEmitSHA':[sha((O/(k+'-emit-0001.png')).read_bytes())for k in(na,fa)],'note':'Rendered emitter pixels, not count of rooms or actual detailed window access.'}
  results.append(rec)
  # Actual comparison, no artificial visual enhancement.
  h=max(1,round(650*a.shape[0]/a.shape[1]))+45;im=Image.new('RGB',(1320,h),(25,31,38));d=ImageDraw.Draw(im)
  for j,ar in enumerate([a,b]):
   p=Image.fromarray(ar);p.thumbnail((650,750),Image.Resampling.LANCZOS);x=j*660+5;y=25;im.paste(p,(x+(650-p.width)//2,y));d.text((x,y-18),cam+' '+t+' | '+('NEAR actual reimport'if j==0 else'FAR actual reimport'),fill='white')
  im.save(O/(cam+'-'+t+'-comparison.jpg'),quality=92)
# Verify full tower fits final camera; street composition intentionally cropped close detail.
m=mask('near-wide-day-id-0001.png');ys,xs=np.where(m);padding={'top':int(ys.min()),'bottom':int(m.shape[0]-1-ys.max()),'left':int(xs.min()),'right':int(m.shape[1]-1-xs.max())}
red=(1-glbs[1]['triangles']/glbs[0]['triangles'])*100
gates={'nearFarActualGeometryImportAndEditReopen':True,'identicalOriginalDecorativeCellLayoutAndEmitterMaterals':True,'actualReductionAtLeast35Percent':red>=35,'actualWholeModelInOverviewFraming':min(padding.values())>=8,'actualBoundsDifferenceBelow0_06ArtUnits':bdmax<.06,'silhouetteMasksAtLeast98_7Percent':min(x['silhouetteIoU']for x in results)>=98.7,'sameCameraCommonLumaDeltaUnder5Percent':max(abs(x['lumaDeltaPercent'])for x in results)<=5,'actualNightEmitterAreaDeltaUnder7Percent':max(abs(x['actualDirectEmit']['relativePixelDeltaPercent'])for x in results if 'actualDirectEmit'in x)<=7,'actualNightEmitterPositionIoUAtLeast96Percent':min(x['actualDirectEmit']['positionIoUPercent']for x in results if'actualDirectEmit'in x)>=96,'allImageClippingUnder0_2Percent':max(max(x['nearAnyChannelGE250Percent'],x['farAnyChannelGE250Percent'])for x in results)<.2}
rep={'scope':'One original fictional exterior artwork, no real location/design/engineering, map, actual game or performance certification.','glbData':glbs,'nativeEditableChecks':e,'actualImportedChecks':r['imports'],'sourceGeometryWindowLayoutExact':True,'identicalWarmPaneTriangles':r['imports'][0]['actualWarmPaneTriangles'],'actualReductionPercent':red,'maximumBoundsDeltaArtUnits':bdmax,'actualOverviewIDFramePaddingPixels':padding,'actualMatchedRenderMetrics':results,'gates':gates,'gatesPassed':sum(gates.values()),'allGatesPassed':all(gates.values()),'actualRenders':r['actualRecords'],'initialRejectedPattern':'First test modular warm-pane seed produced visibly repetitive vertical line; rejected, final seeded hash scatters art light panels while keeping exact near/far positions. One real rejected thumbnail retained. Final scene has no actual interior.','framingScope':'Full overview expected in frame; close entrance crop intentional.'}
(O/'verification.json').write_text(json.dumps(rep,ensure_ascii=False,indent=2)+'\n')
print(json.dumps({'gates':gates,'padding':padding,'boundsDelta':bdmax,'results':results,'reduction':red},indent=2))
