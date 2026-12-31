from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import subprocess,os,json
from PIL import Image
P=Path(__file__).resolve().parent
def r(p):
 out=p.with_suffix('.png')
 q=subprocess.run(['inkscape',str(p),'--export-filename='+str(out)],stdout=subprocess.PIPE,stderr=subprocess.PIPE,env={**os.environ,'XDG_CONFIG_HOME':'/tmp/pa153-inkscape-conf','XDG_CACHE_HOME':'/tmp/pa153-inkscape-cache'})
 if q.returncode:raise RuntimeError(p.name+str(q.stderr))
 with Image.open(out) as im:d=im.size;im.verify()
 return {'source':p.name,'output':out.name,'dimensions':d}
with ThreadPoolExecutor(max_workers=3) as t:rows=list(t.map(r,sorted((P/'work').glob('*.svg'))))
(P/'render-inventory.json').write_text(json.dumps(rows,indent=2));print('DONE',len(rows))
