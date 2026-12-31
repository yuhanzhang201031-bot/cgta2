import os, re, json, urllib.request, concurrent.futures as cf
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tiff', GDAL_HTTP_MAX_RETRY='6', GDAL_HTTP_RETRY_DELAY='1', AWS_NO_SIGN_REQUEST='YES',
  GDAL_HTTP_MERGE_CONSECUTIVE_RANGES='YES', GDAL_CACHEMAX='256', VSI_CACHE='TRUE', CURL_CA_BUNDLE=os.path.expanduser('~/.ccr/ca-bundle.crt'), GDAL_HTTP_MULTIRANGE='YES')
E0, N0, SIZE = 1615000.0, 5346000.0, 204800.0   # NZTM2000 window (south-west corner)
E1, N1 = E0+SIZE, N0+SIZE
D=os.path.expanduser('~/w/data')
def ls(bucket, prefix):
    out=[]; tok=''
    while True:
        u=f'https://{bucket}.s3.ap-southeast-2.amazonaws.com/?list-type=2&prefix={prefix}'+(f'&continuation-token={urllib.request.quote(tok,safe="")}' if tok else '')
        x=urllib.request.urlopen(u,timeout=60).read().decode()
        out+=re.findall(r'<Key>([^<]*\.tiff)</Key>.*?<Size>(\d+)</Size>',x)
        m=re.search(r'<NextContinuationToken>([^<]*)',x)
        if not m: return out
        tok=m.group(1)
def index(bucket, prefix, name):
    """sheet bounds inside the window, from each sheet's STAC item bbox-free GeoTIFF header"""
    fn=f'{D}/idx_{name}.json'
    if os.path.exists(fn): return json.load(open(fn))
    import rasterio
    def one(kv):
        u=f'/vsicurl/https://{bucket}.s3.ap-southeast-2.amazonaws.com/{kv[0]}'
        try:
            with rasterio.open(u) as r: return dict(u=u,b=list(r.bounds),ov=r.overviews(1),res=r.res[0],dt=r.dtypes[0],n=r.count,nd=r.nodata,size=int(kv[1]))
        except Exception as e: return dict(u=u,err=str(e))
    with cf.ThreadPoolExecutor(24) as ex: a=list(ex.map(one, ls(bucket,prefix)))
    bad=[x for x in a if 'err' in x]
    a=[x for x in a if 'b' in x and x['b'][0]<E1 and x['b'][2]>E0 and x['b'][1]<N1 and x['b'][3]>N0]
    print(name,len(a),'in window; header errors',len(bad), bad[:1])
    json.dump(a,open(fn,'w')); return a
