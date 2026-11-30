# Test videa bez hlasu (autor 30. 11. 2026: „jen sound efekty, nenamlouvej nic“): tts.py vyrobí u vět se "silent" ticho dané
# délky (nic negeneruje), timeline.py vezme časy titulků zadané číslem a s nulovými mezerami poskládá akty přesně za sebe.
#   python silent-video.py <cesta k tools/>
import json, os, subprocess, sys, tempfile
import soundfile as sf
TOOLS = sys.argv[1]; d = tempfile.mkdtemp(); w = os.path.join(d, "work"); os.makedirs(w + "/asr")
sc = {"title": "x", "voice": {"provider": "elevenlabs", "voice_id": "nic"}, "timing": {"lead": 0, "gap_line": 0, "gap_act": 0, "tail": 0},
      "acts": [{"id": "hook", "lines": ["hook"]}, {"id": "s1", "lines": ["s1"]}],
      "lines": {"hook": {"silent": 3.0, "captions": False, "chunks": [["what if", 0], ["DOUBLED", 1.2]]}, "s1": {"silent": 2.5, "captions": False, "chunks": [["60 km/h", 0], ["pass", 1.1]]}}}
json.dump(sc, open(d + "/script.json", "w"))
r = subprocess.run([sys.executable, TOOLS + "/tts.py", d, w], capture_output=True, text=True); bad = []
if r.returncode: bad.append("tts.py spadl: " + (r.stderr or r.stdout)[-200:])
else:
    vo = json.load(open(w + "/tts/vo.json"))
    if [l["dur"] for l in vo["lines"]] != [3.0, 2.5] or not all(l.get("silent") for l in vo["lines"]): bad.append(f"ticho: {vo['lines']}")
    a, sr = sf.read(w + "/tts/hook.wav")
    if abs(len(a) / sr - 3.0) > 0.01 or abs(a).max() > 0: bad.append("hook.wav není 3 s ticha")
    if "nově vygenerováno 0 znaků" not in r.stdout: bad.append("u ticha se počítaly znaky")
    json.dump({"hook": [], "s1": []}, open(w + "/asr/words.json", "w"))
    r2 = subprocess.run([sys.executable, TOOLS + "/timeline.py", d, w], capture_output=True, text=True)
    if r2.returncode: bad.append("timeline.py: " + (r2.stdout + r2.stderr)[-200:])
    else:
        tl = json.load(open(w + "/timeline.json"))
        if [(a["id"], a["start"], a["end"]) for a in tl["acts"]] != [("hook", 0.0, 3.0), ("s1", 3.0, 5.5)]: bad.append(f"akty: {tl['acts']}")
        if [c["start"] for c in tl["lines"]["hook"]["chunks"]] != [0.0, 1.2] or [c["start"] for c in tl["lines"]["s1"]["chunks"]] != [3.0, 4.1]: bad.append("časy titulků zadané číslem nesedí")
        if tl["frames"] != 165: bad.append(f"snímků {tl['frames']}, má být 165")
print("; ".join(bad) if bad else "ticho bez znaků, akty přesně za sebou, časy titulků z čísel"); sys.exit(1 if bad else 0)
