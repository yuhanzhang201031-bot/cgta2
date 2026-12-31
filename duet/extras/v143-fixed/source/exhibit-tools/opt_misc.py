# Lossless size optimisation for mig15bis.html (WebGL arrays) and f104c.html (six SVG views).
import sys, re, json, base64, zlib
inflate_js = open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'inflate.js'), encoding='utf-8').read().split('\nif(typeof module')[0]
def z(b):
    c = zlib.compressobj(9, zlib.DEFLATED, -15); return c.compress(b) + c.flush()
src_dir, dst_dir = sys.argv[1], sys.argv[2]
# mig15bis
s = open(src_dir + '/mig15bis.html', encoding='utf-8').read(); n0 = len(s.encode())
old_dec = "const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer,"
assert s.count(old_dec) == 1
s = s.replace(old_dec, "const decode=(s,n)=>{const t=atob(s),q=new Uint8Array(t.length);for(let i=0;i<t.length;i++)q[i]=t.charCodeAt(i);return sh_inflate(q,n).buffer},")
def rep(m):
    raw = base64.b64decode(m.group(1)); return "decode('%s',%d)" % (base64.b64encode(z(raw)).decode(), len(raw))
s, k = re.subn(r"decode\('([A-Za-z0-9+/=]+)'\)", rep, s); assert k == 2
tag = "<script>\nconst c=document.getElementById('view')"
assert s.count(tag) == 1
s = s.replace(tag, "<script>\n" + inflate_js + "\n</script>" + tag)
open(dst_dir + '/mig15bis.html', 'w', encoding='utf-8').write(s)
print('mig15bis', n0, '->', len(s.encode()))
# f104c
s = open(src_dir + '/f104c.html', encoding='utf-8').read(); n0 = len(s.encode())
views = []
def cut(m):
    views.append(m.group(2)); return m.group(1) + '</template>'
s, k = re.subn(r'(<template id="s\d">)(.*?)</template>', cut, s, flags=re.S); assert k == 6
blob = json.dumps(views, ensure_ascii=False, separators=(',', ':')).encode()
loader = ("<script id=views type=application/octet-stream data-n=\"%d\">%s</script><script>\n%s\n"
          "{const el=document.getElementById('views'),t=atob(el.textContent.trim()),q=new Uint8Array(t.length);for(let i=0;i<t.length;i++)q[i]=t.charCodeAt(i);"
          "JSON.parse(new TextDecoder().decode(sh_inflate(q,+el.dataset.n))).forEach((h,i)=>{document.getElementById('s'+i).innerHTML=h})}</script>") % (len(blob), base64.b64encode(z(blob)).decode(), inflate_js)
tag = "</template><script>const btn="
assert s.count(tag) == 1
s = s.replace(tag, "</template>" + loader + "<script>const btn=")
open(dst_dir + '/f104c.html', 'w', encoding='utf-8').write(s)
print('f104c', n0, '->', len(s.encode()))
