# Inclusive and self time per function from a V8 .cpuprofile (node --cpu-prof).
import json, sys, collections
p = json.load(open(sys.argv[1])); nodes = {n['id']: n for n in p['nodes']}
dt = collections.Counter()
for s, d in zip(p['samples'], p['timeDeltas']): dt[s] += d
parent = {}
for n in p['nodes']:
    for c in n.get('children', []): parent[c] = n['id']
def name(n):
    cf = n['callFrame']; u = cf['url'].split('/src/')[-1].split('/node_modules/')[-1]
    return f"{cf['functionName'] or '(anon)'} {u}:{cf['lineNumber']+1}"
selft = collections.Counter(); incl = collections.Counter()
for nid, t in dt.items():
    selft[name(nodes[nid])] += t
    seen = set(); x = nid
    while x is not None:
        k = name(nodes[x])
        if k not in seen: incl[k] += t; seen.add(k)
        x = parent.get(x)
tot = sum(dt.values())
print('total ms', tot/1000)
pat = sys.argv[2] if len(sys.argv) > 2 else ''
print('--- inclusive'); [print(f"{v/1000:9.1f} {k}") for k, v in incl.most_common(400) if pat in k][:60]
print('--- self'); [print(f"{v/1000:9.1f} {k}") for k, v in selft.most_common(30)]
