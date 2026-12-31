"""Serve F26 and two installed Three.js library files only, on loopback."""
import argparse
import json
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.parse import urlsplit

HERE=Path(__file__).resolve().parent
PUBLIC=('index.mjs','folio.mjs','hulls.mjs','topsides.mjs','atelier.mjs','gallery.mjs','preview.html')
def server(three, port=0):
    pkg=Path(three).resolve()
    version=json.loads((pkg/'package.json').read_text())['version']
    if version!='0.186.1':
        raise ValueError('Use the v0 Three.js dependency 0.186.1')
    routes={'/'+f:HERE/f for f in PUBLIC}
    routes.update({'/'+f:pkg/'build'/f for f in ('three.module.js','three.core.js')})
    routes['/']=routes['/preview.html']
    class View(BaseHTTPRequestHandler):
        def log_message(self,*args): pass
        def do_GET(self):
            path=urlsplit(self.path).path
            if path not in routes:
                self.send_error(404)
                return
            file=routes[path]
            blob=file.read_bytes()
            self.send_response(200)
            self.send_header('Content-Type',('text/html' if file.suffix=='.html' else 'text/javascript')+'; charset=utf-8')
            self.send_header('Cache-Control','no-store')
            self.send_header('Content-Length',str(len(blob)))
            self.end_headers()
            self.wfile.write(blob)
    return HTTPServer(('127.0.0.1',port),View)
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--three',default=HERE.parents[3]/'node_modules'/'three')
    p.add_argument('--port',type=int,default=8026)
    args=p.parse_args()
    with server(args.three,args.port) as http:
        print('F26   http://127.0.0.1:%s/preview.html'%http.server_port,flush=True)
        http.serve_forever()
