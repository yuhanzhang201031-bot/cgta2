"""Run the isolated local F33 art preview. Only serves the allowlisted files."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import argparse

HERE = Path(__file__).resolve().parent
DEFAULT = HERE.parents[3] / 'node_modules/three/build'
PUBLIC = ('preview.html', 'preview.js', 'stage.js', 'index.js', 'architecture.js',
          'street.js', 'finishes.js', 'mesh.js', 'kenney.js')

def server(three=DEFAULT, port=0):
    files = {'/' + n: HERE / n for n in PUBLIC}
    files['/'] = files['/preview.html']
    for name in ('three.module.js', 'three.core.js'):
        p = Path(three) / name
        if not p.is_file():
            raise SystemExit('Pass --three with the Three.js 0.186.1 build directory.')
        files['/node_modules/three/build/' + name] = p

    class ArtHandler(BaseHTTPRequestHandler):
        def do_GET(self):
            key = urlsplit(self.path).path
            if key == '/favicon.ico':
                self.send_response(204)
                self.end_headers()
                return
            if key not in files:
                return self.send_error(404)
            file = files[key]
            data = file.read_bytes()
            mime = 'text/html' if file.suffix == '.html' else 'text/javascript'
            self.send_response(200)
            self.send_header('Content-Type', mime + '; charset=utf-8')
            self.send_header('Content-Length', str(len(data)))
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            self.wfile.write(data)

        def log_message(self, *args):
            pass

    return ThreadingHTTPServer(('127.0.0.1', port), ArtHandler)

if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--three', default=DEFAULT, type=Path)
    cli.add_argument('--port', default=7333, type=int)
    args = cli.parse_args()
    with server(args.three, args.port) as app:
        print(f'http://127.0.0.1:{app.server_port}/preview.html', flush=True)
        app.serve_forever()

