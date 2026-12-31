"""Isolated art preview. Reads the host Three.js runtime, never the app entry."""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

BASE = Path(__file__).resolve().parent
PREFIX = '/src/client/ext/f22/'
ASSETS = ('preview.html', 'preview.js', 'index.js', 'forms.js', 'surfaces.js', 'hulls.js', 'verify.js')

def server(modules,port=0):
    files = {PREFIX + n: BASE / n for n in ASSETS}
    for n in ('three.module.js', 'three.core.js'):
        dep = modules / 'three' / 'build' / n
        if not dep.is_file():
            raise FileNotFoundError(f'Provide --modules pointing to node_modules with three 0.186.1 ({dep})')
        files['/node_modules/three/build/'+n] = dep

    class Static(BaseHTTPRequestHandler):
        def do_GET(self):
            path = urlsplit(self.path).path
            if path == '/':
                self.send_response(302)
                self.send_header('Location', PREFIX + 'preview.html')
                self.end_headers()
                return
            if path == '/favicon.ico':
                self.send_response(204)
                self.end_headers()
                return
            if path not in files:
                self.send_error(404)
                return
            data = files[path].read_bytes()
            self.send_response(200)
            self.send_header('Content-Type', ('text/html' if path.endswith('.html') else 'text/javascript')+'; charset=utf-8')
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Content-Length',str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def log_message(self,*args):
            pass

    return ThreadingHTTPServer(('127.0.0.1', port),Static)

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--modules', type=Path, default=BASE.parents[3]/'node_modules')
    parser.add_argument('--port', type=int, default=8022)
    args=parser.parse_args()
    with server(args.modules,args.port) as http:
        print(f'http://127.0.0.1:{http.server_port}{PREFIX}preview.html', flush=True)
        http.serve_forever()

