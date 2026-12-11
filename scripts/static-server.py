"""Local server for Unicorns vs Dragons, used when Node.js is not installed."""
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

root = Path(__file__).resolve().parent.parent
port_file = Path(os.environ["UVD_PORTFILE"]) if os.environ.get("UVD_PORTFILE") else None
preferred = int(os.environ.get("UVD_PORT") or "8765")


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".mjs": "text/javascript",
        ".glb": "model/gltf-binary",
        ".wasm": "application/wasm",
        ".mp3": "audio/mpeg",
        ".html": "text/html; charset=utf-8",
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(root), **kwargs)


def listen(port):
    return ThreadingHTTPServer(("127.0.0.1", port), Handler)


try:
    httpd = listen(preferred)
except OSError:
    httpd = listen(0)

actual = httpd.server_address[1]
print(f"http://127.0.0.1:{actual}/", flush=True)
if port_file is not None:
    port_file.write_text(str(actual), encoding="ascii")
httpd.serve_forever()
