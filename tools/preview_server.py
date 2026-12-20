"""Local preview server for theworld.

Serves C:\\Users\\49197\\theworld on 127.0.0.1:8765 and dynamically injects
<meta name="local-host" content="..."> into index.html in memory so local
testing displays the real Windows computer name without ever writing private
hostnames into git, index.html, dist/, offline/, or toy/ builds.
"""
from __future__ import annotations

import html
import http.server
import os
import socket
import socketserver
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent.parent
HOST = "127.0.0.1"
PORT = int(os.environ.get("THEWORLD_PORT", "8765"))
LOCAL_HOST = os.environ.get("COMPUTERNAME") or socket.gethostname() or "LOCAL-TERMINAL"
META_TAG = f'<meta name="local-host" content="{html.escape(LOCAL_HOST, quote=True)}">'


class PreviewHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, format, *args):
        return

    def do_GET(self):
        req_path = urlsplit(self.path).path
        if req_path in ("/", "/index.html"):
            index_file = ROOT / "index.html"
            if index_file.is_file():
                raw = index_file.read_text(encoding="utf-8")
                if "</head>" in raw:
                    raw = raw.replace("</head>", f"  {META_TAG}\n</head>", 1)
                data = raw.encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(data)))
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                self.wfile.write(data)
                return
        super().do_GET()


class ThreadingHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


if __name__ == "__main__":
    with ThreadingHTTPServer((HOST, PORT), PreviewHandler) as httpd:
        print(f"Serving {ROOT} at http://{HOST}:{PORT}/ (local-host={LOCAL_HOST})", flush=True)
        httpd.serve_forever()
