"""Local-only allowlist server for F5 art. Never serves the rest of the game."""
from argparse import ArgumentParser
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.parse import urlsplit

HERE = Path(__file__).resolve().parent
def main():
    p=ArgumentParser(description=__doc__)
    p.add_argument('--three',type=Path,default=HERE.parents[3]/'node_modules'/'three')
    p.add_argument('--port',type=int,default=8055)
    args=p.parse_args()
    root=args.three.resolve()
    files={ '/' + n:HERE/n for n in ('index.js','paint.js','sculpt.js','preview.js','preview.html','art/F-15J.js','art/F-4EJ.js') }
    for f in ['build/three.module.js','build/three.core.js','examples/jsm/environments/RoomEnvironment.js']:
        files['/three/'+f]=root/f
    for f in files.values():
        if not f.is_file():p.error('File missing '+str(f)+'  (use --three with the installed three directory)')
    class Gallery(BaseHTTPRequestHandler):
        def do_GET(self):
            key=urlsplit(self.path).path
            if key=='/':key='/preview.html'
            if key not in files:self.send_error(404);return
            content=files[key].read_bytes()
            self.send_response(200)
            self.send_header('Content-Type',('text/html' if key.endswith('html') else 'text/javascript')+'; charset=utf-8')
            self.send_header('Cache-Control','no-store')
            self.send_header('Content-Length',str(len(content)))
            self.end_headers()
            self.wfile.write(content)
        def log_message(self,*args):pass
    with HTTPServer(('127.0.0.1',args.port),Gallery) as http:
        print('http://127.0.0.1:%s/preview.html'%http.server_port,flush=True)
        http.serve_forever()
if __name__=='__main__':main()
