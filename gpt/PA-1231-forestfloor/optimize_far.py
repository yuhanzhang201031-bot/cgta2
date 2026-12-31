from PIL import Image
import pathlib,struct,json,io
p=pathlib.Path(__file__).resolve().parent/'pack/UnderBeech-LOD1.glb'
b=p.read_bytes();jl=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+jl]);buf=b[28+jl:];ids={v['bufferView']:i for i,v in enumerate(j['images'])};out=bytearray()
for i,v in enumerate(j['bufferViews']):
 off=v.get('byteOffset',0);x=buf[off:off+v['byteLength']]
 if i in ids:
  im=Image.open(io.BytesIO(x)).convert('RGB');im.thumbnail((384,384),Image.Resampling.LANCZOS);f=io.BytesIO();im.save(f,format='JPEG',quality=91,subsampling=0);x=f.getvalue();j['images'][ids[i]]['mimeType']='image/jpeg'
 out.extend(b'\0'*((-len(out))%4));v['byteOffset']=len(out);v['byteLength']=len(x);out.extend(x)
j['buffers'][0]['byteLength']=len(out);out.extend(b'\0'*((-len(out))%4));d=json.dumps(j,separators=(',',':')).encode();d+=b' '*((-len(d))%4);p.write_bytes(struct.pack('<4sIIII',b'glTF',2,28+len(d)+len(out),len(d),0x4e4f534a)+d+struct.pack('<II',len(out),0x004E4942)+out)
