# Test video-kit/comfy/app-preview/queue.py proti falešnému ComfyUI (autor 29. 11. 2026): pošle 3 svislé workflowy s různým seedem a počká na výsledky.
#   python comfy-queue-mock.py <cesta k queue.py>
import json, threading, http.server, subprocess, sys
got = []
class H(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def _j(self, o): b = json.dumps(o).encode(); self.send_response(200); self.send_header("Content-Type", "application/json"); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        if self.path == "/system_stats": return self._j({"system": {}})
        pid = self.path.split("/")[-1]; return self._j({pid: {"status": {"completed": True, "status_str": "success"}, "outputs": {"58": {"images": [{"filename": pid + ".mp4"}]}}}})
    def do_POST(self):
        d = json.loads(self.rfile.read(int(self.headers["Content-Length"]))); got.append(d); self._j({"prompt_id": "p%d" % len(got)})
s = http.server.HTTPServer(("127.0.0.1", 0), H); threading.Thread(target=s.serve_forever, daemon=True).start()
r = subprocess.run([sys.executable, sys.argv[1], "http://127.0.0.1:%d" % s.server_port], capture_output=True, text=True, timeout=60)
w = [g["prompt"] for g in got]
ok = r.returncode == 0 and len(w) == 3 and all(x["55"]["inputs"]["width"] == 704 and x["55"]["inputs"]["height"] == 1280 and (x["55"]["inputs"]["length"] - 1) % 4 == 0 for x in w) and len({x["3"]["inputs"]["seed"] for x in w}) == 3 and "HOTOVO" in r.stdout
print(r.stdout.strip()); print("MOCK OK" if ok else "MOCK FAIL " + r.stderr[-300:]); sys.exit(0 if ok else 1)
