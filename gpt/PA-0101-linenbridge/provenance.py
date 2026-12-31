from pathlib import Path
import hashlib,csv,json,zipfile,struct
P=Path(__file__).resolve().parent;Par=P.parent
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
d=json.loads((P/'source-screening-proof.json').read_text())
for a in d['prior_search_evidence']:
 z=next(Par.glob('PA-*source-search/'+a['archive']),None) or next(Par.glob('PA-*license-search/'+a['archive']))
 assert sha(z)==a['archive_sha']
 with zipfile.ZipFile(z)as f:
  assert f.testzip()is None and hashlib.sha256(f.read(a['member'])).hexdigest()==a['member_sha']==sha(P/a['local_copy'])
d['description']='Exact earlier PA179/180 GitHub screening reports only; no claim of additional searches here. Parent authorized new original fallback after their evidence. No third-party model or texture copied into this candidate; PA190 utility pattern only.'
(P/'source-screening-proof.json').write_text(json.dumps(d,indent=2,ensure_ascii=False)+'\n')
prev=json.loads((Par/'PA-0101-mistseam/identity-check.json').read_text());ind=Par/'PA-178-building-identity-audit/建筑身份核验.csv'
assert sha(ind)==prev['PA178_prior_index_sha256']
ids=list(csv.DictReader(ind.open(encoding='utf-8-sig')));dig={a['原GLB SHA256']for a in ids}
plus=prev['prior_additional_model_GLBSHA']|prev['current_GLBSHA']
for k in [Par/'PA-192-CeruleanWave',*sorted(Par.glob('PA-191-*'))]:
 for f in sorted(k.glob('*.glb')):plus[f.name]=sha(f)
dig|=set(plus.values())
new={p.name:sha(p)for p in P.glob('LinenBridge-LOD*.glb')};assert all(v not in dig for v in new.values())
with zipfile.ZipFile(Par/'PA-1231-highrise.zip')as f:image_sha=hashlib.sha256(f.read('renders/01-day.jpg')).hexdigest()
r={'PA178_prior_index_sha256':sha(ind),'prior_additional_model_GLBSHA':plus,'prior_digest_count':len(dig),'current_GLBSHA':new,'no_primary_SHA_repetition':True,'prior_visual_check':{'Foldlight_archive_SHA':sha(Par/'PA-1231-highrise.zip'),'day_render_member':'renders/01-day.jpg','day_render_SHA':image_sha,'observed':'Similar high/low twin arrangement, but old building had terra-cotta narrow ribs, teal grouped balcony projections and a tall central connector. New candidate is non-balcony pale linen brick window masonry, narrow 5-row deeply set link, continuous ground bronze frontage and different roof outlines. Started from empty new geometry, no prior building mesh reused.'},'shape_difference':'One independent twin wing externally joined artwork, no two-model count. New common stone commercial plinth, high/low unequal footprint and rear/front recess relationship, short deep center link, masonry aperture and satin joinery, different roof crest/low casing. Distinguished from curved Helio dual arcs, terracotta PA187 overlapping and high-rise offset forms, PA183/185 stepped/partial recess wings, PA186 copper round profile, PA188 single dark brick facade/large balconies, PA189 stepped historic crown, PA190 sloped grey glass, PA192 wavy broad ceramic curtain. More similar in high/low composition to Foldlight, but not identical as noted. No absolute market uniqueness claim.', 'new_independent_condition_candidate_count':1,'new_explicit_commercial_grant_count':0}
(P/'identity-check.json').write_text(json.dumps(r,indent=2,ensure_ascii=False)+'\n')
def embedded(p):
 a=p.read_bytes();n=struct.unpack_from('<I',a,12)[0];g=json.loads(a[20:20+n]);data=a[20+n+8:];o={}
 for m in g['images']:
  b=g['bufferViews'][m['bufferView']];off=b.get('byteOffset',0);q=data[off:off+b['byteLength']]
  o[m.get('name')]=dict(sha256=hashlib.sha256(q).hexdigest(),bytes=len(q),mime=m.get('mimeType'))
 return o
a=embedded(P/'LinenBridge-LOD0.glb');b=embedded(P/'LinenBridge-LOD1.glb');assert a==b and len(a)==6
(P/'embedded-texture-proof.json').write_text(json.dumps({'near_and_far_embedded_image_sha_maps_equal':True,'count':len(a),'embedded':a,'original_generated_maps':{p.name:dict(sha256=sha(p),bytes=p.stat().st_size)for p in (P/'texture').iterdir()},'roughness_note':'GLB roughness mask packed from original authored grayscale JPEG into embedded channel PNG; both LOD byte-identical.'},indent=2)+'\n')
