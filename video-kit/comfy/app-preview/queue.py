# Pošle 3 záběry náhledu aplikace wattIF do ComfyUI na tomhle PC a počká, až budou hotové (autor 29. 11. 2026).
#   python queue.py            (ComfyUI musí běžet na http://127.0.0.1:8188, jinak:  python queue.py http://adresa:port)
# Workflowy shot1–3.json jsou z ověřeného testu autora (Wan 2.2 TI2V 5B, uni_pc, 20 kroků), jen svisle 704×1280 a 57 snímků.
# Výsledky uloží ComfyUI do své složky output/wattif/ (preview_shot1…3_*.mp4). Používá jen standardní knihovnu Pythonu.
import json, os, sys, time, urllib.request

URL = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8188").rstrip("/")
HERE = os.path.dirname(os.path.abspath(__file__))


def call(path, data=None):
    req = urllib.request.Request(URL + path, data=json.dumps(data).encode() if data is not None else None, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def main():
    try: call("/system_stats")
    except Exception as e: sys.exit(f"ComfyUI neběží na {URL} ({e}). Spusť ComfyUI a zkus to znovu.")
    ids = {}
    for name in ("shot1", "shot2", "shot3"):
        wf = json.load(open(os.path.join(HERE, name + ".json"), encoding="utf-8"))
        ids[name] = call("/prompt", {"prompt": wf, "client_id": "wattif-preview"})["prompt_id"]
        print(f"{name}: ve frontě ({ids[name]})", flush=True)
    t0, done = time.time(), {}
    while len(done) < len(ids):
        time.sleep(5)
        for name, pid in ids.items():
            if name in done: continue
            h = call("/history/" + pid).get(pid)
            if not h: continue
            st = h.get("status", {})
            if st.get("status_str") == "error": sys.exit(f"{name}: CHYBA v ComfyUI – podívej se do jeho okna/terminálu")
            files = [f["filename"] for o in h.get("outputs", {}).values() for k in ("images", "gifs", "videos") for f in o.get(k, []) if f.get("filename", "").endswith(".mp4")]
            if st.get("completed") or files:
                done[name] = files; print(f"{name}: hotovo za {time.time() - t0:.0f} s → output/wattif/{', '.join(files) or '?'}", flush=True)
    print("HOTOVO: pošli tři soubory preview_shot1–3 z ComfyUI/output/wattif/ do chatu.")


if __name__ == "__main__":
    main()
