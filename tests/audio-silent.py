# Test zvuku videa bez hlasu (video-kit/tools/audio.py, autor 30. 11. 2026): nové zvuky zazní ve svůj čas (tick, boom,
# průjezd pass nejhlasitěji v čase at), vítr s rychlostí zesílí a zjasní, celé video má asi −19 dB a nic se neořízne.
#   python audio-silent.py <cesta k audio.py>
import json, os, subprocess, sys, tempfile
import numpy as np, soundfile as sf
AUDIO = sys.argv[1]; SR = 48000
d = tempfile.mkdtemp(); w = os.path.join(d, "work"); os.makedirs(w + "/tts")
sf.write(w + "/tts/a.wav", np.zeros(int(10 * SR), np.float32), SR)
json.dump({"total": 10.0, "acts": [{"id": "a", "start": 0}], "lines": {"a": {"start": 0, "end": 10, "chunks": [{"start": 0}]}}}, open(w + "/timeline.json", "w"))
json.dump({"lines": {"a": {"silent": 10}}, "sfx": [{"at": 1.0, "kind": "tick"}, {"at": 3.0, "kind": "boom"}, {"at": 6.0, "kind": "pass", "hz": 160, "d": 1.4},
           {"at": 8.6, "kind": "glitch"}, {"at": 9.0, "kind": "crackle", "d": 0.8}, {"at": 7.5, "kind": "horn"}],
           "wind": [{"at": 0, "lvl": 0.15, "hz": 300}, {"at": 9, "lvl": 1.0, "hz": 3500, "rum": 0.5}]}, open(d + "/script.json", "w"))
r = subprocess.run([sys.executable, AUDIO, w], capture_output=True, text=True)
bad = []
if r.returncode: print("audio.py spadl: " + r.stderr[-300:]); sys.exit(1)
a, _ = sf.read(w + "/audio.wav"); seg = lambda t0, t1: a[int(t0 * SR):int(t1 * SR)]
db = lambda x: 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-12)
def cen(x): X = np.abs(np.fft.rfft(x * np.hanning(len(x)))); f = np.fft.rfftfreq(len(x), 1 / SR); return (X * f).sum() / X.sum()
if not np.isfinite(a).all(): bad.append("NaN ve zvuku")
if abs(db(a) + 19) > 1.5: bad.append(f"celková hlasitost {db(a):.1f} dB, má být asi −19")
if np.abs(a).max() > 0.951: bad.append("špičky nad 0,95")
if db(seg(1.0, 1.05)) < db(seg(0.8, 0.95)) + 6: bad.append("tick v 1,0 s není slyšet")
if db(seg(3.0, 3.4)) < db(seg(2.4, 2.9)) + 12: bad.append("boom ve 3,0 s není slyšet")
e = [db(seg(t, t + 0.1)) for t in np.arange(5.0, 7.0, 0.05)]; pk = 5.0 + 0.05 * int(np.argmax(e)) + 0.05
if abs(pk - 6.0) > 0.2: bad.append(f"průjezd nejhlasitěji v {pk:.2f} s, má v 6,0")
if cen(seg(0.2, 0.9)) * 2 > cen(seg(9.3, 9.9)) or db(seg(9.3, 9.9)) < db(seg(0.2, 0.9)) + 8: bad.append("vítr na konci není hlasitější a jasnější")
print("; ".join(bad) if bad else f"tick, boom a průjezd ve svůj čas, vítr sílí, celkem {db(a):.1f} dB"); sys.exit(1 if bad else 0)
