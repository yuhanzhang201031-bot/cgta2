"""Local, allowlisted file server with HTTP fixtures for tests/browser.html."""
import sys
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
PAGES = {"index.html", "viewer.js", "viewer.css", "tests/browser.html",
         "art/pine.svg", "art/pear.svg", "art/bloom.svg"}
TYPES = {".html": "text/html; charset=utf-8", ".css": "text/css",
         ".js": "text/javascript", ".svg": "image/svg+xml"}
retries = set()


class Handler(BaseHTTPRequestHandler):
    def reply(self, status, content_type, body):
        try:
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError):
            pass  # Expected when the viewer cancels a timed-out request.

    def do_GET(self):
        path = urlsplit(self.path).path.lstrip("/") or "index.html"
        mode = ""
        if path.startswith("cases/") and path.count("/") >= 3:
            _, mode, run, path = path.split("/", 3)
        if path not in PAGES:
            return self.reply(404, "text/plain", b"Missing")
        data = (ROOT / path).read_bytes()
        mime = TYPES[Path(path).suffix]
        if path == "art/pine.svg":
            if mode == "retry" and run not in retries:
                retries.add(run)
                return self.reply(503, mime, data)
            if mode == "missing":
                return self.reply(404, "text/plain", b"Missing")
            if mode == "error":
                return self.reply(500, mime, data)
            if mode == "html":
                return self.reply(200, "text/html", b"<h1>Unavailable</h1>")
            if mode == "broken":
                return self.reply(200, mime, b"<svg><broken")
            if mode == "empty":
                return self.reply(200, mime, b"")
            if mode == "offline":
                self.close_connection = True
                return
            if mode in {"slow", "retry"}:
                time.sleep(0.6)
            if mode == "timeout":
                time.sleep(7)
        self.reply(200, mime, data)


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 0
    with ThreadingHTTPServer(("127.0.0.1", port), Handler) as server:
        print(f"http://127.0.0.1:{server.server_port}/index.html", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
