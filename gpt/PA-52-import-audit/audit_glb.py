#!/usr/bin/env python3
"""Read-only GLB 2.0 candidate triage. No ZIP extraction, URI fetching or code loading."""
import argparse, base64, collections, csv, hashlib, io, json, math, pathlib, re, struct, urllib.parse, warnings, zipfile
import numpy as np
from PIL import Image, UnidentifiedImageError
MAX_MEMBER=64*1024*1024
MAX_ARCHIVE=128*1024*1024
MAX_JSON=16*1024*1024
MAX_PIXELS=25_000_000
MAX_ELEMENTS=15_000_000
DTYPES={5120:'i1',5121:'u1',5122:'<i2',5123:'<u2',5125:'<u4',5126:'<f4'}
ARITY={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT2':4,'MAT3':9,'MAT4':16}
REVIEW_EXT={'KHR_materials_emissive_strength','KHR_materials_specular','KHR_materials_ior','KHR_materials_clearcoat','KHR_materials_transmission'}
SHA=lambda b:hashlib.sha256(b).hexdigest()
def json_strict(b):
    def fail_const(s): raise ValueError('不允许的 JSON 常量: '+s)
    def pairs(ps):
        d={}
        for k,v in ps:
            if k in d: raise ValueError('重复 JSON 键: '+k)
            d[k]=v
        return d
    return json.loads(b,parse_constant=fail_const,object_pairs_hook=pairs)
def file_sha(path):
    h=hashlib.sha256()
    with path.open('rb') as fd:
        for chunk in iter(lambda:fd.read(2**20),b''):h.update(chunk)
    return h.hexdigest()
def intok(x):return isinstance(x,int) and not isinstance(x,bool)
def index_ok(i,seq):return intok(i) and 0<=i<len(seq)
def safe_member(name):
    p=pathlib.PurePosixPath(name)
    return isinstance(name,str) and not any(c in name for c in ('\\','\x00','\r','\n')) and not p.is_absolute() and '..' not in p.parts and ':' not in name
def safe_file(root,name):
    if not safe_member(name):raise ValueError('不安全的路径: '+str(name))
    p=(root/name).resolve()
    if not p.is_relative_to(root):raise ValueError('路径逃逸')
    return p
class Audit:
    def __init__(self):
        self.errors=[];self.reviews=[];self.notes=[];self.exturis=[];self.images=[];self.bounds=None;self.triangles=0;self.visited=set();self.draws=0
    def say(self,kind,code,where,msg):
        row={'code':code,'where':where,'message':msg}
        arr=getattr(self,kind)
        if row not in arr and len(arr)<160:arr.append(row)
    def err(self,*x):self.say('errors',*x)
    def rev(self,*x):self.say('reviews',*x)
    def note(self,*x):self.say('notes',*x)
    def idx(self,i,seq,where):
        if index_ok(i,seq):return seq[i]
        self.err('BAD_REFERENCE',where,repr(i));return None
    def view(self,i,where):
        if not index_ok(i,self.views) or i not in self.validviews:
            self.err('BAD_BUFFER_VIEW',where,repr(i));return None
        return self.validviews[i]
    def docscan(self,d,where='json',depth=0):
        if depth>100:self.err('JSON_DEPTH',where,'深度超限');return
        if isinstance(d,float) and not math.isfinite(d):self.err('NONFINITE_JSON',where,str(d))
        if isinstance(d,dict):
            for k,v in d.items():self.docscan(v,where+'/'+k,depth+1)
        elif isinstance(d,list):
            for i,v in enumerate(d):self.docscan(v,where+'/'+str(i),depth+1)
    def uri(self,uri,where):
        if not isinstance(uri,str):
            self.err('BAD_URI',where,'URI 非字符串'); return None
        if uri.startswith('data:'):
            if len(uri)>MAX_MEMBER*2:self.err('URI_TOO_LARGE',where,'data URI 超限');return None
            try:
                prefix,encoded=uri.split(',',1)
                if ';base64' not in prefix:raise ValueError('not base64')
                b=base64.b64decode(encoded,validate=True)
                if len(b)>MAX_MEMBER:raise ValueError('too large')
                return b
            except Exception as e:self.err('BAD_DATA_URI',where,str(e));return None
        u=urllib.parse.urlsplit(uri)
        clean=urllib.parse.unquote(uri)
        unsafe=(u.scheme!='' or u.netloc!='' or not safe_member(clean) or clean.startswith(('/', '\\')) or any(ord(x)<32 for x in clean) or u.query or u.fragment)
        self.exturis.append(uri)
        self.err('EXTERNAL_URI_UNSAFE' if unsafe else 'EXTERNAL_DEPENDENCY',where,'不自包含；不会读取或访问 URI: '+uri[:240])
        return None
    def start(self,b):
        if len(b)>MAX_MEMBER:raise ValueError('GLB 太大，超本工具限制')
        if len(b)<20:raise ValueError('GLB 头截断')
        magic,version,length=struct.unpack_from('<4sII',b)
        if magic!=b'glTF' or version!=2 or length!=len(b):raise ValueError(f'错误 GLB 头 magic={magic!r}, version={version}, length={length}/{len(b)}')
        chunks=[];pos=12
        while pos<len(b):
            if pos+8>len(b):raise ValueError('chunk header clipped')
            n,kind=struct.unpack_from('<I4s',b,pos);pos+=8
            if n%4 or pos+n>len(b):raise ValueError('chunk alignment/length')
            chunks.append((kind,memoryview(b)[pos:pos+n]));pos+=n
        if chunks[0][0]!=b'JSON' or sum(k==b'JSON' for k,v in chunks)!=1:raise ValueError('首 chunk/JSON 数量错误')
        if len(chunks[0][1])>MAX_JSON:raise ValueError('JSON chunk 太大')
        bins=[v for k,v in chunks if k==b'BIN\0']
        if len(bins)>1 or (bins and chunks[1][0]!=b'BIN\0'):raise ValueError('BIN chunk 数量/顺序错误')
        if any(k not in (b'JSON',b'BIN\0') for k,v in chunks):self.rev('UNKNOWN_CHUNK','GLB','未知 chunk；规范允许跳过，人工检查兼容性')
        j=json_strict(bytes(chunks[0][1]));self.j=j
        if not isinstance(j,dict) or j.get('asset',{}).get('version')!='2.0':raise ValueError('不是 glTF 2.0')
        self.docscan(j)
        self.ext=j.get('extensionsUsed',[])
        for ext in j.get('extensionsRequired',[]):
            if ext not in REVIEW_EXT:self.rev('REQUIRED_EXTENSION','extensionsRequired',str(ext)+'未实现解码；不能判断完全兼容')
        if set(self.ext)-REVIEW_EXT:self.rev('EXTENSION_REVIEW','extensionsUsed',', '.join(sorted(set(self.ext)-REVIEW_EXT)))
        self.buffers=[];self.views=j.get('bufferViews',[]);self.validviews={};self.accessors=j.get('accessors',[]);self.arrays={}
        for n,buf in enumerate(j.get('buffers',[])):
            loc=f'buffers/{n}';decl=buf.get('byteLength');data=None
            if not intok(decl) or decl<=0:self.err('BAD_BUFFER_LENGTH',loc,str(decl))
            if 'uri' in buf:data=self.uri(buf['uri'],loc+'/uri')
            elif n==0 and bins:data=bins[0]
            else:self.err('MISSING_BUFFER',loc,'无内嵌 BIN 或 URI')
            if data is not None:
                if intok(decl) and 0<=len(data)-decl<=3:
                    if any(data[decl:]):self.rev('NONZERO_PADDING',loc,'BIN 尾填充非零')
                    data=memoryview(data)[:decl]
                else:self.err('BUFFER_LENGTH_MISMATCH',loc,f'{len(data)} / {decl}')
            self.buffers.append(data)
        if bins and not self.buffers:self.rev('UNUSED_BIN','GLB','存在 BIN，但没有 buffers')
        for n,v in enumerate(self.views):
            loc=f'bufferViews/{n}';buf=self.idx(v.get('buffer'),self.buffers,loc)
            off=v.get('byteOffset',0);ln=v.get('byteLength');stride=v.get('byteStride',0)
            if buf is None:continue
            if not (intok(off) and intok(ln) and ln>0 and off>=0 and off+ln<=len(buf)):
                self.err('BAD_VIEW_RANGE',loc,f'offset={off}, len={ln}, buffer={len(buf)}');continue
            if stride!=0 and (not intok(stride) or stride<4 or stride>252 or stride%4):
                self.err('BAD_STRIDE',loc,str(stride));continue
            self.validviews[n]=(buf[off:off+ln],off,stride)
        for i in range(len(self.accessors)):self.acc(i)
        self.textures();self.materials();self.meshes=j.get('meshes',[]);self.meshdata=[]
        for n,mesh in enumerate(self.meshes):self.meshdata.append(self.mesh(mesh,n))
        self.nodes=j.get('nodes',[])
        self.scene()
        if not self.bounds:self.err('EMPTY_GEOMETRY','scene','无可核实的默认场景 POSITION')
    def acc(self,i):
        if i in self.arrays:return self.arrays[i]
        a=self.idx(i,self.accessors,'accessors');loc=f'accessors/{i}'
        if a is None:return None
        self.arrays[i]=None
        comp=a.get('componentType');arity=ARITY.get(a.get('type'));count=a.get('count')
        if comp not in DTYPES or not arity or not intok(count) or count<=0 or count*arity>MAX_ELEMENTS:
            self.err('ACCESSOR_FORMAT',loc,f'{comp}/{a.get("type")}/{count}');return None
        if a.get('sparse'):
            self.rev('SPARSE_UNSUPPORTED',loc,'稀疏 accessor 未解码；需要独立 glTF 验证');return None
        if a.get('type','').startswith('MAT') and comp!=5126:
            self.rev('MATRIX_PADDING_UNSUPPORTED',loc,'非 float 矩阵未解码');return None
        if a.get('normalized',False) and comp in (5125,5126):self.err('ACCESSOR_NORMALIZED',loc,'归一化与类型不一致')
        if 'bufferView' not in a:
            self.rev('ACCESSOR_NO_VIEW',loc,'没有 bufferView；未计算缺省值');return None
        result=self.view(a.get('bufferView'),loc)
        if result is None:return None
        buf,beg,stride=result;dtype=np.dtype(DTYPES[comp]);off=a.get('byteOffset',0)
        elem=dtype.itemsize*arity;stride=stride or elem
        if not intok(off) or off<0 or (beg+off)%dtype.itemsize or off%dtype.itemsize or stride<elem or stride%dtype.itemsize or off+(count-1)*stride+elem>len(buf):
            self.err('ACCESSOR_RANGE',loc,f'offset={off}, stride={stride}, count={count}, viewbytes={len(buf)}');return None
        try: arr=np.ndarray(shape=(count,arity),dtype=dtype,buffer=buf,offset=off,strides=(stride,dtype.itemsize))
        except Exception as e:self.err('ACCESSOR_READ',loc,str(e));return None
        if comp==5126 and not np.isfinite(arr).all():
            self.err('NONFINITE_ACCESSOR',loc,'binary float 包含 NaN/Inf');return None
        for side,fn in [('min',np.min),('max',np.max)]:
            if side not in a:continue
            val=np.array(a[side],dtype='f8')
            if val.shape!=(arity,) or not np.isfinite(val).all() or not np.allclose(val,fn(arr,axis=0),atol=1e-5,rtol=1e-5):
                self.err('ACCESSOR_BOUNDS_MISMATCH',loc+'/'+side,'声明与数据不一致')
        self.arrays[i]=arr
        return arr
    def textures(self):
        j=self.j; images=j.get('images',[]);textures=j.get('textures',[]);samplers=j.get('samplers',[])
        for i,img in enumerate(images):
            loc=f'images/{i}';b=None;mime=img.get('mimeType')
            if 'uri' in img and 'bufferView' in img:self.err('AMBIGUOUS_IMAGE',loc,'同时使用 URI 和 bufferView')
            elif 'bufferView' in img:
                v=self.view(img['bufferView'],loc)
                if v is not None:b=bytes(v[0])
                if not mime:self.err('IMAGE_MIME_MISSING',loc,'内嵌图未声明 MIME')
            elif 'uri' in img:b=self.uri(img['uri'],loc+'/uri')
            else:self.err('IMAGE_STORAGE_MISSING',loc,'没有图片数据')
            if b is None:continue
            rec={'index':i,'name':img.get('name',''),'size_bytes':len(b),'sha256':SHA(b),'mime':mime,'pixel_sha':None,'width':None,'height':None}
            try:
                with warnings.catch_warnings():
                    warnings.simplefilter('error',Image.DecompressionBombWarning)
                    with Image.open(io.BytesIO(b)) as im:
                        w,h=im.size;rec.update(width=w,height=h,format=im.format)
                        if mime and {'PNG':'image/png','JPEG':'image/jpeg'}.get(im.format)!=mime:
                            self.err('IMAGE_MIME_MISMATCH',loc,f'{mime}/{im.format}')
                        if w*h>MAX_PIXELS:
                            self.rev('IMAGE_SIZE_LIMIT',loc,f'{w}x{h} 超像素比较上限')
                        else:
                            im.verify()
                            with Image.open(io.BytesIO(b)) as pix:
                                p= pix.convert('RGBA')
                                rec['pixel_sha']=SHA(struct.pack('<II',w,h)+p.tobytes())
                    if max(w,h)>4096:self.rev('LARGE_IMAGE',loc,f'{w}x{h}；需要手工评估纹理占用')
            except (Image.DecompressionBombError,Image.DecompressionBombWarning) as e:self.rev('IMAGE_SIZE_LIMIT',loc,str(e))
            except (OSError,ValueError,UnidentifiedImageError,SyntaxError) as e:self.err('IMAGE_DECODE',loc,str(e))
            self.images.append(rec)
        self.ntx=len(textures)
        for i,t in enumerate(textures):
            loc=f'textures/{i}'
            if 'source' in t:self.idx(t['source'],images,loc+'/source')
            else:self.rev('TEXTURE_SOURCE_EXTENSION',loc,'无普通 source；人工检查扩展')
            if 'sampler' in t:self.idx(t['sampler'],samplers,loc+'/sampler')
        for k in ('sha256','pixel_sha'):
            groups=collections.defaultdict(list)
            for x in self.images:
                if x[k]:groups[x[k]].append(x)
            for h,xs in groups.items():
                if len(xs)>1 and (k=='sha256' or len({x['sha256'] for x in xs})>1):
                    wasted=sum(x['size_bytes'] for x in xs)-min(x['size_bytes'] for x in xs)
                    if wasted>=64*1024:
                        self.rev('DUPLICATE_IMAGE' if k=='sha256' else 'DUPLICATE_PIXELS','images',f'indices={[x["index"] for x in xs]}, 潜在重复编码 bytes={wasted}，不自动合并；须核色域与用途')
                    else:self.note('SMALL_DUPLICATE_IMAGE','images',f'indices={[x["index"] for x in xs]}, bytes={wasted}')
    def materials(self):
        self.mats=self.j.get('materials',[]); tex=self.j.get('textures',[])
        def fac(x,n,lo,hi,loc):
            values=x if isinstance(x,list) else [x]
            if not all(isinstance(v,(int,float)) and not isinstance(v,bool) for v in values):self.err('MATERIAL_FACTOR',loc,'数值类型非法');return
            arr=np.array(values,dtype='f8')
            if arr.shape!=(n,) or not np.isfinite(arr).all() or (arr<lo).any() or (arr>hi).any():self.err('MATERIAL_FACTOR',loc,str(x))
        def tex_info(x,loc):
            if not isinstance(x,dict):self.err('MATERIAL_TEXTURE_INFO',loc,str(x));return
            self.idx(x.get('index'),tex,loc+'/index')
        def walktex(x,loc):
            if isinstance(x,dict):
                for k,v in x.items():
                    if k.endswith('Texture'):tex_info(v,loc+'/'+k)
                    elif isinstance(v,dict):walktex(v,loc+'/'+k)
        for i,m in enumerate(self.mats):
            loc=f'materials/{i}';p=m.get('pbrMetallicRoughness',{})
            for k,n,lo,hi in [('baseColorFactor',4,0,1),('metallicFactor',1,0,1),('roughnessFactor',1,0,1)]:
                if k in p:fac(p[k],n,lo,hi,loc+'/'+k)
            if 'emissiveFactor' in m:fac(m['emissiveFactor'],3,0,1,loc+'/emissiveFactor')
            if 'alphaCutoff' in m:fac(m['alphaCutoff'],1,0,float('inf'),loc+'/alphaCutoff')
            if m.get('alphaMode','OPAQUE') not in ('OPAQUE','MASK','BLEND'):self.err('MATERIAL_ALPHA_MODE',loc,str(m.get('alphaMode')))
            for ext,prop,n,lo,hi in [('KHR_materials_emissive_strength','emissiveStrength',1,0,float('inf')),('KHR_materials_ior','ior',1,0,float('inf')),('KHR_materials_specular','specularFactor',1,0,1),('KHR_materials_specular','specularColorFactor',3,0,float('inf')),('KHR_materials_clearcoat','clearcoatFactor',1,0,1),('KHR_materials_clearcoat','clearcoatRoughnessFactor',1,0,1),('KHR_materials_transmission','transmissionFactor',1,0,1)]:
                e=m.get('extensions',{}).get(ext,{})
                if prop in e:
                    fac(e[prop],n,lo,hi,loc+'/'+prop)
                    if prop=='ior' and isinstance(e[prop],(int,float)) and 0<e[prop]<1:self.err('MATERIAL_FACTOR',loc+'/ior','IOR 允许 0 或 >=1')
                    if prop=='specularColorFactor' and isinstance(e[prop],list) and all(isinstance(x,(float,int)) for x in e[prop]) and e[prop] and max(e[prop])>1:self.note('SPECULAR_COLOR_OVER_ONE',loc+'/'+prop,'glTF 扩展明确允许；目标渲染器须正确解释，不强制截断')
            if 'occlusionTexture'in m and 'strength'in m['occlusionTexture']:fac(m['occlusionTexture']['strength'],1,0,1,loc+'/occlusionTexture/strength')
            walktex(m,loc)
    def mesh(self,m,n):
        out=[];primitives=m.get('primitives',[])
        if not primitives:self.err('EMPTY_MESH',f'meshes/{n}','无 primitive')
        for i,pr in enumerate(primitives):
            loc=f'meshes/{n}/primitives/{i}';attrs=pr.get('attributes',{});p=attrs.get('POSITION')
            if not index_ok(p,self.accessors):
                self.err('POSITION_MISSING',loc,'无可读 POSITION');continue
            pos=self.acc(p)
            if self.accessors[p].get('type')!='VEC3' or self.accessors[p].get('componentType')!=5126:
                self.rev('POSITION_FORMAT_REVIEW',loc,'非普通 float VEC3；需要额外解码');continue
            if pos is None:continue
            if not ('min'in self.accessors[p] and 'max'in self.accessors[p]):self.err('POSITION_BOUNDS_MISSING',loc,'POSITION 必须有 min/max')
            for key,ix in attrs.items():
                a=self.acc(ix)
                if a is not None and len(a)!=len(pos):self.err('ATTRIBUTE_COUNT',loc+'/'+key,f'{len(a)}/{len(pos)}')
            if 'material'in pr:self.idx(pr['material'],self.mats,loc+'/material')
            count=len(pos)
            if 'indices'in pr:
                ii=pr['indices'];arr=self.acc(ii)
                if not index_ok(ii,self.accessors) or arr is None:continue
                a=self.accessors[ii]
                if a.get('type')!='SCALAR' or a.get('componentType')not in (5121,5123,5125):self.err('BAD_INDEX_ACCESSOR',loc,str(ii));continue
                if int(arr.max())>=len(pos):self.err('INDEX_OUT_OF_RANGE',loc,f'{arr.max()} >= {len(pos)}');continue
                count=len(arr)
            mode=pr.get('mode',4)
            if mode not in (0,1,2,3,4,5,6):self.err('BAD_PRIMITIVE_MODE',loc,str(mode));continue
            if (mode==4 and count%3) or (mode==1 and count%2) or (mode in (5,6) and count<3):self.err('BAD_TOPOLOGY_COUNT',loc,str(count))
            tri=count//3 if mode==4 else max(0,count-2) if mode in (5,6) else 0
            if pr.get('targets'):self.rev('MORPH_REVIEW',loc,'世界边界只核静态基础形态')
            out.append((pos,tri))
        return out
    def node_trans(self,n,loc):
        if 'matrix'in n:
            if any(k in n for k in ('translation','rotation','scale')):self.err('NODE_TRANSFORM_MIX',loc,'matrix 与 TRS 不能混用')
            m=np.array(n['matrix'],dtype='f8')
            if m.shape!=(16,) or not np.isfinite(m).all():self.err('BAD_NODE_MATRIX',loc,'matrix非法');return None
            m=m.reshape((4,4),order='F')
            if not np.allclose(m[3],[0,0,0,1],atol=1e-8):self.err('NODE_MATRIX_PERSPECTIVE',loc,'非仿射矩阵');return None
            return m
        t=np.array(n.get('translation',[0,0,0]),dtype='f8');s=np.array(n.get('scale',[1,1,1]),dtype='f8');q=np.array(n.get('rotation',[0,0,0,1]),dtype='f8')
        if t.shape!=(3,) or s.shape!=(3,) or q.shape!=(4,) or not all(np.isfinite(x).all() for x in (t,s,q)):
            self.err('BAD_NODE_TRS',loc,'TRS非法');return None
        norm=np.linalg.norm(q)
        if abs(norm-1)>1e-3 or norm==0:
            self.err('BAD_QUATERNION',loc,f'norm={norm}');return None
        x,y,z,w=q/norm
        if any(s==0):self.rev('ZERO_NODE_SCALE',loc,'零尺度节点')
        r=np.array([[1-2*y*y-2*z*z,2*x*y-2*z*w,2*x*z+2*y*w],[2*x*y+2*z*w,1-2*x*x-2*z*z,2*y*z-2*x*w],[2*x*z-2*y*w,2*y*z+2*x*w,1-2*x*x-2*y*y]])
        m=np.eye(4);m[:3,:3]=r@np.diag(s);m[:3,3]=t;return m
    def scene(self):
        j=self.j;scenes=j.get('scenes',[]);scene=self.idx(j.get('scene',0),scenes,'scene')
        if scene is None:return
        ranges=[];tree_parents=collections.Counter()
        for i,n in enumerate(self.nodes):
            for ch in n.get('children',[]):
                if not index_ok(ch,self.nodes):self.err('NODE_CHILD_REFERENCE',f'nodes/{i}',str(ch))
                else:tree_parents[ch]+=1
        if any(v>1 for v in tree_parents.values()):self.err('NODE_MULTIPLE_PARENTS','nodes','不是严格场景树')
        def walk(i,p,anc):
            if len(anc)>100:self.err('NODE_DEPTH','nodes','节点深度超限');return
            n=self.idx(i,self.nodes,'scene/nodes')
            if n is None:return
            if i in anc:self.err('NODE_CYCLE',f'nodes/{i}','循环');return
            if i in self.visited:self.err('NODE_MULTIPLE_USE',f'nodes/{i}','默认场景重复引用');return
            self.visited.add(i)
            loc=f'nodes/{i}';m=self.node_trans(n,loc)
            if m is None:return
            w=p@m
            if not np.isfinite(w).all():self.err('TRANSFORM_OVERFLOW',loc,'变换溢出');return
            if 'mesh'in n:
                model=self.idx(n['mesh'],self.meshdata,loc+'/mesh')
                if model is not None:
                    for pos,tri in model:
                        xyz=pos.astype('f8')@w[:3,:3].T+w[:3,3]
                        if not np.isfinite(xyz).all():self.err('WORLD_NONFINITE',loc,'位置数值溢出');continue
                        ranges.append((xyz.min(axis=0),xyz.max(axis=0)))
                        self.triangles+=tri;self.draws+=1
            for ch in n.get('children',[]):walk(ch,w,anc|{i})
        for i in scene.get('nodes',[]):walk(i,np.eye(4),set())
        if ranges:
            lo=np.min([r[0] for r in ranges],axis=0);hi=np.max([r[1] for r in ranges],axis=0);extent=hi-lo;origin=(hi+lo)/2
            self.bounds={'min':lo.tolist(),'max':hi.tolist(),'extent':extent.tolist(),'center':origin.tolist(),'origin_from_bottom_y':float(-lo[1])}
            if max(extent)>5000 or max(abs(lo))>10000 or max(abs(hi))>10000:self.rev('LARGE_ORIGIN_OR_SCALE','scene','尺寸/原点超普通民用场景阈值，需要单位确认')
            if max(extent)<=.001:self.rev('TINY_MODEL','scene','边界小于 1 mm（glTF 默认单位米）')
            if min(extent)<=1e-7:self.rev('FLAT_AXIS','scene','有近零边界轴；有意平面需人工确认')
            if abs(origin[0])>max(extent[0]*.25,.5) or abs(origin[2])>max(extent[2]*.25,.5):self.rev('ORIGIN_CENTER_OFFSET','scene','X/Z 水平中心偏移超过本轴尺寸25%；可能为场景拼装锚点，有意则保留')
            if abs(lo[1])>max(extent[1]*.08,.1):self.rev('ORIGIN_FLOOR_OFFSET','scene','Y=0 非近底部；独立资产落地位置需人工确认，场景地形允许')
        if j.get('skins') or j.get('animations'):self.rev('DYNAMIC_NOT_TESTED','scene','静态边界未考虑骨骼/动态')
        if set(range(len(self.nodes)))-self.visited:self.note('OTHER_NODES','nodes','存在不在默认场景中的节点，未用于默认边界')
    def report(self,b):
        try:self.start(b)
        except Exception as e:self.err('PARSE_OR_BOUNDED_CHECK', 'GLB',f'{type(e).__name__}: {e}')
        return dict(status='失败' if self.errors else '需复核' if self.reviews else '通过',errors=self.errors,reviews=self.reviews,notes=self.notes,externalUris=self.exturis,images=self.images,bounds=self.bounds,triangles=self.triangles,draws=self.draws,extensions=getattr(self,'ext',[]),materials=len(getattr(self,'mats',[])),textures=getattr(self,'ntx',0),nodes=len(getattr(self,'nodes',[])),accessors=len(getattr(self,'accessors',[])),embedded_textures='否' if self.exturis else '内嵌' if self.images else '无贴图（可能纯材质）')

def paired_models(cards,results):
    """Match named LODs only. Do not treat composition revisions, extra parts or format splits as LOD."""
    pairs=[]
    for c in cards:
        m=results[c['id']];labels={x['label']:x for x in m}
        groups={}
        for x in m:
            # Explicit marker at label end; optional volume information after dot.
            match=re.fullmatch(r'(.*?)(近|中|远)(?:·卷[0-9]+)?',x['label'])
            if match:groups.setdefault(match[1].strip(),{})[match[2]]=x
        for group,lods in groups.items():
            if '近' not in lods:continue
            a=lods['近']
            for lod in ('中','远'):
                if lod not in lods:continue
                b=lods[lod]
                r={'card':c['id'],'title':c['title'],'group':group,'near':a['label'],'other':b['label'],'near_sha':a.get('sha256'),'other_sha':b.get('sha256'),'near_triangles':a.get('triangles'),'other_triangles':b.get('triangles')}
                if not a.get('bounds') or not b.get('bounds') or not a.get('triangles'):
                    r.update(status='失败' if ('失败'in (a['status'],b['status'])) else '需复核',reason='缺可核边界或三角面');pairs.append(r);continue
                alo=np.array(a['bounds']['min']);ahi=np.array(a['bounds']['max']);blo=np.array(b['bounds']['min']);bhi=np.array(b['bounds']['max'])
                ext=ahi-alo;extb=bhi-blo;axis=np.maximum(ext,.01)
                shape=abs(extb-ext)/axis*100
                anchor=abs((bhi+blo-ahi-alo)/2)/axis*100
                bbox=max(float(np.max(np.abs(blo-alo))),float(np.max(np.abs(bhi-ahi))))
                reduction=(1-b['triangles']/a['triangles'])*100
                issues=[]
                if any(shape>3):issues.append('尺寸差>3%')
                if any(anchor>2):issues.append('中心位置差>2%')
                if bbox>max(float(max(ext))*.03,.25):issues.append('绝对边界偏差超阈值')
                if reduction<20:issues.append('近到较低档三角面减少不足20%')
                if a['status']=='失败' or b['status']=='失败':issues.append('至少一份GLB结构失败')
                r.update(status='失败' if '失败'in (a['status'],b['status']) else '需复核' if issues else '通过',reason='；'.join(issues) or '尺寸、中心、边界及三角减量未触发阈值；仅静态',
                    extent_near_m=ext.tolist(),extent_other_m=extb.tolist(),axis_size_delta_pct=shape.tolist(),axis_center_delta_pct=anchor.tolist(),max_bound_delta_m=bbox,triangle_reduction_pct=reduction)
                pairs.append(r)
    return pairs

def write_csv(path,rows):
    if not rows:return
    keys=list(dict.fromkeys(k for row in rows for k in row))
    with path.open('w',encoding='utf-8-sig',newline='') as f:
        wr=csv.DictWriter(f,keys);wr.writeheader()
        wr.writerows({k:json.dumps(v,ensure_ascii=False,separators=(',',':')) if isinstance(v,(dict,list)) else v for k,v in row.items()} for row in rows)

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--root',type=pathlib.Path,required=True,help='本地ZIP基目录')
    ap.add_argument('--catalog',type=pathlib.Path,required=True,help='PA44-v2 catalog.json 或同结构候选清单')
    ap.add_argument('--manifest',type=pathlib.Path,required=True,help='本地清单，archives: [{name,path,size_bytes,sha256,members}]')
    ap.add_argument('--out',type=pathlib.Path,required=True,help='新报告目录，不写原ZIP')
    args=ap.parse_args();root=args.root.resolve();out=args.out.resolve();out.mkdir(parents=True,exist_ok=True)
    cards=json_strict(args.catalog.read_bytes());man=json_strict(args.manifest.read_bytes());man={x['name']:x for x in man['archives']}
    paths={};archived={};result=[];bycard=collections.defaultdict(list)
    image_groups=collections.defaultdict(list);img_exact=collections.defaultdict(list)
    for c in cards:
        for m in c.get('models',[]):
            name=m['archive'];mem=m['member']
            rec={k:m.get(k) for k in ('archive','member','label','sha256','bytes','sceneTriangles')}
            rec.update(card=c['id'],title=c['title'],catalog_stage=c['stage'])
            r=None
            try:
                x=man[name]
                if name not in archived:
                    p=safe_file(root,x['path']);size=p.stat().st_size
                    if size>MAX_ARCHIVE or size!=x['size_bytes'] or file_sha(p)!=x['sha256']:raise ValueError('ZIP 长度或 SHA 不符／超限')
                    with zipfile.ZipFile(p) as z:
                        infos=z.infolist()
                        names=[i.filename for i in infos]
                        if len(names)!=x.get('members',len(names)) or len(names)!=len(set(names)) or not all(safe_member(n) for n in names):raise ValueError('ZIP 成员数量、重复名或路径不安全')
                    paths[name]=p;archived[name]={'name':name,'size_bytes':size,'sha256':x['sha256'],'members':len(names),'status':'ZIP SHA/大小/成员路径通过'}
                if not safe_member(mem):raise ValueError('GLB成员路径不安全')
                with zipfile.ZipFile(paths[name]) as z:
                    info=z.getinfo(mem)
                    if info.file_size>MAX_MEMBER or info.file_size!=m.get('bytes',info.file_size):raise ValueError('GLB 长度不符或超限')
                    if (info.external_attr>>16)&0o170000==0o120000:raise ValueError('拒绝符号链接成员')
                    b=z.read(info) # ZipFile checks member CRC
                if SHA(b)!=m.get('sha256',SHA(b)):raise ValueError('GLB SHA 不符')
                r=Audit().report(b)
                if isinstance(m.get('sceneTriangles'),int) and r['triangles']!=m['sceneTriangles']:
                    r['reviews'].append({'code':'CATALOG_TRIANGLE_MISMATCH','where':'scene','message':f'实算 {r["triangles"]} vs 清单 {m["sceneTriangles"]}；可能计算范围不同'})
                    if r['status']=='通过':r['status']='需复核'
                rec.update(r)
            except Exception as e:
                rec.update(status='失败',errors=[{'code':'ZIP_MEMBER_READ','where':f'{name}:{mem}','message':str(e)}],reviews=[],notes=[],externalUris=[],images=[],bounds=None,triangles=0,draws=0)
            result.append(rec);bycard[c['id']].append(rec)
            for image in rec['images']:
                loc={k:image[k] for k in ('index','name','size_bytes','sha256','pixel_sha','width','height')}
                loc.update(card=c['id'],archive=name,member=mem,label=m['label'])
                if image['pixel_sha']:image_groups[image['pixel_sha']].append(loc)
                img_exact[image['sha256']].append(loc)
            print(f'{c["id"]:16s} {m["label"]:25s} {rec["status"]:3s} tris={rec["triangles"]} errors={len(rec["errors"])} reviews={len(rec["reviews"])}',flush=True)
    pairs=paired_models(cards,bycard)
    cross_duplicates=[]
    for key,xs in image_groups.items():
        if len(xs)<2:continue
        distinct={(r['archive'],r['member']) for r in xs}
        # Virtual pack sharing estimate only; separate LOD archives may need their own copy.
        saved=sum(r['size_bytes'] for r in xs)-min(r['size_bytes'] for r in xs)
        if len(distinct)>1 and saved>=64*1024:
            cross_duplicates.append({'pixel_sha':key,'occurrences':len(xs),'files':len(distinct),'distinct_cards':len({r['card'] for r in xs}),'size_if_independent_sum':sum(r['size_bytes'] for r in xs),'hypothetical_bytes_dedup':saved,'exact_same_encoding_count':len({r['sha256'] for r in xs}),'locations':xs})
    cross_duplicates.sort(key=lambda x:-x['hypothetical_bytes_dedup'])
    summary={'scope':'只读默认场景的静态GLB格式及普通民用导入前检查；非完整官方glTF验证器、非渲染器、非游戏合格证明。', 'unique_zip_sha_checks':len(archived),'candidate_cards':len(cards),'cards_with_glb':sum(bool(x) for x in bycard.values()),'glb_count':len(result),'file_status':dict(collections.Counter(x['status'] for x in result)),
        'paired_lods':len(pairs),'pair_status':dict(collections.Counter(x['status'] for x in pairs)),
        'image_instances':sum(len(x['images']) for x in result),'members_with_images':sum(bool(x.get('images')) for x in result),'members_with_external_uri':sum(bool(x.get('externalUris')) for x in result),'cross_file_significant_pixel_groups':len(cross_duplicates),
        'hypothetical_cross_duplicate_bytes':sum(x['hypothetical_bytes_dedup'] for x in cross_duplicates),'cross_card_significant_pixel_groups':sum(x['distinct_cards']>1 for x in cross_duplicates),'errors':dict(collections.Counter(y['code'] for x in result for y in x['errors'])),'reviews':dict(collections.Counter(y['code'] for x in result for y in x['reviews']))}
    for n,data in [('summary.json',summary),('glb-results.json',result),('lod-results.json',pairs),('cross-file-duplicates.json',cross_duplicates),('source-zip-checks.json',list(archived.values()))]:
        (out/n).write_text(json.dumps(data,ensure_ascii=False,indent=2,allow_nan=False),encoding='utf-8')
    rows=[]
    for x in result:
        rows.append({k:x[k] for k in ('card','label','archive','member','bytes','sha256','status','triangles','draws','bounds','errors','reviews','notes','externalUris')} | {'image_count':len(x['images']),'embedded_textures':x.get('embedded_textures'),'materials':x.get('materials'),'textures':x.get('textures'),'extensions':x.get('extensions')})
    write_csv(out/'glb-results.csv',rows);write_csv(out/'lod-results.csv',pairs)
    print(json.dumps(summary,ensure_ascii=False,indent=2))
if __name__=='__main__':main()
