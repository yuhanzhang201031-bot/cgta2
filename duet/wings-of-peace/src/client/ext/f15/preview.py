"""F15 preview. Only a small allow-list of static art files is served on loopback."""
from pathlib import Path
from http.server import BaseHTTPRequestHandler, HTTPServer
import argparse
import base64
import hashlib
import io
import tarfile
import urllib.request
import webbrowser

HERE = Path(__file__).resolve().parent
CHECKS = {
    'three.module.js': '9052042d676cb0fdc1ddfefe193053f34b7ac0513a616fdac4535d49987812ea',
    'three.core.js': '9edde002b066a9a05676a6127f67735b62baf399bdea529f2f7e31657da769e6'
}
SRI = 'blFeqb49wRCSGUGj7gtpfnSGHy2lwDk94RhUmS1c/hTby70kvChbWpkJ4Pm1390LqzzvTmzgXKHPEafJwCb8jA=='

def imports(folder, fetch):
    if fetch:
        with urllib.request.urlopen('https://registry.npmjs.org/three/-/three-0.186.1.tgz',timeout=35) as response:
            data=response.read(16000000)
        if base64.b64encode(hashlib.sha512(data).digest()).decode()!=SRI:
            raise SystemExit("Three.js package checksum mismatch")
        with tarfile.open(fileobj=io.BytesIO(data)) as tar:
            modules={k:tar.extractfile('package/build/'+k).read() for k in CHECKS}
    else:
        if not folder:
            folder = HERE.joinpath('../../../../node_modules/three/build')
        if not all((folder/k).is_file() for k in CHECKS):
            raise SystemExit('请提供 Three.js 0.186.1 的 build 目录，或执行 python3 preview.py --fetch-three')
        modules={k:(folder/k).read_bytes() for k in CHECKS}
    for name,data in modules.items():
        if hashlib.sha256(data).hexdigest()!=CHECKS[name]:
            raise SystemExit('需要 three 0.186.1 原版文件  '+name)
    return modules

def serve(modules,port):
    files={'/'+k:v for k,v in modules.items()}
    files.update({'/'+k:(HERE/k).read_bytes() for k in ('preview.html','index.mjs','viewer.mjs')})
    files['/']=files['/preview.html']
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            path=self.path.split('?')[0]
            if path not in files:
                self.send_error(404)
                return
            self.send_response(200)
            mime='text/html' if path in ['/','/preview.html'] else 'text/javascript'
            self.send_header('Content-Type',mime+'; charset=utf-8')
            self.send_header('Cache-Control','no-store')
            self.send_header('Content-Length',str(len(files[path])))
            self.send_header('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src data:; connect-src 'none'")
            self.end_headers()
            self.wfile.write(files[path])
    return HTTPServer(('127.0.0.1',port),Handler)

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--port',type=int,default=0)
    ap.add_argument('--three',type=Path)
    ap.add_argument('--fetch-three',action='store_true',help='Load verified Three.js in memory only')
    ap.add_argument('--no-open',action='store_true')
    args=ap.parse_args()
    with serve(imports(args.three,args.fetch_three),args.port) as http:
        url='http://127.0.0.1:%d/preview.html'%http.server_port
        print(url,flush=True)
        if not args.no_open:
            webbrowser.open(url)
        try:
            http.serve_forever()
        except KeyboardInterrupt:
            pass

