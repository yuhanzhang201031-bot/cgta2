"""Serve only this independent artwork on loopback. No game code is imported."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(Path(__file__).resolve().parent))) as s:
        print(f'http://127.0.0.1:{s.server_port}/index.html',flush=True)
        s.serve_forever()
