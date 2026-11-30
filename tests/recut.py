# Test přestřihu hotového videa podle aktů (video-kit/tools/recut.py, autor 30. 11. 2026, zkrácená verze „rada dřív“).
#   python3 recut.py <cesta k recut.py>
# Zkušební video 6 s (tři akty po 2 s, každý jinou barvou), přestřih „c a“ má 4 s, začne barvou aktu c a pokračuje barvou a;
# akty „b c“ jdou ve videu za sebou, takže zůstanou jedním úsekem; neznámý akt se odmítne.
import importlib.util, json, os, subprocess, sys, tempfile
spec = importlib.util.spec_from_file_location("rc", sys.argv[1]); rc = importlib.util.module_from_spec(spec); spec.loader.exec_module(rc)
d = tempfile.mkdtemp(); src = os.path.join(d, "in.mp4"); bad = []
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "color=c=red:s=180x320:r=30:d=2", "-f", "lavfi", "-i", "color=c=green:s=180x320:r=30:d=2", "-f", "lavfi", "-i", "color=c=blue:s=180x320:r=30:d=2",
                "-f", "lavfi", "-i", "sine=f=440:d=6", "-filter_complex", "[0][1][2]concat=n=3:v=1:a=0[v]", "-map", "[v]", "-map", "3:a", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", src], check=True)
tl = {"fps": 30, "acts": [{"id": "a", "start": 0, "end": 2}, {"id": "b", "start": 2, "end": 4}, {"id": "c", "start": 4, "end": 6}]}
out = os.path.join(d, "out.mp4"); segs, dur = rc.build(tl, src, out, ["c", "a"])
pr = subprocess.run(["ffprobe", "-v", "error", "-count_frames", "-select_streams", "v", "-show_entries", "stream=nb_read_frames", "-of", "csv=p=0", out], capture_output=True, text=True).stdout.strip()
if segs != [[120, 180], [0, 60]] or abs(dur - 4.0) > 1e-6 or pr != "120": bad.append(f"úseky {segs}, {dur} s, snímků {pr}")
def px(t):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(t), "-i", out, "-frames:v", "1", "-vf", "scale=1:1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True).stdout
    return list(raw[:3])
c1, c2 = px(0.5), px(2.5)
if not (c1[2] > 150 and c1[0] < 80) or not (c2[0] > 150 and c2[2] < 80): bad.append(f"barvy po přestřihu {c1} {c2} (má být modrá, pak červená)")
segs2, _ = rc.segments(tl, ["b", "c"])
if segs2 != [[60, 180]]: bad.append(f"akty za sebou se nespojily: {segs2}")
try: rc.segments(tl, ["x"]); bad.append("neznámý akt prošel")
except SystemExit: pass
print("; ".join(bad) if bad else "přestřih: pořadí aktů, délka na snímek, spojení navazujících aktů, neznámý akt odmítnut"); sys.exit(1 if bad else 0)
