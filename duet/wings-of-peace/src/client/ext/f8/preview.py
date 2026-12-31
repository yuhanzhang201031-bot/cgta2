"""Offline F8 proof server. Only this exhibition and two Three.js ESM files are served."""
from argparse import ArgumentParser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

base = Path(__file__).resolve().parent
p = ArgumentParser(description=__doc__)
p.add_argument('--three-build', type=Path, help='Directory containing three.module.js and three.core.js')
p.add_argument('--port', type=int, default=8088)
args = p.parse_args()
build = args.three_build or next((d / 'node_modules/three/build' for d in base.parents
                                 if (d / 'node_modules/three/build/three.module.js').is_file()), None)
if not build:
    p.error('Use --three-build pointing at an installed three@0.186.1 build directory.')
files = {'/':base / 'preview.html', '/preview.html':base / 'preview.html',
         '/collection.mjs':base / 'collection.mjs', '/studio.mjs':base / 'studio.mjs',
         '/three.module.js':build / 'three.module.js','/three.core.js':build / 'three.core.js'}
for f in files.values():
    if not f.is_file():
        p.error(f'Missing {f}')

class Proof(BaseHTTPRequestHandler):
    def do_GET(self):
        item = files.get(urlsplit(self.path).path)
        if not item:
            return self.send_error(404)
        data = item.read_bytes()
        self.send_response(200)
        self.send_header('Content-Type', ('text/html' if item.suffix=='.html' else 'text/javascript')+'; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Security-Policy', "default-src 'self'; style-src 'unsafe-inline'; img-src data:; frame-ancestors 'none'")
        self.end_headers()
        self.wfile.write(data)

if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1',args.port),Proof) as server:
        print('F8 / http://127.0.0.1:%s/' % server.server_port, flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
