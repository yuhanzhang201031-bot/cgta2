import pathlib,json,struct
P=pathlib.Path(__file__).resolve().parent/'full-glb';p=P/'Maple-LOD2-v2.glb';b=p.read_bytes();n=struct.unpack_from('<I',b,12)[0];d=json.loads(b[20:20+n]);tail=b[20+n:];q=next(x for x in d['materials'] if 'restrained linear tint' in x['name']);q['pbrMetallicRoughness']['baseColorFactor']=[.84,.85,.80,1.0];a=json.dumps(d,separators=(',',':')).encode();a+=b' '*((-len(a))%4);p.write_bytes(struct.pack('<4sIIII',b'glTF',2,20+len(a)+len(tail),len(a),0x4e4f534a)+a+tail)
print('Maple far baseColorFactor',q['pbrMetallicRoughness']['baseColorFactor'])
