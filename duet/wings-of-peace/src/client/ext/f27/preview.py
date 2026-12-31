"""Serve only F27 art and the two installed Three.js renderer modules on loopback."""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

BASE = Path(__file__).resolve().parent


def server(three_build=None, port=0):
    if three_build is None:
        three_build = next(
            (p / 'node_modules/three/build' for p in BASE.parents
             if (p / 'node_modules/three/build/three.module.js').is_file()), None)
    if not three_build:
        raise FileNotFoundError('请指定 Three.js 0.186.1 的 build 目录。使用 --three-build 路径')
    files = {('/' + name): BASE / name for name in
             ('preview.html', 'preview.mjs', 'shape.mjs', 'surface.mjs', 'index.mjs')}
    files['/'] = files['/preview.html']
    for name in ('three.module.js', 'three.core.js'):
        files['/three/' + name] = Path(three_build) / name
    for f in files.values():
        if not f.is_file():
            raise FileNotFoundError(f)

    class Art(BaseHTTPRequestHandler):
        def do_GET(self):
            f = files.get(self.path.split('?')[0])
            if f is None:
                self.send_response(204 if self.path == '/favicon.ico' else 404)
                self.end_headers()
                return
            data = f.read_bytes()
            kind = 'text/html' if f.suffix == '.html' else 'text/javascript'
            self.send_response(200)
            self.send_header('Content-Type', kind + '; charset=utf-8')
            self.send_header('Content-Length', str(len(data)))
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Content-Security-Policy',
                             "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src data:")
            self.end_headers()
            self.wfile.write(data)

        def log_message(self, *args):
            pass

    return ThreadingHTTPServer(('127.0.0.1', port), Art)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--three-build', type=Path)
    ap.add_argument('--port', type=int, default=0)
    args = ap.parse_args()
    with server(args.three_build, args.port) as http:
        print('http://127.0.0.1:%d/' % http.server_port, flush=True)
        try:
            http.serve_forever()
        except KeyboardInterrupt:
            pass
