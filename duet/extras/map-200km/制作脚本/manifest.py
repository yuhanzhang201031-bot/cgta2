# manifest.json: which tiles exist, airfields, sources, measured size
import sys; sys.path.insert(0,'/root/w/tools')
from common import *
import numpy as np, base64, json
O='/root/w/out/map200'
bits=lambda m:dict(side=m.shape[0],bits=base64.b64encode(np.packbits(m.ravel().astype(np.uint8)).tobytes()).decode())
has={}; size={}; files=0
def add(k,side,it):
    global files
    m=np.zeros((side,side),bool); b=0
    for x,z,p in it: m[z,x]=True; b+=os.path.getsize(p); files+=1
    has[k]=bits(m); size[k]=[int(m.sum()),b]
def flat(d):
    for f in os.scandir(f'{O}/{d}'):
        if f.name.endswith('.bin'): x,z=map(int,f.name[:-4].split('_')); yield x,z,f.path
def col(L):
    p=f'{O}/c/{L}'
    if not os.path.isdir(p): return
    for a in os.scandir(p):
        for f in os.scandir(a.path): yield int(a.name),int(f.name[:-5]),f.path
add('land',128,flat('land')); add('h6',64,flat('h6')); add('h5',32,flat('h5'))
for L in range(10): add(f'c{L}',2**L,col(L))
size['base']=[1,os.path.getsize(O+'/base.bin')]; files+=2
NAME=dict(delta='Delta Airstrip',capital='Capital Airport',north='North Cape Airbase',coast='East Coast Airfield',valley='Valley Airbase',bay='Tide Bay Airport',plains='Plains Airfield')
af=[dict(name=NAME[a['name']],x=a['x'],z=a['z'],y=a['y'],heading=round(a['heading'],5),length=a['length'],width=a['width'],team=a['team']) for a in json.load(open(D+'/airfields.json'))]
total=sum(b for _,b in size.values())
m=dict(version=1,id='map200',bytes=total,files=files,airfields=af,has=has,attribution=[
 'Terrain and aerial imagery: Licensed by Toitū Te Whenua Land Information New Zealand for re-use under CC BY 4.0, adapted.',
 'Buildings and roads: © OpenStreetMap contributors (ODbL), Esri Community Maps contributors (CC BY 4.0), via Overture Maps Foundation.',
 'Sea floor: ETOPO1, U.S. National Oceanic and Atmospheric Administration.'])
json.dump(m,open(O+'/manifest.json','w'),ensure_ascii=False,separators=(',',':'))
for k,(n,b) in size.items(): print(f'{k:5} {n:6} tiles {b/1e6:9.1f} MB')
print('total',files,'files',round(total/1e9,3),'GB',round(total/2**30,3),'GiB')
