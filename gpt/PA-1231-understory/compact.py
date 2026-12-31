from PIL import Image
import pathlib,io,json,struct,hashlib
P=pathlib.Path(__file__).resolve().parent; records={}
for p in sorted((P/'full-glb').glob('*.glb')):
 b=p.read_bytes();jl=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+jl]);buf=b[28+jl:];ids={v['bufferView']:i for i,v in enumerate(j['images'])};out=bytearray();changes=[];nonimage={}
 for i,v in enumerate(j['bufferViews']):
  off=v.get('byteOffset',0);x=buf[off:off+v['byteLength']]
  if i in ids:
   m=j['images'][ids[i]];n=m.get('name','');im=Image.open(io.BytesIO(x));orig=list(im.size);old=len(x);alpha=('A' in im.getbands() or 'transparency'in im.info)
   if alpha:
    mx=768;im=im.convert('RGBA');im.thumbnail((mx,mx),Image.Resampling.LANCZOS);f=io.BytesIO();im.save(f,format='PNG',optimize=True);y=f.getvalue()
    if len(y)<len(x):x=y
   else:
    mx=1400 if n=='understory-color' else 1000 if n=='understory-normal' else 800 if ('baseColor' in n or 'diff' in n.lower()) else 640 if ('normal' in n.lower() or 'nor_gl' in n.lower()) else 512
    im=im.convert('RGB');im.thumbnail((mx,mx),Image.Resampling.LANCZOS);f=io.BytesIO();im.save(f,format='JPEG',quality=89 if 'normal' not in n.lower() else 88,subsampling=0);y=f.getvalue()
    if len(y)<len(x):x=y;m['mimeType']='image/jpeg'
   changes.append({'name':n,'alpha_preserved':alpha,'original':orig,'compact':list(im.size),'bytes_before':old,'bytes_after':len(x)})
  else:nonimage[str(i)]=hashlib.sha256(x).hexdigest()
  out.extend(b'\0'*((-len(out))%4));v['byteOffset']=len(out);v['byteLength']=len(x);out.extend(x)
 j['buffers'][0]['byteLength']=len(out);out.extend(b'\0'*((-len(out))%4));d=json.dumps(j,separators=(',',':')).encode();d+=b' '*((-len(d))%4);dest=P/'pack'/p.name;dest.write_bytes(struct.pack('<4sIIII',b'glTF',2,28+len(d)+len(out),len(d),0x4e4f534a)+d+struct.pack('<II',len(out),0x004E4942)+out)
 # Direct geometry buffer verification
 c=dest.read_bytes();L=struct.unpack_from('<I',c,12)[0];J=json.loads(c[20:20+L]);z=c[28+L:]
 intact=all(hashlib.sha256(z[J['bufferViews'][int(i)].get('byteOffset',0):J['bufferViews'][int(i)].get('byteOffset',0)+J['bufferViews'][int(i)]['byteLength']]).hexdigest()==h for i,h in nonimage.items())
 assert intact
 records[p.name]={'source_bytes':len(b),'compact_bytes':len(c),'unchanged_geometry_buffers':len(nonimage),'textures':changes}
(P/'pack/glb-compaction.json').write_text(json.dumps(records,indent=2));print([(k,v['source_bytes'],v['compact_bytes']) for k,v in records.items()])
