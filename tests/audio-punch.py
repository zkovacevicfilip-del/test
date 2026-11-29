# Test zvuku pro video „proč neudržíš 40“ (video-kit/tools/audio.py, autor 29. 11. 2026):
#   python audio-punch.py <cesta k audio.py>
# "punch" u věty zesílí jen první slovo (podle asr/words.json), zbytek věty zůstane; nové zvuky (bass, metal, flash, mouth, swoosh,
# bell) zazní ve svůj čas a "typing" přidá cvaknutí u titulků; nic se neořízne.
import json, os, subprocess, sys, tempfile
import numpy as np, soundfile as sf
AUDIO = sys.argv[1]; SR = 48000
def db(x): return 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9)
def run(punch, sfx, typing):
    d = tempfile.mkdtemp(); w = os.path.join(d, "work"); os.makedirs(w + "/tts"); os.makedirs(w + "/asr")
    t = np.arange(int(1.6 * SR)) / SR; v = (0.5 * (0.24 + 0.76 * (np.sin(2 * np.pi * 2 * t) > 0.995)) * np.sin(2 * np.pi * 220 * t)).astype(np.float32)   # jako řeč: občas špička
    sf.write(f"{w}/tts/hook.wav", v, SR); sf.write(f"{w}/tts/one.wav", v, SR)
    json.dump({"hook": [["THIS", 0.0], ["IS", 0.4], ["WHY", 0.8]], "one": [["A", 0.0], ["B", 0.5]]}, open(w + "/asr/words.json", "w"))
    json.dump({"total": 6.0, "acts": [{"id": "hook", "start": 0}, {"id": "one", "start": 3.0}],
               "lines": {"hook": {"start": 0.2, "end": 1.8, "captions": False, "chunks": [{"start": 0.2}]}, "one": {"start": 3.5, "end": 5.1, "chunks": [{"start": 3.5}, {"start": 4.0}]}}}, open(w + "/timeline.json", "w"))
    json.dump({"lines": {"hook": {"say": "x", "punch": punch}, "one": {"say": "y"}}, "sfx": sfx, "typing": typing}, open(d + "/script.json", "w"))
    subprocess.run([sys.executable, AUDIO, w], check=True, capture_output=True); a, _ = sf.read(w + "/audio.wav"); return a
seg = lambda a, t0, t1: a[int(t0 * SR):int(t1 * SR)]
a0 = run(0, [], False); a1 = run(7, [], False)
bad = []
up, rest = db(seg(a1, 0.25, 0.5)) - db(seg(a0, 0.25, 0.5)), db(seg(a1, 1.0, 1.7)) - db(seg(a0, 1.0, 1.7))
if up < 2.5: bad.append(f"první slovo zesíleno jen o {up:.1f} dB")
if abs(rest) > 0.5: bad.append(f"zbytek věty se změnil o {rest:.1f} dB")
kinds = ["bass", "metal", "flash", "mouth", "swoosh", "bell"]
for k in kinds:
    a = run(0, [{"at": "one$+0.3", "kind": k}], False); t0 = 5.4
    if db(seg(a, t0 - 0.3, t0 + 0.4)) < db(seg(a0, t0 - 0.3, t0 + 0.4)) + 15: bad.append(f"zvuk {k} není slyšet ve svůj čas")
    if np.abs(a).max() > 0.999: bad.append(f"zvuk {k} se ořízl")
a2 = run(0, [], True)
if db(seg(a2 - a0, 2.3, 2.6)) > -80 or db(seg(a2 - a0, 3.49, 3.53)) < -70 or db(seg(a2 - a0, 0.15, 0.3)) > -80: bad.append("typing: cvaknutí u titulků chybí, je mimo, nebo je i u háčku bez titulků")
print("; ".join(bad) if bad else f"první slovo +{up:.1f} dB, zbytek {rest:+.1f} dB, 6 nových zvuků ve svůj čas, klávesnice u titulků"); sys.exit(1 if bad else 0)
