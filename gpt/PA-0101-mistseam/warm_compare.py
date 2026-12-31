"""Actual direct warm-pane visibility mask comparison, no source geometry changes."""
from pathlib import Path
import hashlib,json,numpy as np
from PIL import Image
P=Path(__file__).resolve().parent
q=P/'warm-mask-render-evidence.json';a=json.loads(q.read_text());rows=[]
assert a['emissive_variants_equal']
for x in a['actual_masks']:
 p=P/x['file'];assert hashlib.sha256(p.read_bytes()).hexdigest()==x['sha']
for j in (1,2):
 f=P/f'L0-{j}-warm-mask.png';g=P/f'L1-{j}-warm-mask.png'
 x=np.asarray(Image.open(f).convert('L'))>127;y=np.asarray(Image.open(g).convert('L'))>127
 I=int((x&y).sum());U=int((x|y).sum());assert I>0 and U>0
 rows.append({'camera':j,'near_visible_warm_mask_pixels':int(x.sum()),'far_visible_warm_mask_pixels':int(y.sum()),'visible_warm_position_IoU_percent':100*I/U,'relative_visible_warm_area_change_percent':100*(float(y.sum())/float(x.sum())-1)})
a['mask_comparison']=rows;q.write_text(json.dumps(a,indent=2)+'\n');print(rows)
