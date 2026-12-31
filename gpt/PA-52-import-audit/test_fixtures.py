#!/usr/bin/env python3
"""Synthetic, entirely ordinary geometry/file format regression fixtures only."""
import copy, io, json, pathlib, struct, unittest, tempfile, subprocess, sys, zipfile, hashlib
import numpy as np
from PIL import Image
from audit_glb import Audit, safe_member, paired_models

BASE=struct.pack('<9f3H',-.5,0,-.5,.5,0,-.5,.4,1,.5,0,1,2)
def doc():
    return {'asset':{'version':'2.0'},'buffers':[{'byteLength':len(BASE)}],
      'bufferViews':[{'buffer':0,'byteLength':36},{'buffer':0,'byteOffset':36,'byteLength':6}],
      'accessors':[{'bufferView':0,'componentType':5126,'count':3,'type':'VEC3','min':[-.5,0,-.5],'max':[.5,1,.5]},{'bufferView':1,'componentType':5123,'count':3,'type':'SCALAR'}],
      'materials':[{'pbrMetallicRoughness':{'baseColorFactor':[1,1,1,1],'metallicFactor':.2,'roughnessFactor':.5}}],
      'meshes':[{'primitives':[{'attributes':{'POSITION':0},'indices':1,'material':0}]}],
      'nodes':[{'mesh':0}],'scene':0,'scenes':[{'nodes':[0]}]}
def make(j=None,b=None):
    j=doc() if j is None else j;b=BASE if b is None else b
    txt=json.dumps(j,separators=(',',':')).encode();txt+=b' '*((-len(txt))%4)
    b=b+b'\0'*((-len(b))%4)
    chunks=struct.pack('<I4s',len(txt),b'JSON')+txt
    if b:chunks+=struct.pack('<I4s',len(b),b'BIN\0')+b
    return struct.pack('<4sII',b'glTF',2,12+len(chunks))+chunks
def audit(j=None,b=None):return Audit().report(make(j,b))
def codes(r):return {x['code'] for x in r['errors']+r['reviews']}
def with_image(j,b,payload,mime='image/png',duplicate=False):
    b+=b'\0'*((-len(b))%4)
    start=len(b);b+=payload;j['bufferViews'].append({'buffer':0,'byteOffset':start,'byteLength':len(payload)})
    j['images']=[{'bufferView':2,'mimeType':mime}]
    if duplicate:j['images'].append({'bufferView':2,'mimeType':mime})
    j['textures']=[{'source':0}]
    j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']={'index':0}
    j['buffers'][0]['byteLength']=len(b)
    return j,b
