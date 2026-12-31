from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import subprocess,os,json
from PIL import Image
P=Path(__file__).resolve().parent
files=list((P/'work').glob('*.svg'))
def render(p):
 out=p.with_suffix('.png')
 cp=subprocess.run(['inkscape',str(p),'--export-filename='+str(out)],stdout=subprocess.PIPE,stderr=subprocess.PIPE,env={**os.environ,'XDG_CONFIG_HOME':'/tmp/pa140-inkscape-conf','XDG_CACHE_HOME':'/tmp/pa140-inkscape-cache'})
 if cp.returncode!=0:raise RuntimeError(p.name+str(cp.stderr))
 with Image.open(out) as im:dimensions=im.size;im.verify()
 return {'file':p.name,'png':out.name,'dimensions':dimensions}
with ThreadPoolExecutor(max_workers=3) as pool:r=list(pool.map(render,files))
(P/'render-inventory.json').write_text(json.dumps(r,indent=2))
print('DONE',len(r))
