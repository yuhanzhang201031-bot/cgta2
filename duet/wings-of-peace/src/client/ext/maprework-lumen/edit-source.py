"""Optional standard-library helper. Run from the extracted MW01 directory."""
from pathlib import Path
import argparse,json,hashlib
here=Path(__file__).resolve().parent
p=argparse.ArgumentParser(description='Extract inline MW01 art code and join your edits into a separate HTML copy.')
p.add_argument('action', choices=['split','join'])
a=p.parse_args()
folder=here/'editable'
entry=here/'index.html'
markers=['const T=THREE,','// Common coastal datum','function canopy(','geos.farTree=','const field=']
names=['engine.js','land.js','building.js','life.js','water.js']
if a.action=='split':
 original=entry.read_text(encoding='utf8')
 prefix, js=original.split('async function start(){\n',1)
 js,suffix=js.rsplit('\n}\nstart().catch(fail)',1)
 locations=[js.index(key) for key in markers]+[len(js)]
 assert locations[0]==0 and sorted(locations)==locations
 folder.mkdir(exist_ok=False)
 for k,name in enumerate(names):
  (folder/name).write_text(js[locations[k]:locations[k+1]],encoding='utf8',newline='\n')
 shell=prefix+'async function start(){\n%%LUMEN_CODE%%\n}\nstart().catch(fail)'+suffix
 lib=shell.split('<script>',1)[1].split('</script>',1)[0]
 source=shell.split('<script type="application/json" id="assets">',1)[1].split('</script>',1)[0]
 (folder/'three.min.js').write_text(lib,encoding='utf8',newline='\n')
 (folder/'art.json').write_text(source,encoding='utf8',newline='\n')
 (folder/'shell.html').write_text(shell.replace(lib,'%%THREE%%').replace(source,'%%ART%%'),encoding='utf8',newline='\n')
else:
 out=here/'preview-edited.html'
 def txt(n):return (folder/n).read_text(encoding='utf8')
 code=''.join(map(txt,names))
 data=txt('art.json')
 json.loads(data)
 text=txt('shell.html').replace('%%THREE%%',txt('three.min.js')).replace('%%ART%%',data).replace('%%LUMEN_CODE%%',code)
 with out.open('xb') as f:f.write(text.encode())
 print(out.name,hashlib.sha256(text.encode()).hexdigest())
