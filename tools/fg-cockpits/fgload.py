"""Reads a FlightGear model (XML + AC3D), follows sub-models, offsets, selects and animations, and returns triangles in the
FlightGear frame (x aft, y right, z up) with the animation chain of each object."""
import os,re,math
import xml.etree.ElementTree as ET
import numpy as np
D=math.pi/180
def text(e,p,d=None):
    n=e.find(p) if e is not None else None
    return n.text.strip() if n is not None and n.text else d
def num(e,p,d=0.0):
    t=text(e,p)
    try:return float(t)
    except(TypeError,ValueError):return d
def rot(ax,a):
    ax=np.array(ax,float);n=np.linalg.norm(ax)
    if n<1e-9:return np.eye(4)
    x,y,z=ax/n;c,s=math.cos(a),math.sin(a);C=1-c;M=np.eye(4)
    M[:3,:3]=[[x*x*C+c,x*y*C-z*s,x*z*C+y*s],[y*x*C+z*s,y*y*C+c,y*z*C-x*s],[z*x*C-y*s,z*y*C+x*s,z*z*C+c]];return M
def tr(v):M=np.eye(4);M[:3,3]=v;return M
def offsets(e):
    if e is None:return np.eye(4)
    return tr([num(e,'x-m'),num(e,'y-m'),num(e,'z-m')])@rot([0,0,1],num(e,'heading-deg')*D)@rot([1,0,0],num(e,'roll-deg')*D)@rot([0,1,0],num(e,'pitch-deg')*D)

class Obj:
    __slots__=('name','verts','faces','tex','ops','path','chain','rep','off','crease','world')
# ---------------------------------------------------------------- AC3D
def load_ac(path):
    L=open(path,encoding='latin-1').read().split('\n');i=1;mats=[];out=[]
    def mat(l):
        t=re.findall(r'"[^"]*"|\S+',l);d={'name':t[1].strip('"')};k=2
        while k<len(t):
            key=t[k];n={'rgb':3,'amb':3,'emis':3,'spec':3,'shi':1,'trans':1}.get(key)
            if n is None:k+=1;continue
            d[key]=[float(v) for v in t[k+1:k+1+n]];k+=1+n
        return d
    def obj(i,M,chain):
        l=L[i].split();kind=l[1];i+=1;name='';loc=np.zeros(3);R=np.eye(3);tex=None;rep=(1,1);off=(0,0);crease=61.0;V=None;F=[]
        while i<len(L):
            l=L[i].split(None,1)
            if not l:i+=1;continue
            k=l[0];a=l[1] if len(l)>1 else ''
            if k=='name':name=a.strip().strip('"');i+=1
            elif k=='data':i+=2
            elif k=='texture':tex=a.strip().strip('"');i+=1
            elif k=='texrep':rep=tuple(map(float,a.split()[:2]));i+=1
            elif k=='texoff':off=tuple(map(float,a.split()[:2]));i+=1
            elif k=='crease':crease=float(a);i+=1
            elif k=='loc':loc=np.array(list(map(float,a.split()[:3])));i+=1
            elif k=='rot':R=np.array(list(map(float,a.split()[:9]))).reshape(3,3).T;i+=1
            elif k=='numvert':
                n=int(a);V=np.array([list(map(float,L[i+1+q].split()[:3])) for q in range(n)],float).reshape(-1,3);i+=1+n
            elif k=='numsurf':
                n=int(a);i+=1
                for _ in range(n):
                    while not L[i].startswith('SURF'):i+=1
                    fl=int(L[i].split()[1],16);i+=1;m=0
                    while not L[i].startswith('refs'):
                        if L[i].startswith('mat'):m=int(L[i].split()[1])
                        i+=1
                    r=int(L[i].split()[1]);i+=1;refs=[]
                    for q in range(r):
                        s=L[i+q].split();refs.append((int(s[0]),float(s[1]),float(s[2])))
                    i+=r
                    if fl&15==0 and r>=3:F.append((m,bool(fl&0x10),bool(fl&0x20),refs))
            elif k=='kids':
                n=int(a);i+=1
                T=np.eye(4);T[:3,:3]=R;T[:3,3]=loc;W=M@T;ch=chain+([name] if name else [])
                if V is not None and len(F):out.append((name,ch,V@W[:3,:3].T+W[:3,3],F,tex,rep,off,crease))
                for _ in range(n):i=obj(i,W,ch)
                return i
            else:i+=1
        return i
    while i<len(L):
        if L[i].startswith('MATERIAL'):mats.append(mat(L[i]));i+=1
        elif L[i].startswith('OBJECT'):i=obj(i,np.eye(4),[])
        else:i+=1
    return mats,out