class GLBFixtures(unittest.TestCase):
    def test_valid(self):self.assertEqual(audit()['status'],'通过')
    def test_truncated(self):self.assertEqual(Audit().report(make()[:-1])['status'],'失败')
    def test_magic(self):self.assertEqual(Audit().report(b'nope'+make()[4:])['status'],'失败')
    def test_nonfinite_binary(self):
        b=struct.pack('<f',float('nan'))+BASE[4:]
        self.assertIn('NONFINITE_ACCESSOR',codes(audit(b=b)))
    def test_nonfinite_json(self):
        j=doc();j['nodes'][0]['translation']=[float('inf'),0,0]
        self.assertEqual(audit(j)['status'],'失败')
    def test_bad_reference(self):
        j=doc();j['meshes'][0]['primitives'][0]['material']=999
        self.assertIn('BAD_REFERENCE',codes(audit(j)))
    def test_bad_range(self):
        j=doc();j['bufferViews'][0]['byteLength']=999999
        self.assertIn('BAD_VIEW_RANGE',codes(audit(j)))
    def test_bad_indices(self):
        b=BASE[:-2]+struct.pack('<H',99)
        self.assertIn('INDEX_OUT_OF_RANGE',codes(audit(b=b)))
    def test_bad_material(self):
        j=doc();j['materials'][0]['pbrMetallicRoughness']['roughnessFactor']=2
        self.assertIn('MATERIAL_FACTOR',codes(audit(j)))
    def test_extended_material_allowed(self):
        j=doc();j['materials'][0]['extensions']={'KHR_materials_specular':{'specularColorFactor':[1.3,1.3,1.3]},'KHR_materials_ior':{'ior':0}};j['extensionsUsed']=['KHR_materials_specular','KHR_materials_ior']
        self.assertEqual(audit(j)['status'],'通过')
    def test_bad_ior(self):
        j=doc();j['materials'][0]['extensions']={'KHR_materials_ior':{'ior':.5}};j['extensionsUsed']=['KHR_materials_ior']
        self.assertIn('MATERIAL_FACTOR',codes(audit(j)))
    def test_material_texture_index(self):
        j=doc();j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']={'index':88}
        self.assertIn('BAD_REFERENCE',codes(audit(j)))
    def test_relative_dependency(self):
        j=doc();j['images']=[{'uri':'ordinary/paint.png'}]
        self.assertIn('EXTERNAL_DEPENDENCY',codes(audit(j)))
    def test_traversal(self):
        j=doc();j['images']=[{'uri':'%2e%2e/ordinary.png'}]
        self.assertIn('EXTERNAL_URI_UNSAFE',codes(audit(j)))
        self.assertFalse(safe_member('../outside'))
    def test_no_http_fetch(self):
        j=doc();j['images']=[{'uri':'https://example.invalid/paint.png'}]
        self.assertIn('EXTERNAL_URI_UNSAFE',codes(audit(j)))
    def test_shifted_anchor_review(self):
        j=doc();j['nodes'][0]['translation']=[20,2,0]
        self.assertEqual(audit(j)['status'],'需复核')
        self.assertIn('ORIGIN_CENTER_OFFSET',codes(audit(j)))
    def test_bad_bounds(self):
        j=doc();j['accessors'][0]['max']=[0,0,0]
        self.assertIn('ACCESSOR_BOUNDS_MISMATCH',codes(audit(j)))
    def test_wrong_mime(self):
        rng=np.random.default_rng(52);img=Image.fromarray(rng.integers(0,255,(32,32,3),dtype='u1'))
        fd=io.BytesIO();img.save(fd,format='PNG')
        j,b=with_image(doc(),BASE,fd.getvalue(),mime='image/jpeg')
        self.assertIn('IMAGE_MIME_MISMATCH',codes(audit(j,b)))
    def test_duplicate_image(self):
        rng=np.random.default_rng(52);img=Image.fromarray(rng.integers(0,255,(256,256,3),dtype='u1'))
        fd=io.BytesIO();img.save(fd,format='PNG')
        j,b=with_image(doc(),BASE,fd.getvalue(),duplicate=True)
        r=audit(j,b);self.assertIn('DUPLICATE_IMAGE',codes(r));self.assertEqual(r['status'],'需复核')
    def test_bad_image(self):
        j,b=with_image(doc(),BASE,b'not image')
        self.assertIn('IMAGE_DECODE',codes(audit(j,b)))
    def test_bad_cycle(self):
        j=doc();j['nodes'][0]['children']=[0]
        self.assertIn('NODE_CYCLE',codes(audit(j)))
    def test_affine_transform(self):
        j=doc();j['nodes'][0]['scale']=[2,1,3];j['nodes'][0]['rotation']=[0,2**-.5,0,2**-.5]
        r=audit(j);self.assertEqual(r['status'],'通过')
        self.assertTrue(np.allclose(r['bounds']['extent'],[3,1,2]))
    def test_pair_offset(self):
        a=audit();b=copy.deepcopy(a);a['label']='近';b['label']='远';b['bounds']['min'][0]=-.1
        b['triangles']=.5
        out=paired_models([{'id':'fixture','title':'mock'}],{'fixture':[a,b]})
        self.assertEqual(out[0]['status'],'需复核')
    def cli_zip(self, bad_path=False):
        with tempfile.TemporaryDirectory(prefix='pa52_fixture_') as tmp:
            p=pathlib.Path(tmp);zpath=p/'fixture.zip';payload=make()
            with zipfile.ZipFile(zpath,'w') as z:
                z.writestr('asset.glb',payload)
                if bad_path:z.writestr('../no-extraction-sentinel.txt',b'do not extract')
            digest=lambda b:hashlib.sha256(b).hexdigest()
            before=digest(zpath.read_bytes())
            man={'archives':[{'name':'fixture.zip','path':'fixture.zip','size_bytes':zpath.stat().st_size,'sha256':before,'members':2 if bad_path else 1}]}
            catalog=[{'id':'fixture','title':'ordinary format test','stage':'fixture','models':[{'label':'单档','archive':'fixture.zip','member':'asset.glb','bytes':len(payload),'sha256':digest(payload),'sceneTriangles':1}]}]
            (p/'m.json').write_text(json.dumps(man));(p/'c.json').write_text(json.dumps(catalog))
            cmd=[sys.executable,str(pathlib.Path(__file__).resolve().parent/'audit_glb.py'),'--root',str(p),'--manifest',str(p/'m.json'),'--catalog',str(p/'c.json'),'--out',str(p/'report')]
            sub=subprocess.run(cmd,capture_output=True,text=True,check=True,timeout=10)
            self.assertEqual(digest(zpath.read_bytes()),before)
            self.assertFalse((p/'asset.glb').exists());self.assertFalse((p.parent/'no-extraction-sentinel.txt').exists())
            result=json.loads((p/'report/glb-results.json').read_bytes())[0]
            self.assertEqual(result['status'],'失败' if bad_path else '通过')
            if bad_path:self.assertIn('ZIP_MEMBER_READ',codes(result))
    def test_cli_zip_read_only(self):self.cli_zip()
    def test_cli_zip_unsafe_member(self):self.cli_zip(True)
if __name__=='__main__':unittest.main(verbosity=2)
