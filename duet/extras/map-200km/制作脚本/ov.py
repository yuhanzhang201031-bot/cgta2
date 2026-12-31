# footprints/roads from Overture inside the window
import pyarrow.parquet as pq, pyarrow.fs as fs, pyarrow.compute as pc, pyarrow as pa, time, sys, os, json
from concurrent.futures import ThreadPoolExecutor
from pyproj import Transformer
sys.path.insert(0,'/root/w/tools')
import common as c
T=Transformer.from_crs(2193,4326,always_xy=True)
P=[T.transform(e,n) for e in (c.E0,c.E1) for n in (c.N0,c.N1)]; W,E,S,N=min(p[0] for p in P),max(p[0] for p in P),min(p[1] for p in P),max(p[1] for p in P)
s=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ['HTTPS_PROXY'])
def run(theme,typ,cols):
    t=time.time(); L=[f.path for f in s.get_file_info(fs.FileSelector(f'overturemaps-us-west-2/release/2026-12-16.0/theme={theme}/type={typ}/')) if f.path.endswith('.parquet')]
    def scan(p):
        f=pq.ParquetFile(p,filesystem=s,pre_buffer=True); m=f.metadata; rg=[]
        names=[m.row_group(0).column(i).path_in_schema for i in range(m.num_columns)]; ix={k:names.index('bbox.'+k) for k in ('xmin','xmax','ymin','ymax')}
        for g in range(m.num_row_groups):
            r=m.row_group(g); st={k:r.column(i).statistics for k,i in ix.items()}
            if st['xmin'].min<=E and st['xmax'].max>=W and st['ymin'].min<=N and st['ymax'].max>=S: rg.append(g)
        if not rg: return None
        have=[x for x in cols if x.split('.')[0] in f.schema_arrow.names]
        tb=f.read_row_groups(rg,columns=have); b=tb['bbox'].combine_chunks()
        k=pc.and_(pc.and_(pc.less(b.field('xmin'),E),pc.greater(b.field('xmax'),W)),pc.and_(pc.less(b.field('ymin'),N),pc.greater(b.field('ymax'),S)))
        return tb.filter(k)
    with ThreadPoolExecutor(32) as ex: R=[r for r in ex.map(scan,L) if r is not None and r.num_rows]
    tb=pa.concat_tables(R,promote_options='default'); pq.write_table(tb,f'{c.D}/ov_{typ}.parquet'); print(typ,len(L),'files',tb.num_rows,'rows',round(time.time()-t),'s',flush=True)
j=sys.argv[1]
if j=='b': run('buildings','building',['geometry','bbox','height','num_floors','class','subtype','sources'])
if j=='r': run('transportation','segment',['geometry','bbox','class','subtype','subclass','road_flags','names'])
if j=='a': run('base','infrastructure',['geometry','bbox','class','subtype','names'])
if j=='w': run('base','water',['geometry','bbox','class','subtype','names'])
if j=='l': run('base','land_use',['geometry','bbox','class','subtype','names'])