# ---------------------------------------------------------------- XML
class Loader:
    def __init__(s,root,props=None,drop=(),keep_all=False):
        s.root=root;s.props=props or {};s.drop=[re.compile(d) for d in drop];s.out=[];s.log=[];s.unknown={};s.cache={}
    def find(s,p,here):
        p=p.strip().replace('\\','/')
        for c in (os.path.join(here,p),re.sub(r'^Aircraft/[^/]+',s.root,p),os.path.join(s.root,p)):
            if os.path.isfile(c):return c
            d,b=os.path.split(c)
            # case-insensitive walk
            cur='/'
            ok=True
            for q in [x for x in c.split('/') if x]:
                if q=='..':cur=os.path.dirname(cur.rstrip('/'));continue
                if q=='.':continue
                try:m=next((e for e in os.listdir(cur) if e==q),None) or next((e for e in os.listdir(cur) if e.lower()==q.lower()),None)
                except OSError:m=None
                if not m:ok=False;break
                cur=os.path.join(cur,m)
            if ok and os.path.isfile(cur):return cur
        return None
    def xml(s,path):
        t=open(path,encoding='utf-8',errors='replace').read()
        try:r=ET.fromstring(t)
        except ET.ParseError:
            t=re.sub(r'<!--.*?-->','',t,flags=re.S);t=re.sub(r'^\s*<\?xml[^>]*\?>','',t.lstrip('\ufeff \n'));r=ET.fromstring(t)
        s.include(r,os.path.dirname(path));return r
    def include(s,e,here):
        inc=e.get('include')
        if inc:
            f=s.find(inc,here)
            if f:
                for c in s.xml(f):
                    if e.find(c.tag) is None or c.tag in('animation','model','effect'):e.append(c)
            else:s.log.append('missing include '+inc)
        for c in list(e):s.include(c,here)
    def prop(s,p,default=None):
        p=p.strip().strip('/').replace('[0]','')
        if p in s.props:return s.props[p]
        s.unknown[p]=s.unknown.get(p,0)+1;return default
    def cond(s,c):
        def val(e):
            p=e.find('property')
            if p is not None:return s.prop(p.text,0)
            v=text(e,'value','0')
            try:return float(v)
            except ValueError:return v
        def one(e):
            t=e.tag
            if t in('and',):return all(one(x) for x in e)
            if t=='or':return any(one(x) for x in e)
            if t=='not':return not all(one(x) for x in e)
            if t=='property':
                v=s.prop(e.text,0);return bool(v) and v not in('false','0')
            if t in('true',):return True
            if t in('false',):return False
            m=re.match(r'(not-)?(equals|less-than|greater-than|less-than-equals|greater-than-equals)$',t)
            if m:
                ch=[x for x in e if x.tag in('property','value')]
                def v(x):
                    if x.tag=='property':return s.prop(x.text,0)
                    try:return float(x.text)
                    except(ValueError,TypeError):return (x.text or '').strip()
                a,b=v(ch[0]),v(ch[1])
                try:
                    r={'equals':lambda:a==b,'less-than':lambda:float(a)<float(b),'greater-than':lambda:float(a)>float(b),'less-than-equals':lambda:float(a)<=float(b),'greater-than-equals':lambda:float(a)>=float(b)}[m.group(2)]()
                except(ValueError,TypeError):r=False
                return (not r) if m.group(1) else r
            return True
        return all(one(x) for x in c)
    def load(s,path,M=np.eye(4),pre=(),label='',overlay=None,hide=None):
        """pre: outer animation ops (already in world frame)"""
        here=os.path.dirname(path)
        if path.lower().endswith('.ac'):root=ET.Element('PropertyList');ac=path
        else:
            root=s.xml(path);ac=text(root,'path');ac=s.find(ac,here) if ac else None
        W=M@offsets(root.find('offsets'))
        anims=list(root.findall('animation'))+(list(overlay.findall('animation')) if overlay is not None else [])
        subs=root.findall('model')
        # per-name operations in file order
        acts=[]
        for a in anims:
            t=(text(a,'type') or '').lower();names=[n.text.strip() for n in a.findall('object-name') if n.text]
            acts.append((t,names,a))
        def chain_for(ch):
            """ch: names from outermost group to the object. Returns ops (outer first) or None when hidden."""
            ops=list(pre)
            # outer groups first, then file order within a name
            for depth,nm in enumerate([None]+list(ch)):
                for t,names,a in acts:
                    if (nm is None and not names) or (nm is not None and nm in names):
                        if t in('select',):
                            c=a.find('condition')
                            if c is not None and not s.cond(c):return None
                        elif t=='pick':
                            if text(a,'visible')=='false':return None
                        elif t in('rotate','translate','textranslate','scale','spin','knob','slider'):
                            o=s.op(t,a,W)
                            if o:ops.append(o)
            return ops
        if ac:
            if ac not in s.cache:s.cache[ac]=load_ac(ac)
            mats,objs=s.cache[ac]
            for name,ch,V,F,tex,rep,off,crease in objs:
                full=label+'/'+'/'.join(ch)
                if any(d.search(full) for d in s.drop):continue
                ops=chain_for(ch)
                if ops is None:continue
                P=np.stack([V[:,0],-V[:,2],V[:,1]],1)@W[:3,:3].T+W[:3,3]
                tp=None
                if tex:
                    tp=s.find(tex,os.path.dirname(ac)) or s.find(os.path.basename(tex),os.path.dirname(ac)) or s.find(os.path.basename(tex).rsplit('.',1)[0]+'.png',os.path.dirname(ac))
                    if not tp:s.log.append(f'missing texture {tex} in {ac}')
                s.out.append(dict(name=full,V=P,F=F,tex=tp,rep=rep,off=off,crease=crease,mats=mats,ops=ops,flip=np.linalg.det(W[:3,:3])<0))
        elif text(root,'path'):s.log.append(f'missing ac {text(root,"path")} in {path}')
        for m in subs:
            c=m.find('condition')
            if c is not None and not s.cond(c):continue
            nm=text(m,'name','') ;p=text(m,'path')
            if not p:continue
            f=s.find(p,here)
            if not f:s.log.append(f'missing model {p} in {path}');continue
            full=label+'/'+(nm or os.path.basename(p))
            if any(d.search(full) for d in s.drop):continue
            ops=chain_for([nm] if nm else [])
            if ops is None:continue
            try:s.load(f,W@offsets(m.find('offsets')),tuple(ops),full,m.find('overlay'))
            except Exception as ex:s.log.append(f'error {f}: {type(ex).__name__} {ex}')
    def op(s,t,a,W):
        R=W[:3,:3]
        def pt(e):return (W@np.array([num(e,'x-m'),num(e,'y-m'),num(e,'z-m'),1]))[:3]
        prop=text(a,'property');ax=a.find('axis');c=a.find('center')
        o={'t':t,'p':(prop or '').strip().strip('/').replace('[0]',''),'f':num(a,'factor',1.0)}
        b=a.find('interpolation')
        if b is not None:
            o['tab']=sorted([num(e,'ind'),num(e,'dep')] for e in b.findall('entry'))
        for k,q in(('min','min'),('max','max'),('min','min-deg'),('max','max-deg'),('min','min-m'),('max','max-m')):
            if a.find(q) is not None:o[k]=num(a,q)
        ex=a.find('expression')
        if ex is not None:o['expr']=ET.tostring(ex,encoding='unicode')
        if t in('rotate','spin','knob','slider','translate'):
            if t in('knob','slider') and not prop:return None
            if ax is not None and ax.find('x1-m') is not None:
                p1=np.array([num(ax,'x1-m'),num(ax,'y1-m'),num(ax,'z1-m')]);p2=np.array([num(ax,'x2-m'),num(ax,'y2-m'),num(ax,'z2-m')]);d=p2-p1;cc=(W@np.append((p1+p2)/2,1))[:3]
            else:
                d=np.array([num(ax,'x'),num(ax,'y'),num(ax,'z')]) if ax is not None else np.array([1.,0,0]);cc=pt(c) if c is not None else (W@np.array([0,0,0,1.]))[:3]
            o['len']=float(np.linalg.norm(d))
            d=R@d;n=np.linalg.norm(d)
            if n<1e-9:return None
            o['a']=d/n;o['c']=cc;o['o']=num(a,'offset-deg',0.0) if t!='translate' else num(a,'offset-m',0.0)
            if t=='spin':return None
            return o
        if t=='scale':
            o.update(s=[(num(a,k+'-factor',1.0),num(a,k+'-offset',num(a,'offset',0.0) if a.find('offset') is not None else 0.0),) for k in 'xyz'],c=pt(c) if c is not None else (W@np.array([0,0,0,1.]))[:3],R=R/np.cbrt(abs(np.linalg.det(R))))
            return o
        if t=='textranslate':
            o.update(a=np.array([num(ax,'x'),num(ax,'y')]) if ax is not None else np.array([0.,0]),step=num(a,'step',0),scroll=num(a,'scroll',0),bias=num(a,'bias',0),o=num(a,'offset',0))
            return o
