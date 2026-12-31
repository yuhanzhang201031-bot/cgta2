"""Isolated local F31 art preview. No application bootstrap, project config or external requests."""
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from argparse import ArgumentParser
from urllib.parse import urlsplit

here = Path(__file__).resolve().parent
prefix = '/src/client/ext/f31/'
files = ('studio.html', 'studio.js', 'studio.css', 'index.js', 'checks.js', 'geometry.js',
         'cargo.js', 'trim.js', 'yard.js', 'road.js')

def make_server(port, three):
    paths = {prefix + p: here / p for p in files}
    paths.update({prefix + p: three / p for p in ('three.module.js', 'three.core.js')})
    for path in paths.values():
        if not path.is_file():
            raise SystemExit(f'Missing {path} — point --three at the three/build directory')
    mime = {'.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript'}

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            key = urlsplit(self.path).path
            if key == '/':
                self.send_response(302)
                self.send_header('Location', prefix + 'studio.html')
                self.end_headers()
                return
            if key not in paths:
                self.send_error(404)
                return
            asset = paths[key]
            data = asset.read_bytes()
            self.send_response(200)
            self.send_header('Content-Type', mime[asset.suffix] + '; charset=utf-8')
            self.send_header('Content-Length', str(len(data)))
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            self.wfile.write(data)

        def log_message(self, *args):
            pass

    return HTTPServer(('127.0.0.1', port), Handler)

if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=53131)
    parser.add_argument('--three', type=Path, default=here.parents[3] / 'node_modules/three/build')
    args = parser.parse_args()
    with make_server(args.port, args.three) as server:
        print(f'http://127.0.0.1:{server.server_port}{prefix}studio.html', flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
