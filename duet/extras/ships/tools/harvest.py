# Map minified three.js r186 class names in the V143 bundle (main script) to real names.
import re, json, sys
s = open(sys.argv[1], encoding='utf-8').read()
START = 0
main = s[START:]
names = {}
for m in re.finditer(r'(?<![\w$.])([\w$]+)=class(?: [\w$]+)?(?: extends ([\w$]+))?\{', main):
    body = main[m.end():m.end() + 900]
    t = re.search(r'this\.type="(\w+)"', body)
    flags = re.findall(r'this\.is(\w+)=!0', body[:400])
    cands = []
    if t: cands.append(t.group(1))
    cands += flags
    for c in cands:
        names.setdefault(c, m.group(1))
for m in re.finditer(r'([\w$]+)\.prototype\.is(\w+)=!0', main):
    names.setdefault(m.group(2), m.group(1))
# helpers
def find(pat, key):
    mm = re.search(pat, main)
    if mm: names[key] = mm.group(1)
find(r'(?<![\w$.])([\w$]+)=\{DEG2RAD:', 'MathUtils')
find(r'(?<![\w$.])([\w$]+)=\{triangulateShape', 'ShapeUtils')
find(r'(?<![\w$.])([\w$]+)=class\{static area\(', 'ShapeUtils')
find(r'function ([\w$]+)\(\w,\w=!1\)\{let \w=\w\[0\]\.index!==null', 'mergeGeometries')
json.dump(names, open(sys.argv[2], 'w'), indent=0, sort_keys=True)
print(len(names))
