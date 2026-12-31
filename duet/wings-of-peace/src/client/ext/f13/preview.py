"""Local F13 display only. The server cannot expose the project directory."""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

HERE = Path(__file__).resolve().parent
DEFAULT_THREE = HERE.parents[3] / 'node_modules' / 'three' / 'build'


def routes(build):
    table = {'/' + f: HERE / f for f in ['preview.html', 'preview.js', 'exterior.js']}
    table['/'] = HERE / 'preview.html'
    for name in ['three.module.js', 'three.core.js']:
        table['/node_modules/three/build/' + name] = build / name
    for path in table.values():
        if not path.is_file():
            raise SystemExit(f'Missing {path}. Use --three /path/to/three/build')
    return table


class ArtRequest(BaseHTTPRequestHandler):
    def do_GET(self):
        file = self.server.table.get(urlsplit(self.path).path)
        if file is None:
            return self.send_error(404)
        content = file.read_bytes()
        self.send_response(200)
        mime = 'text/html' if file.suffix == '.html' else 'text/javascript'
        self.send_header('Content-type', mime + '; charset=utf-8')
        self.send_header('Content-Length', str(len(content)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(content)


def serve(build, port):
    table = routes(build)
    http = ThreadingHTTPServer(('127.0.0.1', port), ArtRequest)
    http.table = table
    return http


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='F13 / isolated exterior preview')
    parser.add_argument('--three', type=Path, default=DEFAULT_THREE)
    parser.add_argument('--port', type=int, default=8713)
    args = parser.parse_args()
    with serve(args.three.resolve(), args.port) as server:
        print(f'http://127.0.0.1:{server.server_port}/preview.html', flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
