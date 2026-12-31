"""Local art desk. Only F17 preview modules and two installed Three files are served."""
import argparse
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

here = Path(__file__).resolve().parent
cli = argparse.ArgumentParser()
cli.add_argument('--port', type=int, default=8717)
cli.add_argument('--three', type=Path, help='path to existing three npm package')
args = cli.parse_args()
folders = [args.three] if args.three else [p/'node_modules'/'three' for p in [here, *here.parents]]
root = next((p for p in folders if (p/'build'/'three.module.js').is_file() and
             (p/'build'/'three.core.js').is_file()), None)
if not root:
    cli.error('Provide an existing Three r186 directory with --three /path/to/node_modules/three')
version = json.loads((root/'package.json').read_text('utf8'))['version']
if not version.startswith('0.186.'):
    cli.error('This preview expects Three r186 (verified with 0.186.1).')
paths = {'/'+name: here/name for name in ('preview.html','viewer.mjs','index.mjs','studio.mjs',
    'miniatures.mjs','an2/paint.mjs','an2/exterior.mjs')}
for name in ('three.core.js','three.module.js'):
    paths['/'+name] = root/'build'/name
paths['/'] = here/'preview.html'

class Preview(BaseHTTPRequestHandler):
    def do_GET(self):
        path = paths.get(urlsplit(self.path).path)
        if path is None:
            return self.send_error(404)
        data = path.read_bytes()
        self.send_response(200)
        self.send_header('Content-Type', ('text/html' if path.suffix=='.html' else 'text/javascript')+'; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; script-src 'self'; img-src data:")
        self.end_headers()
        self.wfile.write(data)
    def log_message(self,*args):
        pass

with ThreadingHTTPServer(('127.0.0.1',args.port),Preview) as server:
    print(f'F17 · Three {version} · http://127.0.0.1:{server.server_port}/preview.html',flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
