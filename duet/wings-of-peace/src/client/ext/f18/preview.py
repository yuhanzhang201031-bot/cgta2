"""Serve only the static F18 gallery and two local Three.js modules."""
from argparse import ArgumentParser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
ROOT = Path(__file__).resolve().parent

def serve(build, port=0):
    files = {'/'+n: ROOT/n for n in ('preview.html','viewer.mjs','index.mjs','atelier.mjs','outlines.mjs')}
    files['/'] = files['/preview.html']
    for n in ('three.module.js','three.core.js'):
        path = (build/n).resolve()
        if not path.is_file():
            raise SystemExit('请用 --three 指定 Three.js 0.186.1 的 build 目录')
        files['/node_modules/three/build/'+n] = path
    class Gallery(BaseHTTPRequestHandler):
        def log_message(self,*args):
            pass
        def do_GET(self):
            target = files.get(urlsplit(self.path).path)
            if target is None:
                self.send_error(404)
                return
            body=target.read_bytes()
            self.send_response(200)
            self.send_header('Content-Type',('text/html' if target.suffix=='.html' else 'text/javascript')+'; charset=utf-8')
            self.send_header('Content-Length',str(len(body)))
            self.send_header('Cache-Control','no-store')
            self.end_headers()
            self.wfile.write(body)
    return ThreadingHTTPServer(('127.0.0.1',port),Gallery)

if __name__=='__main__':
    p=ArgumentParser()
    p.add_argument('--three',type=Path,default=ROOT.parents[3]/'node_modules/three/build')
    p.add_argument('--port',type=int,default=0)
    a=p.parse_args()
    with serve(a.three,a.port) as server:
        print('http://127.0.0.1:%d/preview.html'%server.server_port,flush=True)
        server.serve_forever()
