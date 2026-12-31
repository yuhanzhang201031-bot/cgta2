# Summarise perfbench rounds: mean draw calls, triangles and frame() time per scenario and build, averaged over runs.
# usage: python3 dev/perfsummary.py <dir with <tag>-<n>.json files>
import json, glob, sys, os, statistics as st
rows = {}
for f in sorted(glob.glob(os.path.join(sys.argv[1], '*.json'))):
    tag = os.path.basename(f).rsplit('-', 1)[0]
    for s in json.load(open(f)):
        r = rows.setdefault((s['scenario'], tag), {'calls': [], 'tris': [], 'ms': [], 'frames': []})
        r['calls'].append(s['calls'].get('mean', s['calls']['p50'])); r['tris'].append(s['triangles'].get('mean', s['triangles']['p50']))
        r['ms'].append(s['frameMs'].get('mean', s['frameMs']['p50'])); r['frames'].append(s['frames'])
print('| Scenario | Build | Runs | Frames | Draw calls (mean) | Triangles (mean) | frame() ms (mean) |')
print('| --- | --- | --- | --- | --- | --- | --- |')
for (sc, tag), r in sorted(rows.items()):
    print(f"| {sc} | {tag} | {len(r['calls'])} | {sum(r['frames'])} | {st.mean(r['calls']):,.0f} | {st.mean(r['tris']):,.0f} | {st.mean(r['ms']):.1f} |")
