from pathlib import Path
import sys,threading,http.server,hashlib
def serve(p):
 data=Path(p).read_bytes()
 class Handler(http.server.BaseHTTPRequestHandler):
  def do_GET(self):
   if self.path!='/':self.send_error(404);return
   self.send_response(200);self.send_header('Content-Type','text/html;charset=utf-8');self.send_header('Content-Length',str(len(data)));self.send_header('X-Content-SHA256',hashlib.sha256(data).hexdigest());self.end_headers();self.wfile.write(data)
 server=http.server.HTTPServer(('127.0.0.1',0),Handler)
 threading.Thread(target=server.serve_forever,daemon=True).start()
 return server,'http://127.0.0.1:%d/'%server.server_port
if __name__=='__main__':
 if len(sys.argv)==1:
  import build
  out=build.D/'index.html';out.write_bytes(build.assemble())
 else:out=sys.argv[1]
 s,url=serve(out);print(url,flush=True)
 try:threading.Event().wait()
 except KeyboardInterrupt:s.shutdown()
