# Lossless size optimisation of the GLB exhibit pages (j5.html, britannia.html):
# 32-bit index buffers become 16-bit where every index fits, then the GLB is DEFLATE-compressed
# and decoded on load by a small built-in inflater (no network, works from file://).
import sys, re, json, struct, base64, zlib
src, dst, sid, old_decode, new_decode = sys.argv[1:6]
inflate_js = open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'inflate.js'), encoding='utf-8').read().split('\nif(typeof module')[0]
s = open(src, encoding='utf-8').read()
m = re.search(r'(<script id="?%s"?[^>]*)>([^<]*)</script>' % sid, s)
glb = base64.b64decode(m.group(2).strip())
J = struct.unpack_from('<I', glb, 12)[0]; meta = json.loads(glb[20:20 + J]); start = 28 + J
binlen = struct.unpack_from('<I', glb, 20 + J)[0]
bins = glb[start:start + binlen]
views = [bytearray(bins[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]) for v in meta['bufferViews']]
conv = 0
for a in meta['accessors']:
    if a['componentType'] == 5125:
        assert a.get('byteOffset', 0) == 0
        vi = a['bufferView']; arr = struct.unpack('<%dI' % a['count'], bytes(views[vi][:a['count'] * 4]))
        users = [x for x in meta['accessors'] if x.get('bufferView') == vi]
        if max(arr) < 65536 and len(users) == 1:
            views[vi] = bytearray(struct.pack('<%dH' % len(arr), *arr)); a['componentType'] = 5123; conv += 1
            if 'max' in a: a['max'] = [max(arr)]
            if 'min' in a: a['min'] = [min(arr)]
out = bytearray()
for v, data in zip(meta['bufferViews'], views):
    while len(out) % 4: out.append(0)
    v['byteOffset'] = len(out); v['byteLength'] = len(data); v.pop('byteStride', None) if False else None
    out += data
while len(out) % 4: out.append(0)
meta['buffers'][0]['byteLength'] = len(out)
js = json.dumps(meta, separators=(',', ':')).encode()
while len(js) % 4: js += b' '
newglb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(out)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(out), 0x004E4942) + bytes(out)
co = zlib.compressobj(9, zlib.DEFLATED, -15); z = co.compress(newglb) + co.flush()
b64 = base64.b64encode(z).decode()
s2 = s[:m.start()] + m.group(1) + ' data-n="%d">' % len(newglb) + b64 + '</script>' + s[m.end():]
assert s2.count(old_decode) == 1, 'decode statement not found'
s2 = s2.replace(old_decode, new_decode)
helper = "<script>\n" + inflate_js + "\nfunction sh_unpack(el){const t=atob(el.textContent.trim()),z=new Uint8Array(t.length);for(let i=0;i<t.length;i++)z[i]=t.charCodeAt(i);return sh_inflate(z,+el.dataset.n)}\n</script>"
i = s2.index('</script>', s2.index(b64)) + len('</script>')
s2 = s2[:i] + helper + s2[i:]
open(dst, 'w', encoding='utf-8').write(s2)
print(json.dumps({'file': src.split('/')[-1], 'glb': [len(glb), len(newglb)], 'deflated': len(z), 'indexBuffers16': conv, 'html': [len(s.encode()), len(s2.encode())]}))
