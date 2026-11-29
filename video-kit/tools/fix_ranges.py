"""Rozsahy snímků pro opravu vybraných aktů (series/fix.sh).
   python3 fix_ranges.py <timeline.json> <akt> [akt …]  → řádky „od do“ (do = první snímek, který se už nerenderuje)
Každý akt dostane rezervu 1 s na obě strany (přechody kamery a karty přesahují hranu aktu), překrývající se rozsahy se spojí."""
import json, sys

PAD = 1.0


def ranges(tl, ids):
    fps, n = tl.get("fps", 30), tl["frames"]
    acts = {a["id"]: a for a in tl["acts"]}
    out = []
    for i in ids:
        if i not in acts:
            raise SystemExit(f"neznámý akt „{i}“, ve videu jsou: {', '.join(acts)}")
        a = acts[i]
        out.append([max(0, int((a["start"] - PAD) * fps)), min(n, int((a["end"] + PAD) * fps) + 1)])
    out.sort()
    merged = []
    for a, b in out:
        if merged and a <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], b)
        else:
            merged.append([a, b])
    return merged


if __name__ == "__main__":
    tl = json.load(open(sys.argv[1]))
    for a, b in ranges(tl, sys.argv[2:]):
        print(a, b)
