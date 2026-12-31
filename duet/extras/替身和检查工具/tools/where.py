import json,glob,sys
for f in sorted(glob.glob(sys.argv[1]+'/*.json')):
    d=json.load(open(f)); w=d['where']
    items={k:v for k,v in w.items() if v}
    if items: print(f.split('/')[-1][:-5], json.dumps(items,ensure_ascii=False))
