#!/usr/bin/env python3
"""アイデアマップ、マインドマップ、ダブルバブル型、マルチフローを localhost で開き、それぞれの js に保存する。"""

from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import json
import os

ROOT = Path(__file__).resolve().parent
RUN_DIR = Path.cwd()
SAVES = {
    "/save": ("map.js", b"window.IDEAMAP_BASE = "),
    "/save-mindmap": ("mindmap.js", b"window.MINDMAP_BASE = "),
    "/save-bubblemap": ("bubblemap.js", b"window.BUBBLEMAP_BASE = "),
    "/save-multiflow": ("multiflow.js", b"window.MULTIFLOW_BASE = "),
}
MAX_BYTES = 2_000_000
HOST = "127.0.0.1"
PORT = 8765


def visible_path(target):
    return Path(os.path.relpath(target, RUN_DIR)).as_posix()


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_POST(self):
        route = self.path.split("?", 1)[0]
        spec = SAVES.get(route)
        if not spec:
            self.send_error(404)
            return
        filename, marker = spec
        target = ROOT / filename
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            self.send_error(400)
            return
        if length <= 0 or length > MAX_BYTES:
            self.send_error(400, "invalid length")
            return
        body = self.rfile.read(length)
        content = body.lstrip()
        while content.startswith(b"//"):
            newline = content.find(b"\n")
            if newline < 0:
                self.send_error(400, "unexpected body")
                return
            content = content[newline + 1:].lstrip()
        if not content.startswith(marker) or not content.rstrip().endswith(b";"):
            self.send_error(400, "unexpected body")
            return
        if not body.endswith(b"\n"):
            body += b"\n"
        temporary = target.with_name(filename + ".tmp")
        temporary.write_bytes(body)
        temporary.replace(target)
        payload = json.dumps({"ok": True, "path": visible_path(target)}, ensure_ascii=False).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)


def main():
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    print("http://%s:%s/" % (HOST, PORT))
    print("mind map -> http://%s:%s/mindmap.html" % (HOST, PORT))
    print("bubble map -> http://%s:%s/bubblemap.html" % (HOST, PORT))
    print("multi flow -> http://%s:%s/multiflow.html" % (HOST, PORT))
    for route, spec in SAVES.items():
        print("save %s -> %s" % (route, visible_path(ROOT / spec[0])))
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print()
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
