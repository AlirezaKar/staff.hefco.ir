"""Single-port preview server: static SPA build + /api + /ws proxied to Uvicorn.

Used only for the in-browser preview during development. Docker Compose uses
Nginx (nginx/default.conf) for the same routing.
"""
import http.server, socketserver, urllib.request, urllib.error, os, sys, base64, socket, struct, json, threading, select

PORT = int(os.environ.get("PREVIEW_PORT", "8080"))
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "frontend", "dist")
API = os.environ.get("API_TARGET", "http://127.0.0.1:8001")
WS_API = os.environ.get("WS_TARGET", "127.0.0.1:8001")


def proxy_http(handler):
    url = API + handler.path
    length = int(handler.headers.get("Content-Length") or 0)
    body = handler.rfile.read(length) if length else None
    req = urllib.request.Request(url, data=body, method=handler.command)
    for header in ("Authorization", "Content-Type", "Accept", "Accept-Language", "X-Requested-With"):
        if handler.headers.get(header):
            req.add_header(header, handler.headers.get(header))
    if handler.headers.get("Cookie"):
        req.add_header("Cookie", handler.headers.get("Cookie"))
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            data = resp.read()
            handler.send_response(resp.status)
            for k, v in resp.getheaders():
                if k.lower() in ("transfer-encoding", "connection", "content-length", "content-encoding"):
                    continue
                handler.send_header(k, v)
            handler.send_header("Content-Length", str(len(data)))
            handler.end_headers()
            handler.wfile.write(data)
    except urllib.error.HTTPError as exc:
        data = exc.read()
        handler.send_response(exc.code)
        for k, v in exc.headers.items():
            if k.lower() in ("transfer-encoding", "connection", "content-length", "content-encoding"):
                continue
            handler.send_header(k, v)
        handler.send_header("Content-Length", str(len(data)))
        handler.end_headers()
        handler.wfile.write(data)
    except Exception as exc:  # noqa: BLE001
        msg = json.dumps({"detail": f"proxy error: {exc}"}).encode()
        handler.send_response(502)
        handler.send_header("Content-Type", "application/json")
        handler.send_header("Content-Length", str(len(msg)))
        handler.end_headers()
        handler.wfile.write(msg)


def proxy_ws(client, initial):
    host, port = WS_API.split(":")
    upstream = socket.create_connection((host, int(port)), timeout=15)
    upstream.sendall(initial)
    # consume Uvicorn's own 101 response: the browser already got ours
    handshake = b""
    while b"\r\n\r\n" not in handshake:
        chunk = upstream.recv(1)
        if not chunk:
            upstream.close()
            return
        handshake += chunk
    sockets = [client, upstream]
    try:
        while True:
            readable, _, _ = select.select(sockets, [], [], 60)
            if not readable:
                break
            for sock in readable:
                data = sock.recv(65536)
                if not data:
                    return
                if sock is client:
                    upstream.sendall(data)
                else:
                    client.sendall(data)
    except Exception:  # noqa: BLE001
        return
    finally:
        upstream.close()


class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def log_message(self, fmt, *args):
        sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))

    def do_GET(self):
        if self.path.startswith("/ws/"):
            return self.handle_ws()
        if self.path.startswith(("/api/", "/media/", "/admin/", "/static/")):
            return proxy_http(self)
        if self.path.startswith("/assets/"):
            return super().do_GET()
        path = self.translate_path(self.path)
        if not os.path.exists(path) or os.path.isdir(path):
            self.path = "/index.html"
        return super().do_GET()

    def do_POST(self):
        return proxy_http(self)

    do_PATCH = do_POST
    do_PUT = do_POST
    do_DELETE = do_POST
    do_OPTIONS = do_POST

    def handle_ws(self):
        self.close_connection = True
        key = self.headers.get("Sec-WebSocket-Key")
        if not key:
            self.send_error(400)
            return
        accept = base64.b64encode(
            __import__("hashlib").sha1((key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").encode()).digest()
        ).decode()
        self.send_response(101, "Switching Protocols")
        self.send_header("Upgrade", "websocket")
        self.send_header("Connection", "Upgrade")
        self.send_header("Sec-WebSocket-Accept", accept)
        self.end_headers()
        self.wfile.flush()
        # Bytes the client sent straight after the handshake may already sit in the
        # buffered reader; drain them non-blockingly so no frame is lost.
        buffered = b""
        try:
            self.connection.setblocking(False)
            try:
                buffered = self.rfile.read1(65536)
            except (BlockingIOError, InterruptedError):
                buffered = b""
        finally:
            self.connection.setblocking(True)
            self.connection.settimeout(120)
        # re-send the handshake to Uvicorn with the right Host header
        lines = [f"GET {self.path} HTTP/1.1", f"Host: {WS_API}", "Upgrade: websocket", "Connection: Upgrade",
                 f"Sec-WebSocket-Key: {key}", "Sec-WebSocket-Version: 13"]
        proxy_ws(self.connection, ("\r\n".join(lines) + "\r\n\r\n").encode() + buffered)


class ThreadingServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


if __name__ == "__main__":
    print(f"preview on 0.0.0.0:{PORT} serving {ROOT}, proxying {API}")
    ThreadingServer(("0.0.0.0", PORT), Handler).serve_forever()
