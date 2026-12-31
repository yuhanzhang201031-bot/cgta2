#!/usr/bin/env python3
"""Loopback-only whitelist for the F23 art viewer. Never serves a game entry."""
import argparse, json
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent

def server(three, port=0):
    here = Path(three).resolve() if three else next(
        (d / 'node_modules' / 'three' for d in ROOT.parents
         if (d / 'node_modules' / 'three' / 'build' / 'three.module.js').is_file()), None)
    if not here or not (here / 'package.json').is_file():
        raise SystemExit('请用 --three 指向已安装的 three 包目录，例如 node_modules/three')
    pkg = json.loads((here / 'package.json').read_text(encoding='utf8'))
    if (pkg['name'], pkg['version']) != ('three', '0.186.1'):
        raise SystemExit('请使用 v0 锁定的 three 0.186.1')
    assets = { '/' + k: ROOT / k for k in ('preview.html', 'studio.mjs', 'surface.mjs',
                                            'hulls.mjs', 'vessels.mjs', 'index.mjs') }
    assets['/'] = assets['/preview.html']
    for name in ['three.module.js', 'three.core.js']:
        assets['/engine/' + name] = here / 'build' / name

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            path = urlsplit(self.path).path
            if path not in assets:
                self.send_error(404)
                return
            content = assets[path].read_bytes()
            self.send_response(200)
            self.send_header('Content-type', ('text/html' if path in ['/', '/preview.html'] else 'text/javascript') + '; charset=utf-8')
            self.send_header('Content-Length', str(len(content)))
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Content-Security-Policy', "default-src 'self'; img-src data:; style-src 'unsafe-inline'; object-src 'none'; base-uri 'none'")
            self.end_headers()
            self.wfile.write(content)
        def log_message(self, *args):
            pass

    return ThreadingHTTPServer(('127.0.0.1', port), Handler)

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--three')
    parser.add_argument('--port', type=int, default=0)
    options = parser.parse_args()
    with server(options.three, options.port) as app:
        print('http://127.0.0.1:%s/preview.html' % app.server_port, flush=True)
        try:
            app.serve_forever()
        except KeyboardInterrupt:
            pass
