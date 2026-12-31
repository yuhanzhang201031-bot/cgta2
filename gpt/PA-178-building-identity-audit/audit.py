"""Read-only 214-archive civilian art identity index; writes only this report directory."""
from pathlib import Path
from collections import Counter,defaultdict
from io import BytesIO
import csv,json,hashlib,struct,zipfile,re,sys
from PIL import Image
from identity_config import BUILDS
OUT=Path(__file__).resolve().parent
ROOT=OUT.parent
MAN=Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'PA-0101-0012-214份备份清单.json'
if not MAN.is_absolute():MAN=(ROOT/MAN).resolve()
def sha(b):return hashlib.sha256(b).hexdigest()
def file_sha(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def json_out(n,r):(OUT/n).write_text(json.dumps(r,indent=2,ensure_ascii=False)+'\n')
raw=json.loads(MAN.read_text())
assert raw['count']==len(raw['archives'])==214
# Explicitly strip every private field. No input private library record ID is ever written.
arcs={}
for i,a in enumerate(raw['archives'],1):
 p=Path(a['path']);p=p if p.is_absolute() else ROOT/p;p=p.resolve()
 rel=p.relative_to(ROOT)
 assert not str(rel).startswith('..')
 arcs[i]={'n':i,'path':rel.as_posix(),'name':rel.name,'bytes':a['size_bytes'],'sha256':a['sha256'],'members':a['members']}
del raw
# Every archive file and member listing checked. SHA/CRC fully re-check all selected originals, supplement & review image sources.
selected={b['original_archive_number'] for b in BUILDS}
selected|={i for b in BUILDS for i,m,r in b['images']+b['tiers']}
selected.update([13,64,68,73,74,79,81,130,168,183,208])
allmembers={}
for i,a in arcs.items():
 p=ROOT/a['path']
 assert p.is_file() and p.stat().st_size==a['bytes'],a['path']
 with zipfile.ZipFile(p) as z:
  names=z.namelist();assert len(names)==a['members'],a['path']
  allmembers[i]=names
  a['visibleSizeAndMemberCount']='pass'
  if i in selected:
   assert file_sha(p)==a['sha256'],a['path']
   assert z.testzip() is None,a['path']
   a['archiveCheck']='actual SHA256 + full CRC pass'
  else:
   a['archiveCheck']='path, byte size, central directory member count only; historic archive SHA from manifest not rehashed'
 a['glbMemberCount']=sum(n.lower().endswith('.glb') for n in names)
cache={}
def member(i,n):
 k=(i,n)
 if k not in cache:
  with zipfile.ZipFile(ROOT/arcs[i]['path']) as z:
   assert n in z.namelist(),(i,n)
   data=z.read(n); info=z.getinfo(n)
  cache[k]={'archive_number':i,'archive':arcs[i]['path'],'member':n,'bytes':len(data),'sha256':sha(data),'zipMemberCRC32':f'{info.CRC:08x}'}
 return dict(cache[k])
def read(i,n):
 with zipfile.ZipFile(ROOT/arcs[i]['path']) as z:return z.read(n)
glb_cache={}
def glb(i,n):
 m=member(i,n);k=m['sha256']
 if k not in glb_cache:
  b=read(i,n);magic,v,total=struct.unpack_from('<4sII',b)
  assert magic==b'glTF' and v==2 and total==len(b),(i,n)
  l,t=struct.unpack_from('<I4s',b,12);assert t==b'JSON'
  j=json.loads(b[20:20+l])
  ex=[x.get('uri') for k1 in ['buffers','images'] for x in j.get(k1,[]) if x.get('uri') and not x['uri'].startswith('data:')]
  assert not ex,(i,n,ex)
  allnodes=j.get('nodes',[]);meshes=j.get('meshes',[]);accessors=j.get('accessors',[])
  counts=Counter();nontriangle=[]
  def walk(idx,chain):
   assert idx not in chain, 'cyclic node'
   node=allnodes[idx];cnt=1
   if 'EXT_mesh_gpu_instancing' in node.get('extensions',{}):
    attr=node['extensions']['EXT_mesh_gpu_instancing']['attributes'];cnt=accessors[next(iter(attr.values()))]['count']
   if 'mesh' in node:
    counts['meshNodes']+=cnt
    for p in meshes[node['mesh']]['primitives']:
     if p.get('mode',4)!=4:nontriangle.append(p.get('mode'));continue
     accessor=accessors[p['indices'] if 'indices'in p else p['attributes']['POSITION']]
     assert accessor['count']%3==0
     counts['triangles']+=cnt*(accessor['count']//3)
   for child in node.get('children',[]):walk(child,chain+(idx,))
  scene=j.get('scenes',[{}])[j.get('scene',0)]
  for n0 in scene.get('nodes',[]):walk(n0,())
  glb_cache[k]={'format':'GLB 2.0','staticSceneTriangleCount':counts['triangles'],'sceneMeshInstances':counts['meshNodes'],'imageCount':len(j.get('images',[])),'materialDefinitions':len(j.get('materials',[])),'externalURIcount':len(ex),'nonTriangleModes':nontriangle,'note':'Read GLB JSON and scene references, not a fresh Blender import or runtime check.'}
 return {**m,**glb_cache[k]}
image_cache={}
def art(i,n,role):
 m=member(i,n);k=m['sha256']
 if k not in image_cache:
  b=read(i,n)
  with Image.open(BytesIO(b)) as im:
   size=list(im.size);fmt=im.format;im.verify()
  image_cache[k]={'pixels':size,'format':fmt}
 return {**m,**image_cache[k],'role':role,'status':'Historic software-rendered evidence per original source/QA; exact archived bytes and image decode verified, not newly rendered'}
# Only roles assigned from archive evidence; names alone do not count as new buildings.
records=[]
for b in BUILDS:
 i=b['original_archive_number']; g=glb(i,b['original_glb'])
 rights=[member(i,n) for n in b['rights_docs']]
 # A strict matter of what the delivered documents explicitly say; never infer whole architectural CC0 from one small source piece.
 if b['explicit_original_commercial_grant']:
  txt=read(i,'LICENSE.txt').decode(errors='replace')
  assert re.search(r'commercial',txt,re.I),b['id']
  assert re.search(r'used|use|reuse|edit|modified|changed',txt,re.I),b['id']
  status='explicit original-art commercial reuse/modification language + source component permissions; scope limited to rights existing'
 else:
  status='original contribution described + individually licensed upstream component(s); no express whole-building commercial grant found in original package; do not label entire model CC0'
 if b['classification']=='ancillary':status+='; ancillary not counted as building'
 obj={k:v for k,v in b.items() if k not in ('images','tiers','rights_docs','prior_QA','identity_doc','original_glb')}
 obj['original']=g; obj['identity_evidence']=member(i,b['identity_doc']);obj['rights']=rights;obj['rights_status']=status
 obj['historical_QA']=[member(i,n) for n in b['prior_QA']]
 obj['renders']=[art(n,f,r) for n,f,r in b['images']]
 obj['tiers']=[]
 for n,f,r in b['tiers']:
  mm=glb(n,f);obj['tiers'].append({**mm,'role':r,'same_as_original_bytes':mm['sha256']==g['sha256']})
 if b['group']=='alpine-lane':
  qa=json.loads(read(i,'verification.json'))
  k={'silverpine':'A ·','chestnut':'B ·','brookstone':'C ·'}[b['id']]
  obj['prior_subgroup_evidence']={'group_name':k,'near_triangles_from_historic_qa':qa['near']['groups'][k]['triangles'],'near_objects_from_historic_qa':qa['near']['groups'][k]['objects'],'whole_GLBSHA_shared':g['sha256'],'note':'Separate identity named and previously measured inside one combined asset; no per-house file.'}
 records.append(obj)
# Link independent historical static audit rows to exact GLB content. Distinguish historical pass from present raw parser.
prior_by_hash=defaultdict(list)
for entry in csv.DictReader(read(79,'results/glb-results.csv').decode('utf-8-sig').splitlines()):
 prior_by_hash[entry['sha256']].append({'report_archive':arcs[79]['path'],'report_member':'results/glb-results.csv','archive_name':entry['archive'],'model_member':entry['member'],'reported_triangles':int(entry['triangles']),'historic_status':entry['status'],'scope':'historic PA52 read-only static format check'})
for entry in json.loads(read(183,'selection.json'))['models']:
 prior_by_hash[entry['sha256']].append({'report_archive':arcs[183]['path'],'report_member':'selection.json','archive_name':entry['archive'],'model_member':entry['member'],'reported_triangles':entry['triangles'],'historic_status':entry['staticStatus'],'scope':'historic PA148 selection and static format check; state '+entry['state']})
for r in records:
 for x in [r['original']]+r['tiers']:
  x['historic_exact_digest_static_rows']=[{**v,'triangle_count_matches_current_GLTF':v['reported_triangles']==x['staticSceneTriangleCount']} for v in prior_by_hash.get(x['sha256'],[])]
print('primary records',len(records),'distinct near SHA',len(set(r['original']['sha256'] for r in records)))
# Explicit aliases/groups: original near byte identity includes direct same-name versions, combined group content and licensed materials.
sha_to_identity=defaultdict(set)
roles=defaultdict(list)
for r in records:
 kind=r['classification']
 for x in [r['original']]+r['tiers']:
  # The identity mapping carries role (including rejected, partial) but never counts it as new.
  sha_to_identity[x['sha256']].add(r['id'])
  roles[x['archive_number']].append((r['id'],x.get('role','primary original exterior')))
# Inspect GLB contents of all archives by a conservative basename allowlist. The explicit source files already audited; identify exact copied building meshes when present.
# Generic LOD0/1/2 names checked only in declared primary archives, because unknown blobs are not elevated to building identities.
name_set=set()
for r in records:
 for x in [r['original']]+r['tiers']:name_set.add(Path(x['member']).name.lower())
name_set|={'tidemark-library-lod1.glb','cascade-v2-lod1.glb'} # two known aliases from scene reuse, exact SHA required
generic={'lod0.glb','lod1.glb','lod2.glb'}
reuse=[]
for n,names in allmembers.items():
 for m in names:
  if not m.lower().endswith('.glb'):continue
  name=Path(m).name.lower()
  if name not in name_set or (name in generic and n not in selected):continue
  x=member(n,m)
  ids=sha_to_identity.get(x['sha256'],set())
  # Only known exact content. A filename copy itself is not sufficient provenance.
  if ids:
   reuse.append({**x,'identity_ids':sorted(ids)})
  elif name not in generic:
   # An unrecognized variant cannot silently increase identity count.
   reuse.append({**x,'identity_ids':[],'note':'same/similar member basename but digest not a known primary/tier; no new identity assigned'})
# Archive-level category table—all 214, no silent omission. Extra identified scenes with embedded assets named by prior docs.
sources_primary={b['original_archive_number'] for b in BUILDS if b['classification'] in ('high','mid','low-or-nonhigh')}
sources_group={b['original_archive_number'] for b in BUILDS if b['classification']=='combined-low'}
ancillary={b['original_archive_number'] for b in BUILDS if b['classification']=='ancillary'}
revisions={1,4,14,17,34,86,135,145,148,151,163,177,180,214}
qa={13,64,68,73,74,79,81,93,106,122,130,146,168,181,183,185,187,189,198,201,208}
scenes={8,9,10,23,24,36,37,39,40,60,61,85,101,114,119,121,124,129,134,138,140,149,157,165,175,188,190,193,195,196,200,202,204,207,209,211}
# Readable, known scene dependencies from the actual existing scene descriptions/prior linked asset lists. Only exact reuse below is a verified GLB byte match.
scene_text_refs={
 8:['folio','kiln','arcstep'],9:['folio','kiln','arcstep','foldlight','vesper'],10:['folio','kiln','arcstep','foldlight','vesper'],
 23:['arcstep'],24:['arcstep'],36:['cascade','meridian','quay'],37:['cascade','meridian','quay'],
 39:['loom','northfold','rill','rivet','tideline'],40:['loom','northfold','rill','rivet','tideline'],85:['loom','northfold','rill','rivet','tideline'],
 60:['aster','harbor','loom','prism','rill'],61:['arcstep','foldlight','library','vesper'],
 101:['silverpine','chestnut','brookstone'],114:['arcstep'],129:['tideline','northfold','rivet'],
 138:['auburn','helioarc','juniper','meridian','northfold','harbor','rill'],140:['arcstep','foldlight','library','prism'],
 145:['rill'],157:['tideline'],163:['tideline'],165:['tideline'],175:['rill'],
 188:['aster','harbor','loom','rill'],190:['arcstep','foldlight','prism','quay','sable'],195:['folio','kiln','arcstep','foldlight','vesper'],
 196:['library','meridian','oriel'],200:['library','meridian'],202:['folio','kiln','arcstep','foldlight','vesper'],
 204:['arcstep','foldlight','prism','quay','sable'],207:['northfold','rivet'],209:['arcstep','foldlight','prism','quay','sable'],211:['arcstep','foldlight','prism','quay','sable']
}
identitieset={r['id'] for r in records}
arc_rows=[]
for i,a in arcs.items():
 exact_ids={b for x in reuse if x['archive_number']==i for b in x['identity_ids']}
 tied=set(x[0] for x in roles[i])
 orig_here=[r for r in records if r['original_archive_number']==i]
 strict=[r for r in orig_here if r['classification'] in ('high','mid','low-or-nonhigh')]
 high=[r for r in strict if r['classification']=='high']
 combined=[r for r in orig_here if r['classification']=='combined-low']
 aux=[r for r in orig_here if r['classification']=='ancillary']
 if i in sources_primary:
  typ='原独立完整外观';why='此前单栋/单模块明确原设计；只每独立身份一次'
 elif i in sources_group:
  typ='原组合楼型（非单GLB）';why='原文多种外观；共用整个GLB，不作独立文件计数'
 elif i in ancillary:
  typ='辅助小建筑/亭';why='并非完整楼房；不进入楼型总数'
 elif i in revisions:
  typ='同源LOD/视觉补件';why='同身份修改、原件复制或局部补件，不新增楼'
 elif i in qa:
  typ='索引/复核/证据';why='只作已有原件证据；不新增楼'
 elif i in scenes:
  typ='场景/景观/界面背景复用';why='组合或引用既有楼；不能按场景实例计新设计'
 else:
  typ='非楼原件/其他';why='自然地景、植被、道路、车辆、道具、素材、界面或其检查，无新的可证楼原件'
 # Names not proven by raw SHA are labeled as prior document links only; never carry count.
 # Verify named prior-document links rather than treat our table as proof of actual scene placement.
 doc_refs=[]
 al={'foldlight':['Foldlight','折光里'],'vesper':['Vesper','暮星'],'arcstep':['Arcstep','弧汀'],'prism':['Prism','棱镜塔'],'library':['Tidemark','潮汐图书馆','Library'],'meridian':['Meridian','子午百货'],'oriel':['Oriel','锌窗庭'],
     'quay':['Quay Gardens','QuayGardens','港湾花庭','潮台花园'],'sable':['Sable Switch','SableSwitch','铜砂里'],'cascade':['Cascade','级翠庭'],'helioarc':['Helio Arc','HelioArc','日弧'],'auburn':['Auburn','赤褐屋'],
     'juniper':['Juniper Mews','JuniperMews'],'northfold':['NorthFold','北折仓'],'rivet':['Rivet-Works','Rivet Works','RivetWorks','铆钉工坊'],'tideline':['Tideline','潮线鱼市'],'silverpine':['Silverpine','Alpine-Lane'],'chestnut':['Chestnut','Alpine-Lane'],'brookstone':['Brookstone','Alpine-Lane'],
     'folio':['Folio-Kiln','Folio','书店'],'kiln':['Folio-Kiln','Kiln','陶艺工坊'],'rill':['Rill'],'loom':['Loom'],'aster':['Aster'],'harbor':['Harbor.glb','Harbor-Far','Harbor-Near','Harbor 咖啡']}
 todo=(set(scene_text_refs.get(i,[]))&identitieset)-(exact_ids|tied)
 if todo:
  with zipfile.ZipFile(ROOT/a['path']) as z:
   for inf in z.infolist():
    # Restrict to local short source/provenance/README/dependency descriptions. Do not copy their raw text.
    nm=inf.filename
    if inf.file_size>200000 or not nm.lower().endswith(('.md','.txt','.json','.csv')):continue
    if not re.search(r'readme|来源|说明|依赖|reference|provenance|dependency|source|asset|credit|manifest',nm,re.I):continue
    text=z.read(nm).decode('utf-8',errors='ignore')
    for bi in sorted(todo.copy()):
     match=next((v for v in al.get(bi,[bi]) if re.search(re.escape(v),text,re.I)),None)
     if match is not None:
      doc_refs.append({'identity':bi,'member':nm,'memberSHA256':sha(z.read(nm)),'matched_known_name':match,'scope':'named mention in archived document, not proof of actual instance placement or new model'})
      todo.remove(bi)
    if not todo:break
 doc_ids={r['identity'] for r in doc_refs}
 arc_rows.append({**a,'classification':typ,'strict_new_identites':len(strict),'high_new_identities':len(high),'combined_design_identities':len(combined),'ancillary_identities':len(aux),'original_identity_ids':sorted(r['id'] for r in orig_here),'known_exact_GLBSHA_or_declared_tier_identity_ids':sorted(exact_ids|tied),'scene_doc_links_conditional_scope':sorted(doc_ids),'scene_reference_document_evidence':doc_refs,'reason':why})
# Reports: no raw library IDs/absolute paths/source contents are copied.
summary={
 'scope':'Only currently visible 214 archived independent civilian art candidates and their evidence. Not all older historical game models, not formal map approval, not architectural surveys.',
 'input':{'name':MAN.name,'sha256':file_sha(MAN),'archives':214},
 'archive_entries_visible_path_size_members':len(arc_rows),
 'full_crc_sha_archive_count':sum(a['archiveCheck'].startswith('actual') for a in arc_rows),
 'full_crc_sha_archive_bytes':sum(a['bytes'] for a in arc_rows if a['archiveCheck'].startswith('actual')),
 'strict_building_identities':sum(r['classification'] in ('high','mid','low-or-nonhigh') for r in records),
 'strict_high_10plus':sum(r['classification']=='high' for r in records),
 'strict_mid_6to8':sum(r['classification']=='mid' for r in records),
 'strict_low_or_nonhigh':sum(r['classification']=='low-or-nonhigh' for r in records),
 'strict_original_explicit_commercial_grant':sum(r['classification'] in ('high','mid','low-or-nonhigh') and r['explicit_original_commercial_grant'] for r in records),
 'high_original_explicit_commercial_grant':sum(r['classification']=='high' and r['explicit_original_commercial_grant'] for r in records),
 'combined_distinct_designs_not_standalone':sum(r['classification']=='combined-low' for r in records),
 'combined_shared_primary_GLBSHAs':len({r['original']['sha256'] for r in records if r['classification']=='combined-low'}),
 'ancillary_excluded':sum(r['classification']=='ancillary' for r in records),
 'real_old_render_distinct_content_digests':len(image_cache),
 'original_primary_with_historic_exact_digest_static_report':sum(bool(r['original']['historic_exact_digest_static_rows']) for r in records if r['classification'] in ('high','mid','low-or-nonhigh')),
 'historical_static_triangle_match_failures':sum(not v['triangle_count_matches_current_GLTF'] for r in records for x in [r['original']]+r['tiers'] for v in x['historic_exact_digest_static_rows']),
 'conditional_scene_document_mentions':sum(len(a['scene_reference_document_evidence']) for a in arc_rows),
 'glb_unique_content_inspected':len(glb_cache),
 'glb_refs_examined_including_reuse':len(reuse),
 'unrecognized_same_basename_GLBSHA':sum(not r['identity_ids'] for r in reuse),
 'count_rules':'One original independent building exterior identity. Separate LODs/duplicate GLB digests/partial fixes/scene instances/repeated identical props are not new building. Grouped houses identified by prior docs but one combined GLB left separate. Missing exact explicit whole-art license is conditional, not relabeled from CC0 accessory. No new third-party download, rendering, game/client verification.',
 'known_limits':'The 12 high-rise counts are original source documented visible floors/window levels >=10, not confirmed usable interior or real high-rise code classification. Not all models inspected historically; previous rollback claims are not included. No formal map readiness or device/runtime count.'}
json_out('building-identity-evidence.json',{'summary':summary,'records':records,'archive_classification':arc_rows,'exact_GLBSHA_occurrences':reuse})
json_out('summary.json',summary)
def csvwrite(file,headers,rows):
 with (OUT/file).open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.writer(f);w.writerow(headers);w.writerows(rows)
csvwrite('建筑身份核验.csv',['身份','名称','分类','原文层级','原ZIP相对路径','原主GLB成员','原GLB SHA256','原GLB字节','原GLB场景三角（共享档为整组）','来源层级证据','主体明确商用修改','许可/出处证据','历史真渲证据','已存在档位／补件','计独立楼','计高楼','用途限制'],[
 [r['id'],r['name'],r['classification'],r['levels'],r['original']['archive'],r['original']['member'],r['original']['sha256'],r['original']['bytes'],r['original']['staticSceneTriangleCount'],r['identity_evidence']['member'],str(r['explicit_original_commercial_grant']),'; '.join(x['member'] for x in r['rights']),'; '.join(x['archive']+'::'+x['member'] for x in r['renders']),'; '.join(x['role']+'::'+x['archive']+'::'+x['member'] for x in r['tiers']),int(r['classification'] in ('high','mid','low-or-nonhigh')),int(r['classification']=='high'),(r['note']+' '+r['rights_status']).strip()]
 for r in records])
csvwrite('档位与补件去重.csv',['身份','归档号','档位角色','原ZIP相对路径','成员','SHA256','字节','场景三角（不等于FPS）','原近字节相同','是否新建筑'],[
 [r['id'],x['archive_number'],x.get('role','原完整近档/合景主档'),x['archive'],x['member'],x['sha256'],x['bytes'],x['staticSceneTriangleCount'],str(x['sha256']==r['original']['sha256']),int(x is r['original'] and r['classification'] in ('high','mid','low-or-nonhigh'))] for r in records for x in [r['original']]+r['tiers']])
csvwrite('214卷分类.csv',['编号','相对归档路径','归档字节','清单SHA','成员数','GLB成员数','核查范围','分类','原件独立楼身份新增','其中高层','组合设计（单列）','辅助','原身份','已证SHA或档位关联','场景旧文献关联（非精确SHA）','原因'],[
 [a['n'],a['path'],a['bytes'],a['sha256'],a['members'],a['glbMemberCount'],a['archiveCheck'],a['classification'],a['strict_new_identites'],a['high_new_identities'],a['combined_design_identities'],a['ancillary_identities'],','.join(a['original_identity_ids']),','.join(a['known_exact_GLBSHA_or_declared_tier_identity_ids']),','.join(a['scene_doc_links_conditional_scope']),a['reason']] for a in arc_rows])
assert sum(a['strict_new_identites'] for a in arc_rows)==summary['strict_building_identities']==22
assert sum(a['high_new_identities'] for a in arc_rows)==summary['strict_high_10plus']==12
assert summary['strict_original_explicit_commercial_grant']==9 and summary['high_original_explicit_commercial_grant']==7
print(json.dumps(summary,indent=2,ensure_ascii=False))
