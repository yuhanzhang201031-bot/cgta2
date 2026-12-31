"""Serve the isolated F24 art preview over loopback. No game routes or build tools."""
from pathlib import Path
from http.server import HTTPServer, BaseHTTPRequestHandler
import argparse
import json

ROOT = Path(__file__).resolve().parent
DEFAULT_THREE = ROOT.parents[3] / 'node_modules' / 'three'

def preview_server(three=DEFAULT_THREE, port=0):
    three = Path(three).resolve()
    meta = json.loads((three / 'package.json').read_text('utf-8'))
    if (meta['name'], meta['version']) != ('three', '0.186.1'):
        raise ValueError('Use the three@0.186.1 dependency from the v0 lockfile')
    allowed = {'/' + path: ROOT / path for path in (
        'preview.html', 'preview.js', 'index.js', 'geometry.js', 'hulls.js')}
    allowed['/'] = ROOT / 'preview.html'
    for name in ('three.module.js', 'three.core.js'):
        allowed['/engine/' + name] = three / 'build' / name
    for item in allowed.values():
        if not item.is_file():
            raise FileNotFoundError(item)

    class Preview(BaseHTTPRequestHandler):
        def do_GET(self):
            name = self.path.split('?', 1)[0]
            if name not in allowed:
                self.send_error(404)
                return
            f = allowed[name]
            blob = f.read_bytes()
            self.send_response(200)
            mime = 'text/html' if f.suffix == '.html' else 'text/javascript'
            self.send_header('Content-Type', mime + '; charset=utf-8')
            self.send_header('Cache-Control', 'no-store')
            self.send_header('X-Content-Type-Options', 'nosniff')
            self.send_header('Content-Length', str(len(blob)))
            self.end_headers()
            self.wfile.write(blob)

        def log_message(self, fmt, *args):
            pass

    return HTTPServer(('127.0.0.1', port), Preview)

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--three', type=Path, default=DEFAULT_THREE)
    parser.add_argument('--port', type=int, default=8024)
    args = parser.parse_args()
    with preview_server(args.three, args.port) as http:
        print(f'http://127.0.0.1:{http.server_port}/preview.html', flush=True)
        try:
            http.serve_forever()
        except KeyboardInterrupt:
            pass
