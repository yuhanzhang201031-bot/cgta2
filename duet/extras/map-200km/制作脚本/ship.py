# zip the finished map into parts (stored: the files are already compressed)
import os,sys,zipfile
O='/root/w/out/map200'; S='/mnt/project-files/steel-horizon/map-200km/地图数据'; os.makedirs(S,exist_ok=True)
def files(*ds):
    for d in ds:
        p=f'{O}/{d}'
        if os.path.isfile(p): yield p; continue
        for r,_,f in os.walk(p):
            for x in sorted(f): yield r+'/'+x
xs=sorted(map(int,os.listdir(O+'/c/8'))); size={x:sum(f.stat().st_size for f in os.scandir(f'{O}/c/8/{x}')) for x in xs}; T=sum(size.values()); g=[[] for _ in range(4)]; a=0
for x in xs: g[min(3,int(a/T*4))].append(f'c/8/{x}'); a+=size[x]
s9={x:sum(f.stat().st_size for f in os.scandir(f'{O}/c/9/{x}')) for x in sorted(map(int,os.listdir(O+'/c/9')))}; T9=sum(s9.values()); g9=[[],[]]; a=0
for x in s9: g9[int(a>T9/2)].append(f'c/9/{x}'); a+=s9[x]
# the shared folder takes files up to about 500 MB
P={1:['manifest.json','base.bin','h5','h6','land'],9:[f'c/{i}' for i in range(7)],2:['c/7'],3:g[0],4:g[1],5:g[2],6:g[3],7:g9[0],8:g9[1]}
for k in map(int,sys.argv[1:]):
    n=0; tmp=f'/root/w/ship_{k}.zip'
    with zipfile.ZipFile(tmp,'w',zipfile.ZIP_STORED) as z:
        for f in files(*P[k]): z.write(f,'map200/'+f[len(O)+1:]); n+=1
    import shutil; shutil.copyfile(tmp,f'{S}/map200-{k}.zip'); os.remove(tmp); print(k,n,os.path.getsize(f'{S}/map200-{k}.zip')/1e6,flush=True)
