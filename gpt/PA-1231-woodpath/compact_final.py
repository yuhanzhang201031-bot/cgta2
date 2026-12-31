from PIL import Image
import pathlib,struct,json,io
P=pathlib.Path(__file__).resolve().parent
p=P/'final/Woodpath-master.glb';b=p.read_bytes();jl=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+jl]);buf=b[28+jl:];ids={v['bufferView']:i for i,v in enumerate(j['images'])};out=bytearray();changes=[]
for i,v in enumerate(j['bufferViews']):
 off=v.get('byteOffset',0);x=buf[off:off+v['byteLength']]
 if i in ids:
  m=j['images'][ids[i]];name=m.get('name','');im=Image.open(io.BytesIO(x));orig=im.size;old=len(x)
  if name=='walkpath-normal':mx,q=1280,87
  elif name=='walkpath-color':mx,q=1536,89
  elif name=='walkpath-rough':mx,q=640,88
  elif name in ('oak','ash'):mx,q=1024,90
  elif name=='bark':mx,q=768,89
  elif name=='fallenLeaf-v2':mx,q=768,90
  else:mx,q=768,89
  if m['mimeType']=='image/png' and (im.mode in ('RGBA','LA') or 'transparency' in im.info or name in ('oak','ash')) and 'walkpath' not in name:
   if max(im.size)>mx:
    im=im.convert('RGBA');im.thumbnail((mx,mx),Image.Resampling.LANCZOS);f=io.BytesIO();im.save(f,'PNG',optimize=True);x=f.getvalue()
  else:
   im=im.convert('RGB');im.thumbnail((mx,mx),Image.Resampling.LANCZOS);f=io.BytesIO();im.save(f,format='JPEG',quality=q,subsampling=0);new=f.getvalue()
   if len(new)<len(x):x=new;m['mimeType']='image/jpeg'
  changes.append({'name':name,'original_size':orig,'compact_size':im.size,'original_bytes':old,'compact_bytes':len(x)})
 out.extend(b'\0'*((-len(out))%4));v['byteOffset']=len(out);v['byteLength']=len(x);out.extend(x)
j['buffers'][0]['byteLength']=len(out);out.extend(b'\0'*((-len(out))%4));d=json.dumps(j,separators=(',',':')).encode();d+=b' '*((-len(d))%4);(P/'final/Woodpath.glb').write_bytes(struct.pack('<4sIIII',b'glTF',2,28+len(d)+len(out),len(d),0x4e4f534a)+d+struct.pack('<II',len(out),0x004E4942)+out);(P/'final/compact.json').write_text(json.dumps(changes,indent=2));print('compact bytes',len(out))
