"""Serve only this visual study and the two installed Three.js ES modules on loopback."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import argparse

ROOT=Path(__file__).resolve().parent

def serve(port=0, three=None):
    build=Path(three).resolve() if three else ROOT.parents[3]/"node_modules"/"three"/"build"
    routes={"/": ROOT/"preview.html", "/preview.html":ROOT/"preview.html",
            "/index.mjs":ROOT/"index.mjs", "/preview.mjs":ROOT/"preview.mjs",
            "/three.module.js":build/"three.module.js","/three.core.js":build/"three.core.js"}
    missing=[str(p) for p in routes.values() if not p.is_file()]
    if missing: raise FileNotFoundError("Please specify --three /path/to/three/build. Missing "+", ".join(missing))
    class Viewer(BaseHTTPRequestHandler):
        def do_GET(self):
            path=routes.get(urlsplit(self.path).path)
            if not path:
                return self.send_error(404)
            data=path.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", ("text/html" if path.suffix==".html" else "text/javascript")+"; charset=utf-8")
            self.send_header("Cache-Control","no-store")
            self.send_header("Content-Length",str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        def log_message(self,*args): pass
    return ThreadingHTTPServer(("127.0.0.1",port),Viewer)

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--three",help="Three.js build directory")
    parser.add_argument("--port",type=int,default=0)
    args=parser.parse_args()
    with serve(args.port,args.three) as http:
        print("http://127.0.0.1:%d/" % http.server_port,flush=True)
        try: http.serve_forever()
        except KeyboardInterrupt: pass
