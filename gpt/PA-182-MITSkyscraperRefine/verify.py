from pathlib import Path
import hashlib,zipfile,json,struct,io
import numpy as np
from PIL import Image,ImageDraw
P=Path(__file__).resolve().parent;R=P.parent;O=P/'output';sha=lambda b:hashlib.sha256(b).hexdigest()
S=R/'PA-180-office-source-search';src=S/'PA180-私存wsparcie原始Blender单件-MIT.zip'
assert sha(src.read_bytes())=='9c395a062ea201bc1629dd1cd4afd29477e1532bcc9a061162bf5e76285b50a6'
with zipfile.ZipFile(src)as z:
 assert z.testzip()is None
 source=z.read('procedural_buildings.blend');assert sha(source)=='f1065b76b6bfa97a6d958e2fd8e67368765ee0bb0d74d7964b595fcb3a902acc' and source==(S/'private-source/procedural_buildings.blend').read_bytes()
 refs=[]
 for n in ['LICENSE','README.md','source-checksum.json','SHA256SUMS.json']:
  b=z.read(n);dest=P/'rights'/('upstream-'+n);dest.parent.mkdir(exist_ok=True);dest.write_bytes(b);refs.append({'member':n,'path':str(dest.relative_to(P)),'bytes':len(b),'sha256':sha(b)})
v=json.loads((O/'geometry-and-render-proof.json').read_text());q=json.loads((O/'format-proof.json').read_text());assert v['originalFileUnchanged'] and v['sourceUVVertexFaceIndicesUnchanged'] and v['originalAssignedMaterialsPreserved'] and v['reversibleSwitchVerified'] and q['worldCoordinateAndMaterialTriangleKeyPercent']==100
assert v['sourceMissingFacesRepaired']==368 and v['sourceMissingTrianglesRepaired']==736 and v['detailTriangles']==14176 and v['actualFacadeDecorativeArtBays']==440
r=v['renderRecords']
for i in range(0,4,2):
 assert r[i]['cameraMatrix']==r[i+1]['cameraMatrix'] and r[i]['orthoscale']==r[i+1]['orthoscale'] and r[i]['resolution']==r[i+1]['resolution']
for x in r:assert sha((O/x['name']).read_bytes())==x['sha256']
b=(P/'MITSkyscraper-Podium-Candidate.glb').read_bytes();assert b[:4]==b'glTF' and struct.unpack_from('<I',b,8)[0]==len(b)
n=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+n]);assert not any('uri'in x for x in g.get('buffers',[])+g.get('images',[]))
tri=sum(g['accessors'][p['indices']]['count']//3 for m in g['meshes']for p in m['primitives']);assert tri==69616 and len(g['images'])==1 and 'bufferView'in g['images'][0]
luma=lambda a:a.astype(float)@np.array([.2126,.7152,.0722])
def load(n):return np.asarray(Image.open(O/n).convert('RGB'))
records=[]
for name,roi,control in [('far',(430,587,558,771),(320,220,408,485)),('near',(633,201,1069,752),(223,96,520,687))]:
 a,c=load(name+'-original.png'),load(name+'-candidate.png');la,lc=luma(a),luma(c)
 def reg(box):
  x,y,x2,y2=box;pa=la[y:y2,x:x2];pc=lc[y:y2,x:x2];return {'box':box,'originalMeanLuma':float(pa.mean()),'candidateMeanLuma':float(pc.mean()),'meanAbsoluteDelta':float(np.abs(pa-pc).mean())}
 records.append({'camera':name,'lowerWingVisualRegion':reg(roi),'untargetedMainTowerControl':reg(control),'wholeAnyChannelGE250OriginalPercent':float((a.max(2)>=250).mean()*100),'wholeAnyChannelGE250CandidatePercent':float((c.max(2)>=250).mean()*100)})
 # Actual comparison images without retouching: same camera, direct crop.
 im=Image.new('RGB',(1440,860),(27,33,39));d=ImageDraw.Draw(im)
 for i,z in enumerate([a,c]):
  p=Image.fromarray(z);p.thumbnail((700,820),Image.Resampling.LANCZOS);x=10+i*720;y=28;im.paste(p,(x+(700-p.width)//2,y));d.text((x,y-19),name.upper()+' | '+('wsparcie original default'if i==0 else 'PA182 optional relief and missing material fix'),fill='white')
 im.save(O/(name+'-actual-comparison.jpg'),quality=94)
report={'originalArchive':{'path':str(src.relative_to(R)),'bytes':src.stat().st_size,'sha256':sha(src.read_bytes()),'sourceMember':'procedural_buildings.blend','sourceMemberSHA':sha(source)},'exactOriginalRightsAndManifestCopies':refs,'geometryAndRenderProof':v,'formatProof':q,'glb':{'bytes':len(b),'sha256':sha(b),'triangles':tri,'objects':len(g['nodes']),'embeddedImages':len(g['images']),'externalURI':False},'actualImageRegionMeasurements':records,'newTriangleOverheadPercent':v['detailTriangles']/v['originalTriangles']*100,'scope':'Single prior MIT fictional building artistic candidate; original art geometry preserved and material/relief changes only. No map, real engineering, room layout, game or deployment.'}
(O/'verification.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');print(json.dumps({'glb':report['glb'],'measurements':records,'overhead':report['newTriangleOverheadPercent']},indent=2))
